// Núcleo isomórfico da batalha (roda em Node E no navegador).
// Recebe o simulador por injeção: { BattleStream, getPlayerStreams, Teams, RandomPlayerAI }
//   - servidor Node: pacote `pokemon-showdown`
//   - navegador:     pacote `@pkmn/sim`
import { FORMAT, PARTY, WILD } from './teams.js';

// formato de simulação: '<id>' ou '<id>@@@<regras>' (ex.: 'gen9customgame@@@!Team Preview')
const FORMAT_RE = /^[a-z0-9]{3,40}(@@@[A-Za-z0-9 !=,+-]{1,120})?$/;

export const CHOICE_RE = /^(move [1-4]|switch [1-6])$/;
const MAX_TEAM_CHARS = 6000;

/**
 * Uma batalha 1x1 entre o jogador (p1) e uma IA aleatória (p2).
 * `send(obj)` entrega mensagens ao cliente: { type:'chunk', lines, request }.
 */
export class BattleCore {
  constructor(send, sim) {
    this.send = send;
    this.sim = sim;
    this.stream = null;
    this.streams = null;
    this.buf = [];
    this.req = null;       // request pendente de entrega
    this.lastReq = null;   // último request conhecido (cópia)
    this.timer = null;
    this.closed = true;
    this.passing = false;
  }

  get battle() { return this.stream?.battle || null; }

  // arg: nome de espécie (legado) | { playerTeam, opponentTeam, playerHp, format?, seed? }
  //   format: id de simulação do Showdown (vem do FormatPolicyEngine.battleRules); seed: [4 ints] do RNG de batalha
  start(arg) {
    let playerText = PARTY;
    let oppText;
    let hp = null;
    let formatid = FORMAT;
    let seed = null;
    if (arg && typeof arg === 'object' && !arg.playerTeam && typeof arg.species === 'string') arg = arg.species;
    if (typeof arg === 'string') oppText = WILD[arg];
    else if (arg && typeof arg.playerTeam === 'string' && typeof arg.opponentTeam === 'string'
      && arg.playerTeam.length < MAX_TEAM_CHARS && arg.opponentTeam.length < MAX_TEAM_CHARS) {
      playerText = arg.playerTeam;
      oppText = arg.opponentTeam;
      if (Array.isArray(arg.playerHp)) hp = arg.playerHp.slice(0, 6);
      if (typeof arg.format === 'string' && FORMAT_RE.test(arg.format)) formatid = arg.format;
      if (Array.isArray(arg.seed) && arg.seed.length === 4 && arg.seed.every((n) => Number.isInteger(n) && n >= 0 && n < 0x10000)) seed = arg.seed;
    }
    if (!oppText) return this.send({ type: 'error', message: 'Batalha inválida' });
    // formato desconhecido pela versão travada do Showdown => volta ao padrão (nunca derruba a batalha)
    const fmt = this.sim?.Dex?.formats?.get(formatid.split('@@@')[0]);
    if (fmt && !fmt.exists) formatid = FORMAT;
    this.destroy();

    const { BattleStream, getPlayerStreams, Teams, RandomPlayerAI } = this.sim;
    let p1team, p2team;
    try {
      p1team = Teams.pack(Teams.import(playerText).slice(0, 6));
      p2team = Teams.pack(Teams.import(oppText).slice(0, 6));
      if (!p1team || !p2team) throw new Error('time vazio');
    } catch (e) {
      return this.send({ type: 'error', message: 'Time inválido: ' + (e?.message || e) });
    }
    this.closed = false;
    this.formatid = formatid;
    this.seed = seed;
    this.stream = new BattleStream();
    this.streams = getPlayerStreams(this.stream);

    // A batalha só começa quando os DOIS lados entram: ajustamos o HP do p1 antes do p2.
    this.streams.omniscient.write(
      `>start ${JSON.stringify(seed ? { formatid, seed } : { formatid })}\n` +
      `>player p1 ${JSON.stringify({ name: 'Voce', team: p1team })}`
    );
    if (hp) this.applyHp(hp);
    this.streams.omniscient.write(`>player p2 ${JSON.stringify({ name: 'Selvagem', team: p2team })}`);

    // IA semeada a partir da semente da batalha => mesma semente + mesmas escolhas = mesma batalha (replay)
    const aiSeed = seed ? [seed[3], seed[2], seed[1], seed[0] ^ 0x5a5a] : undefined;
    this.ai = new RandomPlayerAI(this.streams.p2, aiSeed ? { seed: aiSeed } : {});
    void this.ai.start();
    void this.drain(this.streams.omniscient);
    void this.pump(this.streams.p1);
  }

  applyHp(hp) {
    const side = this.battle?.sides?.[0];
    if (!side) return;
    hp.forEach((entry, i) => {
      const mon = side.pokemon[i];
      if (!mon || !entry || typeof entry !== 'object') return;
      const cur = Number(entry.hp);
      if (Number.isFinite(cur)) {
        mon.hp = Math.max(0, Math.min(mon.maxhp, Math.floor(cur)));
        if (mon.hp === 0) { mon.fainted = true; mon.status = 'fnt'; side.pokemonLeft = Math.max(0, side.pokemonLeft - 1); }
      }
      const st = typeof entry.status === 'string' ? entry.status : '';
      if (mon.hp > 0 && /^(par|brn|psn|tox|slp|frz)$/.test(st)) {
        mon.status = st;
        mon.statusState = { id: st, target: mon, time: 0 };
        if (st === 'slp') mon.statusState.time = mon.statusState.startTime = 2;
        if (st === 'tox') mon.statusState.stage = 1;
      }
    });
  }

  choose(choice) {
    if (this.closed || !this.streams) return;
    if (typeof choice !== 'string' || !CHOICE_RE.test(choice)) return;
    this.streams.p1.write(choice);
  }

  // Cura o mon ativo do jogador (poção). Emite |-heal| e um request atualizado.
  healActive(amount) {
    const battle = this.battle;
    const mon = battle?.sides?.[0]?.active?.[0];
    amount = Math.floor(Number(amount));
    if (this.closed || !mon || mon.fainted || !(amount > 0)) return false;
    const before = mon.hp;
    mon.hp = Math.min(mon.maxhp, mon.hp + amount);
    if (mon.hp === before) return false;
    battle.add('-heal', mon, mon.getHealth, '[from] item: Potion');
    battle.sendUpdates();
    if (this.lastReq?.side?.pokemon) {
      const p = this.lastReq.side.pokemon.find((x) => x.active) || this.lastReq.side.pokemon[0];
      if (p) p.condition = `${mon.hp}/${mon.maxhp}${mon.status ? ' ' + mon.status : ''}`;
      this.req = JSON.parse(JSON.stringify(this.lastReq));
    }
    this.schedule();
    return true;
  }

  // O jogador "passa" o turno (usar item/bola): o mon ativo hesita e o turno corre.
  passTurn() {
    const mon = this.battle?.sides?.[0]?.active?.[0];
    if (this.closed || !mon || mon.fainted || !this.streams) return false;
    const r = this.lastReq;
    const moves = r?.active?.[0]?.moves || [];
    let idx = moves.findIndex((m) => !m.disabled);
    if (idx < 0) idx = 0;
    // volatile 'flinch' (aplicado direto, ignora Inner Focus): cancela o golpe sem gastar PP
    mon.volatiles.flinch = { id: 'flinch', target: mon, duration: 1 };
    this.passing = true;
    this.streams.p1.write(`move ${idx + 1}`);
    return true;
  }

  async drain(stream) {
    try { for await (const _ of stream) { /* descarta */ } } catch { /* stream fechado */ }
  }

  async pump(stream) {
    try {
      for await (const chunk of stream) {
        if (this.closed) break;
        for (const line of chunk.split('\n')) {
          if (!line) continue;
          if (line.startsWith('|request|')) {
            const json = line.slice('|request|'.length);
            if (json) {
              this.req = JSON.parse(json);
              this.lastReq = JSON.parse(json);
            }
          } else if (this.passing && /^\|cant\|p1a: .*\|flinch$/.test(line)) {
            this.passing = false; // esconde a "hesitação" artificial
          } else {
            this.buf.push(line);
          }
        }
        this.schedule();
      }
    } catch (e) {
      if (!this.closed) this.send({ type: 'error', message: String(e) });
    }
  }

  // Junta linhas + request que chegam no mesmo "tick" numa única mensagem (~10ms).
  schedule() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      if (this.closed) return;
      const msg = { type: 'chunk', lines: this.buf, request: this.req };
      this.buf = [];
      this.req = null;
      this.send(msg);
    }, 10);
  }

  destroy() {
    this.closed = true;
    this.passing = false;
    clearTimeout(this.timer);
    this.buf = [];
    this.req = null;
    this.lastReq = null;
    try { this.streams?.omniscient.destroy(); } catch { /* ok */ }
    this.streams = null;
    this.stream = null;
  }
}
