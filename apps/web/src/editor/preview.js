// "Testar" do editor (ADR-0012): o editor grava o mapa que está sendo editado em localStorage e abre
// o jogo com ?testar=<mapa>. Aqui ele entra como um mod temporário (por cima de tudo) e o jogo começa
// direto nesse mapa, num save de teste (save-9, fora dos SAVES 1-3). Nada é gravado nos arquivos.
import { state, TEST_SLOT } from '@aventura/core/state/index.js';
import { getMap } from '@aventura/core/data/registry.js';

import { PREVIEW_KEY } from './keys.js';

export { PREVIEW_KEY };

export function previewParams(search = globalThis.location?.search || '') {
  const q = new URLSearchParams(search);
  if (!q.has('testar')) return null;
  const int = (k) => (q.get(k) != null && /^\d+$/.test(q.get(k)) ? Number(q.get(k)) : null);
  return { map: q.get('testar'), x: int('x'), y: int('y') };
}

/** o mod temporário com o que está aberto no editor (ou null) */
export function previewMod(search) {
  if (!previewParams(search)) return null;
  try {
    const p = JSON.parse(globalThis.localStorage?.getItem(PREVIEW_KEY) || 'null');
    if (!p?.override) return null;
    return { manifest: { id: 'editor-teste', name: 'Editor (teste)', version: '0.0.0', priority: 1000000 }, override: p.override };
  } catch { return null; }
}

export function startPreview(scene, search) {
  const p = previewParams(search);
  const map = getMap(p.map);
  if (!map) { console.warn('[editor] mapa para testar não existe:', p.map); scene.scene.start('Title'); return; }
  const x = p.x ?? map.start?.x ?? 1; const y = p.y ?? map.start?.y ?? 1;
  Object.assign(state.settings, { textSpeed: 2 }); // só em memória
  state.newGame('Torchic', 'TESTE', { slot: TEST_SLOT });
  state.player = { map: map.id, x, y, facing: 'down' };
  state.lastHeal = { map: map.id, x, y };
  state.save();
  scene.scene.start('Overworld');
}
