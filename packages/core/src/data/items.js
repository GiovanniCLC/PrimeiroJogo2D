// Itens: dados em @aventura/data-json/vanilla/items.json (via registro com mods).
import { ITEMS, SHOP_STOCK } from './registry.js';

export { ITEMS, SHOP_STOCK };
/** Tabela de preços (compra) derivada de ITEMS: { potion: 300, ... } — sempre atual (respeita mods). */
export const priceOf = (id) => ITEMS[id]?.price ?? 0;
