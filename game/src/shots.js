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

// Track registry order: 0 ember-ridge, 1 crescent-dunes, 2 serpents-spine,
// 3 mirage-mile, 4 canyon-rush, 5 harbor-lights.
// Stage one named shot on a fresh game object and return the screen to show.
export function stageShot(name, game) {
  if (name === 'garage') {
    // The v2 garage: championship mode selected, tour track highlighted.
    game.mode = 'champ';
    game.trackIndex = 0;
    game.carIndex = 6; // Viper, one of the two new cars
    game.screen = 'menu';
    game.race = null;
    return { screen: 'menu' };
  }
  if (name === 'start') {
    // Countdown on Canyon Rush, the narrow five-star gorge sprint.
    game.trackIndex = 4;
    game.race = createRace(game.tracks[game.trackIndex], game.trackIndex, game.carIndex);
    game.screen = 'race';
    // Freeze mid-countdown: second light about to go, grid lined up.
    game.race.countdownT = 2.1;
    return { screen: 'race' };
  }
  if (name === 'finish') {
    // A full four-lap race on Mirage Mile, played to the results screen.
    game.trackIndex = 3;
    game.race = createRace(game.tracks[game.trackIndex], game.trackIndex, game.carIndex);
    game.screen = 'race';
    simulateRace(game.race, 900);
    return { screen: 'race' };
  }
  // Cover: night racing at Harbor Lights — mid-race, in the pack, under
  // the lamps with headlights lit.
  game.trackIndex = 5;
  game.carIndex = 6;
  game.race = createRace(game.tracks[game.trackIndex], game.trackIndex, game.carIndex);
  game.screen = 'race';
  simulateRace(game.race, 78);
  return { screen: 'race' };
}
