// Ce que fait chaque rôle quand la nuit l'appelle. Module pur : il ne modifie que l'état `g` du moteur.
//
// Chaque étape décrit : who(g) les sièges appelés, open(g, s) ce qu'ils voient ou doivent choisir,
// pick(g, s, choix) l'effet de leur choix, et settle(g, sièges, cible) pour un choix de groupe.
// Un siège est l'indice d'un joueur autour de la table ; une carte distribuée porte l'indice de son premier siège.
import { MARKS, ROLE_BY_ID, WOLF_IDS, VAMPIRE_IDS } from '../data.js';

export const ARTIFACTS = {
  griffe: { name: 'Griffe du Loup-Garou', role: 'loupgarou', note: 'Tu es désormais un Loup-Garou, quoi que dise ta carte.' },
  morsure: { name: 'Morsure du Vampire', role: 'vampire', note: 'Tu es désormais un Vampire, quoi que dise ta carte.' },
  blason: { name: 'Blason du Villageois', role: 'villageois', note: 'Tu es désormais un simple Villageois, quoi que dise ta carte.' },
  gourdin: { name: 'Gourdin du Tanneur', role: 'tanneur', note: 'Tu es désormais un Tanneur : tu ne gagnes que si tu meurs.' },
  silence: { name: 'Masque du Silence', role: null, note: 'Coupe ton micro et n’écris plus dans le chat jusqu’à la fin du vote. Les gestes et les grimaces restent permis.' },
  honte: { name: 'Cape de la Honte', role: null, note: 'Tu peux parler, mais la table te reste cachée jusqu’au vote.' },
};

// ---------- outils ----------
export const seats = (g) => g.players.map((_, i) => i);
export const others = (g, s) => seats(g).filter((x) => x !== s);
/** Les sièges se suivent dans le sens des aiguilles d'une montre : le voisin de gauche est le suivant. */
export const leftOf = (g, s) => (s + 1) % g.players.length;
export const rightOf = (g, s) => (s + g.players.length - 1) % g.players.length;
export const nameOf = (g, s) => g.players[s].name;
export const roleName = (id) => ROLE_BY_ID[id].name;
export const faceAt = (g, s) => g.cards[g.at[s]].role;
const faceInCenter = (g, c) => g.cards[g.center[c]].role;
const isMonsterFace = (id) => WOLF_IDS.includes(id) || VAMPIRE_IDS.includes(id) || id === 'tanneur';
const list = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} et ${names.at(-1)}`);
const namesOf = (g, ss) => list(ss.map((s) => nameOf(g, s)));
const CENTER_NAMES = ['la première carte du milieu', 'la deuxième carte du milieu', 'la troisième carte du milieu', 'la carte posée par le Loup alpha'];
const centerName = (c) => CENTER_NAMES[c];
const markName = (id) => MARKS[id].name.replace(/^Marques?/, 'marque'); // « marque d’Amour »

export const playing = (g, ...roles) => seats(g).filter((s) => roles.includes(g.role[s]));
const log = (g, s, text) => g.priv[s].log.push({ step: g.step, text });
const note = (g, s, text) => { g.priv[s].note = text; };
/** Note affichée tout de suite et gardée dans le carnet du joueur. */
const learn = (g, s, text) => { note(g, s, text); log(g, s, text); };
const tag = (g, s, other, text) => { g.priv[s].tags[other] = text; };
const seeSeat = (g, s, other) => { g.priv[s].see.seats[other] = faceAt(g, other); };
const seeCenter = (g, s, c) => { g.priv[s].see.center[c] = faceInCenter(g, c); };
const seeMark = (g, s, other) => { g.priv[s].see.marks[other] = g.marks[other]; };
const stir = (g, s) => { g.stirred[s] = true; }; // a changé ou consulté une carte ou une marque
const tell = (g, text) => g.story.push({ step: g.step, text });
const setMark = (g, s, mark) => { g.marks[s] = mark; };
const swapCards = (g, a, b) => { [g.at[a], g.at[b]] = [g.at[b], g.at[a]]; };
const swapCenter = (g, s, c) => { [g.at[s], g.center[c]] = [g.center[c], g.at[s]]; };

/**
 * Propose un choix à un joueur. modes : [{ id, zone: 'seat' | 'center', from: [indices], n, label }].
 * skip : libellé du bouton « ne rien faire », ou null si l'action est obligatoire.
 * live : le choix reste modifiable jusqu'à la fin de l'étape.
 */
export function ask(g, s, { text, modes, skip = null, live = false }) {
  g.priv[s].prompt = { key: `${g.round}.${++g.seq}`, text, modes, skip, live, picked: null };
}
const done = (g, s) => { g.priv[s].prompt = null; };
const seatMode = (from, n = 1, more = {}) => ({ id: 'seat', zone: 'seat', from, n, ...more });
/** Toutes les cartes du milieu, y compris celle que pose le Loup alpha : la règle officielle l'autorise à tous les rôles. */
const centerMode = (g, n = 1, more = {}) => ({ id: 'center', zone: 'center', from: g.center.map((_, i) => i), n, ...more });

// ---------- les étapes, dans l'ordre du dépliant ----------
export const ACTIONS = {
  copycat: {
    who: (g) => playing(g, 'copycat'),
    open(g, s) {
      ask(g, s, { text: 'Choisis une carte du milieu : tu incarneras ce personnage.', modes: [centerMode(g)] });
    },
    pick(g, s, { targets: [c] }) {
      const role = faceInCenter(g, c);
      g.cards[s].copied = role;
      g.role[s] = role;
      stir(g, s);
      seeCenter(g, s, c);
      done(g, s);
      learn(g, s, `Tu incarnes désormais : ${roleName(role)}. Si ce rôle est appelé, réveille-toi.`);
      tell(g, `${nameOf(g, s)} (Copycat) retourne ${centerName(c)} et prend l’apparence de : ${roleName(role)}.`);
    },
  },

  vampires: {
    who: (g) => playing(g, ...VAMPIRE_IDS),
    open(g, s, clan) {
      const mates = clan.filter((x) => x !== s);
      mates.forEach((m) => tag(g, s, m, 'Vampire'));
      log(g, s, mates.length ? `Vampires reconnus : ${namesOf(g, mates)}.` : 'Aucun autre Vampire n’a ouvert les yeux.');
      const prey = seats(g).filter((x) => !clan.includes(x));
      if (!prey.length) { note(g, s, 'Toute la table est déjà Vampire : il n’y a personne à mordre.'); return; }
      ask(g, s, {
        text: mates.length ? 'Choisissez ensemble qui mordre. Le dernier choix avant la fin du temps compte.' : 'Choisis qui mordre : cette personne rejoindra les Vampires.',
        modes: [seatMode(prey)], live: true,
      });
    },
    settle(g, clan, target) {
      setMark(g, target, 'vampire');
      clan.forEach((s) => { stir(g, s); log(g, s, `Le clan a mordu ${nameOf(g, target)}.`); });
      tell(g, `${clan.length > 1 ? 'Le clan des Vampires' : 'Un Vampire solitaire'} (${namesOf(g, clan)}) plante ses crocs : ${nameOf(g, target)} reçoit la marque du Vampire.`);
    },
  },

  comte: {
    who: (g) => playing(g, 'comte'),
    open(g, s) {
      const prey = others(g, s).filter((x) => !VAMPIRE_IDS.includes(g.role[x]) && g.marks[x] !== 'vampire');
      if (!prey.length) { learn(g, s, 'Il ne reste personne à effrayer : toute la table est Vampire.'); return; }
      ask(g, s, { text: 'Choisis qui effrayer : cette personne n’agira pas cette nuit.', modes: [seatMode(prey)] });
    },
    pick(g, s, { targets: [t] }) {
      setMark(g, t, 'peur');
      stir(g, s);
      done(g, s);
      learn(g, s, `${nameOf(g, t)} reçoit la marque de Peur.`);
      tell(g, `${nameOf(g, s)} (Comte) glace le sang de ${nameOf(g, t)} avec la marque de Peur.`);
    },
  },

  renfield: {
    who: (g) => playing(g, 'renfield'),
    open(g, s) {
      const clan = playing(g, ...VAMPIRE_IDS);
      const bitten = seats(g).filter((x) => g.marks[x] === 'vampire');
      clan.forEach((v) => tag(g, s, v, 'Vampire'));
      bitten.filter((x) => x !== s).forEach((x) => tag(g, s, x, 'Mordu'));
      const own = bitten.includes(s);
      setMark(g, s, 'chauvesouris');
      stir(g, s);
      learn(g, s, clan.length
        ? `Vampires : ${namesOf(g, clan)}. ${own ? 'C’est toi qu’ils montrent du doigt, mais ta marque devient celle de la Chauve-souris.' : bitten.length ? `Ils ont mordu ${namesOf(g, bitten)}.` : ''} Tu gagnes avec eux.`
        : 'Aucun Vampire autour de la table : tu joues avec le Village.');
      tell(g, clan.length
        ? `${nameOf(g, s)} (Renfield) reconnaît ses maîtres et prend la marque de la Chauve-souris.`
        : `${nameOf(g, s)} (Renfield) cherche ses maîtres, en vain, et prend la marque de la Chauve-souris.`);
    },
  },

  pestiferee: {
    who: (g) => playing(g, 'pestiferee'),
    open(g, s) {
      ask(g, s, { text: 'Choisis ton voisin de gauche ou de droite. Voter contre cette personne empêchera de gagner.', modes: [seatMode([leftOf(g, s), rightOf(g, s)])] });
    },
    pick(g, s, { targets: [t] }) {
      setMark(g, t, 'peste');
      stir(g, s);
      done(g, s);
      learn(g, s, `${nameOf(g, t)} reçoit la marque de Peste.`);
      tell(g, `${nameOf(g, s)} (Pestiférée) tousse sur ${nameOf(g, t)}, qui reçoit la marque de Peste.`);
    },
  },

  cupidon: {
    who: (g) => playing(g, 'cupidon'),
    open(g, s) {
      ask(g, s, { text: 'Choisis deux personnes : si l’une meurt, l’autre meurt aussi.', modes: [seatMode(seats(g), 2)] });
    },
    pick(g, s, { targets }) {
      targets.forEach((t) => setMark(g, t, 'amour'));
      stir(g, s);
      done(g, s);
      learn(g, s, `${namesOf(g, targets)} reçoivent les marques d’Amour.`);
      tell(g, `${nameOf(g, s)} (Cupidon) décoche deux flèches : ${namesOf(g, targets)} portent les marques d’Amour.`);
    },
  },

  comploteuse: {
    who: (g) => playing(g, 'comploteuse'),
    open(g, s) {
      ask(g, s, { text: 'Tu peux donner la marque du Traître : son porteur ne gagnera que si un membre de sa propre équipe meurt.', modes: [seatMode(seats(g))], skip: 'Ne trahir personne' });
    },
    pick(g, s, { targets: [t] }) {
      setMark(g, t, 'traitre');
      stir(g, s);
      done(g, s);
      learn(g, s, `${nameOf(g, t)} reçoit la marque du Traître.`);
      tell(g, `${nameOf(g, s)} (Comploteuse) glisse la marque du Traître à ${nameOf(g, t)}.`);
    },
  },

  pretre: {
    who: (g) => playing(g, 'pretre'),
    open(g, s) {
      setMark(g, s, 'clarte');
      stir(g, s);
      log(g, s, 'Ta marque a été remplacée par une marque de Clarté.');
      tell(g, `${nameOf(g, s)} (Prêtre) purifie sa propre marque.`);
      ask(g, s, { text: 'Ta marque est purifiée. Tu peux aussi purifier celle d’une autre personne.', modes: [seatMode(others(g, s))], skip: 'Seulement la mienne' });
    },
    pick(g, s, { targets: [t] }) {
      setMark(g, t, 'clarte');
      done(g, s);
      learn(g, s, `${nameOf(g, t)} reçoit une marque de Clarté.`);
      tell(g, `${nameOf(g, s)} (Prêtre) purifie aussi la marque de ${nameOf(g, t)}.`);
    },
  },

  assassin: {
    who: (g) => playing(g, 'assassin'),
    open(g, s) {
      ask(g, s, { text: 'Choisis ta cible : tu gagnes si cette personne meurt.', modes: [seatMode(others(g, s))] });
    },
    pick(g, s, { targets: [t] }) {
      setMark(g, t, 'assassin');
      g.cards[s].marked = true;
      stir(g, s);
      done(g, s);
      learn(g, s, `Ta cible est ${nameOf(g, t)}.`);
      tell(g, `${nameOf(g, s)} (Assassin) choisit sa cible : ${nameOf(g, t)}.`);
    },
  },

  marques: {
    who: seats,
    open(g, s) {
      const mark = g.marks[s];
      seeMark(g, s, s);
      g.priv[s].mark = mark;
      g.fear[s] = mark === 'peur';
      learn(g, s, `Tu portes la ${markName(mark)}. ${MARKS[mark].note}`);
    },
  },

  loups: {
    who: (g) => playing(g, ...WOLF_IDS).filter((s) => g.role[s] !== 'loupreveur'),
    open(g, s, pack) {
      const dreamers = playing(g, 'loupreveur');
      const mates = pack.filter((x) => x !== s);
      g.pack = [...pack, ...dreamers];
      mates.forEach((m) => tag(g, s, m, 'Loup-Garou'));
      dreamers.forEach((m) => tag(g, s, m, 'Loup rêveur'));
      const asleep = dreamers.length ? ` Loup rêveur : ${namesOf(g, dreamers)}.` : '';
      if (mates.length) { learn(g, s, `Ta meute : ${namesOf(g, mates)}.${asleep}`); return; }
      log(g, s, `Aucun autre Loup-Garou n’a ouvert les yeux.${asleep}`);
      ask(g, s, { text: `Aucun autre Loup-Garou n’a ouvert les yeux.${asleep} Tu peux regarder une carte du milieu.`, modes: [centerMode(g)], skip: 'Ne pas regarder' });
    },
    pick(g, s, { targets: [c] }) {
      stir(g, s);
      seeCenter(g, s, c);
      done(g, s);
      learn(g, s, `Tu regardes ${centerName(c)} : ${roleName(faceInCenter(g, c))}.`);
      tell(g, `${nameOf(g, s)} en profite pour regarder ${centerName(c)} : ${roleName(faceInCenter(g, c))}.`);
    },
    aside(g, pack) {
      if (!pack.length) return;
      const dreamers = playing(g, 'loupreveur');
      dreamers.forEach((s) => learn(g, s, 'Tu dors, le pouce levé : la meute sait qui tu es.'));
      tell(g, pack.length > 1 ? `La meute se reconnaît : ${namesOf(g, pack)}.` : `${namesOf(g, pack)} est le seul Loup-Garou à ouvrir les yeux.`);
      if (dreamers.length) tell(g, `${namesOf(g, dreamers)} (Loup rêveur) lève le pouce dans son sommeil.`);
    },
  },

  loupalpha: {
    who: (g) => playing(g, 'loupalpha'),
    open(g, s) {
      const prey = others(g, s).filter((x) => !(g.pack || []).includes(x));
      if (!prey.length) { learn(g, s, 'Tes adversaires sont déjà tous des Loups-Garous.'); return; }
      ask(g, s, { text: 'Choisis qui transformer : sa carte est échangée avec la carte Loup-Garou du milieu.', modes: [seatMode(prey)] });
    },
    pick(g, s, { targets: [t] }) {
      swapCenter(g, t, 3);
      stir(g, s);
      done(g, s);
      learn(g, s, `Tu as échangé la carte de ${nameOf(g, t)} avec la carte Loup-Garou du milieu.`);
      tell(g, `${nameOf(g, s)} (Loup alpha) mord ${nameOf(g, t)}, qui reçoit la carte Loup-Garou du milieu sans le savoir.`);
    },
  },

  loupshaman: {
    who: (g) => playing(g, 'loupshaman'),
    open(g, s) {
      ask(g, s, { text: 'Tu peux regarder la carte d’une autre personne.', modes: [seatMode(others(g, s))], skip: 'Ne pas regarder' });
    },
    pick(g, s, { targets: [t] }) { lookAt(g, s, t, 'Loup shaman'); },
  },

  francsmacons: {
    who: (g) => playing(g, 'francmacon'),
    open(g, s, lodge) {
      const mates = lodge.filter((x) => x !== s);
      mates.forEach((m) => tag(g, s, m, 'Franc-maçon'));
      learn(g, s, mates.length ? `L’autre Franc-maçon : ${namesOf(g, mates)}.` : 'Aucun autre Franc-maçon n’a ouvert les yeux.');
    },
    aside(g, lodge) {
      if (lodge.length > 1) tell(g, `Les Francs-maçons se reconnaissent : ${namesOf(g, lodge)}.`);
      else if (lodge.length) tell(g, `${nameOf(g, lodge[0])} (Franc-maçon) cherche l’autre Franc-maçon, en vain.`);
    },
  },

  chose: {
    who: (g) => playing(g, 'chose'),
    open(g, s) {
      ask(g, s, { text: 'Choisis ton voisin de gauche ou de droite : tu vas lui tapoter l’épaule.', modes: [seatMode([leftOf(g, s), rightOf(g, s)])] });
    },
    pick(g, s, { targets: [t] }) {
      // Je tapote mon voisin de gauche : je suis donc à sa droite, et c'est son épaule droite que je touche.
      const side = t === leftOf(g, s) ? 'droite' : 'gauche';
      done(g, s);
      learn(g, s, `Tu as tapoté l’épaule ${side} de ${nameOf(g, t)}.`);
      learn(g, t, `On te tapote l’épaule ${side}… La Chose est assise à ta ${side}.`);
      tell(g, `${nameOf(g, s)} (La Chose) tapote l’épaule ${side} de ${nameOf(g, t)}.`);
    },
  },

  voyante: {
    who: (g) => playing(g, 'voyante'),
    open(g, s) {
      ask(g, s, {
        text: 'Tu peux regarder la carte d’une autre personne, ou deux cartes du milieu.',
        modes: [seatMode(others(g, s)), centerMode(g, 2)], skip: 'Ne pas regarder',
      });
    },
    pick(g, s, { mode, targets }) {
      if (mode === 'seat') { lookAt(g, s, targets[0], 'Voyante'); return; }
      const seen = targets.map((c) => `${centerName(c)} : ${roleName(faceInCenter(g, c))}`).join(' ; ');
      stir(g, s);
      targets.forEach((c) => seeCenter(g, s, c));
      done(g, s);
      learn(g, s, `Tu regardes ${seen}.`);
      tell(g, `${nameOf(g, s)} (Voyante) regarde ${seen}.`);
    },
  },

  chasseurfantomes: {
    who: (g) => playing(g, 'chasseurfantomes'),
    open(g, s) {
      ask(g, s, { text: 'Tu peux regarder une carte adverse, puis une deuxième. Si tu tombes sur un Loup-Garou, un Vampire ou un Tanneur, tu en deviens un.', modes: [seatMode(others(g, s))], skip: 'Ne pas regarder' });
    },
    pick(g, s, { targets: [t] }) {
      const first = Object.keys(g.priv[s].see.seats).length === 0;
      const face = lookAt(g, s, t, 'Chasseur de fantômes');
      if (isMonsterFace(face)) {
        const turned = WOLF_IDS.includes(face) ? 'loupgarou' : VAMPIRE_IDS.includes(face) ? 'vampire' : 'tanneur';
        g.cards[s].turned = turned;
        note(g, s, `${nameOf(g, t)} a la carte ${roleName(face)} : tu deviens toi aussi un ${roleName(turned)}.`);
        log(g, s, `Tu deviens toi aussi un ${roleName(turned)}.`);
        tell(g, `Sa curiosité se paie : ${nameOf(g, s)} devient un ${roleName(turned)}.`);
      } else if (first) {
        ask(g, s, { text: `${nameOf(g, t)} a la carte ${roleName(face)}. Tu peux en regarder une deuxième.`, modes: [seatMode(others(g, s).filter((x) => x !== t))], skip: 'M’arrêter là' });
      }
    },
  },

  trappeur: {
    who: (g) => playing(g, 'trappeur'),
    open(g, s) {
      ask(g, s, { text: 'Tu peux regarder la carte d’une autre personne.', modes: [seatMode(others(g, s))], skip: 'Passer' });
    },
    pick(g, s, { mode, targets: [t] }) {
      if (mode === 'seat') {
        const face = lookAt(g, s, t, 'Trappeur');
        if (g.marks) askMark(g, s, others(g, s).filter((x) => x !== t), `${nameOf(g, t)} a la carte ${roleName(face)}. `);
        return;
      }
      stir(g, s);
      seeMark(g, s, t);
      done(g, s);
      learn(g, s, `${nameOf(g, t)} porte la ${markName(g.marks[t])}.`);
      tell(g, `${nameOf(g, s)} (Trappeur) examine ${nameOf(g, t)}, qui porte la ${markName(g.marks[t])}.`);
    },
    pass(g, s, prompt) { // passer la carte laisse encore la marque
      if (g.marks && prompt.modes[0].id === 'seat') askMark(g, s, others(g, s), '');
    },
  },

  voleur: {
    who: (g) => playing(g, 'voleur'),
    open(g, s) {
      ask(g, s, { text: 'Tu peux échanger ta carte avec celle d’une autre personne, puis regarder ta nouvelle carte.', modes: [seatMode(others(g, s))], skip: 'Garder ma carte' });
    },
    pick(g, s, { targets: [t] }) {
      swapCards(g, s, t);
      stir(g, s);
      seeSeat(g, s, s);
      done(g, s);
      learn(g, s, `Tu as pris la carte de ${nameOf(g, t)} : ${roleName(faceAt(g, s))}. C’est désormais la tienne.`);
      tell(g, `${nameOf(g, s)} (Voleur) échange sa carte avec celle de ${nameOf(g, t)} et découvre : ${roleName(faceAt(g, s))}.`);
    },
  },

  sorciere: {
    who: (g) => playing(g, 'sorciere'),
    open(g, s) {
      ask(g, s, { text: 'Tu peux regarder une carte du milieu. Si tu le fais, tu devras l’échanger avec celle de quelqu’un, ou avec la tienne.', modes: [centerMode(g)], skip: 'Ne pas regarder' });
    },
    pick(g, s, { mode, targets: [t] }) {
      if (mode === 'center') {
        stir(g, s);
        seeCenter(g, s, t);
        g.held = t;
        log(g, s, `Tu regardes ${centerName(t)} : ${roleName(faceInCenter(g, t))}.`);
        ask(g, s, { text: `C’est la carte ${roleName(faceInCenter(g, t))}. À qui la donnes-tu ? Tu peux te choisir.`, modes: [seatMode(seats(g), 1, { id: 'give' })] });
        return;
      }
      const given = faceInCenter(g, g.held);
      swapCenter(g, t, g.held);
      g.priv[s].see.center = {};
      done(g, s);
      learn(g, s, t === s ? `Tu as gardé pour toi la carte ${roleName(given)}.` : `Tu as donné la carte ${roleName(given)} à ${nameOf(g, t)}.`);
      tell(g, `${nameOf(g, s)} (Sorcière) prend ${centerName(g.held)}, ${roleName(given)}, et ${t === s ? 'la garde pour soi' : `l’échange avec celle de ${nameOf(g, t)}`}.`);
      g.held = null;
    },
  },

  diseuse: {
    who: (g) => playing(g, 'diseuse'),
    open(g, s) {
      const thumbs = others(g, s).filter((x) => g.stirred[x]);
      thumbs.forEach((x) => tag(g, s, x, 'Pouce levé'));
      learn(g, s, thumbs.length ? `Pouces levés : ${namesOf(g, thumbs)}.` : 'Personne n’a levé le pouce.');
      tell(g, thumbs.length ? `${nameOf(g, s)} (Diseuse de bonne aventure) voit se lever les pouces de ${namesOf(g, thumbs)}.` : `${nameOf(g, s)} (Diseuse de bonne aventure) ne voit aucun pouce levé.`);
    },
  },

  gremlin: {
    who: (g) => playing(g, 'gremlin'),
    open(g, s) {
      const modes = [seatMode(others(g, s), 2, { id: 'cards', label: 'Leurs cartes' })];
      if (g.marks) modes.push(seatMode(others(g, s), 2, { id: 'marks', label: 'Leurs marques' }));
      ask(g, s, { text: g.marks ? 'Tu peux échanger les cartes ou les marques de deux autres personnes.' : 'Tu peux échanger les cartes de deux autres personnes.', modes, skip: 'Ne rien échanger' });
    },
    pick(g, s, { mode, targets: [a, b] }) {
      const what = mode === 'marks' ? 'marques' : 'cartes';
      if (mode === 'marks') [g.marks[a], g.marks[b]] = [g.marks[b], g.marks[a]];
      else swapCards(g, a, b);
      stir(g, s);
      done(g, s);
      learn(g, s, `Tu as échangé les ${what} de ${namesOf(g, [a, b])}.`);
      tell(g, `${nameOf(g, s)} (Gremlin) échange les ${what} de ${namesOf(g, [a, b])}.`);
    },
  },

  insomniaque: {
    who: (g) => playing(g, 'insomniaque'),
    open(g, s) {
      const moved = g.at[s] !== s;
      seeSeat(g, s, s);
      stir(g, s);
      learn(g, s, moved ? `Ta carte a changé : ${roleName(faceAt(g, s))}.` : `Ta carte n’a pas bougé : ${roleName(faceAt(g, s))}.`);
      tell(g, `${nameOf(g, s)} (Insomniaque) regarde sa carte : ${roleName(faceAt(g, s))}.`);
    },
  },

  divinateur: {
    who: (g) => playing(g, 'divinateur'),
    open(g, s) {
      ask(g, s, { text: 'Tu peux retourner la carte d’une autre personne. Elle restera visible, sauf si c’est un Loup-Garou, un Vampire ou un Tanneur.', modes: [seatMode(others(g, s))], skip: 'Ne rien retourner' });
    },
    pick(g, s, { targets: [t] }) {
      const face = lookAt(g, s, t, 'Divinateur');
      const hidden = isMonsterFace(face);
      g.shown[t] = !hidden;
      note(g, s, `${nameOf(g, t)} a la carte ${roleName(face)} : ${hidden ? 'tu la remets face cachée' : 'elle reste face visible'}.`);
      log(g, s, hidden ? 'Tu l’as remise face cachée.' : 'Tu l’as laissée face visible.');
      tell(g, hidden ? 'La carte est aussitôt remise face cachée.' : 'La carte reste face visible jusqu’au matin.');
    },
  },

  conservateur: {
    who: (g) => playing(g, 'conservateur'),
    open(g, s) {
      ask(g, s, { text: 'Tu peux poser un artefact, tiré au sort et face cachée, sur la carte d’une autre personne.', modes: [seatMode(others(g, s))], skip: 'Ne rien poser' });
    },
    pick(g, s, { targets: [t] }, rng) {
      const wolves = WOLF_IDS.some((id) => g.deck[id]);
      const vampires = VAMPIRE_IDS.some((id) => g.deck[id]);
      const pool = Object.keys(ARTIFACTS).filter((a) => (a !== 'griffe' || wolves) && (a !== 'morsure' || vampires));
      g.art[t] = pool[Math.floor(rng() * pool.length)];
      stir(g, s);
      done(g, s);
      learn(g, s, `Tu as posé un artefact sur la carte de ${nameOf(g, t)}, sans savoir lequel.`);
      tell(g, `${nameOf(g, s)} (Conservateur) pose un artefact devant ${nameOf(g, t)} : ${ARTIFACTS[g.art[t]].name}.`);
    },
  },
};

function lookAt(g, s, t, title) {
  const face = faceAt(g, t);
  stir(g, s);
  seeSeat(g, s, t);
  done(g, s);
  learn(g, s, `Tu regardes la carte de ${nameOf(g, t)} : ${roleName(face)}.`);
  tell(g, `${nameOf(g, s)} (${title}) regarde la carte de ${nameOf(g, t)} : ${roleName(face)}.`);
  return face;
}

function askMark(g, s, from, before) {
  ask(g, s, { text: `${before}Tu peux maintenant regarder la marque d’une autre personne.`, modes: [seatMode(from, 1, { id: 'mark' })], skip: 'Ne pas regarder' });
}
