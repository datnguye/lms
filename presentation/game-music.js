/** Chạy Bằng Lái sound: an original 8-bit loop in E minor (square lead, pulse harmony, triangle bass, noise drums) and short effects, all synthesised with Web Audio and scheduled on the audio clock. */

const NOTE = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
const freq = (name) => {
  const [, pitch, octave] = /^([A-G]#?)(\d)$/.exec(name);
  return 440 * 2 ** ((NOTE[pitch] + 12 * (Number(octave) + 1) - 69) / 12);
};
const HOLD = -1;
const parse = (text) => text.trim().split(/\s+/).map((token) => (token === '.' ? 0 : token === '-' ? HOLD : freq(token)));

const LEAD = parse(`
  E5 . B4 E5 G5 . F#5 E5   G5 . E5 G5 C6 . B5 A5   F#5 . D5 F#5 A5 . G5 F#5   B4 D#5 F#5 B5 - A5 G5 F#5
  E5 G5 B5 E6 - D6 B5 G5   C6 - B5 A5 G5 - E5 G5   A5 - G5 F#5 E5 - D5 E5   F#5 - D#5 F#5 B5 - - -
  E5 E5 . E5 G5 . E5 D5   F#5 F#5 . F#5 A5 . F#5 E5   G5 G5 . G5 B5 . G5 F#5   F#5 - D#5 - B4 - - -
  E6 - D6 C6 B5 - A5 G5   A5 - G5 F#5 D5 - F#5 A5   B5 - G5 E5 B4 - E5 G5   F#5 - B4 D#5 F#5 - B5 -`);
const CHORD = { Em: ['E4', 'G4', 'B4'], C: ['C4', 'E4', 'G4'], D: ['D4', 'F#4', 'A4'], B: ['B3', 'D#4', 'F#4'], Am: ['A3', 'C4', 'E4'] };
const BARS = 'Em C D B Em C Am B C D Em B C D Em B'.split(' ');
const ROOT = { Em: 'E2', C: 'C2', D: 'D2', B: 'B1', Am: 'A1' };
const HARMONY = BARS.map((bar) => CHORD[bar].map(freq));
const BASS = BARS.map((bar) => freq(ROOT[bar]));
const ARPEGGIO = [0, 1, 2, 1, 0, 1, 2, 1];
const STEPS = LEAD.length;
const EFFECTS = {
  right: [['E5', 0.06], ['G5', 0.06], ['B5', 0.06], ['E6', 0.12]],
  wrong: [['A3', 0.12], ['F3', 0.12], ['D3', 0.24]],
  helmet: [['C3', 0.08], ['G2', 0.2]],
  level: [['C5', 0.07], ['E5', 0.07], ['G5', 0.07], ['C6', 0.07], ['E6', 0.2]],
  combo: [['G5', 0.05], ['B5', 0.05], ['D6', 0.05], ['G6', 0.14]],
  finish: [['E5', 0.1], ['G5', 0.1], ['B5', 0.1], ['E6', 0.16], ['B5', 0.08], ['E6', 0.4]],
  over: [['B4', 0.18], ['G4', 0.18], ['E4', 0.18], ['B3', 0.5]],
  warn: [['A5', 0.04], ['A4', 0.04], ['A5', 0.06]],
  bump: [['E2', 0.06], ['C2', 0.16]],
  pickup: [['B5', 0.04], ['E6', 0.04], ['B6', 0.1]],
  dodge: [['E5', 0.04], ['A5', 0.08]],
};
const LOW = new Set(['helmet', 'bump']);
const EFFECT_FREQS = Object.fromEntries(Object.entries(EFFECTS).map(([kind, notes]) => [kind, notes.map(([name, length]) => [freq(name), length])]));
const LOOK_AHEAD = 0.12;
const TAIL_MS = 200;
const MASTER = 0.15;

/** The tempo of a level: 150 bpm at level 1, 4 more each level, at most 190. */
const bpmOf = (level) => Math.min(190, 150 + 4 * (level - 1));

/**
 * Music and effects for one page. Nothing is created before `start()`, which must follow a learner's tap or key.
 * The context runs only while a run is live (from `start()` to `finale()` or `stop()`), not paused and not muted; pausing or muting suspends it, so the loop and its clock stand still.
 */
export function createGameMusic() {
  let ac = null;
  let music;
  let effects;
  let pulse;
  let noise;
  let drums;
  let timer = 0;
  let quiet = 0;
  let step = 0;
  let next = 0;
  let bpm = bpmOf(1);
  let paused = false;
  let muted = false;
  let live = false;

  const build = () => {
    ac = new AudioContext();
    const master = ac.createGain();
    master.gain.value = MASTER;
    master.connect(ac.destination);
    music = ac.createGain();
    effects = ac.createGain();
    music.connect(master);
    effects.connect(master);
    const harmonics = 32;
    const real = new Float32Array(harmonics);
    for (let n = 1; n < harmonics; n += 1) real[n] = (4 / (n * Math.PI)) * Math.sin(n * Math.PI * 0.25);
    pulse = ac.createPeriodicWave(real, new Float32Array(harmonics));
    noise = ac.createBuffer(1, ac.sampleRate / 2, ac.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    drums = Object.fromEntries([['snare', 'bandpass', 1800], ['hat', 'highpass', 7000]].map(([kind, type, cut]) => {
      const filter = ac.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = cut;
      filter.connect(music);
      return [kind, filter];
    }));
  };

  const voice = (bus, wave, hz, at, length, gain) => {
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    if (wave === 'pulse') osc.setPeriodicWave(pulse);
    else osc.type = wave;
    osc.frequency.setValueAtTime(hz, at);
    amp.gain.setValueAtTime(gain, at);
    amp.gain.linearRampToValueAtTime(0, at + length);
    osc.connect(amp).connect(bus);
    osc.start(at);
    osc.stop(at + length + 0.01);
    return osc;
  };

  const hit = (kind, at, length, gain) => {
    const source = ac.createBufferSource();
    const amp = ac.createGain();
    source.buffer = noise;
    amp.gain.setValueAtTime(gain, at);
    amp.gain.exponentialRampToValueAtTime(0.001, at + length);
    source.connect(amp).connect(drums[kind]);
    source.start(at);
    source.stop(at + length);
  };

  const kick = (at) => {
    const osc = voice(music, 'triangle', 150, at, 0.12, 0.5);
    osc.frequency.exponentialRampToValueAtTime(40, at + 0.12);
  };

  const play = (i, at, eighth) => {
    const bar = Math.floor(i / 8);
    const beat = i % 8;
    if (LEAD[i] > 0) {
      let length = 1;
      while (LEAD[(i + length) % STEPS] === HOLD) length += 1;
      voice(music, 'square', LEAD[i], at, length * eighth * 0.9, 0.11);
    }
    voice(music, 'pulse', HARMONY[bar][ARPEGGIO[beat]], at, eighth * 0.7, 0.045);
    voice(music, 'triangle', BASS[bar] * (beat % 2 ? 2 : 1), at, eighth * 0.85, 0.3);
    if (beat % 4 === 0) kick(at);
    else if (beat % 4 === 2) hit('snare', at, 0.12, 0.35);
    if (beat % 2) hit('hat', at, 0.04, 0.12);
  };

  const schedule = () => {
    const eighth = 30 / bpm;
    while (next < ac.currentTime + LOOK_AHEAD) {
      play(step, next, eighth);
      next += eighth;
      step = (step + 1) % STEPS;
    }
  };

  const sync = () => {
    if (!ac) return;
    clearTimeout(quiet);
    if (muted || paused || !live) ac.suspend();
    else ac.resume();
  };

  const silence = () => {
    clearInterval(timer);
    timer = 0;
  };

  const effect = (kind) => {
    if (!ac || muted || paused) return 0;
    let at = ac.currentTime + 0.01;
    for (const [hz, length] of EFFECT_FREQS[kind]) {
      voice(effects, LOW.has(kind) ? 'triangle' : 'square', hz, at, length, 0.14);
      at += length;
    }
    return at - ac.currentTime;
  };

  return {
    /** Bắt đầu chạy / Chạy lại: the loop from its first bar at level 1. */
    start(isMuted) {
      if (!ac) build();
      silence();
      paused = false;
      live = true;
      muted = isMuted;
      bpm = bpmOf(1);
      step = 0;
      next = ac.currentTime + 0.05;
      music.gain.setValueAtTime(1, ac.currentTime);
      timer = setInterval(schedule, 25);
      sync();
    },
    setLevel(level) { bpm = bpmOf(level); },
    pause() { paused = true; sync(); },
    resume() { paused = false; sync(); },
    mute(on) { muted = on; sync(); },
    /** `right`, `wrong`, `helmet`, `level`, `combo`, `finish`, `over`, or for the items on the road `warn` (one appears), `bump` (hit), `pickup` (can xăng), `dodge`; nothing while muted or paused. */
    effect(kind) { effect(kind); },
    /** The loop stops; effects still play. */
    end() {
      silence();
      if (ac) music.gain.setValueAtTime(0, ac.currentTime);
    },
    /** The run is over: the loop stops, the last effect (`finish`, `over` or any other) plays, then the context suspends until the next start. */
    finale(kind) {
      silence();
      live = false;
      if (!ac) return;
      music.gain.setValueAtTime(0, ac.currentTime);
      const seconds = effect(kind);
      clearTimeout(quiet);
      quiet = setTimeout(() => ac.suspend(), seconds * 1000 + TAIL_MS);
    },
    /** Leaving the page: everything stops. */
    stop() {
      silence();
      clearTimeout(quiet);
      paused = false;
      live = false;
      if (ac) ac.suspend();
    },
  };
}
