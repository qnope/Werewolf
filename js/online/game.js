// L'écran de jeu : la table, le conteur, et ce que l'on demande à chacun.
import { ROLE_BY_ID, TEAMS, MARKS, PHASE_NAMES } from '../data.js';
import { WINNERS } from '../winner.js';
import { ARTIFACTS } from './actions.js';
import { html, raw, put, list, clock, openSheet, toast, ICON } from './dom.js';
import { face, medal, token, flipCard, roleSheet, roleFacts } from './deckview.js';
import { Table } from './table.js';
import { villager } from './villagers.js';
import { RESTING } from './narrator.js';

const RING = 2 * Math.PI * 46;
const ORDINAL = ['1re', '2e', '3e'];
/** « la 2e carte », « les 1re et 3e cartes », « la 1re carte et celle du Loup alpha ». */
function centerNames(targets) {
  const plain = targets.filter((c) => c !== 3).sort().map((c) => ORDINAL[c]);
  const row = plain.length > 1 ? `les ${list(plain)} cartes` : plain.length ? `la ${plain[0]} carte` : '';
  if (!targets.includes(3)) return row;
  return row ? `${row} et celle du Loup alpha` : 'la carte du Loup alpha';
}
// Dénouement : les votes, puis les morts, puis les cartes, puis le verdict (ms après la fin du vote).
const REVEAL = { deaths: 2600, cards: 4600, verdict: 6400, shot: 2200 }; // shot : en plus, quand un Chasseur tire

export class Game {
  /** ctx : { root, net, code, narrator, getHost, menu, pace } */
  constructor(ctx) {
    Object.assign(this, ctx);
    this.sheets = new Set();
    this.sent = 0;
    this.sel = { key: null, mode: 0, targets: [] };
    this.root.className = 'app view-online view-game';
    const corner = (act, icon, label) => html`<button class="corner on-${act}" data-act="${act}">${icon}<small>${label}</small></button>`;
    this.root.innerHTML = String(html`
      <div class="track"><i data-at="track"></i></div>
      <header class="tale"><div class="tale-art"><span data-at="art"></span>
        <svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46"/><circle cx="50" cy="50" r="46" data-at="ring" stroke-dasharray="${RING}" stroke-dashoffset="${RING}"/></svg><span class="tale-sec" data-at="sec" hidden></span></div>
        <div class="tale-text"><p class="phase" data-at="phase"></p><h1 data-at="title"></h1><p class="tale-line" data-at="line" aria-live="polite"></p></div></header>
      <p class="notice" data-at="wait" role="status" hidden></p>
      <section class="hall"><div data-at="table"></div>
        ${corner('menu', ICON.close, 'Quitter')}<button class="corner on-sound" data-act="sound" data-at="sound"></button>
        ${corner('book', ICON.book, 'Carnet')}${corner('roles', ICON.cards, 'Rôles')}</section>
      <div class="foot"><div class="talk-row"><button class="mic" data-at="mic" hidden></button><button class="chat-bar" data-at="chat" hidden></button></div><section class="dock" data-at="dock"></section></div>
      <section class="after" data-at="after"></section>`);
    this.at = Object.fromEntries([...this.root.querySelectorAll('[data-at]')].map((el) => [el.dataset.at, el]));
    this.table = new Table(this.at.table, (zone, i) => this._tapTable(zone, i));
    this.root.onclick = (e) => {
      const btn = e.target.closest('[data-act]');
      if (btn) this._tap(btn.dataset.act, btn);
    };
    this.timer = setInterval(() => this._tick(), 200);
  }

  destroy() {
    clearInterval(this.timer);
    this.table.destroy();
    this._closeSheets();
    this.narrator.hush();
    this.root.onclick = null;
    delete this.root.dataset.phase;
  }

  update({ pub, priv, online, link }) {
    const before = this.pub;
    const fresh = JSON.stringify(priv);
    if (fresh !== this.privText) { this.privText = fresh; this.sending = false; }
    this.pub = pub;
    this.priv = priv?.moment === pub.moment ? priv : null;
    this.online = online;
    this.link = link;
    this.me = pub.players.findIndex((p) => p.id === this.net.uid);
    if (before?.phase !== pub.phase || before?.round !== pub.round) this._enter(before);
    const { prompt } = this.priv || {};
    if (prompt && prompt.key !== this.sel.key) this.sel = { key: prompt.key, mode: 0, targets: [] };
    this._tick();
    this._paint();
  }

  _enter(before) {
    const { pub } = this;
    this._closeSheets();
    this.root.dataset.phase = pub.phase;
    this.spoken = null;
    if (pub.phase === 'end') {
      this.at.line.dataset.size = '';
      // Arrivé en direct, on suit la révélation pas à pas ; après un rechargement, tout est déjà dit.
      this.endAt = before ? Date.now() : 0;
      if (!before) this.told = true;
    } else this.told = false;
    this.table.setup({ players: pub.players, me: this.me, center: pub.center, deal: pub.phase === 'cards' && this.net.now() - pub.clock.start < 4000 });
    window.scrollTo(0, 0);
  }

  // ---------- le temps qui passe ----------
  _tick() {
    const { pub } = this;
    if (!pub) return;
    const now = this.net.now();
    const { from, until, end, lines } = pub.clock;
    // Relevés une seule fois par battement : tout l'écran montre ainsi le même instant.
    this.called = now >= from;
    const t = (Date.now() - this.endAt) / this.pace;
    this.stage = pub.phase !== 'end' ? 0 : t >= REVEAL.verdict + (this._shots().length ? REVEAL.shot : 0) ? 3 : t >= REVEAL.cards ? 2 : t >= REVEAL.deaths ? 1 : 0;

    const line = lines.findLast((l) => l.at <= now);
    if (line && line.at !== this.spoken) {
      this.spoken = line.at;
      put(this.at.line, line.tale ? html`<em>${line.text}</em>` : html`« ${line.text} »`);
      this.at.line.dataset.size = line.text.length > 190 ? 's' : line.text.length > 140 ? 'm' : ''; // le bandeau garde sa hauteur
      if (now - line.at < 1500) this.narrator.say(line.text, line.role, line.kind);
    }

    const timed = pub.phase !== 'end' && now >= from && now < until && until > from;
    const left = until - now;
    this.at.ring.style.strokeDashoffset = timed ? RING * (1 - left / (until - from)) : RING;
    const talking = pub.phase === 'day';
    this.at.sec.hidden = !timed || talking || (pub.phase === 'cards' && left > 20000);
    if (!this.at.sec.hidden) this.at.sec.textContent = Math.ceil(left / 1000);
    if (talking) put(this.at.title, now < from ? 'Le jour se lève' : clock(left));

    // Plus de nouvelles du créateur : sans lui, l'histoire attend.
    const late = pub.phase !== 'end' && now > end + 4000;
    const host = pub.players.find((p) => p.id === pub.host);
    const text = !this.link ? 'Connexion perdue. On essaie de te reconnecter…'
      : late && host && !this.online[host.id] ? `La partie attend le retour de ${host.name}.`
        : late ? 'L’histoire reprend dans un instant…' : '';
    this.at.wait.hidden = !text;
    put(this.at.wait, html`${text}`);

    const beat = `${this.called} ${this.stage}`;
    if (beat !== this.beat) { this.beat = beat; this._paint(); }
  }

  // ---------- affichage ----------
  _paint() {
    const { pub, priv } = this;
    if (!pub) return;
    const step = pub.steps[pub.i];
    const awake = pub.phase === 'night' && this.called && !!priv?.awake;
    if (awake && !this.awake) this._closeSheets(); // mon rôle est appelé : rien ne doit cacher la table
    this.awake = awake;
    const look = pub.phase === 'end' ? this._verdict() : {
      cards: ['La distribution', 'La donne', 'narrator'],
      night: [PHASE_NAMES[step?.phase], step?.title, step?.role],
      day: ['Jour', null, 'day'],
      vote: ['Jour', 'Le vote', 'day'],
    }[pub.phase];
    put(this.at.phase, html`${look[0]}${pub.phase === 'night' ? html` <small>${pub.i + 1}/${pub.steps.length}</small>` : ''}`);
    if (look[1] != null) put(this.at.title, html`${look[1]}`);
    put(this.at.art, medal('tale', look[2]));
    put(this.at.sound, html`${this.narrator.speaks ? ICON.sound : ICON.mute}<small>${this.narrator.speaks ? 'Voix' : 'Muet'}</small>`);
    this.at.sound.setAttribute('aria-pressed', String(this.narrator.speaks));
    this.at.sound.setAttribute('aria-label', 'Voix du conteur');
    this.at.track.style.width = `${{ cards: 0, night: ((pub.i + 1) / (pub.steps.length + 1)) * 100, day: 100, vote: 100, end: 100 }[pub.phase]}%`;
    this.table.update(this._tableView());
    this._dock();
    this._after();
  }

  _tableView() {
    const { pub, priv, awake } = this;
    const { phase } = pub;
    const prompt = this._prompt();
    const mode = prompt?.modes[this.sel.mode];
    const zones = prompt ? prompt.modes.filter((m, i) => i === this.sel.mode || m.zone !== mode.zone) : [];
    const chosen = this.sel.targets.length ? this.sel.targets : prompt?.picked?.targets || [];
    const can = (zone, i) => zones.some((m) => m.zone === zone && m.from.includes(i));
    const on = (zone, i) => mode?.zone === zone && chosen.includes(i);
    const see = (awake && priv?.see) || { seats: {}, center: {}, marks: {} };

    if (phase === 'end') {
      const r = pub.result;
      const { stage } = this;
      return {
        mood: 'end',
        seats: r.players.map((p, s) => ({
          eyes: stage >= 1 && r.deaths.some((d) => d.seat === s) ? 'closed' : 'open', away: !this.online[pub.players[s].id],
          badge: stage >= 1 && r.deaths.some((d) => d.seat === s) ? 'skull' : null,
          face: stage >= 2 ? p.card : null, mark: p.mark && (stage >= 2 ? p.mark : 'hidden'), art: p.art,
          on: stage >= 3 && p.won,
        })),
        center: r.center.map((id) => ({ face: stage >= 2 ? id : null })),
        arrows: stage < 2 ? r.votes.flatMap((t, s) => (t == null ? [] : [[s, t]])) : this._shots().map((x) => [x.by, x.seat, 'shot']),
      };
    }
    const everyone = phase !== 'night' || (pub.steps[pub.i].id === 'marques' && this.called);
    return {
      mood: phase === 'night' ? (awake ? 'awake' : 'night') : phase === 'cards' ? 'dusk' : 'day',
      seats: pub.players.map((p, s) => ({
        eyes: everyone || (awake && (s === this.me || priv.tags[s])) ? 'open' : 'closed',
        away: !this.online[p.id],
        tag: awake ? priv.tags[s] : pub.shown[s] ? ROLE_BY_ID[pub.shown[s]].name : null,
        badge: pub.ready.includes(s) || pub.voted.includes(s) ? 'check' : null,
        face: see.seats[s] || pub.shown[s] || null,
        mark: pub.marks ? see.marks[s] || 'hidden' : null,
        art: pub.arts.includes(s),
        can: can('seat', s), on: on('seat', s),
      })),
      center: Array.from({ length: pub.center }, (_, c) => ({ face: see.center[c] || null, can: can('center', c), on: on('center', c) })),
    };
  }

  /** Ce qu'on me demande en ce moment, une fois mon rôle appelé. */
  _prompt() {
    const { pub, priv } = this;
    if (!priv?.prompt || (pub.phase === 'night' && !this.awake)) return null;
    return priv.prompt;
  }

  _names(zone, targets) { return zone === 'center' ? centerNames(targets) : list(targets.map((t) => (t === this.me ? 'toi' : this.pub.players[t].name))); }

  _dock() {
    const { pub, priv } = this;
    const host = this.getHost();
    let body;
    if (this.me < 0) body = html`<p class="whisper">Cette manche a commencé sans toi. Tu joueras la prochaine !</p>`;
    else if (pub.phase === 'cards') {
      const waiting = pub.players.filter((_, s) => !pub.ready.includes(s)).map((p) => p.name);
      body = pub.ready.includes(this.me)
        ? html`<p class="whisper">Ta carte est reposée. ${waiting.length ? `On attend encore ${list(waiting)}.` : 'La nuit va tomber…'}</p>`
        : html`<div class="ask"><p>Ta carte est devant toi.</p><div class="ask-actions"><button class="btn primary" data-act="peek">Regarder ma carte</button></div></div>`;
    } else if (pub.phase === 'end') {
      body = this.stage < 3 ? '' : host ? html`<div class="ask-actions"><button class="btn primary" data-act="again">Nouvelle manche</button></div>` : html`<p class="whisper">Le créateur de la partie peut lancer une nouvelle manche.</p>`;
    } else if (pub.phase === 'day') {
      const art = priv?.art && ARTIFACTS[priv.art];
      body = html`${this._turned()}${art ? html`<div class="note"><p><b>Un artefact est posé sur ta carte : ${art.name}.</b> ${art.note}</p></div>` : ''}
        ${host ? html`<div class="ask-actions"><button class="btn ghost" data-act="more">+ 1 min</button><button class="btn primary" data-act="vote">Passer au vote</button></div>` : html`<p class="whisper">Débattez, bluffez, accusez : qui est un monstre ?</p>`}`;
    } else body = this._ask();
    put(this.at.dock, body);
  }

  /** Carte retournée par le Divinateur : toute la table la découvre au réveil, en grand et avec son nom. */
  _turned() {
    if (this.priv?.art === 'honte') return ''; // la table lui est cachée
    return Object.entries(this.pub.shown).map(([s, id]) => html`<div class="note"><span class="note-art"><button data-act="role" data-id="${id}" aria-label="Fiche : ${ROLE_BY_ID[id].name}">${face('turned', id)}</button></span><p><b>${Number(s) === this.me ? 'Ta carte est' : `La carte de ${this.pub.players[s].name} est`} face visible : ${ROLE_BY_ID[id].name}.</b> Le Divinateur l’a retournée cette nuit.</p></div>`);
  }

  _ask() {
    const { pub, priv, sel } = this;
    const p = this._prompt();
    if (!p) {
      if (priv?.note) return this._note();
      return html`<p class="whisper">${this.awake ? 'Tu ouvres les yeux…' : 'Tu dors, les yeux fermés. Écoute l’histoire.'}</p>`;
    }
    const mode = p.modes[sel.mode];
    const twins = p.modes.filter((m) => m.zone === mode.zone);
    const ready = sel.targets.length === mode.n && !this.sending;
    let state = '';
    if (p.picked) {
      const who = this._names(mode.zone, p.picked.targets);
      if (pub.phase === 'vote') state = `Tu pointes ${who}. ${pub.voted.length} ${pub.voted.length > 1 ? 'votes' : 'vote'} sur ${pub.players.length}.`;
      else state = `Choix retenu : ${who}${p.picked.by === this.me || p.picked.by == null ? '' : `, proposé par ${pub.players[p.picked.by].name}`}.`;
    }
    return html`<div class="ask"><p>${p.text}</p>
      ${twins.length > 1 ? html`<div class="segmented" role="group" aria-label="Quoi échanger">${twins.map((m) => html`<button data-act="mode" data-mode="${p.modes.indexOf(m)}" aria-pressed="${m === mode}">${m.label}</button>`)}</div>` : ''}
      ${state ? html`<p class="ask-state">${state}</p>` : ''}
      <div class="ask-actions">${pub.phase === 'vote' && p.picked ? html`<button class="btn ghost" data-act="unpick" ${this.sending ? raw('disabled') : ''}>Annuler mon vote</button>` : ''}${p.skip ? html`<button class="btn ghost" data-act="skip" ${this.sending ? raw('disabled') : ''}>${p.skip}</button>` : ''}
        <button class="btn primary" data-act="confirm" ${ready ? '' : raw('disabled')}>${this._confirmLabel(p, mode)}</button></div></div>`;
  }

  /** Le bouton dit toujours ce qui manque, puis ce qu'il va faire. */
  _confirmLabel(p, { zone, n }) {
    const { targets } = this.sel;
    const count = (x) => (zone === 'center' ? ['une carte', 'deux cartes'] : ['une personne', 'deux personnes'])[x - 1];
    if (this.sending) return 'Un instant…';
    if (targets.length === n) return `${this.pub.phase === 'vote' ? 'Pointer' : 'Valider :'} ${this._names(zone, targets)}`;
    if (p.picked) return this.pub.phase === 'vote' ? 'Changer' : 'Touche quelqu’un pour changer';
    if (targets.length) return `Encore ${count(n - targets.length)}`;
    return p.modes.some((m) => m.zone !== zone) ? 'Touche la table' : `Touche ${count(n)}`;
  }

  /** Ce que je viens de voir, en plus grand que sur la table. Toucher une carte ouvre sa fiche. */
  _note() {
    const { see, note } = this.priv;
    const cards = this.awake ? [...Object.values(see.seats), ...Object.values(see.center)] : [];
    const marks = this.awake ? Object.values(see.marks) : [];
    return html`<div class="note ${this.awake ? '' : 'sleepy'}">
      ${cards.length + marks.length ? html`<span class="note-art">${cards.map((id, i) => html`<button data-act="role" data-id="${id}" aria-label="Fiche : ${ROLE_BY_ID[id].name}">${face(`note${i}`, id)}</button>`)}${marks.map((id, i) => html`<i>${token(`note${i}`, id)}</i>`)}</span>` : ''}<p>${note}</p></div>`;
  }

  _book(slot) {
    const entries = this.priv?.log || [];
    return html`<ul class="book">${entries.map((e, i) => html`<li><span class="book-art">${medal(`${slot}${i}`, this._stepRole(e.step))}</span><span>${e.text}</span></li>`)}</ul>`;
  }

  _stepRole(id) { return this.pub.steps.find((s) => s.id === id)?.role || 'narrator'; }

  _after() {
    const { pub } = this;
    if (pub.phase === 'day' && this.me >= 0) put(this.at.after, html`<div class="panel"><h2>Ce que tu sais</h2>${this._book('notes')}</div>`);
    else if (pub.phase === 'end' && this.stage >= 3) put(this.at.after, this._results());
    else put(this.at.after, '');
    this.at.table.classList.toggle('veiled', pub.phase === 'day' && this.priv?.art === 'honte');
  }

  // ---------- dénouement ----------
  /** Tirs des Chasseurs éliminés : ils restent fléchés sur la table jusqu'à la manche suivante. */
  _shots() { return (this.pub.result.shots || []).filter((x) => x.seat != null); }

  /** Ceux que le vote condamnait, et que le Garde du corps ou le clan du Maître a sauvés. */
  _saved() { return (this.pub.result.saved || []).filter((x) => !x.shot); }

  /** Bandeau du haut pendant la révélation : les votes, les morts, les cartes, puis le vainqueur, annoncé une seule fois. */
  _verdict() {
    const { result, players } = this.pub;
    const names = (seats) => list(seats.map((s) => players[s].name));
    const dead = result.deaths.map((d) => d.seat);
    const saved = this._saved().map((x) => x.seat);
    const won = result.players.flatMap((p, s) => (p.won ? [s] : []));
    const label = result.winners.map((w) => WINNERS[w].label).join(' ');
    put(this.at.line, html`<em>${[
      'Les doigts se lèvent, les regards se croisent.',
      `${saved.length ? `${names(saved)} ${saved.length > 1 ? 'échappent' : 'échappe'} à la mort ! ` : ''}${dead.length ? `${names(dead)} ${dead.length > 1 ? 'quittent' : 'quitte'} la table.` : 'Personne n’est éliminé.'}`,
      this._shots().map((x) => `${names([x.by])} (Chasseur) tire sur ${names([x.seat])} !`).join(' ') || 'Chacun retourne sa carte.',
      won.length ? `${names(won)} ${won.length > 1 ? 'gagnent' : 'gagne'} la partie.` : 'Aucun gagnant autour de la table.',
    ][this.stage]}</em>`);
    if (this.stage < 3) return ['Dénouement', ['Le vote est révélé', 'Le sort est jeté', 'Les masques tombent'][this.stage], 'narrator'];
    if (!this.told) { this.told = true; this.narrator.say(label); }
    return ['Dénouement', label, WINNERS[result.winners[0]].art];
  }

  /** Qui meurt et pourquoi, phrase par phrase. */
  _fate() {
    const { result: r, players } = this.pub;
    const nameOf = (s) => players[s].name;
    const ballots = (seats) => `${r.counts[seats[0]]} voix${seats.length > 1 ? ' chacun' : ''}`;
    const shield = ({ by, why }) => (why === 'garde' ? `${nameOf(by)} (Garde du corps) pointait dans sa direction` : `c’est le Maître, et ${nameOf(by)}, de son clan, pointait dans sa direction`);
    const voted = (test) => r.deaths.filter((d) => d.why === 'vote' && test(d)).map((d) => d.seat);
    const max = Math.max(...r.counts);
    const first = voted((d) => r.counts[d.seat] === max);
    const second = voted((d) => r.counts[d.seat] < max && !d.instead); // bataille épique seulement
    const next = voted((d) => d.instead);
    const lines = [
      ...first.map((s) => `Le vote élimine ${nameOf(s)} (${max} voix).`),
      ...this._saved().map((x) => `${nameOf(x.seat)} (${ballots([x.seat])}) échappe à la mort : ${shield(x)}.`),
    ];
    if (second.length) lines.push(`Les trois camps sont à table, la deuxième place meurt donc${first.length ? ' aussi' : ''} : ${list(second.map(nameOf))} (${ballots(second)}).`);
    if (next.length) lines.push(`Le sort tombe alors sur ${list(next.map(nameOf))} (${ballots(next)}).`);
    if (!r.deaths.length) return [...lines, lines.length ? 'Nul autre n’a au moins deux voix : personne n’est éliminé.' : 'Personne n’est éliminé.'];
    for (const d of r.deaths) {
      if (d.why === 'chasseur') lines.push(`Dans un dernier geste, ${nameOf(d.by)} (Chasseur) emporte ${nameOf(d.seat)}.`);
      if (d.why === 'amour') lines.push(`${nameOf(d.seat)} ne survit pas à ${nameOf(d.by)} : les marques d’Amour les liaient.`);
      for (const { by, seat } of r.shots || []) {
        if (by !== d.seat) continue;
        const hit = r.deaths.find((x) => x.seat === seat);
        const safe = r.saved?.find((x) => x.shot && x.seat === seat);
        if (seat == null) lines.push(`${nameOf(by)} (Chasseur) n’avait désigné personne : son tir se perd.`);
        else if (safe) lines.push(`Dans un dernier geste, ${nameOf(by)} (Chasseur) tire sur ${nameOf(seat)}, sans effet : ${shield(safe)}.`);
        else if (hit.by !== by || hit.why !== 'chasseur') lines.push(`Dans un dernier geste, ${nameOf(by)} (Chasseur) tire sur ${nameOf(seat)}, ${hit.why === 'vote' ? 'que le vote éliminait déjà' : 'qui mourait déjà'}.`);
      }
    }
    return lines;
  }

  _results() {
    const { pub } = this;
    const r = pub.result;
    const nameOf = (s) => pub.players[s].name;
    const chapters = [];
    for (const { step, text } of pub.story) {
      if (chapters.at(-1)?.step !== step) chapters.push({ step, role: this._stepRole(step), title: pub.steps.find((s) => s.id === step)?.title, lines: [] });
      chapters.at(-1).lines.push(text);
    }
    chapters.push({ step: 'vote', role: 'day', title: 'Le vote', lines: this._fate() });
    return html`<div class="panel"><h2>Qui était qui</h2><ul class="cast">${r.players.map((p, s) => html`<li class="${p.won ? 'won' : ''}">
        <span class="bust">${raw(villager(s, r.deaths.some((d) => d.seat === s) ? 'closed' : 'open'))}</span>
        <div><p><b>${nameOf(s)}</b> <span class="tag team-${ROLE_TEAM[p.team]}">${TEAM_LABEL[p.team]}</span></p>
          <p>${ROLE_BY_ID[p.start].name}${p.role !== p.start ? ` → ${ROLE_BY_ID[p.role].name}` : ''}${p.bitten ? ', mordu par les Vampires' : ''}</p>
          <p class="muted">${[r.votes[s] == null ? 'n’a pas voté' : `${p.role === 'gardeducorps' ? 'a protégé' : 'a voté contre'} ${nameOf(r.votes[s])}`, p.art && ARTIFACTS[p.art].name].filter(Boolean).join(' · ')}</p>
          ${this._shots().filter((x) => x.by === s).map((x) => html`<p class="muted">En mourant, tire sur ${nameOf(x.seat)}.</p>`)}
          ${p.why ? html`<p class="muted">${p.why}</p>` : ''}</div>
        <span class="cast-card">${p.mark && p.mark !== 'clarte' ? html`<span class="cast-mark" title="${MARKS[p.mark].name}">${token(`cast${s}`, p.mark)}</span>` : ''}${face(`cast${s}`, p.card)}</span></li>`)}</ul></div>
      <div class="panel"><h2>Le récit de la nuit</h2><ol class="story">${chapters.map((c, i) => html`<li style="animation-delay:${Math.min(i, 14) * 260}ms"><span class="book-art">${medal(`story${i}`, c.role)}</span><div><h3>${c.title}</h3>${c.lines.map((t) => html`<p>${t}</p>`)}</div></li>`)}</ol></div>`;
  }

  // ---------- gestes ----------
  _tapTable(zone, i) {
    const p = this._prompt();
    if (!p || this.sending) return;
    const { sel } = this;
    if (p.modes[sel.mode].zone !== zone) { sel.mode = p.modes.findIndex((m) => m.zone === zone); sel.targets = []; }
    const { n } = p.modes[sel.mode];
    if (sel.targets.includes(i)) sel.targets = sel.targets.filter((t) => t !== i);
    else sel.targets = [...sel.targets, i].slice(-n);
    this._paint();
  }

  async _send(msg) {
    this.sending = true;
    this._paint();
    const count = ++this.sent;
    // Pas de réponse du créateur : on rend la main au joueur, qui pourra réessayer.
    setTimeout(() => { if (this.sending && this.sent === count) { this.sending = false; this._paint(); } }, 7000);
    try { await this.net.act(this.code, { ...msg, n: count }); } catch (e) { this.sending = false; toast(html`${e.message}`); this._paint(); }
  }

  _tap(act, btn) {
    const host = this.getHost();
    const p = this._prompt();
    if (act === 'menu') this.menu();
    else if (act === 'sound' && this.narrator.resting) toast(html`${RESTING}`, 7000);
    else if (act === 'sound') { this.narrator.unlock(); this.narrator.toggle(); this.onSound?.(this.narrator.on); this._paint(); } else if (act === 'peek') this._openCard();
    else if (act === 'book') this._open(html`<div class="sheet-top"><h2>Mon carnet</h2><button class="icon-btn" data-act="close" aria-label="Fermer">${ICON.close}</button></div>${this._book('carnet')}<p></p>`);
    else if (act === 'roles') this._openRoles();
    else if (act === 'role') this._open(roleSheet(btn.dataset.id));
    else if (act === 'more') host?.extend();
    else if (act === 'vote') host?.vote();
    else if (act === 'again') { btn.disabled = true; host?.lobby().catch((e) => { btn.disabled = false; toast(html`${e.message}`); }); } else if (!p) return;
    else if (act === 'mode') { this.sel.mode = Number(btn.dataset.mode); this.sel.targets = []; this._paint(); } else if (act === 'skip' || act === 'unpick') { this.sel.targets = []; this._send({ type: act, key: p.key }); }
    else if (act === 'confirm') {
      const mode = p.modes[this.sel.mode];
      const { targets } = this.sel;
      if (targets.length !== mode.n) return;
      if (p.picked && String(p.picked.targets) === String(targets)) { this.sel.targets = []; this._paint(); return; } // déjà retenu
      this._send({ type: 'pick', key: p.key, mode: mode.id, targets });
      if (p.live) this.sel.targets = [];
    }
  }

  _open(markup, opts) {
    const sheet = openSheet(markup, { ...opts, onClose: () => this.sheets.delete(sheet) });
    this.sheets.add(sheet);
    return sheet;
  }

  _closeSheets() { [...this.sheets].forEach((sheet) => sheet.close()); }

  /** La carte reçue : elle arrive de dos et se retourne toute seule. */
  _openCard() {
    const id = this.priv?.card;
    if (!id) return;
    const sheet = this._open(html`<div class="reveal"><div class="reveal-card" role="img" aria-label="Ta carte : ${ROLE_BY_ID[id].name}">${flipCard('reveal', id, 'full')}</div>
      <div class="reveal-facts" hidden><h2>Tu es : ${ROLE_BY_ID[id].name}</h2><p class="sheet-chips"><span class="tag team-${ROLE_BY_ID[id].team}">${TEAMS[ROLE_BY_ID[id].team].name}</span></p>${roleFacts(id)}</div></div>
      <div class="sheet-actions"><button class="btn primary" data-act="seen" disabled>C’est vu, je la repose</button></div>`, {
      onTap: (act) => {
        if (act !== 'seen') return;
        this._send({ type: 'ready', key: this.priv.readyKey });
        sheet.close();
      },
    });
    setTimeout(() => {
      sheet.el.querySelector('.pc').classList.add('up');
      sheet.el.querySelector('.reveal-facts').hidden = false;
      sheet.el.querySelector('[data-act="seen"]').disabled = false;
    }, 350);
  }

  _openRoles() {
    const { deck } = this.pub;
    this._open(html`<div class="sheet-top"><h2>Rôles en jeu</h2><button class="icon-btn" data-act="close" aria-label="Fermer">${ICON.close}</button></div>
      <p class="muted">Une carte par joueur, trois au milieu : certains de ces rôles dorment au centre de la table.</p>
      <ul class="picks">${Object.entries(deck).map(([id, n]) => html`<li class="pick on team-${ROLE_BY_ID[id].team}"><button class="pick-main" data-act="role" data-id="${id}"><span class="pick-art">${face('ingame', id)}</span><span class="pick-text"><b>${ROLE_BY_ID[id].name}${n > 1 ? ` ×${n}` : ''}</b><small>${ROLE_BY_ID[id].desc}</small></span></button></li>`)}</ul><p></p>`, {
      onTap: (act, btn) => { if (act === 'role') this._open(roleSheet(btn.dataset.id)); },
    });
  }
}

const ROLE_TEAM = { village: 'village', wolves: 'wolves', vampires: 'vampires', tanneur: 'solo', assassin: 'solo' };
const TEAM_LABEL = { village: 'Village', wolves: 'Loups-Garous', vampires: 'Vampires', tanneur: 'Tanneur', assassin: 'Assassin' };
