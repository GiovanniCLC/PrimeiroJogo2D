// Migração (rodada uma vez na Sprint 4): tira as falas dos mapas e das cenas e junta em
// packages/data-json/vanilla/dialogs.json. Uso: node tools/data/extract-dialogs.mjs [--write]
// Sem --write só mostra o resumo. Os mapas ficam só com posições/regras.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const MAPS_DIR = path.join(ROOT, 'packages/data-json/vanilla/maps');
const OUT = path.join(ROOT, 'packages/data-json/vanilla/dialogs.json');
const write = process.argv.includes('--write');

const index = JSON.parse(fs.readFileSync(path.join(MAPS_DIR, 'index.json'), 'utf8')).maps;
const mapas = {};
let n = 0;
for (const id of index) {
  const file = path.join(MAPS_DIR, `${id}.json`);
  const m = JSON.parse(fs.readFileSync(file, 'utf8'));
  const d = { npcs: {}, placas: {} };
  for (const npc of m.npcs || []) {
    const t = {};
    if (npc.dialog) { t.fala = npc.dialog; delete npc.dialog; n++; }
    if (npc.flagDialog?.dialog) { t.depois = npc.flagDialog.dialog; delete npc.flagDialog.dialog; n++; }
    if (Object.keys(t).length) d.npcs[npc.id] = t;
  }
  for (const s of m.signs || []) if (s.text) { d.placas[`${s.x},${s.y}`] = s.text; delete s.text; n++; }
  if (!Object.keys(d.npcs).length) delete d.npcs;
  if (!Object.keys(d.placas).length) delete d.placas;
  if (Object.keys(d).length) mapas[id] = d;
  if (write) fs.writeFileSync(file, JSON.stringify(m, null, 2) + '\n');
}
const existing = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {};
const out = { ...existing, mapas };
console.log(`${n} falas de ${Object.keys(mapas).length} mapas`);
if (write) { fs.writeFileSync(OUT, JSON.stringify(out, null, 2) + '\n'); console.log('gravado', path.relative(ROOT, OUT)); }
