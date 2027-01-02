// Le vocal : le son va directement d'un téléphone à l'autre (WebRTC), sans passer par un serveur.
// La base sert seulement à se trouver : « mics » dit qui est au vocal, « calls » porte la mise en relation.
// Les micros restent ouverts la nuit : rien ici ne dépend du rôle, à part le Masque du Silence, le jour.
import { html, put, ICON } from './dom.js';
import { gag } from './chatlog.js';

const AUDIO = { audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } };
const GATHER_MS = 2500; // au-delà, on part avec les adresses déjà trouvées
const ANSWER_MS = 15000;
const BLINK_MS = 6000; // une coupure plus courte se répare souvent toute seule
const GONE_MS = 8000;
const LOST_TRIES = 3;
const DEAF_MS = 1500; // un micro coupé par le téléphone plus longtemps que cela est redemandé
const LOUD = 0.02;
const HOLD_MS = 400; // le micro reste éclairé entre deux mots

const newId = () => crypto.getRandomValues(new Uint32Array(2)).join('-');

/** Adresses qui aident deux téléphones à se joindre. relay : service qui fournit des relais, facultatif. */
export async function iceServers(stun, relay) {
  if (!relay) return stun;
  try {
    const answer = await fetch(relay, { signal: AbortSignal.timeout(4000) });
    if (!answer.ok) return stun;
    const body = await answer.json();
    return [...stun, ...[].concat(body.iceServers ?? body)];
  } catch { return stun; } // sans relais, la plupart des liaisons passent quand même
}

function gathered(pc) {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise((ok) => {
    setTimeout(ok, GATHER_MS);
    pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') ok(); });
  });
}

/** La liaison avec un autre joueur. L'un des deux appelle, et rappelle si ça coupe ; l'autre répond. */
class Peer {
  /** ctx : { id : session de l'autre, calls, track(), ice, send({ n, sdp }) } */
  constructor(ctx) {
    Object.assign(this, ctx);
    this.n = 0;
    this.tries = 0;
    this.audio = document.createElement('audio');
    this.audio.autoplay = true;
    this.audio.playsInline = true;
    this.audio.hidden = true;
    this.audio.onpause = () => setTimeout(() => this.play(), 300); // personne ne met le vocal en pause exprès
    document.body.append(this.audio);
    if (this.calls) this._call();
  }

  close() {
    clearTimeout(this.timer);
    clearTimeout(this.leaving);
    this.pc?.close();
    this.pc = null;
    this.audio.srcObject = null;
    this.audio.remove();
  }

  get state() {
    if (this.pc?.connectionState === 'connected') return 'ok';
    return this.tries > LOST_TRIES ? 'lost' : 'wait';
  }

  /** Vrai si l'on vient de l'entendre. À interroger souvent. */
  get loud() {
    if (this.pc?.getReceivers()[0]?.getSynchronizationSources?.()[0]?.audioLevel > LOUD) this.heard = Date.now();
    return Date.now() - this.heard < HOLD_MS;
  }

  /** Les navigateurs mobiles mettent parfois le son en pause : à rappeler lors d'un appui ou au retour sur la page. */
  play() { if (this.pc && this.audio.srcObject && this.audio.paused) this.audio.play().catch(() => { /* au prochain appui */ }); }

  /** Le son qui part de mon micro, entre 0 et 1. */
  async sending() {
    const stats = await this.pc?.getSenders()[0]?.getStats();
    return [...(stats?.values() || [])].find((s) => s.type === 'media-source')?.audioLevel || 0;
  }

  swap(track) { return this.pc?.getSenders()[0]?.replaceTrack(track); }

  _open() {
    this.pc?.close();
    this.tries++;
    const pc = new RTCPeerConnection({ iceServers: this.ice });
    this.pc = pc;
    const track = this.track();
    pc.addTrack(track, new MediaStream([track]));
    pc.ontrack = (e) => { this.audio.srcObject = e.streams[0]; this.play(); };
    pc.onconnectionstatechange = () => {
      if (this.pc !== pc) return;
      const now = pc.connectionState;
      if (now === 'connected') { this.tries = 0; clearTimeout(this.timer); }
      if (now === 'failed') this._again(Math.min(30000, 2000 * this.tries));
      if (now === 'disconnected') this._again(BLINK_MS);
    };
    return pc;
  }

  _again(ms) {
    if (!this.calls) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this._call(), ms);
  }

  async _call() {
    const pc = this._open();
    const n = ++this.n;
    this._again(ANSWER_MS);
    try {
      await pc.setLocalDescription(await pc.createOffer());
      await this._post(pc, n);
    } catch { /* on rappellera */ }
  }

  async _post(pc, n) {
    await gathered(pc);
    if (this.pc === pc) await this.send({ n, sdp: pc.localDescription.sdp });
  }

  /** Reçoit la dernière lettre de l'autre ; la même peut arriver plusieurs fois. */
  async hear({ n, sdp }) {
    try {
      if (this.calls) {
        if (n !== this.n || this.answered === n) return;
        this.answered = n;
        await this.pc.setRemoteDescription({ type: 'answer', sdp });
        return;
      }
      if (!(n > this.n)) return;
      this.n = n;
      const pc = this._open();
      await pc.setRemoteDescription({ type: 'offer', sdp });
      await pc.setLocalDescription(await pc.createAnswer());
      await this._post(pc, n);
    } catch { /* liaison abandonnée entre-temps, ou lettre illisible : l'appelant rappellera */ }
  }
}

export class Talk {
  /** ctx : { net, code, stun, relay, notify(texte), onAir(bool) : j'entre au vocal ou j'en sors, onCut() : micro coupé par l'appareil } */
  constructor(ctx) {
    Object.assign(this, ctx);
    this.me = this.net.uid;
    this.state = 'off'; // 'off', 'joining' ou 'on'
    this.id = null; // change à chaque entrée au vocal : les autres savent qu'il faut refaire la liaison
    this.muted = false;
    this.silenced = false;
    this.mics = {};
    this.seated = {};
    this.mail = {};
    this.peers = new Map();
    this.last = Promise.resolve();
    this.waits = DEAF_MS;
    this.stopMics = this.net.watchMics(this.code, (mics) => { this.mics = mics; this._sync(); });
    this.timer = setInterval(() => { this._watchMic(); this._paint(); }, 70);
    this.wake = () => {
      if (document.hidden) return;
      this.peers.forEach((peer) => peer.play());
    };
    document.addEventListener('visibilitychange', this.wake);
    document.addEventListener('click', this.wake);
  }

  destroy() {
    this.leave();
    clearInterval(this.timer);
    this.stopMics();
    document.removeEventListener('visibilitychange', this.wake);
    document.removeEventListener('click', this.wake);
  }

  /** Chaque écran prête l'élément de son bouton. */
  mount(button) {
    this.button = button;
    button.hidden = false;
    button.onclick = () => this.tap();
    this._paint();
  }

  seat(players) { this.seated = players; this._sync(); }

  /** art : l'artefact posé sur ma carte. Le Masque du Silence coupe le micro, comme il ferme le chat. */
  update({ pub, art }) {
    const silenced = gag(pub.phase, art) === 'silence';
    if (silenced === this.silenced) return;
    this.silenced = silenced;
    this._mic();
  }

  /** La liaison avec la base est revenue : elle avait oublié notre présence. */
  link(up) { if (up && this.state === 'on') this._tell().catch(() => {}); }

  // ---------- mon micro ----------
  get open() { return !this.muted && !this.silenced; }

  tap() {
    if (this.state === 'off') { this.join(); return; }
    if (this.state !== 'on') return;
    if (this.silenced) { this.notify('Le Masque du Silence est posé sur ta carte : ton micro reste coupé jusqu’à la fin du vote.'); return; }
    this.muted = !this.muted;
    this._mic();
  }

  _mic() {
    if (this.track) this.track.enabled = this.open;
    if (this.state === 'on') this._tell().catch(() => {});
    this._paint();
  }

  /** Dit aux autres où j'en suis. Une écriture à la fois : la dernière dit toujours vrai. */
  _tell() {
    const told = this.last.then(() => this.net.setMic(this.code, this.id && { id: this.id, on: this.open }));
    this.last = told.catch(() => {});
    return told;
  }

  async _listen() {
    const stream = await navigator.mediaDevices.getUserMedia(AUDIO);
    const [track] = stream.getAudioTracks();
    track.enabled = this.open;
    return track;
  }

  async join() {
    if (this.state !== 'off') return;
    if (!window.RTCPeerConnection || !navigator.mediaDevices?.getUserMedia) {
      this.notify('Ce navigateur ne permet pas le vocal. Ouvre la page dans Safari ou Chrome.');
      return;
    }
    const id = newId();
    this.id = id;
    this.state = 'joining';
    this.muted = false;
    this.onAir(true);
    this._paint();
    try {
      const track = await this._listen();
      if (this.id !== id) { track.stop(); return; }
      this.track = track;
      this.ice = await iceServers(this.stun, this.relay);
      if (this.id === id) await this._tell();
      if (this.id !== id) return;
      this.state = 'on';
      this.stopMail = this.net.watchCalls(this.code, (mail) => { this.mail = mail; this._sync(); });
      this._sync();
    } catch (e) {
      if (this.id !== id) return;
      this.leave();
      this.notify(micTrouble(e));
    }
  }

  leave() {
    if (this.state === 'off') return;
    this.state = 'off';
    this.id = null;
    this.stopMail?.();
    this.stopMail = null;
    this.mail = {};
    this.peers.forEach((peer) => peer.close());
    this.peers.clear();
    this.track?.stop();
    this.track = null;
    this.onAir(false);
    this._tell().catch(() => { /* hors ligne : la base l'effacera d'elle-même */ });
    this._paint();
  }

  /** Le téléphone m'a repris le micro : un appel, une autre appli, ou un défaut de Safari. */
  get deaf() { return this.state === 'on' && (this.track.readyState === 'ended' || this.track.muted); }

  /** Il ne le rend pas toujours : on le redemande, de moins en moins souvent. */
  _watchMic() {
    const now = Date.now();
    if (!this.deaf) { this.retryAt = null; this.waits = DEAF_MS; return; }
    if (!this.retryAt) this.onCut();
    if (document.hidden || this.renewing) return;
    this.retryAt ??= now + this.waits;
    if (now < this.retryAt) return;
    this.waits = Math.min(60000, this.waits * 2);
    this.retryAt = now + this.waits;
    this._renew();
  }

  async _renew() {
    this.renewing = true;
    const { id } = this;
    try {
      this.track.stop();
      const track = await this._listen();
      if (this.id !== id) { track.stop(); return; }
      this.track = track;
      await Promise.all([...this.peers.values()].map((peer) => peer.swap(track)));
    } catch (e) {
      if (this.id === id && e.name === 'NotAllowedError') { this.leave(); this.notify(micTrouble(e)); }
    } finally { this.renewing = false; }
  }

  // ---------- les autres ----------
  _sync() {
    if (this.state === 'on') {
      for (const [uid, peer] of this.peers) {
        const mic = this.mics[uid];
        if (!this.seated[uid] || (mic && mic.id !== peer.id)) this._drop(uid);
        else if (mic) { clearTimeout(peer.leaving); peer.leaving = null; } else peer.leaving ??= setTimeout(() => this._drop(uid), GONE_MS); // la base l'a perdu de vue, mais le son passe peut-être encore
      }
      for (const [uid, { id }] of Object.entries(this.mics)) {
        if (uid === this.me || !this.seated[uid]) continue;
        if (!this.peers.has(uid)) {
          this.peers.set(uid, new Peer({
            id, calls: this.me < uid, ice: this.ice, track: () => this.track,
            send: (letter) => this.net.call(this.code, uid, JSON.stringify({ ...letter, from: this.id, to: id })),
          }));
        }
        let letter = null;
        try { letter = JSON.parse(this.mail[uid] ?? null); } catch { /* lettre illisible */ }
        if (letter?.to === this.id && letter.from === id) this.peers.get(uid).hear(letter);
      }
    }
    this._paint();
  }

  _drop(uid) {
    this.peers.get(uid).close();
    this.peers.delete(uid);
  }

  // ---------- affichage ----------
  /** Mon propre micro s'éclaire aussi quand je parle : on sait tout de suite s'il capte. */
  _heardMe() {
    const now = Date.now();
    const peer = [...this.peers.values()].find((p) => p.state === 'ok');
    if (peer && !this.asking) {
      this.asking = true;
      peer.sending().then((level) => { if (level > LOUD) this.heardMe = Date.now(); }).catch(() => {}).finally(() => { this.asking = false; });
    }
    return now - this.heardMe < HOLD_MS;
  }

  /** Un petit micro près de chaque joueur au vocal ; il s'éclaire quand on l'entend. */
  _paint() {
    for (const el of document.querySelectorAll('[data-mic]')) {
      const uid = el.dataset.mic;
      const mic = this.seated[uid] && (uid !== this.me || this.state === 'on') ? this.mics[uid] : null;
      el.hidden = !mic;
      if (!mic) continue;
      const mine = uid === this.me;
      const on = mine ? this.open : mic.on;
      const peer = this.peers.get(uid);
      const link = mine || this.state !== 'on' ? 'ok' : peer?.state || 'wait';
      el.dataset.link = link;
      el.classList.toggle('loud', on && link === 'ok' && (mine ? this._heardMe() : !!peer?.loud));
      if (link === 'lost' && !peer.told) {
        peer.told = true;
        this.notify(`La liaison vocale avec ${this.seated[uid].name} ne passe pas : vos deux réseaux n’arrivent pas à se joindre.`);
      }
      el.classList.toggle('shut', !on);
      el.title = link === 'lost' ? 'Liaison vocale impossible' : link === 'wait' ? 'Liaison vocale en cours' : on ? 'Micro ouvert' : 'Micro coupé';
      put(el, on ? ICON.mic : ICON.micOff);
    }
    if (!this.button) return;
    const others = Object.keys(this.mics).filter((uid) => uid !== this.me && this.seated[uid]).length;
    const [icon, short, long] = this.state === 'joining' ? ['mic', '…', 'Connexion au vocal…']
      : this.state === 'off' ? ['mic', 'Vocal', `Rejoindre le vocal${others ? ` (${others})` : ''}`]
        : this.deaf ? ['micOff', 'Interrompu', 'Micro repris par le téléphone…']
        : this.silenced ? ['micOff', 'Silence', 'Masque du Silence : micro coupé']
          : this.muted ? ['micOff', 'Muet', 'Micro coupé, toucher pour parler'] : ['mic', 'Ouvert', 'Micro ouvert, toucher pour couper'];
    this.button.classList.toggle('live', this.state === 'on' && this.open && !this.deaf);
    this.button.setAttribute('aria-label', long);
    put(this.button, html`${ICON[icon]}<span class="mic-short">${short}</span><span class="mic-long">${long}</span>`);
  }
}

function micTrouble(e) {
  if (e.name === 'NotAllowedError' || e.name === 'SecurityError') return 'Le micro n’est pas autorisé. Autorise-le pour ce site dans les réglages du navigateur, puis réessaie.';
  if (e.name === 'NotFoundError') return 'Aucun micro trouvé sur cet appareil.';
  if (e.name === 'NotReadableError' || e.name === 'AbortError') return 'Le micro est déjà pris par une autre appli, peut-être un appel.';
  if (e.reason === 'rules') return 'Le vocal n’est pas encore activé : il faut republier les règles de la base Firebase.';
  return e.message;
}
