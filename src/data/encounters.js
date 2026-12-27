// Encontros selvagens por área. Chave = campo `encounters` do mapa.
// { rate: chance por passo em tile de encontro (g / q), entries: [{ species, min, max, weight }] }
export const ENCOUNTERS = {
  // Rota 1: níveis 2-5
  rota1: { rate: 0.15, entries: [
    { species: 'Zigzagoon', min: 2, max: 4, weight: 30 },
    { species: 'Poochyena', min: 2, max: 4, weight: 25 },
    { species: 'Wurmple', min: 2, max: 3, weight: 25 },
    { species: 'Taillow', min: 3, max: 5, weight: 10 },
    { species: 'Wingull', min: 3, max: 5, weight: 5 },
    { species: 'Ralts', min: 4, max: 5, weight: 5 } ] },
  // Bosque Sussurro: níveis 4-8
  bosque: { rate: 0.18, entries: [
    { species: 'Seedot', min: 4, max: 7, weight: 20 },
    { species: 'Shroomish', min: 5, max: 8, weight: 18 },
    { species: 'Wurmple', min: 4, max: 6, weight: 12 },
    { species: 'Lotad', min: 4, max: 6, weight: 10 },
    { species: 'Surskit', min: 5, max: 7, weight: 10 },
    { species: 'Nincada', min: 5, max: 7, weight: 10 },
    { species: 'Ralts', min: 5, max: 8, weight: 8 },
    { species: 'Slakoth', min: 6, max: 8, weight: 6 },
    { species: 'Azurill', min: 4, max: 5, weight: 3 },
    { species: 'Marill', min: 6, max: 7, weight: 2 },
    { species: 'Pikachu', min: 6, max: 8, weight: 1 } ] },
  // Gruta Eco: níveis 6-10
  caverna: { rate: 0.2, entries: [
    { species: 'Zubat', min: 6, max: 9, weight: 35 },
    { species: 'Geodude', min: 6, max: 9, weight: 25 },
    { species: 'Whismur', min: 6, max: 8, weight: 12 },
    { species: 'Machop', min: 7, max: 10, weight: 10 },
    { species: 'Makuhita', min: 7, max: 9, weight: 8 },
    { species: 'Aron', min: 7, max: 10, weight: 6 },
    { species: 'Electrike', min: 7, max: 9, weight: 4 } ] },
};

// Sorteia { species, level } da área (rnd = função 0..1, para testes).
export function rollEncounter(key, rnd = Math.random) {
  const area = ENCOUNTERS[key];
  if (!area) return null;
  const total = area.entries.reduce((a, e) => a + e.weight, 0);
  let r = rnd() * total;
  let e = area.entries[area.entries.length - 1];
  for (const en of area.entries) { if ((r -= en.weight) < 0) { e = en; break; } }
  return { species: e.species, level: e.min + Math.floor(rnd() * (e.max - e.min + 1)) };
}

// legado (Overworld antigo)
export const ROUTE1_ENCOUNTERS = ['Zigzagoon', 'Poochyena', 'Wurmple', 'Taillow'];
export const ENCOUNTER_RATE = 0.15;
