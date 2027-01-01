// Tests du chat : les règles d'écriture, et sa publication par le créateur, avec un réseau factice. À lancer avec : npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { newChat, cleanSay, gag, say, SAY_MAX } from '../js/online/chatlog.js';
import { Host } from '../js/online/host.js';
import { Chat } from '../js/online/chat.js';

const ANA = { id: 'ana', name: 'Ana' };
const BOB = { id: 'bob', name: 'Bob' };
const CLEO = { id: 'cleo', name: 'Cléo' };

test('un message tient sur une ligne, et dans la case d’un joueur avec son vote', () => {
  assert.equal(cleanSay('  Je suis\n la   Voyante '), 'Je suis la Voyante');
  for (const nothing of ['', ' \n\t ', null, undefined, 5, {}, ['a']]) assert.equal(cleanSay(nothing), '');
  for (const text of ['é', '"', '\\', '🐺', '\ud800', '👨‍👩‍👧']) {
    const clean = cleanSay(text.repeat(900));
    const slot = JSON.stringify({ type: 'pick', key: '999.9999', mode: 'vote', targets: [9], n: 99999, say: [1798834475507, clean] });
    assert.ok(clean.length > 20 && clean.length <= SAY_MAX && slot.length <= 300, `${text} : ${clean.length}, ${slot.length}`);
  }
});

test('on écrit partout, sauf la nuit et sous le Masque du Silence', () => {
  for (const phase of [undefined, 'lobby', 'cards', 'day', 'vote', 'end']) assert.equal(gag(phase, null), null);
  assert.equal(gag('night', null), 'night');
  assert.equal(gag('day', 'silence'), 'silence');
  assert.equal(gag('vote', 'silence'), 'silence');
  assert.equal(gag('end', 'silence'), null, 'le vote passé, le masque tombe');
  assert.equal(gag('day', 'honte'), null);
});

test('un message reçu deux fois n’est publié qu’une fois, et le chat reste léger', () => {
  const room = { round: 2, chat: newChat() };
  assert.ok(say(room, null, ANA, 'Bonjour', 7));
  assert.ok(!say(room, null, ANA, 'Bonjour', 7));
  assert.ok(say(room, null, BOB, 'Bonjour', 7), 'les numéros sont propres à chacun');
  for (const id of [null, '8', 1.5, NaN, 6]) assert.ok(!say(room, null, ANA, 'Bonjour', id));
  assert.deepEqual(room.chat.list[0], { n: 1, by: 'ana', who: 'Ana', text: 'Bonjour', round: 2, id: 7 });
  // Un joueur conduit par le créateur n'a pas besoin de numéro.
  assert.ok(say(room, null, CLEO, 'Salut') && say(room, null, CLEO, 'Salut'));
  for (let i = 0; i < 900; i++) say(room, null, ANA, '"'.repeat(200), 100 + i);
  assert.equal(room.chat.list.at(-1).n, 904);
  assert.ok(JSON.stringify(room.chat.list).length <= 16000);
  assert.ok(room.chat.list.length > 40);
});

// ---------- chez le créateur ----------
/** Une base factice : ce que le créateur publie, et les cases où écrivent les joueurs. */
function fakeNet(secret = null) {
  const net = {
    uid: 'ana', db: {}, slots: {}, clock: 1000,
    now: () => net.clock,
    loadSecret: async () => secret && JSON.parse(secret),
    claim: async () => () => {},
    setOpen: async () => {},
    kick: async () => {},
    watchActions(_, cb) { net.hear = () => cb({ ...net.slots }); net.hear(); return () => {}; },
    async write(_, patch) {
      for (const [path, value] of Object.entries(patch)) {
        if (path.startsWith('actions/')) delete net.slots[path.slice(8)];
        else net.db[path] = value;
      }
    },
    act(id, msg) { net.slots[id] = JSON.stringify(msg); net.hear(); },
    get pub() { return JSON.parse(net.db.public); },
    get said() { return net.pub.chat.map((m) => `${m.who} : ${m.text}`); },
  };
  return net;
}
const SEATS = { ana: { name: 'Ana', at: 1 }, bob: { name: 'Bob', at: 2 }, cleo: { name: 'Cléo', at: 3 } };
async function lead(net, seats = SEATS) {
  const host = new Host({ net, code: 'BCDFG', on: { arrival() {}, change() {}, lost() {} } });
  await host.start();
  if (seats) host.seat(seats);
  return host;
}
/** Avance l'histoire jusqu'à une phase, sans attendre. */
function until(host, phase) {
  while (host.g.phase !== phase) { host.net.clock = host.g.clock.end; host._tick(); }
}

test('le chat suit la table du salon au dénouement, puis à la manche suivante', async (t) => {
  const net = fakeNet();
  const host = await lead(net);
  t.after(() => host.stop());
  net.act('bob', { say: [1, 'Salut'] });
  net.act('zoe', { say: [1, 'Je ne suis pas à table'] });
  ['loupgarou', 'voyante', 'voleur', 'villageois', 'villageois', 'villageois'].forEach((id) => host.card(id, 1));
  await host.launch();
  net.act('cleo', { say: [1, 'Belle carte'] });
  until(host, 'night');
  net.act('bob', { say: [2, 'Je dors'] });
  until(host, 'day');
  host.g.art[2] = 'silence';
  net.act('bob', { say: [3, 'Cléo ment'] });
  net.act('cleo', { say: [2, 'Mmh !'] });
  host.vote();
  const { key } = host.g.priv[1].prompt;
  net.act('bob', { type: 'pick', key, mode: 'vote', targets: [2], say: [4, 'Je vote Cléo'] });
  assert.deepEqual(net.pub.voted, [1]);
  net.act('bob', { type: 'pick', key, mode: 'vote', targets: [2], say: [5, 'Et vous ?'] }); // le même vote, avec le message suivant
  assert.deepEqual(net.pub.voted, [1]);
  until(host, 'end');
  net.act('cleo', { say: [3, 'Bien joué'] });
  const talk = ['Bob : Salut', 'Cléo : Belle carte', 'Bob : Cléo ment', 'Bob : Je vote Cléo', 'Bob : Et vous ?', 'Cléo : Bien joué'];
  assert.deepEqual(net.said, talk);
  await host.lobby();
  net.act('cleo', { say: [4, 'La revanche'] });
  assert.deepEqual(net.said, [...talk, 'Cléo : La revanche']);
  assert.deepEqual(net.pub.chat.map((m) => m.round), [1, 1, 1, 1, 1, 1, 2]);
});

test('le créateur recharge sa page : rien ne se perd ni ne se répète', async (t) => {
  const net = fakeNet();
  const first = await lead(net);
  net.act('bob', { say: [1, 'Un'] });
  first.stop();

  const again = fakeNet(net.db.secret);
  again.slots = { ...net.slots, cleo: JSON.stringify({ say: [9, 'Écrit pendant ton absence'] }) };
  const host = await lead(again, null);
  t.after(() => host.stop());
  host.seat(SEATS); // la liste des joueurs arrive après les messages
  assert.deepEqual(again.said, ['Bob : Un', 'Cléo : Écrit pendant ton absence']);

  // Une partie commencée avant l'arrivée du chat se reprend aussi.
  const secret = JSON.parse(net.db.secret);
  delete secret.room.chat;
  const old = fakeNet(JSON.stringify(secret));
  const older = await lead(old);
  t.after(() => older.stop());
  old.act('bob', { say: [2, 'Deux'] });
  assert.deepEqual(old.said, ['Bob : Deux']);
});

// ---------- chez le joueur ----------
test('un message attend son tour, se renvoie sans réponse, et redevient un brouillon si la nuit tombe', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const sent = [];
  const bar = {};
  const chat = new Chat({ me: 'ana', now: () => 50, send: async ([, text]) => { sent.push(text); } });
  chat.mount(bar);
  const show = (phase, list) => chat.update({ pub: { phase, round: 1, chat: list }, art: null });
  show('cards', []);
  assert.equal(bar.hidden, false);
  chat.say('Un');
  chat.say('Deux');
  chat.say('   ');
  assert.deepEqual(sent, ['Un']);
  t.mock.timers.tick(5000);
  assert.deepEqual(sent, ['Un', 'Un']);
  const list = [{ n: 1, by: 'ana', who: 'Ana', id: chat.pending[0], text: 'Un', round: 1 }];
  show('cards', list);
  assert.deepEqual(sent, ['Un', 'Un', 'Deux']);
  show('night', list);
  assert.equal(chat.pending, undefined);
  assert.equal(chat.draft, 'Deux');
  assert.equal(bar.hidden, true);
  t.mock.timers.tick(60000);
  assert.equal(sent.length, 3, 'plus rien ne part');
  show('day', undefined);
  assert.equal(bar.hidden, true, 'le créateur joue avec une version sans chat');
});
