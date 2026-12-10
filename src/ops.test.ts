import { describe, expect, it } from 'vitest';
import { makeItem, type Item } from './model';
import { addItem, clearSample, moveStep, moveTo, promote, removeItem, toggleDone, updateItem } from './ops';

const t = (id: string, extra: Partial<Item> = {}) => makeItem('task', id, { id, ...extra });
const th = (id: string, extra: Partial<Item> = {}) => makeItem('thought', id, { id, ...extra });
const ids = (items: Item[]) => items.map((i) => i.id);

describe('add, update, toggle', () => {
  it('puts new items first', () => {
    expect(ids(addItem([t('a')], t('b')))).toEqual(['b', 'a']);
  });
  it('updates one item without mutating the input', () => {
    const before = [t('a')];
    expect(updateItem(before, 'a', { text: 'x' })[0].text).toBe('x');
    expect(before[0].text).toBe('a');
  });
  it('removes an optional field when patched with undefined', () => {
    expect('due' in updateItem([t('a', { due: '2026-01-01' })], 'a', { due: undefined })[0]).toBe(false);
  });
  it('toggles tasks and wishes, not thoughts', () => {
    expect(toggleDone([t('a')], 'a')[0].done).toBe(true);
    expect(toggleDone(toggleDone([t('a')], 'a'), 'a')[0].done).toBe(false);
    expect(toggleDone([th('x')], 'x')[0].done).toBeUndefined();
  });
});

describe('removeItem', () => {
  it('re-attaches replies to the parent of the removed thought', () => {
    const items = [th('a'), th('b', { parentId: 'a', relation: 'so' }), th('c', { parentId: 'b', relation: 'but' })];
    const next = removeItem(items, 'b');
    expect(next.find((i) => i.id === 'c')).toMatchObject({ parentId: 'a', relation: 'but' });
  });
  it('turns replies of a removed root into roots', () => {
    const next = removeItem([th('a'), th('b', { parentId: 'a', relation: 'so' })], 'a');
    expect(next[0].parentId).toBeUndefined();
    expect(next[0].relation).toBeUndefined();
  });
});

describe('promote', () => {
  const items = [th('x', { text: 'sleep earlier', tags: ['health'] })];
  it('adds a task that links back and keeps the thought', () => {
    const { items: next, newId } = promote(items, 'x', 'task');
    expect(next).toHaveLength(2);
    expect(next.find((i) => i.id === newId)).toMatchObject({
      kind: 'task', text: 'sleep earlier', tags: ['health'], fromThoughtId: 'x', done: false,
    });
    expect(next.find((i) => i.id === 'x')?.kind).toBe('thought');
  });
  it('adds a wish', () => {
    const { items: next, newId } = promote(items, 'x', 'wish');
    expect(next.find((i) => i.id === newId)?.kind).toBe('wish');
  });
  it('returns the first promotion instead of making a second one', () => {
    const first = promote(items, 'x', 'task');
    const second = promote(first.items, 'x', 'task');
    expect(second.newId).toBe(first.newId);
    expect(second.items).toBe(first.items);
  });
  it('refuses anything that is not a thought', () => {
    expect(promote([t('a')], 'a', 'wish').newId).toBeNull();
  });
});

describe('reorder', () => {
  const items = [t('a'), t('b'), t('c')];
  it('moves before or after a target', () => {
    expect(ids(moveTo(items, 'c', 'a', 'before'))).toEqual(['c', 'a', 'b']);
    expect(ids(moveTo(items, 'a', 'b', 'after'))).toEqual(['b', 'a', 'c']);
  });
  it('ignores a drop on itself or on a missing item', () => {
    expect(moveTo(items, 'a', 'a', 'after')).toBe(items);
    expect(moveTo(items, 'a', 'zz', 'after')).toBe(items);
  });
  it('steps through the visible list only', () => {
    expect(ids(moveStep(items, ['a', 'c'], 'c', -1))).toEqual(['c', 'a', 'b']);
  });
  it('does nothing at the ends', () => {
    expect(moveStep(items, ['a', 'b', 'c'], 'a', -1)).toBe(items);
    expect(moveStep(items, ['a', 'b', 'c'], 'c', 1)).toBe(items);
  });
});

describe('clearSample', () => {
  it('removes examples and keeps your replies to them', () => {
    const next = clearSample([th('ex', { sample: true }), th('mine', { parentId: 'ex', relation: 'but' })]);
    expect(ids(next)).toEqual(['mine']);
    expect(next[0].parentId).toBeUndefined();
  });
  it('returns the same list when there is nothing to clear', () => {
    const items = [t('a')];
    expect(clearSample(items)).toBe(items);
  });
});
