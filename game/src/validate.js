// Ember Ridge GP — startup validator. One job: cross-check the content
// registries against each other before the game starts (rule 54), so a
// typo in a track or a car can never ship silently.
import { TRACKS } from './tracks.js';
import { CARS } from './cars.js';
import { SHOT_NAMES } from './shots.js';
import { RACE_LAPS, CHAMPIONSHIP_TRACK_IDS } from './config.js';

export function validateRegistries() {
  const issues = [];
  if (TRACKS.length !== 6) issues.push(`expected 6 tracks, found ${TRACKS.length}`);
  if (CARS.length !== 8) issues.push(`expected 8 cars, found ${CARS.length}`);
  if (RACE_LAPS !== 3) issues.push(`expected 3 default laps, found ${RACE_LAPS}`);
  const trackIds = new Set();
  const themes = new Set(['desert', 'canyon', 'night']);
  for (const t of TRACKS) {
    if (trackIds.has(t.id)) issues.push(`duplicate track id ${t.id}`);
    trackIds.add(t.id);
    if (!t.name) issues.push(`track ${t.id} has no name`);
    if (!Array.isArray(t.points) || t.points.length < 8) issues.push(`track ${t.id} needs at least 8 control points`);
    if (!(t.width >= 60 && t.width <= 140)) issues.push(`track ${t.id} width ${t.width} outside 60..140`);
    if (!(t.laps >= 2 && t.laps <= 5)) issues.push(`track ${t.id} laps ${t.laps} outside 2..5`);
    if (!themes.has(t.theme)) issues.push(`track ${t.id} has unknown theme ${t.theme}`);
    for (const [a, b] of t.boostPads) {
      if (!(a >= 0 && b > a && b <= 1)) issues.push(`track ${t.id} has a bad boost pad [${a}, ${b}]`);
    }
  }
  for (const id of CHAMPIONSHIP_TRACK_IDS) {
    if (!trackIds.has(id)) issues.push(`championship round ${id} is not a track`);
  }
  const carIds = new Set();
  const shapes = new Set(['wedge', 'truck', 'openwheel', 'van', 'hatch', 'gt', 'roadster', 'buggy']);
  for (const c of CARS) {
    if (carIds.has(c.id)) issues.push(`duplicate car id ${c.id}`);
    carIds.add(c.id);
    if (!shapes.has(c.shape)) issues.push(`car ${c.id} has unknown shape ${c.shape}`);
    if (!(c.topSpeed >= 40 && c.topSpeed <= 70)) issues.push(`car ${c.id} topSpeed ${c.topSpeed} outside 40..70`);
    if (!(c.accel >= 15 && c.accel <= 45)) issues.push(`car ${c.id} accel ${c.accel} outside 15..45`);
    if (!(c.grip >= 0.5 && c.grip <= 1.1)) issues.push(`car ${c.id} grip ${c.grip} outside 0.5..1.1`);
    if (!c.body || !c.accent || !c.blurb) issues.push(`car ${c.id} is missing a colour or blurb`);
  }
  if (SHOT_NAMES.length !== 4) issues.push(`expected 4 shots, found ${SHOT_NAMES.length}`);
  return issues;
}
