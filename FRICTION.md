# Friction log

Things that actually happened during this build.

1. **Skill instructions versus an unattended brief.** The Superpowers brainstorming skill has
   hard approval gates and a spec path of its own. The brief pre-approved everything and named
   `PLAN.md` and `DESIGN.md`, so Claude had to reconcile the two. A supported "unattended"
   mode would remove the guesswork.
2. **Conflicting advice about subagents.** The planning skill expects a fresh reviewer
   subagent; the harness says not to spawn agents unless asked. Result: no independent review.
3. **First commit failed** because git had no user name or email on this machine. Claude had
   to choose an identity with nobody to ask.
4. **Line ending warnings** printed for every file on the first commit on Windows, burying the
   real error (the missing identity). Fixed with `.gitattributes`.
5. **Playwright and browser versions.** The latest Playwright wanted a newer Chromium than the
   one cached on the machine. Finding a matching version meant installing releases one at a
   time and reading `browsers.json`.
6. **"File changed on disk" notices** appeared after Claude's own scripted edits, worded as if
   someone else might have made them.
7. **Full page screenshots with a fixed bottom bar** drew the bar halfway down the page on
   mobile, which looked like a layout bug until traced to the capture method.
