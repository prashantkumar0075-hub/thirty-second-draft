# Hero Draft Arena: 30-Second AI Showdown

A booth game about the part of esports that nobody can see from the crowd: the draft. Five picks, six seconds each, against a coach that counter-picks you live. Win and you hold the crown on that screen, until the next player beats your five heroes. Lose and the coach shows the one pick that would have helped you most, and lets you play it.

**Play it:** https://prashantkumar0075-hub.github.io/thirty-second-draft/

![The draft screen, with links and counters printed on the cards](docs/draft.png)

Built for Cloud9 × JetBrains: Sky's the Limit, Category 3, Event Mini Game.

## A round, start to finish
1. **Tag in.** Type a name and press Draft now. No account, no download.
2. **Draft.** You and the coach take turns in the snake order pro drafts use. Each open card says who it links with, who it beats and who it is weak to, given the board right now. If your six seconds run out, the strongest open hero is locked in.
3. **Watch it play out.** Three phases on one stage. Every line drawn is a link or counter the rules scored for your draft, and heroes fall in the phase their side lost.
4. **Rewind one pick.** The game swaps every other hero that was open at each of your five turns, lets the coach answer again, and compares the finished drafts. It shows the best swap with the odds before and after. One press takes you back to that turn.
5. **Hold the crown.** The first player to beat a coach becomes the champion on that screen. The next player can challenge them, and the game drafts the champion's own five heroes, in the order they picked them. Win and the crown is yours. Lose and the champion has one more defence.
6. **Go again.** Beat the Scrim Coach and the Playoff Coach steps up, then the Finals Coach.
7. **Take it home.** The QR code holds your five picks, your score and the same dice, so a friend can try to beat that exact game on a phone.

## Why it works at a booth
- About a minute a round. The crown gives people a name to beat, so they queue again and bring a friend.
- Two people can share one screen with **Two players, one screen**.
- Plays on a tall touch screen, a laptop or a phone. Keys 1 to 9, 0, - and = pick the twelve heroes.
- Runs from a folder with no internet. Only the QR code points to the public page.
- A second monitor shows who holds the crown, with their five heroes, and the day's top 10, rounds played, how many beat the coach, and the most drafted hero.

## Is it fair?
Two kinds of player were simulated for 1,500 games against each coach. `npm test` repeats this.

| Win rate | Scrim Coach | Playoff Coach | Finals Coach |
|---|---|---|---|
| Picks at random | 53% | 40% | 30% |
| Reads the cards | 66% | 51% | 45% |

Against the same 300 champions, a player picking at random wins 46% of challenges and one who reads the cards wins 53%. A champion usually lasts one or two defences, so the crown keeps moving.

An earlier version of this page said a random player won about a third of the time. That number was wrong. The dice were seeded badly in the test, which handed the player the opening phase, and the true rate was closer to one in ten. The dice are fixed, a test now checks them, and the coaches were retuned.

## Booth setup
- **Game screen:** `/?kiosk=1`. Goes back to the title after 45 seconds idle, shows each hero in turn while it waits, clears the name field between players and resets the board and the crown at local midnight.
- **Second monitor:** `/?board=1` in another window on the same machine. It updates as soon as a round ends, through local storage. Scores and counts are stored in this browser, not an official contest leaderboard. Only kiosk mode resets the device board daily.
- **What is stored:** the champion's tag and five heroes, the day's top 10 tags and scores, and counts of rounds, wins and picks, in that browser only. Nothing is sent anywhere.

## The rules
Twelve original heroes in five roles, each with ratings for early, late, engage, peel and damage, and two tags. Eight pairs of tags link and eight counter. A phase is won by a weighted roll on the gap between the two drafts, and the same seed always gives the same game. All names, kits, portraits and sounds were made for this game; the portraits are drawn in code in `src/art.js`.

For each open hero the coach works out its share of the three phases, then takes away half of the best single reply you could make. The Finals Coach plays its best or second-best move. The others may go further down the list, so there are gaps to find.

## Run it
```
python3 -m http.server 8080
```
Then open http://localhost:8080. No build step and no dependencies.

## Test it
```
npm test
```
56 tests cover the roster, the crown, blocked storage, draft order, coach moves, dice, balance, card hints, Rewind, challenge links, the battle scene's fallen heroes, kiosk timing, the board, keys and announcements.

## Built with JetBrains
The project was set up, opened and reviewed in **WebStorm 2026.3.2**, using its JavaScript tooling, the built-in test runner for `node --test`, Git integration and the diff viewer. The 28 December update was written outside the IDE. **Beat the champion, added on 1 January 2027, was written by JetBrains Junie** inside WebStorm from the four prompts in [`docs/champion-brief.md`](docs/champion-brief.md): the rules, the champion round, the second screen, the daily reset and nine tests. Claude Code wrote the brief and its ten acceptance tests first. The earlier build-pass features were written by an AI coding agent (Claude Code) working in the same project, following the task list in `docs/junie-tasks.md`. See [`docs/workflow.md`](docs/workflow.md) for what each task produced and the before/after test counts. The 30 December test and copy corrections were made with ChatGPT Dot outside the IDE; they are QA evidence, not evidence of JetBrains-assisted development.

## Licences
Code: MIT, see `LICENSE`. Fonts: Bungee and Figtree under the SIL Open Font License, in `assets/fonts`. QR codes: `vendor/qrcode.mjs` by Kazuhiko Arase, MIT.
