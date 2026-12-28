// Tiles 16x16 no estilo "vila aconchegante" (cores quentes, contorno marrom, grama com tufos).
// Arte 100% original, desenhada por código. Terrenos com borda automática ganham 16 variantes:
//   <textura>_n<máscara>, máscara = N1 + E2 + S4 + W8 (bit ligado = vizinho do mesmo grupo).
import { Pix, hex, mix, rng, seedOf } from './png.mjs';

const T = 16;
const C = (s) => hex(s);
export const PAL = {
  OL: C('#2b1d16'),
  G: ['#3d7a2f', '#56993a', '#6fb446', '#93cc58', '#b9e070'].map(C),
  TG: ['#245f2a', '#2f7a31', '#46983a', '#6cb84a', '#9ad468'].map(C),
  P: ['#7a4f2c', '#9a6a3c', '#b8854e', '#d3a66c', '#e8c48e'].map(C),
  A: ['#255a8a', '#2f74ad', '#4a98cf', '#7cc3e8', '#c8ecfa'].map(C),
  L: ['#1d4225', '#285f2c', '#3a7d33', '#559c3d', '#7dbd4f'].map(C),
  LO: C('#173220'),
  TR: ['#4a2e1b', '#6a4426', '#8c5e35'].map(C),
  W: ['#5a3620', '#7c4d2c', '#9e6a3d', '#c08b54', '#dcae76'].map(C),
  R: ['#5e2a2e', '#8a3a36', '#b04e3e', '#d06e4c', '#e8946a'].map(C),
  S: ['#4f5160', '#6f7382', '#9599a6', '#c2c5cd', '#e4e6ea'].map(C),
  CL: ['#5a3d2e', '#7a5640', '#9c7552', '#bf9a6e'].map(C),
  F: ['#8a5530', '#a86c3d', '#c4874f', '#dba56a', '#ecc28c'].map(C),
  WP: ['#c9b48e', '#e2d0a8', '#f2e6c8', '#fbf5e4'].map(C),
  CV: ['#2e2421', '#45362f', '#5e4a3e', '#7a6150', '#9a7f68'].map(C),
  FL: { pink: C('#f07aa0'), pinkD: C('#c24c78'), yel: C('#f8d84a'), yelD: C('#d49a22'), blu: C('#7ab4f0'), bluD: C('#4a78c0'), wht: C('#fff8ec') },
};
const { OL, G, TG, P, A, L, LO, TR, W, R, S, CL, F, WP, CV, FL } = PAL;
const hash = (x, y, s = 0) => { let h = (x * 374761393 + y * 668265263 + s * 2246822519) >>> 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// ------------------------------------------------------------------ grama
function tuft(p, x, y, light = G[3], dark = G[1]) {
  p.set(x - 1, y, dark).set(x, y, dark).set(x + 1, y, dark);
  p.set(x - 1, y - 1, light).set(x + 1, y - 1, light).set(x, y - 2, light);
}
export function grass(variant = 0) {
  const p = new Pix(T, T);
  p.fill((x, y) => {
    const n = hash(x, y, 7);
    if (n < 0.1) return G[1];
    if (n > 0.93) return G[3];
    return G[2];
  });
  const r = rng(seedOf(`grass${variant}`));
  const spots = [[], [[4, 6], [11, 12]], [[3, 11], [12, 5]], [[8, 9]], [[5, 4], [12, 11], [9, 14]], []][variant % 6];
  for (const [x, y] of spots) tuft(p, x, y);
  if (variant === 2) { p.set(9, 9, FL.wht).set(8, 9, FL.yel).set(10, 9, FL.wht).set(9, 8, FL.wht).set(9, 10, FL.wht); }
  if (variant === 3) { p.set(4, 12, S[2]).set(5, 12, S[3]).set(4, 13, S[1]).set(5, 13, S[2]); p.set(12, 4, S[2]).set(12, 5, S[1]); }
  if (variant === 4) for (const [cx, cy] of [[4, 11], [6, 12], [5, 9]]) { p.set(cx, cy, G[4]).set(cx + 1, cy, G[3]).set(cx, cy + 1, G[3]); }
  if (variant === 5) for (let i = 0; i < 3; i++) p.set(2 + Math.floor(r() * 12), 2 + Math.floor(r() * 12), G[4]);
  return p;
}

// ------------------------------------------------------------------ bordas automáticas
const WOB = [2, 2, 3, 3, 2, 2, 1, 2, 2, 3, 2, 2, 3, 2, 2, 2];
/** distância (px) até a borda aberta mais próxima, com ondulação e cantos arredondados; >= 0 = dentro */
function edgeDist(mask, x, y, depth = 1, round = 4) {
  const ds = [];
  if (!(mask & 1)) ds.push(['n', y - depth * WOB[x] * 0.5]);
  if (!(mask & 4)) ds.push(['s', 15 - y - depth * WOB[15 - x] * 0.5]);
  if (!(mask & 8)) ds.push(['w', x - depth * WOB[y] * 0.5]);
  if (!(mask & 2)) ds.push(['e', 15 - x - depth * WOB[15 - y] * 0.5]);
  if (!ds.length) return 99;
  ds.sort((a, b) => a[1] - b[1]);
  const [a, b] = ds;
  const adj = b && ((a[0] === 'n' || a[0] === 's') !== (b[0] === 'n' || b[0] === 's'));
  if (adj && a[1] < round && b[1] < round) return round - Math.hypot(round - a[1], round - b[1]);
  return a[1];
}

export function path(mask) {
  const p = grass(0);
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const d = edgeDist(mask, x, y, 1.2);
    if (d < -0.6) continue;
    if (d < 0) { p.set(x, y, G[1]); continue; }
    const n = hash(x, y, 3);
    let c = n < 0.12 ? P[1] : n > 0.9 ? P[3] : P[2];
    if (d < 1) c = P[0]; else if (d < 2) c = P[1];
    p.set(x, y, c);
  }
  for (const [x, y] of [[4, 5], [11, 10], [7, 13]]) if (edgeDist(mask, x, y, 1.2) > 2) { p.set(x, y, P[4]).set(x + 1, y, P[3]).set(x, y + 1, P[1]); }
  return p;
}

export function water(mask, frame = 0) {
  const p = grass(0);
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const d = edgeDist(mask, x, y, 1.4);
    if (d < -1.4) continue;
    if (d < 0) { p.set(x, y, d < -0.7 ? P[1] : P[0]); continue; }
    let c = d < 1 ? A[4] : d < 2.5 ? A[3] : d < 4 ? A[2] : A[1];
    if (d >= 4 && hash(x >> 2, y >> 2, 11) < 0.25) c = A[0];
    p.set(x, y, c);
  }
  const sp = frame ? [[3, 4], [10, 9], [6, 12], [13, 3]] : [[5, 3], [12, 7], [4, 10], [10, 13]];
  for (const [x, y] of sp) if (edgeDist(mask, x, y, 1.4) > 3) { p.set(x, y, A[4]).set(x + 1, y, A[3]); }
  return p;
}

/** touceira de capim: lâminas que saem de (x,y) para cima; frame 1 balança as pontas */
function blades(p, x, y, frame, inside) {
  const sway = frame ? 1 : 0;
  const lines = [[-2, 4, -1], [-1, 5, 0], [0, 6, 0], [1, 5, 0], [2, 4, 1]];
  for (const [dx, h, lean] of lines) {
    for (let k = 0; k < h; k++) {
      const t = k / (h - 1);
      const xx = x + dx + Math.round(lean * t * 1.5 + (k >= h - 2 ? sway * (dx >= 0 ? 1 : 0) : 0));
      const yy = y - k;
      if (!inside(xx, yy)) continue;
      p.set(xx, yy, k === 0 ? TG[0] : k >= h - 1 ? TG[4] : k >= h - 2 ? TG[3] : dx < 0 ? TG[1] : TG[2]);
    }
  }
}
export function tall(mask, frame = 0) {
  const p = grass(0);
  const inside = (x, y) => x >= 0 && y >= 0 && x < T && y < T && edgeDist(mask, x, y, 0.8, 3) >= 0;
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) if (edgeDist(mask, x, y, 0.8, 3) >= 1) p.set(x, y, hash(x, y, 17) < 0.3 ? TG[1] : mix(TG[1], G[1], 0.5));
  for (const [x, y] of [[3, 6], [11, 5], [7, 10], [14, 11], [2, 14], [10, 15], [6, 2], [14, 1]]) blades(p, x, y, frame, inside);
  return p;
}

// ------------------------------------------------------------------ floresta
export function tree(mask) {
  const p = grass(5);
  const N = mask & 1, E = mask & 2, Sb = mask & 4, Wb = mask & 8;
  const openS = !Sb;
  const centers = [];
  for (const cy of [-4, 4, 12, 20]) for (const cx of [-4, 4, 12, 20]) {
    if (cx < 0 && !Wb) continue; if (cx > 16 && !E) continue;
    if (cy < 0 && !N) continue; if (cy > 16 && !Sb) continue;
    let yy = cy;
    if (openS && cy === 12) yy = 8;
    if (!N && cy === 4) yy = 6;
    centers.push([cx + (hash(cx, cy, 5) - 0.5) * 1.5, yy]);
  }
  const R0 = 6.2;
  const inside = (x, y) => centers.some(([cx, cy]) => (x - cx) ** 2 + (y - cy) ** 2 <= R0 * R0);
  if (openS) {
    // tronco e sombra no chão
    for (let x = 3; x <= 12; x++) for (let y = 13; y <= 15; y++) if (((x - 7.5) / 5) ** 2 + ((y - 14.5) / 1.8) ** 2 <= 1) p.set(x, y, mix(G[1], G[0], 0.5));
    p.rect(6, 9, 4, 6, TR[1]).rect(6, 9, 1, 6, TR[0]).rect(8, 10, 1, 4, TR[2]);
    p.set(5, 14, TR[0]).set(10, 14, TR[0]).rect(5, 15, 6, 1, OL);
    p.rect(5, 9, 1, 5, OL).rect(10, 9, 1, 5, OL);
  }
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    if (!inside(x, y)) continue;
    let best = null; let bd = 1e9;
    for (const [cx, cy] of centers) { const dd = (x - cx) ** 2 + (y - cy) ** 2; if (dd < bd) { bd = dd; best = [x - cx, y - cy]; } }
    const [dx, dy] = best;
    let c = L[2];
    if (dx + dy < -6) c = L[4]; else if (dx + dy < -2.5) c = L[3]; else if (dx + dy > 5) c = L[0]; else if (dx + dy > 2) c = L[1];
    if (hash(x, y, 9) < 0.08) c = L[Math.max(0, L.indexOf(c) - 1)];
    const edge = !inside(x, y - 1) || !inside(x, y + 1) || !inside(x - 1, y) || !inside(x + 1, y);
    p.set(x, y, edge ? LO : c);
  }
  return p;
}

// ------------------------------------------------------------------ construções
export function roof(mask) {
  const p = new Pix(T, T);
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const row = Math.floor(y / 4); const ry = y % 4;
    const off = (row & 1) * 2;
    let c = R[2];
    if (ry === 0) c = R[3]; else if (ry === 3) c = R[0]; else if ((x + off) % 4 === 0) c = R[1];
    if (ry === 1 && hash(x, row, 2) < 0.1) c = R[4];
    p.set(x, y, c);
  }
  if (!(mask & 1)) { p.rect(0, 0, 16, 1, OL).rect(0, 1, 16, 1, R[4]).rect(0, 2, 16, 1, R[1]); }
  if (!(mask & 4)) { p.rect(0, 13, 16, 1, W[3]).rect(0, 14, 16, 1, W[1]).rect(0, 15, 16, 1, OL); }
  if (!(mask & 8)) { p.rect(0, 0, 1, 16, OL).rect(1, 0, 1, 16, W[3]).rect(2, 0, 1, 16, W[1]); }
  if (!(mask & 2)) { p.rect(15, 0, 1, 16, OL).rect(14, 0, 1, 16, W[1]).rect(13, 0, 1, 16, W[2]); }
  return p;
}

function siding(mask) {
  const p = new Pix(T, T);
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const ry = y % 4;
    let c = ry === 0 ? W[4] : ry === 3 ? W[1] : W[3];
    if (ry === 2 && hash(x >> 1, y >> 2, 4) < 0.15) c = W[2];
    p.set(x, y, c);
  }
  if (!(mask & 1)) p.rect(0, 0, 16, 2, mix(W[1], OL, 0.4));
  if (!(mask & 8)) p.rect(0, 0, 1, 16, OL).rect(1, 0, 2, 16, W[2]).rect(1, 0, 1, 16, W[3]);
  if (!(mask & 2)) p.rect(15, 0, 1, 16, OL).rect(13, 0, 2, 16, W[2]).rect(14, 0, 1, 16, W[1]);
  if (!(mask & 4)) p.rect(0, 15, 16, 1, S[1]);
  return p;
}
export const wall = (mask) => siding(mask);
export function house(mask) {
  const p = siding(mask);
  p.rect(4, 3, 8, 8, OL).rect(5, 4, 6, 6, A[2]);
  p.rect(5, 4, 3, 3, A[3]).set(5, 4, A[4]).set(6, 4, A[4]).set(5, 5, A[4]);
  p.rect(5, 7, 6, 1, WP[2]).rect(7, 4, 1, 6, WP[2]);
  p.rect(3, 11, 10, 1, OL).rect(4, 11, 8, 1, W[4]);
  p.rect(4, 12, 8, 2, W[1]).rect(4, 14, 8, 1, OL);
  for (const [x, c] of [[5, FL.pink], [7, FL.yel], [9, FL.pink], [10, FL.wht]]) p.set(x, 11, c).set(x, 10, G[2]);
  return p;
}
export function door(mask) {
  const p = siding(mask);
  p.rect(3, 1, 10, 15, OL).rect(4, 2, 8, 14, W[1]);
  for (let x = 4; x < 12; x += 2) p.rect(x, 2, 1, 14, W[0]);
  p.rect(4, 2, 8, 1, W[2]).rect(5, 4, 6, 3, mix(A[2], W[1], 0.3)).rect(5, 4, 6, 1, OL);
  p.set(10, 9, FL.yel).set(10, 10, FL.yelD);
  p.rect(2, 15, 12, 1, S[2]).rect(3, 15, 10, 1, S[3]);
  return p;
}

export function fence(mask) {
  const p = grass(0);
  const post = (x0) => { p.rect(x0, 4, 4, 10, OL).rect(x0 + 1, 5, 2, 8, W[3]).rect(x0 + 1, 5, 2, 1, W[4]).rect(x0 + 2, 6, 1, 6, W[2]); p.rect(x0, 14, 4, 1, G[0]); };
  const hrail = (x0, x1) => { for (const y of [6, 10]) { p.rect(x0, y, x1 - x0, 3, OL).rect(x0, y + 1, x1 - x0, 1, W[3]); } };
  if (mask & 8) hrail(0, 7);
  if (mask & 2) hrail(9, 16);
  if (mask & 1) p.rect(7, 0, 2, 5, OL).rect(7, 0, 1, 5, W[3]);
  if (mask & 4) p.rect(7, 13, 2, 3, OL).rect(7, 13, 1, 3, W[3]);
  post(6);
  return p;
}

export function flowers(frame = 0) {
  const p = grass(1);
  const put = (x, y, c, d) => { p.set(x, y, FL.yel); p.set(x - 1, y, c).set(x + 1, y, c).set(x, y - 1, c).set(x, y + 1, d); p.set(x, y + 2, G[1]); };
  const o = frame ? 1 : 0;
  put(3 + o, 3, FL.pink, FL.pinkD); put(11, 4 + o, FL.wht, FL.blu); put(6, 9, FL.blu, FL.bluD);
  put(13 - o, 11, FL.pink, FL.pinkD); put(3, 13, FL.wht, FL.yelD); put(9 + o, 13, FL.yel, FL.yelD);
  return p;
}
export function sign() {
  const p = grass(0);
  p.rect(7, 9, 2, 6, OL).rect(7, 9, 1, 5, W[2]);
  p.rect(2, 3, 12, 7, OL).rect(3, 4, 10, 5, W[3]).rect(3, 4, 10, 1, W[4]).rect(3, 8, 10, 1, W[1]);
  p.rect(5, 5, 6, 1, W[0]).rect(5, 7, 4, 1, W[0]);
  p.rect(5, 15, 6, 1, G[0]);
  return p;
}
export function rock() {
  const p = grass(0);
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const d = ((x - 7.5) / 6.5) ** 2 + ((y - 9) / 5.5) ** 2;
    if (d > 1) { if (((x - 7.5) / 7) ** 2 + ((y - 13.5) / 2.2) ** 2 <= 1) p.set(x, y, G[1]); continue; }
    const edge = d > 0.8;
    let c = S[2];
    if (x + y < 12) c = S[3]; if (x + y > 19) c = S[1];
    if (y < 6 && x > 4 && x < 10) c = S[4];
    p.set(x, y, edge ? OL : c);
  }
  p.set(5, 6, G[3]).set(6, 5, G[2]).set(7, 5, G[3]).set(4, 7, G[2]);
  return p;
}
export function cliff(mask) {
  const p = new Pix(T, T);
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const band = Math.floor((y + (x % 7 < 3 ? 1 : 0)) / 4);
    let c = CL[(band + 1) % 3 + 1];
    if ((x * 3 + band * 5) % 11 === 0) c = CL[0];
    p.set(x, y, c);
  }
  if (!(mask & 1)) { p.rect(0, 0, 16, 3, G[2]).rect(0, 0, 16, 1, G[3]); for (let x = 0; x < 16; x++) p.set(x, 3 + (WOB[x] > 2 ? 1 : 0), G[1]); p.rect(0, 4, 16, 1, OL); }
  if (!(mask & 4)) p.rect(0, 15, 16, 1, OL);
  if (!(mask & 8)) p.rect(0, 0, 1, 16, OL);
  if (!(mask & 2)) p.rect(15, 0, 1, 16, OL);
  return p;
}
export function bush() {
  const p = grass(0);
  for (let x = 2; x <= 13; x++) p.set(x, 14, G[1]);
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const inB = (xx, yy) => ((xx - 5) ** 2 + (yy - 9) ** 2 <= 20) || ((xx - 10) ** 2 + (yy - 9) ** 2 <= 20) || ((xx - 7.5) ** 2 + (yy - 6) ** 2 <= 20);
    if (!inB(x, y)) continue;
    const edge = !inB(x + 1, y) || !inB(x - 1, y) || !inB(x, y - 1) || !inB(x, y + 1);
    let c = L[2]; if (x + y < 12) c = L[3]; if (x + y > 20) c = L[1]; if (x + y < 9) c = L[4];
    p.set(x, y, edge ? LO : c);
  }
  for (const [x, y] of [[5, 8], [10, 10], [8, 5], [11, 7]]) p.set(x, y, FL.pink).set(x, y + 1, FL.pinkD);
  return p;
}
export function soil() {
  const p = new Pix(T, T);
  p.fill((x, y) => (y % 4 === 3 ? P[0] : y % 4 === 0 ? P[1] : hash(x, y, 13) < 0.15 ? P[1] : mix(P[1], P[0], 0.4)));
  return p;
}
export function crops() {
  const p = soil();
  for (const [cx, cy] of [[4, 6], [11, 6], [4, 14], [11, 14]]) {
    p.set(cx, cy - 4, L[3]).set(cx - 1, cy - 3, L[2]).set(cx + 1, cy - 3, L[3]).set(cx, cy - 3, L[1]);
    p.set(cx - 2, cy - 2, L[2]).set(cx + 2, cy - 2, L[3]).set(cx, cy - 2, L[1]).set(cx, cy - 1, L[1]);
    p.set(cx - 1, cy - 1, FL.yel).set(cx + 1, cy - 1, mix(FL.yelD, R[3], 0.4)).set(cx, cy, P[0]);
  }
  return p;
}

export function bridge() {
  const p = water(15, 0);
  p.rect(2, 0, 12, 16, OL).rect(3, 0, 10, 16, W[3]);
  for (let y = 0; y < 16; y += 4) { p.rect(3, y, 10, 1, W[1]); p.rect(3, y + 1, 10, 1, W[4]); }
  p.rect(1, 0, 2, 16, W[1]).rect(13, 0, 2, 16, W[1]).rect(1, 0, 1, 16, OL).rect(14, 0, 1, 16, OL);
  for (const y of [2, 10]) { p.rect(0, y, 3, 2, W[0]); p.rect(13, y, 3, 2, W[0]); }
  return p;
}

// ------------------------------------------------------------------ interiores
export function floorIn() {
  const p = new Pix(T, T);
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const row = Math.floor(y / 4); const ry = y % 4;
    const seam = (x + row * 5) % 16 === 0;
    let c = ry === 0 ? F[3] : ry === 3 ? F[1] : F[2];
    if (seam) c = F[0];
    if (ry === 1 && hash(x, row, 21) < 0.12) c = F[4];
    p.set(x, y, c);
  }
  return p;
}
export function wallIn(mask) {
  const p = new Pix(T, T);
  if (mask & 4) { // parede continua para baixo: topo da parede (viga escura)
    p.fill((x, y) => ((x + y) % 5 === 0 ? W[0] : W[1]));
    if (!(mask & 8)) p.rect(0, 0, 1, 16, W[3]);
    if (!(mask & 2)) p.rect(15, 0, 1, 16, W[3]);
    if (!(mask & 1)) p.rect(0, 0, 16, 1, W[3]);
    return p;
  }
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    let c = WP[1];
    if (x % 4 === 1) c = WP[2];
    if ((x + 2) % 8 === 0 && y % 4 === 1) c = mix(WP[0], R[3], 0.3);
    p.set(x, y, c);
  }
  p.rect(0, 0, 16, 1, W[1]);
  p.rect(0, 10, 16, 1, W[4]).rect(0, 11, 16, 4, W[2]);
  for (let x = 1; x < 16; x += 4) p.rect(x, 11, 1, 4, W[1]);
  p.rect(0, 15, 16, 1, W[0]);
  return p;
}
export function counter() {
  const p = floorIn();
  p.rect(0, 2, 16, 12, OL).rect(0, 3, 16, 4, W[4]).rect(0, 3, 16, 1, WP[3]).rect(0, 7, 16, 6, W[1]);
  for (let x = 2; x < 16; x += 5) p.rect(x, 8, 3, 4, W[0]);
  return p;
}
export function mat() {
  const p = floorIn();
  p.rect(1, 3, 14, 10, R[0]).rect(2, 4, 12, 8, R[2]).rect(4, 6, 8, 4, A[2]).rect(5, 7, 6, 2, WP[3]);
  for (let x = 2; x < 14; x += 2) { p.set(x, 2, WP[1]); p.set(x, 13, WP[1]); }
  return p;
}
export function table() {
  const p = floorIn();
  p.rect(2, 13, 12, 2, mix(F[1], OL, 0.4));
  p.rect(1, 3, 14, 9, OL).rect(2, 4, 12, 6, W[3]).rect(2, 4, 12, 1, W[4]).rect(2, 10, 12, 1, W[1]);
  p.rect(2, 11, 2, 3, W[0]).rect(12, 11, 2, 3, W[0]);
  p.rect(6, 5, 4, 3, WP[3]).rect(7, 4, 2, 1, FL.pink);
  return p;
}
export function bed() {
  const p = floorIn();
  p.rect(1, 0, 14, 16, OL).rect(2, 1, 12, 3, W[2]).rect(2, 1, 12, 1, W[3]);
  p.rect(3, 4, 10, 3, WP[3]).rect(3, 6, 10, 1, WP[1]);
  p.rect(2, 7, 12, 8, A[2]).rect(2, 7, 12, 1, A[3]);
  for (let y = 9; y < 15; y += 3) for (let x = 3; x < 14; x += 4) p.rect(x, y, 2, 2, (x + y) % 2 ? FL.yel : FL.pink);
  return p;
}
export function bookshelf() {
  const p = new Pix(T, T);
  p.rect(0, 0, 16, 16, OL).rect(1, 1, 14, 14, W[1]);
  const cols = [R[2], A[2], FL.yel, L[3], FL.pink, WP[2], R[3]];
  for (const y0 of [2, 7, 12]) {
    for (let x = 2, i = y0; x < 14; x += 2, i++) p.rect(x, y0, 1 + (i % 2), 4 - (i % 3 === 0 ? 1 : 0), cols[i % cols.length]);
    p.rect(1, y0 + 4, 14, 1, W[3]);
  }
  return p;
}
export function plant() {
  const p = floorIn();
  p.rect(4, 10, 8, 5, OL).rect(5, 10, 6, 4, R[3]).rect(5, 10, 6, 1, R[4]);
  for (const [x, y, c] of [[8, 2, L[4]], [5, 4, L[3]], [11, 4, L[3]], [7, 6, L[2]], [10, 7, L[2]], [4, 7, L[1]], [8, 8, L[1]]]) p.circle(x, y, 2, c);
  return p;
}
export function healer() {
  const p = floorIn();
  p.rect(0, 1, 16, 14, OL).rect(1, 2, 14, 12, WP[3]).rect(1, 9, 14, 5, FL.pink).rect(1, 9, 14, 1, FL.pinkD);
  p.rect(3, 3, 10, 5, A[1]).rect(4, 4, 8, 3, A[3]);
  for (let i = 0; i < 3; i++) { p.circle(4 + i * 4, 11.5, 1.4, R[3]); p.set(4 + i * 4, 12, WP[3]); }
  return p;
}
export function caveFloor(dust = false) {
  const p = new Pix(T, T);
  p.fill((x, y) => { const n = hash(x, y, dust ? 31 : 30); return n < 0.15 ? CV[1] : n > 0.9 ? CV[3] : CV[2]; });
  if (dust) for (const [x, y] of [[3, 4], [10, 3], [6, 10], [12, 12], [2, 13]]) p.set(x, y, CV[4]).set(x + 1, y, CV[3]).set(x, y + 1, CV[3]);
  return p;
}
export function caveWall(mask) {
  const p = new Pix(T, T);
  if (mask & 4) {
    p.fill((x, y) => (hash(x >> 1, y >> 1, 40) < 0.3 ? CV[1] : CV[0]));
    if (!(mask & 8)) p.rect(0, 0, 1, 16, CV[3]);
    if (!(mask & 2)) p.rect(15, 0, 1, 16, CV[3]);
    return p;
  }
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const band = Math.floor((y + (x % 5 < 2 ? 1 : 0)) / 4);
    p.set(x, y, CV[(band % 2) + 2]);
  }
  p.rect(0, 15, 16, 1, OL);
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
  for (let v = 0; v < 6; v++) out[`tile_floor_v${v}`] = grass(v);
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
  auto('tile_indoor_wall', wallIn);
  auto('tile_cave_wall', caveWall);
  Object.assign(out, {
    tile_flowers: flowers(0), tile_flowers_1: flowers(1), tile_sign: sign(), tile_rock: rock(),
    tile_bush: bush(), tile_soil: soil(), tile_crops: crops(), tile_bridge: bridge(),
    tile_indoor: floorIn(), tile_counter: counter(), tile_mat: mat(), tile_table: table(), tile_bed: bed(),
    tile_bookshelf: bookshelf(), tile_plant: plant(), tile_healer: healer(),
    tile_cave: caveFloor(false), tile_cave_dust: caveFloor(true),
  });
  return out;
}
