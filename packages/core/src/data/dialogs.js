// Falas do jogo (vêm de packages/data-json/vanilla/dialogs.json, + mods). Headless.
//   say('mundo.cura_pronto')                      -> ['Prontinho! ...', 'Volte sempre ...']
//   say('mundo.item_recebido', { item: 'Poção' }) -> ['Você recebeu Poção!']
//   line('historia.escolher_inicial', {...})      -> uma string (linhas juntadas com espaço)
// Variáveis: {nome}, {item}, {especie}, {tipo}... Chave que não existe => mostra a chave (nunca quebra).
export const DIALOGS = {};

const get = (key) => key.split('.').reduce((o, k) => (o && typeof o === 'object' ? o[k] : undefined), DIALOGS);
const fill = (s, vars) => String(s).replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? String(vars[k]) : m));

/** lista de falas (sempre array) */
export function say(key, vars = {}) {
  const v = get(key);
  if (v == null) return [`[${key}]`];
  return (Array.isArray(v) ? v : [v]).map((s) => fill(s, vars));
}

/** uma fala só (para caixas de pergunta) */
export const line = (key, vars) => say(key, vars).join(' ');

/** existe a chave? */
export const hasDialog = (key) => get(key) != null;

/**
 * Coloca as falas dos mapas (dialogs.mapas) dentro dos mapas: npc.dialog, npc.flagDialog.dialog, sign.text.
 * Devolve mapas NOVOS (não muda os originais). Falas que faltarem ficam de fora (o validador avisa).
 */
export function applyMapDialogs(maps, mapas = {}) {
  const out = {};
  for (const [id, m] of Object.entries(maps)) {
    const d = mapas[id] || {};
    out[id] = {
      ...m,
      npcs: (m.npcs || []).map((n) => {
        const t = d.npcs?.[n.id];
        if (!t) return n;
        const r = { ...n };
        if (t.fala) r.dialog = t.fala;
        if (t.depois && n.flagDialog) r.flagDialog = { ...n.flagDialog, dialog: t.depois };
        return r;
      }),
      signs: (m.signs || []).map((s) => (d.placas?.[`${s.x},${s.y}`] ? { ...s, text: d.placas[`${s.x},${s.y}`] } : s)),
    };
  }
  return out;
}
