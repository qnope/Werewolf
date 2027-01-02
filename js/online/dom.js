// Petits outils d'affichage du mode en ligne.
// Les pseudos viennent d'autres personnes : html`…` échappe donc tout ce qu'on y insère, sauf ce que raw() signale comme sûr.

class Markup {
  constructor(text) { this.text = text; }
  toString() { return this.text; }
}

/** Espaces insécables de la typographie française : jamais de « : » ou de « ! » seul en début de ligne. */
const tidy = (text) => text.replace(/ ([:;!?»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const raw = (text) => new Markup(String(text));
const part = (v) => {
  if (v == null || v === false) return '';
  if (Array.isArray(v)) return v.map(part).join('');
  return v instanceof Markup ? v.text : tidy(String(v)).replace(/[&<>"']/g, (c) => ESCAPES[c]);
};
export const html = (strings, ...vals) => new Markup(strings.reduce((out, s, i) => out + tidy(s) + (i < vals.length ? part(vals[i]) : ''), ''));

const shown = new WeakMap();
/** Remplace le contenu d'un élément, seulement s'il a changé : un appui en cours n'est pas interrompu. */
export function put(el, markup) {
  const text = String(markup);
  if (shown.get(el) === text) return false;
  shown.set(el, text);
  el.innerHTML = text;
  return true;
}

export const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`;
export const list = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} et ${names.at(-1)}`);
export const clock = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

const icon = (body) => raw(`<svg viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`);
const stroke = (d, w = 2) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
export const ICON = {
  close: icon(stroke('M6 6l12 12M18 6L6 18', 2.2)),
  back: icon(stroke('M15 5l-7 7 7 7', 2.2)),
  sound: icon('<path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/>' + stroke('M16 8.5a5 5 0 010 7M18.5 6a8.5 8.5 0 010 12', 1.8)),
  mute: icon('<path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/>' + stroke('M16.5 9.5l5 5M21.5 9.5l-5 5', 1.8)),
  share: icon(stroke('M12 15V4M8 7.5L12 3.5l4 4M6 11H5v9h14v-9h-1')),
  book: icon(stroke('M5 4.5h10.5a3 3 0 013 3V20H8a3 3 0 01-3-3zM5 17a3 3 0 013-3h10.5M9 8.5h5.5', 1.8)),
  cards: icon(stroke('M4 7.5l8-2.6 4 12.2-8 2.6zM14.5 5H20v13h-2.2', 1.8)),
  check: icon(stroke('M5 12.5l4.5 4.5L19 7.5', 2.6)),
  chat: icon(stroke('M4 5h16v11h-8.5L7 20v-4H4zM8 9h8M8 12h5', 1.8)),
  mic: icon(stroke('M12 3.500a3 3 0 013 3V11a3 3 0 01-6 0V6.500a3 3 0 013-3zM5.500 11a6.500 6.500 0 0013 0M12 17.500v3', 2)),
  micOff: icon(stroke('M9 6a3 3 0 016 .5V11l-.2 1M9 9.500V11a3 3 0 004 2.800M5.500 11a6.500 6.500 0 009.800 5.600M18.500 11a6.500 6.500 0 01-.9 3.300M12 17.500v3M4 3.500l16 17', 2)),
  send: icon(stroke('M4 12h15M13 6l6 6-6 6', 2.4)),
  plus: icon(stroke('M12 5v14M5 12h14', 2.4)),
  bot: icon(stroke('M7 9h10a2 2 0 012 2v6a2 2 0 01-2 2H7a2 2 0 01-2-2v-6a2 2 0 012-2zM12 9V5.5M9.5 13v1.5M14.5 13v1.5') + '<circle cx="12" cy="4" r="1.700" fill="currentColor"/>'),
  bell: icon(stroke('M6 16.5V11a6 6 0 0112 0v5.5l1.5 2h-15zM10 21h4', 1.9)),
};

/**
 * Ouvre une feuille par-dessus l'écran. onTap(action, bouton) reçoit les appuis sur [data-act] ; « close » la ferme.
 * Retourne { el, put, close }.
 */
export function openSheet(markup, { onTap = () => {}, onClose = () => {}, className = '', sticky = false } = {}) {
  const el = document.createElement('dialog');
  el.className = `sheet ${className}`;
  // La feuille reçoit elle-même le focus : sinon, c'est son premier bouton qui s'allume tout seul.
  el.tabIndex = -1;
  el.autofocus = true;
  document.body.append(el);
  const sheet = {
    el,
    put: (next) => put(el, next),
    close: () => { if (el.open) el.close(); },
  };
  sheet.put(markup);
  el.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-act]');
    if (btn) { if (btn.dataset.act === 'close') sheet.close(); else onTap(btn.dataset.act, btn); return; }
    const box = el.getBoundingClientRect();
    const outside = e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom;
    if (outside && e.target === el && !sticky) sheet.close(); // appui sur le fond assombri
  });
  el.addEventListener('cancel', (e) => { if (sticky) e.preventDefault(); });
  el.addEventListener('close', () => { el.remove(); onClose(); });
  el.showModal();
  el.focus();
  return sheet;
}

/** Message bref en haut de l'écran. */
export function toast(markup, ms = 4500) {
  let box = document.querySelector('.toasts');
  if (!box) {
    box = document.createElement('div');
    box.className = 'toasts';
    box.setAttribute('role', 'status');
  }
  // Une feuille ouverte passe devant tout le reste : le message doit y être accroché pour rester visible.
  ([...document.querySelectorAll('dialog[open]')].at(-1) || document.body).append(box);
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = String(markup);
  box.append(el);
  setTimeout(() => el.remove(), ms);
}
