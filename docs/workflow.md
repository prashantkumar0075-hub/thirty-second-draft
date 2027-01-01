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

## Beat the champion — genuine Junie pass, 1 January 2027

This is a separate, branch-only pass after the historical Claude Code build passes above. Prashant selected the feature; Claude wrote `docs/champion-brief.md` and the original `test/champion.test.js`. ChatGPT operated the signed-in JetBrains WebStorm 2026.3.2 IDE and submitted the four brief prompts in sequence to **JetBrains Junie** using the existing AI Ultimate workspace. Junie itself wrote the feature code and its additional tests. ChatGPT did not write or paste any feature code, and performed the independent reviews, test runs, Git commits and this documentation. No paid purchase, new dependency, main-branch merge or deployment was made.

| Step | Junie-authored work | Independent `npm test` |
|---|---|---:|
| Baseline `8e7e73a` | Existing code and Claude acceptance tests; missing champion module | 37 passed, 1 failed test file |
| Prompt 1, `6e4e085` | `src/champion.js`, pure draft/settle/validation helpers | 47/47 |
| Prompt 2, `5136ff3` | Champion mode, title/result UI, safe storage; three new storage tests | 50/50 |
| Prompt 3, `92a9031` | Second-screen renderer, storage event refresh, kiosk local-midnight reset; four new tests | 54/54 |
| Prompt 4 + one targeted follow-up | Responsive panel, announcement, solo result Back to title and two new regression tests | 56/56 |

Each stage's actual changed files were reviewed in WebStorm's Agent Turn / Code Review diff, independently tested, and committed with the `Junie:` prefix. The original acceptance tests and other pre-existing tests were not edited. Prompt 1 had an unsent clipboard mispaste that was cleared before submitting the correct prompt; the first commit needed an identity retry using the repository's existing public commit identity. No manual source edits were made.

**Browser QA and retry, honestly:** Junie's own embedded-browser run awarded Mira the crown and attempted the responsive/challenge checks; later embedded click and sizing attempts were unreliable and the fourth run was stopped rather than spending credits on repeated retries. The initial all-interface test-server command was declined; Junie subsequently used a temporary allowlisted loopback-only server. One local WebStorm browser challenger loss (Mira defended once) was independently observed. ChatGPT then tested the actual local app in Chrome (not the live game), using normal UI clicks and valid five-hero drafts. A real solo win scored 647 and announced a new crown; this exposed a genuine acceptance gap: the non-kiosk solo result had no return-to-title action. Junie received a targeted Prompt 4 follow-up and added a labelled Back to title button and regression tests without changing coach progression. ChatGPT supplied the bug description, not code.

On the **corrected** candidate, independent Chrome QA confirmed:
- Actual CSS viewport 390×844, laptop 1367×768 and tall touch 768×1367: five portraits, no horizontal overflow; Challenge target 58 CSS px. Existing visible focus and reduced-motion rules retained. Back to title target measured 58 px.
- Two genuine completed champion wins transferred the crown; a completed loss incremented the new champion's defence count from 0 to 1. All were played through visible controls in the same game page without reloading between challenge rounds. The separate `?board=1` page updated live to the new holder and defence count, with the top three scores and booth tally unchanged during champion rounds. The console error lists were empty in both local Chrome pages.
- A subsequent complete solo loss exposed both Draft again and Back to title; selecting the latter returned to the title with the reigning crown intact and Challenge available, without reload. The additional regression fixture also exercises solo win to title to challenge, coach progression, and excluded modes. Unit tests verify blocked/corrupt storage, daily reset, legal picks, escaping and scoring exclusions.

No `.junie` directory was generated in the repository. No keys, machine paths or browser session IDs were committed. Both temporary loopback QA servers and temporary Chrome test tabs were closed. Historical Claude attribution above remains unchanged. Local game outcomes are test evidence, not organizer rankings or prize outcomes.

### Small changes after Junie, same day
Made by the AI coding agent that wrote the brief (Claude Code), outside the IDE, after playing the mode on a laptop, a phone-sized and a tall screen:

- The champion panel moved below the name field, so a visitor types a tag before choosing whom to play.
- A drawn crown next to the champion's name. The defence count was shown twice and is now shown once.
- The button names the champion ("Challenge Mira"), and a new champion is told that the next player has to beat their five heroes.
- The intro line on the title screen mentions the crown.

No rule changed. `npm test`: 56 before, 56 after. Junie's four commits are `6e4e085`, `5136ff3`, `92a9031` and `f925333`.
