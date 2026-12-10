# Submission draft

## Title
Lists: one calm place for everything you want to keep track of

## Category
**Productivity.** The core loop is capturing things, deciding what to do with them and getting
them done. Threads help with reflection, but the app does not teach a subject or support a
course, so "Education and learning" would be a stretch.

## How did you build it
I wrote a detailed brief and Claude Code built it in one unattended session: plan and design
direction, a test-first data layer, then the React interface with no UI libraries. Claude
checked its own work by taking Playwright screenshots at phone and desktop widths in both
themes, reading them, and fixing what looked wrong. I have not yet put it in front of other
users.

## Claude products and features used
- Claude Code (VS Code extension), model Claude Sonnet 5.5
- Plugin skills inside Claude Code: Superpowers brainstorming and writing-plans (a
  third-party plugin, not an Anthropic product)
- Claude's image reading, to review the screenshots

The app itself calls no Claude API.

## Usability suggestions
- Offer an "unattended" mode in which approval gates in skills are recorded and skipped.
- Make it clear when a "file changed" notice is the result of Claude's own command.
- Warn at the start of a session if git has no identity configured and commits are expected.

(From [FRICTION.md](FRICTION.md).)

## Other students
N/A
