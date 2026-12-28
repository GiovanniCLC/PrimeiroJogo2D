// Aba "Personagens" do editor: cria um personagem novo trocando as cores de um que já existe
// (sem precisar desenhar), ou importando um PNG 96x256 (3 quadros x 4 direções de 32x64, o tamanho do jogo); 48x128 (16x32) e 48x64 (16x16) também valem.
// Grava apps/web/public/assets/characters/<id>.png/.json e registra no manifest.json (server/editor-api.js).
const DIRS = ['down', 'up', 'left', 'right'];
const hex = (r, g, b) => `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
const unhex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));

/** cores opacas de uma imagem, da mais usada para a menos usada */
export function paletteOf(data) {
  const count = new Map();
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    const k = hex(data[i], data[i + 1], data[i + 2]);
    count.set(k, (count.get(k) || 0) + 1);
  }
  return [...count.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k);
}

/** troca cores (mapa '#rrggbb' -> '#rrggbb') num ImageData (copia) */
export function recolor(src, map) {
  const out = new Uint8ClampedArray(src);
  const lut = new Map(Object.entries(map).map(([a, b]) => [a, unhex(b)]));
  for (let i = 0; i < out.length; i += 4) {
    if (out[i + 3] < 128) continue;
    const to = lut.get(hex(out[i], out[i + 1], out[i + 2]));
    if (to) [out[i], out[i + 1], out[i + 2]] = to;
  }
  return out;
}

/** h,s,l de uma cor (0..1) */
export function hsl(color) {
  const [r, g, b] = unhex(color).map((v) => v / 255);
  const max = Math.max(r, g, b); const min = Math.min(r, g, b); const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min; const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const hh = (max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4) / 6;
  return [hh, s, l];
}
/** tom de pele? (laranja claro, pouco saturado ou médio) — o aleatório não mexe */
export const isSkin = (c) => { const [hh, s, l] = hsl(c); return hh >= 0.02 && hh <= 0.13 && l >= 0.5 && s >= 0.2 && s <= 0.85; };

function hueShift(color, deg) {
  let [r, g, b] = unhex(color).map((v) => v / 255);
  const max = Math.max(r, g, b); const min = Math.min(r, g, b); const l = (max + min) / 2;
  let hh = 0; let s = 0;
  if (max !== min) {
    const d = max - min; s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    hh = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4; hh /= 6;
  }
  if (s < 0.15) return color; // não mexe em pretos/brancos/cinzas (contorno, olhos)
  hh = (hh + deg / 360 + 1) % 1;
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s; const p = 2 * l - q;
  const f = (t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  return hex(...[f(hh + 1 / 3), f(hh), f(hh - 1 / 3)].map((v) => Math.round(v * 255)));
}

export class CharacterTab {
  constructor(ctx) { this.ctx = ctx; this.base = null; this.map = {}; this.src = null; this.frames = null; this.t = 0; }

  async render(view) {
    const { h, field, select, data } = this.ctx;
    this.view = view;
    const chars = data.characters;
    this.base ||= chars[0]?.key;
    const name = h('input', { type: 'text', placeholder: 'ex.: npc_pescador', size: 18, value: this.name || '' });
    name.addEventListener('input', () => { this.name = name.value; });
    this.sheet = h('canvas', { width: 96, height: 256, style: 'width:144px;height:384px' });
    this.walk = h('canvas', { width: 32, height: 64, style: 'width:96px;height:192px' });
    this.sw = h('div', { class: 'swatches' });
    const file = h('input', { type: 'file', accept: 'image/png' });
    file.addEventListener('change', () => this.importPng(file.files[0]));
    view.replaceChildren(h('div', { class: 'card' },
      h('h3', {}, 'Criar personagem'),
      h('p', { class: 'hint' }, 'Escolha um personagem parecido, troque as cores (roupa, cabelo, pele) e dê um nome. Ele aparece na lista "Aparência" dos NPCs.'),
      h('div', { class: 'row' },
        field('Começar a partir de', select(chars.map((c) => [c.key, c.key]), this.base, (k) => { this.base = k; this.map = {}; this.load(); })),
        field('Nome do novo personagem', name, 'letras minúsculas, números e _ (ex.: npc_pescador)')),
      h('div', { class: 'row', style: 'align-items:flex-start;gap:24px;margin-top:12px' },
        h('div', {}, h('label', {}, 'Folha (3 passos x 4 direções)'), this.sheet),
        h('div', {}, h('label', {}, 'Andando'), this.walk,
          h('div', { class: 'row', style: 'margin-top:8px' }, ...DIRS.map((d) => h('button', { onclick: () => { this.dir = d; } }, { down: '↓', up: '↑', left: '←', right: '→' }[d])))),
        h('div', { style: 'flex:1;min-width:260px' }, h('label', {}, 'Cores (clique para trocar)'), this.sw,
          h('div', { class: 'row', style: 'margin-top:10px' },
            h('button', { onclick: () => this.randomize() }, '🎲 Cores aleatórias'),
            h('button', { onclick: () => { this.map = {}; this.paint(); this.renderSwatches(); } }, 'Voltar às cores originais')))),
      h('h4', {}, 'Ou importe um desenho seu'),
      h('p', { class: 'hint' }, 'PNG de 96x256: 3 colunas (passos) x 4 linhas (baixo, cima, esquerda, direita), quadros de 32x64, fundo transparente. (48x128 com quadros 16x32 e 48x64 com 16x16 também funcionam.)'),
      file,
      h('div', { class: 'row', style: 'margin-top:16px' }, h('button', { class: 'primary', onclick: () => this.save() }, '💾 Salvar personagem')),
      this.msg = h('div', { class: 'hint' })));
    this.dir ||= 'down';
    await this.load();
    if (!this.raf) { const loop = () => { this.t++; this.drawWalk(); this.raf = requestAnimationFrame(loop); }; this.raf = requestAnimationFrame(loop); }
  }

  async load() {
    const c = this.ctx.data.characters.find((x) => x.key === this.base);
    if (!c) return;
    const [img, json] = await Promise.all([this.ctx.loadImg(`assets/${c.png}`), fetch(`assets/${c.png.replace(/\.png$/, '.json')}`).then((r) => r.json())]);
    this.useImage(img, json.frames);
  }

  useImage(img, frames) {
    this.sw_h = img.height; // 64 (16x16), 128 (16x32) ou 256 (32x64)
    const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
    const g = cv.getContext('2d'); g.drawImage(img, 0, 0);
    this.src = g.getImageData(0, 0, img.width, img.height);
    this.sheet.width = img.width; this.sheet.height = img.height;
    this.sheet.style.width = `${img.width * (144 / img.width)}px`; this.sheet.style.height = `${img.height * (144 / img.width)}px`;
    this.frames = frames;
    this.colors = paletteOf(this.src.data);
    this.paint(); this.renderSwatches();
  }

  async importPng(f) {
    if (!f) return;
    const url = URL.createObjectURL(f);
    const img = await this.ctx.loadImg(url);
    URL.revokeObjectURL(url);
    const okSize = (img.width === 48 && (img.height === 128 || img.height === 64)) || (img.width === 96 && img.height === 256);
    if (!okSize) { alert(`O PNG precisa ter 96x256 (ou 48x128 / 48x64) — o seu tem ${img.width}x${img.height}.`); return; }
    const fh = img.height / 4; const fw = img.width / 3;
    const frames = {};
    DIRS.forEach((d, row) => [0, 1, 2].forEach((col) => { frames[`${d}_${col}`] = { frame: { x: col * fw, y: row * fh, w: fw, h: fh } }; }));
    this.map = {}; this.imported = true;
    this.useImage(img, frames);
    this.msg.textContent = 'Desenho importado. Dê um nome e salve.';
  }

  current() {
    const out = new ImageData(recolor(this.src.data, this.map), this.src.width, this.src.height);
    return out;
  }

  paint() {
    if (!this.src) return;
    const g = this.sheet.getContext('2d');
    g.clearRect(0, 0, this.src.width, this.src.height); g.putImageData(this.current(), 0, 0);
  }

  drawWalk() {
    if (!this.frames || !this.view?.isConnected) return;
    const f = this.frames[`${this.dir}_${[0, 1, 0, 2][Math.floor(this.t / 10) % 4]}`]?.frame;
    if (!f) return;
    const g = this.walk.getContext('2d'); g.imageSmoothingEnabled = false;
    // quadro na largura da prévia (32); 16x16/16x32 antigos são ampliados, pés embaixo
    const k = 32 / f.w;
    g.clearRect(0, 0, 32, 64); g.drawImage(this.sheet, f.x, f.y, f.w, f.h, 0, 64 - f.h * k, 32, f.h * k);
  }

  renderSwatches() {
    const { h } = this.ctx;
    this.sw.replaceChildren(...this.colors.map((c) => {
      const inp = h('input', { type: 'color', value: this.map[c] || c });
      inp.addEventListener('input', () => { if (inp.value === c) delete this.map[c]; else this.map[c] = inp.value; this.paint(); });
      return h('div', {}, inp, c === (this.map[c] || c) ? '' : '✎');
    }));
  }

  randomize() {
    // cada família de cor (tom parecido = mesma roupa/cabelo com sombras) ganha um giro próprio; pele fica
    const degs = {};
    this.map = {};
    for (const c of this.colors) {
      if (isSkin(c)) continue;
      const fam = Math.round(hsl(c)[0] * 12) % 12;
      degs[fam] ??= 40 + Math.floor(Math.random() * 280);
      const n = hueShift(c, degs[fam]); if (n !== c) this.map[c] = n;
    }
    this.paint(); this.renderSwatches();
  }

  async save() {
    const id = (this.name || '').trim().toLowerCase();
    if (!/^[a-z0-9_]{1,32}$/.test(id) || id.startsWith('player')) { alert('Dê um nome com letras minúsculas, números e _ (ex.: npc_pescador).'); return; }
    if (this.ctx.data.characters.some((c) => c.key === id && !c.custom)) { alert(`"${id}" é um personagem do jogo. Escolha outro nome.`); return; }
    const dataUrl = this.sheet.toDataURL('image/png');
    const base = this.imported ? this.ctx.data.characters[0].key : this.base;
    try {
      const r = await this.ctx.api('POST', 'api/editor/character', { id, base, png: dataUrl.split(',')[1] });
      const entry = { key: id, png: `characters/${id}.png`, custom: true, base };
      await this.ctx.onSaved(entry, dataUrl, this.frames);
      this.msg.textContent = `✔ ${id} ${r.novo ? 'criado' : 'atualizado'}. Já aparece na lista "Aparência" dos NPCs.${r.rebuild ? ' O jogo (npm start) atualiza em alguns segundos.' : ''}`;
    } catch (e) { alert(e.message); }
  }
}
