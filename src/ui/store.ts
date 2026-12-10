import { useCallback, useEffect, useRef, useState } from 'react';
import type { Item } from '../model';
import { load, parseData, save, STORAGE_KEY } from '../storage';
import { applyUndo, makeUndo, type UndoEntry } from '../undo';

export interface Toast {
  key: number;
  message: string;
  undo?: UndoEntry;
  view?: () => void;
}

function browserStore(): Pick<Storage, 'getItem' | 'setItem'> {
  try {
    return window.localStorage;
  } catch {
    const blocked = () => {
      throw new Error('storage blocked');
    };
    return { getItem: blocked, setItem: blocked };
  }
}

export function useStore() {
  const [boot] = useState(() => {
    const store = browserStore();
    return { store, ...load(store) };
  });
  const [items, setItems] = useState<Item[]>(boot.items);
  const [saveFailed, setSaveFailed] = useState(boot.status === 'unavailable');
  const [toast, setToast] = useState<Toast | null>(null);
  const current = useRef(items);
  const undos = useRef<UndoEntry[]>([]);
  // Data from a newer version of Lists is never written over.
  const readOnly = boot.status === 'newer';

  const commit = useCallback(
    (next: Item[]) => {
      current.current = next;
      setItems(next);
      if (!readOnly) setSaveFailed(!save(boot.store, next));
    },
    [boot.store, readOnly],
  );

  const notify = useCallback((message: string, extra: Partial<Toast> = {}) => {
    setToast({ key: Date.now() + Math.random(), message, ...extra });
  }, []);

  /** A change that does not need an undo toast. */
  const apply = useCallback(
    (change: (items: Item[]) => Item[]) => {
      const next = change(current.current);
      if (next !== current.current) commit(next);
    },
    [commit],
  );

  /** A change that can be taken back from the toast or with Ctrl/Cmd+Z. */
  const run = useCallback(
    (message: string, change: (items: Item[]) => Item[], view?: () => void) => {
      const prev = current.current;
      const next = change(prev);
      if (next === prev) return;
      const entry = makeUndo(message, prev, next);
      undos.current = [...undos.current.slice(-19), entry];
      commit(next);
      notify(message, { undo: entry, view });
    },
    [commit, notify],
  );

  const undo = useCallback(
    (entry = undos.current[undos.current.length - 1]) => {
      if (!entry || !undos.current.includes(entry)) return;
      undos.current = undos.current.filter((e) => e !== entry);
      commit(applyUndo(current.current, entry));
      notify('Put back.');
    },
    [commit, notify],
  );

  useEffect(() => {
    if (boot.status === 'fresh') save(boot.store, current.current);
    if (boot.status === 'corrupt') notify("Some of your saved list couldn't be read. A backup copy was kept.");
    // Keep two open tabs from overwriting each other.
    const sync = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY || e.newValue === null) return;
      const result = parseData(e.newValue);
      if (!result.ok) return;
      current.current = result.items;
      undos.current = [];
      setItems(result.items);
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [boot, notify]);

  /** The list as it is right now, including changes made a moment ago. */
  const read = useCallback(() => current.current, []);

  return { items, read, apply, run, undo, notify, toast, dismiss: () => setToast(null), saveFailed, readOnly };
}
