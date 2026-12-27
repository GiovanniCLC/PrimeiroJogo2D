// EXP e level-up.
import { SPECIES } from '../data/registry.js';
import { state, expForLevel } from '../state/index.js';

/** EXP total ganho por derrotar um mon (antes de dividir entre participantes). */
export function expYield(species, level, isTrainer) {
  const base = SPECIES[species]?.baseExp ?? 50;
  return Math.max(1, Math.floor(((base * level) / 7) * (isTrainer ? 1.5 : 1)));
}

/** Fração 0..1 da barra de EXP do mon dentro do nível atual. */
export function expProgress(mon) {
  if (!mon) return 0;
  const lo = expForLevel(mon.level);
  const hi = expForLevel(mon.level + 1);
  if (mon.level >= 100 || hi <= lo) return 0;
  return Math.min(1, Math.max(0, ((mon.exp ?? lo) - lo) / (hi - lo)));
}

/**
 * Aplica EXP via state.gainExp e devolve o que mostrar.
 * learned: [{ move, forgot? }] — se a lista de golpes já estava cheia, `forgot` diz qual saiu.
 */
export function applyExp(index, amount) {
  const mon = state.party[index];
  if (!mon) return null;
  const before = [...(mon.moves || [])];
  const r = state.gainExp?.(index, amount) || {};
  const out = { leveled: !!r.leveledUp, newLevel: r.newLevel || mon.level, learned: [] };
  const replaced = r.replaced || [];
  for (const move of r.learned || []) {
    const rep = replaced.find((x) => x.learned === move);
    let forgot = rep?.forgot;
    if (!forgot && !before.includes(move)) {
      if ((mon.moves || []).includes(move)) {
        // state já aplicou; descobre o que saiu comparando as listas
        forgot = before.find((m) => !mon.moves.includes(m));
      } else if (mon.moves.length < 4) mon.moves.push(move);
      else { forgot = mon.moves.shift(); mon.moves.push(move); }
    }
    out.learned.push({ move, forgot });
  }
  return out;
}
