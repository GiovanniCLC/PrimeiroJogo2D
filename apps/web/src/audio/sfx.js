// Efeitos sonoros sintetizados. Cada função: (E, t) => duração em segundos (até o fim do release).
// Polifonia por efeito limitada a ~4 vozes; volumes somam abaixo de ~0.7 de pico.
import { tone, noise, note, mtof } from './synth.js';

const f = (n) => mtof(note(n));
const P = (E, t, n, dur, vol = 0.2, wave = 'p25', extra = {}) =>
  tone(E, { t, dur, f: f(n), wave, vol, a: 0.002, d: 0.04, s: 0.6, r: 0.025, ...extra });
const done = (E, t, ...ends) => Math.max(...ends) - t;

export const SFX = {
  select: (E, t) => done(E, t,
    P(E, t, 'B5', 0.045, 0.2), P(E, t + 0.05, 'E6', 0.07, 0.2)),

  cancel: (E, t) => done(E, t,
    P(E, t, 'E5', 0.05, 0.2), P(E, t + 0.055, 'A4', 0.09, 0.2)),

  bump: (E, t) => done(E, t,
    tone(E, { t, dur: 0.08, f: 130, f2: 65, wave: 'sine', vol: 0.35, a: 0.001, d: 0.07, s: 0, r: 0.01 }),
    noise(E, { t, dur: 0.05, type: 'lowpass', f: 500, vol: 0.18, d: 0.04 })),

  step: (E, t) => done(E, t,
    noise(E, { t, dur: 0.035, type: 'lowpass', f: 350 + Math.random() * 250, q: 0.5, vol: 0.55, d: 0.03 })),

  door: (E, t) => done(E, t,
    noise(E, { t, dur: 0.22, type: 'bandpass', f: 300, f2: 1300, q: 1.2, vol: 0.16, a: 0.03, d: 0.15, s: 0.3 }),
    P(E, t + 0.02, 'E4', 0.08, 0.16, 'p50'), P(E, t + 0.11, 'B3', 0.14, 0.16, 'p50')),

  text: (E, t) => done(E, t,
    tone(E, { t, dur: 0.02, f: 1318, wave: 'p12', vol: 0.16, a: 0.001, d: 0.015, s: 0.3, r: 0.008 })),

  hit: (E, t) => done(E, t,
    noise(E, { t, dur: 0.12, type: 'bandpass', f: 1200, q: 0.5, vol: 0.45, d: 0.1 }),
    tone(E, { t, dur: 0.12, f: 220, f2: 60, slide: 0.09, wave: 'sine', vol: 0.4, a: 0.001, d: 0.1, s: 0, r: 0.01 })),

  superhit: (E, t) => done(E, t,
    noise(E, { t, dur: 0.2, type: 'highpass', f: 1500, q: 0.5, vol: 0.5, d: 0.18 }),
    tone(E, { t, dur: 0.2, f: 260, f2: 50, slide: 0.15, wave: 'sine', vol: 0.5, a: 0.001, d: 0.18, s: 0, r: 0.01 }),
    tone(E, { t, dur: 0.12, f: 1800, f2: 300, slide: 0.1, wave: 'p12', vol: 0.2, a: 0.001, d: 0.1, s: 0, r: 0.01 }),
    noise(E, { t: t + 0.09, dur: 0.16, type: 'bandpass', f: 2200, q: 0.6, vol: 0.4, d: 0.14 })),

  resisted: (E, t) => done(E, t,
    noise(E, { t, dur: 0.14, type: 'lowpass', f: 700, q: 0.5, vol: 0.28, d: 0.12 }),
    tone(E, { t, dur: 0.14, f: 130, f2: 90, wave: 'sine', vol: 0.25, a: 0.001, d: 0.12, s: 0, r: 0.01 })),

  faint: (E, t) => done(E, t,
    tone(E, { t, dur: 0.7, f: 520, f2: 70, wave: 'p25', vol: 0.2, a: 0.005, d: 0.2, s: 0.6, r: 0.05, vib: { depth: 30, rate: 9, delay: 0.1 } }),
    tone(E, { t, dur: 0.7, f: 260, f2: 35, wave: 'triangle', vol: 0.3, a: 0.005, d: 0.2, s: 0.8, r: 0.05 }),
    noise(E, { t, dur: 0.22, type: 'lowpass', f: 900, f2: 200, vol: 0.2, d: 0.2 })),

  heal: (E, t) => {
    const seq = ['C5', 'E5', 'G5', 'C6', 'E6', 'G6'];
    const ends = seq.map((n, i) => P(E, t + i * 0.075, n, 0.09, 0.18));
    const t2 = t + 0.46;
    ends.push(P(E, t2, 'C6', 0.5, 0.15, 'p50', { s: 0.7, r: 0.12 }), P(E, t2, 'E6', 0.5, 0.1, 'p50', { s: 0.7, r: 0.12 }));
    ends.push(tone(E, { t: t2, dur: 0.5, f: f('C4'), wave: 'triangle', vol: 0.3, a: 0.004, d: 0.1, s: 0.9, r: 0.12 }));
    return done(E, t, ...ends);
  },

  encounter: (E, t) => {
    const ends = [];
    for (let i = 0; i < 4; i++) {
      ends.push(tone(E, { t: t + i * 0.11, dur: 0.11, f: 300 + i * 90, f2: 1400 + i * 120, slide: 0.1, wave: 'p12', vol: 0.18, a: 0.002, d: 0.08, s: 0.6, r: 0.01 }));
    }
    ends.push(noise(E, { t, dur: 0.5, type: 'highpass', f: 800, f2: 6000, q: 0.8, vol: 0.2, a: 0.25, d: 0.2, s: 0.6, r: 0.03 }));
    const b = t + 0.5;
    ends.push(tone(E, { t: b, dur: 0.38, f: 140, f2: 40, slide: 0.3, wave: 'sine', vol: 0.5, a: 0.002, d: 0.3, s: 0.1, r: 0.05 }));
    ends.push(noise(E, { t: b, dur: 0.3, type: 'lowpass', f: 1500, f2: 150, vol: 0.35, d: 0.28 }));
    ends.push(P(E, b, 'A3', 0.3, 0.15, 'p25', { r: 0.08 }), P(E, b, 'D#4', 0.3, 0.15, 'p25', { r: 0.08 }));
    return done(E, t, ...ends);
  },

  levelup: (E, t) => {
    const s = 0.08;
    const ends = [
      P(E, t, 'C5', 0.07, 0.18), P(E, t + s, 'E5', 0.07, 0.18), P(E, t + 2 * s, 'G5', 0.07, 0.18),
      P(E, t + 3 * s, 'C6', 0.12, 0.18), P(E, t + 0.38, 'G5', 0.07, 0.18), P(E, t + 0.46, 'C6', 0.07, 0.18),
      P(E, t + 0.54, 'E6', 0.5, 0.18, 'p25', { s: 0.7, r: 0.15, vib: { depth: 12, rate: 6, delay: 0.15 } }),
      P(E, t + 0.54, 'G5', 0.5, 0.09, 'p50', { s: 0.7, r: 0.15 }),
      tone(E, { t: t + 0.54, dur: 0.5, f: f('C4'), wave: 'triangle', vol: 0.3, a: 0.004, d: 0.1, s: 0.9, r: 0.15 }),
      tone(E, { t, dur: 0.5, f: f('C3'), wave: 'triangle', vol: 0.25, a: 0.004, d: 0.1, s: 0.9, r: 0.05 }),
    ];
    return done(E, t, ...ends);
  },

  // um balanço da Poké Bola (chame 1x por balanço)
  ball: (E, t) => done(E, t,
    tone(E, { t, dur: 0.09, f: 620, f2: 400, wave: 'p25', vol: 0.17, a: 0.002, d: 0.06, s: 0.5, r: 0.01 }),
    tone(E, { t: t + 0.09, dur: 0.1, f: 400, f2: 640, wave: 'p25', vol: 0.15, a: 0.002, d: 0.07, s: 0.5, r: 0.015 }),
    noise(E, { t, dur: 0.02, type: 'highpass', f: 3000, vol: 0.12, d: 0.015 })),

  caught: (E, t) => {
    const ends = [
      P(E, t, 'G5', 0.08, 0.18), P(E, t + 0.1, 'G5', 0.08, 0.18), P(E, t + 0.2, 'G5', 0.08, 0.18),
      P(E, t + 0.3, 'C6', 0.16, 0.18), P(E, t + 0.48, 'E6', 0.12, 0.18),
      P(E, t + 0.62, 'G6', 0.6, 0.17, 'p25', { s: 0.7, r: 0.2, vib: { depth: 10, rate: 6, delay: 0.15 } }),
      P(E, t + 0.62, 'E5', 0.6, 0.08, 'p50', { s: 0.7, r: 0.2 }),
      tone(E, { t: t + 0.3, dur: 0.9, f: f('C4'), wave: 'triangle', vol: 0.3, a: 0.004, d: 0.1, s: 0.9, r: 0.2 }),
      tone(E, { t, dur: 0.3, f: f('G3'), wave: 'triangle', vol: 0.25, a: 0.004, d: 0.05, s: 0.9, r: 0.03 }),
    ];
    return done(E, t, ...ends);
  },

  item: (E, t) => {
    const seq = ['E5', 'G5', 'B5', 'E6'];
    const ends = seq.map((n, i) => P(E, t + i * 0.06, n, i === 3 ? 0.2 : 0.055, 0.18));
    ends.push(tone(E, { t: t + 0.24, dur: 0.2, f: f('E7'), wave: 'p12', vol: 0.06, a: 0.002, d: 0.15, s: 0.2, r: 0.05 }));
    return done(E, t, ...ends);
  },
};

export const SFX_NAMES = Object.keys(SFX);

// recarga mínima por efeito (s) para evitar rajadas de som
export const SFX_COOLDOWN = { step: 0.12, text: 0.025, select: 0.04, cancel: 0.04, bump: 0.1, ball: 0.05 };
