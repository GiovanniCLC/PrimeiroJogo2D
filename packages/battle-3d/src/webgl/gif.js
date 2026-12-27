// Decodificador de GIF animado (GIF87a/89a) puro JS: devolve os quadros já compostos em RGBA.
// Sem DOM: roda no navegador e no Node (testes). Usado para os "modelos" animados do Showdown.

/**
 * @param {ArrayBuffer|Uint8Array} input
 * @returns {{ width:number, height:number, frames: Array<{ rgba: Uint8ClampedArray, delay:number }> }}
 *   delay em ms (mínimo 20ms, como os navegadores; 0/10 viram 100ms)
 */
export function decodeGif(input) {
  const b = ArrayBuffer.isView(input) ? new Uint8Array(input.buffer, input.byteOffset, input.byteLength) : new Uint8Array(input);
  let p = 0;
  const u8 = () => b[p++];
  const u16 = () => { const v = b[p] | (b[p + 1] << 8); p += 2; return v; };
  const sig = String.fromCharCode(...b.subarray(0, 6));
  if (sig !== 'GIF89a' && sig !== 'GIF87a') throw new Error('não é um GIF');
  p = 6;
  const width = u16();
  const height = u16();
  const packed = u8();
  u8(); // índice de fundo (ignorado: fundo transparente)
  u8(); // aspecto
  let gct = null;
  if (packed & 0x80) { gct = b.subarray(p, p + 3 * (1 << ((packed & 7) + 1))); p += gct.length; }

  const canvas = new Uint8ClampedArray(width * height * 4);
  const frames = [];
  let gce = { disposal: 0, transparent: -1, delay: 0 };

  const readSubBlocks = () => {
    const parts = []; let total = 0;
    for (let len = u8(); len > 0; len = u8()) { parts.push(b.subarray(p, p + len)); p += len; total += len; }
    const out = new Uint8Array(total); let o = 0;
    for (const s of parts) { out.set(s, o); o += s.length; }
    return out;
  };

  while (p < b.length) {
    const block = u8();
    if (block === 0x3b) break; // trailer
    if (block === 0x21) {
      const label = u8();
      if (label === 0xf9) {
        u8(); // tamanho (4)
        const pk = u8();
        const delay = u16();
        const ti = u8();
        u8(); // terminador
        gce = { disposal: (pk >> 2) & 7, transparent: pk & 1 ? ti : -1, delay };
      } else readSubBlocks();
      continue;
    }
    if (block !== 0x2c) throw new Error(`bloco GIF inválido 0x${block?.toString(16)} em ${p - 1}`);
    const fx = u16(); const fy = u16(); const fw = u16(); const fh = u16();
    const ipk = u8();
    let pal = gct;
    if (ipk & 0x80) { pal = b.subarray(p, p + 3 * (1 << ((ipk & 7) + 1))); p += pal.length; }
    const interlaced = !!(ipk & 0x40);
    const minCode = u8();
    const idx = lzw(readSubBlocks(), minCode, fw * fh);

    const before = gce.disposal === 3 ? canvas.slice() : null;
    const rowOrder = interlaced ? interlaceRows(fh) : null;
    for (let r = 0; r < fh; r++) {
      const y = fy + (rowOrder ? rowOrder[r] : r);
      if (y >= height) continue;
      for (let x = 0; x < fw; x++) {
        const cx = fx + x;
        if (cx >= width) continue;
        const ci = idx[r * fw + x];
        if (ci === gce.transparent || !pal || ci * 3 + 2 >= pal.length) continue;
        const o = (y * width + cx) * 4;
        canvas[o] = pal[ci * 3]; canvas[o + 1] = pal[ci * 3 + 1]; canvas[o + 2] = pal[ci * 3 + 2]; canvas[o + 3] = 255;
      }
    }
    const d = gce.delay * 10;
    frames.push({ rgba: canvas.slice(), delay: d <= 10 ? 100 : Math.max(20, d) });
    if (gce.disposal === 2) {
      for (let y = fy; y < Math.min(height, fy + fh); y++) canvas.fill(0, (y * width + fx) * 4, (y * width + Math.min(width, fx + fw)) * 4);
    } else if (gce.disposal === 3 && before) canvas.set(before);
    gce = { disposal: 0, transparent: -1, delay: 0 };
  }
  if (!frames.length) throw new Error('GIF sem quadros');
  return { width, height, frames };
}

/** ordem das linhas num GIF entrelaçado: índice do dado -> linha real */
function interlaceRows(h) {
  const rows = [];
  for (const [start, step] of [[0, 8], [4, 8], [2, 4], [1, 2]]) for (let y = start; y < h; y += step) rows.push(y);
  return rows;
}

function lzw(data, minCode, count) {
  const out = new Uint8Array(count);
  const clear = 1 << minCode;
  const eoi = clear + 1;
  let size = minCode + 1;
  let next = eoi + 1;
  const prefix = new Int16Array(4096);
  const suffix = new Uint8Array(4096);
  const first = new Uint8Array(4096);
  const stack = new Uint8Array(4097);
  for (let i = 0; i < clear; i++) { prefix[i] = -1; suffix[i] = i; first[i] = i; }
  let prev = -1; let o = 0;
  let bits = 0; let acc = 0; let di = 0;
  while (o < count) {
    while (bits < size) {
      if (di >= data.length) return out; // dados acabaram: o resto fica 0
      acc |= data[di++] << bits; bits += 8;
    }
    const code = acc & ((1 << size) - 1);
    acc >>>= size; bits -= size;
    if (code === clear) { size = minCode + 1; next = eoi + 1; prev = -1; continue; }
    if (code === eoi) break;
    let c = code; let sp = 0;
    if (prev === -1) { out[o++] = suffix[code]; prev = code; continue; }
    if (code >= next) { stack[sp++] = first[prev]; c = prev; } // KwKwK
    while (c >= clear) { stack[sp++] = suffix[c]; c = prefix[c]; }
    stack[sp++] = suffix[c];
    const head = suffix[c];
    while (sp > 0 && o < count) out[o++] = stack[--sp];
    if (next < 4096) { prefix[next] = prev; suffix[next] = head; first[next] = first[prev]; next++; if (next === 1 << size && size < 12) size++; }
    prev = code;
  }
  return out;
}

/** caixa com pixels visíveis (alpha>0) em todos os quadros: para recortar/ancorar no chão */
export function opaqueBounds({ width, height, frames }) {
  let x0 = width; let y0 = height; let x1 = -1; let y1 = -1;
  for (const f of frames) {
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      if (f.rgba[(y * width + x) * 4 + 3]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
  }
  return x1 < 0 ? { x: 0, y: 0, w: width, h: height } : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
