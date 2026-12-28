// PNG mínimo (RGBA 8 bits) e uma tela de pixels para desenhar por código. Sem dependências.
import zlib from 'node:zlib';

const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

/** cor '#rrggbb' ou '#rrggbbaa' -> [r,g,b,a] */
export function hex(s) {
  const h = s.replace('#', '');
  return [0, 2, 4, 6].map((i) => (i < h.length ? parseInt(h.slice(i, i + 2), 16) : 255));
}
export const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

export class Pix {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint8Array(w * h * 4); }
  inb(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  get(x, y) { if (!this.inb(x, y)) return [0, 0, 0, 0]; const i = (y * this.w + x) * 4; return [...this.d.subarray(i, i + 4)]; }
  set(x, y, c) {
    if (!c || !this.inb(x, y)) return this;
    x |= 0; y |= 0;
    const i = (y * this.w + x) * 4;
    const a = (c[3] ?? 255) / 255;
    if (a >= 1 || this.d[i + 3] === 0) { this.d.set([c[0], c[1], c[2], c[3] ?? 255], i); return this; }
    for (let k = 0; k < 3; k++) this.d[i + k] = Math.round(this.d[i + k] * (1 - a) + c[k] * a);
    this.d[i + 3] = Math.max(this.d[i + 3], c[3]);
    return this;
  }
  rect(x, y, w, h, c) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, c); return this; }
  fill(fn) { for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) this.set(x, y, fn(x, y)); return this; }
  blit(p, ox = 0, oy = 0) { for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) { const c = p.get(x, y); if (c[3]) this.set(ox + x, oy + y, c); } return this; }
  copy() { const p = new Pix(this.w, this.h); p.d.set(this.d); return p; }
  flipX() { const p = new Pix(this.w, this.h); for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) p.set(this.w - 1 - x, y, this.get(x, y)); return p; }
  circle(cx, cy, r, c) { for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) this.set(x, y, c); return this; }
  /** desenho por linhas de texto: cada letra vira uma cor da legenda ('.' = vazio) */
  art(rows, legend, ox = 0, oy = 0) {
    rows.forEach((row, y) => [...row].forEach((ch, x) => { if (legend[ch]) this.set(ox + x, oy + y, legend[ch]); }));
    return this;
  }
  png() {
    const raw = Buffer.alloc((this.w * 4 + 1) * this.h);
    for (let y = 0; y < this.h; y++) {
      raw[y * (this.w * 4 + 1)] = 0;
      Buffer.from(this.d.buffer, y * this.w * 4, this.w * 4).copy(raw, y * (this.w * 4 + 1) + 1);
    }
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(this.w, 0); ihdr.writeUInt32BE(this.h, 4);
    ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
    return Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
    ]);
  }
}

/** gerador pseudo-aleatório determinístico (mulberry32) */
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const seedOf = (s) => { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; };

/** atlas JSON-hash (formato do Phaser/TexturePacker) a partir de {nome: Pix} com quadros do mesmo tamanho */
export function packAtlas(frames, { cols = 16, image = 'atlas.png' } = {}) {
  const names = Object.keys(frames);
  const fw = Math.max(...names.map((n) => frames[n].w)); const fh = Math.max(...names.map((n) => frames[n].h));
  const rows = Math.ceil(names.length / cols);
  const sheet = new Pix(Math.min(cols, names.length) * fw, rows * fh);
  const json = { frames: {}, meta: { app: 'tools/art/generate.mjs', image, size: { w: sheet.w, h: sheet.h }, scale: '1' } };
  names.forEach((n, i) => {
    const x = (i % cols) * fw; const y = Math.floor(i / cols) * fh; const p = frames[n];
    sheet.blit(p, x, y);
    json.frames[n] = { frame: { x, y, w: p.w, h: p.h }, rotated: false, trimmed: false, spriteSourceSize: { x: 0, y: 0, w: p.w, h: p.h }, sourceSize: { w: p.w, h: p.h } };
  });
  return { sheet, json };
}
