// Ajuste de um Pokémon "AJUSTAR" ao formato do save (usado pelas telas POKÉMON e PC).
import { state } from '@aventura/core/state/index.js';
import { policy, ensurePolicyReady } from '@aventura/core/format/index.js';
import { sfx } from './kit.js';

/**
 * Pergunta, ajusta e mostra o resultado na MsgBox da tela. `done()` é chamado no fim (para redesenhar).
 * screen precisa de: msg (MsgBox), modal, closeModal(), scene. yesNoFn = kit.yesNo.
 */
export function runAdjust(screen, where, index, yesNoFn, done) {
  const list = where === 'box' ? state.box : state.party;
  const m = list[index];
  if (!m) return;
  screen.msg.say(`Ajustar ${m.nickname || m.species} às regras deste save? Golpes e habilidade inválidos serão trocados (backup antes).`, () => {
    screen.modal = yesNoFn(screen.scene, (yes) => {
      screen.closeModal();
      if (!yes) { screen.msg.hide(); done?.(); return; }
      screen.busy = true;
      screen.msg.say('Verificando regras...', null, true);
      ensurePolicyReady(state.format).catch((e) => console.warn('[Ajustar] validador indisponível', e)).then(() => {
        screen.busy = false;
        const r = state.adjustMon(where, index, policy);
        const lines = [];
        if (!r.changes?.length && r.ok) lines.push('Já está dentro das regras.');
        for (const c of r.changes || []) {
          if (c.kind === 'ability') lines.push(`Habilidade: ${c.from || '—'} → ${c.to}`);
          else lines.push(c.to ? `Golpe: ${c.from} → ${c.to}` : `Golpe removido: ${c.from}`);
        }
        if (r.reason) lines.push(r.reason);
        else if (!r.ok) lines.push(`Ainda falta: ${r.problems?.[0] || 'ajuste manual'}`);
        else if (r.changes?.length) lines.push('Pronto! Agora está LEGAL.');
        sfx(r.ok ? 'item' : 'bump');
        screen.msg.say(lines.join('\n'), () => done?.());
      });
    }, { x: 180, y: 66, depth: 70 });
  }, true);
}
