// Undo and redo for the draft: snapshots before each change, at most 100. Typing in one field (or holding an arrow
// key) is one step until focus leaves the field or the player pauses for a second; a whole drag is one step.

export class EditHistory<T> {
  private back: T[] = [];
  private ahead: T[] = [];
  private key: string | null = null;
  private at = 0;
  private readonly copy: (value: T) => T;
  private readonly limit: number;
  private readonly pauseMs: number;

  constructor(copy: (value: T) => T, limit = 100, pauseMs = 1000) {
    this.copy = copy;
    this.limit = limit;
    this.pauseMs = pauseMs;
  }

  get canUndo(): boolean { return this.back.length > 0; }
  get canRedo(): boolean { return this.ahead.length > 0; }

  // Before a change. key: the field being edited (null: a step of its own); now: milliseconds.
  remember(current: T, key: string | null, now: number): void {
    if (key !== null && key === this.key && now - this.at < this.pauseMs) { this.at = now; return; }
    this.push(current, key, now);
  }

  // Before a change that belongs to one gesture, however long it takes (a drag).
  rememberGesture(current: T, key: string): void {
    if (key === this.key) return;
    this.push(current, key, 0);
  }

  // The current edit is finished (focus left, a drag ended, a save): the next change starts a new step.
  settle(): void { this.key = null; }

  undo(current: T): T | null { return this.move(this.back, this.ahead, current); }
  redo(current: T): T | null { return this.move(this.ahead, this.back, current); }

  reset(): void {
    this.back = [];
    this.ahead = [];
    this.key = null;
  }

  // Change every snapshot (a saved copy's new ID, so undo never turns it back into the game room).
  each(change: (snapshot: T) => void): void {
    for (const s of this.back) change(s);
    for (const s of this.ahead) change(s);
  }

  private push(current: T, key: string | null, now: number): void {
    this.back.push(this.copy(current));
    if (this.back.length > this.limit) this.back.shift();
    this.ahead = [];
    this.key = key;
    this.at = now;
  }

  private move(from: T[], to: T[], current: T): T | null {
    const next = from.pop();
    if (next === undefined) return null;
    to.push(this.copy(current));
    this.key = null;
    return next;
  }
}
