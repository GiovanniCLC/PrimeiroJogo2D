// Personagens 16x32 (proporção de "vila aconchegante": cabeça grande, contorno marrom escuro).
// Folha 48x128: 3 colunas (parado, passo 1, passo 2) x 4 linhas (baixo, cima, esquerda, direita).
// Arte original, montada de partes (cabeça por estilo + corpo + pernas) e pintada por paleta. É PLACEHOLDER
// (ADR-0016): uma folha externa 48x128 (Aseprite/itch.io) em assets/custom/ substitui qualquer personagem.
// A sombra oval embaixo dos pés NÃO vem na folha: o Overworld desenha (vale também para arte externa).
import { Pix, hex, mix } from './png.mjs';

export const FW = 16;
export const FH = 32;
export const DIRS = ['down', 'up', 'left', 'right'];

const HEAD = {
  down: [
    '................', '................', '................', '................', '................',
    '.....OOOOOO.....',
    '...OOHHHHHHOO...',
    '..OHHHHHHHHHHO..',
    '..OHHHHHHHHHHO..',
    '.OHHHHHHHHHHHHO.',
    '.OHhHHHHHHHHhHO.',
    '.OhSSSSSSSSSShO.',
    '.OSSSSSSSSSSSSO.',
    '.OSSSESSSSESSSO.',
    '.OSSSESSSSESSSO.',
    '.OsSMSSSSSSMSsO.',
    '..OsSSSmmSSSsO..',
    '...OOSSSSSSOO...',
  ],
  up: [
    '................', '................', '................', '................', '................',
    '.....OOOOOO.....',
    '...OOHHHHHHOO...',
    '..OHHHHHHHHHHO..',
    '..OHHHHHHHHHHO..',
    '.OHHHHHHHHHHHHO.',
    '.OHHHHHHHHHHHHO.',
    '.OHHHHHHHHHHHHO.',
    '.OHhHHHHHHHHhHO.',
    '.OhHHHHHHHHHHhO.',
    '.OShHHHHHHHHhSO.',
    '.OSOhHHHHHHhOSO.',
    '..OsOOhhhhOOsO..',
    '...OOSSSSSSOO...',
  ],
  right: [
    '................', '................', '................', '................', '................',
    '.....OOOOO......',
    '...OOHHHHHOO....',
    '..OHHHHHHHHHO...',
    '.OHHHHHHHHHHHO..',
    '.OHHHHHHHHHHHHO.',
    '.OHHHHHHHHHhHHO.',
    '.OHHHHHhSSSShHO.',
    '.OHHHHhSSSSSSSO.',
    '.OHHHsSSSSSESSO.',
    '.OHHHssSSSSESSO.',
    '.OHhSSSSSSSSSSO.',
    '..OhsSSSSSMSSO..',
    '...OOSSSSSSOO...',
  ],
};
const BODY = {
  down: [
    '...OOCCSSCCOO...',
    '..OCCCCCCCCCCO..',
    '.OCCOCCCCCCOCCO.',
    '.OCcOCCCCCCOcCO.',
    '.OSSOcCCCCcOSSO.',
    '..OO.OPPPPO.OO..',
  ],
  up: [
    '...OOCCCCCCOO...',
    '..OCCCCCCCCCCO..',
    '.OCCOCCCCCCOCCO.',
    '.OCcOCCCCCCOcCO.',
    '.OSSOcCCCCcOSSO.',
    '..OO.OPPPPO.OO..',
  ],
  right: [
    '.....OOCCOO.....',
    '....OCCCCCCO....',
    '....OCCOCCCO....',
    '....OCcOCCcO....',
    '....OcCSSCcO....',
    '.....OOSSOO.....',
  ],
};
const LEGS = {
  down: [[
    '....OPPPPPPO....', '....OPPPPPPO....', '....OPPOOPPO....', '....OPpOOpPO....',
    '....OPpOOpPO....', '....OBBOOBBO....', '...OBBBOOBBBO...', '...OOOO..OOOO...',
  ], [
    '....OPPPPPPO....', '....OPPPPPPO....', '....OPPOOPPO....', '....OBBOOpPO....',
    '...OBBBOOpPO....', '...OOOOOOBBO....', '........OBBBO...', '.........OOOO...',
  ]],
  right: [[
    '.....OPPPPO.....', '.....OPPPPO.....', '.....OPPPPO.....', '.....OPpPPO.....',
    '.....OPpPPO.....', '.....OBBBBBO....', '.....OBBBBBO....', '.....OOOOOO.....',
  ], [
    '.....OPPPPO.....', '....OPPPPPPO....', '....OPPOOPPO....', '...OPPO..OPPO...',
    '...OPpO..OPPO...', '..OBBBO..OBBBO..', '..OOOO...OBBBBO.', '.........OOOOO..',
  ], [
    '.....OPPPPO.....', '.....OPPPPO.....', '....OPPOPPO.....', '....OPPOPPPO....',
    '....OPpOOPPO....', '...OBBBOOBBBO...', '...OOOOOOBBBBO..', '.........OOOO...',
  ]],
};

const put = (rows, x, y, ch) => { if (y < 0 || y >= rows.length) return; const r = rows[y].split(''); r[x] = ch; rows[y] = r.join(''); };
const fill = (rows, x0, x1, y, ch) => { for (let x = x0; x <= x1; x++) put(rows, x, y, ch); };

/** aplica o estilo de cabelo/chapéu às linhas da cabeça (cópia) */
function styled(dir, style) {
  const rows = [...HEAD[dir]];
  const H = (x, y) => put(rows, x, y, 'H');
  if (style === 'long' || style === 'nurse') {
    if (dir === 'down') for (let y = 11; y <= 18; y++) { put(rows, 0, y, 'O'); put(rows, 1, y, y < 17 ? 'h' : 'O'); put(rows, 15, y, 'O'); put(rows, 14, y, y < 17 ? 'h' : 'O'); }
    if (dir === 'up') { for (let y = 13; y <= 18; y++) { fill(rows, 2, 13, y, y === 18 ? 'O' : 'H'); put(rows, 1, y, 'O'); put(rows, 14, y, 'O'); } fill(rows, 3, 12, 17, 'h'); }
    if (dir === 'right') for (let y = 11; y <= 18; y++) { put(rows, 0, y, 'O'); for (let x = 1; x <= 3; x++) put(rows, x, y, y === 18 ? 'O' : x === 3 ? 'h' : 'H'); }
  }
  if (style === 'cap' || style === 'nurse') {
    const top = style === 'nurse' ? 'A' : 'A';
    for (let y = 5; y <= 9; y++) for (let x = 0; x < 16; x++) if ('Hh'.includes(rows[y][x])) put(rows, x, y, y === 9 ? 'a' : top);
    if (style === 'cap') {
      if (dir === 'down') { fill(rows, 1, 14, 10, 'a'); put(rows, 0, 10, 'O'); put(rows, 15, 10, 'O'); }
      if (dir === 'right') { fill(rows, 9, 15, 10, 'a'); put(rows, 15, 9, 'O'); fill(rows, 10, 15, 11, 'O'); }
      if (dir === 'up') fill(rows, 2, 13, 10, 'a');
    } else {
      put(rows, 7, 6, 'X'); put(rows, 8, 6, 'X'); put(rows, 7, 7, 'X'); put(rows, 8, 7, 'X'); put(rows, 6, 7, 'X'); put(rows, 9, 7, 'X');
    }
  }
  if (style === 'bald') {
    for (let y = 5; y <= 10; y++) for (let x = 0; x < 16; x++) if ('Hh'.includes(rows[y][x])) put(rows, x, y, y === 10 && (x < 4 || x > 11) ? 'H' : 'S');
    if (dir === 'down') { for (let y = 10; y <= 12; y++) { H(2, y); H(13, y); } fill(rows, 4, 11, 15, 'H'); fill(rows, 5, 10, 16, 'H'); put(rows, 4, 15, 'H'); put(rows, 11, 15, 'H'); fill(rows, 6, 9, 17, 'H'); }
    if (dir === 'up') for (let y = 10; y <= 15; y++) fill(rows, 2, 13, y, y > 13 ? 'h' : 'H');
    if (dir === 'right') { for (let y = 9; y <= 13; y++) for (let x = 2; x <= 4; x++) H(x, y); fill(rows, 8, 13, 16, 'H'); fill(rows, 9, 12, 17, 'H'); }
  }
  if (style === 'spiky') {
    if (dir !== 'up') { put(rows, 4, 4, 'O'); put(rows, 4, 5, 'H'); put(rows, 8, 4, 'O'); put(rows, 8, 5, 'H'); put(rows, 11, 4, 'O'); put(rows, 11, 5, 'H'); }
  }
  return rows;
}

function frameRows(dir, step, style, skirt) {
  const d = dir === 'left' ? 'right' : dir;
  const head = styled(d, style);
  const body = [...BODY[d]];
  let legs;
  if (d === 'right') legs = [...LEGS.right[step]];
  else {
    const base = LEGS.down[step === 0 ? 0 : 1];
    legs = step === 2 ? base.map((r) => [...r].reverse().join('')) : [...base];
  }
  if (skirt) {
    // saia/vestido: as duas primeiras linhas das pernas viram roupa larga
    legs[0] = d === 'right' ? '....OCCCCCCO....' : '...OCCCCCCCCO...';
    legs[1] = d === 'right' ? '....OcCCCCcO....' : '...OcCCCCCCcO...';
    legs[2] = legs[2].replace(/P/g, 'S').replace(/p/g, 's');
    legs[3] = legs[3].replace(/P/g, 'S').replace(/p/g, 's');
    legs[4] = legs[4].replace(/P/g, 'S').replace(/p/g, 's');
  }
  return [...head, ...body, ...legs];
}

export const OUTLINE = '#2b1d16';
function legend(pal) {
  const c = (s) => hex(s);
  const dk = (s, t = 0.28) => mix(hex(s), hex('#2b1d16'), t);
  return {
    O: c(OUTLINE), H: c(pal.hair), h: dk(pal.hair), S: c(pal.skin), s: dk(pal.skin, 0.18),
    E: c('#2b1d16'), M: mix(c(pal.skin), c('#e8707a'), 0.45), m: dk(pal.skin, 0.35),
    C: c(pal.shirt), c: dk(pal.shirt), P: c(pal.pants), p: dk(pal.pants), B: c(pal.shoes),
    A: c(pal.hat || pal.hair), a: dk(pal.hat || pal.hair), X: c(pal.mark || '#e04a5a'),
  };
}

/** folha 48x128 + JSON de quadros (down_0..right_2) */
export function makeCharacter(spec) {
  const lg = legend(spec.pal);
  const sheet = new Pix(FW * 3, FH * 4);
  const frames = {};
  DIRS.forEach((dir, row) => {
    for (let step = 0; step < 3; step++) {
      let p = new Pix(FW, FH).art(frameRows(dir, step, spec.style, spec.skirt), lg);
      if (dir === 'left') p = p.flipX();
      // passo: a cabeça sobe 1px (balanço); a linha do pescoço fica, então nada se descola
      if (step) { const q = p.copy(); for (let y = 1; y <= 17; y++) for (let x = 0; x < FW; x++) { const i = ((y - 1) * FW + x) * 4; q.d.set(p.d.subarray((y * FW + x) * 4, (y * FW + x) * 4 + 4), i); } p = q; }
      sheet.blit(p, step * FW, row * FH);
      frames[`${dir}_${step}`] = { frame: { x: step * FW, y: row * FH, w: FW, h: FH }, rotated: false, trimmed: false, spriteSourceSize: { x: 0, y: 0, w: FW, h: FH }, sourceSize: { w: FW, h: FH } };
    }
  });
  return { sheet, json: { frames, meta: { app: 'tools/art/generate.mjs', image: `${spec.key}.png`, size: { w: sheet.w, h: sheet.h }, scale: '1' } } };
}

export const CHARACTERS = [
  { key: 'player', style: 'cap', pal: { skin: '#f2c49b', hair: '#6b3f22', hat: '#c8423a', shirt: '#3f8fb0', pants: '#34487a', shoes: '#5a3620' } },
  { key: 'player_girl', style: 'long', skirt: true, pal: { skin: '#f2c49b', hair: '#a8482a', shirt: '#e0607a', pants: '#e0607a', shoes: '#6a3a2a' } },
  { key: 'npc_boy', style: 'spiky', pal: { skin: '#d9a070', hair: '#3a2a22', shirt: '#e8b83a', pants: '#7a5a3a', shoes: '#3a2a22' } },
  { key: 'npc_girl', style: 'long', skirt: true, pal: { skin: '#f6d0ae', hair: '#f0c860', shirt: '#9a7ad0', pants: '#9a7ad0', shoes: '#5a3a5a' } },
  { key: 'npc_oldman', style: 'bald', pal: { skin: '#eab890', hair: '#e8e4dc', shirt: '#6a8a4a', pants: '#5a4a3a', shoes: '#3a2a22' } },
  { key: 'npc_nurse', style: 'nurse', skirt: true, pal: { skin: '#f6d0ae', hair: '#e07aa0', hat: '#fff6f0', mark: '#e04a5a', shirt: '#fff6f0', pants: '#f4c0d0', shoes: '#e07aa0' } },
  { key: 'npc_trainer', style: 'cap', pal: { skin: '#e0a878', hair: '#2a2a3a', hat: '#2f5fb0', shirt: '#e0743a', pants: '#2a3048', shoes: '#2a2a3a' } },
];
