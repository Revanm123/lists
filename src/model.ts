export type Kind = 'task' | 'thought' | 'wish';
export type ThoughtState = 'seed' | 'growing' | 'resolved';
export type Relation = 'because' | 'so' | 'but';
export type Horizon = 'someday' | 'year';

export const RELATIONS: Relation[] = ['because', 'so', 'but'];
export const THOUGHT_STATES: ThoughtState[] = ['seed', 'growing', 'resolved'];

/** One unified item. Fields outside a kind are simply absent. Array order is list order. */
export interface Item {
  id: string;
  kind: Kind;
  text: string;
  tags: string[];
  createdAt: number;
  sample?: boolean;
  /** task and wish */
  done?: boolean;
  /** task, YYYY-MM-DD */
  due?: string;
  /** thought */
  state?: ThoughtState;
  parentId?: string;
  relation?: Relation;
  /** wish */
  note?: string;
  horizon?: Horizon;
  /** task or wish promoted from a thought */
  fromThoughtId?: string;
}

export function newId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

export function todayISO(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function makeItem(kind: Kind, text: string, extra: Partial<Item> = {}): Item {
  const base: Item = { id: newId(), kind, text, tags: [], createdAt: Date.now() };
  if (kind === 'thought') base.state = 'seed';
  else base.done = false;
  return { ...base, ...extra };
}
