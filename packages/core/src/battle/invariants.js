// Invariantes do jogo (checados nos testes e em tempo de execução, nunca silenciosos).
import { MAX_PARTY } from '../constants.js';

/** HP sempre em [0, maxHP]. Retorna lista de violações. */
export function checkHp(mon, label = mon?.species) {
  const out = [];
  if (!mon) return out;
  if (mon.hp != null) {
    if (!Number.isInteger(mon.hp)) out.push(`${label}: hp não inteiro (${mon.hp})`);
    if (mon.hp < 0) out.push(`${label}: hp negativo (${mon.hp})`);
    if (mon.maxHp != null && mon.hp > mon.maxHp) out.push(`${label}: hp ${mon.hp} > maxHp ${mon.maxHp}`);
  }
  if (mon.maxHp != null && mon.maxHp < 1) out.push(`${label}: maxHp < 1`);
  return out;
}

/** Corrige o HP para [0, maxHP] (usado antes de gravar). */
export function clampHp(mon) {
  if (!mon || mon.hp == null) return mon;
  const max = mon.maxHp ?? Infinity;
  mon.hp = Math.max(0, Math.min(max, Math.floor(mon.hp)));
  return mon;
}

export function checkSave(save) {
  const out = [];
  if (!Array.isArray(save?.party)) return ['party ausente'];
  if (save.party.length > MAX_PARTY) out.push(`party com ${save.party.length} (> ${MAX_PARTY})`);
  save.party.forEach((m, i) => out.push(...checkHp(m, `party[${i}]`)));
  (save.box || []).forEach((m, i) => out.push(...checkHp(m, `box[${i}]`)));
  return out;
}
