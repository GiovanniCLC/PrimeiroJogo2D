// Testes do motor de batalha, em Node: Showdown oficial (BattleSession) e LocalEngine (@pkmn/sim).
//  - protocolo (chunk com lines + request), HP persistente, status, cura, passTurn, validação.
import assert from 'node:assert/strict';
import { BattleSession } from '../../server/session.js';
import { LocalEngine } from '@aventura/core/engine/local.js';
import { PARTY, WILD } from '@aventura/core/engine/teams.js';

const results = [];
async function test(name, fn) {
  try { await fn(); console.log('OK   -', name); results.push(true); }
  catch (e) { console.log('FALHA -', name, '\n      ', e.message); results.push(false); }
}

// Adaptadores com a mesma interface: { start(opts), choose, heal, pass, end, on(fn) }
function showdownBackend() {
  const handlers = new Set();
  const s = new BattleSession((m) => handlers.forEach((h) => h(m)));
  return { name: 'showdown', start: (o) => s.start(o), choose: (c) => s.choose(c), heal: (n) => s.healActive(n), pass: () => s.passTurn(), end: () => s.destroy(), on: (fn) => handlers.add(fn) };
}
async function localBackend() {
  const e = new LocalEngine();
  await e.connect();
  return { name: 'local', start: (o) => e.startBattle(o), choose: (c) => e.choose(c), heal: (n) => e.healActive(n), pass: () => e.passTurn(), end: () => e.end(), on: (fn) => e.onMessage(fn) };
}

// espera a próxima mensagem 'chunk' que satisfaça pred
function waiter(b) {
  const q = [];
  let resolve = null;
  b.on((m) => { q.push(m); if (resolve) { const r = resolve; resolve = null; r(); } });
  return async function next(pred = () => true, ms = 8000) {
    const t0 = Date.now();
    for (;;) {
      const i = q.findIndex(pred);
      if (i >= 0) return q.splice(i, 1)[0];
      if (Date.now() - t0 > ms) throw new Error('timeout esperando mensagem');
      await new Promise((r) => { resolve = r; setTimeout(r, 50); });
    }
  };
}
const hasReq = (m) => m.type === 'chunk' && m.request && !m.request.wait;
const cond = (req, i) => req.side.pokemon[i].condition;

async function suite(make) {
  const probe = await make();
  const n = probe.name;
  probe.end();

  await test(`[${n}] protocolo: chunk com lines + request e batalha completa`, async () => {
    const b = await make(); const next = waiter(b);
    b.start({ playerTeam: PARTY, opponentTeam: WILD.Zigzagoon });
    let m = await next(hasReq);
    assert.ok(Array.isArray(m.lines) && m.lines.some((l) => l.startsWith('|switch|')));
    assert.equal(m.request.side.pokemon.length, 3);
    let turns = 0;
    for (;;) {
      if (m.request.forceSwitch) {
        const i = m.request.side.pokemon.findIndex((p) => !p.active && !p.condition.endsWith('fnt'));
        b.choose(`switch ${i + 1}`);
      } else b.choose('move 1');
      m = await next((x) => x.type === 'chunk' && (x.lines.some((l) => l.startsWith('|win|')) || hasReq(x)));
      if (m.lines.some((l) => l.startsWith('|win|'))) break;
      assert.ok(++turns < 300);
    }
    b.end();
  });

  await test(`[${n}] HP persistente (playerHp) + status`, async () => {
    const b = await make(); const next = waiter(b);
    b.start({ playerTeam: PARTY, opponentTeam: WILD.Zigzagoon, playerHp: [{ hp: 7, status: 'par' }, { hp: 3, status: null }, null] });
    const m = await next(hasReq);
    const c0 = cond(m.request, 0), c1 = cond(m.request, 1), c2 = cond(m.request, 2);
    assert.match(c0, /^7\/\d+ par$/, 'mon 0: ' + c0);
    assert.match(c1, /^3\/\d+$/, 'mon 1: ' + c1);
    const max2 = c2.split('/')[1];
    assert.equal(c2, `${max2}/${max2}`, 'mon 2 cheio: ' + c2);
    assert.ok(m.lines.some((l) => /^\|switch\|p1a: .*\|7\/\d+/.test(l)), 'linha |switch| com HP 7: ' + m.lines.filter((l) => l.startsWith('|switch|')));
    b.end();
  });

  await test(`[${n}] HP 0 (desmaiado) fica desmaiado e não é escolhido`, async () => {
    const b = await make(); const next = waiter(b);
    b.start({ playerTeam: PARTY, opponentTeam: WILD.Zigzagoon, playerHp: [null, { hp: 0, status: null }, null] });
    const m = await next(hasReq);
    assert.match(cond(m.request, 1), /fnt$/);
    b.end();
  });

  await test(`[${n}] healActive emite |-heal| e atualiza o request`, async () => {
    const b = await make(); const next = waiter(b);
    b.start({ playerTeam: PARTY, opponentTeam: WILD.Zigzagoon, playerHp: [{ hp: 5, status: null }] });
    await next(hasReq);
    assert.ok(b.heal(10));
    const m = await next((x) => x.type === 'chunk' && x.lines.some((l) => l.startsWith('|-heal|')));
    const line = m.lines.find((l) => l.startsWith('|-heal|'));
    assert.match(line, /^\|-heal\|p1a: [^|]+\|15\/\d+\|\[from\] item/, line);
    assert.match(cond(m.request, 0), /^15\//);
    b.end();
  });

  await test(`[${n}] passTurn gasta o turno sem golpe do jogador`, async () => {
    const b = await make(); const next = waiter(b);
    b.start({ playerTeam: PARTY, opponentTeam: WILD.Zigzagoon });
    const first = await next(hasReq);
    const pp0 = first.request.active[0].moves[0].pp;
    assert.ok(b.pass());
    const m = await next((x) => x.type === 'chunk' && x.lines.some((l) => l === '|turn|2'));
    assert.ok(!m.lines.some((l) => /^\|move\|p1a:/.test(l)), 'jogador não deveria ter usado golpe: ' + m.lines.join(' / '));
    assert.ok(!m.lines.some((l) => l.includes('flinch')), 'sem mensagem de flinch');
    assert.ok(m.lines.some((l) => /^\|move\|p2a:/.test(l)) || m.lines.some((l) => l.startsWith('|turn|')));
    if (m.request) assert.equal(m.request.active[0].moves[0].pp, pp0, 'PP intacto');
    b.end();
  });

  await test(`[${n}] escolhas inválidas são ignoradas`, async () => {
    const b = await make(); const next = waiter(b);
    b.start({ playerTeam: PARTY, opponentTeam: WILD.Zigzagoon });
    await next(hasReq);
    for (const bad of ['move 9', 'team 123', 'move 1; move 2', '', null, 42]) b.choose(bad);
    await new Promise((r) => setTimeout(r, 150));
    b.choose('move 1');
    const m = await next((x) => x.type === 'chunk' && x.lines.some((l) => l === '|turn|2'));
    assert.ok(m);
    b.end();
  });

  await test(`[${n}] time inválido/gigante gera erro, não derruba`, async () => {
    const b = await make(); const next = waiter(b);
    b.start({ playerTeam: 'x'.repeat(7000), opponentTeam: WILD.Zigzagoon });
    const m = await next((x) => x.type === 'error');
    assert.ok(m.message);
    b.end();
  });
}

await suite(async () => showdownBackend());
await suite(localBackend);

const failed = results.filter((x) => !x).length;
console.log(failed ? `\n${failed} teste(s) falharam` : `\nTodos os ${results.length} testes passaram`);
process.exit(failed ? 1 : 0);
