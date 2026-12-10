import { describe, expect, it } from 'vitest';
import { makeItem, type Item } from './model';
import { addItem, removeItem, updateItem } from './ops';
import { applyUndo, makeUndo } from './undo';

const t = (id: string) => makeItem('task', id, { id });
const th = (id: string, extra: Partial<Item> = {}) => makeItem('thought', id, { id, ...extra });
const ids = (items: Item[]) => items.map((i) => i.id);

describe('undo', () => {
  it('puts a deleted item back where it was', () => {
    const prev = [t('a'), t('b'), t('c')];
    const next = removeItem(prev, 'b');
    expect(ids(applyUndo(next, makeUndo('Deleted', prev, next)))).toEqual(['a', 'b', 'c']);
  });
  it('keeps work done after the delete', () => {
    const prev = [t('a'), t('b')];
    const next = removeItem(prev, 'b');
    const entry = makeUndo('Deleted', prev, next);
    const later = updateItem(addItem(next, t('new')), 'a', { text: 'edited' });
    const undone = applyUndo(later, entry);
    expect(ids(undone)).toEqual(['new', 'a', 'b']);
    expect(undone[1].text).toBe('edited');
  });
  it('restores the links that a delete moved', () => {
    const prev = [th('a'), th('b', { parentId: 'a', relation: 'so' }), th('c', { parentId: 'b', relation: 'but' })];
    const next = removeItem(prev, 'b');
    expect(applyUndo(next, makeUndo('Deleted', prev, next))).toEqual(prev);
  });
  it('brings back a cleared list', () => {
    const prev = [t('a'), t('b')];
    expect(applyUndo([], makeUndo('Cleared', prev, []))).toEqual(prev);
  });
  it('restores the old order when nothing has changed since', () => {
    const prev = [t('a'), t('b'), t('c')];
    const next = [t('c'), t('a')].map((i) => ({ ...i, createdAt: 1 }));
    expect(applyUndo(next, makeUndo('Imported', prev, next))).toEqual(prev);
  });
  it('removes what an action added', () => {
    const prev = [t('a')];
    const next = [t('z')];
    expect(ids(applyUndo(next, makeUndo('Imported', prev, next)))).toEqual(['a']);
  });
});
