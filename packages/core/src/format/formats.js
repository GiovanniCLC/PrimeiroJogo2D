// Formatos que o jogador pode escolher POR SAVE (Menu > Opções > FORMATO). ADR-0006.
// `id` = id do formato no Showdown. AG é o padrão de todo save novo.
export const DEFAULT_FORMAT = 'gen9anythinggoes';

export const FORMATS = [
  { id: 'gen9anythinggoes', short: 'AG', label: 'Anything Goes', desc: 'Tudo liberado (inclui Mega Rayquaza).', unrestricted: true },
  { id: 'gen9nationaldexubers', short: 'NATDEX UBERS', label: 'National Dex Ubers', desc: 'Dex nacional; só Mega Rayquaza e afins proibidos.' },
  { id: 'gen9nationaldex', short: 'NATDEX OU', label: 'National Dex OU', desc: 'Dex nacional, regras padrão de OU.' },
  { id: 'gen9ubers', short: 'GEN9 UBERS', label: '[Gen 9] Ubers', desc: 'Só Pokémon que existem na Gen 9.' },
  { id: 'gen9ou', short: 'GEN9 OU', label: '[Gen 9] OU', desc: 'Gen 9 padrão: lendários proibidos.' },
  { id: 'gen3ou', short: 'ADV OU', label: '[Gen 3] OU', desc: 'Regras da era GBA.' },
];

export const getFormat = (id) => FORMATS.find((f) => f.id === id) || null;
export const isKnownFormat = (id) => !!getFormat(id);
