import { describe, expect, it } from 'vitest';
import { makeItem, type Item } from './model';
import { allTags, search, todayGroups, wishGroups } from './select';
import { sampleItems } from './sample';
import { buildThreads } from './threads';

const t = (id: string, extra: Partial<Item> = {}) => makeItem('task', id, { id, ...extra });
const w = (id: string, extra: Partial<Item> = {}) => makeItem('wish', id, { id, ...extra });
const ids = (items: Item[]) => items.map((i) => i.id);

describe('todayGroups', () => {
  it('splits tasks by when', () => {
    const g = todayGroups(
      [t('late', { due: '2026-12-01' }), t('now', { due: '2026-12-10' }), t('any'), t('next', { due: '2026-12-20' }), t('d', { done: true }), w('w')],
      '2026-12-10',
    );
    expect(ids(g.today)).toEqual(['late', 'now']);
    expect(ids(g.anytime)).toEqual(['any']);
    expect(ids(g.later)).toEqual(['next']);
    expect(ids(g.done)).toEqual(['d']);
  });
  it('can hold a just-completed task in its old group', () => {
    const g = todayGroups([t('d', { done: true })], '2026-12-10', new Set(['d']));
    expect(ids(g.anytime)).toEqual(['d']);
    expect(g.done).toEqual([]);
  });
});

describe('wishGroups', () => {
  it('splits by horizon', () => {
    const g = wishGroups([w('y', { horizon: 'year' }), w('s', { horizon: 'someday' }), w('n'), w('d', { done: true })]);
    expect(ids(g.year)).toEqual(['y']);
    expect(ids(g.someday)).toEqual(['s', 'n']);
    expect(ids(g.done)).toEqual(['d']);
  });
});

describe('search', () => {
  const items = [t('a', { text: 'Buy Seeds', tags: ['garden'] }), w('b', { text: 'Trek', note: 'seed money' }), t('c', { text: 'other' })];
  it('matches text, note and tag, ignoring case', () => {
    expect(ids(search(items, 'seed', null))).toEqual(['a', 'b']);
    expect(ids(search(items, '#gard', null))).toEqual(['a']);
  });
  it('filters by tag', () => {
    expect(ids(search(items, '', 'garden'))).toEqual(['a']);
    expect(allTags(items)).toEqual(['garden']);
  });
});

describe('sample set', () => {
  it('is labelled and shows a thread and a promoted task', () => {
    const items = sampleItems('2026-12-10');
    expect(items.every((i) => i.sample)).toBe(true);
    expect(buildThreads(items).length).toBeGreaterThan(0);
    expect(items.some((i) => i.fromThoughtId)).toBe(true);
    for (const kind of ['task', 'thought', 'wish']) expect(items.some((i) => i.kind === kind)).toBe(true);
  });
});
