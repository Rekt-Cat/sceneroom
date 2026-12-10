/** A bucket that fills at a steady speed up to a limit; a message takes from it, and finds it empty when too fast. */
export class Bucket {
  private tokens: number;
  private last: number;
  constructor(
    private readonly capacity: number,
    private readonly perSecond: number,
    now: number,
  ) {
    this.tokens = capacity;
    this.last = now;
  }
  take(cost: number, now: number): boolean {
    const elapsed = Math.max(0, now - this.last);
    this.tokens = Math.min(
      this.capacity,
      this.tokens + (elapsed / 1000) * this.perSecond,
    );
    this.last = now;
    if (this.tokens < cost) return false;
    this.tokens -= cost;
    return true;
  }
}
