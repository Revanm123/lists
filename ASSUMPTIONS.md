# Assumptions and decisions made without asking

## Product
- **Threads are trees.** Each thought has at most one parent link and any number of replies.
  "Optional links" could also mean a many-to-many graph; a tree reads better and cannot loop.
- **Today shows all open tasks**, grouped Due now, Anytime, Later, with Done folded away.
  Captured tasks have no date; set one by editing. Capture does not parse words like "tomorrow".
- **Promoting keeps the thought** and does not change its state. A thought can become one task
  and one wish; asking again takes you to the existing one.
- **Replying to a seed** moves it to growing.
- **Deleting a thought** re-attaches its replies to its parent.
- **Editing an example** makes it yours, so "Clear sample data" keeps it. Your replies to
  examples are kept too.
- **`#word` in captured text** becomes a tag; `C#` and `#1` stay as text.
- **Import replaces** the list (with undo); it does not merge.
- **The theme button** flips light and dark. Choosing what the system already shows goes back
  to following the system.
- **"No layout shift"** is read as "no jumps": rows fold open and shut, and messages float
  over the page.

## Technical
- **Schema version 1 is made up.** There was never a released version 1; it exists so the
  migration path is real and tested.
- **Unreadable saved data** is copied to `lists.backup` before anything is written. Data from a
  newer version is left untouched and the app says it will not save.
- **Touch screens** do not support HTML5 drag and drop reliably, so they use Move up and
  Move down in the row menu.
- **Dependencies beyond the brief:** `@types/react` and `@types/react-dom` (types only, needed
  by TypeScript). No React Vite plugin; Vite handles JSX itself, so editing a component
  reloads the page instead of hot swapping it.
- **Playwright is pinned to 1.62.1** to use the Chromium already on this machine rather than
  download one.
- **Extra script:** `npm run smoke`, so interactions are checked and not only screenshots.

## Process
- Git had no identity, so this repository uses `Revan <revan@localhost>`. Your college email
  was deliberately not written into history that may become public. See the README.
- `npm install` writes to npm's own cache, and Playwright uses temporary browser profiles.
  Both are outside this folder and unavoidable. Nothing else outside it was changed.
- No review subagent was spawned, so the final code review was a self-review.
- gstack design review was not used; the screenshot loop covered it.
