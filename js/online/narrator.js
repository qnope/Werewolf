// La voix du conteur sur chaque téléphone, et le petit carillon du salon.
// Aucun son n'accompagne jamais un événement privé : les micros sont ouverts, il trahirait un rôle.
import { Voice } from '../voice.js';
import { TEMPO } from './engine.js';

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
    if (this.unlocked) return;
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

  say(text, role = 'narrator', kind = 'all') { if (this.on) this.voice.say(text, { role, kind }); }

  hush() { this.voice.cancel(); }

  /** Deux notes de cloche quand un joueur arrive. */
  chime() {
    const ctx = this.audio;
    if (!this.on || !ctx || ctx.state !== 'running') return;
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
