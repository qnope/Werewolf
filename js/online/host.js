// La conduite de la partie, chez son créateur : tient le salon, fait tourner le moteur et distribue à chacun sa vue.
// L'état complet est gardé dans la partie « secret » de la base, lisible par lui seul, pour survivre à une coupure.
import { newGame, advance, act, publicView, privateView, extendTalk, callVote, cardsMissing, blocker, DEFAULT_SETTINGS, LIMITS } from './engine.js';
import { newChat, say } from './chatlog.js';
import { newBot, playBots, nextBot, hear, hints } from './bots.js';
import { MAX_PLAYERS } from '../sequence.js';
import { ROLES, ROLE_BY_ID } from '../data.js';
import { SCENARIO_BY_ID, deckOf, fits } from '../scenarios.js';

const clamp = (v, [lo, hi]) => Math.min(hi, Math.max(lo, Math.round(v) || lo));

export class Host {
  /** on : { arrival(joueur), change(), lost() }. pace accélère la partie pendant les tests. */
  constructor({ net, code, on, pace = 1, settings }) {
    Object.assign(this, { net, code, on, pace });
    this.room = { round: 1, deck: {}, scenario: null, settings: { ...DEFAULT_SETTINGS, ...settings }, known: [], bots: [], chat: newChat() };
    this.g = null;
    this.guests = {};
    this.players = [];
    this.sent = {};
    this.slots = {};
    this.handled = new Map();
    this.up = true;
    this.stops = [];
  }

  async start() {
    const saved = await this.net.loadSecret(this.code);
    if (saved) { this.room = { bots: [], chat: newChat(), ...saved.room }; this.g = saved.g; }
    if (this.g && !this.g.facts) this.g = null; // manche commencée avec une ancienne version du site : retour au salon
    const tab = Math.random().toString(36).slice(2);
    this.stops.push(await this.net.claim(this.code, tab, () => { this.stop(); this.on.lost(); }));
    this.ready = true;
    this.stops.push(this.net.watchActions(this.code, (map) => this._actions(map)));
    if (!this.g) return; // le salon sera publié à l'arrivée de la liste des joueurs
    this._publish();
    this._arm(1500);
  }

  stop() {
    this.ready = false;
    clearTimeout(this.timer);
    this.stops.splice(0).forEach((stop) => stop());
  }

  // ---------- salon ----------
  /** Reçoit la liste des inscrits à chaque changement. */
  seat(map) {
    this.guests = map;
    const { bots, known } = this.room;
    const list = Object.entries(map).sort(([a, x], [b, y]) => x.at - y.at || (a < b ? -1 : 1)).map(([id, { name, at }]) => ({ id, name: String(name), at }));
    for (const extra of list.splice(MAX_PLAYERS)) this.net.kick(this.code, extra.id).catch(() => {});
    // Deux joueurs ne portent jamais le même nom à table.
    const taken = new Set();
    for (const p of list) {
      const base = p.name;
      for (let i = 2; taken.has(p.name.toLowerCase()); i++) p.name = `${base} ${i}`;
      taken.add(p.name.toLowerCase());
    }
    // Un joueur simulé laisse toujours sa place, et son prénom, à un vrai joueur.
    const gone = bots.splice(MAX_PLAYERS - list.length);
    for (const bot of bots) if (taken.has(bot.name.toLowerCase())) bot.name = newBot([...list, ...bots]).name;
    this.players = [...list, ...bots].sort((a, b) => a.at - b.at).map(({ id, name, bot }) => ({ id, name, ...(bot && { bot }) }));
    const fresh = list.filter((p) => p.id !== this.net.uid && !known.includes(p.id));
    this.room.known = list.map((p) => p.id);
    if (!this.ready) return;
    this._follow();
    this._publish();
    this._actions(this.slots); // ce qu'un nouvel inscrit a pu écrire avant d'être dans la liste
    if (!this.g) fresh.forEach(({ id, name }, i) => this.on.arrival({ id, name, instead: gone[i]?.name }));
  }

  /** Fait asseoir un joueur simulé. */
  addBot() {
    if (this.g || this.players.length >= MAX_PLAYERS) return;
    this.room.bots.push({ ...newBot(this.players), at: this.net.now() });
    this.seat(this.guests);
  }

  get missing() { return cardsMissing(this.players.length, this.room.deck); }
  /** Le scénario du livret que suit le paquet, ou undefined si le créateur l'a composé lui-même. */
  get scenario() { return SCENARIO_BY_ID[this.room.scenario]; }
  get blocker() {
    const { scenario, players } = this;
    if (!scenario || fits(scenario, players.length)) return blocker(players.length, this.room.deck);
    return `« ${scenario.name} » se joue ${players.length < scenario.min ? `à partir de ${scenario.min} joueurs` : `à ${scenario.max} joueurs au maximum`}.`;
  }

  /** Suit un scénario du livret. Choisir de nouveau l'Anarchie refait son tirage. */
  play(id) {
    if (this.g || !Object.hasOwn(SCENARIO_BY_ID, id)) return;
    this.room.scenario = id;
    this._follow(true);
    this._publish();
  }

  /** Donne au paquet les cartes du scénario, pour le nombre de joueurs présents. redraw : refait le tirage d'une Anarchie. */
  _follow(redraw = false) {
    if (this.scenario && !this.g) this.room.deck = deckOf(this.room.scenario, this.players.length, redraw ? {} : this.room.deck);
  }

  /** Ajoute (delta 1) ou retire (delta -1) une carte du paquet, qui ne suit plus aucun scénario. */
  card(id, delta) {
    const role = ROLE_BY_ID[id];
    if (!role || this.g) return;
    const count = Math.min(role.max, Math.max(0, (this.room.deck[id] || 0) + delta));
    const deck = { ...this.room.deck, [id]: count };
    this.room.deck = Object.fromEntries(ROLES.filter((r) => deck[r.id] > 0).map((r) => [r.id, deck[r.id]]));
    this.room.scenario = null;
    this._publish();
  }

  set(name, value) {
    this.room.settings = { ...this.room.settings, [name]: clamp(value, LIMITS[name]) };
    this._publish();
  }

  async kick(id) {
    const { bots } = this.room;
    const i = bots.findIndex((p) => p.id === id);
    if (i < 0) { await this.net.kick(this.code, id); return; }
    bots.splice(i, 1);
    this.seat(this.guests);
  }

  // ---------- partie ----------
  async launch() {
    if (this.g || this.blocker) return;
    await this.net.setOpen(this.code, false); // plus personne n'entre une fois les cartes distribuées
    if (this.g || this.blocker) { await this.net.setOpen(this.code, true); return; }
    const { round, deck, settings } = this.room;
    this.g = newGame({ round, players: this.players, deck, settings, pace: this.pace }, this.net.now());
    this._next();
  }

  extend() { this._do(() => extendTalk(this.g, this.net.now())); }
  vote() { this._do(() => callVote(this.g, this.net.now())); }

  /** Retour au salon, avec les mêmes joueurs et le même paquet, ou un nouveau tirage dans une Anarchie. */
  async lobby() {
    if (!this.g) return;
    clearTimeout(this.timer);
    const wipe = Object.fromEntries(this.g.players.filter((p) => !p.bot).flatMap(({ id }) => [[`private/${id}`, null], [`actions/${id}`, null]]));
    this.g = null;
    this.room.round++;
    this.sent = {};
    this.handled.clear();
    this._follow(true); // un joueur a pu s'en aller pendant la manche
    this._publish(wipe);
    await this.net.setOpen(this.code, true);
  }

  /** La liaison du créateur est coupée ou revenue : hors ligne, la partie attend. */
  link(up) {
    this.up = up;
    if (up) this._arm(1500); // laisse arriver les gestes envoyés pendant l'absence
  }

  // ---------- rouages ----------
  _do(change) {
    if (!this.g) return;
    change();
    this._next();
  }

  /** La partie vient de changer : les joueurs simulés réagissent, chacun reçoit sa nouvelle vue, et on attend la suite. */
  _next() {
    playBots(this.room, this.g, this.net.now());
    this._publish();
    this._arm();
  }

  /** Chaque joueur a une seule case, où il écrit son dernier geste, son dernier message (say), ou les deux. */
  _actions(map) {
    this.slots = map;
    const { g, room } = this;
    let said = false;
    let moved = false;
    for (const [uid, text] of Object.entries(map)) {
      const player = [...(g?.players || []), ...this.players].find((p) => p.id === uid);
      if (!player || this.handled.get(uid) === text) continue;
      this.handled.set(uid, text);
      let msg = null;
      try { msg = JSON.parse(text); } catch { /* geste illisible : ignoré */ }
      const [id = null, words] = Array.isArray(msg?.say) ? msg.say : [];
      const seat = g ? g.players.indexOf(player) : -1;
      // Une phrase toute prête voyage en morceaux : les joueurs simulés la comprennent, et vont y répondre.
      if (seat >= 0 && words && typeof words === 'object') { if (hear(room, g, seat, words, id, this.net.now())) moved = true; }
      else if (words !== undefined && say(room, g, player, words, id)) said = true;
      if (seat >= 0 && act(g, seat, msg, this.net.now())) moved = true;
    }
    if (moved) this._next(); else if (said) this._publish();
  }

  _arm(atLeast = 0) {
    clearTimeout(this.timer);
    if (!this.ready || !this.g || this.g.phase === 'end') return;
    this.timer = setTimeout(() => this._tick(), Math.max(atLeast, Math.min(this.g.clock.end, nextBot(this.g)) - this.net.now()));
  }

  _tick() {
    if (!this.up) return; // link() relancera l'horloge
    const late = this.net.now() - this.g.clock.end;
    if (late < 0) { this._next(); return; } // à un joueur simulé de parler ou de voter
    // Téléphone qui sort de veille : on laisse une chance aux gestes en attente avant de clore l'étape.
    if (late > 4000 && !this.woke) { this.woke = true; this._arm(2500); return; }
    this.woke = false;
    playBots(this.room, this.g, this.net.now()); // qu'aucun joueur simulé ne manque le vote
    advance(this.g, this.net.now());
    this._next();
  }

  _publish(extra = {}) {
    if (!this.ready) return;
    const { room, g } = this;
    const table = g ? publicView(g) : { v: 1, phase: 'lobby', round: room.round, players: this.players, deck: room.deck, scenario: room.scenario, settings: room.settings };
    const views = { secret: { room, g }, public: { host: this.net.uid, chat: room.chat.list, ...table } };
    const chatty = g?.bots && g.phase === 'day'; // des joueurs simulés écoutent
    g?.players.forEach(({ id, bot }, s) => { if (!bot) views[`private/${id}`] = { ...privateView(g, s), ...(chatty && { phrases: hints(g, s) }) }; });
    const patch = { ...extra };
    for (const [path, view] of Object.entries(views)) {
      const text = JSON.stringify(view);
      if (this.sent[path] !== text) { this.sent[path] = text; patch[path] = text; }
    }
    if (Object.keys(patch).length) this.net.write(this.code, patch).catch((e) => console.error(e));
    this.on.change();
  }
}
