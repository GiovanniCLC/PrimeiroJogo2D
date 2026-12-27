// Casa do vizinho (interior). Saída: tapete (5,7) -> porta da casa em vila_aurora (24,6).
export default {
  id: 'casa_vizinha',
  name: 'Casa do Tobias',
  music: 'indoor',
  encounters: null,
  rows: [
    'wwwwwwwwwwww',
    'wkkiiTTipkkw',
    'wiiiiiiiiiiw',
    'wiiiiiiiiiiw',
    'wpiiiiiiiipw',
    'wiiiiiiiiiiw',
    'wiiiiiiiiiiw',
    'wwwwwmwwwwww',
  ],
  warps: [
    { x: 5, y: 7, to: 'vila_aurora', tx: 24, ty: 7, facing: 'down' },
  ],
  npcs: [
    {
      id: 'tobias',
      x: 4,
      y: 3,
      sprite: 'npc_oldman',
      facing: 'right',
      dialog: [
        'Sou o Tobias, o vizinho.',
        'Tenho 400 livros e nenhum',
        'sobre como arrumar a casa.',
        'Dica: grama alta esconde',
        'Pokémon. E meias perdidas.',
      ],
    },
    {
      id: 'duda',
      x: 8,
      y: 5,
      sprite: 'npc_girl',
      facing: 'left',
      dialog: ['Meu Pokémon dorme o dia', 'todo. Eu também!', 'Somos muito parecidos.'],
    },
  ],
  signs: [
  ],
};
