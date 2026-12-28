# Build pass workflow

The pass followed [`junie-tasks.md`](junie-tasks.md), in WebStorm 2026.3.2 (build 263.9005.87),
with the owner signed in to JetBrains.

**Honest note:** Junie did not write these changes. The tasks were run by
Claude Code (an AI agent), which can click in the IDE but not type into Junie's prompt box. It
wrote the code straight into the repo instead. Commits use the prefix `Build pass N:` rather than
`Junie:` so the history doesn't claim otherwise. There is no screen recording of a Junie
session. To produce the Junie version for the write-up, run each task below in Junie on
the commit before it and compare its diff with this one.

## Tests

| | Tests | Pass |
|---|---|---|
| Before (`e79f50a`) | 10 | 10 |
| After | 22 | 22 |

The balance test (random drafting vs the AI wins 20–42%) passes unchanged.

## What each task produced

1. **Pick-by-pick coach replay** (`Build pass 1`)
   - `explainDraft(blue, red)` in `src/engine.js` credits each player pick, in draft order, with:
     - the synergy pairs it completed (each pair credited once, to the pick that completed it)
     - its positive counters into the AI's final line-up
     - the phase it lifted most
     - the AI's next pick in snake order, plus any counter that pick has into it
   - `explainLine()` turns one entry into one sentence.
   - The result screen renders this as a collapsible "Why" panel.
   - 4 tests.
2. **Booth kiosk mode** (`Build pass 2`)
   - `?kiosk=1` turns it on.
   - The result screen returns to the title after 45 s idle; any tap or key restarts the clock.
   - The title runs an attract loop cycling hero cards every 2.5 s.
   - Touch targets are larger (76 px buttons, 168 px hero cards).
   - The leaderboard clears at local midnight. It's checked on load, then timed to the next midnight.
   - Pure helpers are in `src/booth.js`. 4 tests.
3. **Accessibility and polish** (`Build pass 3`)
   - With `prefers-reduced-motion` set, animations are off and the battle reveal runs at half length.
   - Keyboard play: keys 1–9, 0, -, = pick the 12 heroes. Each card shows its key badge and has
     `aria-keyshortcuts`. The first open hero gets focus on your turn.
   - A visible `:focus-visible` ring appears on every control.
   - A polite status region announces each pick, each battle phase and the result.
     It replaces `aria-live` on the whole of `<main>`, which re-read the screen.
   - Web Audio cues play for pick, AI lock, win and loss. A mute toggle is saved in `localStorage`.
   - `src/a11y.js` and `src/sound.js`. 4 tests.
4. **QA** (`Build pass 4`)
   - Every new pure function has tests.
   - The app was served locally and played end to end in `?kiosk=1` mode, with all five picks made
     by keyboard. Checked: the Why panel renders, the announcements fire, mute toggles, and the
     result screen returned to the title after 45 s idle.
   - The browser console had no errors or warnings.

## After the pass
- `?board=1` second-monitor leaderboard (live top 10 from local storage, no Wi-Fi).
- Bug found while recording the demo: pressing Enter in the tag box started the game *and* picked
  the first hero, because the same Enter also reached the newly focused hero button. Fixed with
  `preventDefault()`.

## Reviewed or changed by hand

- The first draft of the explainDraft counter test only checked the reply's counters were an array.
  It was tightened to assert that Nightshade answers Skybolt with "picks kill carries before they scale".
- The hero hover/focus rule set `outline:none`. That was removed so the new focus ring shows.
- `.idea/` was added to `.gitignore`.

## Second pass, 28 December 2026
Written by the same AI coding agent outside the IDE. Not a Junie or WebStorm session.

- Balance check redone with evenly spread seeds. It showed a random player winning about 1 game in 10, not 1 in 3. Fixed the dice, added a test for them, added three coaches.
- Twelve hero portraits, the battle stage, card hints, Rewind, two-player mode, challenge links with QR codes, booth numbers on the second screen.
- Tests 23 before, 31 after.
