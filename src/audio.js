// Áudio do jogo: motor chiptune 100% sintetizado em WebAudio (sem arquivos).
// API pública (contrato): unlock, playMusic, stopMusic, sfx, setVolume, setMuted, muted (+ getVolume).
import { getKit, limiterCurve } from './audio/synth.js';
import { getTrack, TRACK_NAMES } from './audio/tracks.js';
import { MusicPlayer } from './audio/player.js';
import { SFX, SFX_NAMES, SFX_COOLDOWN } from './audio/sfx.js';

const STORE_KEY = 'gba-base-audio';
const LOOKAHEAD = 0.12; // s agendados à frente
const TICK_MS = 25;
const MAX_SFX = 6;

const clamp01 = (v) => Math.min(1, Math.max(0, Number.isFinite(+v) ? +v : 0));
const level = (vol, muted) => (muted ? 0 : vol * vol);

/** Monta o grafo: música/sfx -> compressor -> master -> limitador suave -> saída. */
function buildGraph(ctx, vol, muted) {
  const music = ctx.createGain();
  music.gain.value = 0.7;
  const sfx = ctx.createGain();
  sfx.gain.value = 0.9;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16;
  comp.knee.value = 18;
  comp.ratio.value = 4;
  comp.attack.value = 0.004;
  comp.release.value = 0.15;
  const master = ctx.createGain();
  master.gain.value = level(vol, muted);
  const lim = ctx.createWaveShaper();
  lim.curve = limiterCurve();
  music.connect(comp);
  sfx.connect(comp);
  comp.connect(master);
  master.connect(lim);
  lim.connect(ctx.destination);
  return { music, sfx, master };
}

class AudioEngine {
  constructor() {
    this._vol = 0.8;
    this._muted = false;
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORE_KEY) : null;
      if (raw) {
        const o = JSON.parse(raw);
        if (typeof o.volume === 'number') this._vol = clamp01(o.volume);
        this._muted = !!o.muted;
      }
    } catch (e) { /* armazenamento indisponível */ }
    this.ctx = null;
    this.g = null;
    this._wanted = null; // faixa pedida (toca ao desbloquear)
    this._cur = null; // MusicPlayer ativo
    this._timer = null;
    this._sfxEnds = [];
    this._sfxLast = {};
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => this._onVisibility());
    }
  }

  get muted() { return this._muted; }
  set muted(v) { this.setMuted(v); }
  getVolume() { return this._vol; }
  get currentTrack() { return this._wanted; }

  _save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify({ volume: this._vol, muted: this._muted })); } catch (e) { /* ok */ }
  }
  _applyGain() {
    if (!this.g) return;
    const now = this.ctx.currentTime;
    this.g.master.gain.cancelScheduledValues(now);
    this.g.master.gain.setTargetAtTime(level(this._vol, this._muted), now, 0.015);
  }

  /** Chamado no 1º gesto do usuário (e pode ser chamado de novo sem custo). */
  unlock() {
    const Ctor = typeof window !== 'undefined' ? window.AudioContext || window.webkitAudioContext : null;
    if (!Ctor) return;
    try {
      if (!this.ctx) {
        this.ctx = new Ctor({ latencyHint: 'interactive' });
        this.g = buildGraph(this.ctx, this._vol, this._muted);
        // iOS Safari: toca um buffer mudo dentro do gesto para liberar o áudio
        const b = this.ctx.createBuffer(1, 1, 22050);
        const s = this.ctx.createBufferSource();
        s.buffer = b;
        s.connect(this.ctx.destination);
        s.start(0);
      }
      if (this.ctx.state !== 'running') Promise.resolve(this.ctx.resume()).catch(() => {});
      if (!(typeof document !== 'undefined' && document.hidden)) this._startTimer();
      if (this._wanted && !this._cur) this._startTrack(this._wanted);
    } catch (e) {
      console.warn('[audio] unlock falhou:', e);
    }
  }

  playMusic(name) {
    if (!TRACK_NAMES.includes(name)) { console.warn('[audio] faixa desconhecida:', name); return; }
    if (name === this._wanted) return; // mesma faixa = no-op
    this._wanted = name;
    if (this.ctx) this._startTrack(name);
  }

  stopMusic() {
    this._wanted = null;
    if (this._cur) { this._cur.fadeOut(0.3); this._cur = null; }
  }

  sfx(name) {
    const fn = SFX[name];
    if (!fn) { console.warn('[audio] sfx desconhecido:', name); return; }
    const ctx = this.ctx;
    if (!ctx || this._muted || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      if (now - (this._sfxLast[name] ?? -9) < (SFX_COOLDOWN[name] ?? 0.02)) return;
      this._sfxEnds = this._sfxEnds.filter((e) => e > now);
      if (this._sfxEnds.length >= MAX_SFX) return; // polifonia limitada
      this._sfxLast[name] = now;
      const out = ctx.createGain();
      out.connect(this.g.sfx);
      const dur = fn({ ctx, out, kit: getKit(ctx), set: null }, now + 0.005);
      this._sfxEnds.push(now + dur);
      setTimeout(() => { try { out.disconnect(); } catch (e) { /* ok */ } }, (dur + 0.3) * 1000);
    } catch (e) {
      console.warn('[audio] sfx falhou:', e);
    }
  }

  setVolume(v) {
    this._vol = clamp01(v);
    this._save();
    this._applyGain();
  }

  setMuted(m) {
    this._muted = !!m;
    this._save();
    this._applyGain();
  }

  // ---- internos ----
  _startTrack(name) {
    const ctx = this.ctx;
    let track;
    try { track = getTrack(name); } catch (e) { console.warn('[audio] faixa inválida:', e); return; }
    const fade = track.fade ?? 0.25;
    const had = !!this._cur;
    if (this._cur) this._cur.fadeOut(fade);
    const p = new MusicPlayer(ctx, this.g.music, track);
    p.start(ctx.currentTime + 0.04, had ? fade : 0.02);
    this._cur = p;
    p.pump(ctx.currentTime + LOOKAHEAD);
  }

  _tick() {
    const ctx = this.ctx;
    const p = this._cur;
    if (!ctx || !p) return;
    const now = ctx.currentTime;
    p.pump(now + LOOKAHEAD);
    if (p.done && now >= p.endTime) { // faixa sem loop terminou
      if (this._wanted === p.track.name) this._wanted = null;
      this._cur = null;
    }
  }
  _startTimer() {
    if (this._timer == null) this._timer = setInterval(() => this._tick(), TICK_MS);
  }
  _stopTimer() {
    if (this._timer != null) { clearInterval(this._timer); this._timer = null; }
  }
  _onVisibility() {
    if (!this.ctx) return;
    if (document.hidden) {
      this._stopTimer();
      try { Promise.resolve(this.ctx.suspend()).catch(() => {}); } catch (e) { /* ok */ }
    } else {
      Promise.resolve(this.ctx.resume()).catch(() => {});
      this._startTimer();
    }
  }

  // ---- ferramentas de teste (renderização offline, sem hardware de áudio) ----
  _names() { return { tracks: TRACK_NAMES.slice(), sfx: SFX_NAMES.slice() }; }
  _trackInfo(name) { const t = getTrack(name); return { duration: t.duration, steps: t.steps, loop: t.loop, bpm: t.bpm }; }
  _offline(seconds, sr = 44100) {
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const ctx = new OAC(1, Math.ceil(seconds * sr), sr);
    return { ctx, g: buildGraph(ctx, this._vol, false) };
  }
  /** Renderiza `seconds` da faixa -> AudioBuffer */
  async _render(name, seconds) {
    const { ctx, g } = this._offline(seconds);
    const p = new MusicPlayer(ctx, g.music, getTrack(name));
    p.start(0, 0);
    p.pump(seconds);
    return ctx.startRendering();
  }
  /** Renderiza um sfx (duração automática) -> AudioBuffer */
  async _renderSfx(name) {
    const { ctx, g } = this._offline(2.0);
    const out = ctx.createGain();
    out.connect(g.sfx);
    const dur = SFX[name]({ ctx, out, kit: getKit(ctx), set: null }, 0);
    this._lastSfxDur = dur;
    return ctx.startRendering();
  }
}

export const audio = new AudioEngine();
