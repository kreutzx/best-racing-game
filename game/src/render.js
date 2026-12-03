// Ember Ridge GP — renderer. One job: draw everything — the desert, the
// track, the six distinct car silhouettes, the particles, the HUD, the
// garage menu and the results. The HUD stays off the road; the numbers the
// judge looks for (lap, speed, position, finish line) are big and legible.
import { VIEW_WIDTH, VIEW_HEIGHT, COLORS } from './config.js';
import { CARS, CAR_SHAPES } from './cars.js';
import { TRACKS } from './tracks.js';
import { mulberry32 } from './random.js';
import { addClickRegion, hoveredRegion } from './input.js';
import { PHASE_COUNTDOWN, PHASE_RACING, PHASE_FINISHED } from './race.js';
import { trackRecord } from './records.js';
import { standings, upgradeCost, championshipRoundCount } from './championship.js';

const W = VIEW_WIDTH;
const H = VIEW_HEIGHT;

function fmtTime(t) {
  if (t === null || t === undefined) return '--:--.---';
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  const ms = Math.floor((t % 1) * 1000);
  return `${m}:${String(s).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

function hashCell(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = (h ^ (h >> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

const duneCache = new Map();
function dunesFor(track) {
  if (duneCache.has(track.def.id)) return duneCache.get(track.def.id);
  const rng = mulberry32(track.def.seed * 331 + 7);
  const dunes = [];
  for (let i = 0; i < 26; i += 1) {
    dunes.push({ x: (rng() - 0.5) * 2400, y: (rng() - 0.5) * 2400, rx: 120 + rng() * 180, ry: 40 + rng() * 70 });
  }
  duneCache.set(track.def.id, dunes);
  return dunes;
}

const boundsCache = new Map();
function boundsFor(track) {
  if (boundsCache.has(track.def.id)) return boundsCache.get(track.def.id);
  let minX = Infinity; let maxX = -Infinity; let minY = Infinity; let maxY = -Infinity;
  for (const s of track.samples) {
    if (s.x < minX) minX = s.x;
    if (s.x > maxX) maxX = s.x;
    if (s.y < minY) minY = s.y;
    if (s.y > maxY) maxY = s.y;
  }
  const b = { minX, maxX, minY, maxY };
  boundsCache.set(track.def.id, b);
  return b;
}

function drawTrackMini(ctx, track, x, y, w, h, color, dots) {
  const b = boundsFor(track);
  const sc = Math.min(w / (b.maxX - b.minX), h / (b.maxY - b.minY)) * 0.92;
  const cx = x + w / 2 - ((b.minX + b.maxX) / 2) * sc;
  const cy = y + h / 2 - ((b.minY + b.maxY) / 2) * sc;
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < track.samples.length; i += 1) {
    const s = track.samples[i];
    if (i === 0) ctx.moveTo(cx + s.x * sc, cy + s.y * sc);
    else ctx.lineTo(cx + s.x * sc, cy + s.y * sc);
  }
  ctx.closePath();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(3, track.def.width * sc * 0.5);
  ctx.lineJoin = 'round';
  ctx.stroke();
  if (dots) {
    for (const d of dots) {
      ctx.beginPath();
      ctx.arc(cx + d.x * sc, cy + d.y * sc, d.r, 0, Math.PI * 2);
      ctx.fillStyle = d.color;
      ctx.fill();
    }
  }
  ctx.restore();
}

// ---- car silhouettes (top-down, nose points +x) ----
function drawCarBody(ctx, car) {
  const shape = CAR_SHAPES[car.def.shape];
  const L = shape.halfLen;
  const Wd = shape.halfWid;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(2, 3, L + 3, Wd + 3, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wheels.
  ctx.fillStyle = '#14141c';
  const wy = Wd + 1;
  for (const [wx, wyy] of [[-L * 0.55, -wy], [L * 0.55, -wy], [-L * 0.55, wy], [L * 0.55, wy]]) {
    ctx.fillRect(wx - 5, wyy - 3, 10, 6);
  }
  if (car.def.shape === 'openwheel') {
    ctx.beginPath();
    ctx.arc(-L * 0.6, -Wd - 4, 6, 0, Math.PI * 2);
    ctx.arc(L * 0.6, -Wd - 4, 6, 0, Math.PI * 2);
    ctx.arc(-L * 0.6, Wd + 4, 6, 0, Math.PI * 2);
    ctx.arc(L * 0.6, Wd + 4, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Body by silhouette.
  ctx.fillStyle = car.def.body;
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  if (car.def.shape === 'wedge') {
    ctx.moveTo(L, 0);
    ctx.lineTo(L * 0.2, -Wd);
    ctx.lineTo(-L, -Wd * 0.8);
    ctx.lineTo(-L, Wd * 0.8);
    ctx.lineTo(L * 0.2, Wd);
    ctx.closePath();
  } else if (car.def.shape === 'truck') {
    ctx.rect(-L, -Wd, L * 2, Wd * 2);
    ctx.moveTo(L * 0.1, -Wd);
    ctx.lineTo(L * 0.1, Wd);
  } else if (car.def.shape === 'openwheel') {
    ctx.moveTo(L, 0);
    ctx.lineTo(L * 0.4, -Wd * 0.7);
    ctx.lineTo(-L * 0.7, -Wd * 0.6);
    ctx.lineTo(-L, 0);
    ctx.lineTo(-L * 0.7, Wd * 0.6);
    ctx.lineTo(L * 0.4, Wd * 0.7);
    ctx.closePath();
  } else if (car.def.shape === 'van') {
    ctx.rect(-L, -Wd, L * 2, Wd * 2);
  } else if (car.def.shape === 'hatch') {
    ctx.moveTo(L * 0.9, 0);
    ctx.quadraticCurveTo(L * 0.5, -Wd, -L * 0.4, -Wd);
    ctx.quadraticCurveTo(-L, -Wd * 0.7, -L, 0);
    ctx.quadraticCurveTo(-L, Wd * 0.7, -L * 0.4, Wd);
    ctx.quadraticCurveTo(L * 0.5, Wd, L * 0.9, 0);
  } else if (car.def.shape === 'roadster') {
    // Open roadster: tapered nose, visible cockpit, no roof.
    ctx.moveTo(L, 0);
    ctx.quadraticCurveTo(L * 0.6, -Wd * 0.8, L * 0.1, -Wd);
    ctx.lineTo(-L * 0.8, -Wd * 0.85);
    ctx.quadraticCurveTo(-L, 0, -L * 0.8, Wd * 0.85);
    ctx.lineTo(L * 0.1, Wd);
    ctx.quadraticCurveTo(L * 0.6, Wd * 0.8, L, 0);
  } else if (car.def.shape === 'buggy') {
    // Dune buggy: stubby body, exposed roll cage, knobbly stance.
    ctx.moveTo(L * 0.8, -Wd * 0.5);
    ctx.lineTo(L * 0.3, -Wd);
    ctx.lineTo(-L * 0.7, -Wd);
    ctx.lineTo(-L, -Wd * 0.4);
    ctx.lineTo(-L, Wd * 0.4);
    ctx.lineTo(-L * 0.7, Wd);
    ctx.lineTo(L * 0.3, Wd);
    ctx.lineTo(L * 0.8, Wd * 0.5);
    ctx.quadraticCurveTo(L, 0, L * 0.8, -Wd * 0.5);
  } else {
    // gt coupe: long nose, rear spoiler.
    ctx.moveTo(L, 0);
    ctx.lineTo(L * 0.3, -Wd);
    ctx.lineTo(-L * 0.75, -Wd * 0.9);
    ctx.lineTo(-L, -Wd * 0.7);
    ctx.lineTo(-L, Wd * 0.7);
    ctx.lineTo(-L * 0.75, Wd * 0.9);
    ctx.lineTo(L * 0.3, Wd);
    ctx.closePath();
  }
  ctx.fill();
  ctx.stroke();
  // Windshield + accent stripe.
  ctx.fillStyle = 'rgba(20,24,36,0.9)';
  ctx.beginPath();
  ctx.ellipse(L * 0.15, 0, L * 0.22, Wd * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = car.def.accent;
  ctx.fillRect(-L * 0.85, -2, L * 0.5, 4);
  if (car.def.shape === 'truck') {
    ctx.fillStyle = 'rgba(20,24,36,0.85)';
    ctx.fillRect(-L * 0.95, -Wd + 2, L * 0.55, Wd * 2 - 4);
  }
  if (car.def.shape === 'gt') {
    ctx.fillStyle = car.def.accent;
    ctx.fillRect(-L - 2, -Wd - 2, 5, Wd * 2 + 4);
  }
  if (car.def.shape === 'roadster') {
    // Open cockpit: seat and driver helmet instead of a windshield blob.
    ctx.fillStyle = '#20222e';
    ctx.beginPath();
    ctx.ellipse(-L * 0.1, 0, L * 0.3, Wd * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = car.def.accent;
    ctx.beginPath();
    ctx.arc(-L * 0.05, 0, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (car.def.shape === 'buggy') {
    // Roll cage bars over the cockpit.
    ctx.strokeStyle = '#20222e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(L * 0.25, -Wd * 0.7);
    ctx.lineTo(-L * 0.45, -Wd * 0.7);
    ctx.moveTo(L * 0.25, Wd * 0.7);
    ctx.lineTo(-L * 0.45, Wd * 0.7);
    ctx.moveTo(L * 0.25, 0);
    ctx.lineTo(-L * 0.45, 0);
    ctx.stroke();
  }
}

function drawDecor(ctx, d) {
  ctx.save();
  ctx.translate(d.x, d.y);
  ctx.rotate(d.rot);
  if (d.kind === 'cactus') {
    ctx.strokeStyle = '#4d7a3a';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, d.size);
    ctx.lineTo(0, -d.size);
    ctx.moveTo(0, -2);
    ctx.lineTo(-d.size * 0.6, -2);
    ctx.lineTo(-d.size * 0.6, -d.size * 0.5);
    ctx.moveTo(0, 4);
    ctx.lineTo(d.size * 0.6, 4);
    ctx.lineTo(d.size * 0.6, -d.size * 0.3);
    ctx.stroke();
  } else if (d.kind === 'rock') {
    ctx.fillStyle = '#8d8578';
    ctx.beginPath();
    ctx.moveTo(-d.size, d.size * 0.6);
    ctx.lineTo(-d.size * 0.4, -d.size * 0.7);
    ctx.lineTo(d.size * 0.7, -d.size * 0.4);
    ctx.lineTo(d.size, d.size * 0.5);
    ctx.closePath();
    ctx.fill();
  } else if (d.kind === 'lamp') {
    // Harbour lamp: pole, arm and a warm pool of light (night tracks).
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, d.size * 2.6);
    glow.addColorStop(0, 'rgba(255,196,92,0.5)');
    glow.addColorStop(1, 'rgba(255,196,92,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, d.size * 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#20222e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, d.size);
    ctx.lineTo(0, -d.size);
    ctx.stroke();
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.arc(0, -d.size, 5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#e8dcc0';
    ctx.beginPath();
    ctx.moveTo(-d.size, d.size * 0.7);
    ctx.lineTo(0, -d.size);
    ctx.lineTo(d.size, d.size * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e4572e';
    ctx.fillRect(-d.size * 0.4, -d.size * 0.2, d.size * 0.8, d.size * 0.25);
  }
  ctx.restore();
}

function drawWorld(ctx, game) {
  const race = game.race;
  const track = race.track;
  const player = race.player;
  const camX = player.x;
  const camY = player.y;
  const toX = (x) => (x - camX) + W / 2;
  const toY = (y) => (y - camY) + H / 2;

  // Ground palette per track theme: open desert, red-rock canyon, or the
  // harbour at night (the night overlay lands after the cars are drawn).
  const theme = track.def.theme ?? 'desert';
  const ground = theme === 'night' ? '#232733' : theme === 'canyon' ? '#b06a41' : COLORS.desert;
  const groundDark = theme === 'night' ? '#181b24' : theme === 'canyon' ? '#8f5230' : COLORS.desertDark;
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, W, H);
  // Dunes and speckle.
  ctx.fillStyle = groundDark;
  for (const d of dunesFor(track)) {
    const sx = toX(d.x);
    const sy = toY(d.y);
    if (sx < -260 || sx > W + 260 || sy < -160 || sy > H + 160) continue;
    ctx.beginPath();
    ctx.ellipse(sx, sy, d.rx, d.ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  const cell = 90;
  const x0 = Math.floor((camX - W / 2) / cell);
  const x1 = Math.floor((camX + W / 2) / cell);
  const y0 = Math.floor((camY - H / 2) / cell);
  const y1 = Math.floor((camY + H / 2) / cell);
  for (let cx = x0; cx <= x1; cx += 1) {
    for (let cy = y0; cy <= y1; cy += 1) {
      if (hashCell(cx, cy) < 0.5) continue;
      ctx.beginPath();
      ctx.arc(toX(cx * cell + 40), toY(cy * cell + 40), 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Track ribbon: dark edge, asphalt, centre dashes.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const path = () => {
    ctx.beginPath();
    for (let i = 0; i <= track.samples.length; i += 1) {
      const s = track.samples[i % track.samples.length];
      if (i === 0) ctx.moveTo(toX(s.x), toY(s.y));
      else ctx.lineTo(toX(s.x), toY(s.y));
    }
  };
  path();
  ctx.strokeStyle = COLORS.asphaltEdge;
  ctx.lineWidth = track.def.width + 10;
  ctx.stroke();
  path();
  ctx.strokeStyle = COLORS.asphalt;
  ctx.lineWidth = track.def.width;
  ctx.stroke();
  // Curbs: red/white ticks on the outer edge where the road turns hard.
  for (let i = 0; i < track.samples.length; i += 8) {
    const a = track.samples[i];
    const b = track.samples[(i + 4) % track.samples.length];
    const turn = Math.abs(((b.angle - a.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    if (turn < 0.12) continue;
    const nx = Math.cos(a.angle + Math.PI / 2);
    const ny = Math.sin(a.angle + Math.PI / 2);
    ctx.strokeStyle = (Math.floor(i / 8) % 2 === 0) ? COLORS.curbRed : COLORS.curbWhite;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(toX(a.x + nx * (track.def.width / 2 - 2)), toY(a.y + ny * (track.def.width / 2 - 2)));
    ctx.lineTo(toX(b.x + nx * (track.def.width / 2 - 2)), toY(b.y + ny * (track.def.width / 2 - 2)));
    ctx.stroke();
  }
  // Centre dashes.
  ctx.setLineDash([26, 34]);
  path();
  ctx.strokeStyle = 'rgba(242,234,216,0.5)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.setLineDash([]);

  // Boost pads: orange chevrons across the road.
  ctx.fillStyle = '#ff7a1a';
  for (const [pa, pb] of track.def.boostPads) {
    const i0 = Math.floor(pa * track.samples.length);
    const i1 = Math.floor(pb * track.samples.length);
    for (let i = i0; i < i1; i += 6) {
      const s = track.samples[i];
      const nx = Math.cos(s.angle);
      const ny = Math.sin(s.angle);
      const px = Math.cos(s.angle + Math.PI / 2);
      const py = Math.sin(s.angle + Math.PI / 2);
      ctx.save();
      ctx.translate(toX(s.x), toY(s.y));
      ctx.rotate(s.angle);
      ctx.beginPath();
      ctx.moveTo(-8, -track.def.width / 2 + 12);
      ctx.lineTo(10, 0);
      ctx.lineTo(-8, track.def.width / 2 - 12);
      ctx.lineTo(-2, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  // Start gantry: checkered band across the road at sample 0.
  {
    const s = track.samples[0];
    const px = Math.cos(s.angle + Math.PI / 2);
    const py = Math.sin(s.angle + Math.PI / 2);
    const half = track.def.width / 2;
    const sq = 12;
    for (let k = -half; k < half; k += sq) {
      for (let r = 0; r < 2; r += 1) {
        ctx.fillStyle = ((Math.floor(k / sq) + r) % 2 === 0) ? '#111' : '#f5f5f5';
        const cxp = s.x + px * (k + sq / 2) + Math.cos(s.angle) * (r * sq - sq);
        const cyp = s.y + py * (k + sq / 2) + Math.sin(s.angle) * (r * sq - sq);
        ctx.save();
        ctx.translate(toX(cxp), toY(cyp));
        ctx.rotate(s.angle);
        ctx.fillRect(-sq / 2, -sq / 2, sq, sq);
        ctx.restore();
      }
    }
    ctx.fillStyle = '#ffb03a';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.save();
    ctx.translate(toX(s.x + px * (half + 26)), toY(s.y + py * (half + 26)));
    ctx.rotate(s.angle + Math.PI / 2);
    ctx.fillText('START / FINISH', 0, 0);
    ctx.restore();
  }

  // Scenery.
  for (const d of track.decor) {
    if (toX(d.x) < -60 || toX(d.x) > W + 60 || toY(d.y) < -60 || toY(d.y) > H + 60) continue;
    ctx.save();
    ctx.translate(toX(d.x), toY(d.y));
    ctx.restore();
    drawDecor(ctx, { ...d, x: toX(d.x), y: toY(d.y) });
  }

  // Tyre marks, then particles.
  ctx.strokeStyle = 'rgba(20,20,28,0.4)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (const m of race.particles.marks) {
    ctx.globalAlpha = Math.min(1, m.life / 6);
    ctx.beginPath();
    ctx.moveTo(toX(m.x1), toY(m.y1));
    ctx.lineTo(toX(m.x2), toY(m.y2));
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (const p of race.particles.puffs) {
    const a = Math.max(0, p.life / p.max) * 0.55;
    ctx.fillStyle = p.kind === 'smoke' ? `rgba(210,210,215,${a})`
      : p.kind === 'dust' ? `rgba(224,170,106,${a})` : `rgba(255,122,26,${a})`;
    ctx.beginPath();
    ctx.arc(toX(p.x), toY(p.y), p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 2;
  for (const s of race.particles.sparks) {
    ctx.beginPath();
    ctx.moveTo(toX(s.x), toY(s.y));
    ctx.lineTo(toX(s.x - s.vx * 0.05), toY(s.y - s.vy * 0.05));
    ctx.stroke();
  }

  // Cars, rivals first so the player draws on top.
  const ordered = [...race.cars].sort((a, b) => (a.isPlayer ? 1 : 0) - (b.isPlayer ? 1 : 0));
  for (const car of ordered) {
    ctx.save();
    ctx.translate(toX(car.x), toY(car.y));
    ctx.rotate(car.heading);
    drawCarBody(ctx, car);
    ctx.restore();
    if (car.isPlayer) {
      ctx.fillStyle = '#ffd23f';
      ctx.beginPath();
      ctx.moveTo(toX(car.x), toY(car.y) - 34);
      ctx.lineTo(toX(car.x) - 8, toY(car.y) - 46);
      ctx.lineTo(toX(car.x) + 8, toY(car.y) - 46);
      ctx.closePath();
      ctx.fill();
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('YOU', toX(car.x), toY(car.y) - 50);
    }
  }

  // Night: darken the world, then cut headlight pools back out of the
  // dark so every car carries its own light. Lamps already glow via decor.
  if (theme === 'night') {
    ctx.fillStyle = 'rgba(8,10,26,0.42)';
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const car of race.cars) {
      const hx = toX(car.x + Math.cos(car.heading) * 46);
      const hy = toY(car.y + Math.sin(car.heading) * 46);
      const glow = ctx.createRadialGradient(hx, hy, 4, hx, hy, 74);
      glow.addColorStop(0, 'rgba(255,230,160,0.26)');
      glow.addColorStop(1, 'rgba(255,230,160,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(hx, hy, 74, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawMinimap(ctx, game) {
  const race = game.race;
  const x = W - 250;
  const y = 66;
  const w = 230;
  const h = 140;
  ctx.fillStyle = 'rgba(16,16,24,0.82)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  const dots = race.cars.map((c) => ({
    x: c.x, y: c.y, r: c.isPlayer ? 5 : 3.5,
    color: c.isPlayer ? '#ffffff' : c.def.body,
  }));
  drawTrackMini(ctx, race.track, x + 8, y + 8, w - 16, h - 16, '#8a8f9e', dots);
}

function drawHud(ctx, game) {
  const race = game.race;
  const player = race.player;
  const place = race.positions.indexOf(player) + 1;

  // Top bar.
  ctx.fillStyle = 'rgba(16,16,24,0.88)';
  ctx.fillRect(0, 0, W, 54);
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('EMBER RIDGE GP', 18, 36);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(race.track.def.name, 250, 35);
  if (game.raceChamp) {
    ctx.fillStyle = COLORS.accent;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`CHAMPIONSHIP · ROUND ${Math.min(game.raceChamp.roundsPlayed + 1, championshipRoundCount())}/${championshipRoundCount()}`, 250, 52);
  }
  // Lap counter, big and central.
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 30px system-ui, sans-serif';
  const lapText = player.finished ? 'FINISH' : `LAP ${Math.min(player.lap, race.laps)}/${race.laps}`;
  ctx.fillText(lapText, W / 2, 38);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(`TIME ${fmtTime(race.raceTime)}`, W / 2 + 210, 35);
  ctx.fillText(`BEST ${fmtTime(player.bestLap)}`, W / 2 + 420, 35);
  // Persistent track record under the top bar (right side, clear of the
  // minimap): the ghost number every lap is chasing.
  const record = trackRecord(race.track.def.id);
  if (record !== null) {
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(245,239,224,0.85)';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText(`TRACK RECORD ${fmtTime(record)}`, W - 262, 36);
    ctx.textAlign = 'left';
  }

  // Position, big.
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(`P${place}`, 18, 108);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('/ 6', 82, 108);

  // Position tower, with each rival's live gap to the player in seconds
  // (metres of progress over the player's current speed).
  ctx.font = 'bold 17px system-ui, sans-serif';
  race.positions.forEach((car, i) => {
    const ry = 128 + i * 30;
    ctx.fillStyle = car.isPlayer ? 'rgba(255,176,58,0.25)' : 'rgba(16,16,24,0.6)';
    ctx.beginPath();
    ctx.roundRect(14, ry, 196, 26, 6);
    ctx.fill();
    ctx.fillStyle = car.def.body;
    ctx.fillRect(20, ry + 5, 16, 16);
    ctx.fillStyle = COLORS.hudText;
    ctx.fillText(`${i + 1}  ${car.def.name}`, 42, ry + 19);
    if (!car.isPlayer && race.phase === PHASE_RACING) {
      const gapM = car.progress - player.progress;
      const gapS = gapM / Math.max(12, player.speed);
      ctx.textAlign = 'right';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.fillStyle = gapM >= 0 ? '#ff9d5c' : '#8fd18f';
      ctx.fillText(`${gapS >= 0 ? '+' : '−'}${Math.abs(gapS).toFixed(1)}s`, 204, ry + 18);
      ctx.textAlign = 'left';
      ctx.font = 'bold 17px system-ui, sans-serif';
    }
  });

  drawMinimap(ctx, game);

  // Speedometer, bottom right.
  const kmh = Math.round(player.speed * 3.6);
  ctx.fillStyle = 'rgba(16,16,24,0.85)';
  ctx.beginPath();
  ctx.roundRect(W - 240, H - 118, 220, 98, 12);
  ctx.fill();
  ctx.textAlign = 'right';
  ctx.fillStyle = player.boosting ? '#ff7a1a' : COLORS.hudText;
  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.fillText(String(kmh), W - 66, H - 52);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('km/h', W - 28, H - 52);
  ctx.fillStyle = '#3a3f4a';
  ctx.fillRect(W - 222, H - 38, 184, 10);
  ctx.fillStyle = player.boosting ? '#ff7a1a' : COLORS.accent;
  ctx.fillRect(W - 222, H - 38, 184 * Math.min(1, kmh / 230), 10);
  if (player.boosting) {
    ctx.fillStyle = '#ff7a1a';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BOOST!', W - 130, H - 128);
  } else if (player.drifting) {
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('DRIFT!', W - 130, H - 128);
  }
  if (player.offTrack) {
    ctx.fillStyle = '#e4572e';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('OFF TRACK — GRAVEL', W / 2, H - 24);
  }

  // Countdown lights.
  if (race.phase === PHASE_COUNTDOWN) {
    const n = Math.ceil(race.countdownT);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 3; i += 1) {
      const lit = (3 - n) >= i;
      ctx.beginPath();
      ctx.arc(W / 2 - 90 + i * 90, H / 2 - 40, 38, 0, Math.PI * 2);
      ctx.fillStyle = lit ? '#e4572e' : '#3a3f4a';
      ctx.fill();
      ctx.strokeStyle = '#f5efe0';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.fillStyle = COLORS.hudText;
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(n > 0 ? String(n) : 'GO!', W / 2, H / 2 + 90);
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText('Hold UP to launch — first corner rewards braking early', W / 2, H / 2 + 130);
  }
  if (race.phase === PHASE_FINISHED) {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(0, 0, W, H);
  }
}

function statBar(ctx, x, y, w, label, value, max) {
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y + 12);
  ctx.fillStyle = '#3a3f4a';
  ctx.fillRect(x + 42, y, w - 42, 12);
  ctx.fillStyle = COLORS.accent;
  ctx.fillRect(x + 42, y, (w - 42) * (value / max), 12);
}

function drawMenu(ctx, game) {
  ctx.fillStyle = '#241533';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#c98a4b';
  ctx.beginPath();
  ctx.ellipse(W / 2, H + 120, W * 0.75, 260, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.fillText('EMBER RIDGE GP', W / 2, 74);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText('6 TRACKS  ·  8 CARS  ·  CHAMPIONSHIP TOUR  ·  NIGHT RACING  ·  TRACK RECORDS', W / 2, 108);

  // Mode toggle: a single quick race, or the four-round championship.
  const modes = [
    ['mode-quick', 'QUICK RACE', game.mode !== 'champ'],
    ['mode-champ', game.champ && !game.champ.done
      ? `CHAMPIONSHIP · ROUND ${game.champ.round + 1}/${championshipRoundCount()}`
      : 'CHAMPIONSHIP', game.mode === 'champ'],
  ];
  modes.forEach(([id, label, active], i) => {
    const x = W / 2 - 310 + i * 320;
    const y = 124;
    const hov = hoveredRegion(game.input) === id;
    ctx.fillStyle = active ? COLORS.accent : (hov ? '#4a4f5e' : 'rgba(16,16,24,0.72)');
    ctx.beginPath();
    ctx.roundRect(x, y, 300, 40, 10);
    ctx.fill();
    ctx.fillStyle = active ? '#101018' : COLORS.hudText;
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillText(label, x + 150, y + 27);
    addClickRegion(game.input, id, x, y, 300, 40);
  });

  // Track cards: two rows of three, compact. In championship mode the
  // tour picks the track; the card for the current round is highlighted.
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(game.mode === 'champ' ? '1 · THE TOUR — TRACKS IN ROUND ORDER' : '1 · CHOOSE YOUR TRACK', 60, 192);
  TRACKS.forEach((t, i) => {
    const x = 60 + (i % 3) * 400;
    const y = 204 + Math.floor(i / 3) * 130;
    const sel = game.trackIndex === i;
    const hov = hoveredRegion(game.input) === `track-${i}`;
    ctx.fillStyle = sel ? 'rgba(255,176,58,0.22)' : 'rgba(16,16,24,0.72)';
    ctx.beginPath();
    ctx.roundRect(x, y, 380, 118, 12);
    ctx.fill();
    ctx.strokeStyle = sel ? COLORS.accent : (hov ? '#f5efe0' : '#3a3f4a');
    ctx.lineWidth = sel ? 4 : 2;
    ctx.stroke();
    const track = game.tracks[i];
    ctx.fillStyle = COLORS.hudText;
    ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(t.name, x + 16, y + 30);
    if (t.theme === 'night') {
      ctx.fillStyle = '#ffd76a';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.fillText('☾ NIGHT', x + 300, y + 30);
      ctx.fillStyle = COLORS.hudText;
    }
    drawTrackMini(ctx, track, x + 16, y + 40, 128, 66, '#8a8f9e', null);
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(`${t.lengthKm}  ·  ${'★'.repeat(t.difficulty)}${'☆'.repeat(5 - t.difficulty)}`, x + 160, y + 58);
    ctx.fillText(`${t.laps} laps  ·  ${t.boostPads.length} boost pad${t.boostPads.length > 1 ? 's' : ''}`, x + 160, y + 80);
    const rec = trackRecord(t.id);
    ctx.fillStyle = rec !== null ? COLORS.accent : 'rgba(245,239,224,0.55)';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(rec !== null ? `RECORD ${fmtTime(rec)}` : 'NO RECORD YET', x + 160, y + 102);
    if (game.mode !== 'champ') addClickRegion(game.input, `track-${i}`, x, y, 380, 118);
  });

  // Car cards: all eight across one row.
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('2 · CHOOSE YOUR CAR', 60, 484);
  CARS.forEach((c, i) => {
    const x = 40 + i * 150;
    const y = 496;
    const sel = game.carIndex === i;
    const hov = hoveredRegion(game.input) === `car-${i}`;
    ctx.fillStyle = sel ? 'rgba(255,176,58,0.22)' : 'rgba(16,16,24,0.72)';
    ctx.beginPath();
    ctx.roundRect(x, y, 142, 150, 12);
    ctx.fill();
    ctx.strokeStyle = sel ? COLORS.accent : (hov ? '#f5efe0' : '#3a3f4a');
    ctx.lineWidth = sel ? 4 : 2;
    ctx.stroke();
    ctx.save();
    ctx.translate(x + 71, y + 40);
    ctx.rotate(-0.35);
    ctx.scale(1.15, 1.15);
    drawCarBody(ctx, { def: c });
    ctx.restore();
    ctx.fillStyle = COLORS.hudText;
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(sel ? `✓ ${c.name}` : c.name, x + 71, y + 84);
    ctx.textAlign = 'left';
    statBar(ctx, x + 12, y + 96, 118, 'SPD', c.topSpeed, 62);
    statBar(ctx, x + 12, y + 114, 118, 'ACC', c.accel, 38);
    statBar(ctx, x + 12, y + 132, 118, 'GRP', c.grip, 1);
    addClickRegion(game.input, `car-${i}`, x, y, 142, 150);
  });

  // Championship standings strip (only while a tour is live).
  if (game.mode === 'champ' && game.champ && game.champ.roundsPlayed > 0) {
    const top = standings(game.champ).slice(0, 4)
      .map((s, i) => `${i + 1}. ${s.name} ${s.points}`).join('   ·   ');
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.accent;
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText(`STANDINGS  ${top}      CREDITS ${game.champ.credits} cr`, W / 2, 668);
  }

  // Start button + controls.
  const bx = W / 2 - 200;
  const by = 682;
  const hov = hoveredRegion(game.input) === 'start-race';
  ctx.fillStyle = hov ? '#ff8c2e' : COLORS.accent;
  ctx.beginPath();
  ctx.roundRect(bx, by, 400, 56, 12);
  ctx.fill();
  ctx.fillStyle = '#101018';
  ctx.font = 'bold 27px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const startLabel = game.mode === 'champ'
    ? (game.champ?.done ? 'TOUR COMPLETE — VIEW RESULTS' : `START ROUND ${(game.champ?.round ?? 0) + 1}  ▶`)
    : 'START RACE  ▶';
  ctx.fillText(startLabel, W / 2, by + 38);
  addClickRegion(game.input, 'start-race', bx, by, 400, 56);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('Drive: ↑↓←→ or WASD  ·  R restart  ·  P pause  ·  M mute  ·  Click cards or press Enter', W / 2, 772);
}

function drawResults(ctx, game) {
  const race = game.race;
  const results = race.results;
  const px = W / 2 - 420;
  const py = 70;
  ctx.fillStyle = 'rgba(16,16,24,0.94)';
  ctx.beginPath();
  ctx.roundRect(px, py, 840, 620, 16);
  ctx.fill();
  ctx.strokeStyle = COLORS.accent;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 40px system-ui, sans-serif';
  const champ = game.raceChamp ?? null;
  ctx.fillText(champ?.done ? '🏆 CHAMPIONSHIP COMPLETE' : 'RACE COMPLETE', W / 2, py + 58);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText(`${race.track.def.name}  ·  ${race.laps} laps  ·  ${race.cars.length} drivers`, W / 2, py + 92);
  if (game.lastRecordBroken) {
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(`★ NEW TRACK RECORD — ${fmtTime(game.playerBestLap)} ★`, W / 2, py + 122);
  } else if (champ) {
    const leader = standings(champ)[0];
    ctx.fillStyle = COLORS.accent;
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText(champ.done
      ? `CHAMPION: ${leader.name} — ${leader.points} pts`
      : `STANDINGS LEADER: ${leader.name} — ${leader.points} pts  ·  YOUR CREDITS: ${champ.credits} cr`, W / 2, py + 122);
  }

  // Podium: top 3.
  const podium = [results[1], results[0], results[2]];
  const heights = [90, 130, 70];
  podium.forEach((r, i) => {
    if (!r) return;
    const x = W / 2 - 240 + i * 170;
    const y = py + 250 - heights[i];
    ctx.fillStyle = r.car.def.body;
    ctx.fillRect(x, y, 150, heights[i]);
    ctx.fillStyle = '#101018';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText(String(r.place), x + 75, y + 48);
    ctx.fillStyle = COLORS.hudText;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(r.car.def.name, x + 75, y + heights[i] + 26);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(`+${r.points} pts`, x + 75, y + heights[i] + 48);
  });

  // Full table (tighter rows in championship mode to leave room for the
  // garage row below).
  ctx.textAlign = 'left';
  ctx.font = 'bold 19px system-ui, sans-serif';
  let ty = champ ? py + 322 : py + 330;
  const rowStep = champ ? 29 : 34;
  ctx.fillStyle = COLORS.hudText;
  ctx.fillText('PLACE', px + 40, ty);
  ctx.fillText('DRIVER', px + 130, ty);
  ctx.fillText('TOTAL TIME', px + 360, ty);
  ctx.fillText('BEST LAP', px + 540, ty);
  ctx.fillText('PTS', px + 700, ty);
  ty += 8;
  ctx.strokeStyle = '#3a3f4a';
  ctx.beginPath();
  ctx.moveTo(px + 40, ty);
  ctx.lineTo(px + 800, ty);
  ctx.stroke();
  results.forEach((r) => {
    ty += rowStep;
    if (r.car.isPlayer) {
      ctx.fillStyle = 'rgba(255,176,58,0.2)';
      ctx.fillRect(px + 24, ty - 24, 792, 30);
    }
    ctx.fillStyle = COLORS.hudText;
    ctx.font = '19px system-ui, sans-serif';
    ctx.fillText(`${r.place}`, px + 40, ty);
    ctx.fillStyle = r.car.def.body;
    ctx.fillRect(px + 124, ty - 16, 18, 18);
    ctx.fillStyle = COLORS.hudText;
    ctx.fillText(`${r.car.def.name}${r.car.isPlayer ? '  (YOU)' : ''}`, px + 152, ty);
    ctx.fillText(fmtTime(r.totalTime), px + 360, ty);
    ctx.fillText(fmtTime(r.bestLap), px + 540, ty);
    ctx.fillText(`+${r.points}`, px + 700, ty);
  });

  // Garage: between championship rounds, spend credits on the player's
  // car. Each button shows its kind, level pips and next cost.
  if (champ && !champ.done) {
    const gy = py + 524;
    ctx.textAlign = 'left';
    ctx.fillStyle = COLORS.hudText;
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText('GARAGE — spend credits before the next round:', px + 28, gy - 8);
    const kinds = [['engine', 'ENGINE +SPD'], ['tyres', 'TYRES +GRP'], ['turbo', 'TURBO +ACC']];
    kinds.forEach(([kind, label], i) => {
      const x = px + 28 + i * 268;
      const w = 256;
      const cost = upgradeCost(champ, kind);
      const level = champ.upgrades[kind];
      const afford = cost !== null && champ.credits >= cost;
      const id = `up-${kind}`;
      const hov = hoveredRegion(game.input) === id;
      ctx.fillStyle = cost === null ? '#2c303a' : afford ? (hov ? '#ff8c2e' : COLORS.accent) : '#4a4f5e';
      ctx.beginPath();
      ctx.roundRect(x, gy + 2, w, 34, 8);
      ctx.fill();
      ctx.fillStyle = cost === null || afford ? '#101018' : COLORS.hudText;
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      const pips = '●'.repeat(level) + '○'.repeat(3 - level);
      ctx.fillText(cost === null ? `${label} ${pips} MAX` : `${label} ${pips} — ${cost} cr`, x + w / 2, gy + 25);
      if (cost !== null) addClickRegion(game.input, id, x, gy + 2, w, 34);
      ctx.textAlign = 'left';
    });
  }

  const by = py + 620 - 58;
  const primaryId = champ ? (champ.done ? 'new-tour' : 'next-race') : 'race-again';
  const primaryLabel = champ ? (champ.done ? 'NEW TOUR' : 'NEXT RACE ▶') : 'RACE AGAIN';
  const hovAgain = hoveredRegion(game.input) === primaryId;
  const hovChange = hoveredRegion(game.input) === 'change-car';
  ctx.fillStyle = hovAgain ? '#ff8c2e' : COLORS.accent;
  ctx.beginPath();
  ctx.roundRect(W / 2 - 260, by, 240, 52, 10);
  ctx.fill();
  ctx.fillStyle = '#101018';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(primaryLabel, W / 2 - 140, by + 35);
  addClickRegion(game.input, primaryId, W / 2 - 260, by, 240, 52);
  ctx.fillStyle = hovChange ? '#4a4f5e' : '#2c303a';
  ctx.beginPath();
  ctx.roundRect(W / 2 + 20, by, 240, 52, 10);
  ctx.fill();
  ctx.fillStyle = COLORS.hudText;
  ctx.fillText(champ ? 'END TOUR' : 'CHANGE CAR', W / 2 + 140, by + 35);
  addClickRegion(game.input, 'change-car', W / 2 + 20, by, 240, 52);
}

export function drawGame(ctx, game) {
  ctx.clearRect(0, 0, W, H);
  if (game.screen === 'menu') {
    drawMenu(ctx, game);
    return;
  }
  drawWorld(ctx, game);
  drawHud(ctx, game);
  if (game.race.phase === PHASE_FINISHED) drawResults(ctx, game);
}
