// Bounded lists: every list in the World has a cap (AGENTS.md rule 7). These helpers keep caps and order explicit.

// Adds the item unless the list is full. Returns whether it was added.
export function pushCapped<T>(list: T[], item: T, cap: number): boolean {
  if (list.length >= cap) return false;
  list.push(item);
  return true;
}

// Adds the item, dropping the oldest when full (for effects where the newest matter most).
export function pushRolling<T>(list: T[], item: T, cap: number): void {
  list.push(item);
  if (list.length > cap) list.splice(0, list.length - cap);
}

// Removes, in place and in order, every item the test rejects. Returns how many were removed.
export function keepWhere<T>(list: T[], keep: (item: T, index: number) => boolean): number {
  let w = 0;
  const n = list.length;
  for (let r = 0; r < n; r++) {
    const item = list[r] as T;
    if (keep(item, r)) list[w++] = item;
  }
  list.length = w;
  return n - w;
}

// The item with the smallest score, or undefined. Ties keep the earliest, so results are stable.
export function minBy<T>(list: readonly T[], score: (item: T) => number): T | undefined {
  let best: T | undefined, bestScore = Infinity;
  for (const item of list) {
    const s = score(item);
    if (s < bestScore) { best = item; bestScore = s; }
  }
  return best;
}

export function sum<T>(list: readonly T[], value: (item: T) => number): number {
  let total = 0;
  for (const item of list) total += value(item);
  return total;
}
