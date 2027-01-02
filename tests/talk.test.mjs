// Le vocal : ce qui coupe un micro, et ce qui arrive sans relais. Le son lui-même est vérifié dans tests/online/.
import test from 'node:test';
import assert from 'node:assert/strict';
import { iceServers, Talk } from '../js/online/talk.js';

const page = { addEventListener() {}, removeEventListener() {}, querySelectorAll: () => [], hidden: false };

test('le Masque du Silence coupe le micro le jour, jamais la nuit', async (t) => {
  globalThis.document = page;
  const track = { enabled: true, readyState: 'live', muted: false, stop() {} };
  const told = [];
  const warned = [];
  const talk = new Talk({ net: { uid: 'ana', watchMics: () => () => {}, setMic: async (_, mic) => { told.push(mic && mic.on); } }, code: 'BCDFG', notify: (text) => warned.push(text), onAir() {}, onCut() {} });
  t.after(() => { talk.destroy(); delete globalThis.document; });
  Object.assign(talk, { state: 'on', id: '1', track });

  const at = (phase, art = null) => { talk.update({ pub: { phase }, art }); return track.enabled; };
  assert.equal(at('night', 'silence'), true);
  assert.equal(at('day', 'silence'), false);
  talk.tap();
  assert.equal(track.enabled, false, 'on ne peut pas le rouvrir');
  assert.match(warned[0], /Masque du Silence/);
  assert.equal(at('vote', 'silence'), false);
  assert.equal(at('end', 'silence'), true);

  talk.tap();
  assert.equal(at('night'), false, 'qui se coupe lui-même le reste');
  talk.leave();
  await talk.last;
  assert.deepEqual(told.at(-1), null, 'en partant, on ne laisse pas de micro fantôme');
});

test('un relais en panne n’empêche pas le vocal', async (t) => {
  const stun = [{ urls: 'stun:x' }];
  const turn = { urls: 'turn:y', username: 'u', credential: 'c' };
  const answer = (body, ok = true) => { t.mock.method(globalThis, 'fetch', async () => ({ ok, json: async () => body })); return iceServers(stun, 'https://relais'); };
  assert.deepEqual(await iceServers(stun, null), stun);
  assert.deepEqual(await answer([turn]), [...stun, turn]);
  assert.deepEqual(await answer({ iceServers: turn }), [...stun, turn]);
  assert.deepEqual(await answer({ error: 'quota' }, false), stun);
});
