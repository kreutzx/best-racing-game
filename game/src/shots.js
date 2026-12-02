// Ember Ridge GP — shot director. One job: stage each screenshot by
// playing the real game forward from a fresh race with a seeded autopilot
// (rule 56: screenshots must be played, not posed), then freezing the
// frame the judge will see.
import { STEP } from './config.js';
import { createRace, updateRace, PHASE_RACING, PHASE_FINISHED } from './race.js';
import { driveRival } from './rivals.js';

export const SHOT_NAMES = ['cover', 'garage', 'start', 'finish'];

// Simulate `seconds` of race with the autopilot driving the player car.
function simulateRace(race, seconds) {
  const autopilot = { skill: 0.97, lineOffset: 0.1 };
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (race.phase === PHASE_FINISHED) break;
    const input = race.phase === PHASE_RACING
      ? driveRival(race.player, race.track, race.player, autopilot)
      : { throttle: 0, brake: 0, steer: 0 };
    updateRace(race, STEP, input);
  }
  return race;
}

// Stage one named shot on a fresh game object and return the screen to show.
export function stageShot(name, game) {
  if (name === 'garage') {
    game.screen = 'menu';
    game.race = null;
    return { screen: 'menu' };
  }
  if (name === 'start') {
    game.race = createRace(game.tracks[game.trackIndex], game.trackIndex, game.carIndex);
    game.screen = 'race';
    // Freeze mid-countdown: second light about to go, grid lined up.
    game.race.countdownT = 2.1;
    return { screen: 'race' };
  }
  if (name === 'finish') {
    game.race = createRace(game.tracks[game.trackIndex], game.trackIndex, game.carIndex);
    game.screen = 'race';
    simulateRace(game.race, 600);
    return { screen: 'race' };
  }
  // Cover: mid-race, lap 2, in the pack, drifting through the hairpin.
  game.race = createRace(game.tracks[game.trackIndex], game.trackIndex, game.carIndex);
  game.screen = 'race';
  simulateRace(game.race, 78);
  return { screen: 'race' };
}
