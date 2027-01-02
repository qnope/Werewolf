// Règles de sécurité de la base, vérifiées contre l'émulateur Firebase : npm run online.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import * as fb from '../../js/vendor/firebase.js';
import { cleanSay } from '../../js/online/chatlog.js';
import { Net, cleanCode, cleanName } from '../../js/online/net.js';

const emulators = { auth: 'http://127.0.0.1:9099', database: ['127.0.0.1', 9000] };
const config = { apiKey: 'demo', projectId: 'demo-werewolf', databaseURL: 'http://127.0.0.1:9000?ns=demo-werewolf-default-rtdb' };

let host; let ana; let bob; let code;

before(async () => {
  [host, ana, bob] = await Promise.all(['host', 'ana', 'bob'].map((name) => Net.connect(config, { emulators, name })));
  code = await host.create('Antoine');
  await ana.join(code, 'Ana');
});
after(() => Promise.all([host, ana, bob].map((n) => n?.close())));

const at = (path) => `games/${code}${path}`;
const allowed = (promise) => promise;
const denied = (promise) => assert.rejects(promise, (e) => /permission.denied/i.test(`${e.code} ${e.message}`));
const get = (net, path) => fb.get(net.ref(path)).then((s) => s.val());
const set = (net, path, value) => fb.set(net.ref(path), value);

test('chacun a son identifiant, et le code est dictable', () => {
  assert.equal(new Set([host.uid, ana.uid, bob.uid]).size, 3);
  assert.match(code, /^[B-DF-HJ-NP-TV-XZ]{5}$/);
  assert.equal(cleanCode(` ${code.toLowerCase()} 12é`), code);
  assert.equal(cleanName('  Jean-Christophe   de la Tour '), 'Jean-Christophe');
});

test('personne ne peut lister les parties', async () => {
  await denied(get(ana, 'games'));
  await denied(get(ana, at('')));
  await denied(get(ana, '/'));
  await denied(set(ana, '/autre', 1));
});

test('une carte privée n’est lisible que par son joueur', async () => {
  await allowed(host.write(code, { [`private/${ana.uid}`]: '{"card":"voyante"}', [`private/${host.uid}`]: '{"card":"loupgarou"}', public: '{}', secret: '{"tout":1}' }));
  assert.equal(await get(ana, at(`/private/${ana.uid}`)), '{"card":"voyante"}');
  await denied(get(ana, at(`/private/${host.uid}`)));
  await denied(get(ana, at('/private')));
  await denied(get(ana, at('/secret')));
  await denied(get(bob, at(`/private/${ana.uid}`)));
});

test('un joueur ne peut rien écrire à la place du créateur ni d’un autre', async () => {
  for (const path of ['/public', '/secret', '/tab', `/private/${ana.uid}`, `/private/${host.uid}`, `/actions/${host.uid}`, `/online/${host.uid}`]) await denied(set(ana, at(path), 'x'));
  await denied(set(ana, at(`/players/${host.uid}`), { name: 'X', at: fb.serverTimestamp() }));
  await denied(set(ana, at(`/players/${host.uid}`), null));
  await denied(set(ana, at('/meta/host'), ana.uid));
  await denied(set(ana, at('/meta/open'), false));
  await denied(set(ana, at('/meta'), null));
  await denied(set(ana, at(''), null));
  await denied(set(bob, at('/meta'), { host: bob.uid, open: true, at: fb.serverTimestamp() }));
});

test('les gestes : chacun écrit les siens, seul le créateur les lit', async () => {
  await allowed(ana.act(code, { type: 'ready' }));
  await denied(get(ana, at('/actions')));
  assert.deepEqual(Object.keys(await get(host, at('/actions'))), [ana.uid]);
  await denied(set(ana, at(`/actions/${ana.uid}`), 'x'.repeat(301)));
  await denied(set(ana, at(`/actions/${ana.uid}`), { objet: 1 }));

  // Un geste et un message partagent la même case : même au plus long, les deux y tiennent.
  await allowed(ana.act(code, { type: 'pick', key: '999.9999', mode: 'center', targets: [0, 1], n: 99999 }));
  for (const c of ['é', '🐺', '"', '\\']) {
    const text = cleanSay(c.repeat(400));
    await allowed(ana.say(code, [1798834475507, text]));
    const slot = JSON.parse((await get(host, at('/actions')))[ana.uid]);
    assert.deepEqual([slot.targets, slot.say[1]], [[0, 1], text]);
  }
});

test('le vocal : chacun annonce son micro, et seul le destinataire lit ses appels', async () => {
  const mic = { id: '1-2', on: true };
  await allowed(ana.setMic(code, mic));
  assert.deepEqual(await get(host, at('/mics')), { [ana.uid]: mic });
  await denied(get(bob, at('/mics')));
  await denied(set(bob, at(`/mics/${bob.uid}`), mic));
  await denied(set(ana, at(`/mics/${host.uid}`), mic));
  await denied(set(ana, at(`/mics/${ana.uid}`), { ...mic, autre: 1 }));
  await denied(set(ana, at(`/mics/${ana.uid}`), { id: 5, on: true }));

  await allowed(ana.call(code, host.uid, 'offre'));
  assert.deepEqual(await get(host, at(`/calls/${host.uid}`)), { [ana.uid]: 'offre' });
  await denied(get(ana, at(`/calls/${host.uid}`)));
  await denied(get(ana, at('/calls')));
  await denied(set(ana, at(`/calls/${host.uid}/${host.uid}`), 'faux'));
  await denied(set(ana, at(`/calls/${host.uid}`), null));
  await denied(set(ana, at(`/calls/${host.uid}/${ana.uid}`), 'x'.repeat(12001)));
  await denied(set(ana, at(`/calls/${bob.uid}/${ana.uid}`), 'pas à table'));
  await denied(set(bob, at(`/calls/${host.uid}/${bob.uid}`), 'pas à table'));
  await allowed(host.setMic(code, null)); // en partant, chacun vide sa boîte
  assert.equal(await get(host, at(`/calls/${host.uid}`)), null);
  await allowed(ana.setMic(code, null));
  assert.equal(await get(host, at('/mics')), null);
});

test('hors de la partie, on ne voit que son existence', async () => {
  assert.equal((await get(bob, at('/meta'))).host, host.uid);
  for (const path of ['/public', '/players', '/online', '/actions', '/secret']) await denied(get(bob, at(path)));
  await denied(set(bob, at(`/actions/${bob.uid}`), '{}'));
  await denied(set(bob, at(`/online/${bob.uid}`), true));
});

test('inscription : pseudo raisonnable, et seulement tant que la partie est ouverte', async () => {
  const mine = at(`/players/${bob.uid}`);
  const stamp = fb.serverTimestamp();
  await denied(set(bob, mine, { name: '', at: stamp }));
  await denied(set(bob, mine, { name: 'x'.repeat(17), at: stamp }));
  await denied(set(bob, mine, { name: 'Bob', at: 5 }));
  await denied(set(bob, mine, { name: 'Bob', at: stamp, triche: true }));
  await allowed(host.setOpen(code, false));
  await denied(set(bob, mine, { name: 'Bob', at: stamp }));
  await assert.rejects(bob.join(code, 'Bob'), /déjà commencé/);
  await assert.rejects(bob.join('BBBBB', 'Bob'), /Aucune partie/);
  assert.deepEqual(await ana.join(code, 'Ana'), { host: false }, 'qui est déjà à table reprend sa place');
  await allowed(host.setOpen(code, true));
  await bob.join(code, 'Bob');
  assert.equal((await get(ana, at('/players')))[bob.uid].name, 'Bob');
});

test('retiré de la table, on est prévenu et on ne voit plus rien', async () => {
  let stop;
  const gone = new Promise((ok) => { stop = bob.watch(code, { players() {}, online() {}, public() {}, private() {}, link() {}, gone: ok }); });
  await denied(set(ana, at(`/players/${bob.uid}`), null));
  await host.kick(code, bob.uid);
  await gone;
  stop(); // tant qu'il écoute, le SDK peut répondre de mémoire : on veut la réponse du serveur
  await denied(get(bob, at('/public')));
});

test('codes fantaisistes et données en vrac refusés', async () => {
  await denied(set(ana, 'games/abc/meta', { host: ana.uid, open: true, at: fb.serverTimestamp() }));
  await denied(set(ana, 'games/BCDFG/meta', { host: host.uid, open: true, at: fb.serverTimestamp() }));
  await denied(set(ana, 'games/BCDFG/meta', { host: ana.uid, open: true, at: 12 }));
  await denied(set(ana, 'games/BCDFG/public', 'x'));
  await denied(set(host, at('/autre'), 'x'));
  await denied(set(host, at('/public'), 'x'.repeat(60001)));
});

test('un seul onglet conduit la partie', async () => {
  let lost = 0;
  const stop = await host.claim(code, 'onglet-1', () => { lost++; });
  assert.equal(lost, 0);
  await host.claim(code, 'onglet-2', () => {});
  await new Promise((ok) => setTimeout(ok, 200));
  assert.equal(lost, 1);
  stop();
});

test('le créateur ferme la partie : tout disparaît', async () => {
  const gone = new Promise((ok) => { ana.watch(code, { players() {}, online() {}, public() {}, private() {}, link() {}, gone: ok }); });
  await host.destroy(code);
  await gone;
  assert.equal(await get(ana, at('/meta')), null);
});
