// Cartes à jouer en SVG : cadre doré, bandeau de nom, illustration, jeton d'ordre, camp et pouvoir.
// cardFace(id, opts) et cardBack() partagent le même format (viewBox 0 0 300 420).
// Chaque appel fabrique des identifiants neufs : rappelez la fonction pour chaque carte affichée
// plutôt que de recopier la même chaîne plusieurs fois dans la page.
import { roleScene, markParts, nextId } from './art.js';
import { ROLE_BY_ID, TEAMS } from './data.js';

export const CARD_W = 300;
export const CARD_H = 420;

const PALETTE = {
  village: { a: '#17424a', b: '#081a1f', accent: '#6fd0c2' },
  wolves: { a: '#2c2057', b: '#0d0820', accent: '#a994f0' },
  vampires: { a: '#581326', b: '#19050b', accent: '#f0718a' },
  solo: { a: '#5a3f17', b: '#1c1205', accent: '#f0bd62' },
  back: { a: '#1d2657', b: '#080b20', accent: '#efd48a' },
};
const FONT = "Georgia, 'Iowan Old Style', 'Times New Roman', serif";
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

function wrap(text, max) {
  const lines = [];
  let line = '';
  for (const word of text.split(' ')) {
    if (line && (line + ' ' + word).length > max) { lines.push(line); line = word; } else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  return lines;
}

function baseDefs(u, pal) {
  return `<linearGradient id="${u}g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff6cf"/><stop offset=".35" stop-color="#e6c566"/><stop offset=".7" stop-color="#a67c1f"/><stop offset="1" stop-color="#e6c566"/></linearGradient>`
    + `<linearGradient id="${u}t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${pal.a}"/><stop offset="1" stop-color="${pal.b}"/></linearGradient>`
    + `<linearGradient id="${u}pa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbf3d6"/><stop offset="1" stop-color="#d8c288"/></linearGradient>`
    + `<pattern id="${u}p" width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0h18v18" fill="none" stroke="${pal.accent}" stroke-width=".7" opacity=".28"/><circle cx="9" cy="9" r="1" fill="${pal.accent}" opacity=".22"/></pattern>`;
}

function shell(u) {
  const corner = `<g fill="none" stroke="url(#${u}g)" stroke-width="1.6" stroke-linecap="round"><path d="M17 40q0-23 23-23"/><path d="M17 52q3-32 35-35"/><path d="M22 22l9 9"/></g><circle cx="20" cy="20" r="2.4" fill="url(#${u}g)"/>`;
  return `<rect width="300" height="420" rx="20" fill="url(#${u}g)"/>`
    + `<rect x="5" y="5" width="290" height="410" rx="16" fill="url(#${u}t)"/><rect x="5" y="5" width="290" height="410" rx="16" fill="url(#${u}p)"/>`
    + `<rect x="10.5" y="10.5" width="279" height="399" rx="12" fill="none" stroke="url(#${u}g)" stroke-width="1.2"/>`
    + corner + `<g transform="translate(300 0) scale(-1 1)">${corner}</g><g transform="translate(0 420) scale(1 -1)">${corner}</g><g transform="translate(300 420) scale(-1 -1)">${corner}</g>`;
}

function open(label) {
  return `<svg viewBox="0 0 300 420" xmlns="http://www.w3.org/2000/svg" ${label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"'} focusable="false">`;
}

const PHASE_GLYPH = {
  dusk: '<path d="M-9 3a9 9 0 0118 0z" fill="#ffb73a"/><path d="M-13 3h26M-9 7h18M-5 11h10" stroke="#ffb73a" stroke-width="1.6" stroke-linecap="round"/><path d="M0-10v-3M-9-5l-2-2M9-5l2-2" stroke="#ffb73a" stroke-width="1.6" stroke-linecap="round"/>',
  night: '<path d="M2-10a10 10 0 100 20 7 10 0 110-20z" fill="#f8eec2"/><circle cx="8" cy="-6" r="1.2" fill="#f8eec2"/><circle cx="10" cy="3" r=".9" fill="#f8eec2"/>',
  none: '<path d="M-9 0q9 8 18 0" stroke="#d6dcf5" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M-6 4l-1.5 3M0 5.5v3.5M6 4l1.5 3" stroke="#d6dcf5" stroke-width="1.6" stroke-linecap="round"/>',
};

/**
 * Face d'une carte de rôle.
 * opts.variant : 'full' (nom, illustration, camp, pouvoir), 'mini' (sans le texte du pouvoir : pour les grilles)
 *                ou 'tiny' (illustration seule dans son cadre : lisible dès 50 px de large).
 * opts.label   : texte alternatif ; faux pour une carte décorative. Par défaut, le nom du rôle.
 */
export function cardFace(id, opts = {}) {
  const role = ROLE_BY_ID[id];
  if (!role) return cardBack(opts);
  const variant = opts.variant || 'full';
  const u = nextId();
  const pal = PALETTE[role.team] || PALETTE.village;
  const scene = roleScene(id, u);
  const label = opts.label === false ? '' : opts.label || role.name;
  const win = variant === 'tiny' ? { x: 17, y: 17, w: 266, h: 386, r: 10 } : { x: 32, y: 76, w: 236, h: variant === 'mini' ? 290 : 236, r: 44 };
  const windowPath = `M${win.x} ${win.y + win.h}V${win.y + win.r}q0-${win.r} ${win.r}-${win.r}h${win.w - 2 * win.r}q${win.r} 0 ${win.r} ${win.r}v${win.h - win.r}z`;
  const marks = (role.marks || []).filter((m) => m !== 'clarte' || role.id === 'pretre').slice(0, 2).map((m, i) => ({ ...markParts(m, `${u}k${i}`), i }));

  let out = open(label) + `<defs>${baseDefs(u, pal)}${scene.defs}${marks.map((m) => m.defs).join('')}<clipPath id="${u}w"><path d="${windowPath}"/></clipPath></defs>` + shell(u);

  // illustration dans sa fenêtre
  out += `<g clip-path="url(#${u}w)"><svg x="${win.x}" y="${win.y}" width="${win.w}" height="${win.h}" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">${scene.body}</svg></g>`
    + `<path d="${windowPath}" fill="none" stroke="#000" stroke-width="6" opacity=".35"/><path d="${windowPath}" fill="none" stroke="url(#${u}g)" stroke-width="3.2"/>`
    + `<path d="${windowPath}" fill="none" stroke="#fff" stroke-width=".8" opacity=".35" transform="translate(0 -1)"/>`;

  if (variant === 'tiny') {
    return `${out}<rect x="17" y="17" width="266" height="386" rx="10" fill="none" stroke="${pal.accent}" stroke-width="5" opacity=".9"/></svg>`;
  }

  // bandeau du nom
  const size = role.name.length <= 9 ? 27 : role.name.length <= 13 ? 23 : role.name.length <= 20 ? 18.5 : 15.2;
  out += `<path d="M36 24h228l13 20-13 20H36L23 44z" fill="#000" opacity=".4" transform="translate(0 3)"/>`
    + `<path d="M36 24h228l13 20-13 20H36L23 44z" fill="url(#${u}pa)" stroke="url(#${u}g)" stroke-width="2"/>`
    + `<path d="M40 29h220l9.5 15-9.5 15H40l-9.5-15z" fill="none" stroke="#8f6a17" stroke-width=".8" opacity=".7"/>`
    + `<text x="150" y="${44 + size * 0.34}" text-anchor="middle" font-family="${FONT}" font-weight="700" font-size="${size}" fill="#2a1f05" letter-spacing=".4">${esc(role.name)}</text>`;

  // jeton d'ordre (ou œil fermé pour les rôles qui ne se réveillent pas) et phase
  const gem = (cx, inner) => `<circle cx="${cx}" cy="94" r="24" fill="#000" opacity=".4"/><circle cx="${cx}" cy="92" r="23" fill="url(#${u}g)"/><circle cx="${cx}" cy="92" r="19.5" fill="${pal.b}"/><circle cx="${cx}" cy="92" r="19.5" fill="none" stroke="${pal.accent}" stroke-width="1" opacity=".7"/>` + `<g transform="translate(${cx} 92)">${inner}</g>`;
  if (role.phase && role.order) {
    const order = role.order.replace('-', '−');
    out += gem(50, `<text y="${order.length > 2 ? 5.5 : 7}" text-anchor="middle" font-family="${FONT}" font-weight="700" font-size="${order.length > 2 ? 16 : 20}" fill="#fff">${order}</text>`);
    out += gem(250, PHASE_GLYPH[role.phase]);
  } else {
    out += gem(50, PHASE_GLYPH.none);
  }

  // marques liées au rôle, posées sur le bas de l'illustration
  const baseY = win.y + win.h;
  marks.forEach((m) => {
    out += `<g transform="translate(${228 - m.i * 40} ${baseY - 44})"><rect x="1" y="3" width="36" height="36" rx="9" fill="#000" opacity=".45"/><svg width="36" height="36" viewBox="0 0 32 32">${m.body}</svg></g>`;
  });

  // camp
  const teamY = baseY + (variant === 'mini' ? 30 : 27);
  const team = (TEAMS[role.team]?.short || '').toUpperCase();
  const half = team.length * 6.1 + 8;
  out += `<text x="150" y="${teamY}" text-anchor="middle" font-family="${FONT}" font-weight="700" font-size="14.5" fill="${pal.accent}" letter-spacing="3.2">${esc(team)}</text>`
    + `<g fill="${pal.accent}"><path d="M${150 - half - 12} ${teamY - 5}l5-5 5 5-5 5z"/><path d="M${150 + half + 2} ${teamY - 5}l5-5 5 5-5 5z"/></g>`
    + `<path d="M34 ${teamY - 5}H${150 - half - 18}M${150 + half + 18} ${teamY - 5}H266" stroke="${pal.accent}" stroke-width="1" opacity=".55"/>`;

  // pouvoir
  if (variant === 'full') {
    const lines = wrap(role.desc, 37).slice(0, 3);
    const top = baseY + 52 - (lines.length - 1) * 2;
    out += `<text text-anchor="middle" font-family="${FONT}" font-size="14.2" fill="#f2ead2">${lines.map((l, i) => `<tspan x="150" y="${top + i * 18}">${esc(l)}</tspan>`).join('')}</text>`;
  }
  return `${out}</svg>`;
}

/** Dos de carte, pour les cartes face cachée. opts.label : texte alternatif (par défaut « Carte face cachée »). */
export function cardBack(opts = {}) {
  const u = nextId();
  const pal = PALETTE.back;
  const label = opts.label === false ? '' : opts.label || 'Carte face cachée';
  const claw = (x) => `<path d="M${x} 168q-7 46 5 88q5-44-5-88z" fill="url(#${u}g)"/>`;
  return open(label) + `<defs>${baseDefs(u, pal)}<radialGradient id="${u}r"><stop offset="0" stop-color="#3a4aa0"/><stop offset="1" stop-color="#0b1030"/></radialGradient></defs>` + shell(u)
    + `<rect x="24" y="24" width="252" height="372" rx="8" fill="none" stroke="url(#${u}g)" stroke-width="2.4"/>`
    + `<path d="M150 40l96 170-96 170-96-170z" fill="#000" opacity=".28"/><path d="M150 40l96 170-96 170-96-170z" fill="none" stroke="url(#${u}g)" stroke-width="1.6"/>`
    + `<circle cx="150" cy="210" r="78" fill="url(#${u}g)"/><circle cx="150" cy="210" r="72" fill="url(#${u}r)"/><circle cx="150" cy="210" r="66" fill="none" stroke="url(#${u}g)" stroke-width="1" stroke-dasharray="2 5"/>`
    + `<path d="M162 158a54 54 0 100 104 40 54 0 110-104z" fill="#f8eec2" opacity=".95"/>`
    + claw(128) + claw(150) + claw(172)
    + `<g fill="#f8eec2">${[[92, 176, 2.2], [206, 236, 1.8], [196, 168, 1.4], [104, 250, 1.6], [150, 150, 1.2], [150, 272, 1.2]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>`
    + `<g fill="url(#${u}g)"><path d="M150 52l7 14-7 14-7-14z"/><path d="M150 340l7 14-7 14-7-14z"/><path d="M60 210l10-7 10 7-10 7z"/><path d="M220 210l10-7 10 7-10 7z"/></g>`
    + `</svg>`;
}
