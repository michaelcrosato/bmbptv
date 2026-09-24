// Changes between two versions of plain data (the World), so the host sends only what moved since the snapshot a
// guest last confirmed. Numbers travel at full precision. A patch node is a plain value (replace with it) or a tuple:
//   [0, value]                      replace with any value (objects and lists)
//   [1, {key: patch}, deleted?]     an object: changed and added keys (added keys follow the old ones, in order)
//   [2, length, i, patch, ...]      a list by position
//   [3, ids | null, [id, patch, ...], added]  a list of things with ids (enemies, bullets...): the new order
//                                   (null: unchanged), changes by id, then the new things in order
// Key order is kept exactly, so both sides hash the same World.

type Rec = Record<string, unknown>;
const MAX_LIST = 20000;

function isRec(v: unknown): v is Rec { return v !== null && typeof v === 'object' && !Array.isArray(v); }
const own = (o: Rec, k: string) => Object.prototype.hasOwnProperty.call(o, k);
const wrap = (v: unknown) => (v !== null && typeof v === 'object' ? [0, v] : v);

// Positions by id when every item is an object with a unique numeric id; otherwise null.
function idIndex(list: readonly unknown[]): Map<number, number> | null {
  const index = new Map<number, number>();
  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    if (!isRec(item) || typeof item.id !== 'number' || index.has(item.id)) return null;
    index.set(item.id, i);
  }
  return index;
}

// The patch that turns a into b, or undefined when they are equal.
export function diff(a: unknown, b: unknown): unknown {
  if (a === b) return undefined;
  if (b === null || typeof b !== 'object') return b;
  if (Array.isArray(b)) return Array.isArray(a) ? listDiff(a, b) : [0, b];
  return isRec(a) ? objectDiff(a, b as Rec) : [0, b];
}

function objectDiff(a: Rec, b: Rec): unknown {
  const ak = Object.keys(a), bk = Object.keys(b), del: string[] = [];
  let i = 0;
  for (const k of ak) {
    if (!own(b, k)) { del.push(k); continue; }
    if (bk[i] !== k) return [0, b];       // the order changed: send the object whole
    i++;
  }
  for (; i < bk.length; i++) if (own(a, bk[i] as string)) return [0, b];
  const changes: Rec = {};
  let n = 0;
  for (const k of bk) {
    const sub = own(a, k) ? diff(a[k], b[k]) : wrap(b[k]);
    if (sub !== undefined) { changes[k] = sub; n++; }
  }
  if (!n && !del.length) return undefined;
  return del.length ? [1, changes, del] : [1, changes];
}

function listDiff(a: readonly unknown[], b: readonly unknown[]): unknown {
  const ib = b.length ? idIndex(b) : null, ia = ib ? idIndex(a) : null;
  if (ia && ib) return idListDiff(a as Rec[], b as Rec[], ia);
  const pairs: unknown[] = [];
  for (let i = 0; i < b.length; i++) {
    const sub = i < a.length ? diff(a[i], b[i]) : wrap(b[i]);
    if (sub !== undefined) pairs.push(i, sub);
  }
  if (!pairs.length && a.length === b.length) return undefined;
  return [2, b.length, ...pairs];
}

function idListDiff(a: readonly Rec[], b: readonly Rec[], ia: Map<number, number>): unknown {
  const changes: unknown[] = [], added: unknown[] = [];
  let sameOrder = a.length === b.length;
  for (let i = 0; i < b.length; i++) {
    const item = b[i] as Rec, j = ia.get(item.id as number);
    if (j !== i) sameOrder = false;
    if (j === undefined) { added.push(item); continue; }
    const sub = diff(a[j], item);
    if (sub !== undefined) changes.push(item.id, sub);
  }
  if (sameOrder && !changes.length) return undefined;
  return [3, sameOrder ? null : b.map(item => item.id), changes, added];
}

// Apply a patch made by diff. Never changes `a`: unchanged parts are shared with it. Throws on a malformed patch.
export function applyPatch(a: unknown, p: unknown): unknown {
  if (p === null || typeof p !== 'object') return p;
  if (!Array.isArray(p)) throw new Error('patch: not a patch');
  switch (p[0]) {
    case 0: return p[1];
    case 1: return patchObject(a, p[1], p[2]);
    case 2: return patchList(a, p);
    case 3: return patchIdList(a, p[1], p[2], p[3]);
    default: throw new Error('patch: unknown kind');
  }
}

function patchObject(a: unknown, changes: unknown, deleted: unknown): Rec {
  if (!isRec(a) || !isRec(changes)) throw new Error('patch: object expected');
  if (deleted !== undefined && !Array.isArray(deleted)) throw new Error('patch: bad deletions');
  const gone = new Set(deleted as unknown[] | undefined);
  const out: Rec = {};
  for (const k of Object.keys(a)) {
    if (gone.has(k)) continue;
    out[k] = own(changes, k) ? applyPatch(a[k], changes[k]) : a[k];
  }
  for (const k of Object.keys(changes)) {
    if (own(a, k)) continue;
    if (k === '__proto__') throw new Error('patch: forbidden key');
    out[k] = applyPatch(undefined, changes[k]);
  }
  return out;
}

function patchList(a: unknown, p: readonly unknown[]): unknown[] {
  const n = p[1];
  if (!Array.isArray(a) || typeof n !== 'number' || !Number.isInteger(n) || n < 0 || n > MAX_LIST) {
    throw new Error('patch: bad list');
  }
  const out = a.slice(0, n);
  for (let i = 2; i + 1 < p.length; i += 2) {
    const at = p[i];
    if (typeof at !== 'number' || !Number.isInteger(at) || at < 0 || at >= n) throw new Error('patch: bad index');
    out[at] = applyPatch(at < a.length ? a[at] : undefined, p[i + 1]);
  }
  if (out.length !== n || out.includes(undefined)) throw new Error('patch: list has holes');
  return out;
}

function patchIdList(a: unknown, ids: unknown, changes: unknown, added: unknown): unknown[] {
  if (!Array.isArray(a) || !Array.isArray(changes) || !Array.isArray(added)) throw new Error('patch: bad id list');
  if (ids !== null && (!Array.isArray(ids) || ids.length > MAX_LIST)) throw new Error('patch: bad ids');
  const byId = new Map<unknown, unknown>();
  for (const item of a) if (isRec(item)) byId.set(item.id, item);
  const change = new Map<unknown, unknown>();
  for (let i = 0; i + 1 < changes.length; i += 2) change.set(changes[i], changes[i + 1]);
  const order = ids === null ? a.map(item => (isRec(item) ? item.id : undefined)) : ids;
  const out: unknown[] = [];
  let next = 0;
  for (const id of order) {
    const base = byId.get(id);
    if (base !== undefined) out.push(change.has(id) ? applyPatch(base, change.get(id)) : base);
    else if (next < added.length) out.push(added[next++]);
    else throw new Error('patch: missing new item');
  }
  return out;
}

// A deep copy of `cur` (the live World) that reuses `prev`'s subtrees wherever they are equal, so snapshots in the
// history share memory and a later diff skips shared parts at once. Undefined values are left out, as in JSON.
export function share(prev: unknown, cur: unknown): unknown {
  if (cur === null || typeof cur !== 'object') return cur;
  return Array.isArray(cur) ? shareList(prev, cur) : shareObject(prev, cur as Rec);
}

function shareObject(prev: unknown, cur: Rec): unknown {
  const p = isRec(prev) ? prev : null, out: Rec = {};
  const keys = Object.keys(cur).filter(k => cur[k] !== undefined);
  let same = !!p;
  if (p) {
    const pk = Object.keys(p);
    same = pk.length === keys.length && pk.every((k, i) => k === keys[i]);
  }
  for (const k of keys) {
    const pv = p && own(p, k) ? p[k] : undefined, v = share(pv, cur[k]);
    out[k] = v;
    if (v !== pv) same = false;
  }
  return same ? p : out;
}

function shareList(prev: unknown, cur: readonly unknown[]): unknown {
  const p = Array.isArray(prev) ? prev : null;
  const byId = p && cur.length && idIndex(cur) ? idIndex(p) : null;
  let same = !!p && p.length === cur.length;
  const out = cur.map((item, i) => {
    const j = byId ? byId.get((item as Rec).id as number) : i;
    const pv = p && j !== undefined ? p[j] : undefined, v = share(pv, item === undefined ? null : item);
    if (v !== (p ? p[i] : undefined)) same = false;
    return v;
  });
  return same ? p : out;
}
