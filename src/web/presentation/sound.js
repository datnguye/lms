import { SIREN_SECONDS } from '../business/drive.js';
import { createVoiceQueue } from '../business/voice-queue.js';

const PLAY_REFUSED = ['NotAllowedError', 'NotSupportedError', 'AbortError'];

function playFile(clip, done, rate) {
  const audio = new Audio(clip.url);
  audio.playbackRate = rate;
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
export function createSound({ rate }) {
  let context = null;
  let muted = false;
  const live = new Set();
  const queue = createVoiceQueue((clip, done) => playFile(clip, done, rate()));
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
    siren: (t, seconds) => {
      const osc = tone(700, t, seconds, 0.12, 'sawtooth');
      for (let i = 0; i < seconds * 2; i += 1) {
        osc.frequency.linearRampToValueAtTime(1300, t + i * 0.5 + 0.25);
        osc.frequency.linearRampToValueAtTime(700, t + i * 0.5 + 0.5);
      }
    },
  };
  const unlock = () => {
    context ??= new AudioContext();
    if (context.state === 'suspended') context.resume();
  };
  const stop = () => {
    queue.clear();
    live.forEach((osc) => osc.stop());
    live.clear();
  };
  return {
    /** Queue a voice line; `next-*` cuts in. */
    say(clip) { if (!muted) queue.say(clip); },
    /** `chime`, `tut` or `siren` (`seconds` of it: the rest of a siren cut by a pause). */
    play(kind, seconds = SIREN_SECONDS) {
      if (muted) return;
      unlock();
      TONES[kind](context.currentTime, seconds);
    },
    /** Create or resume the AudioContext inside a click or key press, so browsers that need a gesture (iOS) let it sound. */
    unlock,
    stop,
    mute(on) {
      muted = on;
      if (on) stop();
    },
    muted: () => muted,
    busy: queue.busy,
  };
}
