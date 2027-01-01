// Cartes, médaillons et marques tels qu'ils sont montrés en ligne.
// Les dessins de ../cards.js et ../art.js ont des identifiants neufs à chaque appel : on garde celui de chaque
// emplacement (slot), pour ne pas redessiner l'écran quand rien n'a changé.
import { ROLE_BY_ID, TEAMS, MARKS } from '../data.js';
import { roleArt, markArt } from '../art.js';
import { cardFace, cardBack } from '../cards.js';
import { DETAILS, winText } from '../details.js';
import { html, raw, ICON } from './dom.js';

const drawn = new Map();
function once(key, draw) {
  if (!drawn.has(key)) drawn.set(key, raw(draw()));
  return drawn.get(key);
}
export const face = (slot, id, variant = 'tiny') => once(`face ${slot} ${id} ${variant}`, () => cardFace(id, { variant, label: false }));
export const back = (slot) => once(`back ${slot}`, () => cardBack({ label: false }));
export const medal = (slot, id) => once(`medal ${slot} ${id}`, () => roleArt(id));
export const token = (slot, id) => once(`token ${slot} ${id}`, () => markArt(id));

/** Carte qui peut se retourner : le dos, et la face si on a le droit de la voir. */
export const flipCard = (slot, id, variant) => html`<span class="pc"><span class="pc-in"><span class="pc-side pc-back">${back(slot)}</span>${id ? flipFace(slot, id, variant) : ''}</span></span>`;
export const flipFace = (slot, id, variant) => html`<span class="pc-side pc-front">${face(slot, id, variant)}</span>`;

/** Ce qu'il faut savoir d'un rôle : pouvoir et condition de victoire. */
export const roleFacts = (id) => {
  const r = ROLE_BY_ID[id];
  const d = DETAILS[id] || {};
  const marks = (r.marks || []).filter((m) => m !== 'clarte');
  return html`<section><h3>Pouvoir</h3><p>${d.power || r.desc}</p></section>
    <section><h3>Victoire</h3><p>${winText(r)}</p></section>
    ${marks.map((m) => html`<section><h3>${MARKS[m].name}</h3><p>${MARKS[m].note}</p></section>`)}`;
};

/** Fiche complète d'un rôle, à ouvrir dans une feuille. */
export const roleSheet = (id) => {
  const r = ROLE_BY_ID[id];
  return html`<div class="sheet-top"><h2>${r.name}</h2><button class="icon-btn" data-act="close" aria-label="Fermer la fiche">${ICON.close}</button></div>
    <div class="sheet-card">${face('sheet', id, 'full')}</div>
    ${DETAILS[id]?.flavor ? html`<p class="sheet-flavor">« ${DETAILS[id].flavor} »</p>` : ''}
    <p class="sheet-chips"><span class="tag team-${r.team}">${TEAMS[r.team].name}</span></p>
    ${roleFacts(id)}<p></p>`;
};
