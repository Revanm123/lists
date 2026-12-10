import type { Item } from './model';

/** `held` keeps just-completed items in their old group long enough to be seen. */
export function todayGroups(items: Item[], today: string, held: ReadonlySet<string> = new Set()) {
  const g = { today: [] as Item[], anytime: [] as Item[], later: [] as Item[], done: [] as Item[] };
  for (const i of items) {
    if (i.kind !== 'task') continue;
    if (i.done && !held.has(i.id)) g.done.push(i);
    else if (!i.due) g.anytime.push(i);
    else if (i.due <= today) g.today.push(i);
    else g.later.push(i);
  }
  return g;
}

export function wishGroups(items: Item[], held: ReadonlySet<string> = new Set()) {
  const g = { year: [] as Item[], someday: [] as Item[], done: [] as Item[] };
  for (const i of items) {
    if (i.kind !== 'wish') continue;
    if (i.done && !held.has(i.id)) g.done.push(i);
    else if (i.horizon === 'year') g.year.push(i);
    else g.someday.push(i);
  }
  return g;
}

export function search(items: Item[], query: string, tag: string | null): Item[] {
  const q = query.trim().toLowerCase();
  return items.filter((i) => {
    if (tag && !i.tags.includes(tag)) return false;
    if (!q) return true;
    if (q.startsWith('#')) return i.tags.some((t) => t.startsWith(q.slice(1)));
    return [i.text, i.note ?? '', ...i.tags].some((s) => s.toLowerCase().includes(q));
  });
}

export const allTags = (items: Item[]): string[] => [...new Set(items.flatMap((i) => i.tags))].sort();
