// Illustrations originales, dessinées en SVG pour cette appli (aucune image du jeu n'est reprise).
// Chaque rôle est une petite scène : un décor, un personnage ombré, ses accessoires et une ambiance.
// roleArt(id) la présente en médaillon ; roleScene(id) la fournit brute, pour les cartes (js/cards.js).

const INK = '#1b1824';
export const TEAM_SKY = {
  village: ['#63b5aa', '#1d4c55', '#0b2128'],
  wolves: ['#6f59ad', '#251b47', '#0c0818'],
  vampires: ['#b43c51', '#4b1121', '#19060b'],
  solo: ['#c99a4f', '#5c3c15', '#1e1306'],
  narrator: ['#4059a6', '#141c45', '#06091a'],
  day: ['#ffe6a6', '#f2a552', '#b5602a'],
};
let uid = 0;
/** Préfixe unique : deux illustrations dans la même page ne partagent jamais un identifiant. */
export const nextId = () => `lg${(uid++).toString(36)}-`;

// ---------- outils ----------
const r1 = (v) => Math.round(v * 10) / 10;
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const at = (x, y, s, inner, r = 0) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">${inner}</g>`;
const flip = (inner) => `<g transform="translate(100 0) scale(-1 1)">${inner}</g>`;
const both = (inner) => inner + flip(inner);
const tidy = (svg) => svg.replace(/(\d+\.\d\d)\d+/g, '$1');

function defs(u, team) {
  const [a, b, c] = TEAM_SKY[team] || TEAM_SKY.narrator;
  return `<radialGradient id="${u}sky" cx="50%" cy="30%" r="85%"><stop offset="0" stop-color="${a}"/><stop offset=".6" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></radialGradient>`
    + `<radialGradient id="${u}vig" cx="50%" cy="45%" r="72%"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".62"/></radialGradient>`
    + `<radialGradient id="${u}glow"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>`
    + `<linearGradient id="${u}lit" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".32"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".34"/></linearGradient>`
    + `<linearGradient id="${u}fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".6"/></linearGradient>`
    + `<linearGradient id="${u}gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff6cf"/><stop offset=".45" stop-color="#e2bf5e"/><stop offset="1" stop-color="#8f6a17"/></linearGradient>`;
}

// ---------- décors ----------
const sky = (u) => `<rect width="100" height="100" fill="url(#${u}sky)"/>`;
const vignette = (u) => `<rect width="100" height="100" fill="url(#${u}vig)"/>`;
const glow = (u, x, y, r, o = 1) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#${u}glow)" opacity="${o}"/>`;
const halo = (x, y, r, color, o = 1) => `<g fill="${color}" opacity="${o}"><circle cx="${x}" cy="${y}" r="${r}" opacity=".12"/><circle cx="${x}" cy="${y}" r="${r1(r * 0.66)}" opacity=".18"/><circle cx="${x}" cy="${y}" r="${r1(r * 0.36)}" opacity=".3"/></g>`;
const sparkle = (x, y, s = 1, color = '#fff', o = 1) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0-1.6Q.25-.25 1.6 0 .25.25 0 1.6-.25.25-1.6 0-.25-.25 0-1.6z" fill="${color}" opacity="${o}"/>`;
const sparkles = (pts, color = '#fff') => pts.map(([x, y, s = 1, o = 0.9]) => sparkle(x, y, s, color, o)).join('');
const dots = (pts, color, o = 1) => `<g fill="${color}" opacity="${o}">${pts.map(([x, y, r = 1]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>`;

function starfield(seed, n = 26, maxY = 62) {
  const r = rng(seed);
  let out = '';
  for (let i = 0; i < n; i++) {
    const x = r1(r() * 100);
    const y = r1(r() * maxY);
    const s = r1(0.3 + r() * 0.7);
    const o = r1(0.35 + r() * 0.6);
    out += i % 6 === 0 ? sparkle(x, y, r1(s * 2.2), '#fff', o) : `<circle cx="${x}" cy="${y}" r="${s}" fill="#fff" opacity="${o}"/>`;
  }
  return out;
}

function moon(u, x, y, r, crescent = false) {
  const body = crescent
    ? `<path d="M${x} ${y - r}a${r} ${r} 0 1 0 0 ${2 * r}a${r1(r * 0.66)} ${r} 0 1 1 0 ${-2 * r}z" fill="#f8eec2"/>`
    : `<circle cx="${x}" cy="${y}" r="${r}" fill="#f8eec2"/><g fill="#d9c98c" opacity=".75"><circle cx="${r1(x - r * 0.3)}" cy="${r1(y - r * 0.25)}" r="${r1(r * 0.2)}"/><circle cx="${r1(x + r * 0.35)}" cy="${r1(y + r * 0.1)}" r="${r1(r * 0.26)}"/><circle cx="${r1(x - r * 0.1)}" cy="${r1(y + r * 0.5)}" r="${r1(r * 0.14)}"/><circle cx="${r1(x + r * 0.15)}" cy="${r1(y - r * 0.55)}" r="${r1(r * 0.1)}"/></g>`;
  return glow(u, x, y, r * 2.6, 0.5) + body;
}

function pines(seed, baseY, h, color, n = 9) {
  const r = rng(seed);
  let d = '';
  for (let i = 0; i < n; i++) {
    const x = r1((i + r() * 0.7 - 0.2) * (100 / (n - 1)));
    const hh = h * (0.6 + r() * 0.55);
    const w = hh * 0.2;
    for (let k = 0; k < 3; k++) {
      const ty = r1(baseY - hh + k * hh * 0.26);
      const hw = r1(w * (0.55 + 0.38 * k));
      d += `M${x} ${ty}l${hw} ${r1(hh * 0.44)}h${-2 * hw}z`;
    }
    d += `M${r1(x - 0.7)} ${r1(baseY - hh * 0.1)}h1.4V${baseY + 2}h-1.4z`;
  }
  return `<path d="${d}" fill="${color}"/>`;
}

const hills = (y, color, amp = 6) => `<path d="M0 100V${y}q25-${amp} 50 0t50 0v${100 - y}z" fill="${color}"/>`;
const fog = (y, o = 0.16) => `<g fill="#fff" opacity="${o}"><ellipse cx="22" cy="${y}" rx="30" ry="5"/><ellipse cx="70" cy="${y + 4}" rx="36" ry="6"/><ellipse cx="48" cy="${y + 9}" rx="44" ry="5"/></g>`;
const clouds = (y, color = '#fff', o = 0.25) => `<g fill="${color}" opacity="${o}"><path d="M-4 ${y}q6-7 14-3 5-8 14-3 9-3 12 6z"/><path d="M60 ${y + 6}q5-6 12-3 6-7 14-2 8-2 12 5z"/></g>`;
const rays = (x, y, color = '#fff', o = 0.08) => `<g fill="${color}" opacity="${o}"><path d="M${x} ${y}L${x - 46} 104h18z"/><path d="M${x} ${y}L${x - 12} 104h16z"/><path d="M${x} ${y}L${x + 22} 104h20z"/></g>`;

function castle(x, baseY, s, color, win = '#ffd98a') {
  return at(x, baseY, s,
    `<path d="M-24 6V-16h3v-3h3v3h3v-3h3v3h3V-6h5V-30h-3l7-11 7 11h-3V-6h5v-12h3v-3h3v3h3v-3h3v3h3V6z" fill="${color}"/>`
    + `<path d="M-.5-41v-7l6 2.5-6 2.5" fill="#c2213a"/>`
    + `<g fill="${win}"><rect x="-1.5" y="-26" width="3" height="5" rx="1.5"/><rect x="-18" y="-11" width="2.4" height="4" rx="1.2"/><rect x="15.5" y="-9" width="2.4" height="4" rx="1.2"/><rect x="-1.5" y="-14" width="3" height="4" rx="1.5" opacity=".6"/></g>`);
}

function houses(baseY, color, win = '#ffd98a') {
  return at(0, baseY, 1,
    `<path d="M4 6V-8l8-7 8 7V6zM24 6V-12l7-6 7 6V6zM44 6V-6l9-8 9 8V6zM66 6V-14l8-7 8 7V6zM84 6V-7l7-6 7 6V6z" fill="${color}"/>`
    + `<path d="M27-15v-8h3v5.4zM70-18v-8h3v5.4z" fill="${color}"/>`
    + `<g fill="${win}"><rect x="10" y="-5" width="3.4" height="4"/><rect x="29" y="-8" width="3.4" height="4"/><rect x="51" y="-3" width="3.4" height="4"/><rect x="72" y="-10" width="3.4" height="4"/><rect x="89" y="-3" width="3" height="3.6"/></g>`);
}

function curtains(color, dark, o = 1) {
  return `<g opacity="${o}">` + both(`<path d="M0 0h24q-7 28-3 56t-9 48H0z" fill="${color}"/><path d="M6 0q-3 40 1 104M14 0q-5 36-1 70t-5 34" stroke="${dark}" stroke-width="1.6" fill="none" opacity=".6"/><path d="M21 0q-6 28-3 56" stroke="#fff" stroke-width=".8" fill="none" opacity=".2"/>`)
    + `<path d="M0 0h100v7q-8 7-17 0-8 7-17 0-8 7-16 0-8 7-17 0-8 7-17 0-8 7-16 0z" fill="${dark}"/><path d="M0 7q8 7 16 0 9 7 17 0 9 7 17 0 8 7 16 0 9 7 17 0 9 7 17 0" stroke="#e2bf5e" stroke-width=".9" fill="none"/></g>`;
}

const candle = (x, y, s = 1) => at(x, y, s, `<circle cy="-3" r="7" fill="#ffcf5a" opacity=".2"/><rect x="-1.6" y="0" width="3.2" height="11" rx=".8" fill="#f2ead2"/><path d="M-1.6 2.5q1.6 1.5 3.2 0" stroke="#cfc6a8" stroke-width=".6" fill="none"/><path d="M0-6.5q2.6 3.4 0 6-2.6-2.6 0-6z" fill="#ffb73a"/><path d="M0-4q1.2 1.7 0 3-1.2-1.3 0-3z" fill="#fff3b0"/>`);

// ---------- accessoires ----------
const heart = (fill = '#e8476a') => `<path d="M0 9C-4 5-10 2-10-4c0-6 8-7 10-2 2-5 10-4 10 2 0 6-6 9-10 13z" fill="${fill}"/><path d="M-7-4c0-3 3-4 5-2" stroke="#fff" stroke-width="1.2" fill="none" stroke-linecap="round" opacity=".55"/>`;
const dagger = () => `<path d="M0-17l3.4 17h-6.8z" fill="#e8eef5"/><path d="M0-17l3.4 17H0z" fill="#9aa6b6"/><path d="M0-14v12" stroke="#fff" stroke-width=".5" opacity=".7"/><rect x="-6.5" y="0" width="13" height="2.8" rx="1.4" fill="#d9ad30"/><rect x="-1.8" y="2.8" width="3.6" height="8" rx="1.2" fill="#5b3a1e"/><path d="M-1.8 5h3.6M-1.8 7.5h3.6" stroke="#3a2412" stroke-width=".7"/><circle cy="11.5" r="1.8" fill="#d9ad30"/>`;
const bat = (fill = '#17131f') => `<path d="M0 2c-2-4-5-5-7-3-3-4-8-4-12-1 4 0 5 3 5 6 3-2 5-1 6 2 2-2 5-2 8 2 3-4 6-4 8-2 1-3 3-4 6-2 0-3 1-6 5-6-4-3-9-3-12 1-2-2-5-1-7 3z" fill="${fill}"/><path d="M-2-1l-1-3 2 1.5 1-1 1 1 2-1.5-1 3z" fill="${fill}"/>`;
const ghost = () => `<path d="M-8 10V-2a8 8 0 0116 0v12l-4-3-4 3-4-3z" fill="#f4f7ff"/><path d="M-8 10V-2a8 8 0 018-8v17l-4-3z" fill="#cfd8ee" opacity=".6"/><circle cx="-3" cy="-2" r="1.7" fill="${INK}"/><circle cx="3" cy="-2" r="1.7" fill="${INK}"/><ellipse cx="0" cy="3" rx="1.7" ry="2.3" fill="${INK}"/>`;
const zzz = () => `<g fill="none" stroke="#e9e2ff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M0 0h7l-7 8h7"/><path d="M11-9h5l-5 6h5" stroke-width="1.6"/><path d="M19-15h3.5l-3.5 4h3.5" stroke-width="1.3"/></g>`;

// ---------- visages ----------
function eyes(kind = 'open', o = {}) {
  const iris = o.iris || '#5b4636';
  const skin = o.skin || '#f2c9a3';
  const pair = (f) => f(43, 1) + f(57, -1);
  const ball = (x, rx = 3.9, ry = 2.9) => `<ellipse cx="${x}" cy="46" rx="${rx}" ry="${ry}" fill="#fff"/><circle cx="${x}" cy="46.2" r="${r1(ry * 0.8)}" fill="${iris}"/><circle cx="${x}" cy="46.2" r="${r1(ry * 0.38)}" fill="${INK}"/><circle cx="${x - 0.9}" cy="45.3" r=".75" fill="#fff"/>`;
  const lid = (x) => `<path d="M${x - 4.3} 45.4q4.3-3.8 8.6 0" stroke="${INK}" stroke-width="1.1" fill="none" stroke-linecap="round"/>`;
  const lash = (x, s) => (o.lash ? `<path d="M${x - 4.3 * s} 45.4l${-1.6 * s}-1.4M${x - 3.4 * s} 44.3l${-1.2 * s}-1.7" stroke="${INK}" stroke-width=".8" stroke-linecap="round"/>` : '');
  switch (kind) {
    case 'none': return '';
    case 'wide': return pair((x) => `<circle cx="${x}" cy="46" r="5" fill="#fff"/><circle cx="${x}" cy="46.3" r="2.5" fill="${iris}"/><circle cx="${x}" cy="46.3" r="1.2" fill="${INK}"/><circle cx="${x - 1}" cy="45.2" r=".9" fill="#fff"/><circle cx="${x}" cy="46" r="5" fill="none" stroke="${INK}" stroke-width=".6" opacity=".5"/>`);
    case 'tired': return pair((x, s) => `<path d="M${x - 5} 50.5q5 3.6 10 0" stroke="#7d5a8c" stroke-width="2" fill="none" opacity=".55"/>${ball(x, 4.2, 3.2)}<path d="M${x - 4.5} 45.2q4.5-4.2 9 0v1q-4.5-1.8-9 0z" fill="${skin}"/>${lid(x)}${lash(x, s)}`);
    case 'sly': return pair((x, s) => `<path d="M${x - 4.8} 46.2q4.8-4 9.6 0-4.8 2.8-9.6 0z" fill="#fff"/><circle cx="${x + 1.5}" cy="45.9" r="1.9" fill="${iris}"/><circle cx="${x + 1.5}" cy="45.9" r=".9" fill="${INK}"/><path d="M${x - 4.8} 46.2q4.8-4 9.6 0" stroke="${INK}" stroke-width="1.2" fill="none" stroke-linecap="round"/>${lash(x, s)}`);
    case 'closed': return pair((x) => `<path d="M${x - 4} 46q4 3 8 0" stroke="${INK}" stroke-width="1.6" fill="none" stroke-linecap="round"/>${o.lash ? `<path d="M${x - 3} 47.6l-.8 1.5M${x} 48.2v1.6M${x + 3} 47.6l.8 1.5" stroke="${INK}" stroke-width=".7" stroke-linecap="round"/>` : ''}`);
    case 'happy': return pair((x) => `<path d="M${x - 4} 47q4-4.4 8 0" stroke="${INK}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`);
    case 'glow': return pair((x) => `${halo(x, 46, 6.5, iris)}<circle cx="${x}" cy="46" r="2.6" fill="${iris}"/><circle cx="${x - 0.8}" cy="45.2" r=".8" fill="#fff" opacity=".9"/>`);
    default: return pair((x, s) => ball(x) + lid(x) + lash(x, s));
  }
}

function brows(kind = 'soft', color = '#4a3324') {
  const st = (d, w = 1.6) => `<path d="${d}" stroke="${color}" stroke-width="${w}" fill="none" stroke-linecap="round"/>`;
  switch (kind) {
    case 'none': return '';
    case 'angry': return st('M38 39.6l8.4 2.8M62 39.6l-8.4 2.8', 2.1);
    case 'sad': return st('M38.4 41.8l8-2.6M61.6 41.8l-8-2.6');
    case 'raised': return st('M38.6 39.8q4.2-3 8.4-.6M53 39.2q4.2-2.4 8.4.6');
    case 'flat': return st('M39 41h8M53 41h8', 1.8);
    case 'thick': return st('M38.6 41q4.2-2.6 8.4-.6M61.4 41q-4.2-2.6-8.4-.6', 2.8);
    default: return st('M38.8 41q4.2-2.6 8.2-.6M61.2 41q-4.2-2.6-8.2-.6');
  }
}

function mouth(kind = 'smile', lip = '#a3453f') {
  const line = (d, w = 1.7) => `<path d="${d}" stroke="${lip}" stroke-width="${w}" fill="none" stroke-linecap="round"/>`;
  switch (kind) {
    case 'none': return '';
    case 'flat': return line('M45 58.2h10');
    case 'frown': return line('M44 59.6q6-4.8 12 0');
    case 'smirk': return line('M45 58.2q6 2.6 11-3');
    case 'grin': return `<path d="M42 55q8 9.4 16 0z" fill="#fff" stroke="${lip}" stroke-width="1.1" stroke-linejoin="round"/><path d="M46 55.2v3.6M50 55.4v4.4M54 55.2v3.6" stroke="${lip}" stroke-width=".5" opacity=".6"/>`;
    case 'fangs': return `<path d="M42.5 55q7.5 7.4 15 0z" fill="#4a0a14"/><path d="M47.5 59.2q2.5-1.4 5 0-2.5 1.5-5 0z" fill="#c2405a"/><path d="M45 55.8l1.7 4.6 1.7-4zM51.6 56.4l1.7 4 1.7-4.6z" fill="#fff"/>`;
    case 'o': return `<ellipse cx="50" cy="58" rx="3" ry="3.6" fill="#5a1f1f"/>`;
    case 'lips': return `<path d="M44.6 57q2.7-2.2 5.4-.6 2.7-1.6 5.4.6-5.4 4.8-10.8 0z" fill="${lip}"/><path d="M44.6 57q5.4 1.4 10.8 0" stroke="#000" stroke-width=".5" fill="none" opacity=".35"/>`;
    default: return line('M44 56.4q6 5 12 0') + `<path d="M46.5 60.6q3.5 1.2 7 0" stroke="${lip}" stroke-width=".8" fill="none" opacity=".35" stroke-linecap="round"/>`;
  }
}

const TORSO = 'M10 104C10 83 27 75 50 75s40 8 40 29z';
const shine = (d, o = 0.28, w = 1.2) => `<path d="${d}" stroke="#fff" stroke-width="${w}" fill="none" stroke-linecap="round" opacity="${o}"/>`;
const crease = (d, o = 0.22, w = 1) => `<path d="${d}" stroke="#000" stroke-width="${w}" fill="none" stroke-linecap="round" opacity="${o}"/>`;

function person(u, o = {}) {
  const skin = o.skin || '#f2c9a3';
  const shade = o.shade || '#d3a078';
  return [
    o.back || '',
    o.hairBack || '',
    `<path d="${TORSO}" fill="${o.top || '#3b4a6b'}"/><path d="${TORSO}" fill="url(#${u}lit)"/>`,
    o.cloth || '',
    `<path d="M43.5 58h13v16q-6.5 6-13 0z" fill="${shade}"/><path d="M43.5 61q6.5 8 13 0v5q-6.5 6-13 0z" fill="#000" opacity=".2"/>`,
    o.collar || '',
    o.noEars ? '' : both(`<ellipse cx="33" cy="48" rx="3.8" ry="4.8" fill="${skin}"/><path d="M32.2 45.6q-1.8 2.4 0 5" stroke="${shade}" stroke-width="1" fill="none" stroke-linecap="round"/>`),
    `<ellipse cx="50" cy="46" rx="17" ry="20" fill="${skin}"/><ellipse cx="50" cy="46" rx="17" ry="20" fill="url(#${u}lit)"/>`,
    `<path d="M34 52q3 12.5 16 13.5 13-1 16-13.5-1.5 14-16 14t-16-14z" fill="#000" opacity=".1"/>`,
    o.under || '',
    o.noNose ? '' : `<path d="M50.6 45q-2.8 6.4-1.8 8 1.9 1.3 3.8 0" fill="none" stroke="${shade}" stroke-width="1.3" stroke-linecap="round"/>`,
    o.blush ? both(`<ellipse cx="38.5" cy="53.5" rx="3.4" ry="2.2" fill="${o.blush}" opacity=".5"/>`) : '',
    o.hair || '',
    eyes(o.eyes, { iris: o.iris, skin, lash: o.lash }),
    brows(o.brows, o.browColor),
    mouth(o.mouth, o.lip),
    o.face || '',
    o.hat || '',
    o.front || '',
  ].join('');
}

const hairShort = (c) => `<path d="M32.5 45C31 27 41 23 50 23s19 4 17.5 22c-3-8-8-11.5-17.5-11.5S35.5 37 32.5 45z" fill="${c}"/>${shine('M37 30.5q6-4.5 13-4.5')}${crease('M44 25.5q-5 3-7 9M56 25.5q5 3 7 9', 0.25, 0.8)}`;
const hairPeak = (c) => `<path d="M32.5 47C30 27 41 22 50 22s20 5 17.5 25c-2-9-5-13-9.5-14.5l-8 8.5-8-8.5c-4.5 1.5-7.5 5.5-9.5 14.5z" fill="${c}"/>${shine('M36.5 31q6-6 13.5-6', 0.32)}${crease('M50 22v17M43 24q-4 4-6 10M57 24q4 4 6 10', 0.3, 0.7)}`;
const hairLong = (c) => `<path d="M29 48C26 24 39 19 50 19s24 5 21 29c1 12 3 22-1 34H30c-4-12-2-22-1-34z" fill="${c}"/>${crease('M33 34q-3 24-1 46M67 34q3 24 1 46M37 26q-5 28-2 54M63 26q5 28 2 54', 0.22, 1)}${shine('M34 30q-3 12-2 24', 0.2)}`;
const fringe = (c) => `<path d="M32.5 44C32 28 41 24 50 24s18 4 17.5 20c-5-7-11-9-17.5-9s-12.5 2-17.5 9z" fill="${c}"/>${shine('M37 30.5q6-4 13-4')}${crease('M42 26q-3 4-5 10M50 24.5v10M58 26q3 4 5 10', 0.22, 0.8)}`;
const beard = (c) => `<path d="M33.5 50c0 16 7 24 16.5 24s16.5-8 16.5-24c-3 6-8 8-11 7.5-3-2-8-2-11 0-3 .5-8-1.5-11-7.5z" fill="${c}"/>${crease('M40 60q1 7 5 11M50 62v11M60 60q-1 7-5 11M36 55q0 8 4 13M64 55q0 8-4 13', 0.25, 0.8)}`;
const moustache = (c) => `<path d="M50 54.5c-3-2-7-1.5-9.5 1.5 3.5 1 6.5.5 9.5-1.5zm0 0c3-2 7-1.5 9.5 1.5-3.5 1-6.5.5-9.5-1.5z" fill="${c}"/>`;
const hood = (u, c) => `<path d="M24 84C15 42 32 14 50 14s35 28 26 70l-9-4c5-27-3-46-17-46S28 53 33 80z" fill="${c}"/><path d="M24 84C15 42 32 14 50 14s35 28 26 70l-9-4c5-27-3-46-17-46S28 53 33 80z" fill="url(#${u}lit)"/>${crease('M33 80c-5-27 3-46 17-46s22 19 17 46', 0.4, 1.4)}${crease('M50 14v20M38 18q-8 14-9 40M62 18q8 14 9 40', 0.18, 0.9)}`;
const glasses = (c = '#2a2233') => `<g fill="none" stroke="${c}" stroke-width="1.6"><circle cx="43" cy="46" r="6"/><circle cx="57" cy="46" r="6"/><path d="M49 46h2M37 45l-4-1.5M63 45l4-1.5"/></g><path d="M39.5 43q2-2 4.5-2M53.5 43q2-2 4.5-2" stroke="#fff" stroke-width="1" fill="none" stroke-linecap="round" opacity=".55"/>`;
const lapels = (c, shirt = '#f4f1ea') => `<path d="M42 76l8 8 8-8 4 28H38z" fill="${shirt}"/><path d="M42 76l-7 4 9 18 6-14zM58 76l7 4-9 18-6-14z" fill="${c}"/>${crease('M35 80l9 18M65 80l-9 18', 0.3, 0.8)}`;

// ---------- loups ----------
const WOLF_HEAD = 'M22 46c0-19 14-25 28-25s28 6 28 25c0 8-6 13-11 18-4 5-6 12-9 17q-8 6-16 0c-3-5-5-12-9-17-5-5-11-10-11-18z';
function wolf(u, o = {}) {
  const fur = o.fur || '#6c7486';
  const dark = o.dark || '#3c4252';
  const light = o.light || '#c9cedb';
  const eye = o.eye || '#ffd23f';
  const inner = o.inner || '#d99aa5';
  const eyeShape = o.sleep
    ? `<path d="M33 45q5 4 11 2M67 45q-5 4-11 2" stroke="${INK}" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M35 47.5l-1 2M39 48.5l-.5 2M61 48.5l.5 2M65 47.5l1 2" stroke="${INK}" stroke-width=".8" stroke-linecap="round"/>`
    : halo(38.5, 45.5, 8, eye, 0.9) + halo(61.5, 45.5, 8, eye, 0.9)
      + both(`<path d="M31.5 41l14 5-9.5 4.5z" fill="${eye}"/><path d="M31.5 41l14 5" stroke="${INK}" stroke-width="1.5" stroke-linecap="round"/><ellipse cx="39.5" cy="45.6" rx="1.2" ry="2.4" fill="${INK}"/><circle cx="38.6" cy="44.5" r=".7" fill="#fff"/>`);
  return [
    o.back || '',
    `<path d="M6 104c2-22 18-30 44-30s42 8 44 30z" fill="${dark}"/><path d="M6 104c2-22 18-30 44-30s42 8 44 30z" fill="url(#${u}lit)"/>`,
    `<path d="M20 86l5-8 4 6 5-9 4 7 5-9 7 9 7-9 5 9 4-7 5 9 4-6 5 8q-30 13-60 0z" fill="${fur}"/>`,
    `<path d="M37 90l4-7 4 5 5-7 5 7 4-5 4 7q-13 8-26 0z" fill="${light}" opacity=".85"/>`,
    both(`<path d="M25 42L26 8l20 21z" fill="${fur}"/><path d="M29 34l1-17 9 11z" fill="${inner}"/><path d="M30 31l2-9M33 32l2-6" stroke="${fur}" stroke-width="1" stroke-linecap="round"/>`),
    `<path d="${WOLF_HEAD}" fill="${fur}"/><path d="${WOLF_HEAD}" fill="url(#${u}lit)"/>`,
    both(`<path d="M22 46c1 9 7 13 12 18l-4 1-1-4-4 2 0-5-4 0z" fill="${dark}"/>`),
    `<path d="M50 22l3.5 9-3.5 13-3.5-13z" fill="${dark}" opacity=".5"/>`,
    both(`<path d="M29.5 39q8-5.5 17 3" stroke="${dark}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`),
    both(`<path d="M27 52l5 1M28 56l5 0M30 28l3 5M36 25l2 5" stroke="${dark}" stroke-width=".9" stroke-linecap="round" opacity=".6"/>`),
    `<path d="M41 56q9-7 18 0l-2 22q-7 5-14 0z" fill="${light}"/><path d="M50 52v20" stroke="#000" stroke-width=".6" opacity=".15"/>`,
    both(`<circle cx="45" cy="66" r=".6" fill="${dark}"/><circle cx="46.5" cy="69" r=".6" fill="${dark}"/><circle cx="44" cy="70" r=".6" fill="${dark}"/>`),
    `<path d="M45 73q5-3 10 0l-5 6z" fill="${INK}"/><path d="M47 73.5q3-1.5 5 0" stroke="#fff" stroke-width=".8" fill="none" stroke-linecap="round" opacity=".6"/>`,
    o.teeth === false ? `<path d="M50 79v3M44 82q6 3 12 0" stroke="${INK}" stroke-width="1" fill="none" stroke-linecap="round"/>`
      : `<path d="M42.5 79.5q7.5 9 15 0-7.5 3-15 0z" fill="#3a0d14"/><path d="M43 80l2.2 4.6 2-3.2 2.8 3.8 2.8-3.8 2 3.2 2.2-4.6q-7 3-14 0z" fill="#fff"/>`,
    eyeShape,
    o.front || '',
  ].join('');
}

// ---------- briques de décor supplémentaires ----------
function bricks(color, o = 0.35) {
  let d = '';
  for (let y = 0, row = 0; y <= 100; y += 8, row++) {
    d += `M0 ${y}h100`;
    for (let x = row % 2 ? 8 : 0; x <= 100; x += 16) d += `M${x} ${y}v8`;
  }
  return `<path d="${d}" stroke="${color}" stroke-width=".8" fill="none" opacity="${o}"/>`;
}
const gothicWindow = (u, x, y, s, glass = '#2b3f7a') => at(x, y, s,
  `<path d="M-11 22V-4q0-14 11-18 11 4 11 18v26z" fill="#15101c"/><path d="M-9 22V-4q0-12 9-15.5 9 3.5 9 15.5v26z" fill="${glass}"/>`
  + `<circle cx="4" cy="-6" r="4.5" fill="#f8eec2" opacity=".9"/><circle cx="4" cy="-6" r="9" fill="#f8eec2" opacity=".18"/>`
  + `<path d="M0-19.5V22M-9 2h18M-9 12h18M-9-6q9-9 18 0" stroke="#15101c" stroke-width="1.4" fill="none"/>`);
const shelf = (y, color = '#3a2a1e') => `<rect x="0" y="${y}" width="100" height="2.4" fill="${color}"/><rect x="0" y="${y + 2.4}" width="100" height="1.2" fill="#000" opacity=".3"/>`;
const bottle = (x, y, c, s = 1) => at(x, y, s, `<path d="M-2.4 0V-6l1-2v-3h2.8v3l1 2V0z" fill="#d7f2ff" opacity=".35"/><path d="M-2.4 0v-4.5h4.8V0z" fill="${c}"/><rect x="-1.8" y="-12" width="3.6" height="1.5" rx=".6" fill="#8a6238"/><path d="M-1.6-5.5v4" stroke="#fff" stroke-width=".6" opacity=".6"/>`);
const cobweb = (x, y, s = 1, r = 0) => at(x, y, s, `<g fill="none" stroke="#fff" stroke-width=".5" opacity=".45"><path d="M0 0l22 4M0 0l18 12M0 0l10 19M0 0l2 22"/><path d="M6 1q1 3-5 5M12 2q1 6-11 10M18 3q0 10-17 15"/></g>`, r);
const spider = (x, y, len, s = 1) => `<path d="M${x} ${y - len}V${y}" stroke="#fff" stroke-width=".4" opacity=".5"/>` + at(x, y, s, `<g stroke="${INK}" stroke-width=".7" fill="none" stroke-linecap="round"><path d="M-1 0l-3-2M-1 1l-3.5 0M-1 2l-3 2M1 0l3-2M1 1l3.5 0M1 2l3 2"/></g><ellipse cy="1" rx="1.8" ry="2.2" fill="${INK}"/><circle cy="-1.3" r="1.1" fill="${INK}"/>`);
const feather = (c, c2 = '#fff') => `<path d="M0 0q-9-14-4-30 8 11 8 26z" fill="${c}"/><path d="M0 0q-5-14-3-28" stroke="${c2}" stroke-width=".8" fill="none"/><path d="M-2-8l-3-3M-2.6-14l-3-2.5M-2.8-20l-2.4-2.5M0-8l3-3M.6-14l2.6-3" stroke="#000" stroke-width=".5" opacity=".3"/><path d="M-4-30q1 4 .5 6" stroke="#000" stroke-width="1.6" opacity=".35"/>`;
const gear = (x, y, r, color, o = 1) => {
  let d = '';
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    d += `M${r1(x + Math.cos(a - 0.16) * r)} ${r1(y + Math.sin(a - 0.16) * r)}L${r1(x + Math.cos(a - 0.1) * r * 1.3)} ${r1(y + Math.sin(a - 0.1) * r * 1.3)}L${r1(x + Math.cos(a + 0.1) * r * 1.3)} ${r1(y + Math.sin(a + 0.1) * r * 1.3)}L${r1(x + Math.cos(a + 0.16) * r)} ${r1(y + Math.sin(a + 0.16) * r)}z`;
  }
  return `<g opacity="${o}"><path d="${d}" fill="${color}"/><circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/><circle cx="${x}" cy="${y}" r="${r1(r * 0.42)}" fill="#000" opacity=".45"/></g>`;
};
const snow = (seed, n = 40) => { const r = rng(seed); let o = ''; for (let i = 0; i < n; i++) o += `<circle cx="${r1(r() * 100)}" cy="${r1(r() * 100)}" r="${r1(0.4 + r() * 0.9)}" fill="#fff" opacity="${r1(0.4 + r() * 0.5)}"/>`; return o; };
const tarot = (x, y, r, glyph) => at(x, y, 1, `<rect x="-6" y="-9" width="12" height="18" rx="1.5" fill="#f6f0dc" stroke="#8a6238" stroke-width=".8"/><rect x="-4.6" y="-7.6" width="9.2" height="15.2" rx=".8" fill="none" stroke="#c9a227" stroke-width=".5"/>${glyph}`, r);
const smoke = (x, y, color, o = 0.5) => `<g fill="none" stroke="${color}" stroke-width="2.4" stroke-linecap="round" opacity="${o}"><path d="M${x} ${y}q-6-7 0-13t-1-13"/><path d="M${x + 6} ${y - 4}q5-6 0-11t2-10" stroke-width="1.6"/></g>`;

// ---------- scènes ----------
// id : [équipe, (u) => contenu SVG sur un carré de 100 × 100]
const SCENES = {
  narrator: ['narrator', (u) => sky(u) + starfield(7, 34, 58) + moon(u, 66, 27, 14, true) + clouds(40, '#9fb4ff', 0.16)
    + hills(72, '#10183a', 8) + pines(3, 78, 20, '#0b1230', 10) + houses(90, '#070b1f') + fog(84, 0.12)
    + `<path d="M28 74q1-6-2-9t1-8" stroke="#c9d3ff" stroke-width="1.2" fill="none" opacity=".3" stroke-linecap="round"/>`],

  day: ['day', (u) => sky(u) + glow(u, 50, 40, 44, 0.9)
    + `<g stroke="#fff6c9" stroke-width="2.6" stroke-linecap="round" opacity=".9">${[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((a) => `<path d="M50 ${a % 60 ? 19 : 16}v-${a % 60 ? 5 : 8}" transform="rotate(${a} 50 40)"/>`).join('')}</g>`
    + `<circle cx="50" cy="40" r="15" fill="#fff6c9"/><circle cx="45" cy="35" r="6" fill="#fff" opacity=".5"/>` + clouds(56, '#fff', 0.55)
    + hills(74, '#8a9a3c', 7) + hills(82, '#6f8a2f', 5)
    + `<path d="M0 100V88q50-6 100 0v12z" fill="#5a7426"/><path d="M8 100l10-13M30 100l6-13M52 100l0-14M72 100l-6-13M94 100l-10-13" stroke="#445a1c" stroke-width=".8" opacity=".6"/>`
    + at(0, 82, 1, `<path d="M14 6V-6l8-7 8 7V6z" fill="#f4e3c1"/><path d="M11-5l11-10 11 10-2 2.2-9-8-9 8z" fill="#9a2c3f"/><rect x="19.5" y="-1" width="5" height="7" fill="#7a4a2a"/><path d="M62 8V-8l9-8 9 8V8z" fill="#efd6a8"/><path d="M59-7l12-11 12 11-2 2.2-10-9-10 9z" fill="#b5533a"/><rect x="67" y="-3" width="4" height="4" fill="#6fb7e0"/><rect x="73" y="-3" width="4" height="4" fill="#6fb7e0"/>`)],

  copycat: ['village', (u) => sky(u) + curtains('#5c2f7d', '#34174b', 0.9)
    + `<ellipse cx="50" cy="44" rx="30" ry="36" fill="url(#${u}gold)"/><ellipse cx="50" cy="44" rx="27" ry="33" fill="#b9e6e2"/><ellipse cx="50" cy="44" rx="27" ry="33" fill="url(#${u}lit)"/><path d="M34 22l-8 26M42 16l-5 14" stroke="#fff" stroke-width="2" opacity=".45" stroke-linecap="round"/>`
    + sparkles([[20, 26, 2], [82, 34, 1.6], [77, 16, 1.2], [16, 58, 1.2]], '#fff3b0')
    + both(`<path d="M31 35l1-22 15 13z" fill="#e8a33d"/><path d="M34 30l1-11 7 7z" fill="#f6d39a"/>`)
    + person(u, { top: '#7b3fa0', eyes: 'none', brows: 'none', mouth: 'none', noEars: true, noNose: true,
      cloth: `<path d="M50 75v29H10c0-21 17-29 40-29z" fill="#f0c94a" opacity=".9"/><path d="M30 80l6 8-6 8-6-8zM44 84l5 7-5 7-5-7zM62 82l5 7-5 7-5-7zM76 86l5 7-5 7-5-7z" fill="#000" opacity=".18"/>`,
      collar: `<path d="M38 74q6 6 12 2 6 4 12-2l2 7q-7 5-14 1-7 4-14-1z" fill="#f4f1ea"/>` + crease('M44 76l1 6M50 76v7M56 76l-1 6', 0.25, 0.7) + `<circle cx="50" cy="86" r="2.2" fill="#c2213a"/><circle cx="50" cy="93" r="2.2" fill="#c2213a"/>`,
      under: `<path d="M50 26c9.4 0 17 9 17 20s-7.6 20-17 20z" fill="#f7f4ec"/><path d="M50 26c9.4 0 17 9 17 20s-7.6 20-17 20z" fill="url(#${u}lit)"/>`,
      hair: `<path d="M33 44c-1-14 8-19 17-19v9c-8 0-13 3-17 10z" fill="#e8a33d"/>` + shine('M37 31q5-4 11-4.5'),
      face: `<ellipse cx="43" cy="46" rx="3.9" ry="2.9" fill="#fff"/><circle cx="43" cy="46.2" r="2.3" fill="#3f8f5a"/><circle cx="43" cy="46.2" r="1.1" fill="${INK}"/><circle cx="42.1" cy="45.3" r=".75" fill="#fff"/><path d="M38.7 45.4q4.3-3.8 8.6 0" stroke="${INK}" stroke-width="1.1" fill="none" stroke-linecap="round"/><path d="M38.8 41q4.2-2.6 8.2-.6" stroke="#9a6a1e" stroke-width="1.6" fill="none" stroke-linecap="round"/>`
        + `<path d="M52.5 46q4.5-4.8 9 0-4.5 2.4-9 0z" fill="${INK}"/><path d="M52.5 41.5q4.5-3 9 0" stroke="#c9a227" stroke-width="1.2" fill="none" stroke-linecap="round"/>`
        + `<path d="M44 56.4q3 2.6 6 2.6" stroke="#a3453f" stroke-width="1.7" fill="none" stroke-linecap="round"/><path d="M50 59q4 0 6-4" stroke="#c9a227" stroke-width="1.7" fill="none" stroke-linecap="round"/>`
        + `<path d="M50 26v40" stroke="#c9a227" stroke-width="1.3"/><path d="M59 34l2.4 3-2.4 3-2.4-3z" fill="#c9a227"/><path d="M60 52q3 0 4 3-3 1-4-3z" fill="#c2213a"/><path d="M53 62q4 2 8-2" stroke="#c9a227" stroke-width=".7" fill="none"/>` })],

  vampire: ['vampires', (u) => sky(u) + starfield(11, 16, 50) + moon(u, 76, 22, 12) + castle(20, 78, 0.8, '#1a070d') + hills(80, '#12050a', 5) + fog(84, 0.14)
    + at(26, 22, 0.5, bat()) + at(56, 12, 0.34, bat(), -10) + at(88, 44, 0.4, bat(), 14)
    + person(u, { skin: '#e9e5f1', shade: '#bdb8cf', top: '#17131f', mouth: 'fangs', eyes: 'glow', iris: '#ff4d5e', brows: 'angry', browColor: '#15131c',
      back: `<path d="M12 96L24 44l18 32zM88 96L76 44 58 76z" fill="#a3222f"/><path d="M12 96L24 44l4 7-9 43zM88 96L76 44l-4 7 9 43z" fill="#000" opacity=".3"/>` + crease('M24 50l10 22M76 50L66 72', 0.3, 0.9),
      cloth: crease('M22 86q4 8 4 18M78 86q-4 8-4 18', 0.35) + `<path d="M34 80l10 24H30zM66 80L56 104h14z" fill="#2a2233"/>`,
      collar: `<path d="M43 75l7 9 7-9 5 29H38z" fill="#f4f1ea"/><path d="M46 80l4 5 4-5 2 24H44z" fill="#c2213a"/><path d="M48 86l2 3 2-3v14h-4z" fill="#000" opacity=".2"/><circle cx="50" cy="82" r="2.6" fill="url(#${u}gold)"/><circle cx="50" cy="82" r="1.2" fill="#c2213a"/>` + dots([[45, 96, 0.9], [45, 101, 0.9]], '#e2bf5e'),
      hair: hairPeak('#15131c'),
      face: both(`<path d="M29.5 44l3.5 1v7z" fill="#e9e5f1"/>`) + `<path d="M55.5 59.5q.8 2.2 0 3.4-.8-1.2 0-3.4z" fill="#c2213a"/><path d="M36 52q2 3 1 7M64 52q-2 3-1 7" stroke="#8d86a6" stroke-width=".8" fill="none" opacity=".6"/>` })],

  maitre: ['vampires', (u) => sky(u) + bricks('#000', 0.34) + at(10, 20, 0.42, bat(), -8) + at(91, 15, 0.34, bat(), 12) + candle(9, 62, 1.2) + candle(91, 62, 1.2)
    + `<path d="M18 104V38q0-25 32-36 32 11 32 36v66z" fill="#1d070d"/><path d="M18 104V38q0-25 32-36 32 11 32 36v66z" fill="none" stroke="url(#${u}gold)" stroke-width="2.6"/><path d="M25 104V41q0-20 25-29 25 9 25 29v63z" fill="#8a1a2c"/><path d="M25 104V41q0-20 25-29 25 9 25 29v63z" fill="url(#${u}lit)"/>`
    + dots([[31, 44, 1.1], [69, 44, 1.1], [31, 58, 1.1], [69, 58, 1.1], [31, 72, 1.1], [69, 72, 1.1]], '#e2bf5e') + crease('M31 44l7 7-7 7 7 7-7 7M69 44l-7 7 7 7-7 7 7 7', 0.3, 0.8)
    + `<circle cx="18" cy="39" r="3.4" fill="url(#${u}gold)"/><circle cx="82" cy="39" r="3.4" fill="url(#${u}gold)"/>`
    + person(u, { skin: '#d6d9cd', shade: '#a3a898', top: '#1a1017', mouth: 'fangs', eyes: 'glow', iris: '#ffb02e', brows: 'none', noEars: true,
      back: both(`<path d="M37 53L19 27q-2 18 15 31z" fill="#d6d9cd"/><path d="M34 51L23 35q0 11 11 19z" fill="#a8707c" opacity=".7"/>`)
        + both(`<path d="M9 104L17 56q5 12 21 22l-6 26z" fill="#15090f"/><path d="M17 56q5 12 21 22l-3 4Q20 74 15 66z" fill="#c2213a"/>`),
      cloth: `<path d="M30 82l20 22 20-22 6 22H24z" fill="#3a0d18"/>` + crease('M24 88q3 8 3 16M76 88q-3 8-3 16', 0.35),
      collar: `<path d="M33 79q17 17 34 0" stroke="url(#${u}gold)" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M50 86l6 6-6 8-6-8z" fill="url(#${u}gold)"/><path d="M50 88.5l3.6 3.7-3.6 5-3.6-5z" fill="#e0304a"/><path d="M50 88.5l3.6 3.7H50z" fill="#fff" opacity=".4"/>`,
      face: both(`<path d="M37 41.5q5-3 10.5 1" stroke="#4b4f45" stroke-width="2.4" fill="none" stroke-linecap="round"/>`)
        + `<path d="M43 35q7-2.2 14 0M44.5 32q5.5-1.6 11 0" stroke="#a3a898" stroke-width=".9" fill="none"/><path d="M37.5 51q1 5 4 8M62.5 51q-1 5-4 8M38 47.5l-3 1.5M62 47.5l3 1.5" stroke="#8d927f" stroke-width=".9" fill="none" stroke-linecap="round"/>`,
      hat: `<path d="M32 29L29 9l10.5 8L50 5l10.5 12L71 9l-3 20q-18-6.5-36 0z" fill="url(#${u}gold)"/><path d="M32 29L29 9l10.5 8L50 5l10.5 12L71 9l-3 20q-18-6.5-36 0z" fill="url(#${u}lit)"/><path d="M31.5 25.5q18.5-6.5 37 0l-.5 4q-18-6.5-36 0z" fill="#8f6a17"/><path d="M50 15l3 4-3 4-3-4z" fill="#e0304a"/><circle cx="39.5" cy="21.5" r="1.7" fill="#e0304a"/><circle cx="60.5" cy="21.5" r="1.7" fill="#e0304a"/><circle cx="29" cy="8.5" r="2" fill="#f8eec2"/><circle cx="50" cy="4.5" r="2.2" fill="#f8eec2"/><circle cx="71" cy="8.5" r="2" fill="#f8eec2"/>` })],

  comte: ['vampires', (u) => sky(u) + bricks('#000', 0.28) + gothicWindow(u, 50, 40, 2.1) + curtains('#6b1020', '#3a0810') + candle(14, 64, 1.2) + candle(86, 64, 1.2)
    + `<rect x="10.5" y="77" width="7" height="3" rx="1" fill="url(#${u}gold)"/><rect x="82.5" y="77" width="7" height="3" rx="1" fill="url(#${u}gold)"/>`
    + person(u, { skin: '#dedbe8', shade: '#b3aec6', top: '#221528', mouth: 'fangs', eyes: 'sly', iris: '#c2213a', brows: 'raised', browColor: '#d8d5e2',
      back: `<path d="M10 96L20 40l20 36zM90 96L80 40 60 76z" fill="#5b1020"/>` + both(`<path d="M20 40l6 10-9 44z" fill="#000" opacity=".3"/><path d="M20 42q2 4 0 8M23 52q2 4 0 8" stroke="#e2bf5e" stroke-width=".8" fill="none"/>`),
      cloth: `<path d="M26 82q24-9 48 0l3 8q-27-11-54 0z" fill="#efeae0"/>` + dots([[30, 84, 0.8], [38, 82, 0.8], [62, 82, 0.8], [70, 84, 0.8], [46, 81, 0.8], [54, 81, 0.8]], '#1b1824') + `<path d="M36 90l2 14M64 90l-2 14" stroke="#e2bf5e" stroke-width="1"/>`,
      collar: `<path d="M43 75l7 9 7-9 5 29H38z" fill="#f4f1ea"/>` + crease('M46 82l2 8M54 82l-2 8M50 84v12', 0.25, 0.7) + `<path d="M50 80l4 4-4 5-4-5z" fill="#c2213a"/><path d="M50 81.5l2 2.5-2 3z" fill="#fff" opacity=".35"/>`,
      hair: hairPeak('#d8d5e2'),
      face: moustache('#d8d5e2') + `<path d="M46 62q4 8 8 0-2 6-4 6t-4-6z" fill="#d8d5e2"/>` + `<circle cx="57" cy="46" r="6.4" fill="#bfe3ff" opacity=".25"/><circle cx="57" cy="46" r="6.4" fill="none" stroke="url(#${u}gold)" stroke-width="1.5"/><path d="M53.5 42.5q2-2 4.5-2" stroke="#fff" stroke-width="1" fill="none" opacity=".7" stroke-linecap="round"/><path d="M63 48q5 9 1 24" stroke="#e2bf5e" stroke-width=".9" fill="none" stroke-dasharray="1.5 1"/>` + both(`<path d="M29.5 44l3.5 1v7z" fill="#dedbe8"/>`),
      hat: `<rect x="35" y="2" width="30" height="21" rx="2" fill="#15131c"/><rect x="35" y="2" width="30" height="21" rx="2" fill="url(#${u}lit)"/><rect x="35" y="16" width="30" height="4.5" fill="#8f1d2e"/><rect x="47" y="15.5" width="6" height="5.5" rx="1" fill="none" stroke="url(#${u}gold)" stroke-width="1.2"/><rect x="28" y="21.5" width="44" height="5" rx="2.5" fill="#15131c"/><path d="M30 23.5h40" stroke="#fff" stroke-width=".6" opacity=".25"/>` })],

  renfield: ['vampires', (u) => sky(u) + bricks('#000', 0.4) + at(74, 26, 1, `<rect x="-13" y="-13" width="26" height="26" rx="3" fill="#0c0a14"/><circle cx="3" cy="-2" r="6" fill="#f8eec2" opacity=".9"/><path d="M-7-13v26M0-13v26M7-13v26" stroke="#3a3440" stroke-width="2.2"/><rect x="-13" y="-13" width="26" height="26" rx="3" fill="none" stroke="#3a3440" stroke-width="2"/>`)
    + cobweb(0, 0, 1.3) + spider(18, 30, 26, 1.1) + at(40, 14, 0.4, bat(), -8) + `<path d="M0 100V90q50-4 100 0v10z" fill="#1a0a0f"/>` + crease('M10 94h20M50 96h24M70 92h20', 0.4, 0.6)
    + person(u, { skin: '#ead3b4', shade: '#c4a37d', top: '#cfc7b4', eyes: 'wide', iris: '#6a8f3a', brows: 'raised', browColor: '#5a4a3a', mouth: 'grin',
      cloth: `<path d="M22 84q28 10 56 0M18 94q32 10 64 0" stroke="#8a826e" stroke-width="2.2" fill="none"/><rect x="46" y="86" width="8" height="5" rx="1" fill="none" stroke="#6b6557" stroke-width="1.2"/><rect x="46" y="96" width="8" height="5" rx="1" fill="none" stroke="#6b6557" stroke-width="1.2"/>` + crease('M30 80l-4 24M70 80l4 24', 0.25),
      collar: `<path d="M40 75l10 8 10-8 2 7-12 9-12-9z" fill="#efe8d6"/><path d="M42 78l-3-5 5 2zM58 78l3-5-5 2z" fill="#cfc7b4"/>`,
      hair: `<path d="M31 44c-3-9 0-15 4-17-1-4 3-7 7-5 2-4 8-4 10-1 3-3 9-2 10 2 5 0 8 5 6 9 3 3 2 9 0 12-3-8-8-11-18-11S34 36 31 44z" fill="#5a4a3a"/>` + crease('M38 24l-2 8M46 21l-1 9M54 21l2 9M62 25l1 8', 0.3, 0.9) + `<path d="M35 26l-4-5M44 21l-1-6M57 21l3-6M66 28l5-3" stroke="#5a4a3a" stroke-width="1.6" stroke-linecap="round"/>`,
      face: dots([[40, 62, 0.5], [43, 64, 0.5], [47, 65, 0.5], [53, 65, 0.5], [57, 64, 0.5], [60, 62, 0.5], [38, 58, 0.5], [62, 58, 0.5]], '#5a4a3a', 0.6) + `<circle cx="43" cy="46.3" r=".9" fill="${INK}"/><path d="M36 50.5q3 2 7 1.5M64 50.5q-3 2-7 1.5" stroke="#8a5a6a" stroke-width="1" fill="none" opacity=".5"/>`,
      front: `<g transform="translate(70 62)"><ellipse rx="1.6" ry="1.1" fill="${INK}"/><path d="M-1-1l-2-2M1-1l2-2" stroke="#fff" stroke-width=".8" opacity=".7"/></g><path d="M62 58q5-1 7 3" stroke="#fff" stroke-width=".4" fill="none" stroke-dasharray="1 1" opacity=".5"/>` })],

  pestiferee: ['village', (u) => sky(u) + moon(u, 24, 20, 8) + hills(70, '#173a33', 6)
    + `<path d="M82 100V50q-1-8-8-12M82 62q6-6 12-5M82 54q-5-8-3-16M88 57q3-6 1-11M76 40l-5-1M79 38l-1-6" stroke="#0e1f1f" stroke-width="2.2" fill="none" stroke-linecap="round"/>`
    + at(84, 36, 0.28, bat('#0e1f1f')) + fog(78, 0.2) + `<g fill="#b7e36a" opacity=".16"><ellipse cx="30" cy="70" rx="34" ry="8"/><ellipse cx="72" cy="86" rx="36" ry="9"/></g>`
    + person(u, { skin: '#cfe0a8', shade: '#9fb374', top: '#5b4a68', eyes: 'tired', iris: '#8a7a3a', brows: 'sad', browColor: '#3a2f45', mouth: 'frown', lip: '#7a6a8a', lash: true,
      hairBack: hairLong('#3a2f45'),
      cloth: `<path d="M20 84l8 3-3 9-8-3zM66 88l10-2 2 9-10 2z" fill="#7d6a8c"/>` + `<path d="M20 84l8 3-3 9-8-3zM66 88l10-2 2 9-10 2z" fill="none" stroke="#2a2233" stroke-width=".7" stroke-dasharray="1.5 1.2"/>` + crease('M34 82q-2 10-1 22M66 80q3 10 2 22'),
      collar: `<path d="M32 78q18 13 36 0l4 9q-22 13-44 0z" fill="#8d7a9c"/><path d="M32 78q18 13 36 0l4 9q-22 13-44 0z" fill="url(#${u}lit)"/>` + crease('M36 84q14 8 28 0', 0.3) + `<path d="M34 88l-1 5M40 91l-1 5M46 93v5M54 93v5M60 91l1 5M66 88l1 5" stroke="#6b5a78" stroke-width="1.2" stroke-linecap="round"/>`,
      hair: fringe('#3a2f45'),
      face: dots([[38, 54, 2.2], [61, 57, 1.7], [56, 36, 1.5], [42, 61, 1.3], [63, 41, 1.1], [36, 40, 1]], '#6f9433') + dots([[37.4, 53.4, 0.7], [60.5, 56.5, 0.5]], '#d9f29a')
        + `<rect x="54" y="49.5" width="8" height="4" rx="1" fill="#efe6cf" transform="rotate(12 58 51)"/><path d="M56 49.5v4M58 50v4M60 50.5v4" stroke="#b9ad8e" stroke-width=".5" transform="rotate(12 58 51)"/>`,
      front: dots([[18, 30, 3], [25, 22, 1.8], [82, 24, 2.6], [12, 54, 1.8], [90, 66, 2.2], [70, 14, 1.4]], '#a8d94f', 0.75)
        + `<g fill="${INK}"><ellipse cx="22" cy="44" rx="1.3" ry=".9"/><ellipse cx="74" cy="50" rx="1.3" ry=".9"/><ellipse cx="64" cy="22" rx="1.1" ry=".8"/></g><path d="M21 43l-1.5-1.5M23 43l1.5-1.5M73 49l-1.5-1.5M75 49l1.5-1.5" stroke="#fff" stroke-width=".6" opacity=".7"/>` })],

  cupidon: ['village', (u) => `<rect width="100" height="100" fill="#f7b7c6"/><rect width="100" height="100" fill="url(#${u}sky)" opacity=".35"/>` + glow(u, 50, 30, 50, 0.9) + rays(50, -6, '#fff', 0.14)
    + clouds(24, '#fff', 0.8) + clouds(70, '#fff', 0.6)
    + at(16, 44, 0.5, heart('#e8476a'), -14) + at(86, 26, 0.36, heart('#ff8aa3'), 12) + at(80, 62, 0.3, heart('#e8476a'), -8) + at(24, 16, 0.26, heart('#ff8aa3'), 10)
    + both(`<path d="M34 62C12 64 6 44 14 26c6 10 13 18 22 24z" fill="#fff"/><path d="M34 62C12 64 6 44 14 26c6 10 13 18 22 24z" fill="url(#${u}lit)"/><path d="M15 30q5 12 17 22M13 38q5 10 16 18M14 47q5 7 14 11" stroke="#c9d3e6" stroke-width="1" fill="none" stroke-linecap="round"/>`)
    + person(u, { skin: '#f7d3b4', shade: '#dca983', top: '#f3a6b8', eyes: 'happy', brows: 'raised', browColor: '#c99a2e', mouth: 'smile', blush: '#f2708a',
      cloth: `<path d="M18 92Q50 70 84 96l-2 8Q50 80 16 100z" fill="#f4f1ea"/>` + crease('M24 90q26-14 54 6', 0.18),
      hair: `<g fill="#f0c64a"><circle cx="36" cy="33" r="6.5"/><circle cx="45" cy="27" r="7"/><circle cx="56" cy="27" r="7"/><circle cx="64" cy="33" r="6.5"/><circle cx="33" cy="42" r="4.5"/><circle cx="67" cy="42" r="4.5"/><circle cx="50" cy="31" r="6"/></g><g fill="none" stroke="#c99a2e" stroke-width=".9" opacity=".7"><path d="M33 33q3-4 6-1M42 26q3-4 6 0M53 26q3-4 6 0M62 32q3-3 5 1M47 32q3-3 6 0"/></g>` + shine('M40 23q5-3 10-2', 0.5)
        + `<g fill="#5fa84a"><path d="M33 30l-4-3 5-1zM38 24l-2-5 5 2zM46 20l0-5 4 3zM55 20l4-4 1 5zM62 24l5-3-1 5zM67 30l5-1-3 4z"/></g>`,
      front: `<path d="M20 96q-14-22 4-46" stroke="#8a5a2a" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M20 96L24 50" stroke="#f4f1ea" stroke-width=".6"/><path d="M10 84l70-22" stroke="#8a5a2a" stroke-width="1.6" stroke-linecap="round"/><path d="M10 84l5-5 0 4 4 1z" fill="#fff"/>` + at(82, 61, 0.42, heart('#e8476a'), -70) + at(50, 88, 0.6, heart()) })],

  comploteuse: ['village', (u) => sky(u) + curtains('#4b2a5e', '#2b1838') + candle(84, 52, 1.3) + `<rect x="80" y="66.5" width="8" height="3" rx="1" fill="url(#${u}gold)"/><rect x="82.5" y="69.5" width="3" height="14" fill="#8f6a17"/>`
    + `<path d="M10 40q6-10 14-6" stroke="#fff" stroke-width=".5" fill="none" opacity=".3"/>`
    + person(u, { skin: '#f0c9ad', shade: '#cf9f7c', top: '#3a1d4a', eyes: 'sly', iris: '#7a4fa0', brows: 'angry', browColor: '#6a3a80', mouth: 'lips', lip: '#b0305a', lash: true,
      hairBack: `<path d="M28 50C24 24 39 18 50 18s26 6 22 32c0 8 3 14 6 18-8 2-14-2-16-8H38c-2 6-8 10-16 8 3-4 6-10 6-18z" fill="#b277c9"/>` + crease('M30 44q-2 14 0 22M70 44q2 14 0 22', 0.25),
      cloth: `<path d="M30 84q20 12 40 0" stroke="#e2bf5e" stroke-width="1" fill="none"/>` + dots([[34, 88, 0.9], [42, 91.5, 0.9], [50, 93, 0.9], [58, 91.5, 0.9], [66, 88, 0.9]], '#e2bf5e') + crease('M24 90q2 8 2 14M76 90q-2 8-2 14'),
      collar: `<path d="M40 75l10 13 10-13 4 6-14 17-14-17z" fill="#2b1838"/><rect x="43.5" y="66" width="13" height="3" rx="1.5" fill="#15101c"/><path d="M50 67.5l2 3-2 3.5-2-3.5z" fill="#c2213a"/>`,
      hair: `<path d="M32.5 45C31 27 41 23 50 23s19 4 17.5 22C62 40 56 34 44 33c-5 2-9 6-11.5 12z" fill="#b277c9"/>` + shine('M37 30q6-5 14-5', 0.4) + crease('M44 33q8 1 16 8', 0.25, 0.8),
      face: `<circle cx="59.5" cy="55" r=".9" fill="#3a1d2a"/>` + both(`<circle cx="33" cy="54" r="1.4" fill="url(#${u}gold)"/><path d="M33 55.5v3" stroke="#e2bf5e" stroke-width=".7"/><circle cx="33" cy="59.5" r="1.2" fill="#c2213a"/>`),
      front: at(78, 90, 0.95, dagger(), 30) + sparkle(84, 74, 1.8, '#fff', 0.9)
        + `<g transform="rotate(-14 22 90)"><rect x="12" y="83" width="20" height="14" rx="1" fill="#f4ecd4"/><path d="M12 83l10 8 10-8" stroke="#b9ad8e" stroke-width=".8" fill="none"/><circle cx="22" cy="91" r="2.8" fill="#c2213a"/><circle cx="22" cy="91" r="1.3" fill="#8f1d2e"/></g>` })],

  pretre: ['village', (u) => sky(u) + bricks('#000', 0.2)
    + at(50, 32, 1, `<path d="M-17 32V-6q0-18 17-24 17 6 17 24v38z" fill="#0f1a20"/><g><path d="M-15 32V-6q0-16 15-21.5V32z" fill="#3f7fc2"/><path d="M15 32V-6q0-16-15-21.5V32z" fill="#c2455e"/><path d="M-15 8h30v12h-30z" fill="#e2b93b" opacity=".85"/><path d="M-15-6q15-10 30 0v6h-30z" fill="#58b36a" opacity=".85"/><circle cy="-14" r="5" fill="#fff3b0"/></g><path d="M0-27.5V32M-15 8h30M-15 20h30M-15 0h30M-7.5-22V32M7.5-22V32" stroke="#0f1a20" stroke-width="1.2" fill="none"/>`)
    + rays(50, 6, '#fff3b0', 0.1) + candle(12, 60, 1.2) + candle(88, 60, 1.2) + `<rect x="8" y="73" width="8" height="2.6" rx="1" fill="url(#${u}gold)"/><rect x="84" y="73" width="8" height="2.6" rx="1" fill="url(#${u}gold)"/>`
    + person(u, { skin: '#f0c9a3', shade: '#cb9d74', top: '#1d1b26', eyes: 'open', iris: '#4a6a8a', brows: 'flat', browColor: '#2a2430', mouth: 'flat',
      cloth: dots([[50, 88, 1], [50, 93, 1], [50, 98, 1]], '#3a3747') + crease('M50 84v20', 0.5, 0.6) + `<path d="M24 82q26 18 52 0" stroke="#7a1f3a" stroke-width="3" fill="none" opacity=".9"/><path d="M24 82q26 18 52 0" stroke="#e2bf5e" stroke-width=".6" fill="none" stroke-dasharray="1 2"/>`,
      collar: `<path d="M40.5 75h19v7.5h-19z" fill="#15131c"/><rect x="46.5" y="76.5" width="7" height="5" rx="1" fill="#fff"/>`,
      hair: hairShort('#2a2430'),
      face: `<path d="M44 62q6 2 12 0" stroke="#cb9d74" stroke-width=".8" fill="none" opacity=".7"/>`,
      hat: `<ellipse cx="50" cy="29" rx="27" ry="5.5" fill="#15131c"/><path d="M36 29c0-10 6-14 14-14s14 4 14 14z" fill="#1f1c29"/><path d="M36 29c0-10 6-14 14-14s14 4 14 14z" fill="url(#${u}lit)"/><path d="M36.5 27q13.5 3 27 0" stroke="#7a1f3a" stroke-width="1.6" fill="none"/>` + shine('M27 28.5q8-3 16-3.5', 0.25),
      front: `<path d="M42 82q8 10 16 0" stroke="#c9b27a" stroke-width=".8" fill="none" stroke-dasharray=".5 1.6" stroke-linecap="round"/><g fill="url(#${u}gold)"><rect x="48.3" y="88" width="3.4" height="13" rx="1"/><rect x="44" y="91.5" width="12" height="3.4" rx="1"/></g>`
        + `<g transform="rotate(-10 22 90)"><rect x="12" y="80" width="18" height="22" rx="1.5" fill="#5b1020"/><rect x="13.5" y="81.5" width="15" height="19" rx="1" fill="none" stroke="#e2bf5e" stroke-width=".6"/><path d="M21 85v9M18 88h6" stroke="#e2bf5e" stroke-width="1.4"/><path d="M30 81v20" stroke="#f4ecd4" stroke-width="1.4"/></g>` })],

  assassin: ['solo', (u) => sky(u) + bricks('#000', 0.32) + moon(u, 80, 16, 7)
    + at(16, 26, 1, `<path d="M0-12v-6" stroke="#15101c" stroke-width="1.4"/><circle r="15" fill="#ffcf5a" opacity=".16"/><path d="M-5-8h10l2 14H-7z" fill="#ffcf5a" opacity=".85"/><path d="M-6-12h12l-1 4H-5zM-7 6h14v3H-7z" fill="#15101c"/><path d="M-5-8l-2 14M5-8l2 14M0-8v14" stroke="#15101c" stroke-width=".8"/>`)
    + `<g stroke="#cfe3ff" stroke-width=".5" opacity=".28">${[[30, 8], [44, 20], [62, 4], [70, 30], [90, 40], [36, 40], [84, 60], [8, 56]].map(([x, y]) => `<path d="M${x} ${y}l-2 7"/>`).join('')}</g>`
    + person(u, { skin: '#15121b', shade: '#0d0b12', top: '#2a2333', eyes: 'glow', iris: '#ff5a4d', brows: 'none', mouth: 'none', noEars: true, noNose: true,
      cloth: `<path d="M26 80l48 24M74 80L26 104" stroke="#4a3b2a" stroke-width="3.4"/><path d="M26 80l48 24M74 80L26 104" stroke="#000" stroke-width=".6" stroke-dasharray="1.5 1.5" opacity=".5"/><circle cx="50" cy="92" r="3.4" fill="url(#${u}gold)"/><circle cx="50" cy="92" r="1.4" fill="#3a2a1a"/>`
        + at(34, 88, 0.42, dagger(), 206) + at(66, 88, 0.42, dagger(), 154),
      face: `<path d="M34 50q16 8 32 0v8q-2 10-16 10T34 58z" fill="#2a2333"/>` + crease('M36 54q14 6 28 0M38 59q12 5 24 0', 0.5, 0.7) + `<path d="M39 41.5l8 2.5M61 41.5l-8 2.5" stroke="#000" stroke-width="2" stroke-linecap="round" opacity=".7"/>`,
      hat: hood(u, '#3d3350'),
      collar: `<path d="M30 80q20 14 40 0l4 10q-24 14-48 0z" fill="#221c2b"/>` + crease('M34 86q16 9 32 0', 0.4),
      front: at(78, 76, 1.150, dagger(), 24) + sparkle(84, 56, 2.2, '#fff', 0.95) + `<path d="M70 92q6-6 14-4l2 6q-8 4-14 4z" fill="#2a2333"/>` + crease('M74 92l2 5M78 90l2 6', 0.4, 0.7) })],

  loupgarou: ['wolves', (u) => sky(u) + starfield(21, 22, 50) + moon(u, 74, 24, 15) + clouds(34, '#cbbfff', 0.14) + pines(5, 82, 34, '#1a1236', 8) + pines(9, 90, 26, '#0e0a20', 7) + fog(82, 0.14)
    + wolf(u, { front: `<path d="M50 88q-3 5 0 9 3-4 0-9z" fill="#bfe3ff" opacity=".7"/>` + `<g fill="#fff" opacity=".16"><ellipse cx="66" cy="84" rx="9" ry="3"/><ellipse cx="74" cy="80" rx="6" ry="2.2"/></g>` })],

  loupreveur: ['wolves', (u) => sky(u) + starfield(33, 18, 44) + moon(u, 18, 22, 9, true) + clouds(30, '#d9d0ff', 0.32) + clouds(58, '#d9d0ff', 0.22)
    + at(80, 24, 1, `<g fill="#fff" opacity=".9"><circle cx="-6" cy="0" r="5"/><circle cx="0" cy="-3" r="6"/><circle cx="6" cy="0" r="5"/><circle cx="0" cy="3" r="5.5"/></g><ellipse cx="-9" cy="1" rx="3" ry="3.6" fill="#3a3250"/><circle cx="-10" cy=".5" r=".6" fill="#fff"/><path d="M-3 7v4M3 7v4" stroke="#3a3250" stroke-width="1.4" stroke-linecap="round"/>`)
    + dots([[70, 38, 1.4], [66, 44, 1], [63, 48, 0.7]], '#fff', 0.8)
    + wolf(u, { fur: '#8f93b6', dark: '#5c6086', light: '#e3e6f5', sleep: true, teeth: false,
      front: `<path d="M22 30C28 12 48 6 64 14 50 14 36 20 30 34z" fill="#c2455e"/><path d="M22 30C28 12 48 6 64 14 50 14 36 20 30 34z" fill="url(#${u}lit)"/><path d="M27 26q3 3 5 2M33 19q3 3 5 2M41 14.5q3 3 5 2M50 12q3 3 5 2.5" stroke="#f4f1ea" stroke-width="1.6" stroke-linecap="round"/><path d="M21 31q5 1 10 4" stroke="#f4f1ea" stroke-width="3" stroke-linecap="round"/><circle cx="66" cy="14" r="4.5" fill="#fff"/><circle cx="64.5" cy="12.5" r="1.5" fill="#fff" opacity=".6"/>`
        + at(64, 34, 1, zzz()) + `<path d="M55 81q.8 3 0 5-.8-2 0-5z" fill="#bfe3ff" opacity=".8"/>`
        + `<path d="M0 104V92q16-8 34 0t34 0 32 0v12z" fill="#e9e4f7"/><path d="M0 92q16-8 34 0t34 0 32 0" stroke="#b9b0d6" stroke-width="1" fill="none"/>` })],

  loupalpha: ['wolves', (u) => sky(u) + starfield(41, 14, 40) + `<circle cx="50" cy="30" r="26" fill="#c2213a" opacity=".16"/>` + moon(u, 50, 28, 19)
    + `<path d="M0 100V70l10-8 6 6 8-14 8 10 6-4 8 12 10-6 8 8 8-12 10 8 8-6 10 10v36z" fill="#0d0919"/><path d="M24 54l8 10-8 2zM72 62l8-12 4 12z" fill="#1c1436"/>`
    + `<path d="M14 6l4 14-5-2 5 16" stroke="#e9e2ff" stroke-width="1" fill="none" opacity=".5" stroke-linejoin="round"/>`
    + wolf(u, { fur: '#3b3f4e', dark: '#1d2029', light: '#8f95a6', eye: '#ff4d4d', inner: '#7a4450',
      front: `<path d="M59 33l4 9-2 1 5 11" stroke="#d98a96" stroke-width="2.2" stroke-linecap="round" fill="none"/><path d="M60 36l3-1M62 43l3-1.5M63 48l3-1.5" stroke="#d98a96" stroke-width=".9" stroke-linecap="round"/>`
        + `<path d="M73 9l-5 7 6 2z" fill="#0c0818"/>`
        + `<path d="M35 21l2-14 7 8 6-11 6 11 7-8 2 14z" fill="url(#${u}gold)"/><path d="M35 21h30v3.5H35z" fill="#8f6a17"/><circle cx="50" cy="15" r="2.2" fill="#c2213a"/><circle cx="41" cy="17" r="1.3" fill="#3fb7c9"/><circle cx="59" cy="17" r="1.3" fill="#3fb7c9"/><circle cx="49.3" cy="14.3" r=".7" fill="#fff" opacity=".8"/>`
        + `<path d="M26 88q24 12 48 0l2 6q-26 13-52 0z" fill="#15101c"/><path d="M32 90l2-5 2 6zM42 93l2-5 2 6zM54 93l2-5 2 6zM64 90l2-5 2 6z" fill="#cfd6de"/>`
        + `<g fill="#fff" opacity=".18"><ellipse cx="70" cy="82" rx="10" ry="3"/><ellipse cx="30" cy="82" rx="10" ry="3"/></g>` })],

  loupshaman: ['wolves', (u) => sky(u) + starfield(55, 18, 40)
    + `<g fill="none" stroke-linecap="round" opacity=".4"><path d="M-4 30q26-22 54-8t54-10" stroke="#6fe3d2" stroke-width="5"/><path d="M-4 40q28-20 54-8t54-8" stroke="#8f78ff" stroke-width="4"/><path d="M-4 22q30-18 56-8t52-12" stroke="#b7ff8a" stroke-width="2.4"/></g>`
    + both(`<rect x="6" y="34" width="10" height="70" fill="#2a1d14"/><path d="M4 40h14M4 56h14M4 72h14" stroke="#15100a" stroke-width="2"/><path d="M1 44l5-3v6zM21 44l-5-3v6z" fill="#2a1d14"/><circle cx="9" cy="48" r="1.2" fill="#6fe3d2"/><circle cx="13" cy="48" r="1.2" fill="#6fe3d2"/><path d="M8 63h6M8 66h6" stroke="#e8476a" stroke-width="1"/>`)
    + wolf(u, { fur: '#7a6a5a', dark: '#463b31', light: '#e0d3c0', eye: '#6fe3d2',
      front: halo(50, 33, 7, '#6fe3d2') + `<path d="M50 27l4 6-4 6-4-6z" fill="#6fe3d2"/><path d="M50 27l4 6-4 6z" fill="#2f9f92"/><circle cx="50" cy="33" r="1.3" fill="${INK}"/>`
        + at(25, 40, 1, feather('#e8476a'), -14) + at(20, 44, 0.8, feather('#f0c64a'), -34) + at(75, 40, 1, feather('#3fb7c9'), 14) + at(80, 44, 0.8, feather('#b7ff8a'), 34)
        + both(`<path d="M34 53l5 3M33 57l5 2" stroke="#f4f1ea" stroke-width="1.8" stroke-linecap="round"/><path d="M36 50l4 3" stroke="#e8476a" stroke-width="1.8" stroke-linecap="round"/>`)
        + `<path d="M28 86q22 14 44 0" stroke="#3a2a1a" stroke-width="1" fill="none"/>` + dots([[32, 88.5, 1.5], [38, 91.5, 1.5], [62, 91.5, 1.5], [68, 88.5, 1.5]], '#3fb7c9') + dots([[44, 93.5, 1.5], [56, 93.5, 1.5]], '#e8476a')
        + `<path d="M48 94l2 7 2-7z" fill="#f4f1ea"/>`
        + `<g fill="none" stroke="#6fe3d2" stroke-width=".9" opacity=".8" stroke-linecap="round"><path d="M88 58v7M85.5 60l5 3"/><path d="M10 20l3 5-3 2 3 3"/><circle cx="90" cy="24" r="2.6"/><path d="M90 21.4v5.2"/></g>`
        + dots([[30, 70, 0.8], [72, 66, 0.9], [84, 76, 0.7], [16, 78, 0.8]], '#ffb73a', 0.9) })],

  francmacon: ['village', (u) => sky(u) + rays(50, 14, '#fff3b0', 0.1)
    + halo(50, 16, 16, '#fff3b0') + `<path d="M50 4l13 21H37z" fill="none" stroke="url(#${u}gold)" stroke-width="1.6" stroke-linejoin="round"/><path d="M43 17q7-6 14 0-7 6-14 0z" fill="#fff"/><circle cx="50" cy="17" r="2.4" fill="#3f7fc2"/><circle cx="50" cy="17" r="1" fill="${INK}"/>`
    + both(`<rect x="6" y="26" width="13" height="78" fill="#d9d2c2"/><rect x="6" y="26" width="13" height="78" fill="url(#${u}lit)"/><path d="M9.5 30v74M12.5 30v74M15.5 30v74" stroke="#000" stroke-width=".7" opacity=".18"/><rect x="3" y="20" width="19" height="7" rx="1" fill="#efe8d6"/><path d="M3 23.5q3-4 6 0t6 0 7 0" stroke="#b9ad8e" stroke-width=".8" fill="none"/>`)
    + `<g>${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<path d="M${22 + i * 7} 86h7v5h-7z" fill="${i % 2 ? '#15101c' : '#efe8d6'}"/><path d="M${19 + i * 8} 91h8v6h-8z" fill="${i % 2 ? '#efe8d6' : '#15101c'}"/>`).join('')}</g>`
    + person(u, { skin: '#eec5a0', shade: '#c99870', top: '#1f2b45', eyes: 'open', iris: '#4a6a8a', brows: 'thick', browColor: '#d8d5e2', mouth: 'none',
      cloth: lapels('#2b3a5e') + `<path d="M48 83h4l2 21h-8z" fill="#7a1f3a"/><path d="M48 83h4l-2 4z" fill="#5a1228"/>` + crease('M49 90l2 3M49 96l2 3', 0.3, 0.6)
        + `<path d="M30 82q20 22 40 0" stroke="#3f7fc2" stroke-width="3.4" fill="none"/><path d="M30 82q20 22 40 0" stroke="#e2bf5e" stroke-width=".7" fill="none" stroke-dasharray="1 1.8"/>`,
      hair: both(`<path d="M32.5 50c-2.5-9-1-17 4-20 0 7 0 11 1 16z" fill="#d8d5e2"/>`) + shine('M42 29q8-4 16 0', 0.35, 2),
      face: moustache('#d8d5e2') + `<path d="M40.5 56q-4 1-6-2M59.5 56q4 1 6-2" stroke="#d8d5e2" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M37 50q2 2 1 5M63 50q-2 2-1 5M44 34q6-2 12 0" stroke="#c99870" stroke-width=".8" fill="none" opacity=".7"/>`,
      front: at(50, 95, 1, `<circle r="7" fill="#15101c"/><circle r="7" fill="none" stroke="url(#${u}gold)" stroke-width="1.2"/><g fill="none" stroke="url(#${u}gold)" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><path d="M-3.5 3.5L0-4l3.5 7.5"/><path d="M-4-1.5L0 2.5l4-4"/></g><circle cy="-4" r="1" fill="#e2bf5e"/>`) })],

  chose: ['village', (u) => {
    const line = '#5f3d2c';
    const skin = '#ecc9a6';
    // une main vivante, vue de face : elle avance sur ses doigts, l'index levé en plein « tap, tap »
    const fingers = [
      ['M37.5 58L33 66.5L31.5 80', 6],
      ['M46 60L44 68.5L43.5 81.5', 6.8],
      ['M54.5 60L56 68.5L56.5 82', 7.2],
      ['M63 58.5L65.5 66L66.5 75.5', 7],
      ['M61 49.5L73.5 56.5L79.5 67L81 80', 8],
    ];
    const strokes = (extra, color) => `<g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke="${color}">${fingers.map(([d, w]) => `<path d="${d}" stroke-width="${r1(w + extra)}"/>`).join('')}</g>`;
    const nail = (x, y, w, h, r) => at(x, y, 1, `<rect x="${r1(-w / 2)}" y="${r1(-h / 2)}" width="${w}" height="${h}" rx="${r1(w * 0.42)}" fill="#fbeee6" stroke="${line}" stroke-width=".6"/><path d="M${r1(-w / 2 + 1)} ${r1(-h / 2 + 1.2)}q${r1(w / 2 - 1)}-.9 ${r1(w - 2)} 0" stroke="#fff" stroke-width=".6" fill="none" stroke-linecap="round"/>`, r);
    const back = 'M42 45Q50 41 58 45Q64 50 66.5 57Q50 64 33.5 57Q36 50 42 45z';
    const wrist = (inner) => `<g transform="translate(50 45) rotate(-22)">${inner}</g>`;
    const arm = '<rect x="-7.5" y="-12" width="15" height="16" rx="4"';
    return sky(u) + bricks('#000', 0.16) + gothicWindow(u, 72, 30, 1.6, '#1d4a5c') + cobweb(0, 0, 1.3) + spider(12, 34, 34, 0.9)
      // table, livres et bougie
      + `<rect y="75" width="100" height="14" fill="#5e3d22"/><rect y="89" width="100" height="11" fill="#2f1c10"/><rect y="88.6" width="100" height=".9" fill="#9a6d3c"/>`
      + crease('M4 78h22M40 77h30M78 79h18M12 86h26M58 86.5h32', 0.28, 0.6)
      + `<rect x="2" y="79" width="19" height="5.6" rx="1" fill="#7a2f3a"/><rect x="3" y="80.2" width="17" height="3.2" fill="#efe6cf"/><rect x="2" y="79" width="4.2" height="5.6" rx="1" fill="#7a2f3a"/><path d="M4.1 80v3.6" stroke="url(#${u}gold)" stroke-width=".8"/>`
      + `<g transform="rotate(-5 12 76)"><rect x="4" y="73.8" width="16" height="5" rx="1" fill="#2c5f78"/><rect x="5" y="74.9" width="14" height="2.8" fill="#efe6cf"/><rect x="16.2" y="73.8" width="3.8" height="5" rx="1" fill="#2c5f78"/><path d="M18.1 74.7v3.2" stroke="url(#${u}gold)" stroke-width=".8"/></g>`
      + halo(88, 64, 13, '#ffcf5a', 0.9) + candle(88, 70.5, 1.2) + `<rect x="83.5" y="83" width="9" height="2.6" rx="1.2" fill="url(#${u}gold)"/>`
      + `<g transform="translate(-5.5 0)">`
      + `<ellipse cx="55" cy="82.5" rx="30" ry="3" fill="#000" opacity=".4"/>`
      // contours d'abord, chair ensuite : les doigts se fondent dans la main
      + wrist(`<path d="M-9-16v-11a9 3 0 0118 0v11z" fill="#3b2a4a" stroke="${INK}" stroke-width=".9"/><ellipse cx="0" cy="-27" rx="7.2" ry="2" fill="#241a30"/><path d="M-3.5-27h7M-1.5-28v2M1.5-28v2" stroke="#8f78d6" stroke-width=".5" opacity=".8"/>${shine('M-6-25v8', 0.18, 1)}`
        + `${arm} fill="${skin}" stroke="${line}" stroke-width="1.8"/>`)
      + `<path d="${back}" fill="${skin}" stroke="${line}" stroke-width="1.8" stroke-linejoin="round"/>` + strokes(1.8, line)
      + wrist(`${arm} fill="${skin}"/>${arm} fill="#000" opacity=".12"/>`
        + `<path d="M-10.5-17h21v7q-1.75 3.2-3.5 0-1.75 3.2-3.5 0-1.75 3.2-3.5 0-1.75 3.2-3.5 0-1.75 3.2-3.5 0-1.75 3.2-3.5 0z" fill="#f6f3ec" stroke="#aaa493" stroke-width=".5" stroke-linejoin="round"/><path d="M-10.5-14.5h21" stroke="#cfc9b8" stroke-width=".5"/><circle cx="5" cy="-12.5" r="1.7" fill="url(#${u}gold)" stroke="#7a5a12" stroke-width=".3"/>`)
      + `<path d="${back}" fill="${skin}"/><path d="${back}" fill="url(#${u}lit)"/>` + strokes(0, skin)
      // jointures, plis, ongles et bague
      + crease('M38.5 55L45 47.5M46.8 57L48.8 47.5M54 57L52 47.5M61 55L55.5 47.5', 0.13, 0.7)
      + crease('M35.4 56.6q2.2-2 4.6-.6M43.6 58.4q2.4-2 4.8-.4M52.2 58.4q2.4-1.8 4.8 0M60.6 56.8q2.4-1.8 4.6.2', 0.5, 0.8)
      + crease('M30.6 66.2q2.4-1.2 4.8 0M41 68.2q3-1.4 6 0M53 68.2q3-1.4 6 0M62.6 65.7q2.9-1.4 5.8 0M76 67.6q3.4-1.8 7-.4M30.3 72.5q1.8-.8 3.6 0M41.6 74.5q2-.8 4 0M54.2 75q2.2-.8 4.4 0M77.6 73q2.4-.8 4.8 0', 0.42, 0.7)
      + shine('M43 48.5q-4 3-6 7', 0.4, 1.3) + shine('M34.8 60.5l-2.2 5.5-1 8M44 62l-1.6 6.5-.4 7M53.2 62l.6 6.5.2 8M62.6 50.8l8.6 5.2', 0.3, 0.9)
      + nail(31.5, 77.4, 3.8, 4.6, 5) + nail(43.5, 78.8, 4.4, 5, 1) + nail(56.5, 79.2, 4.6, 5.2, -1) + nail(66.5, 72.7, 4.4, 5, -4) + nail(80.8, 77, 5.2, 5.6, -5)
      + `<path d="M41.7 63.3l6.8 1.5" stroke="url(#${u}gold)" stroke-width="2.2" stroke-linecap="round"/><circle cx="45.1" cy="64" r="1.8" fill="#58d0c0" stroke="#7a5a12" stroke-width=".4"/><circle cx="44.6" cy="63.5" r=".5" fill="#fff"/>`
      // tap, tap !
      + `<g fill="none" stroke="#ffe9a8" stroke-linecap="round" opacity=".9"><ellipse cx="66.8" cy="82" rx="4.6" ry="1.1" stroke-width=".7"/><path d="M61.8 79.2l-2-1.4M71.6 79.2l2-1.4M66.8 78.6v-1.2" stroke-width=".9"/></g>`
      + `</g>`
      + sparkles([[44, 20, 1.2], [56, 12, 0.8, 0.6], [30, 52, 0.8, 0.5], [84, 50, 0.7, 0.5]]);
  }],

  voyante: ['village', (u) => sky(u) + starfield(71, 18, 40) + curtains('#4a3a92', '#2a1f5e')
    + at(50, 16, 1, `<path d="M0-16v8" stroke="#e2bf5e" stroke-width=".7"/><path d="M-4-8h8l2 9q-6 4-12 0z" fill="#ffcf5a" opacity=".9"/><circle r="11" cy="-2" fill="#ffcf5a" opacity=".16"/><path d="M-4-8h8M-6 1q6 4 12 0" stroke="#8f6a17" stroke-width="1" fill="none"/>`)
    + `<path d="M24 14l1.5 3 3 .5-2.2 2.2.6 3.2-2.9-1.6-2.9 1.6.6-3.2-2.2-2.2 3-.5z" fill="#e2bf5e"/><path d="M76 12l1.2 2.4 2.6.4-1.9 1.9.5 2.6-2.4-1.3-2.4 1.3.5-2.6-1.9-1.9 2.6-.4z" fill="#e2bf5e"/><path d="M24 0v14M76 0v12" stroke="#e2bf5e" stroke-width=".5"/>`
    + person(u, { skin: '#f0cdb0', shade: '#cfa07f', top: '#3d2f75', eyes: 'closed', brows: 'soft', browColor: '#2b2340', mouth: 'lips', lip: '#a83a5a', lash: true,
      hairBack: hairLong('#2b2340'),
      cloth: dots([[24, 90, 0.8], [30, 96, 0.8], [70, 96, 0.8], [76, 90, 0.8]], '#e2bf5e') + sparkle(22, 98, 1.2, '#e2bf5e') + sparkle(80, 98, 1.2, '#e2bf5e'),
      face: `<path d="M50 34l1.8 3-1.8 3-1.8-3z" fill="#6fe3d2"/><path d="M44 37q6-3 12 0" stroke="#e2bf5e" stroke-width=".8" fill="none"/>` + both(`<circle cx="33" cy="55" r="1.3" fill="#e2bf5e"/><path d="M33 56.5l-1.2 4h2.4z" fill="#6fe3d2"/>`),
      hat: hood(u, '#5a48a8') + `<path d="M33 80c-5-27 3-46 17-46s22 19 17 46" fill="none" stroke="url(#${u}gold)" stroke-width="1.2"/><path d="M50 18l2 4.2 4.6.6-3.4 3.2.9 4.6-4.1-2.3-4.1 2.3.9-4.6-3.4-3.2 4.6-.6z" fill="#e2bf5e"/>` + dots([[38, 24, 0.8], [62, 24, 0.8], [31, 36, 0.8], [69, 36, 0.8], [27, 52, 0.8], [73, 52, 0.8]], '#e2bf5e', 0.9),
      front: halo(50, 90, 22, '#9fd8ff') + `<path d="M36 100q14-6 28 0v6H36z" fill="url(#${u}gold)"/><circle cx="50" cy="88" r="14" fill="#7fc6f2"/><circle cx="50" cy="88" r="14" fill="url(#${u}lit)"/><path d="M40 90q5-8 11-3t9-4" stroke="#fff" stroke-width="1.6" fill="none" opacity=".6" stroke-linecap="round"/><path d="M42 94q6 4 12 0" stroke="#d9b8ff" stroke-width="1.2" fill="none" opacity=".7" stroke-linecap="round"/><path d="M41 82q3-6 9-7" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" opacity=".8"/>` + sparkles([[47, 86, 1.4], [56, 92, 1], [52, 80, 0.8]], '#fff')
        + both(`<path d="M30 96q4-8 10-6l-2 8q-4 3-8-2z" fill="#f0cdb0"/><path d="M33 93l4 2M32 96l4 1" stroke="#cfa07f" stroke-width=".7"/>`) })],

  chasseurfantomes: ['village', (u) => sky(u) + starfield(81, 14, 44) + moon(u, 22, 18, 8) + hills(74, '#123036', 6)
    + at(22, 70, 1, `<path d="M-14 8V-12l4-4v-8l4 4 6-6 6 6 4-4v8l4 4V8z" fill="#0a1a1f"/><path d="M0-22v-6" stroke="#0a1a1f" stroke-width="1.2"/><g fill="#8ff0c0" opacity=".8"><rect x="-9" y="-8" width="4" height="5"/><rect x="5" y="-8" width="4" height="5"/><path d="M-2 8V1q2-3 4 0v7z"/></g>`)
    + fog(80, 0.18) + at(80, 26, 1.150, ghost(), 8) + at(64, 12, 0.55, ghost(), -10) + `<g fill="#8ff0c0" opacity=".12"><circle cx="80" cy="26" r="16"/></g>`
    + person(u, { skin: '#e9bf98', shade: '#c4956c', top: '#5b6b3a', eyes: 'none', brows: 'none', mouth: 'smirk',
      cloth: `<path d="M30 78l8 26M70 78l-8 26" stroke="#2f3a1c" stroke-width="4.4"/><rect x="33" y="88" width="6" height="4" rx="1" fill="url(#${u}gold)"/><rect x="61" y="88" width="6" height="4" rx="1" fill="url(#${u}gold)"/><circle cx="26" cy="92" r="4.5" fill="#f4f1ea"/><path d="M23.5 92a2.5 2.5 0 015 0v2.5l-1.2-1-1.3 1-1.3-1-1.2 1z" fill="#c2213a"/><path d="M23 95.5l6-7" stroke="#c2213a" stroke-width="1.1"/>`,
      collar: `<path d="M34 77l16 11 16-11 3 8-19 13-19-13z" fill="#3f4a28"/>` + crease('M37 82l13 9 13-9', 0.3),
      hair: hairShort('#9a4a1e') + `<path d="M40 24l-2-6 5 4 2-7 4 7 5-6 1 7 5-4-2 6z" fill="#9a4a1e"/>`,
      face: `<rect x="31" y="41.5" width="38" height="4.5" rx="1" fill="#3a2a1a"/><circle cx="43" cy="45" r="7" fill="#3a2a1a"/><circle cx="57" cy="45" r="7" fill="#3a2a1a"/><circle cx="43" cy="45" r="7" fill="none" stroke="url(#${u}gold)" stroke-width="1"/><circle cx="57" cy="45" r="7" fill="none" stroke="url(#${u}gold)" stroke-width="1"/><circle cx="43" cy="45" r="4.6" fill="#8ff0c0"/><circle cx="57" cy="45" r="4.6" fill="#8ff0c0"/><path d="M40 47.5q3 1.5 6-2" stroke="#2f9f72" stroke-width="1" fill="none"/><path d="M54 47.5q3 1.5 6-2" stroke="#2f9f72" stroke-width="1" fill="none"/><circle cx="41.5" cy="43.5" r="1.4" fill="#fff"/><circle cx="55.5" cy="43.5" r="1.4" fill="#fff"/>` + at(57, 45, 0.16, ghost())
        + dots([[38, 56, 0.6], [41, 57.5, 0.6], [59, 57.5, 0.6], [62, 56, 0.6], [44, 55, 0.6], [56, 55, 0.6]], '#b5734a', 0.7),
      front: `<rect x="12" y="66" width="10" height="38" rx="3" fill="#8a8f9c"/><rect x="12" y="66" width="10" height="38" rx="3" fill="url(#${u}lit)"/><rect x="13.5" y="76" width="7" height="3" fill="#c2213a"/><rect x="13.5" y="82" width="7" height="3" fill="#ffcf5a"/><path d="M12 90h10M12 94h10" stroke="#5a5f6c" stroke-width="1"/>` + halo(17, 63, 9, '#8ff0c0') + `<circle cx="17" cy="63" r="4.5" fill="#8ff0c0"/><circle cx="15.5" cy="61.5" r="1.3" fill="#fff"/><path d="M17 58q6-10 14-4" stroke="#8ff0c0" stroke-width="1" fill="none" stroke-dasharray="2 1.5" opacity=".8"/>` })],

  trappeur: ['village', (u) => sky(u) + `<path d="M0 100V56l14-14 10 10 12-20 12 16 10-8 14 18 12-10 16 14v38z" fill="#9fc3cf" opacity=".5"/><path d="M36 32l-5 9 5-2 4 3 4-5zM14 42l-5 6 5-1 3 2 3-2z" fill="#fff" opacity=".8"/>`
    + pines(15, 80, 30, '#143a40', 8) + `<path d="M0 100V84q20-8 40-2t36-2 24 2v18z" fill="#e9f2f5"/><path d="M0 100V92q30-6 60-1t40-2v11z" fill="#cfe0e8"/>` + snow(17, 46)
    + person(u, { skin: '#e6b991', shade: '#bf8c63', top: '#6b4a2e', eyes: 'open', iris: '#5a7a8a', brows: 'thick', browColor: '#c9c2b5', mouth: 'none', blush: '#d9745a',
      cloth: `<path d="M22 84l56 0" stroke="#4a3320" stroke-width=".8" opacity=".5"/>` + crease('M30 86v18M70 86v18M50 86v18', 0.25, 0.8) + dots([[46, 92, 1.2], [46, 99, 1.2]], '#3a2412'),
      collar: `<path d="M24 82q26-14 52 0l4 10q-30-14-60 0z" fill="#d9c9a8"/><path d="M26 84l3-5 3 5 3-6 3 5 3-6 3 5 3-6 3 6 3-5 3 6 3-5 3 6 3-5 3 5 3-5 3 5" stroke="#b8a680" stroke-width="1" fill="none"/>`
        + `<path d="M38 72q12 10 24 0l2 8q-14 8-28 0z" fill="#c2455e"/><path d="M40 76q10 6 20 0" stroke="#8f1d2e" stroke-width=".8" fill="none"/><path d="M42 73v7M48 75v7M54 75v7M60 73v7" stroke="#8f1d2e" stroke-width=".6" opacity=".6"/>`,
      face: beard('#c9c2b5') + moustache('#e2dccf') + `<path d="M36 50q2 2 1 5M64 50q-2 2-1 5M42 33q8-2 16 0" stroke="#bf8c63" stroke-width=".8" fill="none" opacity=".8"/><circle cx="50" cy="51.5" r="2.4" fill="#d9745a" opacity=".45"/>`,
      hat: `<path d="M29 40c-3-17 8-25 21-25s24 8 21 25q-21-9-42 0z" fill="#8a6238"/><path d="M29 40c-3-17 8-25 21-25s24 8 21 25q-21-9-42 0z" fill="url(#${u}lit)"/><path d="M28 41q22-10 44 0l-1-8q-21-9-42 0z" fill="#c9a06a"/><path d="M30 38l2-4 2 4 2-5 2 4 2-5 2 5 2-5 2 5 2-5 2 5 2-5 2 5 2-5 2 5 2-4 2 4 2-4 2 4 2-3 2 4" stroke="#8a6238" stroke-width=".8" fill="none"/>`
        + both(`<path d="M29 40q-3 8 0 16 4-2 5-8z" fill="#c9a06a"/><path d="M30 44l2 2M30 49l2 2" stroke="#8a6238" stroke-width=".8"/>`)
        + `<path d="M68 26c10 0 15 10 13 24-6-4-11-10-13-18z" fill="#8a6238"/><path d="M72 31q6 3 8 9M76 38q3 3 4 7" stroke="#3a2a1a" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M81 50l1 6-5-4z" fill="#f4f1ea"/>` + dots([[40, 22, 1], [56, 19, 0.8], [62, 26, 0.9]], '#fff', 0.8),
      front: `<g fill="none" stroke="#b8905c" stroke-width="2.2"><ellipse cx="20" cy="88" rx="9" ry="12"/><ellipse cx="20" cy="88" rx="5.5" ry="8.5"/></g><path d="M14 80l12 16M26 80l-12 16" stroke="#8a6238" stroke-width=".7" opacity=".6"/>`
        + at(82, 92, 1, `<path d="M-10 6a10 10 0 0120 0" fill="none" stroke="#9aa6b6" stroke-width="2.2"/><path d="M-9 4l2-3 2 3 2-3 2 3 2-3 2 3 2-3 2 3 2-3" stroke="#e8eef5" stroke-width="1" fill="none"/><rect x="-11" y="6" width="22" height="3" rx="1.5" fill="#6b7686"/><circle cy="7.5" r="2.4" fill="#3a4250"/>`) })],

  voleur: ['village', (u) => sky(u) + starfield(91, 16, 46) + moon(u, 24, 20, 10) + clouds(30, '#cde8e4', 0.14)
    + `<path d="M0 100V62h8v-8h6v8h6V50h10v12h4V44h5l3-6 3 6h5v18h6V54h8v8h6V46h10v16h6v-6h8v44z" fill="#0c252b"/>`
    + `<g fill="#ffd98a" opacity=".85"><rect x="23" y="55" width="2.6" height="3.4"/><rect x="39" y="50" width="2.6" height="3.4"/><rect x="44" y="56" width="2.6" height="3.4"/><rect x="81" y="52" width="2.6" height="3.4"/><rect x="86" y="58" width="2.6" height="3.4"/><rect x="62" y="60" width="2.6" height="3.4"/></g>`
    + smoke(12, 52, '#cde8e4', 0.3) + `<path d="M0 100V78l20-8 20 8 20-8 20 8 20-8v30z" fill="#143a40"/><path d="M0 78l20-8 20 8 20-8 20 8 20-8" stroke="#1f5058" stroke-width="1.2" fill="none"/>`
    + person(u, { skin: '#eec5a0', shade: '#c79a72', top: '#2c3440', eyes: 'none', brows: 'none', mouth: 'smirk',
      cloth: `<path d="M34 80l-6 24M66 80l6 24" stroke="#1b2028" stroke-width="1.2"/><g stroke="#f4f1ea" stroke-width="2.6" opacity=".9"><path d="M41 86h18M40 92h20M39 98h22"/></g>` + `<path d="M34 78l8 26H28zM66 78l-8 26h14z" fill="#2c3440"/>` + crease('M36 82l7 22M64 82l-7 22', 0.4, 0.8),
      collar: `<path d="M35 76q15 10 30 0l3 8q-18 10-36 0z" fill="#c2213a"/><path d="M35 76q15 10 30 0l3 8q-18 10-36 0z" fill="url(#${u}lit)"/><path d="M60 82l6 12-7-2-2 6-3-14z" fill="#a31b30"/>` + crease('M40 80q10 6 20 0', 0.3),
      face: `<path d="M31.5 42q18.5-6.5 37 0v7.5q-9.5 4.5-18.5-1-9 5.5-18.5 1z" fill="#15131c"/><path d="M31.5 42q18.5-6.5 37 0" stroke="#fff" stroke-width=".5" fill="none" opacity=".25"/><ellipse cx="43" cy="46" rx="4.2" ry="3" fill="#fff"/><ellipse cx="57" cy="46" rx="4.2" ry="3" fill="#fff"/><circle cx="44.5" cy="46.2" r="2" fill="#4a7a5a"/><circle cx="58.5" cy="46.2" r="2" fill="#4a7a5a"/><circle cx="44.5" cy="46.2" r=".9" fill="${INK}"/><circle cx="58.5" cy="46.2" r=".9" fill="${INK}"/><circle cx="43.8" cy="45.4" r=".6" fill="#fff"/><circle cx="57.8" cy="45.4" r=".6" fill="#fff"/>`
        + dots([[39, 60, 0.5], [42, 62, 0.5], [46, 63.5, 0.5], [50, 64, 0.5], [54, 63.5, 0.5], [58, 62, 0.5], [61, 60, 0.5], [44, 60.5, 0.5], [56, 60.5, 0.5]], '#7a5a44', 0.7) + `<path d="M64 52l3 4" stroke="#c79a72" stroke-width="1"/>`,
      hat: `<path d="M31 40c-2-17 8-24 19-24s21 7 19 24q-19-8-38 0z" fill="#3a4250"/><path d="M31 40c-2-17 8-24 19-24s21 7 19 24q-19-8-38 0z" fill="url(#${u}lit)"/><path d="M31 40q19-8 38 0l-.5-5.5q-18.5-7-37 0z" fill="#222831"/>` + crease('M38 20q-3 8-3 15M46 17v14M54 17v14M62 20q3 8 3 15', 0.25, 0.9) + `<circle cx="50" cy="14.5" r="3" fill="#3a4250"/>`,
      front: `<path d="M64 104c-5-12-2-22 5-26h12c7 4 10 14 5 26z" fill="#b8905c"/><path d="M64 104c-5-12-2-22 5-26h12c7 4 10 14 5 26z" fill="url(#${u}lit)"/><path d="M69 78l-3-6 6 2.5 3-4 3 4 6-2.5-3 6z" fill="#8a6238"/><path d="M68 79h14" stroke="#5b3a1e" stroke-width="1.6" stroke-linecap="round"/><path d="M75 84v12M71.5 87c2.5-2.5 7-1 7 1.2s-7 1.2-7 3.6 4.5 3.4 7 1" stroke="#5b3a1e" stroke-width="1.4" fill="none"/>`
        + `<circle cx="71" cy="72" r="2.6" fill="url(#${u}gold)"/><circle cx="78" cy="70" r="2.2" fill="url(#${u}gold)"/><path d="M83 72l2.5-3 2.5 3-2.5 3z" fill="#6fe3d2"/>` + sparkle(86, 66, 1.4)
        + `<g fill="none" stroke="#cfd6de" stroke-width="1.1"><circle cx="20" cy="86" r="3.4"/><path d="M20 89.5v9M20 94h2.5M20 97h2"/><path d="M17.5 88.5l-4 8M14.5 93l2 1"/></g>` })],

  sorciere: ['village', (u) => sky(u) + shelf(30, '#2a1d14') + shelf(12, '#2a1d14') + bottle(10, 30, '#8bd450', 1.1) + bottle(20, 30, '#c2455e', 0.9) + bottle(84, 30, '#6fb7e0', 1.1) + bottle(92, 30, '#e2b93b', 0.8) + bottle(14, 12, '#b277c9', 0.8) + bottle(88, 12, '#8bd450', 0.9)
    + `<circle cx="28" cy="25" r="3.4" fill="#efe8d6"/><circle cx="26.8" cy="24.5" r=".9" fill="${INK}"/><circle cx="29.2" cy="24.5" r=".9" fill="${INK}"/><path d="M26.5 27.5h3" stroke="${INK}" stroke-width=".6"/>`
    + cobweb(100, 0, 1.1, 90) + spider(70, 30, 24, 1) + smoke(16, 78, '#8bd450', 0.45) + smoke(86, 84, '#8bd450', 0.3)
    + person(u, { skin: '#d6e6ad', shade: '#a9bd7c', top: '#3b2a55', eyes: 'sly', iris: '#d9a21e', brows: 'angry', browColor: '#b5561a', mouth: 'grin', lip: '#6a3a50', lash: true,
      hairBack: hairLong('#e07b2a'),
      cloth: `<path d="M44 80l6 5 6-5 2 4-8 7-8-7z" fill="#2a1d3d"/>` + sparkle(50, 86, 2, '#e2bf5e') + dots([[26, 92, 0.9], [34, 98, 0.8], [68, 98, 0.8], [74, 90, 0.9]], '#8bd450', 0.8) + crease('M32 84q-2 10 0 20M68 84q2 10 0 20'),
      hair: fringe('#e07b2a'),
      face: `<circle cx="56.5" cy="53.5" r="1.4" fill="#7a9a3a"/><circle cx="56.2" cy="53.2" r=".4" fill="#d9f29a"/><path d="M48.5 49.5q-2.5 4 0 5.5 2 1 4-.5" stroke="#a9bd7c" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M50 63l1 3 1-3z" fill="#a9bd7c"/>`,
      hat: `<ellipse cx="50" cy="30.5" rx="30" ry="6.5" fill="#2a1d3d"/><ellipse cx="50" cy="30.5" rx="30" ry="6.5" fill="url(#${u}lit)"/><path d="M34 30.5L55 4q3-4 7-3-3 2-2 6l6 23.5z" fill="#2a1d3d"/><path d="M34 30.5L55 4q3-4 7-3-3 2-2 6l6 23.5z" fill="url(#${u}lit)"/><path d="M36.5 27.5q14 5 28.5 0l-1.5-5.5q-12.5 4-24 0z" fill="#8bd450"/><rect x="46.5" y="21" width="7.5" height="6.5" rx="1" fill="none" stroke="url(#${u}gold)" stroke-width="1.5"/><path d="M52 12l5 1-1 5-5-1z" fill="#4a3a6a"/><path d="M52 12l5 1-1 5-5-1z" fill="none" stroke="#e2bf5e" stroke-width=".5" stroke-dasharray="1 .8"/>` + shine('M24 30q10-4 20-4', 0.2),
      front: `<path d="M12 104V88l-3-6v-6h12v6l-3 6v16z" fill="#d7f2ff" opacity=".45"/><path d="M10.5 104V92h9v12z" fill="#8bd450"/><path d="M10.5 92q4.5-2 9 0" stroke="#d9f29a" stroke-width="1" fill="none"/><rect x="8" y="73" width="14" height="3.4" rx="1" fill="#8a6238"/><path d="M11 80v8" stroke="#fff" stroke-width="1" opacity=".6" stroke-linecap="round"/>` + dots([[15, 68, 1.6], [19, 62, 1.1], [13, 58, 0.8], [14, 96, 0.9], [17, 99, 0.7]], '#b7f07a', 0.9)
        + at(82, 88, 1, `<path d="M-8 16V2q0-9 8-9t8 9v14z" fill="${INK}"/><path d="M-7-5l-1-8 6 5zM7-5l1-8-6 5z" fill="${INK}"/><circle cx="-3" cy="-1" r="1.6" fill="#d9f24a"/><circle cx="3" cy="-1" r="1.6" fill="#d9f24a"/><ellipse cx="-3" cy="-1" rx=".5" ry="1.4" fill="${INK}"/><ellipse cx="3" cy="-1" rx=".5" ry="1.4" fill="${INK}"/><path d="M-1 2.5l1 1 1-1" stroke="#d99aa5" stroke-width=".7" fill="none"/><path d="M-4 3.5l-5-1M-4 4.5l-5 1M4 3.5l5-1M4 4.5l5 1" stroke="#fff" stroke-width=".4" opacity=".6"/>`) })],

  diseuse: ['village', (u) => sky(u) + curtains('#8a2f6e', '#52183f')
    + `<g>${[26, 34, 42, 58, 66, 74].map((x, i) => `<path d="M${x} 8v${34 - (i % 3) * 6}" stroke="#e2bf5e" stroke-width=".5" opacity=".7"/>` + dots([[x, 16 + (i % 2) * 3, 1.3], [x, 26 + (i % 3) * 2, 1.1], [x, 36 - (i % 2) * 4, 1.2]], ['#6fe3d2', '#e8476a', '#f0c64a'][i % 3], 0.85)).join('')}</g>`
    + at(50, 12, 0.8, `<circle r="12" cy="4" fill="#ffcf5a" opacity=".16"/><path d="M-5-2h10l2 9q-7 5-14 0z" fill="#ffcf5a"/><path d="M-5-2h10M-7 7q7 5 14 0M0-10v8" stroke="#8f6a17" stroke-width="1" fill="none"/>`)
    + person(u, { skin: '#d9a982', shade: '#b07d57', top: '#8a2f6e', eyes: 'sly', iris: '#3f8f6a', brows: 'raised', browColor: '#1f1a2b', mouth: 'lips', lip: '#a8243f', lash: true,
      hairBack: hairLong('#1f1a2b'),
      cloth: `<path d="M18 86q32 22 64 0l4 8q-36 22-72 0z" fill="#e2b93b"/><path d="M18 86q32 22 64 0l4 8q-36 22-72 0z" fill="url(#${u}lit)"/><path d="M22 90l4 3 4-2 4 4 4-2 4 4 4-1 4 3 4-3 4 1 4-4 4 2 4-4 4 2 4-3" stroke="#c2455e" stroke-width="1.2" fill="none"/><path d="M18 96l-1 6M26 100l-1 5M36 103v4M64 103v4M74 100l1 5M82 96l1 6" stroke="#e2b93b" stroke-width="1.2" stroke-linecap="round"/>`,
      collar: `<path d="M40 74q10 9 20 0" stroke="url(#${u}gold)" stroke-width="1.4" fill="none"/><path d="M38 76q12 13 24 0" stroke="#6fe3d2" stroke-width="1" fill="none" stroke-dasharray="1.6 1.2"/><circle cx="50" cy="82" r="2.4" fill="url(#${u}gold)"/><circle cx="50" cy="82" r="1" fill="#c2213a"/>`,
      face: `<circle cx="60" cy="56" r=".9" fill="#3a1d2a"/>` + both(`<circle cx="32.5" cy="56" r="4" fill="none" stroke="url(#${u}gold)" stroke-width="1.4"/><circle cx="32.5" cy="52" r="1" fill="#e2bf5e"/>`),
      hat: `<path d="M30.5 42c-2-17 8-25 19.5-25s21.5 8 19.5 25q-19.5-10-39 0z" fill="#d1477f"/><path d="M30.5 42c-2-17 8-25 19.5-25s21.5 8 19.5 25q-19.5-10-39 0z" fill="url(#${u}lit)"/><path d="M30.5 42q19.5-10 39 0l-.5-5q-19-9-38 0z" fill="url(#${u}gold)"/><path d="M36 26q14-6 28 0M33 33q17-7 34 0" stroke="#f7a8c8" stroke-width=".8" fill="none" opacity=".7"/>` + dots([[40, 22, 1], [50, 20, 1], [60, 22, 1], [45, 28, 0.8], [55, 28, 0.8]], '#f7d36a', 0.9)
        + `<path d="M68 36c7 4 10 13 9 24-5-5-8-11-9-18z" fill="#d1477f"/><path d="M70 40q4 6 5 14" stroke="#a32a5e" stroke-width="1" fill="none"/>`
        + `<g fill="url(#${u}gold)"><circle cx="36" cy="41.5" r="1.7"/><circle cx="43" cy="39" r="1.7"/><circle cx="50" cy="38.2" r="1.9"/><circle cx="57" cy="39" r="1.7"/><circle cx="64" cy="41.5" r="1.7"/></g>`,
      front: tarot(16, 86, -24, `<circle r="3.4" fill="#e2b93b"/><path d="M0-6v2M0 4v2M-5 0h1.6M3.4 0H5" stroke="#e2b93b" stroke-width=".8"/>`) + tarot(25, 82, -8, `<path d="M0-5a5 5 0 100 10 3.8 5 0 110-10z" fill="#4a3a92"/>`) + tarot(34, 84, 10, `<path d="M0-5l1.4 3.4 3.6.4-2.7 2.4.8 3.6L0 3l-3.1 1.8.8-3.6L-5-1.2l3.6-.4z" fill="#c2455e"/>`)
        + `<path d="M12 98q10-8 26-2l-2 8H12z" fill="#d9a982"/><path d="M20 96l2 4M27 95l1 4" stroke="#b07d57" stroke-width=".7"/>` })],

  gremlin: ['village', (u) => sky(u) + gear(16, 20, 11, '#0f2f36') + gear(84, 26, 14, '#0f2f36') + gear(70, 8, 7, '#174048') + gear(10, 64, 8, '#174048', 0.8)
    + `<path d="M0 44h20v6H0zM78 56h22v6H78z" fill="#0c252b"/><path d="M20 42v10M78 54v10" stroke="#3a5a60" stroke-width="2.4"/>` + dots([[6, 47, 1], [14, 47, 1], [86, 59, 1], [94, 59, 1]], '#3a5a60')
    + `<path d="M30 70l-5-9 7 3-1-9 6 7 2-7 2 8" fill="none" stroke="#ffd23f" stroke-width="1.2" stroke-linejoin="round" opacity=".9"/>` + sparkles([[24, 56, 1.6, 0.9], [78, 44, 1.4, 0.8], [88, 74, 1.2, 0.8], [36, 12, 1.2, 0.7]], '#ffe98a')
    + both(`<path d="M30 52L2 28l9 34z" fill="#5a8fa8"/><path d="M28 52L9 36l6 20z" fill="#f2a6b8"/><path d="M13 40l10 10M12 46l8 6" stroke="#c97a90" stroke-width=".7"/><path d="M4 30l4 6" stroke="#3f6f86" stroke-width="1.4" stroke-linecap="round"/>`)
    + `<path d="M20 104c2-15 12-22 30-22s28 7 30 22z" fill="#3f6f86"/><path d="M20 104c2-15 12-22 30-22s28 7 30 22z" fill="url(#${u}lit)"/><path d="M38 88q12 8 24 0" stroke="#2c5468" stroke-width="1.4" fill="none"/>`
    + `<ellipse cx="50" cy="55" rx="24" ry="25" fill="#6aa7c2"/><ellipse cx="50" cy="55" rx="24" ry="25" fill="url(#${u}lit)"/>` + dots([[32, 62, 1.6], [68, 64, 1.4], [60, 34, 1.2], [36, 38, 1]], '#4a87a2', 0.8)
    + both(`<circle cx="40" cy="49" r="9.5" fill="#1d3a48"/><circle cx="40" cy="49" r="8.5" fill="#fff36b"/><circle cx="40" cy="49" r="8.5" fill="url(#${u}lit)"/><ellipse cx="41" cy="50" rx="2" ry="5.8" fill="${INK}"/><circle cx="37.5" cy="45.5" r="2" fill="#fff"/><path d="M30.5 38l11 3.5" stroke="#3f6f86" stroke-width="2.6" stroke-linecap="round"/>`)
    + `<path d="M48 56l2 3 2-3" stroke="#3f6f86" stroke-width="1.2" fill="none" stroke-linecap="round"/>`
    + `<path d="M33 64q17 16 34 0z" fill="#3a1520"/><path d="M42 72q8 4 16 0-8-3-16 0z" fill="#c2455e"/><path d="M34.5 64.5l3 4.5 3-4 3 4.5 3-4.5 3 4.5 3-4.5 3 4.5 3-4.5 3 4 2.5-4.5z" fill="#fff"/>`
    + `<path d="M43 31l3-9 4 7 4-8 3 9" fill="none" stroke="#3f6f86" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`
    + at(80, 88, 1, `<g transform="rotate(-30)"><rect x="-2" y="-16" width="4" height="26" rx="1.5" fill="#9aa6b6"/><path d="M-6-22a6 6 0 0112 0l-3 2v4h-6v-4z" fill="#9aa6b6"/><path d="M-2-22h4v5h-4z" fill="#0c252b"/><path d="M-1-12v18" stroke="#fff" stroke-width=".6" opacity=".6"/></g><path d="M-8 2q4-4 8-2t8 0l2 6q-9 6-18 0z" fill="#6aa7c2"/><path d="M-5 3v4M0 2v5M5 3v4" stroke="#3f6f86" stroke-width=".8"/>`)
    + at(20, 92, 1, `<path d="M-5-3l5-3 5 3v6l-5 3-5-3z" fill="#9aa6b6"/><circle r="2.2" fill="#0c252b"/><path d="M-5-3l5-3 5 3" stroke="#fff" stroke-width=".6" fill="none" opacity=".6"/>`)],

  insomniaque: ['village', (u) => `<rect width="100" height="100" fill="#2c4a5e"/>` + sky(u).replace('/>', ' opacity=".55"/>')
    + `<g opacity=".16" stroke="#fff" stroke-width=".6">${[10, 26, 42, 58, 74, 90].map((x) => `<path d="M${x} 0v100"/>`).join('')}</g>`
    + at(74, 28, 1, `<rect x="-17" y="-20" width="34" height="40" rx="2" fill="#0b1230"/><circle cx="5" cy="-6" r="6.5" fill="#f8eec2"/><circle cx="7.5" cy="-8" r="5.5" fill="#0b1230"/>` + dots([[-10, -12, 0.7], [-6, 4, 0.6], [10, 10, 0.7], [-12, 12, 0.5], [2, -15, 0.5]], '#fff', 0.9) + `<path d="M0-20v40M-17 0h34" stroke="#efe8d6" stroke-width="1.8"/><rect x="-17" y="-20" width="34" height="40" rx="2" fill="none" stroke="#efe8d6" stroke-width="2.4"/><rect x="-20" y="20" width="40" height="3" rx="1" fill="#efe8d6"/>`)
    + `<path d="M52 4q4 22-2 46l8 0q3-24 0-46z" fill="#c2455e" opacity=".85"/>` + crease('M55 6q2 20-1 42', 0.3)
    + at(20, 24, 1, `<circle r="11" fill="#efe8d6"/><circle r="11" fill="none" stroke="#8a6238" stroke-width="2"/><circle r="9" fill="none" stroke="#b9ad8e" stroke-width=".5"/><path d="M0-8v1.6M8 0H6.4M0 8V6.4M-8 0h1.6" stroke="${INK}" stroke-width="1"/><path d="M0 0l4.5-2.5M0 0V-6.5" stroke="${INK}" stroke-width="1.3" stroke-linecap="round"/><circle r="1" fill="#c2213a"/>`)
    + `<path d="M0 104V72q6-8 14-8t14 8v32z" fill="#6b4a2e"/><path d="M4 100V74q4-5 10-5t10 5v26z" fill="#8a6238"/>`
    + person(u, { skin: '#f3d2b8', shade: '#d3a688', top: '#6fa3c9', eyes: 'tired', iris: '#5a7a4a', brows: 'sad', browColor: '#7a3f2a', mouth: 'flat', lash: true,
      hairBack: `<path d="M29 50C26 26 39 20 50 20s24 6 21 30c1 8 2 14 0 20H29c-2-6-1-12 0-20z" fill="#7a3f2a"/><circle cx="50" cy="16" r="8.5" fill="#7a3f2a"/><path d="M44 12q6-4 12 0M45 19q5 3 10 0" stroke="#5a2a1a" stroke-width=".8" fill="none"/><path d="M41 22q9 5 18 0" stroke="#c2455e" stroke-width="2"/>`,
      cloth: dots([[24, 90, 1.2], [32, 98, 1.2], [40, 88, 1.2], [60, 88, 1.2], [68, 98, 1.2], [76, 90, 1.2], [50, 100, 1.2]], '#fff', 0.55) + crease('M50 84v20', 0.25, 0.8) + dots([[50, 90, 1], [50, 96, 1]], '#3f6f96'),
      collar: `<path d="M38 75l12 11 12-11 4 6-16 13-16-13z" fill="#e9f2fa"/>` + crease('M41 79l9 8 9-8', 0.2),
      hair: fringe('#7a3f2a') + `<path d="M33 44q-5 6-3 14M67 44q5 6 3 14M40 22l-4-6M60 22l5-5" stroke="#7a3f2a" stroke-width="1.4" fill="none" stroke-linecap="round"/>`,
      face: `<path d="M46 60q4 1.5 8 0" stroke="#d3a688" stroke-width=".8" fill="none"/>`,
      front: `<path d="M66 104V84h20v20z" fill="#f4f1ea"/><path d="M66 84h20v20H66z" fill="url(#${u}lit)"/><path d="M86 88q7 0 7 6t-7 6" stroke="#f4f1ea" stroke-width="2.4" fill="none"/><ellipse cx="76" cy="84" rx="10" ry="2.4" fill="#5a3320"/><path d="M70 92l3 4 3-4 3 4 3-4" stroke="#c2455e" stroke-width="1.2" fill="none"/>` + smoke(74, 80, '#fff', 0.45)
        + `<path d="M58 96q6-6 12-2l-2 8q-6 2-10-2z" fill="#f3d2b8"/>` + at(30, 64, 0.7, zzz()).replace('#e9e2ff', '#e9e2ff" opacity=".35') })],

  divinateur: ['village', (u) => sky(u) + starfield(101, 26, 70)
    + `<g fill="none" stroke="#9fe8f2" stroke-width=".6" opacity=".6"><path d="M8 18l10 8 12-6 8 10M70 10l8 12 12-2M78 22l-4 12 10 8"/><circle cx="50" cy="44" r="40" stroke-dasharray="1.5 3"/><circle cx="50" cy="44" r="46" opacity=".5"/></g>` + dots([[8, 18, 1.3], [18, 26, 1.1], [30, 20, 1.4], [38, 30, 1.1], [70, 10, 1.3], [78, 22, 1.5], [90, 20, 1.1], [74, 34, 1.1], [84, 42, 1.3]], '#fff')
    + `<g fill="none" stroke="#e2bf5e" stroke-width=".9" stroke-linecap="round" opacity=".8"><path d="M10 50v6M7.5 52l5 2.5"/><circle cx="90" cy="58" r="2.6"/><path d="M90 60.6v4M88.2 62.8h3.6"/><path d="M12 70q3-4 6 0t-6 0"/></g>`
    + at(86, 84, 1, `<path d="M-2 16L4-14l6 2L6 16z" fill="#0c252b"/><path d="M0-18l14 5-2 6-14-5z" fill="url(#${u}gold)"/><path d="M-4 16h14" stroke="#0c252b" stroke-width="2.4"/>`)
    + person(u, { skin: '#e2b48c', shade: '#b98a61', top: '#27496b', eyes: 'closed', brows: 'thick', browColor: '#4a3324', mouth: 'none',
      cloth: `<path d="M50 84v20" stroke="#e2bf5e" stroke-width="1.4"/>` + both(`<path d="M30 88l3 2.5-3 2.5-3-2.5zM38 96l3 2.5-3 2.5-3-2.5z" fill="none" stroke="#9fe8f2" stroke-width=".8"/>`) + crease('M26 86q-2 8-2 18M74 86q2 8 2 18'),
      collar: `<path d="M34 79q16 12 32 0l4 9q-20 12-40 0z" fill="url(#${u}gold)"/><path d="M38 85l3-3 3 3.5 3-3 3 3.5 3-3.5 3 3 3-3.5 3 3" stroke="#8f6a17" stroke-width=".8" fill="none"/>`,
      face: beard('#4a3324') + moustache('#5b4030') + halo(50, 33, 9, '#6fe3d2') + `<path d="M43 33q7-6.5 14 0-7 6.5-14 0z" fill="#fff"/><circle cx="50" cy="33" r="2.8" fill="#3fb7c9"/><circle cx="50" cy="33" r="1.2" fill="${INK}"/><circle cx="49.2" cy="32.2" r=".6" fill="#fff"/><path d="M43 33q7-6.5 14 0" stroke="#27496b" stroke-width="1" fill="none"/>`
        + `<g stroke="#9fe8f2" stroke-width="1.2" stroke-linecap="round" opacity=".9"><path d="M50 25v-4M42.5 27.5l-3-3M57.5 27.5l3-3"/></g>` + `<path d="M46 64l-1 10M54 64l1 10" stroke="#e2bf5e" stroke-width=".8"/><circle cx="45" cy="74.5" r="1.1" fill="#e2bf5e"/><circle cx="55" cy="74.5" r="1.1" fill="#e2bf5e"/>`,
      hair: `<path d="M32.5 46C30 28 40 23 50 23s20 5 17.5 23c-1-7-3-11-6-13-6-3-17-3-23 0-3 2-5 6-6 13z" fill="#4a3324"/>` + shine('M37 30q6-5 13-5'),
      front: `<path d="M50 88v-8" stroke="#e2bf5e" stroke-width=".6"/>` + halo(50, 95, 8, '#6fe3d2') + `<path d="M50 88l4.5 6.5-4.5 8-4.5-8z" fill="#6fe3d2"/><path d="M50 88l4.5 6.5-4.5 8z" fill="#2f9f92"/><path d="M48 92l2-2" stroke="#fff" stroke-width=".8" stroke-linecap="round"/>` })],

  conservateur: ['village', (u) => sky(u) + `<rect width="100" height="100" fill="#2a1d14" opacity=".35"/>` + shelf(24) + shelf(50)
    + at(14, 24, 1, `<path d="M-4 0c-3-5-2-11 1.5-13l-1-3h7l-1 3C6-11 7-5 4 0z" fill="#3f7fc2"/><path d="M-3.5-8h7M-3.8-5h7.6" stroke="#fff" stroke-width=".6" opacity=".7"/>`)
    + at(30, 24, 1, `<path d="M-4.5 0v-2.5q-2-3-2-5.5a6.5 6.5 0 0113 0q0 2.5-2 5.5V0z" fill="#efe8d6"/><circle cx="-2.2" cy="-7.5" r="1.6" fill="${INK}"/><circle cx="2.2" cy="-7.5" r="1.6" fill="${INK}"/><path d="M-.8-4.5l.8-1.5.8 1.5zM-2.5-1.5v1.5M0-1.5V0M2.5-1.5V0" stroke="${INK}" stroke-width=".6" fill="${INK}"/>`)
    + at(80, 24, 1, `<path d="M-6 0v-9l6-5 6 5V0z" fill="url(#${u}gold)"/><path d="M-3.5-7q3.5-2 7 0M-2 0v-5h4v5" stroke="#8f6a17" stroke-width=".8" fill="none"/>`)
    + at(16, 50, 1, `<rect x="-7" y="-14" width="14" height="14" fill="#5b1020"/><rect x="-5.5" y="-12.5" width="11" height="11" fill="#6fb7e0"/><path d="M-5.5-4l3.5-4 3 3 2-2 3 4v1.5h-11z" fill="#58b36a"/><circle cx="3" cy="-9.5" r="1.3" fill="#fff3b0"/><rect x="-7" y="-14" width="14" height="14" fill="none" stroke="url(#${u}gold)" stroke-width="1.2"/>`)
    + at(84, 50, 1, `<path d="M-8 0q0-5 3-8l2 3 3-6 3 6 2-3q3 3 3 8z" fill="#58b36a"/><path d="M-8 0h16v2.5H-8z" fill="url(#${u}gold)"/><circle cy="-3" r="1.4" fill="#c2213a"/>`)
    + `<path d="M0 0h100v6H0z" fill="#1a120c"/>`
    + person(u, { skin: '#f0cfae', shade: '#cba27c', top: '#6b4a3a', eyes: 'open', iris: '#5a7a8a', brows: 'thick', browColor: '#efeae0', mouth: 'smile',
      cloth: lapels('#7d5846') + `<path d="M36 90q6 6 10 2" stroke="url(#${u}gold)" stroke-width=".9" fill="none" stroke-dasharray="1.2 .8"/><circle cx="35.5" cy="90" r="2.4" fill="url(#${u}gold)"/><circle cx="35.5" cy="90" r="1.2" fill="#f4f1ea"/>` + dots([[50, 92, 0.9], [50, 98, 0.9]], '#3a2412'),
      collar: `<path d="M44 79l6 3.5 6-3.5 2.5 7-8.5-2.5-8.5 2.5z" fill="#9a2c3f"/><circle cx="50" cy="82.5" r="1.5" fill="#7a1f30"/>` + dots([[46, 82, 0.5], [54, 82, 0.5], [47.5, 84, 0.5], [52.5, 84, 0.5]], '#f4f1ea', 0.8),
      hair: both(`<path d="M32.5 50c-3-9-1-17 4-20 0 7 0 11 1 16z" fill="#efeae0"/><path d="M31 42l-3-3M31 46l-4-1" stroke="#efeae0" stroke-width="1.4" stroke-linecap="round"/>`) + `<path d="M44 27q6-4 12 0-6-1.5-12 0z" fill="#efeae0"/>` + shine('M42 29q8-4 16 0', 0.3, 2),
      face: glasses('#3a2a1a') + moustache('#efeae0') + `<path d="M43.5 59q6.5 9 13 0-6.5 3-13 0z" fill="#efeae0"/><path d="M37 51q2 2 1 5M63 51q-2 2-1 5M43 33q7-2 14 0M44 36q6-1.5 12 0" stroke="#cba27c" stroke-width=".8" fill="none" opacity=".8"/>`,
      front: at(22, 88, 1.1, `<path d="M-5-15h10l-1.5 5c6.5 4 7.5 15 1.5 22h-10c-6-7-5-18 1.5-22z" fill="#c9773a"/><path d="M-5-15h10l-1.5 5c6.5 4 7.5 15 1.5 22h-10c-6-7-5-18 1.5-22z" fill="url(#${u}lit)"/><path d="M-6.5-6q-5.5 2-3 9M6.5-6q5.5 2 3 9" stroke="#c9773a" stroke-width="2" fill="none"/><path d="M-6.5 0h13M-7.5 6h15" stroke="#3a2a1a" stroke-width="1"/><path d="M-5.5 3l2-2.5 2 2.5 2-2.5 2 2.5 2-2.5 1.5 2.5" stroke="#3a2a1a" stroke-width=".8" fill="none"/><path d="M-5-15h10" stroke="#3a2a1a" stroke-width="1.4"/><path d="M3 8q2-4 1-8" stroke="#000" stroke-width=".5" opacity=".4"/>`)
        + at(78, 86, 1, `<path d="M4 6l8 12" stroke="#5b3a1e" stroke-width="3.4" stroke-linecap="round"/><circle r="8" fill="#bfe3ff" opacity=".35"/><circle r="8" fill="none" stroke="url(#${u}gold)" stroke-width="2"/><path d="M-4.5-3q2-3 5-3.5" stroke="#fff" stroke-width="1.4" fill="none" stroke-linecap="round" opacity=".8"/>`) })],

  villageois: ['village', (u) => sky(u) + moon(u, 82, 16, 7) + starfield(111, 10, 30) + hills(66, '#1f5a4a', 7)
    + at(18, 66, 1, `<path d="M-9 8V-6l9-7 9 7V8z" fill="#7a2f2a"/><path d="M-11-5l11-9 11 9" stroke="#3a1512" stroke-width="2" fill="none"/><rect x="-3" y="-2" width="6" height="10" fill="#3a1512"/><path d="M-3-2l6 10M3-2l-6 10" stroke="#7a2f2a" stroke-width=".8"/><rect x="-2" y="-10" width="4" height="3.4" fill="#ffd98a"/>`)
    + at(80, 56, 1, `<path d="M-3 18L-1.5-6h3L3 18z" fill="#3a2a1e"/><g stroke="#d9d2c2" stroke-width="2.2" stroke-linecap="round"><path d="M0-6L-12-16M0-6l12-10M0-6L-10 6M0-6l10 12"/></g><circle cy="-6" r="2" fill="#3a2a1e"/>`)
    + `<path d="M0 100V78q50-8 100 0v22z" fill="#c9a23a"/><g stroke="#8f6a17" stroke-width=".8" opacity=".6">${[6, 18, 30, 42, 58, 70, 82, 94].map((x) => `<path d="M${x} 100l${(50 - x) / 5} -22"/>`).join('')}</g>`
    + `<g stroke="#3a2a1e" stroke-width="1.6" stroke-linecap="round"><path d="M0 84h30M0 90h30M6 80v14M18 80v14"/></g>`
    + at(88, 86, 1, `<path d="M-9 8q-2-14 9-16 11 2 9 16z" fill="#e3c46a"/><path d="M-6 6q0-9 3-12M0 8V-6M5 6q0-8-2-12" stroke="#b08a2a" stroke-width=".8" fill="none"/>`)
    + person(u, { skin: '#efc49c', shade: '#c9966c', top: '#c2455e', eyes: 'open', iris: '#5a7a3a', brows: 'soft', browColor: '#8a5a2a', mouth: 'smile', blush: '#e8735a',
      cloth: `<g stroke="#8f1d2e" stroke-width=".8" opacity=".6"><path d="M14 88h72M12 96h76M26 78v26M38 76v28M62 76v28M74 78v26"/></g>`
        + `<path d="M36 84h28v20H36z" fill="#3f6f96"/><path d="M36 84h28v20H36z" fill="url(#${u}lit)"/><path d="M38 84l-4-8M62 84l4-8" stroke="#3f6f96" stroke-width="4"/><circle cx="38.5" cy="86.5" r="1.5" fill="url(#${u}gold)"/><circle cx="61.5" cy="86.5" r="1.5" fill="url(#${u}gold)"/><rect x="44" y="90" width="12" height="9" rx="1" fill="none" stroke="#2c4f6e" stroke-width="1"/><path d="M36 84h28" stroke="#2c4f6e" stroke-width="1" stroke-dasharray="1.5 1"/>`,
      collar: `<path d="M41 75l9 7 9-7 2 6-11 8-11-8z" fill="#f4f1ea"/>`,
      hair: `<path d="M33 46c-1-6 0-10 2-13 8-3 22-3 30 0 2 3 3 7 2 13-2-5-5-8-9-9-5-1-11-1-16 0-4 1-7 4-9 9z" fill="#8a5a2a"/>` + crease('M40 37l-2 5M46 35.5l-1 5M54 35.5l1 5M60 37l2 5', 0.3, 0.8),
      face: dots([[39, 50.5, 0.6], [41.5, 52, 0.6], [44, 50.5, 0.6], [56, 50.5, 0.6], [58.5, 52, 0.6], [61, 50.5, 0.6], [50, 49, 0.5]], '#b5734a', 0.75)
        + `<path d="M55 58q10 3 20-3" stroke="#d9b650" stroke-width="1.2" fill="none" stroke-linecap="round"/><path d="M73 55.5l4-3M74.5 56.5l5-1.5M73.5 54l3-4.5" stroke="#d9b650" stroke-width="1.1" stroke-linecap="round"/>`,
      hat: `<ellipse cx="50" cy="31" rx="32" ry="7.5" fill="#e8c766"/><ellipse cx="50" cy="31" rx="32" ry="7.5" fill="url(#${u}lit)"/><path d="M35 31c0-13 6-18 15-18s15 5 15 18z" fill="#dbb64e"/><path d="M35 31c0-13 6-18 15-18s15 5 15 18z" fill="url(#${u}lit)"/><path d="M35 29q15 5 30 0l-.5-4.5q-14.5 4-29 0z" fill="#9a2c3f"/>`
        + `<g stroke="#b08a2a" stroke-width=".6" fill="none" opacity=".7"><path d="M20 31q30 8 60 0M24 34q26 6 52 0M39 18q11-4 22 0M37 23q13-4 26 0"/><path d="M26 28l-4 5M34 26l-3 8M66 26l3 8M74 28l4 5M44 14v10M50 13v11M56 14v10"/></g><path d="M78 33l5 3M20 34l-4 3M16 30l-3-1" stroke="#e8c766" stroke-width="1" stroke-linecap="round"/>`,
      front: `<path d="M14 104V44" stroke="#8a5a2a" stroke-width="2.8" stroke-linecap="round"/><path d="M14 100V48" stroke="#fff" stroke-width=".6" opacity=".3"/><path d="M6 28v14q0 4 8 4t8-4V28M14 26v20" stroke="#cfd6de" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M8 92q6-6 12-2l-1 8q-6 3-11-1z" fill="#efc49c"/>` })],

  chasseur: ['village', (u) => sky(u) + starfield(121, 12, 36) + moon(u, 18, 18, 9) + pines(25, 76, 38, '#133a33', 7) + pines(27, 88, 30, '#0b2620', 6) + fog(80, 0.14)
    + at(84, 70, 1, `<path d="M-8 8V0q0-5 5-5h5l3-6 1 5 3-1-1 4q2 1 2 4v7h-2.5V3h-7v5z" fill="#08201b"/><path d="M5-11l-2-5M6-11l3-4M5-13l-3-1" stroke="#08201b" stroke-width="1" stroke-linecap="round"/>`)
    + person(u, { skin: '#e8bb92', shade: '#c08d63', top: '#4a6a3a', eyes: 'open', iris: '#6a5030', brows: 'angry', browColor: '#5b3a1e', mouth: 'flat',
      cloth: `<path d="M26 78l52 26" stroke="#5b3a1e" stroke-width="6"/><path d="M26 78l52 26" stroke="#3a2412" stroke-width=".7" stroke-dasharray="2 1.5" transform="translate(0 -2.4)"/>` + [0, 1, 2, 3, 4].map((i) => `<g transform="translate(${34 + i * 8.5} ${82 + i * 4.2}) rotate(27)"><rect x="-1.5" y="-3.5" width="3" height="7" rx="1" fill="url(#${u}gold)"/><rect x="-1.5" y="1.5" width="3" height="2" fill="#c2213a"/></g>`).join('')
        + `<rect x="16" y="84" width="10" height="9" rx="1.5" fill="#3f5a30"/><path d="M16 87h10" stroke="#2f4524" stroke-width="1"/><circle cx="21" cy="88.5" r=".9" fill="#e2bf5e"/>` + crease('M66 80q3 10 2 24', 0.3),
      collar: `<path d="M38 76l12 10 12-10 4 7-16 12-16-12z" fill="#6b8a55"/>` + crease('M41 80l9 8 9-8', 0.3) + `<path d="M34 80q16 10 32 0" stroke="#c9a06a" stroke-width="3" fill="none" opacity=".0"/>`,
      hair: `<path d="M33 48c-1-5 0-9 1-12h32c1 3 2 7 1 12-2-5-4-7-7-8H40c-3 1-5 3-7 8z" fill="#5b3a1e"/>`,
      face: moustache('#5b3a1e') + `<path d="M40.5 57q-5 1-7-3M59.5 57q5 1 7-3" stroke="#5b3a1e" stroke-width="1.8" fill="none" stroke-linecap="round"/>` + dots([[40, 62, 0.5], [43, 64, 0.5], [46.5, 65.5, 0.5], [50, 66, 0.5], [53.5, 65.5, 0.5], [57, 64, 0.5], [60, 62, 0.5], [38, 58.5, 0.5], [62, 58.5, 0.5], [48, 63, 0.5], [52, 63, 0.5]], '#5b3a1e', 0.65)
        + `<path d="M60 49l4 8" stroke="#b5665a" stroke-width="1.2" stroke-linecap="round"/><path d="M60.5 52l2.5-1M62 55l2.5-1" stroke="#b5665a" stroke-width=".7"/>`,
      hat: `<path d="M22 35q28-11 56 0l-3 4.5q-25-9-50 0z" fill="#3d5230"/><path d="M33 33.5c0-13 6-18 17-18s17 5 17 18q-17-5-34 0z" fill="#4f6a3e"/><path d="M33 33.5c0-13 6-18 17-18s17 5 17 18q-17-5-34 0z" fill="url(#${u}lit)"/><path d="M33.5 31.5q16.5-5 33 0l-.5-4.5q-16-4-32 0z" fill="#8a5a2a"/><circle cx="50" cy="28" r="1.6" fill="url(#${u}gold)"/><path d="M44 19q6-3 12 0" stroke="#000" stroke-width=".7" fill="none" opacity=".25"/>`
        + at(65, 29, 0.62, feather('#e8476a', '#ffd0d8'), 24) + at(63, 29, 0.42, feather('#f0c64a'), 44),
      front: `<g transform="rotate(16 14 70)"><rect x="12.5" y="20" width="3" height="52" rx="1.3" fill="#3a3a44"/><path d="M13.3 20v52" stroke="#fff" stroke-width=".6" opacity=".35"/><rect x="11.5" y="18" width="5" height="3" rx="1" fill="#15131c"/><path d="M10 70h8l3 34H8z" fill="#8a5a2a"/><path d="M10 70h8l3 34H8z" fill="url(#${u}lit)"/><rect x="10.5" y="60" width="7" height="3" fill="#6b7686"/><path d="M14 66q5 2 4 7" stroke="#6b7686" stroke-width="1.2" fill="none"/></g>` })],

  gardeducorps: ['village', (u) => sky(u) + starfield(127, 14, 40) + moon(u, 80, 18, 8) + houses(66, '#123a3c') + hills(72, '#0e2f30', 5) + fog(76, 0.12)
    + `<path d="M86 104V34" stroke="#5b3a1e" stroke-width="3" stroke-linecap="round"/>` + halo(86, 27, 13, '#ffb73a') + `<path d="M82 36h8l-1.5 5h-5z" fill="#3a3a44"/><path d="M86 14q7 9 3.5 17-3.5 4-7 0-3.5-8 3.5-17z" fill="#ffb73a"/><path d="M86 21q3 5 1.5 9-1.5 2-3 0-1.5-4 1.5-9z" fill="#fff3b0"/>`
    + person(u, { skin: '#b98560', shade: '#8f6040', top: '#3c4f5e', eyes: 'open', iris: '#3a2a1a', brows: 'angry', browColor: '#2a1d14', mouth: 'flat', lip: '#7a3a30',
      cloth: both(`<path d="M10 104c0-14 7-22 19-26l9 9-6 17z" fill="#8fa0ad"/><path d="M10 104c0-14 7-22 19-26l9 9-6 17z" fill="url(#${u}lit)"/><path d="M14 92q9-9 21-9M12 99q9-8 21-8" stroke="#4a5a68" stroke-width="1" fill="none"/>`)
        + `<path d="M36 84h28v20H36z" fill="#5b3a1e"/><path d="M36 84h28v20H36z" fill="url(#${u}lit)"/>` + crease('M43 84v20M57 84v20M36 93h28', 0.3, 0.8),
      collar: `<path d="M37 76q13 10 26 0l3 8q-16 11-32 0z" fill="#6b7b88"/><path d="M37 76q13 10 26 0l3 8q-16 11-32 0z" fill="url(#${u}lit)"/>` + dots([[40, 82.5, 0.8], [50, 86, 0.8], [60, 82.5, 0.8]], '#e2bf5e'),
      face: dots([[39, 58, 0.5], [41, 61, 0.5], [44, 63.5, 0.5], [47, 65, 0.5], [50, 65.5, 0.5], [53, 65, 0.5], [56, 63.5, 0.5], [59, 61, 0.5], [61, 58, 0.5], [46, 62, 0.5], [54, 62, 0.5], [50, 63, 0.5]], '#2a1d14', 0.7)
        + `<path d="M37.5 50l5 6.5" stroke="#e3b594" stroke-width="1.2" stroke-linecap="round"/>`,
      hat: `<path d="M31 47C28 24 38 15 50 15s22 9 19 32l-5-1c0-5-2-8-5-9H41c-3 1-5 4-5 9z" fill="#8fa0ad"/><path d="M31 47C28 24 38 15 50 15s22 9 19 32l-5-1c0-5-2-8-5-9H41c-3 1-5 4-5 9z" fill="url(#${u}lit)"/><path d="M35.5 38.5q14.5-6 29 0l-.5-4q-14-5.5-28 0z" fill="url(#${u}gold)"/><path d="M48 15.5h4V36h-4z" fill="#6b7b88"/>` + dots([[38.5, 36, 0.8], [44, 34.6, 0.8], [56, 34.6, 0.8], [61.5, 36, 0.8]], '#8f6a17') + shine('M36 30q2-8 8-11', 0.5),
      front: at(27, 84, 1, `<path d="M-17-19q17-7 34 0v15q0 17-17 26-17-9-17-26z" fill="url(#${u}gold)"/><path d="M-14-16.5q14-5.5 28 0v12.5q0 14-14 22-14-8-14-22z" fill="#2f7f78"/><path d="M0-19.2V18q14-8 14-22v-12.5Q7-19.2 0-19.2z" fill="#000" opacity=".16"/><path d="M-14-16.5q14-5.5 28 0v12.5q0 14-14 22-14-8-14-22z" fill="url(#${u}lit)"/>` + at(0, -1, 0.95, heart('#f4f1ea')) + dots([[-14.5, -14, 0.9], [14.5, -14, 0.9], [-13, 3, 0.9], [13, 3, 0.9], [0, 19, 0.9]], '#8f6a17'), -6) })],

  tanneur: ['solo', (u) => sky(u) + hills(72, '#3a260c', 5)
    + `<g stroke="#2a1a08" stroke-width="2.2" stroke-linecap="round"><path d="M4 100V30M40 100V30M2 32h40M62 100V36M98 100V36M60 38h40"/></g>`
    + `<path d="M10 36l6-3 6 3 8-2-2 12 4 10-5 9 2 12-9-4-4 7-5-7-9 4 2-12-5-9 4-10-2-12z" fill="#c9935a"/><path d="M10 36l6-3 6 3 8-2-2 12 4 10-5 9 2 12-9-4-4 7-5-7-9 4 2-12-5-9 4-10-2-12z" fill="url(#${u}lit)"/><path d="M16 33v50" stroke="#8a5a2a" stroke-width=".8" opacity=".6"/><path d="M10 36l-4-3M22 36l8-3M3 70l-2 2M29 70l3 3" stroke="#e8dcc0" stroke-width=".6"/>`
    + `<path d="M70 42l6-2 5 2 7-2 6 3-3 10 3 9-5 8 2 10-8-3-5 5-5-5-8 3 2-10-4-8 3-9-2-10z" fill="#a8743f"/><path d="M80 42v40" stroke="#6b4420" stroke-width=".8" opacity=".6"/>`
    + at(50, 92, 1, `<path d="M-46 12V2h20v10zM26 12V2h20v10z" fill="#3a260c"/><ellipse cx="-36" cy="2" rx="10" ry="2.6" fill="#6a4a1a"/><ellipse cx="36" cy="2" rx="10" ry="2.6" fill="#5a6a2a"/>`) + smoke(16, 90, '#e8dcc0', 0.25)
    + person(u, { skin: '#eac3a0', shade: '#c39670', top: '#8d8577', eyes: 'open', iris: '#5a6a7a', brows: 'sad', browColor: '#3a2f28', mouth: 'frown',
      cloth: both(`<path d="M20 86q4 3 9 2" stroke="#6b6557" stroke-width="2.2" fill="none"/>`) + crease('M24 84q-2 10-2 20M76 84q2 10 2 20'),
      collar: `<path d="M35 78h30l5 26H30z" fill="#8a5a2a"/><path d="M35 78h30l5 26H30z" fill="url(#${u}lit)"/><path d="M39 78q11-9 22 0" stroke="#5b3a1e" stroke-width="2.4" fill="none"/><rect x="43" y="88" width="14" height="10" rx="1.5" fill="#6b4420"/><path d="M43 91h14" stroke="#3a2412" stroke-width=".8"/><path d="M36.5 80l4 24M63.5 80l-4 24" stroke="#e8dcc0" stroke-width=".7" stroke-dasharray="1.6 1.4" opacity=".7"/><ellipse cx="38" cy="96" rx="2.6" ry="1.8" fill="#3a2412" opacity=".4"/><ellipse cx="60" cy="101" rx="2" ry="1.4" fill="#3a2412" opacity=".4"/>`,
      hair: hairShort('#3a2f28') + `<path d="M35 30l-4-5M42 25l-2-6M50 23.5l1-6M58 25l3-6M65 30l5-4M39 34l-1 6M47 33l0 6M55 33l2 6" stroke="#3a2f28" stroke-width="1.7" stroke-linecap="round"/>`,
      face: dots([[40, 61, 0.5], [43, 63, 0.5], [47, 64.5, 0.5], [53, 64.5, 0.5], [57, 63, 0.5], [60, 61, 0.5], [50, 65.5, 0.5]], '#3a2f28', 0.55)
        + `<path d="M60 50q2 4 0 6.5-2-2.5 0-6.5z" fill="#8fd0ff"/><circle cx="59.5" cy="54.5" r=".5" fill="#fff"/><path d="M37 50q2 3 6 3M63 50q-2 3-6 3" stroke="#a87a9a" stroke-width="1" fill="none" opacity=".5"/>`,
      front: at(82, 90, 1, `<g transform="rotate(20)"><rect x="-1.6" y="-4" width="3.2" height="16" rx="1.4" fill="#5b3a1e"/><path d="M-9-10q9-5 18 0l-2 6q-7-3-14 0z" fill="#cfd6de"/><path d="M-8-9.5q8-4 16 0" stroke="#fff" stroke-width=".7" fill="none"/></g>`)
        + `<g fill="${INK}"><ellipse cx="30" cy="24" rx="1.3" ry=".9"/><ellipse cx="72" cy="28" rx="1.2" ry=".8"/><ellipse cx="54" cy="14" rx="1.1" ry=".8"/></g><path d="M29 23l-1.5-1.5M31 23l1.5-1.5M71 27l-1.5-1.5M73 27l1.5-1.5" stroke="#fff" stroke-width=".6" opacity=".7"/>` })],

  nobody: ['narrator', (u) => sky(u) + starfield(131, 40, 100) + fog(80, 0.14) + glow(u, 50, 46, 36, 0.35)
    + `<path d="M37 38c0-9 6-15 14-15s14 5 14 13c0 11-12 11-12 22" fill="none" stroke="#000" stroke-width="8" stroke-linecap="round" opacity=".35" transform="translate(2 3)"/><path d="M37 38c0-9 6-15 14-15s14 5 14 13c0 11-12 11-12 22" fill="none" stroke="url(#${u}gold)" stroke-width="8" stroke-linecap="round"/><path d="M39 36c1-7 6-10 12-10" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".5"/><circle cx="55" cy="75" r="5.5" fill="#000" opacity=".35"/><circle cx="53" cy="73" r="5.5" fill="url(#${u}gold)"/>` + sparkles([[24, 30, 2], [78, 24, 1.6], [80, 64, 1.4], [22, 66, 1.2]], '#fff3b0')],

  village: ['day', (u) => sky(u) + glow(u, 74, 26, 34, 0.9) + `<circle cx="74" cy="26" r="11" fill="#fff6c9"/>` + clouds(20, '#fff', 0.7)
    + `<path d="M16 24q2-2 4 0 2-2 4 0M30 14q2-2 4 0 2-2 4 0" stroke="#7a4a2a" stroke-width="1" fill="none" stroke-linecap="round"/>`
    + hills(66, '#8fb04a', 8) + `<path d="M0 100V74q25-10 50-2t50-4v32z" fill="#6aa84f"/><path d="M0 100V84q30-6 60-1t40-3v20z" fill="#588f3f"/>`
    + `<path d="M40 100q4-16 18-26" stroke="#e3c46a" stroke-width="5" fill="none" stroke-linecap="round"/>`
    + at(30, 78, 1, `<path d="M-14 8V-16l14-12 14 12V8z" fill="#f4e3c1"/><path d="M-14 8V-16l14-12v36z" fill="#000" opacity=".08"/><path d="M-18-14L0-30l18 16-3 3.5L0-24l-15 13.5z" fill="#9a2c3f"/><rect x="-4" y="-6" width="8" height="14" rx="1" fill="#8a5a2a"/><circle cx="2" cy="1" r=".8" fill="#e2bf5e"/><rect x="-11" y="-12" width="5" height="5" fill="#6fb7e0"/><rect x="6" y="-12" width="5" height="5" fill="#6fb7e0"/><path d="M-8.5-12v5M8.5-12v5" stroke="#f4e3c1" stroke-width=".7"/><rect x="7" y="-28" width="4" height="8" fill="#b5533a"/>`) + smoke(39, 48, '#fff', 0.5)
    + at(70, 84, 1, `<path d="M-11 8V-10l11-9 11 9V8z" fill="#efd6a8"/><path d="M-14-8L0-20l14 12-3 3L0-14l-11 9z" fill="#b5533a"/><rect x="-3" y="-2" width="6" height="10" fill="#7a4a2a"/><rect x="4" y="-8" width="4.5" height="4.5" fill="#6fb7e0"/>`)
    + dots([[12, 90, 1.2], [18, 94, 1], [52, 92, 1.2], [88, 94, 1.2], [94, 88, 1]], '#e8476a') + dots([[14, 92, 1], [50, 96, 1], [86, 90, 1]], '#fff6c9')],
};

// ---------- médaillon ----------
function ring(u) {
  let ticks = '';
  for (let i = 0; i < 24; i++) ticks += `<path d="M50 2.2v${i % 6 === 0 ? 3 : 1.6}" transform="rotate(${i * 15} 50 50)"/>`;
  return `<circle cx="50" cy="50" r="49.4" fill="url(#${u}gold)"/><circle cx="50" cy="50" r="46.8" fill="#1b1420"/>`
    + `<g stroke="#5a4210" stroke-width=".7" opacity=".7">${ticks}</g>`;
}

/** Scène brute d'un rôle : { team, defs, body }, à placer dans un viewBox 0 0 100 100. */
export function roleScene(id, u = nextId()) {
  const [team, draw] = SCENES[id] || SCENES.narrator;
  return { team, defs: defs(u, team), body: tidy(draw(u) + vignette(u)) };
}

/** Médaillon rond d'un rôle. Chaque appel produit des identifiants neufs. */
export function roleArt(id) {
  const u = nextId();
  const s = roleScene(id, u);
  return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">`
    + `<defs>${s.defs}<clipPath id="${u}c"><circle cx="50" cy="50" r="45.4"/></clipPath></defs>`
    + ring(u) + `<g clip-path="url(#${u}c)">${s.body}</g>`
    + `<circle cx="50" cy="50" r="45.4" fill="none" stroke="#000" stroke-width="1.2" opacity=".45"/><circle cx="50" cy="50" r="44.6" fill="none" stroke="#fff" stroke-width=".5" opacity=".22"/></svg>`;
}

// ---------- marques ----------
const MARK_ART = {
  vampire: ['#a3222f', '#5b0f1a', `<path d="M-9-4q9 8 18 0v3q-9 9-18 0z" fill="#fff"/><path d="M-6-2l2.5 9 2.5-7zM6-2l-2.5 9-2.5-7z" fill="#fff"/><path d="M0 7q1 2.5 0 4-1-1.5 0-4z" fill="#ff8a9a"/>`],
  peur: ['#5a4691', '#2a1f55', `<path d="M-10 0q10-10 20 0-10 10-20 0z" fill="#fff"/><circle r="4.2" fill="#6fe3d2"/><circle r="2" fill="#1b1824"/><circle cx="-1.3" cy="-1.3" r="1.1" fill="#fff"/><path d="M-10-5l2 2M0-9v2.6M10-5l-2 2" stroke="#fff" stroke-width="1.2" stroke-linecap="round"/>`],
  chauvesouris: ['#3a3147', '#15101c', at(0, -1, 0.62, bat('#f4f1ea'))],
  peste: ['#6f9433', '#33500f', `<circle r="3.2" fill="#fff"/><circle cx="-6" cy="-5" r="2.4" fill="#fff"/><circle cx="6" cy="-5" r="2.4" fill="#fff"/><circle cx="0" cy="7" r="2.4" fill="#fff"/><circle cx="7" cy="5" r="1.2" fill="#d9f29a"/><circle cx="-7" cy="4" r="1" fill="#d9f29a"/>`],
  amour: ['#e0568a', '#8a1f4a', at(0, -1, 0.82, heart('#fff'))],
  traitre: ['#8a5a2a', '#3a2412', at(0, 3, 0.72, dagger(), 30)],
  clarte: ['#e2b93b', '#8f6a17', `<circle r="4.5" fill="#fff"/><g stroke="#fff" stroke-width="2" stroke-linecap="round">${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<path d="M0-7.5v-3" transform="rotate(${a})"/>`).join('')}</g>`],
  assassin: ['#4a3b5e', '#1b1424', `<circle r="7.5" fill="none" stroke="#fff" stroke-width="1.8"/><path d="M0-11v7M0 4v7M-11 0h7M4 0h7" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/><circle r="1.8" fill="#ff5a4d"/>`],
};

/** Jeton d'une marque en morceaux : { defs, body }, à placer dans un viewBox 0 0 32 32. */
export function markParts(id, u = nextId()) {
  const [a, b, glyph] = MARK_ART[id] || MARK_ART.clarte;
  return {
    defs: `<linearGradient id="${u}m" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient><linearGradient id="${u}g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff6cf"/><stop offset=".5" stop-color="#e2bf5e"/><stop offset="1" stop-color="#8f6a17"/></linearGradient>`,
    body: `<rect x="1" y="1" width="30" height="30" rx="7.5" fill="url(#${u}g)"/><rect x="2.6" y="2.6" width="26.8" height="26.8" rx="6" fill="url(#${u}m)"/><rect x="4" y="4" width="24" height="24" rx="4.8" fill="none" stroke="#fff" stroke-width=".5" opacity=".3"/>`
      + `<g transform="translate(16 16)">${glyph}</g>`,
  };
}

/** Jeton carré d'une marque. */
export function markArt(id) {
  const m = markParts(id);
  return `<svg viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false"><defs>${m.defs}</defs>${m.body}</svg>`;
}

export const ART_IDS = Object.keys(SCENES);
export const MARK_ART_IDS = Object.keys(MARK_ART);
export const sceneTeam = (id) => (SCENES[id] || SCENES.narrator)[0];
