import { useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { THOUGHT_STATES, todayISO, type Item, type ThoughtState } from '../model';
import { allTags, search, todayGroups, wishGroups } from '../select';
import { parseData, toJSON, toMarkdown } from '../storage';
import { buildThreads, type ThreadNode } from '../threads';
import { useLists } from './context';
import { ItemRow } from './ItemRow';

function Empty({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="empty">
      <svg viewBox="0 0 96 72" width="96" height="72" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <path d="M10 62h76M48 62V30M48 44c0-11 8-19 21-19 0 11-8 19-21 19zM48 36c0-10-7-17-19-17 0 10 7 17 19 17z" />
      </svg>
      <p className="empty-title">{title}</p>
      <p>{children}</p>
    </div>
  );
}

function Rows({ items, showParent }: { items: Item[]; showParent?: boolean }) {
  const order = items.map((i) => i.id);
  return (
    <ul className="rows">
      {items.map((item) => (
        <li key={item.id}>
          <ItemRow item={item} order={order} showParent={showParent} />
        </li>
      ))}
    </ul>
  );
}

function Group({ title, items }: { title: string; items: Item[] }) {
  if (!items.length) return null;
  return (
    <section className="group">
      <h2>{title}</h2>
      <Rows items={items} />
    </section>
  );
}

function Done({ items }: { items: Item[] }) {
  if (!items.length) return null;
  return (
    <details className="done">
      <summary>Done ({items.length})</summary>
      <Rows items={items} />
    </details>
  );
}

export function TodayView() {
  const { items, held } = useLists();
  const g = todayGroups(items, todayISO(), held);
  const open = g.today.length + g.anytime.length + g.later.length;
  return (
    <>
      {open === 0 && (
        <Empty title={g.done.length ? 'All done for now.' : 'Nothing waiting for you.'}>
          {g.done.length ? 'Go and enjoy the rest of the day.' : 'Write a task above, or just enjoy the quiet.'}
        </Empty>
      )}
      <Group title="Due now" items={g.today} />
      <Group title="Anytime" items={g.anytime} />
      <Group title="Later" items={g.later} />
      <Done items={g.done} />
    </>
  );
}

const FILTERS: [ThoughtState | 'all', string][] = [['all', 'All'], ['seed', 'Seeds'], ['growing', 'Growing'], ['resolved', 'Resolved']];

export function ThoughtsView() {
  const { items } = useLists();
  const [filter, setFilter] = useState<ThoughtState | 'all'>('all');
  const thoughts = items.filter((i) => i.kind === 'thought');
  const shown = filter === 'all' ? thoughts : thoughts.filter((i) => i.state === filter);
  return (
    <>
      <div className="chips" role="group" aria-label="Filter by state">
        {FILTERS.map(([key, label]) => (
          <button key={key} aria-pressed={filter === key} onClick={() => setFilter(key)}>
            {label}
            {THOUGHT_STATES.includes(key as ThoughtState) && <span className="count">{thoughts.filter((i) => i.state === key).length}</span>}
          </button>
        ))}
      </div>
      {shown.length ? (
        <Rows items={shown} showParent />
      ) : (
        <Empty title={thoughts.length ? 'Nothing at this stage yet.' : 'A quiet mind, for now.'}>
          {thoughts.length ? 'Tap the mark beside a thought to move it along.' : 'When something crosses it, write it above. Half-formed is fine.'}
        </Empty>
      )}
    </>
  );
}

function Branch({ node }: { node: ThreadNode }) {
  return (
    <li>
      {node.item.relation && <span className="joint">{node.item.relation}</span>}
      <ItemRow item={node.item} />
      {node.children.length > 0 && (
        <ul className="stem">
          {node.children.map((child) => (
            <Branch key={child.item.id} node={child} />
          ))}
        </ul>
      )}
    </li>
  );
}

export function ThreadsView() {
  const { items } = useLists();
  const threads = buildThreads(items);
  const loose = items.filter((i) => i.kind === 'thought' && !i.parentId && !threads.some((t) => t.item.id === i.id));
  return (
    <>
      {threads.length === 0 && (
        <Empty title="No threads yet.">Choose a thought and reply with because, so, or but. One question leads to the next.</Empty>
      )}
      {threads.map((thread) => (
        <ul className="thread" key={thread.item.id} aria-label={`Thread: ${thread.item.text}`}>
          <Branch node={thread} />
        </ul>
      ))}
      {loose.length > 0 && (
        <section className="group">
          <h2>Waiting for a reply</h2>
          <Rows items={loose} />
        </section>
      )}
    </>
  );
}

export function WishesView() {
  const { items, held } = useLists();
  const g = wishGroups(items, held);
  return (
    <>
      {g.year.length + g.someday.length === 0 && (
        <Empty title={g.done.length ? 'Every wish granted.' : 'No wishes written down.'}>
          {g.done.length ? 'Time to dream up another.' : 'The trip, the skill, the long walk. Put one above.'}
        </Empty>
      )}
      <Group title="This year" items={g.year} />
      <Group title="Someday" items={g.someday} />
      <Done items={g.done} />
    </>
  );
}

function download(name: string, type: string, body: string) {
  const url = URL.createObjectURL(new Blob([body], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const exportJSON = (items: Item[]) => download(`lists-${todayISO()}.json`, 'application/json', toJSON(items));
export const exportMarkdown = (items: Item[]) => download(`lists-${todayISO()}.md`, 'text/markdown', toMarkdown(items));

function YourData() {
  const { items, run, notify } = useLists();
  const file = useRef<HTMLInputElement>(null);

  async function importFile(e: ChangeEvent<HTMLInputElement>) {
    const chosen = e.target.files?.[0];
    e.target.value = '';
    if (!chosen) return;
    const result = parseData(await chosen.text().catch(() => ''));
    if (!result.ok) {
      notify(result.reason === 'newer' ? 'That file is from a newer version of Lists.' : "That file isn't a Lists export, so nothing changed.");
      return;
    }
    const skipped = result.skipped ? ` Skipped ${result.skipped} that couldn’t be read.` : '';
    run(`Imported ${result.items.length} items, replacing your list.${skipped}`, () => result.items);
  }

  return (
    <section className="data">
      <h2>Your list stays on this device</h2>
      <p>Take a copy whenever you like. Importing replaces what is here, and you can undo it.</p>
      <div className="data-actions">
        <button onClick={() => exportJSON(items)}>Export JSON</button>
        <button onClick={() => exportMarkdown(items)}>Export Markdown</button>
        <button onClick={() => file.current?.click()}>Import JSON</button>
        <input ref={file} type="file" accept="application/json,.json" onChange={importFile} hidden />
      </div>
    </section>
  );
}

export function AllView({ query, setQuery, tag, setTag }: { query: string; setQuery: (q: string) => void; tag: string | null; setTag: (t: string | null) => void }) {
  const { items } = useLists();
  const tags = allTags(items);
  const found = search(items, query, tag);
  return (
    <>
      <input type="search" className="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search everything" aria-label="Search everything" />
      {tags.length > 0 && (
        <div className="chips" role="group" aria-label="Filter by tag">
          {tags.map((t) => (
            <button key={t} aria-pressed={tag === t} onClick={() => setTag(tag === t ? null : t)}>
              #{t}
            </button>
          ))}
        </div>
      )}
      <p className="sr-only" role="status">
        {found.length} items
      </p>
      {found.length ? (
        <Rows items={found} showParent />
      ) : (
        <Empty title={items.length ? 'Nothing matches.' : 'A fresh page.'}>
          {items.length ? 'Try fewer words, or clear the tag.' : 'Everything you write down will gather here.'}
        </Empty>
      )}
      <YourData />
    </>
  );
}
