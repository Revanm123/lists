# Lists implementation plan

> **For agentic workers:** executed inline with superpowers:executing-plans (the brief
> pre-approves the plan; no subagents were requested).

**Goal:** one calm place for tasks, thoughts and wishes, where threads and "promote" are excellent.

**Architecture:** pure functions over one `Item[]` array (tested with vitest), a thin React
shell that persists it to `localStorage`, and one stylesheet of tokens.

**Tech stack:** Vite, React, TypeScript, vitest. Playwright for screenshots only.

**Spec:** the project brief, plus [DESIGN.md](DESIGN.md).

## Global constraints

- No backend, no API key, no UI/animation/state libraries.
- Works at 375px and 1280px, light and dark; targets 44px; WCAG AA text contrast.
- CSS-only motion, 150-250ms, honours `prefers-reduced-motion`.
- Destructive actions never ask; they offer undo.
- Capture is usable under 2 seconds after load.

## Decisions

- Thread links form a **tree**: each thought has at most one `parentId` + `relation`;
  any number of replies. This keeps "chain of thought" readable and makes cycles easy to refuse.
- Deleting a thought re-attaches its replies to its parent.
- Undo entries are field-level diffs, so undoing a delete never reverts later work.
- `promote` keeps the thought and adds a task or wish with `fromThoughtId`.
- Item order is array order. New items go first.
- `#word` in captured text becomes a tag.

## Review focus

1. Corrupt, foreign or newer-version storage: never crash, never silently overwrite.
2. Undo after further edits: later work survives.
3. Linking a thought under its own descendant (including via import): refused or repaired.
4. Prefix or tag edge input (`!`, `~   `, `C#`, `#1`): no empty items, no false tags.
5. Keyboard reorder at the ends of a list, or on a filtered list: no jumps, no loss.

## Files

| File | Responsibility |
|---|---|
| `src/model.ts` | types, ids, dates |
| `src/capture.ts` | prefix and tag parsing |
| `src/ops.ts` | add, update, toggle, delete, promote, reorder |
| `src/threads.ts` | link, unlink, reply, thread trees, cycle rules |
| `src/undo.ts` | diff-based undo |
| `src/storage.ts` | load, save, migrate, sanitize, import, export |
| `src/select.ts` | view grouping and search |
| `src/sample.ts` | first-run sample set |
| `src/ui/*` | React components and `styles.css` |
| `scripts/shots.mjs` | screenshots, smoke flow, layout and contrast audit |

## Tasks

Each logic task is: write the tests, run them and see them fail, implement, see them pass, commit.

- [ ] **1. Scaffold** (`package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`).
- [ ] **2. Model and capture.** `parseCapture(raw, fallback: Kind): {kind,text,tags} | null`.
      Tests: each prefix; fallback kind; empty and prefix-only give null; `C#`, `#1` are not tags.
- [ ] **3. Ops.** `addItem`, `updateItem`, `toggleDone`, `removeItem`, `promote(items,id,kind): {items,newId}`,
      `moveTo(items,id,targetId,'before'|'after')`, `moveStep(items,visibleIds,id,-1|1)`.
      Tests: backlink and tags copied; promoting twice returns the first; delete re-attaches replies;
      reorder at the ends is a no-op.
- [ ] **4. Threads.** `canLink(items,childId,parentId)`, `link`, `unlink`, `reply`, `buildThreads(items): ThreadNode[]`.
      Tests: self and descendant links refused; reply inherits tags; roots with replies only.
- [ ] **5. Undo.** `makeUndo(label,prev,next): UndoEntry`, `applyUndo(items,entry)`.
      Tests: restores position; keeps later edits; reverts clear-all.
- [ ] **6. Storage.** `parseData(json): ParseResult`, `load(store)`, `save(store,items)`, `toJSON`, `toMarkdown`.
      Tests: round-trip; v1 migration; empty, corrupt, newer, throwing store; cycles and dangling refs repaired.
- [ ] **7. Select and sample.** `todayGroups`, `wishGroups`, `search(items,query,tag)`; sample set marked `sample: true`.
- [ ] **8. UI.** Capture bar, five views, row editing, drag and keyboard reorder, palette, toast, theme.
- [ ] **9. Review loop.** `scripts/shots.mjs`: every view at 375 and 1280, light and dark; at least two passes.
- [ ] **10. Verify and document.** `npm test`, `npm run build`, dev server curl; README, DEMO, SUBMISSION,
      ASSUMPTIONS, FRICTION.
