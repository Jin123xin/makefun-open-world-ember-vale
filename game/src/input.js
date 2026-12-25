// Keyboard and mouse input, translated into courier intentions for the main loop.
export function createInput(canvas, hooks) {
  const keys = new Set();
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'tab'].includes(k)) e.preventDefault();
    if (!e.repeat) hooks.onKey(k);
    keys.add(k);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  canvas.addEventListener('pointerdown', (e) => hooks.onClick(e.clientX, e.clientY));
  return {
    axis() {
      let x = 0, y = 0;
      // Screen directions mapped onto the isometric ground plane.
      if (keys.has('w') || keys.has('arrowup')) { x -= 1; y -= 1; }
      if (keys.has('s') || keys.has('arrowdown')) { x += 1; y += 1; }
      if (keys.has('a') || keys.has('arrowleft')) { x -= 1; y += 1; }
      if (keys.has('d') || keys.has('arrowright')) { x += 1; y -= 1; }
      const len = Math.hypot(x, y) || 1;
      return { x: x / len, y: y / len, active: x !== 0 || y !== 0 };
    },
    sprinting() { return keys.has('shift'); },
  };
}
