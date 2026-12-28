// E2E com playwright-core (sem baixar browsers): usa o Chrome do sistema.
//   CHROME_PATH=/usr/bin/google-chrome node tests/e2e.mjs
// Env: E2E_DIST (pasta já buildada; senão builda em /tmp), E2E_PORT (servidor, padrão 3010),
//      E2E_STATIC_PORT (site estático sem servidor, padrão 5180), E2E_SHOTS (pasta dos prints, padrão /tmp)
// Args: --only=rota (só a rota de teste, = npm run test:rota) · --only=slice · --update (regrava o golden da rota)
import { chromium } from 'playwright-core';
import { spawn, spawnSync } from 'node:child_process';
import http from 'node:http';
import net from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const ARGS = process.argv.slice(2);
const ONLY = (ARGS.find((a) => a.startsWith('--only=')) || '').slice(7) || (process.env.E2E_SLICE_ONLY ? 'slice' : '');
const UPDATE_GOLDEN = ARGS.includes('--update') || !!process.env.E2E_UPDATE_GOLDEN;
// Chrome/Edge: CHROME_PATH, ou o primeiro que existir (Linux, Windows)
const CHROME = process.env.CHROME_PATH || [
  '/usr/bin/google-chrome',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].find((p) => fs.existsSync(p)) || '/usr/bin/google-chrome';
const WS_PORT = Number(process.env.E2E_PORT || 3010);
const STATIC_PORT = Number(process.env.E2E_STATIC_PORT || 5180);
const PORT_3001_BUSY = await new Promise((resolve) => {
  const c = net.connect(3001, '127.0.0.1');
  c.once('connect', () => { c.destroy(); resolve(true); });
  c.once('error', () => resolve(false));
  c.setTimeout(800, () => { c.destroy(); resolve(false); });
});
const TMP = os.tmpdir();
const SHOTS = process.env.E2E_SHOTS || TMP;
const DIST = process.env.E2E_DIST || path.join(TMP, 'dist-engine-e2e');

const PROJECTS = {
  desktop: { viewport: { width: 1280, height: 720 } },
  mobile: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 },
};

// erros de rede esperados no sandbox (sprites do Showdown, favicon)
const IGNORE = /pokemonshowdown\.com|favicon|Failed to load resource|net::ERR_|ERR_INTERNET|ERR_NAME_NOT_RESOLVED|ERR_BLOCKED|ERR_CONNECTION|WebSocket connection to/i;

let failures = 0;
const log = (ok, msg) => { if (!ok) failures++; console.log(ok ? 'OK   -' : 'FALHA -', msg); };
const warn = (msg) => console.log('AVISO -', msg);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// aperta um botão virtual via window.__input (src/input.js): serve para teclado, touch e gamepad
const tapBtn = async (page, b) => {
  await page.evaluate((b) => window.__input?.press(b), b);
  await sleep(120);
  await page.evaluate((b) => window.__input?.release(b), b);
};

// ---------- infra ----------
if (!process.env.E2E_DIST) {
  console.log('[e2e] build em', DIST);
  const r = spawnSync(process.execPath, [path.join(ROOT, 'node_modules/vite/bin/vite.js'), 'build', '--outDir', DIST, '--emptyOutDir'], { cwd: ROOT, stdio: 'pipe' });
  if (r.status !== 0) { console.log(r.stdout?.toString(), r.stderr?.toString()); process.exit(1); }
}

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.gif': 'image/gif', '.glb': 'model/gltf-binary' };
const staticSrv = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(DIST, path.normalize(p));
  if (!f.startsWith(DIST) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => staticSrv.listen(STATIC_PORT, '127.0.0.1', r));

const server = spawn(process.execPath, [path.join(ROOT, 'server/server.js')], {
  cwd: ROOT, env: { ...process.env, PORT: String(WS_PORT), HOST: '127.0.0.1', DIST_DIR: DIST }, stdio: 'pipe',
});
let serverOut = '';
server.stdout.on('data', (d) => { serverOut += d; });
server.stderr.on('data', (d) => { serverOut += d; });
for (let i = 0; i < 50 && !/Showdown sim/.test(serverOut); i++) await sleep(100);
if (!/Showdown sim/.test(serverOut)) { console.log('servidor não subiu:', serverOut); process.exit(1); }

const browser = await chromium.launch({
  executablePath: CHROME, headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
});

// ---------- cenário ----------
async function scenario(projectName, mode) {
  const label = `${projectName}/${mode.name}`;
  const ctx = await browser.newContext({ ...PROJECTS[projectName], serviceWorkers: 'block' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const t = m.text() + ' ' + (m.location()?.url || '');
    if (!IGNORE.test(t)) errors.push('console: ' + m.text());
  });

  await page.goto(mode.url, { waitUntil: 'domcontentloaded' });

  // canvas visível
  try {
    await page.waitForSelector('canvas', { state: 'visible', timeout: 15000 });
    const box = await page.locator('canvas').first().boundingBox();
    log(!!box && box.width > 50 && box.height > 50, `[${label}] canvas visível (${Math.round(box?.width)}x${Math.round(box?.height)})`);
  } catch { log(false, `[${label}] canvas não apareceu`); }

  // jogo pronto: alguma cena de jogo ativa
  const sceneReady = await page.waitForFunction(() => {
    const g = window.game;
    return g && ['Title', 'Overworld'].some((k) => g.scene.isActive(k));
  }, null, { timeout: 20000 }).then(() => true, () => false);
  log(sceneReady, `[${label}] cena Title/Overworld ativa`);

  // se estiver na Title, tenta avançar com Enter/Z; senão força o Overworld
  if (sceneReady) {
    // NOVO JOGO → intro → nome (START confirma) → mundo, como no vertical slice
    for (let i = 0; i < 120 && !(await page.evaluate(() => window.game.scene.isActive('Overworld'))); i++) {
      await tapBtn(page, i % 6 === 5 ? 'start' : 'a');
      await sleep(150);
    }
    if (!(await page.evaluate(() => window.game.scene.isActive('Overworld')))) {
      warn(`[${label}] Title não avançou por teclado; forçando Overworld`);
      await page.evaluate(() => { const g = window.game; g.scene.getScenes(true).forEach((s) => g.scene.stop(s.scene.key)); g.scene.start('Overworld'); });
      await sleep(800);
    }
  }

  // vai para a batalha
  let launched = true;
  try {
    await page.evaluate(() => {
      const g = window.game;
      if (!window.__state.party.length || window.__state.party[0].species !== 'Torchic') window.__state.newGame('Torchic');
      g.scene.run('Battle', { wild: { species: 'Zigzagoon', level: 5 } });
      if (g.scene.isActive('Overworld')) g.scene.pause('Overworld');
    });
  } catch (e) { launched = false; log(false, `[${label}] cena Battle quebrou ao iniciar: ${String(e.message).split('\n')[0]}`); }
  const gotBattle = launched && await page.waitForFunction(() => window.game.scene.isActive('Battle'), null, { timeout: 10000 }).then(() => true, () => false);
  if (launched) log(gotBattle, `[${label}] cena Battle ativa`);

  // sem Battle funcional, ainda validamos o engine direto no navegador
  if (!gotBattle) {
    await page.evaluate(async () => {
      const e = window.__engine;
      await e.connect();
      e.startBattle({ playerTeam: 'Torchic\nAbility: Blaze\nLevel: 10\n- Scratch\n- Ember\n- Growl\n- Quick Attack', opponentTeam: 'Zigzagoon\nAbility: Pickup\nLevel: 5\n- Tackle', playerHp: [{ hp: 12, status: null }] });
    });
  }

  // engine conectou e recebeu o 1º request
  const gotReq = await page.waitForFunction(() => window.__engine?.debug?.requests > 0, null, { timeout: 20000 }).then(() => true, () => false);
  const engMode = await page.evaluate(() => window.__engine?.mode);
  log(gotReq, `[${label}] engine recebeu request (backend=${engMode})`);
  // modo estático: o jogo também tenta ws://<host>:3001; se já houver um servidor ali (ex.: RetroHub), usar ws é o certo
  if (mode.expect === 'local' && mode.name === 'estatico' && engMode === 'ws' && PORT_3001_BUSY) warn(`[${label}] porta 3001 ocupada por outro servidor: o jogo usou ws (comportamento correto)`);
  else log(engMode === mode.expect, `[${label}] backend esperado "${mode.expect}"`);
  await page.screenshot({ path: path.join(SHOTS, `e2e-${projectName}-${mode.name}-1-battle.png`) });

  // escolher um golpe pela UI (botão A virtual via window.__input)
  const chooses0 = await page.evaluate(() => window.__engine?.debug?.chooses || 0);
  const chunks0 = await page.evaluate(() => window.__engine?.debug?.chunks || 0);
  let viaUi = false;
  await sleep(4000); // abertura da batalha (wipe + textos) antes do menu aceitar A
  for (let i = 0; gotBattle && i < 12 && !viaUi; i++) {
    await tapBtn(page, 'a');
    await sleep(500);
    viaUi = (await page.evaluate(() => window.__engine?.debug?.chooses || 0)) > chooses0;
  }
  if (viaUi) log(true, `[${label}] escolheu um golpe pela UI`);
  else if (gotBattle) log(false, `[${label}] UI da Batalha não gerou 'choose' (window.__input)`);

  // garante um turno de verdade (pela UI ou direto no engine)
  const chunksBefore = chunks0;
  const turn = await page.evaluate(async (before) => {
    const e = window.__engine;
    if (e.debug.chooses === 0 || !e.debug.lastRequest) e.choose('move 1');
    for (let i = 0; i < 100 && e.debug.chunks <= before; i++) await new Promise((r) => setTimeout(r, 100));
    return { chunks: e.debug.chunks, chooses: e.debug.chooses, ok: e.debug.chunks > before };
  }, chunksBefore);
  log(turn.ok, `[${label}] turno jogado (chunks=${turn.chunks}, chooses=${turn.chooses})`);
  await sleep(1200);
  await page.screenshot({ path: path.join(SHOTS, `e2e-${projectName}-${mode.name}-2-turn.png`) });

  log(errors.length === 0, `[${label}] sem erros de console/pageerror` + (errors.length ? '\n    ' + errors.slice(0, 5).join('\n    ') : ''));
  await ctx.close();
}

// ---------- vertical slice jogado pelos botões (TC-S02-005, TC-S02-032, TC-S02-050, TC-S01-110) ----------
async function verticalSlice() {
  const label = 'slice';
  const ctx = await browser.newContext({ ...PROJECTS.desktop, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !IGNORE.test(m.text() + ' ' + (m.location()?.url || ''))) errors.push('console: ' + m.text()); });
  const ev = (fn, arg) => page.evaluate(fn, arg);
  const active = (k) => ev((k) => window.game?.scene.isActive(k), k);
  const until = async (fn, ms = 10000) => { for (let t = 0; t < ms; t += 100) { if (await fn()) return true; await sleep(100); } return false; };
  const shot = (n) => page.screenshot({ path: path.join(SHOTS, `e2e-slice-${n}.png`) });
  const top = () => ev(() => { const st = window.game.scene.getScene('Menu')?.stack; const t = st?.top; return t ? { box: t.boxTitle?.text ?? null, logs: !!t.logs, opts: !!t.pendingFormat } : null; });

  await page.goto(`http://127.0.0.1:${WS_PORT}/`, { waitUntil: 'domcontentloaded' });
  log(await until(() => active('Title'), 20000), `[${label}] título abriu`);
  await sleep(600);
  // TC-S04-030: Título > SEED pelos botões: FIXA e último dígito +1 (20261227 -> 20261228)
  await tapBtn(page, 'down'); await sleep(200); await tapBtn(page, 'a'); await sleep(500);
  await tapBtn(page, 'right'); await sleep(200);           // MODO: ALEATÓRIA -> FIXA
  await tapBtn(page, 'down'); await sleep(200);            // linha SEED (cursor no último dígito)
  await tapBtn(page, 'up'); await sleep(200);              // dígito +1
  await tapBtn(page, 'b'); await sleep(500);
  const seedSet = await ev(() => ({ mode: __state.settings.seedMode, seed: __state.settings.seed }));
  log(seedSet.mode === 'fixed' && seedSet.seed === 20261228, `[${label}] Título > SEED: FIXA 20261228 pelos botões (${JSON.stringify(seedSet)})`);
  await tapBtn(page, 'up'); await sleep(300);              // volta o cursor para NOVO JOGO
  // NOVO JOGO (sem saves vai direto para o SAVE 1): A em tudo; START confirma o nome
  for (let i = 0; i < 120 && !(await active('Overworld')); i++) { await tapBtn(page, i % 6 === 5 ? 'start' : 'a'); await sleep(150); }
  log(await active('Overworld'), `[${label}] novo jogo pelos botões → mundo`);
  const st0 = await ev(() => ({ slot: __state.slot, party: __state.party.map((m) => m.species), format: __state.format, runSeed: __state.runSeed, mode: __state.runSeedMode }));
  log(st0.runSeed === 20261228 && st0.mode === 'fixed', `[${label}] NOVO JOGO usou a seed fixa escolhida (${st0.runSeed})`);
  log(st0.slot === 'save-1' && st0.party.length === 1 && st0.format === 'gen9anythinggoes', `[${label}] save-1, 1 Pokémon, formato AG (${JSON.stringify(st0)})`);
  await sleep(1500);
  await shot('1-mundo');

  // PC: guardar e sacar
  await ev(() => { __state.addMon({ species: 'Zigzagoon', level: 3 }); });
  await tapBtn(page, 'start'); await until(() => active('Menu'), 3000); await sleep(300);
  await tapBtn(page, 'down'); await sleep(150); await tapBtn(page, 'a'); await sleep(400);
  log(String((await top())?.box || '').startsWith('CAIXA'), `[${label}] Start > PC abre a caixa`);
  await tapBtn(page, 'down'); await sleep(150); await tapBtn(page, 'a'); await sleep(300); await tapBtn(page, 'a'); await sleep(400);
  const afterDep = await ev(() => ({ p: __state.party.length, b: __state.box.length }));
  log(afterDep.p === 1 && afterDep.b === 1, `[${label}] GUARDAR leva para a caixa (${JSON.stringify(afterDep)})`);
  await shot('2-pc');
  await tapBtn(page, 'right'); await sleep(200); await tapBtn(page, 'a'); await sleep(300); await tapBtn(page, 'a'); await sleep(400);
  const afterWd = await ev(() => ({ p: __state.party.length, b: __state.box.length }));
  log(afterWd.p === 2 && afterWd.b === 0, `[${label}] SACAR volta para a equipe (${JSON.stringify(afterWd)})`);
  await tapBtn(page, 'b'); await sleep(400);

  // Opções > RESOLUÇÃO: AUTO -> 1x -> AUTO
  for (let i = 0; i < 4; i++) { await tapBtn(page, 'down'); await sleep(120); }
  await tapBtn(page, 'a'); await sleep(400);
  for (let i = 0; i < 3; i++) { await tapBtn(page, 'down'); await sleep(120); }
  await tapBtn(page, 'right'); await sleep(500);
  const one = await ev(() => ({ w: game.canvas.width, s: __state.settings.renderScale }));
  log(one.s === 1 && one.w === 480, `[${label}] RESOLUÇÃO 1x → canvas 480px (tela 16:9, ADR-0016) (${JSON.stringify(one)})`);
  await tapBtn(page, 'left'); await sleep(500);
  const auto = await ev(() => ({ w: game.canvas.width, s: __state.settings.renderScale, k: __renderScale.get() }));
  log(auto.s === 'auto' && auto.w === 480 * auto.k, `[${label}] RESOLUÇÃO AUTO → ${auto.k}x`);
  await tapBtn(page, 'b'); await sleep(300); await tapBtn(page, 'b'); await sleep(500);
  log(await active('Overworld') && !(await active('Menu')), `[${label}] menu fecha e volta ao mundo`);

  // batalha selvagem + FUGIR pelo menu
  await ev(() => { window.__battleDebug = { forceRun: true }; game.scene.getScene('Overworld').launchBattle({ wild: { species: 'Zigzagoon', level: 3 } }); });
  log(await until(() => active('Battle'), 8000), `[${label}] batalha abriu`);
  await until(() => ev(() => window.__engine?.debug?.requests > 0), 20000);
  await sleep(4500);
  await shot('3-batalha');
  // TC-S03-010: palco 3D ativo com GIF animado; perda de contexto cai no 2D e volta
  const b3d = await ev(() => {
    const v = window.__battle?.view3d; const c = document.createElement('canvas');
    return { gl: !!c.getContext('webgl'), on: !!v?.active, anim: !!v?.stage.mons.p2?.animated, p1: !!v?.stage.mons.p1, frames: v?.stage.stats.frames || 0 };
  });
  if (!b3d.gl) warn(`[${label}] navegador sem WebGL: batalha 3D não testada (fallback 2D)`);
  else log(b3d.on && b3d.anim && b3d.p1 && b3d.frames > 30, `[${label}] BATALHA 3D ativa com Pokémon animado (${JSON.stringify(b3d)})`);
  if (b3d.on) {
    const lost = await ev(async () => {
      const v = window.__battle.view3d; const ext = v.stage.gl.getExtension('WEBGL_lose_context');
      ext.loseContext(); await new Promise((r) => setTimeout(r, 300));
      const during = { on: v.active, sprite2d: v.proxies.p2?.willRender(window.__battle.cameras.main) === true };
      ext.restoreContext(); await new Promise((r) => setTimeout(r, 600));
      return { during, after: v.active };
    });
    log(!lost.during.on && lost.during.sprite2d && lost.after, `[${label}] contexto WebGL perdido → sprites 2D; recuperado → 3D (${JSON.stringify(lost)})`);
  }
  await tapBtn(page, 'down'); await sleep(200); await tapBtn(page, 'right'); await sleep(200); await tapBtn(page, 'a');
  for (let i = 0; i < 30 && !(await active('Overworld') && !(await active('Battle'))); i++) { await sleep(300); if (i % 3 === 2) await tapBtn(page, 'a'); }
  const after = await ev(() => ({ lock: window.__lock?.holder ?? null, last: __state.battleLogs().at(-1)?.result, ow: game.scene.isActive('Overworld') }));
  log(after.ow && after.lock === null && after.last === 'run', `[${label}] FUGIR volta ao mundo, solta a trava e grava o log (${JSON.stringify(after)})`);
  await ev(() => { window.__battleDebug = {}; __state.save(); });

  // recarrega: CONTINUAR → escolhe o SAVE 1 → mundo
  await page.reload({ waitUntil: 'domcontentloaded' });
  await until(() => active('Title'), 20000); await sleep(800);
  await tapBtn(page, 'a'); await sleep(500); // CONTINUAR (cursor já está nele)
  await tapBtn(page, 'a');
  log(await until(() => active('Overworld'), 8000), `[${label}] CONTINUAR → slot → mundo`);
  log(await ev(() => __state.party.length === 2 && __state.slot === 'save-1'), `[${label}] save carregado com a equipe certa`);
  await shot('4-continuar');
  // TC-S04-002: o PRIMEIRO Start depois de carregar o save abre o menu (não é engolido)
  await sleep(700);
  await tapBtn(page, 'start');
  log(await until(() => active('Menu'), 3000), `[${label}] 1º Start depois do CONTINUAR abre o menu`);
  await tapBtn(page, 'b'); await sleep(400);
  log(errors.length === 0, `[${label}] sem erros de console` + (errors.length ? '\n    ' + errors.slice(0, 5).join('\n    ') : ''));
  await ctx.close();
}

// ---------- ROTA DE TESTE (TC-S04-020..024, docs/testing/ROTA-TESTE.md) ----------
// Roda o roteiro padrão (apps/web/src/testroute/script.js) em navegadores limpos e compara os traces.
const ROUTE_SEED = 20261227;
const ROUTE_ALT_SEED = 42;
const GOLDEN_DIR = path.join(ROOT, 'tests/e2e/golden');
const goldenFile = (seed, engine) => path.join(GOLDEN_DIR, `rota-teste.seed-${seed}.${engine}.json`);

/** primeiro caminho onde dois JSON diferem (para a mensagem de falha) */
function firstDiff(a, b, p = '$') {
  if (JSON.stringify(a) === JSON.stringify(b)) return null;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return `${p}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`;
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const d = firstDiff(a[k], b[k], `${p}.${k}`); if (d) return d; }
  return p;
}

async function runRoute(seed, extra = '') {
  const ctx = await browser.newContext({ ...PROJECTS.desktop, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !IGNORE.test(m.text() + ' ' + (m.location()?.url || ''))) errors.push('console: ' + m.text()); });
  const url = `http://127.0.0.1:${WS_PORT}/?teste&seed=${seed}&engine=local${extra}`;
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__testRoute && window.game?.scene.isActive('Overworld'), null, { timeout: 30000 });
  const res = await page.evaluate(() => window.__testRoute.run());
  await page.screenshot({ path: path.join(SHOTS, `e2e-rota-${seed}${extra.replace(/\W/g, '')}.png`) });
  const slots = await page.evaluate(() => ({ title: __state.hasAnySave(), settings: localStorage.getItem('gba-base-settings-v1') }));
  await ctx.close();
  return { url, res, errors, slots };
}

async function rotaTeste() {
  const label = 'rota';
  console.log(`[e2e] rota de teste: 4 runs em paralelo (seed ${ROUTE_SEED} ×3, seed ${ROUTE_ALT_SEED} ×1)`);
  const [a1, a2, a3, b] = await Promise.all([runRoute(ROUTE_SEED), runRoute(ROUTE_SEED), runRoute(ROUTE_SEED, '&3d=0'), runRoute(ROUTE_ALT_SEED)]);
  for (const [n, r] of Object.entries({ a1, a2, a3, b })) {
    log(r.res.ok, `[${label}] run ${n} terminou o roteiro (${r.res.ok ? `${r.res.trace.steps} passos, ${r.res.trace.events.filter((e) => e.type === 'battle').length} batalhas, ${r.res.ms} ms` : r.res.error + ' em ' + JSON.stringify(r.res.at)})`);
    log(r.errors.length === 0, `[${label}] run ${n} sem erros de console` + (r.errors.length ? '\n    ' + r.errors.slice(0, 3).join('\n    ') : ''));
  }
  if (![a1, a2, a3, b].every((r) => r.res.ok)) return;
  const A = a1.res.trace;
  log(A.engine === 'local' && A.final.runSeed === ROUTE_SEED, `[${label}] motor local e seed ${ROUTE_SEED} no save`);
  log(A.events.some((e) => e.type === 'battle' && e.kind === 'trainer' && e.result === 'win'), `[${label}] venceu o treinador da rota`);
  log(A.events.some((e) => e.type === 'battle' && e.kind === 'wild'), `[${label}] teve encontro selvagem na grama`);
  log(A.final.flags.includes('teste_item') && A.final.bag.potion === 4, `[${label}] pegou o item (Poção: ${A.final.bag.potion})`);
  log(!a1.slots.title, `[${label}] run de teste não aparece nos saves do título (slot isolado)`);
  let d = firstDiff(A, a2.res.trace);
  log(!d, `[${label}] TC-S04-021 mesma seed => trace idêntico${d ? ' — difere em ' + d : ''}`);
  d = firstDiff(A, a3.res.trace);
  log(!d, `[${label}] TC-S04-022 batalha 2D x 3D não muda a run${d ? ' — difere em ' + d : ''}`);
  log(!!firstDiff(A.final.rng, b.res.trace.final.rng), `[${label}] TC-S04-023 seed diferente => run diferente`);
  // TC-S04-024: golden
  const gf = goldenFile(ROUTE_SEED, A.engine);
  if (UPDATE_GOLDEN || !fs.existsSync(gf)) {
    fs.mkdirSync(GOLDEN_DIR, { recursive: true });
    fs.writeFileSync(gf, JSON.stringify(A, null, 2) + '\n');
    warn(`[${label}] golden ${UPDATE_GOLDEN ? 'regravado' : 'criado'}: ${path.relative(ROOT, gf)} (confira e faça commit)`);
  } else {
    d = firstDiff(JSON.parse(fs.readFileSync(gf, 'utf8')), A);
    log(!d, `[${label}] TC-S04-024 trace igual ao golden ${path.basename(gf)}${d ? ' — difere em ' + d + ' (mudança intencional? rode npm run test:rota -- --update)' : ''}`);
  }
}

const MODES = [
  { name: 'ws', url: `http://127.0.0.1:${WS_PORT}/`, expect: 'ws' },                       // servidor Node (site + ws mesma porta)
  { name: 'estatico', url: `http://127.0.0.1:${STATIC_PORT}/`, expect: 'local' },          // hospedagem estática pura: cai no local
  { name: 'local', url: `http://127.0.0.1:${WS_PORT}/?engine=local`, expect: 'local' },     // forçado
];

try {
  if (!ONLY || ONLY === 'rota') await rotaTeste();
  if (!ONLY || ONLY === 'slice') await verticalSlice();
  if (!ONLY) for (const p of Object.keys(PROJECTS)) for (const m of MODES) await scenario(p, m);
} catch (e) {
  log(false, 'exceção no e2e: ' + (e?.stack || e));
} finally {
  await browser.close().catch(() => {});
  server.kill();
  staticSrv.close();
}
console.log(failures ? `\n${failures} falha(s) no e2e` : '\nE2E ok');
process.exit(failures ? 1 : 0);
