// Ember Ridge GP — race state machine. One job: the grid, the countdown,
// laps, positions, timing and results. Physics lives in physics.js, the
// drivers in rivals.js; this file only owns the race itself.
import { RACE_LAPS, POINTS_TABLE, COUNTDOWN_SECONDS, STEP } from './config.js';
import { CARS } from './cars.js';
import { createCarState, stepCar, resolveCarCollisions } from './physics.js';
import { makeDriver, driveRival } from './rivals.js';
import { createParticles, updateParticles } from './particles.js';

export const PHASE_MENU = 'menu';
export const PHASE_COUNTDOWN = 'countdown';
export const PHASE_RACING = 'racing';
export const PHASE_FINISHED = 'finished';

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

// Grid: two columns, staggered rows behind the start line.
function gridSlot(track, row, col) {
  const n = track.samples.length;
  const stepLen = track.length / n;
  const back = 30 + row * 44;
  const steps = Math.round(back / stepLen);
  const idx = (((0 - steps) % n) + n) % n;
  const s = track.samples[idx];
  const nx = Math.cos(s.angle + Math.PI / 2);
  const ny = Math.sin(s.angle + Math.PI / 2);
  const side = col === 0 ? -1 : 1;
  return {
    x: s.x + nx * side * 15,
    y: s.y + ny * side * 15,
    heading: s.angle,
    index: idx,
  };
}

export function createRace(track, trackIndex, playerCarIndex, playerDef = null) {
  const cars = [];
  // Player starts P3 (third grid slot) so the opening lap has cars to
  // chase and cars to defend from. Rivals fill the other slots: five of
  // the seven other roster cars, rotated by track so each circuit fields
  // a slightly different grid from the eight-car roster.
  const others = CARS.map((c, i) => i).filter((i) => i !== playerCarIndex);
  const rot = ((trackIndex % others.length) + others.length) % others.length;
  const rivals = others.slice(rot).concat(others.slice(0, rot)).slice(0, 5);
  let rivalCursor = 0;
  for (let slot = 0; slot < 6; slot += 1) {
    const carIdx = slot === 2 ? playerCarIndex : rivals[rivalCursor++];
    const def = slot === 2 && playerDef ? playerDef : CARS[carIdx];
    const row = Math.floor(slot / 2);
    const col = slot % 2;
    const g = gridSlot(track, row, col);
    const car = createCarState(def, g.x, g.y, g.heading);
    car.sampleIndex = g.index;
    car.prevIndex = g.index;
    car.progress = -((30 + row * 44) + col * 0);
    car.isPlayer = slot === 2;
    car.driver = car.isPlayer ? null : makeDriver(slot);
    cars.push(car);
  }
  return {
    track,
    trackIndex,
    playerCarIndex,
    laps: track.def.laps ?? RACE_LAPS,
    cars,
    player: cars.find((c) => c.isPlayer),
    phase: PHASE_COUNTDOWN,
    countdownT: COUNTDOWN_SECONDS,
    raceTime: 0,
    particles: createParticles(),
    results: null,
    positions: cars.map((c) => c),
  };
}

// Keep a car's progress honest: the nearest-sample search can jump across
// a hairpin chord, so clamp the index step to what a car can really drive.
function advanceProgress(car, track, raceLaps) {
  const n = track.samples.length;
  let d = car.sampleIndex - car.prevIndex;
  d = ((d % n) + n) % n;
  if (d > n / 2) d -= n;
  d = clamp(d, -6, 6);
  car.sampleIndex = (((car.prevIndex + d) % n) + n) % n;
  car.prevIndex = car.sampleIndex;
  car.progress += d * (track.length / n);
  const lapStart = (car.lap - 1) * track.length;
  const lapFrac = (car.progress - lapStart) / track.length;
  if (lapFrac > 0.5) car.midPassed = true;
  if (car.progress >= car.lap * track.length && car.midPassed) {
    const lapTime = car.raceTime - car.lapStart;
    car.lapTimes.push(lapTime);
    car.lastLap = lapTime;
    if (car.bestLap === null || lapTime < car.bestLap) car.bestLap = lapTime;
    car.lap += 1;
    car.lapStart = car.raceTime;
    car.midPassed = false;
    if (car.lap > raceLaps) {
      car.finished = true;
      car.finishTime = car.raceTime;
    }
  }
}

function rankCars(cars) {
  return [...cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
}

export function updateRace(race, dt, playerInput) {
  if (race.phase === PHASE_COUNTDOWN) {
    race.countdownT -= dt;
    if (race.countdownT <= 0) {
      race.phase = PHASE_RACING;
      race.countdownT = 0;
    }
    return;
  }
  if (race.phase !== PHASE_RACING) return;
  race.raceTime += dt;
  for (const car of race.cars) {
    car.raceTime = race.raceTime;
    if (car.finished) continue;
    const input = car.isPlayer ? playerInput : driveRival(car, race.track, race.player, car.driver);
    stepCar(car, input, race.track, dt, race.particles);
    advanceProgress(car, race.track, race.laps);
  }
  resolveCarCollisions(race.cars);
  updateParticles(race.particles, dt);
  race.positions = rankCars(race.cars);
  if (race.cars.every((c) => c.finished)) {
    race.phase = PHASE_FINISHED;
    race.results = race.positions.map((car, i) => ({
      car,
      place: i + 1,
      points: POINTS_TABLE[i] ?? 0,
      totalTime: car.finishTime,
      bestLap: car.bestLap,
    }));
  }
}

// Player input from keys: arrows/WASD. Returns { throttle, brake, steer }.
export function playerInputFromKeys(keys) {
  const up = keys.ArrowUp || keys.KeyW;
  const down = keys.ArrowDown || keys.KeyS;
  const left = keys.ArrowLeft || keys.KeyA;
  const right = keys.ArrowRight || keys.KeyD;
  return {
    throttle: up ? 1 : 0,
    brake: down ? 1 : 0,
    steer: (left ? -1 : 0) + (right ? 1 : 0),
  };
}
