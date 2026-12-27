// Adapter do Showdown: isola a API do simulador (pokemon-showdown no Node, @pkmn/sim no navegador).
// Recebe o módulo por injeção => o core continua headless e testável.
//   sim = { Dex, TeamValidator, Teams } (qualquer um dos dois pacotes)

const EV_NOISE = /EVs|did you forget to EV/i;

export function createShowdownAdapter(sim) {
  if (!sim?.Dex || !sim?.TeamValidator) throw new Error('adapter do Showdown precisa de { Dex, TeamValidator }');
  const { Dex, TeamValidator } = sim;
  const tables = new Map();
  const validators = new Map();

  const format = (id) => Dex.formats.get(id);
  const ruleTable = (id) => {
    if (!tables.has(id)) tables.set(id, Dex.formats.getRuleTable(format(id)));
    return tables.get(id);
  };
  const validator = (id) => {
    if (!validators.has(id)) validators.set(id, TeamValidator.get(id));
    return validators.get(id);
  };

  return {
    name: 'showdown',
    formatExists: (id) => !!format(id)?.exists,
    formatName: (id) => format(id)?.name || id,
    hasTeamPreview: (id) => ruleTable(id).has('teampreview'),
    /** id para o BattleStream: o formato real, sem Team Preview (o jogo é 1x1 contra IA). */
    simFormatId(id) {
      if (!format(id)?.exists) return null;
      return ruleTable(id).has('teampreview') ? `${id}@@@!Team Preview` : id;
    },
    isBannedSpecies(formatId, speciesName) {
      const f = format(formatId);
      const sp = Dex.forFormat(f).species.get(speciesName);
      if (!sp?.exists) return true;
      return ruleTable(formatId).isBannedSpecies(sp);
    },
    /** habilidades possíveis da espécie (ordem do Showdown: 0, 1, H, S) */
    abilitiesOf(speciesName) {
      const sp = Dex.species.get(speciesName);
      return sp?.exists ? Object.values(sp.abilities || {}).filter(Boolean) : [];
    },
    /** problemas do validador para 1 set (avisos de EV são ruído e são descartados) */
    validateSet(formatId, set) {
      const probs = validator(formatId).validateSet({ evs: { hp: 1 }, ...set }, {}) || [];
      return probs.filter((p) => !EV_NOISE.test(p));
    },
  };
}
