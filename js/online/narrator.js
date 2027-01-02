// La voix du conteur sur chaque téléphone, et le petit carillon du salon.
// Aucun son n'accompagne jamais un événement privé : les micros sont ouverts, il trahirait un rôle.
import { Voice } from '../voice.js';
import { TEMPO } from './engine.js';

/** iPhone et iPad, quel que soit le navigateur : tous y reposent sur Safari. Un iPad se présente comme un Mac. */
export const onIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export const RESTING = 'Sur cet appareil, la voix du conteur couperait ton micro : elle se tait pendant le vocal. Son texte reste à l’écran.';

export class Narrator {
  constructor({ voiceURI = '', character = true, on = true }) {
    this.voice = new Voice();
    this.voice.voiceURI = voiceURI;
    this.voice.character = character;
    this.voice.speed = TEMPO; // le même débit que l'horloge commune
    this.on = on;
  }

  /** À appeler pendant un appui : les navigateurs mobiles n'autorisent le son qu'à cette condition. */
  unlock() {
    if (this.unlocked || this.resting) return;
    this.unlocked = true;
    try {
      if (this.voice.supported) {
        const hush = new SpeechSynthesisUtterance(' ');
        hush.volume = 0;
        window.speechSynthesis.speak(hush);
      }
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (Audio) { this.audio = new Audio(); this.audio.resume?.(); }
    } catch { /* pas de son : tout est aussi écrit à l'écran */ }
  }

  toggle() {
    this.on = !this.on;
    if (!this.on) this.voice.cancel();
    return this.on;
  }

  /**
   * Fait taire le conteur pendant le vocal, là où la synthèse vocale coupe le micro pour de bon et met en pause la voix des
   * autres : c'est le cas sur iPhone (https://bugs.webkit.org/show_bug.cgi?id=218815). Son texte reste à l'écran.
   */
  rest(on) {
    if (this.resting === on) return;
    this.resting = on;
    if (!on) return;
    this.close();
    this.audio = null;
    this.unlocked = false; // à refaire au premier appui après le vocal
  }

  /** Il parle en ce moment même. */
  get speaking() { return !!this.voice.synth?.speaking; }

  get speaks() { return this.on && !this.resting; }

  say(text, role = 'narrator', kind = 'all') { if (this.speaks) this.voice.say(text, { role, kind }); }

  hush() { this.voice.cancel(); }

  /** Deux notes de cloche quand un joueur arrive. */
  chime() {
    const ctx = this.audio;
    if (!this.speaks || !ctx || ctx.state !== 'running') return;
    [[784, 0], [1175, 0.16]].forEach(([freq, delay]) => {
      const at = ctx.currentTime + delay;
      const tone = ctx.createOscillator();
      const gain = ctx.createGain();
      tone.type = 'sine';
      tone.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.22, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.9);
      tone.connect(gain).connect(ctx.destination);
      tone.start(at);
      tone.stop(at + 1);
    });
  }

  close() {
    this.hush();
    this.audio?.close?.().catch(() => {});
  }
}
