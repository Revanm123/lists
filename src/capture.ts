import type { Kind } from './model';

const PREFIXES: Record<string, Kind> = { '!': 'task', '~': 'thought', '*': 'wish' };
// A tag starts a word and begins with a letter, so "C#" and "#1" stay as text.
const TAG = /(^|\s)#(\p{L}[\p{L}\p{N}_-]*)/gu;

export interface Capture {
  kind: Kind;
  text: string;
  tags: string[];
}

export function splitTags(raw: string): { text: string; tags: string[] } {
  const tags: string[] = [];
  const text = raw
    .replace(TAG, (_match, lead: string, tag: string) => {
      const t = tag.toLowerCase();
      if (!tags.includes(t)) tags.push(t);
      return lead;
    })
    .replace(/\s+/g, ' ')
    .trim();
  return { text, tags };
}

export const prefixKind = (raw: string): Kind | undefined => PREFIXES[raw.trim().charAt(0)];

export function parseCapture(raw: string, fallback: Kind): Capture | null {
  const trimmed = raw.trim();
  const prefixed = prefixKind(trimmed);
  const { text, tags } = splitTags(prefixed ? trimmed.slice(1) : trimmed);
  if (!text) return null;
  return { kind: prefixed ?? fallback, text, tags };
}
