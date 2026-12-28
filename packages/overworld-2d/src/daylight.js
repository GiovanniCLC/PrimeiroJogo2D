// Luz do período do dia (parte PURA, ADR-0016). O Overworld pinta um retângulo em modo MULTIPLY por cima do mundo
// (abaixo da interface): manhã levemente quente, tarde neutra, entardecer dourado, noite azulada.
// Interiores e cavernas não recebem luz de fora.

export const PERIODS = Object.freeze([
  { id: 'manha', from: 6, to: 11, tint: 0xfff2dc, alpha: 1 },
  { id: 'tarde', from: 11, to: 17, tint: 0xffffff, alpha: 0 },
  { id: 'entardecer', from: 17, to: 19, tint: 0xffc89a, alpha: 1 },
  { id: 'noite', from: 19, to: 30, tint: 0x6a78b8, alpha: 1 }, // 19h..6h (30 = 6h do dia seguinte)
]);

/** período para uma hora 0..23 (aceita fração) */
export function periodAt(hour) {
  const h = ((Number(hour) % 24) + 24) % 24;
  const hh = h < 6 ? h + 24 : h;
  return PERIODS.find((p) => hh >= p.from && hh < p.to) || PERIODS[1];
}

/** mapas sem luz de fora: música de interior/caverna ou "indoor": true no mapa */
export const isIndoor = (map) => !!(map && (map.indoor || map.music === 'indoor' || map.music === 'cave'));

/**
 * Luz a aplicar: { id, tint, alpha }. `force` = id de um período (ex.: ?hora=noite) ou 'dia' (sem luz).
 * Rota de teste/e2e passam force='dia' para o visual não depender do relógio.
 */
export function daylight(map, { hour = new Date().getHours(), force = null } = {}) {
  if (isIndoor(map) || force === 'dia') return { id: 'dentro', tint: 0xffffff, alpha: 0 };
  const p = (force && PERIODS.find((x) => x.id === force)) || periodAt(hour);
  return { id: p.id, tint: p.tint, alpha: p.alpha };
}
