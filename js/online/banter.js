// Ce que disent les joueurs simulés : des phrases toutes prêtes, courtes, qui tiennent dans un message du chat.
// Rien n'y est accordé au genre de qui parle ni de qui l'on parle. Un mensonge et la vérité s'écrivent ici de la même façon.
// Partout, N(siège) donne un nom, et pick(phrases) en choisit une.
import { ROLE_BY_ID, MARKS } from '../data.js';
import { list } from './dom.js';
import { campOf, isMonster, stepOf } from './mind.js';

const R = (id) => ROLE_BY_ID[id].name;
const markOf = (id) => MARKS[id].name.replace(/^Marques?/, 'marque');
/** « de Léa », « d’Antoine et de Léa ». */
export const of = (...names) => list(names.map((name) => (/^[aeiouàâäéèêëîïôöùûüœæ]/i.test(name) ? `d’${name}` : `de ${name}`)));

/** La carte d'un monstre, avouée par qui n'en est plus un. */
const reformed = ({ f, N }) => [`Mais l’artefact posé dessus fait de moi un Villageois.${f('mate').length ? ` Méfiez-vous ${of(...f('mate').map((x) => N(x.seat)))} !` : ''}`];

/** Ce que chaque rôle raconte de sa nuit. f(k) : les faits de cette sorte, me : le siège de qui parle, card : sa carte, tell(rôle) : ce que raconte un autre rôle. */
const STORY = {
  villageois: () => ['J’ai dormi toute la nuit.', 'Je n’ai rien vu, rien entendu.', 'Rien à signaler.', 'Une nuit bien calme pour moi.'],
  chasseur: () => ['Si vous m’éliminez, j’emporte quelqu’un avec moi.', 'Visez quelqu’un d’autre, ou je ne tomberai pas sans compagnie.'],
  gardeducorps: () => ['La personne que je pointerai au vote ne mourra pas.', 'Au vote, mon doigt protège : dites-moi qui le mérite.', 'J’ai dormi toute la nuit, mais au vote, je peux sauver quelqu’un.'],
  copycat: ({ f, tell }) => f('center').slice(0, 1).map((x) => `J’ai copié ${R(x.role)}, au milieu. ${tell(x.role) || ''}`),
  renfield: ({ f, N }) => (f('mate').length ? reformed({ f, N }) : ['Je n’ai trouvé aucun Vampire : je joue avec le Village.']),
  pestiferee: ({ f, N }) => f('gave').map((x) => `${N(x.seat)} porte la Peste : voter contre ce joueur fait perdre.`),
  cupidon: ({ f, N }) => (f('gave').length ? [`Mes flèches ont touché ${list(f('gave').map((x) => N(x.seat)))}.`] : []),
  comploteuse: ({ f, N }) => (f('gave').length ? [`J’ai donné la marque du Traître à ${N(f('gave')[0].seat)}.`] : ['Je n’ai trahi personne.']),
  pretre: ({ f, N, me }) => [...f('gave').filter((x) => x.seat !== me).map((x) => `J’ai purifié ma marque et celle ${of(N(x.seat))}.`), 'Je n’ai purifié que ma propre marque.'].slice(0, 1),
  loupgarou: reformed, loupreveur: reformed, loupalpha: reformed, loupshaman: reformed, vampire: reformed, maitre: reformed, comte: reformed,
  tanneur: reformed, assassin: reformed,
  francmacon: ({ f, N }) => (f('mate').length ? [`L’autre Franc-maçon, c’est ${N(f('mate')[0].seat)}.`] : ['Aucun autre Franc-maçon n’a ouvert les yeux.']),
  chose: ({ f, N }) => f('tap').map((x) => `J’ai tapoté l’épaule ${of(N(x.seat))}.`),
  voyante: ({ f, N }) => (f('center').length ? [`Au milieu, j’ai vu ${list(f('center').map((x) => R(x.role)))}.`]
    : f('seat').length ? f('seat').map((x) => `J’ai regardé la carte ${of(N(x.seat))} : ${R(x.role)}${isMonster(x.role) ? ' !' : '.'}`) : ['Je n’ai rien regardé.']),
  chasseurfantomes: ({ f, N }) => (f('seat').length ? [`J’ai vu ${list(f('seat').map((x, i) => `${i ? 'celle' : 'la carte'} ${of(N(x.seat))} (${R(x.role)})`))}.`] : ['Je n’ai osé regarder aucune carte.']),
  trappeur: ({ f, N }) => [[...f('seat').map((x) => `${N(x.seat)} a la carte ${R(x.role)}.`), ...f('mark').map((x) => `${N(x.seat)} porte la ${markOf(x.mark)}.`)].join(' ') || 'Je n’ai suivi aucune trace.'],
  voleur: ({ f, N }) => (f('swap').length ? [`J’ai échangé ma carte avec celle ${of(N(f('swap')[0].b))}, et j’ai trouvé ${R(f('seat')[0].role)}.`] : ['J’ai gardé ma carte.']),
  sorciere: ({ f, N, me }) => {
    const [[card], [give]] = [f('center'), f('give')];
    if (!give) return ['Je n’ai touché à rien.'];
    return [`J’ai pris la carte ${R(card.role)} au milieu, et ${give.seat === me ? 'je l’ai gardée.' : `je l’ai donnée à ${N(give.seat)}.`}`];
  },
  diseuse: ({ f, N }) => [!f('mate').length ? 'Je n’ai vu aucun pouce levé.' : f('mate').length > 4 ? `J’ai vu se lever ${f('mate').length} pouces.` : `Pouces levés : ${list(f('mate').map((x) => N(x.seat)))}.`],
  gremlin: ({ f, N }) => [...f('swap').map((x) => `J’ai échangé les cartes ${of(N(x.a), N(x.b))}.`), ...f('marks').map((x) => `J’ai échangé les marques ${of(N(x.a), N(x.b))}.`), 'Pour une fois, je n’ai rien échangé.'].slice(0, 1),
  insomniaque: ({ f, me, card }) => f('seat').filter((x) => x.seat === me).flatMap((x) => (x.role === card ? ['Rien n’a bougé devant moi de la nuit.', 'Au petit matin, je l’avais toujours.'] : [`Au petit matin, c’était devenu ${R(x.role)} !`])),
  divinateur: ({ f, N }) => [...f('seat').map((x) => (isMonster(x.role) || x.role === 'tanneur'
    ? `J’ai regardé la carte ${of(N(x.seat))} : ${R(x.role)} ! Je l’ai remise face cachée.` : `C’est moi qui ai retourné la carte ${of(N(x.seat))}.`)), 'Je n’ai retourné aucune carte.'].slice(0, 1),
  conservateur: ({ f, N }) => [...f('art').map((x) => `L’artefact ${of(N(x.seat))}, c’est moi.`), 'Je n’ai posé aucun artefact.'].slice(0, 1),
};
/** Les marques dont leur porteur parle aux autres. */
export const MINE = {
  peur: 'Je porte la marque de Peur.',
  peste: 'Je porte la Peste : voter contre moi fait perdre.',
  amour: 'Je porte une marque d’Amour.',
  assassin: 'Je porte la marque de l’Assassin.',
};

/** Annonce sa carte et sa nuit : tout ce que dit l'annonce, et rien de plus. */
export function claimLine({ seat, role, facts }, N, pick) {
  if (!role) return pick(['Je préfère garder ma carte pour moi.', 'Ma carte ? Vous verrez bien.', 'Chacun ses secrets : je ne dirai rien.']);
  const mark = facts.find((x) => x.k === 'mark' && x.seat === seat && MINE[x.mark]);
  const tap = facts.find((x) => x.tag === 'La Chose');
  let scared = false;
  const tell = (id) => {
    const mine = facts.filter((x) => x.step === stepOf(id));
    scared = mark?.mark === 'peur' && !mine.length && ROLE_BY_ID[id].phase === 'night' && campOf(id) === 'village';
    return scared ? 'Marque de Peur : je n’ai rien pu faire.' : pick(STORY[id]({ N, me: seat, card: role, tell, f: (k) => mine.filter((x) => x.k === k) }));
  };
  return [
    pick([`J’ai la carte ${R(role)}.`, `Ma carte : ${R(role)}.`, `Moi, c’est ${R(role)}.`]), tell(role)?.trim(),
    mark && !scared && MINE[mark.mark], tap && `La Chose m’a tapoté l’épaule : c’est ${N(tap.seat)}.`,
  ].filter(Boolean).join(' ');
}

/** Annonce contre qui l'on va voter. why : ce qui désigne ce joueur (voir reason) ; by, other : les autres joueurs en cause. */
export function callLine({ seat, why, by, other, role }, N, pick) {
  const X = N(seat);
  const [Y, Z] = [by, other].map((s) => (s == null ? '' : N(s)));
  const card = role && R(role);
  return pick({
    saw: [`Je sais ce que j’ai vu : je vote contre ${X}.`, `J’ai vu cette carte de mes yeux. Je vote contre ${X}.`, `Croyez-moi : il faut voter contre ${X}.`],
    trust: [`Je crois ${Y} : je vote contre ${X}.`, `${Y} m’a l’air de dire vrai. Ce sera ${X}.`, `Ce que raconte ${Y} se tient. Je vote contre ${X}.`],
    hush: [`${X} ne veut pas dire sa carte. Ça me suffit.`, `On ne se tait pas sans raison : je vote contre ${X}.`, `Le silence ${of(X)} en dit long.`],
    mine: [`${card}, c’est ma carte, et il n’y en a pas d’autre ! Je vote contre ${X}.`, `${X} me vole ma carte ${card}. C’est un mensonge !`],
    false: [`L’histoire ${of(X)} ne colle pas avec ce que je sais. Je vote contre ${X}.`, `${X} ment, j’en mettrais ma main au feu.`, `Impossible ! Ce que raconte ${X} ne tient pas debout.`],
    clash: [`${X} et ${Y} annoncent la même carte, ${card}. Pour moi, c’est ${X} qui ment.`, `${card}, encore ? Je crois plutôt ${Y}. Je vote contre ${X}.`, `Une carte ${card} de trop ! Entre ${X} et ${Y}, je choisis ${X}.`],
    moved: [`Si ${Y} dit vrai, ${X} a maintenant la carte ${of(Z)}. Ça m’inquiète.`, `La carte ${of(Z)} est passée chez ${X}, et on ne sait pas ce que c’est. Je me méfie.`],
    mixed: [`Depuis mon échange, ${X} a la carte ${of(Z)}. Ça m’inquiète.`, `J’ai donné à ${X} la carte ${of(Z)}. Et si c’était une mauvaise carte ?`],
    join: [`Je suis l’avis ${of(Y)} : ${X}.`, `${X}, oui. Je vote comme ${Y}.`, `Moi aussi, je vote contre ${X}.`, `Pareil pour moi : ${X}.`],
    guard: [`Votez contre ${X} ! Moi, je garde ma protection pour quelqu’un d’autre.`, `Il faut éliminer ${X}. Votez sans moi : mon doigt, lui, protège.`, `Pour moi, c’est ${X}. Mais si je pointe ${X}, je lui sauve la vie : à vous de voter.`],
    calm: ['Et s’il n’y avait aucun monstre parmi nous ? Votons chacun pour notre voisin de gauche, et personne ne mourra.', 'Je ne vois aucun monstre ici. Chacun vote pour son voisin de gauche, et on rentre tous dormir !'],
    agree: ['D’accord pour voter chacun pour notre voisin de gauche.', 'Aucun monstre ? Je le crois aussi. Je vote à gauche.', 'Va pour le voisin de gauche.'],
  }[why] || [`Je n’ai pas de preuve, mais je me méfie ${of(X)}.`, `Une intuition : ${X}.`, `Quelque chose me gêne chez ${X}. Je vote dans ce sens.`, `Je trouve ${X} un peu trop calme.`]);
}

/** Se défend d'une accusation. by : qui accuse ; moved : on lui reproche d'avoir reçu la carte d'un autre. */
export function denyLine({ role, by, moved }, N, pick) {
  const card = R(role);
  return pick(moved ? [`Si ma carte a changé, je n’y suis pour rien. J’avais reçu ${card}.`, `Peut-être, mais la carte que j’ai reçue, c’est ${card}. Je joue avec vous !`]
    : [`C’est faux ! J’ai reçu la carte ${card}.`, `${N(by)} se trompe, ou ment. Ma carte, c’est ${card}.`, `Pourquoi moi ? Je l’ai dit : ${card}.`]);
}

/** Avoue une carte de monstre, une fois qu'on ne l'a plus. to : qui l'a maintenant, ou got : ce qu'on a reçu à la place ; by : qui a fait l'échange ; mates : ses anciens complices. */
export function confessLine({ role, by, to, got, mates }, N, pick) {
  const card = R(role);
  const more = mates.length ? ` Méfiez-vous aussi ${of(...mates.map(N))}.` : '';
  if (got) return pick([`Bon, j’avoue : j’avais la carte ${card}. Mais ${N(by)} m’a donné ${R(got)}, et je joue avec vous !${more}`, `D’accord, ma carte était ${card}. Mais avec ${R(got)} à la place, je change de camp !${more}`]);
  return pick(by === to ? [`Bon, j’avoue : j’avais la carte ${card}. Mais ${N(to)} me l’a prise cette nuit !${more}`, `D’accord, ma carte était ${card}. Sauf que maintenant, c’est ${N(to)} qui l’a !${more}`]
    : [`Bon, j’avoue : j’avais la carte ${card}. Mais depuis l’échange ${of(N(by))}, c’est ${N(to)} qui l’a !${more}`]);
}

/** Demande sa carte à un vrai joueur. */
export const askLine = (seat, N, pick) => pick([`Et toi, ${N(seat)}, quelle est ta carte ?`, `${N(seat)}, on ne connaît pas encore ta carte.`, `Et ta carte, ${N(seat)} ?`]);

/** Annonce qu'on a changé d'avis, avant de dire contre qui l'on vote maintenant. */
export const turnLine = (pick) => pick(['Je change d’avis.', 'Tout bien réfléchi…', 'Ça change tout.']);

/**
 * Répond à ce que vient de dire un vrai joueur, by. view : 'believe' ou 'doubt' pour une annonce, 'same' ou 'other' pour un vote contre seat,
 * 'danger' s'il ne voit aucun monstre, 'noted' s'il donne un détail de plus, 'thanks' s'il a pris la défense de qui parle.
 * Ou sur la carte de qui parle, role : 'confirm' s'il l'a nommée, 'moved' s'il l'a échangée avec seat, 'gift' s'il l'a remplacée par got,
 * 'regift' si c'est la même carte, 'twice' si elle est unique.
 */
export function viewLine({ view, by, seat, role, got }, N, pick) {
  const Y = N(by);
  const X = seat == null ? '' : N(seat);
  const [card, gift] = [role, got].map((id) => (id ? R(id) : ''));
  return pick({
    believe: [`Je te crois, ${Y}.`, `Ce que dit ${Y} se tient.`, `${Y} m’a l’air de dire vrai.`],
    doubt: [`${Y}, j’ai du mal à te croire.`, `Je ne sais pas encore s’il faut croire ${Y}.`, `Ton histoire me laisse des doutes, ${Y}.`],
    same: [`Contre ${X}, moi aussi.`, `On est d’accord : ${X}.`, `Moi aussi, c’est ${X} que je vise.`],
    other: [`${X} ? Ce n’est pas mon avis.`, `Je ne te suis pas, ${Y} : pour moi, ce n’est pas ${X}.`, `Contre ${X} ? Je voterai autrement.`],
    danger: ['Aucun monstre ? Je n’y crois pas.', 'Il y a forcément un monstre parmi nous.', 'Voter à gauche ? C’est ce que proposerait un monstre.'],
    confirm: [`${Y} dit vrai : j’ai reçu la carte ${card}.`, `C’est exact, ma carte, c’est ${card}.`, `Je confirme : ${card}. Vous pouvez croire ${Y}.`],
    moved: [`Si ${Y} dit vrai, j’ai maintenant la carte ${of(X)}. J’avais reçu ${card}.`, `Alors ma carte est chez ${X}, maintenant. C’était ${card}.`],
    gift: [`Merci du cadeau, ${Y} ! J’avais reçu ${card}.`, `Si ${Y} dit vrai, j’ai maintenant la carte ${gift}. J’avais reçu ${card}.`],
    regift: [`Ça ne change rien pour moi, ${Y} : j’avais déjà reçu ${card}.`],
    twice: [`Impossible, ${Y} : la carte ${card}, c’est moi qui l’ai reçue !`, `La carte ${card} au milieu ? Elle est devant moi depuis le début, ${Y}.`],
    noted: [`C’est noté, ${Y}.`, `Bon à savoir, ${Y}.`, `Merci de le dire, ${Y}.`],
    thanks: [`Merci, ${Y}.`, `Merci ${Y}, ça fait du bien à entendre.`, `Enfin quelqu’un qui m’écoute ! Merci, ${Y}.`],
  }[view]);
}
