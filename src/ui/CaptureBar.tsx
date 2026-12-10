import { useEffect, useState, type FormEvent, type RefObject } from 'react';
import { parseCapture, prefixKind } from '../capture';
import { makeItem, type Kind } from '../model';
import { addItem } from '../ops';
import { useLists, type View } from './context';
import * as Icon from './icons';

const DEFAULT_KIND: Record<View, Kind> = { today: 'task', thoughts: 'thought', threads: 'thought', wishes: 'wish', all: 'thought' };
const KINDS: Kind[] = ['task', 'thought', 'wish'];
const LABEL: Record<Kind, string> = { task: 'Task', thought: 'Thought', wish: 'Wish' };
const PROMPT: Record<Kind, string> = { task: 'Something to do', thought: 'On your mind', wish: 'A dream to keep' };
const HOME: Record<Kind, { views: View[]; name: string }> = {
  task: { views: ['today', 'all'], name: 'Today' },
  thought: { views: ['thoughts', 'threads', 'all'], name: 'Thoughts' },
  wish: { views: ['wishes', 'all'], name: 'Wishes' },
};

export function CaptureBar({ input }: { input: RefObject<HTMLInputElement | null> }) {
  const { view, apply, notify, markFresh, jumpTo } = useLists();
  const [value, setValue] = useState('');
  const [picked, setPicked] = useState<Kind | null>(null);
  const fallback = picked ?? DEFAULT_KIND[view];
  // A typed prefix wins over the view's default as soon as it appears.
  const kind = prefixKind(value) ?? fallback;

  useEffect(() => setPicked(null), [view]);
  useEffect(() => {
    // Ready to type at once on a keyboard; on touch we don't throw the keyboard up uninvited.
    if (window.matchMedia('(pointer: fine)').matches) input.current?.focus();
  }, [input]);

  function submit(e: FormEvent) {
    e.preventDefault();
    const parsed = parseCapture(value, fallback);
    if (!parsed) return input.current?.focus();
    const item = makeItem(parsed.kind, parsed.text, { tags: parsed.tags });
    apply((items) => addItem(items, item));
    markFresh(item.id);
    setValue('');
    input.current?.focus();
    const home = HOME[item.kind];
    if (!home.views.includes(view)) notify(`Added to ${home.name}.`, { view: () => jumpTo(item.id) });
  }

  return (
    <form className="capture" data-kind={kind} onSubmit={submit}>
      <button
        type="button"
        className="capture-kind"
        aria-label={`Adding a ${kind}. Change kind`}
        onClick={() => {
          setPicked(KINDS[(KINDS.indexOf(kind) + 1) % KINDS.length]);
          setValue((v) => v.replace(/^\s*[!~*]\s*/, ''));
          input.current?.focus();
        }}
      >
        {LABEL[kind]}
      </button>
      <input
        ref={input}
        className="capture-input"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={PROMPT[kind]}
        aria-label="Quick capture"
        aria-describedby="capture-hint"
        enterKeyHint="done"
        autoComplete="off"
      />
      <button type="submit" className="capture-add" aria-label="Add">
        <Icon.Plus />
      </button>
      <p className="capture-hint" id="capture-hint">
        Start with <kbd>!</kbd> for a task, <kbd>~</kbd> for a thought, <kbd>*</kbd> for a wish. <kbd>#word</kbd> tags it.
      </p>
    </form>
  );
}
