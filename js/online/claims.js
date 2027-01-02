// Ce qu'un joueur simulé annonce de sa carte et de sa nuit : la vérité s'il joue avec le Village, sinon une histoire qui tient debout.
// Module pur. v : ce que ce joueur a sous les yeux, { pub, me, card, mark, art, facts, claims } (voir mind.js).
import { shuffle } from './engine.js';
import { others } from './actions.js';
import { campOf, isMonster, selfRole, stepOf } from './mind.js';
import { MINE } from './banter.js';

/** Tire au sort dans une liste de [valeur, poids]. */
const draw = (bag, rng) => {
  let x = rng() * bag.reduce((sum, [, weight]) => sum + weight, 0);
  return bag.find(([, weight]) => { x -= weight; return x < 0; })?.[0];
};
const pickOne = (list, rng) => list[Math.floor(rng() * list.length)];

/** Les étapes des ennemis du Village : redevenu Villageois, on n'en raconte que ses complices. */
const DARK = ['vampires', 'comte', 'renfield', 'assassin', 'loups', 'loupalpha', 'loupshaman'];

/** Le camp d'un joueur, à sa connaissance : Renfield sans Vampire joue avec le Village. */
export function sideOf(v) {
  const role = selfRole(v);
  return role === 'renfield' && !v.facts.some((f) => f.k === 'mate') ? 'village' : campOf(role);
}

/** Retourne l'annonce { seat, role, facts } : la carte que ce joueur dit avoir reçue, ou null s'il refuse de le dire, et sa nuit. */
export function statement(v, rng) {
  const { me, card, facts, claims } = v;
  const camp = sideOf(v);
  const told = facts.filter((f) => (f.k !== 'mark' || f.seat !== me || MINE[f.mark]) && (!DARK.includes(f.step) || f.k === 'mate'));
  if (camp === 'village') return { seat: me, role: card, facts: told };
  if (campOf(card) === 'village') return { seat: me, role: card, facts: retouch(v, camp, told, rng) };
  // Le Tanneur cherche les ennuis : il se tait, ou vole la carte d'un autre.
  const rival = pickOne(claims.filter((c) => c.role), rng);
  if (camp === 'tanneur' && rng() < 0.7) return { seat: me, role: rival && rng() < 0.6 ? rival.role : null, facts: [] };
  return bluff(v, camp, rng);
}

/** Les cartes innocentes que personne n'a annoncées, et que ce joueur n'a vues nulle part. */
function stock({ me, facts, claims, pub: { deck } }, rng) {
  const left = { ...deck };
  const middle = facts.filter((f) => f.k === 'center').map((f) => f.role);
  const seen = facts.filter((f) => f.k === 'seat' && f.seat !== me && !claims.some((c) => c.seat === f.seat));
  for (const { role } of [...claims, ...seen]) if (role) left[role]--;
  const safe = (id) => middle.includes(id) && left[id] > 0; // au milieu, personne ne viendra la réclamer
  const free = Object.fromEntries(Object.keys(deck).map((id) => [id, left[id] <= 0 ? 0 : safe(id) ? 6 : 1]));
  for (const id of middle) left[id]--;
  return {
    /** À quel point on peut prétendre avoir reçu cette carte : 0 si elle est déjà prise. */
    free,
    /** Une carte autre que la sienne, à prêter à quelqu'un ou à mettre au milieu, innocente si possible. Rien s'il n'en reste pas. */
    take(mine) {
      const rest = Object.keys(deck).filter((x) => x !== mine && left[x] > 0).map((x) => [x, left[x]]);
      const id = draw(rest.filter(([x]) => campOf(x) === 'village'), rng) || draw(rest.filter(([x]) => isMonster(x)), rng);
      if (id) left[id]--;
      return id;
    },
  };
}

/** Passé à l'ennemi pendant la nuit : sa vraie carte est sa meilleure couverture, il tait seulement ce qui le trahirait. */
function retouch(v, camp, told, rng) {
  const { me, card, facts, claims } = v;
  const { take } = stock(v, rng);
  const kept = card === 'copycat' ? told.filter((f) => f.step === 'copycat' || f.k === 'mark' || f.tag === 'La Chose') : told;
  const given = (c) => facts.some((f) => f.k === 'give' && f.c === c && f.seat === me);
  return kept.flatMap((f) => {
    const mine = f.seat === me || f.step === 'copycat' || (f.k === 'center' && given(f.c));
    if (!f.role || campOf(f.role) === 'village' || (!mine && (f.k === 'center' || campOf(f.role) !== camp))) return f;
    if (f.step === 'divinateur') return []; // une carte innocente serait restée face visible
    if (f.step === 'insomniaque') return { ...f, role: card };
    const robbed = facts.find((x) => x.step === f.step && x.k === 'swap')?.b ?? f.seat;
    return { ...f, role: claims.find((c) => c.seat === robbed)?.role || take(card) || 'villageois' };
  });
}

/** Invente une histoire complète, avec une carte encore libre et une nuit que personne ne pourra démentir tout de suite. */
function bluff(v, camp, rng) {
  const { me, facts, claims, pub } = v;
  const { deck, players } = pub;
  const { free, take } = stock(v, rng);
  const mates = facts.filter((f) => f.k === 'mate').map((f) => f.seat);
  const open = claims.filter((c) => c.role && c.seat !== me);
  const thumbs = open.filter((c) => c.facts.length && !['francmacon', 'chose', 'copycat'].includes(c.role));
  // L'Assassin accuse sa cible, et un monstre parfois un innocent. Un vrai joueur, seulement s'il sait leur parler : sinon, il ne pourrait pas se défendre.
  const target = facts.find((f) => f.step === 'assassin' && f.k === 'gave')?.seat;
  const scapegoats = others(pub, me).filter((s) => (players[s].bot || claims.some((c) => c.seat === s)) && !mates.includes(s) && (target == null || s === target));
  const prey = target != null || rng() < 0.2 ? pickOne(scapegoats, rng) : undefined;
  const beast = draw(Object.keys(deck).filter(isMonster).map((id) => [id, deck[id]]), rng);
  const frame = prey != null && beast && [{ k: 'seat', seat: prey, role: beast }];

  // Facilité à tenir chaque rôle. Les absents laissent toujours une trace, que la table pourrait vérifier.
  const ease = {
    villageois: 3, chasseur: 2, gardeducorps: 2, insomniaque: 2, voyante: 2, pretre: 2, voleur: open.length ? 2 : 1, comploteuse: 1.5,
    trappeur: 1, sorciere: 1, gremlin: 1, copycat: 1, chasseurfantomes: 1, diseuse: Math.min(1, thumbs.length),
    francmacon: open.some((c) => c.role === 'francmacon') ? 0 : 1, divinateur: frame ? 1 : 0.5, conservateur: pub.arts.length ? 0 : 0.5,
  };
  const ids = Object.keys(deck).filter((id) => ease[id]);
  const role = draw(ids.map((id) => [id, ease[id] * free[id]]), rng) || draw(ids.map((id) => [id, ease[id]]), rng); // à défaut, une carte déjà annoncée
  if (!role) return { seat: me, role: null, facts: [] };

  // Confirmer ce qu'un autre vient de dire, de préférence un complice, rend tout le monde plus crédible.
  const known = open.filter((c) => c.role !== role || deck[role] > 1);
  const friend = pickOne(known.filter((c) => mates.includes(c.seat)), rng) || pickOne(known, rng);
  const vouch = friend ? [{ k: 'seat', seat: friend.seat, role: friend.role }] : [];
  const [c, d] = shuffle([0, 1, 2], rng);
  const [a, b] = shuffle(others(pub, me), rng);
  const middle = (i) => ({ k: 'center', c: i, role: facts.find((f) => f.k === 'center' && f.c === i && campOf(f.role) === 'village' && f.role !== role)?.role || take(role) });
  const sure = (list) => (list.every((f) => f.k !== 'center' || f.role) ? list : []);
  const tale = {
    insomniaque: () => [{ k: 'seat', seat: me, role }],
    voyante: () => frame || (friend && rng() < 0.5 ? vouch : [middle(c), middle(d)]),
    pretre: () => [{ k: 'gave', seat: me, mark: 'clarte' }],
    voleur: () => (friend ? [{ k: 'swap', a: me, b: friend.seat }, { k: 'seat', seat: me, role: friend.role }] : []),
    trappeur: () => frame || vouch,
    sorciere: () => [middle(c), { k: 'give', c, seat: me }],
    gremlin: () => [{ k: 'swap', a, b }],
    copycat: () => [{ k: 'center', c, role: deck.villageois ? 'villageois' : deck.chasseur ? 'chasseur' : take(role) }],
    chasseurfantomes: () => vouch, // un monstre aperçu l'aurait fait changer de camp
    diseuse: () => thumbs.map((x) => ({ k: 'mate', seat: x.seat, tag: 'Pouce levé' })),
    divinateur: () => frame || [],
  }[role];
  return { seat: me, role, facts: sure(tale?.() || []).map((f) => ({ step: stepOf(role), ...f })) };
}

/** La carte que l'on dit avoir donnée à ce joueur, s'il y en a une. */
export const giftTo = (seat, facts) => (facts.some((f) => f.k === 'give' && f.seat === seat) ? facts.findLast((f) => f.k === 'center')?.role : undefined);

/** Ce fait désigne un ennemi du Village. */
const accuses = (f) => (f.k === 'seat' && campOf(f.role) !== 'village') || (f.k === 'mate' && !['Franc-maçon', 'La Chose', 'Pouce levé'].includes(f.tag));
/** Cette annonce dit que ce joueur est un ennemi du Village (blames), ou qu'on a fait de lui un ennemi en remplaçant sa carte (spoils). */
export const blames = (claim, seat) => claim.facts.some((f) => f.seat === seat && accuses(f));
export const spoils = (claim, seat) => { const role = giftTo(seat, claim.facts); return !!role && campOf(role) !== 'village'; };

/** Ce qui désigne un joueur aux yeux de tous : { why, by, other, role }. */
export function reason({ me, claims, pub: { deck } }, seat) {
  const witnesses = claims.filter((c) => c.seat !== seat && (blames(c, seat) || spoils(c, seat)));
  if (witnesses.length) return witnesses.some((c) => c.seat === me) ? { why: 'saw' } : { why: 'trust', by: witnesses[0].seat };
  const said = claims.find((c) => c.seat === seat);
  if (said && !said.role) return { why: 'hush' };
  const same = claims.filter((c) => said && c !== said && c.role === said.role);
  if (same.length && same.length >= deck[said.role]) {
    return same.some((c) => c.seat === me) && deck[said.role] === 1 ? { why: 'mine', role: said.role } : { why: 'clash', by: same.find((c) => c.seat !== me)?.seat ?? me, role: said.role };
  }
  const shuffler = claims.find((c) => c.facts.some((f) => f.k === 'swap' && f.a !== c.seat && [f.a, f.b].includes(seat)));
  if (shuffler) {
    const { a, b } = shuffler.facts.find((f) => f.k === 'swap');
    const other = a === seat ? b : a;
    if (other !== me) return { why: shuffler.seat === me ? 'mixed' : 'moved', by: shuffler.seat, other };
  }
  return {};
}
