// Moteur des parties en ligne : pouvoirs des rôles, marques, artefacts, vote, secret des cartes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ROLES, WOLF_IDS, VAMPIRE_IDS } from '../js/data.js';
import { newGame, advance, act, publicView, privateView, blocker, cardsMissing, extendTalk, callVote, readyKey, lineMs } from '../js/online/engine.js';
import { ACTIONS, ARTIFACTS } from '../js/online/actions.js';
import { TALE } from '../js/online/tale.js';
import { seeded } from './outils.mjs';

const NAMES = ['Ana', 'Bob', 'Cléo', 'Dan', 'Eve', 'Fred', 'Gus', 'Hana', 'Ivo', 'Jade'];
const first = () => 0; // « hasard » qui prend toujours le premier choix

const countOf = (roles) => roles.reduce((d, r) => ({ ...d, [r]: (d[r] || 0) + 1 }), {});

/** Partie dont on choisit la donne : rôles des sièges 0, 1, 2…, puis les trois cartes du milieu. */
function deal(hands, center = ['villageois', 'villageois', 'villageois']) {
  const pack = [...hands, ...center];
  const g = newGame({
    round: 1, deck: countOf(pack), settings: { act: 10, talk: 3 },
    players: hands.map((_, i) => ({ id: `u${i}`, name: NAMES[i] })),
  }, 0, seeded(1));
  pack.forEach((role, i) => { g.cards[i].role = role; });
  g.first = [...hands];
  g.role = [...hands];
  return g;
}

/** Avance jusqu'à l'étape demandée (ou 'day', 'vote', 'end'). */
function to(g, step, rng = first) {
  for (let i = 0; i < 60; i++) {
    if (g.step === step || g.phase === step) return g;
    advance(g, g.clock.end, rng);
  }
  throw new Error(`étape jamais atteinte : ${step}`);
}
const prompt = (g, s) => g.priv[s].prompt;
const pick = (g, s, targets, mode = prompt(g, s).modes[0].id, rng = first) => {
  assert.ok(act(g, s, { type: 'pick', key: prompt(g, s).key, mode, targets }, g.clock.from, rng), 'choix refusé');
};
const skip = (g, s) => assert.ok(act(g, s, { type: 'skip', key: prompt(g, s).key }, g.clock.from), 'passe refusée');
const vote = (g, targets) => {
  to(g, 'vote');
  targets.forEach((t, s) => { if (t != null) pick(g, s, [t]); });
  return to(g, 'end').result;
};
const winners = (r) => r.players.flatMap((p, s) => (p.won ? [s] : []));
const dead = (r) => r.deaths.map((d) => d.seat).sort();
const logOf = (g, s) => g.priv[s].log.map((l) => l.text).join(' ');

// ---------- avant la partie ----------
test('une carte par joueur et trois au milieu, sinon on ne démarre pas', () => {
  assert.equal(cardsMissing(5, { loupgarou: 2, villageois: 3 }), 3);
  assert.match(blocker(2, {}), /au moins 3/);
  assert.match(blocker(3, { loupgarou: 2, villageois: 3 }), /manque 1 carte /);
  assert.match(blocker(3, { loupgarou: 3, villageois: 3, voyante: 1, voleur: 1 }), /2 cartes en trop/);
  assert.equal(blocker(3, { loupgarou: 2, villageois: 3, voyante: 1 }), null);
  assert.throws(() => newGame({ round: 1, players: [], deck: {}, settings: {} }, 0));
});

test('chaque étape de la nuit a son conte, et chaque rôle appelé a son action', () => {
  const g = newGame({ round: 1, players: NAMES.map((name) => ({ id: name, name })), deck: countOf(['copycat', 'vampire', 'comte', 'renfield', 'pestiferee', 'cupidon', 'comploteuse', 'pretre', 'assassin', 'loupgarou', 'loupalpha', 'loupshaman', 'francmacon']), settings: {} }, 0);
  const rest = newGame({ round: 1, players: NAMES.map((name) => ({ id: name, name })), deck: countOf(['chose', 'voyante', 'chasseurfantomes', 'trappeur', 'voleur', 'sorciere', 'diseuse', 'gremlin', 'insomniaque', 'divinateur', 'conservateur', 'villageois', 'villageois']), settings: {} }, 0);
  const ids = new Set([...g.steps, ...rest.steps].map((s) => s.id));
  for (const id of ids) {
    assert.ok(TALE[id], `conte manquant : ${id}`);
    assert.ok(id === 'ouverture' || ACTIONS[id], `action manquante : ${id}`);
  }
  assert.equal(ids.size, Object.keys(ACTIONS).length + 1);
});

test('la nuit commence quand tout le monde a vu sa carte, ou au bout du temps', () => {
  const g = deal(['loupgarou', 'voyante', 'villageois']);
  const late = g.clock.end;
  for (const s of [0, 1, 2]) {
    assert.ok(act(g, s, { type: 'ready', key: readyKey(g) }, 100));
    assert.ok(!act(g, s, { type: 'ready', key: readyKey(g) }, 100), 'un seul « prêt » par joueur');
  }
  assert.deepEqual(publicView(g).ready, [0, 1, 2]);
  assert.ok(g.clock.end < late);
  advance(g, g.clock.end);
  assert.equal(g.step, 'ouverture');
});

test('l’horloge laisse finir chaque réplique et donne le temps d’agir', () => {
  const g = to(deal(['loupgarou', 'loupreveur', 'renfield', 'vampire']), 'loups');
  const { lines, from, until, end } = g.clock;
  lines.reduce((prev, l) => { assert.ok(l.at >= prev); return l.at + lineMs(l); }, 0);
  const told = lines.at(-2);
  assert.ok(until - from >= 10000, 'au moins le temps réglé, à partir de l’appel');
  assert.ok(until - told.at - lineMs(told) >= 3000, 'et trois secondes après la dernière consigne');
  assert.ok(end >= lines.at(-1).at + lineMs(lines.at(-1)));
});

test('une étape de nuit tient en vingt secondes environ, avec au moins dix secondes pour agir', () => {
  const lengths = [];
  for (const ids of [['copycat', 'vampire', 'comte', 'renfield', 'pestiferee', 'cupidon', 'comploteuse', 'pretre', 'assassin', 'loupgarou', 'loupalpha', 'loupshaman', 'francmacon'], ['loupgarou', 'chose', 'voyante', 'chasseurfantomes', 'trappeur', 'voleur', 'sorciere', 'diseuse', 'gremlin', 'insomniaque', 'divinateur', 'conservateur', 'villageois']]) {
    const g = newGame({ round: 1, players: NAMES.map((name) => ({ id: name, name })), deck: countOf(ids), settings: {} }, 0);
    for (advance(g, g.clock.end); g.phase === 'night'; advance(g, g.clock.end)) {
      if (g.step === 'ouverture') continue;
      const { start, from, until, end } = g.clock;
      lengths.push((end - start) / 1000);
      assert.ok(until - from >= 10000, `${g.step} : ${until - from} ms pour agir`);
    }
  }
  const mean = lengths.reduce((a, b) => a + b) / lengths.length;
  assert.ok(mean > 17 && mean < 21.5, `${mean.toFixed(1)} s en moyenne`);
  assert.ok(Math.max(...lengths) < 27, `${Math.max(...lengths)} s au plus`);
});

// ---------- crépuscule et marques ----------
test('Copycat : prend le rôle vu au milieu et se réveille avec lui', () => {
  const g = to(deal(['copycat', 'villageois', 'villageois'], ['loupgarou', 'voyante', 'villageois']), 'copycat');
  pick(g, 0, [1]);
  assert.equal(privateView(g, 0).see.center[1], 'voyante');
  to(g, 'loups');
  assert.ok(g.priv.every((p) => !p.prompt));
  to(g, 'voyante');
  pick(g, 0, [1], 'seat');
  assert.equal(privateView(g, 0).see.seats[1], 'villageois');
  assert.equal(vote(g, [1, 2, 0]).players[0].role, 'voyante');
});

test('Copycat volé : la carte garde le rôle copié ; resté au milieu, c’est un Villageois', () => {
  const g = to(deal(['copycat', 'voleur', 'villageois'], ['loupgarou', 'villageois', 'villageois']), 'copycat');
  pick(g, 0, [0]);
  pick(to(g, 'voleur'), 1, [0]);
  assert.match(logOf(g, 1), /: Copycat/);
  const r = vote(g, [1, 2, 1]);
  assert.equal(r.players[1].role, 'loupgarou');
  assert.equal(r.players[0].role, 'voleur');
  assert.deepEqual(winners(r), [0, 2]);

  const h = to(deal(['sorciere', 'loupgarou', 'villageois'], ['copycat', 'villageois', 'villageois']), 'sorciere');
  pick(h, 0, [0]);
  pick(h, 0, [0]);
  assert.equal(vote(h, [1, 2, 0]).players[0].role, 'villageois');
});

test('Vampires : ils se reconnaissent et le dernier choix commun compte', () => {
  const g = to(deal(['vampire', 'vampire', 'voyante', 'villageois']), 'vampires');
  assert.equal(g.priv[0].tags[1], 'Vampire');
  assert.deepEqual(prompt(g, 0).modes[0].from, [2, 3], 'on ne mord pas un Vampire');
  pick(g, 0, [3]);
  assert.deepEqual(prompt(g, 1).picked.targets, [3], 'l’autre Vampire voit la proposition');
  pick(g, 1, [2]);
  to(g, 'marques');
  assert.deepEqual(g.marks, ['clarte', 'clarte', 'vampire', 'clarte']);
  assert.equal(privateView(g, 2).mark, 'vampire');
  pick(to(g, 'voyante'), 2, [3], 'seat'); // mordue, la Voyante garde son pouvoir
  const r = vote(g, [3, 3, 3, 2]);
  assert.equal(r.players[2].team, 'vampires');
  assert.deepEqual(winners(r), [0, 1, 2]);
});

test('Vampires sans réponse : le sort désigne quelqu’un', () => {
  const g = to(deal(['vampire', 'villageois', 'villageois']), 'marques');
  assert.equal(g.marks.filter((m) => m === 'vampire').length, 1);
  assert.match(logOf(g, 0), /Temps écoulé/);
});

test('Comte : réveillé avec les Vampires, puis sa Peur empêche d’agir la nuit', () => {
  const g = to(deal(['comte', 'voyante', 'voleur', 'villageois']), 'vampires');
  pick(g, 0, [3]);
  to(g, 'comte');
  assert.deepEqual(prompt(g, 0).modes[0].from, [1, 2], 'pas la personne déjà mordue');
  pick(g, 0, [1]);
  to(g, 'voyante');
  assert.equal(prompt(g, 1), null);
  assert.match(g.priv[1].note, /peur/);
  assert.ok(!act(g, 1, { type: 'pick', key: 'x', mode: 'seat', targets: [0] }, 0));
  assert.ok(prompt(to(g, 'voleur'), 2));
});

test('un Loup-Garou apeuré ne se réveille pas : l’autre se croit seul', () => {
  const g = to(deal(['comte', 'loupgarou', 'loupgarou', 'villageois']), 'comte');
  pick(g, 0, [1]);
  to(g, 'loups');
  assert.deepEqual(g.priv[2].tags, {});
  assert.ok(prompt(g, 2).skip, 'il peut regarder une carte du milieu');
  assert.equal(prompt(g, 1), null);
});

test('Renfield : voit les Vampires et la personne mordue ; sans Vampire, il est du Village', () => {
  const g = to(deal(['vampire', 'renfield', 'villageois', 'villageois']), 'vampires');
  pick(g, 0, [3]);
  to(g, 'renfield');
  assert.deepEqual(g.priv[1].tags, { 0: 'Vampire', 3: 'Mordu' });
  assert.equal(g.marks[1], 'chauvesouris');
  const r = vote(g, [1, 2, 1, 1]);
  assert.deepEqual(dead(r), [1]);
  assert.deepEqual(winners(r), [0, 1, 3], 'Renfield meurt, aucun Vampire : le clan gagne');

  const h = to(deal(['renfield', 'loupgarou', 'villageois'], ['vampire', 'villageois', 'villageois']), 'renfield');
  assert.match(h.priv[0].note, /avec le Village/);
  const w = vote(h, [1, 2, 1]);
  assert.equal(w.players[0].team, 'village');
  assert.deepEqual(winners(w), [0, 2]);
});

test('Renfield mordu : sa marque devient celle de la Chauve-souris, il n’est pas Vampire', () => {
  const g = to(deal(['vampire', 'renfield', 'villageois']), 'vampires');
  pick(g, 0, [1]);
  to(g, 'marques');
  assert.equal(g.marks[1], 'chauvesouris');
  assert.match(logOf(g, 1), /toi qu’ils montrent du doigt/);
});

test('Pestiférée : seulement ses voisins, et voter contre le pestiféré fait perdre', () => {
  const g = to(deal(['pestiferee', 'loupgarou', 'villageois', 'villageois', 'villageois']), 'pestiferee');
  assert.deepEqual(prompt(g, 0).modes[0].from.toSorted(), [1, 4]);
  assert.ok(!act(g, 0, { type: 'pick', key: prompt(g, 0).key, mode: 'seat', targets: [2] }, 0));
  pick(g, 0, [1]);
  const r = vote(g, [2, 2, 1, 1, 1]);
  assert.deepEqual(r.winners, ['village']);
  assert.deepEqual(winners(r), [0]);
  assert.match(r.players[3].why, /Peste/);
});

test('Cupidon : deux amoureux meurent ensemble, même entraînés par le Chasseur', () => {
  const g = to(deal(['cupidon', 'chasseur', 'loupgarou', 'villageois', 'villageois']), 'cupidon');
  assert.ok(!act(g, 0, { type: 'pick', key: prompt(g, 0).key, mode: 'seat', targets: [2, 2] }, 0), 'deux personnes différentes');
  pick(g, 0, [2, 3]);
  const r = vote(g, [1, 3, 1, 1, 0]);
  assert.deepEqual(r.deaths.map((d) => [d.seat, d.why, d.by]), [[1, 'vote', undefined], [3, 'chasseur', 1], [2, 'amour', 3]]);
  assert.deepEqual(r.winners, ['village']);
});

test('Comploteuse : le Traître ne gagne que si quelqu’un d’autre de son équipe meurt', () => {
  const play = (votes, target = 1) => {
    const g = to(deal(['comploteuse', 'villageois', 'loupgarou', 'villageois', 'tanneur']), 'comploteuse');
    pick(g, 0, [target]);
    return vote(g, votes);
  };
  assert.deepEqual(winners(play([2, 2, 0, 2, 2])), [0, 3], 'le loup meurt : le Traître du Village perd');
  assert.deepEqual(winners(play([3, 3, 3, 0, 3])), [1, 2], 'un Villageois meurt : le Traître gagne avec le loup');
  assert.deepEqual(winners(play([4, 4, 4, 4, 0], 4)), [4], 'seul dans son équipe : marque sans effet');
});

test('Prêtre : purifie sa marque, et s’il le veut celle d’une autre personne', () => {
  const g = to(deal(['vampire', 'pretre', 'villageois', 'villageois']), 'vampires');
  pick(g, 0, [2]);
  to(g, 'pretre');
  pick(g, 1, [2]);
  assert.deepEqual(to(g, 'marques').marks, Array(4).fill('clarte'));
  const h = to(deal(['vampire', 'pretre', 'villageois', 'villageois']), 'vampires');
  pick(h, 0, [1]);
  skip(to(h, 'pretre'), 1);
  assert.deepEqual(to(h, 'marques').marks, Array(4).fill('clarte'), 'le Prêtre mordu se soigne');
});

test('Assassin : gagne si sa cible meurt, en plus de l’équipe gagnante', () => {
  const g = to(deal(['assassin', 'loupgarou', 'villageois', 'villageois']), 'assassin');
  assert.ok(!prompt(g, 0).modes[0].from.includes(0));
  pick(g, 0, [1]);
  const r = vote(g, [1, 2, 1, 1]);
  assert.deepEqual(r.winners, ['assassin', 'village']);
  assert.deepEqual(winners(r), [0, 2, 3]);
});

// ---------- nuit ----------
test('Loups-Garous : ils se reconnaissent ; seul, on peut regarder une carte, même avec le Loup rêveur', () => {
  const g = to(deal(['loupgarou', 'loupshaman', 'loupreveur', 'villageois']), 'loups');
  assert.deepEqual(g.priv[0].tags, { 1: 'Loup-Garou', 2: 'Loup rêveur' });
  assert.equal(prompt(g, 0), null);
  assert.match(g.priv[2].note, /pouce levé/);
  assert.deepEqual(g.priv[2].tags, {}, 'le Loup rêveur ne voit personne');
  const h = to(deal(['loupgarou', 'loupreveur', 'villageois'], ['voyante', 'villageois', 'villageois']), 'loups');
  pick(h, 0, [0]);
  assert.equal(h.priv[0].see.center[0], 'voyante');
});

test('Loup alpha : la carte Loup-Garou supplémentaire change de place', () => {
  const g = to(deal(['loupalpha', 'loupgarou', 'voyante', 'insomniaque']), 'loupalpha');
  assert.equal(publicView(g).center, 4);
  assert.deepEqual(prompt(g, 0).modes[0].from, [2, 3], 'pas un Loup-Garou reconnu');
  pick(g, 0, [3]);
  to(g, 'insomniaque');
  assert.match(g.priv[3].note, /a changé : Loup-Garou/);
  const r = vote(g, [2, 2, 3, 2]);
  assert.deepEqual(r.center, ['villageois', 'villageois', 'villageois', 'insomniaque']);
  assert.deepEqual(winners(r), [0, 1, 3]);
});

test('la carte posée par le Loup alpha se choisit comme les autres cartes du milieu', () => {
  const g = to(deal(['loupalpha', 'copycat', 'voyante', 'sorciere', 'villageois']), 'copycat');
  const offered = (s) => prompt(g, s).modes.find((m) => m.zone === 'center').from;
  const all = [0, 1, 2, 3];
  assert.deepEqual(offered(1), all, 'Copycat');
  assert.deepEqual(to(g, 'loups') && offered(0), all, 'Loup-Garou seul');
  assert.deepEqual(to(g, 'voyante') && offered(2), all, 'Voyante');
  assert.deepEqual(to(g, 'sorciere') && offered(3), all, 'Sorcière');
  const alpha = g.cards[g.center[3]].role;
  pick(g, 3, [3]);
  pick(g, 3, [4]);
  assert.equal(g.cards[g.at[4]].role, alpha, 'la Sorcière peut la donner');
});

test('Loup shaman, Voyante, Trappeur : on regarde sans rien déplacer', () => {
  const g = to(deal(['loupshaman', 'voyante', 'trappeur', 'cupidon'], ['tanneur', 'loupgarou', 'villageois']), 'cupidon');
  pick(g, 3, [0, 3]);
  pick(to(g, 'loupshaman'), 0, [1]);
  assert.equal(g.priv[0].see.seats[1], 'voyante');
  pick(to(g, 'voyante'), 1, [0, 2], 'center');
  assert.deepEqual(g.priv[1].see.center, { 0: 'tanneur', 2: 'villageois' });
  pick(to(g, 'trappeur'), 2, [0]);
  assert.ok(!prompt(g, 2).modes[0].from.includes(0), 'la marque d’une autre personne');
  pick(g, 2, [3]);
  assert.equal(g.priv[2].see.marks[3], 'amour');
  assert.deepEqual(g.at, [0, 1, 2, 3]);
});

test('Trappeur : peut passer la carte et regarder une marque ; sans marques, il s’arrête', () => {
  const g = to(deal(['trappeur', 'cupidon', 'villageois']), 'trappeur');
  skip(g, 0);
  assert.equal(prompt(g, 0).modes[0].id, 'mark');
  const h = to(deal(['trappeur', 'loupgarou', 'villageois']), 'trappeur');
  pick(h, 0, [1]);
  assert.equal(prompt(h, 0), null);
});

test('Francs-maçons et La Chose', () => {
  const g = to(deal(['francmacon', 'chose', 'francmacon', 'villageois']), 'francsmacons');
  assert.deepEqual(g.priv[0].tags, { 2: 'Franc-maçon' });
  to(g, 'chose');
  assert.deepEqual(prompt(g, 1).modes[0].from, [2, 0]);
  pick(g, 1, [2]); // voisin de gauche : La Chose est donc à sa droite
  assert.match(g.priv[2].note, /épaule droite.*à ta droite/);
  const h = to(deal(['francmacon', 'chose', 'villageois'], ['francmacon', 'villageois', 'loupgarou']), 'francsmacons');
  assert.match(h.priv[0].note, /Aucun autre/);
  pick(to(h, 'chose'), 1, [0]);
  assert.match(h.priv[0].note, /épaule gauche/);
});

test('Chasseur de fantômes : s’arrête et change de camp devant un monstre', () => {
  const g = to(deal(['chasseurfantomes', 'loupgarou', 'villageois', 'voleur']), 'chasseurfantomes');
  pick(g, 0, [2]);
  assert.match(prompt(g, 0).text, /deuxième/);
  pick(g, 0, [1]);
  assert.equal(prompt(g, 0), null);
  const r = vote(g, [2, 2, 3, 2]);
  assert.equal(r.players[0].role, 'loupgarou');
  assert.deepEqual(winners(r), [0, 1]);
});

test('Chasseur de fantômes volé : le camp suit la carte', () => {
  const g = to(deal(['chasseurfantomes', 'tanneur', 'voleur', 'loupgarou']), 'chasseurfantomes');
  pick(g, 0, [1]);
  pick(to(g, 'voleur'), 2, [0]);
  assert.match(logOf(g, 2), /: Chasseur de fantômes/, 'le Voleur ne voit que la carte');
  const r = vote(g, [2, 2, 1, 2]);
  assert.equal(r.players[2].team, 'tanneur');
  assert.deepEqual(r.winners, ['tanneur']);
  assert.deepEqual(winners(r), [2]);
});

test('Voleur : échange puis regarde ; il ne rejoue pas son nouveau rôle', () => {
  const g = to(deal(['voleur', 'insomniaque', 'loupgarou']), 'voleur');
  pick(g, 0, [1]);
  assert.equal(g.priv[0].see.seats[0], 'insomniaque');
  to(g, 'insomniaque');
  assert.equal(prompt(g, 0), null);
  assert.equal(g.priv[0].note, '');
  assert.match(g.priv[1].note, /a changé : Voleur/);
});

test('Sorcière : une carte regardée doit être donnée, le sort tranche sinon', () => {
  const g = to(deal(['sorciere', 'loupgarou', 'villageois'], ['tanneur', 'villageois', 'villageois']), 'sorciere');
  pick(g, 0, [0]);
  assert.equal(prompt(g, 0).skip, null);
  pick(g, 0, [2]);
  assert.equal(g.cards[g.at[2]].role, 'tanneur');
  assert.equal(g.cards[g.center[0]].role, 'villageois');
  const h = to(deal(['sorciere', 'loupgarou', 'villageois'], ['tanneur', 'villageois', 'villageois']), 'sorciere');
  pick(h, 0, [0]);
  to(h, 'day');
  assert.notEqual(h.cards[h.center[0]].role, 'tanneur', 'échange d’office');
  assert.match(logOf(h, 0), /Temps écoulé/);
});

test('Diseuse : voit les pouces de ceux qui ont changé ou consulté une carte ou une marque', () => {
  const g = to(deal(['diseuse', 'voyante', 'voleur', 'cupidon', 'francmacon', 'insomniaque'], ['loupgarou', 'villageois', 'francmacon']), 'voyante');
  pick(g, 1, [0], 'seat');
  skip(to(g, 'voleur'), 2);
  to(g, 'diseuse');
  assert.deepEqual(g.priv[0].tags, { 1: 'Pouce levé', 3: 'Pouce levé' });
});

test('Gremlin : cartes ou marques de deux autres personnes', () => {
  const g = to(deal(['gremlin', 'loupgarou', 'villageois', 'cupidon']), 'cupidon');
  pick(g, 3, [0, 1]);
  to(g, 'gremlin');
  assert.deepEqual(prompt(g, 0).modes.map((m) => m.id), ['cards', 'marks']);
  assert.ok(!act(g, 0, { type: 'pick', key: prompt(g, 0).key, mode: 'cards', targets: [0, 1] }, 0), 'pas soi-même');
  pick(g, 0, [1, 2], 'marks');
  assert.deepEqual(g.marks, ['amour', 'clarte', 'amour', 'clarte']);
  const h = to(deal(['gremlin', 'loupgarou', 'villageois']), 'gremlin');
  assert.deepEqual(prompt(h, 0).modes.map((m) => m.id), ['cards'], 'sans marques');
  pick(h, 0, [1, 2]);
  assert.deepEqual(h.at, [0, 2, 1]);
});

test('Divinateur : la carte reste visible au matin, sauf un monstre', () => {
  const g = to(deal(['divinateur', 'loupgarou', 'voyante']), 'divinateur');
  pick(g, 0, [2]);
  assert.deepEqual(publicView(g).shown, {}, 'rien avant le réveil');
  assert.deepEqual(publicView(to(g, 'day')).shown, { 2: 'voyante' });
  const h = to(deal(['divinateur', 'loupgarou', 'voyante']), 'divinateur');
  pick(h, 0, [1]);
  assert.match(h.priv[0].note, /face cachée/);
  assert.deepEqual(publicView(to(h, 'day')).shown, {});
});

test('Conservateur : l’artefact se découvre au matin et change le camp', () => {
  const place = (art) => {
    const g = to(deal(['conservateur', 'loupgarou', 'chasseur', 'villageois']), 'conservateur');
    pick(g, 0, [2]);
    g.art[2] = art;
    return to(g, 'day');
  };
  const g = place('griffe');
  assert.deepEqual(publicView(g).arts, [2]);
  assert.ok(!JSON.stringify(publicView(g)).includes('griffe'));
  assert.equal(privateView(g, 2).art, 'griffe');
  assert.equal(privateView(g, 0).art, null, 'même le Conservateur ignore lequel');
  const r = vote(g, [2, 2, 0, 2]);
  assert.deepEqual(dead(r), [2], 'devenu Loup-Garou, le Chasseur ne tire plus');
  assert.deepEqual(r.winners, ['village']);
  assert.deepEqual(vote(place('gourdin'), [2, 2, 0, 2]).winners, ['tanneur']);
  assert.deepEqual(dead(vote(place('silence'), [2, 2, 0, 2])), [0, 2], 'le Masque ne change pas le rôle');
  const noVampire = new Set();
  for (let i = 0; i < 60; i++) {
    const h = to(deal(['conservateur', 'loupgarou', 'chasseur', 'villageois']), 'conservateur');
    pick(h, 0, [2], 'seat', seeded(i));
    noVampire.add(h.art[2]);
  }
  assert.deepEqual([...noVampire].sort(), Object.keys(ARTIFACTS).filter((a) => a !== 'morsure').sort());
});

// ---------- vote et vainqueur ----------
test('vote : une voix chacun, personne ne meurt ; égalité, tous les ex æquo meurent', () => {
  const calm = vote(deal(['loupgarou', 'villageois', 'villageois']), [1, 2, 0]);
  assert.deepEqual(calm.deaths, []);
  assert.deepEqual(calm.winners, ['wolves']);
  const none = vote(deal(['voyante', 'villageois', 'villageois'], ['loupgarou', 'villageois', 'voleur']), [1, 2, 0]);
  assert.deepEqual(none.winners, ['village'], 'aucun monstre à table, aucun mort');
  const tie = vote(deal(['loupgarou', 'villageois', 'villageois', 'villageois']), [1, 0, 1, 0]);
  assert.deepEqual(dead(tie), [0, 1]);
  assert.deepEqual(tie.winners, ['village']);
  const wrong = vote(deal(['voyante', 'villageois', 'villageois'], ['loupgarou', 'villageois', 'voleur']), [1, 0, 1]);
  assert.deepEqual(wrong.winners, ['nobody']);
});

test('bataille épique : la deuxième place meurt aussi, ex æquo compris, et le tir du Chasseur se sait toujours', () => {
  const table = ['chasseur', 'vampire', 'loupgarou', 'villageois', 'voyante', 'voleur', 'tanneur', 'insomniaque'];
  const play = (votes) => {
    const g = to(deal(table), 'vampires');
    pick(g, 1, [7]);
    to(g, 'vote');
    assert.match(prompt(g, 3).text, /les deux plus désignés meurent/);
    return vote(g, votes);
  };
  const tie = play([1, 0, 0, 0, 0, 0, 3, 2]);
  assert.deepEqual(tie.counts, [5, 1, 1, 1, 0, 0, 0, 0]);
  assert.deepEqual(tie.deaths.map((d) => [d.seat, d.why]), [[0, 'vote'], [1, 'vote'], [2, 'vote'], [3, 'vote']], 'le plus désigné, et tous les ex æquo de la deuxième place');
  assert.deepEqual(tie.shots, [{ by: 0, seat: 1 }], 'le tir se sait même sur quelqu’un que le vote éliminait');
  assert.deepEqual(tie.winners, ['village'], 'un Loup-Garou et un Vampire sont morts');
  const two = play([1, 0, 0, 0, 0, 1, 1, 2]);
  assert.deepEqual(two.counts, [4, 3, 1, 0, 0, 0, 0, 0]);
  assert.deepEqual(two.deaths, [{ seat: 0, why: 'vote' }, { seat: 1, why: 'vote' }]);
  const top = play([1, 0, 0, 0, 1, 1, 2, 3]);
  assert.deepEqual(dead(top), [0, 1], 'égalité en tête : tous les ex æquo meurent, et eux seuls');

  const classic = to(deal(['chasseur', 'loupgarou', 'villageois', 'villageois']), 'vote');
  assert.doesNotMatch(prompt(classic, 2).text, /deux plus désignés/);
  const only = vote(classic, [1, 0, 0, 2]);
  assert.deepEqual(only.deaths, [{ seat: 0, why: 'vote' }, { seat: 1, why: 'chasseur', by: 0 }], 'sans les trois camps, une seule place');
  assert.deepEqual(only.shots, [{ by: 0, seat: 1 }]);
  assert.deepEqual(vote(deal(['chasseur', 'loupgarou', 'villageois', 'villageois']), [null, 0, 0, 2]).shots, [{ by: 0, seat: null }], 'il n’avait désigné personne');
  assert.deepEqual(vote(deal(['chasseur', 'loupgarou', 'villageois', 'villageois']), [1, 2, 1, 1]).shots, [], 'un Chasseur vivant ne tire pas');
});

test('on ne vote ni pour soi, ni hors de la table, et le vote reste secret', () => {
  const g = to(deal(['loupgarou', 'villageois', 'villageois']), 'vote');
  const key = prompt(g, 0).key;
  for (const targets of [[0], [7], ['1'], [1, 2], [], null, [-1], [1.5]]) assert.ok(!act(g, 0, { type: 'pick', key, mode: 'vote', targets }, 0), JSON.stringify(targets));
  pick(g, 0, [1]);
  pick(g, 0, [2]);
  assert.deepEqual(publicView(g).voted, [0]);
  assert.equal(publicView(g).result, null);
  assert.ok(!JSON.stringify(publicView(g)).includes('votes'));
  assert.equal(to(g, 'end').result.votes[0], 2, 'on peut changer d’avis');
});

test('on peut annuler son vote, même quand tout le monde a voté', () => {
  const g = to(deal(['loupgarou', 'villageois', 'villageois']), 'vote');
  const { end } = g.clock;
  const undo = (s, now) => act(g, s, { type: 'unpick', key: prompt(g, s).key }, now);
  assert.ok(!undo(0, end - 30000), 'rien à annuler');
  for (const [s, t] of [[0, 1], [1, 0], [2, 0]]) act(g, s, { type: 'pick', key: prompt(g, s).key, mode: 'vote', targets: [t] }, end - 20000);
  assert.equal(g.clock.end, end - 15000, 'cinq secondes avant la révélation');
  assert.ok(undo(2, end - 16000));
  assert.deepEqual(publicView(g).voted, [0, 1]);
  assert.equal(privateView(g, 2).prompt.picked, null);
  assert.equal(g.clock.end, end, 'le vote reprend le temps qui lui restait');
  advance(g, end);
  assert.deepEqual(g.result.votes, [1, 0, null]);
  const h = to(deal(['voyante', 'villageois', 'villageois']), 'voyante');
  assert.ok(!act(h, 0, { type: 'unpick', key: prompt(h, 0).key }, 0), 'seulement pendant le vote');
});

test('bataille épique : les deux plus désignés meurent, et le Village doit tuer un monstre de chaque', () => {
  const hands = ['loupgarou', 'vampire', 'villageois', 'villageois', 'villageois', 'villageois'];
  const play = (votes) => {
    const g = to(deal(hands), 'vampires');
    pick(g, 1, [5]);
    return vote(g, votes);
  };
  const both = play([1, 0, 0, 0, 1, 2]);
  assert.deepEqual(dead(both), [0, 1]);
  assert.deepEqual(winners(both), [2, 3, 4]);
  const wolfOnly = play([2, 0, 0, 0, 2, 0]);
  assert.deepEqual(dead(wolfOnly), [0, 2]);
  assert.deepEqual(winners(wolfOnly), [1, 5]);
  const tieFirst = play([1, 0, 1, 0, 2, 3]);
  assert.deepEqual(dead(tieFirst), [0, 1], 'égalité en tête : seulement les ex æquo');
  const tieSecond = play([1, 0, 0, 0, 2, 0]);
  assert.deepEqual(dead(tieSecond), [0, 1, 2], 'égalité au deuxième rang : tous meurent');
});

test('bataille épique sans Village à table : un seul mort, et chacun chasse l’autre', () => {
  const g = to(deal(['loupgarou', 'vampire', 'tanneur', 'loupgarou']), 'vampires');
  pick(g, 1, [2]);
  const r = vote(g, [1, 0, 1, 1]);
  assert.deepEqual(dead(r), [1]);
  assert.deepEqual(r.winners, ['wolves']);
});

test('Garde du corps : qui il pointe ne meurt pas, et les suivants meurent à sa place s’ils ont au moins deux voix', () => {
  const hands = ['gardeducorps', 'loupgarou', 'villageois', 'villageois', 'villageois'];
  const next = vote(deal(hands), [2, 2, 1, 2, 1]);
  assert.deepEqual(next.saved, [{ seat: 2, by: 0, why: 'garde' }]);
  assert.deepEqual(next.deaths, [{ seat: 1, why: 'vote', instead: true }]);
  assert.deepEqual(next.winners, ['village']);
  const nobody = vote(deal(hands), [2, 2, 3, 2, 2]);
  assert.deepEqual(nobody.deaths, [], 'une seule voix ne suffit pas');
  assert.equal(nobody.saved.length, 1);
  assert.deepEqual(nobody.winners, ['wolves']);
  const tie = vote(deal(hands), [2, 2, 1, 1, 3]);
  assert.deepEqual(tie.deaths, [{ seat: 1, why: 'vote' }], 'à égalité, seul l’autre meurt');
  const wolf = vote(deal(hands), [1, 2, 1, 1, 1]);
  assert.deepEqual([wolf.saved.map((x) => x.seat), wolf.deaths], [[1], []], 'il sauve même un Loup-Garou');
  const useless = vote(deal(hands), [3, 2, 1, 1, 1]);
  assert.deepEqual([useless.saved, dead(useless)], [[], [1]], 'personne n’en voulait à son protégé');
  const calm = vote(deal(hands), [1, 2, 3, 4, 0]);
  assert.deepEqual([calm.saved, calm.deaths], [[], []], 'une voix chacun : il n’y avait personne à sauver');
});

test('Garde du corps : son pouvoir suit sa carte, survit à une morsure et se perd avec un artefact', () => {
  const votes = [2, 2, 1, 2, 1];
  const place = (art) => {
    const g = to(deal(['gardeducorps', 'loupgarou', 'villageois', 'conservateur', 'villageois']), 'conservateur');
    pick(g, 3, [0]);
    g.art[0] = art;
    return dead(vote(g, votes));
  };
  assert.deepEqual(place('blason'), [2], 'devenu simple Villageois, il ne protège plus');
  assert.deepEqual(place('honte'), [1], 'la Cape ne change pas le rôle');
  const bitten = to(deal(['gardeducorps', 'vampire', 'villageois', 'villageois', 'villageois']), 'vampires');
  pick(bitten, 1, [0]);
  const r = vote(bitten, votes);
  assert.deepEqual([dead(r), r.players[0].team], [[1], 'vampires']);
  const copy = to(deal(['copycat', 'loupgarou', 'villageois', 'villageois', 'villageois'], ['gardeducorps', 'villageois', 'villageois']), 'copycat');
  pick(copy, 0, [0]);
  assert.deepEqual(dead(vote(copy, votes)), [1], 'un Copycat protège aussi');
  const moved = to(deal(['gardeducorps', 'loupgarou', 'villageois', 'voleur', 'villageois']), 'voleur');
  pick(moved, 3, [0]);
  assert.deepEqual(vote(moved, [1, 2, 1, 1, 2]).saved.map((x) => x.by), [3], 'le Voleur a pris la carte, et le pouvoir avec');
});

test('Maître : il ne meurt pas si un autre Vampire le pointe', () => {
  const play = (votes, hands = ['maitre', 'vampire', 'villageois', 'villageois', 'villageois']) => {
    const g = to(deal(hands), 'vampires');
    assert.deepEqual(g.awake, [0, 1], 'il se réveille avec le clan');
    pick(g, 0, [2]);
    return vote(g, votes);
  };
  const clan = play([3, 0, 0, 0, 1]);
  assert.deepEqual([clan.saved, clan.deaths, clan.winners], [[{ seat: 0, by: 1, why: 'maitre' }], [], ['vampires']]);
  assert.deepEqual(play([1, 3, 0, 0, 0]).saved, [{ seat: 0, by: 2, why: 'maitre' }], 'une personne mordue est du clan');
  assert.deepEqual(play([3, 0, 3, 0, 0]).deaths, [{ seat: 3, why: 'vote', instead: true }]);
  const alone = play([1, 3, 3, 0, 0]);
  assert.deepEqual([alone.saved, dead(alone)], [[], [0, 3]], 'les voix du Village ne le protègent pas');
  const servant = play([1, 3, 1, 0, 0, 0], ['maitre', 'vampire', 'villageois', 'renfield', 'villageois', 'villageois']);
  assert.deepEqual(dead(servant), [0], 'Renfield n’est pas un Vampire');
  const art = to(deal(['maitre', 'vampire', 'conservateur', 'villageois', 'villageois']), 'vampires');
  pick(art, 0, [3]);
  to(art, 'conservateur');
  pick(art, 2, [0]);
  art.art[0] = 'morsure';
  assert.deepEqual(dead(vote(art, [1, 0, 0, 0, 1])), [0], 'simple Vampire : plus de protection');
});

test('un joueur protégé échappe aussi au Chasseur, mais pas à l’amour', () => {
  const r = vote(deal(['chasseur', 'gardeducorps', 'loupgarou', 'villageois', 'villageois']), [2, 2, 0, 0, 0]);
  assert.deepEqual(dead(r), [0]);
  assert.deepEqual(r.shots, [{ by: 0, seat: 2 }]);
  assert.deepEqual(r.saved, [{ seat: 2, by: 1, why: 'garde', shot: true }]);
  const g = to(deal(['gardeducorps', 'cupidon', 'loupgarou', 'villageois', 'villageois']), 'cupidon');
  pick(g, 1, [2, 3]);
  assert.deepEqual(vote(g, [3, 2, 1, 2, 2]).deaths, [{ seat: 2, why: 'vote' }, { seat: 3, why: 'amour', by: 2 }]);
});

test('bataille épique : une place protégée laisse mourir la suivante', () => {
  const play = (votes) => {
    const g = to(deal(['gardeducorps', 'maitre', 'loupgarou', 'villageois', 'voyante', 'villageois', 'villageois', 'villageois', 'villageois', 'villageois']), 'vampires');
    pick(g, 1, [9]);
    return vote(g, votes);
  };
  const first = play([3, 3, 3, 2, 3, 2, 2, 4, 4, 5]);
  assert.deepEqual(first.counts, [0, 0, 3, 4, 2, 1, 0, 0, 0, 0]);
  assert.deepEqual([first.saved.map((x) => x.seat), dead(first)], [[3], [2, 4]], 'la deuxième place, et la troisième au lieu de la première');
  const second = play([2, 3, 3, 2, 3, 2, 3, 4, 4, 5]);
  assert.deepEqual([second.saved.map((x) => x.seat), dead(second)], [[2], [3, 4]]);
  const both = play([3, 4, 3, 1, 3, 1, 3, 1, 2, 1]);
  assert.deepEqual(both.counts, [0, 4, 1, 4, 1, 0, 0, 0, 0, 0]);
  assert.deepEqual([both.saved.map((x) => [x.seat, x.why]), both.deaths], [[[1, 'maitre'], [3, 'garde']], []], 'les deux premiers sauvés, et personne d’autre n’a deux voix');
});

test('au vote, seul celui qui pense être le Garde du corps se voit rappeler son pouvoir', () => {
  const g = to(deal(['gardeducorps', 'gremlin', 'loupgarou', 'villageois']), 'gremlin');
  pick(g, 1, [0, 3]);
  to(g, 'vote');
  assert.match(prompt(g, 0).text, /qui veux-tu protéger/, 'il ignore qu’on lui a pris sa carte');
  for (const s of [1, 2, 3]) assert.match(prompt(g, s).text, /^Qui faut-il éliminer/, 'et le nouveau l’ignore aussi');
  assert.ok(!JSON.stringify(publicView(g)).includes('protéger'));
  const h = to(deal(['gardeducorps', 'conservateur', 'loupgarou', 'villageois']), 'conservateur');
  pick(h, 1, [0]);
  h.art[0] = 'blason';
  assert.doesNotMatch(prompt(to(h, 'vote'), 0).text, /protéger/, 'il sait que l’artefact l’a changé');
});

test('Tanneur : gagne en mourant, et prive les Loups-Garous de victoire', () => {
  const r = vote(deal(['tanneur', 'loupgarou', 'villageois']), [1, 0, 0]);
  assert.deepEqual(r.winners, ['tanneur']);
  assert.deepEqual(winners(r), [0]);
  const g = to(deal(['tanneur', 'vampire', 'villageois', 'villageois']), 'vampires');
  pick(g, 1, [0]);
  const bitten = vote(g, [2, 0, 0, 0]);
  assert.equal(bitten.players[0].team, 'vampires', 'mordu, ce n’est plus un Tanneur');
  assert.deepEqual(bitten.winners, ['village']);
});

test('le créateur peut prolonger la discussion ou lancer le vote', () => {
  const g = to(deal(['loupgarou', 'villageois', 'villageois']), 'day');
  const end = g.clock.end;
  extendTalk(g, 0);
  assert.equal(g.clock.end, end + 60000);
  callVote(g, 5);
  assert.equal(g.phase, 'vote');
  extendTalk(g, 0);
  callVote(g, 5);
  assert.equal(g.phase, 'vote');
});

// ---------- secret et robustesse ----------
test('pendant la nuit, la vue commune ne dépend ni de la donne ni des actions', () => {
  const hands = ['copycat', 'vampire', 'comte', 'cupidon', 'loupalpha', 'voyante', 'voleur', 'sorciere'];
  const center = ['gremlin', 'insomniaque', 'divinateur'];
  const run = (cards, seed) => {
    const rng = seeded(seed);
    const g = deal(cards.slice(0, 8), cards.slice(8));
    const views = [];
    while (g.phase !== 'day') {
      if (seed) playStep(g, rng);
      views.push(JSON.stringify(publicView(g)));
      advance(g, g.clock.end, rng);
    }
    return views;
  };
  const idle = run([...hands, ...center], 0);
  for (const other of [run([...hands, ...center], 3), run([...hands, ...center].reverse(), 4)]) {
    idle.forEach((view, i) => assert.ok(view === other[i], `la vue commune ${i} trahit quelque chose`));
  }
});

/** Chaque joueur sollicité répond au hasard, parfois pas du tout, parfois n'importe quoi. */
function playStep(g, rng) {
  for (let turn = 0; turn < 4; turn++) {
    for (let s = 0; s < g.players.length; s++) {
      const p = prompt(g, s);
      if (!p || rng() < 0.15) continue;
      if (rng() < 0.1) act(g, s, { type: 'pick', key: p.key, mode: 'seat', targets: [s, 99, null] }, 0, rng);
      if (p.skip && rng() < 0.2) { act(g, s, { type: 'skip', key: p.key }, 0, rng); continue; }
      const mode = p.modes[Math.floor(rng() * p.modes.length)];
      const pool = [...mode.from];
      const targets = Array.from({ length: mode.n }, () => pool.splice(Math.floor(rng() * pool.length), 1)[0]);
      act(g, s, { type: 'pick', key: p.key, mode: mode.id, targets }, g.clock.from, rng);
    }
  }
}

test('mille parties au hasard : cartes conservées, secrets gardés, un dénouement à chaque fois', () => {
  const seen = { winners: new Set(), steps: new Set() };
  for (let seed = 1; seed <= 1000; seed++) {
    const rng = seeded(seed);
    const n = 3 + Math.floor(rng() * 8);
    const deck = {};
    for (let left = n + 3; left > 0;) {
      const r = ROLES[Math.floor(rng() * ROLES.length)];
      if ((deck[r.id] || 0) < r.max) { deck[r.id] = (deck[r.id] || 0) + 1; left--; }
    }
    let g = newGame({ round: seed, deck, settings: {}, players: NAMES.slice(0, n).map((name, i) => ({ id: `u${i}`, name })) }, 0, rng);
    const cards = g.cards.map((c) => c.role).sort();
    const where = `partie ${seed}`;
    for (let guard = 0; g.phase !== 'end'; guard++) {
      assert.ok(guard < 60, where);
      playStep(g, rng);
      seen.steps.add(g.step);
      // Un joueur n'apprend une carte que par son propre écran, et seulement s'il y est pour quelque chose.
      for (let s = 0; s < n; s++) {
        const v = privateView(g, s);
        if (g.phase === 'night' && g.step !== 'marques' && !g.awake?.includes(s)) assert.deepEqual([v.see, v.tags, v.prompt], [{ seats: {}, center: {}, marks: {} }, {}, null], where);
      }
      g = JSON.parse(JSON.stringify(g)); // l'état survit à une sauvegarde à tout moment
      const end = g.clock.end;
      advance(g, end, rng);
      assert.ok(g.phase === 'end' || g.clock.end > end, where);
      assert.deepEqual([...g.at, ...g.center].sort((a, b) => a - b), g.cards.map((_, i) => i), where);
      assert.deepEqual(g.cards.map((c) => c.role).sort(), cards, where);
    }
    const r = g.result;
    r.winners.forEach((w) => seen.winners.add(w));
    assert.ok(r.winners.length && r.players.length === n, where);
    const monsters = r.players.some((p) => WOLF_IDS.includes(p.role) || VAMPIRE_IDS.includes(p.role) || p.bitten);
    if (!monsters) assert.ok(!r.winners.some((w) => ['wolves', 'vampires', 'monsters'].includes(w)), where);
    assert.ok(!r.winners.includes('monsters'), where);
    assert.ok(publicView(g).story.length > 0, where);
  }
  assert.deepEqual([...seen.winners].sort(), ['assassin', 'nobody', 'tanneur', 'vampires', 'village', 'wolves']);
  assert.equal(seen.steps.size, Object.keys(ACTIONS).length + 4, 'toutes les étapes ont été jouées');
});
