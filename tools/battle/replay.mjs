// Reexecuta logs de batalha (JSON) no Showdown travado e confere se dá o mesmo resultado.
// Uso: npm run replay -- <arquivo.json> [--verbose]
//   o arquivo pode ser 1 log, uma lista de logs ou o valor de localStorage 'aventura-battlelogs-v1'
import fs from 'node:fs';
import { SIM } from '../../server/session.js';
import { replayLog } from '@aventura/core/battle/replay.js';
import { logToTurns } from '@aventura/core/battle/replay-text.js';

const file = process.argv[2];
const verbose = process.argv.includes('--verbose');
if (!file) { console.error('uso: npm run replay -- <arquivo.json> [--verbose]'); process.exit(2); }
let data = JSON.parse(fs.readFileSync(file, 'utf8'));
if (typeof data === 'string') data = JSON.parse(data);
const logs = Array.isArray(data) ? data : [data];
let bad = 0;
for (const log of logs) {
  const r = await replayLog(log, SIM);
  const tag = r.matches ? 'OK  ' : 'DIF ';
  if (!r.matches) bad++;
  console.log(`${tag} ${log.id || '?'} ${log.format || '?'} resultado=${log.result} vencedor=${r.winner ?? '-'} ações=${r.used}/${log.choices?.length ?? 0}${r.matches ? '' : ` 1ª diferença na linha ${r.firstDiff}`}`);
  if (verbose) for (const t of logToTurns(log).turns) console.log(`  [${t.turn}] ${t.texts.join(' / ')}`);
}
process.exit(bad ? 1 : 0);
