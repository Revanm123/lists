import { describe, expect, it } from 'vitest';
import { makeItem, type Item } from './model';
import { buildThreads, canLink, link, reply, rootOf, unlink } from './threads';

const th = (id: string, extra: Partial<Item> = {}) => makeItem('thought', id, { id, ...extra });
const chain = [th('a'), th('b', { parentId: 'a', relation: 'because' }), th('c', { parentId: 'b', relation: 'but' })];

describe('linking', () => {
  it('links with a relation', () => {
    expect(link([th('a'), th('b')], 'b', 'a', 'so')[1]).toMatchObject({ parentId: 'a', relation: 'so' });
  });
  it('refuses self links and cycles', () => {
    expect(canLink(chain, 'a', 'a')).toBe(false);
    expect(canLink(chain, 'a', 'c')).toBe(false);
    expect(link(chain, 'a', 'c', 'so')).toBe(chain);
  });
  it('refuses links to things that are not thoughts', () => {
    const items = [th('a'), makeItem('task', 't', { id: 't' })];
    expect(canLink(items, 'a', 't')).toBe(false);
    expect(canLink(items, 't', 'a')).toBe(false);
  });
  it('unlinks', () => {
    const next = unlink(chain, 'b');
    expect(next[1].parentId).toBeUndefined();
    expect(next[1].relation).toBeUndefined();
  });
});

describe('reply', () => {
  it('adds a child thought that inherits tags and marks the parent growing', () => {
    const { items, newId } = reply([th('a', { tags: ['work'] })], 'a', 'because', 'I am tired');
    expect(items.find((i) => i.id === newId)).toMatchObject({ parentId: 'a', relation: 'because', tags: ['work'], state: 'seed' });
    expect(items.find((i) => i.id === 'a')?.state).toBe('growing');
  });
  it('ignores an empty reply', () => {
    const items = [th('a')];
    expect(reply(items, 'a', 'so', '  ').items).toBe(items);
  });
});

describe('buildThreads', () => {
  it('builds trees only for roots that have replies', () => {
    const threads = buildThreads([...chain, th('lonely')]);
    expect(threads).toHaveLength(1);
    expect(threads[0].item.id).toBe('a');
    expect(threads[0].children[0].children[0].item.id).toBe('c');
  });
  it('finds the root of any thought', () => {
    expect(rootOf(chain, 'c')).toBe('a');
    expect(rootOf(chain, 'a')).toBe('a');
  });
});
