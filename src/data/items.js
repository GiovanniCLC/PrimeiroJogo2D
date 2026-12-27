// Itens do jogo (Level design). Só tipos suportados: cura (`heal`, PS restaurados) e bola (`ball`, multiplicador de captura).
// Campos: name (PT-BR), type: 'heal' | 'ball', heal? | ball?, price (compra), sell (venda = metade), desc.
export const ITEMS = {
  potion: { name: 'Poção', type: 'heal', heal: 20, price: 300, sell: 150, desc: 'Restaura 20 PS de um Pokémon.' },
  superpotion: { name: 'Super Poção', type: 'heal', heal: 50, price: 700, sell: 350, desc: 'Restaura 50 PS de um Pokémon.' },
  hyperpotion: { name: 'Hiper Poção', type: 'heal', heal: 200, price: 1200, sell: 600, desc: 'Restaura 200 PS de um Pokémon.' },
  pokeball: { name: 'Poké Bola', type: 'ball', ball: 1, price: 200, sell: 100, desc: 'Captura Pokémon selvagens.' },
  greatball: { name: 'Great Ball', type: 'ball', ball: 1.5, price: 600, sell: 300, desc: 'Bola melhor que a Poké Bola.' },
  ultraball: { name: 'Ultra Ball', type: 'ball', ball: 2, price: 1200, sell: 600, desc: 'Bola de alto desempenho.' },
};

// Tabela de preços (compra) derivada de ITEMS: { potion: 300, ... }
export const PRICES = Object.fromEntries(Object.entries(ITEMS).map(([id, it]) => [id, it.price]));
// Estoque padrão de uma loja (role:'shop'), em ordem de exibição.
export const SHOP_STOCK = ['pokeball', 'greatball', 'potion', 'superpotion'];
