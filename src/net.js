// Compatibilidade (legado): a cena Battle antiga ainda usa `net`. Delega para `engine`.
// Novo código deve importar `engine` de './engine/index.js'.
import { engine } from './engine/index.js';

export const net = {
  connect: () => engine.connect(),
  on: (fn) => engine.onMessage(fn),
  send(obj) {
    switch (obj?.type) {
      case 'start':
        // legado: { wild: 'Zigzagoon' } ; novo: { playerTeam, opponentTeam, playerHp }
        if (obj.playerTeam) engine.startBattle(obj);
        else engine.startBattle(obj.wild);
        break;
      case 'choose': engine.choose(obj.choice); break;
      case 'end':
      case 'run': engine.end(); break;
    }
  },
};
