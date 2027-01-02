// La table, vue de sa propre chaise : soi en bas, les autres dans le sens des aiguilles d'une montre.
import { flipCard, flipFace, token } from './deckview.js';
import { villager } from './villagers.js';
import { html, raw, put, ICON } from './dom.js';

// Plateau de bois, étiré en ovale selon l'écran.
const PLANKS = ['#7a4a26', '#85532c', '#744523', '#8a5830', '#7d4d28', '#83512b', '#704221', '#875530'];
const GRAIN = [[22, 6], [47, -4], [71, 5], [98, -6], [126, 4], [151, -3], [177, 6], [203, -5], [229, 4], [254, -4], [281, 5], [307, -6], [333, 3], [358, -4], [381, 5]];
const BOARD = `<svg class="board" viewBox="0 0 400 400" preserveAspectRatio="none" aria-hidden="true">
  <defs>
    <linearGradient id="tb-rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a8713d"/><stop offset=".5" stop-color="#5b3318"/><stop offset="1" stop-color="#8a5a2f"/></linearGradient>
    <radialGradient id="tb-shade" cx="50%" cy="46%" r="55%"><stop offset=".35" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#1a0c04" stop-opacity=".72"/></radialGradient>
    <clipPath id="tb-top"><ellipse cx="200" cy="200" rx="180" ry="180"/></clipPath>
  </defs>
  <ellipse cx="200" cy="206" rx="197" ry="193" fill="#05070f" opacity=".55"/>
  <ellipse cx="200" cy="200" rx="195" ry="195" fill="url(#tb-rim)"/>
  <ellipse cx="200" cy="200" rx="187" ry="187" fill="none" stroke="#2c1608" stroke-width="2.5"/>
  <ellipse cx="200" cy="200" rx="191.500" ry="191.500" fill="none" stroke="#d6a266" stroke-width="1" opacity=".45"/>
  <g clip-path="url(#tb-top)">
    ${PLANKS.map((c, i) => `<rect x="${i * 50}" width="50" height="400" fill="${c}"/><path d="M${i * 50} 0v400" stroke="#321a0a" stroke-width="2"/>`).join('')}
    ${GRAIN.map(([x, b], i) => `<path d="M${x} 0c${b} 70 ${-b} 130 ${b / 2} 200s${-b} 130 0 200" fill="none" stroke="#3d210e" stroke-width="${i % 3 ? 0.8 : 1.4}" opacity=".5"/>`).join('')}
    ${[[62, 96], [338, 132], [88, 300], [298, 318], [240, 54], [160, 352]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="5" ry="9" fill="#3d210e" opacity=".55"/><ellipse cx="${x}" cy="${y}" rx="9" ry="15" fill="none" stroke="#3d210e" stroke-width=".8" opacity=".5"/>`).join('')}
    <path d="M286 92l26 14M290 88l22 24M96 232l-20 16M101 238l-22 6" stroke="#2c1608" stroke-width="1.600" opacity=".6" stroke-linecap="round"/>
    <rect width="400" height="400" fill="url(#tb-shade)"/>
  </g>
</svg>`;

// Gravure du centre : les huit phases de la lune. Elle garde ses proportions.
const MOON = (phase) => { // 0 : nouvelle lune, 4 : pleine lune
  const bulge = Math.cos((phase * Math.PI) / 4) * 9; // demi-largeur du bord de l'ombre
  const lit = phase === 0 ? '' : phase === 4 ? '<circle r="9" fill="#f0c98a"/>'
    : `<path d="M0-9A9 9 0 0 ${phase < 4 ? 1 : 0} 0 9A${Math.abs(bulge).toFixed(1)} 9 0 0 ${(phase < 4) === (bulge > 0) ? 0 : 1} 0-9z" fill="#f0c98a"/>`;
  return `<circle r="9" fill="#2c1608"/>${lit}<circle r="9" fill="none" stroke="#e7b777" stroke-width="1.300"/>`;
};
const EMBLEM = `<svg class="emblem" viewBox="0 0 200 200" aria-hidden="true">
  <g fill="none" stroke="#e7b777"><circle cx="100" cy="100" r="97" stroke-width="1.200"/><circle cx="100" cy="100" r="70" stroke-width="1.200"/><circle cx="100" cy="100" r="65" stroke-width="1" stroke-dasharray="1.500 6"/></g>
  <path d="${Array.from({ length: 16 }, (_, i) => { const a = (i * Math.PI) / 8; const [r, w] = i % 2 ? [42, 0.05] : [60, 0.07]; const at = (t, d) => `${(100 + Math.sin(t) * d).toFixed(1)} ${(100 - Math.cos(t) * d).toFixed(1)}`; return `M${at(a, r)}L${at(a + w * 3, 18)}L${at(a - w * 3, 18)}z`; }).join('')}" fill="#e7b777" opacity=".5"/>
  ${Array.from({ length: 8 }, (_, i) => `<g transform="rotate(${i * 45} 100 100) translate(100 16.500) rotate(${-i * 45})">${MOON((i + 4) % 8)}</g>`).join('')}
</svg>`;

const CANDLE = `<svg class="candle" viewBox="0 0 40 60" aria-hidden="true"><ellipse cx="20" cy="54" rx="15" ry="5" fill="#2a1508" opacity=".6"/><ellipse cx="20" cy="51" rx="13" ry="4.500" fill="#b98d3f"/><path d="M13 50V28q7-4 14 0v22q-7 4-14 0z" fill="#f4e8cf"/><path d="M13 30q0 8 2 9t2-7q1 11 3 11t2-12" fill="#fffaf0"/><path d="M20 28v-4" stroke="#3a2a1a" stroke-width="1.400"/><path class="flame" d="M20 25c-5-3-4-9 0-15 4 6 5 12 0 15z" fill="#ffc247"/><path class="flame" d="M20 24.500c-2.400-1.500-2-4.500 0-8 2 3.500 2.400 6.500 0 8z" fill="#fff6cf"/></svg>`;

/** Jeton de marque face cachée, et artefact face cachée. */
const MARK_BACK = raw('<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11.500" fill="#efe2b6"/><circle cx="12" cy="12" r="9.800" fill="#3b2a5c"/><path d="M12 6l1.500 4.500L18 12l-4.500 1.500L12 18l-1.500-4.500L6 12l4.500-1.500z" fill="#efd48a"/></svg>');
const ART_BACK = raw('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 .8l10 5.700v11L12 23.200 2 17.500v-11z" fill="#efe2b6"/><path d="M12 3l8 4.600v8.800L12 21l-8-4.600V7.600z" fill="#7c2f1e"/><path d="M12 7l4 3-1.500 5h-5L8 10z" fill="#efd48a"/></svg>');
const CHECK = raw('<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#4fb477"/><path d="M6.500 12.500l3.500 3.500 7.500-8" fill="none" stroke="#06200f" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/></svg>');
const SKULL = raw('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.500c-5.500 0-9 3.600-9 8.500 0 3 1.500 5 3.500 6.300V21h11v-3.700C19.500 16 21 14 21 11c0-4.900-3.500-8.500-9-8.500z" fill="#f4efe0" stroke="#2a1014" stroke-width="1.200"/><circle cx="8.500" cy="11.500" r="2.300" fill="#2a1014"/><circle cx="15.500" cy="11.500" r="2.300" fill="#2a1014"/><path d="M12 14l-1.200 2.500h2.400zM9.500 18.500V21M12 18.500V21M14.500 18.500V21" stroke="#2a1014" stroke-width="1.100" fill="#2a1014"/></svg>');

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export class Table {
  constructor(el, onTap) {
    this.el = el;
    this.seats = [];
    el.classList.add('table');
    el.addEventListener('click', (e) => {
      const spot = e.target.closest('[data-zone]');
      if (spot?.classList.contains('can')) onTap(spot.dataset.zone, Number(spot.dataset.i));
    });
    this.observer = new ResizeObserver(() => this.layout());
    this.observer.observe(el);
  }

  destroy() { this.observer.disconnect(); }

  /** Installe les joueurs. deal : les cartes partent du milieu et glissent devant chacun. */
  setup({ players, me, center, deal }) {
    const key = JSON.stringify([players.map((p) => p.id), me, center]);
    if (this.key === key) return;
    this.key = key;
    this.me = Math.max(0, me);
    const spot = (zone, i, label) => html`<button class="spot ${zone} ${zone === 'seat' && i === me ? 'mine' : ''} ${zone === 'center' && i === 3 ? 'extra' : ''}" data-zone="${zone}" data-i="${i}" aria-label="${label}" disabled>${flipCard(`${zone}${i}`)}<span class="tok mark" hidden></span><span class="tok art" hidden></span></button>`;
    this.el.innerHTML = String(html`${raw(BOARD)}${raw(EMBLEM)}<div class="glow"></div>${raw(CANDLE)}
      ${Array.from({ length: center }, (_, i) => spot('center', i, i === 3 ? 'Carte du Loup alpha' : `Carte ${i + 1} du milieu`))}
      ${players.map((p, i) => html`${spot('seat', i, `Carte de ${p.name}`)}
        <button class="chair ${i === me ? 'me' : ''}" data-zone="seat" data-i="${i}" aria-label="${p.name}${p.bot ? ', joueur simulé' : ''}" disabled><span class="bust"></span>${p.bot ? html`<span class="sim">${ICON.bot}</span>` : html`<span class="ear" data-mic="${p.id}" hidden></span>`}<span class="badge" hidden></span><span class="name">${i === me ? 'Toi' : p.name}</span><span class="chair-tag" hidden></span></button>`)}
      <svg class="arrows" aria-hidden="true"></svg><div class="veil"></div>`);
    this.chairs = [...this.el.querySelectorAll('.chair')];
    this.spots = [...this.el.querySelectorAll('.spot.seat')];
    this.middle = [...this.el.querySelectorAll('.spot.center')];
    this.faces = new Map();
    this.arrows = null;
    this.layout();
    if (!deal) return;
    this.el.classList.add('dealing');
    [...this.spots, ...this.middle].forEach((s, i) => { s.style.transitionDelay = `${i * 110}ms`; });
    requestAnimationFrame(() => requestAnimationFrame(() => this.el.classList.remove('dealing')));
    setTimeout(() => [...this.spots, ...this.middle].forEach((s) => { s.style.transitionDelay = ''; }), 2600);
  }

  /** Place chaises et cartes sur l'ovale. */
  layout() {
    const n = this.chairs?.length;
    const { clientWidth: w, clientHeight: h } = this.el;
    if (!n || !w || !h) return;
    const u = clamp(Math.min(w / 380, h / 390), 0.72, 1.7);
    this.el.style.setProperty('--u', u.toFixed(3));
    const rx = Math.min(w / 2 - 36 * u, (h / 2) * 1.75);
    const ry = h / 2 - 41 * u;
    const board = [rx + 8 * u, ry + 12 * u];
    this.el.style.setProperty('--bw', `${Math.round(board[0] * 2)}px`);
    this.el.style.setProperty('--bh', `${Math.round(board[1] * 2)}px`);
    this.el.classList.toggle('tight', ry - 93 * u < 73 * u); // pas de place pour la chandelle devant sa propre carte
    this.points = [];
    for (let s = 0; s < n; s++) {
      const a = ((90 + ((s - this.me + n) % n) * (360 / n)) * Math.PI) / 180;
      const [dx, dy] = [Math.cos(a), Math.sin(a)];
      const x = w / 2 + dx * rx;
      const y = h / 2 + dy * ry - 4 * u;
      this.points.push([x, y - 8 * u]);
      Object.assign(this.chairs[s].style, { left: `${x}px`, top: `${y}px` });
      const mine = s === this.me;
      const cx = w / 2 + dx * (rx - 57 * u);
      const cy = h / 2 + dy * (ry - (mine ? 64 : 57) * u) - 4 * u;
      const turn = (Math.atan2(cy - h / 2, cx - w / 2) * 180) / Math.PI - 90;
      Object.assign(this.spots[s].style, { left: `${cx}px`, top: `${cy}px` });
      this.spots[s].style.setProperty('--turn', `${mine ? 0 : turn.toFixed(1)}deg`);
    }
    this.middle.forEach((spot, c) => {
      const extra = c === 3;
      Object.assign(spot.style, { left: `${w / 2 + (extra ? 0 : (c - 1) * 41 * u)}px`, top: `${h / 2 - 4 * u - (extra ? 47 * u : 0)}px` });
      spot.style.setProperty('--turn', extra ? '90deg' : '0deg');
    });
    this._drawArrows();
  }

  /**
   * view : { mood, seats: [...], center: [...], arrows: [[de, vers, 'shot' pour un tir de Chasseur]] }
   * siège : { face, eyes, tag, badge: 'check' | 'skull', away, can, on, mark: id | 'hidden', art: bool, dim }
   * milieu : { face, can, on }
   */
  update({ mood, seats, center, arrows = null }) {
    this.el.dataset.mood = mood;
    seats.forEach((v, s) => {
      const chair = this.chairs[s];
      const spot = this.spots[s];
      for (const el of [chair, spot]) this._state(el, v);
      chair.classList.toggle('away', !!v.away);
      chair.classList.toggle('awake', v.eyes === 'open');
      chair.classList.toggle('fallen', v.badge === 'skull');
      put(chair.querySelector('.bust'), raw(villager(s, v.eyes)));
      this._slot(chair.querySelector('.chair-tag'), v.tag && html`${v.tag}`);
      this._slot(chair.querySelector('.badge'), v.badge === 'check' ? CHECK : v.badge === 'skull' ? SKULL : null);
      this._slot(spot.querySelector('.tok.mark'), v.mark && (v.mark === 'hidden' ? MARK_BACK : token(`seat${s}`, v.mark)));
      spot.querySelector('.tok.mark').classList.toggle('seen', !!v.mark && v.mark !== 'hidden');
      this._slot(spot.querySelector('.tok.art'), v.art && ART_BACK);
      this._face(spot, v.face);
    });
    center.forEach((v, c) => { this._state(this.middle[c], v); this._face(this.middle[c], v.face); });
    if (JSON.stringify(arrows) !== JSON.stringify(this.arrows)) { this.arrows = arrows; this._drawArrows(); }
  }

  _slot(el, markup) {
    el.hidden = !markup;
    put(el, markup || '');
  }

  _state(el, { can, on }) {
    el.classList.toggle('can', !!can);
    el.classList.toggle('on', !!on);
    el.disabled = !can;
    if (can) el.setAttribute('aria-pressed', String(!!on)); else el.removeAttribute('aria-pressed');
  }

  /** Retourne une carte. La face n'est dans la page que si le joueur a le droit de la voir. */
  _face(spot, id = null) {
    if ((this.faces.get(spot) ?? null) === id) return;
    this.faces.set(spot, id);
    const pc = spot.querySelector('.pc');
    const inner = pc.querySelector('.pc-in');
    if (id) {
      inner.querySelector('.pc-front')?.remove();
      inner.insertAdjacentHTML('beforeend', String(flipFace(`${spot.dataset.zone}${spot.dataset.i}`, id)));
    } else setTimeout(() => { if (!this.faces.get(spot)) inner.querySelector('.pc-front')?.remove(); }, 650);
    requestAnimationFrame(() => { pc.classList.toggle('up', !!id); spot.classList.toggle('shown', !!id); });
  }

  _drawArrows() {
    const svg = this.el.querySelector('.arrows');
    if (!svg || !this.points) return;
    if (!this.arrows) { svg.innerHTML = ''; return; }
    const { clientWidth: w, clientHeight: h } = this.el;
    const u = parseFloat(this.el.style.getPropertyValue('--u'));
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    const tip = (id) => `<marker id="${id}" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0l10 5-10 5 2.500-5z"/></marker>`;
    svg.innerHTML = `<defs>${tip('tb-tip')}${tip('tb-shot')}</defs>`
      + this.arrows.map(([from, to, kind], i) => {
        const [x1, y1] = this.points[from];
        const [x2, y2] = this.points[to];
        const d = Math.hypot(x2 - x1, y2 - y1) || 1;
        const [ux, uy] = [(x2 - x1) / d, (y2 - y1) / d];
        const [sx, sy, ex, ey] = [x1 + ux * 25 * u, y1 + uy * 25 * u, x2 - ux * 29 * u, y2 - uy * 29 * u];
        const bend = Math.min(26, d * 0.12); // légère courbe : deux votes croisés ne se superposent pas
        return `<path class="${kind || ''}" pathLength="1" style="animation-delay:${i * 90}ms" d="M${sx.toFixed(1)} ${sy.toFixed(1)}Q${((sx + ex) / 2 - uy * bend).toFixed(1)} ${((sy + ey) / 2 + ux * bend).toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}" marker-end="url(#${kind === 'shot' ? 'tb-shot' : 'tb-tip'})"/>`;
      }).join('');
  }
}
