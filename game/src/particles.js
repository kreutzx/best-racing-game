// Ember Ridge GP — particles. One job: everything that flies off a car —
// drift smoke, gravel dust, wall sparks, boost flame and fading tyre marks.
export function createParticles() {
  return { puffs: [], sparks: [], marks: [] };
}

export function spawnSmoke(p, x, y, big) {
  p.puffs.push({ x, y, r: big ? 7 : 5, life: 0.7, max: 0.7, kind: 'smoke' });
  if (p.puffs.length > 220) p.puffs.shift();
}

export function spawnDust(p, x, y) {
  p.puffs.push({ x, y, r: 6, life: 0.5, max: 0.5, kind: 'dust' });
  if (p.puffs.length > 220) p.puffs.shift();
}

export function spawnSparks(p, x, y) {
  for (let i = 0; i < 4; i += 1) {
    p.sparks.push({ x, y, vx: (Math.random() - 0.5) * 90, vy: (Math.random() - 0.5) * 90, life: 0.3 });
  }
  if (p.sparks.length > 120) p.sparks.splice(0, p.sparks.length - 120);
}

export function spawnFlame(p, x, y) {
  p.puffs.push({ x, y, r: 5, life: 0.25, max: 0.25, kind: 'flame' });
}

export function addTyreMark(p, x1, y1, x2, y2) {
  p.marks.push({ x1, y1, x2, y2, life: 6 });
  if (p.marks.length > 400) p.marks.shift();
}

export function updateParticles(p, dt) {
  for (const puff of p.puffs) { puff.life -= dt; puff.r += dt * 14; }
  p.puffs = p.puffs.filter((q) => q.life > 0);
  for (const s of p.sparks) { s.life -= dt; s.x += s.vx * dt; s.y += s.vy * dt; }
  p.sparks = p.sparks.filter((s) => s.life > 0);
  for (const m of p.marks) m.life -= dt;
  p.marks = p.marks.filter((m) => m.life > 0);
}
