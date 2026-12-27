// Perfil do jogador no servidor (ADR-0013). Cada navegador ganha um ID; depois de cada save, os dados do
// jogo no localStorage são copiados para o servidor (SavesDosJogadores/<id>.json). Se o navegador perder
// os saves, eles voltam sozinhos. `?vincular=<id>` (link gerado na aba Admin do editor) faz ESTE aparelho
// usar o perfil de outro (ex.: continuar no celular o jogo do PC).
// Sem servidor (site estático/offline) tudo isso é pulado em silêncio: o jogo funciona igual.
import { state } from '@aventura/core/state/index.js';

export const PLAYER_ID_KEY = 'aventura-jogador-id';
const ID_RE = /^[A-Za-z0-9-]{8,64}$/;
const GAME_KEY = /^(aventura-save-save-[1-8]|aventura-backup-save-[1-8]-\d+|gba-base-save-v1|gba-base-settings-v1|aventura-battlelogs-v1)$/;
const SAVE_KEY = /^(aventura-save-save-[1-8]|gba-base-save-v1)$/;
let playerId = null;
let online = false;

const ls = () => { try { return globalThis.localStorage || null; } catch { return null; } };
export const getPlayerId = () => playerId;
export const isProfileOnline = () => online;

async function req(method, url, body, ms = 2000) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { method, signal: ctl.signal, headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined, keepalive: method === 'PUT' && body && JSON.stringify(body).length < 60000 });
    if (!r.ok) return { status: r.status };
    return { status: r.status, json: await r.json() };
  } catch { return { status: 0 }; } finally { clearTimeout(t); }
}

function gameData() {
  const s = ls(); const out = {};
  if (!s) return out;
  for (let i = 0; i < s.length; i++) { const k = s.key(i); if (k && GAME_KEY.test(k)) out[k] = s.getItem(k); }
  return out;
}
const hasLocalSaves = () => Object.keys(gameData()).some((k) => SAVE_KEY.test(k));
function replaceLocal(dados) {
  const s = ls(); if (!s) return;
  for (const k of Object.keys(gameData())) s.removeItem(k);
  for (const [k, v] of Object.entries(dados || {})) if (GAME_KEY.test(k) && typeof v === 'string') s.setItem(k, v);
  state.loadSettings(); state.applySettings();
}

let timer = null;
export function uploadSoon(ms = 1500) {
  if (!online || !playerId) return;
  clearTimeout(timer);
  timer = setTimeout(uploadNow, ms);
}
export async function uploadNow() {
  clearTimeout(timer); timer = null;
  if (!online || !playerId) return false;
  // nunca manda um armazenamento SEM saves: isso apagaria a cópia do servidor (ex.: navegador limpo antes de restaurar)
  if (!hasLocalSaves()) return false;
  const r = await req('PUT', `api/jogadores/${playerId}`, { dados: gameData() }, 5000);
  return r.status === 200;
}

/** chamado no boot, antes das cenas. Devolve o que aconteceu (para log/testes). */
export async function initProfile(search = globalThis.location?.search || '') {
  const q = new URLSearchParams(search);
  if (q.has('teste') || q.get('rota') === 'teste' || q.has('testar')) return { skip: 'teste' }; // runs de teste não viram perfil
  const s = ls();
  if (!s) return { skip: 'sem localStorage' };
  const result = {};
  const link = q.get('vincular');
  if (link && ID_RE.test(link)) {
    const r = await req('GET', `api/jogadores/${link}`);
    if (r.status === 200 && r.json?.existe) {
      s.setItem(PLAYER_ID_KEY, link); replaceLocal(r.json.dados); result.vinculado = true;
    } else result.vinculoFalhou = r.status === 200 ? 'perfil não existe' : r.status;
    q.delete('vincular');
    const rest = q.toString();
    globalThis.history?.replaceState(null, '', `${location.pathname}${rest ? `?${rest}` : ''}${location.hash}`);
  }
  playerId = s.getItem(PLAYER_ID_KEY);
  if (!ID_RE.test(playerId || '')) {
    const r = await req('GET', 'api/jogadores/novo');
    if (r.status !== 200 || !ID_RE.test(r.json?.id || '')) return { ...result, skip: 'sem servidor' };
    playerId = r.json.id; s.setItem(PLAYER_ID_KEY, playerId); result.novo = true;
  }
  online = true;
  if (!hasLocalSaves() && !result.vinculado) {
    const r = await req('GET', `api/jogadores/${playerId}`);
    if (r.status === 200 && Object.keys(r.json?.dados || {}).some((k) => SAVE_KEY.test(k))) { replaceLocal(r.json.dados); result.restaurado = true; }
    else if (r.status === 0) online = false;
  }
  // depois de cada save, manda a cópia (com atraso, para juntar vários saves seguidos)
  const save = state.save.bind(state);
  state.save = (...a) => { const ok = save(...a); uploadSoon(); return ok; };
  globalThis.document?.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && timer) uploadNow(); });
  if (hasLocalSaves()) uploadSoon(300);
  return { ...result, id: playerId };
}
