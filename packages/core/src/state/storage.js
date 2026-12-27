// Armazenamento chave/valor: localStorage quando existe, memória como fallback (Node/modo privado).
// Saves são JSON LEGÍVEL e NÃO criptografado (requisito do projeto).
const mem = new Map();
let lsOk = null; // null = ainda não testado
function ls() {
  if (lsOk === false) return null;
  try {
    // no Node 22+ globalThis.localStorage existe mas avisa/falha sem --localstorage-file: só usamos no navegador
    const s = typeof window !== 'undefined' ? globalThis.localStorage : null;
    if (!s) { lsOk = false; return null; }
    if (lsOk === null) { s.setItem('__gba_t', '1'); s.removeItem('__gba_t'); lsOk = true; }
    return s;
  } catch { lsOk = false; return null; }
}
export function rawGet(key) {
  try { const s = ls(); if (s) { const v = s.getItem(key); if (v != null) return v; } } catch { /* ignora */ }
  return mem.has(key) ? mem.get(key) : null;
}
/** true = gravado de fato no localStorage; false = só em memória. */
export function rawSet(key, value) {
  mem.set(key, value);
  try { const s = ls(); if (s) { s.setItem(key, value); return true; } } catch { lsOk = false; }
  return false;
}
export function rawDel(key) {
  mem.delete(key);
  try { ls()?.removeItem(key); } catch { /* ignora */ }
}
export function rawKeys(prefix = '') {
  const out = new Set([...mem.keys()].filter((k) => k.startsWith(prefix)));
  try { const s = ls(); if (s) for (let i = 0; i < s.length; i++) { const k = s.key(i); if (k?.startsWith(prefix)) out.add(k); } } catch { /* ignora */ }
  return [...out].sort();
}
/** só para testes */
export function _resetMemory() { mem.clear(); }
