// Músicas ORIGINAIS em formato de dados + compilador para eventos por passo.
//
// 1 passo = semicolcheia (16 passos por compasso 4/4). Notação da melodia (lead):
//   "<oitava><acidente><grau>:<passos>"  ex.: "5:2"  "^1:4"  "vb7:2"  "#7:2"  "r:4"(pausa)
//   ^ sobe 1 oitava, v desce 1; # / b alteram meio-tom; grau 1..7 da escala da faixa.
//   Sem ":n" repete a última duração (padrão inicial 2). Grau 1 = `root` (tônica da melodia).
// Progressão: um acorde por compasso: grau 1..7 (tríade diatônica) com sufixo opcional
//   M (maior), m (menor), d (dim), s (sus4).  Ex.: 5M = V maior numa escala menor.
// Baixo / arpejo: padrões de passos com tons do acorde (1,3,5,7,8,10,12) ou r (pausa).
// Bateria: 16 caracteres por compasso: k bumbo, s caixa, h chimbal, o chimbal aberto, t/T tons.

const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
};

const BASS = {
  pump: '1:2 1:2 8:2 1:2 1:2 1:2 8:2 5:2',
  walk: '1:4 5:4 8:4 5:4',
  sustain: '1:6 5:2 1:6 5:2',
  sync: '1:3 r:1 1:2 5:2 1:3 r:1 8:2 5:2',
  drone: '1:16',
  none: '',
};
const ARP = {
  arp16: '1:1 3 5 8 5 3 5 3 1 3 5 8 5 3 5 3',
  arp8: '1:2 5 8 5 3 5 10 5',
  arp8b: '1:2 3 5 8 10 8 5 3',
  stab: 'r:2 3:2 r:2 5:2 r:2 3:2 r:2 5:2',
  pad: '5:8 3:8',
  none: '',
};
const DRUMS = {
  none: '................',
  sparse: 'k.......h.......',
  tick: 'h...h...h...h...',
  basic: 'k.h.s.h.k.h.s.h.',
  drive: 'k.h.s.hkk.h.s.h.',
  battle: 'k.hks.h.k.hks.hk',
  fillA: 's.s.s.sstt.tTTTT',
  fillB: 'k.k.s.s.t.t.T.T.',
};

function tokens(str, defLen) {
  const out = [];
  let len = defLen;
  for (const raw of String(str).trim().split(/\s+/)) {
    if (!raw) continue;
    const [name, l] = raw.split(':');
    if (l !== undefined) len = +l;
    out.push({ name, len });
  }
  return out;
}

function parseChord(c, scale) {
  const m = /^([1-7])([MmdsS]?)$/.exec(String(c));
  if (!m) throw new Error('acorde inválido: ' + c);
  const d = +m[1] - 1;
  const rootOff = scale[d];
  const rel = (k) => (scale[(d + k) % 7] - rootOff + 12) % 12;
  let third = rel(2);
  let fifth = rel(4);
  if (m[2] === 'M') { third = 4; fifth = 7; }
  else if (m[2] === 'm') { third = 3; fifth = 7; }
  else if (m[2] === 'd') { third = 3; fifth = 6; }
  else if (m[2] === 's' || m[2] === 'S') { third = 5; fifth = 7; }
  return { rootOff, iv: { 1: 0, 3: third, 5: fifth, 7: rel(6), 8: 12, 10: 12 + third, 12: 12 + fifth } };
}

export function compileTrack(name, def) {
  const scale = SCALES[def.scale || 'major'];
  const pc = def.root % 12;
  const stepDur = 60 / def.bpm / 4;
  const ev = [];
  let bar0 = 0;

  def.sections.forEach((sec, si) => {
    const nb = sec.bars;
    const where = `${name}[${si}]`;
    if (sec.prog.length !== nb) throw new Error(`${where}: prog tem ${sec.prog.length} acordes, esperado ${nb}`);

    // melodia
    let s = bar0 * 16;
    const leadEv = [];
    if (sec.lead) {
      for (const t of tokens(sec.lead.join(' '), 2)) {
        if (t.name !== 'r') {
          const m = /^([\^v]*)([#b]?)([1-7])$/.exec(t.name);
          if (!m) throw new Error(`${where}: token de melodia inválido "${t.name}"`);
          const oct = (m[1].match(/\^/g) || []).length - (m[1].match(/v/g) || []).length;
          const n = def.root + scale[+m[3] - 1] + 12 * oct + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
          leadEv.push({ c: 'lead', s, d: t.len, n, w: sec.leadDuty || def.leadDuty || 'p25', v: sec.lv ?? 1 });
        }
        s += t.len;
      }
      if (s !== (bar0 + nb) * 16) throw new Error(`${where}: melodia tem ${s - bar0 * 16} passos, esperado ${nb * 16}`);
    }
    ev.push(...leadEv);
    const total = def.__total; // preenchido depois (eco)
    if (sec.echo) for (const e of leadEv) ev.push({ c: 'harm', s: e.s + sec.echo, d: e.d, n: e.n, w: 'p50', v: 0.42, wrap: true });

    for (let b = 0; b < nb; b++) {
      const chord = parseChord(sec.prog[b], scale);
      const sb = (bar0 + b) * 16;
      const pcRoot = (pc + chord.rootOff) % 12;
      for (const [style, table, base, ch] of [[sec.bass, BASS, 36 + pcRoot, 'bass'], [sec.arp, ARP, 48 + pcRoot, 'harm']]) {
        if (!style) continue;
        if (table[style] === undefined) throw new Error(`${where}: estilo "${style}" desconhecido`);
        let p = 0;
        for (const t of tokens(table[style], 2)) {
          if (t.name !== 'r') {
            const off = chord.iv[+t.name];
            if (off === undefined) throw new Error(`${where}: tom de acorde "${t.name}"`);
            ev.push({ c: ch, s: sb + p, d: t.len, n: base + off, w: sec.harmDuty || def.harmDuty || 'p25', v: sec.hv ?? 1 });
          }
          p += t.len;
        }
      }
      const dname = b === nb - 1 && sec.fill ? sec.fill : sec.drums || 'none';
      const pat = DRUMS[dname];
      if (!pat || pat.length !== 16) throw new Error(`${where}: padrão de bateria "${dname}" inválido`);
      for (let i = 0; i < 16; i++) if (pat[i] !== '.') ev.push({ c: 'drum', s: sb + i, d: 1, k: pat[i], v: sec.dv ?? 1 });
    }
    bar0 += nb;
  });

  const steps = bar0 * 16;
  const bySteps = Array.from({ length: steps }, () => []);
  for (const e of ev) {
    const st = e.wrap ? e.s % steps : e.s;
    if (st >= 0 && st < steps) bySteps[st].push(e);
  }
  return { name, bpm: def.bpm, stepDur, steps, loop: def.loop !== false, bySteps, mix: def.mix || {}, fade: def.fade, duration: steps * stepDur };
}

// ====================================================================
// TITLE — heróica e esperançosa (Ré maior, 112 bpm), A-B-A'
const TITLE_A = {
  bars: 8, prog: [1, 5, 6, 3, 4, 1, 4, 5],
  lead: [
    '3:4 5:2 ^1:2 ^3:4 ^1:2 5:2',
    '^2:6 ^1:2 7:4 5:4',
    '6:4 ^1:2 ^3:2 ^5:4 ^3:4',
    '^3:6 ^2:2 ^1:4 7:4',
    '^1:4 6:2 4:2 6:4 ^1:4',
    '^3:6 ^1:2 5:4 3:4',
    '4:2 6:2 ^1:2 ^4:2 ^3:4 ^1:4',
    '^2:4 7:4 5:4 r:2 5:2',
  ],
  bass: 'walk', arp: 'arp8', drums: 'basic', dv: 0.7,
};
const TITLE_B = {
  bars: 8, prog: [6, 4, 1, 5, 6, 4, 5, 1],
  lead: [
    '^3:6 ^2:2 ^1:4 6:4',
    '^1:4 6:4 4:4 6:2 ^1:2',
    '^3:4 ^5:4 ^3:4 ^1:4',
    '^2:6 7:2 5:8',
    '^3:4 ^5:2 ^6:2 ^5:4 ^3:4',
    '^4:4 ^3:2 ^2:2 ^1:4 6:4',
    '^2:2 ^3:2 ^2:2 ^1:2 7:4 ^2:4',
    '^1:12 r:4',
  ],
  bass: 'pump', arp: 'arp8b', drums: 'basic', leadDuty: 'p50',
};

// TOWN — alegre e saltitante (Sol maior, 128 bpm)
const TOWN_A = {
  bars: 8, prog: [1, 6, 4, 5, 1, 3, 4, 5],
  lead: [
    '5:2 3 5 ^1 ^3 ^1 5 3',
    '^1:2 6 ^1 ^3 ^1:4 6:2 5:2',
    '4:2 6 ^1 6 ^4:4 ^3:2 ^1:2',
    '^2:2 7 5 7 ^2:6 r:2',
    '3:2 5 ^1 ^3 ^5:4 ^3:2 ^1:2',
    '^3:2 ^2 ^1 7 5:4 7:2 ^2:2',
    '6:2 ^1 ^3 ^4 ^3 ^1 6 4',
    '5:2 7 ^2 ^4 ^2:4 ^1:2 7:2',
  ],
  bass: 'sync', arp: 'stab', drums: 'basic', leadDuty: 'p50', harmDuty: 'p25',
};
const TOWN_B = {
  bars: 8, prog: [4, 1, 5, 6, 4, 5, 1, 5],
  lead: [
    '^4:4 ^3:2 ^1:2 6:4 ^1:4',
    '^3:4 ^2:2 ^1:2 5:4 3:4',
    '^2:4 ^4:2 ^2:2 7:4 5:4',
    '^1:4 ^3:4 ^5:4 ^3:2 ^1:2',
    '^4:2 ^3 ^4 ^6 ^5:4 ^4:2 ^3:2',
    '^2:2 ^3 ^2 ^1 7:4 ^2:4',
    '^1:2 5 3 5 ^1:4 ^3:4',
    '^2:6 ^1:2 7:2 6:2 5:2 r:2',
  ],
  bass: 'pump', arp: 'arp8', drums: 'drive', leadDuty: 'p25', harmDuty: 'p50', hv: 0.8,
};

// ROUTE — aventura em marcha (Lá maior, 140 bpm)
const ROUTE_A = {
  bars: 8, prog: [1, 4, 1, 5, 6, 4, 5, 5],
  lead: [
    '5:3 5:1 ^1:4 ^3:4 ^1:2 5:2',
    '^1:3 6:1 4:4 6:4 ^1:4',
    '^3:3 ^3:1 ^5:4 ^3:4 ^1:4',
    '^2:3 ^2:1 ^4:4 ^2:4 7:4',
    '^1:3 ^1:1 ^3:4 ^1:4 6:4',
    '^1:3 6:1 ^1:4 ^4:4 ^3:2 ^1:2',
    '7:2 ^2 ^4 ^2 ^5:4 ^4:2 ^2:2',
    '^2:4 7:2 5:2 ^2:6 r:2',
  ],
  bass: 'pump', arp: 'stab', drums: 'drive', leadDuty: 'p25', harmDuty: 'p50',
};
const ROUTE_B = {
  bars: 8, prog: [6, 4, 1, 5, 6, 4, 5, 1],
  lead: [
    '^3:2 ^3 ^1 ^3 ^5:4 ^3:2 ^1:2',
    '^4:2 ^4 ^1 ^4 ^6:4 ^4:2 ^1:2',
    '^5:4 ^3:2 ^1:2 ^3:4 5:4',
    '^2:4 ^2:2 7:2 ^2:4 ^4:4',
    '^1:2 ^3 ^5 ^6 ^5:4 ^3:4',
    '^6:2 ^5 ^4 ^3 ^4:4 ^1:4',
    '^2:2 ^2 ^4 ^2 7:4 5:4',
    '^1:8 5:2 3:2 5:4',
  ],
  bass: 'sync', arp: 'arp8', drums: 'drive', leadDuty: 'p50', harmDuty: 'p25', fill: 'fillB',
};

// INDOOR — calma, caixinha de música (Fá maior, 84 bpm)
const INDOOR_A = {
  bars: 8, prog: [1, 3, 6, 4, 1, 4, 2, 5],
  lead: [
    '3:4 5:4 ^1:6 5:2',
    '^3:6 ^2:2 ^1:4 7:4',
    '6:4 ^1:4 ^3:4 ^1:4',
    '^4:6 ^3:2 ^1:4 6:4',
    '5:4 ^1:4 ^3:8',
    '^4:4 ^3:4 ^1:4 6:4',
    '^2:6 ^1:2 6:4 4:4',
    '7:4 ^2:4 5:6 r:2',
  ],
  bass: 'sustain', arp: 'arp8b', drums: 'tick', dv: 0.45, leadDuty: 'p50', harmDuty: 'p25', hv: 0.7, lv: 0.85,
};
const INDOOR_B = {
  bars: 8, prog: [6, 2, 4, 1, 6, 4, 5, 1],
  lead: [
    '^1:4 ^3:4 ^5:4 ^3:4',
    '^2:6 ^4:2 ^6:4 ^4:4',
    '^4:4 ^1:4 6:4 4:4',
    '3:4 5:4 ^1:8',
    '6:4 ^1:4 ^3:6 ^2:2',
    '^1:4 6:4 ^1:4 ^4:4',
    '^2:6 ^1:2 7:4 ^2:4',
    '^1:12 r:4',
  ],
  bass: 'sustain', arp: 'arp8', drums: 'tick', dv: 0.45, leadDuty: 'p50', harmDuty: 'p25', hv: 0.7, lv: 0.85,
};

// BATTLE — energética (Mi menor, 164 bpm)
const BATTLE_A = {
  bars: 8, prog: [1, 7, 6, '5M', 1, 4, 6, '5M'],
  lead: [
    '5:1 5:1 ^1:2 ^3:2 ^1:2 5:2 3:2 5:2 ^1:2',
    '^2:2 ^2:1 7:1 ^2:2 ^4:2 ^2:2 7:2 5:2 ^2:2',
    '^1:2 ^3:2 ^5:2 ^3:2 ^1:2 6:2 ^1:2 ^3:2',
    '#7:2 ^2:2 ^4:2 ^2:2 #7:4 5:4',
    '5:2 ^1:2 ^3:2 ^5:2 ^3:2 ^1:2 5:2 3:2',
    '^4:2 ^4:1 ^3:1 ^4:2 ^6:2 ^4:2 ^1:2 6:2 4:2',
    '^3:2 ^5:2 ^6:2 ^5:2 ^3:4 ^1:4',
    '^2:2 ^2:2 #7:2 #7:2 5:2 5:2 #7:2 ^2:2',
  ],
  bass: 'pump', arp: 'arp16', drums: 'battle', leadDuty: 'p12', harmDuty: 'p50', hv: 0.7, lv: 0.9,
};
const BATTLE_B = {
  bars: 8, prog: [6, 7, 1, 1, 4, 6, '5M', '5M'],
  lead: [
    '^1:4 ^3:2 ^1:2 6:4 ^1:4',
    '^2:4 ^4:2 ^2:2 7:4 ^2:4',
    '^3:4 ^5:4 ^3:2 ^1:2 ^3:4',
    '^5:6 ^3:2 ^1:4 5:4',
    '^4:4 ^4:2 ^3:2 ^4:4 ^6:4',
    '^6:4 ^5:2 ^3:2 ^1:4 ^3:4',
    '#7:2 ^2:2 ^4:2 ^2:2 #7:2 ^2:2 ^4:2 ^5:2',
    '^5:8 ^4:2 ^2:2 #7:2 ^2:2',
  ],
  bass: 'pump', arp: 'arp8', drums: 'battle', fill: 'fillA', leadDuty: 'p25', harmDuty: 'p50', hv: 0.7,
};

// VICTORY — fanfarra curta (Dó maior, 160 bpm), sem loop
const VICTORY_A = {
  bars: 4, prog: [1, 4, 5, 1],
  lead: [
    '5:1 5:1 5:2 ^1:4 ^1:1 ^1:1 ^3:2 ^5:4',
    '^4:4 ^3:2 ^4:2 ^6:4 ^4:2 ^1:2',
    '^2:2 ^2:2 ^4:2 ^2:2 7:4 ^2:4',
    '^3:2 ^5:2 ^^1:12',
  ],
  bass: 'pump', arp: 'arp16', drums: 'basic', fill: 'fillA', leadDuty: 'p25', harmDuty: 'p50', hv: 0.8,
};

// CAVE — misteriosa, eco e drone (Ré frígio, 92 bpm)
const CAVE_A = {
  bars: 8, prog: [1, 1, 6, 6, 2, 2, 7, 7],
  lead: [
    '5:8 3:4 1:4',
    'r:4 3:4 5:4 ^1:4',
    '^3:8 ^1:4 6:4',
    '^1:6 ^2:2 ^1:4 6:4',
    '^2:8 ^4:4 ^2:4',
    '^6:6 ^5:2 ^4:4 ^2:4',
    '^7:8 ^4:4 ^2:4',
    '^2:4 ^1:4 5:8',
  ],
  bass: 'drone', arp: '', echo: 3, drums: 'sparse', dv: 0.6, leadDuty: 'p50', lv: 0.9,
};
const CAVE_B = {
  bars: 8, prog: [1, 6, 7, 2, 1, 2, 7, 1],
  lead: [
    '^1:4 ^3:4 ^5:4 ^3:4',
    '^3:6 ^1:2 6:8',
    '^4:4 ^2:4 ^7:8',
    '^2:4 ^4:4 ^6:4 ^4:4',
    '^5:8 ^3:4 ^1:4',
    '^4:6 ^2:2 ^6:4 ^5:4',
    '^7:4 ^4:4 ^2:4 ^7:4',
    '1:12 r:4',
  ],
  bass: 'sustain', arp: '', echo: 3, drums: 'sparse', dv: 0.6, leadDuty: 'p50', lv: 0.9,
};

export const TRACK_DEFS = {
  title: { bpm: 112, root: 62, scale: 'major', leadDuty: 'p25', sections: [TITLE_A, TITLE_B, { ...TITLE_A, arp: 'arp16', drums: 'drive', dv: 0.9, fill: 'fillB' }] },
  town: { bpm: 128, root: 55, scale: 'major', sections: [TOWN_A, TOWN_B, { ...TOWN_A, arp: 'arp8', drums: 'drive' }] },
  route: { bpm: 140, root: 57, scale: 'major', sections: [ROUTE_A, ROUTE_B, { ...ROUTE_A, leadDuty: 'p50', harmDuty: 'p25', fill: 'fillA' }] },
  indoor: { bpm: 84, root: 53, scale: 'major', fade: 0.4, sections: [INDOOR_A, INDOOR_B, { ...INDOOR_A, arp: 'arp8' }] },
  battle: { bpm: 164, root: 52, scale: 'minor', fade: 0.12, sections: [BATTLE_A, BATTLE_B, { ...BATTLE_A, fill: 'fillA' }] },
  victory: { bpm: 160, root: 60, scale: 'major', loop: false, fade: 0.08, sections: [VICTORY_A] },
  cave: { bpm: 92, root: 50, scale: 'phrygian', fade: 0.5, sections: [CAVE_A, CAVE_B] },
};

export const TRACK_NAMES = Object.keys(TRACK_DEFS);

const cache = {};
export function getTrack(name) {
  if (cache[name]) return cache[name];
  const def = TRACK_DEFS[name];
  if (!def) throw new Error('faixa desconhecida: ' + name);
  return (cache[name] = compileTrack(name, def));
}
