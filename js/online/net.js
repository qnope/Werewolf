// Liaison entre les joueurs : Firebase Realtime Database, avec connexion anonyme.
// C'est le seul module qui parle au réseau. Chaque lecture et chaque écriture est contrôlée par database.rules.json.
import * as fb from '../vendor/firebase.js';

// Ni voyelles ni chiffres : facile à dicter, et aucun mot malheureux.
const ALPHABET = 'BCDFGHJKLMNPQRSTVWXZ';
export const CODE_LENGTH = 5;
const STALE_MS = 2 * 24 * 3600 * 1000; // comme dans les règles : au-delà, un code peut resservir
const PATIENCE_MS = 12000;

export const cleanCode = (text) => [...String(text ?? '').toUpperCase()].filter((c) => ALPHABET.includes(c)).join('').slice(0, CODE_LENGTH);
export const cleanName = (text) => [...String(text ?? '').replace(/\s+/g, ' ').trim()].slice(0, 16).join('').slice(0, 16).trim();

function randomCode() {
  let code = '';
  while (code.length < CODE_LENGTH) {
    const [byte] = crypto.getRandomValues(new Uint8Array(1));
    if (byte < 240) code += ALPHABET[byte % ALPHABET.length]; // 240 = 12 × 20 : tirage sans biais
  }
  return code;
}

/** Erreur à montrer telle quelle au joueur. reason : 'name' s'il manque seulement un pseudo, 'rules' si la base refuse. */
export class NetError extends Error {
  constructor(message, reason = null) { super(message); this.reason = reason; }
}

const SETUP = 'Le mode en ligne est mal réglé côté Firebase : ';
function explain(error) {
  const code = String(error?.code || error?.message || '');
  if (error instanceof NetError) return error;
  if (/network|offline|disconnected/i.test(code)) return new NetError('Pas de connexion Internet. Vérifie le réseau puis réessaie.');
  if (/configuration-not-found|admin-restricted-operation|operation-not-allowed/.test(code)) return new NetError(`${SETUP}la connexion anonyme n’est pas activée.`);
  if (/database url/i.test(code)) return new NetError(`${SETUP}il manque l’adresse de la base (databaseURL).`);
  if (/api-key|app-deleted|invalid-app/i.test(code)) return new NetError(`${SETUP}la configuration du site n’est pas la bonne.`);
  if (/too-many-requests/.test(code)) return new NetError('Trop de connexions d’un coup depuis ce réseau. Attends une minute et réessaie.');
  if (/permission.denied/i.test(code)) return new NetError(`${SETUP}les règles de la base ne sont pas publiées.`, 'rules');
  return new NetError(`La liaison a échoué (${code || 'erreur inconnue'}). Réessaie dans un instant.`);
}

const patient = (promise) => {
  let timer;
  const limit = new Promise((_, fail) => { timer = setTimeout(() => fail(new NetError('Le serveur ne répond pas. Vérifie ta connexion puis réessaie.')), PATIENCE_MS); });
  return Promise.race([promise, limit]).catch((e) => { throw explain(e); }).finally(() => clearTimeout(timer));
};

export class Net {
  /** emulators : { auth: 'http://…', database: ['127.0.0.1', 9000] }, pour les tests. */
  static async connect(config, { emulators, name = 'werewolf' } = {}) {
    const net = new Net();
    net.app = fb.initializeApp(config, name);
    try {
      net.auth = fb.initializeAuth(net.app, { persistence: [fb.indexedDBLocalPersistence, fb.browserLocalPersistence] });
      net.db = fb.getDatabase(net.app);
      if (emulators) {
        fb.connectAuthEmulator(net.auth, emulators.auth, { disableWarnings: true });
        fb.connectDatabaseEmulator(net.db, ...emulators.database);
      }
      await patient((async () => {
        await net.auth.authStateReady(); // même identifiant qu'à la visite précédente : on retrouve sa place
        if (!net.auth.currentUser) await fb.signInAnonymously(net.auth);
      })());
    } catch (e) { await net.close(); throw explain(e); }
    net.uid = net.auth.currentUser.uid;
    net.skew = 0;
    fb.onValue(net.ref('/.info/serverTimeOffset'), (snap) => { net.skew = snap.val() || 0; });
    return net;
  }

  close() { return fb.deleteApp(this.app); }

  ref(path) { return fb.ref(this.db, path); }

  /** Heure du serveur : la même pour tous les joueurs, même si un téléphone est mal réglé. */
  now() { return Date.now() + this.skew; }

  async read(path) { return (await patient(fb.get(this.ref(path)))).val(); }

  // ---------- entrer et sortir ----------
  async create(name) {
    for (let tries = 0; tries < 6; tries++) {
      const code = randomCode();
      const meta = await this.read(`games/${code}/meta`);
      if (meta && meta.at > this.now() - STALE_MS) continue; // code déjà pris
      if (meta) await patient(fb.remove(this.ref(`games/${code}`)));
      await patient(fb.set(this.ref(`games/${code}/meta`), { host: this.uid, open: true, at: fb.serverTimestamp() }));
      await this._sit(code, name);
      return code;
    }
    throw new NetError('Impossible de trouver un code libre. Réessaie.');
  }

  /** Rejoint une partie, ou y reprend sa place. Retourne { host: bool }. */
  async join(code, name) {
    const meta = await this.read(`games/${code}/meta`);
    if (!meta) throw new NetError(`Aucune partie ne porte le code ${code}. Vérifie-le avec la personne qui l’a créée.`);
    const mine = await this.read(`games/${code}/players/${this.uid}`);
    if (!mine && !name) throw new NetError('Choisis un pseudo pour rejoindre la partie.', 'name');
    if (!mine && !meta.open) throw new NetError('Cette partie a déjà commencé. Demande qu’on rouvre la table à la fin de la manche.');
    if (!mine || (name && meta.open && mine.name !== name)) await this._sit(code, name, mine?.at);
    return { host: meta.host === this.uid };
  }

  _sit(code, name, at) {
    return patient(fb.set(this.ref(`games/${code}/players/${this.uid}`), { name, at: at ?? fb.serverTimestamp() }));
  }

  async leave(code) {
    await patient(fb.remove(this.ref(`games/${code}/online/${this.uid}`)));
    await patient(fb.remove(this.ref(`games/${code}/players/${this.uid}`)));
  }

  // ---------- suivre la partie ----------
  /**
   * Suit une partie en direct. on : { players, online, public, private, link, gone }.
   * gone est appelé si la partie est fermée ou si l'on en a été retiré. Retourne la fonction d'arrêt.
   */
  watch(code, on) {
    const base = `games/${code}`;
    let over = false;
    const stops = [];
    const gone = () => { if (!over) { over = true; on.gone(); } };
    const follow = (path, cb) => stops.push(fb.onValue(this.ref(path), (snap) => { if (!over) cb(snap.val()); }, gone));
    follow(`${base}/players/${this.uid}`, (me) => { if (!me) gone(); });
    follow(`${base}/players`, (players) => on.players(players || {}));
    follow(`${base}/online`, (online) => on.online(online || {}));
    follow(`${base}/public`, (text) => on.public(parse(text)));
    follow(`${base}/private/${this.uid}`, (text) => on.private(parse(text)));
    const presence = this.ref(`${base}/online/${this.uid}`);
    stops.push(fb.onValue(this.ref('/.info/connected'), (snap) => {
      const up = snap.val() === true;
      on.link(up);
      if (!up || over) return;
      fb.onDisconnect(presence).remove().then(() => fb.set(presence, true)).catch(() => { /* partie fermée entre-temps */ });
    }));
    return () => { over = true; stops.forEach((stop) => stop()); };
  }

  /** Envoie un geste au créateur. */
  act(code, gesture) { return this._send(code, { gesture }); }

  /** Lui envoie un message pour le chat : [numéro, texte]. */
  say(code, say) { return this._send(code, { say }); }

  /**
   * Un joueur n'a qu'une case dans la base, et le créateur peut tarder à la lire : on y réécrit toujours le dernier geste avec
   * le dernier message. Reçus deux fois, ils ne changent rien : l'un a sa clé, l'autre son numéro.
   */
  _send(code, part) {
    this.slot = { ...(this.slot?.code === code && this.slot), code, ...part };
    const { gesture, say } = this.slot;
    return patient(fb.set(this.ref(`games/${code}/actions/${this.uid}`), JSON.stringify({ ...gesture, ...(say && { say }) })));
  }

  // ---------- vocal ----------
  /** Qui est au vocal : { joueur: { id, on } }. */
  watchMics(code, cb) { return fb.onValue(this.ref(`games/${code}/mics`), (snap) => cb(snap.val() || {}), () => cb({})); }

  /** Ce que les autres m'écrivent pour établir la liaison : { joueur: texte }. */
  watchCalls(code, cb) { return fb.onValue(this.ref(`games/${code}/calls/${this.uid}`), (snap) => cb(snap.val() || {}), () => {}); }

  call(code, uid, text) { return patient(fb.set(this.ref(`games/${code}/calls/${uid}/${this.uid}`), text)); }

  /** Annonce mon micro, ou mon départ (null). La base l'efface d'elle-même si la connexion se perd. */
  setMic(code, mic) {
    const at = this.ref(`games/${code}/mics/${this.uid}`);
    if (!mic) return patient(Promise.all([fb.remove(at), fb.remove(this.ref(`games/${code}/calls/${this.uid}`))]));
    return patient(fb.onDisconnect(at).remove().then(() => fb.set(at, mic)));
  }

  // ---------- réservé au créateur ----------
  /** Écrit plusieurs morceaux de la partie d'un seul coup. */
  write(code, patch) { return fb.update(this.ref(`games/${code}`), patch); }

  watchActions(code, cb) { return fb.onValue(this.ref(`games/${code}/actions`), (snap) => cb(snap.val() || {}), () => {}); }

  async loadSecret(code) { return parse(await this.read(`games/${code}/secret`)); }

  setOpen(code, open) { return fb.set(this.ref(`games/${code}/meta/open`), open); }

  kick(code, uid) { return patient(fb.remove(this.ref(`games/${code}/players/${uid}`))); }

  destroy(code) { return patient(fb.remove(this.ref(`games/${code}`))); }

  /** Réserve la conduite de la partie à cet onglet ; onLost est appelé si un autre onglet la reprend. */
  async claim(code, tab, onLost) {
    const at = this.ref(`games/${code}/tab`);
    await patient(fb.set(at, tab));
    return fb.onValue(at, (snap) => { if (snap.val() !== tab) onLost(); }, onLost);
  }
}

function parse(text) {
  try { return text ? JSON.parse(text) : null; } catch { return null; }
}
