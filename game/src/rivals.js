// Ember Ridge GP — rival drivers. One job: drive a car like a racer —
// follow the racing line, brake early for corners, and rubber-band to the
// player so the field stays close for a whole race.
import { RUBBER_BAND_METRES, RUBBER_BAND_MAX } from './config.js';
import { sampleAhead, curvatureAhead } from './tracks.js';

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// One driver profile per rival: skill scales top speed, lineOffset picks
// their line through corners. The player autopilot uses skill 0.97.
export function makeDriver(seedIndex) {
  const skills = [0.99, 0.96, 0.93, 0.9, 0.87];
  const offsets = [-0.35, 0.3, -0.15, 0.2, 0.05];
  return {
    skill: skills[seedIndex % skills.length],
    lineOffset: offsets[seedIndex % offsets.length],
  };
}

// Drive `car` on `track`. `player` is the player's car state (for the
// rubber band); pass null and it races flat-out. Returns an input object.
export function driveRival(car, track, player, driver) {
  const speed = Math.hypot(car.vx, car.vy);
  const lookahead = 34 + speed * 0.9;
  const target = sampleAhead(track, car.sampleIndex, lookahead);
  const halfWidth = track.def.width / 2;
  const nx = Math.cos(target.angle + Math.PI / 2);
  const ny = Math.sin(target.angle + Math.PI / 2);
  const tx = target.x + nx * driver.lineOffset * halfWidth * 0.7;
  const ty = target.y + ny * driver.lineOffset * halfWidth * 0.7;
  const wantAngle = Math.atan2(ty - car.y, tx - car.x);
  const steer = Math.max(-1, Math.min(1, angleDiff(wantAngle, car.heading) * 2.4));

  // Corner speed: lateral grip sets how fast a radius can be taken.
  const radius = curvatureAhead(track, car.sampleIndex, 70 + speed * 0.8);
  const latAccel = 46 * car.def.grip;
  const cornerSpeed = Number.isFinite(radius) ? Math.sqrt(latAccel * radius) : car.def.topSpeed;
  let targetSpeed = Math.min(car.def.topSpeed * driver.skill, cornerSpeed);

  // Rubber band: chase the player when behind, ease off when clear ahead.
  if (player && player !== car) {
    const gap = (player.progress - car.progress) * (track.length / track.samples.length);
    if (gap > 20) targetSpeed *= 1 + Math.min(RUBBER_BAND_MAX, (gap / RUBBER_BAND_METRES) * RUBBER_BAND_MAX);
    else if (gap < -20) targetSpeed *= 1 - Math.min(RUBBER_BAND_MAX * 0.8, (-gap / RUBBER_BAND_METRES) * RUBBER_BAND_MAX);
  }

  const throttle = speed < targetSpeed ? 1 : 0;
  const brake = speed > targetSpeed * 1.1 ? 0.9 : 0;
  return { throttle, brake, steer };
}
