// Tiles 32x32 (o dobro de detalhe do 16x16; ADR-0015) no estilo "vila aconchegante":
// cores quentes, contorno marrom, luz vinda de cima/esquerda, texturas com ruído periódico (emendam sem costura).
// Arte 100% original, desenhada por código. Terrenos com borda automática ganham 16 variantes:
//   <textura>_n<máscara>, máscara = N1 + E2 + S4 + W8 (bit ligado = vizinho do mesmo grupo).
import { Pix, hex, mix, rng, seedOf } from './png.mjs';

export const T = 32;
const C = (s) => hex(s);
export const PAL = {
  OL: C('#2b1d16'),
  G: ['#2f6a2c', '#3f8a34', '#53a23c', '#6bb848', '#8fcf5c', '#b6e27a'].map(C),
  TG: ['#1d4f26', '#27662c', '#348236', '#4b9e3e', '#73bd52', '#a2d873'].map(C),
  P: ['#6a4426', '#875a33', '#a5733f', '#bf8d52', '#d6a96d', '#e9c793'].map(C),
  A: ['#1f4f80', '#2766a0', '#3584c0', '#55a6da', '#88c9ec', '#cfeefb'].map(C),
  L: ['#173a22', '#1f4f28', '#2b672f', '#3d8236', '#579f40', '#7dbb55', '#a6d474'].map(C),
  LO: C('#14301c'),
  TR: ['#3e2616', '#5a3a22', '#74502f', '#8f6840', '#a98254'].map(C),
  W: ['#4e2e1a', '#6d4427', '#8c5a34', '#a87245', '#c48d5a', '#dcab77'].map(C),
  R: ['#4f2227', '#74302f', '#963f37', '#b55443', '#cf6e52', '#e69172'].map(C),
  S: ['#3f414e', '#5c606f', '#7c8190', '#a0a5b2', '#c4c8d1', '#e6e8ec'].map(C),
  CL: ['#4a3226', '#654535', '#825c46', '#a0775a', '#bd9874', '#d6b896'].map(C),
  F: ['#7a4a28', '#965d33', '#b07240', '#c68a52', '#d9a468', '#e9be86'].map(C),
  WP: ['#b9a27c', '#d4bf98', '#e6d6b4', '#f3e9d2', '#fbf6ea'].map(C),
  CV: ['#231b19', '#352a26', '#4a3b34', '#614e43', '#7c6455', '#9a806c'].map(C),
  FL: {
    pink: C('#f584a8'), pinkL: C('#ffc2d4'), pinkD: C('#c94f7c'), yel: C('#fadc50'), yelL: C('#fff3a8'), yelD: C('#d79a24'),
    blu: C('#82b8f2'), bluL: C('#cfe4ff'), bluD: C('#4b74c2'), wht: C('#fffaf0'), whtD: C('#d9d0c0'), red: C('#e2483e'), redD: C('#9e2a2a'),
    org: C('#f09a3a'), orgD: C('#b8641e'),
  },
};
const { OL, G, TG, P, A, L, LO, TR, W, R, S, CL, F, WP, CV, FL } = PAL;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = (arr, t) => arr[clamp(Math.round(t), 0, arr.length - 1)];

// ------------------------------------------------------------------ ruído
const hash = (x, y, s = 0) => { let h = (x * 374761393 + y * 668265263 + s * 2246822519) >>> 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** ruído de valor periódico no tile (emenda com o vizinho): cell = tamanho da célula em px (divisor de 32) */
function vnoise(x, y, cell, seed) {
  const n = T / cell;
  const gx = x / cell; const gy = y / cell;
  const x0 = Math.floor(gx); const y0 = Math.floor(gy);
  const fx = gx - x0; const fy = gy - y0;
  const sx = fx * fx * (3 - 2 * fx); const sy = fy * fy * (3 - 2 * fy);
  const v = (i, j) => hash(((i % n) + n) % n, ((j % n) + n) % n, seed);
  const a = v(x0, y0) + (v(x0 + 1, y0) - v(x0, y0)) * sx;
  const b = v(x0, y0 + 1) + (v(x0 + 1, y0 + 1) - v(x0, y0 + 1)) * sx;
  return a + (b - a) * sy;
}
const fbm = (x, y, seed) => vnoise(x, y, 16, seed) * 0.5 + vnoise(x, y, 8, seed + 1) * 0.3 + vnoise(x, y, 4, seed + 2) * 0.2;
/** pontilhado ordenado 4x4: transição suave entre dois tons sem misturar cores */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const dither = (x, y, t) => t > BAYER[(y & 3) * 4 + (x & 3)];
/** tom de uma rampa com pontilhado entre degraus */
function ramp(pal, t, x, y) {
  const v = clamp(t, 0, 1) * (pal.length - 1);
  const i = Math.floor(v);
  return dither(x, y, v - i) ? pal[Math.min(pal.length - 1, i + 1)] : pal[i];
}

// ------------------------------------------------------------------ camadas com contorno
/** contorno de 1px em volta do que está pintado na camada (só por fora) */
function outline(p, c = OL, { diag = false } = {}) {
  const q = p.copy();
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    if (p.get(x, y)[3]) continue;
    const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    if (diag) nb.push([1, 1], [-1, -1], [1, -1], [-1, 1]);
    if (nb.some(([dx, dy]) => p.get(x + dx, y + dy)[3] > 0)) q.set(x, y, c);
  }
  return q;
}
/** sombra elíptica suave no chão */
function shadow(p, cx, cy, rx, ry, a = 0.32) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
    const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
    if (d <= 1) p.set(x, y, [24, 40, 20, Math.round(255 * a * (d > 0.7 ? 0.6 : 1))]);
  }
}
/** esfera iluminada de cima/esquerda: devolve 0..1 para (dx,dy) relativo ao centro, raio r */
function sphere(dx, dy, r) {
  const nx = dx / r; const ny = dy / r;
  const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
  return clamp(0.5 + (-0.55 * nx - 0.65 * ny + 0.55 * nz) * 0.6, 0, 1);
}

// ------------------------------------------------------------------ grama
/** folhinha de grama: 3-4px, escura na base e clara na ponta */
function blade(p, x, y, h = 3, lean = 0, pal = G) {
  for (let k = 0; k < h; k++) {
    const xx = x + Math.round((lean * k) / h);
    p.set(xx, y - k, k === 0 ? pal[1] : k === h - 1 ? pal[4] : pal[3]);
  }
}
function tuft(p, x, y, pal = G) {
  blade(p, x - 2, y, 3, -1, pal); blade(p, x, y, 4, 0, pal); blade(p, x + 2, y, 3, 1, pal); blade(p, x + 1, y, 2, 0, pal);
}
function daisy(p, x, y, petal = FL.wht, petalD = FL.whtD, mid = FL.yel) {
  p.set(x, y - 1, petal).set(x - 1, y, petal).set(x + 1, y, petalD).set(x, y + 1, petalD).set(x, y, mid);
  p.set(x, y + 2, G[1]);
}
export function grassBase(seed = 7) {
  const p = new Pix(T, T);
  p.fill((x, y) => {
    const n = fbm(x, y, seed);
    const t = 0.28 + n * 0.5 + (hash(x, y, seed + 9) - 0.5) * 0.12;
    return ramp([G[1], G[2], G[3]], t, x, y);
  });
  // brilho miúdo e marquinhas de folha espalhadas
  const r = rng(seedOf(`gb${seed}`));
  for (let i = 0; i < 14; i++) {
    const x = Math.floor(r() * T); const y = Math.floor(r() * T);
    p.set(x, y, G[4]); p.set(x, y + 1, G[2]);
  }
  for (let i = 0; i < 10; i++) {
    const x = Math.floor(r() * T); const y = Math.floor(r() * T);
    p.set(x, y, G[1]).set(x + 1, y - 1, G[1]);
  }
  return p;
}
export function grass(variant = 0) {
  const p = grassBase(7);
  const r = rng(seedOf(`grass${variant}`));
  const spots = (n) => Array.from({ length: n }, () => [3 + Math.floor(r() * 26), 4 + Math.floor(r() * 26)]);
  switch (variant % 8) {
    case 0: for (const [x, y] of spots(3)) tuft(p, x, y); break;
    case 1: for (const [x, y] of spots(6)) tuft(p, x, y); break;
    case 2: for (const [x, y] of spots(2)) tuft(p, x, y); for (const [x, y] of spots(3)) daisy(p, x, y); break;
    case 3: // pedrinhas
      for (const [x, y] of spots(3)) { p.set(x, y, S[3]).set(x + 1, y, S[4]).set(x, y + 1, S[2]).set(x + 1, y + 1, S[2]).set(x + 2, y + 1, mix(G[1], OL, 0.3)); }
      tuft(p, 8, 24); break;
    case 4: // trevos
      for (const [x, y] of spots(3)) { for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0]]) p.set(x + dx, y + dy, G[4]).set(x + dx, y + dy + 1, G[3]); p.set(x, y + 1, G[1]); }
      break;
    case 5: for (const [x, y] of spots(2)) daisy(p, x, y, FL.yel, FL.yelD, FL.org); tuft(p, 20, 12); break;
    case 6: // cogumelo
      p.set(14, 20, FL.red).set(15, 20, FL.red).set(16, 20, FL.redD).set(13, 21, FL.red).set(14, 21, FL.wht).set(15, 21, FL.red).set(16, 21, FL.red).set(17, 21, FL.redD);
      p.set(14, 22, WP[3]).set(15, 22, WP[3]).set(16, 22, WP[1]).set(15, 23, WP[2]).set(13, 23, G[1]).set(17, 23, G[1]);
      tuft(p, 6, 10); break;
    default: for (const [x, y] of spots(2)) daisy(p, x, y, FL.blu, FL.bluD, FL.wht); for (const [x, y] of spots(2)) tuft(p, x, y);
  }
  return p;
}

// ------------------------------------------------------------------ bordas automáticas
const TAU = Math.PI * 2;
/** ondulação periódica da borda (emenda entre tiles vizinhos com a mesma borda aberta) */
const wob = (t, seed = 0) => 1.6 + Math.sin((t / T) * TAU * 2 + seed) * 1.1 + Math.sin((t / T) * TAU * 3 + seed * 2.3) * 0.6;
/** distância (px) até a borda aberta mais próxima, com ondulação e cantos arredondados; >= 0 = dentro */
function edgeDist(mask, x, y, depth = 1, round = 8, seed = 0) {
  const ds = [];
  if (!(mask & 1)) ds.push(['n', y - depth * wob(x, seed)]);
  if (!(mask & 4)) ds.push(['s', T - 1 - y - depth * wob(x + 7, seed)]);
  if (!(mask & 8)) ds.push(['w', x - depth * wob(y + 3, seed)]);
  if (!(mask & 2)) ds.push(['e', T - 1 - x - depth * wob(y + 11, seed)]);
  if (!ds.length) return 99;
  ds.sort((a, b) => a[1] - b[1]);
  const [a, b] = ds;
  const adj = b && ((a[0] === 'n' || a[0] === 's') !== (b[0] === 'n' || b[0] === 's'));
  if (adj && a[1] < round && b[1] < round) return round - Math.hypot(round - a[1], round - b[1]);
  return a[1];
}
/** pontas de grama caindo por cima da borda (de fora para dentro) */
function overhang(p, mask, dist, seed) {
  const r = rng(seed);
  for (let x = 0; x < T; x++) for (let y = 0; y < T; y++) {
    const d = dist(x, y);
    if (d < 0 && d > -1.2 && dist(x, y + 1) >= 0 && r() < 0.45) { p.set(x, y + 1, G[2]); if (r() < 0.5) p.set(x, y + 2, G[1]); }
  }
  for (let x = 0; x < T; x++) for (let y = 0; y < T; y++) {
    const d = dist(x, y);
    if (d >= 0 && d < 1 && dist(x, y - 1) < 0) p.set(x, y, mix(p.get(x, y), OL, 0.45));
  }
}

export function path(mask) {
  const p = grass(0);
  const dist = (x, y) => edgeDist(mask, x, y, 1.3, 8, 1);
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const d = dist(x, y);
    if (d < -1) continue;
    if (d < 0) { p.set(x, y, mix(G[1], P[1], 0.35)); continue; }
    const n = fbm(x, y, 3);
    let c = ramp([P[1], P[2], P[3], P[4]], 0.2 + n * 0.75, x, y);
    if (d < 1.2) c = P[1]; else if (d < 2.4) c = dither(x, y, 0.5) ? P[2] : P[1];
    p.set(x, y, c);
  }
  // pedrinhas e marcas
  const r = rng(seedOf(`path${mask}`));
  for (let i = 0; i < 7; i++) {
    const x = 3 + Math.floor(r() * 26); const y = 3 + Math.floor(r() * 26);
    if (dist(x, y) < 3 || dist(x + 2, y + 2) < 3) continue;
    if (r() < 0.5) { p.set(x, y, P[5]).set(x + 1, y, P[4]).set(x, y + 1, P[3]).set(x + 1, y + 1, P[1]).set(x + 2, y + 1, P[0]); } else { p.set(x, y, S[4]).set(x + 1, y, S[3]).set(x + 1, y + 1, S[1]).set(x, y + 1, S[2]); }
  }
  for (let i = 0; i < 4; i++) { const x = 4 + Math.floor(r() * 24); const y = 4 + Math.floor(r() * 24); if (dist(x, y) > 3) p.set(x, y, P[0]).set(x + 1, y, P[1]); }
  overhang(p, mask, dist, seedOf(`ph${mask}`));
  return p;
}

export function water(mask, frame = 0) {
  const p = grass(0);
  const dist = (x, y) => edgeDist(mask, x, y, 1.5, 9, 2);
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const d = dist(x, y);
    if (d < -3) continue;
    if (d < 0) { p.set(x, y, d < -1.8 ? mix(G[1], P[1], 0.5) : d < -0.8 ? P[2] : P[1]); continue; } // margem de terra molhada
    const n = fbm(x + frame * 4, y, 11);
    let c;
    if (d < 1) c = A[5];
    else if (d < 2.2) c = A[4];
    else if (d < 4.5) c = dither(x, y, (4.5 - d) / 2.3) ? A[3] : A[2];
    else c = ramp([A[0], A[1], A[2]], 0.35 + n * 0.75 - Math.min(0.25, (d - 4.5) * 0.03), x, y);
    p.set(x, y, c);
  }
  // reflexos (tracinhos claros) que andam entre os quadros
  const r = rng(seedOf(`wv${frame}`));
  for (let i = 0; i < 9; i++) {
    const x = Math.floor(r() * T); const y = Math.floor(r() * T); const len = 2 + Math.floor(r() * 4);
    if (dist(x, y) < 5 || dist(x + len, y) < 5) continue;
    for (let k = 0; k < len; k++) p.set(x + k, y, k === 0 || k === len - 1 ? A[3] : A[4]);
    if (len > 3) p.set(x + 1, y - 1, A[5]);
  }
  for (const [x, y] of frame ? [[8, 9], [23, 20]] : [[20, 7], [9, 22]]) if (dist(x, y) > 5) p.set(x, y, A[5]).set(x + 1, y, A[5]).set(x, y + 1, A[4]);
  return p;
}

/** touceiras de capim alto, de trás para frente; frame 1 balança as pontas */
export function tall(mask, frame = 0) {
  const p = grass(0);
  const dist = (x, y) => edgeDist(mask, x, y, 0.9, 6, 3);
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const d = dist(x, y);
    if (d >= 1) p.set(x, y, ramp([TG[1], TG[2], TG[3]], 0.25 + fbm(x, y, 17) * 0.6, x, y));
    else if (d >= -0.5) p.set(x, y, TG[0]);
  }
  const wrap = (v) => ((v % T) + T) % T;
  const inside = (x, y) => dist(wrap(x), wrap(y)) >= -0.5;
  const sway = frame ? 1 : 0;
  // grade de touceiras (5 por linha, linhas desencontradas); cada uma com 7 lâminas
  // 2ª passada: as pontas da 1ª fileira que saem por cima reaparecem embaixo POR CIMA da última fileira
  for (const [pass, row] of [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4], [1, 0]]) {
    for (let col = 0; col < 5; col++) {
      const bx = Math.round(col * 6.4 + (row & 1) * 3.2 + (hash(col, row, 5) - 0.5) * 2);
      const by = Math.round(row * 6.4 + 4 + (hash(row, col, 6) - 0.5) * 2);
      if (!inside(bx, by)) continue;
      const blades = [[-3, 6, -2], [-2, 8, -1], [-1, 10, 0], [0, 11, 0], [1, 9, 1], [2, 8, 1], [3, 6, 2]];
      for (const [dx, h, lean] of blades) {
        for (let k = 0; k < h; k++) {
          const t = k / (h - 1);
          const xx = bx + dx + Math.round(lean * t * t * 1.4 + (k >= h - 3 ? sway * (dx >= 0 ? 1 : -1) * (k - (h - 3)) * 0.5 : 0));
          const yy = by - k;
          if (!inside(xx, yy)) continue;
          if (pass === 1 && yy >= 0) continue;
          const tone = t < 0.15 ? TG[0] : t < 0.45 ? (dx < 0 ? TG[1] : TG[2]) : t < 0.8 ? TG[3] : (dx <= 0 ? TG[4] : TG[5]);
          p.set(wrap(xx), wrap(yy), tone);
        }
      }
    }
  }
  return p;
}

// ------------------------------------------------------------------ floresta
export function tree(mask) {
  const p = grass(1);
  const N = mask & 1, E = mask & 2, Sb = mask & 4, Wb = mask & 8;
  const openS = !Sb;
  // copas redondas em favo (linhas alternadas deslocadas 8px), pintadas de trás (cima) para frente (baixo):
  // a de baixo cobre a de cima e o contorno fica recortado, como folhagem de verdade
  const crowns = [];
  [-8, 8, 24, 40].forEach((cy, ri) => {
    const odd = ((cy + 64) / 16) % 2;
    for (const cx0 of [-16, 0, 16, 32, 48]) {
      const cx = cx0 + (odd ? 8 : 0);
      if (cx < -6 && !Wb) continue; if (cx > T + 6 && !E) continue;
      if (cy < 0 && !N) continue; if (cy > T && !Sb) continue;
      let yy = cy;
      if (openS && cy === 24) yy = 13;
      if (!N && cy === 8) yy = 12;
      const k = [((cx + 64) % 32), ((cy + 64) % 32)];
      crowns.push({ cx: cx + (hash(k[0], k[1], 5) - 0.5) * 3, cy: yy + (hash(k[0], k[1], 6) - 0.5) * 3, r: 10.5 + hash(k[0], k[1], 7) * 2.2, s: hash(k[0], k[1], 8) });
    }
  });
  crowns.sort((a, b) => a.cy - b.cy);
  if (openS) {
    shadow(p, 16, 29, 13, 3.2, 0.42);
    for (let y = 16; y <= 30; y++) {
      const flare = y > 26 ? (y - 26) : 0;
      for (let x = 12 - flare; x <= 19 + flare; x++) {
        const t = (x - (12 - flare)) / (7 + flare * 2);
        let c = t < 0.2 ? TR[3] : t < 0.55 ? TR[2] : t < 0.85 ? TR[1] : TR[0];
        if ((x * 3 + (y >> 2)) % 5 === 0 && t > 0.15 && t < 0.9) c = TR[0];
        p.set(x, y, c);
      }
      p.set(11 - flare, y, OL); p.set(20 + flare, y, OL);
    }
    for (let x = 8; x <= 23; x++) p.set(x, 31, OL);
  }
  const lay = new Pix(T, T);
  for (const c of crowns) {
    for (let y = Math.floor(c.cy - c.r - 1); y <= c.cy + c.r + 1; y++) for (let x = Math.floor(c.cx - c.r - 1); x <= c.cx + c.r + 1; x++) {
      if (x < 0 || y < 0 || x >= T || y >= T) continue;
      const dx = x - c.cx; const dy = y - c.cy;
      const rr = c.r + (vnoise(x, y, 4, 9) - 0.5) * 2.2; // borda de folhas irregular
      const d = Math.hypot(dx, dy);
      if (d > rr) continue;
      if (d > rr - 1.1) { lay.set(x, y, LO); continue; }
      let t = sphere(dx, dy, rr) * 0.95 - 0.08 + (vnoise(x, y, 4, 19) - 0.5) * 0.3 + (c.s - 0.5) * 0.1;
      if (d > rr - 3 && dy > 0) t -= 0.22; // sombra própria embaixo
      let col = ramp(L.slice(0, 7), t, x, y);
      // folhinhas: pequenos arcos claros em cima, pontinhos escuros embaixo
      const lh = hash(x, y, 13);
      if (lh < 0.07 && t > 0.5) { col = L[6]; }
      else if (lh > 0.95 && t < 0.55) col = L[0];
      lay.set(x, y, col);
    }
  }
  p.blit(lay, 0, 0);
  return p;
}

// ------------------------------------------------------------------ construções
export function roof(mask) {
  const p = new Pix(T, T);
  const RH = 8; const RW = 8;
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const row = Math.floor(y / RH); const ry = y % RH;
    const off = (row & 1) * (RW / 2);
    const col = Math.floor((x + off) / RW); const rx = (x + off) % RW;
    const tone = hash(((col % 4) + 4) % 4, row, 2);
    // telha com ponta arredondada: a borda de baixo é um arco; o que fica abaixo do arco é a sombra da fileira de cima
    const arc = 6.2 - ((rx - 3.5) ** 2) / 5.5;
    let c;
    if (ry > arc + 0.6) c = R[0];
    else if (ry > arc - 0.6) c = R[1];
    else {
      const t = 0.55 + (tone - 0.5) * 0.35 - ry * 0.05 + (rx < 2 ? 0.12 : rx > 5 ? -0.12 : 0);
      c = ramp([R[2], R[3], R[4], R[5]], t, x, y);
      if (ry === 0) c = mix(c, R[0], 0.35);
    }
    p.set(x, y, c);
  }
  if (!(mask & 1)) { // cumeeira
    p.rect(0, 0, T, 1, OL).rect(0, 1, T, 2, R[5]).rect(0, 3, T, 2, R[2]).rect(0, 5, T, 1, R[0]);
    for (let x = 4; x < T; x += 8) p.set(x, 2, R[3]).set(x, 3, R[1]).set(x, 4, R[1]);
  }
  if (!(mask & 4)) { // beiral de madeira
    p.rect(0, T - 6, T, 1, R[0]).rect(0, T - 5, T, 2, W[4]).rect(0, T - 3, T, 1, W[2]).rect(0, T - 2, T, 1, W[1]).rect(0, T - 1, T, 1, OL);
    for (let x = 2; x < T; x += 6) p.set(x, T - 4, W[2]);
  }
  if (!(mask & 8)) p.rect(0, 0, 1, T, OL).rect(1, 0, 2, T, W[4]).rect(3, 0, 1, T, W[1]);
  if (!(mask & 2)) p.rect(T - 1, 0, 1, T, OL).rect(T - 3, 0, 2, T, W[2]).rect(T - 4, 0, 1, T, W[1]);
  return p;
}

/** tábuas horizontais de madeira (paredes de fora) */
function siding(mask) {
  const p = new Pix(T, T);
  const PH = 8;
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const row = Math.floor(y / PH); const ry = y % PH;
    const grain = vnoise(x * 0.5 + row * 7, ry * 3, 8, 4);
    let c = ramp([W[2], W[3], W[4]], 0.35 + grain * 0.6, x, y);
    if (ry === 0) c = W[5];
    if (ry === 1) c = mix(c, W[5], 0.3);
    if (ry === PH - 2) c = W[2];
    if (ry === PH - 1) c = W[0];
    const joint = (row * 13) % T;
    if (x === joint && ry < PH - 1) c = W[1];
    if (hash(x >> 1, y >> 1, 4) < 0.02 && ry > 1 && ry < PH - 2) c = W[1]; // nó da madeira
    p.set(x, y, c);
  }
  if (!(mask & 1)) for (let y = 0; y < 3; y++) p.rect(0, y, T, 1, [30, 18, 10, 150 - y * 45]); // sombra do beiral
  if (!(mask & 8)) { p.rect(0, 0, 1, T, OL).rect(1, 0, 3, T, W[4]).rect(1, 0, 1, T, W[5]).rect(4, 0, 1, T, W[1]); }
  if (!(mask & 2)) { p.rect(T - 1, 0, 1, T, OL).rect(T - 4, 0, 3, T, W[2]).rect(T - 2, 0, 1, T, W[1]).rect(T - 5, 0, 1, T, W[1]); }
  if (!(mask & 4)) { // alicerce de pedra
    for (let y = T - 5; y < T; y++) for (let x = 0; x < T; x++) {
      const sx = (x + (y > T - 3 ? 3 : 0)) % 7;
      p.set(x, y, sx === 0 || y === T - 3 ? S[1] : y === T - 5 ? S[4] : S[3]);
    }
    p.rect(0, T - 1, T, 1, OL);
  }
  return p;
}
export const wall = (mask) => siding(mask);
function windowAt(p, x0, y0, w, h, shutters = R[3]) {
  // persianas
  p.rect(x0 - 5, y0, 4, h, OL).rect(x0 - 4, y0 + 1, 2, h - 2, shutters).rect(x0 - 4, y0 + 1, 1, h - 2, mix(shutters, WP[4], 0.3));
  p.rect(x0 + w + 1, y0, 4, h, OL).rect(x0 + w + 2, y0 + 1, 2, h - 2, mix(shutters, OL, 0.25)).rect(x0 + w + 3, y0 + 1, 1, h - 2, mix(shutters, OL, 0.4));
  for (let y = y0 + 3; y < y0 + h - 2; y += 3) { p.set(x0 - 4, y, mix(shutters, OL, 0.4)); p.set(x0 + w + 2, y, mix(shutters, OL, 0.55)); }
  // moldura e vidro com reflexo diagonal
  p.rect(x0 - 1, y0 - 1, w + 2, h + 2, OL).rect(x0, y0, w, h, WP[3]);
  for (let y = y0 + 1; y < y0 + h - 1; y++) for (let x = x0 + 1; x < x0 + w - 1; x++) {
    const t = (y - y0) / h;
    let c = t < 0.5 ? A[3] : A[2];
    if ((x - x0) + (y - y0) > 3 && (x - x0) + (y - y0) < 6) c = A[5];
    if ((x - x0) + (y - y0) === 8) c = A[4];
    p.set(x, y, c);
  }
  const mx = x0 + Math.floor(w / 2); const my = y0 + Math.floor(h / 2);
  p.rect(mx, y0, 1, h, WP[2]).rect(x0, my, w, 1, WP[2]);
  // floreira
  p.rect(x0 - 2, y0 + h + 1, w + 4, 1, OL).rect(x0 - 2, y0 + h + 2, w + 4, 3, W[1]).rect(x0 - 2, y0 + h + 2, w + 4, 1, W[3]).rect(x0 - 2, y0 + h + 5, w + 4, 1, OL);
  const cols = [FL.pink, FL.yel, FL.wht, FL.pink, FL.red, FL.yel];
  for (let i = 0; i < w + 2; i += 2) {
    const x = x0 - 1 + i;
    p.set(x, y0 + h, L[4]).set(x + 1, y0 + h, L[3]).set(x, y0 + h - 1, cols[i % cols.length]).set(x + 1, y0 + h + 1, L[2]);
  }
}
export function house(mask) {
  const p = siding(mask);
  windowAt(p, 10, 6, 12, 11);
  return p;
}
export function door(mask) {
  const p = siding(mask);
  // batente e porta de tábuas com arco
  p.rect(7, 3, 18, 29, OL).rect(8, 4, 16, 28, W[1]);
  for (let y = 4; y < T; y++) for (let x = 9; x < 23; x++) {
    const plank = Math.floor((x - 9) / 4);
    let c = plank % 2 ? W[2] : W[3];
    if ((x - 9) % 4 === 0) c = W[0];
    if (vnoise(x, y * 0.4, 8, 30 + plank) > 0.7) c = mix(c, W[4], 0.4);
    p.set(x, y, c);
  }
  for (let x = 9; x < 23; x++) { p.set(x, 4, W[4]); p.set(x, 5, W[3]); }
  p.rect(9, 12, 14, 2, W[0]).rect(9, 24, 14, 2, W[0]); // travessas
  // janelinha
  p.rect(12, 7, 8, 4, OL).rect(13, 8, 6, 2, A[3]).set(13, 8, A[5]).set(14, 8, A[5]).rect(16, 7, 1, 4, OL);
  // maçaneta
  p.set(20, 18, FL.yelD).set(20, 17, FL.yel).set(21, 18, OL);
  // degrau de pedra
  p.rect(5, T - 3, 22, 3, OL).rect(6, T - 3, 20, 2, S[3]).rect(6, T - 3, 20, 1, S[4]);
  // lampião ao lado
  p.rect(3, 9, 3, 1, OL).rect(2, 10, 5, 6, OL).rect(3, 11, 3, 4, FL.yel).set(3, 11, FL.yelL).rect(3, 16, 3, 1, OL);
  return p;
}

export function fence(mask) {
  const p = grass(0);
  const post = (x0) => {
    shadow(p, x0 + 4, 27, 5, 1.6, 0.35);
    const lay = new Pix(T, T);
    lay.rect(x0 + 1, 7, 6, 20, W[3]).rect(x0 + 1, 7, 2, 20, W[4]).rect(x0 + 5, 7, 2, 20, W[1]);
    lay.rect(x0, 5, 8, 3, W[2]).rect(x0, 5, 8, 1, W[5]).rect(x0 + 1, 6, 6, 1, W[4]); // chapéu do poste
    for (let y = 10; y < 26; y += 5) lay.set(x0 + 3, y, W[1]);
    p.blit(outline(lay), 0, 0);
  };
  const hrail = (x0, x1) => {
    const lay = new Pix(T, T);
    for (const y of [11, 19]) { lay.rect(x0, y, x1 - x0, 4, W[3]).rect(x0, y, x1 - x0, 1, W[5]).rect(x0, y + 3, x1 - x0, 1, W[1]); for (let x = x0 + 2; x < x1; x += 5) lay.set(x, y + 1, W[2]); }
    p.blit(outline(lay), 0, 0);
    for (const y of [16, 24]) for (let x = x0; x < x1; x++) p.set(x, y, [24, 40, 20, 70]);
  };
  if (mask & 8) hrail(0, 13);
  if (mask & 2) hrail(19, T);
  if (mask & 1) { const lay = new Pix(T, T); lay.rect(14, 0, 4, 9, W[3]).rect(14, 0, 1, 9, W[5]).rect(17, 0, 1, 9, W[1]); p.blit(outline(lay), 0, 0); }
  if (mask & 4) { const lay = new Pix(T, T); lay.rect(14, 25, 4, 7, W[3]).rect(14, 25, 1, 7, W[5]).rect(17, 25, 1, 7, W[1]); p.blit(outline(lay), 0, 0); }
  post(12);
  return p;
}

export function flowers(frame = 0) {
  const p = grass(1);
  const o = frame ? 1 : 0;
  const flower = (x, y, c, cl, cd) => {
    // folhas
    p.set(x - 2, y + 3, L[4]).set(x - 1, y + 3, L[3]).set(x + 1, y + 4, L[3]).set(x + 2, y + 3, L[4]).set(x, y + 3, L[2]).set(x, y + 4, L[2]).set(x, y + 2, L[3]);
    // pétalas (5) e miolo
    p.set(x, y - 2, cl).set(x - 1, y - 1, cl).set(x + 1, y - 1, c).set(x - 2, y, c).set(x + 2, y, cd).set(x - 1, y + 1, c).set(x + 1, y + 1, cd).set(x, y - 1, c).set(x - 1, y, c).set(x + 1, y, c).set(x, y + 1, cd);
    p.set(x, y, FL.yel).set(x, y, frame ? FL.yelL : FL.yel);
  };
  const list = [[6, 6, 'pink'], [20, 5, 'wht'], [13, 13, 'blu'], [26, 15, 'pink'], [5, 21, 'yel'], [18, 23, 'wht'], [27, 26, 'blu'], [10, 28, 'pink']];
  for (const [x, y, k] of list) {
    const c = { pink: [FL.pink, FL.pinkL, FL.pinkD], wht: [FL.wht, FL.wht, FL.whtD], blu: [FL.blu, FL.bluL, FL.bluD], yel: [FL.yel, FL.yelL, FL.yelD] }[k];
    flower(x + (k === 'pink' ? o : 0), y + (k === 'blu' ? o : 0), ...c);
  }
  return p;
}
export function sign() {
  const p = grass(0);
  shadow(p, 16, 28, 9, 2, 0.35);
  const lay = new Pix(T, T);
  lay.rect(14, 17, 4, 11, TR[2]).rect(14, 17, 1, 11, TR[3]).rect(17, 17, 1, 11, TR[0]);
  lay.rect(4, 5, 24, 14, W[3]);
  for (let y = 5; y < 19; y++) for (let x = 4; x < 28; x++) {
    const plank = Math.floor((y - 5) / 5);
    let c = vnoise(x * 0.5, y * 2, 8, 40 + plank) > 0.6 ? W[4] : W[3];
    if ((y - 5) % 5 === 4) c = W[1];
    lay.set(x, y, c);
  }
  lay.rect(4, 5, 24, 1, W[5]).rect(4, 18, 24, 1, W[0]);
  lay.rect(8, 8, 14, 1, W[0]).rect(8, 11, 16, 1, W[0]).rect(8, 14, 10, 1, W[0]); // "letras"
  for (const [x, y] of [[5, 6], [26, 6], [5, 17], [26, 17]]) lay.set(x, y, S[3]);
  p.blit(outline(lay), 0, 0);
  return p;
}
export function rock(cave = false) {
  const p = cave ? caveFloor(false) : grass(0);
  shadow(p, 16, 26, 13, 3.5, 0.4);
  const lay = new Pix(T, T);
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const dx = x - 15.5; const dy = (y - 17) * 1.25;
    const rr = 11.5 + (vnoise(x, y, 8, 50) - 0.5) * 2.5;
    if (Math.hypot(dx, dy) > rr || y > 26) continue;
    let t = sphere(dx, dy, rr) + (vnoise(x, y, 4, 51) - 0.5) * 0.25;
    let c = ramp([S[0], S[1], S[2], S[3], S[4], S[5]], t, x, y);
    if (Math.abs(dx - dy * 0.6 - 2) < 0.6 && dy > -4 && dy < 6) c = S[0]; // rachadura
    if (dy < -6 && vnoise(x, y, 4, 52) > 0.55) c = cave ? ramp(CV.slice(2, 6), t, x, y) : vnoise(x, y, 4, 53) > 0.5 ? G[3] : G[2]; // musgo (ou poeira na caverna)
    if (cave) c = mix(c, CV[3], 0.5);
    lay.set(x, y, c);
  }
  p.blit(outline(lay), 0, 0);
  return p;
}
export function cliff(mask) {
  const p = new Pix(T, T);
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const strata = y + vnoise(x, 0, 8, 60) * 4;
    const band = Math.floor(strata / 7);
    const by = strata % 7;
    let t = 0.55 + vnoise(x, y, 4, 61 + band) * 0.3 - (by > 5 ? 0.35 : 0) + (by < 1 ? 0.2 : 0);
    if (vnoise(x, y, 8, 62) > 0.72) t -= 0.25;
    p.set(x, y, ramp(CL.slice(0, 6), t, x, y));
  }
  if (!(mask & 1)) {
    for (let x = 0; x < T; x++) {
      const lip = 5 + Math.round(wob(x, 4));
      for (let y = 0; y < lip; y++) p.set(x, y, ramp([G[2], G[3], G[4]], 0.4 + fbm(x, y, 7) * 0.6 - y * 0.05, x, y));
      p.set(x, lip, G[1]); p.set(x, lip + 1, OL); p.set(x, lip + 2, CL[1]);
      if (hash(x, 0, 63) < 0.35) p.set(x, lip + 1, G[1]).set(x, lip + 2, G[1]);
    }
  }
  if (!(mask & 4)) p.rect(0, T - 2, T, 1, CL[0]).rect(0, T - 1, T, 1, OL);
  if (!(mask & 8)) p.rect(0, 0, 1, T, OL).rect(1, 0, 1, T, CL[5]);
  if (!(mask & 2)) p.rect(T - 1, 0, 1, T, OL).rect(T - 2, 0, 1, T, CL[0]);
  return p;
}
export function bush() {
  const p = grass(0);
  shadow(p, 16, 27, 13, 3, 0.38);
  const lay = new Pix(T, T);
  const clumps = [[10, 18, 8], [22, 18, 8], [16, 12, 8.5], [16, 20, 8]];
  const inB = (x, y) => clumps.some(([cx, cy, r]) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r);
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    if (!inB(x, y) || y > 27) continue;
    let best = clumps[0]; let bd = 1e9;
    for (const c of clumps) { const d = Math.hypot(x - c[0], y - c[1]) / c[2]; if (d < bd) { bd = d; best = c; } }
    const t = sphere(x - best[0], y - best[1], best[2]) + (vnoise(x, y, 4, 70) - 0.5) * 0.3;
    lay.set(x, y, ramp(L.slice(1, 7), t, x, y));
  }
  for (const [x, y] of [[9, 15], [19, 11], [23, 19], [14, 21], [12, 9], [20, 23]]) lay.set(x, y, FL.red).set(x + 1, y, FL.redD).set(x, y + 1, FL.redD).set(x, y - 1, FL.pinkL);
  p.blit(outline(lay, LO), 0, 0);
  return p;
}
export function soil() {
  const p = new Pix(T, T);
  p.fill((x, y) => {
    const fy = y % 8;
    const n = vnoise(x, y, 4, 80);
    if (fy === 0) return P[2];
    if (fy === 1) return dither(x, y, 0.5) ? P[2] : P[1];
    if (fy >= 6) return fy === 7 ? P[0] : mix(P[0], P[1], 0.5);
    return n > 0.62 ? P[2] : mix(P[1], P[0], 0.3 + n * 0.3);
  });
  for (let i = 0; i < 8; i++) { const x = Math.floor(hash(i, 1, 81) * T); const y = Math.floor(hash(i, 2, 81) * T); p.set(x, y, P[3]); }
  return p;
}
export function crops() {
  const p = soil();
  for (const [cx, cy] of [[8, 13], [24, 13], [8, 29], [24, 29]]) {
    // cenoura: rama verde em leque + ombro laranja aparecendo na terra
    p.set(cx - 2, cy - 1, P[0]).set(cx + 3, cy - 1, P[0]);
    p.rect(cx - 1, cy - 2, 3, 2, FL.org).set(cx - 1, cy - 2, FL.yelL).set(cx + 1, cy - 1, FL.orgD);
    const leaves = [[-4, -9, -1], [-2, -11, 0], [0, -12, 0], [2, -11, 0], [4, -9, 1], [-3, -7, -1], [3, -7, 1]];
    for (const [lx, ly] of leaves) {
      const steps = Math.abs(ly) - 2;
      for (let k = 0; k <= steps; k++) {
        const t = k / steps;
        const x = Math.round(cx + lx * t); const y = Math.round(cy - 3 + (ly + 3) * t);
        p.set(x, y, t > 0.75 ? L[6] : t > 0.4 ? L[4] : L[2]);
        if (t > 0.5) p.set(x + 1, y, L[3]);
      }
    }
  }
  return p;
}
export function bridge(mask = 5) {
  const p = water(15, 0);
  const lay = new Pix(T, T);
  const l = mask & 8 ? 0 : 5; const r = mask & 2 ? T : 27;
  for (let y = 0; y < T; y++) for (let x = l; x < r; x++) {
    const plank = Math.floor(y / 5);
    const py = y % 5;
    let c = ramp([W[2], W[3], W[4]], 0.4 + vnoise(x, plank * 3, 8, 90 + plank) * 0.5, x, y);
    if (py === 0) c = W[5];
    if (py === 4) c = W[0];
    if ((x % 16 === 7) && py === 2) c = S[2]; // pregos
    if (x === 0 && (mask & 8)) c = mix(c, W[0], 0.5); // emenda entre tábuas de colunas vizinhas
    lay.set(x, y, c);
  }
  if (!(mask & 8)) { // corrimão oeste
    lay.rect(2, 0, 4, T, W[1]).rect(2, 0, 1, T, W[3]);
    for (const y of [4, 20]) lay.rect(1, y, 6, 6, W[2]).rect(1, y, 6, 1, W[5]);
  }
  if (!(mask & 2)) { // corrimão leste
    lay.rect(26, 0, 4, T, W[1]).rect(29, 0, 1, T, W[0]);
    for (const y of [4, 20]) lay.rect(25, y, 6, 6, W[1]).rect(25, y, 6, 1, W[4]);
  }
  p.blit(lay, 0, 0);
  if (!(mask & 8)) p.rect(1, 0, 1, T, OL);
  if (!(mask & 2)) p.rect(30, 0, 1, T, OL);
  return p;
}

// ------------------------------------------------------------------ interiores
export function floorIn() {
  const p = new Pix(T, T);
  const PH = 8;
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const row = Math.floor(y / PH); const ry = y % PH;
    const seam = (x + row * 11) % T === 0 || (x + row * 11 + 16) % T === 0 && row % 2;
    let c = ramp([F[1], F[2], F[3], F[4]], 0.35 + vnoise(x * 0.3 + row * 5, ry * 2, 8, 100 + row) * 0.55, x, y);
    if (ry === 0) c = F[4];
    if (ry === PH - 1) c = F[0];
    if (seam) c = F[0];
    if (ry === 3 && (x + row * 11 + 3) % T === 0) c = F[0]; // prego
    p.set(x, y, c);
  }
  return p;
}
export function wallIn(mask) {
  const p = new Pix(T, T);
  if (mask & 4) { // parede continua para baixo: topo da parede (viga escura vista de cima)
    p.fill((x, y) => ramp([W[0], W[1], W[2]], 0.3 + vnoise(x, y, 8, 110) * 0.5, x, y));
    if (!(mask & 8)) p.rect(0, 0, 2, T, W[3]);
    if (!(mask & 2)) p.rect(T - 2, 0, 2, T, W[3]);
    if (!(mask & 1)) p.rect(0, 0, T, 2, W[3]);
    return p;
  }
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    let c = WP[2];
    if (x % 8 < 3) c = WP[3];
    if (x % 8 === 3) c = WP[1];
    if (x % 16 === 9 && y % 8 === 4) c = mix(WP[0], R[3], 0.5); // florzinha do papel de parede
    if (x % 16 === 9 && (y % 8 === 3 || y % 8 === 5)) c = mix(WP[1], R[3], 0.25);
    p.set(x, y, c);
  }
  p.rect(0, 0, T, 2, W[1]).rect(0, 2, T, 1, W[3]);
  // lambri
  p.rect(0, 19, T, 1, W[0]).rect(0, 20, T, 2, W[4]).rect(0, 22, T, 8, W[2]);
  for (let x = 2; x < T; x += 8) p.rect(x, 23, 5, 6, W[3]).rect(x, 23, 5, 1, W[1]).rect(x + 4, 23, 1, 6, W[1]);
  p.rect(0, T - 2, T, 2, W[0]);
  return p;
}
export function counter() {
  const p = floorIn();
  p.rect(0, 4, T, 25, OL).rect(0, 5, T, 8, W[4]).rect(0, 5, T, 2, WP[3]).rect(0, 7, T, 1, WP[1]).rect(0, 13, T, 1, W[0]).rect(0, 14, T, 14, W[2]);
  for (let x = 2; x < T; x += 10) p.rect(x, 16, 7, 10, W[1]).rect(x, 16, 7, 1, W[3]).rect(x + 6, 16, 1, 10, W[0]).set(x + 3, 21, FL.yelD);
  return p;
}
export function mat() {
  const p = floorIn();
  p.rect(2, 6, 28, 20, OL).rect(3, 7, 26, 18, R[1]).rect(4, 8, 24, 16, R[3]);
  p.rect(7, 11, 18, 10, A[2]).rect(8, 12, 16, 8, A[3]).rect(11, 14, 10, 4, WP[3]);
  for (let x = 4; x < 28; x += 3) { p.set(x, 9, R[5]); p.set(x, 22, R[5]); }
  for (let x = 3; x < 30; x += 2) { p.set(x, 5, WP[2]); p.set(x, 26, WP[2]); }
  return p;
}
export function table() {
  const p = floorIn();
  shadow(p, 16, 27, 14, 3, 0.35);
  const lay = new Pix(T, T);
  lay.rect(3, 22, 4, 6, W[1]).rect(25, 22, 4, 6, W[0]);
  lay.rect(2, 6, 28, 14, W[3]);
  for (let y = 6; y < 20; y++) for (let x = 2; x < 30; x++) lay.set(x, y, ramp([W[2], W[3], W[4]], 0.4 + vnoise(x * 0.4, y * 2, 8, 120) * 0.5, x, y));
  lay.rect(2, 6, 28, 1, W[5]).rect(2, 18, 28, 4, W[1]).rect(2, 18, 28, 1, W[0]);
  // toalhinha e vaso
  lay.rect(10, 9, 12, 7, WP[3]).rect(10, 15, 12, 1, WP[1]);
  lay.rect(14, 8, 4, 5, A[2]).rect(14, 8, 1, 5, A[4]).set(15, 5, FL.pink).set(16, 4, FL.pinkL).set(17, 5, FL.yel).set(15, 6, L[3]).set(16, 6, L[4]).set(16, 7, L[2]);
  p.blit(outline(lay), 0, 0);
  return p;
}
export function bed() {
  const p = floorIn();
  const lay = new Pix(T, T);
  lay.rect(3, 0, 26, 32, W[2]);
  lay.rect(3, 0, 26, 6, W[3]).rect(3, 0, 26, 1, W[5]).rect(3, 5, 26, 1, W[0]); // cabeceira
  lay.rect(6, 7, 20, 6, WP[4]).rect(6, 11, 20, 2, WP[2]).rect(7, 8, 6, 2, WP[3]); // travesseiro
  // colcha xadrez
  for (let y = 13; y < 30; y++) for (let x = 4; x < 28; x++) {
    const chk = (Math.floor((x - 4) / 4) + Math.floor((y - 13) / 4)) % 2;
    let c = chk ? A[2] : A[3];
    if ((x - 4) % 4 === 0 || (y - 13) % 4 === 0) c = WP[3];
    if (y === 13) c = A[4];
    lay.set(x, y, c);
  }
  lay.rect(4, 29, 24, 1, A[0]);
  p.blit(outline(lay), 0, 0);
  return p;
}
export function bookshelf() {
  const p = new Pix(T, T);
  p.rect(0, 0, T, T, OL).rect(1, 1, 30, 30, W[1]).rect(1, 1, 30, 1, W[4]).rect(2, 2, 1, 28, W[3]);
  const cols = [R[3], A[2], FL.yel, L[4], FL.pink, WP[3], R[2], A[4], F[3]];
  for (const [i0, y0] of [[0, 3], [4, 13], [8, 23]]) {
    let x = 3; let i = i0;
    while (x < 28) {
      const w = 2 + (i % 3 === 0 ? 1 : 0); const h = 7 - (i % 4 === 1 ? 2 : 0) - (i % 5 === 2 ? 1 : 0);
      const c = cols[(i * 7) % cols.length];
      p.rect(x, y0 + 8 - h, w, h, c).rect(x, y0 + 8 - h, 1, h, mix(c, WP[4], 0.35)).rect(x + w - 1, y0 + 8 - h, 1, h, mix(c, OL, 0.3));
      p.set(x, y0 + 9 - h + 2, mix(c, OL, 0.4));
      x += w + (i % 6 === 5 ? 2 : 0); i++;
    }
    p.rect(1, y0 + 8, 30, 2, W[3]).rect(1, y0 + 8, 30, 1, W[4]);
  }
  return p;
}
export function plant() {
  const p = floorIn();
  shadow(p, 16, 28, 9, 2.4, 0.35);
  const lay = new Pix(T, T);
  lay.rect(9, 19, 14, 9, R[3]).rect(9, 19, 14, 2, R[5]).rect(9, 21, 3, 7, R[4]).rect(20, 21, 3, 7, R[2]).rect(10, 27, 12, 1, R[1]);
  const leaves = [[16, 5, 4], [10, 9, 4], [22, 9, 4], [13, 13, 4.5], [20, 14, 4], [8, 15, 3.5], [24, 15, 3.5], [16, 11, 4]];
  for (const [cx, cy, r] of leaves) for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
    if ((x - cx) ** 2 + ((y - cy) * 1.2) ** 2 > r * r) continue;
    lay.set(x, y, ramp(L.slice(1, 7), sphere(x - cx, y - cy, r), x, y));
  }
  p.blit(outline(lay), 0, 0);
  return p;
}
export function healer() {
  const p = floorIn();
  const lay = new Pix(T, T);
  lay.rect(1, 2, 30, 27, WP[4]).rect(1, 2, 30, 2, WP[3]);
  lay.rect(1, 17, 30, 12, FL.pink).rect(1, 17, 30, 2, FL.pinkL).rect(1, 27, 30, 2, FL.pinkD);
  lay.rect(5, 5, 22, 10, OL).rect(6, 6, 20, 8, A[1]).rect(7, 7, 18, 6, A[3]).rect(7, 7, 6, 1, A[5]);
  for (let i = 0; i < 3; i++) {
    const cx = 8 + i * 8; const cy = 22;
    lay.circle(cx, cy, 3, OL).circle(cx, cy, 2.2, FL.red).rect(cx - 2, cy, 5, 2, WP[4]).set(cx - 1, cy - 2, FL.pinkL).rect(cx - 3, cy, 7, 1, OL).set(cx, cy, WP[3]);
  }
  p.blit(outline(lay), 0, 0);
  return p;
}
export function caveFloor(dust = false) {
  const p = new Pix(T, T);
  p.fill((x, y) => ramp([CV[1], CV[2], CV[3]], 0.3 + fbm(x, y, dust ? 131 : 130) * 0.6, x, y));
  const r = rng(seedOf(`cave${dust}`));
  for (let i = 0; i < 6; i++) { const x = Math.floor(r() * 30); const y = Math.floor(r() * 30); p.set(x, y, CV[4]).set(x + 1, y, CV[3]).set(x + 1, y + 1, CV[0]); }
  if (dust) for (let i = 0; i < 14; i++) { const x = Math.floor(r() * 31); const y = Math.floor(r() * 31); p.set(x, y, CV[5]).set(x + 1, y, CV[4]); }
  return p;
}
/** pedras irregulares: Voronoi periódico no tile; devolve {d1, d2, dx, dy, id} do ponto mais perto */
function stones(x, y, seed, cols = 4, rows = 3) {
  let d1 = 1e9; let d2 = 1e9; let best = null;
  for (let j = -1; j <= rows; j++) for (let i = -1; i <= cols; i++) {
    const ii = ((i % cols) + cols) % cols; const jj = ((j % rows) + rows) % rows;
    const px = ((i + 0.5 + (hash(ii, jj, seed) - 0.5) * 0.7) * T) / cols;
    const py = ((j + 0.5 + (hash(ii, jj, seed + 1) - 0.5) * 0.7) * T) / rows;
    const d = Math.hypot((x - px) * 1, (y - py) * 1.25);
    if (d < d1) { d2 = d1; d1 = d; best = { dx: x - px, dy: y - py, id: ii * 7 + jj }; } else if (d < d2) d2 = d;
  }
  return { d1, d2, ...best };
}
export function caveWall(mask) {
  const p = new Pix(T, T);
  if (mask & 4) { // topo da rocha (visto de cima): escuro com blocos
    p.fill((x, y) => {
      const st = stones(x, y, 150, 3, 3);
      if (st.d2 - st.d1 < 1.2) return CV[0];
      return ramp([CV[0], CV[1], CV[2]], 0.35 + sphere(st.dx, st.dy, 9) * 0.5 + (vnoise(x, y, 4, 151) - 0.5) * 0.2, x, y);
    });
    if (!(mask & 8)) p.rect(0, 0, 2, T, CV[3]);
    if (!(mask & 2)) p.rect(T - 2, 0, 2, T, CV[3]);
    return p;
  }
  p.fill((x, y) => {
    const st = stones(x, y, 140);
    if (st.d2 - st.d1 < 1.1) return CV[0];
    const t = sphere(st.dx, st.dy, 8) * 0.85 + hash(st.id, 0, 141) * 0.2 + (vnoise(x, y, 4, 142) - 0.5) * 0.2 - (y > T - 8 ? 0.15 : 0);
    return ramp(CV.slice(1, 6), t, x, y);
  });
  p.rect(0, T - 2, T, 1, CV[0]).rect(0, T - 1, T, 1, OL);
  return p;
}

/**
 * Todos os quadros: nome -> Pix. Nomes base (tile_*) são os que tiles.json usa; os _n<máscara> e _v<n>
 * são escolhidos pelo Overworld conforme os vizinhos/posição. _1 = 2º quadro da animação.
 */
export function allTiles() {
  const out = {};
  const auto = (base, fn, frames = 1) => {
    for (let m = 0; m < 16; m++) for (let f = 0; f < frames; f++) out[`${base}_n${m}${f ? '_1' : ''}`] = fn(m, f);
    out[base] = fn(15, 0);
    if (frames > 1) out[`${base}_1`] = fn(15, 1);
  };
  out.tile_floor = grass(0);
  for (let v = 0; v < 8; v++) out[`tile_floor_v${v}`] = grass(v);
  auto('tile_path', path);
  auto('tile_water', water, 2);
  auto('tile_tall', tall, 2);
  auto('tile_tree', tree);
  auto('tile_roof', roof);
  auto('tile_house', house);
  auto('tile_wall', wall);
  auto('tile_door', door);
  auto('tile_fence', fence);
  out.tile_fence = fence(10);
  auto('tile_cliff', cliff);
  auto('tile_bridge', bridge);
  auto('tile_indoor_wall', wallIn);
  auto('tile_cave_wall', caveWall);
  Object.assign(out, {
    tile_flowers: flowers(0), tile_flowers_1: flowers(1), tile_sign: sign(), tile_rock: rock(),
    tile_bush: bush(), tile_soil: soil(), tile_crops: crops(),
    tile_indoor: floorIn(), tile_counter: counter(), tile_mat: mat(), tile_table: table(), tile_bed: bed(),
    tile_bookshelf: bookshelf(), tile_plant: plant(), tile_healer: healer(),
    tile_cave: caveFloor(false), tile_cave_dust: caveFloor(true), tile_cave_rock: rock(true),
  });
  return out;
}
