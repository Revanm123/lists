import { describe, expect, it } from 'vitest';
import { parseCapture } from './capture';

describe('parseCapture', () => {
  it('reads each prefix', () => {
    expect(parseCapture('! buy milk', 'thought')).toEqual({ kind: 'task', text: 'buy milk', tags: [] });
    expect(parseCapture('~why mornings', 'task')).toEqual({ kind: 'thought', text: 'why mornings', tags: [] });
    expect(parseCapture('  * see the northern lights', 'task')).toEqual({ kind: 'wish', text: 'see the northern lights', tags: [] });
  });
  it('uses the view default without a prefix', () => {
    expect(parseCapture('hello', 'wish')?.kind).toBe('wish');
  });
  it('ignores empty and prefix-only input', () => {
    for (const raw of ['', '   ', '!', '~   ', '*', '#home', '! #home']) expect(parseCapture(raw, 'task')).toBeNull();
  });
  it('turns #words into tags and removes them from the text', () => {
    expect(parseCapture('call mum #family #Family #sunday', 'task')).toEqual({ kind: 'task', text: 'call mum', tags: ['family', 'sunday'] });
  });
  it('does not treat C# or #1 as tags', () => {
    expect(parseCapture('learn C# for the #1 reason', 'task')).toEqual({ kind: 'task', text: 'learn C# for the #1 reason', tags: [] });
  });
  it('only reads a prefix at the start', () => {
    expect(parseCapture('wow! ok', 'thought')).toEqual({ kind: 'thought', text: 'wow! ok', tags: [] });
  });
});
