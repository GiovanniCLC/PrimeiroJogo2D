// RNG determinístico e serializável (mulberry32). O jogo usa DOIS fluxos independentes (ADR-0005):
//   world  -> encontros/spawns/decisões do overworld
//   battle -> sementes de batalha do Showdown e rolagens de captura/fuga
// Assim, rolar um encontro não altera o resultado de uma batalha gravada e vice-versa (replay).

export class Rng {
  constructor(seed = 1) { this.state = (seed >>> 0) || 1; }
  /** float em [0, 1) */
  next() {
    let t = (this.state = (this.state + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  int(min, max) { return min + Math.floor(this.next() * (max - min + 1)); }
  /** semente de 4 inteiros no formato aceito pelo Showdown (`>start {"seed":[a,b,c,d]}`) */
  showdownSeed() { return [0, 1, 2, 3].map(() => Math.floor(this.next() * 0x10000)); }
  /** função compatível com Math.random (para APIs que recebem `rnd`) */
  get fn() { return () => this.next(); }
}

export const randomSeed = () => (Math.floor(Math.random() * 0xffffffff) >>> 0) || 1;
