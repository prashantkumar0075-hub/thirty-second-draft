# Hero Draft Arena: 30-Second AI Showdown

A one-minute esports drafting mini game built for an event booth (Cloud9 × JetBrains, Category 3: Event Mini Game).

Walk up, type your tag, and draft five heroes in a pro-style snake draft while an AI coach counter-picks you live. A short three-phase auto-battle then plays out, and you get one plain coaching line on why your draft won or lost, a score, and a place on the booth leaderboard.

## Why it fits a booth
- **Thirty seconds of drafting, about a minute a round.** Five picks at six seconds each, an instant AI reply, a ten-second battle you can skip.
- **Teaches the real skill.** Fans learn what pros practise: synergy, counters and win conditions, not mechanics.
- **Touch first.** Big tap targets, portrait layout (720×1280 target), no keyboard needed after the tag.
- **Repeatable.** A local top-10 board and a saveable result card keep the queue coming back.

## How it plays
1. Enter your tag and start.
2. Snake draft: You, AI, AI, You, You, AI, AI, You, You, AI. If your timer runs out, the best open hero is locked in for you.
3. Auto-battle: Early skirmish, Objective fight, Final teamfight. Each phase is a weighted roll from the gap between the two drafts.
4. Result: winner, score, one coaching tip, both line-ups and the board.

## The roster
Twelve original heroes across five roles (Vanguard, Striker, Arcanist, Warden, Skirmisher), each with early, late, engage, peel and damage ratings and two tags. Eight synergy pairs and eight counters connect the tags. All names, kits and art are original.

## The AI coach
For each open hero the AI computes its expected share of the three phases, then subtracts the best single reply you could make. Measured over 2,000 simulated drafts, a player who picks at random beats it about a third of the time, so good drafting is what wins.

## Booth setup
Play it live: https://prashantkumar0075-hub.github.io/thirty-second-draft/ (the original stable URL is retained so existing submissions and bookmarks keep working).

- **Game screen:** `/?kiosk=1`. Returns to the title after 45 s idle on the result screen, runs an attract loop of hero cards on the title, uses larger touch targets and clears the board at local midnight.
- **Second monitor:** `/?board=1` in another window on the same machine shows today's live top 10. It updates as soon as a game ends, through local storage, so it works with no Wi-Fi.
- **Accessible:** keys 1–9, 0, - and = pick the 12 heroes. Reduced-motion is respected, every pick is announced to screen readers, and short sound cues have a mute toggle.
- **Why panel:** after each game it shows what each of your five picks added and how the AI answered it.

## Run it
```
python3 -m http.server 8080
```
Then open http://localhost:8080. No build step and no dependencies.

## Test it
```
npm test
```
22 tests cover the roster data, draft order, AI legality across 200 full drafts, counter-picking, deterministic replays, scoring, balance, the pick-by-pick replay, kiosk timing and midnight reset, keyboard mapping, announcements and sound cues.

## Built with JetBrains
The project was set up, opened and reviewed in **WebStorm 2026.3.2**, using its JavaScript tooling, the built-in test runner for `node --test`, Git integration and the diff viewer. The build-pass features were written by an AI coding agent (Claude Code) working in the same project, following the task list in `docs/junie-tasks.md`. See [`docs/workflow.md`](docs/workflow.md) for what each task produced and the before/after test counts.

## License
MIT. See LICENSE.
