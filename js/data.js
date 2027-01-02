// Données du jeu : rôles, marques, dialogues du maître du jeu.
// Les dialogues suivent le dépliant du maître du jeu (phases Crépuscule, Nuit, Jour).

export const TEAMS = {
  village: { name: 'Village', short: 'Village' },
  wolves: { name: 'Meute de Loups-Garous', short: 'Loups-Garous' },
  vampires: { name: 'Clan des Vampires', short: 'Vampires' },
  solo: { name: 'Indépendants', short: 'Indépendants' },
};

export const MARKS = {
  vampire: { name: 'Marque du Vampire', note: 'Son porteur devient un Vampire.' },
  peur: { name: 'Marque de Peur', note: 'Son porteur n’effectue pas son action de nuit.' },
  chauvesouris: { name: 'Marque de la Chauve-souris', note: 'Signale Renfield, allié des Vampires.' },
  peste: { name: 'Marque de Peste', note: 'Ceux qui votent contre son porteur ne peuvent pas gagner.' },
  amour: { name: 'Marques d’Amour', count: 2, note: 'Si l’un des amoureux meurt, l’autre meurt aussi.' },
  traitre: { name: 'Marque du Traître', note: 'Son porteur ne gagne que si un membre de sa propre équipe meurt.' },
  clarte: { name: 'Marques de Clarté', note: 'Aucun effet : c’est la marque de départ de chaque joueur.' },
  assassin: { name: 'Marque de l’Assassin', note: 'L’Assassin gagne si son porteur meurt.' },
};

// order : numéro du jeton (ordre d'appel). phase : 'dusk' (crépuscule), 'night' ou null (ne se réveille pas).
export const ROLES = [
  { id: 'copycat', name: 'Copycat', team: 'village', phase: 'dusk', order: '-8', max: 1,
    desc: 'Regarde une carte du milieu et incarne ce personnage.' },
  { id: 'vampire', name: 'Vampire', team: 'vampires', phase: 'dusk', order: '-6', max: 3, marks: ['vampire'],
    desc: 'Donne la marque du Vampire à un joueur non Vampire.' },
  { id: 'maitre', name: 'Maître', team: 'vampires', phase: 'dusk', order: '-6', max: 1, marks: ['vampire'],
    desc: 'Vampire qui ne peut pas mourir si un autre Vampire le pointe au vote.' },
  { id: 'comte', name: 'Comte', team: 'vampires', phase: 'dusk', order: '-6B', max: 1, marks: ['vampire', 'peur'],
    desc: 'Vampire qui donne aussi la marque de Peur.' },
  { id: 'renfield', name: 'Renfield', team: 'vampires', phase: 'dusk', order: '-6C', max: 1, marks: ['chauvesouris'],
    desc: 'Identifie les Vampires et prend la marque de la Chauve-souris.' },
  { id: 'pestiferee', name: 'Pestiférée', team: 'village', phase: 'dusk', order: '-5', max: 1, marks: ['peste'],
    desc: 'Donne la marque de Peste à l’un de ses voisins.' },
  { id: 'cupidon', name: 'Cupidon', team: 'village', phase: 'dusk', order: '-4', max: 1, marks: ['amour'],
    desc: 'Donne les marques d’Amour à deux joueurs.' },
  { id: 'comploteuse', name: 'Comploteuse', team: 'village', phase: 'dusk', order: '-3', max: 1, marks: ['traitre'],
    desc: 'Peut donner la marque du Traître à un joueur.' },
  { id: 'pretre', name: 'Prêtre', team: 'village', phase: 'dusk', order: '-2', max: 1, marks: ['clarte'],
    desc: 'Remplace sa marque, et celle d’un autre joueur, par une marque de Clarté.' },
  { id: 'assassin', name: 'Assassin', team: 'solo', phase: 'dusk', order: '-1', max: 1, marks: ['assassin'],
    desc: 'Donne la marque de l’Assassin : il gagne si ce joueur meurt.' },

  { id: 'loupgarou', name: 'Loup-Garou', team: 'wolves', phase: 'night', order: '2', max: 3,
    desc: 'Reconnaît les autres Loups-Garous.' },
  { id: 'loupreveur', name: 'Loup rêveur', team: 'wolves', phase: null, order: '2', max: 1,
    desc: 'Loup-Garou qui ne se réveille pas : il lève seulement le pouce.' },
  { id: 'loupalpha', name: 'Loup alpha', team: 'wolves', phase: 'night', order: '2B', max: 1,
    desc: 'Transforme un adversaire en Loup-Garou avec la carte du milieu.' },
  { id: 'loupshaman', name: 'Loup shaman', team: 'wolves', phase: 'night', order: '2C', max: 1,
    desc: 'Loup-Garou qui peut regarder la carte d’un autre joueur.' },
  { id: 'francmacon', name: 'Franc-maçon', team: 'village', phase: 'night', order: '4', max: 2,
    desc: 'Reconnaît l’autre Franc-maçon.' },
  { id: 'chose', name: 'La Chose', team: 'village', phase: 'night', order: '4B', max: 1,
    desc: 'Tapote l’épaule d’un de ses voisins.' },
  { id: 'voyante', name: 'Voyante', team: 'village', phase: 'night', order: '5', max: 1,
    desc: 'Regarde la carte d’un joueur ou deux cartes du centre.' },
  { id: 'chasseurfantomes', name: 'Chasseur de fantômes', team: 'village', phase: 'night', order: '5C', max: 1,
    desc: 'Regarde 1 ou 2 cartes adverses, au risque de changer de camp.' },
  { id: 'trappeur', name: 'Trappeur', team: 'village', phase: 'night', order: '5D', max: 1,
    desc: 'Regarde la carte d’un joueur et la marque d’un autre.' },
  { id: 'voleur', name: 'Voleur', team: 'village', phase: 'night', order: '6', max: 1,
    desc: 'Échange sa carte avec celle d’un autre joueur.' },
  { id: 'sorciere', name: 'Sorcière', team: 'village', phase: 'night', order: '6B', max: 1,
    desc: 'Regarde une carte du milieu et l’échange avec celle d’un joueur.' },
  { id: 'diseuse', name: 'Diseuse de bonne aventure', team: 'village', phase: 'night', order: '7C', max: 1,
    desc: 'Voit qui a changé ou consulté une carte ou une marque.' },
  { id: 'gremlin', name: 'Gremlin', team: 'village', phase: 'night', order: '7D', max: 1,
    desc: 'Échange les cartes ou les marques de deux autres joueurs.' },
  { id: 'insomniaque', name: 'Insomniaque', team: 'village', phase: 'night', order: '9', max: 1,
    desc: 'Regarde sa propre carte à la fin de la nuit.' },
  { id: 'divinateur', name: 'Divinateur', team: 'village', phase: 'night', order: '10', max: 1,
    desc: 'Retourne une carte adverse face visible.' },
  { id: 'conservateur', name: 'Conservateur', team: 'village', phase: 'night', order: '11', max: 1,
    desc: 'Place un artefact sur la carte d’un adversaire.' },

  { id: 'villageois', name: 'Villageois', team: 'village', phase: null, order: '', max: 3,
    desc: 'Aucun pouvoir : ne se réveille pas.' },
  { id: 'chasseur', name: 'Chasseur', team: 'village', phase: null, order: '', max: 1,
    desc: 'S’il meurt, le joueur qu’il pointe meurt aussi.' },
  { id: 'gardeducorps', name: 'Garde du corps', team: 'village', phase: null, order: '', max: 1,
    desc: 'Au vote, le joueur qu’il pointe ne peut pas mourir.' },
  { id: 'tanneur', name: 'Tanneur', team: 'solo', phase: null, order: '', max: 1,
    desc: 'Ne gagne que s’il meurt.' },
];

export const ROLE_BY_ID = Object.fromEntries(ROLES.map((r) => [r.id, r]));

export const WOLF_IDS = ['loupgarou', 'loupreveur', 'loupalpha', 'loupshaman'];
export const VAMPIRE_IDS = ['vampire', 'maitre', 'comte'];
export const MARK_ROLE_IDS = ROLES.filter((r) => r.marks).map((r) => r.id);

const W = { wait: true };
const say = (text, kind = 'body') => ({ text, kind });

// Chaque étape : when(ctx) décide si elle est jouée, lines(ctx) donne ses répliques et ses attentes.
// role : le rôle qu'elle appelle ; also : ceux qui se réveillent avec lui et n'ont pas d'étape à eux.
// ctx = { has(id), count(id), marks (bool), wolves, vampires }
export const SCRIPT = [
  {
    id: 'copycat', phase: 'dusk', role: 'copycat', title: 'Copycat',
    when: (c) => c.has('copycat'),
    lines: () => [
      say('Copycat, réveille-toi et regarde une des cartes du milieu. Tu incarnes désormais ce personnage. Si ton nouveau rôle est appelé, réveille-toi et effectue l’action correspondante.', 'wake'),
      W,
      say('Copycat, ferme les yeux.', 'sleep'),
    ],
  },
  {
    id: 'vampires', phase: 'dusk', role: 'vampire', also: ['maitre'], title: 'Vampires',
    when: (c) => c.vampires,
    lines: () => [
      say('Vampires, réveillez-vous et regardez s’il y a d’autres Vampires en jeu. Échangez la marque du Vampire contre celle de n’importe quel joueur non Vampire.', 'wake'),
      W,
      say('Vampires, fermez les yeux.', 'sleep'),
    ],
  },
  {
    id: 'comte', phase: 'dusk', role: 'comte', title: 'Comte',
    when: (c) => c.has('comte'),
    lines: () => [
      say('Comte, réveille-toi et échange la marque de Peur contre celle de n’importe quel joueur non Vampire.', 'wake'),
      W,
      say('Comte, ferme les yeux.', 'sleep'),
    ],
  },
  {
    id: 'renfield', phase: 'dusk', role: 'renfield', title: 'Renfield',
    when: (c) => c.has('renfield'),
    lines: () => [
      say('Vampires, pointez le joueur ayant la marque du Vampire tout en gardant les yeux fermés.', 'wake'),
      W,
      say('Renfield, réveille-toi et identifie les Vampires. Puis échange ta marque contre la marque de la Chauve-souris.', 'wake'),
      W,
      say('Renfield, ferme les yeux. Vampires, baissez vos mains.', 'sleep'),
    ],
  },
  {
    id: 'pestiferee', phase: 'dusk', role: 'pestiferee', title: 'Pestiférée',
    when: (c) => c.has('pestiferee'),
    lines: () => [
      say('Pestiférée, réveille-toi et échange la marque de Peste contre celle de ton voisin de gauche ou de droite.', 'wake'),
      W,
      say('Pestiférée, ferme les yeux.', 'sleep'),
    ],
  },
  {
    id: 'cupidon', phase: 'dusk', role: 'cupidon', title: 'Cupidon',
    when: (c) => c.has('cupidon'),
    lines: () => [
      say('Cupidon, réveille-toi. Choisis 2 joueurs et échange leurs marques contre des marques d’Amour.', 'wake'),
      W,
      say('Cupidon, ferme les yeux.', 'sleep'),
    ],
  },
  {
    id: 'comploteuse', phase: 'dusk', role: 'comploteuse', title: 'Comploteuse',
    when: (c) => c.has('comploteuse'),
    lines: () => [
      say('Comploteuse, réveille-toi. Tu peux échanger la marque du Traître contre celle de n’importe quel joueur.', 'wake'),
      W,
      say('Comploteuse, ferme les yeux.', 'sleep'),
    ],
  },
  {
    id: 'pretre', phase: 'dusk', role: 'pretre', title: 'Prêtre',
    when: (c) => c.has('pretre'),
    lines: () => [
      say('Prêtre, réveille-toi et échange ta marque contre une marque de Clarté. Tu peux également échanger la marque d’un autre joueur contre une marque de Clarté.', 'wake'),
      W,
      say('Prêtre, ferme les yeux.', 'sleep'),
    ],
  },
  {
    // Le dépliant ne fait pas refermer les yeux à l'Assassin : tout le monde se réveille juste après.
    id: 'assassin', phase: 'dusk', role: 'assassin', title: 'Assassin',
    when: (c) => c.has('assassin'),
    lines: () => [
      say('Assassin, réveille-toi et échange la marque de l’Assassin contre celle de n’importe quel autre joueur.', 'wake'),
      W,
    ],
  },
  {
    id: 'marques', phase: 'marks', role: 'narrator', title: 'Découverte des marques',
    when: (c) => c.marks,
    lines: () => [
      say('Réveillez-vous tous et regardez secrètement votre marque.', 'all'),
      W,
      say('Maintenant, fermez tous les yeux.', 'all'),
    ],
  },
  {
    id: 'loups', phase: 'night', role: 'loupgarou', title: 'Loups-Garous',
    when: (c) => c.wolves,
    lines: (c) => c.has('loupreveur')
      ? [
        say('Loups-Garous, sauf le loup rêveur, réveillez-vous et reconnaissez-vous. Loup rêveur, lève le pouce.', 'wake'),
        W,
        say('Loup rêveur, baisse le pouce.', 'body'),
        say('S’il n’y a qu’un Loup-Garou, il peut regarder une des cartes au centre.', 'body'),
        W,
        say('Loups-Garous, fermez les yeux.', 'sleep'),
      ]
      : [
        say('Loups-Garous, réveillez-vous et reconnaissez-vous. S’il n’y a qu’un Loup-Garou, il peut regarder une des cartes au centre.', 'wake'),
        W,
        say('Loups-Garous, fermez les yeux.', 'sleep'),
      ],
  },
  {
    id: 'loupalpha', phase: 'night', role: 'loupalpha', title: 'Loup alpha',
    when: (c) => c.has('loupalpha'),
    lines: () => [
      say('Loup alpha, réveille-toi et échange la carte Loup-Garou du milieu de la table avec celle d’un adversaire qui n’est pas un Loup-Garou.', 'wake'),
      W,
      say('Loup alpha, ferme les yeux.', 'sleep'),
    ],
  },
  {
    id: 'loupshaman', phase: 'night', role: 'loupshaman', title: 'Loup shaman',
    when: (c) => c.has('loupshaman'),
    lines: () => [
      say('Loup shaman, réveille-toi. Tu peux regarder la carte d’un autre joueur.', 'wake'),
      W,
      say('Loup shaman, ferme les yeux.', 'sleep'),
    ],
  },
  {
    id: 'francsmacons', phase: 'night', role: 'francmacon', title: 'Francs-maçons',
    when: (c) => c.has('francmacon'),
    lines: () => [
      say('Francs-maçons, réveillez-vous et reconnaissez-vous.', 'wake'),
      W,
      say('Francs-maçons, fermez les yeux.', 'sleep'),
    ],
  },
  {
    id: 'chose', phase: 'night', role: 'chose', title: 'La Chose',
    when: (c) => c.has('chose'),
    lines: () => [
      say('La Chose, réveille-toi et tapote l’épaule de ton voisin de droite ou de gauche.', 'wake'),
      W,
      say('La Chose, ferme les yeux.', 'sleep'),
    ],
  },
  {
    id: 'voyante', phase: 'night', role: 'voyante', title: 'Voyante',
    when: (c) => c.has('voyante'),
    lines: () => [
      say('Voyante, réveille-toi. Tu peux regarder soit la carte d’un autre joueur, soit deux cartes au centre de la table.', 'wake'),
      W,
      say('Voyante, ferme les yeux.', 'sleep'),
    ],
  },
  {
    id: 'chasseurfantomes', phase: 'night', role: 'chasseurfantomes', title: 'Chasseur de fantômes',
    when: (c) => c.has('chasseurfantomes'),
    lines: () => [
      say('Chasseur de fantômes, réveille-toi. Tu peux regarder 1 ou 2 cartes adverses. Si tu retournes un Loup-Garou, un Vampire ou un Tanneur, tu ne peux plus regarder d’autre carte et tu deviens toi-même un Loup-Garou, un Vampire ou un Tanneur.', 'wake'),
      W,
      say('Chasseur de fantômes, ferme les yeux.', 'sleep'),
    ],
  },
  {
    id: 'trappeur', phase: 'night', role: 'trappeur', title: 'Trappeur',
    when: (c) => c.has('trappeur'),
    lines: (c) => [
      say(c.marks
        ? 'Trappeur, réveille-toi. Tu peux regarder la carte d’un joueur et la marque d’un autre joueur.'
        : 'Trappeur, réveille-toi. Tu peux regarder la carte d’un joueur.', 'wake'),
      W,
      say('Trappeur, ferme les yeux.', 'sleep'),
    ],
  },
  {
    id: 'voleur', phase: 'night', role: 'voleur', title: 'Voleur',
    when: (c) => c.has('voleur'),
    lines: () => [
      say('Voleur, réveille-toi. Tu peux échanger ta carte avec celle d’un autre joueur. Regarde ensuite ta nouvelle carte.', 'wake'),
      W,
      say('Voleur, ferme les yeux.', 'sleep'),
    ],
  },
  {
    id: 'sorciere', phase: 'night', role: 'sorciere', title: 'Sorcière',
    when: (c) => c.has('sorciere'),
    lines: () => [
      say('Sorcière, réveille-toi. Tu peux regarder une des cartes du milieu. Si tu choisis de le faire, tu dois échanger cette carte avec celle d’un autre joueur, éventuellement la tienne.', 'wake'),
      W,
      say('Sorcière, ferme les yeux.', 'sleep'),
    ],
  },
  {
    id: 'diseuse', phase: 'night', role: 'diseuse', title: 'Diseuse de bonne aventure',
    when: (c) => c.has('diseuse'),
    lines: (c) => [
      say(c.marks
        ? 'Diseuse de bonne aventure, réveille-toi. Tous ceux qui ont changé ou consulté une carte ou une marque, levez le pouce.'
        : 'Diseuse de bonne aventure, réveille-toi. Tous ceux qui ont changé ou consulté une carte, levez le pouce.', 'wake'),
      W,
      say('Diseuse de bonne aventure, ferme les yeux. Baissez tous votre pouce.', 'sleep'),
    ],
  },
  {
    id: 'gremlin', phase: 'night', role: 'gremlin', title: 'Gremlin',
    when: (c) => c.has('gremlin'),
    lines: (c) => [
      say(c.marks
        ? 'Gremlin, réveille-toi. Tu peux échanger les cartes ou les marques de deux autres joueurs.'
        : 'Gremlin, réveille-toi. Tu peux échanger les cartes de deux autres joueurs.', 'wake'),
      W,
      say('Gremlin, ferme les yeux.', 'sleep'),
    ],
  },
  {
    id: 'insomniaque', phase: 'night', role: 'insomniaque', title: 'Insomniaque',
    when: (c) => c.has('insomniaque'),
    lines: () => [
      say('Insomniaque, réveille-toi et regarde ta carte.', 'wake'),
      W,
      say('Insomniaque, ferme les yeux.', 'sleep'),
    ],
  },
  {
    id: 'divinateur', phase: 'night', role: 'divinateur', title: 'Divinateur',
    when: (c) => c.has('divinateur'),
    lines: () => [
      say('Divinateur, réveille-toi. Tu peux retourner une carte adverse. Si tu retournes un Loup-Garou, un Vampire ou un Tanneur, remets ensuite la carte face cachée.', 'wake'),
      W,
      say('Divinateur, ferme les yeux.', 'sleep'),
    ],
  },
  {
    id: 'conservateur', phase: 'night', role: 'conservateur', title: 'Conservateur',
    when: (c) => c.has('conservateur'),
    lines: () => [
      say('Conservateur, réveille-toi. Tu peux placer un artefact, face cachée, sur la carte Personnage d’un adversaire.', 'wake'),
      W,
      say('Conservateur, ferme les yeux.', 'sleep'),
    ],
  },
];

export const LINES = {
  closeAll: 'Fermez tous les yeux.',
  wakeAll: 'Réveillez-vous tous et ouvrez les yeux.',
  discuss: (min) => `Vous avez maintenant ${min} minutes pour discuter entre vous.`,
  vote: 'À 3, pointez tous un joueur du doigt : 1, 2, 3 !',
};

export const PHASE_NAMES = { dusk: 'Crépuscule', marks: 'Nuit', night: 'Nuit', day: 'Jour' };
