// Voix du maître du jeu : synthèse vocale du navigateur (Web Speech API) + intonations maison.
// Chaque rôle a son propre timbre (hauteur, débit, volume) et sa propre mélodie de phrase :
// l'appel du personnage, les inflexions au fil des virgules, la chute en fin de phrase, les silences.

export const PROFILES = {
  // pitch : hauteur de base (1 = neutre) · rate : débit · vol : volume
  // call : inflexion sur l'appel du rôle · lilt : ondulation entre les virgules
  // fall : chute en fin de phrase · pause : silence (ms) après une virgule
  narrator: { pitch: 1.0, rate: 0.92, vol: 1, call: 0.06, lilt: 0.06, fall: 0.12, pause: 260 },
  copycat: { pitch: 1.25, rate: 1.0, vol: 1, call: 0.25, lilt: 0.24, fall: 0.04, pause: 220 },
  vampire: { pitch: 0.62, rate: 0.82, vol: 1, call: -0.06, lilt: 0.05, fall: 0.14, pause: 420 },
  maitre: { pitch: 0.42, rate: 0.72, vol: 1, call: -0.04, lilt: 0.03, fall: 0.18, pause: 560 },
  comte: { pitch: 0.5, rate: 0.76, vol: 1, call: -0.08, lilt: 0.04, fall: 0.12, pause: 520 },
  renfield: { pitch: 1.12, rate: 1.06, vol: 0.95, call: 0.3, lilt: 0.3, fall: -0.08, pause: 180 },
  pestiferee: { pitch: 0.9, rate: 0.8, vol: 0.85, call: -0.05, lilt: 0.16, fall: 0.26, pause: 450 },
  cupidon: { pitch: 1.5, rate: 0.98, vol: 1, call: 0.2, lilt: 0.15, fall: -0.06, pause: 260 },
  comploteuse: { pitch: 1.15, rate: 0.86, vol: 0.7, call: -0.1, lilt: 0.1, fall: 0.08, pause: 380 },
  pretre: { pitch: 0.8, rate: 0.8, vol: 1, call: 0.04, lilt: 0.03, fall: 0.1, pause: 480 },
  assassin: { pitch: 0.7, rate: 0.78, vol: 0.6, call: -0.05, lilt: 0.02, fall: 0.2, pause: 500 },
  loupgarou: { pitch: 0.45, rate: 0.8, vol: 1, call: -0.1, lilt: 0.08, fall: 0.15, pause: 400 },
  loupalpha: { pitch: 0.3, rate: 0.78, vol: 1, call: -0.1, lilt: 0.05, fall: 0.1, pause: 440 },
  loupshaman: { pitch: 0.6, rate: 0.75, vol: 0.95, call: 0.15, lilt: 0.2, fall: 0.1, pause: 520 },
  francmacon: { pitch: 0.85, rate: 0.85, vol: 1, call: 0, lilt: 0.02, fall: 0.08, pause: 400 },
  chose: { pitch: 0.2, rate: 0.68, vol: 1, call: -0.05, lilt: 0.1, fall: 0.1, pause: 600 },
  voyante: { pitch: 1.3, rate: 0.8, vol: 0.95, call: 0.2, lilt: 0.18, fall: 0.02, pause: 480 },
  chasseurfantomes: { pitch: 0.95, rate: 1.0, vol: 1, call: 0.12, lilt: 0.12, fall: 0.1, pause: 260 },
  trappeur: { pitch: 0.7, rate: 0.9, vol: 1, call: 0, lilt: 0.05, fall: 0.14, pause: 320 },
  voleur: { pitch: 1.05, rate: 1.12, vol: 0.8, call: 0.1, lilt: 0.14, fall: 0.06, pause: 200 },
  sorciere: { pitch: 1.6, rate: 0.92, vol: 1, call: 0.25, lilt: 0.3, fall: -0.1, pause: 300 },
  diseuse: { pitch: 1.2, rate: 0.78, vol: 0.95, call: 0.22, lilt: 0.25, fall: 0.05, pause: 500 },
  gremlin: { pitch: 1.9, rate: 1.2, vol: 1, call: 0.1, lilt: 0.1, fall: -0.05, pause: 160 },
  insomniaque: { pitch: 0.95, rate: 0.74, vol: 0.85, call: -0.05, lilt: 0.05, fall: 0.3, pause: 550 },
  divinateur: { pitch: 0.75, rate: 0.8, vol: 1, call: 0.18, lilt: 0.2, fall: 0.08, pause: 480 },
  conservateur: { pitch: 0.9, rate: 0.82, vol: 0.95, call: 0.05, lilt: 0.04, fall: 0.1, pause: 380 },
};

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const round = (v) => Math.round(v * 100) / 100;

/** Découpe une réplique en groupes de souffle, sur la ponctuation. */
export function splitClauses(text, keepFirst = false) {
  const raw = (text.match(/[^,;:.!?…]+[,;:.!?…]*/g) || [text]).map((c) => c.trim()).filter(Boolean);
  const out = [];
  let carry = '';
  raw.forEach((c, i) => {
    const piece = carry ? `${carry} ${c}` : c;
    const numeric = /^\d+\s*[,;:.!?…]*$/.test(c);
    const isCall = keepFirst && i === 0;
    const endsSentence = /[.!?…]$/.test(c);
    // Un groupe trop court est rattaché au suivant, sauf l'appel du rôle et les décomptes.
    if (piece.length < 14 && !numeric && !isCall && !endsSentence && i < raw.length - 1) carry = piece;
    else { out.push(piece); carry = ''; }
  });
  if (carry) out.push(carry);
  return out;
}

/**
 * Traduit une réplique en segments prêts à être prononcés.
 * kind : 'wake' (appel d'un rôle), 'sleep' (on referme les yeux), 'all' ou 'body'.
 * opts : { character: bool (intonations par rôle), speed: multiplicateur de débit }
 */
export function intonate(text, kind = 'body', profileId = 'narrator', opts = {}) {
  const character = opts.character !== false;
  const speed = opts.speed || 1;
  const p = (character && PROFILES[profileId]) || PROFILES.narrator;
  const clauses = splitClauses(text, kind === 'wake');
  let inSentence = 0;
  return clauses.map((clause, i) => {
    const endsSentence = /[.!?…]$/.test(clause);
    const isCall = kind === 'wake' && i === 0 && clauses.length > 1;
    let pitch = p.pitch;
    let rate = p.rate;
    let volume = p.vol;
    if (isCall) { pitch += p.call; rate *= 0.88; } else if (endsSentence) pitch -= p.fall;
    else pitch += p.lilt * (inSentence % 2 === 0 ? 1 : -0.5);
    if (kind === 'sleep') { pitch -= 0.06; rate *= 0.9; volume *= 0.8; }
    if (/^\d+\s*[,!]*$/.test(clause.replace(/\s/g, ''))) { rate *= 0.9; pitch += 0.05 * i; }
    inSentence = endsSentence ? 0 : inSentence + 1;
    const last = i === clauses.length - 1;
    return {
      text: clause,
      pitch: round(clamp(pitch, 0.1, 2)),
      rate: round(clamp(rate * speed, 0.5, 1.8)),
      volume: round(clamp(volume, 0.1, 1)),
      pause: last ? 0 : Math.round((isCall ? p.pause * 1.3 : endsSentence ? p.pause * 1.6 : p.pause) / speed),
    };
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export class Voice {
  constructor() {
    this.synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
    this.supported = !!this.synth && typeof window.SpeechSynthesisUtterance === 'function';
    this.voiceURI = '';
    this.character = true;
    this.speed = 1;
    this._run = 0;
    this._current = null; // garde une référence : certains navigateurs oublient sinon l'événement de fin
    if (this.supported) this.synth.getVoices();
  }

  /** Voix françaises d'abord, les autres ensuite. */
  voices() {
    if (!this.supported) return [];
    const all = this.synth.getVoices();
    const fr = all.filter((v) => /^fr/i.test(v.lang));
    const score = (v) => (/fr[-_]FR/i.test(v.lang) ? 0 : 1) + (v.localService ? 0 : 0.5);
    return (fr.length ? fr : all).slice().sort((a, b) => score(a) - score(b) || a.name.localeCompare(b.name));
  }

  onVoicesChanged(cb) {
    if (this.supported && 'onvoiceschanged' in this.synth) this.synth.addEventListener('voiceschanged', cb);
  }

  _voice() {
    const list = this.voices();
    return list.find((v) => v.voiceURI === this.voiceURI) || list[0] || null;
  }

  /** Coupe la parole. Retourne vrai s'il y avait quelque chose à couper. */
  _hush() {
    if (!this.supported || !(this.synth.speaking || this.synth.pending)) return false;
    this.synth.cancel();
    this._lastCancel = Date.now();
    return true;
  }

  cancel() {
    this._run++;
    this._hush();
  }

  _speak(seg) {
    return new Promise((resolve) => {
      const u = new SpeechSynthesisUtterance(seg.text);
      const v = this._voice();
      if (v) u.voice = v;
      u.lang = v?.lang || 'fr-FR';
      u.pitch = seg.pitch;
      u.rate = seg.rate;
      u.volume = seg.volume;
      let done = false;
      const end = () => { if (!done) { done = true; clearTimeout(guard); this._current = null; resolve(); } };
      // Filet de sécurité : certains moteurs n'émettent jamais « end ».
      const guard = setTimeout(end, 4000 + (seg.text.length * 130) / seg.rate);
      u.onend = end;
      u.onerror = end;
      this._current = u;
      this.synth.speak(u);
    });
  }

  /** Prononce une réplique. Résout 'done', ou 'cancelled' si cancel() a été appelé entre-temps. */
  async say(text, { role = 'narrator', kind = 'body' } = {}) {
    const run = ++this._run;
    const segments = intonate(text, kind, role, { character: this.character, speed: this.speed });
    if (!this.supported) {
      // Sans synthèse vocale : on laisse le temps de lire la réplique à l'écran.
      await sleep(1200 + text.length * 70);
      return run === this._run ? 'done' : 'cancelled';
    }
    this._hush();
    // Certains navigateurs avalent une phrase lancée juste après une coupure : on leur laisse un instant.
    // Sans coupure, on parle tout de suite, ce qui garde le premier appel dans le geste de l'utilisateur (iOS).
    const since = Date.now() - (this._lastCancel || 0);
    if (since < 150) await sleep(150 - since);
    for (const seg of segments) {
      if (run !== this._run) return 'cancelled';
      await this._speak(seg);
      if (run !== this._run) return 'cancelled';
      if (seg.pause) await sleep(seg.pause);
    }
    return run === this._run ? 'done' : 'cancelled';
  }
}
