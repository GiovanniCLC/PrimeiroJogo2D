// Parser do protocolo do Showdown -> eventos normalizados + textos em PT-BR.
// Protocolo: https://github.com/smogon/pokemon-showdown/blob/master/sim/SIM-PROTOCOL.md

export const sideOf = (ident) => ident.slice(0, 2);
export const nameOf = (ident) => ident.slice(ident.indexOf(': ') + 2);
export const toId = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** "34/50 par" | "0 fnt" | "100/100" */
export function parseHp(str, prevMax = 1) {
  const m = /^(\d+)\/(\d+)(?:\s+(\w+))?/.exec(str || '');
  if (m) return { cur: +m[1], max: +m[2], status: m[3] && m[3] !== 'fnt' ? m[3] : null };
  return { cur: 0, max: prevMax, status: null };
}

/** "Zigzagoon, L5, M" -> { species, level } (sem L = 100) */
export function parseDetails(str = '') {
  const [species] = str.split(',');
  const lv = /L(\d+)/.exec(str);
  return { species: species.trim(), level: lv ? +lv[1] : 100 };
}

const fromTag = (parts) => {
  const f = parts.find((s) => s.startsWith('[from]'));
  return f ? f.slice(6).trim() : null;
};

/** Converte uma linha do protocolo em evento ({type, ...}) ou null se não interessa. */
export function parseLine(line) {
  const p = line.split('|');
  const k = p[1];
  switch (k) {
    case 'switch':
    case 'drag':
      return { type: 'switch', drag: k === 'drag', side: sideOf(p[2]), name: nameOf(p[2]), ...parseDetails(p[3]), ...parseHp(p[4]) };
    case 'move':
      return { type: 'move', side: sideOf(p[2]), name: nameOf(p[2]), move: p[3], from: fromTag(p.slice(5)) };
    case '-damage':
    case '-heal':
      return { type: 'hp', heal: k === '-heal', side: sideOf(p[2]), name: nameOf(p[2]), ...parseHp(p[3]), from: fromTag(p.slice(4)) };
    case '-status':
      return { type: 'status', side: sideOf(p[2]), name: nameOf(p[2]), status: p[3] };
    case '-curestatus':
      return { type: 'curestatus', side: sideOf(p[2]), name: nameOf(p[2]), status: p[3] };
    case '-boost':
    case '-unboost':
      return { type: 'boost', up: k === '-boost', side: sideOf(p[2]), name: nameOf(p[2]), stat: p[3], amount: +p[4] || 1 };
    case 'faint':
      return { type: 'faint', side: sideOf(p[2]), name: nameOf(p[2]) };
    case '-supereffective': case '-resisted': case '-crit': case '-miss':
    case '-immune': case '-fail': case '-notarget': case '-ohko':
      return { type: 'note', kind: k.slice(1), side: p[2] ? sideOf(p[2]) : null, name: p[2] ? nameOf(p[2]) : '' };
    case 'cant':
      return { type: 'cant', side: sideOf(p[2]), name: nameOf(p[2]), reason: p[3] };
    case '-start':
      return { type: 'start', side: sideOf(p[2]), name: nameOf(p[2]), what: (p[3] || '').replace(/^move: /, '') };
    case '-weather':
      return { type: 'weather', weather: p[2], upkeep: p.some((s) => s === '[upkeep]') };
    case 'win': return { type: 'win', winner: p[2] };
    case 'tie': return { type: 'tie' };
    default: return null;
  }
}

// ---------- textos ----------
export const STATUS_BADGE = { par: 'PAR', brn: 'BRN', psn: 'PSN', tox: 'PSN', slp: 'SLP', frz: 'FRZ' };
export const STATUS_COLOR = { par: 0xe8b820, brn: 0xe05830, psn: 0xa050c8, tox: 0xa050c8, slp: 0x808890, frz: 0x58b8e0 };

const STATUS_TEXT = {
  brn: 'se queimou!', par: 'ficou paralisado! Pode não conseguir atacar!', psn: 'foi envenenado!',
  tox: 'foi gravemente envenenado!', slp: 'adormeceu!', frz: 'foi congelado!',
};
const CURE_TEXT = { slp: 'acordou!', frz: 'descongelou!', par: 'se curou da paralisia!', brn: 'se curou da queimadura!', psn: 'se curou do veneno!', tox: 'se curou do veneno!' };
const STAT_PT = {
  atk: 'Ataque', def: 'Defesa', spa: 'Atq. Esp.', spd: 'Def. Esp.', spe: 'Velocidade', accuracy: 'Precisão', evasion: 'Evasão',
};
const CANT_TEXT = {
  slp: 'está dormindo profundamente!', par: 'está paralisado! Não consegue se mover!', frz: 'está congelado!',
  flinch: 'se encolheu de medo!', recharge: 'precisa descansar!', attract: 'está apaixonado!',
};
const WEATHER_TEXT = {
  RainDance: 'Começou a chover!', Sandstorm: 'Uma tempestade de areia começou!', SunnyDay: 'O sol ficou forte!',
  Hail: 'Começou a cair granizo!', none: 'O tempo voltou ao normal.',
};
const FROM_TEXT = { psn: 'foi ferido pelo veneno!', brn: 'sofreu com a queimadura!', Sandstorm: 'foi atingido pela areia!', Hail: 'foi atingido pelo granizo!' };

/** ctx.label(side, name) -> "O Zigzagoon selvagem" / "Torchic". Retorna string ou null (sem texto). */
const low = (s) => s.replace(/^O /, 'o ');
/** "de" + rótulo com contração: "do Zigzagoon selvagem" / "de Torchic" */
const deL = (s) => (/^O /.test(s) ? `do ${s.slice(2)}` : `de ${s}`);
export const _deL = deL;

export function textFor(ev, ctx) {
  const L = ctx.label(ev.side, ev.name);
  switch (ev.type) {
    case 'move': return ev.from ? null : `${L} usou ${ev.move}!`;
    case 'status': return `${L} ${STATUS_TEXT[ev.status] || `ficou ${ev.status}!`}`;
    case 'curestatus': return `${L} ${CURE_TEXT[ev.status] || 'se curou!'}`;
    case 'boost': {
      const n = ev.amount >= 3 ? ' muito' : ev.amount === 2 ? ' bastante' : '';
      return `${STAT_PT[ev.stat] || ev.stat} ${deL(L)} ${ev.up ? 'aumentou' : 'diminuiu'}${n}!`;
    }
    case 'cant': return `${L} ${CANT_TEXT[ev.reason] || 'não conseguiu atacar!'}`;
    case 'start': return ev.what === 'confusion' ? `${L} ficou confuso!` : null;
    case 'weather': return ev.upkeep ? null : (WEATHER_TEXT[ev.weather] || null);
    case 'faint': return `${L} desmaiou!`;
    case 'hp': {
      if (!ev.from) return null;
      if (ev.heal && ev.from.startsWith('item')) return `${L} recuperou PS!`;
      return ev.heal ? null : (FROM_TEXT[ev.from] ? `${L} ${FROM_TEXT[ev.from]}` : null);
    }
    case 'note':
      switch (ev.kind) {
        case 'supereffective': return 'É super efetivo!';
        case 'resisted': return 'Não é muito efetivo...';
        case 'crit': return 'Acertou um golpe crítico!';
        case 'miss': return `O ataque ${L ? deL(L) : 'de alguém'} errou!`;
        case 'immune': return `Não afeta ${low(L)}...`;
        case 'fail': return 'Mas falhou!';
        case 'notarget': return 'Mas não havia alvo!';
        case 'ohko': return 'Foi um nocaute com um golpe!';
        default: return null;
      }
    default: return null;
  }
}
