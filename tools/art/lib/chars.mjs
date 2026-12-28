// Personagens 32x64 (o dobro de detalhe do 16x32; ADR-0015), proporção de "vila aconchegante": cabeça grande,
// olhos com brilho, bochechas, luz de cima/esquerda e contorno marrom escuro.
// Folha 96x256: 3 colunas (parado, passo 1, passo 2) x 4 linhas (baixo, cima, esquerda, direita).
// Arte original, montada por formas (cabeça, cabelo/chapéu, tronco, braços, pernas) num mapa de MATERIAIS;
// depois cada material ganha luz/sombra pela borda e o contorno é aplicado por fora e entre as partes.
import { Pix, hex, mix } from './png.mjs';

export const FW = 32;
export const FH = 64;
export const DIRS = ['down', 'up', 'left', 'right'];
export const OUTLINE = '#2b1d16';
const OLC = hex(OUTLINE);

// ordem = profundidade (maior fica na frente) — usada para o contorno entre partes
const MAT = { hairBack: 1, pack: 2, legs: 3, shoes: 4, skirt: 5, body: 6, arm: 7, hand: 8, head: 9, hair: 10, hat: 11, brim: 12, eye: 13, white: 14, mark: 15, mouth: 16, blush: 17, beard: 18 };

class Canvas {
  constructor() { this.m = new Int8Array(FW * FH); }
  set(x, y, mat) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < FW && y < FH) this.m[y * FW + x] = mat; }
  get(x, y) { return x >= 0 && y >= 0 && x < FW && y < FH ? this.m[y * FW + x] : 0; }
  ellipse(cx, cy, rx, ry, mat, test = null) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 > 1) continue;
      if (test && !test(x, y, this.get(x, y))) continue;
      this.set(x, y, mat);
    }
  }
  rect(x, y, w, h, mat, test = null) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (!test || test(i, j, this.get(i, j))) this.set(i, j, mat); }
}

// ------------------------------------------------------------------ montagem de um quadro
function build(dir, step, spec) {
  const c = new Canvas();
  const side = dir === 'right';
  const bob = step ? -1 : 0; // passo: o corpo sobe 1px
  const hx = side ? 17 : 16; const hy = 20 + bob;
  const style = spec.style;

  // cabelo comprido atrás (antes de tudo)
  if (style === 'long' || style === 'nurse') {
    if (dir === 'down') { c.rect(5, 17 + bob, 5, 22, MAT.hairBack); c.rect(22, 17 + bob, 5, 22, MAT.hairBack); c.ellipse(7.5, 39 + bob, 2.5, 2, MAT.hairBack); c.ellipse(24.5, 39 + bob, 2.5, 2, MAT.hairBack); }
    if (dir === 'up') { c.rect(6, 22 + bob, 20, 18, MAT.hairBack); c.ellipse(16, 40 + bob, 10, 3, MAT.hairBack); }
    if (side) { c.rect(6, 18 + bob, 9, 22, MAT.hairBack); c.ellipse(10, 40 + bob, 4.5, 2.5, MAT.hairBack); }
  }
  // mochila (jogador), vista de costas e de lado
  if (spec.pack && dir === 'up') { c.rect(9, 31 + bob, 14, 13, MAT.pack); c.ellipse(16, 31 + bob, 7, 2, MAT.pack); }
  if (spec.pack && side) { c.rect(7, 31 + bob, 6, 12, MAT.pack); c.ellipse(9.5, 31 + bob, 3, 2, MAT.pack); }

  // pernas e sapatos
  const legY = 44;
  if (!side) {
    // passo 1: perna esquerda (da tela) à frente/baixo, direita levantada; passo 2: o contrário
    const lDown = step === 1 ? 1 : step === 2 ? -2 : 0;
    const rDown = step === 2 ? 1 : step === 1 ? -2 : 0;
    for (const [x0, dy] of [[10, lDown], [17, rDown]]) {
      c.rect(x0, legY, 6, 12 + dy, MAT.legs);
      c.rect(x0 - 1, legY + 12 + dy, 8, 4, MAT.shoes); c.ellipse(x0 + 3, legY + 15 + dy, 4, 1.6, MAT.shoes);
    }
  } else {
    // de lado: pernas inclinadas saindo do quadril, uma para frente e outra para trás
    const off = step === 1 ? 5 : step === 2 ? -5 : 0;
    for (const [dx, isFront] of [[-off, false], [off, true]]) {
      const ok = (x, y, m) => isFront || m === 0;
      for (let k = 0; k <= 12; k++) c.rect(14 + Math.round((dx * k) / 12), legY + k, 5, 1, MAT.legs, ok);
      const fx = 14 + dx;
      c.rect(fx - 1, legY + 12, 8, 3, MAT.shoes, ok);
      c.ellipse(fx + 5, legY + 13.5, 3, 1.6, MAT.shoes, ok);
      if (!step) break; // parado: as duas pernas ficam juntas (uma só)
    }
  }
  // saia/vestido (cobre o alto das pernas)
  if (spec.skirt) {
    for (let y = 40 + bob; y <= 51 + bob; y++) {
      const t = (y - 40 - bob) / 11;
      const half = side ? 5.5 + t * 3 : 8 + t * 4;
      for (let x = Math.floor(16 - half); x <= Math.ceil(16 + half - 1); x++) c.set(x, y, MAT.skirt);
    }
  }

  // tronco
  if (!side) { c.rect(9, 30 + bob, 14, 15, MAT.body); c.ellipse(16, 31 + bob, 8, 3, MAT.body); } else { c.rect(11, 30 + bob, 11, 15, MAT.body); c.ellipse(16.5, 31 + bob, 6, 3, MAT.body); }
  // braços (balançam ao contrário das pernas)
  if (!side) {
    const swing = step === 1 ? [-1, 1] : step === 2 ? [1, -1] : [0, 0];
    [[5, swing[0]], [23, swing[1]]].forEach(([x0, s]) => {
      c.rect(x0, 31 + bob, 4, 11 + s, MAT.arm);
      c.ellipse(x0 + 2, 31.5 + bob, 2, 1.5, MAT.arm);
      c.ellipse(x0 + 2, 43 + bob + s, 2.3, 2.3, MAT.hand);
    });
    if (spec.pack) { c.rect(10, 31 + bob, 2, 9, MAT.pack); c.rect(20, 31 + bob, 2, 9, MAT.pack); } // alças
  } else {
    const sw = step === 1 ? 3 : step === 2 ? -3 : 0;
    for (let k = 0; k < 11; k++) { const x = 15 + Math.round((sw * k) / 11); c.rect(x, 31 + bob + k, 4, 1, MAT.arm); }
    c.ellipse(17 + sw, 43 + bob, 2.3, 2.3, MAT.hand);
  }

  // cabeça
  c.ellipse(hx, hy, side ? 10 : 10.5, 10, MAT.head);
  if (side) c.ellipse(26.5, hy + 2, 1.6, 1.8, MAT.head); // nariz

  // cabelo / chapéu
  const inHead = (x, y) => ((x + 0.5 - hx) / (side ? 10.2 : 10.7)) ** 2 + ((y + 0.5 - hy) / 10.2) ** 2 <= 1.02;
  const top = (fn) => { for (let y = hy - 11; y <= hy + 11; y++) for (let x = hx - 12; x <= hx + 12; x++) if (inHead(x, y) && fn(x, y)) c.set(x, y, MAT.hair); };
  if (dir === 'up') {
    if (style !== 'bald') top(() => true); else top((x, y) => y > hy + 1);
  } else if (!side) {
    if (style !== 'bald') top((x, y) => y < hy - 4 + ((x * 5) % 3) || ((x < hx - 7 || x > hx + 6) && y < hy + 3)); // franja + costeletas
    else top((x, y) => (x < hx - 7 || x > hx + 6) && y > hy - 4 && y < hy + 4);
  } else if (style !== 'bald') top((x, y) => y < hy - 4 + ((x * 5) % 3) || x < hx + 1 - Math.max(0, y - (hy - 4)) * 0.45);
  else top((x, y) => x < hx - 5 + Math.max(0, y - hy) * 0.3 && y > hy - 3 && y < hy + 6);
  if (style === 'spiky') {
    const xs = dir === 'up' ? [8, 12, 16, 20, 24] : side ? [8, 12, 16, 20] : [8, 12, 16, 20, 24];
    for (const sx of xs) for (let k = 0; k < 5; k++) for (let w = -Math.floor((5 - k) / 2); w <= Math.floor((5 - k) / 2); w++) c.set(sx + w, hy - 8 - k + (sx % 3), MAT.hair);
  }
  if (style === 'cap' || style === 'nurse') {
    for (let y = hy - 12; y < hy - 3; y++) for (let x = hx - 12; x <= hx + 12; x++) if (inHead(x, y)) c.set(x, y, MAT.hat);
    if (style === 'cap') {
      if (dir === 'down') c.rect(hx - 11, hy - 5, 22, 3, MAT.brim);
      if (dir === 'up') c.rect(hx - 10, hy - 4, 20, 2, MAT.brim);
      if (side) c.rect(hx + 2, hy - 5, 13, 3, MAT.brim);
    } else if (dir !== 'up') {
      const mx = side ? hx + 2 : hx;
      c.rect(mx - 1, hy - 10, 3, 7, MAT.mark); c.rect(mx - 3, hy - 8, 7, 3, MAT.mark);
    }
  }

  // orelha (de lado e de frente, por cima do cabelo curto)
  if (side && style !== 'long' && style !== 'nurse') { c.ellipse(hx - 4, hy + 2, 1.5, 2, MAT.hand); }
  // rosto
  if (dir === 'down') {
    for (const ex of [hx - 5, hx + 3]) { c.rect(ex, hy - 1, 2, 4, MAT.eye); c.set(ex, hy - 1, MAT.white); }
    c.rect(hx - 1, hy + 5, 2, 1, MAT.mouth);
    for (const bx of [hx - 8, hx + 6]) c.rect(bx, hy + 3, 2, 1, MAT.blush);
  }
  if (side) {
    c.rect(hx + 4, hy - 1, 2, 4, MAT.eye); c.set(hx + 5, hy - 1, MAT.white);
    c.set(hx + 7, hy + 5, MAT.mouth);
    c.rect(hx + 2, hy + 3, 2, 1, MAT.blush);
  }
  if (style === 'bald' && dir === 'down') { c.ellipse(hx, hy + 7, 6, 3.5, MAT.beard, (x, y) => y >= hy + 4); c.rect(hx - 3, hy + 3, 6, 2, MAT.beard); }
  if (style === 'bald' && side) { c.ellipse(hx + 3, hy + 7, 5, 3.3, MAT.beard, (x, y) => y >= hy + 4); c.rect(hx + 4, hy + 3, 4, 2, MAT.beard); }
  return c;
}

// ------------------------------------------------------------------ cores, luz e contorno
function ramps(pal) {
  const r3 = (base) => { const b = hex(base); return { L: mix(b, hex('#fff8ec'), 0.28), M: b, D: mix(b, OLC, 0.28), DD: mix(b, OLC, 0.5) }; };
  const hat = pal.hat || pal.hair;
  return {
    [MAT.head]: r3(pal.skin), [MAT.hand]: r3(pal.skin), [MAT.hair]: r3(pal.hair), [MAT.hairBack]: { ...r3(pal.hair), M: mix(hex(pal.hair), OLC, 0.15) },
    [MAT.hat]: r3(hat), [MAT.brim]: { ...r3(hat), M: mix(hex(hat), OLC, 0.22) },
    [MAT.body]: r3(pal.shirt), [MAT.arm]: r3(pal.sleeve || pal.shirt), [MAT.legs]: r3(pal.pants), [MAT.shoes]: r3(pal.shoes), [MAT.skirt]: r3(pal.skirt || pal.shirt),
    [MAT.pack]: r3(pal.pack || '#8c5a34'), [MAT.beard]: r3(pal.beard || pal.hair),
    [MAT.eye]: { M: hex(pal.eyes || '#2b1d16') }, [MAT.white]: { M: hex('#ffffff') }, [MAT.mark]: { M: hex(pal.mark || '#e04a5a') },
    [MAT.mouth]: { M: mix(hex(pal.skin), hex('#a0403a'), 0.55) }, [MAT.blush]: { M: mix(hex(pal.skin), hex('#ff7080'), 0.4) },
  };
}
const FLAT = new Set([MAT.eye, MAT.white, MAT.mark, MAT.mouth, MAT.blush]);

function paint(c, pal) {
  const R = ramps(pal);
  const p = new Pix(FW, FH);
  // sombra no chão
  for (let y = 58; y < 64; y++) for (let x = 4; x < 28; x++) if (((x + 0.5 - 16) / 10) ** 2 + ((y + 0.5 - 60.5) / 2.4) ** 2 <= 1) p.set(x, y, [24, 30, 20, 80]);
  for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) {
    const m = c.get(x, y);
    if (!m) continue;
    const r = R[m];
    if (FLAT.has(m)) { p.set(x, y, r.M); continue; }
    const same = (dx, dy) => c.get(x + dx, y + dy) === m;
    let col = r.M;
    if (!same(0, -1) || !same(-1, 0)) col = r.L; // luz de cima/esquerda
    if (!same(1, 0) || !same(0, 1) || !same(2, 0) || !same(0, 2)) col = r.D; // sombra embaixo/direita
    // vinco entre partes: a peça da frente ganha um contorno escuro onde encosta numa peça de trás
    const nb = [c.get(x + 1, y), c.get(x - 1, y), c.get(x, y + 1), c.get(x, y - 1)];
    if (nb.some((n) => n && n !== m && n < m && !FLAT.has(n))) col = r.DD;
    p.set(x, y, col);
  }
  // brilho no cabelo/chapéu (risquinhos claros)
  for (let y = 0; y < 24; y++) for (let x = 0; x < FW; x++) {
    const m = c.get(x, y);
    if ((m === MAT.hair || m === MAT.hat) && (x + y) % 9 === 0 && c.get(x, y - 2) === m && c.get(x + 2, y) === m) p.set(x, y, R[m].L);
  }
  // contorno por fora
  const q = p.copy();
  for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) {
    if (c.get(x, y)) continue;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => c.get(x + dx, y + dy))) q.set(x, y, OLC);
  }
  return q;
}

/** folha 96x256 + JSON de quadros (down_0..right_2) */
export function makeCharacter(spec) {
  const sheet = new Pix(FW * 3, FH * 4);
  const frames = {};
  DIRS.forEach((dir, row) => {
    for (let step = 0; step < 3; step++) {
      let p = paint(build(dir === 'left' ? 'right' : dir, step, spec), spec.pal);
      if (dir === 'left') p = p.flipX();
      sheet.blit(p, step * FW, row * FH);
      frames[`${dir}_${step}`] = { frame: { x: step * FW, y: row * FH, w: FW, h: FH }, rotated: false, trimmed: false, spriteSourceSize: { x: 0, y: 0, w: FW, h: FH }, sourceSize: { w: FW, h: FH } };
    }
  });
  return { sheet, json: { frames, meta: { app: 'tools/art/generate.mjs', image: `${spec.key}.png`, size: { w: sheet.w, h: sheet.h }, scale: '1' } } };
}

export const CHARACTERS = [
  { key: 'player', style: 'cap', pack: true, pal: { skin: '#f2c49b', hair: '#6b3f22', hat: '#c8423a', shirt: '#3f8fb0', pants: '#34487a', shoes: '#5a3620', pack: '#c98a3e', eyes: '#2b2030' } },
  { key: 'player_girl', style: 'long', skirt: true, pack: true, pal: { skin: '#f2c49b', hair: '#a8482a', shirt: '#e0607a', skirt: '#4f6fb0', pants: '#f2c49b', shoes: '#6a3a2a', pack: '#f0c060', eyes: '#3a2a20' } },
  { key: 'npc_boy', style: 'spiky', pal: { skin: '#d9a070', hair: '#3a2a22', shirt: '#e8b83a', pants: '#7a5a3a', shoes: '#3a2a22' } },
  { key: 'npc_girl', style: 'long', skirt: true, pal: { skin: '#f6d0ae', hair: '#f0c860', shirt: '#9a7ad0', skirt: '#9a7ad0', pants: '#f6d0ae', shoes: '#5a3a5a', eyes: '#3a5a8a' } },
  { key: 'npc_oldman', style: 'bald', pal: { skin: '#eab890', hair: '#e8e4dc', beard: '#f2efe8', shirt: '#6a8a4a', pants: '#5a4a3a', shoes: '#3a2a22' } },
  { key: 'npc_nurse', style: 'nurse', skirt: true, pal: { skin: '#f6d0ae', hair: '#e07aa0', hat: '#fff6f0', mark: '#e04a5a', shirt: '#fff6f0', skirt: '#f4c0d0', pants: '#f6d0ae', shoes: '#e07aa0' } },
  { key: 'npc_trainer', style: 'cap', pal: { skin: '#e0a878', hair: '#2a2a3a', hat: '#2f5fb0', shirt: '#e0743a', pants: '#2a3048', shoes: '#2a2a3a' } },
];
