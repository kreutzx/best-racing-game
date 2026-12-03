// Ember Ridge GP — track registry and geometry. One job: the three circuits
// (their shape, width, boost pads, scenery) and every query the physics,
// AI and renderer ask about them.
import { mulberry32, range } from './random.js';

// Control points are a closed loop in world metres. Each track has a shape
// you can remember: a flowing ridge loop, a crescent with two hairpins, and
// a serpentine spine.
export const TRACKS = [
  {
    id: 'ember-ridge',
    name: 'Ember Ridge Loop',
    tagline: 'Flowing S-curves, one late hairpin',
    lengthKm: '2.4 km',
    width: 96,
    difficulty: 2,
    laps: 3,
    theme: 'desert',
    points: [
      [0, -420], [300, -380], [520, -220], [560, 0], [420, 180], [480, 380],
      [220, 460], [-80, 380], [-260, 420], [-480, 300], [-520, 60],
      [-380, -180], [-240, -360],
    ],
    boostPads: [[0.12, 0.16], [0.55, 0.59]],
    seed: 11,
  },
  {
    id: 'crescent-dunes',
    name: 'Crescent Dunes',
    tagline: 'Long straights, two brutal hairpins',
    lengthKm: '2.9 km',
    width: 104,
    difficulty: 3,
    laps: 3,
    theme: 'desert',
    points: [
      [0, -500], [420, -480], [620, -300], [600, -40], [420, 120],
      [480, 380], [200, 520], [-240, 520], [-520, 360], [-560, 80],
      [-420, -160], [-420, -380], [-160, -520],
    ],
    boostPads: [[0.08, 0.13], [0.5, 0.55]],
    seed: 23,
  },
  {
    id: 'serpents-spine',
    name: "Serpent's Spine",
    tagline: 'Twisty and technical, grip wins',
    lengthKm: '2.1 km',
    width: 84,
    difficulty: 4,
    laps: 3,
    theme: 'canyon',
    points: [
      [0, -420], [260, -420], [420, -260], [300, -80], [460, 80],
      [300, 240], [420, 400], [120, 460], [-120, 380], [-300, 460],
      [-480, 300], [-340, 120], [-480, -80], [-300, -260], [-120, -380],
    ],
    boostPads: [[0.3, 0.33]],
    seed: 37,
  },
  {
    id: 'mirage-mile',
    name: 'Mirage Mile',
    tagline: 'Flat-out speed bowl, four laps',
    lengthKm: '3.4 km',
    width: 118,
    difficulty: 1,
    laps: 4,
    theme: 'desert',
    points: [
      [0, -560], [380, -540], [640, -360], [680, 0], [620, 340],
      [360, 540], [0, 580], [-360, 540], [-620, 340], [-680, 0],
      [-620, -340], [-360, -540],
    ],
    boostPads: [[0.06, 0.11], [0.31, 0.36], [0.56, 0.61], [0.81, 0.86]],
    seed: 41,
  },
  {
    id: 'canyon-rush',
    name: 'Canyon Rush',
    tagline: 'Narrow gorge sprint, walls everywhere',
    lengthKm: '1.8 km',
    width: 68,
    difficulty: 5,
    laps: 3,
    theme: 'canyon',
    points: [
      [0, -380], [180, -300], [120, -120], [300, 0], [180, 160],
      [320, 320], [80, 420], [-160, 340], [-320, 420], [-420, 220],
      [-280, 60], [-420, -120], [-260, -300], [-80, -420],
    ],
    boostPads: [[0.45, 0.48]],
    seed: 53,
  },
  {
    id: 'harbor-lights',
    name: 'Harbor Lights',
    tagline: 'Night race under the harbour lamps',
    lengthKm: '2.6 km',
    width: 92,
    difficulty: 3,
    laps: 3,
    theme: 'night',
    points: [
      [0, -460], [340, -420], [540, -240], [500, 60], [560, 300],
      [300, 460], [-40, 400], [-200, 500], [-460, 380], [-540, 120],
      [-420, -140], [-460, -360], [-180, -480],
    ],
    boostPads: [[0.18, 0.22], [0.68, 0.72]],
    seed: 67,
  },
];

// Closed Catmull-Rom through the control points, sampled about every 4 m.
function sampleSpline(points, stepMetres) {
  const n = points.length;
  const samples = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    const segLen = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const steps = Math.max(2, Math.round(segLen / stepMetres));
    for (let s = 0; s < steps; s += 1) {
      const t = s / steps;
      const t2 = t * t;
      const t3 = t2 * t;
      const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t
        + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2
        + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t
        + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2
        + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      samples.push({ x, y });
    }
  }
  // Heading and cumulative distance per sample.
  for (let i = 0; i < samples.length; i += 1) {
    const a = samples[i];
    const b = samples[(i + 1) % samples.length];
    a.angle = Math.atan2(b.y - a.y, b.x - a.x);
  }
  let dist = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const a = samples[i];
    const b = samples[(i + 1) % samples.length];
    a.dist = dist;
    dist += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return { samples, length: dist };
}

// Scenery seeded off the track: cacti, rocks and tents, never on the road.
function scatterDecor(track, rng) {
  const decor = [];
  const kinds = track.def.theme === 'night'
    ? ['lamp', 'rock', 'lamp', 'tent', 'rock']
    : track.def.theme === 'canyon'
      ? ['rock', 'rock', 'cactus', 'rock', 'tent']
      : ['cactus', 'rock', 'tent', 'cactus', 'rock'];
  for (let i = 0; i < 90; i += 1) {
    const s = track.samples[Math.floor(rng() * track.samples.length)];
    const side = rng() < 0.5 ? -1 : 1;
    const off = track.def.width / 2 + range(rng, 45, 170);
    const nx = Math.cos(s.angle + Math.PI / 2) * side * off;
    const ny = Math.sin(s.angle + Math.PI / 2) * side * off;
    decor.push({
      kind: kinds[Math.floor(rng() * kinds.length)],
      x: s.x + nx, y: s.y + ny, size: range(rng, 8, 22), rot: rng() * Math.PI * 2,
    });
  }
  return decor;
}

export function buildTrack(def) {
  const { samples, length } = sampleSpline(def.points, 4);
  const track = { def, samples, length, count: samples.length };
  const rng = mulberry32(def.seed * 7919 + 13);
  track.decor = scatterDecor(track, rng);
  return track;
}

export function buildAllTracks() {
  return TRACKS.map(buildTrack);
}

// Nearest centreline sample to (x, y), searching a window around the hint
// index (cars move a few samples per step, so the window is always enough).
export function nearestSample(track, x, y, hint) {
  const n = track.samples.length;
  let best = hint % n;
  let bestD = Infinity;
  for (let d = -60; d <= 60; d += 1) {
    const i = (((hint + d) % n) + n) % n;
    const s = track.samples[i];
    const dd = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
    if (dd < bestD) { bestD = dd; best = i; }
  }
  return { index: best, dist: Math.sqrt(bestD), sample: track.samples[best] };
}

// Sample `metres` ahead of index along the loop.
export function sampleAhead(track, index, metres) {
  const n = track.samples.length;
  const stepLen = track.length / n;
  const steps = Math.round(metres / stepLen);
  return track.samples[(((index + steps) % n) + n) % n];
}

// Sharpest turn in the next `metres` of road, as a radius in metres
// (Infinity on a straight). The AI brakes for small radii.
export function curvatureAhead(track, index, metres) {
  const n = track.samples.length;
  const stepLen = track.length / n;
  const steps = Math.max(4, Math.round(metres / stepLen));
  let minRadius = Infinity;
  for (let k = 2; k < steps; k += 1) {
    const a = track.samples[(((index + k - 2) % n) + n) % n];
    const b = track.samples[(((index + k) % n) + n) % n];
    const c = track.samples[(((index + k + 2) % n) + n) % n];
    const turn = Math.abs(((b.angle - a.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI)
      + Math.abs(((c.angle - b.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    const seg = Math.hypot(b.x - a.x, b.y - a.y) + Math.hypot(c.x - b.x, c.y - b.y);
    if (turn > 0.02) {
      const radius = seg / Math.max(turn, 0.02);
      if (radius < minRadius) minRadius = radius;
    }
  }
  return minRadius;
}

// Progress fraction (0..1) of sample index, and whether it sits on a boost pad.
export function progressOf(track, index) {
  return ((index % track.samples.length) + track.samples.length) % track.samples.length / track.samples.length;
}

export function onBoostPad(track, index) {
  const p = progressOf(track, index);
  return track.def.boostPads.some(([a, b]) => p >= a && p <= b);
}
