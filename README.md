# Ember Ridge GP — 6 tracks × 8 cars, championship tour, night racing, drift + boost + records

[![bounty](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/kreutzx/best-racing-game/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/kreutzx/best-racing-game/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

Entry for the make.fun bounty linked above, by @kreutzx. A complete top-down
2D racing game that plays offline in a desktop browser from its own static
files — no network requests, no external assets, all art drawn in code and
all sound synthesized with WebAudio.

**v2 (this build)** doubles the content of the first entry and adds a career
structure: 3 → **6 tracks**, 6 → **8 cars**, a **4-round championship tour**
with standings, credits and a **garage upgrade shop**, a **night circuit**
with lamps and headlights, **persistent track records**, per-track lap
counts, and live **gap timing** in the position tower.

## What is in the game

- **6 tracks** — each a closed Catmull-Rom circuit with its own width,
  lap count, boost pads, theme and seeded scenery:
  - *Ember Ridge Loop* (2.4 km, 3 laps) — flowing S-curves + late hairpin.
  - *Crescent Dunes* (2.9 km, 3 laps) — long straights + two hairpins.
  - *Serpent's Spine* (2.1 km, 3 laps) — twisty, technical, red-rock canyon.
  - *Mirage Mile* (3.4 km, **4 laps**) — flat-out speed bowl, 4 boost pads.
  - *Canyon Rush* (1.8 km, 3 laps) — narrow gorge sprint, walls everywhere.
  - *Harbor Lights* (2.6 km, 3 laps) — **night race**: lamp pools,
    headlight glows, darkened world.
- **8 cars** — Comet (balanced wedge), Bulwark (fast pickup), Wasp (drifty
  open-wheeler), Mule (grippy van), Dart (nimble hatch), Falcon (smooth GT
  coupe), **Viper** (tail-happy open roadster) and **Scarab** (dune buggy
  with a roll cage). Each has its own top speed, acceleration, grip and
  drift, and its own drawn silhouette. Races field 6 of the 8; the rival
  line-up rotates by track.
- **Championship mode** — a 4-round tour (Ember Ridge → Mirage Mile →
  Canyon Rush → Harbor Lights). Points (25/18/15/12/10/8) accumulate in a
  live standings table; your points also land as **credits** you spend in
  the garage between rounds on **Engine / Tyres / Turbo upgrades** (3
  levels each, 15/25/40 credits) that genuinely raise your car's top
  speed, grip and acceleration for the rest of the tour. The tour ends
  with a champion ceremony on the final results screen.
- **Track records** — the fastest lap ever set on each circuit (any car,
  any mode) is kept in localStorage, shown on the track card and in the
  race HUD, and beating one flashes a ★ NEW TRACK RECORD banner on the
  results screen.
- **3–4 lap races, 6 drivers** — you start P3 on the grid against 5 AI
  rivals who follow the racing line, brake early for corners and
  rubber-band to you, so the field stays close for a whole race. The
  position tower now shows every rival's **live gap to you in seconds**.
- **Drift, gravel and boost** — hard steering at speed slides the tail
  out with smoke and tyre marks; off the road is gravel that drags you
  down; the wall scrapes sparks off; orange chevron pads boost you.
- **A real race structure** — 3-2-1 light countdown, lap counter, live
  positions + gaps, race timer, best lap, track record, minimap,
  speedometer, and a results screen with a podium, full times and
  championship points.
- **4 screenshots, 4 systems** — night-race cover (Harbor Lights, lap 2,
  P2, 195 km/h in the pack under the lamps), garage (championship mode,
  all 6 tracks + 8 cars), countdown start on Canyon Rush, and a full
  4-lap Mirage Mile results/podium. Every shot is played, not posed: a
  seeded autopilot drives the real game to the staged moment.

## How to play

Serve `game/` with any static server and open `game/index.html`, or run
`node serve.ts` and open http://localhost:8080. Pick a mode (Quick Race or
Championship), a track and a car, then drive with ↑↓←→ or WASD. R
restarts, P pauses, M mutes, Esc returns to the garage.

## Source map (one module per system)

| File | Job |
|---|---|
| `game/src/config.js` | Every tuned number the game shares |
| `game/src/random.js` | Seeded RNG (deterministic replays) |
| `game/src/tracks.js` | The 6 track registries + spline geometry |
| `game/src/cars.js` | The 8 car registries + silhouettes |
| `game/src/physics.js` | Throttle, steering, drift, gravel, walls, boost |
| `game/src/rivals.js` | AI drivers: racing line, corner speed, rubber band |
| `game/src/race.js` | Grid, countdown, laps, positions, timing, results |
| `game/src/championship.js` | Tour standings, credits, garage upgrades |
| `game/src/records.js` | Persistent per-track lap records |
| `game/src/particles.js` | Smoke, dust, sparks, flame, tyre marks |
| `game/src/render.js` | World, themes, cars, HUD, garage, results |
| `game/src/audio.js` | Synthesized engine, skid, beeps, fanfare |
| `game/src/input.js` | Keyboard + clickable menu regions |
| `game/src/shots.js` | Seeded autopilot shot director |
| `game/src/validate.js` | Startup cross-check of the registries |
| `game/src/main.js` | Bootstrap + fixed-step loop |

A startup validator cross-checks the registries (6 tracks, 8 cars,
per-track laps, championship rounds, 4 shots) before the game starts.

## Hand-in

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to `/output` and writes `/output/dossier.json` with the
kit's vendored `vendor/makefun-game.ts`. Verify locally with
`mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.
