// Ember Ridge GP — keyboard and mouse. One job: keys held down, and
// clickable regions the renderer registers each frame (menus are drawn on
// the canvas, so clicks resolve against the same coordinates).
export function createInput(canvas) {
  const input = {
    keys: {},
    mouseX: 0,
    mouseY: 0,
    clickX: null,
    clickY: null,
    regions: [],
  };
  window.addEventListener('keydown', (e) => {
    input.keys[e.code] = true;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => { input.keys[e.code] = false; });
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = (e.clientX - r.left) * (canvas.width / r.width);
    input.mouseY = (e.clientY - r.top) * (canvas.height / r.height);
  });
  canvas.addEventListener('click', (e) => {
    const r = canvas.getBoundingClientRect();
    input.clickX = (e.clientX - r.left) * (canvas.width / r.width);
    input.clickY = (e.clientY - r.top) * (canvas.height / r.height);
  });
  return input;
}

export function beginInputFrame(input) {
  input.regions = [];
}

export function addClickRegion(input, id, x, y, w, h) {
  input.regions.push({ id, x, y, w, h });
}

export function hoveredRegion(input) {
  for (const r of input.regions) {
    if (input.mouseX >= r.x && input.mouseX <= r.x + r.w
      && input.mouseY >= r.y && input.mouseY <= r.y + r.h) return r.id;
  }
  return null;
}

// Returns the id of the region clicked this frame, if any, and consumes it.
export function takeClick(input) {
  if (input.clickX === null) return null;
  const x = input.clickX;
  const y = input.clickY;
  input.clickX = null;
  input.clickY = null;
  for (const r of input.regions) {
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return r.id;
  }
  return null;
}
