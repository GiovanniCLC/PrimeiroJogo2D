// Agendador de música com lookahead. Funciona em AudioContext real e OfflineAudioContext.
import { getKit, tone, drum, mtof } from './synth.js';

const MIX = { lead: 0.2, harm: 0.1, bass: 0.36, drum: 0.9 };

export class MusicPlayer {
  /** @param ctx contexto  @param out nó de destino (barramento de música)  @param track faixa compilada */
  constructor(ctx, out, track) {
    this.ctx = ctx;
    this.track = track;
    this.bus = ctx.createGain();
    this.bus.connect(out);
    this.set = new Set();
    this.E = { ctx, out: this.bus, kit: getKit(ctx), set: this.set };
    this.step = 0;
    this.next = 0;
    this.done = false;
    this.dead = false;
    this.endTime = 0;
    this.realtime = !(typeof OfflineAudioContext !== 'undefined' && ctx instanceof OfflineAudioContext);
  }

  start(t, fadeIn = 0) {
    this.next = t;
    if (fadeIn > 0) {
      this.bus.gain.setValueAtTime(0, t);
      this.bus.gain.linearRampToValueAtTime(1, t + fadeIn);
    }
  }

  /** Agenda tudo que cai antes de `until` (tempo do relógio do contexto). */
  pump(until) {
    if (this.dead || this.done) return;
    const tr = this.track;
    if (this.realtime && this.next < this.ctx.currentTime - 0.08) this.next = this.ctx.currentTime + 0.02; // ressincroniza após travada
    while (this.next < until) {
      this._scheduleStep(this.step, this.next);
      this.next += tr.stepDur;
      if (++this.step >= tr.steps) {
        if (tr.loop) this.step = 0;
        else { this.done = true; this.endTime = this.next; return; }
      }
    }
  }

  _scheduleStep(i, t) {
    const { E, track } = this;
    const sd = track.stepDur;
    const mix = track.mix;
    for (const e of track.bySteps[i]) {
      switch (e.c) {
        case 'lead':
          tone(E, { t, dur: e.d * sd * 0.92, f: mtof(e.n), wave: e.w, vol: MIX.lead * (mix.lead ?? 1) * e.v, a: 0.004, d: 0.07, s: 0.7, r: 0.05,
            vib: e.d >= 6 ? { depth: 7, rate: 5.5, delay: 0.18 } : null });
          break;
        case 'harm':
          tone(E, { t, dur: e.d * sd * 0.85, f: mtof(e.n), wave: e.w, vol: MIX.harm * (mix.harm ?? 1) * e.v, a: 0.003, d: 0.05, s: 0.6, r: 0.03 });
          break;
        case 'bass':
          tone(E, { t, dur: e.d * sd * 0.92, f: mtof(e.n), wave: 'triangle', vol: MIX.bass * (mix.bass ?? 1) * e.v, a: 0.003, d: 0.02, s: 0.95, r: 0.03 });
          break;
        case 'drum':
          drum(E, e.k, t, MIX.drum * (mix.drum ?? 1) * e.v);
          break;
      }
    }
  }

  /** Fade-out e parada das fontes agendadas (troca de faixa). */
  fadeOut(fade) {
    if (this.dead) return;
    this.dead = true;
    const now = this.ctx.currentTime;
    const g = this.bus.gain;
    try {
      g.cancelScheduledValues(now);
      g.setValueAtTime(g.value, now);
      g.linearRampToValueAtTime(0, now + fade);
    } catch (e) { /* ok */ }
    for (const s of [...this.set]) { try { s.stop(now + fade + 0.05); } catch (e) { /* já parado */ } }
    setTimeout(() => { try { this.bus.disconnect(); } catch (e) { /* ok */ } }, (fade + 0.4) * 1000);
  }
}
