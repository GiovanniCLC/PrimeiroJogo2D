// FormatPolicyEngine: aplica o formato DO SAVE a tudo que depende dele (ADR-0006):
//   - spawns 2D (filterSpawns), times/movesets de NPCs (adjustTrainerParty),
//   - regras de batalha (battleRules -> id de simulação), auditoria de Party/PC Box (audit*).
// Status de auditoria: LEGAL | RESTRICTED (espécie proibida/inexistente no formato) | NEEDS_ADJUSTMENT (golpe/habilidade/nível).
// Nunca apaga nada: só marca. Backup automático fica a cargo de state.setFormat().
import { DEFAULT_FORMAT, getFormat } from './formats.js';

export const LEGAL = 'LEGAL';
export const RESTRICTED = 'RESTRICTED';
export const NEEDS_ADJUSTMENT = 'NEEDS_ADJUSTMENT';
/** Simulação do AG: Custom Game da Gen 9 sem Team Preview, com HP em % para o lado inimigo (igual ao jogo antigo). */
export const AG_SIM_FORMAT = 'gen9customgame@@@!Team Preview,HP Percentage Mod';

const toSet = (m) => ({
  species: m.species,
  name: m.nickname || m.species,
  level: m.level,
  ability: m.ability || '',
  moves: (m.moves || []).map((x) => String(x).toLowerCase().replace(/[^a-z0-9]/g, '')),
  item: m.item || '',
});

export class FormatPolicyEngine {
  /** @param {{ adapter?: ReturnType<import('../showdown/adapter.js').createShowdownAdapter> | null, fallbackSimFormat?: string }} opts */
  constructor({ adapter = null, fallbackSimFormat = AG_SIM_FORMAT } = {}) {
    this.adapter = adapter;
    this.fallbackSimFormat = fallbackSimFormat;
    this.speciesCache = new Map();
  }

  setAdapter(adapter) { this.adapter = adapter; this.speciesCache.clear(); }

  isUnrestricted(formatId) { return !!getFormat(formatId || DEFAULT_FORMAT)?.unrestricted; }

  /** true se o formato pode ser avaliado agora (AG não precisa do simulador). */
  canEvaluate(formatId) { return this.isUnrestricted(formatId) || !!this.adapter?.formatExists(formatId); }

  speciesStatus(formatId, species) {
    if (this.isUnrestricted(formatId) || !this.adapter) return LEGAL;
    const key = `${formatId}|${species}`;
    if (!this.speciesCache.has(key)) {
      let st = LEGAL;
      try {
        if (this.adapter.isBannedSpecies(formatId, species)) st = RESTRICTED;
        else {
          const probs = this.adapter.validateSet(formatId, { species, level: 50, moves: [], ability: '' });
          if (probs.some((p) => isRestriction(p, species))) st = RESTRICTED;
        }
      } catch (e) { console.warn('[FormatPolicyEngine] falha ao checar', species, 'em', formatId, e?.message); st = LEGAL; }
      this.speciesCache.set(key, st);
    }
    return this.speciesCache.get(key);
  }

  /** Audita 1 mon. Retorna { format, status, problems[] }. */
  auditMon(formatId, mon) {
    const format = formatId || DEFAULT_FORMAT;
    if (this.isUnrestricted(format)) return { format, status: LEGAL, problems: [] };
    if (!this.adapter) return { format, status: LEGAL, problems: ['auditoria pendente: simulador indisponível'] };
    if (this.speciesStatus(format, mon.species) === RESTRICTED) return { format, status: RESTRICTED, problems: [`${mon.species} não é permitido em ${format}`] };
    let problems = [];
    try { problems = this.adapter.validateSet(format, toSet(mon)); } catch (e) { problems = [`falha ao validar: ${e?.message || e}`]; }
    if (problems.some((p) => isRestriction(p, mon.species))) return { format, status: RESTRICTED, problems };
    return { format, status: problems.length ? NEEDS_ADJUSTMENT : LEGAL, problems };
  }

  /**
   * Proposta de ajuste para um mon NEEDS_ADJUSTMENT: mantém a espécie e o nível, troca só o que o validador recusa.
   *   1. habilidade: a atual, se válida; senão a primeira válida da espécie
   *   2. golpes: mantém os válidos; completa com `candidates` (golpes do jogo) que passem, até o total original
   * Retorna { status, ability, moves, changes:[{kind,from,to}], problems }.
   */
  suggestAdjustment(formatId, mon, candidates = []) {
    const format = formatId || DEFAULT_FORMAT;
    const same = { ability: mon.ability || '', moves: [...(mon.moves || [])] };
    if (this.isUnrestricted(format)) return { status: LEGAL, ...same, changes: [], problems: [] };
    if (!this.adapter) return { status: NEEDS_ADJUSTMENT, ...same, changes: [], problems: ['simulador indisponível'] };
    const first = this.auditMon(format, mon);
    if (first.status !== NEEDS_ADJUSTMENT) return { status: first.status, ...same, changes: [], problems: first.problems };
    const NO_MOVES = /has no moves|must have at least one/i;
    const probs = (ability, moves) => {
      try { return this.adapter.validateSet(format, toSet({ ...mon, ability, moves })).filter((p) => !NO_MOVES.test(p)); } catch (e) { return [String(e?.message || e)]; }
    };
    const changes = [];
    // 1. habilidade
    let ability = same.ability;
    if (probs(ability, []).length) {
      const opts = this.adapter.abilitiesOf?.(mon.species) || [];
      const ok = opts.find((ab) => !probs(ab, []).length);
      if (ok !== undefined && ok !== ability) { changes.push({ kind: 'ability', from: ability, to: ok }); ability = ok; }
    }
    // 2. golpes
    const target = Math.max(1, same.moves.length);
    const moves = [];
    for (const mv of same.moves) {
      if (!probs(ability, [mv]).length) moves.push(mv);
    }
    const dropped = same.moves.filter((mv) => !moves.includes(mv));
    const added = [];
    for (const mv of candidates) {
      if (moves.length >= target) break;
      if (moves.includes(mv) || same.moves.includes(mv)) continue;
      if (!probs(ability, [...moves, mv]).length) { moves.push(mv); added.push(mv); }
    }
    dropped.forEach((mv, i) => changes.push({ kind: 'move', from: mv, to: added[i] ?? null }));
    const finalMoves = moves.length ? moves : same.moves;
    const left = probs(ability, finalMoves);
    return { status: left.length ? NEEDS_ADJUSTMENT : LEGAL, ability, moves: finalMoves, changes: moves.length ? changes : [], problems: left };
  }

  /** Audita party + box. Retorna { format, party:[res], box:[res], summary:{LEGAL,RESTRICTED,NEEDS_ADJUSTMENT} }. */
  auditCollection(formatId, { party = [], box = [] }) {
    const summary = { [LEGAL]: 0, [RESTRICTED]: 0, [NEEDS_ADJUSTMENT]: 0 };
    const run = (list) => list.map((m) => { const r = this.auditMon(formatId, m); summary[r.status]++; return r; });
    return { format: formatId, party: run(party), box: run(box), summary };
  }

  /** Remove espécies RESTRICTED da tabela. Se sobrar nada, devolve a original (nunca zera spawns). */
  filterSpawns(formatId, entries = []) {
    if (this.isUnrestricted(formatId)) return { entries, removed: [], fallback: false };
    const keep = entries.filter((e) => this.speciesStatus(formatId, e.species) !== RESTRICTED);
    const removed = entries.filter((e) => !keep.includes(e)).map((e) => e.species);
    if (!keep.length) return { entries, removed: [], fallback: true };
    return { entries: keep, removed, fallback: false };
  }

  /** Time de NPC: tira espécies proibidas (mantém pelo menos 1 para não haver softlock). */
  adjustTrainerParty(formatId, party = []) {
    const f = this.filterSpawns(formatId, party);
    return { party: f.entries, removed: f.removed, fallback: f.fallback };
  }

  /** Regras de batalha: id do formato para o BattleStream do Showdown. */
  battleRules(formatId) {
    const format = formatId || DEFAULT_FORMAT;
    if (this.isUnrestricted(format)) {
      // AG do jogo = sem restrições de existência/legalidade; mecânicas da Gen 9.
      return { format, simFormat: AG_SIM_FORMAT, label: getFormat(format)?.short || format };
    }
    const sim = this.adapter?.simFormatId(format);
    return { format, simFormat: sim || this.fallbackSimFormat, label: getFormat(format)?.short || format };
  }
}

function isRestriction(problem, species) {
  const p = String(problem);
  // só mensagens sobre a ESPÉCIE ("Mewtwo is tagged Uber...", "Zigzagoon does not exist..."),
  // não sobre golpes/habilidades ("Pikachu's ability ... does not exist" => NEEDS_ADJUSTMENT)
  return (p.startsWith(`${species} `) && /(does not exist|is banned|which is banned|is tagged|not available|is unreleased|only obtainable)/i.test(p));
}
