// L'écran de jeu en ligne, branché sur le vrai moteur mais sans réseau :
// chacun des 28 rôles joue une partie entière, du bout du doigt, et l'histoire va jusqu'au dénouement.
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

test('chaque rôle se joue depuis la table, jusqu’au dénouement', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 664 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.stack || String(e)));
  await page.goto(server.url);

  const report = await page.evaluate(async () => {
    const { newGame, advance, act, publicView, privateView } = await import('/js/online/engine.js');
    const { Game } = await import('/js/online/game.js');
    const { ROLES } = await import('/js/data.js');
    const pick = (list) => list[Math.floor(Math.random() * list.length)];
    const root = document.getElementById('app');
    const narrator = { on: true, say() {}, hush() {} };
    const size = 7;
    const players = Array.from({ length: size }, (_, i) => ({ id: `u${i}`, name: `Joueur ${i + 1}` }));
    const online = Object.fromEntries(players.map(({ id }) => [id, true]));
    const asked = new Set();
    const refused = [];
    const ends = [];

    for (const { id: role } of ROLES) {
      // Un paquet au hasard qui contient ce rôle, puis une donne où il me revient.
      // Sans Comte : sa marque de Peur pourrait m'empêcher d'agir.
      const deck = { [role]: 1 };
      const room = { ...Object.fromEntries(ROLES.map((r) => [r.id, r.max - (r.id === role)])), comte: 0 };
      for (let cards = 1; cards < size + 3; cards++) {
        const more = pick(Object.keys(room).filter((id) => room[id] > 0));
        room[more]--;
        deck[more] = (deck[more] || 0) + 1;
      }
      let g;
      do g = newGame({ round: 1, players, deck, settings: {} }, 1e6); while (g.first[0] !== role);

      let now = g.clock.start;
      const views = () => ({ pub: { host: 'u0', ...publicView(g) }, priv: privateView(g, 0), online, link: true });
      const net = {
        uid: 'u0', now: () => now,
        act: async (code, msg) => { if (!act(g, 0, msg, now)) refused.push(`${role} / ${g.step} / ${JSON.stringify(msg)}`); game.update(views()); },
      };
      const game = new Game({ root, net, code: 'BCDFG', narrator, getHost: () => null, menu() {}, pace: 1e-6 });
      game.update(views());
      while (g.phase !== 'end') {
        now = g.clock.from + 1; // mon rôle vient d'être appelé
        game.update(views());
        for (let turn = 0; turn < 4 && root.querySelector('.dock [data-act="confirm"]'); turn++) {
          asked.add(`${g.step}${g.step === 'vote' ? '' : ` ${g.role[0]}`}`);
          const twins = root.querySelectorAll('[data-act="mode"]');
          if (twins.length) pick([...twins]).click();
          for (let taps = 0; taps < 6 && root.querySelector('.dock [data-act="confirm"]').disabled; taps++) pick([...root.querySelectorAll('.table .can:not(.on)')]).click();
          const ok = root.querySelector('.dock [data-act="confirm"]');
          if (ok.disabled) { refused.push(`${role} / ${g.step} : rien à valider`); break; }
          ok.click();
          await 0; // laisse partir le geste
          if (g.priv[0].prompt?.live) break; // choix commun : il reste ouvert jusqu'à la fin du temps
        }
        now = g.clock.end;
        advance(g, now);
        game.update(views());
      }
      await new Promise((ok) => { setTimeout(ok, 5); });
      game.update(views());
      ends.push({ role, title: root.querySelector('.tale h1').textContent, cast: root.querySelectorAll('.cast li').length, story: root.querySelectorAll('.story li').length });
      game.destroy();
    }
    return { asked: [...asked], refused, ends };
  });

  assert.deepEqual(errors, []);
  assert.deepEqual(report.refused, [], 'tout ce que l’écran propose est accepté par le moteur');
  for (const end of report.ends) {
    assert.match(end.title, /gagne|gagnant/, `${end.role} : ${end.title}`);
    assert.equal(end.cast, 7, end.role);
    assert.ok(end.story >= 1, end.role);
  }
  // Les rôles qui ont toujours un choix à faire ont bien été sollicités.
  for (const step of ['copycat copycat', 'pestiferee pestiferee', 'cupidon cupidon', 'comploteuse comploteuse', 'pretre pretre', 'assassin assassin', 'loupshaman loupshaman', 'chose chose', 'voyante voyante', 'chasseurfantomes chasseurfantomes', 'trappeur trappeur', 'voleur voleur', 'sorciere sorciere', 'gremlin gremlin', 'divinateur divinateur', 'conservateur conservateur', 'vote']) {
    assert.ok(report.asked.includes(step), `${step} absent de ${report.asked}`);
  }
  await page.close();
});

test('on voit sa carte dès qu’on la découvre, tout le monde voit celle que retourne le Divinateur, et un vote s’annule', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 664 } });
  await page.goto(server.url);
  const seen = await page.evaluate(async () => {
    const { newGame, advance, act, publicView, privateView } = await import('/js/online/engine.js');
    const { Game } = await import('/js/online/game.js');
    const pause = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
    const root = document.getElementById('app');
    const players = ['Ana', 'Bob', 'Cléo'].map((name, i) => ({ id: `u${i}`, name }));
    let g;
    do g = newGame({ round: 1, players, deck: { voyante: 1, divinateur: 1, chasseur: 1, villageois: 3 }, settings: {} }, 1e6); while (`${g.first}` !== 'voyante,divinateur,chasseur');
    let now = g.clock.start;
    const game = new Game({ root, net: { uid: 'u0', now: () => now, act: async (code, msg) => { act(g, 0, msg, now); show(); } }, code: 'BCDFG', narrator: { on: true, say() {}, hush() {} }, getHost: () => null, menu() {}, pace: 1 });
    const show = () => game.update({ pub: { host: 'u0', ...publicView(g) }, priv: privateView(g, 0), online: { u0: true, u1: true, u2: true }, link: true });
    const sheet = () => ({ up: !!document.querySelector('.reveal .pc.up .pc-front'), facts: !!document.querySelector('.reveal-facts').offsetParent, text: document.querySelector('.reveal-facts h2').textContent });
    show();
    root.querySelector('[data-act="peek"]').click();
    const before = sheet();
    await pause(500);
    const after = sheet();
    document.querySelector('[data-act="seen"]').click();

    const tags = () => [...root.querySelectorAll('.chair-tag:not([hidden])')].map((el) => el.textContent);
    const until = (goal) => { while (!(g.step === goal || g.phase === goal)) { now = g.clock.end; advance(g, now); } now = g.clock.from + 1; };
    until('divinateur');
    act(g, 1, { type: 'pick', key: g.priv[1].prompt.key, mode: 'seat', targets: [2] }, now);
    show();
    const night = { tags: tags(), faces: root.querySelectorAll('.table .pc-front').length };
    until('day');
    show();
    await pause(50);
    const day = { tags: tags(), faces: root.querySelectorAll('.table .pc.up .pc-front').length, note: root.querySelector('.dock .note').textContent };
    until('vote');
    show();
    const vote = { tags: tags(), faces: root.querySelectorAll('.table .pc.up .pc-front').length };

    // Je vote, puis j'annule : ma voix disparaît et je peux choisir à nouveau.
    const undo = () => root.querySelector('[data-act="unpick"]');
    const ballot = [!!undo()];
    root.querySelector('.table .spot.seat[data-i="1"]').click();
    root.querySelector('[data-act="confirm"]').click();
    await pause(0);
    ballot.push(!!undo(), g.votes[0]);
    undo().click();
    await pause(0);
    ballot.push(!!undo(), g.votes[0], root.querySelector('[data-act="confirm"]').textContent);
    game.destroy();
    return { before, after, night, day, vote, ballot };
  });
  assert.equal(seen.before.facts, false, 'le rôle n’est pas écrit sous une carte encore de dos');
  assert.deepEqual([seen.after.up, seen.after.facts], [true, true], 'la carte se retourne toute seule');
  assert.match(seen.after.text, /Voyante/);
  assert.deepEqual(seen.night, { tags: [], faces: 0 }, 'la nuit, les autres dorment');
  assert.deepEqual([seen.day.tags, seen.day.faces], [['Chasseur'], 1]);
  assert.match(seen.day.note, /La carte de Cléo est face visible.*Chasseur/);
  assert.deepEqual(seen.vote, { tags: ['Chasseur'], faces: 1 });
  assert.deepEqual(seen.ballot, [false, true, 1, false, null, 'Touche une personne'], 'le vote s’annule');
  await page.close();
});

test('bataille épique : le carnet explique les morts, et le tir du Chasseur reste fléché sur la table', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 664 } });
  await page.goto(server.url);
  const end = await page.evaluate(async () => {
    const { newGame, publicView, privateView } = await import('/js/online/engine.js');
    const { outcome } = await import('/js/online/outcome.js');
    const { Game } = await import('/js/online/game.js');
    const root = document.getElementById('app');
    const roles = ['chasseur', 'vampire', 'loupgarou', 'villageois', 'voyante'];
    const players = ['Ange', 'Camille', 'Antoine', 'Noa', 'Loïs'].map((name, i) => ({ id: `u${i}`, name }));
    let g;
    do g = newGame({ round: 1, players, deck: { ...Object.fromEntries(roles.map((r) => [r, 1])), voleur: 1, sorciere: 1, insomniaque: 1 }, settings: {} }, 1e6); while (`${g.first}` !== `${roles}`);
    const game = new Game({ root, net: { uid: 'u0', now: () => 1e6 }, code: 'BCDFG', narrator: { on: true, say() {}, hush() {} }, getHost: () => null, menu() {}, pace: 1e-6 });
    const show = () => game.update({ pub: { host: 'u0', ...publicView(g) }, priv: privateView(g, 0), online: {}, link: true });
    show();
    g.votes = [1, 0, 0, 0, 3];
    Object.assign(g, { phase: 'end', step: 'fin', result: outcome(g) });
    show();
    await new Promise((ok) => { setTimeout(ok, 50); });
    show();
    const seen = { shots: root.querySelectorAll('.arrows > path.shot').length, arrows: root.querySelectorAll('.arrows > path').length, cast: root.querySelector('.cast li').textContent, vote: [...root.querySelectorAll('.story li:last-child p')].map((p) => p.textContent.replace(/\s/g, ' ')) };
    game.destroy();
    return seen;
  });
  assert.deepEqual([end.shots, end.arrows], [1, 1], 'les votes s’effacent, le tir reste');
  assert.match(end.cast, /En mourant, tire sur Camille/);
  assert.deepEqual(end.vote, [
    'Le vote élimine Ange (3 voix).',
    'Les trois camps sont à table, la deuxième place meurt donc aussi : Camille et Noa (1 voix chacun).',
    'Dans un dernier geste, Ange (Chasseur) tire sur Camille, que le vote éliminait déjà.',
  ]);
  await page.close();
});
