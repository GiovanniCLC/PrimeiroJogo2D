// Primitivas de síntese WebAudio (pulse via PeriodicWave, triangle, noise, bateria).
// Tudo recebe um "E" = { ctx, out, kit, set }  (set = Set opcional para rastrear fontes ativas).

export const mtof = (n) => 440 * Math.pow(2, (n - 69) / 12);

const NOTE_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** 'C#5' / 'Eb4' -> número MIDI */
export function note(s) {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(s);
  if (!m) throw new Error('nota inválida: ' + s);
  return 12 * (+m[3] + 1) + NOTE_PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}

function makePulse(ctx, duty) {
  const N = 48;
  const re = new Float32Array(N + 1);
  const im = new Float32Array(N + 1);
  for (let n = 1; n <= N; n++) {
    re[n] = (2 * Math.sin(2 * Math.PI * n * duty)) / (Math.PI * n);
    im[n] = (2 * (1 - Math.cos(2 * Math.PI * n * duty))) / (Math.PI * n);
  }
  return ctx.createPeriodicWave(re, im);
}

const kits = new WeakMap();
/** Recursos compartilhados por contexto (ondas pulse e buffer de ruído). */
export function getKit(ctx) {
  let k = kits.get(ctx);
  if (k) return k;
  const waves = { p12: makePulse(ctx, 0.125), p25: makePulse(ctx, 0.25), p50: makePulse(ctx, 0.5) };
  const sr = ctx.sampleRate;
  const buf = ctx.createBuffer(1, sr * 2, sr);
  const d = buf.getChannelData(0);
  let seed = 123456789;
  for (let i = 0; i < d.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    d[i] = (seed / 4294967296) * 2 - 1;
  }
  k = { waves, noise: buf };
  kits.set(ctx, k);
  return k;
}

/** Envelope ADSR curto em um AudioParam. Retorna o instante final (fim do release). */
export function adsr(param, t, dur, peak, a, d, s, r) {
  param.setValueAtTime(0, t);
  const tEnd = t + dur;
  let lvl;
  if (dur <= a) {
    lvl = (peak * dur) / a;
    param.linearRampToValueAtTime(lvl, tEnd);
  } else {
    param.linearRampToValueAtTime(peak, t + a);
    if (dur <= a + d) {
      lvl = peak * (1 - (1 - s) * ((dur - a) / d));
      param.linearRampToValueAtTime(lvl, tEnd);
    } else {
      lvl = peak * s;
      param.linearRampToValueAtTime(lvl, t + a + d);
    }
  }
  param.setValueAtTime(lvl, tEnd);
  param.linearRampToValueAtTime(0, tEnd + r);
  return tEnd + r;
}

/** Nota tonal. o: { t, dur, f, f2?, slide?, wave:'p12'|'p25'|'p50'|'triangle'|'sine'|'sawtooth', vol, a,d,s,r, vib? } */
export function tone(E, o) {
  const { ctx, out, kit, set } = E;
  const t = o.t;
  const dur = Math.max(0.01, o.dur);
  const osc = ctx.createOscillator();
  if (kit.waves[o.wave]) osc.setPeriodicWave(kit.waves[o.wave]);
  else osc.type = o.wave || 'sine';
  osc.frequency.setValueAtTime(o.f, t);
  if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t + (o.slide ?? dur));
  const g = ctx.createGain();
  const r = o.r ?? 0.04;
  const end = adsr(g.gain, t, dur, o.vol ?? 0.2, o.a ?? 0.004, o.d ?? 0.06, o.s ?? 0.7, r);
  osc.connect(g);
  g.connect(out);
  let lfo = null;
  if (o.vib && dur > (o.vib.delay ?? 0.12) + 0.05) {
    lfo = ctx.createOscillator();
    lfo.frequency.value = o.vib.rate ?? 5.5;
    const vg = ctx.createGain();
    const d0 = t + (o.vib.delay ?? 0.12);
    vg.gain.setValueAtTime(0, d0);
    vg.gain.linearRampToValueAtTime(o.vib.depth, d0 + 0.15);
    lfo.connect(vg);
    vg.connect(osc.detune);
    lfo.start(t);
    lfo.stop(end + 0.03);
    if (set) set.add(lfo);
  }
  osc.start(t);
  osc.stop(end + 0.03);
  if (set) set.add(osc);
  osc.onended = () => {
    if (set) { set.delete(osc); if (lfo) set.delete(lfo); }
    try { g.disconnect(); } catch (e) { /* já desconectado */ }
  };
  return end;
}

/** Rajada de ruído filtrado. o: { t, dur, type:'lowpass'|'highpass'|'bandpass', f, f2?, q, vol, a,d,s,r } */
export function noise(E, o) {
  const { ctx, out, kit, set } = E;
  const t = o.t;
  const dur = Math.max(0.01, o.dur);
  const src = ctx.createBufferSource();
  src.buffer = kit.noise;
  src.loop = true;
  const flt = ctx.createBiquadFilter();
  flt.type = o.type || 'highpass';
  flt.frequency.setValueAtTime(o.f ?? 4000, t);
  if (o.f2) flt.frequency.exponentialRampToValueAtTime(o.f2, t + dur);
  flt.Q.value = o.q ?? 0.7;
  const g = ctx.createGain();
  const end = adsr(g.gain, t, dur, o.vol ?? 0.2, o.a ?? 0.001, o.d ?? 0.05, o.s ?? 0.0, o.r ?? 0.02);
  src.connect(flt);
  flt.connect(g);
  g.connect(out);
  src.start(t, Math.random() * 1.5);
  src.stop(end + 0.03);
  if (set) set.add(src);
  src.onended = () => {
    if (set) set.delete(src);
    try { g.disconnect(); } catch (e) { /* ok */ }
  };
  return end;
}

// ---- bateria (canal "noise") ----
export function kick(E, t, v = 1) {
  tone(E, { t, dur: 0.14, f: 150, f2: 45, slide: 0.09, wave: 'sine', vol: 0.8 * v, a: 0.001, d: 0.12, s: 0, r: 0.02 });
}
export function snare(E, t, v = 1) {
  noise(E, { t, dur: 0.13, type: 'bandpass', f: 2400, q: 0.7, vol: 0.5 * v, a: 0.001, d: 0.11, s: 0, r: 0.02 });
  tone(E, { t, dur: 0.07, f: 210, f2: 150, wave: 'triangle', vol: 0.25 * v, a: 0.001, d: 0.06, s: 0, r: 0.01 });
}
export function hat(E, t, v = 1, open = false) {
  noise(E, { t, dur: open ? 0.16 : 0.04, type: 'highpass', f: 7500, q: 0.5, vol: (open ? 0.2 : 0.17) * v, a: 0.001, d: open ? 0.15 : 0.035, s: 0, r: 0.01 });
}
export function tom(E, t, v = 1, low = false) {
  tone(E, { t, dur: 0.18, f: low ? 150 : 220, f2: low ? 70 : 110, slide: 0.14, wave: 'sine', vol: 0.55 * v, a: 0.001, d: 0.16, s: 0, r: 0.02 });
}
export function drum(E, kind, t, v = 1) {
  switch (kind) {
    case 'k': return kick(E, t, v);
    case 's': return snare(E, t, v);
    case 'h': return hat(E, t, v * 0.9);
    case 'o': return hat(E, t, v, true);
    case 't': return tom(E, t, v, false);
    case 'T': return tom(E, t, v, true);
  }
}

/** Limitador suave (WaveShaper): garante pico < 0.93 sem estalo duro. */
export function limiterCurve() {
  const n = 2049;
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    const ax = Math.abs(x);
    const y = ax <= 0.7 ? ax : 0.7 + 0.28 * Math.tanh((ax - 0.7) / 0.28);
    c[i] = x < 0 ? -y : y;
  }
  return c;
}
