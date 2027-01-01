// Lecteur du déroulé : enchaîne les répliques et les temps d'action, avec pause, retour et saut.
export class NightPlayer {
  constructor({ events, voice, waitSeconds, onChange, onDone }) {
    this.events = events;
    this.voice = voice;
    this.waitMs = waitSeconds * 1000;
    this.onChange = onChange || (() => {});
    this.onDone = onDone || (() => {});
    this.index = 0;
    this.paused = false;
    this.done = false;
    this.remaining = null; // ms restants du temps d'action en cours
    this._gen = 0;
  }

  get current() { return this.events[this.index] || null; }

  start() { this._loop(); }

  async _loop() {
    const gen = ++this._gen;
    while (this.index < this.events.length) {
      const ev = this.events[this.index];
      if (ev.type === 'wait' && this.remaining == null) this.remaining = this.waitMs;
      this.onChange();
      if (ev.type === 'say') {
        await this.voice.say(ev.text, ev);
        if (gen !== this._gen) return;
        await new Promise((r) => setTimeout(r, ev.gap ?? 500)); // respiration entre deux répliques
      } else await this._wait(gen);
      if (gen !== this._gen) return;
      this.remaining = null;
      this.index++;
    }
    this.done = true;
    this.onChange();
    this.onDone();
  }

  async _wait(gen) {
    let last = Date.now();
    while (this.remaining > 0) {
      await new Promise((r) => setTimeout(r, 100));
      if (gen !== this._gen) return;
      const now = Date.now();
      this.remaining -= now - last;
      last = now;
      this.onChange(true);
    }
  }

  _interrupt() {
    this._gen++;
    this.voice.cancel();
  }

  pause() {
    if (this.paused || this.done) return;
    this.paused = true;
    this._interrupt();
    this.onChange();
  }

  resume() {
    if (!this.paused || this.done) return;
    this.paused = false;
    this._loop();
  }

  toggle() { if (this.paused) this.resume(); else this.pause(); }

  jump(index) {
    if (this.done) return;
    this._interrupt();
    this.remaining = null;
    this.index = Math.max(0, index);
    if (this.index >= this.events.length) { this.done = true; this.onChange(); this.onDone(); return; }
    if (this.paused) this.onChange(); else this._loop();
  }

  /** Passe à la suite : réplique suivante ou fin du temps d'action. */
  next() { this.jump(this.index + 1); }

  /** Reprend le rôle en cours depuis son début, ou le rôle précédent si on y est déjà. */
  previous() {
    const stepStart = (i) => { let j = i; while (j > 0 && this.events[j - 1].step === this.events[i].step) j--; return j; };
    const first = stepStart(this.index);
    this.jump(first === this.index && first > 0 ? stepStart(first - 1) : first);
  }

  stop() {
    this.done = true;
    this._interrupt();
  }
}
