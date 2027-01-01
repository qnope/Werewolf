// Les villageois assis autour de la table : un buste par siège, sans aucun rapport avec les rôles.
// Les yeux sont fermés la nuit, et s'ouvrent quand le joueur est réveillé.

const SKIN = ['#f2cba8', '#8d5a3b', '#e3b083', '#f6d9c0', '#b97a4e', '#f2cba8', '#6f4429', '#e9bd94', '#f6d9c0', '#a5683f'];
const CLOTH = ['#3f7d5a', '#b9562f', '#3c6aa8', '#8a4b9c', '#a33a48', '#c79a2c', '#2f8a8c', '#6a5a4a', '#c4668f', '#55607c'];
const HAIR = ['#5a3a22', '#201713', '#c98a3c', '#7a2f1e', '#2b1d16', '#8c8f98', '#15100d', '#d9b566', '#4a2c1c', '#1d1a22'];
const INK = '#221a2c';

/** Mélange deux couleurs, sans color-mix() que les vieux téléphones ignorent dans un dessin. */
const mix = (a, b, part) => `#${[1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * part + parseInt(b.slice(i, i + 2), 16) * (1 - part)).toString(16).padStart(2, '0')).join('')}`;
const dark = (c) => mix(c, '#0b0f22', 0.68);
const light = (c) => mix(c, '#ffffff', 0.72);

// Ce qui passe derrière la tête, puis devant : coiffures et couvre-chefs.
const BEHIND = [
  (h, c) => `<path d="M12 62C8 34 14 9 32 9s24 25 20 53z" fill="${dark(c)}"/>`,
  () => '',
  (h) => `<path d="M17 52c-3-22 2-36 15-36s18 14 15 36z" fill="${h}"/>`,
  (h) => `<circle cx="32" cy="10" r="6.5" fill="${h}"/>`,
  () => '',
  (h) => `<path d="M15 56c-5-24 3-41 17-41s22 17 17 41l-7-3H22z" fill="${h}"/>`,
  (h) => [[20, 18], [27, 12], [37, 12], [44, 18], [47, 27], [17, 27]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7" fill="${h}"/>`).join(''),
  (h) => `<path d="M43 24c9 4 8 20 4 30l-6-3z" fill="${h}"/>`,
  () => '',
  () => '',
];
const FRONT = [
  (h, c) => `<path d="M14 60C10 32 17 11 32 11s22 21 18 49l-6-4c4-22-1-34-12-34S16 34 20 56z" fill="${c}"/><path d="M20 27c2-7 6-10 12-10s10 3 12 10c-3-4-7-6-12-6s-9 2-12 6z" fill="${h}"/>`,
  (h) => `<path d="M20 30c0-9 4-13 12-13s12 4 12 13c-3-5-7-7-12-7s-9 2-12 7z" fill="${h}"/><ellipse cx="32" cy="20" rx="23" ry="5" fill="#d9b25a"/><path d="M21 20c0-9 4-13 11-13s11 4 11 13z" fill="#e8c774"/><path d="M21.3 17.5h21.4l.3 3H21z" fill="#a33a48"/><path d="M12 20q20 4 40 0M24 11l16 6M40 10l-15 7" stroke="#b78f3c" stroke-width=".8" fill="none"/>`,
  (h, c) => `<path d="M19 27c0-10 5-14 13-14s13 4 13 14c-4-3-8-4.500-13-4.500s-9 1.500-13 4.500z" fill="${light(c)}"/><path d="M19 26c4-3 8-4 13-4s9 1 13 4" stroke="${dark(c)}" stroke-width="1.600" fill="none"/>`,
  (h) => `<path d="M19 33c-1-12 4-18 13-18s14 6 13 18c-2-6-5-9-13-10-8 1-11 4-13 10z" fill="${h}"/>`,
  (h, c) => `<path d="M20.500 31c0 13 4 19 11.500 19s11.500-6 11.500-19c-2 5-5 6.500-8 6-2-1.300-5-1.300-7 0-3 .5-6-1-8-6z" fill="${h}"/><path d="M19 25c0-9 5-13 13-13s13 4 13 13c-8-3-18-3-26 0z" fill="${dark(c)}"/><path d="M18 26c8-4 20-4 28 0l-1 2.500c-8-3-18-3-26 0z" fill="${c}"/>`,
  (h) => `<path d="M19 34c0-12 4-18 13-18s13 6 13 18c-2-7-6-10-10-11-3 3-11 3-16 11z" fill="${h}"/>`,
  (h) => `<path d="M20 29c1-8 5-11 12-11s11 3 12 11c-4-4-8-5-12-5s-8 1-12 5z" fill="${h}"/>`,
  (h) => `<path d="M19 32c0-11 4-16 13-16 8 0 13 5 13 15-5-3-9-5-13-9-3 4-8 7-13 10z" fill="${h}"/><path d="M15 21c2-9 12-13 22-11 9 2 13 7 11 11-8-4-23-5-33 0z" fill="#8f2f3d"/><circle cx="36" cy="9" r="1.800" fill="#8f2f3d"/>`,
  (h, c) => `<path d="M20 30c0-4 1-7 3-9h18c2 2 3 5 3 9-3-3-7-4-12-4s-9 1-12 4z" fill="${h}"/><path d="M19 23c0-9 5-14 13-14s13 5 13 14z" fill="${light(c)}"/><rect x="17.500" y="20" width="29" height="5.500" rx="2.700" fill="${dark(c)}"/><circle cx="32" cy="8" r="3.400" fill="#fff"/><path d="M24 20c0-5 1-8 3-10M32 20V9M40 20c0-5-1-8-3-10" stroke="${dark(c)}" stroke-width=".9" fill="none"/>`,
  (h) => `<path d="M20 28c0-8 4-12 12-12 7 0 12 4 12 12-3-4-6-5-10-5-5 0-10 1-14 5z" fill="${h}"/><g fill="none" stroke="#e9d9a8" stroke-width="1.300"><circle cx="27" cy="31.500" r="4.300"/><circle cx="37" cy="31.500" r="4.300"/><path d="M31.300 31h1.400"/></g>`,
];

/** Buste du siège donné. eyes : 'open' ou 'closed'. */
export function villager(seat, eyes = 'open') {
  const i = seat % 10;
  const c = CLOTH[i];
  const sight = eyes === 'open'
    ? `<circle cx="27" cy="31.500" r="1.700" fill="${INK}"/><circle cx="37" cy="31.500" r="1.700" fill="${INK}"/><circle cx="27.600" cy="30.900" r=".55" fill="#fff"/><circle cx="37.600" cy="30.900" r=".55" fill="#fff"/>`
    : `<path d="M24.500 31.500q2.500 2 5 0M34.500 31.500q2.500 2 5 0" stroke="${INK}" stroke-width="1.300" stroke-linecap="round" fill="none"/>`;
  return `<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">`
    + `<circle cx="32" cy="32" r="32" fill="${dark(c)}"/><circle cx="32" cy="26" r="24" fill="${c}" opacity=".45"/>`
    + `<g clip-path="circle(32px at 32px 32px)">${BEHIND[i](HAIR[i], c)}`
    + `<path d="M6 66c1-14 11-19 26-19s25 5 26 19z" fill="${c}"/><path d="M24 48.500l8 7 8-7" stroke="${light(c)}" stroke-width="1.800" fill="none" stroke-linejoin="round"/>`
    + `<path d="M27.500 40h9v8.500q-4.500 4-9 0z" fill="${SKIN[i]}"/><path d="M27.500 43.500q4.500 3 9 0v2.500q-4.500 3-9 0z" fill="#000" opacity=".14"/>`
    + `<ellipse cx="32" cy="31.500" rx="11.800" ry="13.500" fill="${SKIN[i]}"/><circle cx="24.500" cy="36" r="2.200" fill="#e0604a" opacity=".25"/><circle cx="39.500" cy="36" r="2.200" fill="#e0604a" opacity=".25"/>`
    + `${sight}<path d="M31.300 34.500q.9 1 1.700 0" stroke="${INK}" stroke-width=".9" fill="none" stroke-linecap="round" opacity=".6"/>`
    + `<path d="M28.800 39q3.200 2 6.400 0" stroke="${INK}" stroke-width="1.100" fill="none" stroke-linecap="round"/>`
    + `${FRONT[i](HAIR[i], c)}</g></svg>`;
}
