// Parties en ligne complètes : plusieurs navigateurs, reliés par un vrai Firebase local (émulateurs).
// À lancer avec `npm run online`. La partie est accélérée, et la voix remplacée par une voix muette.
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ONLINE = {
  config: { apiKey: 'demo', projectId: 'demo-werewolf', databaseURL: 'http://127.0.0.1:9000?ns=demo-werewolf-default-rtdb' },
  emulators: { auth: 'http://127.0.0.1:9099', database: ['127.0.0.1', 9000] },
};

let server;
let browser;

before(async () => {
  server = await serve();
  browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] }); // un faux micro, qui fait « bip »
});

after(async () => {
  await browser?.close();
  await server?.close();
});

// ---------- un téléphone ----------
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Mobile/15E148 Safari/604.1';
/** ios : le joueur qui se présente comme un iPhone. cuts : ceux chez qui la voix du conteur coupe le micro et le son reçu. */
async function phone({ pace = 0.06, online = true, ios, cuts = [] } = {}, name = null) {
  const context = await browser.newContext({ viewport: { width: 390, height: 664 }, ...(ios && ios === name && { userAgent: IPHONE }) });
  context.setDefaultTimeout(8000);
  await context.addInitScript((setup) => {
    window.__WEREWOLF_ONLINE__ = setup;
    window.__said = [];
    window.__tracks = []; // les micros ouverts par la page, dans l'ordre
    const media = navigator.mediaDevices;
    const open = media?.getUserMedia.bind(media);
    if (open) media.getUserMedia = async (wish) => { const stream = await open(wish); window.__tracks.push(stream.getAudioTracks()[0]); return stream; };
    window.speechSynthesis.speak = (u) => { window.__said.push(u.text); setTimeout(() => u.onend?.(), 5); };
    if (!setup?.cuts) return;
    // Le défaut d'iOS 27 : dès que le téléphone parle, le micro ouvert se tait sans prévenir, et le son reçu se met en pause.
    let speaking = false;
    Object.defineProperty(window.speechSynthesis, 'speaking', { get: () => speaking });
    window.speechSynthesis.speak = (u) => {
      window.__said.push(u.text);
      speaking = true;
      const mic = window.__tracks.at(-1);
      if (mic) { mic.enabled = false; Object.defineProperty(mic, 'muted', { value: true }); }
      document.querySelectorAll('audio').forEach((el) => el.pause());
      setTimeout(() => { speaking = false; u.onend?.(); }, 200);
    };
  }, online ? { ...ONLINE, pace, stun: [], cuts: cuts.includes(name) } : null);
  const errors = [];
  return { context, errors, page: await tab({ context, errors }) };
}

async function tab({ context, errors }, hash = '') {
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.stack || String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(server.url + hash);
  return page;
}

async function create(name, opts) {
  const host = await phone(opts, name);
  const { page } = host;
  await page.click('[data-act="online-create"]');
  await page.fill('input[name="name"]', name);
  await page.click('[type="submit"]');
  await page.waitForSelector('.view-lobby .code');
  return { ...host, name, code: (await page.textContent('.code')).trim() };
}

async function join(code, name, opts) {
  const guest = await phone(opts, name);
  const { page } = guest;
  await page.click('[data-act="online-join"]');
  await page.fill('input[name="name"]', name);
  await page.fill('input[name="code"]', code.toLowerCase());
  await page.click('[type="submit"]');
  return { ...guest, name };
}

const add = (page, id) => page.click(`.picker [data-act="add"][data-id="${id}"]`);

/** Crée une partie, fait entrer les invités et compose le paquet au fil des arrivées, comme le fait le créateur. */
async function table(names, deck, opts) {
  const host = await create(names[0], opts);
  await host.page.click('[data-act="pick"]');
  for (const id of deck.slice(0, 4)) await add(host.page, id);
  await host.page.waitForSelector('.picker', { state: 'detached' });
  const guests = [];
  for (const [i, name] of names.slice(1).entries()) {
    const guest = await join(host.code, name, opts);
    // Le créateur est prévenu de l'arrivée, et on lui demande aussitôt une carte de plus.
    await host.page.waitForSelector('.picker .news');
    assert.match(await host.page.textContent('.picker .news'), /a rejoint la table/);
    await add(host.page, deck[4 + i]);
    await host.page.waitForSelector('.picker', { state: 'detached' });
    guests.push(guest);
  }
  return [host, ...guests];
}

const phase = (page, name) => page.waitForSelector(`.view-game[data-phase="${name}"]`, { timeout: 45000 });

/** Regarde sa carte et la repose. Retourne le nom du rôle reçu. */
async function peek({ page }) {
  await phase(page, 'cards');
  await page.click('[data-act="peek"]');
  await page.waitForSelector('.reveal .pc.up');
  const title = await page.textContent('.reveal-facts h2');
  await page.click('[data-act="seen"]');
  await page.waitForSelector('.reveal', { state: 'detached' });
  return title.replace(/^Tu es\s*:\s*/, '');
}

/** Un joueur automatique, dans la page : touche ce qui peut l'être, puis valide. */
const robot = ({ page }) => page.evaluate(() => {
  window.__robot ??= { moves: 0 };
  setInterval(() => {
    const ok = document.querySelector('.dock [data-act="confirm"]:not(:disabled)');
    if (ok) { window.__robot.moves++; ok.click(); return; }
    const choices = document.querySelectorAll('.table .spot.can:not(.on)');
    choices[Math.floor(Math.random() * choices.length)]?.click();
  }, 70);
});

const verdict = async ({ page }) => {
  await phase(page, 'end');
  await page.waitForSelector('.cast');
  return page.evaluate(() => ({
    title: document.querySelector('.tale h1').textContent,
    cast: [...document.querySelectorAll('.cast li')].map((li) => ({ name: li.querySelector('b').textContent, role: li.querySelector('div p:nth-child(2)').textContent })),
    story: [...document.querySelectorAll('.story h3')].map((h) => h.textContent),
  }));
};

const noErrors = (phones) => { for (const p of phones) assert.deepEqual(p.errors, [], `erreurs chez ${p.name}`); };
const leave = (phones) => Promise.all(phones.map((p) => p.context.close()));

const write = async ({ page }, text) => {
  await page.fill('.chat-form input', text);
  await page.press('.chat-form input', 'Enter');
};
const messages = (page) => page.$$eval('.chat-log li:not(.waiting) p', (els) => els.map((el) => el.textContent.replaceAll('\u00a0', ' '))); // l'affichage pose des espaces insécables
const hears = (page, n) => page.waitForFunction((count) => document.querySelectorAll('.chat-log li:not(.waiting):not(.chat-empty)').length === count, n);

/** Dit une phrase toute prête, après avoir rempli ses trous, dans l'ordre : [trou, ce qu'on y choisit]. */
const tell = async ({ page }, k, ...holes) => {
  await page.click(`.says [data-k="${k}"]`);
  for (const [at, label] of holes) await page.selectOption(`.says [data-at="${at}"]`, { label });
  await page.click('.says [data-act="tell"]');
};
/** Attend que quelqu'un prenne la parole après mon premier message. */
const replies = (page, name) => page.waitForSelector(`.chat-log .mine:not(.waiting) ~ li b:text-is("${name}")`);

// ---------- les parties ----------
describe('partie en ligne', { concurrency: 3 }, () => {
  it('se joue à cinq, du code au dénouement, puis se rejoue', { timeout: 90000 }, async () => {
    const players = await table(['Antoine', 'Léa', '<b id=x>Bob</b>', 'Zoé', 'zoé'], ['loupgarou', 'voyante', 'voleur', 'sorciere', 'cupidon', 'insomniaque', 'loupgarou', 'tanneur'], { pace: 0.15 }); // assez lent pour que l'écran, rafraîchi cinq fois par seconde, ne saute aucune phrase
    const [host, lea] = players;

    // Les pseudos sont affichés tels quels, jamais interprétés, et deux joueurs ne portent pas le même nom.
    await host.page.waitForFunction(() => document.querySelectorAll('.guests li').length === 5);
    const guests = await lea.page.$$eval('.guest-name', (els) => els.map((el) => el.firstChild.textContent.trim()));
    assert.deepEqual(guests, ['Antoine', 'Léa', '<b id=x>Bob</b>', 'Zoé', 'zoé 2']);
    assert.equal(await lea.page.$('#x'), null);
    assert.equal(await lea.page.$('[data-act="launch"]'), null, 'seul le créateur distribue');

    await host.page.click('[data-act="launch"]');
    const roles = await Promise.all(players.map(peek));
    await Promise.all(players.map(robot));
    await Promise.all(players.map((p) => phase(p.page, 'day')));
    await host.page.click('[data-act="vote"]');
    const ends = await Promise.all(players.map(verdict));

    // Tout le monde voit la même fin, et chacun avait bien la carte qu'on lui avait montrée.
    for (const end of ends) assert.deepEqual(end, ends[0]);
    assert.match(ends[0].title, /gagne|gagnant/);
    ends[0].cast.forEach(({ role }, s) => assert.ok(role.startsWith(roles[s]), `${role} / ${roles[s]}`));
    assert.equal(ends[0].story.at(-1), 'Le vote');
    const moves = await Promise.all(players.map((p) => p.page.evaluate(() => window.__robot.moves)));
    assert.ok(moves.every((n) => n >= 1), `chacun a au moins voté : ${moves}`);

    // L'histoire est racontée sur chaque téléphone, sans rien dire de privé.
    for (const p of players) {
      const said = await p.page.evaluate(() => window.__said.join(' '));
      assert.match(said, /Voyante, réveille-toi/);
      for (const line of [/Un hurlement/, /Une boule de cristal/, /Une fenêtre/, /Un chaudron/, /Les heures passent/]) assert.match(said, line);
    }

    await host.page.click('[data-act="again"]');
    await Promise.all(players.map((p) => p.page.waitForSelector('.view-lobby')));
    await host.page.click('[data-act="launch"]:not(:disabled)');
    await Promise.all(players.map((p) => phase(p.page, 'cards')));
    noErrors(players);
    await leave(players);
  });

  it('permet de s’écrire du salon au dénouement, sauf la nuit', { timeout: 90000 }, async () => {
    const players = await table(['Antoine', 'Léa', 'Karim'], ['loupgarou', 'voyante', 'voleur', 'villageois', 'villageois', 'villageois'], { pace: 0.1 });
    const [host, lea, karim] = players;

    // Au salon : trois messages d'affilée arrivent tous, dans l'ordre, et s'affichent tels quels.
    await lea.page.click('.chat-bar');
    for (const text of ['Salut', '<b id=x>Karim</b> est là', 'On commence ?']) await write(lea, text);
    await karim.page.waitForSelector('.chat-new:has-text("3")');
    assert.match(await karim.page.textContent('.chat-last'), /Léa.*On commence/);
    await karim.page.click('.chat-bar');
    await write(karim, 'Je suis prêt');
    await Promise.all([lea, karim].map((p) => hears(p.page, 4)));
    assert.deepEqual(await messages(karim.page), ['Salut', '<b id=x>Karim</b> est là', 'On commence ?', 'Je suis prêt']);
    assert.equal(await karim.page.$('#x'), null);

    // La partie démarre : la feuille se referme, pour que chacun voie sa carte. La nuit, plus de chat, et le brouillon attend.
    await host.page.click('[data-act="launch"]');
    await phase(lea.page, 'cards');
    await lea.page.waitForSelector('.chat-sheet', { state: 'detached' });
    await lea.page.click('.chat-bar');
    await lea.page.fill('.chat-form input', 'Je suis la Voyante');
    await lea.page.click('.chat-sheet [data-act="close"]');
    await Promise.all(players.map(peek));
    await phase(lea.page, 'night');
    assert.equal(await lea.page.isVisible('.chat-bar'), false);
    await Promise.all(players.map((p) => phase(p.page, 'day')));

    // Qui recharge la page retrouve la conversation.
    await lea.page.click('.chat-bar');
    assert.equal(await lea.page.inputValue('.chat-form input'), 'Je suis la Voyante');
    await lea.page.press('.chat-form input', 'Enter');
    await karim.page.reload();
    await karim.page.waitForSelector('.chat-new:has-text("4")');
    await lea.page.fill('.chat-form input', 'Je vote');
    await host.page.click('[data-act="vote"]');
    await Promise.all(players.map((p) => phase(p.page, 'vote')));
    await lea.page.waitForSelector('.chat-sheet', { state: 'detached' });

    // Un message envoyé juste avant un vote ne se perd pas, et le vote non plus.
    await lea.page.waitForSelector('.chair.can');
    await lea.page.click('.chat-bar');
    await lea.page.evaluate(() => {
      document.querySelector('.chat-form').requestSubmit();
      document.querySelector('.chair.can').click();
      document.querySelector('.dock [data-act="confirm"]').click();
    });
    await hears(lea.page, 6);
    await lea.page.waitForSelector('.ask-state');
    await lea.page.click('.chat-sheet [data-act="close"]');
    await host.page.waitForFunction(() => /Léa.*Je vote/.test(document.querySelector('.chat-last').textContent));

    // Au dénouement, puis au salon de la manche suivante, la conversation continue.
    await Promise.all([host, karim].map(robot));
    await verdict(lea);
    await lea.page.click('.chat-bar');
    await write(lea, 'Encore une !');
    await hears(lea.page, 7);
    await host.page.click('[data-act="again"]');
    await lea.page.waitForSelector('.view-lobby');
    await write(lea, 'Allez');
    await hears(lea.page, 9); // avec le titre de la nouvelle manche
    assert.equal(await lea.page.textContent('.chat-round'), 'Manche 2');
    noErrors(players);
    await leave(players);
  });

  it('fait entendre les joueurs entre eux, même la nuit', { timeout: 90000 }, async () => {
    const players = await table(['Antoine', 'Léa', 'Karim'], ['loupgarou', 'voyante', 'voleur', 'villageois', 'villageois', 'villageois'], { pace: 0.3, ios: 'Léa', cuts: ['Léa', 'Karim'] });
    const [host, lea, karim] = players;
    const loud = (page, n) => page.waitForFunction((k) => { // combien de micros se sont éclairés, chacun à son tour, le mien compris
      const ears = [...document.querySelectorAll('.ear.loud:not([hidden])')].map((el) => el.dataset.mic);
      window.__heard = new Set([...(window.__heard || []), ...ears]);
      return window.__heard.size === k;
    }, n, { polling: 50, timeout: 20000 });
    // Le faux micro ne fait que de brefs bips : on regarde les liaisons, puis le son qui arrive vraiment.
    const linked = (page, n) => page.waitForFunction((k) => document.querySelectorAll('.ear[data-link="ok"]:not([hidden])').length === k, n);
    const mic = (p) => p.page.click('.mic');

    await mic(host);
    await mic(lea);
    await lea.page.waitForSelector('.toast:has-text("couperait ton micro")');
    const said = (p) => p.page.evaluate(() => window.__said.length);
    const before = await said(lea);
    await Promise.all([host, lea].map((p) => linked(p.page, 2)));
    await Promise.all([host, lea].map((p) => loud(p.page, 2)));
    await karim.page.waitForSelector('.mic:has-text("(2)")'); // sans y être, on sait qui parle
    await mic(karim);
    await Promise.all(players.map((p) => linked(p.page, 3)));

    // La liaison suit les joueurs du salon à la nuit, et les micros y restent ouverts.
    await host.page.click('[data-act="launch"]');
    await Promise.all(players.map(peek));
    await phase(lea.page, 'night');
    await linked(lea.page, 3);
    assert.match(await lea.page.textContent('.mic'), /Micro ouvert/);

    // Sur iPhone, le conteur se tait tant qu'on est au vocal. Ailleurs, il se tait dès qu'il coupe un micro, et le micro revient.
    await karim.page.waitForSelector('.toast:has-text("couperait ton micro")');
    await karim.page.waitForFunction(() => window.__tracks.length === 2 && window.__tracks[0].readyState === 'ended');
    await karim.page.waitForSelector('.mic:has-text("Micro ouvert")');
    await Promise.all(players.map((p) => p.page.evaluate(() => { window.__heard = null; })));
    const spoken = await said(karim);
    await Promise.all(players.map((p) => loud(p.page, 3)));
    assert.ok(await karim.page.evaluate(() => [...document.querySelectorAll('audio')].every((el) => !el.paused)), 'le son des autres reprend');
    assert.deepEqual([await said(lea), await said(karim)], [before, spoken]);
    assert.ok(await said(host) > 2, 'ailleurs, le conteur continue');

    // Chacun peut couper le sien : les autres le voient, et n'entendent plus rien.
    await mic(karim);
    await lea.page.waitForSelector('.chair:has-text("Karim") .ear.shut');
    await lea.page.waitForTimeout(600);
    assert.equal(await lea.page.evaluate(async () => {
      for (let i = 0; i < 30; i++) {
        if ([...document.querySelectorAll('.chair')].some((c) => c.textContent.includes('Karim') && c.querySelector('.ear.loud'))) return 'entendu';
        await new Promise((ok) => setTimeout(ok, 50));
      }
      return 'muet';
    }), 'muet');

    // Recharger la page quitte le vocal ; on y revient d'un toucher.
    await karim.page.reload();
    await linked(lea.page, 2);
    await karim.page.waitForSelector('.mic:has-text("Vocal")', { state: 'attached' });
    await mic(karim);
    await Promise.all(players.map((p) => linked(p.page, 3)));

    // Le quitter pour de bon, sans quitter la table.
    await karim.page.click('.corner.on-menu');
    await karim.page.click('[data-act="quiet"]');
    await Promise.all([host, lea].map((p) => linked(p.page, 2)));
    noErrors(players);
    await leave(players);
  });

  it('se joue seul, avec des joueurs simulés qui bavardent et votent', { timeout: 60000 }, async () => {
    const alone = await create('Antoine');
    const { page } = alone;
    for (let i = 0; i < 3; i++) await page.click('[data-act="bot"]');
    await page.waitForFunction(() => document.querySelectorAll('.guests .bot-tag').length === 3);
    const names = await page.$$eval('.guest-name', (els) => els.map((el) => el.firstChild.textContent.trim()));
    await page.click('[data-act="pick"]');
    for (const id of ['loupgarou', 'loupgarou', 'voyante', 'voleur', 'insomniaque', 'villageois', 'villageois']) await add(page, id);
    await page.waitForSelector('.picker', { state: 'detached' });
    await page.click('[data-act="launch"]');
    await peek(alone);
    await robot(alone);

    // Le jour, chacun annonce sa carte dans le chat, sans attendre qu'on lui parle.
    await phase(page, 'day');
    await page.waitForSelector('.chat-new');
    await page.click('.chat-bar');
    await page.waitForFunction((n) => new Set([...document.querySelectorAll('.chat-log li b')].map((el) => el.textContent)).size === n, 3);
    const talkers = await page.$$eval('.chat-log li b', (els) => [...new Set(els.map((el) => el.textContent))]);
    assert.deepEqual(talkers.sort(), names.slice(1).sort());

    // On leur répond avec une phrase à trous : sa carte, puis ce qu'on a fait de sa nuit. Celui dont elle parle réagit.
    await tell(alone, 'carte', ['role', 'la Voyante'], [0, names[1]], [1, 'un Loup-Garou']);
    await replies(page, names[1]);
    const said = (await messages(page)).filter((text) => /^Je suis la Voyante et j’ai regardé la carte (de |d’)/.test(text));
    assert.equal(said.length, 1);
    assert.ok(said[0].endsWith(`${names[1]} : c’est un Loup-Garou.`), said[0]);
    await write(alone, 'Vous me croyez ?'); // le chat libre reste là, pour les vrais joueurs
    await page.waitForSelector('.chat-log .mine:not(.waiting):has-text("Vous me croyez")');
    await page.click('.chat-sheet [data-act="close"]');

    // Ils votent d'eux-mêmes : la partie se termine, et ils restent à table pour la manche suivante.
    await page.click('[data-act="vote"]');
    const end = await verdict(alone);
    assert.match(end.title, /gagne|gagnant/);
    assert.deepEqual(end.cast.map((p) => p.name).sort(), [...names].sort());
    await page.click('[data-act="again"]');
    await page.waitForSelector('.view-lobby');
    assert.equal((await page.$$('.guests .bot-tag')).length, 3);
    noErrors([alone]);
    await leave([alone]);
  });

  it('mêle vrais joueurs et joueurs simulés', { timeout: 60000 }, async () => {
    const host = await create('Antoine');
    const simulated = (page, n) => page.waitForFunction((k) => document.querySelectorAll('.guests .bot-tag').length === k, n);
    for (let i = 0; i < 9; i++) await host.page.click('[data-act="bot"]');
    await simulated(host.page, 9);
    assert.equal(await host.page.$('[data-act="bot"]'), null, 'dix à table : c’est complet');

    // Un vrai joueur trouve toujours une place, et sait à qui il a affaire.
    const lea = await join(host.code, 'Léa');
    await Promise.all([simulated(host.page, 8), simulated(lea.page, 8)]);
    assert.match(await lea.page.textContent('.guests'), /joueur simulé/);
    assert.equal(await lea.page.$('[data-act="bot"]'), null, 'seul le créateur en ajoute');

    // Le créateur les retire d'un toucher.
    await host.page.click('.picker [data-act="close"]');
    for (let n = 7; n >= 1; n--) {
      await host.page.click('.guests li:has(.bot-tag) [data-act="kick"]');
      await simulated(host.page, n);
    }
    await host.page.click('[data-act="pick"]');
    for (const id of ['loupgarou', 'vampire', 'voyante', 'gremlin', 'chasseur', 'villageois']) await add(host.page, id);
    await host.page.waitForSelector('.picker', { state: 'detached' });
    const bot = await lea.page.$eval('.guests li:has(.bot-tag) .guest-name', (el) => el.firstChild.textContent.trim());
    await host.page.click('[data-act="launch"]');
    const players = [host, lea];
    await Promise.all(players.map(peek));
    await Promise.all(players.map(robot));
    await Promise.all(players.map((p) => phase(p.page, 'day')));
    assert.equal((await lea.page.$$('.chair .sim')).length, 1);
    await lea.page.waitForSelector('.chat-new'); // ce que dit le joueur simulé arrive sur tous les téléphones

    // Léa l'interroge depuis son téléphone : il lui répond, et tout le monde lit l'échange.
    await lea.page.click('.chat-bar');
    await tell(lea, 'demande', [0, bot]);
    await replies(lea.page, bot);
    await host.page.click('.chat-bar');
    await host.page.waitForSelector(`.chat-log li:has-text("${bot}, quelle est ta carte") ~ li b:text-is("${bot}")`);
    await host.page.click('.chat-sheet [data-act="close"]');
    await host.page.click('[data-act="vote"]');
    const ends = await Promise.all(players.map(verdict));
    assert.deepEqual(ends[1], ends[0]);
    assert.equal(ends[0].cast.length, 3);
    noErrors(players);
    await leave(players);
  });

  it('suit un scénario du livret, des premières arrivées à la manche suivante', { timeout: 60000 }, async () => {
    const host = await create('Antoine');
    const shows = (page, text) => page.waitForSelector(`[data-at="deck"]:has-text("${text}")`);
    const cards = (page, n) => page.waitForFunction((k) => document.querySelectorAll('.deck li').length === k, n);
    await host.page.click('[data-act="scenarios"]');
    await host.page.click('.counts [data-n="4"]');
    await host.page.click('[data-act="scenario"][data-id="pour-le-roi"]');
    await host.page.waitForSelector('.scenarios', { state: 'detached' });
    await shows(host.page, 'Encore 2 joueurs');
    await cards(host.page, 6);

    // Les invités voient le scénario, et le créateur n'a plus de carte à choisir à chaque arrivée.
    const lea = await join(host.code, 'Léa');
    await shows(lea.page, 'Pour le Roi');
    await lea.page.waitForSelector('.waiting-line:has-text("On attend encore 1 joueur")');
    assert.equal(await lea.page.$('[data-act="scenarios"]'), null, 'seul le créateur choisit');
    const karim = await join(host.code, 'Karim');
    await shows(karim.page, 'Paquet complet');
    await cards(karim.page, 6);
    const zoe = await join(host.code, 'Zoé');
    const players = [host, lea, karim, zoe];
    await Promise.all(players.map((p) => cards(p.page, 7)));
    await host.page.waitForSelector('.toast:has-text("Zoé")');
    assert.equal(await host.page.$('.picker'), null);

    // Le Maître et le Garde du corps se jouent comme les autres, puis le scénario reste pour la manche suivante.
    await host.page.click('[data-act="launch"]');
    await Promise.all(players.map(peek));
    await Promise.all(players.map(robot));
    await Promise.all(players.map((p) => phase(p.page, 'day')));
    await host.page.click('[data-act="vote"]');
    const ends = await Promise.all(players.map(verdict));
    for (const end of ends) assert.deepEqual(end, ends[0]);
    await host.page.click('[data-act="again"]');
    await Promise.all(players.map((p) => shows(p.page, 'Pour le Roi')));
    await host.page.waitForSelector('[data-act="launch"]:not(:disabled)');
    noErrors(players);
    await leave(players);
  });

  it('survit aux rechargements et au départ du créateur', { timeout: 90000 }, async () => {
    const players = await table(['Antoine', 'Léa', 'Karim'], ['loupgarou', 'voyante', 'voleur', 'sorciere', 'villageois', 'insomniaque'], { pace: 0.1 });
    const [host, lea, karim] = players;
    await host.page.click('[data-act="launch"]');
    const mine = await peek(lea);

    // Une joueuse recharge la page : elle retrouve sa place et sa carte.
    await lea.page.reload();
    await phase(lea.page, 'cards');
    await lea.page.click('[data-act="book"]');
    assert.ok((await lea.page.textContent('.sheet .book')).includes(mine));
    await lea.page.click('.sheet [data-act="close"]');

    await peek(host);
    await peek(karim);
    await phase(lea.page, 'night');

    // Le créateur disparaît : l'histoire l'attend, puis reprend à son retour.
    await host.page.close();
    await lea.page.waitForFunction(() => /attend le retour de Antoine/.test(document.querySelector('[data-at="wait"]:not([hidden])')?.textContent || ''), null, { timeout: 20000 });
    host.page = await tab(host, `#${host.code}`);
    await phase(host.page, 'night');
    await lea.page.waitForSelector('[data-at="wait"]', { state: 'hidden', timeout: 15000 });

    // Un deuxième onglet du créateur prend la conduite, et le premier le dit.
    const first = host.page;
    host.page = await tab(host, `#${host.code}`);
    await first.waitForSelector('.sheet:has-text("Partie ouverte ailleurs")');
    await first.close();

    await Promise.all(players.map(robot));
    await Promise.all(players.map((p) => phase(p.page, 'day')));
    await host.page.click('[data-act="vote"]');
    const ends = await Promise.all(players.map(verdict));
    assert.deepEqual(ends[1], ends[0]);

    // Il ferme la partie : les autres sont prévenus et reviennent à l'entrée.
    await host.page.click('[data-act="menu"]');
    await host.page.click('.sheet [data-act="leave"]');
    await host.page.waitForSelector('.view-setup');
    await Promise.all([lea, karim].map((p) => p.page.waitForSelector('.view-entry [role="alert"]:has-text("Le créateur a fermé la partie.")')));
    noErrors(players);
    await leave(players);
  });

  it('accueille, prévient et refuse comme il faut', { timeout: 60000 }, async () => {
    const lost = await join('BCDFG', 'Perdu');
    await lost.page.waitForSelector('[role="alert"]:has-text("Aucune partie ne porte le code BCDFG")');

    const players = await table(['Antoine', 'Léa', 'Karim', 'Zoé'], ['loupgarou', 'loupgarou', 'voyante', 'voleur', 'villageois', 'villageois', 'villageois']);
    const [host, lea, karim] = players;

    // Une invitation ouvre directement l'entrée, avec le code déjà écrit.
    const invited = await phone();
    await invited.page.goto('about:blank');
    await invited.page.goto(`${server.url}#${host.code}`);
    await invited.page.waitForSelector('input[name="code"]');
    assert.equal(await invited.page.inputValue('input[name="code"]'), host.code);

    // Une joueuse part d'elle-même, un autre est retiré : le créateur doit enlever des cartes pour jouer.
    await lea.page.click('[data-act="menu"]');
    await lea.page.click('.sheet [data-act="leave"]');
    await lea.page.waitForSelector('.view-setup');
    await host.page.click('[data-act="kick"][aria-label="Retirer Karim"]');
    await host.page.click('.sheet [data-act="yes"]');
    await karim.page.waitForSelector('[role="alert"]:has-text("Tu n’es plus à cette table")');
    await host.page.waitForFunction(() => document.querySelectorAll('.guests li:not(.empty)').length === 2);
    assert.equal(await host.page.isDisabled('[data-act="launch"]'), true);

    // Il manque un joueur : l'invité entre, la partie démarre, et la porte se ferme derrière lui.
    await invited.page.fill('input[name="name"]', 'Inès');
    await invited.page.click('[type="submit"]');
    await host.page.waitForFunction(() => document.querySelectorAll('.guests li:not(.empty)').length === 3);
    await host.page.click('.deck [data-act="less"][aria-label$="Villageois"]');
    await host.page.click('[data-act="launch"]:not(:disabled)');
    await phase(invited.page, 'cards');
    await karim.page.click('[type="submit"]');
    await karim.page.waitForSelector('[role="alert"]:has-text("Cette partie a déjà commencé")');
    noErrors([lost, invited, ...players]);
    await leave([lost, invited, ...players]);
  });

  it('reste annoncée mais fermée tant que Firebase n’est pas relié', async () => {
    const { FIREBASE_CONFIG } = await import('../../js/online/config.js');
    const visitor = await phone({ online: false });
    assert.equal(await visitor.page.isDisabled('[data-act="online-create"]'), !FIREBASE_CONFIG);
    await leave([visitor]);
  });
});
