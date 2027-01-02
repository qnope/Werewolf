// La tête d'un joueur simulé : ce qu'il retient de la nuit, ce qu'il déduit des annonces, contre qui il vote. Module pur.
//
// Il ne triche pas : il ne reçoit que la vue commune, sa propre vue privée et les annonces faites devant toute la table.
// Ce qu'il sait et ce qu'on lui annonce s'écrivent de la même façon : des faits { step, k, … }, dans l'ordre de la nuit.
//   seat   { seat, role }  une carte vue devant un joueur     mate  { seat, tag }   un joueur reconnu les yeux ouverts
//   center { c, role }     une carte vue au milieu            mark  { seat, mark }  une marque vue
//   swap   { a, b }        les cartes de deux joueurs échangées         gave  { seat, mark }  une marque donnée
//   give   { c, seat }     une carte du milieu échangée avec un joueur  marks { a, b }        deux marques échangées
//   tap    { seat }        une épaule tapotée                 art   { seat }        un artefact posé
// Une annonce est { seat, role, facts } : la carte qu'un joueur dit avoir reçue, ou null s'il refuse de le dire, et sa nuit.
// Un vrai joueur ne dit pas laquelle des cartes du milieu il a vue ou donnée : ces faits-là n'ont alors pas de c.
// S'il change de carte en cours de route, turns compte ses revirements : un menteur s'y risque plus souvent.
import { WOLF_IDS, VAMPIRE_IDS } from '../data.js';
import { ARTIFACTS, leftOf, rightOf } from './actions.js';

/** Les cartes que peut avoir un joueur reconnu, d'après l'étiquette que montre la table. */
const KIN = {
  'Loup-Garou': WOLF_IDS.filter((id) => id !== 'loupreveur'), 'Loup rêveur': ['loupreveur'],
  Vampire: VAMPIRE_IDS, 'Franc-maçon': ['francmacon'], 'La Chose': ['chose'],
};
const MARK_FROM = { comte: 'peur', pestiferee: 'peste', cupidon: 'amour', comploteuse: 'traitre', pretre: 'clarte', assassin: 'assassin' };

export const isMonster = (role) => WOLF_IDS.includes(role) || VAMPIRE_IDS.includes(role);

export const campOf = (role) => {
  if (WOLF_IDS.includes(role)) return 'wolves';
  if (VAMPIRE_IDS.includes(role) || role === 'renfield') return 'vampires';
  return role === 'tanneur' || role === 'assassin' ? role : 'village';
};

/** L'étape de la nuit où ce rôle ouvre les yeux. */
export const stepOf = (role) => {
  if (WOLF_IDS.includes(role)) return 'loups';
  if (VAMPIRE_IDS.includes(role)) return 'vampires';
  return role === 'francmacon' ? 'francsmacons' : role;
};

// ---------- mémoire ----------

/** Ajoute aux faits ce que la table montre en ce moment à ce joueur. */
export function observe(facts, pub, priv) {
  const step = pub.steps[pub.i]?.id;
  if (!step) return;
  const add = (fact) => {
    const text = JSON.stringify({ step, ...fact });
    if (!facts.some((f) => JSON.stringify(f) === text)) facts.push({ step, ...fact });
  };
  const each = (map, tell) => Object.entries(map).forEach(([i, value]) => add(tell(Number(i), value)));
  each(priv.see.center, (c, role) => ({ k: 'center', c, role }));
  each(priv.see.seats, (seat, role) => ({ k: 'seat', seat, role }));
  each(priv.see.marks, (seat, mark) => ({ k: 'mark', seat, mark }));
  each(priv.tags, (seat, tag) => (tag === 'Mordu' ? { k: 'gave', seat, mark: 'vampire' } : { k: 'mate', seat, tag }));
  if (step === 'pretre' && priv.awake) add({ k: 'gave', seat: priv.seat, mark: 'clarte' }); // sa propre marque, d'office
  const bite = step === 'vampires' && priv.prompt?.picked; // choix commun : seul le dernier compte
  if (bite) {
    facts.splice(0, facts.length, ...facts.filter((f) => f.step !== step || f.k !== 'gave'));
    add({ k: 'gave', seat: bite.targets[0], mark: 'vampire' });
  }
  const tap = step === 'chose' && priv.log.find((l) => l.step === step && l.text.startsWith('On te tapote'));
  if (tap) add({ k: 'mate', seat: (tap.text.includes('droite') ? rightOf : leftOf)(pub, priv.seat), tag: 'La Chose' });
}

/** Ce qu'un joueur fait lui-même, en faits. */
export function deed(facts, step, me, { mode, targets: [a, b] }) {
  if (MARK_FROM[step]) return [a, b].filter((s) => s != null).map((seat) => ({ step, k: 'gave', seat, mark: MARK_FROM[step] }));
  if (step === 'loupalpha') return [{ step, k: 'give', c: 3, seat: a }];
  if (step === 'chose') return [{ step, k: 'tap', seat: a }];
  if (step === 'voleur') return [{ step, k: 'swap', a: me, b: a }];
  if (step === 'sorciere' && mode === 'give') return [{ step, k: 'give', c: facts.findLast((f) => f.step === step && f.k === 'center').c, seat: a }];
  if (step === 'gremlin') return [{ step, k: mode === 'marks' ? 'marks' : 'swap', a, b }];
  if (step === 'conservateur') return [{ step, k: 'art', seat: a }];
  return [];
}

/** Le personnage qu'un joueur pense être au matin, d'après sa seule nuit. */
export function selfRole({ me, card, mark, art, facts }) {
  if (art && ARTIFACTS[art].role) return ARTIFACTS[art].role;
  if (mark === 'vampire') return 'vampire';
  let role = card;
  for (const f of facts) {
    if (f.step === 'copycat' && f.k === 'center') role = f.role;
    else if (f.k === 'seat' && f.seat === me) role = f.role;
    else if (f.k === 'give' && f.seat === me) role = facts.find((x) => x.step === f.step && x.k === 'center').role;
    else if (f.step === 'chasseurfantomes' && f.k === 'seat' && (isMonster(f.role) || f.role === 'tanneur')) {
      role = WOLF_IDS.includes(f.role) ? 'loupgarou' : VAMPIRE_IDS.includes(f.role) ? 'vampire' : 'tanneur';
    }
  }
  return role;
}

// ---------- déduction ----------

/**
 * Imagine une nuit possible où les joueurs de `honest` disent vrai et les autres non : place au hasard les cartes inconnues,
 * rejoue les échanges connus, et pèse la vraisemblance du tout. Retourne null si les faits se contredisent.
 */
function imagine(v, honest, liars, rng) {
  const { n, me, deck, rank } = v;
  const any = (k) => Math.floor(rng() * k);
  const left = { ...deck };
  const cards = Array(n + 3).fill(null); // carte distribuée → rôle ; les trois dernières sont au milieu
  const copied = {};
  const turned = {}; // ce que la carte d'un Chasseur de fantômes est devenue
  let unseen = n + 3;
  let weight = 1;

  /** La carte i porte l'un de ces rôles : faux si c'est impossible. */
  const set = (i, ids) => {
    if (cards[i]) return ids.includes(cards[i]);
    const many = ids.reduce((sum, id) => sum + (left[id] || 0), 0);
    if (!many) return false;
    let draw = any(many);
    const id = ids.find((o) => { draw -= left[o] || 0; return draw < 0; });
    weight *= many / unseen--;
    left[id]--;
    cards[i] = id;
    return true;
  };

  if (deck.loupalpha) cards.push('loupgarou');
  if (me != null && !set(me, [v.card])) return null;
  for (const c of honest) if (!set(c.seat, [c.role])) return null;
  const events = [...v.known, ...honest.flatMap((c) => c.facts)];

  // Un Voleur qui a pris la carte d'un monstre avoue souvent l'échange, mais pas ce qu'il a trouvé.
  const shady = liars.filter((c) => c.role === 'voleur' && rng() < 0.5 && set(c.seat, ['voleur']));
  for (const c of shady) events.push(...c.facts.filter((f) => f.k === 'swap'));

  let victim = null;
  if (left.loupalpha > 0) { // où dort le Loup alpha, et qui a-t-il mordu ?
    const free = cards.flatMap((id, i) => (id ? [] : [i]));
    const den = free[any(free.length)];
    left.loupalpha--;
    unseen--;
    cards[den] = 'loupalpha';
    if (den < n) {
      victim = (den + 1 + any(n - 1)) % n;
      events.push({ k: 'give', c: 3, seat: victim, when: rank.loupalpha });
    }
  }
  events.sort((a, b) => a.when - b.when);

  const at = Array.from({ length: n }, (_, s) => s); // siège → carte
  const mid = cards.slice(n).map((_, c) => n + c);
  const looked = {}; // joueur → les cartes du milieu qu'il a vues
  const spared = [];
  let bitten; // null : personne ; undefined : on l'ignore

  /** Une carte du milieu dont on ignore la place : on en essaie une, parmi celles qui conviennent encore. */
  const seek = ({ by, role }) => {
    const rest = [...mid.keys()].filter((c) => !looked[by].includes(c));
    const good = rest.filter((c) => (cards[mid[c]] ? cards[mid[c]] === role : left[role] > 0));
    weight *= good.length / rest.length;
    return good[any(good.length)];
  };
  for (const f of events) {
    if (f.k === 'center') {
      looked[f.by] ||= [];
      const c = f.c ?? seek(f);
      if (c == null || !set(mid[c], [f.role])) return null;
      if (f.step === 'copycat') copied[f.by] = f.role; else looked[f.by].push(c);
    } else if (f.k === 'seat') {
      if (f.step === 'chasseurfantomes' && (isMonster(f.role) || f.role === 'tanneur')) turned[f.by] = f.role;
      if (set(at[f.seat], [f.role])) continue;
      if (f.when <= v.thief) return null;
      // Ce n'est pas la carte attendue : quelqu'un l'a échangée sans le dire.
      const spots = [...at.keys()].map((s) => [at, s]).concat(mid.map((_, c) => [mid, c]));
      const start = any(spots.length);
      const from = spots.map((_, i) => spots[(start + i) % spots.length]).find(([row, i]) => row[i] !== at[f.seat] && set(row[i], [f.role]));
      if (!from) return null;
      const [row, i] = from;
      weight *= 0.2;
      [row[i], at[f.seat]] = [at[f.seat], row[i]];
    } else if (f.k === 'swap') [at[f.a], at[f.b]] = [at[f.b], at[f.a]];
    else if (f.k === 'give') {
      const c = f.c ?? looked[f.by].at(-1);
      [at[f.seat], mid[c]] = [mid[c], at[f.seat]];
    } else if (f.k === 'mate' && KIN[f.tag]) {
      if (!set(f.seat, deck.copycat ? [...KIN[f.tag], 'copycat'] : KIN[f.tag])) return null;
      if (cards[f.seat] === 'copycat') copied[f.seat] ??= KIN[f.tag][0];
    } else if (f.k === 'marks') {
      if (bitten === f.a || bitten === f.b) bitten = bitten === f.a ? f.b : f.a;
    } else if (f.mark === 'vampire') bitten = f.seat;
    else if (f.mark) { // une seule marque à la fois : la dernière chasse l'autre
      spared.push(f.seat);
      if (bitten === f.seat) bitten = null;
    }
  }

  // Le reste du paquet tombe au hasard.
  const pool = Object.keys(left).flatMap((id) => Array(left[id]).fill(id));
  for (let i = 0; i < cards.length; i++) if (!cards[i]) [cards[i]] = pool.splice(any(pool.length), 1);
  const dealt = (i) => (cards[i] === 'copycat' ? copied[i] ??= cards[n + any(3)] : cards[i]);
  const played = (i) => turned[i] || dealt(i);
  if (victim != null && WOLF_IDS.includes(dealt(victim))) return null;

  const seats = [...at.keys()];
  const clan = seats.filter((s) => VAMPIRE_IDS.includes(dealt(s)));
  if (bitten != null && !clan.length) return null;
  if (clan.length && bitten === undefined) { // n'importe qui : sa victime dit vrai sur sa carte, et tait la morsure
    const prey = seats.filter((s) => s !== me && !clan.includes(s) && !spared.includes(s));
    bitten = prey[any(prey.length)];
  }

  const roles = seats.map((s) => {
    const art = s === me ? v.art : v.arts.includes(s) ? v.relics[any(v.relics.length)] : null;
    if (art && ARTIFACTS[art].role) return ARTIFACTS[art].role;
    return bitten === s ? 'vampire' : played(at[s]);
  });
  const blood = roles.some((id) => VAMPIRE_IDS.includes(id));
  const camps = roles.map((id) => (id === 'renfield' && !blood ? 'village' : campOf(id)));

  // Qui joue contre le Village ment presque toujours, qui joue pour lui presque jamais.
  for (const c of liars) {
    const start = shady.includes(c) ? cards[at[c.seat]] : played(c.seat);
    const guilty = campOf(start) !== 'village' || bitten === c.seat;
    weight *= (guilty ? 0.95 : 0.04) * (shady.includes(c) ? 0.5 : c.odds);
  }
  // On n'avoue une carte de monstre que si l'on croit l'avoir perdue.
  for (const c of honest) if (campOf(c.role) !== 'village') weight *= camps[c.seat] === 'village' ? 0.5 : 0.005;
  for (const s of v.trust) if (campOf(played(s)) !== 'village') weight *= 0.4;
  return { weight, camps };
}

/** Chances qu'un menteur ait inventé cette annonce-là. Répéter ce qu'un autre a déjà dit ne coûte rien. */
function invention({ seat, role, facts }, before, deck) {
  const covers = Object.keys(deck).filter((id) => campOf(id) === 'village').length || 1;
  if (!role) return 0.3;
  return facts.reduce((p, f) => {
    if (f.k === 'center') return p * 0.12;
    if (f.k !== 'seat') return p;
    return p * (f.seat === seat ? 0.6 : before.some((c) => c.seat === f.seat && c.role === f.role) ? 0.5 : 0.12);
  }, 1 / covers);
}

/**
 * Ce que chacun peut bien être, aux yeux d'un joueur, ou d'un simple témoin si me est null.
 * v : { pub, me, card, art, facts, claims, trust } ; trust : les sièges à qui l'on accorde le bénéfice du doute.
 * Retourne { camps, monster, faith, calm } : camps[s] les chances de chaque camp, monster[s] celles que s soit un Loup-Garou ou un Vampire,
 * faith[s] celles que son annonce soit vraie, calm celles qu'il n'y ait aucun monstre autour de la table.
 */
export function think({ pub, me = null, card, art, facts = [], claims, trust = [] }, rng, tries = 700) {
  const { deck, players, arts, steps, shown } = pub;
  const n = players.length;
  const rank = Object.fromEntries(steps.map(({ id }, i) => [id, i]));
  const date = (by, list) => list.map((f) => ({ ...f, by, when: rank[f.step] }));
  const v = {
    n, me, card, art, arts, deck, rank, trust,
    thief: Math.min(rank.voleur ?? Infinity, rank.sorciere ?? Infinity, rank.gremlin ?? Infinity), // avant lui, aucune carte ne bouge en secret
    known: date(me, [...facts, ...Object.entries(shown).map(([s, role]) => ({ step: 'divinateur', k: 'seat', seat: Number(s), role }))]),
    relics: Object.keys(ARTIFACTS).filter((a) => (a !== 'griffe' || WOLF_IDS.some((id) => deck[id])) && (a !== 'morsure' || VAMPIRE_IDS.some((id) => deck[id]))),
  };
  const others = claims.flatMap((c, i) => (c.seat === me ? [] : [{ ...c, facts: date(c.seat, c.facts), odds: invention(c, claims.slice(0, i), deck) * 3 ** (c.turns || 0) }]));

  // Tous les partages possibles entre francs et menteurs, sans compter plus de menteurs que le paquet n'en explique.
  const evil = Object.keys(deck).reduce((sum, id) => sum + (campOf(id) === 'village' ? 0 : deck[id]), 0);
  const splits = [];
  for (let bits = 0; bits < 2 ** others.length; bits++) {
    const honest = others.filter((c, i) => c.role && bits & (1 << i));
    const liars = others.filter((c, i) => !(bits & (1 << i)));
    if (honest.length + liars.length === others.length && liars.length <= evil + 1) splits.push([honest, liars]);
  }
  const camps = players.map(() => ({ village: 0, wolves: 0, vampires: 0, tanneur: 0, assassin: 0 }));
  const faith = players.map(() => 0);
  let sum = 0;
  let calm = 0;
  for (const [honest, liars] of splits) {
    for (let i = Math.max(2, Math.ceil(tries / splits.length)); i > 0; i--) {
      const night = imagine(v, honest, liars, rng);
      if (!night) continue;
      sum += night.weight;
      night.camps.forEach((camp, s) => { camps[s][camp] += night.weight; });
      for (const c of honest) faith[c.seat] += night.weight;
      if (!night.camps.some((c) => c === 'wolves' || c === 'vampires')) calm += night.weight;
    }
  }
  if (sum) for (const c of camps) for (const k of Object.keys(c)) c[k] /= sum;
  return { camps, monster: camps.map((c) => c.wolves + c.vampires), faith: faith.map((x) => (sum ? x / sum : 0)), calm: sum ? calm / sum : 0 };
}
