import { createRequire } from 'node:module';
import { BattleCore } from '../src/engine/core.js';

// O Showdown é CommonJS; createRequire evita problemas de import nomeado.
const require = createRequire(import.meta.url);
const { BattleStream, getPlayerStreams, Teams } = require('pokemon-showdown');
const { RandomPlayerAI } = require('pokemon-showdown/dist/sim/tools/random-player-ai.js');

export const SIM = { BattleStream, getPlayerStreams, Teams, RandomPlayerAI };

/** Uma batalha = BattleStream do Showdown oficial + IA aleatória no p2. */
export class BattleSession extends BattleCore {
  constructor(send) { super(send, SIM); }
}
