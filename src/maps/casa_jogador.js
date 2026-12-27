// Interior da casa do jogador. Mapa inicial do novo jogo (start = ao lado da cama).
// Saída: tapete 'm' em (5,8) -> vila_aurora, em frente à porta da casa (7,7).
export default {
  id: 'casa_jogador',
  name: 'Sua Casa',
  music: 'indoor',
  encounters: null,
  start: { x: 9, y: 2 },
  rows: [
    'wwwwwwwwwwww',
    'wkkiiiiipbbw',
    'wiiiiiiiiiiw',
    'wiiiTTiiiiiw',
    'wiiiiiiiiiiw',
    'wiiiiiiiiiiw',
    'wpiiiiiiiipw',
    'wiiiiiiiiiiw',
    'wwwwwmwwwwww',
  ],
  warps: [
    { x: 5, y: 8, to: 'vila_aurora', tx: 7, ty: 7, facing: 'down' },
  ],
  npcs: [
    {
      id: 'mae',
      x: 7,
      y: 4,
      sprite: 'npc_girl',
      facing: 'left',
      dialog: [
        'Bom dia, dorminhoco!',
        'O Prof. Cedro ligou cedo.',
        'Pediu pra você passar no',
        'laboratório dele.',
        'É o prédio grandão, perto',
        'do lago da vila.',
        'E não esqueça o casaco!',
      ],
      flagDialog: {
        flag: 'prof_cedro',
        dialog: [
          'Já falou com o Prof. Cedro?',
          'Que orgulho! Meu filho,',
          'o domador de bichinhos!',
          'Se machucar, vá ao Centro',
          'de Cura. É de graça!',
        ],
      },
    },
  ],
  signs: [
  ],
};
