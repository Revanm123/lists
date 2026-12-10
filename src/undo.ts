import type { Item } from './model';
import { patchItem } from './ops';

export interface UndoEntry {
  label: string;
  /** Items the action removed, with the id each one followed. */
  removed: { item: Item; afterId: string | null }[];
  /** Fields the action changed, as they were and as it left them. */
  changed: { id: string; before: Partial<Item>; after: Partial<Item> }[];
  added: string[];
  /** The whole list either side, for an exact restore if nothing else happened. */
  prev: Item[];
  next: Item[];
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function makeUndo(label: string, prev: Item[], next: Item[]): UndoEntry {
  const nextById = new Map(next.map((i) => [i.id, i]));
  const prevIds = new Set(prev.map((i) => i.id));
  const added = next.filter((i) => !prevIds.has(i.id)).map((i) => i.id);
  const entry: UndoEntry = { label, removed: [], changed: [], added, prev, next };
  prev.forEach((old, index) => {
    const now = nextById.get(old.id);
    if (!now) {
      entry.removed.push({ item: old, afterId: prev[index - 1]?.id ?? null });
      return;
    }
    const keys = [...new Set([...Object.keys(old), ...Object.keys(now)])] as (keyof Item)[];
    const diff = keys.filter((k) => !same(old[k], now[k]));
    if (diff.length) {
      entry.changed.push({
        id: old.id,
        before: Object.fromEntries(diff.map((k) => [k, old[k]])),
        after: Object.fromEntries(diff.map((k) => [k, now[k]])),
      });
    }
  });
  return entry;
}

/** Reverses one action while leaving anything done since then in place. */
export function applyUndo(items: Item[], entry: UndoEntry): Item[] {
  if (same(items, entry.next)) return entry.prev;
  const added = new Set(entry.added);
  const out = items
    .filter((i) => !added.has(i.id))
    .map((item) => {
      const change = entry.changed.find((c) => c.id === item.id);
      if (!change) return item;
      const patch: Record<string, unknown> = {};
      for (const key of Object.keys(change.after) as (keyof Item)[]) {
        if (same(item[key], change.after[key])) patch[key] = change.before[key];
      }
      return patchItem(item, patch);
    });
  // In original order, so each one finds the neighbour restored just before it.
  for (const { item, afterId } of entry.removed) {
    if (out.some((i) => i.id === item.id)) continue;
    const at = afterId === null ? 0 : out.findIndex((i) => i.id === afterId) + 1;
    out.splice(at, 0, item);
  }
  return out;
}
