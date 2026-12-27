// Utilidades compartilhadas pelos testes (Node, sem navegador).
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const require = createRequire(path.join(ROOT, 'package.json'));
/** simulador oficial (o mesmo do servidor) */
export const PS = () => require('pokemon-showdown');
/** adapter real do Showdown para o FormatPolicyEngine */
export async function showdownAdapter() {
  const { createShowdownAdapter } = await import('@aventura/core/showdown/adapter.js');
  const { Dex, TeamValidator } = PS();
  return createShowdownAdapter({ Dex, TeamValidator });
}
