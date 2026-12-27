// migrateSave(json): leva qualquer save antigo para a versão atual SEM apagar dados.
// v1 (gba-base-save-v1): { v:1, party, bag, money, flags, player, lastHeal, playerName, playTime }
// v2: + slot, format (padrão AG), formatHistory, box (PC Box), rng { world, battle }
import { DEFAULT_FORMAT } from '../format/formats.js';
import { randomSeed } from '../rng.js';

export const SAVE_VERSION = 2;

export class SaveVersionError extends Error {}

/**
 * @param {object|string} json save cru (objeto ou texto JSON)
 * @param {{ slot?: string, seed?: () => number }} [opts]
 * @returns {{ save: object, migrated: boolean, from: number, notes: string[] }}
 */
export function migrateSave(json, opts = {}) {
  const d = typeof json === 'string' ? JSON.parse(json) : structuredClone(json);
  if (!d || typeof d !== 'object') throw new TypeError('save inválido');
  const from = Number.isInteger(d.v) ? d.v : 1;
  if (from > SAVE_VERSION) throw new SaveVersionError(`save da versão ${from} é mais novo que o jogo (${SAVE_VERSION})`);
  const notes = [];
  let s = d;
  if (from < 2) {
    const seed = opts.seed || randomSeed;
    s = {
      ...s,
      v: 2,
      slot: opts.slot || s.slot || 'save-1',
      format: DEFAULT_FORMAT,
      formatHistory: [],
      box: Array.isArray(s.box) ? s.box : [],
      rng: { world: seed(), battle: seed() },
    };
    notes.push('v1 -> v2: formato AG, PC Box vazia, RNGs de mundo/batalha criados');
  }
  // campos que podem faltar em saves v2 editados à mão
  s.slot ||= opts.slot || 'save-1';
  s.format ||= DEFAULT_FORMAT;
  if (!Array.isArray(s.formatHistory)) s.formatHistory = [];
  if (!Array.isArray(s.box)) s.box = [];
  if (!s.rng || typeof s.rng !== 'object') s.rng = { world: randomSeed(), battle: randomSeed() };
  return { save: s, migrated: from < SAVE_VERSION, from, notes };
}
