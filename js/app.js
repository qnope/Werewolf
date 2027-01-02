import { ROLES, ROLE_BY_ID, TEAMS, MARKS, SCRIPT, LINES, PHASE_NAMES } from './data.js';
import { buildSequence, stepsOf, marksNeeded, totalCards, playersFor, MIN_PLAYERS, MAX_PLAYERS, estimateDuration, makeContext } from './sequence.js';
import { Voice } from './voice.js';
import { NightPlayer } from './night.js';
import { roleArt, markArt } from './art.js';
import { cardFace } from './cards.js';
import { DETAILS, winText } from './details.js';
import { SCENARIOS, SCENARIO_BY_ID, deckOf, fits, rangeOf, cardsOf, scenarioChoice } from './scenarios.js';
import * as Winner from './winner.js';
import { FIREBASE_CONFIG } from './online/config.js';

const app = document.getElementById('app');
const voice = new Voice();

// ---------- réglages conservés sur l'appareil ----------
const KEY = 'werewolf.v1';
const DEFAULTS = {
  selection: { loupgarou: 2, voyante: 1, voleur: 1, sorciere: 1, insomniaque: 1, villageois: 2 },
  scenario: null, // celui du livret que l'on suit, tant qu'aucune carte n'est changée à la main
  wait: 5, // temps d'action, en secondes (5 à 15)
  discuss: 5, // discussion, en minutes
  voiceURI: '',
  character: true,
  speed: 1,
};
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function load() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* réglages illisibles : on repart des valeurs par défaut */ }
  const s = { ...DEFAULTS, ...saved };
  s.selection = Object.fromEntries(Object.entries(s.selection || {}).filter(([id, n]) => ROLE_BY_ID[id] && n > 0).map(([id, n]) => [id, clamp(n | 0, 1, ROLE_BY_ID[id].max)]));
  s.scenario = Object.hasOwn(SCENARIO_BY_ID, s.scenario) ? s.scenario : null;
  if (s.scenario) s.selection = deckOf(s.scenario, playersFor(s.selection), s.selection);
  delete s.players; // ancien réglage : le nombre de joueurs se déduit désormais des rôles
  s.wait = clamp(Math.round(+s.wait) || 5, 5, 15);
  s.discuss = clamp(Math.round(+s.discuss) || 5, 1, 15);
  s.speed = clamp(+s.speed || 1, 0.7, 1.3);
  s.character = s.character !== false;
  return s;
}
const S = load();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* stockage indisponible */ } };
const applyVoice = () => { voice.voiceURI = S.voiceURI; voice.character = S.character; voice.speed = S.speed; };
applyVoice();

// ---------- écran allumé pendant la partie ----------
let wakeLock = null;
let wantAwake = false;
async function keepAwake(on) {
  wantAwake = on;
  try {
    if (on && !wakeLock && navigator.wakeLock) {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    } else if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch { /* refusé par le navigateur : sans gravité */ }
}
document.addEventListener('visibilitychange', () => { if (wantAwake && document.visibilityState === 'visible') keepAwake(true); });

// ---------- petits outils ----------
const h = (strings, ...vals) => strings.reduce((out, s, i) => out + s + (i < vals.length ? (Array.isArray(vals[i]) ? vals[i].join('') : vals[i] ?? '') : ''), '');
const fmtTime = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
const fmtDuration = (sec) => (sec < 60 ? `${sec} s` : `${Math.floor(sec / 60)} min ${String(sec % 60).padStart(2, '0')}`);
const ICON = {
  sound: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M16 8.5a5 5 0 010 7M18.5 6a8.5 8.5 0 010 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l13-7.5z" fill="currentColor"/></svg>',
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4.5h4.5v15H6zM13.5 4.5H18v15h-4.5z" fill="currentColor"/></svg>',
  prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h2.5v14H6zM20 5v14L9.5 12z" fill="currentColor"/></svg>',
  next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.5 5H18v14h-2.5zM4 5v14l10.5-7z" fill="currentColor"/></svg>',
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  info: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="7.6" r="1.3" fill="currentColor"/><path d="M12 11v6.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
};

let cleanup = null; // arrêt de l'écran en cours (lecteur, minuteur)
function show(render) {
  if (cleanup) { cleanup(); cleanup = null; }
  voice.cancel();
  app.className = 'app';
  app.innerHTML = '';
  window.scrollTo(0, 0);
  cleanup = render() || null;
}

// =====================================================================
// Préparation : choix des rôles et réglages
// =====================================================================
const TEAM_ORDER = ['village', 'wolves', 'vampires', 'solo'];
const DEFAULT_COUNT = { loupgarou: 2, francmacon: 2 };

/** Répliques du maître du jeu pour un rôle, avec les rôles actuellement choisis. */
function gmLines(role) {
  const steps = SCRIPT.filter((st) => st.role === role.id || st.also?.includes(role.id));
  const ctx = makeContext({ ...S.selection, [role.id]: Math.max(1, S.selection[role.id] || 0) });
  return steps.flatMap((st) => st.lines(ctx).filter((l) => l.text));
}

function sampleLine(role) {
  const lines = gmLines(role);
  return role.id === 'renfield' ? lines[1] : lines[0];
}

function phaseLabel(r) {
  if (!r.phase) return 'Ne se réveille pas';
  return `${r.phase === 'dusk' ? 'Crépuscule' : 'Nuit'} · jeton ${r.order.replace('-', '−')}`;
}

function roleCard(r) {
  const n = S.selection[r.id] || 0;
  return h`<li class="role team-${r.team} ${n ? 'on' : ''}" data-id="${r.id}">
    <button class="role-main" data-act="toggle" aria-pressed="${n ? 'true' : 'false'}" aria-label="${r.name}${n > 1 ? `, ${n} cartes` : ''}">
      <span class="role-card">${cardFace(r.id, { variant: 'mini', label: false })}</span>
      ${n ? `<span class="role-check" aria-hidden="true">${n > 1 ? `×${n}` : '✓'}</span>` : ''}
    </button>
    <p class="role-desc">${r.desc}</p>
    <div class="role-actions">
      <button class="icon-btn" data-act="info" aria-label="Fiche détaillée : ${r.name}">${ICON.info}</button>
      ${r.max > 1 && n ? `<div class="stepper small" role="group" aria-label="Nombre de cartes ${r.name}">
        <button data-act="less" aria-label="Une carte de moins" ${n <= 1 ? 'disabled' : ''}>−</button><output>${n}</output>
        <button data-act="more" aria-label="Une carte de plus" ${n >= r.max ? 'disabled' : ''}>+</button></div>` : ''}
      ${r.phase ? `<button class="icon-btn listen" data-act="listen" aria-label="Écouter la voix : ${r.name}">${ICON.sound}</button>` : ''}
    </div>
  </li>`;
}

/** Fiche détaillée d'un rôle : grande carte, pouvoir, victoire, marques, conseil, répliques. */
function roleSheet(r) {
  const d = DETAILS[r.id] || {};
  const n = S.selection[r.id] || 0;
  const lines = gmLines(r);
  const marks = (r.marks || []).map((m) => ({ id: m, ...MARKS[m] }));
  return h`
    <div class="sheet-top"><h2 id="sheet-title">${r.name}</h2><button class="icon-btn" data-act="sheet-close" aria-label="Fermer la fiche">${ICON.close}</button></div>
    <div class="sheet-card">${cardFace(r.id)}</div>
    ${d.flavor ? `<p class="sheet-flavor">« ${d.flavor} »</p>` : ''}
    <p class="sheet-chips"><span class="tag team-${r.team}">${TEAMS[r.team].name}</span><span class="tag">${phaseLabel(r)}</span>${r.max > 1 ? `<span class="tag">Jusqu’à ${r.max} cartes</span>` : ''}</p>
    <section><h3>Pouvoir</h3><p>${d.power || r.desc}</p></section>
    <section><h3>Victoire</h3><p>${winText(r)}</p></section>
    ${marks.length ? h`<section><h3>${marks.length > 1 ? 'Marques' : 'Marque'}</h3><ul class="marks">${marks.map((m) => `<li><span class="mark-art">${markArt(m.id)}</span><span><b>${m.name}</b><small>${m.note}</small></span></li>`)}</ul></section>` : ''}
    ${d.tip ? `<section><h3>Conseil</h3><p>${d.tip}</p></section>` : ''}
    ${lines.length ? h`<section><h3>Ce que dit le maître du jeu</h3>
      <blockquote>${lines.map((l) => `<p>« ${l.text} »</p>`)}</blockquote>
      <button class="btn ghost" data-act="sheet-listen">${ICON.sound} Écouter</button></section>` : ''}
    <div class="sheet-actions"><button class="btn primary" data-act="sheet-toggle">${n ? 'Retirer de la partie' : 'Ajouter à la partie'}</button></div>`;
}

const scenarioSheet = (players) => `<div class="sheet-top"><h2 id="sheet-title">Choisir un scénario</h2><button class="icon-btn" data-act="sheet-close" aria-label="Fermer la liste">${ICON.close}</button></div>${scenarioChoice(players, S.scenario)}`;

function scenarioPanel() {
  const s = SCENARIO_BY_ID[S.scenario];
  if (!s) return `<h2>Scénario</h2><p class="muted">Suivez l’un des ${SCENARIOS.length} scénarios du livret, ou choisissez vos propres cartes ci-dessous.</p><button class="btn ghost" data-act="scenarios">Choisir un scénario</button>`;
  return h`<div class="row"><div><h2>Scénario&nbsp;: ${s.name}</h2><p class="muted">${s.level} · ${rangeOf(s)}</p></div></div>
    <p>Cartes à sortir&nbsp;: ${cardsOf(S.selection)}.</p>
    <div class="doors-actions"><button class="btn ghost" data-act="scenarios">Changer de scénario</button>${s.random ? '<button class="btn ghost" data-act="redraw">Nouveau tirage</button>' : ''}</div>`;
}

function renderSetup() {
  app.classList.add('view-setup');
  app.innerHTML = h`
    <header class="hero">
      <div class="hero-art">${roleArt('narrator')}</div>
      <div>
        <h1>Werewolf</h1>
        <p class="tagline">Le maître du jeu vocal pour vos parties de Loup-Garou pour une nuit.</p>
      </div>
    </header>

    ${onlineDoors()}

    <section class="panel" id="scenario"></section>

    <section class="panel">
      <div class="row">
        <div><h2>Joueurs</h2><p class="muted" id="cards-line"></p></div>
        <div class="players"><button class="icon-btn" data-act="players" data-n="-1" aria-label="Un joueur de moins">−</button>
          <output class="players-count" id="players" aria-label="Nombre de joueurs"></output>
          <button class="icon-btn" data-act="players" data-n="1" aria-label="Un joueur de plus">+</button></div>
      </div>
      <p class="notice" id="cards-note" hidden></p>
    </section>

    <section id="roles" aria-label="Rôles">
      ${TEAM_ORDER.map((t) => h`<div class="team-block">
        <h2 class="team-title team-${t}"><span>${TEAMS[t].short}</span></h2>
        <ul class="roles">${ROLES.filter((r) => r.team === t).map(roleCard)}</ul>
      </div>`)}
    </section>

    <section class="panel" id="marks" hidden></section>

    <section class="panel settings">
      <h2>Réglages</h2>
      <label class="field"><span>Temps d’action de chaque rôle <b id="wait-v"></b></span>
        <input type="range" id="wait" min="5" max="15" step="1" value="${S.wait}">
        <span class="range-ends"><span>5 s</span><span>15 s</span></span></label>
      <label class="field"><span>Discussion avant le vote <b id="discuss-v"></b></span>
        <input type="range" id="discuss" min="1" max="15" step="1" value="${S.discuss}">
        <span class="range-ends"><span>1 min</span><span>15 min</span></span></label>
      <label class="field"><span>Voix</span><select id="voice"></select></label>
      <label class="field"><span>Débit de la voix <b id="speed-v"></b></span>
        <input type="range" id="speed" min="0.7" max="1.3" step="0.05" value="${S.speed}"></label>
      <label class="switch"><input type="checkbox" id="character" ${S.character ? 'checked' : ''}>
        <span>Une intonation par rôle<small>Décochez pour une voix de narrateur unique.</small></span></label>
      <p class="notice" id="voice-note" hidden></p>
      <button class="btn ghost" data-act="test">${ICON.sound} Tester la voix</button>
      <p class="muted">Pas de son ? Montez le volume et, sur iPhone, désactivez le mode silencieux.</p>
    </section>

    <p class="legal">Appli de fan non officielle. Illustrations et intonations créées pour ce projet.</p>

    <dialog class="sheet" id="sheet" aria-labelledby="sheet-title"></dialog>

    <footer class="bar">
      <button class="btn ghost" data-act="winner">Vainqueur</button>
      <button class="btn primary" data-act="start"><span>Lancer la nuit</span><small id="duration"></small></button>
    </footer>`;

  const $ = (id) => document.getElementById(id);

  function refreshSummary() {
    const total = totalCards(S.selection);
    const players = playersFor(S.selection);
    const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`;
    $('players').textContent = players;
    $('scenario').innerHTML = scenarioPanel();
    for (const b of app.querySelectorAll('[data-act="players"]')) { // hors scénario, le nombre de joueurs se déduit des cartes
      b.hidden = !S.scenario;
      b.disabled = !S.scenario || !fits(SCENARIO_BY_ID[S.scenario], players + Number(b.dataset.n));
    }
    $('cards-line').textContent = `${plural(total, 'carte')} : une par joueur et 3 au milieu`;
    const notes = [];
    const valid = players >= MIN_PLAYERS && players <= MAX_PLAYERS;
    if (players < MIN_PLAYERS) notes.push(`Ajoutez encore ${plural(MIN_PLAYERS + 3 - total, 'carte')} : il en faut au moins ${MIN_PLAYERS + 3} pour jouer à ${MIN_PLAYERS}.`);
    if (players > MAX_PLAYERS) notes.push(`Retirez ${plural(players - MAX_PLAYERS, 'carte')} : le jeu se joue à ${MAX_PLAYERS} au maximum.`);
    if (S.selection.loupalpha) { // sa carte du milieu est un loup qui ne sert pas encore
      const spare = ['loupgarou', 'loupshaman', 'loupreveur'].find((id) => !S.selection[id]);
      notes.push(spare ? `Loup alpha : posez en plus une carte ${ROLE_BY_ID[spare].name} au milieu, elle ne compte pas ici.`
        : 'Loup alpha : tous les loups sont déjà pris. Posez en plus une carte inutilisée au milieu : elle vaudra un Loup-Garou, et ne compte pas ici.');
    }
    if (S.selection.conservateur) {
      const { wolves, vampires } = makeContext(S.selection);
      const without = [!wolves && 'la griffe du Loup-Garou', !vampires && 'le dentier du Vampire'].filter(Boolean);
      notes.push(`Conservateur : préparez les artefacts${without.length ? `, sans ${without.join(' ni ')}` : ''}.`);
    }
    const note = $('cards-note');
    note.hidden = !notes.length;
    note.textContent = notes.join(' ');
    note.classList.toggle('ok', valid);
    $('players').classList.toggle('off', !valid);
    const events = buildSequence(S.selection);
    $('duration').textContent = `environ ${fmtDuration(estimateDuration(events, S.wait))}`;
    const marks = marksNeeded(S.selection);
    const box = $('marks');
    box.hidden = !marks.length;
    box.innerHTML = marks.length ? h`<h2>Marques à préparer</h2>
      <p class="muted">Une marque de Clarté face cachée devant chaque joueur, puis gardez à portée :</p>
      <ul class="marks">${marks.filter((m) => m.id !== 'clarte').map((m) => h`<li><span class="mark-art">${markArt(m.id)}</span><span><b>${m.name}</b><small>${m.note}</small></span></li>`)}</ul>
      <p class="muted">Le crépuscule et la découverte des marques s’ajoutent automatiquement à la nuit.</p>` : '';
  }

  function refreshRole(id) {
    const li = app.querySelector(`.role[data-id="${id}"]`);
    if (li) li.outerHTML = roleCard(ROLE_BY_ID[id]);
  }

  function refreshSettings() {
    $('wait-v').textContent = `${S.wait} s`;
    $('discuss-v').textContent = `${S.discuss} min`;
    $('speed-v').textContent = `×${S.speed.toFixed(2).replace('.', ',')}`;
  }

  function refreshVoices() {
    const list = voice.voices();
    const sel = $('voice');
    const note = $('voice-note');
    if (!sel) return;
    if (!voice.supported) {
      sel.innerHTML = '<option>Synthèse vocale indisponible</option>';
      sel.disabled = true;
      note.hidden = false;
      note.textContent = 'Ce navigateur ne sait pas parler : les répliques s’afficheront à l’écran, à lire à voix haute.';
      return;
    }
    sel.innerHTML = list.length
      ? list.map((v) => `<option value="${v.voiceURI.replace(/"/g, '&quot;')}" ${v.voiceURI === S.voiceURI ? 'selected' : ''}>${v.name} (${v.lang})</option>`).join('')
      : '<option value="">Voix par défaut de l’appareil</option>';
    const french = list.some((v) => /^fr/i.test(v.lang));
    note.hidden = french || !list.length;
    note.textContent = french ? '' : 'Aucune voix française n’est installée sur cet appareil : ajoutez-en une dans les réglages de synthèse vocale du système.';
  }

  refreshSummary();
  refreshSettings();
  refreshVoices();
  voice.onVoicesChanged(refreshVoices);

  const sheet = $('sheet');
  const toggleRole = (id) => {
    if (S.selection[id]) delete S.selection[id]; else S.selection[id] = Math.min(ROLE_BY_ID[id].max, DEFAULT_COUNT[id] || 1);
  };
  function openSheet(markup, { id = '', players = '' }) {
    Object.assign(sheet.dataset, { id, players });
    sheet.innerHTML = markup;
    if (!sheet.open) { if (sheet.showModal) sheet.showModal(); else sheet.setAttribute('open', ''); }
    sheet.scrollTop = 0;
  }
  const openScenarios = (players) => {
    openSheet(scenarioSheet(players), { players });
    sheet.querySelector('.counts [aria-pressed="true"]').focus();
  };
  /** Prépare un scénario. Le tirage d'une Anarchie reste le même quand le nombre de joueurs change, sauf si l'on en demande un nouveau. */
  const play = (id, players, redraw = id !== S.scenario) => {
    S.scenario = id;
    S.selection = deckOf(id, players, redraw ? {} : S.selection);
  };
  function closeSheet() {
    voice.cancel();
    if (sheet.close) sheet.close(); else sheet.removeAttribute('open');
  }
  async function sayAll(role) {
    for (const l of gmLines(role)) {
      if ((await voice.say(l.text, { role: role.id, kind: l.kind })) !== 'done') return;
    }
  }
  sheet.addEventListener('close', () => voice.cancel());

  app.onclick = (e) => {
    if (e.target === sheet) { closeSheet(); return; } // appui sur le fond assombri
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const act = btn.dataset.act;
    const id = btn.closest('.role')?.dataset.id || (btn.closest('.sheet') ? sheet.dataset.id : undefined);
    const role = id && ROLE_BY_ID[id];
    const players = playersFor(S.selection);
    if (act === 'scenarios') { openScenarios(clamp(players, MIN_PLAYERS, MAX_PLAYERS)); return; }
    if (act === 'count') { openScenarios(Number(btn.dataset.n)); return; }
    if (act === 'scenario') { play(btn.dataset.id, Number(sheet.dataset.players)); closeSheet(); } else if (act === 'players') play(S.scenario, players + Number(btn.dataset.n));
    else if (act === 'redraw') play(S.scenario, players, true);
    else if (act === 'toggle') toggleRole(id);
    else if (act === 'info') { openSheet(roleSheet(role), { id }); return; } else if (act === 'sheet-close') { closeSheet(); return; } else if (act === 'sheet-listen') { sayAll(role); return; } else if (act === 'sheet-toggle') { toggleRole(id); closeSheet(); } else if (act === 'more') S.selection[id] = clamp((S.selection[id] || 0) + 1, 1, role.max);
    else if (act === 'less') S.selection[id] = clamp((S.selection[id] || 0) - 1, 1, role.max);
    else if (act === 'listen') { const l = sampleLine(role); if (l) voice.say(l.text, { role: id, kind: l.kind }); return; }
    else if (act === 'test') { voice.say('Voyante, réveille-toi. Tu peux regarder soit la carte d’un autre joueur, soit deux cartes au centre de la table.', { role: 'voyante', kind: 'wake' }); return; }
    else if (act === 'start') { save(); show(renderNight); return; }
    else if (act === 'winner') { save(); show(renderWinner); return; }
    else if (act === 'online-create' || act === 'online-join') { save(); show(renderOnline(act.slice(7))); return; }
    else return;
    if (role) { S.scenario = null; refreshRole(id); } // une carte changée à la main : ce n'est plus le scénario du livret
    else ROLES.forEach((r) => refreshRole(r.id));
    save();
    refreshSummary();
  };

  app.oninput = (e) => {
    const t = e.target;
    if (t.id === 'wait') S.wait = clamp(+t.value, 5, 15);
    else if (t.id === 'discuss') S.discuss = clamp(+t.value, 1, 15);
    else if (t.id === 'speed') S.speed = clamp(+t.value, 0.7, 1.3);
    else if (t.id === 'voice') S.voiceURI = t.value;
    else if (t.id === 'character') S.character = t.checked;
    else return;
    applyVoice();
    save();
    refreshSettings();
    refreshSummary();
  };

  return () => { app.onclick = null; app.oninput = null; };
}

// =====================================================================
// Nuit : narration automatique
// =====================================================================
const RING = 2 * Math.PI * 54;

function renderNight() {
  const events = buildSequence(S.selection);
  const steps = stepsOf(events);
  app.classList.add('view-night');
  app.innerHTML = h`
    <header class="night-top">
      <button class="icon-btn" data-act="quit" aria-label="Arrêter la nuit">${ICON.close}</button>
      <p class="phase" id="phase"></p>
      <p class="count" id="count"></p>
    </header>
    <div class="stage">
      <div class="stage-art" id="art"></div>
      <svg class="ring" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="54" class="ring-bg"/><circle cx="60" cy="60" r="54" class="ring-fg" id="ring" stroke-dasharray="${RING}" stroke-dashoffset="${RING}"/></svg>
      <div class="seconds" id="seconds" aria-hidden="true"></div>
    </div>
    <h1 id="title" class="stage-title"></h1>
    <p id="line" class="stage-line" aria-live="polite"></p>
    <ol class="strip" id="strip">${steps.map((s, i) => `<li data-step="${i}" title="${s.title}">${roleArt(s.role)}</li>`)}</ol>
    <footer class="bar controls">
      <button class="icon-btn big" data-act="prev" aria-label="Reprendre ce rôle ou revenir au précédent">${ICON.prev}</button>
      <button class="icon-btn huge" data-act="toggle" id="toggle" aria-label="Pause">${ICON.pause}</button>
      <button class="icon-btn big" data-act="next" aria-label="Passer à la suite">${ICON.next}</button>
    </footer>`;

  const $ = (id) => document.getElementById(id);
  let shownStep = -1;
  let shownIndex = -1;

  const player = new NightPlayer({
    events,
    voice,
    waitSeconds: S.wait,
    onChange(tickOnly) {
      const ev = player.current;
      if (!ev) return;
      const waiting = ev.type === 'wait';
      if (waiting) {
        const left = Math.max(0, player.remaining ?? 0);
        $('ring').style.strokeDashoffset = RING * (1 - left / (S.wait * 1000));
        $('seconds').textContent = Math.ceil(left / 1000);
      }
      if (tickOnly) return;
      app.classList.toggle('waiting', waiting);
      app.classList.toggle('paused', player.paused);
      $('toggle').innerHTML = player.paused ? ICON.play : ICON.pause;
      $('toggle').setAttribute('aria-label', player.paused ? 'Reprendre' : 'Pause');
      if (!waiting) { $('ring').style.strokeDashoffset = RING; $('seconds').textContent = ''; }
      if (shownIndex === player.index) return;
      shownIndex = player.index;
      const stepIndex = steps.findIndex((s) => s.step === ev.step);
      $('phase').textContent = PHASE_NAMES[ev.phase];
      $('count').textContent = `${stepIndex + 1} / ${steps.length}`;
      if (stepIndex !== shownStep) {
        shownStep = stepIndex;
        $('art').innerHTML = roleArt(ev.phase === 'day' ? 'day' : ev.role);
        $('title').textContent = ev.title;
        app.dataset.phase = ev.phase;
        app.querySelectorAll('#strip li').forEach((li, i) => {
          li.classList.toggle('current', i === stepIndex);
          li.classList.toggle('past', i < stepIndex);
          if (i === stepIndex) li.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
        });
      }
      $('line').textContent = waiting ? 'Le rôle agit en silence…' : `« ${ev.text} »`;
    },
    onDone() { show(renderDay); },
  });

  app.onclick = (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'toggle') player.toggle();
    else if (act === 'next') player.next();
    else if (act === 'prev') player.previous();
    else if (act === 'quit') show(renderSetup);
  };

  keepAwake(true);
  player.start(); // appelé dans le geste « Lancer la nuit » : indispensable pour que iOS autorise la voix
  return () => { player.stop(); app.onclick = null; delete app.dataset.phase; keepAwake(false); };
}

// =====================================================================
// Jour : discussion, puis vote
// =====================================================================
function renderDay() {
  app.classList.add('view-day');
  app.innerHTML = h`
    <header class="night-top"><button class="icon-btn" data-act="quit" aria-label="Revenir à la préparation">${ICON.close}</button><p class="phase">Jour</p><p class="count"></p></header>
    <div class="stage"><div class="stage-art">${roleArt('day')}</div></div>
    <h1 class="stage-title" id="day-title">Discussion</h1>
    <p class="timer" id="timer" role="timer"></p>
    <p class="stage-line" id="day-line">Débattez, bluffez, accusez&nbsp;: qui est un monstre&nbsp;?</p>
    <footer class="bar controls">
      <button class="btn ghost" data-act="pause" id="day-pause">Pause</button>
      <button class="btn ghost" data-act="plus">+ 1 min</button>
      <button class="btn primary" data-act="vote" id="day-vote">Voter maintenant</button>
    </footer>`;
  const $ = (id) => document.getElementById(id);
  let left = S.discuss * 60 * 1000;
  let last = Date.now();
  let paused = false;
  let voted = false;
  let alive = true;

  const paint = () => { $('timer').textContent = fmtTime(Math.ceil(left / 1000)); };
  const timer = setInterval(() => {
    const now = Date.now();
    if (!paused && !voted) left -= now - last;
    last = now;
    if (left <= 0 && !voted) vote(); else if (!voted) paint();
  }, 250);

  async function vote() {
    if (voted) return;
    voted = true;
    left = 0;
    $('day-title').textContent = 'Le vote';
    $('timer').textContent = '1, 2, 3 !';
    $('day-line').textContent = `« ${LINES.vote} »`;
    $('day-pause').hidden = true;
    app.querySelector('[data-act="plus"]').hidden = true;
    $('day-vote').textContent = 'Qui a gagné ?';
    $('day-vote').dataset.act = 'winner';
    await voice.say(LINES.vote, { role: 'narrator', kind: 'all' });
  }

  app.onclick = (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'pause') { paused = !paused; $('day-pause').textContent = paused ? 'Reprendre' : 'Pause'; } else if (act === 'plus') { left += 60000; paint(); } else if (act === 'vote') vote();
    else if (act === 'winner') show(renderWinner);
    else if (act === 'quit') show(renderSetup);
  };

  paint();
  keepAwake(true);
  voice.say(LINES.discuss(S.discuss).replace(/^(Vous avez maintenant 1) minutes/, '$1 minute'), { role: 'narrator', kind: 'all' }).then(() => { if (alive) last = Date.now(); });
  return () => { alive = false; clearInterval(timer); app.onclick = null; keepAwake(false); };
}

// =====================================================================
// Vainqueur : schéma de vérification guidé
// =====================================================================
function renderWinner() {
  app.classList.add('view-winner');
  let cfg = Winner.configFromSelection(S.selection);
  let answers = [];
  let announced = false;
  const marks = marksNeeded(S.selection).filter((m) => ['peste', 'traitre', 'vampire', 'peur'].includes(m.id));
  const OPTIONS = [['hunter', 'Chasseur'], ['love', 'Marques d’Amour'], ['assassin', 'Assassin'], ['tanner', 'Tanneur']];

  function paint() {
    const state = Winner.replay(cfg, answers);
    const v = Winner.view(state);
    let body;
    if (v.type === 'result') {
      body = h`<div class="result">
        <div class="result-arts">${v.winners.map((w) => `<div class="result-art">${roleArt(Winner.WINNERS[w].art)}</div>`)}</div>
        ${v.winners.map((w) => `<h1 class="result-title">${Winner.WINNERS[w].label}</h1>`)}
        ${marks.length ? h`<div class="reminders"><h2>À vérifier avec les marques</h2><ul>${marks.map((m) => `<li><span class="mark-art">${markArt(m.id)}</span><span><b>${m.name}</b><small>${m.note}</small></span></li>`)}</ul></div>` : ''}
      </div>
      <div class="answers"><button class="btn primary" data-act="new">Nouvelle partie</button></div>`;
      if (!announced) { announced = true; voice.say(v.winners.map((w) => Winner.WINNERS[w].label).join(' '), { role: 'narrator', kind: 'all' }); }
    } else if (v.type === 'info') {
      body = h`<div class="question info"><p class="q-text">${v.text}</p></div>
      <div class="answers"><button class="btn primary" data-act="continue">Continuer</button></div>`;
    } else {
      body = h`<div class="question"><p class="q-step">Question ${answers.filter((a) => a !== null).length + 1}</p><p class="q-text">${v.text}</p>${v.hint ? `<p class="muted">${v.hint}</p>` : ''}</div>
      <div class="answers two"><button class="btn yes" data-act="yes">Oui</button><button class="btn no" data-act="no">Non</button></div>`;
    }
    app.innerHTML = h`
      <header class="night-top"><button class="icon-btn" data-act="quit" aria-label="Revenir à la préparation">${ICON.close}</button><p class="phase">Vainqueur</p><p class="count"></p></header>
      <div class="segmented" role="group" aria-label="Type de partie">
        <button data-act="classic" aria-pressed="${cfg.mode === 'classic'}">Partie classique</button>
        <button data-act="epic" aria-pressed="${cfg.mode === 'epic'}">Bataille épique</button>
      </div>
      <p class="muted center">${cfg.mode === 'epic' ? 'Village contre Loups-Garous contre Vampires' : 'Village contre Loups-Garous ou Vampires'}</p>
      <div class="chips" role="group" aria-label="Éléments présents dans la partie">
        ${OPTIONS.map(([k, label]) => `<button class="chip" data-opt="${k}" aria-pressed="${cfg[k]}">${label}</button>`)}
      </div>
      ${body}
      <div class="back-row">${answers.length ? '<button class="link" data-act="back">← Question précédente</button>' : ''}${answers.length ? '<button class="link" data-act="restart">Recommencer</button>' : ''}</div>`;
  }

  const reset = () => { answers = []; announced = false; voice.cancel(); };

  app.onclick = (e) => {
    const opt = e.target.closest('[data-opt]')?.dataset.opt;
    if (opt) { cfg = { ...cfg, [opt]: !cfg[opt] }; reset(); paint(); return; }
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (!act) return;
    if (act === 'yes') answers.push(true);
    else if (act === 'no') answers.push(false);
    else if (act === 'continue') answers.push(null);
    else if (act === 'back') { answers.pop(); announced = false; voice.cancel(); } else if (act === 'restart') reset();
    else if (act === 'classic' || act === 'epic') { cfg = { ...cfg, mode: act }; reset(); } else if (act === 'new' || act === 'quit') { show(renderSetup); return; }
    paint();
  };

  paint();
  return () => { app.onclick = null; };
}

// =====================================================================
// En ligne : chacun sur son téléphone. Tout le reste est dans js/online/, chargé à la demande.
// =====================================================================
function onlineDoors() {
  const open = FIREBASE_CONFIG || globalThis.__WEREWOLF_ONLINE__;
  const off = open ? '' : 'disabled';
  return h`<section class="panel doors">
    <div class="row"><div><h2>Jouer en ligne</h2><p class="muted">${open ? 'Chacun sur son téléphone, réunis autour de la même table.' : 'Bientôt : chacun sur son téléphone, réunis autour de la même table.'}</p></div></div>
    <div class="doors-actions"><button class="btn primary" data-act="online-create" ${off}>Créer une partie</button><button class="btn ghost" data-act="online-join" ${off}>Rejoindre la partie</button></div>
  </section>`;
}

/** intent : 'create', 'join', ou 'resume' quand l'adresse contient déjà le code d'une partie. */
function renderOnline(intent, code) {
  return () => {
    let close = null;
    let left = false;
    app.innerHTML = '<p class="muted center">Un instant…</p>';
    import('./online/main.js').then(({ openOnline }) => {
      if (left) return;
      const { voiceURI, character } = S;
      close = openOnline({ root: app, intent, code, settings: { voiceURI, character }, keepAwake, exit: () => show(renderSetup) });
    }).catch(() => { if (!left) app.innerHTML = '<p class="notice">Le mode en ligne n’a pas pu se charger. Vérifie ta connexion, puis recharge la page.</p>'; });
    return () => { left = true; close?.(); };
  };
}

const invited = /^#([a-z]{5})$/i.exec(location.hash);
show(invited ? renderOnline('resume', invited[1]) : renderSetup);
