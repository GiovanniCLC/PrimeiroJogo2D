// Mapas de TESTE privados (QA do Overworld). NÃO entram no registro; registrados só via window.__ow.registerMaps.
export const test_a = {
  id: 'test_a', name: 'Teste A', music: 'town', encounters: 'route1',
  rows: [
    '####################',
    '#..................#',
    '#.RRR....~~~.......#',
    '#.RDR....~~~..ggg..#',
    '#.........S...ggg..#',
    '#..................#',
    '#..................#',
    '#.....gg......#....#',
    '#.....gg...........#',
    '####################',
  ],
  warps: [{ x: 3, y: 3, to: 'test_b', tx: 3, ty: 4, facing: 'up' }],
  npcs: [
    { id: 'boy1', x: 6, y: 5, sprite: 'npc_boy', facing: 'down',
      dialog: ['Olá, viajante! Este é um teste de diálogo bem comprido para ver a quebra de linha automática.', 'Segunda página da conversa.'],
      flagDialog: { flag: 'boy1_done', dialog: ['Você já falou comigo!'] } },
    { id: 'tr1', x: 17, y: 6, sprite: 'npc_trainer', facing: 'left',
      dialog: ['Ei! Você aí! Vamos batalhar!'],
      flagDialog: { flag: 'tr1_beaten', dialog: ['Você é forte!'] },
      trainer: { id: 'tr1', name: 'Treinador Teste', party: [{ species: 'Zigzagoon', level: 3 }], reward: 100, flag: 'tr1_beaten', sight: 4 } },
  ],
  signs: [{ x: 10, y: 4, text: ['Placa de teste:', 'Bem-vindo ao Teste A!'] }],
};
export const test_b = {
  id: 'test_b', name: 'Teste B', music: 'indoor', encounters: null,
  rows: [
    'wwwwwww',
    'wiiiiiw',
    'wiccciw',
    'wiiiiiw',
    'wiiiiiw',
    'wiimiiw',
    'wwwwwww',
  ].map((r) => r.padEnd(7, 'w')),
  warps: [{ x: 3, y: 5, to: 'test_a', tx: 3, ty: 4, facing: 'down' }],
  npcs: [{ id: 'nurse', x: 3, y: 1, sprite: 'npc_nurse', facing: 'down', role: 'healer', dialog: ['Bem-vindo ao Centro de Cura!', 'Vou cuidar dos seus Pokémon.'] }],
  signs: [],
};
export const TESTMAPS = { test_a, test_b };
