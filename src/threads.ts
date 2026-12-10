import { makeItem, type Item, type Relation } from './model';
import { addItem, updateItem } from './ops';
import { splitTags } from './capture';

export interface ThreadNode {
  item: Item;
  children: ThreadNode[];
}

const byId = (items: Item[]) => new Map(items.map((i) => [i.id, i]));

export function rootOf(items: Item[], id: string): string {
  const map = byId(items);
  const seen = new Set<string>();
  let current = id;
  while (!seen.has(current)) {
    seen.add(current);
    const parent = map.get(current)?.parentId;
    if (!parent || !map.has(parent)) break;
    current = parent;
  }
  return current;
}

/** A thought may hang under another thought unless that would close a loop. */
export function canLink(items: Item[], childId: string, parentId: string): boolean {
  const map = byId(items);
  if (map.get(childId)?.kind !== 'thought' || map.get(parentId)?.kind !== 'thought') return false;
  const seen = new Set<string>();
  for (let at: string | undefined = parentId; at && !seen.has(at); at = map.get(at)?.parentId) {
    if (at === childId) return false;
    seen.add(at);
  }
  return true;
}

export function link(items: Item[], childId: string, parentId: string, relation: Relation): Item[] {
  return canLink(items, childId, parentId) ? updateItem(items, childId, { parentId, relation }) : items;
}

export const unlink = (items: Item[], childId: string): Item[] =>
  updateItem(items, childId, { parentId: undefined, relation: undefined });

export function reply(items: Item[], parentId: string, relation: Relation, raw: string): { items: Item[]; newId: string | null } {
  const parent = items.find((i) => i.id === parentId && i.kind === 'thought');
  const { text, tags } = splitTags(raw);
  if (!parent || !text) return { items, newId: null };
  const child = makeItem('thought', text, { parentId, relation, tags: [...new Set([...parent.tags, ...tags])] });
  // Answering a seed means it has started to grow.
  const grown = parent.state === 'seed' ? updateItem(items, parentId, { state: 'growing' }) : items;
  return { items: addItem(grown, child), newId: child.id };
}

/** Trees for every root that has at least one reply. Replies read oldest first. */
export function buildThreads(items: Item[]): ThreadNode[] {
  const thoughts = items.filter((i) => i.kind === 'thought');
  const children = new Map<string, Item[]>();
  for (const t of thoughts) {
    if (t.parentId) children.set(t.parentId, [...(children.get(t.parentId) ?? []), t]);
  }
  const node = (item: Item): ThreadNode => ({
    item,
    children: (children.get(item.id) ?? []).sort((a, b) => a.createdAt - b.createdAt).map(node),
  });
  return thoughts.filter((t) => !t.parentId && children.has(t.id)).map(node);
}
