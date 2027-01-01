// Outils communs aux tests unitaires du mode en ligne.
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
