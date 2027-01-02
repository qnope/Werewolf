// Les phrases à trous du chat, celles que les joueurs simulés comprennent : « Je suis la Voyante et j’ai regardé la carte
// de Camille : c’est un Loup-Garou. » Module pur : l'écran s'en sert pour les composer, le créateur pour les relire.
//
// Une phrase voyage sous la forme { k, role, copy, v, x } : sa sorte, la carte annoncée, celle que le Copycat dit avoir copiée,
// la version de sa nuit, et ce qui remplit les trous, dans l'ordre. Son texte et ses faits (voir mind.js) en sont tirés ensemble :
// le chat affiche donc exactement ce que les joueurs simulés ont entendu.
import { MARKS, ROLES, ROLE_BY_ID } from '../data.js';
import { leftOf, others, rightOf } from './actions.js';
import { campOf, isMonster, stepOf } from './mind.js';
import { of } from './banter.js';
import { list } from './dom.js';

const THE = {
  copycat: 'le Copycat', vampire: 'un Vampire', maitre: 'le Maître', comte: 'le Comte', renfield: 'Renfield', pestiferee: 'la Pestiférée', cupidon: 'Cupidon',
  comploteuse: 'la Comploteuse', pretre: 'le Prêtre', assassin: 'l’Assassin', loupgarou: 'un Loup-Garou', loupreveur: 'le Loup rêveur',
  loupalpha: 'le Loup alpha', loupshaman: 'le Loup shaman', francmacon: 'un Franc-maçon', chose: 'La Chose', voyante: 'la Voyante',
  chasseurfantomes: 'le Chasseur de fantômes', trappeur: 'le Trappeur', voleur: 'le Voleur', sorciere: 'la Sorcière',
  diseuse: 'la Diseuse de bonne aventure', gremlin: 'le Gremlin', insomniaque: 'l’Insomniaque', divinateur: 'le Divinateur',
  conservateur: 'le Conservateur', villageois: 'un Villageois', chasseur: 'le Chasseur', gardeducorps: 'le Garde du corps',
  tanneur: 'le Tanneur',
};
const markOf = (id) => MARKS[id].name.replace(/^Marques/, 'une marque').replace(/^Marque/, 'la marque'); // « une marque d’Amour »

/** Ce que l'on sait de la table en écrivant. pub : la vue commune ; me : le siège de qui parle. */
function table(pub, me) {
  const { deck, players, shown, arts } = pub;
  const count = { ...deck, ...(deck.loupalpha && { loupgarou: (deck.loupgarou || 0) + 1 }) }; // le Loup alpha pose un Loup-Garou de plus
  return {
    pub, me, count, others: others(pub, me), near: [leftOf(pub, me), rightOf(pub, me)],
    cards: ROLES.map((r) => r.id).filter((id) => count[id]),
    marks: Object.keys(MARKS).filter((id) => pub.marks && (id === 'clarte' || ROLES.some((r) => deck[r.id] && r.marks?.includes(id)))),
    shown: others(pub, me).filter((s) => shown[s]), arts: others(pub, me).filter((s) => arts.includes(s)),
    name: (s) => (s === me ? 'moi-même' : players[s].name),
  };
}

// Les sortes de trous. ask : ce qu'on y lit tant qu'il est vide ; from : ce qu'on peut y mettre ; say : comment cela s'écrit.
const name = (s, t) => t.name(s);
const seat = (from) => ({ what: 'Joueur', ask: 'qui ?', from, say: name });
const ofSeat = (from) => ({ what: 'Joueur', ask: 'de qui ?', from, say: (s, t) => of(t.name(s)), label: name }); // « de Camille », « d’Alix »
const the = (from) => ({ what: 'Carte', ask: 'quelle carte ?', from, say: (id) => THE[id] });
const BLANKS = {
  joueur: seat((t) => t.others), de: ofSeat((t) => t.others),
  voisin: seat((t) => t.near), deVoisin: ofSeat((t) => t.near),
  tous: seat((t) => [t.me, ...t.others]),
  deVisible: ofSeat((t) => t.shown), deCharge: ofSeat((t) => t.arts), deMarque: ofSeat((t) => (t.marks.length ? t.others : [])),
  joueurs: { ...seat((t) => t.others), many: true, say: (ss, t) => list(ss.map(t.name)), label: name },
  pouces: { ...seat((t) => t.others), many: true, ask: 'les pouces de qui ?', say: (ss, t) => `${ss.length > 1 ? 'les pouces' : 'le pouce'} ${of(...ss.map(t.name))}`, label: name },
  carte: the((t) => t.cards), monstre: the((t) => t.cards.filter((id) => isMonster(id) || id === 'tanneur')),
  nom: { ...the((t) => t.cards), say: (id) => ROLE_BY_ID[id].name },
  marque: { what: 'Marque', ask: 'quelle marque ?', from: (t) => t.marks, say: markOf },
  mienne: { what: 'Marque', ask: 'quelle marque ?', from: (t) => t.marks.filter((id) => id !== 'vampire' && id !== 'chauvesouris'), say: markOf },
};

// Ce qu'on peut raconter de sa nuit : [texte, ...faits]. Dans un fait, $0 est ce que contient le premier trou, moi est qui parle,
// même la carte que l'on annonce, et visible celle que tout le monde voit.
const card = (s, role) => ({ k: 'seat', seat: s, role });
const center = (role) => ({ k: 'center', role }); // sans dire laquelle des cartes du milieu
const gave = (s, mark) => ({ k: 'gave', seat: s, mark });
const mate = (s, tag) => ({ k: 'mate', seat: s, tag });
const asleep = [['j’ai dormi toute la nuit']];
const pack = [['je n’ai vu aucun autre Loup-Garou'], ['ma meute, c’est {joueurs}', mate('$0', 'Loup-Garou')]];
const clan = [['je n’ai vu aucun autre Vampire'], ['mon clan, c’est {joueurs}', mate('$0', 'Vampire')]];
const TALES = {
  villageois: asleep, loupreveur: asleep, loupgarou: pack, loupalpha: pack, loupshaman: pack, vampire: clan, maitre: clan, comte: clan,
  chasseur: [['j’emporte quelqu’un avec moi si je meurs']],
  gardeducorps: [['je protège la personne que je pointe au vote']],
  tanneur: [['je ne gagne que si je meurs']],
  renfield: [['je n’ai trouvé aucun Vampire'], ['les Vampires, c’est {joueurs}', mate('$0', 'Vampire')]],
  assassin: [['ma cible, c’est {joueur}', gave('$0', 'assassin')]],
  pestiferee: [['j’ai donné la marque de Peste à {voisin}', gave('$0', 'peste')]],
  cupidon: [['j’ai donné les marques d’Amour à {tous} et à {tous}', gave('$0', 'amour'), gave('$1', 'amour')]],
  comploteuse: [['j’ai donné la marque du Traître à {tous}', gave('$0', 'traitre')], ['je n’ai trahi personne']],
  pretre: [['j’ai purifié ma marque et celle {de}', gave('moi', 'clarte'), gave('$0', 'clarte')], ['je n’ai purifié que ma propre marque', gave('moi', 'clarte')]],
  francmacon: [['l’autre Franc-maçon, c’est {joueur}', mate('$0', 'Franc-maçon')], ['je n’ai trouvé aucun autre Franc-maçon']],
  chose: [['j’ai tapoté l’épaule {deVoisin}', { k: 'tap', seat: '$0' }]],
  voyante: [
    ['j’ai regardé la carte {de} : c’est {carte}', card('$0', '$1')],
    ['j’ai vu au milieu {carte} et {carte}', center('$0'), center('$1')],
    ['je n’ai rien regardé'],
  ],
  chasseurfantomes: [
    ['j’ai regardé la carte {de} : c’est {carte}', card('$0', '$1')],
    ['j’ai regardé deux cartes : celle {de} ({nom}) et celle {de} ({nom})', card('$0', '$1'), card('$2', '$3')],
    ['je n’ai regardé aucune carte'],
  ],
  trappeur: [
    ['j’ai regardé la carte {de} : c’est {carte}', card('$0', '$1')],
    ['j’ai suivi deux pistes : {joueur} a la carte {nom}, et {joueur} porte {marque}', card('$0', '$1'), { k: 'mark', seat: '$2', mark: '$3' }],
    ['j’ai regardé la marque {de} : c’est {marque}', { k: 'mark', seat: '$0', mark: '$1' }],
    ['je n’ai rien regardé'],
  ],
  voleur: [['j’ai pris la carte {de} : maintenant, je suis {carte}', { k: 'swap', a: 'moi', b: '$0' }, card('moi', '$1')], ['j’ai gardé ma carte']],
  sorciere: [
    ['j’ai donné à {joueur} la carte {nom}, prise au milieu', center('$1'), { k: 'give', seat: '$0' }],
    ['j’ai gardé pour moi la carte {nom}, prise au milieu', center('$0'), { k: 'give', seat: 'moi' }],
    ['je n’ai touché à rien'],
  ],
  diseuse: [['j’ai vu se lever {pouces}', mate('$0', 'Pouce levé')], ['je n’ai vu aucun pouce levé']],
  gremlin: [
    ['j’ai échangé les cartes {de} et {de}', { k: 'swap', a: '$0', b: '$1' }],
    ['j’ai échangé les marques {deMarque} et {deMarque}', { k: 'marks', a: '$0', b: '$1' }],
    ['je n’ai rien échangé'],
  ],
  insomniaque: [['ma carte n’a pas bougé', card('moi', 'même')], ['ma carte a changé : maintenant, je suis {carte}', card('moi', '$0')]],
  divinateur: [
    ['j’ai retourné la carte {deVisible}', card('$0', 'visible')],
    ['j’ai regardé la carte {de} : c’est {monstre}, et je l’ai remise face cachée', card('$0', '$1')],
    ['je n’ai retourné aucune carte'],
  ],
  conservateur: [['j’ai posé un artefact sur la carte {deCharge}', { k: 'art', seat: '$0' }], ['je n’ai posé aucun artefact']],
};
const FEAR = ['la marque de Peur m’a fait rester au lit', { step: 'marques', k: 'mark', seat: 'moi', mark: 'peur' }];
const RELIC = ['l’artefact posé sur ma carte fait de moi un Villageois'];

const KINDS = {
  carte: { label: 'Ma carte' },
  vote: { label: 'Accuser', text: 'Je vote contre {joueur}.' },
  crois: { label: 'Défendre', text: 'Je crois {joueur}.' },
  demande: { label: 'Interroger', text: '{joueur}, quelle est ta carte ?' },
  calme: { label: 'Aucun monstre ?', text: 'Je ne vois aucun monstre parmi nous : votons chacun pour notre voisin de gauche.' },
  marque: { label: 'Ma marque', text: 'Je porte {mienne}.', when: (t) => t.pub.marks, facts: [{ step: 'marques', k: 'mark', seat: 'moi', mark: '$0' }] },
  chose: { label: 'La Chose', text: 'La Chose m’a tapoté l’épaule : c’est {voisin}.', when: (t) => t.count.chose, facts: [{ step: 'chose', k: 'mate', seat: '$0', tag: 'La Chose' }] },
};

// ---------- composer ----------
const split = (text) => text.split(/\{(\w+)\}/); // un texte, une sorte de trou, un texte…
const typesOf = (text) => split(text).filter((_, i) => i % 2);
const teller = ({ role, copy }) => (role === 'copycat' ? copy : role); // le rôle dont on raconte la nuit
const night = (role) => (TALES[role] ? [...TALES[role], FEAR, RELIC] : []); // ces deux-là se placent toujours à la fin

/** Un trou : { at, what, ask, many, options: [[valeur, nom]], value, text }. Le texte reste vide tant que la valeur ne convient pas. */
function blank(at, { what, ask, many, say, label = say }, options, value, t) {
  if (many) value = Array.isArray(value) ? options.filter((o) => value.includes(o)) : [];
  else if (!options.includes(value)) value = options.length === 1 ? options[0] : null;
  const empty = many ? !value.length : value == null;
  return { at, what, ask, many, options: options.map((o) => [o, label(o, t)]), value, text: empty ? '' : say(value, t) };
}

function fill(text, { role, x = [] }, t) {
  const types = typesOf(text).map((type) => BLANKS[type].what);
  // On ne cite pas deux fois le même joueur, ni une carte plus souvent que le paquet n'en compte.
  // La sienne non plus, sauf si le Loup alpha a pu l'envoyer au milieu de la table, où on l'aura revue.
  const free = (i) => (o) => {
    const used = x.filter((_, j) => j !== i && types[j] === types[i]).concat(types[i] === 'Carte' && !t.pub.deck.loupalpha ? role : []);
    return used.filter((y) => y === o).length < (types[i] === 'Carte' ? t.count[o] : 1);
  };
  return split(text).map((bit, i) => {
    const at = (i - 1) / 2;
    return i % 2 ? blank(at, BLANKS[bit], BLANKS[bit].from(t).filter(free(at)), x[at], t) : bit;
  });
}

/** Les versions de sa nuit que permet la carte annoncée : [[numéro, résumé]]. */
function versions(phrase, t) {
  const role = teller(phrase);
  return night(role).flatMap((tale, v) => {
    const possible = tale === FEAR ? t.marks.includes('peur') && ROLE_BY_ID[role].phase === 'night'
      : tale === RELIC ? campOf(role) !== 'village' && t.pub.arts.includes(t.me)
        : typesOf(tale[0]).every((type) => BLANKS[type].from(t).length);
    return possible ? [[v, split(tale[0]).map((bit, i) => (i % 2 ? (BLANKS[bit].ask === 'de qui ?' ? 'de …' : '…') : bit)).join('')]] : [];
  });
}

/** La phrase en morceaux, dans l'ordre : des textes, et les trous à remplir. */
export function parts(phrase, pub, me) {
  const t = table(pub, me);
  if (phrase.k !== 'carte') return fill(KINDS[phrase.k].text, phrase, t);
  const bits = ['Je suis ', blank('role', BLANKS.carte, t.cards.filter((id) => pub.deck[id]), phrase.role, t)];
  if (phrase.role === 'copycat') bits.push(', j’ai copié ', blank('copy', BLANKS.carte, t.cards.filter((id) => id !== 'copycat'), phrase.copy, t));
  if (bits.at(-1).text) {
    const tales = night(teller(phrase));
    const said = versions(phrase, t);
    const verb = (v) => tales[v][0].match(/^[^{]*[^{ ]/)[0]; // « j’ai regardé la carte », puis viennent ses trous
    const tale = blank('v', { what: 'Ma nuit', ask: 'et ensuite ?', say: verb, label: (v) => said.find(([o]) => o === v)[1] }, said.map(([v]) => v), phrase.v, t);
    bits.push([FEAR, RELIC].includes(tales[tale.value]) ? ', mais ' : ' et ', tale, ...(tale.text ? fill(tales[tale.value][0].slice(tale.text.length), phrase, t) : []));
  }
  return [...bits, '.'];
}

/** Les sortes de phrases qu'on peut dire à cette table : [[sorte, nom du bouton]]. */
export function kinds(pub, me) {
  const t = table(pub, me);
  return Object.entries(KINDS).filter(([, kind]) => !kind.when || kind.when(t)).map(([k, { label }]) => [k, label]);
}

/** Change ce que contient un trou. Changer de carte ou de version vide les trous qui suivent. */
export function change(phrase, at, value, pub, me) {
  const { k, role, x = [] } = phrase;
  if (at === 'v') return { ...phrase, v: value, x: [] };
  if (typeof at === 'number') return { ...phrase, x: Object.assign([...x], { [at]: value }) };
  const next = at === 'role' ? { k, role: value } : { k, role, copy: value };
  return teller(next) ? { ...next, v: versions(next, table(pub, me))[0][0], x: [] } : next;
}

// ---------- relire ----------
const HOLE = /^\$\d$/;

/** Les faits que dit une phrase, une fois ses trous remplis. */
function told(patterns, x, step, { me, pub }, role) {
  const real = (v) => (v === 'moi' ? me : v === 'même' ? role : HOLE.test(v) ? x[v[1]] : v);
  return patterns.flatMap((pattern) => {
    const fact = Object.fromEntries(Object.entries({ step, ...pattern }).map(([key, v]) => [key, real(v)]));
    if (fact.role === 'visible') fact.role = pub.shown[fact.seat];
    return Array.isArray(fact.seat) ? fact.seat.map((s) => ({ ...fact, seat: s })) : fact;
  });
}

/**
 * Relit une phrase, même venue du réseau : { text, claim: { role, facts } }, { text, call: { seat, calm } }, { text, back: siège },
 * { text, ask: siège } ou { text, facts }. Retourne null si un trou est vide, ou contient quelque chose d'impossible.
 */
export function read(phrase, pub, me) {
  if (!phrase || !kinds(pub, me).some(([k]) => k === phrase.k)) return null;
  const t = table(pub, me);
  const bits = parts({ ...phrase, x: Array.isArray(phrase.x) ? phrase.x : [] }, pub, me);
  const blanks = bits.filter((bit) => bit.options);
  if (blanks.some((b) => !b.text)) return null;
  const text = bits.map((bit) => bit.text ?? bit).join('');
  const x = blanks.filter((b) => typeof b.at === 'number').map((b) => b.value);
  const [seat0] = x;
  if (phrase.k === 'vote') return { text, call: { seat: seat0, calm: false } };
  if (phrase.k === 'calme') return { text, call: { seat: leftOf(pub, me), calm: true } };
  if (phrase.k === 'crois') return { text, back: seat0 };
  if (phrase.k === 'demande') return { text, ask: seat0 };
  if (phrase.k !== 'carte') return { text, facts: told(KINDS[phrase.k].facts, x, null, t) };
  const { value: v } = blanks.find((b) => b.at === 'v');
  const copied = phrase.role === 'copycat' ? [{ step: 'copycat', ...center(phrase.copy) }] : [];
  return { text, claim: { role: phrase.role, facts: [...copied, ...told(night(teller(phrase))[v].slice(1), x, stepOf(teller(phrase)), t, phrase.role)] } };
}

// ---------- se souvenir ----------
/** Remplit les trous d'une version avec ce qui s'est vraiment passé : { x, hits }, ou null si elle raconte autre chose. */
function recall([text, ...patterns], memory, { me, pub }, role) {
  const x = [];
  const types = typesOf(text);
  let rest = memory;
  for (const pattern of patterns) {
    const entries = Object.entries(pattern);
    const holes = entries.filter(([, v]) => HOLE.test(v));
    const real = (v, f) => ({ moi: me, même: role, visible: pub.shown[f.seat] }[v] ?? v);
    const fits = (f) => entries.every(([key, v]) => (HOLE.test(v) ? f[key] != null : f[key] === real(v, f)));
    const found = rest.filter(fits);
    if (!found.length) return null;
    const many = holes.some(([, v]) => BLANKS[types[v[1]]].many);
    for (const [key, v] of holes) x[v[1]] = many ? found.map((f) => f[key]) : found[0][key];
    rest = rest.filter((f) => (many ? !found.includes(f) : f !== found[0]));
  }
  return { x, hits: memory.length - rest.length };
}

/** Les phrases vraies que peut dire un joueur, déjà remplies : { carte, marque, chose }. facts : ce qu'il a retenu de la nuit (voir mind.js). */
export function truths({ pub, me, card: role, art, facts }) {
  const t = table(pub, me);
  const phrase = { k: 'carte', role, ...(role === 'copycat' && { copy: facts.find((f) => f.step === 'copycat')?.role }) };
  const who = teller(phrase);
  const mark = facts.find((f) => f.step === 'marques' && f.seat === me)?.mark;
  const thing = facts.find((f) => f.tag === 'La Chose')?.seat;
  const memory = facts.filter((f) => who && f.step === stepOf(who) && f.tag !== 'La Chose');
  const sure = art === 'blason' && campOf(who) !== 'village' ? RELIC : mark === 'peur' && !memory.length ? FEAR : null;
  const found = versions(phrase, t).flatMap(([v]) => {
    const tale = night(who)[v];
    const told = tale === sure ? { x: [], hits: Infinity } : tale !== RELIC && tale !== FEAR && recall(tale, memory, t, role);
    return told ? [{ v, ...told }] : [];
  }).sort((a, b) => b.hits - a.hits).map(({ v, x }) => ({ ...phrase, v, x })).find((a) => read(a, pub, me));
  return {
    carte: found || { k: 'carte' },
    ...(BLANKS.mienne.from(t).includes(mark) && { marque: { k: 'marque', x: [mark] } }), ...(thing != null && { chose: { k: 'chose', x: [thing] } }),
  };
}
