import { RELATIONS, THOUGHT_STATES, todayISO, type Item, type Kind } from './model';
import { sampleItems } from './sample';
import { buildThreads, canLink, type ThreadNode } from './threads';

export const STORAGE_KEY = 'lists.data';
export const BACKUP_KEY = 'lists.backup';
export const SCHEMA_VERSION = 2;

type Store = Pick<Storage, 'getItem' | 'setItem'>;
export type ParseResult = { ok: true; items: Item[]; skipped?: number } | { ok: false; reason: 'unreadable' | 'newer' };
export type LoadStatus = 'fresh' | 'ok' | 'corrupt' | 'newer' | 'unavailable';

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown) => (typeof v === 'string' && v ? v : undefined);
const oneOf = <T extends string>(list: readonly T[], v: unknown): T | undefined => list.find((x) => x === v);

/** Version 1 (pre-release) called the kind "type" and had no tags. */
function migrate(version: number, items: unknown[]): unknown[] {
  if (version >= 2) return items;
  return items.map((i) => {
    if (!isObject(i)) return i;
    const { type, ...rest } = i;
    return { ...rest, kind: type, tags: [] };
  });
}

/** Rebuilds an item field by field, so nothing unexpected gets into the app. */
function readItem(v: unknown): Item | null {
  if (!isObject(v)) return null;
  const kind = oneOf<Kind>(['task', 'thought', 'wish'], v.kind);
  const id = str(v.id);
  const text = str(v.text)?.trim();
  if (!kind || !id || !text) return null;
  const item: Item = {
    id,
    kind,
    text,
    tags: Array.isArray(v.tags) ? v.tags.filter((t): t is string => typeof t === 'string' && t !== '') : [],
    createdAt: typeof v.createdAt === 'number' ? v.createdAt : 0,
  };
  if (v.sample === true) item.sample = true;
  if (kind === 'thought') {
    item.state = oneOf(THOUGHT_STATES, v.state) ?? 'seed';
    const parentId = str(v.parentId);
    const relation = oneOf(RELATIONS, v.relation);
    if (parentId && relation) Object.assign(item, { parentId, relation });
    return item;
  }
  item.done = v.done === true;
  if (str(v.fromThoughtId)) item.fromThoughtId = str(v.fromThoughtId);
  if (kind === 'task' && /^\d{4}-\d{2}-\d{2}$/.test(String(v.due ?? ''))) item.due = String(v.due);
  if (kind === 'wish') {
    if (str(v.note)) item.note = str(v.note);
    const horizon = oneOf(['someday', 'year'] as const, v.horizon);
    if (horizon) item.horizon = horizon;
  }
  return item;
}

/** Removes duplicate ids, links to missing thoughts, and loops. */
export function sanitize(items: Item[]): Item[] {
  const seen = new Set<string>();
  const out = items.filter((i) => !seen.has(i.id) && !!seen.add(i.id)).map((i) => ({ ...i }));
  for (const item of out) {
    if (item.parentId && !canLink(out, item.id, item.parentId)) {
      delete item.parentId;
      delete item.relation;
    }
  }
  return out;
}

export function parseData(json: string): ParseResult {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    return { ok: false, reason: 'unreadable' };
  }
  if (!isObject(data) || typeof data.version !== 'number' || !Array.isArray(data.items)) {
    return { ok: false, reason: 'unreadable' };
  }
  if (data.version > SCHEMA_VERSION) return { ok: false, reason: 'newer' };
  const items = migrate(data.version, data.items)
    .map(readItem)
    .filter((i): i is Item => i !== null);
  const kept = sanitize(items);
  const skipped = data.items.length - kept.length;
  return skipped ? { ok: true, items: kept, skipped } : { ok: true, items: kept };
}

export const toJSON = (items: Item[]) => JSON.stringify({ version: SCHEMA_VERSION, items }, null, 2);

export function load(store: Store): { status: LoadStatus; items: Item[] } {
  let raw: string | null;
  try {
    raw = store.getItem(STORAGE_KEY);
  } catch {
    return { status: 'unavailable', items: sampleItems(todayISO()) };
  }
  if (raw === null) return { status: 'fresh', items: sampleItems(todayISO()) };
  const result = parseData(raw);
  if (result.ok && !result.skipped) return { status: 'ok', items: result.items };
  if (!result.ok && result.reason === 'newer') return { status: 'newer', items: [] };
  try {
    store.setItem(BACKUP_KEY, raw);
  } catch {
    // Nothing more we can do; treat it like newer data and leave the original alone.
    return { status: 'newer', items: [] };
  }
  return { status: 'corrupt', items: result.ok ? result.items : [] };
}

export function save(store: Store, items: Item[]): boolean {
  try {
    store.setItem(STORAGE_KEY, toJSON(items));
    return true;
  } catch {
    return false;
  }
}

export function toMarkdown(items: Item[]): string {
  const tags = (i: Item) => i.tags.map((t) => ` #${t}`).join('');
  const box = (i: Item) => (i.done ? '[x]' : '[ ]');
  const tasks = items
    .filter((i) => i.kind === 'task')
    .map((i) => `- ${box(i)} ${i.text}${i.due ? ` (due ${i.due})` : ''}${tags(i)}`);
  const wishes = items
    .filter((i) => i.kind === 'wish')
    .map((i) => {
      const when = i.horizon ? ` (${i.horizon === 'year' ? 'this year' : 'someday'})` : '';
      return `- ${box(i)} ${i.text}${when}${i.note ? `: ${i.note}` : ''}${tags(i)}`;
    });
  const threads = buildThreads(items);
  const inThread = new Set<string>();
  const walk = (n: ThreadNode, depth: number): string[] => {
    inThread.add(n.item.id);
    const label = n.item.relation ? `${n.item.relation}: ` : '';
    return [`${'  '.repeat(depth)}- ${label}${n.item.text}${tags(n.item)}`, ...n.children.flatMap((c) => walk(c, depth + 1))];
  };
  const chains = threads.flatMap((n) => walk(n, 0));
  const loose = items
    .filter((i) => i.kind === 'thought' && !inThread.has(i.id))
    .map((i) => `- ${i.text} (${i.state})${tags(i)}`);

  const section = (title: string, lines: string[]) => (lines.length ? `## ${title}\n\n${lines.join('\n')}\n` : '');
  return ['# Lists\n', section('Tasks', tasks), section('Wishes', wishes), section('Threads', chains), section('Thoughts', loose)]
    .filter(Boolean)
    .join('\n');
}
