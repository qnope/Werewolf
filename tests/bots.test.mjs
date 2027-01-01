// Les joueurs simulés : leur mémoire, leur honnêteté, leurs phrases, leur vote, et leur place au salon.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ROLES, ROLE_BY_ID, WOLF_IDS, VAMPIRE_IDS } from '../js/data.js';
import { newGame, advance, act, callVote, publicView, privateView, readyKey, shuffle } from '../js/online/engine.js';
import { ARTIFACTS } from '../js/online/actions.js';
import { newChat, SAY_MAX } from '../js/online/chatlog.js';
import { playBots, nextBot, newBot } from '../js/online/bots.js';
import { think, campOf } from '../js/online/mind.js';
import { fakeNet, lead, until, seeded, SEATS } from './outils.mjs';

const NAMES = ['Anne-Charlotte 12', 'Bob', 'Éléonore', 'Dan', 'Maximilien-Hugo 2', 'Fred', 'Gus', 'Hana', 'Ivo', 'Jade'];
const SMALL = { loupgarou: 2, voyante: 1, voleur: 1, gremlin: 1, insomniaque: 1, villageois: 2 };

/** Un paquet au hasard, pour n joueurs. */
function anyDeck(n, rng) {
  const deck = {};
  for (let missing = n + 3; missing;) {
    const { id, max } = ROLES[Math.floor(rng() * ROLES.length)];
    if ((deck[id] || 0) < max) { deck[id] = (deck[id] || 0) + 1; missing--; }
  }
  return deck;
}

/** Une table où les sièges de `people` sont de vrais joueurs, qui agissent au hasard, et les autres des joueurs simulés. */
class Party {
  constructor({ n = 5, deck, people = [], seed, settings }) {
    this.rng = seeded(seed);
    this.now = 1000;
    this.room = { round: 1, chat: newChat() };
    const players = NAMES.slice(0, n).map((name, i) => ({ id: `u${i}`, name, bot: !people.includes(i) }));
    this.g = newGame({ round: 1, players, deck: deck || anyDeck(n, this.rng), settings }, this.now, this.rng);
    this.react();
  }

  get bots() { return this.g.players.flatMap((p, s) => (p.bot ? [s] : [])); }

  react() {
    const { g, rng } = this;
    playBots(this.room, g, this.now, rng);
    g.players.forEach(({ bot }, s) => {
      if (!bot && g.phase === 'cards') act(g, s, { type: 'ready', key: readyKey(g) }, this.now, rng);
      for (let p; !bot && (p = g.priv[s].prompt) && !p.picked;) {
        const mode = p.modes[Math.floor(rng() * p.modes.length)];
        act(g, s, { type: 'pick', key: p.key, mode: mode.id, targets: shuffle([...mode.from], rng).slice(0, mode.n) }, this.now, rng);
      }
    });
  }

  /** Un battement de l'horloge du créateur : un joueur simulé parle ou vote, ou l'histoire avance. */
  tick() {
    const { g } = this;
    this.now = Math.max(this.now, Math.min(g.clock.end, nextBot(g)));
    playBots(this.room, g, this.now, this.rng);
    if (this.now >= g.clock.end) advance(g, this.now, this.rng);
    this.react();
  }

  to(phase) {
    for (let i = 0; this.g.phase !== phase; i++) {
      assert.ok(i < 999, `phase jamais atteinte : ${phase}`);
      this.tick();
    }
    return this;
  }
}

// ---------- la nuit ----------
test('leurs souvenirs, mis bout à bout, racontent exactement la nuit', () => {
  for (let seed = 1; seed <= 400; seed++) {
    const { g } = new Party({ n: 3 + (seed % 8), seed }).to('day');
    const n = g.players.length;
    const when = (f) => g.steps.findIndex((s) => s.id === f.step);
    const facts = g.players.flatMap((_, s) => [...g.bots.facts[s], ...(g.role[s] === 'renfield' ? [{ step: 'renfield', k: 'gave', seat: s, mark: 'chauvesouris' }] : [])]);
    const row = [...g.first];
    const mid = g.cards.slice(n).map((c) => c.role);
    const marks = Array(n).fill('clarte');
    const swap = (a, i, b, j) => { [a[i], b[j]] = [b[j], a[i]]; };
    for (const f of facts.sort((a, b) => when(a) - when(b))) {
      const at = `partie ${seed}, ${JSON.stringify(f)}`;
      if (f.k === 'seat') assert.equal(row[f.seat], f.role, at);
      else if (f.k === 'center') assert.equal(mid[f.c], f.role, at);
      else if (f.k === 'swap') swap(row, f.a, row, f.b);
      else if (f.k === 'give') swap(row, f.seat, mid, f.c);
      else if (f.k === 'marks') swap(marks, f.a, marks, f.b);
      else if (f.k === 'gave') marks[f.seat] = f.mark;
      else if (f.k === 'mark') assert.equal(marks[f.seat], f.mark, at);
      else if (f.tag === 'Loup-Garou' || f.tag === 'Loup rêveur') assert.ok(WOLF_IDS.includes(g.role[f.seat]), at);
      else if (f.tag === 'Vampire') assert.ok(VAMPIRE_IDS.includes(g.role[f.seat]), at);
      else if (f.tag === 'La Chose') assert.equal(g.role[f.seat], 'chose', at);
    }
    assert.deepEqual(row, g.at.map((card) => g.cards[card].role), `partie ${seed}`);
    if (g.marks) assert.deepEqual(marks, g.marks, `partie ${seed}`);
  }
});

test('un choix de groupe fait par un vrai joueur n’est pas remplacé', () => {
  const deck = { vampire: 2, villageois: 3, chasseur: 1, tanneur: 1, voyante: 1 };
  for (let seed = 1, seen = 0; seen < 10; seed++) {
    const { g, room, rng } = new Party({ n: 5, deck, people: [0], seed });
    if (g.first[0] !== 'vampire' || !g.first.slice(1).includes('vampire')) continue;
    seen++;
    while (g.step !== 'vampires') { advance(g, g.clock.end, rng); playBots(room, g, g.clock.from, rng); }
    const { key, modes: [{ from }], picked } = g.priv[0].prompt;
    assert.ok(picked, 'son complice simulé a proposé quelqu’un');
    const other = from.find((s) => s !== picked.targets[0]);
    assert.ok(act(g, 0, { type: 'pick', key, mode: 'seat', targets: [other] }, g.clock.from, rng));
    playBots(room, g, g.clock.from, rng);
    assert.deepEqual(g.priv[0].prompt.picked.targets, [other]);
    const mate = g.first.lastIndexOf('vampire');
    assert.deepEqual(g.bots.facts[mate].filter((f) => f.k === 'gave').map((f) => f.seat), [other], 'et il s’en souvient');
  }
});

// ---------- le jour ----------
test('ils ne trichent pas : ce que leur écran ne montre pas ne change ni leurs paroles ni leur vote', () => {
  const decide = (g, s) => {
    const room = { round: 1, chat: newChat() };
    const rng = seeded(7);
    for (let turn = 0; turn < 2; turn++) {
      Object.assign(g.bots, { queue: [s], replies: [], at: g.clock.from, pace: 1 });
      playBots(room, g, g.clock.from, rng);
    }
    callVote(g, g.clock.from);
    g.bots.votes = { [s]: 0 };
    playBots(room, g, g.clock.from, rng);
    return [room.chat.list.map((m) => m.text), g.votes[s]];
  };
  let spoken = 0;
  for (let seed = 1; seed <= 80; seed++) {
    const n = 3 + (seed % 8);
    const { g, room, rng, now } = new Party({ n, people: [1], seed }).to('day');
    const s = seed % n === 1 ? 0 : seed % n;
    // Tous les autres parlent d'abord.
    Object.assign(g.bots, { queue: g.players.flatMap((p, x) => (p.bot && x !== s ? [x] : [])), replies: [], at: now });
    while (g.bots.at != null) playBots(room, g, g.bots.at, rng);
    // Puis on brouille tout ce que s ne voit pas : les cartes, les marques, les artefacts, la mémoire des autres.
    const h = structuredClone(g);
    const any = () => ROLES[Math.floor(rng() * ROLES.length)].id;
    h.cards.forEach((card, i) => { if (!g.players.some((_, x) => g.shown[x] && g.at[x] === i)) Object.assign(card, { role: any(), copied: null, turned: null }); });
    h.players.forEach((_, x) => {
      h.stirred[x] = !h.stirred[x];
      h.fear[x] = !h.fear[x];
      if (h.marks) h.marks[x] = 'assassin';
      if (h.art[x] && x !== s) h.art[x] = Object.keys(ARTIFACTS)[Math.floor(rng() * 6)];
      if (x === s) return;
      h.first[x] = any();
      h.role[x] = any();
      Object.assign(h.priv[x], { mark: null, art: null, log: [] });
      if (h.bots.facts[x]) h.bots.facts[x] = [];
    });
    h.story = [];
    assert.deepEqual(publicView(h), publicView(g));
    assert.deepEqual(privateView(h, s), privateView(g, s));
    const choice = decide(g, s);
    assert.deepEqual(decide(h, s), choice, `partie ${seed}`);
    assert.ok(choice[1] != null && choice[1] !== s);
    spoken += choice[0].length;
  }
  assert.ok(spoken > 80);
});

test('leurs phrases tiennent dans un message et disent tout ce que les autres en retiennent', () => {
  const lines = new Set();
  for (let seed = 1; seed <= 500; seed++) {
    const party = new Party({ n: 3 + (seed % 7), people: seed % 3 ? [2] : [], seed, settings: { talk: 2 } }).to('day');
    const { g, room } = party;
    if (seed % 8) g.bots.queue.splice(party.bots.length); // le plus souvent, on s'arrête aux annonces : c'est le vote qui prend du temps
    for (let known = []; g.phase === 'day';) {
      party.tick();
      for (const claim of g.bots.claims.filter((c) => !known.includes(c))) {
        const { text, by } = room.chat.list.at(-1);
        const where = `partie ${seed} : ${text} ${JSON.stringify(claim)}`;
        assert.equal(by, g.players[claim.seat].id);
        if (claim.role) assert.ok(text.includes(ROLE_BY_ID[claim.role].name), where);
        for (const f of claim.facts) {
          if (f.role) assert.ok(text.includes(ROLE_BY_ID[f.role].name) || publicView(g).shown[f.seat] === f.role, where); // ou la carte est retournée devant tous
          for (const s of [f.seat, f.a, f.b]) {
            if (s != null && s !== claim.seat && !/\d pouces/.test(text)) assert.ok(text.includes(g.players[s].name), where);
          }
        }
        if (claim.role === g.first[claim.seat]) continue;
        // Même un mensonge tient debout : jamais plus de cartes que le paquet n'en compte.
        const cards = [claim.role, ...claim.facts.filter((f) => f.k === 'center' || (f.k === 'seat' && f.seat !== claim.seat)).map((f) => f.role)].filter(Boolean);
        for (const id of cards) assert.ok(cards.filter((x) => x === id).length <= (g.deck[id] || 0) + (id === 'loupgarou' && g.deck.loupalpha ? 1 : 0), where);
      }
      known = [...g.bots.claims];
    }
    for (const { text } of room.chat.list) {
      assert.ok(text.length <= SAY_MAX, text);
      assert.doesNotMatch(text, /undefined|null|NaN|object| {2}| [.,]|\(\)|\b(de|que) [aeiouéèêAEIOUÉ]/);
      lines.add(text);
    }
    // Chacun a dit sa carte une fois, sauf sous le Masque du Silence.
    assert.deepEqual(g.bots.claims.map((c) => c.seat).sort(), party.bots.filter((s) => g.art[s] !== 'silence').sort(), `partie ${seed}`);
  }
  assert.ok(lines.size > 800, `${lines.size} phrases différentes`);
});

test('ils votent tous à temps, et la conversation se cale sur la durée de la discussion', () => {
  for (const talk of [1, 5]) {
    const party = new Party({ n: 10, people: [3], seed: 12, settings: { talk } }).to('day');
    const { g, room } = party;
    const { from, until: end } = g.clock;
    const times = [];
    while (g.phase === 'day') {
      const count = room.chat.list.length;
      party.tick();
      if (room.chat.list.length > count) times.push((party.now - from) / 1000);
    }
    assert.ok(times.length >= 9 && times[0] > 0.5 && times.at(-1) < (end - from) / 1000, times.join());
    times.slice(1).forEach((t, i) => assert.ok(t - times[i] > (talk === 1 ? 0.8 : 2.2), `le temps de lire : ${times}`));
    party.to('end');
    for (const s of party.bots) {
      assert.ok(g.votes[s] != null);
      assert.ok(g.priv[s].log.every((l) => !l.text.startsWith('Temps écoulé')));
    }
  }
});

test('ils croient qui dit vrai : une Voyante crédible démasque un Loup-Garou', () => {
  const pub = { deck: SMALL, players: NAMES.slice(0, 5).map((name) => ({ name })), arts: [], shown: {}, steps: ['loups', 'voyante', 'voleur', 'gremlin', 'insomniaque'].map((id) => ({ id })) };
  const claim = (seat, role, ...facts) => ({ seat, role, facts: facts.map((f) => ({ step: role, ...f })) });
  const claims = [claim(1, 'voyante', { k: 'seat', seat: 2, role: 'loupgarou' }), claim(2, 'villageois'), claim(3, 'insomniaque', { k: 'seat', seat: 3, role: 'insomniaque' })];
  const { camps, monster } = think({ pub, me: 0, card: 'villageois', art: null, facts: [], claims }, seeded(3));
  assert.ok(monster[2] > 0.7 && monster[1] < 0.3 && monster[3] < 0.3, monster.join());
  assert.equal(camps[0].village, 1);
  for (const c of camps) assert.ok(Math.abs(Object.values(c).reduce((a, b) => a + b) - 1) < 1e-9);
  // L'échange du Voleur déplace le soupçon avec la carte.
  const moved = think({ pub, me: 0, card: 'villageois', art: null, facts: [], claims: [...claims, claim(4, 'voleur', { k: 'swap', a: 4, b: 2 })] }, seeded(3));
  assert.ok(moved.monster[4] > moved.monster[2], moved.monster.join());
});

test('ils jouent bien, sans s’acharner sur un vrai joueur', () => {
  const count = { games: 0, village: 0, real: [0, 0], bot: [0, 0] };
  for (let seed = 1; seed <= 80; seed++) {
    const { g } = new Party({ n: 5, deck: SMALL, people: [seed % 5], seed }).to('end');
    count.games++;
    if (g.result.winners.includes('village')) count.village++;
    g.result.players.forEach(({ team }, s) => {
      if (team !== 'village') return;
      const row = g.players[s].bot ? count.bot : count.real;
      row[0]++;
      if (g.result.deaths.some((d) => d.seat === s)) row[1]++;
    });
  }
  const rate = ([all, dead]) => dead / all;
  assert.ok(count.village > count.games * 0.35 && count.village < count.games * 0.75, JSON.stringify(count));
  assert.ok(rate(count.real) < rate(count.bot) + 0.1, `innocents éliminés : ${JSON.stringify(count)}`);
});

// ---------- au salon ----------
const DECK = ['loupgarou', 'loupgarou', 'voyante', 'voleur', 'gremlin', 'insomniaque', 'villageois', 'chasseur'];
const compose = (host, deck = DECK) => deck.forEach((id) => host.card(id, 1));
/** Laisse les joueurs simulés faire tout ce qu'ils ont prévu dans la phase en cours. */
function listen(host) {
  for (const { phase } = host.g; host.g.phase === phase && nextBot(host.g) < host.g.clock.end;) {
    host.net.clock = Math.max(host.net.clock, nextBot(host.g));
    host._tick();
  }
}

test('on peut jouer seul avec eux, du salon à la manche suivante', async (t) => {
  const net = fakeNet();
  const host = await lead(net, { ana: SEATS.ana });
  t.after(() => host.stop());
  for (let i = 0; i < 4; i++) host.addBot();
  compose(host);
  assert.equal(host.blocker, null);
  assert.deepEqual(net.pub.players.map((p) => !!p.bot), [false, true, true, true, true]);
  await host.launch();
  assert.deepEqual(net.pub.ready, [1, 2, 3, 4], 'ils n’attendent que moi');
  until(host, 'day');
  listen(host);
  const speakers = new Set(net.pub.chat.map((m) => m.by));
  assert.equal(speakers.size, host.g.players.filter((p, s) => p.bot && host.g.art[s] !== 'silence').length);
  host.vote();
  listen(host);
  assert.deepEqual(net.pub.voted, [1, 2, 3, 4]);
  // Rien de leur mémoire ne sort de chez le créateur.
  assert.ok(!('bots' in net.pub) && !net.db.public.includes('facts') && !net.db['private/ana'].includes('facts'));
  assert.deepEqual(Object.keys(net.db).filter((path) => path.startsWith('private/')), ['private/ana']);
  until(host, 'end');
  await host.lobby();
  assert.equal(net.pub.players.length, 5, 'ils restent pour la manche suivante');
  assert.equal(host.blocker, null);
});

test('un vrai joueur a toujours la priorité sur un joueur simulé', async (t) => {
  const arrivals = [];
  const host = await lead(fakeNet(), { ana: SEATS.ana }, { arrival: (p) => arrivals.push(p) });
  t.after(() => host.stop());
  for (let i = 0; i < 12; i++) host.addBot();
  assert.equal(host.players.length, 10);
  assert.equal(new Set(host.players.map((p) => p.name)).size, 10);
  assert.deepEqual(arrivals, [], 'leur arrivée ne sonne pas');
  const [, kept, ...others] = host.players;
  const last = others.at(-1);
  // Bob prend la dernière place, et porte le prénom d'un joueur simulé, qui en change.
  host.seat({ ana: SEATS.ana, bob: { name: kept.name, at: 9e9 } });
  assert.equal(host.players.length, 10);
  assert.deepEqual(arrivals, [{ id: 'bob', name: kept.name, instead: last.name }]);
  assert.ok(!host.players.some((p) => p.id === last.id));
  assert.equal(host.players.at(-1).id, 'bob');
  assert.equal(new Set(host.players.map((p) => p.name)).size, 10);
  await host.kick(kept.id);
  assert.equal(host.players.length, 9);
  assert.ok(!host.players.some((p) => p.id === kept.id));
});

test('le créateur recharge sa page : ils reprennent leur conversation où elle en était', async (t) => {
  const net = fakeNet();
  const first = await lead(net, { ana: SEATS.ana });
  for (let i = 0; i < 4; i++) first.addBot();
  compose(first);
  await first.launch();
  until(first, 'day');
  net.clock = nextBot(first.g);
  first._tick();
  net.clock = nextBot(first.g);
  first._tick();
  first.stop();
  const before = net.said;
  assert.equal(before.length, 2);

  const again = fakeNet(net.db.secret);
  again.clock = net.clock;
  const host = await lead(again, null);
  t.after(() => host.stop());
  host.seat({ ana: SEATS.ana });
  assert.equal(host.players.length, 5);
  listen(host);
  assert.deepEqual(again.said.slice(0, 2), before);
  assert.equal(new Set(host.g.bots.claims.map((c) => c.seat)).size, 4);
  until(host, 'end');
  assert.ok(host.g.votes.slice(1).every((v) => v != null));
});

test('le téléphone du créateur sort de veille pendant le vote : aucun joueur simulé ne manque à l’appel', async (t) => {
  const net = fakeNet();
  const host = await lead(net, { ana: SEATS.ana });
  t.after(() => host.stop());
  for (let i = 0; i < 4; i++) host.addBot();
  compose(host);
  await host.launch();
  until(host, 'vote');
  net.clock = host.g.clock.end + 60000;
  host._tick();
  assert.equal(host.g.phase, 'vote', 'on laisse une chance aux gestes en attente');
  host._tick();
  assert.equal(host.g.phase, 'end');
  assert.ok(host.g.votes.slice(1).every((v) => v != null));
});

test('leurs prénoms sont uniques, et ne suffisent pas à désigner un monstre', () => {
  const table = [];
  for (let i = 0; i < 9; i++) table.push(newBot(table, seeded(i)));
  assert.equal(new Set(table.map((p) => p.name)).size, 9);
  assert.equal(new Set(table.map((p) => p.id)).size, 9);
  assert.equal(campOf('renfield'), 'vampires');
  assert.equal(campOf('copycat'), 'village');
});
