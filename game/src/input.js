// Keyboard and mouse: held keys, one-frame presses and releases, and the pointer in screen pixels.

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: 'pass', KeyJ: 'pass',
  KeyK: 'shoot',
  KeyL: 'lob',
  ShiftLeft: 'sprint', ShiftRight: 'sprint',
  KeyQ: 'switch',
  Escape: 'pause', KeyP: 'pause',
  KeyM: 'mute',
  Enter: 'confirm',
  KeyE: 'tactic',
};

export function createInput(target) {
  const held = new Set();
  const pressed = new Set();
  const released = new Set();
  const mouse = { x: 0, y: 0, left: false, right: false, leftPressed: false, rightPressed: false, rightReleased: false, leftReleased: false, moved: false, wheel: 0 };

  window.addEventListener('keydown', (event) => {
    const action = KEYMAP[event.code];
    if (!action) return;
    event.preventDefault();
    if (!held.has(action)) pressed.add(action);
    held.add(action);
  });
  window.addEventListener('keyup', (event) => {
    const action = KEYMAP[event.code];
    if (!action) return;
    held.delete(action);
    released.add(action);
  });
  window.addEventListener('blur', () => held.clear());
  target.addEventListener('contextmenu', (event) => event.preventDefault());
  target.addEventListener('pointermove', (event) => {
    mouse.x = event.offsetX;
    mouse.y = event.offsetY;
    mouse.moved = true;
  });
  target.addEventListener('pointerdown', (event) => {
    mouse.x = event.offsetX;
    mouse.y = event.offsetY;
    if (event.button === 0) { mouse.left = true; mouse.leftPressed = true; }
    if (event.button === 2) { mouse.right = true; mouse.rightPressed = true; }
  });
  window.addEventListener('pointerup', (event) => {
    if (event.button === 0) { mouse.left = false; mouse.leftReleased = true; }
    if (event.button === 2) { mouse.right = false; mouse.rightReleased = true; }
  });

  return {
    mouse,
    isDown: (action) => held.has(action),
    wasPressed: (action) => pressed.has(action),
    wasReleased: (action) => released.has(action),
    /** The held direction as a unit vector, or 0,0. */
    direction() {
      let x = 0;
      let y = 0;
      if (held.has('left')) x -= 1;
      if (held.has('right')) x += 1;
      if (held.has('up')) y -= 1;
      if (held.has('down')) y += 1;
      const length = Math.hypot(x, y) || 1;
      return { x: x / length, y: y / length };
    },
    /** Call once a frame after the game has read this frame's presses. */
    endFrame() {
      pressed.clear();
      released.clear();
      mouse.leftPressed = false;
      mouse.rightPressed = false;
      mouse.leftReleased = false;
      mouse.rightReleased = false;
      mouse.moved = false;
    },
  };
}
