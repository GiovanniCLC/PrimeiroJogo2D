// Pokémon selvagens / dados de party (Level design).
import { SPECIES } from './registry.js';

// Golpes que a espécie conhece no nível `level`: os 4 últimos aprendidos (nível <= level). Sem nenhum -> startMoves.
export function movesAtLevel(species, level) {
  const sp = SPECIES[species];
  if (!sp) return ['Tackle'];
  const learned = Object.keys(sp.learnset).map(Number).filter((l) => l <= level).sort((a, b) => a - b).map((l) => sp.learnset[l]);
  const uniq = [...new Set(learned)];
  const moves = uniq.slice(-4);
  return moves.length ? moves : sp.startMoves.slice(0, 4);
}

// Exp mínima do nível (curva "média-rápida": nível^3).
export const expForLevel = (level) => level * level * level;

// Objeto de party (formato de state.party).
export function makeMonData(species, level) {
  const sp = SPECIES[species] || { ability: '' };
  return { species, level, exp: expForLevel(level), hp: null, maxHp: null, status: null, ability: sp.ability, moves: movesAtLevel(species, level) };
}

// Texto de import do Showdown (Teams.import) de um Pokémon selvagem/de treinador.
export function makeWildSet(species, level) {
  const m = makeMonData(species, level);
  return `${m.species}\nAbility: ${m.ability}\nLevel: ${m.level}\n${m.moves.map((x) => `- ${x}`).join('\n')}`;
}

// Time inteiro de um treinador [{species, level}] -> texto de import (sets separados por linha em branco).
export function makeTeamText(party) {
  return party.map((p) => makeWildSet(p.species, p.level)).join('\n\n');
}
