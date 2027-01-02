// Les phrases à trous du chat : ce qu'elles disent, ce qu'on y trouve déjà écrit, et ce qu'en font les joueurs simulés.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MARKS, ROLES, ROLE_BY_ID } from '../js/data.js';
import { callVote, privateView, publicView } from '../js/online/engine.js';
import { SAY_MAX } from '../js/online/chatlog.js';
import { stepOf, think } from '../js/online/mind.js';
import { sideOf } from '../js/online/claims.js';
import { hints, nextBot } from '../js/online/bots.js';
import { change, kinds, parts, read } from '../js/online/phrases.js';
import { Chat } from '../js/online/chat.js';
import { fakeNet, lead, until, seeded, complete, anything, Party, SEATS } from './outils.mjs';

const SMALL = { loupgarou: 2, voyante: 1, voleur: 1, gremlin: 1, insomniaque: 1, villageois: 2 };
const any = (list, rng) => list[Math.floor(rng() * list.length)];
const trouble = /undefined|null|NaN|object|…|[{}]| {2}| [.,]|\(\)|\b(de|que) [aeiouéèêAEIOUÉÈ]/;

/** Un fait, sans la place de la carte du milieu : on la tait dans les phrases. */
const plain = ({ step, k, seat, a, b, role, mark, tag }) => [step, k, seat, a, b, role, mark, tag].join(' ');

// ---------- le texte ----------
const TABLE = {
  deck: Object.fromEntries(ROLES.map((r) => [r.id, r.max])), marks: true, arts: [0, 2], shown: { 3: 'voyante' },
  players: ['Ana', 'Anne-Charlotte 1', 'Éléonore', 'Dan', 'Maximilien-Hugo'].map((name) => ({ name })),
};

test('pour chaque rôle, la phrase se lit bien et dit tout ce que les joueurs simulés en retiennent', () => {
  const rng = seeded(1);
  const names = TABLE.players.map((p) => p.name);
  const told = new Set();
  for (const start of ROLES.filter((r) => r.id !== 'copycat').flatMap((r) => [{ role: r.id }, { role: 'copycat', copy: r.id }])) {
    const blank = Object.entries(start).reduce((phrase, [at, id]) => change(phrase, at, id, TABLE, 0), { k: 'carte' });
    const night = parts(blank, TABLE, 0).find((bit) => bit.at === 'v');
    for (const [v, summary] of night.options) {
      told.add(`${start.copy || start.role} ${v}`);
      for (let i = 0; i < 5; i++) {
        const phrase = complete(change(blank, 'v', v, TABLE, 0), TABLE, 0, rng);
        const { text, claim } = read(phrase, TABLE, 0);
        const where = `${text} ${JSON.stringify(claim)}`;
        assert.match(text, /^Je suis .+( et |, mais ).+\.$/, where);
        assert.doesNotMatch(text, trouble, where);
        assert.ok(text.includes(summary.split(/ de …|…/)[0]), `${summary} : ${text}`);
        assert.ok(JSON.stringify([1798834475507, phrase]).length <= 190, where);
        assert.ok(text.includes(ROLE_BY_ID[claim.role].name), where);
        for (const f of claim.facts) {
          assert.ok(!f.role || text.includes(ROLE_BY_ID[f.role].name) || TABLE.shown[f.seat] === f.role, where);
          assert.ok(!f.mark || /purifié|ma cible/.test(text) || text.includes(MARKS[f.mark].name.replace(/^Marques? /, '')), where);
          for (const s of [f.seat, f.a, f.b]) assert.ok(!s || text.includes(names[s]), where);
        }
      }
    }
  }
  assert.ok(told.size > 70, `${told.size} versions`);
  for (const [k] of kinds(TABLE, 0).filter(([kind]) => kind !== 'carte')) assert.doesNotMatch(read(complete({ k }, TABLE, 0, rng), TABLE, 0).text, trouble);
});

test('une phrase venue du réseau est vérifiée de près', () => {
  const pub = { deck: SMALL, marks: false, arts: [], shown: {}, players: ['Ana', 'Bob', 'Cléo', 'Dan', 'Éva'].map((name) => ({ name })) };
  const seen = (...x) => ({ k: 'carte', role: 'voyante', v: 0, x });
  assert.equal(read(seen(1, 'loupgarou'), pub, 0).text, 'Je suis la Voyante et j’ai regardé la carte de Bob : c’est un Loup-Garou.');
  for (const bad of [
    null, 5, 'vote', [], {}, { k: 'constructor' }, { k: ['vote'] }, { k: 'vote' }, { k: 'vote', x: 'abc' }, { k: 'vote', x: [0] }, { k: 'vote', x: [5] }, { k: 'vote', x: ['1'] },
    { k: 'vote', x: [[1]] }, { k: 'vote', x: { 0: 1 } }, { k: 'carte' }, { k: 'carte', role: '__proto__', v: 0, x: [] }, { k: 'carte', role: 'tanneur', v: 0, x: [] },
    { k: 'carte', role: 'voyante' }, { k: 'carte', role: 'voyante', v: '0', x: [1, 'loupgarou'] }, { k: 'carte', role: 'voyante', v: 99, x: [] }, { k: 'carte', role: 'voyante', v: -1, x: [] },
    seen(0, 'loupgarou'), seen(1), seen(1, 'tanneur'), seen(1, 'voyante'), seen('loupgarou', 1), { ...seen(), v: 1, x: ['voleur', 'voleur'] }, // un seul Voleur dans le paquet
    { k: 'carte', role: 'gremlin', v: 0, x: [1, 1] }, { k: 'carte', role: 'gremlin', v: 1, x: [1, 2] }, { k: 'carte', role: 'loupgarou', v: 1, x: [['a', 0, 9]] },
    { k: 'carte', role: 'loupgarou', v: 3, x: [] }, { k: 'marque', x: ['peste'] }, { k: 'chose', x: [1] },
  ]) assert.equal(read(bad, pub, 0), null, JSON.stringify(bad));
  assert.deepEqual(read({ k: 'carte', role: 'loupgarou', v: 1, x: [[2, 2, 9, 1]], extra: 1 }, pub, 0).claim.facts.map((f) => f.seat), [1, 2]);
  const party = new Party({ n: 5, deck: SMALL, people: [0], seed: 3 });
  for (const phase of ['cards', 'night']) assert.ok(!party.to(phase).say(0, { k: 'vote', x: [1] }), phase);
  assert.ok(!party.to('day').say(0, { k: 'vote', x: [0] }));
  assert.deepEqual([party.room.chat.list, party.g.bots.calls], [[], []]);
});

// ---------- la vérité, déjà écrite ----------
test('qui joue avec le Village trouve sa nuit déjà écrite, telle qu’elle s’est passée', () => {
  const roles = new Set();
  for (let seed = 1; seed <= 400; seed++) {
    const n = 3 + (seed % 8);
    const { g } = new Party({ n, people: Array.from({ length: n - 1 }, (_, i) => i + 1), lazy: seed % 2 ? 0.25 : 0, seed }).to('day');
    const pub = publicView(g);
    for (let s = 1; s < n; s++) {
      const { carte, marque, chose } = hints(g, s);
      const mine = { pub, me: s, ...privateView(g, s), facts: g.facts[s] };
      if (sideOf(mine) !== 'village') { assert.deepEqual([carte, marque, chose], [{ k: 'carte' }, undefined, undefined], 'un monstre invente la sienne'); continue; }
      const where = `partie ${seed}, siège ${s} : ${JSON.stringify(carte)} ${JSON.stringify(g.facts[s])}`;
      const { claim } = read(carte, pub, s);
      assert.equal(claim.role, g.first[s], where);
      const known = g.facts[s].map(plain);
      const said = claim.facts.map(plain);
      for (const f of said) assert.ok(known.includes(f), where);
      const turn = stepOf(g.role[s]);
      if (g.art[s] !== 'blason') for (const f of g.facts[s].filter((x) => x.step === turn && x.tag !== 'La Chose')) assert.ok(said.includes(plain(f)), where);
      for (const more of [marque, chose]) if (more && more.x[0] !== 'chauvesouris') for (const f of read(more, pub, s).facts) assert.ok(known.includes(plain(f)), where);
      roles.add(claim.role);
    }
  }
  assert.ok(roles.size >= 20, [...roles].join());
});

// ---------- la conversation ----------
const talk = (seed, settings) => new Party({ n: 5, deck: SMALL, people: [0], seed, settings }).to('day');

test('interrogé, accusé ou défendu, un joueur simulé répond tout de suite', () => {
  for (let seed = 1; seed <= 25; seed++) {
    const party = talk(seed);
    const { g } = party;
    const [me] = g.players;
    const claimed = (s) => g.bots.claims.find((c) => c.seat === s);
    // Avant les annonces : interrogé, il dit sa carte, et ne la redira pas de lui-même.
    assert.ok(party.say(0, { k: 'demande', x: [3] }));
    const before = party.now;
    party.tick();
    assert.ok(party.now - before >= 800, 'le temps de lire la question');
    assert.deepEqual(g.bots.claims.map((c) => c.seat), [3]);
    const first = claimed(3);
    party.listen();
    assert.ok(claimed(3) === first || claimed(3).role !== first.role, 'une seule annonce, sauf pour un aveu');
    assert.deepEqual(g.bots.claims.map((c) => c.seat).sort(), [1, 2, 3, 4]);
    // Ensuite, quand tout le monde se tait, il répond encore.
    assert.equal(nextBot(g), Infinity);
    const card = claimed(3).role;
    party.say(0, { k: 'demande', x: [3] });
    let [answer] = party.listen();
    assert.equal(answer.seat, 3);
    assert.ok(!card || answer.text.includes(ROLE_BY_ID[card].name), answer.text);
    party.say(0, { k: 'crois', x: [4] });
    [answer] = party.listen();
    assert.equal(answer.seat, 4);
    assert.ok(answer.text.includes(me.name), answer.text);
    party.say(0, { k: 'vote', x: [2] });
    const answers = party.listen();
    if (claimed(2).role) assert.equal(answers[0].seat, 2);
    assert.ok(answers.length >= (claimed(2).role ? 2 : 1), 'et un autre donne son avis');
    assert.deepEqual(g.bots.calls.filter((c) => c.by === 0).map((c) => [c.seat, !!c.back]), [[4, true], [2, false]]);
    // Changer de vote remplace le précédent ; accuser qui l'on défendait retire ce soutien.
    party.say(0, { k: 'vote', x: [4] });
    assert.deepEqual(g.bots.calls.filter((c) => c.by === 0).map((c) => [c.seat, !!c.back]), [[4, false]]);
  }
});

test('une annonce leur sert : on la croit ou non, on y réagit, et la dernière remplace les autres', () => {
  let replies = 0;
  for (let seed = 1; seed <= 25; seed++) {
    const party = talk(seed);
    const { g } = party;
    party.listen();
    assert.equal(g.bots.asked.filter((s) => s === 0).length, 1, 'on m’a demandé ma carte, une seule fois');
    const phrase = hints(g, 0).carte;
    party.say(0, phrase.role ? phrase : { k: 'carte', role: 'villageois', v: 0, x: [] });
    replies += party.listen().length;
    const own = () => g.bots.claims.filter((c) => c.seat === 0);
    assert.deepEqual(own().map((c) => [c.role, c.turns]), [[phrase.role || 'villageois', 0]]);
    party.say(0, { k: 'carte', role: 'insomniaque', v: 0, x: [] });
    party.listen();
    assert.deepEqual(own().map((c) => [c.role, c.turns]), [['insomniaque', phrase.role === 'insomniaque' ? 0 : 1]]);
    assert.deepEqual(own()[0].facts, [{ step: 'insomniaque', k: 'seat', seat: 0, role: 'insomniaque' }]);
  }
  assert.ok(replies >= 25, `${replies} réponses`);
});

test('celui dont on a donné ou échangé la carte réagit, et un Loup-Garou redevenu innocent avoue', () => {
  const deck = { loupgarou: 2, sorciere: 1, gremlin: 1, voyante: 1, chasseur: 1, villageois: 2 };
  const seen = { avoue: 0, doute: 0, averti: 0, autre: 0 };
  for (let seed = 1; seen.avoue + seen.doute < 12 || seen.averti < 4 || seen.autre < 10; seed++) {
    const party = new Party({ n: 5, deck, people: [0], seed }).to('day');
    const { g } = party;
    const moved = g.facts[0].find((f) => (f.k === 'give' && f.seat !== 0) || f.k === 'swap');
    if (!moved) continue;
    party.listen();
    const s = moved.seat ?? moved.a;
    const got = moved.k === 'give' ? g.facts[0].find((f) => f.k === 'center').role : g.first[moved.b];
    party.say(0, hints(g, 0).carte);
    const answer = party.listen().find((m) => m.seat === s);
    assert.ok(answer, `partie ${seed}`);
    const wolf = g.first[s] === 'loupgarou';
    if (wolf && got !== 'loupgarou') seen[g.bots.claims.find((c) => c.seat === s).role === 'loupgarou' ? 'avoue' : 'doute']++;
    else if (!wolf && got === 'loupgarou' && moved.k === 'give') seen.averti++;
    else seen.autre++;
  }
  assert.ok(seen.avoue > seen.doute, JSON.stringify(seen));
});

test('chaque phrase reçoit une réponse, même avec deux joueurs simulés', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const party = new Party({ n: 3, people: [0], seed }).to('day');
    const { g, rng } = party;
    if (g.art.includes('silence')) continue; // qui porte le Masque du Silence ne dit rien
    party.listen();
    for (let i = 0; i < 4; i++) {
      const phrase = anything(publicView(g), 0, rng);
      assert.ok(party.say(0, phrase));
      assert.ok(party.listen().length, JSON.stringify(phrase));
    }
  }
});

test('dire la vérité change leur vote : une vraie Voyante fait tomber un Loup-Garou', () => {
  const votes = { quiet: 0, told: 0 };
  let voters = 0;
  for (let seed = 1; voters < 60; seed++) {
    const { g } = talk(seed);
    const wolf = g.facts[0].find((f) => f.step === 'voyante' && f.k === 'seat' && f.role === 'loupgarou')?.seat;
    if (wolf == null || g.cards[g.at[wolf]].role !== 'loupgarou') continue;
    const innocents = [1, 2, 3, 4].filter((s) => g.first[s] !== 'loupgarou');
    voters += innocents.length;
    for (const mode of ['quiet', 'told']) {
      const party = talk(seed);
      if (mode === 'told') assert.ok(party.say(0, hints(party.g, 0).carte));
      party.listen();
      callVote(party.g, party.now);
      party.to('end');
      votes[mode] += innocents.filter((s) => party.g.votes[s] === wolf).length;
    }
  }
  assert.ok(votes.told > voters * 0.62 && votes.told > votes.quiet * 1.2, `${JSON.stringify(votes)} sur ${voters}`);
});

test('une carte du milieu se croit sans qu’on dise laquelle', () => {
  const pub = { deck: SMALL, players: ['Ana', 'Bob', 'Cléo', 'Dan', 'Éva'].map((name) => ({ name })), arts: [], shown: {}, steps: ['loups', 'voyante', 'voleur', 'gremlin', 'insomniaque'].map((id) => ({ id })) };
  const claims = (role) => [{ seat: 1, role: 'voyante', facts: [{ step: 'voyante', k: 'center', role }, { step: 'voyante', k: 'center', role: 'gremlin' }] }];
  const faith = (role, facts = []) => think({ pub, me: 0, card: 'voleur', facts, claims: claims(role) }, seeded(5), 3000).faith[1];
  assert.ok(faith('insomniaque') > 0.5);
  assert.equal(faith('voleur'), 0, 'le Voleur, c’est moi');
  // Ce que j'ai vu au milieu confirme ses dires, ou les dément.
  const middle = (role, c) => ({ step: 'loups', k: 'center', c, role });
  assert.ok(faith('insomniaque', [middle('insomniaque', 2)]) > faith('insomniaque'));
  assert.equal(faith('insomniaque', [middle('villageois', 0), middle('villageois', 2)]), 0);
});

test('on peut tout leur dire, à tout moment : la partie va jusqu’au bout', () => {
  const lines = new Set();
  for (let seed = 1; seed <= 70; seed++) {
    const n = 3 + (seed % 8);
    const people = [0, 2, 5].slice(0, 1 + (seed % 3)).filter((s) => s < n - 1);
    const party = new Party({ n, people, seed, lazy: 0.1, settings: { talk: 1 + (seed % 2) } }).to('day');
    const { g, room, rng } = party;
    while (g.phase === 'day' || g.phase === 'vote') {
      const s = any(people, rng);
      if (rng() < 0.25 && (g.phase === 'day' || rng() < 0.2)) assert.equal(party.say(s, anything(publicView(g), s, rng)), g.art[s] !== 'silence');
      party.tick();
      assert.ok(new Set(g.bots.claims.map((c) => c.seat)).size === g.bots.claims.length);
    }
    for (const s of party.bots) assert.ok(g.votes[s] != null && g.votes[s] !== s);
    for (const { by, text } of room.chat.list) {
      assert.doesNotMatch(text.replace('réfléchi… ', ''), trouble, text);
      assert.match(text, /[.!?…]$/);
      if (g.players.find((p) => p.id === by).bot) { assert.ok(text.length <= SAY_MAX, text); lines.add(text); }
    }
  }
  assert.ok(lines.size > 450, `${lines.size} réponses différentes`);
});

// ---------- du téléphone au créateur ----------
test('la phrase voyage en morceaux, et ses réponses reviennent à tout le monde', async (t) => {
  const net = fakeNet();
  const host = await lead(net, { ana: SEATS.ana });
  t.after(() => host.stop());
  for (let i = 0; i < 4; i++) host.addBot();
  Object.entries(SMALL).forEach(([id, count]) => { for (let i = 0; i < count; i++) host.card(id, 1); });
  await host.launch();
  const mine = () => JSON.parse(net.db['private/ana']);
  assert.ok(!('phrases' in mine()), 'rien à dire avant le jour');
  until(host, 'day');
  assert.equal(mine().phrases.carte.k, 'carte');
  const question = { say: [1, { k: 'demande', x: [2] }] };
  net.act('ana', question);
  const target = host.g.players[2].name;
  assert.deepEqual(net.said, [`Ana : ${target}, quelle est ta carte ?`]);
  net.act('ana', { ...question, n: 2 }); // renvoyée, faute de nouvelles : elle ne compte qu'une fois
  net.clock = nextBot(host.g);
  host._tick();
  assert.equal(net.said.length, 2);
  assert.ok(net.said[1].startsWith(`${target} : `), net.said[1]);
  net.act('ana', { say: [2, { k: 'vote', x: [99] }] });
  net.act('ana', { say: [3, 'Et un vrai message'] });
  assert.equal(net.said.length, 3, 'une phrase impossible est ignorée');
  until(host, 'end');
  assert.ok(!('phrases' in mine()));
});

test('sans joueur simulé à table, pas de phrases toutes prêtes', async (t) => {
  const net = fakeNet();
  const host = await lead(net);
  t.after(() => host.stop());
  ['loupgarou', 'voyante', 'voleur', 'villageois', 'villageois', 'villageois'].forEach((id) => host.card(id, 1));
  await host.launch();
  until(host, 'day');
  assert.ok(!('phrases' in JSON.parse(net.db['private/ana'])));
  net.act('bob', { say: [1, { k: 'vote', x: [0] }] });
  assert.deepEqual(net.said, []);
});

test('on compose sa phrase à l’écran, et la suivante repart de la dernière envoyée', () => {
  const sent = [];
  const chat = new Chat({ me: 'ana', now: () => 50, send: async (say) => { sent.push(say); } });
  chat.mount({});
  const pub = { phase: 'day', round: 1, chat: [], deck: SMALL, marks: false, arts: [], shown: {}, players: ['ana', 'bot-1', 'bot-2'].map((id) => ({ id, name: id })) };
  const phrases = { carte: { k: 'carte', role: 'voleur', v: 1, x: [] } };
  const { composer } = chat;
  const tap = (act, dataset = {}) => composer.tap(act, { dataset });
  chat.update({ pub, art: null });
  assert.ok(!composer.open, 'un créateur resté à une ancienne version n’y comprendrait rien');
  chat.update({ pub, art: 'silence', phrases });
  assert.ok(!composer.open);
  chat.update({ pub, art: null, phrases });
  assert.ok(composer.open);
  tap('say', { k: 'carte' });
  composer._edit('v', 0);
  composer._edit(0, 2);
  composer._edit(1, 'loupgarou');
  const lie = { k: 'carte', role: 'voleur', v: 0, x: [2, 'loupgarou'] };
  tap('tell');
  assert.deepEqual(sent, [[50, lie]]);
  assert.deepEqual(chat.pending, [50, lie, 'Je suis le Voleur et j’ai pris la carte de bot-2 : maintenant, je suis un Loup-Garou.']);
  tap('say', { k: 'carte' });
  assert.deepEqual(composer.phrase, lie);
  tap('back');
  assert.equal(composer.phrase, null);
  chat.update({ pub: { ...pub, round: 2, phase: 'day' }, art: null, phrases });
  tap('say', { k: 'carte' });
  assert.deepEqual(composer.phrase, phrases.carte, 'à la manche suivante, on repart de zéro');
  chat.update({ pub: { ...pub, round: 2, phase: 'vote' }, art: null, phrases });
  assert.ok(!composer.open && !composer.phrase);
  chat.destroy();
});
