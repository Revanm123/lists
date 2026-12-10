# Lists

One calm place for everything you want to keep track of: things to do, things on your mind,
and things you hope to do one day.

![Threads view, desktop](screenshots/threads-desktop-light.png)

## Who it is for

Students and anyone else whose to-do app, notes app and bucket list never talk to each other.
This is an intended audience; no user testing has been done yet.

## The wedge: threads and promote

Most lists stop at "write it down". Lists lets a thought **grow**:

- Reply to any thought with **because**, **so** or **but**. The replies form a thread, drawn as
  a stem.
- When a thought is ready, **promote** it to a task or a wish. The new item remembers where it
  came from, and one tap takes you back to the reasoning.

Thoughts move from seed to growing to resolved.

## What else it does

- Quick capture, always visible. `!` task, `~` thought, `*` wish, `#word` tag.
- Views: Today, Thoughts, Threads, Wishes, All (search and tag filter).
- `Ctrl`/`Cmd` + `K` command palette. `/` jumps to capture.
- Reorder by drag and drop, or `Alt` + `↑`/`↓`, or the row menu (use this on touch screens).
- Delete, unlink, clear and import never ask "are you sure". They offer undo (`Ctrl`/`Cmd` + `Z`).
- Light and dark, following your system, with a toggle.
- Everything stays in your browser (`localStorage`). Export JSON or Markdown; import JSON.

## Screens

| | Light | Dark |
|---|---|---|
| Today, 375px | ![](screenshots/today-mobile-light.png) | ![](screenshots/today-mobile-dark.png) |
| Thoughts, 375px | ![](screenshots/thoughts-mobile-light.png) | ![](screenshots/thoughts-mobile-dark.png) |
| Threads, 375px | ![](screenshots/threads-mobile-light.png) | ![](screenshots/threads-mobile-dark.png) |
| Wishes, 1280px | ![](screenshots/wishes-desktop-light.png) | ![](screenshots/wishes-desktop-dark.png) |
| All, 1280px | ![](screenshots/all-desktop-light.png) | ![](screenshots/all-desktop-dark.png) |

[All screenshots](screenshots/), including empty states, reply, edit, undo and the palette.

## Run, test, build

Needs Node 20.19 or newer.

```sh
npm install
npm run dev       # http://localhost:5173
npm test          # unit tests for the data layer
npm run build     # type check and production build into dist/
npm run preview   # serve the build

npx playwright install chromium   # once, only for the two below
npm run smoke     # drives the real app through its main flows
npm run shots     # retakes screenshots and audits overflow, target size and text contrast
```

Needs a browser with CSS `light-dark()` (Chrome 123, Safari 17.5, Firefox 120 or newer).
Fonts load from Google Fonts and fall back to Georgia and the system font offline.

## How it is put together

- `src/*.ts`: pure functions over one list of items (capture, ops, threads, undo, storage).
- `src/ui/`: React components and one stylesheet of tokens.
- [DESIGN.md](DESIGN.md): visual direction. [PLAN.md](PLAN.md): the build plan.
  [ASSUMPTIONS.md](ASSUMPTIONS.md): decisions made without asking.

No backend, no API key, no UI, animation or state libraries.

## How it was built with Claude Code

Built in one unattended Claude Code session (Claude Sonnet 5.5) from a written brief:

1. Self-answered brainstorming and planning passes using the Superpowers plugin.
2. Data layer written test first.
3. UI, then a review loop: Playwright screenshots of each view at two widths in both themes,
   Claude read the images, listed problems, fixed them and re-shot. This caught things the
   automated checks did not, such as deep threads squeezing to one word per line on a phone.
4. A script that clicks through the app, and a self-review that found three bugs.

Rough edges met along the way are in [FRICTION.md](FRICTION.md).

## Put it on GitHub

Run these yourself, in PowerShell. Commits currently carry a placeholder email
(`revan@localhost`), so set yours first and rewrite the author. Your GitHub "noreply" address
is under Settings, then Emails.

```powershell
cd "d:\Claude Cowork\projects\builder-club-project"
git config user.name "Your Name"
git config user.email "YOUR_ID+YOUR_USERNAME@users.noreply.github.com"
git rebase -r --root --exec "git commit --amend --no-edit --reset-author"
git branch -M main

gh auth login
gh repo create lists --public --source=. --remote=origin --push
```

Without the `gh` tool: create an empty repository named `lists` on github.com, then

```powershell
git remote add origin https://github.com/YOUR_USERNAME/lists.git
git push -u origin main
```

`.claude/settings.json` (the permissions used for the build) is part of the repository.
Remove it first with `git rm --cached .claude/settings.json` and commit if you prefer not to
share it.
