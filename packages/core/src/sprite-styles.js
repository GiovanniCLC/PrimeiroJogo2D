// Estilos visuais dos Pokémon na batalha (Opções > POKÉMON). Parte PURA, sem Phaser: testada no Node.
// Cada estilo aponta para um set de sprites do repositório do Showdown (assets/sprites/<set>/<id>.<ext>):
//   - gen1..gen4: PNG parado; gen5: GIF animado (Black/White); 3d: modelos animados do 3DS (assets/models/ani).
//   - Espécie que não existe naquela geração (ex.: Torchic na gen1) cai no set gen3, que tem todas.
//   - Os estilos animados só animam com BATALHA 3D ligada (o palco WebGL decodifica o GIF);
//     sem ele aparece o 1º quadro (gen5) ou o sprite gen3 (3d).
// Trocar de estilo recarrega a página (texturas já carregadas ficam no cache do Phaser).

export const SPRITE_STYLES = Object.freeze([
  { id: 'gen1', label: 'GEN 1 (GB)', set: 'gen1', ext: 'png', remote: 'gen1' },
  { id: 'gen2', label: 'GEN 2 (GBC)', set: 'gen2', ext: 'png', remote: 'gen2' },
  { id: 'gen3', label: 'GEN 3 (GBA)', set: 'gen3', ext: 'png', remote: 'gen3' },
  { id: 'gen4', label: 'GEN 4 (DS)', set: 'gen4', ext: 'png', remote: 'gen4' },
  { id: 'gen5', label: 'GEN 5 (DS ANIM.)', set: 'gen5', ext: 'gif', remote: 'gen5ani', animated: true, animatedScale: 0.85 },
  { id: '3d', label: '3D (3DS)', set: 'gen3', ext: 'png', remote: 'gen3', models: true },
]);

export const SPRITE_STYLE_IDS = Object.freeze(SPRITE_STYLES.map((s) => s.id));
export const DEFAULT_SPRITE_STYLE = '3d';
export const FALLBACK_SET = { set: 'gen3', ext: 'png', remote: 'gen3' };

export const normSpriteStyle = (v) => (SPRITE_STYLE_IDS.includes(v) ? v : DEFAULT_SPRITE_STYLE);
export const styleOf = (id) => SPRITE_STYLES.find((s) => s.id === normSpriteStyle(id));

/** set local/remoto de um estilo para frente ou costas: { set, ext, remote } */
export function setFor(style, back) {
  const s = typeof style === 'string' ? styleOf(style) : style;
  return { set: back ? `${s.set}-back` : s.set, ext: s.ext, remote: back ? `${s.remote}-back` : s.remote };
}

/**
 * URLs candidatas, em ordem, para (espécie, costas?, estilo).
 * Ordem: local do estilo -> local gen3 -> remoto do estilo -> remoto gen3 (as espécies do jogo
 * sempre resolvem localmente; o remoto só cobre espécies de mods).
 */
export function spriteChain(id, back, { style = 'gen3', manifest = null, remote = true, remoteBase = '' } = {}) {
  const want = setFor(style, back);
  const base = setFor(FALLBACK_SET, back);
  const sets = want.set === base.set ? [want] : [want, base];
  const out = [];
  for (const s of sets) if (manifest?.sets?.[s.set]?.includes(id)) out.push({ kind: 'local', set: s.set, url: `assets/sprites/${s.set}/${id}.${s.ext}` });
  if (remote) for (const s of sets) out.push({ kind: 'remote', set: s.remote, url: `${remoteBase}${s.remote}/${id}.${s.remote.startsWith('gen5ani') ? 'gif' : 'png'}` });
  return out;
}
