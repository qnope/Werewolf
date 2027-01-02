// Le salon : le code à partager, les joueurs qui arrivent, et le paquet que le créateur tire d'un scénario ou compose carte par carte.
import { ROLES, ROLE_BY_ID, TEAMS, WOLF_IDS, VAMPIRE_IDS } from '../data.js';
import { totalCards, MIN_PLAYERS, MAX_PLAYERS } from '../sequence.js';
import { SCENARIO_BY_ID, rangeOf, scenarioChoice } from '../scenarios.js';
import { html, raw, put, plural, list, openSheet, toast, ICON } from './dom.js';
import { face, roleSheet } from './deckview.js';
import { cardsMissing, nightMs, LIMITS } from './engine.js';
import { villager } from './villagers.js';

const TEAM_ORDER = ['village', 'wolves', 'vampires', 'solo'];

/** Remarques utiles sur un paquet, sans rien empêcher. Celui d'un scénario n'appelle aucune critique. */
export function advice(deck, scenario) {
  const notes = [];
  const any = (ids) => ids.some((id) => deck[id]);
  if (!scenario && totalCards(deck)) {
    if (!any([...WOLF_IDS, ...VAMPIRE_IDS])) notes.push('Aucun Loup-Garou ni Vampire pour l’instant : il n’y aurait personne à démasquer.');
    if (deck.renfield && !any(VAMPIRE_IDS)) notes.push('Renfield n’a d’intérêt qu’avec des Vampires.');
    if (deck.francmacon === 1) notes.push('Les Francs-maçons se jouent par deux.');
  }
  if (deck.loupalpha) notes.push('Loup alpha : une carte Loup-Garou de plus sera posée au milieu, elle ne compte pas dans le paquet.');
  return notes;
}

export class Lobby {
  /** ctx : { root, code, me, narrator, onSound, getHost, share, menu } */
  constructor(ctx) {
    Object.assign(this, ctx);
    this.arrived = [];
    this.root.className = 'app view-online view-lobby';
    this.root.innerHTML = String(html`
      <header class="online-top"><button class="icon-btn" data-act="menu" aria-label="Quitter ou options">${ICON.close}</button><p class="phase">Le salon</p><span></span></header>
      <section class="invite"><p>Code de la partie</p><p class="code" aria-label="Code : ${[...this.code].join(' ')}">${this.code}</p>
        <button class="btn ghost" data-act="share">${ICON.share} Inviter des joueurs</button></section>
      <section class="panel"><div class="row"><h2>Autour de la table</h2><output class="tally" data-at="count"></output></div><ul class="guests" data-at="guests"></ul><div class="bots" data-at="bots"></div><button class="mic" data-at="mic" hidden></button><button class="chat-bar" data-at="chat" hidden></button></section>
      <section class="panel" data-at="deck"></section>
      <section class="panel"><label class="switch"><input type="checkbox" data-voice ${this.narrator.on ? raw('checked') : ''}><span>Faire parler ce téléphone<small>La voix du conteur accompagne le texte. Au vocal ou pendant un appel, mets des écouteurs : sinon, les autres l’entendront aussi par ton micro.</small></span></label></section>
      <section class="panel settings" data-at="settings" hidden>
        <h2>Réglages</h2>
        ${[['act', 'Temps pour agir la nuit', 's'], ['talk', 'Discussion avant le vote', 'min']].map(([k, label, unit]) => html`
          <label class="field"><span>${label} <b data-value="${k}" data-unit="${unit}"></b></span><input type="range" data-set="${k}" min="${LIMITS[k][0]}" max="${LIMITS[k][1]}" step="1"></label>`)}
        <p class="muted" data-at="night"></p>
      </section>
      <footer class="bar" data-at="bar"></footer>`);
    this.at = Object.fromEntries([...this.root.querySelectorAll('[data-at]')].map((el) => [el.dataset.at, el]));
    this.root.onclick = (e) => {
      const btn = e.target.closest('[data-act]');
      if (btn) this._tap(btn.dataset.act, btn);
    };
    this.root.oninput = (e) => {
      const { set, voice } = e.target.dataset;
      if (set) { this.getHost()?.set(set, e.target.value); this._settings(); }
      if (voice != null) { this.narrator.on = e.target.checked; this.onSound(this.narrator.on); }
    };
  }

  destroy() {
    this.picker?.close();
    this.chooser?.close();
    this.root.onclick = null;
    this.root.oninput = null;
  }

  _tap(act, btn) {
    const host = this.getHost();
    const { id } = btn.dataset;
    if (act === 'menu') this.menu();
    else if (act === 'share') this.share();
    else if (act === 'role') openSheet(roleSheet(id));
    else if (!host) return;
    else if (act === 'pick') this._openPicker();
    else if (act === 'scenarios') this._openScenarios();
    else if (act === 'redraw') host.play(host.room.scenario);
    else if (act === 'less') host.card(id, -1);
    else if (act === 'bot') host.addBot();
    else if (act === 'kick') this._kick(id);
    else if (act === 'launch') { btn.disabled = true; host.launch().catch((e) => { btn.disabled = false; toast(html`${e.message}`); }); }
  }

  _kick(id) {
    const player = this.pub.players.find((p) => p.id === id);
    if (!player) return;
    if (player.bot) { this.getHost().kick(id); return; }
    const sheet = openSheet(html`<h2>Retirer ${player.name} de la table ?</h2><p class="muted">Cette personne pourra revenir avec le code.</p>
      <div class="sheet-actions"><button class="btn ghost" data-act="close">Annuler</button><button class="btn no" data-act="yes">Retirer</button></div>`, {
      onTap: () => { this.getHost()?.kick(id).catch((e) => toast(html`${e.message}`)); sheet.close(); },
    });
  }

  /** Un joueur vient d'arriver : le créateur est prévenu et choisit une carte de plus, sauf si un scénario s'en charge. */
  arrival(player) {
    const host = this.getHost();
    if (host.missing > 0 && !host.scenario) { this.arrived.push(player.name); this._openPicker(); } else toast(html`${ICON.bell}<span><b>${player.name}</b> a rejoint la table${player.instead ? `, à la place de ${player.instead}` : ''}.</span>`);
  }

  /** Les scénarios du livret, d'abord pour le nombre de joueurs déjà là. */
  _openScenarios() {
    let count = Math.min(MAX_PLAYERS, Math.max(MIN_PLAYERS, this.pub.players.length));
    const view = () => html`<div class="sheet-top"><h2>Choisir un scénario</h2><button class="icon-btn" data-act="close" aria-label="Fermer la liste">${ICON.close}</button></div>${raw(scenarioChoice(count, this.pub.scenario))}`;
    this.chooser = openSheet(view(), {
      onTap: (act, btn) => {
        if (act === 'scenario') { this.getHost()?.play(btn.dataset.id); this.chooser.close(); return; }
        count = Number(btn.dataset.n);
        this.chooser.put(view());
        this.chooser.el.querySelector('.counts [aria-pressed="true"]').focus();
      },
      onClose: () => { this.chooser = null; },
    });
  }

  _openPicker() {
    if (!this.picker) {
      this.picker = openSheet(this._pickerView(), {
        className: 'picker',
        onTap: (act, btn) => {
          const host = this.getHost();
          if (act === 'add' && host?.missing > 0) host.card(btn.dataset.id, 1);
          else if (act === 'drop') host?.card(btn.dataset.id, -1);
        },
        onClose: () => { this.picker = null; this.arrived = []; clearTimeout(this.closing); },
      });
    }
    this._paintPicker();
  }

  _pickerView() {
    return html`<header class="picker-top"></header><div class="picker-list"></div><footer class="sheet-actions"><button class="btn primary" data-act="close"></button></footer>`;
  }

  _paintPicker() {
    const host = this.getHost();
    if (!this.picker || !host) return;
    const { el } = this.picker;
    const left = host.missing;
    const { deck } = host.room;
    put(el.querySelector('.picker-top'), html`
      ${this.arrived.length ? html`<p class="news">${ICON.bell}<span><b>${list(this.arrived)}</b> ${this.arrived.length > 1 ? 'ont' : 'a'} rejoint la table&nbsp;!</span></p>` : ''}
      <h2>${left > 0 ? `Choisis ${left > 1 ? `${left} cartes` : 'une carte'} à ajouter au paquet` : left < 0 ? `Retire ${plural(-left, 'carte')} du paquet` : 'Le paquet est complet'}</h2>
      <p class="muted">Les cartes seront mélangées, puis distribuées au hasard.</p>`);
    put(el.querySelector('.picker-list'), html`${TEAM_ORDER.map((t) => html`<h3 class="team-title team-${t}"><span>${TEAMS[t].short}</span></h3>
      <ul class="picks">${ROLES.filter((r) => r.team === t).map((r) => {
        const n = deck[r.id] || 0;
        return html`<li class="pick team-${t} ${n ? 'on' : ''}"><button class="pick-main" data-act="add" data-id="${r.id}" ${n >= r.max || left <= 0 ? raw('disabled') : ''}>
          <span class="pick-art">${face('pick', r.id)}</span><span class="pick-text"><b>${r.name}</b><small>${r.desc}</small></span></button>
          ${n ? html`<button class="pick-count" data-act="drop" data-id="${r.id}" aria-label="Retirer ${r.name}">${n > 1 ? `×${n}` : ICON.check}</button>` : ''}</li>`;
      })}</ul>`)}`);
    put(el.querySelector('footer .btn'), left > 0 ? 'Plus tard' : 'C’est bon');
    if (left === 0 && this.before > 0) this.closing = setTimeout(() => this.picker?.close(), 900); // la dernière carte vient d'être choisie
    else if (left) clearTimeout(this.closing);
    this.before = left;
  }

  _settings() {
    const host = this.getHost();
    const box = this.at.settings;
    box.hidden = !host;
    if (!host) return;
    for (const k of ['act', 'talk']) {
      const input = box.querySelector(`[data-set="${k}"]`);
      if (document.activeElement !== input) input.value = host.room.settings[k];
      const out = box.querySelector(`[data-value="${k}"]`);
      out.textContent = `${host.room.settings[k]} ${out.dataset.unit}`;
    }
    const { deck, settings } = host.room;
    this.at.night.hidden = !totalCards(deck);
    this.at.night.textContent = `Avec ce paquet, la nuit durera environ ${Math.max(1, Math.round(nightMs(deck, settings.act) / 60000))} min.`;
  }

  /** Le paquet : le scénario qu'il suit, ses cartes et, chez le créateur, de quoi le changer. left : les cartes qui manquent, ou en trop si c'est négatif. */
  _deck({ deck, players, scenario: id }, left) {
    const host = this.getHost();
    const scenario = SCENARIO_BY_ID[id];
    const total = totalCards(deck);
    // Un scénario a toujours le bon nombre de cartes : si le compte n'y est pas, ce sont des joueurs qui manquent, ou qui sont de trop.
    const gap = !left ? 'Paquet complet' : scenario ? (left < 0 ? `Encore ${plural(-left, 'joueur')}` : `${plural(left, 'joueur')} de trop`)
      : left > 0 ? `Encore ${plural(left, 'carte')} à choisir` : `${plural(-left, 'carte')} en trop`;
    const source = scenario ? html`<p>Scénario : <b>${scenario.name}</b></p><p class="muted">${scenario.level} · ${rangeOf(scenario)}. Le paquet suit le nombre de joueurs : ${total} cartes pour ${total - 3}, dont trois au milieu de la table.</p>`
      : html`<p class="muted">${total} sur ${players.length + 3} : une carte par joueur, et trois au milieu de la table.</p>`;
    return html`<div class="row"><h2>Le paquet</h2><span class="state ${left ? '' : 'ok'}">${gap}</span></div>${source}
      ${total ? html`<ul class="deck">${Object.entries(deck).map(([id, n]) => html`<li><button class="deck-card" data-act="role" data-id="${id}" aria-label="${ROLE_BY_ID[id].name}">${face('deck', id)}${n > 1 ? html`<b class="times">×${n}</b>` : ''}</button>
        ${host && !scenario ? html`<button class="icon-btn small" data-act="less" data-id="${id}" aria-label="Retirer une carte ${ROLE_BY_ID[id].name}">−</button>` : ''}</li>`)}</ul>` : ''}
      ${host ? html`${total ? '' : html`<p>Choisis un scénario du livret : ses cartes suivront le nombre de joueurs. Ou compose ton paquet : d’abord ${plural(left, 'carte')}, une par joueur et trois pour le milieu, puis une de plus à chaque arrivée.</p>`}
        <button class="btn line ${total ? 'ghost' : 'primary'}" data-act="scenarios">${ICON.book} ${scenario ? 'Changer de scénario' : 'Choisir un scénario'}</button>
        ${scenario?.random ? html`<button class="btn line ghost" data-act="redraw">${ICON.cards} Nouveau tirage</button>` : ''}
        <button class="btn line ${total && left > 0 && !scenario ? 'primary' : 'ghost'}" data-act="pick">${ICON.plus} ${left > 0 && !scenario ? 'Choisir les cartes' : 'Changer les cartes'}</button>
        ${advice(deck, scenario).map((t) => html`<p class="notice">${t}</p>`)}` : ''}`;
  }

  update({ pub, online }) {
    this.pub = pub;
    const host = this.getHost();
    const { players, deck } = pub;
    const scenario = SCENARIO_BY_ID[pub.scenario];
    const least = scenario?.min ?? MIN_PLAYERS;
    const left = cardsMissing(players.length, deck);
    put(this.at.count, html`${players.length}`);
    put(this.at.guests, html`${players.map((p, i) => html`<li class="${online[p.id] ? '' : 'away'}"><span class="bust">${raw(villager(i, online[p.id] ? 'open' : 'closed'))}</span>
      <span class="guest-name">${p.name}${p.id === this.me ? html` <small>toi</small>` : ''}${p.id === pub.host ? html` <small>crée la partie</small>` : ''}${p.bot ? html` <small class="bot-tag">${ICON.bot} joueur simulé</small>` : ''}${online[p.id] ? '' : html` <small>hors ligne</small>`}</span><span class="ear" data-mic="${p.id}" role="img" hidden></span>
      ${host && p.id !== this.me ? html`<button class="icon-btn small" data-act="kick" data-id="${p.id}" aria-label="Retirer ${p.name}">${ICON.close}</button>` : ''}</li>`)}
      ${players.length < least ? html`<li class="empty">${plural(least - players.length, 'joueur')} de plus pour commencer</li>` : ''}`);
    put(this.at.bots, html`${host && players.length < MAX_PLAYERS ? html`<button class="btn line ghost" data-act="bot">${ICON.plus} Ajouter un joueur simulé</button>` : ''}
      ${host || players.some((p) => p.bot) ? html`<p class="muted">Les joueurs simulés jouent leur rôle, bluffent dans le chat et votent. Ils comprennent les phrases toutes prêtes du chat, mais ni vos paroles, ni vos autres messages.</p>` : ''}`);

    put(this.at.deck, this._deck(pub, left));
    this._settings();

    if (host) {
      const gone = players.filter((p) => !online[p.id]).map((p) => p.name);
      const ready = gone.length ? `Hors ligne en ce moment : ${list(gone)}` : `${players.length} joueurs, tout est prêt`;
      put(this.at.bar, html`<button class="btn primary" data-act="launch" ${host.blocker ? raw('disabled') : ''}><span>Distribuer les cartes</span><small>${host.blocker || ready}</small></button>`);
    } else {
      put(this.at.bar, html`<p class="waiting-line">${!online[pub.host] ? 'Le créateur de la partie est déconnecté…' : players.length >= MAX_PLAYERS || !left ? 'Tout est prêt : le créateur va distribuer les cartes.'
        : scenario && left < 0 ? `On attend encore ${plural(-left, 'joueur')}…` : 'Le créateur compose le paquet…'}</p>`);
    }
    this._paintPicker();
  }
}
