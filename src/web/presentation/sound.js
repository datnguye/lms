import { createVoiceQueue } from '../business/voice-queue.js';

const SIREN_SECONDS = 5;
const VOICE_RATE = 1.1;
const PLAY_REFUSED = ['NotAllowedError', 'NotSupportedError', 'AbortError'];

function playFile(clip, done) {
  const audio = new Audio(clip.url);
  audio.playbackRate = VOICE_RATE;
  audio.onended = done;
  audio.onerror = done;
  audio.play().catch((error) => {
    if (!PLAY_REFUSED.includes(error.name)) throw error;
    done();
  });
  return () => audio.pause();
}

/**
 * Âm thanh máy chấm: recorded voice lines (`{ id, text, url }` from `services.sim.voice`) through the voice queue at `rate()`,
 * and chime, tút and siren from Web Audio. A file that is missing or fails is skipped: that line is text only.
 */
export function createSound() {
  let context = null;
  const live = new Set();
  const queue = createVoiceQueue(playFile);
  const tone = (freq, at, length, gain = 0.16, type = 'sine') => {
    const osc = context.createOscillator();
    const amp = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    amp.gain.setValueAtTime(gain, at);
    amp.gain.setValueAtTime(0, at + length);
    osc.connect(amp).connect(context.destination);
    osc.start(at);
    osc.stop(at + length + 0.02);
    live.add(osc);
    osc.onended = () => live.delete(osc);
    return osc;
  };
  const TONES = {
    tut: (t) => tone(1000, t, 0.25),
    chime: (t) => { tone(880, t, 0.3); tone(660, t + 0.32, 0.45); },
    siren: (t) => {
      const osc = tone(700, t, SIREN_SECONDS, 0.12, 'sawtooth');
      for (let i = 0; i < SIREN_SECONDS * 2; i += 1) {
        osc.frequency.linearRampToValueAtTime(1300, t + i * 0.5 + 0.25);
        osc.frequency.linearRampToValueAtTime(700, t + i * 0.5 + 0.5);
      }
    },
  };
  const stop = () => {
    queue.clear();
    live.forEach((osc) => osc.stop());
    live.clear();
  };
  return {
    /** Queue a voice line; `next-*` cuts in. */
    say(clip) { queue.say(clip); },
    /** `chime`, `tut` or `siren` (5 s). */
    play(kind) {
      context ??= new AudioContext();
      if (context.state === 'suspended') context.resume();
      TONES[kind](context.currentTime);
    },
    stop,
  };
}
