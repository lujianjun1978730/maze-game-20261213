// Input: keyboard (arrows / WASD), mouse click-to-walk, touch swipe.
// Translates raw events into game intents; main.js decides what they mean.

const KEY_DIRS = {
  ArrowUp: 'north', KeyW: 'north',
  ArrowRight: 'east', KeyD: 'east',
  ArrowDown: 'south', KeyS: 'south',
  ArrowLeft: 'west', KeyA: 'west',
};

export function attachInput(canvas, handlers, toLogical) {
  const held = new Set();

  window.addEventListener('keydown', (event) => {
    if (event.repeat && !KEY_DIRS[event.code]) return;
    const dir = KEY_DIRS[event.code];
    if (dir) {
      event.preventDefault();
      held.add(dir);
      handlers.onDirection(dir);
      return;
    }
    if (['Space', 'Enter'].includes(event.code)) event.preventDefault();
    handlers.onKey(event.code);
  });
  window.addEventListener('keyup', (event) => {
    const dir = KEY_DIRS[event.code];
    if (dir) held.delete(dir);
  });

  let press = null;
  canvas.addEventListener('pointerdown', (event) => {
    const p = toLogical(event);
    press = { ...p, time: performance.now() };
  });
  canvas.addEventListener('pointerup', (event) => {
    if (!press) return;
    const p = toLogical(event);
    const dx = p.x - press.x, dy = p.y - press.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 36) {
      // Swipe: dominant axis wins, like stepping with a thumb.
      const dir = Math.abs(dx) > Math.abs(dy)
        ? (dx > 0 ? 'east' : 'west') : (dy > 0 ? 'south' : 'north');
      handlers.onDirection(dir);
    } else {
      handlers.onTap(p.x, p.y);
    }
    press = null;
  });
  canvas.addEventListener('pointercancel', () => { press = null; });

  return { heldDirections: () => [...held] };
}
