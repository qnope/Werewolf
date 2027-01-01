// Construit le déroulé de la nuit à partir des rôles sélectionnés.
import { SCRIPT, LINES, ROLES, ROLE_BY_ID, MARKS, WOLF_IDS, VAMPIRE_IDS, MARK_ROLE_IDS } from './data.js';

/** selection : objet { idRôle: nombre de cartes } */
export function makeContext(selection) {
  const count = (id) => Math.max(0, selection?.[id] | 0);
  const has = (id) => count(id) > 0;
  return {
    count,
    has,
    marks: MARK_ROLE_IDS.some(has),
    wolves: WOLF_IDS.some(has),
    vampires: VAMPIRE_IDS.some(has),
  };
}

/** Liste plate d'événements : { type:'say', text, kind, role, phase, step, title } ou { type:'wait', ... } */
export function buildSequence(selection) {
  const ctx = makeContext(selection);
  const steps = SCRIPT.filter((s) => s.when(ctx));
  const firstPhase = steps.some((s) => s.phase === 'dusk') ? 'dusk' : 'night';
  const events = [
    { type: 'say', text: LINES.closeAll, kind: 'all', role: 'narrator', phase: firstPhase, step: 'ouverture', title: 'Tout le monde', gap: 2500 },
  ];
  for (const s of steps) {
    for (const l of s.lines(ctx)) {
      const base = { role: s.role, phase: s.phase === 'marks' ? 'night' : s.phase, step: s.id, title: s.title };
      events.push(l.wait ? { type: 'wait', ...base } : { type: 'say', text: l.text, kind: l.kind, ...base });
    }
  }
  events.push({ type: 'say', text: LINES.wakeAll, kind: 'all', role: 'narrator', phase: 'day', step: 'reveil', title: 'Tout le monde' });
  return events;
}

/** Étapes distinctes (pour la frise de progression). */
export function stepsOf(events) {
  const out = [];
  for (const e of events) {
    if (!out.length || out[out.length - 1].step !== e.step) out.push({ step: e.step, role: e.role, title: e.title, phase: e.phase });
  }
  return out;
}

/** Marques à sortir de la boîte selon les rôles choisis. */
export function marksNeeded(selection) {
  const ctx = makeContext(selection);
  if (!ctx.marks) return [];
  const ids = new Set(['clarte']);
  for (const r of ROLES) if (ctx.has(r.id) && r.marks) r.marks.forEach((m) => ids.add(m));
  return Object.keys(MARKS).filter((m) => ids.has(m)).map((m) => ({ id: m, ...MARKS[m] }));
}

export function totalCards(selection) {
  return Object.entries(selection || {}).reduce((n, [id, c]) => n + (ROLE_BY_ID[id] ? Math.max(0, c | 0) : 0), 0);
}

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 10;

/** Nombre de joueurs déduit des cartes choisies : une carte par joueur et trois au milieu. */
export function playersFor(selection) {
  return Math.max(0, totalCards(selection) - 3);
}

/** Durée estimée de la nuit, en secondes. */
export function estimateDuration(events, waitSeconds) {
  let t = 0;
  for (const e of events) t += e.type === 'wait' ? waitSeconds : (e.gap ?? 500) / 1000 + 0.7 + e.text.length * 0.075;
  return Math.round(t);
}
