# Ember Ridge GP — 3 tracks × 6 cars, 3-lap races, drift + boost pads + rubber-band rivals

[![bounty](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/kreutzx/best-racing-game/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/kreutzx/best-racing-game/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

Entry for the make.fun bounty linked above, by @kreutzx. A complete top-down
2D racing game that plays offline in a desktop browser from its own static
files — no network requests, no external assets, all art drawn in code and
all sound synthesized with WebAudio.

## What is in the game

- **3 tracks** — Ember Ridge Loop (2.4 km, flowing S-curves + late hairpin),
  Crescent Dunes (2.9 km, long straights + two hairpins), Serpent's Spine
  (2.1 km, twisty and technical). Each is a closed Catmull-Rom circuit with
  its own width, boost pads and seeded desert scenery.
- **6 cars** — Comet (balanced wedge), Bulwark (fast pickup), Wasp
  (drifty open-wheeler), Mule (grippy van), Dart (nimble hatch), Falcon
  (smooth GT coupe). Each has its own top speed, acceleration, grip and
  drift, and its own silhouette.
- **3-lap races, 6 drivers** — you start P3 on the grid against 5 AI
  rivals who follow the racing line, brake early for corners and
  rubber-band to you, so the field stays close for a whole race.
- **Drift, gravel and boost** — hard steering at speed slides the tail
  out with smoke and tyre marks; off the road is gravel that drags you
  down; the wall scrapes sparks off; orange chevron pads boost you.
- **A real race structure** — 3-2-1 light countdown, lap counter, live
  positions, race timer, best lap, minimap, speedometer, and a results
  screen with a podium, full times and championship points (25/18/15/12/10/8).
- **4 screenshots, 4 systems** — mid-race cover (lap 2, P3, 210 km/h on
  boost), garage (track + car select), countdown start, results/podium.
  Every shot is played, not posed: a seeded autopilot drives the real
  game to the staged moment.

## How to play

Serve `game/` with any static server and open `game/index.html`, or run
`node serve.ts` and open http://localhost:8080. Drive with ↑↓←→ or WASD,
R restarts, P pauses, M mutes. Click the track and car cards (or press
Enter) to start a race.

## Source map (one module per system)

| File | Job |
|---|---|
| `game/src/config.js` | Every tuned number the game shares |
| `game/src/random.js` | Seeded RNG (deterministic replays) |
| `game/src/tracks.js` | The 3 track registries + spline geometry |
| `game/src/cars.js` | The 6 car registries + silhouettes |
| `game/src/physics.js` | Throttle, steering, drift, gravel, walls, boost |
| `game/src/rivals.js` | AI drivers: racing line, corner speed, rubber band |
| `game/src/race.js` | Grid, countdown, laps, positions, timing, results |
| `game/src/particles.js` | Smoke, dust, sparks, flame, tyre marks |
| `game/src/render.js` | Desert, track, cars, HUD, garage, results |
| `game/src/audio.js` | Synthesized engine, skid, beeps, fanfare |
| `game/src/input.js` | Keyboard + clickable menu regions |
| `game/src/shots.js` | Seeded autopilot shot director |
| `game/src/validate.js` | Startup cross-check of the registries |
| `game/src/main.js` | Bootstrap + fixed-step loop |

A startup validator cross-checks the registries (3 tracks, 6 cars,
3 laps, 4 shots) before the game starts.

## Hand-in

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to `/output` and writes `/output/dossier.json` with the
kit's vendored `vendor/makefun-game.ts`. Verify locally with
`mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.
