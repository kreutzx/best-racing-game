// Ember Ridge GP — championship tour. One job: carry points, credits and
// upgrades across a fixed tour of rounds. A round is an ordinary race; when
// it finishes, its points land in the standings, its credits land in the
// player's wallet, and the garage opens until the next round starts.
import { CHAMPIONSHIP_TRACK_IDS, UPGRADE_COSTS, UPGRADE_GAINS, UPGRADE_MAX_LEVEL } from './config.js';
import { TRACKS } from './tracks.js';
import { CARS } from './cars.js';

export function createChampionship() {
  return {
    round: 0, // index into CHAMPIONSHIP_TRACK_IDS
    done: false,
    champion: null,
    credits: 0,
    upgrades: { engine: 0, tyres: 0, turbo: 0 },
    // Cumulative points per car id, in roster order.
    points: Object.fromEntries(CARS.map((c) => [c.id, 0])),
    roundsPlayed: 0,
  };
}

export function championshipTrackIndex(champ) {
  const id = CHAMPIONSHIP_TRACK_IDS[champ.round];
  return TRACKS.findIndex((t) => t.id === id);
}

export function championshipRoundCount() {
  return CHAMPIONSHIP_TRACK_IDS.length;
}

// Fold one finished race's results into the standings. Credits mirror the
// player's points, so a win funds roughly one upgrade step.
export function applyResults(champ, results) {
  for (const r of results) {
    champ.points[r.car.def.id] = (champ.points[r.car.def.id] ?? 0) + r.points;
    if (r.car.isPlayer) champ.credits += r.points;
  }
  champ.roundsPlayed += 1;
  if (champ.round >= CHAMPIONSHIP_TRACK_IDS.length - 1) {
    champ.done = true;
    champ.champion = standings(champ)[0]?.id ?? null;
  } else {
    champ.round += 1;
  }
  return champ;
}

// Standings as [{ id, name, points }], best first; ties keep roster order.
export function standings(champ) {
  return CARS
    .map((c, i) => ({ id: c.id, name: c.name, points: champ.points[c.id] ?? 0, order: i }))
    .sort((a, b) => (b.points - a.points) || (a.order - b.order));
}

export function upgradeCost(champ, kind) {
  const level = champ.upgrades[kind] ?? 0;
  if (level >= UPGRADE_MAX_LEVEL) return null;
  return UPGRADE_COSTS[level];
}

export function buyUpgrade(champ, kind) {
  const cost = upgradeCost(champ, kind);
  if (cost === null || champ.credits < cost) return false;
  champ.credits -= cost;
  champ.upgrades[kind] += 1;
  return true;
}

// The player's effective car definition with upgrades folded in. Returns a
// fresh object so the shared roster entry is never mutated.
export function upgradedDef(baseDef, champ) {
  if (!champ) return baseDef;
  const u = champ.upgrades;
  return {
    ...baseDef,
    topSpeed: baseDef.topSpeed + u.engine * UPGRADE_GAINS.engine,
    grip: Math.min(1.1, baseDef.grip + u.tyres * UPGRADE_GAINS.tyres),
    accel: baseDef.accel + u.turbo * UPGRADE_GAINS.turbo,
  };
}
