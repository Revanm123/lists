import { makeItem, type Item } from './model';

/** First-run examples. Every one is marked so it can be cleared in one go. */
export function sampleItems(today: string): Item[] {
  const base = Date.now() - 60_000;
  const make: typeof makeItem = (kind, text, extra = {}) =>
    makeItem(kind, text, { sample: true, createdAt: base + Number(extra.id?.slice(7) ?? 0), ...extra });

  return [
    make('task', 'Water the balcony plants', { id: 'sample-1', due: today, tags: ['home'] }),
    make('task', 'Reply to Meera about Saturday', { id: 'sample-2' }),
    make('task', 'Put the phone in the hall at 10pm', { id: 'sample-3', tags: ['sleep'], fromThoughtId: 'sample-6' }),
    make('thought', 'I think better in the mornings', { id: 'sample-4', state: 'growing' }),
    make('thought', 'Nobody has asked me for anything yet', { id: 'sample-5', parentId: 'sample-4', relation: 'because', state: 'seed' }),
    make('thought', 'Late nights are costing me the best hours', { id: 'sample-6', parentId: 'sample-4', relation: 'so', state: 'growing', tags: ['sleep'] }),
    make('thought', 'The evenings are when friends are free', { id: 'sample-7', parentId: 'sample-6', relation: 'but', state: 'seed' }),
    make('thought', 'What would a slow Sunday look like', { id: 'sample-8', state: 'seed' }),
    make('wish', 'See the Spiti valley before the snow', { id: 'sample-9', horizon: 'year', note: 'Late September, by road' }),
    make('wish', 'Learn to make a proper sourdough', { id: 'sample-10', horizon: 'someday' }),
  ];
}
