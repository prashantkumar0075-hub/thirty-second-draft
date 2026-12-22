# JetBrains build pass (run with Junie / JetBrains Air in WebStorm)

Run each task in Junie on this repo, review the diff in the IDE, keep `npm test` green, commit with a message that starts "Junie:". Record the screen for the workflow write-up.

1. **Pick-by-pick coach replay.** On the result screen, add a "Why" panel listing each of the player's five picks with what it added (synergy or counter gained, phase it helped) and the AI's answer to it. Pure function in `src/engine.js` (`explainDraft(blue, red)`), unit tests in `test/engine.test.js`, rendered in `src/app.js`.
2. **Booth kiosk mode.** `?kiosk=1`: auto-return to the title after 45 s idle on the result screen, attract loop on the title (cycles hero cards), larger touch targets, leaderboard reset at midnight local time.
3. **Accessibility and polish.** Respect `prefers-reduced-motion`, keyboard play (1-9/0/-/= for the 12 heroes), visible focus, screen-reader announcements for each pick, short Web Audio pick/lock/win cues with a mute toggle.
4. **QA.** Add tests for every new pure function; keep the balance test passing; run the app and fix any console error.

After the pass, write `docs/workflow.md`: what each Junie task produced, what was reviewed or changed by hand, and the before/after test counts.
