import { createContext, useContext } from 'react';
import type { Item, Kind } from '../model';
import type { useStore } from './store';

export type View = 'today' | 'thoughts' | 'threads' | 'wishes' | 'all';

export const VIEWS: View[] = ['today', 'thoughts', 'threads', 'wishes', 'all'];
export const VIEW_NAMES: Record<View, string> = { today: 'Today', thoughts: 'Thoughts', threads: 'Threads', wishes: 'Wishes', all: 'All' };
export const KIND_NAMES: Record<Kind, string> = { task: 'task', thought: 'thought', wish: 'wish' };

export type Lists = ReturnType<typeof useStore> & {
  view: View;
  /** Items that just arrived, for the entrance animation. */
  fresh: ReadonlySet<string>;
  /** Items just completed, held in place so the moment is visible. */
  held: ReadonlySet<string>;
  leaving: ReadonlySet<string>;
  markFresh: (id: string) => void;
  complete: (item: Item) => void;
  remove: (item: Item) => void;
  promoteThought: (item: Item, kind: 'task' | 'wish') => void;
  jumpTo: (id: string) => void;
  showTag: (tag: string) => void;
};

export const ListsContext = createContext<Lists | null>(null);

export function useLists(): Lists {
  const lists = useContext(ListsContext);
  if (!lists) throw new Error('useLists outside provider');
  return lists;
}
