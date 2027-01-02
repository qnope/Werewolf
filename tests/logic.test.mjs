import test from 'node:test';
import assert from 'node:assert/strict';
import { ROLES, SCRIPT } from '../js/data.js';
import { buildSequence, marksNeeded, stepsOf, totalCards, playersFor } from '../js/sequence.js';
import { intonate, splitClauses, PROFILES } from '../js/voice.js';
import * as W from '../js/winner.js';
import { roleArt, markArt } from '../js/art.js';
import { cardFace, cardBack } from '../js/cards.js';
import { DETAILS, winText } from '../js/details.js';

const texts = (sel) => buildSequence(sel).filter((e) => e.type === 'say').map((e) => e.text);
const stepIds = (sel) => stepsOf(buildSequence(sel)).map((s) => s.step);

test('partie sans marques : pas de crépuscule ni de découverte des marques', () => {
  const ev = buildSequence({ loupgarou: 2, voyante: 1, voleur: 1, villageois: 2 });
  assert.equal(ev[0].text, 'Fermez tous les yeux.');
  assert.equal(ev[0].phase, 'night');
  assert.deepEqual(stepIds({ loupgarou: 2, voyante: 1, voleur: 1 }), ['ouverture', 'loups', 'voyante', 'voleur', 'reveil']);
  assert.ok(!texts({ loupgarou: 2 }).some((t) => t.includes('marque')));
  assert.equal(ev.at(-1).text, 'Réveillez-vous tous et ouvrez les yeux.');
});

test('les marques ajoutent le crépuscule et la découverte des marques, dans l’ordre des jetons', () => {
  const sel = { assassin: 1, cupidon: 1, vampire: 1, loupgarou: 1, insomniaque: 1, copycat: 1 };
  assert.deepEqual(stepIds(sel), ['ouverture', 'copycat', 'vampires', 'cupidon', 'assassin', 'marques', 'loups', 'insomniaque', 'reveil']);
  assert.equal(buildSequence(sel)[0].phase, 'dusk');
  assert.deepEqual(marksNeeded(sel).map((m) => m.id), ['vampire', 'amour', 'clarte', 'assassin']);
});

test('Copycat seul : crépuscule sans découverte des marques', () => {
  assert.deepEqual(stepIds({ copycat: 1, voyante: 1 }), ['ouverture', 'copycat', 'voyante', 'reveil']);
  assert.deepEqual(marksNeeded({ copycat: 1 }), []);
});

test('les répliques qui parlent de marques s’adaptent', () => {
  const without = texts({ gremlin: 1, trappeur: 1, diseuse: 1 }).join(' ');
  assert.ok(!without.includes('marque'));
  const withMarks = texts({ gremlin: 1, trappeur: 1, diseuse: 1, pretre: 1 }).join(' ');
  assert.ok(withMarks.includes('les cartes ou les marques de deux autres joueurs'));
  assert.ok(withMarks.includes('la marque d’un autre joueur'));
});

test('Loups-Garous appelés pour tout rôle de loup ; variante du loup rêveur', () => {
  assert.ok(stepIds({ loupalpha: 1 }).includes('loups'));
  const t = texts({ loupgarou: 1, loupreveur: 1 });
  assert.ok(t.includes('Loups-Garous, sauf le loup rêveur, réveillez-vous et reconnaissez-vous. Loup rêveur, lève le pouce.'));
  assert.ok(t.includes('Loup rêveur, baisse le pouce.'));
  assert.ok(!stepIds({ loupreveur: 1, loupgarou: 1 }).includes('loupreveur'));
});

test('le Comte réveille aussi les Vampires', () => {
  assert.deepEqual(stepIds({ comte: 1 }).slice(1, 4), ['vampires', 'comte', 'marques']);
});

test('le Maître se réveille avec les Vampires, sans étape à lui', () => {
  assert.deepEqual(stepIds({ maitre: 1 }), ['ouverture', 'vampires', 'marques', 'reveil']);
  assert.deepEqual(stepIds({ maitre: 1, vampire: 1, comte: 1 }), ['ouverture', 'vampires', 'comte', 'marques', 'reveil']);
  assert.deepEqual(marksNeeded({ maitre: 1 }).map((m) => m.id), ['vampire', 'clarte']);
  assert.equal(W.configFromSelection({ maitre: 1, voyante: 1 }).monsters, 'vampires');
  assert.equal(W.configFromSelection({ maitre: 1, loupgarou: 1 }).mode, 'epic');
});

test('chaque rôle qui se réveille a son étape, sa voix et son illustration', () => {
  for (const r of ROLES) {
    assert.ok(roleArt(r.id).startsWith('<svg'), r.id);
    if (!r.phase) continue;
    const ids = stepIds({ [r.id]: 1 });
    assert.ok(ids.length > 2, `aucune étape pour ${r.id}`);
    assert.ok(PROFILES[r.id], `aucune voix pour ${r.id}`);
  }
  for (const s of SCRIPT) assert.ok(PROFILES[s.role], s.role);
  assert.ok(markArt('amour').startsWith('<svg'));
  assert.equal(totalCards({ loupgarou: 2, voyante: 1, inconnu: 4 }), 3);
});

test('découpage et intonations', () => {
  assert.deepEqual(splitClauses('À 3, pointez tous un joueur du doigt : 1, 2, 3 !'), ['À 3, pointez tous un joueur du doigt :', '1,', '2,', '3 !']);
  const seg = intonate('Voyante, réveille-toi. Tu peux regarder soit la carte d’un autre joueur, soit deux cartes au centre de la table.', 'wake', 'voyante');
  assert.equal(seg[0].text, 'Voyante,');
  assert.ok(seg[0].pitch > PROFILES.voyante.pitch, 'l’appel monte');
  assert.ok(seg.at(-1).pitch < seg.at(-2).pitch, 'la fin de phrase retombe');
  assert.equal(seg.map((s) => s.text).join(' '), 'Voyante, réveille-toi. Tu peux regarder soit la carte d’un autre joueur, soit deux cartes au centre de la table.');
  const wolf = intonate('Loups-Garous, fermez les yeux.', 'sleep', 'loupgarou');
  assert.ok(wolf[0].pitch < 0.6 && wolf[0].volume < 1);
  const flat = intonate('Loups-Garous, fermez les yeux.', 'sleep', 'loupgarou', { character: false });
  assert.ok(flat[0].pitch > 0.8);
  for (const id of Object.keys(PROFILES)) for (const s of intonate('Rôle, réveille-toi. Tu peux agir, ou non.', 'wake', id, { speed: 1.3 })) {
    assert.ok(s.pitch >= 0.1 && s.pitch <= 2 && s.rate >= 0.5 && s.rate <= 1.8 && s.volume > 0 && s.volume <= 1);
  }
});

test('le nombre de joueurs se déduit des cartes : une par joueur et trois au milieu', () => {
  assert.equal(playersFor({ loupgarou: 2, voyante: 1, voleur: 1, sorciere: 1, insomniaque: 1, villageois: 2 }), 5);
  assert.equal(playersFor({ loupgarou: 2, voyante: 1, villageois: 3 }), 3);
  assert.equal(playersFor({ voyante: 1 }), 0);
  assert.equal(playersFor({}), 0);
});

const all = W.defaultConfig();
const run = (cfg, answers) => W.replay(cfg, answers);
const won = (cfg, answers) => { const s = run(cfg, answers); assert.equal(s.node, 'result', `pas de résultat, arrêté sur ${s.node}`); return s.winners; };
const Y = true; const N = false; const I = null;

test('vainqueur, partie classique', () => {
  assert.deepEqual(won(all, [N, Y]), ['monsters']);
  assert.deepEqual(won(all, [N, N]), ['village']);
  // mort, pas de Chasseur, pas d'Amour, pas d'Assassin, pas de Tanneur, un monstre mort
  assert.deepEqual(won(all, [Y, N, N, N, N, Y]), ['village']);
  assert.deepEqual(won(all, [Y, N, N, N, N, N, Y]), ['monsters']);
  assert.deepEqual(won(all, [Y, N, N, N, N, N, N]), ['nobody']);
  assert.deepEqual(won(all, [Y, N, N, N, Y, Y]), ['village', 'tanneur']);
  assert.deepEqual(won(all, [Y, N, N, N, Y, N]), ['tanneur']);
  // l'Assassin gagne avec le Village
  assert.deepEqual(won(all, [Y, N, N, Y, I, N, Y]), ['assassin', 'village']);
  // l'Assassin gagne seul quand personne d'autre ne gagne
  assert.deepEqual(won(all, [Y, N, N, Y, I, N, N, N]), ['assassin']);
});

test('boucle Chasseur / Amour : chaque question n’est validée qu’une fois', () => {
  // Chasseur mort, puis un amoureux meurt : on ne redemande ni l'un ni l'autre.
  let s = run(all, [Y, Y, I, Y, I]);
  assert.equal(s.node, 'assassin');
  // Pas de Chasseur mort, un amoureux meurt : on redemande pour le Chasseur, puis on avance.
  s = run(all, [Y, N, Y, I]);
  assert.equal(s.node, 'hunter');
  assert.equal(W.answer(s, all, N).node, 'assassin');
  assert.equal(run(all, [Y, N, Y, I, Y, I]).node, 'assassin');
});

test('les questions des rôles absents sont sautées', () => {
  const cfg = W.configFromSelection({ loupgarou: 2, voyante: 1, villageois: 2 });
  assert.equal(cfg.mode, 'classic');
  assert.equal(cfg.monsters, 'wolves');
  assert.deepEqual(won(cfg, [Y, Y]), ['village']);
  assert.deepEqual(won(cfg, [Y, N, Y]), ['wolves']);
  assert.equal(W.view(run(cfg, [Y])).text, 'Au moins un Loup-Garou est mort ?');
  assert.equal(W.configFromSelection({}).hunter, true);
});

test('le Garde du corps et le Maître se rappellent au moment de compter les morts', () => {
  const hint = (selection) => W.view(W.start(W.configFromSelection(selection))).hint;
  assert.ok(!hint({ loupgarou: 1, voyante: 1 }));
  assert.match(hint({ loupgarou: 1, gardeducorps: 1 }), /^Garde du corps : .* au moins deux voix\.$/);
  assert.match(hint({ vampire: 1, maitre: 1 }), /^Maître : .* au moins deux voix\.$/);
  const epic = W.configFromSelection({ loupgarou: 1, maitre: 1, gardeducorps: 1 });
  assert.match(W.view(run(epic, [N, N, I])).hint, /Garde du corps.*Maître/);
});

test('vainqueur, bataille épique', () => {
  const cfg = W.configFromSelection({ loupgarou: 1, vampire: 1, voyante: 1, tanneur: 1, chasseur: 1 });
  assert.equal(cfg.mode, 'epic');
  const pre = [N, N, I]; // aucune équipe absente, deux personnages meurent
  // Chasseur non, Tanneur non, puis schéma (3)
  assert.deepEqual(won(cfg, [...pre, Y, N, N, Y, Y]), ['village']);
  assert.deepEqual(won(cfg, [...pre, Y, N, N, Y, N]), ['vampires']);
  assert.deepEqual(won(cfg, [...pre, Y, N, N, N, Y]), ['wolves']);
  assert.deepEqual(won(cfg, [...pre, Y, N, N, N, N]), ['nobody']);
  // (2) le Tanneur gagne, puis schéma (3)
  assert.deepEqual(won(cfg, [...pre, Y, N, Y, I, N, Y]), ['tanneur', 'wolves']);
  assert.deepEqual(won(cfg, [...pre, Y, N, Y, I, N, N]), ['tanneur']);
  // (1) personne n'est mort mais un monstre est en jeu
  assert.deepEqual(won(cfg, [...pre, N, Y]), ['nobody']);
  // une équipe de monstres au milieu : schéma classique
  assert.deepEqual(won(cfg, [Y, N, Y]), ['monsters']);
  // tout le Village au milieu : un monstre de chaque camp mort, personne ne gagne
  assert.deepEqual(won(cfg, [N, Y, Y, N, N, Y, Y]), ['nobody']);
  assert.deepEqual(won(cfg, [N, Y, Y, N, N, N, Y]), ['wolves']);
});

const idsOf = (svg) => [...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);

test('chaque rôle a sa carte, dans les trois formats, au même gabarit que le dos', () => {
  const frame = '<svg viewBox="0 0 300 420"';
  assert.ok(cardBack().startsWith(frame));
  for (const r of ROLES) {
    for (const variant of ['full', 'mini', 'tiny']) {
      const svg = cardFace(r.id, { variant });
      assert.ok(svg.startsWith(frame) && svg.endsWith('</svg>'), `${r.id} ${variant}`);
      assert.doesNotMatch(svg, /undefined|NaN/, `${r.id} ${variant}`);
    }
    assert.ok(cardFace(r.id).includes(`aria-label="${r.name.replace(/&/g, '&amp;')}"`), `nom accessible de ${r.id}`);
    assert.ok(cardFace(r.id, { label: false }).includes('aria-hidden="true"'));
  }
  assert.ok(cardFace('inconnu').startsWith(frame), 'un rôle inconnu donne un dos de carte');
});

test('deux cartes affichées ensemble ne partagent aucun identifiant', () => {
  const cards = [cardFace('voyante'), cardFace('voyante'), cardFace('voyante', { variant: 'tiny' }), cardBack(), cardBack(), roleArt('voyante'), markArt('amour')];
  const all = cards.flatMap(idsOf);
  assert.ok(all.length > 20);
  assert.equal(new Set(all).size, all.length);
  for (const svg of cards) {
    const own = new Set(idsOf(svg));
    for (const [, ref] of svg.matchAll(/url\(#([^)]+)\)/g)) assert.ok(own.has(ref), `référence ${ref} définie dans le même SVG`);
  }
});

test('chaque rôle a une fiche complète', () => {
  for (const r of ROLES) {
    const d = DETAILS[r.id];
    assert.ok(d, `fiche de ${r.id}`);
    for (const key of ['flavor', 'power', 'tip']) assert.ok(d[key]?.length > 15, `${key} de ${r.id}`);
    assert.ok(d.power.length > r.desc.length, `le pouvoir de ${r.id} détaille le résumé`);
    assert.ok(winText(r).length > 15, `victoire de ${r.id}`);
  }
  assert.deepEqual(Object.keys(DETAILS).sort(), ROLES.map((r) => r.id).sort());
});
