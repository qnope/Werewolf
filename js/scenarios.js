// Les scénarios du livret « Loup-Garou pour une nuit, Epic Battle » : les cartes à sortir, selon le nombre de joueurs.
// Module pur, commun au maître du jeu et au mode en ligne. Une carte par joueur, et trois au milieu.
import { ROLES, ROLE_BY_ID, WOLF_IDS, VAMPIRE_IDS, MARK_ROLE_IDS } from './data.js';
import { MIN_PLAYERS, MAX_PLAYERS } from './sequence.js';

// Un scénario : [id, nom, niveau, cartes, suppléments]. Comme dans le livret, les cartes conviennent au plus petit nombre de joueurs,
// et chaque supplément leur ajoute celles d'un joueur de plus, puis de deux, puis de trois… Seule l'Anarchie tire tout au hasard.
//
// Le livret demande parfois en double une carte que la boîte n'a qu'une fois. Elle est remplacée ici (signalée par une étoile) :
// - Confusion à 8 et 9, Incertitudes à 9 et 10 : le second Loup rêveur devient le Loup shaman. C'est notre choix, la règle anglaise a la même erreur ;
// - Bêtes traquées à 9 et 10 : le second Chasseur de fantômes devient le Copycat, comme dans la règle anglaise.
// Il annonce aussi deux fois « 9 joueurs » pour Revenants : la dernière ligne est celle de 10 joueurs, comme dans la règle anglaise.
const BOOKLET = [
  { title: 'Loups-Garous contre Village', team: 'wolves', list: [
    ['premiere-nuit', 'Première Nuit', 'Initiation', 'loupgarou loupshaman voyante voleur gremlin villageois',
      ['villageois', 'villageois chose']],
    ['sombre-reveil', 'Sombre réveil', 'Initiation', 'loupgarou loupshaman divinateur sorciere copycat villageois',
      ['gardeducorps', 'gardeducorps villageois', 'gardeducorps villageois loupreveur']],
    ['pleine-lune', 'Pleine Lune', 'Initiation', 'loupgarou loupreveur insomniaque voleur gremlin villageois',
      ['villageois', 'villageois voyante', 'villageois voyante chose']],
    ['nuit-solitaire', 'Nuit solitaire', 'Facile', 'loupgarou voyante voleur gremlin villageois villageois',
      ['chose']],
    ['confusion', 'Confusion', 'Moyen', 'loupgarou loupreveur conservateur voleur gremlin villageois',
      ['villageois', 'villageois voyante', 'villageois voyante chose', 'villageois voyante chose insomniaque',
        'villageois voyante chose insomniaque loupshaman' /* ★ */, 'voyante chose insomniaque loupshaman francmacon francmacon' /* ★ */]],
    ['benefice', 'Bénéfice', 'Moyen', 'loupgarou loupshaman chasseur voyante voleur tanneur gremlin',
      ['insomniaque', 'insomniaque villageois', 'insomniaque villageois chose']],
    ['incertitudes', 'Incertitudes', 'Moyen', 'loupgarou loupreveur tanneur voyante voleur chasseurfantomes insomniaque',
      ['gremlin', 'gremlin villageois', 'gremlin francmacon francmacon', 'gremlin francmacon francmacon chasseur',
        'gremlin francmacon francmacon chasseur loupshaman' /* ★ */, 'gremlin francmacon francmacon chasseur loupshaman villageois' /* ★ */]],
    ['nuit-du-loup-garou', 'La nuit du Loup-Garou', 'Moyen', 'loupshaman loupalpha trappeur divinateur sorciere diseuse conservateur villageois',
      ['gardeducorps', 'gardeducorps chasseurfantomes', 'gardeducorps chasseurfantomes villageois',
        'gardeducorps chasseurfantomes villageois loupreveur', 'gardeducorps chasseurfantomes villageois loupreveur chose']],
    ['les-sages', 'Les sages', 'Moyen', 'loupgarou loupshaman voyante trappeur chasseurfantomes insomniaque sorciere divinateur',
      ['gremlin', 'francmacon francmacon', 'francmacon francmacon gremlin',
        'francmacon francmacon gremlin loupreveur', 'francmacon francmacon gremlin loupreveur voleur']],
    ['mysterieux-compagnons', 'Mystérieux compagnons', 'Moyen', 'loupgarou loupshaman loupreveur chasseur voyante voleur gremlin francmacon francmacon',
      ['chose']],
    ['fete-d-halloween', 'Fête d’Halloween', 'Moyen', 'chose gremlin copycat trappeur comploteuse loupalpha loupshaman chasseurfantomes sorciere diseuse',
      ['cupidon', 'cupidon pestiferee', 'cupidon pestiferee loupreveur']],
    ['terrible-ennemi', 'Un terrible ennemi', 'Difficile', 'loupalpha sorciere chasseur voleur gardeducorps villageois',
      ['divinateur']],
    ['alliances-fragiles', 'Alliances fragiles', 'Difficile', 'loupalpha sorciere conservateur chasseurfantomes divinateur assassin',
      ['diseuse', 'diseuse gardeducorps', 'diseuse gardeducorps comploteuse', 'diseuse gardeducorps comploteuse loupshaman']],
    ['ne-te-fie-a-personne', 'Ne te fie à personne\u00a0!', 'Difficile', 'loupalpha loupreveur copycat tanneur voleur sorciere',
      ['insomniaque', 'insomniaque loupgarou', 'insomniaque loupgarou gremlin', 'insomniaque loupgarou gremlin voyante']],
    ['metamorphoses-malefiques', 'Métamorphoses maléfiques', 'Difficile', 'loupalpha loupshaman copycat loupreveur voleur sorciere',
      ['insomniaque', 'insomniaque loupgarou', 'insomniaque loupgarou gremlin', 'insomniaque loupgarou gremlin voyante',
        'insomniaque loupgarou gremlin voyante conservateur', 'insomniaque loupgarou gremlin voyante conservateur chasseurfantomes',
        'insomniaque loupgarou gremlin voyante conservateur chasseurfantomes villageois']],
    ['societes-secretes', 'Sociétés secrètes\u00a0!', 'Difficile', 'assassin cupidon comploteuse loupgarou loupalpha chasseurfantomes francmacon francmacon pretre',
      ['chose', 'chose trappeur', 'chose trappeur voyante', 'chose trappeur voyante copycat']],
  ] },
  { title: 'Vampires contre Village', team: 'vampires', list: [
    ['nuit-tombante', 'Nuit tombante', 'Initiation', 'vampire comte pretre trappeur voleur gremlin',
      ['copycat', 'copycat chose']],
    ['jour-d-election', 'Jour d’élection', 'Moyen', 'vampire maitre copycat pestiferee trappeur chose',
      ['comploteuse', 'comploteuse voleur']],
    ['marquons-les', 'Marquons-les', 'Moyen', 'comte maitre renfield trappeur assassin voleur pretre cupidon gremlin',
      ['copycat', 'copycat pestiferee', 'copycat pestiferee comploteuse', 'copycat pestiferee comploteuse chose']],
    ['echanges-a-gogo', 'Échanges à gogo', 'Moyen', 'vampire comte gremlin copycat sorciere voleur insomniaque',
      ['conservateur', 'conservateur villageois', 'conservateur villageois chasseur']],
    ['pour-le-roi', 'Pour le Roi\u00a0!', 'Difficile', 'vampire maitre assassin pretre divinateur gardeducorps',
      ['pestiferee', 'pestiferee renfield', 'pestiferee renfield villageois']],
    ['monstres-en-pagaille', 'Monstres en pagaille', 'Difficile', 'vampire comte maitre gremlin chose comploteuse pestiferee',
      ['trappeur', 'trappeur renfield']],
    ['seul-contre-tous', 'Seul contre tous\u00a0?', 'Difficile', 'maitre copycat assassin tanneur sorciere chasseurfantomes pestiferee',
      ['renfield', 'renfield cupidon', 'renfield cupidon villageois']],
    ['les-parias', 'Les parias', 'Difficile', 'vampire maitre assassin tanneur comploteuse chasseurfantomes francmacon francmacon pestiferee',
      ['cupidon', 'cupidon copycat', 'cupidon copycat voyante', 'cupidon copycat voyante trappeur']],
    ['revenants', 'Revenants', 'Difficile', 'vampire comte copycat renfield chasseur voyante voleur gremlin villageois francmacon francmacon',
      ['insomniaque', 'insomniaque gardeducorps']],
  ] },
  { title: 'Batailles épiques\u00a0: les trois camps', team: 'solo', list: [
    ['destins-croises', 'Destins croisés', 'Extrême', 'vampire comte pretre loupshaman loupgarou voyante voleur',
      ['sorciere', 'sorciere gremlin', 'sorciere gremlin cupidon', 'sorciere gremlin cupidon trappeur']],
    ['lune-de-sang', 'Lune de Sang', 'Extrême', 'vampire comte trappeur gremlin loupgarou loupshaman voleur insomniaque',
      ['chasseur', 'chasseur cupidon', 'chasseur cupidon pretre']],
    ['du-crepuscule-jusqu-a-l-aube', 'Du crépuscule jusqu’à l’aube', 'Extrême', 'vampire maitre gremlin assassin voleur loupshaman loupgarou gardeducorps voyante',
      ['pretre', 'pretre conservateur', 'pretre conservateur loupreveur', 'pretre conservateur loupreveur renfield']],
    ['dernier-combat', 'Dernier Combat', 'Impossible', 'maitre vampire renfield trappeur divinateur sorciere loupalpha loupgarou tanneur francmacon francmacon',
      ['comploteuse', 'comploteuse diseuse']],
    ['betes-traquees', 'Bêtes traquées', 'Extrême', 'maitre loupalpha chose voyante diseuse divinateur sorciere',
      ['tanneur', 'tanneur chasseurfantomes', 'tanneur chasseurfantomes renfield', 'tanneur chasseurfantomes renfield loupreveur',
        'tanneur chasseurfantomes renfield loupreveur copycat' /* ★ */, 'tanneur chasseurfantomes renfield loupreveur copycat pestiferee' /* ★ */]],
  ] },
  { title: 'Tout type de configuration', team: 'village', list: [
    ['anarchie', 'Anarchie', 'Difficile'],
  ] },
];

const countOf = (ids) => ids.reduce((deck, id) => ({ ...deck, [id]: (deck[id] || 0) + 1 }), {});

/** { id, name, level, min, max, decks: [les cartes pour min joueurs, puis un de plus…] }, ou random à la place de decks. */
function scenario([id, name, level, cards, more]) {
  if (!cards) return { id, name, level, min: MIN_PLAYERS, max: MAX_PLAYERS, random: true };
  const decks = [cards, ...more.map((extra) => `${cards} ${extra}`)].map((text) => countOf(text.split(' ')));
  const min = cards.split(' ').length - 3;
  return { id, name, level, min, max: min + more.length, decks };
}
export const GROUPS = BOOKLET.map(({ title, team, list }) => ({ title, team, scenarios: list.map(scenario) }));
export const SCENARIOS = GROUPS.flatMap((group) => group.scenarios);
export const SCENARIO_BY_ID = Object.fromEntries(SCENARIOS.map((s) => [s.id, s]));

// ---------- le paquet ----------
/** Ce que contient la boîte : chaque personnage une fois, sauf les Francs-maçons et les Villageois, qui vont par deux. */
export const BOX = ROLES.flatMap(({ id }) => (id === 'francmacon' || id === 'villageois' ? [id, id] : [id]));
const MONSTERS_MAX = 3; // Anarchie : trois Loups-Garous ou Vampires au maximum
const isMonster = (id) => WOLF_IDS.includes(id) || VAMPIRE_IDS.includes(id);

/** Anarchie : complète ou réduit ce paquet, au hasard, pour ce nombre de joueurs. */
function draw(players, deck, rng) {
  const take = (list) => list.splice(Math.floor(rng() * list.length), 1)[0];
  const cards = Object.entries(deck).flatMap(([id, n]) => Array(n).fill(id));
  const box = [...BOX];
  for (const id of cards) box.splice(box.indexOf(id), 1);
  while (cards.length > players + 3) take(cards);
  while (cards.length < players + 3) {
    const id = take(box);
    if (!isMonster(id) || cards.filter(isMonster).length < MONSTERS_MAX) cards.push(id);
  }
  return countOf(cards);
}

/**
 * Le paquet d'un scénario pour ce nombre de joueurs ou, à défaut, pour le plus proche où il se joue.
 * deck : le tirage en cours d'une Anarchie, qu'on garde quand un joueur arrive ou s'en va.
 */
export function deckOf(id, players, deck = {}, rng = Math.random) {
  const { min, max, decks } = SCENARIO_BY_ID[id];
  const n = Math.min(max, Math.max(min, players));
  return decks ? { ...decks[n - min] } : draw(n, deck, rng);
}

// ---------- l'écran de choix, commun aux deux modes ----------
/** « 3 à 6 joueurs », « 6 ou 7 joueurs ». */
export const rangeOf = ({ min, max }) => `${min} ${max === min + 1 ? 'ou' : 'à'} ${max} joueurs`;

/** « Loup-Garou, Voyante, Villageois ×2 ». */
export const cardsOf = (deck) => Object.entries(deck).map(([id, n]) => `${ROLE_BY_ID[id].name}${n > 1 ? `\u00a0×${n}` : ''}`).join(', ');

/** Ce scénario se joue-t-il à ce nombre de joueurs ? */
export const fits = ({ min, max }, players) => players >= min && players <= max;

/** Un scénario de la liste, avec ses cartes s'il se joue à ce nombre de joueurs. */
function item(s, team, players, current) {
  const on = s.id === current;
  const facts = [s.level, rangeOf(s)];
  let cards = '';
  if (fits(s, players) && s.random) cards = 'Des cartes tirées au hasard parmi toutes celles de la boîte, avec trois Loups-Garous ou Vampires au maximum.';
  else if (fits(s, players)) {
    const deck = deckOf(s.id, players);
    cards = cardsOf(deck);
    if (MARK_ROLE_IDS.some((id) => deck[id])) facts.push('marques');
    if (deck.conservateur) facts.push('artefacts');
  }
  return `<li class="pick team-${team}${on ? ' on' : ''}"><button class="pick-main" data-act="scenario" data-id="${s.id}" aria-pressed="${on}">
    <span class="pick-text"><b>${s.name}</b><small class="pick-facts">${facts.join(' · ')}</small>${cards && `<small>${cards}</small>`}</span></button></li>`;
}

/**
 * Le nombre de joueurs, les scénarios qui lui conviennent, puis les autres. Le résultat est du HTML, sans rien qui vienne d'un joueur.
 * Appuis : data-act="count" (data-n) et data-act="scenario" (data-id).
 */
export function scenarioChoice(players, current) {
  const counts = Array.from({ length: MAX_PLAYERS - MIN_PLAYERS + 1 }, (_, i) => MIN_PLAYERS + i);
  const part = (title, team, items) => (items.length ? `<h3 class="team-title team-${team}"><span>${title}</span></h3><ul class="picks">${items.join('')}</ul>` : '');
  const items = (test) => ({ scenarios, team }) => scenarios.filter((s) => fits(s, players) === test).map((s) => item(s, team, players, current));
  return `<div class="scenarios">
    <p>Vous serez combien&nbsp;?</p>
    <div class="counts" role="group" aria-label="Nombre de joueurs">${counts.map((n) => `<button data-act="count" data-n="${n}" aria-pressed="${n === players}">${n}</button>`).join('')}</div>
    <p class="muted">${SCENARIOS.filter((s) => fits(s, players)).length} scénarios se jouent à ${players}.</p>
    ${GROUPS.map((g) => part(g.title, g.team, items(true)(g))).join('')}
    ${part('Avec un autre nombre de joueurs', 'none', GROUPS.flatMap(items(false)))}</div>`;
}
