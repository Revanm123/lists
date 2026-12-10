import { useCallback, useEffect, useRef, useState } from 'react';
import type { Item } from '../model';
import { clearSample, promote, removeItem, toggleDone } from '../ops';
import { CaptureBar } from './CaptureBar';
import { ListsContext, VIEW_NAMES, VIEWS, type Lists, type View } from './context';
import * as Icon from './icons';
import { Palette } from './Palette';
import { short } from './short';
import { useStore } from './store';
import { ToastBar } from './Toast';
import { AllView, ThoughtsView, ThreadsView, TodayView, WishesView } from './views';

const NAV_ICON = { today: Icon.Today, thoughts: Icon.Thought, threads: Icon.Thread, wishes: Icon.Wish, all: Icon.All };
const viewFromHash = (): View => VIEWS.find((v) => `#${v}` === location.hash) ?? 'today';
const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');

/** A set whose members expire on their own, for short-lived animation states. */
function useBriefSet(ms: number) {
  const [set, setSet] = useState<ReadonlySet<string>>(new Set());
  const add = useCallback(
    (id: string) => {
      setSet((s) => new Set(s).add(id));
      setTimeout(() => setSet((s) => new Set([...s].filter((x) => x !== id))), ms);
    },
    [ms],
  );
  return [set, add] as const;
}

function useTheme() {
  const [system, setSystem] = useState(darkQuery.matches ? 'dark' : 'light');
  const [choice, setChoice] = useState<string | undefined>(document.documentElement.dataset.theme);
  useEffect(() => {
    const listen = () => setSystem(darkQuery.matches ? 'dark' : 'light');
    darkQuery.addEventListener('change', listen);
    return () => darkQuery.removeEventListener('change', listen);
  }, []);
  const theme = choice ?? system;
  const toggle = () => {
    const wanted = theme === 'dark' ? 'light' : 'dark';
    // Choosing what the system already shows means "follow the system" again.
    const next = wanted === system ? undefined : wanted;
    setChoice(next);
    if (next) document.documentElement.dataset.theme = next;
    else delete document.documentElement.dataset.theme;
    try {
      if (next) localStorage.setItem('lists.theme', next);
      else localStorage.removeItem('lists.theme');
    } catch {
      // The choice still applies for this visit.
    }
  };
  return { theme, toggle };
}

export function App() {
  const store = useStore();
  const { items, run, apply, undo, saveFailed, readOnly } = store;
  const [view, setView] = useState<View>(viewFromHash);
  const [query, setQuery] = useState('');
  const [tag, setTag] = useState<string | null>(null);
  const [palette, setPalette] = useState(false);
  const [target, setTarget] = useState<{ id: string } | null>(null);
  const [fresh, markFresh] = useBriefSet(600);
  const [held, hold] = useBriefSet(900);
  const [leaving, leave] = useBriefSet(220);
  const capture = useRef<HTMLInputElement>(null);
  const { theme, toggle } = useTheme();

  const go = useCallback((next: View) => {
    location.hash = next;
    setView(next);
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    const listen = () => setView(viewFromHash());
    window.addEventListener('hashchange', listen);
    return () => window.removeEventListener('hashchange', listen);
  }, []);

  useEffect(() => {
    const listen = (e: globalThis.KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      const typing = (e.target as HTMLElement).closest?.('input, textarea, select');
      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPalette((open) => !open);
      } else if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey && !typing) {
        e.preventDefault();
        undo();
      } else if (e.key === '/' && !mod && !typing) {
        e.preventDefault();
        capture.current?.focus();
      }
    };
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, [undo]);

  // Bring an item into view after the right view has rendered.
  useEffect(() => {
    if (!target) return;
    const row = document.querySelector<HTMLElement>(`[data-id="${target.id}"]`);
    if (!row) return;
    const folded = row.closest('details');
    if (folded) folded.open = true;
    row.scrollIntoView({ block: 'center' });
    row.querySelector<HTMLElement>('.row-text')?.focus({ preventScroll: true });
    row.classList.add('flash');
    const timer = setTimeout(() => row.classList.remove('flash'), 1400);
    return () => clearTimeout(timer);
  }, [target]);

  const lists: Lists = {
    ...store,
    view,
    fresh,
    held,
    leaving,
    markFresh,
    complete: (item: Item) => {
      if (!item.done) hold(item.id);
      apply((all) => toggleDone(all, item.id));
    },
    remove: (item: Item) => {
      leave(item.id);
      // Let the row fold away before it goes.
      setTimeout(() => {
        run(`Deleted “${short(item.text, 28)}”`, (all) => removeItem(all, item.id));
        if (document.activeElement === document.body) capture.current?.focus();
      }, 180);
    },
    promoteThought: (item, kind) => {
      let made: string | null = null;
      run(
        kind === 'task' ? 'Now it’s a task, too.' : 'Now it’s a wish, too.',
        (all) => {
          const result = promote(all, item.id, kind);
          made = result.newId;
          return result.items;
        },
        () => made && lists.jumpTo(made),
      );
    },
    jumpTo: (id: string) => {
      const all = store.read();
      const item = all.find((i) => i.id === id);
      if (!item) return;
      const inThread = item.kind === 'thought' && (item.parentId || all.some((i) => i.parentId === id));
      go(item.kind === 'task' ? 'today' : item.kind === 'wish' ? 'wishes' : inThread ? 'threads' : 'thoughts');
      setTarget({ id });
    },
    showTag: (name: string) => {
      setTag(name);
      setQuery('');
      go('all');
    },
  };

  const openPalette = () => setPalette(true);
  const themeLabel = theme === 'dark' ? 'Switch to light' : 'Switch to dark';
  const samples = items.some((i) => i.sample);

  return (
    <ListsContext.Provider value={lists}>
      <a className="skip" href="#content" onClick={(e) => { e.preventDefault(); document.getElementById('content')?.focus(); }}>
        Skip to the list
      </a>
      <div className="app">
        <header className="top">
          <p className="brand">Lists</p>
          <div className="tools">
            <button className="icon-button" onClick={openPalette} aria-label="Open commands" title="Commands (Ctrl or Cmd + K)">
              <Icon.Command />
            </button>
            <button className="icon-button" onClick={toggle} aria-label={themeLabel} title={themeLabel}>
              {theme === 'dark' ? <Icon.Sun /> : <Icon.Moon />}
            </button>
          </div>
        </header>

        <nav className="nav" aria-label="Views">
          {VIEWS.map((v) => {
            const NavIcon = NAV_ICON[v];
            return (
              <a key={v} href={`#${v}`} aria-current={view === v ? 'page' : undefined}>
                <NavIcon />
                <span>{VIEW_NAMES[v]}</span>
              </a>
            );
          })}
        </nav>

        <main id="content" tabIndex={-1}>
          <div className="dock">
            <CaptureBar input={capture} />
          </div>
          {readOnly && <p className="warning" role="alert">This list was saved by a newer version of Lists. Changes here won’t be saved.</p>}
          {saveFailed && !readOnly && <p className="warning" role="alert">This browser isn’t saving your list. Export a copy before you leave.</p>}
          <div className="page-head">
            <h1>{VIEW_NAMES[view]}</h1>
            {view === 'today' && <p>{new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</p>}
          </div>
          {samples && (
            <div className="samples">
              <p>These are examples.</p>
              <button onClick={() => run('Sample data cleared.', clearSample)}>Clear sample data</button>
            </div>
          )}
          <div className="view" key={view}>
            {view === 'today' && <TodayView />}
            {view === 'thoughts' && <ThoughtsView />}
            {view === 'threads' && <ThreadsView />}
            {view === 'wishes' && <WishesView />}
            {view === 'all' && <AllView query={query} setQuery={setQuery} tag={tag} setTag={setTag} />}
          </div>
        </main>
      </div>
      <ToastBar />
      {palette && <Palette close={() => setPalette(false)} go={go} toggleTheme={toggle} focusCapture={() => capture.current?.focus()} />}
    </ListsContext.Provider>
  );
}
