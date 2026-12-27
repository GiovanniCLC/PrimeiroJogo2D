// TC-S04-066..067: sincronização do perfil no jogo (apps/web/src/profile.js), com localStorage e fetch falsos.
import test from 'node:test';
import assert from 'node:assert/strict';

const store = new Map();
globalThis.localStorage = {
  get length() { return store.size; }, key: (i) => [...store.keys()][i] ?? null,
  getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k), clear: () => store.clear(),
};
const server = new Map(); const puts = [];
globalThis.fetch = async (url, o = {}) => {
  const id = url.split('/').pop();
  const json = (status, body) => ({ ok: status === 200, status, json: async () => body });
  if (url.endsWith('/novo')) return json(200, { id: 'abcdef12-0000-0000-0000-000000000000' });
  if (o.method === 'PUT') { const b = JSON.parse(o.body); puts.push(b); server.set(id, b.dados); return json(200, { ok: true }); }
  return json(200, server.has(id) ? { id, existe: true, dados: server.get(id) } : { id, existe: false, dados: {} });
};
const { initProfile, uploadNow, getPlayerId } = await import('../../apps/web/src/profile.js');

test('TC-S04-066 navegador sem saves NUNCA apaga a cópia do servidor (regressão)', async () => {
  const r = await initProfile('');
  assert.equal(r.novo, true);
  const id = getPlayerId();
  server.set(id, { 'aventura-save-save-1': '{"party":[]}' });
  store.clear(); store.set('aventura-jogador-id', id);
  assert.equal(await uploadNow(), false, 'sem saves locais não envia');
  assert.deepEqual(Object.keys(server.get(id)), ['aventura-save-save-1'], 'servidor intacto');
});

test('TC-S04-067 só chaves do jogo são enviadas; save-9 (teste) fica de fora', async () => {
  store.set('aventura-save-save-1', '{"party":[1]}'); store.set('aventura-save-save-9', '{}'); store.set('outro-site', 'x');
  assert.equal(await uploadNow(), true);
  assert.deepEqual(Object.keys(puts.at(-1).dados), ['aventura-save-save-1']);
  assert.deepEqual(await initProfile('?teste'), { skip: 'teste' }, 'rota de teste não vira perfil');
});
