# Beat the champion: brief for Junie

**What it is.** Win a round and you become the champion on this screen. From then on the next player can challenge you: the game drafts your five heroes against them. Beat the champion and the crown is yours.

**Who did what.** Prashant chose this feature. The brief and `test/champion.test.js` were written by Claude. The feature code is for Junie to write. Nobody edits this line to say otherwise.

Work through the four prompts in order, in this repository. After each one: run `npm test`, read the diff in the IDE, and commit with a message that starts `Junie:`. If a prompt needs a second try or a hand edit, write that down in `docs/workflow.md`.

## Rules of the mode
1. **Empty crown.** With no champion, a solo win against any coach crowns that player. Challenge-link rounds, practice rounds (`rewind`) and two-player rounds never touch the crown.
2. **Challenging.** When there is a champion, the title screen shows their name, their five heroes and how many times they have defended, with a **Challenge** button. Normal solo play stays as it is.
3. **How the champion drafts.** At each of its turns the game takes the champion's heroes in the order they were first picked. A hero that is gone is skipped. With none left, it plays the coach's second-best move: `aiPick(red, blue, taken, 1, 1)`.
4. **Win.** The player takes the crown with the five heroes they just drafted, at 0 defences.
5. **Lose.** The champion's defences go up by one.
6. **Quit.** A round that is not finished changes nothing.
7. **Scores.** A champion round does not go on the top-ten board or into the booth counts.
8. **Midnight.** In kiosk mode the crown clears when the board does.
9. **Second screen.** `?board=1` shows the champion, their five heroes and their defences above the top ten, and updates as soon as the crown changes.

Measured before building, over 1,200 simulated games per player: someone picking at random beats the champion 46% of the time, someone reading the cards 53%. A champion lasts about one defence on average.

## Prompt 1: the rules
> Create `src/champion.js` with the pure functions tested in `test/champion.test.js`. Use `HEROES` and `aiPick` from the existing modules. Don't touch the DOM or storage in this file, and don't change existing tests. Make `npm test` pass.

## Prompt 2: playing the champion
> Add a `champion` mode to `src/app.js` using `src/champion.js` and the rules in `docs/champion-brief.md`. Store the champion under `tsd.champion.v1` and read it through `cleanChampion`. Add the champion panel and Challenge button to the title screen in `index.html`. The opponent's name is the champion's name everywhere a coach's name appears. Escape the name wherever it goes into HTML. Show who holds the crown on the result screen.

## Prompt 3: the second screen and kiosk
> Show the champion on the `?board=1` screen and clear the crown at midnight together with the board in kiosk mode. Update the second screen from the `storage` event.

## Prompt 4: polish
> Style the champion panel to match `src/styles.css`, for a phone at 390 px, a laptop and a tall touch screen. Keep visible focus, 44 px touch targets and reduced motion. Announce a new champion through the existing `announce` function. Play a complete champion round in the browser, once winning and once losing, and fix any console error.

## Done means
- `npm test` passes, old tests unchanged.
- A new player can take the crown, be challenged, defend it and lose it, without a page reload.
- Broken or blocked browser storage never stops a round from starting.
- `docs/workflow.md` says what Junie wrote, what was changed by hand, and the test counts before and after.
- The `.junie` folder is committed if Junie made one. Check it for keys and personal paths first.
