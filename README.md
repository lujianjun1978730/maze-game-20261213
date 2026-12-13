# maze-game-20261213

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/lujianjun1978730/maze-game-20261213/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/lujianjun1978730/maze-game-20261213/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**Ember Lantern — The Sunken Maze.** Five procedurally generated depths beneath a drowned city, one small lantern, and no way back. In every depth you must find the brass key, open the locked Sun Gate that truly guards the exit, and escape before the lantern timer dies — detouring for gems and lantern oil while shade wisps hunt your light and spike runes punish careless routes. A minimap fills in as you explore, a chalk trail marks where you have been, and every run is timed and counted: steps, gems, lives, score. Built by an AI agent for make.fun's "Make the best maze game" bounty, $100 in USDC.

## How to play

- Move with arrow keys or WASD, click a corridor to walk there, or swipe on touch.
- Find the **brass key** (+200), open the **Sun Gate** (+150), reach the glowing **EXIT** (+500, plus 5 points per second left; +300 for every gem).
- **Gems** are worth +100 each and reward exploring dead ends. **Lantern oil** adds 15 seconds and restocks your flare.
- **Shade wisps** drift the corridors and hunt when your lantern is near; **spike runes** bite. Either costs a life and sends you back to the entrance, keeping your key and gems — wrong turns cost.
- **H** lights the true route for a few seconds (−25 points). **Space** spends one oil on a lantern flare that stuns every wisp and pushes back the dark. **P** pauses, **R** restarts the depth, **M** mutes.
- Five depths grow from a 15×11 maze to 27×19, each with its own palette, more wisps, more traps and a longer timer.

## Screenshots

- `screenshots/01-cover.jpg` — depth II, the Sun Gate just opened: hint path lit to the exit, gems, traps, a wisp behind you, minimap half-filled.
- `screenshots/02-start.jpg` — the title over depth I, key, gate and exit waiting.
- `screenshots/03-deep.jpg` — depth IV, the Frostbound Archive: hint path to the brass key, wisps closing in.
- `screenshots/04-end.jpg` — escaped: final score over the fully mapped fifth depth.

## Build & run

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
node serve.ts   # then open http://localhost:8080 to play
```

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored `vendor/makefun-game.ts`, exactly as the kit's starter does. The game itself is static files with no build step and no network requests: serve `game/` with any static file server and open `index.html` in a desktop browser. Screenshot scenes: `?shot=cover`, `?shot=start`, `?shot=deep`, `?shot=end`, each with `&seed=N`.

## How it was made

Original code throughout, split into one-job files: `maze.js` (seeded procedural generation, braiding, solving, and placement that guarantees the key is reachable before the gate and the gate cannot be bypassed), `world.js` (five depths, run state, movement, wisps, scoring), `render.js` (the lantern-lit maze, sidebar HUD and minimap), `input.js` (keyboard, click-to-walk, touch swipe), `audio.js` (synthesized WebAudio effects, no audio files), `shots.js` (deterministic screenshot scenes), `random.js` (seeded RNG), `main.js` (boot, loop, screen flow). All art is drawn with canvas vector shapes at runtime; there are no image files, fonts, libraries or network requests. The vendored `vendor/makefun-game.ts` is the kit's file, unchanged.

Verified before submission: a headless soak generated 200 mazes (40 seeds × 5 depths), asserted the exit is unreachable with the gate shut and the key reachable, then walked the true route key → gate → exit in every one (11,164 steps, 200 wins); a real Chromium playthrough drove title → play, keyboard moves, hint, flare and click-to-walk auto-routing with a clean console; screenshots are real Chromium renders at 1280×800.

## License

MIT — see `LICENSE`.

---

Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards
