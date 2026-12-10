import { useRef, useState, type DragEvent, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';
import { splitTags } from '../capture';
import { RELATIONS, THOUGHT_STATES, todayISO, type Item, type Relation, type ThoughtState } from '../model';
import { moveStep, moveTo, promotionOf, updateItem } from '../ops';
import { canLink, link, reply, unlink } from '../threads';
import { useLists } from './context';
import * as Icon from './icons';
import { short } from './short';

const STATE_ICON = { seed: Icon.Seed, growing: Icon.Sprout, resolved: Icon.Bloom };
const STATE_NAME: Record<ThoughtState, string> = { seed: 'Seed', growing: 'Growing', resolved: 'Resolved' };

function dueLabel(due: string): { text: string; tone: 'late' | 'now' | 'later' } {
  const today = todayISO();
  const tomorrow = todayISO(new Date(Date.now() + 86_400_000));
  const date = new Date(`${due}T00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  if (due === today) return { text: 'Today', tone: 'now' };
  if (due === tomorrow) return { text: 'Tomorrow', tone: 'later' };
  return due < today ? { text: `Was due ${date}`, tone: 'late' } : { text: date, tone: 'later' };
}

const focusRow = (id: string) =>
  requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-id="${id}"] .row-text`)?.focus());

// The list a drag started in, so rows can't be dropped into another group.
let dragging: { id: string; list: string } | null = null;

interface Props {
  item: Item;
  /** Visible ids of the surrounding list. Present means the row can be reordered. */
  order?: string[];
  /** Show "because of ..." under a linked thought (the thread view draws this itself). */
  showParent?: boolean;
}

export function ItemRow({ item, order, showParent = false }: Props) {
  const lists = useLists();
  const { items, apply, run, fresh, held, leaving, complete, remove, promoteThought, jumpTo, showTag } = lists;
  const [menu, setMenu] = useState(false);
  const [editing, setEditing] = useState(false);
  const [replying, setReplying] = useState(false);
  const [drop, setDrop] = useState<'before' | 'after' | null>(null);
  const replyButton = useRef<HTMLButtonElement>(null);

  const isThought = item.kind === 'thought';
  const state = item.state ?? 'seed';
  const StateIcon = STATE_ICON[state];
  const parent = items.find((i) => i.id === item.parentId);
  const source = items.find((i) => i.id === item.fromThoughtId);
  const asTask = isThought ? promotionOf(items, item.id, 'task') : undefined;
  const asWish = isThought ? promotionOf(items, item.id, 'wish') : undefined;
  const sortable = !!order && !editing && !replying;
  const listKey = order?.join() ?? '';
  const name = short(item.text, 60);

  const move = (step: -1 | 1) => {
    if (!order) return;
    apply((all) => moveStep(all, order, item.id, step));
    focusRow(item.id);
  };

  function onKeyDown(e: KeyboardEvent) {
    const target = e.target as HTMLElement;
    if (e.key === 'Escape' && (menu || replying)) {
      setMenu(false);
      setReplying(false);
      focusRow(item.id);
    }
    if (target.closest('input, select, textarea')) return;
    if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault();
      move(e.key === 'ArrowUp' ? -1 : 1);
    } else if (e.key === 'Delete' && target.classList.contains('row-text')) {
      remove(item);
    }
  }

  const dragProps = sortable
    ? {
        draggable: true,
        onDragStart: (e: DragEvent) => {
          dragging = { id: item.id, list: listKey };
          e.dataTransfer.setData('text/plain', item.text);
          e.dataTransfer.effectAllowed = 'move';
        },
        onDragOver: (e: DragEvent) => {
          if (!dragging || dragging.list !== listKey || dragging.id === item.id) return;
          e.preventDefault();
          const box = e.currentTarget.getBoundingClientRect();
          setDrop(e.clientY < box.top + box.height / 2 ? 'before' : 'after');
        },
        onDragLeave: () => setDrop(null),
        onDragEnd: () => {
          dragging = null;
          setDrop(null);
        },
        onDrop: (e: DragEvent) => {
          e.preventDefault();
          const moved = dragging?.id;
          if (moved && drop) apply((all) => moveTo(all, moved, item.id, drop));
          setDrop(null);
        },
      }
    : {};

  const classes = ['row', `row-${item.kind}`];
  if (item.done) classes.push('is-done');
  if (held.has(item.id)) classes.push('just-done');
  if (fresh.has(item.id)) classes.push('entering');
  if (leaving.has(item.id)) classes.push('leaving');
  if (drop) classes.push(`drop-${drop}`);

  return (
    <div className={classes.join(' ')} data-id={item.id} onKeyDown={onKeyDown} {...dragProps}>
      <div className="row-clip">
        <div className="row-line">
          {isThought ? (
            <button
              className={`mark mark-${state}`}
              title={STATE_NAME[state]}
              aria-label={`${STATE_NAME[state]}. Change state of “${name}”`}
              onClick={() => apply((all) => updateItem(all, item.id, { state: THOUGHT_STATES[(THOUGHT_STATES.indexOf(state) + 1) % 3] }))}
            >
              <StateIcon />
            </button>
          ) : (
            <button
              className={`mark check check-${item.kind}`}
              role="checkbox"
              aria-checked={!!item.done}
              aria-label={`Done: “${name}”`}
              onClick={() => complete(item)}
            >
              <span className="box">
                <Icon.Check />
              </span>
            </button>
          )}

          <div className="row-body">
            {editing ? (
              <EditForm
                item={item}
                close={() => {
                  setEditing(false);
                  focusRow(item.id);
                }}
              />
            ) : (
              <>
                <button className="row-text" onClick={() => setEditing(true)} aria-label={`${item.text}. Edit`}>
                  <span>{item.text}</span>
                </button>
                <div className="meta">
                  {item.due && <span className={`due due-${dueLabel(item.due).tone}`}>{dueLabel(item.due).text}</span>}
                  {item.kind === 'wish' && lists.view === 'all' && item.horizon && <span>{item.horizon === 'year' ? 'This year' : 'Someday'}</span>}
                  {item.note && <span className="note">{item.note}</span>}
                  {showParent && parent && (
                    <button className="meta-link" onClick={() => jumpTo(parent.id)}>
                      <em>{item.relation}</em> “{short(parent.text)}”
                    </button>
                  )}
                  {source && (
                    <button className="meta-link" onClick={() => jumpTo(source.id)}>
                      from a thought: “{short(source.text)}”
                    </button>
                  )}
                  {item.tags.map((tag) => (
                    <button key={tag} className="tag" onClick={() => showTag(tag)}>
                      #{tag}
                    </button>
                  ))}
                  {item.sample && <span className="example">example</span>}
                </div>
              </>
            )}
          </div>

          <button
            className="icon-button more"
            aria-label={`More for “${name}”`}
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
          >
            <Icon.More />
          </button>
        </div>

        {isThought && !editing && (
          <div className="grow-actions">
            <button ref={replyButton} aria-expanded={replying} onClick={() => setReplying(!replying)}>
              Reply
            </button>
            <button onClick={() => (asTask ? jumpTo(asTask.id) : promoteThought(item, 'task'))}>{asTask ? 'View task' : 'Make a task'}</button>
            <button onClick={() => (asWish ? jumpTo(asWish.id) : promoteThought(item, 'wish'))}>{asWish ? 'View wish' : 'Make a wish'}</button>
          </div>
        )}

        {replying && (
          <ReplyComposer
            thought={item}
            close={() => {
              setReplying(false);
              replyButton.current?.focus();
            }}
          />
        )}

        {menu && (
          <div className="menu" role="group" aria-label={`Actions for “${name}”`}>
            <button
              onClick={() => {
                setEditing(true);
                setMenu(false);
              }}
            >
              Edit
            </button>
            {order && (
              <>
                <button disabled={order[0] === item.id} onClick={() => move(-1)}>
                  Move up
                </button>
                <button disabled={order[order.length - 1] === item.id} onClick={() => move(1)}>
                  Move down
                </button>
              </>
            )}
            {isThought && item.parentId && (
              <button onClick={() => run('Unlinked from the thread.', (all) => unlink(all, item.id))}>Unlink</button>
            )}
            <button className="danger" onClick={() => remove(item)}>
              Delete
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, ReactNode][]; onChange: (v: T) => void }) {
  return (
    <fieldset className="choice">
      <legend className="sr-only">{label}</legend>
      {options.map(([option, text]) => (
        <label key={option}>
          <input type="radio" name={label} checked={value === option} onChange={() => onChange(option)} />
          <span>{text}</span>
        </label>
      ))}
    </fieldset>
  );
}

function ReplyComposer({ thought, close }: { thought: Item; close: () => void }) {
  const { items, apply, run, markFresh, notify } = useLists();
  const [relation, setRelation] = useState<Relation>('because');
  const [text, setText] = useState('');
  const linkable = items.filter((i) => i.kind === 'thought' && !i.parentId && canLink(items, i.id, thought.id));

  function submit(e: FormEvent) {
    e.preventDefault();
    let added: string | null = null;
    apply((all) => {
      const result = reply(all, thought.id, relation, text);
      added = result.newId;
      return result.items;
    });
    if (!added) return;
    markFresh(added);
    notify(`Added to the thread: ${relation}…`);
    close();
  }

  return (
    <form className="composer" onSubmit={submit}>
      <Choice label={`How it connects (${thought.id})`} value={relation} onChange={setRelation} options={RELATIONS.map((r) => [r, r])} />
      <div className="composer-line">
        <input autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder={`${relation}…`} aria-label={`Reply: ${relation}`} />
        <button type="submit" className="primary">
          Add
        </button>
      </div>
      {linkable.length > 0 && (
        <select
          aria-label="Or link a thought you already have"
          value=""
          onChange={(e) => {
            run('Linked into the thread.', (all) => link(all, e.target.value, thought.id, relation));
            close();
          }}
        >
          <option value="" disabled>
            Or link one you already have…
          </option>
          {linkable.map((i) => (
            <option key={i.id} value={i.id}>
              {short(i.text, 48)}
            </option>
          ))}
        </select>
      )}
    </form>
  );
}

function EditForm({ item, close }: { item: Item; close: () => void }) {
  const { apply } = useLists();
  const [text, setText] = useState(item.text);
  const [tags, setTags] = useState(item.tags.join(' '));
  const [due, setDue] = useState(item.due ?? '');
  const [note, setNote] = useState(item.note ?? '');
  const [horizon, setHorizon] = useState(item.horizon ?? 'someday');
  const [state, setState] = useState<ThoughtState>(item.state ?? 'seed');

  function submit(e: FormEvent) {
    e.preventDefault();
    const typed = splitTags(tags.split(/[\s,]+/).filter(Boolean).map((t) => `#${t.replace(/^#/, '')}`).join(' '));
    const inline = splitTags(text);
    apply((all) =>
      updateItem(all, item.id, {
        text: inline.text || item.text,
        tags: [...new Set([...typed.tags, ...inline.tags])],
        // Once you've made it yours it is no longer an example.
        sample: undefined,
        ...(item.kind === 'task' && { due: due || undefined }),
        ...(item.kind === 'wish' && { note: note.trim() || undefined, horizon }),
        ...(item.kind === 'thought' && { state }),
      }),
    );
    close();
  }

  return (
    <form className="edit" onSubmit={submit} onKeyDown={(e) => e.key === 'Escape' && close()}>
      <label className="field">
        <span>Text</span>
        <input autoFocus value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      {item.kind === 'task' && (
        <label className="field">
          <span>Due</span>
          <input type="date" value={due} onChange={(e) => setDue(e.target.value)} />
        </label>
      )}
      {item.kind === 'wish' && (
        <>
          <label className="field">
            <span>Note</span>
            <input value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
          <Choice label={`When (${item.id})`} value={horizon} onChange={setHorizon} options={[['year', 'This year'], ['someday', 'Someday']]} />
        </>
      )}
      {item.kind === 'thought' && (
        <Choice label={`State (${item.id})`} value={state} onChange={setState} options={THOUGHT_STATES.map((s) => [s, STATE_NAME[s]])} />
      )}
      <label className="field">
        <span>Tags</span>
        <input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="home sleep" />
      </label>
      <div className="edit-actions">
        <button type="submit" className="primary">
          Save
        </button>
        <button type="button" onClick={close}>
          Cancel
        </button>
      </div>
    </form>
  );
}
