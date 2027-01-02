// Les scénarios du livret : chaque paquet est complet, tient dans la boîte et se joue jusqu'au bout.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ROLE_BY_ID, WOLF_IDS, VAMPIRE_IDS, MARK_ROLE_IDS } from '../js/data.js';
import { totalCards } from '../js/sequence.js';
import { GROUPS, SCENARIOS, SCENARIO_BY_ID, BOX, deckOf, rangeOf, cardsOf, scenarioChoice } from '../js/scenarios.js';
import { Party, seeded, fakeNet, lead, until, SEATS } from './outils.mjs';

const fixed = SCENARIOS.filter((s) => !s.random);
/** Chaque paquet du livret : [scénario, nombre de joueurs, cartes]. */
const DECKS = fixed.flatMap((s) => Array.from({ length: s.max - s.min + 1 }, (_, i) => [s, s.min + i, deckOf(s.id, s.min + i)]));
/** Les titres du livret, recopiés tels quels. */
const HEADINGS = `
Première Nuit (initiation, 3 à 5) · Sombre réveil (initiation, 3 à 6) · Pleine Lune (initiation, 3 à 6) · Nuit solitaire (facile, 3 à 4)
Confusion (moyen, 3 à 9) · Bénéfice (moyen, 4 à 7) · Incertitudes (moyen, 4 à 10) · La nuit du Loup-Garou (moyen, 5 à 10)
Les sages (moyen, 5 à 10) · Mystérieux compagnons (moyen, 6 à 7) · Fête d’Halloween (moyen, 7 à 10) · Un terrible ennemi (difficile, 3 à 4)
Alliances fragiles (difficile, 3 à 7) · Ne te fie à personne ! (difficile, 3 à 7) · Métamorphoses maléfiques (difficile, 3 à 10) · Sociétés secrètes ! (difficile, 6 à 10)
Nuit tombante (initiation, 3 à 5) · Jour d’élection (moyen, 3 à 5) · Marquons-les (moyen, 6 à 10) · Échanges à gogo (moyen, 4 à 7)
Pour le Roi ! (difficile, 3 à 6) · Monstres en pagaille (difficile, 4 à 6) · Seul contre tous ? (difficile, 4 à 7) · Les parias (difficile, 6 à 10) · Revenants (difficile, 8 à 10)
Destins croisés (extrême, 4 à 8) · Lune de Sang (extrême, 5 à 8) · Du crépuscule jusqu’à l’aube (extrême, 6 à 10)
Dernier Combat (impossible, 8 à 10) · Bêtes traquées (extrême, 4 à 10)
Anarchie (difficile, 3 à 10)`.trim().split(/ · |\n/);
const inBox = (id) => BOX.filter((x) => x === id).length;
const monsters = (deck) => [...WOLF_IDS, ...VAMPIRE_IDS].reduce((sum, id) => sum + (deck[id] || 0), 0);

test('les 31 scénarios du livret y sont, avec une carte par joueur et trois au milieu', () => {
  assert.deepEqual(SCENARIOS.map(({ name, level, min, max }) => `${name.replace('\u00a0', ' ')} (${level.toLowerCase()}, ${min} à ${max})`), HEADINGS);
  assert.deepEqual(GROUPS.map((g) => g.scenarios.length), [16, 9, 5, 1]);
  assert.equal(Object.keys(SCENARIO_BY_ID).length, 31);
  for (const [s, n, deck] of DECKS) {
    const where = `${s.name}, ${n} joueurs`;
    assert.ok(n >= 3 && n <= 10, where);
    assert.equal(totalCards(deck), n + 3, where);
    for (const [id, count] of Object.entries(deck)) {
      assert.ok(ROLE_BY_ID[id], `${where} : ${id}`);
      assert.ok(count <= ROLE_BY_ID[id].max && count <= inBox(id), `${where} : ${count} ${id}, la boîte n’en a pas tant`);
    }
  }
});

test('les symboles du livret : marques et artefacts à préparer', () => {
  const marks = ['fete-d-halloween', 'alliances-fragiles', 'societes-secretes', ...GROUPS[1].scenarios.map((s) => s.id), ...GROUPS[2].scenarios.map((s) => s.id)];
  const artifacts = { confusion: 3, 'nuit-du-loup-garou': 5, 'alliances-fragiles': 3, 'metamorphoses-malefiques': 8, 'echanges-a-gogo': 5, 'du-crepuscule-jusqu-a-l-aube': 8 };
  for (const [s, n, deck] of DECKS) {
    assert.equal(MARK_ROLE_IDS.some((id) => deck[id]), marks.includes(s.id), `marques de ${s.name}, ${n} joueurs`);
    assert.equal(!!deck.conservateur, n >= (artifacts[s.id] ?? 99), `artefacts de ${s.name}, ${n} joueurs`);
  }
});

test('chaque scénario oppose les camps de son chapitre', () => {
  const camps = { wolves: [true, false], vampires: [false, true], solo: [true, true] };
  for (const { team, scenarios } of GROUPS.slice(0, 3)) {
    for (const [s, n, deck] of DECKS.filter(([s]) => scenarios.includes(s))) {
      assert.deepEqual([WOLF_IDS, VAMPIRE_IDS].map((ids) => ids.some((id) => deck[id])), camps[team], `${s.name}, ${n} joueurs`);
      assert.ok(!deck.francmacon || deck.francmacon === 2, s.name);
    }
  }
});

test('hors de ses limites, un scénario prend le nombre de joueurs le plus proche', () => {
  assert.deepEqual(deckOf('benefice', 1), deckOf('benefice', 4));
  assert.deepEqual(deckOf('benefice', 10), deckOf('benefice', 7));
  const deck = deckOf('benefice', 4);
  deck.voyante = 5;
  assert.equal(deckOf('benefice', 4).voyante, 1, 'le livret ne change pas');
  assert.equal(rangeOf(SCENARIO_BY_ID.benefice), '4 à 7 joueurs');
  assert.equal(rangeOf(SCENARIO_BY_ID['mysterieux-compagnons']), '6 ou 7 joueurs');
  assert.equal(cardsOf(deckOf('nuit-solitaire', 4)), 'Loup-Garou, Voyante, Voleur, Gremlin, Villageois\u00a0×2, La Chose');
});

test('Anarchie : un tirage dans toute la boîte, avec trois monstres au maximum', () => {
  const seen = new Set();
  for (let seed = 1; seed <= 400; seed++) {
    const rng = seeded(seed);
    const n = 3 + (seed % 8);
    const deck = deckOf('anarchie', n, {}, rng);
    const where = `tirage ${seed}`;
    assert.equal(totalCards(deck), n + 3, where);
    assert.ok(monsters(deck) <= 3, where);
    for (const [id, count] of Object.entries(deck)) { assert.ok(count <= inBox(id), where); seen.add(id); }
    // Un joueur arrive, puis s'en va : le tirage reste, à une carte près.
    const more = deckOf('anarchie', n + 1, deck, rng);
    assert.equal(totalCards(more), Math.min(10, n + 1) + 3, where);
    assert.ok(Object.entries(deck).every(([id, count]) => more[id] >= count), where);
    assert.ok(monsters(more) <= 3, where);
    const less = deckOf('anarchie', n, more, rng);
    assert.equal(totalCards(less), n + 3, where);
    assert.ok(Object.entries(less).every(([id, count]) => more[id] >= count), where);
    assert.deepEqual(deckOf('anarchie', n, deck, rng), deck, 'rien ne change tant que personne ne bouge');
  }
  assert.equal(seen.size, new Set(BOX).size, 'toutes les cartes peuvent sortir');
});

test('l’écran de choix montre les 31 scénarios, et les cartes de ceux qui conviennent', () => {
  for (let n = 3; n <= 10; n++) {
    const text = scenarioChoice(n, 'pleine-lune');
    const items = text.match(/<li class="pick.*?<\/li>/gs);
    assert.deepEqual(items.map((x) => x.match(/data-id="([^"]+)"/)[1]).sort(), SCENARIOS.map((s) => s.id).sort());
    const open = items.filter((x) => x.match(/<small/g).length === 2);
    assert.equal(open.length, SCENARIOS.filter((s) => n >= s.min && n <= s.max).length);
    assert.ok(text.includes(`${open.length} scénarios se jouent à ${n}.`));
    assert.equal(text.match(/class="pick [^"]*on"/g).length, 1, 'un seul est choisi');
    assert.match(text, new RegExp(`data-n="${n}" aria-pressed="true"`));
    assert.doesNotMatch(text, /undefined|null|NaN|\[object/);
  }
  assert.match(scenarioChoice(8), /Métamorphoses maléfiques<\/b><small[^>]*>Difficile · 3 à 10 joueurs · artefacts</);
  assert.match(scenarioChoice(7), /Métamorphoses maléfiques<\/b><small[^>]*>Difficile · 3 à 10 joueurs</);
});

test('chaque paquet du livret se joue jusqu’au dénouement', () => {
  DECKS.forEach(([s, n, deck], i) => {
    const { g } = new Party({ n, deck, people: Array.from({ length: n }, (_, x) => x), seed: i + 1 }).to('end');
    assert.ok(g.result.winners.length, `${s.name}, ${n} joueurs`);
    assert.equal(g.cards.length, n + 3 + (deck.loupalpha ? 1 : 0));
  });
});

// ---------- au salon ----------
/** Les n premiers inscrits : Ana, qui crée la partie, puis les autres dans l'ordre d'arrivée. */
const seats = (n) => Object.fromEntries(Object.entries({ ...SEATS, dan: { name: 'Dan', at: 4 }, eve: { name: 'Ève', at: 5 } }).slice(0, n));

test('au salon, le paquet d’un scénario suit les arrivées et les départs', async (t) => {
  const net = fakeNet();
  const host = await lead(net, seats(1));
  t.after(() => host.stop());
  host.play('nuit-solitaire'); // 3 ou 4 joueurs
  assert.equal(net.pub.scenario, 'nuit-solitaire');
  assert.deepEqual(net.pub.deck, deckOf('nuit-solitaire', 3), 'les cartes sont déjà là pour le plus petit nombre de joueurs');
  assert.equal(host.blocker, '« Nuit solitaire » se joue à partir de 3 joueurs.');
  await host.launch();
  assert.equal(host.g, null);

  host.seat(seats(3));
  assert.equal(host.blocker, null);
  assert.equal(host.missing, 0);
  host.addBot(); // un joueur simulé compte comme les autres
  assert.deepEqual(net.pub.deck, deckOf('nuit-solitaire', 4));
  assert.equal(host.blocker, null);
  host.seat(seats(4));
  assert.equal(host.blocker, '« Nuit solitaire » se joue à 4 joueurs au maximum.');
  await host.launch();
  assert.equal(host.g, null);
  await host.kick(host.players.find((p) => p.bot).id);
  assert.equal(host.blocker, null);
  host.seat(seats(3));
  assert.deepEqual(net.pub.deck, deckOf('nuit-solitaire', 3));
  await host.launch();
  assert.deepEqual(host.g.deck, deckOf('nuit-solitaire', 3));
});

test('changer une carte quitte le scénario, sans toucher aux autres cartes', async (t) => {
  const net = fakeNet();
  const host = await lead(net);
  t.after(() => host.stop());
  host.play('premiere-nuit');
  host.card('voyante', -1);
  const { voyante, ...rest } = deckOf('premiere-nuit', 3);
  assert.equal(voyante, 1);
  assert.equal(net.pub.scenario, null);
  assert.deepEqual(net.pub.deck, rest);
  host.seat(seats(4));
  assert.deepEqual(net.pub.deck, rest, 'le créateur compose de nouveau son paquet lui-même');
  assert.equal(host.missing, 2);
  for (const id of ['scenario-perdu', 'constructor', undefined]) host.play(id);
  assert.equal(net.pub.scenario, null);
});

test('un scénario survit à une coupure et à la manche, qu’il ne peut pas changer en cours de route', async (t) => {
  const net = fakeNet();
  const first = await lead(net);
  first.play('confusion');
  first.stop();

  const again = fakeNet(net.db.secret);
  const host = await lead(again, null);
  t.after(() => host.stop());
  host.seat(seats(4));
  assert.equal(again.pub.scenario, 'confusion');
  assert.deepEqual(again.pub.deck, deckOf('confusion', 4));
  await host.launch();
  host.play('pleine-lune');
  assert.deepEqual(host.g.deck, deckOf('confusion', 4));
  host.seat(seats(3)); // Dan s'en va pendant la manche
  assert.deepEqual(host.g.deck, deckOf('confusion', 4));
  until(host, 'end');
  await host.lobby();
  assert.equal(again.pub.scenario, 'confusion');
  assert.deepEqual(again.pub.deck, deckOf('confusion', 3), 'le paquet de la manche suivante compte ceux qui restent');
  assert.equal(host.blocker, null);
});

test('Anarchie au salon : une carte de plus par arrivée, et un nouveau tirage à chaque manche', async (t) => {
  const net = fakeNet();
  const host = await lead(net);
  t.after(() => host.stop());
  const draws = new Set();
  const note = () => draws.add(JSON.stringify(net.pub.deck));
  for (let i = 0; i < 5; i++) { host.play('anarchie'); note(); }
  assert.ok(draws.size > 1, 'choisir de nouveau l’Anarchie refait le tirage');
  const before = net.pub.deck;
  host.seat(seats(4));
  assert.equal(totalCards(net.pub.deck), 7);
  assert.ok(Object.entries(before).every(([id, n]) => net.pub.deck[id] >= n));
  draws.clear();
  for (let i = 0; i < 5; i++) {
    await host.launch();
    until(host, 'end');
    await host.lobby();
    assert.equal(host.blocker, null);
    note();
  }
  assert.ok(draws.size > 1, 'chaque manche a son tirage');
});

test('une partie créée avant l’arrivée des scénarios reprend telle quelle', async (t) => {
  const net = fakeNet();
  const first = await lead(net);
  first.card('voyante', 1);
  first.stop();
  const secret = JSON.parse(net.db.secret);
  delete secret.room.scenario;
  const again = fakeNet(JSON.stringify(secret));
  const host = await lead(again, null);
  t.after(() => host.stop());
  host.seat(SEATS);
  assert.deepEqual(again.pub.deck, { voyante: 1 });
  assert.equal(host.scenario, undefined);
  assert.equal(host.missing, 5);
});
