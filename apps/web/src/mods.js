// Descobre os mods em <raiz>/mods/*/ (empacotados no build => funcionam offline).
// Cada mod: manifest.json (obrigatório) + override.json (opcional). Validação em @aventura/core/data/registry.js.
const manifests = import.meta.glob('../../../mods/*/manifest.json', { eager: true, import: 'default' });
const overrides = import.meta.glob('../../../mods/*/override.json', { eager: true, import: 'default' });

export function discoverMods() {
  return Object.entries(manifests).map(([path, manifest]) => {
    const dir = path.slice(0, path.lastIndexOf('/'));
    const file = `${dir}/${manifest?.override || 'override.json'}`;
    return { manifest, override: overrides[file] || {}, path: dir };
  });
}
