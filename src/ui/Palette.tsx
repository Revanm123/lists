import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { parseCapture } from '../capture';
import { makeItem, type Kind } from '../model';
import { addItem, clearSample } from '../ops';
import { search } from '../select';
import { useLists, VIEW_NAMES, VIEWS, type View } from './context';
import { exportJSON, exportMarkdown } from './views';

interface Command {
  id: string;
  label: string;
  hint: string;
  run: () => void;
}

export function Palette({ close, go, toggleTheme, focusCapture }: { close: () => void; go: (v: View) => void; toggleTheme: () => void; focusCapture: () => void }) {
  const { items, apply, run, undo, notify, markFresh, jumpTo } = useLists();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    // Closing before unmount hands focus back to wherever it was.
    return () => node?.close();
  }, []);
  useEffect(() => {
    document.getElementById(`command-${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const add = (kind: Kind) => {
    const parsed = parseCapture(query, kind);
    if (!parsed) return focusCapture();
    const item = makeItem(kind, parsed.text, { tags: parsed.tags });
    apply((all) => addItem(all, item));
    markFresh(item.id);
    notify(`Added a ${kind}.`, { view: () => jumpTo(item.id) });
  };

  const q = query.trim().toLowerCase();
  const adds: Command[] = (['task', 'thought', 'wish'] as Kind[]).map((kind) => ({
    id: `add-${kind}`,
    label: q ? `Add ${kind}: ${query.trim()}` : `Add a ${kind}`,
    hint: 'Add',
    run: () => add(kind),
  }));
  const actions: Command[] = [
    ...VIEWS.map((v) => ({ id: v, label: `Go to ${VIEW_NAMES[v]}`, hint: 'View', run: () => go(v) })),
    { id: 'theme', label: 'Switch between light and dark', hint: 'Theme', run: toggleTheme },
    { id: 'undo', label: 'Undo the last change', hint: 'Edit', run: () => undo() },
    { id: 'json', label: 'Export as JSON', hint: 'Data', run: () => exportJSON(items) },
    { id: 'md', label: 'Export as Markdown', hint: 'Data', run: () => exportMarkdown(items) },
    ...(items.some((i) => i.sample)
      ? [{ id: 'clear', label: 'Clear sample data', hint: 'Data', run: () => run('Sample data cleared.', clearSample) }]
      : []),
  ];
  const matching = actions.filter((c) => !q || q.split(/\s+/).every((word) => c.label.toLowerCase().includes(word)));
  const found: Command[] = q
    ? search(items, q, null)
        .slice(0, 6)
        .map((i) => ({ id: i.id, label: i.text, hint: i.kind, run: () => jumpTo(i.id) }))
    : [];
  // With nothing typed, lead with places to go; with text, with what it could mean.
  const commands = q ? [...matching, ...found, ...adds] : [...adds, ...matching];
  const selected = Math.min(active, commands.length - 1);

  const choose = (command: Command) => {
    // Closing first returns focus, so the command can then move it.
    dialog.current?.close();
    close();
    setTimeout(command.run, 0);
  };

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((selected + (e.key === 'ArrowDown' ? 1 : commands.length - 1)) % commands.length);
    } else if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
      e.preventDefault();
      choose(commands[selected]);
    }
  }

  return (
    <dialog ref={dialog} className="palette" aria-label="Commands" onClose={close} onClick={(e) => e.target === dialog.current && close()}>
      <div className="palette-body">
        <input
          autoFocus
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
          placeholder="Search, add, or go somewhere"
          role="combobox"
          aria-label="Search commands and items"
          aria-expanded="true"
          aria-controls="command-list"
          aria-activedescendant={`command-${selected}`}
        />
        <ul id="command-list" role="listbox">
          {commands.map((c, index) => (
            <li
              key={c.id}
              id={`command-${index}`}
              role="option"
              aria-selected={index === selected}
              onPointerMove={() => setActive(index)}
              onClick={() => choose(c)}
            >
              <span>{c.label}</span>
              <small>{c.hint}</small>
            </li>
          ))}
        </ul>
      </div>
    </dialog>
  );
}
