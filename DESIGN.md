# Lists: design direction

## The idea: a gardener's notebook

A thought starts as a **seed**, is **growing** while you work on it, and ends **resolved**.
The data model already says this, so the visuals follow it: warm paper, ink, ruled rows
instead of cards, and threads drawn as a **stem** that thoughts grow along. The stem with
its italic *because / so / but* joints is the one memorable element. Everything else stays quiet.

Rejected: dashboard (cards, counters, charts), productivity-neon, purple gradient,
skeuomorphic paper textures.

## Type

| Role | Font | Fallback |
|---|---|---|
| Display: titles, relation joints, empty states | Fraunces | Georgia, serif |
| Text: everything else | Atkinson Hyperlegible | system-ui, sans-serif |

Loaded from Google Fonts without blocking first paint. Scale (rem): 0.8125, 0.9375,
1.0625 (body and inputs), 1.25, 1.625, 2.25.

## Colour (light / dark)

| Token | Light | Dark | Use |
|---|---|---|---|
| `--paper` | #F6F0E3 | #1C1B16 | page |
| `--leaf` | #FFFBF1 | #26251E | raised surface |
| `--ink` | #29281F | #F1EAD8 | text |
| `--ink-soft` | #5E5848 | #BBB29B | secondary text |
| `--rule` | #E0D5BC | #3B382D | hairlines (decorative) |
| `--edge` | #8D836A | #7E775F | control borders (3:1) |
| `--persimmon` | #A5401A | #F29A66 | tasks, primary action, focus |
| `--moss` | #47632F | #AFCB8E | thoughts, stems |
| `--ochre` | #7E5500 | #E5B95C | seeds |
| `--rose` | #8C3A5C | #E89DBB | wishes |

Theme uses CSS `light-dark()` with `color-scheme`, so "follow system" needs no JavaScript and
the manual toggle only sets one attribute.

## Tokens

- Spacing: 4, 8, 12, 16, 24, 32, 48
- Radius: 8 (controls), 14 (surfaces), 999 (chips)
- Shadow: `--shadow-1` (sticky capture bar), `--shadow-2` (palette, toast)
- Motion: 200ms, `cubic-bezier(.2,.7,.2,1)`, CSS only; reduced motion removes it

## Layout

- 375px: capture bar sticky at the top, content, five-tab bar fixed at the bottom (thumb reach).
- 960px and up: left rail for navigation, one reading column (max 680px).
- Rows, not cards: ruled like a notebook page. Row actions sit behind one "more" button
  so each row reads as a sentence, not a toolbar.
- Every touch target is at least 44px.

## Voice

Plain, warm, short. Sentence case. No exclamation marks, no jargon.
"Nothing for today. Enjoy it, or write one down."
