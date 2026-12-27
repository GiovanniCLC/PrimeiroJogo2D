// Trava de transição 2D <-> batalha. Garante que só UMA transição acontece por vez
// (evita batalha dupla, softlock e salvar no meio da troca de cena). ADR-0005.
export class TransitionLock {
  constructor() { this.owner = null; this.since = 0; this.history = []; }
  get locked() { return this.owner !== null; }
  /** tenta adquirir; false se já houver transição em andamento */
  acquire(owner, now = Date.now()) {
    if (this.owner !== null) return false;
    this.owner = owner; this.since = now;
    this.history.push({ op: 'acquire', owner, at: now });
    if (this.history.length > 20) this.history.shift();
    return true;
  }
  release(owner, now = Date.now()) {
    if (this.owner === null) return false;
    if (owner && this.owner !== owner) return false;
    this.history.push({ op: 'release', owner: this.owner, at: now });
    this.owner = null;
    return true;
  }
  /** libera à força (ex.: cena destruída); devolve o dono anterior */
  reset() { const o = this.owner; this.owner = null; return o; }
}

export const transitionLock = new TransitionLock();
