// Laboratório do Prof. Cedro (interior). O Prof. entrega 5 Poké Bolas uma vez (role:'item', count:5, flag = id 'prof_cedro').
// Saída: tapete (6,9) -> vila_aurora (22,15) (em frente à porta do lab).
export default {
  id: 'lab',
  name: 'Lab. do Prof. Cedro',
  music: 'indoor',
  encounters: null,
  rows: [
    'wwwwwwwwwwwwww',
    'wkkkkiiiikkkkw',
    'wiiiiiiiiiiiiw',
    'wiiTTiiiiiTTiw',
    'wiiiiiiiiiiiiw',
    'wiiiiiiiiiiiiw',
    'wpiiTTiiiiiipw',
    'wiiiiiiiiiiiiw',
    'wiiiiiiiiiiiiw',
    'wwwwwwmwwwwwww',
  ],
  warps: [
    { x: 6, y: 9, to: 'vila_aurora', tx: 22, ty: 15, facing: 'down' },
  ],
  npcs: [
    {
      id: 'prof_cedro',
      x: 6,
      y: 4,
      sprite: 'npc_oldman',
      facing: 'down',
      role: 'item',
      item: 'pokeball',
      count: 5,
      dialog: [
        'Ah, você chegou!',
        'Eu sou o Prof. Cedro.',
        'Estudo Pokémon há 30 anos',
        'e ainda não sei por que',
        'eles cochilam em qualquer',
        'lugar. Vai entender!',
        'Toma 5 Poké Bolas!',
        'Use para capturar Pokémon',
        'selvagens na grama alta.',
        'Antes, passe no Centro de',
        'Cura aqui na vila.',
      ],
      flagDialog: {
        flag: 'prof_cedro',
        dialog: [
          'A Rota 1 sai ao norte',
          'e leva ao Bosque Sussurro.',
          'Dizem que há uma caverna',
          'no fundo dele. Eco, ou',
          'algo assim. Boa sorte!',
        ],
      },
    },
    {
      id: 'lia',
      x: 10,
      y: 6,
      sprite: 'npc_girl',
      facing: 'left',
      dialog: [
        'Sou a Lia, assistente.',
        'Meu trabalho é anotar tudo',
        'que o Prof. esquece.',
        'Hoje já são 14 páginas!',
      ],
      flagDialog: {
        flag: 'prof_cedro',
        dialog: [
          'Ele deu as Poké Bolas?',
          'Ótimo! Da última vez ele',
          'deu um sanduíche por',
          'engano. Cuidado com ele!',
        ],
      },
    },
  ],
  signs: [
  ],
};
