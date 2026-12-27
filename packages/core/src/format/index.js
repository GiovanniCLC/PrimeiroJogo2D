// Instância única do FormatPolicyEngine usada pelo jogo + carregamento preguiçoso do adapter.
import { FormatPolicyEngine } from './FormatPolicyEngine.js';
import { createShowdownAdapter } from '../showdown/adapter.js';
import { loadSim } from '../engine/local.js'; // local.js já carrega o @pkmn/sim sob demanda (chunk separado)

export const policy = new FormatPolicyEngine();

let loading = null;
/**
 * Garante que o formato pode ser avaliado. AG não precisa do simulador.
 * Os outros formatos carregam o @pkmn/sim (empacotado localmente: funciona offline).
 * @param {string} formatId
 * @param {() => Promise<object>} [loader] devolve { Dex, TeamValidator } (padrão: @pkmn/sim)
 */
export async function ensurePolicyReady(formatId, loader) {
  if (policy.isUnrestricted(formatId) || policy.adapter) return policy;
  loading ||= (async () => {
    const sim = loader ? await loader() : await loadSim();
    policy.setAdapter(createShowdownAdapter(sim));
  })().finally(() => { loading = null; });
  await loading;
  return policy;
}

export * from './FormatPolicyEngine.js';
export * from './formats.js';
