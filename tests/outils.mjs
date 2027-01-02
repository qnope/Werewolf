// Outils communs aux tests unitaires du mode en ligne.
import assert from 'node:assert/strict';
import { ROLES } from '../js/data.js';
import { newGame, advance, act, readyKey, shuffle } from '../js/online/engine.js';
import { newChat } from '../js/online/chatlog.js';
import { playBots, nextBot, hear } from '../js/online/bots.js';
import { change, kinds, parts } from '../js/online/phrases.js';
import { Host } from '../js/online/host.js';

/** Générateur reproductible, pour rejouer une partie qui échoue. */
export function seeded(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Une base factice : ce que le créateur publie, et les cases où écrivent les joueurs. */
export function fakeNet(secret = null) {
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

export const SEATS = { ana: { name: 'Ana', at: 1 }, bob: { name: 'Bob', at: 2 }, cleo: { name: 'Cléo', at: 3 } };

export async function lead(net, seats = SEATS, on = {}) {
  const host = new Host({ net, code: 'BCDFG', on: { arrival() {}, change() {}, lost() {}, ...on } });
  await host.start();
  if (seats) host.seat(seats);
  return host;
}

/** Avance l'histoire jusqu'à une phase, sans attendre. */
export function until(host, phase) {
  while (host.g.phase !== phase) { host.net.clock = host.g.clock.end; host._tick(); }
}

// ---------- une partie entière, sans réseau ----------
export const NAMES = ['Anne-Charlotte 12', 'Bob', 'Éléonore', 'Dan', 'Maximilien-Hugo 2', 'Fred', 'Gus', 'Hana', 'Ivo', 'Jade'];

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
export class Party {
  /** lazy : chances qu'un vrai joueur passe son tour, ou laisse filer le temps. */
  constructor({ n = 5, deck, people = [], seed, settings, lazy = 0 }) {
    this.lazy = lazy;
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
        if (this.lazy && g.phase === 'night' && rng() < this.lazy) {
          if (!p.skip || !act(g, s, { type: 'skip', key: p.key }, this.now, rng)) break;
          continue;
        }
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

  /** Un vrai joueur dit une phrase toute prête. Retourne vrai si elle est publiée. */
  say(s, phrase) { return hear(this.room, this.g, s, phrase, (this.ids = (this.ids || 0) + 1), this.now, this.rng); }

  /** Laisse les joueurs simulés finir ce qu'ils ont à dire. Retourne leurs messages, par ordre d'arrivée : [{ seat, text }]. */
  listen() {
    const { g, room } = this;
    const { n } = room.chat.list.at(-1) || { n: 0 };
    while (g.phase === 'day' && nextBot(g) < g.clock.end) this.tick();
    return room.chat.list.filter((m) => m.n > n).map(({ by, text }) => ({ seat: g.players.findIndex((p) => p.id === by), text }));
  }
}

// ---------- les phrases toutes prêtes ----------
const any = (list, rng) => list[Math.floor(rng() * list.length)];

/** Remplit au hasard les trous qui restent dans une phrase. */
export function complete(phrase, pub, me, rng) {
  for (;;) {
    const hole = parts(phrase, pub, me).find((bit) => bit.options && !bit.text);
    if (!hole) return phrase;
    const [value] = any(hole.options, rng);
    phrase = change(phrase, hole.at, hole.many ? hole.options.map(([o]) => o).filter((o) => o === value || rng() < 0.4) : value, pub, me);
  }
}
/** N'importe quelle phrase possible à cette table. */
export const anything = (pub, me, rng) => {
  const phrase = complete({ k: any(kinds(pub, me), rng)[0] }, pub, me, rng);
  if (phrase.k !== 'carte') return phrase;
  const night = parts(phrase, pub, me).find((bit) => bit.at === 'v');
  return complete(change(phrase, 'v', any(night.options, rng)[0], pub, me), pub, me, rng);
};
