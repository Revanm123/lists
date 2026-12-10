import { makeItem, type Item } from './model';

/** Applies a patch, dropping keys patched to undefined so stored items stay tidy. */
export function patchItem(item: Item, patch: Partial<Item>): Item {
  const next = { ...item, ...patch } as unknown as Record<string, unknown>;
  for (const key of Object.keys(next)) if (next[key] === undefined) delete next[key];
  return next as unknown as Item;
}

export const addItem = (items: Item[], item: Item): Item[] => [item, ...items];

export const updateItem = (items: Item[], id: string, patch: Partial<Item>): Item[] =>
  items.map((i) => (i.id === id ? patchItem(i, patch) : i));

export const toggleDone = (items: Item[], id: string): Item[] =>
  items.map((i) => (i.id === id && i.kind !== 'thought' ? { ...i, done: !i.done } : i));

/** Replies to a removed thought move up to its parent, so a chain never falls apart. */
export function removeItem(items: Item[], id: string): Item[] {
  const gone = items.find((i) => i.id === id);
  if (!gone) return items;
  return items
    .filter((i) => i.id !== id)
    .map((i) =>
      i.parentId === id
        ? patchItem(i, { parentId: gone.parentId, relation: gone.parentId ? i.relation : undefined })
        : i,
    );
}

export const promotionOf = (items: Item[], thoughtId: string, kind: 'task' | 'wish') =>
  items.find((i) => i.fromThoughtId === thoughtId && i.kind === kind);

export function promote(items: Item[], thoughtId: string, kind: 'task' | 'wish'): { items: Item[]; newId: string | null } {
  const thought = items.find((i) => i.id === thoughtId && i.kind === 'thought');
  if (!thought) return { items, newId: null };
  const existing = promotionOf(items, thoughtId, kind);
  if (existing) return { items, newId: existing.id };
  const made = makeItem(kind, thought.text, { tags: [...thought.tags], fromThoughtId: thoughtId });
  return { items: addItem(items, made), newId: made.id };
}

export function moveTo(items: Item[], id: string, targetId: string, position: 'before' | 'after'): Item[] {
  const moving = items.find((i) => i.id === id);
  if (!moving || id === targetId || !items.some((i) => i.id === targetId)) return items;
  const rest = items.filter((i) => i.id !== id);
  const at = rest.findIndex((i) => i.id === targetId) + (position === 'after' ? 1 : 0);
  rest.splice(at, 0, moving);
  return rest;
}

/** Keyboard reorder: moves past the neighbour the person can actually see. */
export function moveStep(items: Item[], visibleIds: string[], id: string, step: -1 | 1): Item[] {
  const neighbour = visibleIds[visibleIds.indexOf(id) + step];
  if (!visibleIds.includes(id) || neighbour === undefined) return items;
  return moveTo(items, id, neighbour, step < 0 ? 'before' : 'after');
}

export const clearSample = (items: Item[]): Item[] =>
  items.filter((i) => i.sample).reduce((list, i) => removeItem(list, i.id), items);
