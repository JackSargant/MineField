# Last Orders: project overview

A pass-the-phone pub game. Players take turns at one tiny skill challenge, scores stay hidden until everyone's been, then results are revealed from last place up.

**The code:** `index.html`, next to this file. One file, plain HTML, CSS and JavaScript. No build step, no libraries. Live at https://jacksargant.github.io/MineField/ from the `main` branch.

- `sw.js` saves the app on the phone so it works offline. Changes show the second time the app is opened. Add any new file to its list.
- `manifest.webmanifest`, `icons/` and `fonts/` cover the home screen icon, full screen and fonts.

**The old games:** the earlier version (Minefield and 14 others) is in `classic/`, linked from the bottom of the menu. Its 7 seconds timer was the hit and its other rounds didn't work. It still has a build step: in `classic/`, run `npm install` once, then `npm run build` after a change. Ask Jack before deleting it.

## What makes it fun

This comes from playing it with a group on Christmas Eve 2026. Every game must pass all of these:

1. **One sentence to explain.** Anyone can pick it up straight away.
2. **Simple to try, hard to nail.**
3. **Everyone does the same thing**, with scores hidden until the end.
4. **Not embarrassing.** No dares, performing or confessions.
5. **Skill decides it, not luck.** Jack turned down a balloon that popped at a random size. A limit has to be something you can see or judge. Later feedback was the same: games with randomness in them didn't go down well.

A turn should take about ten seconds or less.

## How a night runs

1. **Home:** tap who's playing (or add someone new), then pick Random 5, Random 10, All 21 or a single game.
2. **Pass:** "Pass the phone to Dave", then "I'm ready".
3. **Play:** one attempt.
4. **Locked in:** no score shown. The player can retake the turn if they slipped.
5. **Reveal:** one result at a time, last place first.
6. **Points:** 3, 2 and 1 for the top three. Ties share a rank. The running total appears from the second round.

The starting player moves along by one each round.

## The 21 games

The order matches the `G` array. Scoring is always "smallest error wins".

Six games change their target each round: `seven`, `centre`, `half`, `split`, `thirty` and `angle`. Everyone gets the same target in a round, and it never repeats twice running.

| # | Game | Function | What you do | Error measured |
|---|---|---|---|---|
| 0 | Stop the clock | `seven` | Stop at 3 to 10 seconds with no clock showing | Seconds out |
| 1 | Along the line | `centre` | Tap the middle, a third, a quarter or three quarters along | % of line length |
| 2 | Pour it | `half` | Hold to pour, let go at a half, third, quarter and so on | % out |
| 3 | Perfect circle | `circle` | Draw a circle in one go | 100 minus the score |
| 4 | Count the crowd | `crowd` | Guess how many dots flashed up | % out |
| 5 | Slide the pint | `slide` | Pull back and let go. One practice, then one for real | % of bar left; falling off is last |
| 6 | Straighten up | `level` | Level a wonky picture | Degrees |
| 7 | Same again | `same` | Recreate the size of a beer mat | % out |
| 8 | Where was it? | `where` | Tap where the dot was | % of screen width |
| 9 | Quick draw | `quick` | Tap when it turns orange | Milliseconds; too early is last |
| 10 | Split the bill | `split` | Cut off a half, third or quarter of a wonky pizza | % away from the target |
| 11 | Steady hand | `steady` | Trace a path in six seconds | Average % off the path |
| 12 | Match the beer | `shade` | Recreate a shade of beer | % out |
| 13 | Keep the beat | `beat` | Four beats, then tap six more | Average ms out per beat |
| 14 | Count your taps | `thirty` | 17 to 35 taps in seven seconds | Taps out; faster wins a tie |
| 15 | Stack the glasses | `stack` | Drop a swinging glass on another | % of glass width |
| 16 | What's your angle? | `angle` | Open two lines to 45°, 60°, 90°, 120° or 135° | Degrees |
| 17 | To the brim | `brim` | Pour as high as you dare | % short; spilling is last |
| 18 | Last second | `fuse` | Stop a fuse whose end is hidden | Seconds left; too late is last |
| 19 | Brake late | `brake` | Stop a skidding taxi by a wall | % of road left; crashing is last |
| 20 | Balloon in a box | `balloon` | Blow it up without touching spikes | % short; popping is last |

`brim` is `half(true)`, so the two pouring games share code.

## How the code works

- **`S`** holds all the state as plain JSON. `S.ph` is the screen: `home`, `pass`, `play`, `locked` or `reveal`.
- **`go({...})`** is how you change screen. It cancels whatever is running, updates `S`, saves and redraws.
- **`lock(err, text)`** ends a turn. `err` is the number to rank by, lower is better. `text` is what the reveal shows.
- **`stop`** is the clean-up function. Any game with a timer or animation sets it, so quitting can't leave something running.
- **`canvas(tip, extraHTML)`** sets up the drawing area and returns the context, its size and `at(event)` for finger positions.
- **`loop(fn)`** runs an animation until `fn` returns `true`, and returns a cancel function.
- **Saving:** names and the current night are kept in `localStorage` under `last-orders-v1`. A reload mid-turn goes back to the "Pass the phone" screen.

- **`P`** holds the profiles and every finished round, saved under `last-orders-stats-v1`. `record()` adds a round when the last result is revealed. Nothing else is stored: `tally()` works out every stat from the rounds.

### Stats

- **Ranking** is the share of opponents beaten in an average round, so big groups and missed nights don't skew it. All-time places need ten rounds.
- **A night** runs until 6am. Winning one needs at least three rounds.
- **Bests and records** ignore failed goes, such as a spilled pint. If you add a game where a failed go scores under 1000, add it to `failed()`.
- **Rounds store games by number**, so never reorder or remove games in `G`.
- **Removing or renaming someone** leaves a marker (`out`, `to`) in `P.people`, so an older copy can't undo it. Results are kept, and adding a removed name again brings them back. Use `active()` for the people to show.
- **Backups** are a text file. Loading one merges it, so results from two phones can be combined.
- **Saving online** is `sync()`: it fetches `stats.json` from a private GitHub repo, merges it, then saves if anything is new. It runs after each round, when the app opens and when signal returns. It refuses public repos.
- **The GitHub key** is only in `localStorage` (`last-orders-sync-v1`), on phones that connect. Never put one in the code, as this repo is public. Any page on the same github.io address could read it, so use a key that covers only the stats repo.
- The old games in `classic/` don't count towards stats.

### To vary a game

Give its `G` entry a list of targets in `v`, a title in `t` and instructions in `d` (both take the target). `start()` picks one, `S.v` holds its position in the list, and `target()` returns it inside the game. Put new targets at the end of the list.

### To add a game

1. Add `{n: 'Name', d: 'One-sentence instructions.'}` to the **end** of `G`.
2. Write its function and finish it with `lock(err, text)`.
3. Add that function to the **end** of the list in `play()`.

Don't reorder or remove games without handling old saves, because a saved night stores games by number.

## Rules to keep

- Phone first, portrait, playable with one thumb and by someone a few drinks in.
- Works offline. The only outside request is saving stats to GitHub, if it's connected.
- **Same challenge for everyone in a round.** Details such as the line angle, pizza shape and glass size only change between rounds. Use `rnd()` for them, as it gives every player the same numbers. Keep speeds and hidden limits constant, so people can learn them.
- Two exceptions: Quick draw's wait is different every turn, or you could time it. Where was it? mirrors the dot each turn, so it's equally hard but watching doesn't help.
- Don't show the score before the reveal.
- Artwork must not give an answer away, such as a mark at half way on the glass or a straight line behind the wonky picture. The shared drawing helpers (`cup`, `wood`, `box`, `poly`, `grad`) sit just above `canvas()`.
- Give a free retry for an accidental tap, rather than a terrible score.
- Keep `touch-action: none` on play areas so swipes don't scroll the page.
- British English. Short, dry wording.
- **Look:** deep teal `#0d4c52` and `#08363b`, cream `#fff4de`, orange `#ff7656`, stout `#2a1310`. Alfa Slab One for headings, Figtree for everything else.

## What's been tested

- **Played for real by the group:** the first ten games went down very well, except Slide the pint, which was far too hard.
- **Changed since:** Slide the pint had a longer bar and a softer flick, but Jack still found it weird, as nothing showed what hard or soft meant. It's now a pull-back with a practice shot that leaves marks. No feedback on that yet. The varied targets are new too.
- **Only tested with simulated taps:** games 10 to 20. They run without errors, but their difficulty is a guess.

Difficulty settings live at the top of each game's function, mostly as `rnd(min, max)` ranges.

## Things to know

- The retake button relies on trust. Someone who knows they messed up can have another go.
- A few games give away how you did as you play, such as crashing the taxi. That's fine, as the reaction is part of the fun.
- Keep the beat has sound, but it also flashes, so it works on silent.
- The `window.claude?.hot` lines near the end only matter when it runs as a Claude artifact. They do nothing elsewhere.

## What Jack wants next

_(Jack: fill this in before you hand it over.)_

-

**Claude Code:** read this file and `index.html`, then give a short plan before changing anything. Work in small steps, and try each change at phone size (about 390 × 700) before showing it.
