// Dénouement : qui est vraiment qui, qui meurt, qui gagne. Module pur.
// L'ordre des questions est celui du dépliant du maître du jeu (js/winner.js) ; ici, l'appli connaît les réponses.
import { WOLF_IDS, VAMPIRE_IDS } from '../data.js';
import { ARTIFACTS, seats, nameOf } from './actions.js';
import * as Winner from '../winner.js';

/**
 * Identité de chaque siège à la fin de la nuit, d'après la carte, la marque et l'artefact posés devant lui.
 * Priorité : artefact, puis marque du Vampire, puis carte (avec ce qu'elle est devenue pendant la nuit).
 */
export function identities(g) {
  const list = seats(g).map((s) => {
    const card = g.cards[g.at[s]];
    const forced = g.art[s] && ARTIFACTS[g.art[s]].role;
    let role = forced || card.turned || card.copied || card.role;
    // Copycat ou Assassin arrivé du milieu pendant la nuit, sans avoir joué : simple Villageois.
    if (role === 'copycat' || (role === 'assassin' && !card.marked)) role = 'villageois';
    const bitten = !forced && g.marks?.[s] === 'vampire';
    const vampire = bitten || VAMPIRE_IDS.includes(role);
    const wolf = !vampire && WOLF_IDS.includes(role);
    const tanner = !bitten && role === 'tanneur';
    const assassin = !bitten && role === 'assassin';
    return { card: card.role, role, bitten, vampire, wolf, tanner, assassin, hunter: role === 'chasseur', team: 'village' };
  });
  const clan = list.some((f) => f.vampire);
  for (const f of list) {
    if (f.vampire || (f.role === 'renfield' && clan)) f.team = 'vampires';
    else if (f.wolf) f.team = 'wolves';
    else if (f.tanner) f.team = 'tanneur';
    else if (f.assassin) f.team = 'assassin';
  }
  return list;
}

/** Morts : le vote, puis les réactions en chaîne du Chasseur et des amoureux. */
function deaths(g, who, threeTeams) {
  const counts = seats(g).map((s) => g.votes.filter((v) => v === s).length);
  const max = Math.max(...counts);
  const dead = new Map();
  let spared = []; // ex æquo à la deuxième place d'une bataille épique
  const shots = []; // tirs des Chasseurs morts, même sur quelqu'un qui mourait déjà
  if (max >= 2) { // une voix chacun : personne ne meurt
    const top = seats(g).filter((s) => counts[s] === max);
    top.forEach((s) => dead.set(s, { seat: s, why: 'vote' }));
    if (threeTeams && top.length === 1) { // bataille épique : le deuxième plus désigné meurt aussi, même avec une seule voix
      const second = Math.max(...counts.filter((_, s) => s !== top[0]));
      const next = seats(g).filter((s) => s !== top[0] && counts[s] === second);
      // Règle de la maison : une égalité à la deuxième place ne tue personne (la règle officielle élimine tous les ex æquo).
      if (second > 0 && next.length === 1) dead.set(next[0], { seat: next[0], why: 'vote' });
      else if (second > 0) spared = next;
    }
  }
  const lovers = seats(g).filter((s) => g.marks?.[s] === 'amour');
  // Une Map se parcourt en incluant les morts ajoutés en route : la chaîne se déroule toute seule.
  for (const s of dead.keys()) {
    const target = g.votes[s] ?? null;
    if (who[s].hunter) shots.push({ by: s, seat: target });
    if (who[s].hunter && target != null && !dead.has(target)) dead.set(target, { seat: target, why: 'chasseur', by: s });
    if (lovers.length === 2 && lovers.includes(s)) {
      const partner = lovers.find((x) => x !== s);
      if (!dead.has(partner)) dead.set(partner, { seat: partner, why: 'amour', by: s });
    }
  }
  return { counts, dead, shots, spared };
}

function winningTeams(g, who, dead) {
  const any = (test) => who.some(test);
  const fell = (test) => who.some((f, s) => dead.has(s) && test(f, s));
  const wolves = any((f) => f.wolf);
  const vampires = any((f) => f.vampire);
  const monster = (f) => f.wolf || f.vampire;
  const cfg = {
    mode: wolves && vampires ? 'epic' : 'classic',
    monsters: wolves ? 'wolves' : vampires ? 'vampires' : 'monsters',
    hunter: false, love: false, // déjà résolus dans deaths()
    assassin: any((f) => f.assassin),
    tanner: any((f) => f.tanner),
  };
  const answers = {
    epicMonstersOut: () => false,
    epicVillageOut: () => !any((f) => f.team === 'village'),
    start: () => dead.size > 0,
    anyMonsterAlive: () => any(monster),
    anyMonsterLeft: () => any(monster),
    assassin: () => fell((_, s) => g.marks?.[s] === 'assassin'),
    tanner: () => fell((f) => f.tanner),
    tannerMonsterDead: () => fell(monster),
    monsterDead: () => fell(monster),
    wolfDead: () => fell((f) => f.wolf),
    vampireDeadToo: () => fell((f) => f.vampire),
    vampireDeadOnly: () => fell((f) => f.vampire),
  };
  let state = Winner.start(cfg);
  while (state.node !== 'result') state = Winner.answer(state, cfg, answers[state.node]?.() ?? null);
  return { epic: cfg.mode === 'epic', winners: state.winners };
}

export function outcome(g) {
  const who = identities(g);
  const threeTeams = who.some((f) => f.wolf) && who.some((f) => f.vampire) && who.some((f) => f.team === 'village');
  const { counts, dead, shots, spared } = deaths(g, who, threeTeams);
  const { epic, winners } = winningTeams(g, who, dead);

  const players = who.map((f, s) => {
    let won = f.tanner ? dead.has(s) : winners.includes(f.team);
    let why = '';
    if (g.marks?.[s] === 'traitre') {
      const mates = seats(g).filter((x) => x !== s && who[x].team === f.team);
      if (mates.length) { // seul dans son équipe : la marque n'a pas d'effet
        const fallen = mates.find((x) => dead.has(x));
        won = fallen != null;
        why = won ? `Marque du Traître : ${nameOf(g, fallen)}, de son équipe, a péri.` : 'Marque du Traître : personne d’autre de son équipe n’a péri.';
      }
    }
    if (g.votes[s] != null && g.marks?.[g.votes[s]] === 'peste') {
      if (won) why = `A voté contre ${nameOf(g, g.votes[s])}, qui porte la marque de Peste.`;
      won = false;
    }
    return {
      start: g.first[s], card: f.card, role: f.role, team: f.team, bitten: f.bitten,
      mark: g.marks?.[s] ?? null, art: g.art[s], won, why,
    };
  });
  return {
    votes: [...g.votes], counts, deaths: [...dead.values()], shots, spared, epic, winners, players,
    center: g.center.map((c) => g.cards[c].role),
  };
}
