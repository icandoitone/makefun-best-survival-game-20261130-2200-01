// Ember Hollow — keyboard and mouse, one small state object. WASD or arrows move,
// the mouse gathers, swings and works the crafting buttons, E gathers the nearest
// node, Q eats a berry, F lights or douses the torch, C builds the campfire, M
// mutes, R restarts after the end. The game reads this, never the DOM events.
export function makeInput() {
  return {
    left: false, right: false, up: false, down: false,
    mouseX: 0, mouseY: 0, mouseDown: false, clicked: false,
    eatPressed: false, gatherPressed: false, torchPressed: false,
    firePressed: false, mutePressed: false, restartPressed: false,
    anyKey: false,
  };
}

const KEY_MAP = {
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
};

export function attachInput(canvas, input) {
  function onKeyDown(e) {
    if (KEY_MAP[e.code]) {
      input[KEY_MAP[e.code]] = true;
      e.preventDefault();
    } else if (e.code === 'KeyE') { input.gatherPressed = true; }
    else if (e.code === 'KeyQ') { input.eatPressed = true; }
    else if (e.code === 'KeyF') { input.torchPressed = true; }
    else if (e.code === 'KeyC') { input.firePressed = true; }
    else if (e.code === 'KeyM') { input.mutePressed = true; }
    else if (e.code === 'KeyR') { input.restartPressed = true; }
    input.anyKey = true;
  }
  function onKeyUp(e) {
    if (KEY_MAP[e.code]) input[KEY_MAP[e.code]] = false;
  }
  function onMouseMove(e) {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = (e.clientX - rect.left) * (canvas.width / rect.width);
    input.mouseY = (e.clientY - rect.top) * (canvas.height / rect.height);
  }
  function onMouseDown(e) {
    onMouseMove(e);
    input.mouseDown = true;
    input.clicked = true;
  }
  function onMouseUp() { input.mouseDown = false; }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
}

// Edge-triggered presses are consumed once per frame by the update loop.
export function consumePresses(input) {
  const pressed = {
    eat: input.eatPressed,
    gather: input.gatherPressed,
    torch: input.torchPressed,
    fire: input.firePressed,
    mute: input.mutePressed,
    restart: input.restartPressed,
    click: input.clicked,
  };
  input.eatPressed = false;
  input.gatherPressed = false;
  input.torchPressed = false;
  input.firePressed = false;
  input.mutePressed = false;
  input.restartPressed = false;
  input.clicked = false;
  input.anyKey = false;
  return pressed;
}
