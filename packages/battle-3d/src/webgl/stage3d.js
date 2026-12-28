// Palco 3D da batalha em WebGL puro (sem dependências — ADR-0009).
// Desenha num canvas próprio (fora da tela) que a cena Phaser mostra como textura:
//   chão em perspectiva (some ao longe e deixa o fundo 2D aparecer), plataformas, sombras,
//   Pokémon como billboards (GIF animado ou sprite) ou malha .glb, e câmera animada.
// Os sprites 2D da cena continuam existindo como "proxies" invisíveis: as animações antigas
// (entrada, ataque, dano, desmaio, captura) mexem neles e o palco copia x/y/escala/alfa/flash.
import { perspective, lookAt, mul, project, unprojectToGround, v3, easeOutCubic } from './math.js';

const VS_TEX = `
attribute vec3 a_pos; attribute vec2 a_uv;
uniform mat4 u_vp; uniform vec4 u_uv;
varying vec2 v_uv;
void main() { v_uv = mix(u_uv.xy, u_uv.zw, a_uv); gl_Position = u_vp * vec4(a_pos, 1.0); }`;
const FS_TEX = `
precision mediump float;
uniform sampler2D u_tex; uniform float u_alpha; uniform float u_flash; uniform float u_cut;
varying vec2 v_uv;
void main() {
  vec4 c = texture2D(u_tex, v_uv);
  if (c.a < u_cut) discard;
  gl_FragColor = vec4(mix(c.rgb, vec3(1.0), u_flash), c.a * u_alpha);
}`;
const VS_MESH = `
attribute vec3 a_pos; attribute vec3 a_nrm; attribute vec2 a_uv;
uniform mat4 u_vp; uniform mat4 u_model;
varying vec3 v_w; varying vec3 v_n; varying vec2 v_uv;
void main() {
  vec4 w = u_model * vec4(a_pos, 1.0);
  v_w = w.xyz; v_n = mat3(u_model) * a_nrm; v_uv = a_uv;
  gl_Position = u_vp * w;
}`;
const FS_MESH = `
precision mediump float;
uniform vec4 u_color; uniform vec3 u_light; uniform float u_useTex; uniform sampler2D u_tex;
uniform vec2 u_center; uniform vec2 u_fade; uniform vec3 u_stripe; uniform float u_flash;
varying vec3 v_w; varying vec3 v_n; varying vec2 v_uv;
void main() {
  vec4 c = u_color;
  if (u_useTex > 0.5) c *= texture2D(u_tex, v_uv);
  if (u_stripe.x > 0.0) { if (mod(floor(v_w.z / u_stripe.x), 2.0) > 0.5) c.rgb *= u_stripe.y; }
  float l = 0.62 + 0.38 * max(dot(normalize(v_n), normalize(u_light)), 0.0);
  float d = length(v_w.xz - u_center);
  float a = u_fade.y > u_fade.x ? 1.0 - smoothstep(u_fade.x, u_fade.y, d) : 1.0;
  gl_FragColor = vec4(mix(c.rgb * l, vec3(1.0), u_flash), c.a * a);
}`;

/** GIF animado x sprite GBA 64x64 (que tem ~30% de margem vazia) */
export const ANIMATED_SCALE = 0.7;

const rgb = (hex, a = 1) => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255, a];

export const DEFAULT_LAYOUT = Object.freeze({
  width: 240, height: 160,
  anchors: { p1: [58, 112], p2: [176, 65] }, // mesmos pontos da cena 2D (POS)
  fov: (34 * Math.PI) / 180,
  eye: [0, 2.4, 8], target: [0, 0.4, -2],
});

/**
 * Geometria do palco SEM WebGL (testável no Node): âncoras no chão e "mundo por pixel" de cada lado,
 * para que, na câmera base, cada Pokémon fique exatamente onde e do tamanho que a cena 2D desenha.
 */
export function computeLayout(layout = DEFAULT_LAYOUT) {
  const { width, height, fov, eye, target } = layout;
  const proj = perspective(fov, width / height, 0.1, 200);
  const vp = mul(proj, lookAt(eye, target));
  const fwd = v3.norm(v3.sub(target, eye));
  const sides = {};
  for (const side of ['p1', 'p2']) {
    const [sx, sy] = layout.anchors[side];
    const anchor = unprojectToGround(vp, sx, sy, width, height, 0);
    const depth = v3.dot(v3.sub(anchor, eye), fwd);
    sides[side] = { anchor, wpp: (depth * 2 * Math.tan(fov / 2)) / height };
  }
  return { proj, vp, sides, fwd };
}

/** Transformação de um billboard a partir do proxy 2D (x/y/escala/alfa/flash). Pura: testável. */
export function billboardFromProxy(proxy, base, side, layoutInfo) {
  const { anchor, wpp } = layoutInfo.sides[side];
  if (!proxy || proxy.active === false || proxy.visible === false) return null;
  return {
    offsetRight: (proxy.x - base.x) * wpp,
    offsetUp: -(proxy.y - base.y) * wpp,
    sx: proxy.scaleX ?? 1, sy: proxy.scaleY ?? 1,
    alpha: proxy.alpha ?? 1,
    flash: proxy.isTinted && proxy.tintFill ? 1 : 0,
    anchor, wpp,
  };
}

export class Stage3D {
  /**
   * @param {{ quality?: number, doc?: Document, layout?: object }} opts quality = pixels físicos por pixel lógico
   */
  constructor({ quality = 2, doc = globalThis.document, layout = DEFAULT_LAYOUT } = {}) {
    this.layout = layout;
    this.canvas = doc.createElement('canvas');
    this.setQuality(quality);
    const opts = { alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: true, antialias: false, depth: true };
    this.gl = this.canvas.getContext('webgl', opts) || this.canvas.getContext('experimental-webgl', opts);
    if (!this.gl) throw new Error('WebGL indisponível');
    this.info = computeLayout(layout);
    this.mons = { p1: null, p2: null };
    this.draws = { p1: null, p2: null };
    this.cam = { intro: null, shake: null, focus: null };
    this.lost = false;
    this.disposed = false;
    this.lastNow = 0;
    this.stats = { frames: 0, uploads: 0 };
    this.initGL();
  }

  get active() { return !this.disposed && !this.lost && !this.gl.isContextLost(); }

  /** troca os pixels físicos por pixel lógico (1..6) sem perder o que está em cena. Retorna true se mudou. */
  setQuality(quality) {
    const q = Math.max(1, Math.min(6, Math.round(quality) || 1));
    if (q === this.quality) return false;
    this.quality = q;
    this.canvas.width = this.layout.width * q;
    this.canvas.height = this.layout.height * q;
    return true;
  }

  // ------------------------------------------------------------ recursos GL
  initGL() {
    const gl = this.gl;
    this.progTex = program(gl, VS_TEX, FS_TEX);
    this.progMesh = program(gl, VS_MESH, FS_MESH);
    this.quadBuf = gl.createBuffer(); // 4 vértices dinâmicos (pos+uv)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, 4 * 5 * 4, gl.DYNAMIC_DRAW);
    this.disc = uploadMesh(gl, discMesh(48));
    this.shadowTex = texFromRGBA(gl, radialRGBA(32), 32, 32, false);
    // dados de CPU guardados => reenvia tudo depois de perder o contexto
    for (const side of ['p1', 'p2']) {
      const m = this.mons[side];
      if (m) this.uploadMon(m);
    }
  }

  restore() {
    if (this.disposed) return;
    this.lost = false;
    this.initGL();
  }

  markLost() { this.lost = true; }

  // ------------------------------------------------------------ Pokémon
  /** Sprite estático (imagem/canvas do Phaser). */
  setStatic(side, key, image) {
    if (!image) return;
    this.freeMon(this.mons[side]);
    const m = { side, kind: 'billboard', key, image, w: image.width, h: image.height, frames: [{ uv: [0, 0, 1, 1], delay: 1e9 }], t: 0, fi: 0 };
    this.mons[side] = m;
    this.uploadMon(m);
  }

  /** GIF animado já decodificado (decodeGif). `scale`: os GIFs vêm recortados (sem a margem dos sprites GBA). */
  setAnimated(side, key, gif, { scale = ANIMATED_SCALE } = {}) {
    const { width: w, height: h, frames } = gif;
    const cols = Math.max(1, Math.min(frames.length, Math.floor(2048 / w)));
    const rows = Math.ceil(frames.length / cols);
    const aw = cols * w; const ah = rows * h;
    const atlas = new Uint8Array(aw * ah * 4);
    const fr = frames.map((f, i) => {
      const cx = (i % cols) * w; const cy = Math.floor(i / cols) * h;
      for (let y = 0; y < h; y++) atlas.set(f.rgba.subarray(y * w * 4, (y + 1) * w * 4), ((cy + y) * aw + cx) * 4);
      return { uv: [cx / aw, cy / ah, (cx + w) / aw, (cy + h) / ah], delay: f.delay };
    });
    this.freeMon(this.mons[side]);
    const m = { side, kind: 'billboard', key, animated: true, atlas, aw, ah, w, h, scale, frames: fr, t: 0, fi: 0 };
    this.mons[side] = m;
    this.uploadMon(m);
  }

  /** Malha .glb já lida (parseGlb). `height` = altura em pixels lógicos na câmera base. */
  setMesh(side, key, model, { height = 56, yaw = 0 } = {}) {
    this.freeMon(this.mons[side]);
    const m = { side, kind: 'mesh', key, model, height, yaw };
    this.mons[side] = m;
    this.uploadMon(m);
  }

  clearMon(side) { this.freeMon(this.mons[side]); this.mons[side] = null; this.draws[side] = null; }

  /** solta as texturas/buffers de GPU de um Pokémon (os dados de CPU ficam para reenvio) */
  freeMon(m) {
    if (!m || this.gl.isContextLost()) return;
    const gl = this.gl;
    if (m.tex) gl.deleteTexture(m.tex);
    for (const g of m.gpu || []) {
      for (const b of [g.pos, g.nrm, g.uv, g.idx]) if (b) gl.deleteBuffer(b);
      if (g.tex) gl.deleteTexture(g.tex);
    }
    m.tex = null; m.gpu = null;
  }

  uploadMon(m) {
    const gl = this.gl;
    this.stats.uploads++;
    if (m.kind === 'mesh') {
      m.gpu = m.model.primitives.map((p) => ({ ...uploadMesh(gl, p), color: p.color || [1, 1, 1, 1], tex: p.image ? texFromImage(gl, p.image, true) : null }));
      return;
    }
    m.tex = m.animated ? texFromRGBA(gl, m.atlas, m.aw, m.ah, true) : texFromImage(gl, m.image, true);
  }

  /** Copia o estado do sprite 2D (proxy) para o lado. `base` = posição de repouso {x,y}. */
  syncProxy(side, proxy, base) {
    const m = this.mons[side];
    if (!m) { this.draws[side] = null; return; }
    if (m.kind === 'billboard' && !m.animated && proxy?.texture && proxy.texture.key !== m.key) {
      this.setStatic(side, proxy.texture.key, proxy.texture.getSourceImage());
    }
    this.draws[side] = billboardFromProxy(proxy, base, side, this.info);
  }

  // ------------------------------------------------------------ câmera
  intro(dur = 1400) { this.cam.intro = { t0: null, dur }; }
  shake(amp = 0.12, dur = 260) { this.cam.shake = { t0: null, dur, amp }; }
  focus(side, dur = 420) { this.cam.focus = { t0: null, dur, side }; }

  cameraAt(now) {
    const L = this.layout;
    let eye = [...L.eye]; let target = [...L.target];
    const step = (a) => { if (a && a.t0 == null) a.t0 = now; return a ? Math.min(1, (now - a.t0) / a.dur) : 1; };
    // balanço lento (o palco "respira")
    eye[0] += Math.sin(now / 2600) * 0.22;
    eye[1] += Math.sin(now / 3700) * 0.05;
    if (this.cam.intro) {
      const t = step(this.cam.intro);
      const k = 1 - easeOutCubic(t);
      const ang = -0.75 * k; // gira em volta do alvo
      const rel = v3.sub(eye, target);
      const c = Math.cos(ang); const s = Math.sin(ang);
      eye = v3.add(target, [rel[0] * c - rel[2] * s, rel[1] + 1.6 * k, (rel[0] * s + rel[2] * c) * (1 + 0.35 * k)]);
      if (t >= 1) this.cam.intro = null;
    }
    if (this.cam.focus) {
      const t = step(this.cam.focus);
      const k = Math.sin(Math.PI * t) * 0.3;
      const a = this.info.sides[this.cam.focus.side].anchor;
      target = v3.lerp(target, [a[0], 0.6, a[2]], k);
      eye = v3.lerp(eye, v3.lerp(eye, a, 0.25), k);
      if (t >= 1) this.cam.focus = null;
    }
    if (this.cam.shake) {
      const t = step(this.cam.shake);
      const amp = this.cam.shake.amp * (1 - t);
      eye = v3.add(eye, [Math.sin(now * 0.09) * amp, Math.cos(now * 0.11) * amp * 0.6, 0]);
      if (t >= 1) this.cam.shake = null;
    }
    return { eye, target };
  }

  // ------------------------------------------------------------ desenho
  render(now) {
    if (!this.active) return false;
    const gl = this.gl;
    const dt = this.lastNow ? Math.min(100, now - this.lastNow) : 16;
    this.lastNow = now;
    const { eye, target } = this.cameraAt(now);
    const vp = mul(this.info.proj, lookAt(eye, target));
    this.stats.frames++;

    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    const { p1, p2 } = this.info.sides;
    const center = v3.lerp(p1.anchor, p2.anchor, 0.5);
    const far = v3.len(v3.sub(p2.anchor, center));
    // chão: disco grande com faixas, some suavemente depois do lado inimigo
    this.drawMesh(vp, this.disc, translateScale([center[0], 0, center[2]], [far * 3, 1, far * 3]), rgb(0x84cc6c), {
      center, fade: [far + 2.5, far + 9], stripe: [1.1, 0.92, 0],
    });
    // plataformas
    for (const side of ['p2', 'p1']) {
      const s = this.info.sides[side];
      const r = s.wpp * (side === 'p1' ? 64 : 48);
      this.drawMesh(vp, this.disc, translateScale([s.anchor[0], 0.01, s.anchor[2]], [r * 1.06, 1, r * 1.06 * 0.62]), rgb(0x508838));
      this.drawMesh(vp, this.disc, translateScale([s.anchor[0], 0.03, s.anchor[2]], [r, 1, r * 0.58]), rgb(0xa8d878));
    }
    // sombras (sem escrever profundidade)
    gl.depthMask(false);
    for (const side of ['p2', 'p1']) this.drawShadow(vp, side);
    gl.depthMask(true);
    // Pokémon do mais longe para o mais perto
    const order = ['p1', 'p2'].map((side) => ({ side, d: v3.len(v3.sub(this.info.sides[side].anchor, eye)) })).sort((a, b) => b.d - a.d);
    for (const { side } of order) this.drawMon(vp, eye, side, dt);
    gl.disable(gl.DEPTH_TEST);
    return true;
  }

  drawMesh(vp, mesh, model, color, { center = [0, 0, 0], fade = [0, 0], stripe = [0, 0, 0], tex = null, flash = 0 } = {}) {
    const gl = this.gl; const p = this.progMesh;
    gl.useProgram(p.prog);
    gl.uniformMatrix4fv(p.u.u_vp, false, vp);
    gl.uniformMatrix4fv(p.u.u_model, false, model);
    gl.uniform4fv(p.u.u_color, color);
    gl.uniform3fv(p.u.u_light, [0.4, 1, 0.6]);
    gl.uniform2f(p.u.u_center, center[0], center[2]);
    gl.uniform2fv(p.u.u_fade, fade);
    gl.uniform3fv(p.u.u_stripe, stripe);
    gl.uniform1f(p.u.u_flash, flash);
    gl.uniform1f(p.u.u_useTex, tex ? 1 : 0);
    if (tex) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(p.u.u_tex, 0); }
    bindAttr(gl, p, 'a_pos', mesh.pos, 3);
    bindAttr(gl, p, 'a_nrm', mesh.nrm, 3);
    bindAttr(gl, p, 'a_uv', mesh.uv, 2);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.idx);
    gl.drawElements(gl.TRIANGLES, mesh.count, mesh.idxType, 0);
  }

  drawQuad(vp, corners, tex, uv, alpha, flash, cut) {
    const gl = this.gl; const p = this.progTex;
    const data = new Float32Array(20);
    const uvs = [[0, 1], [1, 1], [0, 0], [1, 0]];
    corners.forEach((c, i) => data.set([c[0], c[1], c[2], uvs[i][0], uvs[i][1]], i * 5));
    gl.useProgram(p.prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
    gl.enableVertexAttribArray(p.a.a_pos); gl.vertexAttribPointer(p.a.a_pos, 3, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(p.a.a_uv); gl.vertexAttribPointer(p.a.a_uv, 2, gl.FLOAT, false, 20, 12);
    gl.uniformMatrix4fv(p.u.u_vp, false, vp);
    gl.uniform4fv(p.u.u_uv, uv);
    gl.uniform1f(p.u.u_alpha, alpha);
    gl.uniform1f(p.u.u_flash, flash);
    gl.uniform1f(p.u.u_cut, cut);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(p.u.u_tex, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  drawShadow(vp, side) {
    const d = this.draws[side]; const m = this.mons[side];
    if (!d || !m) return;
    const sink = Math.max(0, -d.offsetUp);
    const lift = Math.max(0, d.offsetUp);
    const a = d.alpha * Math.max(0, 1 - sink / (d.wpp * 30)) * Math.max(0.3, 1 - lift / (d.wpp * 60));
    if (a <= 0.02) return;
    const w = (m.kind === 'mesh' ? m.height * 0.8 : m.w * (m.scale || 1)) * d.wpp * d.sx * 0.55;
    const c = [d.anchor[0] + d.offsetRight, 0.05, d.anchor[2]];
    const dz = w * 0.38;
    this.drawQuad(vp, [[c[0] - w, c[1], c[2] + dz], [c[0] + w, c[1], c[2] + dz], [c[0] - w, c[1], c[2] - dz], [c[0] + w, c[1], c[2] - dz]],
      this.shadowTex, [0, 0, 1, 1], 0.38 * a, 0, 0.01);
  }

  drawMon(vp, eye, side, dt) {
    const d = this.draws[side]; const m = this.mons[side];
    if (!d || !m || d.alpha <= 0.01) return;
    const base = [d.anchor[0], 0, d.anchor[2]];
    const toCam = v3.sub(eye, base);
    const right = v3.norm([toCam[2], 0, -toCam[0]]);
    const foot = v3.add(v3.add(base, v3.scale(right, d.offsetRight)), [0, d.offsetUp, 0]);
    if (m.kind === 'mesh') {
      const s = (m.height * d.wpp * d.sy) / (m.model.size[1] || 1);
      const yaw = Math.atan2(toCam[0], toCam[2]) + m.yaw;
      for (const g of m.gpu) this.drawMesh(vp, g, modelMatrix(foot, yaw, s, m.model), g.color, { tex: g.tex, flash: d.flash });
      return;
    }
    if (m.frames.length > 1) {
      m.t += dt;
      while (m.t >= m.frames[m.fi].delay) { m.t -= m.frames[m.fi].delay; m.fi = (m.fi + 1) % m.frames.length; }
    }
    const k = m.scale || 1;
    const hw = (m.w * k * d.wpp * d.sx) / 2; const h = m.h * k * d.wpp * d.sy;
    const l = v3.sub(foot, v3.scale(right, hw)); const r = v3.add(foot, v3.scale(right, hw));
    this.drawQuad(vp, [l, r, v3.add(l, [0, h, 0]), v3.add(r, [0, h, 0])], m.tex, m.frames[m.fi].uv, d.alpha, d.flash, 0.5);
  }

  /** onde um lado aparece na tela agora (pixels lógicos) — QA/testes */
  screenOf(side, now = this.lastNow) {
    const { eye, target } = this.cameraAt(now);
    const vp = mul(this.info.proj, lookAt(eye, target));
    return project(vp, this.info.sides[side].anchor, this.layout.width, this.layout.height);
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.mons = { p1: null, p2: null };
    try { this.gl.getExtension('WEBGL_lose_context')?.loseContext(); } catch { /* ok */ }
  }
}

// ------------------------------------------------------------ utilidades GL
function shader(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error('shader: ' + gl.getShaderInfoLog(s));
  return s;
}
function program(gl, vs, fs) {
  const prog = gl.createProgram();
  gl.attachShader(prog, shader(gl, gl.VERTEX_SHADER, vs));
  gl.attachShader(prog, shader(gl, gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('programa: ' + gl.getProgramInfoLog(prog));
  const u = {}; const a = {};
  for (let i = 0, n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS) || 0; i < n; i++) { const info = gl.getActiveUniform(prog, i); u[info.name] = gl.getUniformLocation(prog, info.name); }
  for (let i = 0, n = gl.getProgramParameter(prog, gl.ACTIVE_ATTRIBUTES) || 0; i < n; i++) { const info = gl.getActiveAttrib(prog, i); a[info.name] = gl.getAttribLocation(prog, info.name); }
  return { prog, u, a };
}
function bindAttr(gl, p, name, buf, size) {
  const loc = p.a[name];
  if (loc === undefined || loc < 0) return;
  if (!buf) { gl.disableVertexAttribArray(loc); gl.vertexAttrib4f(loc, 0, 1, 0, 0); return; }
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
}
function uploadMesh(gl, m) {
  const mk = (data) => { if (!data) return null; const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; };
  const idx = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idx);
  let indices = m.indices;
  let idxType = gl.UNSIGNED_SHORT;
  if (indices instanceof Uint32Array) {
    if (gl.getExtension('OES_element_index_uint')) idxType = gl.UNSIGNED_INT; else indices = new Uint16Array(indices);
  } else if (indices instanceof Uint8Array) idxType = gl.UNSIGNED_BYTE;
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  return { pos: mk(m.positions), nrm: mk(m.normals), uv: mk(m.uvs), idx, count: indices.length, idxType };
}
function texParams(gl) {
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}
function texFromRGBA(gl, data, w, h) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  texParams(gl);
  return t;
}
function texFromImage(gl, img) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  texParams(gl);
  return t;
}
function radialRGBA(n) {
  const d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const r = Math.hypot(x - n / 2 + 0.5, y - n / 2 + 0.5) / (n / 2);
    d.set([20, 40, 20, Math.round(255 * Math.max(0, 1 - r) ** 0.7)], (y * n + x) * 4);
  }
  return d;
}
/** disco unitário no plano XZ (raio 1), normal para cima */
export function discMesh(seg) {
  const positions = [0, 0, 0]; const normals = [0, 1, 0]; const uvs = [0.5, 0.5]; const indices = [];
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI * 2;
    positions.push(Math.cos(a), 0, Math.sin(a)); normals.push(0, 1, 0); uvs.push(0.5 + Math.cos(a) / 2, 0.5 + Math.sin(a) / 2);
    if (i > 0) indices.push(0, i, i + 1);
  }
  return { positions: new Float32Array(positions), normals: new Float32Array(normals), uvs: new Float32Array(uvs), indices: new Uint16Array(indices) };
}
function translateScale(t, s) {
  return new Float32Array([s[0], 0, 0, 0, 0, s[1], 0, 0, 0, 0, s[2], 0, t[0], t[1], t[2], 1]);
}
/** modelo .glb: centraliza em x/z, pé no chão, escala uniforme e gira para a câmera */
function modelMatrix(foot, yaw, s, model) {
  const c = Math.cos(yaw); const sn = Math.sin(yaw);
  const [mx, my, mz] = model.min; const [sx, , sz] = model.size;
  const ox = -(mx + sx / 2); const oy = -my; const oz = -(mz + sz / 2);
  // M = T(foot) * R(yaw) * S(s) * T(offset)
  const m = new Float32Array([c * s, 0, -sn * s, 0, 0, s, 0, 0, sn * s, 0, c * s, 0, 0, 0, 0, 1]);
  m[12] = foot[0] + (c * ox + sn * oz) * s;
  m[13] = foot[1] + oy * s;
  m[14] = foot[2] + (-sn * ox + c * oz) * s;
  return m;
}
