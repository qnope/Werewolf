// Illustrations originales, dessinées en SVG pour cette appli (aucune image du jeu n'est reprise).
// Chaque rôle est un médaillon rond ; les personnages partagent quelques briques de dessin.

const BG = {
  village: ['#4c9c93', '#14363f'],
  wolves: ['#5a4691', '#150e27'],
  vampires: ['#9a2c3f', '#27090f'],
  solo: ['#a67c38', '#33220c'],
  narrator: ['#33498a', '#0a0f2a'],
  day: ['#ffd98a', '#e08a3c'],
};
const INK = '#1b1824';
let uid = 0;

function frame(team, inner) {
  const [a, b] = BG[team] || BG.narrator;
  const id = `lg${uid++}`;
  return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">`
    + `<defs><radialGradient id="${id}" cx="50%" cy="32%" r="78%"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient>`
    + `<clipPath id="${id}c"><circle cx="50" cy="50" r="45.5"/></clipPath></defs>`
    + `<circle cx="50" cy="50" r="49" fill="#efe2b6"/><circle cx="50" cy="50" r="47" fill="#2a2233"/>`
    + `<circle cx="50" cy="50" r="45.5" fill="url(#${id})"/><g clip-path="url(#${id}c)">${inner}</g></svg>`;
}

// ---------- briques communes ----------
const at = (x, y, s, inner, r = 0) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">${inner}</g>`;
const moon = (x = 76, y = 22, r = 9) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#f6ebb8"/><circle cx="${x + r * 0.45}" cy="${y - r * 0.25}" r="${r * 0.85}" fill="#000" opacity=".28"/>`;
const stars = (pts) => pts.map(([x, y, r = 1]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" opacity=".8"/>`).join('');
const heart = (fill = '#e8476a') => `<path d="M0 9C-4 5-10 2-10-4c0-6 8-7 10-2 2-5 10-4 10 2 0 6-6 9-10 13z" fill="${fill}"/>`;
const dagger = () => `<path d="M0-16l3.2 16h-6.4z" fill="#e3e9f0"/><path d="M0-16l3.2 16H0z" fill="#aab4c2"/><rect x="-6" y="0" width="12" height="2.6" rx="1" fill="#d1a62c"/><rect x="-1.7" y="2.6" width="3.4" height="8" rx="1.2" fill="#5b3a1e"/>`;
const bat = (fill = '#17131f') => `<path d="M0 2c-2-4-5-5-7-3-3-4-8-4-12-1 4 0 5 3 5 6 3-2 5-1 6 2 2-2 5-2 8 2 3-4 6-4 8-2 1-3 3-4 6-2 0-3 1-6 5-6-4-3-9-3-12 1-2-2-5-1-7 3z" fill="${fill}"/>`;
const ghost = () => `<path d="M-8 10V-2a8 8 0 0116 0v12l-4-3-4 3-4-3z" fill="#f4f7ff"/><circle cx="-3" cy="-2" r="1.6" fill="${INK}"/><circle cx="3" cy="-2" r="1.6" fill="${INK}"/><ellipse cx="0" cy="3" rx="1.6" ry="2.2" fill="${INK}"/>`;
const zzz = () => `<g fill="none" stroke="#e9e2ff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M0 0h7l-7 8h7"/><path d="M11-9h5l-5 6h5" stroke-width="1.6"/><path d="M19-15h3.5l-3.5 4h3.5" stroke-width="1.3"/></g>`;

function eyes(kind = 'dot', color = '#ffd23f') {
  const both = (f) => f(43) + f(57);
  switch (kind) {
    case 'wide': return both((x) => `<circle cx="${x}" cy="46" r="4.7" fill="#fff"/><circle cx="${x}" cy="46.4" r="2.1" fill="${INK}"/>`);
    case 'tired': return both((x) => `<path d="M${x - 5} 50q5 3.5 10 0" stroke="#7d5a8c" stroke-width="2" fill="none" opacity=".7"/><circle cx="${x}" cy="46" r="4.7" fill="#fff"/><circle cx="${x}" cy="46.4" r="2.1" fill="${INK}"/><path d="M${x - 4.7} 44.6h9.4" stroke="#c98" stroke-width="1.4" opacity=".6"/>`);
    case 'sly': return both((x) => `<path d="M${x - 4.6} 46q4.6-3.8 9.2 0-4.6 2.6-9.2 0z" fill="#fff"/><circle cx="${x + 1.6}" cy="45.8" r="1.6" fill="${INK}"/>`);
    case 'closed': return both((x) => `<path d="M${x - 4} 46q4 3 8 0" stroke="${INK}" stroke-width="1.7" fill="none" stroke-linecap="round"/>`);
    case 'happy': return both((x) => `<path d="M${x - 4} 47q4-4 8 0" stroke="${INK}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`);
    case 'glow': return both((x) => `<circle cx="${x}" cy="46" r="5" fill="${color}" opacity=".3"/><circle cx="${x}" cy="46" r="2.5" fill="${color}"/>`);
    case 'none': return '';
    case 'angry': return both((x) => `<circle cx="${x}" cy="46.5" r="2.3" fill="${INK}"/>`) + `<path d="M38 41l8 2.6M62 41l-8 2.6" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>`;
    default: return both((x) => `<circle cx="${x}" cy="46" r="2.3" fill="${INK}"/>`);
  }
}

function mouth(kind = 'smile') {
  const line = (d) => `<path d="${d}" stroke="#7a2e2e" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
  switch (kind) {
    case 'flat': return line('M45 58h10');
    case 'frown': return line('M44 59.5q6-5 12 0');
    case 'smirk': return line('M45 58q6 2.5 11-3');
    case 'grin': return `<path d="M42 55q8 9 16 0z" fill="#fff" stroke="#7a2e2e" stroke-width="1.1"/>`;
    case 'fangs': return `<path d="M42.5 55q7.5 7 15 0z" fill="#5a0f1a"/><path d="M45 55.9l1.7 4.4 1.7-3.8zM51.6 56.5l1.7 3.8 1.7-4.4z" fill="#fff"/>`;
    case 'o': return `<ellipse cx="50" cy="58" rx="3" ry="3.6" fill="#5a1f1f"/>`;
    case 'none': return '';
    default: return line('M44 56q6 5 12 0');
  }
}

function person(o = {}) {
  const skin = o.skin || '#f2c9a3';
  const shade = o.shade || '#d7a57c';
  return [
    o.back || '',
    o.hairBack || '',
    `<path d="M12 104C12 84 28 75 50 75s38 9 38 29z" fill="${o.top || '#3b4a6b'}"/>`,
    `<rect x="44" y="60" width="12" height="19" rx="5" fill="${shade}"/>`,
    o.collar || '',
    o.noEars ? '' : `<circle cx="33" cy="48" r="4" fill="${skin}"/><circle cx="67" cy="48" r="4" fill="${skin}"/>`,
    `<ellipse cx="50" cy="46" rx="17" ry="20" fill="${skin}"/>`,
    o.under || '',
    o.hair || '',
    eyes(o.eyes, o.eyeColor),
    mouth(o.mouth),
    o.face || '',
    o.hat || '',
    o.front || '',
  ].join('');
}

const hairShort = (c) => `<path d="M32.5 45C31 27 41 23 50 23s19 4 17.5 22c-3-8-8-11.5-17.5-11.5S35.5 37 32.5 45z" fill="${c}"/>`;
const hairPeak = (c) => `<path d="M32.5 47C30 27 41 22 50 22s20 5 17.5 25c-2-9-5-13-9.5-14.5l-8 8.5-8-8.5c-4.5 1.5-7.5 5.5-9.5 14.5z" fill="${c}"/>`;
const hairLong = (c) => `<path d="M29 48C26 24 39 19 50 19s24 5 21 29c1 12 3 22-1 32H30c-4-10-2-20-1-32z" fill="${c}"/>`;
const fringe = (c) => `<path d="M32.5 44C32 28 41 24 50 24s18 4 17.5 20c-5-7-11-9-17.5-9s-12.5 2-17.5 9z" fill="${c}"/>`;
const beard = (c) => `<path d="M33.5 50c0 16 7 24 16.5 24s16.5-8 16.5-24c-3 6-8 8-11 7.5-3-2-8-2-11 0-3 .5-8-1.5-11-7.5z" fill="${c}"/>`;
const moustache = (c) => `<path d="M50 54.5c-3-2-7-1.5-9.5 1.5 3.5 1 6.5 .5 9.5-1.5zm0 0c3-2 7-1.5 9.5 1.5-3.5 1-6.5 .5-9.5-1.5z" fill="${c}"/>`;
const hood = (c, inner = '#0d0b12') => `<path d="M24 82C16 42 32 15 50 15s34 27 26 67l-9-3c5-27-3-45-17-45S28 52 33 79z" fill="${c}"/><path d="M33 79c-5-27 3-45 17-45s22 18 17 45" fill="none" stroke="${inner}" stroke-width="1.5" opacity=".35"/>`;
const glasses = (c = '#2a2233') => `<g fill="none" stroke="${c}" stroke-width="1.6"><circle cx="43" cy="46" r="6"/><circle cx="57" cy="46" r="6"/><path d="M49 46h2M37 45l-4-1.5M63 45l4-1.5"/></g>`;

function wolf(o = {}) {
  const fur = o.fur || '#6c7486';
  const dark = o.dark || '#3c4252';
  const light = o.light || '#c9cedb';
  const eye = o.eye || '#ffd23f';
  const eyeShape = o.sleep
    ? `<path d="M33 45q5 4 11 2M67 45q-5 4-11 2" stroke="${INK}" stroke-width="2" fill="none" stroke-linecap="round"/>`
    : `<path d="M32 41l13 5-9 4z" fill="${eye}"/><path d="M68 41l-13 5 9 4z" fill="${eye}"/><circle cx="39.5" cy="45.5" r="1.5" fill="${INK}"/><circle cx="60.5" cy="45.5" r="1.5" fill="${INK}"/>`;
  return [
    o.back || '',
    `<path d="M8 104c2-20 18-28 42-28s40 8 42 28z" fill="${dark}"/>`,
    `<path d="M25 42L27 9l19 20z" fill="${fur}"/><path d="M75 42L73 9 54 29z" fill="${fur}"/>`,
    `<path d="M29 33l1-14 8 9z" fill="${o.inner || '#d99aa5'}"/><path d="M71 33l-1-14-8 9z" fill="${o.inner || '#d99aa5'}"/>`,
    `<path d="M22 46c0-19 14-25 28-25s28 6 28 25c0 8-6 13-11 18-4 5-6 12-9 17q-8 6-16 0c-3-5-5-12-9-17-5-5-11-10-11-18z" fill="${fur}"/>`,
    `<path d="M22 46c1 9 7 13 12 18l-9 2zM78 46c-1 9-7 13-12 18l9 2z" fill="${dark}"/>`,
    `<path d="M41 56q9-7 18 0l-2 22q-7 5-14 0z" fill="${light}"/>`,
    `<path d="M45 73q5-3 10 0l-5 6z" fill="${INK}"/>`,
    o.teeth === false ? '' : `<path d="M43 80.5l2 4 2-3 3 4 3-4 2 3 2-4" fill="#fff" stroke="#fff" stroke-width=".8" stroke-linejoin="round"/>`,
    eyeShape,
    o.front || '',
  ].join('');
}

// ---------- rôles ----------
const ART = {
  narrator: () => frame('narrator',
    stars([[20, 24], [33, 14, 1.3], [58, 18], [82, 40, 1.2], [14, 46], [46, 30, .8], [68, 50, .8]])
    + `<circle cx="64" cy="30" r="15" fill="#f6ebb8"/><circle cx="71" cy="26" r="13" fill="#1d2a5c"/>`
    + `<path d="M0 100V78l14-12 12 10 10-16 12 12 8-8 14 14 12-10 18 14v18z" fill="#0b1026"/>`
    + `<path d="M30 100V80l8-7 8 7v20zM58 100V84l7-6 7 6v16z" fill="#141b3d"/><rect x="36" y="84" width="4" height="5" fill="#ffd98a"/><rect x="63" y="88" width="4" height="5" fill="#ffd98a"/>`),

  day: () => frame('day',
    `<circle cx="50" cy="44" r="17" fill="#fff6c9"/>`
    + `<g stroke="#fff6c9" stroke-width="3.5" stroke-linecap="round">${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<path d="M50 20v-8" transform="rotate(${a} 50 44)"/>`).join('')}</g>`
    + `<path d="M0 100V80l14-10 12 8 10-14 12 10 8-6 14 12 12-8 18 12v16z" fill="#7a4a2a"/>`
    + `<path d="M30 100V82l8-7 8 7v18zM58 100V86l7-6 7 6v14z" fill="#5a331c"/>`),

  copycat: () => frame('village',
    `<path d="M31 34l2-20 14 12zM69 34l-2-20-14 12z" fill="#e8a33d"/>`
    + person({ top: '#7b3fa0', skin: '#f2c9a3', eyes: 'none', mouth: 'none', noEars: true,
      under: `<path d="M50 26c9.4 0 17 9 17 20s-7.6 20-17 20z" fill="#f4f1ea"/>`,
      face: `<circle cx="43" cy="46" r="2.3" fill="${INK}"/><path d="M54 46q4-4 8 0" stroke="${INK}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`
        + `<path d="M44 56q6 5 12 0" stroke="#7a2e2e" stroke-width="1.8" fill="none" stroke-linecap="round"/>`
        + `<path d="M50 26v40" stroke="#c9a227" stroke-width="1.2"/><path d="M59 38l2.5 2.5-2.5 2.5-2.5-2.5z" fill="#c9a227"/>`,
      hair: `<path d="M33 44c-1-14 8-19 17-19v9c-8 0-13 3-17 10z" fill="#e8a33d"/>` })),

  vampire: () => frame('vampires',
    moon(78, 20, 8) + at(22, 24, .55, bat())
    + person({ skin: '#e6e3ee', shade: '#c3bfd2', top: '#17131f', mouth: 'fangs', eyes: 'glow', eyeColor: '#ff4d5e',
      back: `<path d="M18 84L26 50l14 24zM82 84L74 50 60 74z" fill="#8f1d2e"/>`,
      collar: `<path d="M44 76l6 8 6-8 4 28H40z" fill="#f4f1ea"/><path d="M47 80l3 4 3-4 1 8h-8z" fill="#c2213a"/>`,
      hair: hairPeak('#15131c') })),

  comte: () => frame('vampires',
    person({ skin: '#dedbe8', shade: '#b9b5c9', top: '#221528', mouth: 'fangs', eyes: 'sly',
      back: `<path d="M14 90L22 44l18 30zM86 90L78 44 60 74z" fill="#5b1020"/>`,
      collar: `<path d="M44 76l6 8 6-8 4 28H40z" fill="#f4f1ea"/><circle cx="50" cy="84" r="3.2" fill="#c2213a"/>`,
      hair: hairPeak('#d8d5e2'),
      face: moustache('#d8d5e2') + `<circle cx="57" cy="46" r="6.2" fill="none" stroke="#d1a62c" stroke-width="1.4"/><path d="M63 48q5 8 2 18" stroke="#d1a62c" stroke-width="1" fill="none"/>`,
      hat: `<rect x="36" y="3" width="28" height="19" rx="2" fill="#15131c"/><rect x="36" y="16" width="28" height="4" fill="#8f1d2e"/><rect x="29" y="21" width="42" height="5" rx="2.5" fill="#15131c"/>` })),

  renfield: () => frame('vampires',
    at(74, 24, .6, bat(), 10)
    + person({ skin: '#e8cfae', shade: '#c9a983', top: '#4a4238', eyes: 'wide', mouth: 'grin',
      hair: `<path d="M31 44c-3-9 0-15 4-17-1-4 3-7 7-5 2-4 8-4 10-1 3-3 9-2 10 2 5 0 8 5 6 9 3 3 2 9 0 12-3-8-8-11-18-11S34 36 31 44z" fill="#5a4a3a"/>`,
      face: `<path d="M38 40l7 2M62 39l-7 3" stroke="#5a4a3a" stroke-width="1.8" stroke-linecap="round"/><path d="M40 64l2 4M58 65l-1 4" stroke="#5a4a3a" stroke-width="1" />`,
      collar: `<path d="M40 76l10 9 10-9 2 6-12 10-12-10z" fill="#d9d2c2"/>` })),

  pestiferee: () => frame('village',
    person({ skin: '#cfe0a8', shade: '#a9bd7e', top: '#5b4a68', eyes: 'tired', mouth: 'frown',
      hairBack: hairLong('#3a2f45'),
      hair: fringe('#3a2f45'),
      face: `<circle cx="38" cy="54" r="2.2" fill="#7a9a3a"/><circle cx="61" cy="57" r="1.7" fill="#7a9a3a"/><circle cx="56" cy="36" r="1.5" fill="#7a9a3a"/><circle cx="42" cy="61" r="1.3" fill="#7a9a3a"/>`,
      collar: `<path d="M34 78q16 12 32 0l3 8q-19 12-38 0z" fill="#8d7a9c"/>`,
      front: `<g fill="#9acb4a" opacity=".85"><circle cx="20" cy="30" r="3"/><circle cx="27" cy="22" r="1.8"/><circle cx="80" cy="34" r="2.6"/><circle cx="76" cy="60" r="1.8"/></g>` })),

  cupidon: () => frame('village',
    `<path d="M16 62c-8-12-4-26 8-30 4 10 8 18 14 24zM84 62c8-12 4-26-8-30-4 10-8 18-14 24z" fill="#fff" opacity=".92"/>`
    + person({ skin: '#f7d3b4', shade: '#e2b08c', top: '#f3a6b8', eyes: 'happy', mouth: 'smile',
      hair: `<g fill="#f0c64a"><circle cx="36" cy="33" r="6.5"/><circle cx="45" cy="27" r="7"/><circle cx="56" cy="27" r="7"/><circle cx="64" cy="33" r="6.5"/><circle cx="33" cy="42" r="4.5"/><circle cx="67" cy="42" r="4.5"/><circle cx="50" cy="31" r="6"/></g>`,
      face: `<circle cx="38" cy="53" r="3" fill="#f59aa8" opacity=".6"/><circle cx="62" cy="53" r="3" fill="#f59aa8" opacity=".6"/>`,
      front: at(50, 86, .85, heart()) + `<path d="M22 92l56-14" stroke="#8a5a2a" stroke-width="1.6"/><path d="M78 78l-7-1 4 6z" fill="#e3e9f0"/>` })),

  comploteuse: () => frame('village',
    person({ skin: '#f0c9ad', shade: '#d6a685', top: '#4b2a5e', eyes: 'sly', mouth: 'smirk',
      hairBack: `<path d="M28 50C24 24 39 18 50 18s26 6 22 32c0 8 3 14 6 18-8 2-14-2-16-8H38c-2 6-8 10-16 8 3-4 6-10 6-18z" fill="#b277c9"/>`,
      hair: `<path d="M32.5 45C31 27 41 23 50 23s19 4 17.5 22C62 40 56 34 44 33c-5 2-9 6-11.5 12z" fill="#b277c9"/>`,
      face: `<path d="M38 41.5l9 1M62 40.5l-9 2" stroke="#6a3a80" stroke-width="1.8" stroke-linecap="round"/>`,
      collar: `<path d="M40 76l10 12 10-12 3 5-13 15-13-15z" fill="#2b1838"/>`,
      front: at(76, 82, .9, dagger(), 28) })),

  pretre: () => frame('village',
    person({ skin: '#f0c9a3', shade: '#d4a57c', top: '#1d1b26', eyes: 'dot', mouth: 'flat',
      hair: hairShort('#2a2430'),
      collar: `<path d="M41 76h18v7H41z" fill="#1d1b26"/><rect x="46.5" y="77" width="7" height="5" rx="1" fill="#fff"/>`,
      face: `<path d="M39 41.5h8M53 41.5h8" stroke="#2a2430" stroke-width="1.6" stroke-linecap="round"/>`,
      hat: `<ellipse cx="50" cy="29" rx="27" ry="5.5" fill="#15131c"/><path d="M36 29c0-10 6-14 14-14s14 4 14 14z" fill="#1f1c29"/>`,
      front: `<g fill="#e2b93b"><rect x="48" y="86" width="4" height="14" rx="1"/><rect x="43.5" y="90" width="13" height="4" rx="1"/></g>` })),

  assassin: () => frame('solo',
    person({ skin: '#1a1620', shade: '#141019', top: '#2a2333', eyes: 'glow', eyeColor: '#ff5a4d', mouth: 'none', noEars: true,
      hat: hood('#3a3147'),
      collar: `<path d="M30 80q20 14 40 0l4 10q-24 14-48 0z" fill="#221c2b"/>`,
      front: at(74, 80, 1, dagger(), 24) })),

  loupgarou: () => frame('wolves', moon(76, 22, 10) + stars([[20, 26], [30, 14, 1.2], [60, 12, .8]]) + wolf()),

  loupreveur: () => frame('wolves',
    stars([[20, 30], [76, 50, 1.2], [84, 30, .8]])
    + wolf({ fur: '#8b8fb0', dark: '#5a5e82', light: '#dfe2f2', sleep: true, teeth: false,
      front: `<path d="M24 28c6-14 22-20 36-14-12 0-24 6-30 18z" fill="#c2455e"/><circle cx="62" cy="13" r="4" fill="#fff"/>` + at(66, 26, 1, zzz()) })),

  loupalpha: () => frame('wolves',
    moon(78, 24, 8)
    + wolf({ fur: '#3b3f4e', dark: '#20232e', light: '#8f95a6', eye: '#ff4d4d',
      front: `<path d="M61 34l7 18" stroke="#c2213a" stroke-width="2.2" stroke-linecap="round"/>`
        + `<path d="M36 20l3-12 6 7 5-9 5 9 6-7 3 12z" fill="#e2b93b"/><circle cx="50" cy="17" r="1.8" fill="#c2213a"/>` })),

  loupshaman: () => frame('wolves',
    stars([[18, 30, 1.2], [84, 34], [74, 16, .8]])
    + wolf({ fur: '#7a6a5a', dark: '#4a3f35', light: '#e0d3c0', eye: '#6fe3d2',
      front: `<path d="M50 28l3.5 5-3.5 5-3.5-5z" fill="#6fe3d2"/><circle cx="50" cy="33" r="1.2" fill="${INK}"/>`
        + `<path d="M26 40q-8-14-4-28 7 10 8 24z" fill="#e8476a"/><path d="M21 14l6 24" stroke="#fff" stroke-width=".8"/>`
        + `<path d="M74 40q8-14 4-28-7 10-8 24z" fill="#3fb7c9"/><path d="M79 14l-6 24" stroke="#fff" stroke-width=".8"/>`
        + `<path d="M36 54l4 3M64 54l-4 3" stroke="#f4f1ea" stroke-width="1.8" stroke-linecap="round"/>` })),

  francmacon: () => frame('village',
    person({ skin: '#eec5a0', shade: '#d09e77', top: '#2b3a55', eyes: 'dot', mouth: 'none',
      face: moustache('#d8d5e2') + `<path d="M38 41l8 1.5M62 41l-8 1.5" stroke="#cfcbd8" stroke-width="2" stroke-linecap="round"/>`,
      hair: `<path d="M32.5 48c-2-8 0-14 3-17 0 6 0 10 1 14zM67.5 48c2-8 0-14-3-17 0 6 0 10-1 14z" fill="#d8d5e2"/>`,
      collar: `<path d="M42 76l8 7 8-7 3 28H39z" fill="#f4f1ea"/><path d="M48 82h4l2 18h-8z" fill="#1d1b26"/>`,
      front: `<g fill="none" stroke="#e2b93b" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 40l8-18 8 18"/><path d="M13 28l9 8 9-8"/></g>` })),

  chose: () => frame('village',
    `<g fill="none" stroke="#2f6b3f" stroke-width="6" stroke-linecap="round"><path d="M26 96c-14-10-14-30-4-38s10-16 2-20"/><path d="M74 96c14-10 14-30 4-38s-10-16-2-20"/></g>`
    + `<path d="M18 104c0-34 12-56 32-56s32 22 32 56z" fill="#4c9a55"/>`
    + `<path d="M30 104c0-26 8-42 20-42s20 16 20 42z" fill="#3f8548"/>`
    + `<circle cx="50" cy="66" r="12" fill="#f6f3d8"/><ellipse cx="50" cy="66" rx="3.2" ry="9" fill="${INK}"/><circle cx="46" cy="61" r="2.2" fill="#fff"/>`
    + `<path d="M36 88q14 8 28 0" stroke="${INK}" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M41 90l2 4 2-3 3 4 2-4 3 4 2-4 2 3 2-4" fill="#fff"/>`
    + `<g fill="#9be07a" opacity=".7"><circle cx="30" cy="70" r="2"/><circle cx="70" cy="76" r="2.4"/><circle cx="64" cy="56" r="1.5"/></g>`),

  voyante: () => frame('village',
    stars([[20, 28], [82, 30, 1.2], [74, 16, .8]])
    + person({ skin: '#f0cdb0', shade: '#d5a888', top: '#3d2f75', eyes: 'closed', mouth: 'smile',
      hairBack: hairLong('#2b2340'),
      hat: hood('#5a48a8') + `<path d="M50 20l2 4 4 1-3 3 1 4-4-2-4 2 1-4-3-3 4-1z" fill="#e2b93b"/>`,
      front: `<circle cx="50" cy="90" r="14" fill="#9fd8ff"/><circle cx="50" cy="90" r="14" fill="#fff" opacity=".25"/><path d="M41 84q4-6 10-6" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/><circle cx="55" cy="93" r="3" fill="#fff" opacity=".6"/>` })),

  chasseurfantomes: () => frame('village',
    at(78, 30, 1.050, ghost(), 8)
    + person({ skin: '#e9bf98', shade: '#cb9b73', top: '#5b6b3a', eyes: 'none', mouth: 'smirk',
      hair: hairShort('#7a3f1e'),
      face: `<rect x="32" y="41" width="36" height="4" fill="#3a2a1a"/><circle cx="43" cy="45" r="6.5" fill="#3a2a1a"/><circle cx="57" cy="45" r="6.5" fill="#3a2a1a"/><circle cx="43" cy="45" r="4.3" fill="#8ff0c0"/><circle cx="57" cy="45" r="4.3" fill="#8ff0c0"/><circle cx="41.5" cy="43.5" r="1.3" fill="#fff"/><circle cx="55.5" cy="43.5" r="1.3" fill="#fff"/>`,
      collar: `<path d="M34 78l16 10 16-10 3 8-19 12-19-12z" fill="#3f4a28"/>`,
      front: `<rect x="14" y="70" width="9" height="30" rx="3" fill="#8a8f9c"/><circle cx="18.5" cy="68" r="5" fill="#8ff0c0"/>` })),

  trappeur: () => frame('village',
    person({ skin: '#e6b991', shade: '#c7956c', top: '#6b4a2e', eyes: 'dot', mouth: 'none',
      face: beard('#c9c2b5') + moustache('#e2dccf') + `<path d="M38 41l8 1M62 41l-8 1" stroke="#c9c2b5" stroke-width="2.2" stroke-linecap="round"/>`,
      hat: `<path d="M29 40c-3-17 8-24 21-24s24 7 21 24q-21-9-42 0z" fill="#8a6238"/><path d="M29 40q21-9 42 0l-1-7q-20-8-40 0z" fill="#b8905c"/><path d="M69 30c8 2 12 10 10 22-5-4-9-9-10-16z" fill="#8a6238"/><path d="M78 44l1 8-5-5z" fill="#3a2a1a"/>`,
      collar: `<path d="M30 80q20-10 40 0l2 8q-22-10-44 0z" fill="#d9c9a8"/>` })),

  voleur: () => frame('village',
    person({ skin: '#eec5a0', shade: '#cf9f78', top: '#2c3440', eyes: 'none', mouth: 'smirk',
      face: `<path d="M32 42q18-6 36 0v7q-9 4-18-1-9 5-18 1z" fill="#15131c"/><ellipse cx="43" cy="46" rx="4" ry="2.8" fill="#fff"/><ellipse cx="57" cy="46" rx="4" ry="2.8" fill="#fff"/><circle cx="44.5" cy="46" r="1.7" fill="${INK}"/><circle cx="58.5" cy="46" r="1.7" fill="${INK}"/>`,
      hat: `<path d="M31 40c-2-17 8-23 19-23s21 6 19 23q-19-8-38 0z" fill="#3a4250"/><path d="M31 40q19-8 38 0l-.5-5q-18.5-7-37 0z" fill="#222831"/>`,
      collar: `<path d="M36 77q14 9 28 0l2 7q-16 9-32 0z" fill="#c2213a"/>`,
      front: `<path d="M68 100c-4-10-2-18 4-22h10c6 4 8 12 4 22z" fill="#b8905c"/><path d="M72 78l-2-5 5 2 2-3 2 3 5-2-2 5z" fill="#8a6238"/><path d="M77 84v10M74 86.5c2-2 6-1 6 1s-6 1-6 3 4 3 6 1" stroke="#5b3a1e" stroke-width="1.3" fill="none"/>` })),

  sorciere: () => frame('village',
    person({ skin: '#d9e8b5', shade: '#b5c98a', top: '#3b2a55', eyes: 'sly', mouth: 'grin',
      hairBack: hairLong('#e07b2a'),
      hair: fringe('#e07b2a'),
      face: `<circle cx="56" cy="54" r="1.3" fill="#6a8a3a"/>`,
      hat: `<ellipse cx="50" cy="30" rx="29" ry="6" fill="#2a1d3d"/><path d="M35 30L58 0l8 30z" fill="#2a1d3d"/><path d="M37 27q14 5 28 0l-1.5-5q-12 4-24 0z" fill="#8bd450"/><rect x="47" y="21" width="7" height="6" rx="1" fill="none" stroke="#e2b93b" stroke-width="1.4"/>`,
      front: `<path d="M17 100V86l-3-5v-5h10v5l-3 5v14z" fill="#d7f2ff" opacity=".5"/><path d="M15.5 100V89h7v11z" fill="#8bd450"/><rect x="13.5" y="73" width="11" height="3" rx="1" fill="#8a6238"/><circle cx="19" cy="68" r="1.5" fill="#8bd450"/><circle cx="23" cy="62" r="1" fill="#8bd450"/>` })),

  diseuse: () => frame('village',
    person({ skin: '#d9a982', shade: '#b98560', top: '#8a2f6e', eyes: 'sly', mouth: 'smile',
      hairBack: hairLong('#1f1a2b'),
      hat: `<path d="M30.5 42c-2-17 8-24 19.5-24s21.5 7 19.5 24q-19.5-10-39 0z" fill="#d1477f"/><path d="M30.5 42q19.5-10 39 0l-.5-5q-19-9-38 0z" fill="#e2b93b"/><path d="M68 36c6 4 9 12 8 22-4-5-7-10-8-16z" fill="#d1477f"/>`
        + `<g fill="#e2b93b"><circle cx="38" cy="40" r="1.6"/><circle cx="46" cy="37.5" r="1.6"/><circle cx="54" cy="37.5" r="1.6"/><circle cx="62" cy="40" r="1.6"/></g>`,
      face: `<circle cx="32.5" cy="55" r="3" fill="none" stroke="#e2b93b" stroke-width="1.4"/><circle cx="67.5" cy="55" r="3" fill="none" stroke="#e2b93b" stroke-width="1.4"/>`,
      front: `<g transform="rotate(-12 26 86)"><rect x="17" y="72" width="18" height="27" rx="2" fill="#f6f0dc" stroke="#8a6238" stroke-width="1"/><path d="M26 78l2 5 5 .5-4 3.5 1.5 5-4.5-3-4.5 3 1.5-5-4-3.5 5-.5z" fill="#e2b93b"/></g>` })),

  gremlin: () => frame('village',
    `<path d="M30 50L4 30l8 30zM70 50l26-20-8 30z" fill="#5a8fa8"/><path d="M28 50L10 37l6 18zM72 50l18-13-6 18z" fill="#f2a6b8"/>`
    + `<path d="M22 104c2-14 12-20 28-20s26 6 28 20z" fill="#3f6f86"/>`
    + `<ellipse cx="50" cy="54" rx="24" ry="25" fill="#6aa7c2"/>`
    + `<circle cx="40" cy="48" r="8.5" fill="#fff36b"/><circle cx="60" cy="48" r="8.5" fill="#fff36b"/><ellipse cx="41" cy="49" rx="2" ry="5.5" fill="${INK}"/><ellipse cx="59" cy="49" rx="2" ry="5.5" fill="${INK}"/>`
    + `<path d="M34 64q16 14 32 0z" fill="#3a1520"/><path d="M36 64.5l3 4 3-3.5 3 4 3-4 2 4 3-4 3 4 3-4 3 3.5 2-4z" fill="#fff"/>`
    + `<path d="M44 31l3-8 3 7 3-7 3 8" fill="none" stroke="#3f6f86" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`
    + `<path d="M31 38l10 3M69 38l-10 3" stroke="#3f6f86" stroke-width="2.2" stroke-linecap="round"/>`),

  insomniaque: () => frame('village',
    moon(78, 22, 8)
    + person({ skin: '#f3d2b8', shade: '#dbb092', top: '#6fa3c9', eyes: 'tired', mouth: 'flat',
      hairBack: `<path d="M29 50C26 26 39 20 50 20s24 6 21 30c1 8 2 14 0 20H29c-2-6-1-12 0-20z" fill="#7a3f2a"/><circle cx="50" cy="17" r="8" fill="#7a3f2a"/>`,
      hair: fringe('#7a3f2a'),
      face: `<path d="M38 40q5-2.5 9 0M62 40q-5-2.5-9 0" stroke="#7a3f2a" stroke-width="1.5" fill="none" stroke-linecap="round"/>`,
      collar: `<path d="M38 76q12 9 24 0l3 5q-15 11-30 0z" fill="#e9f2fa"/>`,
      front: `<path d="M12 104V88q6-6 14-4 6 2 8 8v12z" fill="#f4f1ea"/><path d="M14 90q6-4 12-2" stroke="#9fb3c9" stroke-width="1.2" fill="none"/>` })),

  divinateur: () => frame('village',
    stars([[18, 30], [84, 28, 1.2], [78, 52, .8]])
    + person({ skin: '#e2b48c', shade: '#c18f66', top: '#27496b', eyes: 'closed', mouth: 'none',
      face: beard('#4a3324') + moustache('#5b4030')
        + `<path d="M43 33q7-6 14 0-7 6-14 0z" fill="#fff"/><circle cx="50" cy="33" r="2.6" fill="#3fb7c9"/><circle cx="50" cy="33" r="1.1" fill="${INK}"/>`
        + `<g stroke="#9fe8f2" stroke-width="1.2" stroke-linecap="round" opacity=".9"><path d="M50 25v-4M42 28l-3-3M58 28l3-3"/></g>`,
      hair: `<path d="M32.5 46C30 28 40 23 50 23s20 5 17.5 23c-1-7-3-11-6-13-6-3-17-3-23 0-3 2-5 6-6 13z" fill="#4a3324"/>`,
      collar: `<path d="M36 80q14 10 28 0l3 8q-17 10-34 0z" fill="#e2b93b"/>` })),

  conservateur: () => frame('village',
    person({ skin: '#f0cfae', shade: '#d3a883', top: '#6b4a3a', eyes: 'dot', mouth: 'smile',
      hair: `<path d="M32.5 50c-3-9-1-17 4-20 0 7 0 11 1 16zM67.5 50c3-9 1-17-4-20 0 7 0 11-1 16z" fill="#efeae0"/><path d="M44 27q6-4 12 0-6-1.5-12 0z" fill="#efeae0"/>`,
      face: glasses('#3a2a1a') + moustache('#efeae0') + `<path d="M43.5 59q6.5 9 13 0-6.5 3-13 0z" fill="#efeae0"/>`,
      collar: `<path d="M42 76l8 7 8-7 3 28H39z" fill="#f4f1ea"/><path d="M46 80l4 3 4-3 2 6-6-2-6 2z" fill="#9a2c3f"/>`,
      front: `<g transform="translate(22 82)"><path d="M-5-14h10l-1.5 5c6 4 7 14 1.5 21h-10c-5.5-7-4.5-17 1.5-21z" fill="#c9773a"/><path d="M-6.5-5q-5 2-3 8M6.5-5q5 2 3 8" stroke="#c9773a" stroke-width="2" fill="none"/><path d="M-6 1h12M-7 6h14" stroke="#3a2a1a" stroke-width="1.2"/></g>` })),

  villageois: () => frame('village',
    person({ skin: '#efc49c', shade: '#cf9c72', top: '#5b8a4a', eyes: 'dot', mouth: 'smile',
      hair: `<path d="M33 46c-1-6 0-10 2-13 8-3 22-3 30 0 2 3 3 7 2 13-2-5-5-8-9-9-5-1-11-1-16 0-4 1-7 4-9 9z" fill="#8a5a2a"/>`,
      face: `<circle cx="38" cy="53" r="2.8" fill="#e8937a" opacity=".55"/><circle cx="62" cy="53" r="2.8" fill="#e8937a" opacity=".55"/>`,
      hat: `<ellipse cx="50" cy="31" rx="31" ry="7" fill="#e8c766"/><path d="M35 31c0-13 6-18 15-18s15 5 15 18z" fill="#dbb64e"/><path d="M35 29q15 5 30 0l-.5-4q-14.5 4-29 0z" fill="#9a2c3f"/>`,
      collar: `<path d="M36 78l6-3 8 8 8-8 6 3v26H36z" fill="#d9c9a8"/><path d="M40 78v26M60 78v26" stroke="#7a5a2a" stroke-width="2.4"/>`,
      front: `<path d="M84 100V52" stroke="#8a5a2a" stroke-width="2.4" stroke-linecap="round"/><path d="M78 40v12h12V40M84 38v14" stroke="#cfd6de" stroke-width="2" fill="none" stroke-linecap="round"/>` })),

  chasseur: () => frame('village',
    person({ skin: '#e8bb92', shade: '#c9966c', top: '#4a6a3a', eyes: 'angry', mouth: 'flat',
      hair: `<path d="M33 48c-1-5 0-9 1-12h32c1 3 2 7 1 12-2-5-4-7-7-8H40c-3 1-5 3-7 8z" fill="#5b3a1e"/>`,
      face: moustache('#5b3a1e') + `<path d="M40 62q10 7 20 0" stroke="#5b3a1e" stroke-width="3" fill="none" stroke-linecap="round" opacity=".55"/>`,
      hat: `<path d="M24 34q26-10 52 0l-3 4q-23-8-46 0z" fill="#3d5230"/><path d="M34 33c0-12 6-17 16-17s16 5 16 17q-16-5-32 0z" fill="#4f6a3e"/><path d="M34 31q16-5 32 0l-.5-4q-15.5-4-31 0z" fill="#8a5a2a"/><path d="M64 28c2-10 8-16 16-18-2 8-6 14-12 19z" fill="#e8476a"/>`,
      collar: `<path d="M38 77l12 9 12-9 3 6-15 11-15-11z" fill="#6b8a55"/>`,
      front: `<g transform="rotate(20 20 70)"><rect x="18" y="34" width="3.4" height="46" rx="1.5" fill="#3a3a44"/><path d="M15.5 74h8.5l2 26h-12.5z" fill="#8a5a2a"/></g>` })),

  tanneur: () => frame('solo',
    `<path d="M62 18l6-5 6 5 8-2-2 10 4 8-5 8 2 10-9-3-4 6-5-6-9 3 2-10-5-8 4-8-2-10z" fill="#c9935a"/><path d="M68 13v43" stroke="#8a5a2a" stroke-width="1" opacity=".6"/>`
    + person({ skin: '#eac3a0', shade: '#cb9c76', top: '#7a7368', eyes: 'dot', mouth: 'frown',
      hair: `<path d="M33 46c-2-12 4-20 17-21-4 3-5 6-4 9 6-4 14-3 18 2 2 3 3 6 3 10-4-7-10-10-17-10s-13 3-17 10z" fill="#3a2f28"/>`,
      face: `<path d="M38 42.5l8-2.5M62 42.5l-8-2.5" stroke="#3a2f28" stroke-width="1.8" stroke-linecap="round"/><path d="M59 51q1.5 3 0 4.5-1.5-1.5 0-4.5z" fill="#8fd0ff"/>`,
      collar: `<path d="M36 78h28l4 26H32z" fill="#8a5a2a"/><path d="M40 78q10-8 20 0" stroke="#5b3a1e" stroke-width="2.2" fill="none"/><rect x="44" y="88" width="12" height="9" rx="1.5" fill="#6b4420"/>` })),

  nobody: () => frame('narrator',
    stars([[22, 26], [80, 30, 1.2], [30, 70, .8], [72, 72]])
    + `<path d="M39 40c0-8 5-13 12-13s12 4 12 11c0 9-10 9-10 19" fill="none" stroke="#f6ebb8" stroke-width="6" stroke-linecap="round"/><circle cx="53" cy="70" r="4" fill="#f6ebb8"/>`),

  village: () => frame('day',
    `<circle cx="72" cy="28" r="11" fill="#fff6c9"/>`
    + `<path d="M0 100V74q25-10 50-2t50-4v32z" fill="#6aa84f"/>`
    + `<path d="M18 86V62l14-12 14 12v24z" fill="#f4e3c1"/><path d="M14 64l18-16 18 16-3 3-15-13-15 13z" fill="#9a2c3f"/><rect x="28" y="70" width="8" height="16" fill="#8a5a2a"/>`
    + `<path d="M52 90V70l11-9 11 9v20z" fill="#efd6a8"/><path d="M49 72l14-12 14 12-3 3-11-9-11 9z" fill="#b5533a"/><rect x="60" y="76" width="6" height="6" fill="#6fb7e0"/>`),
};

// ---------- marques ----------
const MARK_ART = {
  vampire: ['#8f1d2e', `<path d="M-9-4q9 8 18 0v3q-9 9-18 0z" fill="#fff"/><path d="M-6-2l2.5 9 2.5-7zM6-2l-2.5 9-2.5-7z" fill="#fff"/>`],
  peur: ['#4b3a78', `<path d="M-10 0q10-10 20 0-10 10-20 0z" fill="#fff"/><circle r="4" fill="#1b1824"/><circle cx="-1.2" cy="-1.2" r="1.2" fill="#fff"/>`],
  chauvesouris: ['#2a2233', at(0, -1, .62, bat('#f4f1ea'))],
  peste: ['#5f8a2a', `<circle r="3.2" fill="#fff"/><circle cx="-6" cy="-5" r="2.4" fill="#fff"/><circle cx="6" cy="-5" r="2.4" fill="#fff"/><circle cx="0" cy="7" r="2.4" fill="#fff"/>`],
  amour: ['#d1477f', at(0, -1, .8, heart('#fff'))],
  traitre: ['#6b4420', at(0, 3, .75, dagger(), 30)],
  clarte: ['#d1a62c', `<circle r="4.5" fill="#fff"/><g stroke="#fff" stroke-width="2" stroke-linecap="round">${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<path d="M0-7.5v-3" transform="rotate(${a})"/>`).join('')}</g>`],
  assassin: ['#3a3147', `<circle r="7.5" fill="none" stroke="#fff" stroke-width="1.8"/><path d="M0-11v7M0 4v7M-11 0h7M4 0h7" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/><circle r="1.8" fill="#ff5a4d"/>`],
};

export function roleArt(id) {
  return (ART[id] || ART.narrator)();
}

export function markArt(id) {
  const [bg, glyph] = MARK_ART[id] || MARK_ART.clarte;
  return `<svg viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false"><rect x="1.5" y="1.5" width="29" height="29" rx="7" fill="${bg}" stroke="#efe2b6" stroke-width="1.5"/><g transform="translate(16 16)">${glyph}</g></svg>`;
}

export const ART_IDS = Object.keys(ART);
export const MARK_ART_IDS = Object.keys(MARK_ART);
