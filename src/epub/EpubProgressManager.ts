/**
 * [INPUT]: Active/visible/focused transitions from a single FileView.
 * [OUTPUT]: Per-book elapsed seconds, including fractional time across pauses.
 * [PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
 */
export class EpubProgressManager {
  private accumulated = 0;
  private since: number | null = null;

  constructor(private readonly now: () => number = () => performance.now()) {}

  reset(seconds = 0): void {
    this.accumulated = seconds * 1000;
    this.since = null;
  }

  setActive(active: boolean): boolean {
    const wasActive = this.since !== null;
    if (active === wasActive) return false;
    const time = this.now();
    if (this.since !== null) this.accumulated += Math.max(0, time - this.since);
    this.since = active ? time : null;
    return wasActive;
  }

  get active(): boolean { return this.since !== null; }

  get seconds(): number {
    const running = this.since === null ? 0 : Math.max(0, this.now() - this.since);
    return Math.floor((this.accumulated + running) / 1000);
  }
}
