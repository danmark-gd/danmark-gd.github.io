// 8-bit sound for the whole site (16.12.2026, the owner: "8-bit music in the background that can be switched on and off,
// and 8-bit sounds for lots of things"). Everything is synthesized here with Web Audio: square, triangle and noise
// voices, as an old game console has. The tunes are our own. Music is off until the visitor switches it on (browsers
// allow sound only after a click anyway); sounds are on, quiet, and can be switched off. Both choices are remembered.
import { store } from './core.js';

let ac = null, master = null, musicBus = null, sfxBus = null, noiseBuf = null;
const state = { music: store.get('music', false), sound: store.get('sound', true), volume: store.get('volume', 0.6) };
const subs = new Set();

function ctx() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return ac; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ac = new AC();
  master = ac.createGain(); master.gain.value = state.volume; master.connect(ac.destination);
  musicBus = ac.createGain(); musicBus.gain.value = 0.22; musicBus.connect(master);
  sfxBus = ac.createGain(); sfxBus.gain.value = 0.35; sfxBus.connect(master);
  noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ac;
}
const pulseWaves = {};
function pulse(duty) {
  // a pulse wave of the given duty (12.5 %, 25 %, 50 %), as the old consoles' square channels
  if (pulseWaves[duty]) return pulseWaves[duty];
  const n = 64, re = new Float32Array(n), im = new Float32Array(n);
  for (let k = 1; k < n; k++) im[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
  return (pulseWaves[duty] = ac.createPeriodicWave(re, im));
}
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** 'C#5' -> MIDI number. */
function midi(n) {
  const m = /^([A-G])(#|b)?(-?\d)$/.exec(n);
  if (!m) return null;
  return 12 * (+m[3] + 1) + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}

function tone(bus, { type = 'square', duty = 0.5, f = 440, f2 = null, at = 0, dur = 0.1, vol = 0.3, attack = 0.005, release = 0.05 }) {
  const o = ac.createOscillator(), g = ac.createGain();
  if (type === 'pulse') o.setPeriodicWave(pulse(duty)); else o.type = type;
  const t0 = ac.currentTime + at;
  o.frequency.setValueAtTime(f, t0);
  if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + attack);
  g.gain.setValueAtTime(vol, t0 + Math.max(attack, dur - release));
  g.gain.linearRampToValueAtTime(0, t0 + dur);
  o.connect(g).connect(bus);
  o.start(t0); o.stop(t0 + dur + 0.02);
}
function noise(bus, { at = 0, dur = 0.1, vol = 0.3, hp = 1000, lp = 12000, decay = true }) {
  const s = ac.createBufferSource(), g = ac.createGain(), h = ac.createBiquadFilter(), l = ac.createBiquadFilter();
  s.buffer = noiseBuf; h.type = 'highpass'; h.frequency.value = hp; l.type = 'lowpass'; l.frequency.value = lp;
  const t0 = ac.currentTime + at;
  g.gain.setValueAtTime(vol, t0);
  if (decay) g.gain.exponentialRampToValueAtTime(0.001, t0 + dur); else g.gain.setValueAtTime(0, t0 + dur);
  s.connect(h).connect(l).connect(g).connect(bus);
  s.start(t0); s.stop(t0 + dur + 0.02);
}

// ------------------------------------------------------------------ sounds
const SFX = {
  click: () => tone(sfxBus, { type: 'pulse', duty: 0.25, f: 880, dur: 0.04, vol: 0.12 }),
  hover: () => tone(sfxBus, { type: 'pulse', duty: 0.125, f: 1320, dur: 0.025, vol: 0.05 }),
  select: () => { tone(sfxBus, { type: 'pulse', duty: 0.25, f: 660, dur: 0.05, vol: 0.14 }); tone(sfxBus, { type: 'pulse', duty: 0.25, f: 990, at: 0.05, dur: 0.06, vol: 0.14 }); },
  coin: () => { tone(sfxBus, { type: 'pulse', duty: 0.5, f: 988, dur: 0.06, vol: 0.18 }); tone(sfxBus, { type: 'pulse', duty: 0.5, f: 1319, at: 0.06, dur: 0.18, vol: 0.18, release: 0.15 }); },
  pickup: () => tone(sfxBus, { type: 'pulse', duty: 0.25, f: 520, f2: 1560, dur: 0.12, vol: 0.16 }),
  jump: () => tone(sfxBus, { type: 'pulse', duty: 0.5, f: 300, f2: 760, dur: 0.14, vol: 0.16 }),
  shoot: () => { tone(sfxBus, { type: 'pulse', duty: 0.125, f: 1400, f2: 300, dur: 0.12, vol: 0.14 }); noise(sfxBus, { dur: 0.08, vol: 0.12, hp: 2000 }); },
  hit: () => { noise(sfxBus, { dur: 0.09, vol: 0.3, hp: 400, lp: 6000 }); tone(sfxBus, { type: 'square', f: 180, f2: 70, dur: 0.1, vol: 0.18 }); },
  hurt: () => { tone(sfxBus, { type: 'square', f: 420, f2: 120, dur: 0.22, vol: 0.18 }); noise(sfxBus, { dur: 0.12, vol: 0.15, hp: 800 }); },
  boom: () => { noise(sfxBus, { dur: 0.6, vol: 0.5, hp: 60, lp: 2200 }); tone(sfxBus, { type: 'triangle', f: 120, f2: 30, dur: 0.5, vol: 0.4 }); },
  power: () => [0, 4, 7, 12, 16].forEach((s, i) => tone(sfxBus, { type: 'pulse', duty: 0.25, f: hz(72 + s), at: i * 0.05, dur: 0.07, vol: 0.14 })),
  win: () => [0, 4, 7, 12, 7, 12, 16].forEach((s, i) => tone(sfxBus, { type: 'pulse', duty: 0.5, f: hz(67 + s), at: i * 0.09, dur: i === 6 ? 0.4 : 0.09, vol: 0.16, release: 0.08 })),
  lose: () => [7, 4, 0, -5].forEach((s, i) => tone(sfxBus, { type: 'pulse', duty: 0.5, f: hz(64 + s), at: i * 0.14, dur: 0.16, vol: 0.16 })),
  error: () => { tone(sfxBus, { type: 'square', f: 200, dur: 0.08, vol: 0.14 }); tone(sfxBus, { type: 'square', f: 150, at: 0.09, dur: 0.12, vol: 0.14 }); },
  tick: () => tone(sfxBus, { type: 'pulse', duty: 0.125, f: 2000, dur: 0.015, vol: 0.06 }),
  achievement: () => {
    [[72, 0], [76, 0.08], [79, 0.16], [84, 0.24], [79, 0.36], [84, 0.44]].forEach(([m, at], i) =>
      tone(sfxBus, { type: 'pulse', duty: 0.25, f: hz(m), at, dur: i === 5 ? 0.5 : 0.1, vol: 0.16, release: i === 5 ? 0.35 : 0.04 }));
    tone(sfxBus, { type: 'triangle', f: hz(48), dur: 0.9, vol: 0.2, release: 0.5 });
  },
  secret: () => [0, 7, 12, 19, 24].forEach((s, i) => tone(sfxBus, { type: 'triangle', f: hz(60 + s), at: i * 0.12, dur: 0.4, vol: 0.14, release: 0.3 })),
  splash: () => { noise(sfxBus, { dur: 0.3, vol: 0.25, hp: 1500 }); tone(sfxBus, { type: 'sine', f: 600, f2: 200, dur: 0.25, vol: 0.12 }); },
  bounce: () => tone(sfxBus, { type: 'triangle', f: 220, f2: 520, dur: 0.08, vol: 0.2 }),
  // 3.1.0, the joke page: the spinning cat yells, the duck quacks, the capybara purrs (all synthesized, like the rest)
  meow: () => { tone(sfxBus, { type: 'pulse', duty: 0.25, f: 620, f2: 1250, dur: 0.16, vol: 0.13 }); tone(sfxBus, { type: 'pulse', duty: 0.25, f: 1250, f2: 480, at: 0.16, dur: 0.42, vol: 0.13, release: 0.12 }); },
  quack: () => { tone(sfxBus, { type: 'square', f: 520, f2: 380, dur: 0.09, vol: 0.12 }); tone(sfxBus, { type: 'square', f: 500, f2: 340, at: 0.13, dur: 0.11, vol: 0.12 }); },
  purr: () => [0, 1, 2, 3, 4, 5].forEach(i => tone(sfxBus, { type: 'triangle', f: 70 + (i % 2) * 8, at: i * 0.11, dur: 0.09, vol: 0.18 })),
};
/** Plays a sound by name (no-op when sounds are off or the browser has no audio). */
export function sfx(name) {
  if (!state.sound || !SFX[name]) return;
  if (!ctx()) return;
  try { SFX[name](); } catch (e) { /* audio is a nicety */ }
}
/** Raw access for games that make their own noises. */
export function note(m, dur = 0.1, opts = {}) {
  if (!state.sound || !ctx()) return;
  tone(sfxBus, { type: 'pulse', duty: 0.25, f: hz(m), dur, vol: 0.14, ...opts });
}

// ------------------------------------------------------------------ music: a small tracker, four channels
// Each track: tempo, steps per bar (16ths), and patterns per channel as note strings ('-' holds, '.' rests).
const TRACKS = {
  day: {
    bpm: 128, swing: 0,
    lead: 'E5 - G5 - A5 - G5 E5 D5 - C5 - D5 - E5 - | G5 - A5 - C6 - A5 G5 E5 - - - D5 - . . | E5 - G5 - A5 - G5 E5 D5 - C5 - A4 - C5 - | D5 - E5 - D5 C5 A4 - C5 - - - . . . . ',
    arp: 'C4 E4 G4 E4 C4 E4 G4 E4 | A3 C4 E4 C4 A3 C4 E4 C4 | F3 A3 C4 A3 F3 A3 C4 A3 | G3 B3 D4 B3 G3 B3 D4 B3',
    bass: 'C2 . C3 . C2 . C3 . | A1 . A2 . A1 . A2 . | F1 . F2 . F1 . F2 . | G1 . G2 . G1 . G2 .',
    drums: 'k . h . s . h . k k h . s . h h',
  },
  night: {
    bpm: 84, swing: 0.08,
    lead: 'A4 - - - C5 - E5 - - - D5 - C5 - - - | B4 - - - - - G4 - A4 - - - - - . . | C5 - - - E5 - G5 - - - F5 - E5 - - - | D5 - - - C5 - B4 - A4 - - - - - - - ',
    arp: 'A3 E4 A4 E4 C4 E4 A4 E4 | G3 D4 G4 D4 B3 D4 G4 D4 | F3 C4 F4 C4 A3 C4 F4 C4 | E3 B3 E4 B3 G#3 B3 E4 B3',
    bass: 'A1 - - - . . A1 . | G1 - - - . . G1 . | F1 - - - . . F1 . | E1 - - - . . E1 .',
    drums: 'k . . . h . . . s . . . h . . h',
  },
  holiday: {
    bpm: 140, swing: 0,
    lead: 'C5 C5 A4 - C5 C5 A4 - C5 D5 C5 A4 G4 - . . | A#4 A#4 G4 - A#4 A#4 G4 - A#4 C5 A#4 G4 F4 - . . | C5 C5 A4 - C5 C5 A4 - C5 D5 E5 F5 G5 - F5 - | E5 D5 C5 - A#4 - A4 - G4 - F4 - - - . . ',
    arp: 'F4 A4 C5 A4 F4 A4 C5 A4 | C4 E4 G4 E4 C4 E4 A#4 E4 | F4 A4 C5 A4 D4 F4 A4 F4 | C4 E4 G4 E4 F4 A4 C5 A4',
    bass: 'F2 . C2 . F2 . C2 . | C2 . G1 . C2 . G1 . | F2 . C2 . D2 . A1 . | C2 . G1 . F2 . . .',
    drums: 'k j h j s j h j k j h j s j h j',
  },
};
function parse(str) {
  return str.replace(/\|/g, ' ').trim().split(/\s+/);
}
let seq = null;
function startMusic(name) {
  if (!ctx()) return;
  stopMusic();
  const tr = TRACKS[name] || TRACKS.day;
  const ch = { lead: parse(tr.lead), arp: parse(tr.arp), bass: parse(tr.bass), drums: parse(tr.drums) };
  const step = 60 / tr.bpm / 4;          // a 16th
  const arpStep = step * 2, bassStep = step * 2;
  let i = 0, next = ac.currentTime + 0.1;
  const len = ch.lead.length;
  const dly = ac.createDelay(1); dly.delayTime.value = step * 3;
  const fb = ac.createGain(); fb.gain.value = name === 'night' ? 0.35 : 0.18;
  const wet = ac.createGain(); wet.gain.value = 0.5;
  dly.connect(fb).connect(dly); dly.connect(wet).connect(musicBus);
  const out = ac.createGain(); out.connect(musicBus); out.connect(dly);
  function sched() {
    // 1.0.0: a hidden tab runs its timers late, and every note it missed was then played at once; now they are skipped
    if (next < ac.currentTime - 0.3) {
      const missed = Math.ceil((ac.currentTime - next) / step);
      i += missed;
      next += missed * step;
    }
    while (next < ac.currentTime + 0.15) {
      const at = next - ac.currentTime + (i % 2 ? tr.swing * step : 0);
      const n = ch.lead[i % len];
      if (n && n !== '-' && n !== '.') {
        let hold = 1;
        while (ch.lead[(i + hold) % len] === '-' && hold < 16) hold++;
        tone(out, { type: 'pulse', duty: 0.25, f: hz(midi(n)), at, dur: step * hold * 0.92, vol: 0.22, release: 0.04 });
      }
      if (i % 2 === 0) {
        const a = ch.arp[(i / 2) % ch.arp.length];
        if (a && a !== '.' && a !== '-') tone(out, { type: 'pulse', duty: 0.125, f: hz(midi(a)), at, dur: arpStep * 0.6, vol: 0.08 });
        const b = ch.bass[(i / 2) % ch.bass.length];
        if (b && b !== '.' && b !== '-') {
          let hold = 1;
          while (ch.bass[((i / 2) + hold) % ch.bass.length] === '-' && hold < 8) hold++;
          tone(out, { type: 'triangle', f: hz(midi(b)), at, dur: bassStep * hold * 0.9, vol: 0.32 });
        }
      }
      const d = ch.drums[i % ch.drums.length];
      if (d === 'k') tone(out, { type: 'sine', f: 150, f2: 45, at, dur: 0.12, vol: 0.45 });
      else if (d === 's') noise(out, { at, dur: 0.1, vol: 0.18, hp: 900, lp: 7000 });
      else if (d === 'h') noise(out, { at, dur: 0.03, vol: 0.06, hp: 7000 });
      else if (d === 'j') { noise(out, { at, dur: 0.05, vol: 0.05, hp: 8000 }); tone(out, { type: 'pulse', duty: 0.125, f: 4186, at, dur: 0.03, vol: 0.02 }); }
      next += step;
      i++;
    }
  }
  sched();
  seq = { timer: setInterval(sched, 40), out, dly, name };
}
function stopMusic() {
  if (!seq) return;
  clearInterval(seq.timer);
  try { seq.out.disconnect(); seq.dly.disconnect(); } catch (e) { /* fine */ }
  seq = null;
}
/** Which tune fits now: the holiday one in the New Year days, else day or night by the theme. */
export function pickTrack(dark, holiday) { return holiday ? 'holiday' : dark ? 'night' : 'day'; }

export const audio = {
  get music() { return state.music; },
  get sound() { return state.sound; },
  setMusic(on, track) {
    state.music = on; store.set('music', on);
    if (on) startMusic(track); else stopMusic();
    subs.forEach(f => f());
  },
  setSound(on) { state.sound = on; store.set('sound', on); subs.forEach(f => f()); },
  setVolume(v) { state.volume = v; store.set('volume', v); if (master) master.gain.value = v; },
  track(name) { if (state.music && (!seq || seq.name !== name)) startMusic(name); },
  playing() { return !!seq; },
  on(f) { subs.add(f); return () => subs.delete(f); },
  /** The ringing in the ears (the last secret): a high thin tone that swells, with a slow beat. */
  ringing(seconds = 6) {
    if (!ctx()) return;
    const t0 = ac.currentTime;
    for (const [f, v] of [[6200, 0.05], [6230, 0.04], [3100, 0.015]]) {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(v, t0 + seconds * 0.7); g.gain.linearRampToValueAtTime(0, t0 + seconds);
      o.connect(g).connect(master); o.start(t0); o.stop(t0 + seconds + 0.1);
    }
  },
};
