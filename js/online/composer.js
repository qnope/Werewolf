// Les phrases toutes prêtes, à l'écran : on choisit ce qu'on veut dire, puis on touche les mots dorés pour remplir ou changer les trous.
// Ce sont les seules que comprennent les joueurs simulés (voir phrases.js).
import { html, raw, put, ICON } from './dom.js';
import { change, kinds, parts, read } from './phrases.js';

export class Composer {
  /** say(phrase, texte) : pour l'envoyer ; onChange() : il faut redessiner. */
  constructor({ say, onChange }) {
    Object.assign(this, { say, onChange });
    this.forget();
  }

  forget() {
    this.phrase = null; // celle qu'on est en train d'écrire
    this.said = {}; // la dernière envoyée de chaque sorte : on repart d'elle
  }

  /** Chaque feuille de chat prête sa place. */
  mount(el) {
    this.el = el;
    el.onchange = ({ target }) => {
      const hole = this._hole(target.dataset.at);
      this._edit(hole.at, hole.options[target.value][0]);
      if (matchMedia('(pointer: fine)').matches) el.querySelector(`[data-at="${hole.at}"]`)?.focus(); // au clavier, on reste où l'on était
    };
  }

  /** me : mon siège ; phrases : celles que le créateur a déjà remplies, ou rien s'il n'y a personne pour les comprendre. */
  update({ pub, me, phrases }) {
    if (this.round !== pub.round) { this.round = pub.round; this.forget(); }
    this.open = !!phrases && me >= 0 && pub.phase === 'day';
    if (!this.open) this.phrase = null;
    Object.assign(this, { pub, me, phrases });
  }

  /** Retourne vrai si quelque chose a changé à l'écran. */
  paint() {
    this.el.hidden = !this.open;
    return put(this.el, !this.open ? '' : this.phrase ? this._sentence() : this._choices());
  }

  tap(act, { dataset: { k, value } }) {
    if (act === 'say') this.phrase = this.said[k] || this.phrases[k] || { k };
    else if (act === 'back') this.phrase = null;
    else if (act === 'toggle') {
      const { at, options, value: chosen } = this._hole();
      const [name] = options[value];
      this._edit(at, chosen.includes(name) ? chosen.filter((o) => o !== name) : [...chosen, name]);
      return;
    } else if (act === 'tell') {
      const { phrase } = this;
      const { text } = read(phrase, this.pub, this.me);
      this.said[phrase.k] = phrase;
      this.phrase = null;
      this.say(phrase, text);
    }
    this.onChange();
  }

  /** Un trou de la phrase, ou celui où l'on coche plusieurs noms. */
  _hole(at) { return parts(this.phrase, this.pub, this.me).find((bit) => (at == null ? bit.many : String(bit.at) === at)); }

  _edit(at, value) {
    this.phrase = change(this.phrase, at, value, this.pub, this.me);
    this.onChange();
  }

  _choices() {
    return html`<p class="muted">Les joueurs simulés comprennent :</p>
      <div class="chips">${kinds(this.pub, this.me).map(([k, label]) => html`<button class="chip ${k === 'carte' && !this.said.carte ? 'first' : ''}" data-act="say" data-k="${k}">${label}</button>`)}</div>`;
  }

  _sentence() {
    const { phrase, phrases, pub, me } = this;
    const bits = parts(phrase, pub, me);
    const many = bits.find((bit) => bit.many);
    const holes = bits.some((bit) => bit.options);
    const real = phrase.k === 'carte' && phrase.role && JSON.stringify(phrase) === JSON.stringify(phrases.carte);
    return html`<p class="says-line">${bits.map((bit) => this._bit(bit))}</p>
      ${many ? html`<div class="chips">${many.options.map(([value, name], i) => html`<button class="chip" data-act="toggle" data-value="${i}" aria-pressed="${many.value.includes(value)}">${name}</button>`)}</div>` : ''}
      ${holes ? html`<p class="muted">${real ? 'C’est ta vraie nuit. Touche un mot doré pour mentir.' : 'Touche un mot doré pour le changer.'}</p>` : ''}
      <div class="says-actions"><button class="btn ghost" data-act="back" aria-label="Choisir une autre phrase">${ICON.back}</button>
        <button class="btn primary" data-act="tell" ${read(phrase, pub, me) ? '' : raw('disabled')}>Le dire à la table</button></div>`;
  }

  _bit(bit) {
    if (!bit.options || bit.options.length < 2) return bit.text ?? bit;
    const label = html`<span>${bit.text || bit.ask}</span>`;
    const kind = bit.text ? 'hole' : 'hole empty';
    if (bit.many) return html`<span class="${kind}">${label}</span>`;
    return html`<label class="${kind}">${label}<select data-at="${bit.at}" aria-label="${bit.what}">${bit.text ? '' : raw('<option selected disabled hidden></option>')}${bit.options.map(([value, name], i) => html`<option value="${i}" ${value === bit.value ? raw('selected') : ''}>${name}</option>`)}</select></label>`;
  }
}
