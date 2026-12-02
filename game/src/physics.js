// Ember Ridge GP — car physics. One job: move one car a step — throttle,
// braking, steering, drift, gravel, wall scrape, boost pads — and keep
// cars from driving through each other.
import {
  BOOST_ACCEL, BOOST_TOP_MULT, BOOST_SECONDS, DRIFT_MIN_SPEED, DRIFT_GRIP,
  GRAVEL_DRAG, RUNOFF, WALL_SCRAPE_LOSS, DRIFT_SMOKE_EVERY,
} from './config.js';
import { nearestSample, onBoostPad } from './tracks.js';
import { CAR_SHAPES } from './cars.js';
import { spawnSmoke, spawnDust, spawnSparks, spawnFlame, addTyreMark } from './particles.js';

export function createCarState(def, x, y, heading) {
  return {
    def,
    x, y, heading,
    vx: 0, vy: 0,
    speed: 0,
    sampleIndex: 0,
    progress: 0,
    lap: 1,
    offTrack: false,
    boosting: false,
    boostTimer: 0,
    drifting: false,
    smokeTimer: 0,
    rearX: x, rearY: y,
    lapTimes: [],
    lapStart: 0,
    lastLap: null,
    bestLap: null,
    finished: false,
    finishTime: null,
    midPassed: false,
  };
}

function speedOf(car) {
  return Math.hypot(car.vx, car.vy);
}

// One fixed step. `input` is { throttle 0..1, brake 0..1, steer -1..1 }.
export function stepCar(car, input, track, dt, particles) {
  const def = car.def;
  const fx = Math.cos(car.heading);
  const fy = Math.sin(car.heading);
  const forwardSpeed = car.vx * fx + car.vy * fy;
  const top = def.topSpeed * (car.boostTimer > 0 ? BOOST_TOP_MULT : 1);

  // Throttle, brake and drag along the forward axis.
  let accel = input.throttle * def.accel;
  if (car.boostTimer > 0) accel += BOOST_ACCEL;
  if (input.brake > 0) accel -= 52 * input.brake;
  accel -= forwardSpeed * 0.12 + Math.abs(forwardSpeed) * forwardSpeed * 0.004;
  let newForward = forwardSpeed + accel * dt;
  if (newForward < 0) newForward = Math.max(newForward, -8);
  if (newForward > top) newForward = top;

  // Steering: sharper at low speed, tapering as speed rises. Hard steering
  // at speed is a drift: the nose turns further and the tail steps out.
  const speedRatio = Math.min(1, Math.abs(newForward) / 14);
  const steering = input.steer * (2.7 - 1.35 * Math.min(1, Math.abs(newForward) / def.topSpeed));
  car.drifting = Math.abs(input.steer) > 0.7 && Math.abs(newForward) > DRIFT_MIN_SPEED;
  const turn = steering * speedRatio * dt * (car.drifting ? 1.35 : 1);
  car.heading += turn * (newForward >= 0 ? 1 : -1);

  // Rebuild velocity: forward component from the new speed, lateral
  // component bled off by grip (slowly while drifting — that is the slide).
  const nx = Math.cos(car.heading);
  const ny = Math.sin(car.heading);
  const latX = car.vx - forwardSpeed * fx;
  const latY = car.vy - forwardSpeed * fy;
  const gripRate = car.drifting ? DRIFT_GRIP * 2.4 : def.grip * 7.5;
  const latKeep = Math.max(0, 1 - gripRate * dt);
  car.vx = newForward * nx + latX * latKeep;
  car.vy = newForward * ny + latY * latKeep;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = speedOf(car);

  // Where is the car relative to the road?
  const near = nearestSample(track, car.x, car.y, car.sampleIndex);
  const halfWidth = track.def.width / 2;
  car.sampleIndex = near.index;
  car.offTrack = near.dist > halfWidth;
  if (car.offTrack) {
    if (near.dist > halfWidth + RUNOFF) {
      // Wall scrape: shove back inside the runoff and bleed speed.
      const s = near.sample;
      const dx = car.x - s.x;
      const dy = car.y - s.y;
      const d = Math.hypot(dx, dy) || 1;
      const push = (halfWidth + RUNOFF - 2 - near.dist);
      car.x += (dx / d) * push;
      car.y += (dy / d) * push;
      car.vx *= (1 - WALL_SCRAPE_LOSS);
      car.vy *= (1 - WALL_SCRAPE_LOSS);
      spawnSparks(particles, car.x, car.y);
    } else {
      // Gravel: heavy drag, capped speed, kicked-up dust.
      car.vx *= (1 - GRAVEL_DRAG * dt);
      car.vy *= (1 - GRAVEL_DRAG * dt);
      if (car.speed > 12 && Math.random() < 0.6) spawnDust(particles, car.x, car.y);
    }
  }

  // Boost pads on the racing line.
  if (!car.offTrack && onBoostPad(track, car.sampleIndex)) car.boostTimer = BOOST_SECONDS;
  if (car.boostTimer > 0) {
    car.boostTimer -= dt;
    car.boosting = true;
    spawnFlame(particles, car.x - nx * 16, car.y - ny * 16);
  } else {
    car.boosting = false;
  }

  // Drift smoke and tyre marks from the rear wheels.
  if (car.drifting) {
    car.smokeTimer -= dt;
    if (car.smokeTimer <= 0) {
      car.smokeTimer = DRIFT_SMOKE_EVERY;
      spawnSmoke(particles, car.x - nx * 12, car.y - ny * 12, true);
      addTyreMark(particles, car.rearX, car.rearY, car.x - nx * 12, car.y - ny * 12);
    }
  }
  car.rearX = car.x - nx * 12;
  car.rearY = car.y - ny * 12;
}

// Push overlapping cars apart and trade a little speed along the impact.
export function resolveCarCollisions(cars) {
  for (let i = 0; i < cars.length; i += 1) {
    for (let j = i + 1; j < cars.length; j += 1) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const ra = CAR_SHAPES[a.def.shape].halfLen * 0.85;
      const rb = CAR_SHAPES[b.def.shape].halfLen * 0.85;
      if (d > 0.01 && d < ra + rb) {
        const push = (ra + rb - d) / 2;
        const ux = dx / d;
        const uy = dy / d;
        a.x -= ux * push; a.y -= uy * push;
        b.x += ux * push; b.y += uy * push;
        const swap = 0.25 * ((b.vx - a.vx) * ux + (b.vy - a.vy) * uy);
        a.vx += swap * ux; a.vy += swap * uy;
        b.vx -= swap * ux; b.vy -= swap * uy;
      }
    }
  }
}
