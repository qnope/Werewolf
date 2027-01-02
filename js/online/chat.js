// Le chat à l'écran : une barre sur la page, qui montre le dernier message, et la conversation dans une feuille.
// Il suit le joueur du salon au dénouement, et disparaît la nuit.
import { html, put, openSheet, clock, ICON } from './dom.js';
import { gag, SAY_MAX, cleanSay } from './chatlog.js';
import { Composer } from './composer.js';

const RETRY_MS = 5000;

export class Chat {
  /** ctx : { me: mon identifiant, now(), send([numéro, texte ou phrase toute prête]) : promesse } */
  constructor(ctx) {
    Object.assign(this, ctx);
    this.outbox = []; // mes messages pas encore publiés, dans l'ordre : [id, ce qui voyage, ce qui s'affiche]
    this.draft = '';
    this.read = 0; // numéro du dernier message lu
    this.lastId = 0;
    this.composer = new Composer({ say: (phrase, text) => this._post(phrase, text), onChange: () => this._paint() });
  }

  destroy() {
    clearTimeout(this.retry);
    this.sheet?.close();
  }

  /** Chaque écran prête l'élément de sa barre. */
  mount(bar) {
    this.bar = bar;
    bar.onclick = () => this.open();
  }

  /**
   * art : l'artefact posé sur ma carte ; phrases : mes phrases toutes prêtes, quand des joueurs simulés écoutent.
   * Un créateur resté à une ancienne version du site n'envoie pas pub.chat, ou pas phrases.
   */
  update({ pub, art, phrases }) {
    const turned = this.pub?.phase !== pub.phase;
    const list = pub.chat || [];
    this.pub = pub;
    this.why = pub.chat ? gag(pub.phase, art) : 'off';
    while (this.outbox.length && list.some((m) => m.by === this.me && m.id === this.outbox[0][0])) this.outbox.shift();
    if (this.why && this.outbox.length) { // arrivé trop tard : le texte redevient un brouillon
      this.draft = cleanSay([...this.outbox.map(([, , text]) => text), this.draft].join(' '));
      this.outbox = [];
    }
    this.bar.hidden = this.why === 'off' || this.why === 'night';
    // L'histoire avance : on revient à la table, et le brouillon attend.
    if (this.bar.hidden || (turned && pub.phase !== 'lobby')) this.sheet?.close();
    this.composer.update({ pub, me: pub.players?.findIndex((p) => p.id === this.me), phrases: this.why ? null : phrases });
    this._pump();
    this._paint();
  }

  // ---------- envoi ----------
  get pending() { return this.outbox[0]; }

  say(text) {
    const clean = cleanSay(text);
    if (clean) this._post(clean, clean);
  }

  _post(words, text) {
    // Plus grand que tous mes numéros précédents, même si l'heure de l'appareil a changé entre-temps.
    const mine = (this.pub.chat || []).filter((m) => m.by === this.me).map((m) => m.id);
    this.lastId = Math.max(Math.round(this.now()), this.lastId + 1, ...mine.map((id) => id + 1));
    this.outbox.push([this.lastId, words, text]);
    this._pump();
    this._paint();
  }

  /** Un seul message voyage à la fois. Sans nouvelles, on le renvoie : son numéro évite de le publier deux fois. */
  _pump() {
    const next = this.pending;
    if (next === this.flying) return;
    this.flying = next;
    clearTimeout(this.retry);
    if (!next) return;
    const go = () => {
      this.retry = setTimeout(go, RETRY_MS);
      this.send(next.slice(0, 2)).catch(() => { /* hors ligne : l'écran le dit déjà */ });
    };
    go();
  }

  // ---------- affichage ----------
  _paint() {
    const { chat: list = [], round } = this.pub;
    const last = list.at(-1);
    if (this.sheet) this.read = last?.n || 0;
    const unread = list.filter((m) => m.n > this.read && m.by !== this.me).length;
    put(this.bar, html`${ICON.chat}<span class="chat-last">${last ? html`<b>${this._name(last)}</b> ${last.text}` : 'Écrire à la table'}</span>${unread ? html`<span class="chat-new" aria-label="${unread} à lire">${unread}</span>` : ''}`);
    if (!this.sheet) return;

    const { log, form, note } = this;
    const all = [...list, ...this.outbox.map(([id, , text]) => ({ id, text, by: this.me, round, waiting: true }))];
    const low = log.scrollHeight - log.scrollTop - log.clientHeight < 60; // qui relit plus haut n'est pas dérangé
    const fresh = put(log, all.length ? html`${all.map((m, i) => {
      const before = all[i - 1];
      const turn = m.round !== (before?.round ?? 1);
      return html`${turn ? html`<li class="chat-round">Manche ${m.round}</li>` : ''}<li class="${m.by === this.me ? 'mine' : ''} ${m.waiting ? 'waiting' : ''}">${turn || before?.by !== m.by ? html`<b>${this._name(m)}</b>` : ''}<p>${m.text}</p></li>`;
    })}` : html`<li class="chat-empty">Personne n’a encore rien écrit.</li>`);
    const resized = this.composer.paint();
    form.hidden = !!this.why || !!this.composer.phrase;
    note.hidden = !this.why;
    if ((low && (fresh || resized)) || (fresh && this.outbox.length)) log.scrollTop = log.scrollHeight;
    this._tick();
  }

  _name(m) { return m.by === this.me ? 'Toi' : m.who; }

  /** La feuille cache la table : le temps qui reste s'y lit aussi. */
  _tick() {
    const { phase, clock: time } = this.pub;
    const label = { day: 'Discussion', vote: 'Vote' }[phase];
    put(this.time, html`${label || ''} ${label && this.now() >= time.from ? clock(time.until - this.now()) : ''}`);
  }

  open() {
    if (this.sheet || this.bar.hidden) return;
    const view = window.visualViewport;
    // Le clavier du téléphone recouvre le bas de la page : la feuille se pose juste au-dessus, dans la place qui reste.
    const fit = () => {
      if (view.scale > 1.01) return; // on a seulement zoomé
      const size = [Math.max(0, window.innerHeight - view.height - view.offsetTop), view.height].map((px) => `${Math.round(px)}px`);
      if (String(size) === String(this.size)) return;
      this.size = size;
      sheet.el.style.setProperty('--keys', size[0]);
      sheet.el.style.setProperty('--view', size[1]);
      this.log.scrollTop = this.log.scrollHeight;
    };
    const sheet = openSheet(html`<div class="sheet-top"><h2>Chat</h2><span class="chat-time"></span><button class="icon-btn" data-act="close" aria-label="Fermer">${ICON.close}</button></div>
      <ul class="chat-log" role="log" aria-label="Messages"></ul>
      <p class="chat-note muted">Le Masque du Silence est posé sur ta carte : tu peux lire, mais pas écrire, jusqu’à la fin du vote.</p>
      <section class="says" aria-label="Phrases toutes prêtes" hidden></section>
      <form class="chat-form"><input class="text-input" name="text" maxlength="${SAY_MAX}" autocomplete="off" enterkeyhint="send" placeholder="Ton message" aria-label="Ton message"><button class="btn primary" type="submit" aria-label="Envoyer">${ICON.send}</button></form>`, {
      className: 'chat-sheet',
      onTap: (act, btn) => this.composer.tap(act, btn),
      onClose: () => {
        this.sheet = null;
        clearInterval(ticking);
        view?.removeEventListener('resize', fit);
        view?.removeEventListener('scroll', fit);
      },
    });
    const find = (sel) => sheet.el.querySelector(sel);
    Object.assign(this, { sheet, size: null, log: find('.chat-log'), form: find('form'), note: find('.chat-note'), time: find('.chat-time') });
    this.composer.mount(find('.says'));
    const input = this.form.elements.text;
    input.value = this.draft;
    input.oninput = () => { this.draft = input.value; };
    this.form.onsubmit = (e) => {
      e.preventDefault();
      const text = input.value;
      input.value = '';
      this.draft = '';
      input.focus(); // le clavier reste ouvert
      this.say(text);
    };
    this.form.querySelector('button').onmousedown = (e) => e.preventDefault(); // toucher « Envoyer » ne ferme pas le clavier
    view?.addEventListener('resize', fit);
    view?.addEventListener('scroll', fit);
    this._paint();
    const ticking = setInterval(() => this._tick(), 250);
    this.log.scrollTop = this.log.scrollHeight;
    if (matchMedia('(pointer: fine)').matches) input.focus(); // sur téléphone, on laisse d'abord lire
  }
}
