// Les joueurs simulés, conduits par l'appareil du créateur. Module pur, comme le moteur.
//
// Ils passent par les mêmes gestes que les vrais joueurs, act() et say(), et ne décident qu'avec ce que leur écran montrerait
// (voir mind.js). Ils ne comprennent pas ce qu'écrivent les vrais joueurs, seulement leurs propres annonces.
//
// g.bots : { facts: { siège: [faits de sa nuit] }, claims: [annonces, voir mind.js], calls: [{ by, seat, calm, moved }] votes annoncés,
//   queue: [sièges qui prendront la parole], replies: [sièges qui ont une réponse à faire, avant les autres],
//   at: heure du prochain geste ou null, pace: rythme de la conversation, votes: { siège: heure de son vote },
//   trust: [sièges des vrais joueurs] }
import { ROLES } from '../data.js';
import { act, publicView, privateView, readyKey, shuffle } from './engine.js';
import { say, SAY_MAX } from './chatlog.js';
import { leftOf, others, seats } from './actions.js';
import { think, observe, deed, selfRole, campOf } from './mind.js';
import { statement, sideOf, reason, accuses } from './claims.js';
import { claimLine, callLine, denyLine, confessLine } from './banter.js';

// Des prénoms qui vont à tout le monde, puisque le portrait dépend de la place à table.
const NAMES = ['Camille', 'Alix', 'Sacha', 'Dominique', 'Charlie', 'Maxence', 'Andréa', 'Ange', 'Morgan', 'Noa', 'Éden', 'Loïs'];
const TALK = { first: 2500, pause: 2200, letter: 45 }; // ms avant la première annonce, puis entre deux, selon la longueur du message
const VOTE = [0.05, 0.25]; // moment du vote, en part du temps accordé

/** Un nouveau joueur simulé, au prénom encore libre. */
export function newBot(players, rng = Math.random) {
  const taken = players.map((p) => p.name.toLowerCase());
  const free = NAMES.filter((name) => !taken.includes(name.toLowerCase()));
  let i = 1;
  while (players.some((p) => p.id === `bot-${i}`)) i++;
  return { id: `bot-${i}`, name: free[Math.floor(rng() * free.length)], bot: true };
}

const botsOf = (g) => seats(g).filter((s) => g.players[s].bot);

/** Ce qu'un joueur simulé a sous les yeux, et rien de plus. */
function eyes(g, s) {
  const { card, mark, art } = privateView(g, s);
  const { facts, claims, calls, trust } = g.bots;
  return { pub: publicView(g), me: s, card, mark, art, facts: facts[s], claims, calls, trust };
}

// ---------- la nuit ----------
/** Chances de ne pas se servir d'un pouvoir facultatif. */
const SHY = { comploteuse: 0.3, pretre: 0.3, gremlin: 0.2, divinateur: 0.1, conservateur: 0.1 };

function nightMove({ me, facts }, prompt, step, rng) {
  const again = facts.some((f) => f.step === step && f.k === 'seat'); // la deuxième carte du Chasseur de fantômes
  if (prompt.skip && rng() < (step === 'chasseurfantomes' && again ? 0.5 : SHY[step] || 0)) return { type: 'skip' };
  const mode = prompt.modes.length > 1 && rng() < { voyante: 0.35, gremlin: 0.2 }[step] ? prompt.modes[1] : prompt.modes[0];
  const allies = facts.filter((f) => f.k === 'mate' && f.tag !== 'Pouce levé').map((f) => f.seat);
  const prefer = (test) => { const good = mode.from.filter(test); return good.length >= mode.n ? good : mode.from; };
  let from = mode.zone === 'center' ? prefer((c) => c < 3) : prefer((x) => x !== me && !allies.includes(x));
  if (mode.id === 'give') { // la Sorcière se débarrasse d'un monstre, et garde volontiers le reste
    const { role } = facts.findLast((f) => f.step === step && f.k === 'center');
    if (campOf(role) === 'village' && rng() < 0.6) from = [me];
  }
  return { type: 'pick', mode: mode.id, targets: shuffle([...from], rng).slice(0, mode.n) };
}

function night(g, s, now, rng) {
  const facts = g.bots.facts[s];
  const look = () => observe(facts, publicView(g), privateView(g, s));
  let moved = false;
  for (look(); ; look()) {
    const { prompt } = privateView(g, s);
    if (!prompt || prompt.picked) return moved; // un choix de groupe déjà fait par un autre est respecté
    const msg = nightMove(eyes(g, s), prompt, g.step, rng);
    if (!act(g, s, { ...msg, key: prompt.key }, now, rng)) return moved;
    if (msg.type === 'pick') facts.push(...deed(facts, g.step, s, msg));
    moved = true;
  }
}

// ---------- le vote ----------
/** Contre qui voter, et à quel point on y croit : { seat, sure, calm }. */
export function ballot(v, rng) {
  const { pub, me, facts, claims, calls, trust, mark } = v;
  const mind = think(v, rng);
  const camp = Object.entries(mind.camps[me]).reduce((a, b) => (b[1] > a[1] ? b : a))[0];
  const loyal = camp === 'village' && mark !== 'traitre';
  // Un monstre ne dit pas ce qu'il sait : il suit les soupçons de la table.
  const crowd = loyal ? mind : think({ pub, claims, trust }, rng);
  const told = [...facts, ...claims.flatMap((c) => c.facts)];
  const voices = (s) => calls.filter((c) => c.seat === s && !c.calm).length; // la sienne comprise : on change rarement d'avis
  const prey = facts.find((f) => f.step === 'assassin' && f.k === 'gave')?.seat;
  const worth = (s) => {
    const risk = 0.5 * mind.camps[s].tanneur + (told.some((f) => f.mark === 'peste' && f.seat === s) ? 0.5 : 0);
    if (mark === 'traitre') return mind.camps[s][camp] + 0.1 * voices(s) - risk;
    if (loyal) return crowd.monster[s] + 0.1 * voices(s) - risk;
    if (camp === 'tanneur') return -crowd.monster[s];
    if (camp === 'assassin') return s === prey ? 2 : crowd.monster[s];
    return crowd.monster[s] + 0.2 * voices(s) - 3 * mind.camps[s][camp] - risk;
  };
  const ranked = others(pub, me).map((seat) => ({ seat, sure: worth(seat), tie: rng() * 0.04 })).sort((a, b) => b.sure + b.tie - a.sure - a.tie);
  const calm = loyal && mind.calm * 0.8 > ranked[0].sure;
  return calm ? { seat: leftOf(pub, me), sure: mind.calm, calm } : { ...ranked[0], calm };
}

// ---------- la conversation ----------
/** De quoi écrire une phrase : les noms, et un choix au hasard parmi les tournures les moins récentes. */
function pen(room, g, rng) {
  const words = [...g.players, ...ROLES].map((x) => x.name);
  const bare = (text) => words.reduce((t, name) => t.replaceAll(name, '*'), text).replaceAll('d’*', 'de *');
  const said = room.chat.list.map((m) => bare(m.text));
  const pick = (options) => {
    const last = options.map((text) => said.findLastIndex((other) => other.includes(bare(text))));
    const oldest = options.filter((_, i) => last[i] === Math.min(...last));
    return oldest[Math.floor(rng() * oldest.length)];
  };
  return [(s) => g.players[s].name, pick];
}

/** Sa carte de monstre a changé de mains, d'après une annonce : ce joueur n'a plus rien à cacher, et dit tout. */
function confess(v, rng, words) {
  const { me, card, claims } = v;
  if (campOf(card) === 'village' || selfRole(v) !== card || claims.some((c) => c.seat === me && c.role === card)) return null;
  const [move] = claims.flatMap((c) => c.facts.filter((f) => c.seat !== me && f.k === 'swap' && [f.a, f.b].includes(me)).map((f) => ({ by: c.seat, to: f.a === me ? f.b : f.a })));
  if (!move || think(v, rng).camps[me].village < 0.6) return null;
  const facts = v.facts.filter((f) => f.k === 'mate' && f.tag !== 'La Chose');
  return { claim: { seat: me, role: card, facts }, text: confessLine({ role: card, ...move, mates: facts.map((f) => f.seat) }, ...words) };
}

/** Annonce sa carte et sa nuit, en laissant de côté ce qui ne tiendrait pas dans un message. */
function announce(g, s, rng, words) {
  const truth = confess(eyes(g, s), rng, words);
  if (truth) return truth;
  const all = statement(eyes(g, s), rng);
  const untapped = all.facts.filter((f) => f.tag !== 'La Chose');
  for (const facts of [all.facts, untapped, untapped.filter((f) => f.k !== 'mark' || f.seat !== s)]) {
    const claim = { ...all, facts };
    const text = claimLine(claim, ...words);
    if (text.length <= SAY_MAX) return { claim, text };
  }
  return null;
}

/** Ce qu'un joueur mis en cause a à répondre, ou null. */
function reply(g, s, rng, words) {
  const { claims, calls } = g.bots;
  const truth = confess(eyes(g, s), rng, words);
  if (truth) return truth;
  const mine = claims.find((c) => c.seat === s);
  const caught = claims.find((c) => c.seat !== s && c.facts.some((f) => f.seat === s && accuses(f)));
  const call = calls.find((c) => c.seat === s && !c.calm);
  if ((!caught && !call) || !mine.role || mine.denied) return null;
  mine.denied = true;
  return { text: denyLine({ role: mine.role, by: caught?.seat ?? call.by, moved: !caught && call.moved }, ...words) };
}

/** Dit contre qui l'on votera, si l'on y croit assez. */
function accuse(g, s, rng, words) {
  const v = eyes(g, s);
  const { seat, sure, calm } = ballot(v, rng);
  if (sure < 0.25 + rng() * 0.2) return null;
  const before = v.calls.filter((c) => c.by !== s && (calm ? c.calm : c.seat === seat && !c.calm));
  const first = calm ? { why: before.length ? 'agree' : 'calm' } : reason(v, seat);
  const why = before.length && !calm && first.why !== 'saw' && rng() < 0.6 ? { why: 'join', by: before.at(-1).by } : first;
  return { call: { by: s, seat, calm, moved: first.why === 'moved' || first.why === 'mixed' }, text: callLine({ seat, ...why }, ...words) };
}

/** Chacun annonce sa carte, puis dit contre qui il votera. Qui a quelque chose à cacher attend souvent un peu. */
function openTalk(g, rng) {
  const { bots, clock, pace } = g;
  const order = botsOf(g).map((s) => [rng() + (sideOf(eyes(g, s)) === 'village' ? 0 : 0.3), s]).sort((a, b) => a[0] - b[0]).map(([, s]) => s);
  bots.queue = [...order, ...shuffle([...order], rng)];
  bots.pace = pace * Math.min(1, ((clock.until - clock.from) * 0.7) / (bots.queue.length * 6000 * pace)); // une discussion courte va plus vite
  bots.at = clock.from + TALK.first * bots.pace;
}

function talk(room, g, now, rng) {
  const { bots } = g;
  if (!bots.queue) { openTalk(g, rng); return true; }
  if (bots.at == null || now < bots.at) return false;
  const answering = bots.replies.length > 0;
  const s = answering ? bots.replies.shift() : bots.queue.shift();
  const turn = answering ? reply : bots.claims.some((c) => c.seat === s) ? accuse : announce;
  const words = turn(g, s, rng, pen(room, g, rng));
  const heard = !!words && say(room, g, g.players[s], words.text);
  if (heard) {
    if (words.claim) bots.claims = [...bots.claims.filter((c) => c.seat !== s), words.claim];
    if (words.call) bots.calls.push(words.call);
    const named = [words.call, ...(words.claim?.facts || [])].flatMap((f) => (f && !f.calm ? [f.seat, f.a, f.b] : []));
    bots.replies.push(...new Set(named.filter((x) => x != null && x !== s && g.players[x].bot && !bots.replies.includes(x) && bots.claims.some((c) => c.seat === x))));
  }
  const more = bots.replies.length + bots.queue.length > 0;
  bots.at = more ? now + (heard ? TALK.pause + TALK.letter * words.text.length : 50) * bots.pace : null;
  return true;
}

function vote(g, now, rng) {
  const { bots, clock } = g;
  if (!bots.votes) {
    const when = () => clock.from + (VOTE[0] + rng() * (VOTE[1] - VOTE[0])) * (clock.until - clock.from);
    bots.votes = Object.fromEntries(botsOf(g).map((s) => [s, when()]));
  }
  let moved = false;
  for (const s of Object.keys(bots.votes).map(Number)) {
    if (now < bots.votes[s]) continue;
    delete bots.votes[s];
    const { key, modes: [mode] } = privateView(g, s).prompt;
    moved = act(g, s, { type: 'pick', key, mode: mode.id, targets: [ballot(eyes(g, s), rng).seat] }, now, rng) || moved;
  }
  const left = Object.values(bots.votes);
  bots.at = left.length ? Math.min(...left) : null;
  return moved;
}

// ---------- pour le créateur ----------
/**
 * Fait jouer les joueurs simulés à qui c'est le tour : à appeler après chaque changement, et à l'heure nextBot(g).
 * Retourne vrai si la partie a changé. Ils imaginent des milliers de nuits : le hasard ordinaire, bien plus rapide, leur suffit.
 */
export function playBots(room, g, now, rng = Math.random) {
  const team = botsOf(g);
  if (!team.length) return false;
  g.bots ||= {
    facts: Object.fromEntries(team.map((s) => [s, []])), claims: [], calls: [], queue: null, replies: [], at: null, pace: 1, votes: null,
    trust: seats(g).filter((s) => !g.players[s].bot), // les vrais joueurs ne peuvent pas se justifier devant eux : on les ménage
  };
  if (g.phase === 'cards') return team.map((s) => act(g, s, { type: 'ready', key: readyKey(g) }, now, rng)).some(Boolean);
  if (g.phase === 'night') return team.map((s) => night(g, s, now, rng)).some(Boolean);
  if (g.phase === 'day') return talk(room, g, now, rng);
  return g.phase === 'vote' && vote(g, now, rng);
}

/** Heure à laquelle un joueur simulé voudra parler ou voter. */
export const nextBot = (g) => g.bots?.at ?? Infinity;
