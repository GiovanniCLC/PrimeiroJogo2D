// Centro de Cura (interior).
// PONTO DE CURA PADRÃO (lastHeal): o Overworld usa este mapa como Centro de Cura. O lastHeal é a posição de pouso da saída/entrada
// do mapa: { map: 'centro_cura', x: 4, y: 6 } (tile 'i' logo acima do tapete de saída (4,7)), de frente para a enfermeira (facing 'up').
// Em derrota ('lose'): healParty() e teleporte para state.lastHeal (padrão acima) — usar x:4,y:6,facing:'up'.
// A enfermeira (role:'healer') cura toda a party e também deve atualizar state.lastHeal = { map:'centro_cura', x:4, y:6 }.
export default {
  id: 'centro_cura',
  name: 'Centro de Cura',
  music: 'indoor',
  encounters: null,
  rows: [
    'wwwwwwwwww',
    'wpiihhiipw',
    'wiiiiiiiiw',
    'wiccicciiw',
    'wiiiiiiiiw',
    'wiiiiiiiiw',
    'wpiiiiiipw',
    'wwwwmwwwww',
  ],
  warps: [
    { x: 4, y: 7, to: 'vila_aurora', tx: 8, ty: 15, facing: 'down' },
  ],
  npcs: [
    {
      id: 'enfermeira',
      x: 4,
      y: 3,
      sprite: 'npc_nurse',
      facing: 'down',
      role: 'healer',
      dialog: ['Bem-vindo ao Centro de Cura!', 'Vou cuidar do seu time.', 'Pode deixar com a gente!'],
    },
    {
      id: 'cura_visitante',
      x: 7,
      y: 5,
      sprite: 'npc_boy',
      facing: 'left',
      dialog: [
        'Eu venho aqui só pelo',
        'cheirinho de desinfetante.',
        'Brincadeira! Meu Pokémon',
        'comeu uma meia.',
      ],
    },
    {
      id: 'cura_vovo',
      x: 2,
      y: 5,
      sprite: 'npc_oldman',
      facing: 'right',
      dialog: [
        'Antigamente a gente curava',
        'Pokémon com sopa e carinho.',
        'Hoje tem máquina. Mas a',
        'sopa ainda funciona!',
      ],
    },
  ],
  signs: [
  ],
};
