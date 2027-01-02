// Vérification du vainqueur : parcours guidé du schéma du dépliant du maître du jeu.
// Module pur (sans DOM) : un état, une réponse, l'état suivant.

export const WINNERS = {
  village: { label: 'Le Village gagne !', art: 'village' },
  wolves: { label: 'La Meute de Loups-Garous gagne !', art: 'loupgarou' },
  vampires: { label: 'Le Clan des Vampires gagne !', art: 'vampire' },
  monsters: { label: 'La Meute de Loups-Garous ou le Clan des Vampires gagne !', art: 'loupgarou' },
  tanneur: { label: 'Le Tanneur gagne !', art: 'tanneur' },
  assassin: { label: 'L’Assassin gagne !', art: 'assassin' },
  nobody: { label: 'Personne ne gagne !', art: 'nobody' },
};

/**
 * config : {
 *   mode: 'classic' | 'epic',            // épique = Village contre Loups-Garous contre Vampires
 *   monsters: 'wolves' | 'vampires' | 'monsters', // camp des monstres en partie classique
 *   hunter, love, assassin, tanner: bool, // éléments présents dans la partie
 *   guard, master: bool                  // Garde du corps, Maître : on rappelle qui ne peut pas mourir
 * }
 */
export function defaultConfig(over = {}) {
  return { mode: 'classic', monsters: 'monsters', hunter: true, love: true, assassin: true, tanner: true, ...over };
}

export function configFromSelection(selection) {
  const has = (id) => (selection?.[id] | 0) > 0;
  const any = Object.values(selection || {}).some((n) => n > 0);
  if (!any) return defaultConfig();
  const wolves = ['loupgarou', 'loupreveur', 'loupalpha', 'loupshaman'].some(has);
  const vampires = ['vampire', 'maitre', 'comte'].some(has); // Renfield sans Vampire est du Village : il ne fait pas un clan
  return {
    mode: wolves && vampires ? 'epic' : 'classic',
    monsters: wolves && !vampires ? 'wolves' : vampires && !wolves ? 'vampires' : 'monsters',
    hunter: has('chasseur'),
    love: has('cupidon'),
    assassin: has('assassin'),
    tanner: has('tanneur') || has('conservateur'), // le Gourdin du Tanneur, un des artefacts, en crée un
    guard: has('gardeducorps'),
    master: has('maitre'),
  };
}

const MONSTER_NAME = { wolves: 'Loup-Garou', vampires: 'Vampire', monsters: 'Loup-Garou ou un Vampire' };

/** Rappel des rôles qui sauvent quelqu'un du vote, s'il y en a. */
function shields({ guard, master }) {
  const rules = [guard && 'Garde du corps : le joueur qu’il pointe ne peut pas mourir.', master && 'Maître : il ne peut pas mourir si un autre Vampire le pointe.'].filter(Boolean);
  return rules.length ? `${rules.join(' ')} Le joueur suivant meurt à sa place, s’il a au moins deux voix.` : '';
}

export function start(config) {
  const state = {
    node: config.mode === 'epic' ? 'epicMonstersOut' : 'start',
    epic: config.mode === 'epic',
    monsters: config.mode === 'epic' ? 'monsters' : config.monsters,
    villageOut: false,
    hunterDead: false,
    loveDead: false,
    extra: [],
    shields: shields(config),
    winners: null,
  };
  return settle(state, config);
}

// Saute les questions sans objet (rôle absent, ou réponse déjà connue dans la boucle Chasseur / Amour).
function settle(s, cfg) {
  for (;;) {
    if (s.node === 'hunter' && (!cfg.hunter || s.hunterDead)) s = { ...s, node: 'love' };
    else if (s.node === 'love' && (!cfg.love || s.loveDead)) s = { ...s, node: 'assassin' };
    else if (s.node === 'assassin' && !cfg.assassin) s = { ...s, node: 'tanner' };
    else if (s.node === 'tanner' && !cfg.tanner) s = { ...s, node: s.epic ? 'wolfDead' : 'monsterDead' };
    else return s;
  }
}

function finish(s, ...ids) {
  let winners = [...s.extra, ...ids];
  if (s.villageOut) winners = winners.map((w) => (w === 'village' ? 'nobody' : w));
  if (winners.some((w) => w !== 'nobody')) winners = winners.filter((w) => w !== 'nobody');
  winners = [...new Set(winners)];
  return { ...s, node: 'result', winners };
}

/** Description de l'étape courante pour l'interface. */
export function view(s) {
  const m = MONSTER_NAME[s.monsters];
  switch (s.node) {
    case 'epicMonstersOut': return { type: 'question', text: 'Toutes les cartes d’une équipe de monstres (Loups-Garous ou Vampires) sont-elles au milieu de la table ?', hint: 'Bataille épique : Village contre Loups-Garous contre Vampires.' };
    case 'epicVillageOut': return { type: 'question', text: 'Toutes les cartes de l’équipe du Village sont-elles au milieu de la table ?' };
    case 'epicTwoDie': return { type: 'info', text: 'Deux personnages meurent : les deux joueurs les plus désignés.' };
    case 'start': return { type: 'question', text: 'Est-ce qu’au moins un personnage est mort ?', hint: s.shields };
    case 'anyMonsterAlive':
    case 'anyMonsterLeft': return { type: 'question', text: `Au moins un joueur est un ${m} ?` };
    case 'hunter': return { type: 'question', text: 'Le Chasseur est mort ?', hint: s.loveDead ? 'En comptant l’amoureux qui vient de mourir.' : '' };
    case 'hunterInfo': return { type: 'info', text: 'Le joueur pointé par le Chasseur meurt également !' };
    case 'love': return { type: 'question', text: 'Un joueur avec la marque d’Amour est mort ?', hint: s.hunterDead ? 'En comptant le joueur pointé par le Chasseur.' : '' };
    case 'loveInfo': return { type: 'info', text: 'Le joueur avec la deuxième marque d’Amour meurt aussi !' };
    case 'assassin': return { type: 'question', text: 'Un joueur avec la marque de l’Assassin est mort ?' };
    case 'assassinInfo': return { type: 'info', text: 'L’Assassin gagne… voyons qui gagne avec lui.' };
    case 'tanner': return { type: 'question', text: 'Le Tanneur est mort ?' };
    case 'tannerInfo': return { type: 'info', text: 'Le Tanneur gagne… voyons si une autre équipe gagne avec lui.' };
    case 'tannerMonsterDead':
    case 'monsterDead': return { type: 'question', text: `Au moins un ${m} est mort ?` };
    case 'wolfDead': return { type: 'question', text: 'Au moins un Loup-Garou est mort ?' };
    case 'vampireDeadToo':
    case 'vampireDeadOnly': return { type: 'question', text: 'Au moins un Vampire est mort ?' };
    case 'result': return { type: 'result', winners: s.winners };
    default: throw new Error(`Étape inconnue : ${s.node}`);
  }
}

/** Avance d'une étape. answer : true (oui) / false (non) ; ignoré pour une étape d'information. */
export function answer(s, cfg, yes) {
  const go = (node, patch = {}) => settle({ ...s, ...patch, node }, cfg);
  switch (s.node) {
    case 'epicMonstersOut':
      // Une équipe de monstres absente : conditions de victoire habituelles.
      return yes ? go('start', { epic: false }) : go('epicVillageOut');
    case 'epicVillageOut':
      return yes ? go('start', { villageOut: true }) : go('epicTwoDie');
    case 'epicTwoDie': return go('start');
    case 'start': return yes ? go('hunter') : go('anyMonsterAlive');
    case 'anyMonsterAlive':
      // Annotation (1) : en bataille épique, personne ne gagne.
      return yes ? finish(s, s.epic ? 'nobody' : s.monsters) : finish(s, 'village');
    case 'hunter': return yes ? go('hunterInfo', { hunterDead: true }) : go('love');
    case 'hunterInfo': return go('love');
    case 'love': return yes ? go('loveInfo', { loveDead: true }) : go('assassin');
    case 'loveInfo': return go('hunter'); // l'amoureux était peut-être le Chasseur
    case 'assassin': return yes ? go('assassinInfo', { extra: [...s.extra, 'assassin'] }) : go('tanner');
    case 'assassinInfo': return go('tanner');
    case 'tanner':
      if (!yes) return go(s.epic ? 'wolfDead' : 'monsterDead');
      // Annotation (2) : en bataille épique, le Tanneur gagne puis on suit le schéma (3).
      return s.epic ? go('tannerInfo', { extra: [...s.extra, 'tanneur'] }) : go('tannerMonsterDead');
    case 'tannerInfo': return go('wolfDead');
    case 'tannerMonsterDead': return yes ? finish(s, 'village', 'tanneur') : finish(s, 'tanneur');
    case 'monsterDead': return yes ? finish(s, 'village') : go('anyMonsterLeft');
    case 'anyMonsterLeft': return yes ? finish(s, s.monsters) : finish(s, 'nobody');
    // Schéma (3) des batailles épiques.
    case 'wolfDead': return yes ? go('vampireDeadToo') : go('vampireDeadOnly');
    case 'vampireDeadToo': return yes ? finish(s, 'village') : finish(s, 'vampires');
    case 'vampireDeadOnly': return yes ? finish(s, 'wolves') : finish(s, 'nobody');
    default: return s;
  }
}

/** Rejoue une liste de réponses (utile pour « revenir en arrière » et pour les tests). */
export function replay(cfg, answers) {
  return answers.reduce((s, a) => answer(s, cfg, a), start(cfg));
}
