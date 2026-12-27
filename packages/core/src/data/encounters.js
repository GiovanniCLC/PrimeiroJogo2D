// Encontros selvagens: dados em @aventura/data-json/vanilla/encounters.json (via registro com mods).
import { ENCOUNTERS } from './registry.js';

export { ENCOUNTERS };

/**
 * Sorteia { species, level } de uma tabela de encontros.
 * `rnd` = função [0,1) — use o RNG de MUNDO (state.rng.world.fn), nunca o de batalha.
 * `entries` pode vir já filtrado pelo FormatPolicyEngine (spawns por formato).
 */
export function rollFromEntries(entries, rnd = Math.random) {
  if (!entries?.length) return null;
  const total = entries.reduce((a, e) => a + (e.weight ?? 1), 0);
  let r = rnd() * total;
  let e = entries[entries.length - 1];
  for (const en of entries) { if ((r -= en.weight ?? 1) < 0) { e = en; break; } }
  const max = e.max ?? e.min;
  return { species: e.species, level: e.min + Math.floor(rnd() * (max - e.min + 1)) };
}

export function rollEncounter(key, rnd = Math.random) {
  const area = ENCOUNTERS[key];
  return area ? rollFromEntries(area.entries, rnd) : null;
}
