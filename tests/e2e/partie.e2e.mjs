// Parcours complet dans un vrai navigateur : préparation, nuit, jour, vote, vainqueur.
// La synthèse vocale est remplacée par une voix muette et instantanée qui note ce qui est dit.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

let server;
let browser;

before(async () => {
  server = await serve();
  browser = await chromium.launch();
});

after(async () => {
  await browser?.close();
  await server?.close();
});

async function open(saved) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript((state) => {
    window.__said = [];
    window.speechSynthesis.speak = (u) => { window.__said.push(u.text); setTimeout(() => u.onend?.(), 20); };
    if (state) localStorage.setItem('werewolf.v1', JSON.stringify(state));
  }, saved);
  await page.goto(server.url);
  await page.waitForSelector('.view-setup');
  return { page, errors };
}

const said = (page) => page.evaluate(() => window.__said.join(' '));

/** Saute les temps d'action jusqu'à l'écran attendu. */
async function skipTo(page, selector) {
  for (let i = 0; i < 400; i++) {
    if (await page.$(selector)) return;
    if (await page.$('.app.waiting')) await page.click('[data-act="next"]');
    await page.waitForTimeout(50);
  }
  throw new Error(`jamais arrivé à ${selector}`);
}

test('la préparation compte les joueurs et prépare les marques', async () => {
  const { page, errors } = await open();
  assert.equal(await page.textContent('#players'), '5');
  assert.ok(await page.isHidden('#marks'));
  await page.click('.role[data-id="cupidon"] [data-act="toggle"]');
  assert.equal(await page.textContent('#players'), '6');
  assert.match(await page.textContent('#marks'), /Marques d’Amour/);
  await page.click('.role[data-id="loupgarou"] [data-act="less"]');
  assert.equal(await page.textContent('#players'), '5');
  await page.fill('#wait', '15');
  await page.dispatchEvent('#wait', 'input');
  assert.equal(await page.textContent('#wait-v'), '15 s');
  await page.reload();
  assert.equal(await page.inputValue('#wait'), '15', 'les réglages sont conservés');
  assert.deepEqual(errors, []);
  await page.close();
});

test('la fiche d’un rôle détaille la carte et permet de l’ajouter', async () => {
  const { page, errors } = await open();
  assert.equal(await page.locator('.role .role-card > svg').count(), await page.locator('.role').count(), 'une carte par rôle');
  assert.equal(await page.locator('.role[data-id="comte"].on').count(), 0);
  await page.click('.role[data-id="comte"] [data-act="info"]');
  await page.waitForSelector('dialog.sheet[open]');
  const sheet = await page.textContent('dialog.sheet');
  for (const part of ['Comte', 'Pouvoir', 'Victoire', 'Marque de Peur', 'Conseil', 'Ce que dit le maître du jeu']) assert.ok(sheet.includes(part), part);
  await page.click('[data-act="sheet-listen"]');
  await page.waitForFunction(() => window.__said.length >= 2);
  assert.match(await said(page), /Comte, réveille-toi/);
  await page.click('[data-act="sheet-toggle"]');
  await page.waitForSelector('dialog.sheet:not([open])', { state: 'attached' });
  assert.equal(await page.locator('.role[data-id="comte"].on').count(), 1, 'le rôle est ajouté à la partie');
  assert.match(await page.textContent('#marks'), /Marque de Peur/);
  await page.click('.role[data-id="comte"] [data-act="info"]');
  assert.match(await page.textContent('[data-act="sheet-toggle"]'), /Retirer/);
  await page.click('[data-act="sheet-close"]');
  await page.waitForSelector('dialog.sheet:not([open])', { state: 'attached' });
  assert.equal(await page.locator('.role[data-id="comte"].on').count(), 1);
  const ids = await page.evaluate(() => [...document.querySelectorAll('svg [id]')].map((n) => n.id));
  assert.equal(new Set(ids).size, ids.length, 'aucun identifiant SVG en double dans la page');
  assert.deepEqual(errors, []);
  await page.close();
});

test('un scénario du livret prépare les cartes et suit le nombre de joueurs', async () => {
  const { page, errors } = await open();
  const players = () => page.textContent('#players');
  const cards = () => page.$$eval('.role.on', (all) => all.map((el) => [el.dataset.id, Number(el.querySelector('output')?.textContent || 1)]));
  const deck = async () => Object.fromEntries(await cards());
  const closed = () => page.waitForSelector('dialog.sheet:not([open])', { state: 'attached' });
  const step = (n) => `[data-act="players"][data-n="${n}"]`;
  assert.ok(await page.isHidden(step(1)), 'sans scénario, le nombre de joueurs se déduit des cartes');

  await page.click('[data-act="scenarios"]');
  assert.equal(await page.locator('[data-act="scenario"]').count(), 31);
  assert.equal(await page.textContent('.counts [aria-pressed="true"]'), '5', 'le nombre de joueurs actuel');
  await page.click('.counts [data-n="8"]');
  assert.match(await page.textContent('.scenarios'), /16 scénarios se jouent à 8\./);
  await page.click('[data-id="metamorphoses-malefiques"]');
  await closed();
  assert.equal(await players(), '8');
  assert.deepEqual(await deck(), { copycat: 1, sorciere: 1, voyante: 1, voleur: 1, gremlin: 1, insomniaque: 1, conservateur: 1, loupgarou: 1, loupreveur: 1, loupalpha: 1, loupshaman: 1 });
  assert.match(await page.textContent('#scenario'), /Métamorphoses maléfiques.*Cartes à sortir.: Loup alpha, Loup shaman, Copycat/s);
  const note = () => page.textContent('#cards-note');
  assert.match(await note(), /Loup alpha : tous les loups sont déjà pris\. Posez en plus une carte inutilisée.*Conservateur : préparez les artefacts, sans le dentier du Vampire\./);

  // Un joueur de moins, puis la page rechargée : on reste dans le scénario.
  await page.click(step(-1));
  assert.equal(await players(), '7');
  assert.ok(!('conservateur' in await deck()));
  await page.reload();
  assert.equal(await players(), '7');
  assert.match(await page.textContent('#scenario'), /Métamorphoses maléfiques/);
  for (let n = 7; n > 3; n--) await page.click(step(-1));
  assert.ok(await page.isDisabled(step(-1)), 'il se joue à partir de 3');
  assert.match(await note(), /^Loup alpha : posez en plus une carte Loup-Garou au milieu, elle ne compte pas ici\.$/);

  // Un scénario pour un autre nombre de joueurs : on prend le plus proche.
  await page.click('[data-act="scenarios"]');
  await page.click('[data-id="dernier-combat"]');
  await closed();
  assert.equal(await players(), '8');
  assert.equal((await deck()).francmacon, 2);
  assert.match(await page.textContent('#marks'), /Marque du Vampire/);
  assert.match(await note(), /posez en plus une carte Loup shaman au milieu/, 'le Loup-Garou est déjà dans le paquet');

  // Anarchie : le tirage grandit avec la table, et se refait à la demande.
  await page.click('[data-act="scenarios"]');
  await page.click('[data-id="anarchie"]');
  await closed();
  const before = await deck();
  await page.click(step(1));
  assert.equal(await players(), '9');
  const grown = await deck();
  for (const [id, n] of Object.entries(before)) assert.ok(grown[id] >= n, id);
  await page.click('[data-act="redraw"]');
  assert.equal(await players(), '9');
  assert.notDeepEqual(await deck(), grown);

  // Une carte changée à la main : ce n'est plus le scénario du livret.
  await page.click('.role.on [data-act="toggle"]');
  assert.match(await page.textContent('#scenario'), /Suivez l’un des 31 scénarios/);
  assert.ok(await page.isHidden(step(1)));
  assert.deepEqual(errors, []);
  await page.close();
});

test('une partie entière, de la nuit au vainqueur', async () => {
  const { page, errors } = await open({ selection: { loupgarou: 1, vampire: 1, cupidon: 1, voyante: 1, chasseur: 1, tanneur: 1, villageois: 2 }, wait: 5 });
  await page.click('[data-act="start"]');
  await page.waitForSelector('.view-night');

  // Pause pendant un temps d'action : le décompte s'arrête, puis reprend.
  await page.waitForSelector('.app.waiting');
  await page.click('[data-act="toggle"]');
  const frozen = await page.textContent('#seconds');
  await page.waitForTimeout(1200);
  assert.equal(await page.textContent('#seconds'), frozen);
  assert.equal(await page.getAttribute('#toggle', 'aria-label'), 'Reprendre');
  await page.click('[data-act="toggle"]');

  await skipTo(page, '.view-day');
  const night = await said(page);
  for (const part of ['Fermez tous les yeux.', 'Vampires,', 'Cupidon,', 'regardez secrètement votre marque.', 'Loups-Garous,', 'Voyante,', 'ouvrez les yeux.']) {
    assert.ok(night.includes(part), `réplique manquante : ${part}`);
  }
  assert.ok(night.indexOf('Vampires,') < night.indexOf('Cupidon,') && night.indexOf('Cupidon,') < night.indexOf('Loups-Garous,'), 'ordre des jetons');

  await page.click('[data-act="vote"]');
  await page.click('[data-act="winner"]');
  await page.waitForSelector('.view-winner');
  assert.equal(await page.getAttribute('[data-act="epic"]', 'aria-pressed'), 'true', 'loups et vampires : bataille épique');
  // Aucune équipe absente, deux morts, ni Chasseur ni amoureux, Tanneur mort, un Vampire mort seulement.
  for (const a of ['no', 'no', 'continue', 'yes', 'no', 'no', 'yes', 'continue', 'no', 'yes']) await page.click(`[data-act="${a}"]`);
  assert.deepEqual(await page.$$eval('.result-title', (els) => els.map((e) => e.textContent)), ['Le Tanneur gagne !', 'La Meute de Loups-Garous gagne !']);
  await page.click('[data-act="back"]');
  assert.equal(await page.textContent('.q-text'), 'Au moins un Vampire est mort ?');
  assert.deepEqual(errors, []);
  await page.close();
});
