// Roteiro PADRÃO da rota de teste (ADR-0010, docs/testing/ROTA-TESTE.md).
// Mapa: packages/data-json/vanilla/maps/rota_teste.json — início (3,8) olhando para cima.
// Comandos: walk 'U2 L3' (passos de 1 tile; vira antes se precisar) · face 'R' · press 'a'
//           (aperta e espera tudo acalmar) · mark 'nome' (ponto de controle no trace).
// Diálogos que aparecem no caminho: A. Batalhas: regra fixa LUTAR → golpe de maior poder base.
// Mudou o roteiro ou o mapa? Rode `npm run test:rota -- --update` para regravar o golden.
export const ROUTE_VERSION = 1;

export const DEFAULT_SCRIPT = [
  { mark: 'inicio' },
  { walk: 'U2' }, { press: 'a' }, { mark: 'cura' },              // enfermeira (3,5)
  { walk: 'R3 U1' }, { face: 'R' }, { press: 'a' }, { mark: 'item' }, // menina (7,5): +1 Poção
  { walk: 'U3 L5' }, { face: 'U' }, { press: 'a' }, { mark: 'placa' }, // placa (1,1)
  { walk: 'R3' }, { face: 'D' }, { press: 'a' }, { mark: 'conversa' }, // menino (4,3)
  { walk: 'R6 D3 R5' }, { mark: 'treinador' },                     // entra na visão do treinador (15,3) => batalha
  { walk: 'D2' },
  ...Array.from({ length: 5 }, () => ({ walk: 'L3 R3' })),        // 30 passos na grama => encontros
  { mark: 'grama' },
  { save: true }, { mark: 'fim' },
];
