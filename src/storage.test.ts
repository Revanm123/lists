import { describe, expect, it } from 'vitest';
import { makeItem, type Item } from './model';
import { BACKUP_KEY, SCHEMA_VERSION, STORAGE_KEY, load, parseData, save, toJSON, toMarkdown } from './storage';

function memory(initial: Record<string, string> = {}) {
  const data = { ...initial };
  return {
    data,
    getItem: (k: string) => (k in data ? data[k] : null),
    setItem: (k: string, v: string) => void (data[k] = v),
  };
}
const throwing = {
  getItem: () => { throw new Error('denied'); },
  setItem: () => { throw new Error('quota'); },
};
const th = (id: string, extra: Partial<Item> = {}) => makeItem('thought', id, { id, ...extra });

const sample: Item[] = [
  makeItem('task', 'Water plants', { id: 't', due: '2026-12-10', tags: ['home'], fromThoughtId: 'a' }),
  th('a'),
  th('b', { parentId: 'a', relation: 'because' }),
  makeItem('wish', 'Visit Hampi', { id: 'w', note: 'in winter', horizon: 'year' }),
];

describe('round trip', () => {
  it('exports and imports without loss', () => {
    const result = parseData(toJSON(sample));
    expect(result).toEqual({ ok: true, items: sample });
  });
  it('writes the current schema version', () => {
    expect(JSON.parse(toJSON(sample)).version).toBe(SCHEMA_VERSION);
  });
});

describe('migration', () => {
  it('reads version 1, which used "type" and had no tags', () => {
    const v1 = JSON.stringify({ version: 1, items: [{ id: 'x', type: 'task', text: 'old', done: true, createdAt: 5 }] });
    expect(parseData(v1)).toEqual({
      ok: true,
      items: [{ id: 'x', kind: 'task', text: 'old', done: true, createdAt: 5, tags: [] }],
    });
  });
});

describe('bad input', () => {
  it('rejects non-JSON and foreign shapes', () => {
    for (const raw of ['nope{', '[]', '{"items":3}', 'null', '{"version":"2","items":[]}']) {
      expect(parseData(raw)).toEqual({ ok: false, reason: 'unreadable' });
    }
  });
  it('rejects a newer version', () => {
    expect(parseData(JSON.stringify({ version: 99, items: [] }))).toEqual({ ok: false, reason: 'newer' });
  });
  it('skips broken items and duplicate ids, and drops bad fields', () => {
    const raw = JSON.stringify({
      version: 2,
      items: [
        null, 7, { id: 'n', kind: 'note', text: 'x' }, { id: 'e', kind: 'task', text: '  ' },
        { id: 'k', kind: 'task', text: 'ok', due: 'soon', tags: ['a', 3] },
        { id: 'k', kind: 'task', text: 'dup' },
      ],
    });
    const result = parseData(raw);
    expect(result.ok && result.items).toHaveLength(1);
    expect(result.ok && result.items[0]).toMatchObject({ id: 'k', tags: ['a'], done: false });
    expect(result.ok && 'due' in result.items[0]).toBe(false);
  });
  it('breaks cycles and dangling links', () => {
    const raw = toJSON([
      th('a', { parentId: 'b', relation: 'so' }),
      th('b', { parentId: 'a', relation: 'so' }),
      th('c', { parentId: 'gone', relation: 'but' }),
    ]);
    const result = parseData(raw);
    if (!result.ok) throw new Error('expected ok');
    expect(result.items.filter((i) => i.parentId)).toHaveLength(1);
    expect(result.items[2].relation).toBeUndefined();
  });
});

describe('load and save', () => {
  it('reports a first run', () => {
    expect(load(memory()).status).toBe('fresh');
  });
  it('keeps an emptied list empty', () => {
    const store = memory();
    save(store, []);
    expect(load(store)).toEqual({ status: 'ok', items: [] });
  });
  it('backs up corrupt data before anything overwrites it', () => {
    const store = memory({ [STORAGE_KEY]: '{broken' });
    expect(load(store)).toEqual({ status: 'corrupt', items: [] });
    expect(store.data[BACKUP_KEY]).toBe('{broken');
  });
  it('backs up the original when only some items are readable', () => {
    const raw = JSON.stringify({ version: 2, items: [{ id: 'a', kind: 'task', text: 'fine' }, { id: 'b', kind: 'task' }] });
    const store = memory({ [STORAGE_KEY]: raw });
    const loaded = load(store);
    expect(loaded.status).toBe('corrupt');
    expect(loaded.items).toHaveLength(1);
    expect(store.data[BACKUP_KEY]).toBe(raw);
  });
  it('flags newer data so it is not overwritten', () => {
    const store = memory({ [STORAGE_KEY]: JSON.stringify({ version: 99, items: [] }) });
    expect(load(store).status).toBe('newer');
  });
  it('survives a storage that throws', () => {
    expect(load(throwing).status).toBe('unavailable');
    expect(save(throwing, sample)).toBe(false);
  });
});

describe('markdown', () => {
  it('lists tasks, wishes, threads and loose thoughts', () => {
    const md = toMarkdown([...sample, th('loose')]);
    expect(md).toContain('## Tasks\n\n- [ ] Water plants (due 2026-12-10) #home');
    expect(md).toContain('## Wishes\n\n- [ ] Visit Hampi (this year): in winter');
    expect(md).toContain('## Threads\n\n- a\n  - because: b');
    expect(md).toContain('## Thoughts\n\n- loose (seed)');
  });
});
