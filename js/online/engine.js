// Moteur d'une partie en ligne. Module pur : ni écran, ni réseau, ni horloge (l'heure est toujours passée en paramètre).
//
// Il ne tourne que chez le créateur, seul à détenir l'état complet `g`.
// Les joueurs ne reçoivent que publicView(g), et privateView(g, s) pour leur propre siège.
import { ROLES, WOLF_IDS, VAMPIRE_IDS } from '../data.js';
import { buildSequence, makeContext, totalCards, MIN_PLAYERS, MAX_PLAYERS } from '../sequence.js';
import { intonate } from '../voice.js';
import { ACTIONS, ask, seats, others, nameOf, roleName } from './actions.js';
import { observe, deed, selfRole } from './mind.js';
import { outcome } from './outcome.js';
import { TALE } from './tale.js';

export const LIMITS = { act: [5, 30], talk: [1, 15], look: 90, vote: 40 }; // secondes, sauf talk en minutes
export const DEFAULT_SETTINGS = { act: 7, talk: 5 };
const LONG_CALL = 6500; // au-delà, la consigne mord sur le temps d'action…
const REST_MIN = 3000; // … mais il reste toujours ces trois secondes
export const TEMPO = 1.15; // débit de la voix en ligne : un peu plus vif qu'autour d'une vraie table

/** Cartes qu'il manque au paquet (négatif : cartes en trop) : une par joueur, trois au milieu. */
export const cardsMissing = (playerCount, deck) => playerCount + 3 - totalCards(deck);

/** Ce qui empêche de démarrer, ou null si tout est prêt. */
export function blocker(playerCount, deck) {
  const missing = cardsMissing(playerCount, deck);
  if (playerCount < MIN_PLAYERS) return `Il faut au moins ${MIN_PLAYERS} joueurs.`;
  if (playerCount > MAX_PLAYERS) return `La table accueille ${MAX_PLAYERS} joueurs au maximum.`;
  if (missing > 0) return `Il manque ${missing} carte${missing > 1 ? 's' : ''} dans le paquet.`;
  if (missing < 0) return `Il y a ${-missing} carte${missing < -1 ? 's' : ''} en trop dans le paquet.`;
  return null;
}

/** Hasard équitable, sans biais, d'après le générateur cryptographique du navigateur. */
export function cryptoRandom() {
  return crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
}

export function shuffle(list, rng) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

// ---------- déroulé ----------

/** Durée d'une réplique dite par la synthèse vocale, en millisecondes. Un peu large, pour ne jamais se faire couper. */
export function lineMs({ text, kind, role }) {
  return Math.round(intonate(text, kind, role, { speed: TEMPO }).reduce((ms, seg) => ms + (seg.text.length * 72) / seg.rate + seg.pause, 500));
}

/** Regroupe les répliques du dépliant par étape : [{ id, role, title, phase, lines: [réplique | null] }], null = temps d'action. */
function nightSteps(deck) {
  const steps = [];
  for (const e of buildSequence(deck)) {
    if (steps.at(-1)?.id !== e.step) steps.push({ id: e.step, role: e.role, title: e.title, phase: e.phase, lines: [] });
    steps.at(-1).lines.push(e.type === 'wait' ? null : { text: e.text, kind: e.kind, role: e.role });
  }
  return steps.filter((s) => s.id !== 'reveil'); // le réveil ouvre la phase Jour
}

/**
 * Cale les répliques sur l'horloge commune.
 * clock : { start, lines: [{ text, kind, role, tale, at }], from, until, end }
 * from : début du temps d'action ; until : sa fin annoncée ; end : passage à la suite.
 */
function setClock(g, now, lines, actMs) {
  const ms = (x) => Math.round(x * g.pace);
  const waits = lines.filter((l) => l === null).length;
  const clock = { start: now, lines: [], from: now, until: 0, end: 0 };
  let t = now + ms(500);
  let seen = 0;
  for (const line of lines) {
    if (line === null) {
      seen++;
      if (seen < waits) { t += ms(1500); continue; } // seul le dernier temps d'attente sert à agir
      t += ms(actMs);
      clock.until = t;
      continue;
    }
    if (!line.tale && !clock.called) { clock.called = true; clock.from = t; }
    clock.lines.push({ ...line, at: t });
    t += ms(lineMs(line));
  }
  delete clock.called;
  clock.end = t;
  clock.until ||= t;
  g.clock = clock;
}

/** On peut agir dès l'appel : plus la consigne est longue à dire, moins il faut attendre ensuite. */
function restMs(lines, act) {
  const call = lines.filter((l) => l && l.kind !== 'sleep').reduce((sum, l) => sum + lineMs(l), 0);
  return Math.max(REST_MIN, act * 1000 - Math.max(0, call - LONG_CALL));
}

const tale = (id) => ({ text: TALE[id], kind: 'body', role: 'narrator', tale: true });

/** Durée de la nuit, en millisecondes, pour un paquet et un temps d'action donnés. */
export function nightMs(deck, act) {
  return nightSteps(deck).reduce((sum, step) => {
    const draft = { pace: 1 };
    setClock(draft, 0, [tale(step.id), ...step.lines], restMs(step.lines, act));
    return sum + draft.clock.end;
  }, 0);
}

const blankPrivate = () => ({ mark: null, art: null, prompt: null, see: { seats: {}, center: {}, marks: {} }, tags: {}, note: '', log: [] });

export function newGame({ round, players, deck, settings, pace = 1 }, now, rng = cryptoRandom) {
  const problem = blocker(players.length, deck);
  if (problem) throw new Error(problem);
  const n = players.length;
  const counts = ROLES.filter((r) => deck[r.id] > 0).map((r) => [r.id, deck[r.id]]); // toujours dans le même ordre
  const pack = shuffle(counts.flatMap(([id, count]) => Array(count).fill(id)), rng);
  if (deck.loupalpha) pack.push('loupgarou'); // carte supplémentaire du Loup alpha, à part au milieu
  const g = {
    v: 1, round, phase: 'cards', step: 'cartes', pace, seq: 0, i: -1,
    players: players.map(({ id, name, bot }) => ({ id, name, ...(bot && { bot }) })), // bot : joueur simulé (voir bots.js)
    deck: Object.fromEntries(counts), settings: { ...DEFAULT_SETTINGS, ...settings },
    cards: pack.map((role) => ({ role, copied: null, turned: null, marked: false })),
    at: Array.from({ length: n }, (_, s) => s), // siège → carte
    center: Array.from({ length: pack.length - n }, (_, c) => n + c),
    first: pack.slice(0, n), // rôle distribué
    role: pack.slice(0, n), // rôle joué cette nuit (le Copycat en change)
    marks: makeContext(deck).marks ? Array(n).fill('clarte') : null,
    art: Array(n).fill(null),
    fear: Array(n).fill(false),
    stirred: Array(n).fill(false),
    shown: Array(n).fill(false),
    ready: Array(n).fill(false),
    votes: Array(n).fill(null),
    steps: nightSteps(deck), awake: [], pack: null, held: null,
    priv: Array.from({ length: n }, blankPrivate),
    facts: Array.from({ length: n }, () => []), // ce que chacun retient de sa nuit, en faits (voir mind.js)
    story: [], result: null,
  };
  g.first.forEach((role, s) => g.priv[s].log.push({ step: 'cartes', text: `Ta carte de départ : ${roleName(role)}.` }));
  setClock(g, now, [tale('cartes'), null], LIMITS.look * 1000);
  return g;
}

// ---------- étapes de la nuit ----------

const current = (g) => (g.phase === 'night' ? g.steps[g.i] : null);
const actorsOf = (g, step) => (ACTIONS[step.id]?.who(g) || []);

function openStep(g, now, rng) {
  const step = g.steps[g.i];
  const action = ACTIONS[step.id];
  g.step = step.id;
  g.awake = [];
  setClock(g, now, [tale(step.id), ...step.lines], restMs(step.lines, g.settings.act));
  if (!action) return;
  const called = actorsOf(g, step);
  const afraid = step.phase === 'night' && step.id !== 'marques' ? called.filter((s) => g.fear[s]) : [];
  const awake = called.filter((s) => !afraid.includes(s));
  g.awake = awake;
  awake.forEach((s) => action.open(g, s, awake, rng));
  action.aside?.(g, awake);
  witness(g);
  afraid.forEach((s) => {
    const text = 'La peur te cloue au lit : tu n’ouvres pas les yeux.';
    g.priv[s].note = text;
    g.priv[s].log.push({ step: g.step, text });
    g.story.push({ step: g.step, text: `La marque de Peur retient ${nameOf(g, s)} (${roleName(g.role[s])}) au fond de son lit.` });
  });
}

/** Chacun retient ce que la table lui montre en ce moment. */
const witness = (g) => seats(g).forEach((s) => observe(g.facts[s], publicView(g), privateView(g, s)));

/** Applique le choix d'un joueur, qui s'en souviendra. */
function choose(g, s, choice, rng) {
  const { step } = g;
  ACTIONS[step].pick(g, s, choice, rng);
  g.facts[s].push(...deed(g.facts[s], step, s, choice));
  witness(g);
}

const sample = (list, n, rng) => shuffle([...list], rng).slice(0, n);

/** Fin du temps : on applique les choix de groupe, et le sort tranche les actions obligatoires restées sans réponse. */
function closeStep(g, rng) {
  const step = current(g);
  const action = ACTIONS[step.id];
  if (action) {
    if (action.settle) {
      const open = g.awake.map((s) => g.priv[s].prompt).find((p) => p?.live);
      if (open) {
        const target = open.picked?.targets[0] ?? sample(open.modes[0].from, 1, rng)[0];
        if (!open.picked) {
          g.awake.forEach((s) => { late(g, s); g.priv[s].prompt.picked = { mode: open.modes[0].id, targets: [target] }; });
          witness(g);
        }
        action.settle(g, g.awake, target, rng);
      }
    }
    for (const s of seats(g)) {
      for (let p = g.priv[s].prompt; p && !p.live && !p.skip; p = g.priv[s].prompt) {
        const mode = p.modes[0];
        late(g, s);
        choose(g, s, { mode: mode.id, targets: sample(mode.from, mode.n, rng) }, rng);
      }
      if (g.priv[s].prompt?.skip) tellIdle(g, s);
    }
  }
  clearTable(g);
}

/** Raconte qu'un rôle n'a rien fait, sauf si l'étape a déjà quelque chose à raconter. */
function tellIdle(g, s) {
  if (g.story.at(-1)?.step !== g.step) g.story.push({ step: g.step, text: `${nameOf(g, s)} (${roleName(g.role[s])}) préfère ne rien faire.` });
}

const late = (g, s) => g.priv[s].log.push({ step: g.step, text: 'Temps écoulé : le sort a choisi pour toi.' });

/** On referme les yeux : plus rien de la nuit n'est visible, sauf dans le carnet. */
function clearTable(g) {
  for (const p of g.priv) Object.assign(p, { prompt: null, see: { seats: {}, center: {}, marks: {} }, tags: {}, note: '' });
}

function openDay(g, now) {
  g.phase = 'day';
  g.step = 'reveil';
  const min = g.settings.talk;
  g.art.forEach((a, s) => { g.priv[s].art = a; });
  setClock(g, now, [
    tale('reveil'),
    { text: 'Réveillez-vous tous et ouvrez les yeux.', kind: 'all', role: 'narrator' },
    { text: `Vous avez maintenant ${min} minute${min > 1 ? 's' : ''} pour discuter entre vous.`, kind: 'all', role: 'narrator' },
    null,
  ], min * 60000);
  g.clock.from = g.clock.until - Math.round(min * 60000 * g.pace);
}

function openVote(g, now) {
  g.phase = 'vote';
  g.step = 'vote';
  setClock(g, now, [tale('vote'), { text: 'À 3, pointez tous un joueur du doigt : 1, 2, 3 !', kind: 'all', role: 'narrator' }, null], LIMITS.vote * 1000);
  g.voteEnd = g.clock.end;
  const inDeck = (ids) => g.cards.some((c) => ids.includes(c.role));
  const text = inDeck(WOLF_IDS) && inDeck(VAMPIRE_IDS)
    ? 'Qui faut-il éliminer, en secret ? Si les trois camps sont à table, les deux plus désignés meurent.'
    : 'Qui faut-il éliminer ? Ton vote reste secret jusqu’à ce que tout le monde ait voté.';
  // Le Garde du corps sauve qui il pointe : on le rappelle à qui pense l'être, sans rien lui apprendre de sa nuit.
  const guard = (s) => selfRole({ me: s, card: g.first[s], art: g.priv[s].art, facts: g.facts[s] }) === 'gardeducorps';
  seats(g).forEach((s) => ask(g, s, {
    text: guard(s) ? 'Garde du corps, qui veux-tu protéger ? La personne que tu pointes ne peut pas mourir, et ton choix reste secret jusqu’à la fin du vote.' : text,
    modes: [{ id: 'vote', zone: 'seat', from: others(g, s), n: 1 }], live: true,
  }));
}

function openEnd(g, now) {
  clearTable(g);
  g.phase = 'end';
  g.step = 'fin';
  g.result = outcome(g);
  g.clock = { start: now, lines: [], from: now, until: 0, end: 0 }; // plus rien à attendre
}

/** Passe à la suite. À appeler quand l'heure g.clock.end est atteinte. */
export function advance(g, now, rng = cryptoRandom) {
  if (g.phase === 'cards' || g.phase === 'night') {
    if (g.phase === 'night') closeStep(g, rng);
    g.phase = 'night';
    g.i++;
    if (g.i < g.steps.length) openStep(g, now, rng); else openDay(g, now);
  } else if (g.phase === 'day') openVote(g, now);
  else if (g.phase === 'vote') openEnd(g, now);
}

/** Le créateur prolonge la discussion d'une minute. */
export function extendTalk(g, now) {
  if (g.phase !== 'day') return;
  g.clock.until = Math.max(g.clock.until, now) + Math.round(60000 * g.pace);
  g.clock.end = g.clock.until;
}

/** Le créateur lance le vote sans attendre la fin de la discussion. */
export function callVote(g, now) {
  if (g.phase === 'day') openVote(g, now);
}

// ---------- gestes des joueurs ----------

/**
 * Applique un geste envoyé par un joueur. Tout ce qui vient du réseau est vérifié ici :
 * un geste hors de propos, en retard ou mal formé est ignoré. Retourne vrai si la partie a changé.
 */
export function act(g, s, msg, now, rng = cryptoRandom) {
  if (!msg || typeof msg !== 'object' || !g.priv[s]) return false;
  if (msg.type === 'ready') {
    if (g.phase !== 'cards' || msg.key !== readyKey(g) || g.ready[s]) return false;
    g.ready[s] = true;
    if (g.ready.every(Boolean)) g.clock.end = g.clock.until = Math.min(g.clock.end, now + Math.round(1200 * g.pace));
    return true;
  }
  const p = g.priv[s].prompt;
  if (!p || msg.key !== p.key) return false;
  const action = ACTIONS[g.step];
  if (msg.type === 'skip') {
    if (!p.skip) return false;
    g.priv[s].prompt = null;
    action.pass?.(g, s, p);
    if (!g.priv[s].prompt) {
      g.priv[s].note ||= 'Tu refermes les yeux.';
      tellIdle(g, s);
    }
    return true;
  }
  if (msg.type === 'unpick') { // on retire sa voix : le vote reprend le temps qu'il lui restait
    if (g.phase !== 'vote' || !p.picked) return false;
    p.picked = null;
    g.votes[s] = null;
    g.clock.end = g.clock.until = g.voteEnd;
    return true;
  }
  if (msg.type !== 'pick') return false;
  const mode = p.modes.find((m) => m.id === msg.mode);
  const targets = msg.targets;
  const valid = mode && Array.isArray(targets) && targets.length === mode.n
    && new Set(targets).size === targets.length && targets.every((t) => mode.from.includes(t));
  if (!valid) return false;
  if (g.phase === 'vote') {
    p.picked = { mode: mode.id, targets: [...targets] };
    [g.votes[s]] = targets;
    // Tout le monde a pointé : on laisse cinq secondes pour changer d'avis, puis on révèle.
    if (g.votes.every((v) => v != null)) g.clock.end = g.clock.until = Math.min(g.clock.end, now + Math.round(5000 * g.pace));
    return true;
  }
  if (p.live) { // choix commun : il s'affiche chez tous ceux qui sont éveillés
    for (const x of g.awake) if (g.priv[x].prompt?.live) g.priv[x].prompt.picked = { mode: mode.id, targets: [...targets], by: s };
    witness(g);
    return true;
  }
  choose(g, s, { mode: mode.id, targets: [...targets] }, rng);
  return true;
}

export const readyKey = (g) => `${g.round}.cartes`;

/** Repère commun aux deux vues d'un même instant : elles voyagent séparément, l'une peut arriver avant l'autre. */
const moment = (g) => `${g.round}.${g.phase}.${g.phase === 'night' ? g.i : ''}`;

// ---------- ce que voit chacun ----------

/** Vue commune à toute la table. Rien ici ne doit trahir une carte, une marque ou un choix. */
export function publicView(g) {
  const where = (flags) => seats(g).filter((s) => flags[s]);
  return {
    v: 1, phase: g.phase, round: g.round, moment: moment(g),
    players: g.players, deck: g.deck, settings: g.settings, marks: !!g.marks, center: g.center.length,
    steps: g.steps.map(({ id, role, title, phase }) => ({ id, role, title, phase })),
    i: g.phase === 'night' ? g.i : -1,
    clock: g.clock,
    ready: g.phase === 'cards' ? where(g.ready) : [],
    voted: g.phase === 'vote' ? seats(g).filter((s) => g.votes[s] != null) : [],
    // Les cartes retournées et les artefacts ne se découvrent qu'au réveil.
    shown: g.phase === 'day' || g.phase === 'vote' ? Object.fromEntries(where(g.shown).map((s) => [s, g.cards[g.at[s]].role])) : {},
    arts: g.phase === 'day' || g.phase === 'vote' ? where(g.art) : [],
    result: g.result, story: g.phase === 'end' ? g.story : [],
  };
}

/** Vue d'un seul joueur : sa carte de départ, ce qu'il apprend et ce qu'on lui demande. */
export function privateView(g, s) {
  const p = g.priv[s];
  return {
    moment: moment(g), seat: s, card: g.first[s], mark: p.mark, art: p.art, readyKey: readyKey(g),
    awake: g.phase === 'night' && g.awake.includes(s),
    prompt: p.prompt, see: p.see, tags: p.tags, note: p.note, log: p.log,
  };
}
