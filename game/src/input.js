// Keyboard + mouse input. Left flipper: Z or Left arrow (or left half click).
// Right flipper: / or Right arrow (or right half click). Space: plunger.
// Nudge: A/D or arrow keys nudge the table. P pauses, M mutes, R restarts.
export function makeInput() {
  const keys = {};
  const input = {
    left: false, right: false, plunger: false,
    nudgeLeft: false, nudgeRight: false, nudgeUp: false,
    pressed: {}, // keys pressed since last read, for one-shot actions
    keys,
  };
  function down(e) {
    if (e.repeat) return;
    keys[e.code] = true;
    input.pressed[e.code] = true;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    update();
  }
  function up(e) {
    keys[e.code] = false;
    update();
  }
  function update() {
    input.left = !!(keys.KeyZ || keys.ArrowLeft);
    input.right = !!(keys.Slash || keys.ArrowRight || keys.KeyL);
    input.plunger = !!keys.Space;
    input.nudgeLeft = !!keys.KeyA;
    input.nudgeRight = !!keys.KeyD;
    input.nudgeUp = !!keys.KeyW;
  }
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('mousedown', (e) => {
    const rect = document.querySelector('canvas').getBoundingClientRect();
    const x = e.clientX - rect.left;
    if (x < rect.width / 2) input.left = true; else input.right = true;
  });
  window.addEventListener('mouseup', () => { input.left = false; input.right = false; });
  input.consume = (code) => {
    const hit = !!input.pressed[code];
    input.pressed[code] = false;
    return hit;
  };
  input.clearPressed = () => { input.pressed = {}; };
  return input;
}
