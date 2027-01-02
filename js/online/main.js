// Entrée du mode en ligne : créer ou rejoindre une partie, puis passer du salon à la table.
import { FIREBASE_CONFIG, STUN, RELAY_URL } from './config.js';
import { Net, cleanCode, cleanName, CODE_LENGTH } from './net.js';
import { Host } from './host.js';
import { Lobby } from './lobby.js';
import { Game } from './game.js';
import { Chat } from './chat.js';
import { Talk } from './talk.js';
import { Narrator, onIOS, RESTING } from './narrator.js';
import { medal } from './deckview.js';
import { html, raw, openSheet, toast, ICON } from './dom.js';

// Les tests branchent ici un Firebase local et accélèrent la partie.
const TEST = globalThis.__WEREWOLF_ONLINE__ || {};
const CONFIG = TEST.config || FIREBASE_CONFIG;
const KEY = 'werewolf.online.v1';

const memory = {
  read() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } },
  write(more) { try { localStorage.setItem(KEY, JSON.stringify({ ...this.read(), ...more })); } catch { /* stockage indisponible */ } },
};

const TITLE = document.title;
/** Page en arrière-plan : l'arrivée d'un joueur s'affiche au moins dans le titre de l'onglet. */
function knock(name) {
  if (!document.hidden) return;
  document.title = `${name} a rejoint la table !`;
  document.addEventListener('visibilitychange', () => { document.title = TITLE; }, { once: true });
}

/**
 * ctx : { root, intent: 'create' | 'join' | 'resume', code, settings, keepAwake(bool), exit() }.
 * Retourne la fonction qui quitte l'écran.
 */
export function openOnline(ctx) {
  const session = new Session(ctx);
  session.open();
  return () => session.close();
}

class Session {
  constructor({ root, intent, code = '', settings = {}, keepAwake = () => {}, exit }) {
    Object.assign(this, { root, intent, settings, keepAwake, exit });
    this.code = cleanCode(code);
    this.narrator = new Narrator({ ...settings, on: memory.read().sound !== false });
    this.pace = TEST.pace || 1;
    // Jamais en touchant le bouton du vocal : sur iPhone, ce premier son couperait le micro qui s'ouvre.
    this.unlock = (e) => { if (!e.target.closest?.('.mic')) this.narrator.unlock(); };
    document.addEventListener('click', this.unlock, { capture: true });
  }

  open() {
    if (!CONFIG) { this._notReady(); return; }
    if (this.intent === 'resume') this._resume(); else this._form();
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    document.removeEventListener('click', this.unlock, { capture: true });
    this._unseat();
    this.narrator.close();
    this.net?.close().catch(() => {});
    this.keepAwake(false);
    this._address('');
  }

  /** Quitte la table en cours, sans fermer la liaison. */
  _unseat() {
    this.stopWatch?.();
    this.stopWatch = null;
    this.host?.stop();
    this.host = null;
    this.chat?.destroy();
    this.chat = null;
    this.talk?.destroy();
    this.talk = null;
    this.screen?.destroy();
    this.screen = null;
    this.room = null;
    document.querySelectorAll('dialog.sheet[open]').forEach((sheet) => sheet.close());
  }

  /** Le code reste dans l'adresse de la page : la recharger ramène à la table. */
  _address(code) { history.replaceState(null, '', `${location.pathname}${location.search}${code ? `#${code}` : ''}`); }

  // ---------- entrée ----------
  _frame(body) {
    this.root.className = 'app view-online view-entry';
    this.root.innerHTML = String(html`<header class="online-top"><button class="icon-btn" data-act="exit" aria-label="Revenir à l’accueil">${ICON.back}</button><p class="phase">En ligne</p><span></span></header>${body}`);
    this.root.onclick = (e) => { if (e.target.closest('[data-act="exit"]')) this.exit(); };
  }

  _notReady() {
    this._frame(html`<div class="entry"><div class="entry-art">${medal('entry', 'narrator')}</div><h1>Bientôt autour de la table</h1><p class="muted">Le mode en ligne est prêt, mais il n’est pas encore relié à sa base Firebase.</p></div>`);
  }

  _form(error = '') {
    this._unseat();
    this._address('');
    this.keepAwake(false);
    const join = this.intent !== 'create';
    const past = memory.read();
    const code = this.code || (join && Date.now() - (past.at || 0) < 6 * 3600 * 1000 ? past.code : '');
    this._frame(html`<form class="entry" novalidate><div class="entry-art">${medal('entry', join ? 'village' : 'narrator')}</div>
      <h1>${join ? 'Rejoindre la partie' : 'Créer une partie'}</h1>
      <p class="muted">${join ? 'Entre le code donné par la personne qui a créé la partie.' : 'Tu recevras un code à donner aux autres joueurs.'}</p>
      <label class="field"><span>Ton pseudo</span><input class="text-input" name="name" maxlength="16" autocomplete="nickname" autocapitalize="words" spellcheck="false" enterkeyhint="${join ? 'next' : 'go'}" value="${past.name || ''}"></label>
      ${join ? html`<label class="field"><span>Code de la partie</span><input class="text-input code-input" name="code" maxlength="12" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="go" value="${code}" placeholder="${'•'.repeat(CODE_LENGTH)}"></label>` : ''}
      <p class="notice" role="alert" ${error ? '' : raw('hidden')}>${error}</p>
      <button class="btn primary" type="submit">${join ? 'Rejoindre la partie' : 'Créer la partie'}</button></form>`);
    const form = this.root.querySelector('form');
    form.elements.code?.addEventListener('input', (e) => {
      const tidy = cleanCode(e.target.value);
      if (tidy !== e.target.value) e.target.value = tidy;
    });
    form.onsubmit = (e) => { e.preventDefault(); this._submit(form, join); };
  }

  async _submit(form, join) {
    const button = form.querySelector('[type="submit"]');
    const alert = form.querySelector('[role="alert"]');
    const fail = (text, field) => {
      alert.hidden = false;
      alert.textContent = text;
      button.disabled = false;
      button.textContent = join ? 'Rejoindre la partie' : 'Créer la partie';
      field?.focus();
    };
    const name = cleanName(form.elements.name.value);
    const code = cleanCode(form.elements.code?.value);
    if (!name) { fail('Choisis un pseudo, pour que les autres te reconnaissent.', form.elements.name); return; }
    if (join && code.length !== CODE_LENGTH) { fail(`Le code compte ${CODE_LENGTH} lettres.`, form.elements.code); return; }
    alert.hidden = true;
    button.disabled = true;
    button.textContent = 'Connexion…';
    memory.write({ name });
    try {
      await this._connect();
      if (join) { await this._sit(code, await this.net.join(code, name)); return; }
      const { hosted } = memory.read();
      if (hosted) this.net.destroy(hosted).catch(() => {}); // on ne laisse pas traîner sa partie précédente
      const fresh = await this.net.create(name);
      memory.write({ hosted: fresh });
      await this._sit(fresh, { host: true });
    } catch (e) {
      if (this.closed) return;
      this._unseat();
      this._address('');
      fail(e.message);
    }
  }

  /** La page a été rechargée, ou ouverte par une invitation : on reprend sa place si on en avait une. */
  async _resume() {
    this._frame(html`<div class="entry"><div class="entry-art">${medal('entry', 'village')}</div><h1>Retour à la table…</h1><p class="muted">Partie ${this.code}</p></div>`);
    try {
      await this._connect();
      await this._sit(this.code, await this.net.join(this.code, ''));
    } catch (e) { if (!this.closed) this._form(e.reason === 'name' ? '' : e.message); }
  }

  async _connect() {
    if (this.net) return;
    const net = await Net.connect(CONFIG, { emulators: TEST.emulators });
    if (this.closed) { net.close().catch(() => {}); throw new Error('fermé'); }
    this.net = net;
  }

  // ---------- à table ----------
  async _sit(code, { host }) {
    if (this.closed) return;
    this.code = code;
    memory.write({ code, at: Date.now() });
    this._address(code);
    this.keepAwake(true);
    this.room = { online: null, pub: null, priv: null, link: true };
    this.news = [];
    this.chat = new Chat({ me: this.net.uid, now: () => this.net.now(), send: (say) => this.net.say(code, say) });
    this.talk = new Talk({ net: this.net, code, stun: TEST.stun || STUN, relay: RELAY_URL, notify: (text) => toast(html`${text}`, 7000), onAir: (on) => this._onAir(on), onCut: () => { if (this.narrator.speaking) this._restNarrator(); } });
    if (host) await this._lead();
    const keep = (part) => (value) => { this.room[part] = value; this._render(); };
    this.stopWatch = this.net.watch(code, {
      players: (players) => { this.host?.seat(players); this.talk?.seat(players); },
      online: keep('online'), public: keep('pub'), private: keep('priv'),
      link: (up) => { this.host?.link(up); this.talk?.link(up); keep('link')(up); },
      gone: () => this._gone(),
    });
  }

  /** J'entre au vocal, ou j'en sors. */
  _onAir(on) {
    if (!on) this.narrator.rest(false);
    else if (onIOS()) this._restNarrator();
  }

  _restNarrator() {
    if (this.narrator.speaks) toast(html`${RESTING}`, 7000);
    this.narrator.rest(true);
  }

  /** Cet appareil conduit la partie. */
  async _lead() {
    const host = new Host({
      net: this.net, code: this.code, pace: this.pace, settings: this.settings.play,
      on: {
        change: () => this._render(),
        arrival: (player) => { this.narrator.chime(); knock(player.name); this.news.push(player); this._render(); },
        lost: () => this._lost(),
      },
    });
    this.host = host;
    await host.start();
  }

  _lost() {
    this.host = null;
    this._render();
    const sheet = openSheet(html`<h2>Partie ouverte ailleurs</h2><p>Un autre onglet conduit maintenant la partie. Garde-en un seul ouvert pour que l’histoire se déroule bien.</p>
      <div class="sheet-actions"><button class="btn ghost" data-act="close">Laisser l’autre onglet</button><button class="btn primary" data-act="take">Conduire d’ici</button></div>`, {
      onTap: async () => {
        sheet.close();
        try { await this._lead(); this.host.seat(await this.net.read(`games/${this.code}/players`) || {}); } catch (e) { toast(html`${e.message}`); }
      },
    });
  }

  async _gone() {
    const { code } = this;
    this._unseat();
    this.intent = 'join';
    let over = false;
    try { over = !(await this.net.read(`games/${code}/meta`)); } catch { /* hors ligne : on garde l'autre message */ }
    if (this.closed) return;
    if (over) { this.code = ''; memory.write({ code: '' }); }
    this._form(over ? 'Le créateur a fermé la partie.' : 'Tu n’es plus à cette table : elle est complète, ou son créateur t’a fait quitter la partie.');
  }

  _render() {
    const { room } = this;
    if (!room?.pub || !room.online || this.closed) return;
    const Screen = room.pub.phase === 'lobby' ? Lobby : Game;
    if (!(this.screen instanceof Screen)) {
      this.screen?.destroy();
      this.screen = new Screen({
        root: this.root, code: this.code, net: this.net, me: this.net.uid, narrator: this.narrator, pace: this.pace,
        getHost: () => this.host, menu: () => this._menu(), share: () => this._share(), onSound: (sound) => memory.write({ sound }),
      });
      this.chat.mount(this.screen.at.chat);
      this.talk?.mount(this.screen.at.mic);
    }
    const bots = room.pub.players.filter((p) => p.bot).map((p) => [p.id, true]); // un joueur simulé ne se déconnecte jamais
    this.screen.update({ ...room, online: { ...room.online, ...Object.fromEntries(bots), [this.net.uid]: room.link } });
    this.chat.update({ pub: room.pub, art: room.priv?.art, phrases: room.priv?.phrases });
    this.talk?.update({ pub: room.pub, art: room.priv?.art });
    if (this.screen.arrival) this.news.splice(0).forEach((player) => this.screen.arrival(player));
  }

  async _share() {
    const url = `${location.origin}${location.pathname}#${this.code}`;
    const text = `Rejoins ma partie de Loup-Garou. Code : ${this.code}`;
    try {
      if (navigator.share) { await navigator.share({ title: 'Werewolf', text, url }); return; }
      await navigator.clipboard.writeText(`${text}\n${url}`);
      toast(html`Invitation copiée : colle-la dans votre conversation.`);
    } catch (e) { if (e.name !== 'AbortError') toast(html`Donne simplement le code ${this.code}.`); }
  }

  _menu() {
    const playing = this.room?.pub?.phase !== 'lobby' && this.room?.pub?.phase !== 'end';
    const { host } = this;
    const sheet = openSheet(html`<h2>${host ? 'Ta partie' : 'Quitter la table ?'}</h2>
      <p class="muted">${host ? 'Si tu fermes la partie, elle s’arrête pour tout le monde.' : playing ? 'La manche continuera sans toi, et tu ne pourras revenir qu’à la prochaine.' : 'Tu pourras revenir avec le code.'}</p>
      <div class="menu">${this.talk?.state === 'on' ? html`<button class="btn ghost" data-act="quiet">Quitter le vocal</button>` : ''}${host && playing ? html`<button class="btn ghost" data-act="lobby">Arrêter la manche et revenir au salon</button>` : ''}
        <button class="btn no" data-act="leave">${host ? 'Fermer la partie pour tout le monde' : 'Quitter la table'}</button>
        <button class="btn ghost" data-act="close">Continuer à jouer</button></div>`, {
      onTap: (act) => { sheet.close(); if (act === 'quiet') this.talk?.leave(); else if (act === 'lobby') this.host?.lobby().catch((e) => toast(html`${e.message}`)); else this._leave(); },
    });
  }

  async _leave() {
    const { code, host, net } = this;
    this._unseat();
    memory.write({ code: '' });
    try { await (host ? net.destroy(code) : net.leave(code)); } catch { /* hors ligne : la partie expirera d'elle-même */ }
    this.exit();
  }
}
