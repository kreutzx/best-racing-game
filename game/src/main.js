// Ember Ridge GP — bootstrap and game loop. One job: own the game object,
// run the fixed-step loop, wire menu clicks and keys to the race, and
// stage seeded screenshots when the page opens with ?shot=<name>.
import { VIEW_WIDTH, VIEW_HEIGHT, STEP } from './config.js';
import { buildAllTracks } from './tracks.js';
import { createRace, updateRace, playerInputFromKeys, PHASE_FINISHED } from './race.js';
import { drawGame } from './render.js';
import { createInput, beginInputFrame, takeClick } from './input.js';
import { createAudio, unlockAudio, setEngineSound, beep, fanfare, toggleMute } from './audio.js';
import { stageShot, SHOT_NAMES } from './shots.js';
import { validateRegistries } from './validate.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_WIDTH;
canvas.height = VIEW_HEIGHT;
const ctx = canvas.getContext('2d');

const game = {
  screen: 'menu',
  tracks: buildAllTracks(),
  trackIndex: 0,
  carIndex: 0,
  race: null,
  input: createInput(canvas),
  audio: createAudio(),
  paused: false,
  lastCount: null,
  fanfared: false,
};

const issues = validateRegistries();
if (issues.length > 0) console.error('Ember Ridge GP registry issues:', issues);
else console.log('Ember Ridge GP: 3 tracks, 6 cars, 4 shots — registries valid');

function startRace() {
  game.race = createRace(game.tracks[game.trackIndex], game.trackIndex, game.carIndex);
  game.screen = 'race';
  game.paused = false;
  game.lastCount = null;
  game.fanfared = false;
  unlockAudio(game.audio);
}

function toMenu() {
  game.screen = 'menu';
  game.race = null;
  setEngineSound(game.audio, 0, false, false);
}

function handleMenuClick(id) {
  if (id === null) return;
  if (id.startsWith('track-')) game.trackIndex = Number(id.slice(6));
  else if (id.startsWith('car-')) game.carIndex = Number(id.slice(4));
  else if (id === 'start-race') startRace();
}

function handleResultsClick(id) {
  if (id === null) return;
  if (id === 'race-again') startRace();
  else if (id === 'change-car') toMenu();
}

function update(dt) {
  const keys = game.input.keys;
  if (game.screen === 'menu') {
    handleMenuClick(takeClick(game.input));
    if (keys.Enter) {
      game.input.keys.Enter = false;
      startRace();
    }
    return;
  }
  if (!game.race) return;
  if (keys.KeyM) {
    game.input.keys.KeyM = false;
    toggleMute(game.audio);
  }
  if (keys.KeyR) {
    game.input.keys.KeyR = false;
    startRace();
    return;
  }
  if (keys.KeyP) {
    game.input.keys.KeyP = false;
    game.paused = !game.paused;
  }
  if (keys.Escape) {
    game.input.keys.Escape = false;
    toMenu();
    return;
  }
  if (game.paused) return;
  const race = game.race;
  if (race.phase === PHASE_FINISHED) {
    handleResultsClick(takeClick(game.input));
    if (!game.fanfared) {
      game.fanfared = true;
      fanfare(game.audio);
    }
    setEngineSound(game.audio, 0, false, false);
    return;
  }
  // Countdown beeps: one per light, higher on GO.
  const count = Math.ceil(race.countdownT);
  if (race.phase === 'countdown' && count !== game.lastCount && count >= 0) {
    game.lastCount = count;
    beep(game.audio, count === 0 ? 880 : 440, 0.18);
  }
  updateRace(race, dt, playerInputFromKeys(keys));
  const player = race.player;
  setEngineSound(game.audio, Math.min(1, player.speed / player.def.topSpeed), player.drifting, true);
}

let last = performance.now();
let acc = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += dt;
  let guard = 0;
  while (acc >= STEP && guard < 5) {
    update(STEP);
    acc -= STEP;
    guard += 1;
  }
  // Regions from the last drawn frame stay live through update (so a
  // click can hit them), then clear and re-register them while drawing.
  beginInputFrame(game.input);
  drawGame(ctx, game);
  if (game.paused) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.fillStyle = '#f5efe0';
    ctx.font = 'bold 48px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED — press P to resume', VIEW_WIDTH / 2, VIEW_HEIGHT / 2);
  }
  requestAnimationFrame(frame);
}

// Seeded screenshots: ?shot=cover|garage|start|finish stages the frame
// once and freezes it, so the capture is deterministic.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot && SHOT_NAMES.includes(shot)) {
  stageShot(shot, game);
  drawGame(ctx, game);
  const p = game.race ? game.race.player : null;
  console.log(`shot ${shot} staged`, p ? {
    lap: p.lap, speedKmh: Math.round(p.speed * 3.6),
    place: game.race.positions.indexOf(p) + 1,
    raceTime: game.race.raceTime, phase: game.race.phase,
  } : { screen: game.screen });
  window.__shotReady = true;
} else {
  requestAnimationFrame(frame);
}
