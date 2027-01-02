// Les joueurs simulés, conduits par l'appareil du créateur. Module pur, comme le moteur.
//
// Ils passent par les mêmes gestes que les vrais joueurs, act() et say(), et ne décident qu'avec ce que leur écran montrerait
// (voir mind.js). De ce qu'écrivent les vrais joueurs, ils ne comprennent que les phrases toutes prêtes (voir phrases.js et hear).
//
// g.bots : { claims: [annonces, voir mind.js], calls: [{ by, seat, calm, moved, back }] votes annoncés, ou soutiens (back),
//   asides: { siège: [faits qu'un vrai joueur dit à part] }, asked: [vrais joueurs à qui l'on a demandé leur carte], queue: [sièges qui prendront la parole],
//   replies: [{ seat, to }] ceux qui ont une réponse à faire, avant les autres ; to : la phrase d'un vrai joueur, s'il s'agit d'y répondre,
//   at: heure du prochain geste ou null, pace: rythme de la conversation, votes: { siège: heure de son vote } }
import { ROLES } from '../data.js';
import { act, publicView, privateView, readyKey, shuffle } from './engine.js';
import { say, publish, SAY_MAX } from './chatlog.js';
import { leftOf, others, seats } from './actions.js';
import { think, selfRole, campOf } from './mind.js';
import { statement, sideOf, reason, giftTo, blames, spoils } from './claims.js';
import { claimLine, callLine, denyLine, confessLine, askLine, turnLine, viewLine } from './banter.js';
import { read, truths } from './phrases.js';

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
  const { claims, calls, asides } = g.bots;
  return {
    pub: publicView(g), me: s, card, mark, art, facts: g.facts[s], calls,
    claims: claims.map((c) => ({ ...c, facts: [...c.facts, ...(asides[c.seat] || [])] })), asides: Object.values(asides).flat(),
    trust: seats(g).filter((x) => !g.players[x].bot && !claims.some((c) => c.seat === x)), // un vrai joueur ne sait peut-être pas leur parler : on le ménage
  };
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
  for (let moved = false; ; moved = true) {
    const { prompt } = privateView(g, s);
    if (!prompt || prompt.picked) return moved; // un choix de groupe déjà fait par un autre est respecté
    if (!act(g, s, { ...nightMove(eyes(g, s), prompt, g.step, rng), key: prompt.key }, now, rng)) return moved;
  }
}

// ---------- le vote ----------
/**
 * Contre qui voter, et à quel point on y croit : { seat, sure, calm, faith, ward } ; faith[s] : les chances que l'annonce de s soit vraie,
 * ward : qui pointer quand on est le Garde du corps, puisque son doigt protège.
 */
export function ballot(v, rng) {
  const { pub, me, facts, claims, asides, calls, trust, mark } = v;
  const mind = think(v, rng);
  const camp = Object.entries(mind.camps[me]).reduce((a, b) => (b[1] > a[1] ? b : a))[0];
  const loyal = camp === 'village' && mark !== 'traitre';
  // Un monstre ne dit pas ce qu'il sait : il suit les soupçons de la table.
  const crowd = loyal ? mind : think({ pub, claims, trust }, rng);
  const told = [...facts, ...asides, ...claims.flatMap((c) => c.facts)];
  const voices = (s) => calls.reduce((sum, c) => sum + (c.seat !== s || c.calm ? 0 : c.back ? -1 : 1), 0); // la sienne comprise : on change rarement d'avis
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
  // Un des siens, surtout si la table le menace ; un adversaire si l'on porte la marque du Traître, pour que le sort tombe sur les siens.
  const shelter = (s) => (mind.camps[s][camp] - 0.5) * (1 + Math.max(0, voices(s))) * (mark === 'traitre' ? -1 : 1);
  const guard = !calm && selfRole({ ...v, mark: null }) === 'gardeducorps'; // une morsure change de camp, pas de pouvoir
  const ward = guard ? others(pub, me).reduce((a, b) => (shelter(b) > shelter(a) ? b : a)) : undefined;
  return { ...(calm ? { seat: leftOf(pub, me), sure: mind.calm } : ranked[0]), calm, faith: crowd.faith, ward };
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

/** Ce qu'une annonce fait arriver à la carte de ce joueur : { by, to } si elle est passée chez un autre, { by, got } si on l'a remplacée, ou null. */
function moveOf(s, { seat: by, facts }) {
  const swap = facts.find((f) => f.k === 'swap' && [f.a, f.b].includes(s));
  const got = giftTo(s, facts);
  return swap ? { by, to: swap.a === s ? swap.b : swap.a } : got ? { by, got } : null;
}

/** Sa carte de monstre a changé de mains, d'après une annonce : ce joueur n'a plus rien à cacher, et dit tout. */
function confess(v, rng, words) {
  const { me, card, claims } = v;
  if (campOf(card) === 'village' || selfRole(v) !== card || claims.some((c) => c.seat === me && c.role === card)) return null;
  const move = claims.filter((c) => c.seat !== me).map((c) => moveOf(me, c)).find(Boolean);
  if (!move || think(v, rng).camps[me].village < 0.6) return null;
  const all = v.facts.filter((f) => f.k === 'mate' && f.tag !== 'La Chose');
  return [all, []].map((facts) => ({ seat: me, role: card, facts, move })).map((claim) => ({ claim, text: tellAgain(claim, words) })).find(({ text }) => text.length <= SAY_MAX);
}

/** Dit, ou redit, ce que l'on a avoué (move) ou annoncé, au plus court si cela ne tenait pas dans un message. */
function tellAgain({ seat, role, facts, move }, [name, pick]) {
  const line = (choose) => (move ? confessLine({ role, ...move, mates: facts.map((f) => f.seat) }, name, choose) : claimLine({ seat, role, facts }, name, choose));
  const text = line(pick);
  return text.length <= SAY_MAX ? text : line((options) => options.reduce((a, b) => (b.length < a.length ? b : a)));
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
  const caught = claims.find((c) => c.seat !== s && blames(c, s));
  const spoiled = claims.some((c) => c.seat !== s && spoils(c, s));
  const call = calls.find((c) => c.seat === s && !c.calm && !c.back);
  if ((!caught && !spoiled && !call) || !mine.role || mine.denied) return null;
  mine.denied = true;
  if (campOf(mine.role) !== 'village') return { text: tellAgain(mine, words) };
  return { text: denyLine({ role: mine.role, by: caught?.seat ?? call?.by, moved: !caught && (spoiled || call.moved) }, ...words) };
}

/** La carte qu'une annonce prête à ce joueur, ou undefined si elle n'en dit rien. */
function cardOf(s, { seat, facts }) {
  const taken = facts.some((f) => f.k === 'swap' && f.a === seat && f.b === s) && facts.find((f) => f.k === 'seat' && f.seat === seat);
  const seen = taken || facts.find((f) => f.seat === s && (f.k === 'seat' || (f.k === 'mate' && f.tag !== 'Pouce levé')));
  return seen && (seen.role || { 'Franc-maçon': 'francmacon', 'La Chose': 'chose' }[seen.tag] || 'loupgarou');
}

/** Répond à un vrai joueur, qui vient de l'interroger, de l'accuser, de prendre sa défense ou de parler de sa carte. to : voir hear. */
function answer(g, s, rng, words, to) {
  const { by, call, back, ask, judge, facts } = to;
  if (back === s) return { text: viewLine({ view: 'thanks', by }, ...words) };
  const v = eyes(g, s);
  const truth = confess(v, rng, words);
  if (truth) return truth;
  const mine = g.bots.claims.find((c) => c.seat === s);
  const card = cardOf(s, { seat: by, facts });
  const move = moveOf(s, { seat: by, facts });
  const concerned = ask === s || call?.seat === s || card || move;
  if (concerned && !mine) return announce(g, s, rng, words);
  if (ask === s) return { text: tellAgain(mine, words) };
  if (!concerned || !mine.role) return judge === s ? accuse(g, s, rng, words, to) : null;
  const { role } = mine;
  if (card === role) return { text: viewLine({ view: 'confirm', by, role }, ...words) };
  if (campOf(role) !== 'village') return { text: tellAgain(mine, words) }; // une carte de monstre déjà avouée
  if (card || !move) return { text: denyLine({ role, by, moved: false }, ...words) };
  if (move.got === role && v.pub.deck[role] === 1) return { text: viewLine({ view: 'twice', by, role }, ...words) };
  if (think(v, rng).faith[by] < 0.5) return accuse(g, s, rng, words, { ...to, doubt: true });
  if (spoils({ facts }, s)) return { text: denyLine({ role, by, moved: true }, ...words) };
  return { text: viewLine({ view: move.to != null ? 'moved' : move.got === role ? 'regift' : 'gift', by, seat: move.to, role, got: move.got }, ...words) };
}

/** Dit contre qui l'on votera, si l'on y croit assez. to : ce que vient de dire un vrai joueur, qui mérite au moins un avis. */
function accuse(g, s, rng, words, to) {
  const v = eyes(g, s);
  const { seat, sure, calm, faith } = ballot(v, rng);
  const last = v.calls.find((c) => c.by === s);
  const again = last && last.seat === seat && last.calm === calm;
  const apt = !to || (to.call?.calm ?? false) === calm && [to.by, to.call?.seat, ...to.facts.flatMap((f) => [f.seat, f.a, f.b])].includes(seat); // dans le sujet
  if (apt && !again && sure >= (to?.call ? 0 : 0.25 + rng() * 0.2)) {
    const before = v.calls.filter((c) => c.by !== s && !c.back && (calm ? c.calm : c.seat === seat && !c.calm));
    let first = calm ? { why: before.length ? 'agree' : 'calm' } : reason(v, seat);
    if (!first.why && faith[seat] < 0.1 && v.claims.some((c) => c.seat === seat)) first = { why: 'false' };
    const guard = !calm && v.claims.some((c) => c.seat === s && c.role === 'gardeducorps'); // vrai ou faux, il ne dira pas qu'il pointe un suspect
    const why = guard ? { why: 'guard' } : before.length && !calm && !['saw', 'false'].includes(first.why) && rng() < 0.6 ? { why: 'join', by: before.at(-1).by } : first;
    const text = callLine({ seat, ...why }, ...words);
    const turn = last ? `${turnLine(words[1])} ${text}` : text;
    return { call: { by: s, seat, calm, moved: first.why === 'moved' || first.why === 'mixed' }, text: turn.length <= SAY_MAX ? turn : text };
  }
  if (!to) return null;
  const { by, call, aside } = to;
  const ours = [s, ...v.facts.filter((f) => f.k === 'mate' && ['Loup-Garou', 'Vampire'].includes(f.tag)).map((f) => f.seat)];
  const hurt = ours.some((x) => blames(to, x) || spoils(to, x)); // on ne donne pas raison à qui accuse les siens
  if (!call) return { text: viewLine({ view: aside ? 'noted' : faith[by] > 0.6 && !hurt && !to.doubt ? 'believe' : 'doubt', by }, ...words) };
  if (call.calm) return { text: calm ? callLine({ seat, why: 'agree' }, ...words) : viewLine({ view: 'danger', by }, ...words) };
  return { text: viewLine({ view: call.seat === seat ? 'same' : 'other', by, seat: call.seat }, ...words) };
}

/** Le vrai joueur à qui demander sa carte, s'il en reste un qui n'a rien dit, et s'il n'y a pas déjà eu assez de questions. */
const invite = (g) => {
  const { asked, claims } = g.bots;
  return asked.length < botsOf(g).length ? seats(g).find((x) => !g.players[x].bot && !asked.includes(x) && !claims.some((c) => c.seat === x)) : undefined;
};
const ask = (g, s, rng, words) => ({ ask: invite(g), text: askLine(invite(g), ...words) });

/** Chacun annonce sa carte, puis dit contre qui il votera. Qui a quelque chose à cacher attend souvent un peu. */
function openTalk(g, rng) {
  const { bots, clock, pace } = g;
  const order = botsOf(g).map((s) => [rng() + (sideOf(eyes(g, s)) === 'village' ? 0 : 0.3), s]).sort((a, b) => a[0] - b[0]).map(([, s]) => s);
  bots.queue = [...order, ...shuffle([...order], rng)];
  bots.pace = pace * Math.min(1, ((clock.until - clock.from) * 0.7) / (bots.queue.length * 6000 * pace)); // une discussion courte va plus vite
  bots.at = clock.from + TALK.first * bots.pace;
}

/** Retient un vote annoncé, ou un soutien : on ne vote que contre une personne à la fois. */
const cast = (bots, call) => { bots.calls = [...bots.calls.filter((c) => c.by !== call.by || (c.seat !== call.seat && (c.back || call.back))), call]; };

function talk(room, g, now, rng) {
  const { bots } = g;
  if (!bots.queue) { openTalk(g, rng); return true; }
  if (bots.at == null || now < bots.at) return false;
  const next = bots.replies.shift();
  const s = next ? next.seat : bots.queue.shift();
  const spoken = bots.claims.some((c) => c.seat === s);
  const turn = next?.to ? answer : next ? reply : !spoken ? announce : bots.queue.every((x) => bots.claims.some((c) => c.seat === x)) && invite(g) != null ? ask : accuse;
  const words = turn(g, s, rng, pen(room, g, rng), next?.to);
  const heard = !!words && say(room, g, g.players[s], words.text);
  if (heard) {
    if (words.claim) {
      bots.claims = [...bots.claims.filter((c) => c.seat !== s), words.claim];
      if (next && !spoken) bots.queue.splice(bots.queue.indexOf(s), 1); // il a parlé plus tôt que prévu
    }
    if (words.call) cast(bots, words.call);
    if (words.ask != null) { bots.asked.push(words.ask); bots.queue.push(s); } // son tour reviendra
    const named = [words.call, ...(words.claim?.facts || [])].flatMap((f) => (f && !f.calm ? [f.seat, f.a, f.b] : []));
    bots.replies.push(...[...new Set(named)].filter((x) => x != null && x !== s && g.players[x].bot && !bots.replies.some((r) => r.seat === x) && bots.claims.some((c) => c.seat === x)).map((seat) => ({ seat })));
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
    const { seat, ward = seat } = ballot(eyes(g, s), rng);
    moved = act(g, s, { type: 'pick', key, mode: mode.id, targets: [ward] }, now, rng) || moved;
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
  g.bots ||= { claims: [], calls: [], asides: {}, asked: [], queue: null, replies: [], at: null, pace: 1, votes: null };
  if (g.phase === 'cards') return team.map((s) => act(g, s, { type: 'ready', key: readyKey(g) }, now, rng)).some(Boolean);
  if (g.phase === 'night') return team.map((s) => night(g, s, now, rng)).some(Boolean);
  if (g.phase === 'day') return talk(room, g, now, rng);
  return g.phase === 'vote' && vote(g, now, rng);
}

/** Heure à laquelle un joueur simulé voudra parler ou voter. */
export const nextBot = (g) => g.bots?.at ?? Infinity;

/**
 * Un vrai joueur dit une phrase toute prête : elle est publiée, et les joueurs simulés en tiennent compte, jusque dans leur vote.
 * Ceux dont elle parle lui répondent, puis un autre donne son avis (judge). Retourne vrai si le message est publié.
 */
export function hear(room, g, s, phrase, id, now, rng = Math.random) {
  const { bots } = g;
  const said = bots && (g.phase === 'day' || g.phase === 'vote') ? read(phrase, publicView(g), s) : null;
  if (!publish(room, g, g.players[s], said?.text, id)) return false;
  const { claim, call, back, ask, facts: aside } = said;
  const facts = claim?.facts || aside || [];
  if (aside) bots.asides[s] = [...(bots.asides[s] || []).filter((f) => f.step !== aside[0].step), ...aside];
  if (claim) {
    const before = bots.claims.find((c) => c.seat === s);
    const turns = (before?.turns || 0) + (before && before.role !== claim.role ? 1 : 0);
    bots.claims = [...bots.claims.filter((c) => c !== before), { seat: s, ...claim, turns }];
  }
  if (call) cast(bots, { by: s, moved: false, ...call });
  if (back != null) cast(bots, { by: s, seat: back, calm: false, back: true });
  if (g.phase !== 'day') return true;
  const named = [ask, back, call && !call.calm ? call.seat : null, ...facts.flatMap((f) => [f.seat, f.a, f.b])];
  const team = botsOf(g).filter((x) => named.includes(x));
  const spoken = shuffle(botsOf(g).filter((x) => bots.claims.some((c) => c.seat === x)), rng);
  const free = spoken.filter((x) => !team.includes(x));
  const rival = claim && free.find((x) => bots.claims.some((c) => c.seat === x && c.role === claim.role)); // il annonce la même carte
  const judge = claim || call || aside ? rival ?? free[0] ?? spoken[0] : undefined;
  const to = { by: s, call, back, ask, judge, facts, aside: !!aside };
  const answers = [...new Set([...team, ...(judge == null ? [] : [judge])])].map((seat) => ({ seat, to }));
  bots.replies.push(...answers);
  if (answers.length) bots.at = Math.max(bots.at ?? 0, now + TALK.pause * bots.pace);
  return true;
}

/** Les phrases qu'un vrai joueur trouve déjà remplies : sa nuit telle qu'elle s'est passée, ou rien s'il joue contre le Village. */
export function hints(g, s) {
  const v = eyes(g, s);
  return sideOf(v) === 'village' ? truths(v) : { carte: { k: 'carte' } };
}
