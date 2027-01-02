// Fiches détaillées des rôles : pouvoir complet, condition de victoire, conseil et phrase d'ambiance.
// Les pouvoirs reprennent les répliques du dépliant du maître du jeu ; les conseils sont de simples pistes de jeu.

export const WIN = {
  village: 'Le Village gagne si au moins un Loup-Garou ou un Vampire meurt.',
  wolves: 'La Meute gagne si aucun Loup-Garou ne meurt.',
  vampires: 'Le Clan gagne si aucun Vampire ne meurt.',
  copycat: 'Il gagne avec l’équipe du personnage qu’il incarne.',
  renfield: 'Il gagne avec le Clan des Vampires, sans être lui-même un Vampire.',
  assassin: 'Il joue seul : il gagne si le porteur de la marque de l’Assassin meurt.',
  tanneur: 'Il joue seul : il ne gagne que s’il meurt.',
};

export const DETAILS = {
  copycat: {
    flavor: 'Dis-moi qui tu es, je te dirai qui je suis.',
    power: 'Au crépuscule, le Copycat regarde une des cartes du milieu et incarne ce personnage pour toute la partie. Si ce nouveau rôle est appelé plus tard, il se réveille et effectue l’action correspondante.',
    tip: 'Retenez bien le rôle copié : c’est lui, et non Copycat, que vous devrez défendre pendant le débat.',
  },
  vampire: {
    flavor: 'La nuit est jeune, et vous aussi.',
    power: 'Au crépuscule, les Vampires se réveillent ensemble et regardent s’il y a d’autres Vampires en jeu. Ils échangent ensuite la marque du Vampire contre celle d’un joueur non Vampire, qui rejoint leur clan.',
    tip: 'Mordre un joueur bavard, c’est gagner un allié qui ne sait pas encore qu’il doit mentir.',
  },
  maitre: {
    flavor: 'On ne lève pas la main sur son Maître.',
    power: 'Le Maître est un Vampire : au crépuscule, il se réveille avec le clan et choisit avec lui qui mordre, sans révéler qu’il est le Maître. Au vote, si un autre Vampire le pointe, il ne peut pas mourir : s’il a le plus de voix, le joueur suivant meurt à sa place, à condition d’en avoir au moins deux.',
    tip: 'Si les soupçons montent contre vous, le vote d’un seul Vampire suffit à vous sauver, et le sort tombe sur un autre.',
  },
  comte: {
    flavor: 'Vous tremblez ? Vous avez raison.',
    power: 'Le Comte est un Vampire : il se réveille avec le clan, puis une seconde fois, seul, pour échanger la marque de Peur contre celle d’un joueur non Vampire. Le joueur effrayé n’effectue pas son action de nuit.',
    tip: 'Visez le siège d’un rôle gênant, comme la Voyante ou le Divinateur, pour le priver de son action.',
  },
  renfield: {
    flavor: 'Maître ! Maître ! J’ai tout vu…',
    power: 'Les Vampires pointent, les yeux fermés, le joueur qui porte leur marque. Renfield ouvre alors les yeux, identifie les Vampires, puis échange sa marque contre celle de la Chauve-souris.',
    tip: 'Vous savez qui sont les Vampires, eux ignorent qui vous êtes : attirez les soupçons sur vous pour les couvrir.',
  },
  pestiferee: {
    flavor: 'N’approchez pas… ou plutôt si.',
    power: 'Au crépuscule, la Pestiférée échange la marque de Peste contre celle de son voisin de gauche ou de droite. Ceux qui votent contre le porteur de la Peste ne peuvent pas gagner.',
    tip: 'Laissez entendre où se trouve la Peste : plus personne n’osera pointer ce joueur du doigt.',
  },
  cupidon: {
    flavor: 'Une flèche, deux cœurs, un seul destin.',
    power: 'Au crépuscule, Cupidon choisit deux joueurs et échange leurs marques contre les marques d’Amour. Si l’un des deux amoureux meurt, l’autre meurt aussi.',
    tip: 'Lier un suspect à un joueur apprécié oblige le Village à réfléchir à deux fois avant de voter.',
  },
  comploteuse: {
    flavor: 'Un mot glissé au bon moment vaut mieux qu’une lame.',
    power: 'Au crépuscule, la Comploteuse peut échanger la marque du Traître contre celle de n’importe quel joueur. Le Traître ne gagne que si un membre de sa propre équipe meurt.',
    tip: 'Donnée à un Loup-Garou ou à un Vampire, la marque du Traître fissure son camp de l’intérieur.',
  },
  pretre: {
    flavor: 'Que la lumière chasse ce que la nuit a posé sur vous.',
    power: 'Au crépuscule, le Prêtre échange sa marque contre une marque de Clarté. Il peut également échanger la marque d’un autre joueur contre une marque de Clarté : tout ce qu’on leur avait donné est effacé.',
    tip: 'Purifiez le joueur que les Vampires avaient le plus intérêt à mordre.',
  },
  assassin: {
    flavor: 'Un nom, une marque, un contrat.',
    power: 'Au crépuscule, l’Assassin échange la marque de l’Assassin contre celle d’un autre joueur. Il n’appartient à aucun camp : seule la mort de sa cible compte.',
    tip: 'Choisissez une cible que le Village soupçonnera facilement, puis nourrissez le doute.',
  },
  loupgarou: {
    flavor: 'La meute ouvre les yeux. Le village ferme les siens.',
    power: 'Pendant la nuit, les Loups-Garous se réveillent et se reconnaissent. S’il n’y a qu’un seul Loup-Garou, il peut regarder une des cartes du centre.',
    tip: 'Préparez un faux rôle avant le réveil : le premier qui hésite est le premier accusé.',
  },
  loupreveur: {
    flavor: 'Il court avec la meute… dans ses rêves.',
    power: 'Le loup rêveur fait partie de la meute mais ne se réveille pas : il lève seulement le pouce, pour que les autres Loups-Garous le repèrent. Lui ne sait pas qui ils sont.',
    tip: 'Vous ignorez qui sont vos alliés : écoutez qui vous défend avec un peu trop d’ardeur.',
  },
  loupalpha: {
    flavor: 'Un seul regard, et tu es des nôtres.',
    power: 'Le Loup alpha se réveille avec la meute, puis une seconde fois, seul : il échange la carte Loup-Garou du milieu de la table avec celle d’un adversaire qui n’est pas un Loup-Garou. Ce joueur change de camp sans le savoir.',
    tip: 'Mise en place : posez une carte Loup-Garou supplémentaire au milieu de la table.',
  },
  loupshaman: {
    flavor: 'Les esprits me disent qui tu es.',
    power: 'Le Loup shaman se réveille avec la meute, puis une seconde fois, seul : il peut regarder la carte d’un autre joueur.',
    tip: 'Le rôle que vous avez vu fait une excellente couverture : racontez-le comme si vous étiez la Voyante.',
  },
  francmacon: {
    flavor: 'Un frère ne ment jamais à un frère.',
    power: 'Les Francs-maçons se réveillent ensemble et se reconnaissent. Celui qui ouvre les yeux seul sait que l’autre carte est restée au milieu.',
    tip: 'Deux joueurs qui se confirment l’un l’autre forment un noyau de confiance pour tout le Village.',
  },
  chose: {
    flavor: 'Quelque chose vient de vous toucher l’épaule.',
    power: 'La Chose se réveille et tapote l’épaule de son voisin de droite ou de gauche. Ce joueur sait alors qu’elle est assise à côté de lui.',
    tip: 'Votre voisin peut confirmer votre rôle : faites-le parler avant que les monstres ne s’en mêlent.',
  },
  voyante: {
    flavor: 'Les cartes n’ont aucun secret pour moi.',
    power: 'La Voyante peut regarder soit la carte d’un autre joueur, soit deux cartes au centre de la table.',
    tip: 'Deux cartes du centre disent quels rôles personne ne peut revendiquer : utile pour démasquer un menteur.',
  },
  chasseurfantomes: {
    flavor: 'Plus je les traque, plus je leur ressemble.',
    power: 'Le Chasseur de fantômes peut regarder une ou deux cartes adverses. S’il retourne un Loup-Garou, un Vampire ou un Tanneur, il ne peut plus regarder d’autre carte et devient lui-même ce personnage.',
    tip: 'La seconde carte est un pari : une information de plus, ou un changement de camp.',
  },
  trappeur: {
    flavor: 'Chaque trace raconte une histoire.',
    power: 'Le Trappeur peut regarder la carte d’un joueur et la marque d’un autre joueur.',
    tip: 'Dans une partie à marques, la marque renseigne souvent davantage que la carte.',
  },
  voleur: {
    flavor: 'Ce qui est à toi est à moi.',
    power: 'Le Voleur peut échanger sa carte avec celle d’un autre joueur, puis regarder sa nouvelle carte. Il prend ce rôle et son camp ; sa victime devient Voleur sans le savoir.',
    tip: 'Si vous volez un monstre, vous venez de changer de camp : à vous de le cacher.',
  },
  sorciere: {
    flavor: 'Un peu de ceci, un peu de cela… et te voilà un autre.',
    power: 'La Sorcière peut regarder une des cartes du milieu. Si elle le fait, elle doit échanger cette carte avec celle d’un autre joueur, éventuellement la sienne.',
    tip: 'Une carte de monstre trouvée au milieu peut être donnée à un joueur que vous voulez faire accuser.',
  },
  diseuse: {
    flavor: 'Vos mains en disent plus long que vos paroles.',
    power: 'La Diseuse de bonne aventure ouvre les yeux pendant que tous ceux qui ont changé ou consulté une carte ou une marque lèvent le pouce. Elle sait ainsi qui a agi cette nuit.',
    tip: 'Un joueur qui prétend avoir agi sans avoir levé le pouce vient de se trahir.',
  },
  gremlin: {
    flavor: 'Hop ! Et maintenant, qui est qui ?',
    power: 'Le Gremlin peut échanger les cartes, ou les marques, de deux autres joueurs.',
    tip: 'Annoncer votre échange sème la pagaille ; le taire vous laisse seul à connaître la vérité.',
  },
  insomniaque: {
    flavor: 'Encore une nuit blanche. Au moins, je sais qui je suis.',
    power: 'L’Insomniaque se réveille à la fin de la nuit et regarde sa propre carte : elle sait si son rôle a changé.',
    tip: 'Si votre carte a changé, quelqu’un ment sur sa nuit : cherchez qui a pu vous échanger.',
  },
  divinateur: {
    flavor: 'Que la vérité se montre à tous.',
    power: 'Le Divinateur peut retourner une carte adverse, qui reste visible de tous. S’il retourne un Loup-Garou, un Vampire ou un Tanneur, il doit la remettre face cachée.',
    tip: 'Une carte laissée visible innocente un joueur ; une carte remise face cachée l’accuse.',
  },
  conservateur: {
    flavor: 'Chaque objet a une histoire. Celle-ci sera la vôtre.',
    power: 'Le Conservateur peut placer un artefact, face cachée, sur la carte Personnage d’un adversaire. Ce joueur en découvrira l’effet à son réveil.',
    tip: 'Un artefact peut transformer un joueur ou le réduire au silence : choisissez bien votre cible.',
  },
  villageois: {
    flavor: 'Je n’ai rien vu, mais j’ai tout entendu.',
    power: 'Le Villageois n’a aucun pouvoir et ne se réveille pas. Sa seule arme : observer, écouter et voter juste.',
    tip: 'Un rôle sans action est impossible à contredire : servez-vous-en pour pousser les autres à se dévoiler.',
  },
  chasseur: {
    flavor: 'Si je tombe, je ne tomberai pas seul.',
    power: 'Le Chasseur ne se réveille pas. S’il meurt à l’issue du vote, le joueur qu’il pointe du doigt meurt également.',
    tip: 'Votre vote compte double si vous mourez : pointez toujours celui que vous croyez être un monstre.',
  },
  gardeducorps: {
    flavor: 'Il faudra d’abord me passer sur le corps.',
    power: 'Le Garde du corps ne se réveille pas. Au vote, le joueur qu’il pointe du doigt ne peut pas mourir. Si ce joueur a le plus de voix, le suivant meurt à sa place, à condition d’en avoir au moins deux.',
    tip: 'Ne pointez pas celui que vous accusez, vous le sauveriez : protégez un innocent que la table soupçonne à tort.',
  },
  tanneur: {
    flavor: 'Pitié, accusez-moi.',
    power: 'Le Tanneur déteste son métier et ne gagne que s’il meurt. Il ne se réveille pas et n’appartient à aucun camp.',
    tip: 'Ayez l’air coupable, mais pas trop : un Tanneur démasqué ne reçoit plus aucun vote.',
  },
};

export function winText(role) {
  return WIN[role.id] || WIN[role.team] || '';
}
