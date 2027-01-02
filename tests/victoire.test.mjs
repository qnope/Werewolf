// Conditions de victoire : toutes les combinaisons du dépliant (pages 8 à 10), pour l'assistant guidé et pour le mode en ligne.
// La règle est réécrite ici d'une autre façon que dans js/ : si les deux divergent, le test donne le cas exact.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as W from '../js/winner.js';
import { outcome } from '../js/online/outcome.js';

/** Le dépliant, en quelques lignes. f : ce qui s'est passé, une fois toutes les morts connues. */
function leaflet(f) {
  const win = [];
  if (!f.died) { // colonne de gauche ; (1) en bataille épique, personne ne gagne
    if (!f.monsterLeft) win.push('village');
    else if (!f.epic) win.push(f.monsters);
  } else {
    if (f.assassin) win.push('assassin');
    if (f.tanner) win.push('tanneur');
    if (f.epic) { // (2) et (3)
      if (f.wolfDead && f.vampireDead) win.push('village');
      else if (f.wolfDead) win.push('vampires');
      else if (f.vampireDead) win.push('wolves');
    } else if (f.wolfDead || f.vampireDead) win.push('village');
    else if (f.monsterLeft && !f.tanner) win.push(f.monsters);
  }
  const real = win.filter((w) => w !== 'village' || !f.villageOut);
  return real.length ? real.sort() : ['nobody'];
}

/** Toutes les combinaisons oui / non des clés données. */
const worlds = (keys) => Array.from({ length: 2 ** keys.length }, (_, n) => Object.fromEntries(keys.map((k, i) => [k, Boolean(n >> i & 1)])));

// ---------- l'assistant guidé ----------
/** Répond aux questions d'après les faits, et note les flèches empruntées. */
function guide(cfg, facts, arrows) {
  let s = W.start(cfg);
  for (let steps = 0; s.node !== 'result'; steps++) {
    assert.ok(steps < 20, 'le schéma tourne en rond');
    const v = W.view(s);
    assert.ok(v.text);
    const reply = {
      epicMonstersOut: facts.monstersOut, epicVillageOut: facts.villageOut, start: facts.died,
      anyMonsterAlive: facts.monsterLeft, anyMonsterLeft: facts.monsterLeft,
      // Le Chasseur peut mourir au vote, ou seulement entraîné par l'amour : la question revient alors.
      hunter: facts.hunter || Boolean(facts.hunterByLove && s.loveDead), love: facts.love,
      assassin: facts.assassin, tanner: facts.tanner,
      monsterDead: Boolean(facts.wolfDead || facts.vampireDead), tannerMonsterDead: Boolean(facts.wolfDead || facts.vampireDead),
      wolfDead: facts.wolfDead, vampireDeadToo: facts.vampireDead, vampireDeadOnly: facts.vampireDead,
    }[s.node];
    if (v.type === 'question') assert.equal(typeof reply, 'boolean', `question inattendue : ${s.node}`);
    const next = W.answer(s, cfg, reply ?? null);
    arrows.add(`${s.node}${v.type === 'info' ? '' : reply ? ' oui' : ' non'} > ${next.node === 'result' ? next.winners.join('+') : next.node}`);
    s = next;
  }
  return s.winners;
}

const OPTIONS = ['hunter', 'love', 'assassin', 'tanner'];
const FACTS = ['died', 'monsterLeft', 'hunter', 'hunterByLove', 'love', 'assassin', 'tanner', 'wolfDead'];

function sweep(mode, monsters, keys) {
  const arrows = new Set();
  for (const options of worlds(OPTIONS)) {
    const cfg = { mode, monsters, ...options };
    for (const facts of worlds(keys)) {
      if (OPTIONS.some((o) => facts[o] && !options[o]) || (facts.hunterByLove && !(options.hunter && facts.love))) continue;
      const epic = mode === 'epic' && !facts.monstersOut;
      const expected = leaflet({ ...facts, epic, monsters, villageOut: epic && facts.villageOut });
      assert.deepEqual([...guide(cfg, facts, arrows)].sort(), expected, JSON.stringify({ cfg, facts }));
    }
  }
  return arrows;
}
const has = (arrows, list) => list.forEach((a) => assert.ok(arrows.has(a), `flèche jamais empruntée : ${a}`));

for (const monsters of ['wolves', 'vampires', 'monsters']) {
  test(`schéma classique, toutes les réponses possibles (${monsters})`, () => {
    has(sweep('classic', monsters, FACTS), [
      'start non > anyMonsterAlive', `anyMonsterAlive oui > ${monsters}`, 'anyMonsterAlive non > village',
      'start oui > hunter', 'hunter oui > hunterInfo', 'hunter non > love', 'hunterInfo > love',
      'love oui > loveInfo', 'love non > assassin', 'loveInfo > hunter', 'loveInfo > assassin',
      'assassin oui > assassinInfo', 'assassin non > tanner', 'assassinInfo > tanner',
      'tanner oui > tannerMonsterDead', 'tanner non > monsterDead',
      'tannerMonsterDead oui > village+tanneur', 'tannerMonsterDead non > tanneur',
      'monsterDead oui > village', 'monsterDead non > anyMonsterLeft',
      `anyMonsterLeft oui > ${monsters}`, 'anyMonsterLeft non > nobody',
    ]);
  });
}

test('schéma des batailles épiques, toutes les réponses possibles', () => {
  has(sweep('epic', 'monsters', [...FACTS, 'vampireDead', 'monstersOut', 'villageOut']), [
    'epicMonstersOut oui > start', 'epicMonstersOut non > epicVillageOut',
    'epicVillageOut oui > start', 'epicVillageOut non > epicTwoDie', 'epicTwoDie > start',
    'anyMonsterAlive oui > nobody', 'tanner oui > tannerInfo', 'tannerInfo > wolfDead', 'tanner non > wolfDead',
    'wolfDead oui > vampireDeadToo', 'wolfDead non > vampireDeadOnly',
    'vampireDeadToo oui > village', 'vampireDeadToo oui > nobody', 'vampireDeadToo non > vampires',
    'vampireDeadOnly oui > wolves', 'vampireDeadOnly non > nobody',
  ]);
});

test('le schéma proposé suit les cartes choisies', () => {
  const cfg = (...ids) => W.configFromSelection(Object.fromEntries(ids.map((id) => [id, 1])));
  for (const wolf of ['loupgarou', 'loupreveur', 'loupalpha', 'loupshaman']) {
    assert.deepEqual([cfg(wolf).mode, cfg(wolf).monsters], ['classic', 'wolves']);
    for (const vampire of ['vampire', 'maitre', 'comte']) assert.equal(cfg(wolf, vampire).mode, 'epic');
  }
  for (const vampire of ['vampire', 'maitre', 'comte']) assert.deepEqual([cfg(vampire).mode, cfg(vampire).monsters], ['classic', 'vampires']);
  assert.deepEqual([cfg('loupgarou', 'renfield').mode, cfg('loupgarou', 'renfield').monsters], ['classic', 'wolves'], 'Renfield sans Vampire ne fait pas un clan');
  assert.equal(cfg('loupgarou', 'conservateur').tanner, true, 'le Gourdin du Tanneur peut en créer un');
  assert.equal(cfg('loupgarou', 'voyante').tanner, false);
});

// ---------- le mode en ligne ----------
/** Une table au matin : cartes, marques { siège: marque } et votes. */
const table = (hands, votes, marks = {}) => ({
  players: hands.map((_, i) => ({ name: `J${i}` })),
  cards: [...hands, 'villageois', 'villageois', 'villageois'].map((role) => ({ role, marked: role === 'assassin' })),
  at: hands.map((_, i) => i), center: [0, 1, 2].map((i) => hands.length + i),
  art: hands.map(() => null), marks: hands.map((_, i) => marks[i] ?? 'clarte'), first: hands, votes,
});

const L = 'loupgarou'; const V = 'vampire'; const A = 'villageois'; const C = 'chasseur'; const T = 'tanneur'; const S = 'assassin';
const CASES = [
  // [situation, cartes, votes, marques, morts, vainqueurs]
  ['classique : aucun mort, un Loup-Garou à table', [L, A, A], [1, 2, 0], {}, [], ['wolves']],
  ['classique : aucun mort, un Vampire à table', [V, A, A], [1, 2, 0], {}, [], ['vampires']],
  ['classique : aucun mort, aucun monstre', [A, A, A], [1, 2, 0], {}, [], ['village']],
  ['classique : un Loup-Garou meurt', [L, A, A], [1, 0, 0], {}, [0], ['village']],
  ['classique : un Vampire meurt', [V, A, A], [1, 0, 0], {}, [0], ['village']],
  ['classique : un Villageois meurt, un Loup-Garou à table', [L, A, A], [1, 2, 1], {}, [1], ['wolves']],
  ['classique : un Villageois meurt, un Vampire à table', [V, A, A], [1, 2, 1], {}, [1], ['vampires']],
  ['classique : un Villageois meurt, aucun monstre', [A, A, A], [1, 2, 1], {}, [1], ['nobody']],
  ['classique : le Tanneur meurt seul', [L, T, A], [1, 2, 1], {}, [1], ['tanneur']],
  ['classique : le Tanneur et un Loup-Garou meurent', [L, T, A, A], [1, 0, 1, 0], {}, [0, 1], ['tanneur', 'village']],
  ['classique : le Chasseur entraîne un Loup-Garou', [L, C, A], [1, 0, 1], {}, [0, 1], ['village']],
  ['classique : le Chasseur entraîne le Tanneur', [L, C, T], [1, 2, 1], {}, [1, 2], ['tanneur']],
  ['classique : l’amour entraîne un Loup-Garou', [L, A, A], [1, 2, 1], { 0: 'amour', 1: 'amour' }, [0, 1], ['village']],
  ['classique : vote, Chasseur, amour', [L, C, A, A], [1, 2, 1, 1], { 0: 'amour', 2: 'amour' }, [0, 1, 2], ['village']],
  ['classique : vote, amour, Chasseur', [L, C, A, A], [2, 0, 1, 2], { 1: 'amour', 2: 'amour' }, [0, 1, 2], ['village']],
  ['classique : l’Assassin gagne avec le Village', [L, S, A], [1, 0, 0], { 0: 'assassin' }, [0], ['assassin', 'village']],
  ['classique : l’Assassin gagne avec les Loups-Garous', [L, S, A], [2, 2, 0], { 2: 'assassin' }, [2], ['assassin', 'wolves']],
  ['classique : l’Assassin gagne avec les Vampires', [V, S, A], [2, 2, 0], { 2: 'assassin' }, [2], ['assassin', 'vampires']],
  ['classique : l’Assassin gagne avec le Tanneur', [L, S, T], [2, 2, 0], { 2: 'assassin' }, [2], ['assassin', 'tanneur']],
  ['classique : l’Assassin gagne avec le Tanneur et le Village', [L, S, T, A], [2, 2, 0, 0], { 2: 'assassin' }, [0, 2], ['assassin', 'tanneur', 'village']],
  ['classique : l’Assassin gagne seul', [A, S, A], [2, 2, 0], { 2: 'assassin' }, [2], ['assassin']],
  ['classique : le Chasseur entraîne la cible de l’Assassin', [L, C, S, A], [1, 3, 1, 0], { 3: 'assassin' }, [1, 3], ['assassin', 'wolves']],
  ['épique : aucun mort', [L, V, A, A], [1, 2, 3, 0], {}, [], ['nobody']],
  ['épique : un Loup-Garou et un Vampire meurent', [L, V, A, A], [1, 0, 0, 1], {}, [0, 1], ['village']],
  ['épique : un Loup-Garou meurt, aucun Vampire', [L, V, A, A, A], [2, 0, 0, 2, 0], {}, [0, 2], ['vampires']],
  ['épique : un Vampire meurt, aucun Loup-Garou', [L, V, A, A, A], [1, 2, 1, 2, 1], {}, [1, 2], ['wolves']],
  ['épique : deux Villageois meurent', [L, V, A, A, A], [2, 2, 3, 2, 3], {}, [2, 3], ['nobody']],
  ['épique : le Tanneur et un Loup-Garou meurent', [L, V, T, A, A], [2, 0, 0, 2, 0], {}, [0, 2], ['tanneur', 'vampires']],
  ['épique : le Tanneur et un Vampire meurent', [L, V, T, A, A], [1, 2, 1, 2, 1], {}, [1, 2], ['tanneur', 'wolves']],
  ['épique : le Tanneur et un Villageois meurent', [L, V, T, A, A], [2, 2, 3, 2, 3], {}, [2, 3], ['tanneur']],
  ['épique : le Tanneur et un monstre de chaque camp meurent', [L, V, T, A, A, A], [1, 0, 0, 1, 2, 2], {}, [0, 1, 2], ['tanneur', 'village']],
  ['épique : l’Assassin gagne avec les Vampires', [L, V, S, A, A], [3, 0, 0, 0, 3], { 0: 'assassin' }, [0, 3], ['assassin', 'vampires']],
  ['épique : l’Assassin gagne seul', [L, V, S, A, A], [3, 3, 4, 4, 3], { 3: 'assassin' }, [3, 4], ['assassin']],
  ['Village au milieu : un Vampire meurt', [L, V, L, V], [1, 0, 1, 2], {}, [1], ['wolves']],
  ['Village au milieu : un Loup-Garou meurt', [L, V, L, V], [1, 0, 3, 0], {}, [0], ['vampires']],
  ['Village au milieu : un monstre de chaque camp meurt', [L, V, L, V], [1, 0, 1, 0], {}, [0, 1], ['nobody']],
  ['Village au milieu : aucun mort', [L, V, L, V], [1, 2, 3, 0], {}, [], ['nobody']],
  ['Village au milieu : le Tanneur meurt', [L, V, T], [2, 2, 0], {}, [2], ['tanneur']],
];
for (const [name, hands, votes, marks, dead, winners] of CASES) {
  test(`en ligne, ${name}`, () => {
    const r = outcome(table(hands, votes, marks));
    assert.deepEqual(r.deaths.map((d) => d.seat).sort(), dead);
    assert.deepEqual([...r.winners].sort(), winners);
  });
}

/** Les mains possibles, sans tenir compte de l'ordre des sièges ; un seul exemplaire des rôles uniques. */
function hands(n, from = 0) {
  const roles = [L, V, A, C, T, S];
  if (!n) return [[]];
  return roles.slice(from).flatMap((role, i) => hands(n - 1, from + i + (i + from > 2 ? 1 : 0)).map((rest) => [role, ...rest]));
}
/** Tous les votes possibles : chacun désigne quelqu'un d'autre. */
const ballots = (n) => Array.from({ length: n }).reduce((all, _, s) => all.flatMap((v) => [...Array(n).keys()].filter((t) => t !== s).map((t) => [...v, t])), [[]]);

/** Ce que le dépliant annonce pour cette table. */
function expect(cards, votes, marks) {
  const at = [...cards.keys()];
  const vampire = at.map((s) => cards[s] === V || marks[s] === 'vampire');
  const is = (s, role) => cards[s] === role && !vampire[s];
  const some = (role) => at.some((s) => is(s, role));
  const village = at.some((s) => is(s, A) || is(s, C));
  const epic = some(L) && vampire.includes(true);
  // Une voix chacun : personne. Sinon le premier rang ; à trois camps, le deuxième aussi s'il n'y avait qu'un premier.
  const counts = at.map((s) => votes.filter((v) => v === s).length);
  const ranks = [...new Set(counts)].filter(Boolean).sort((a, b) => b - a);
  const rank = (i) => at.filter((s) => counts[s] === ranks[i]);
  const dead = new Set(ranks[0] > 1 ? rank(0) : []);
  if (epic && village && dead.size === 1) rank(1).forEach((s) => dead.add(s));
  for (let size = -1; size !== dead.size;) {
    size = dead.size;
    for (const s of at) if (dead.has(s) && cards[s] === C) dead.add(votes[s]);
    const lovers = at.filter((s) => marks[s] === 'amour');
    if (lovers.some((s) => dead.has(s))) lovers.forEach((s) => dead.add(s));
  }
  const fell = (test) => [...dead].some(test);
  return {
    dead: [...dead].sort(),
    teams: at.map((s) => (vampire[s] ? 'vampires' : { [L]: 'wolves', [T]: 'tanneur', [S]: 'assassin' }[cards[s]] || 'village')),
    winners: leaflet({
      epic, villageOut: epic && !village, monsters: some(L) ? 'wolves' : 'vampires', died: dead.size > 0,
      monsterLeft: some(L) || vampire.includes(true),
      assassin: some(S) && fell((s) => marks[s] === 'assassin'), tanner: fell((s) => is(s, T)),
      wolfDead: fell((s) => is(s, L)), vampireDead: fell((s) => vampire[s]),
    }),
  };
}

function compare(cards, votes, marks) {
  const r = outcome(table(cards, votes, marks));
  const want = expect(cards, votes, marks);
  const got = { dead: r.deaths.map((d) => d.seat).sort(), winners: [...r.winners].sort() };
  if (got.dead.join() !== want.dead.join() || got.winners.join() !== want.winners.join()) assert.deepEqual(got, want, JSON.stringify({ cards, votes, marks }));
  // Chaque joueur gagne avec son équipe, et seulement avec elle.
  r.players.forEach((p, s) => { if (p.won !== want.winners.includes(want.teams[s])) assert.fail(`J${s} : ${JSON.stringify({ cards, votes, marks })}`); });
  return got.winners.join('+');
}

test('en ligne, à quatre : toutes les mains, tous les votes, avec Amour, Assassin et Vampire', () => {
  const seats = [0, 1, 2, 3];
  const pairs = seats.flatMap((a) => seats.filter((b) => b > a).map((b) => ({ [a]: 'amour', [b]: 'amour' })));
  const single = (mark) => seats.map((s) => ({ [s]: mark }));
  const marks = [{}, ...pairs, ...single('assassin'), ...single('vampire'), ...pairs.flatMap((p) => seats.filter((s) => !p[s]).map((s) => ({ ...p, [s]: 'assassin' })))];
  const votes = ballots(4);
  const seen = new Set();
  for (const cards of hands(4)) for (const m of marks) for (const v of votes) seen.add(compare(cards, v, m));
  for (const w of ['nobody', 'village', 'wolves', 'vampires', 'tanneur', 'assassin', 'tanneur+village', 'assassin+village', 'assassin+wolves', 'assassin+vampires', 'assassin+tanneur', 'assassin+tanneur+village', 'tanneur+vampires', 'tanneur+wolves']) assert.ok(seen.has(w), `issue jamais vue : ${w}`);
});

test('en ligne, à cinq : toutes les batailles épiques, tous les votes', () => {
  const votes = ballots(5);
  for (const cards of hands(5).filter((h) => h.includes(L) && h.includes(V))) for (const v of votes) compare(cards, v, {});
});
