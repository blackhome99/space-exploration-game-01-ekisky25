// Input. One job: keyboard and mouse state, plus the click-to-fly target.

export function createInput() {
  return {
    keys: new Set(),
    pressed: new Set(), // keys pressed since last frame (edge-triggered)
    mouse: { x: 0, y: 0, down: false, clicked: false, clickX: 0, clickY: 0 },
    navTarget: null,
  };
}

export function attachInput(input, canvas, callbacks) {
  const onKeyDown = (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
      e.preventDefault();
    }
    if (!input.keys.has(k)) input.pressed.add(k);
    input.keys.add(k);
    if (callbacks.onKey) callbacks.onKey(k, true);
  };
  const onKeyUp = (e) => {
    const k = e.key.toLowerCase();
    input.keys.delete(k);
    if (callbacks.onKey) callbacks.onKey(k, false);
  };
  const toLocal = (e) => {
    const r = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) * (canvas.width / r.width),
      y: (e.clientY - r.top) * (canvas.height / r.height),
    };
  };
  const onMouseMove = (e) => {
    const p = toLocal(e);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
  };
  const onMouseDown = (e) => {
    const p = toLocal(e);
    input.mouse.down = true;
    input.mouse.clicked = true;
    input.mouse.clickX = p.x;
    input.mouse.clickY = p.y;
    if (callbacks.onClick) callbacks.onClick(p.x, p.y);
  };
  const onMouseUp = () => {
    input.mouse.down = false;
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  return () => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    canvas.removeEventListener('mousemove', onMouseMove);
    canvas.removeEventListener('mousedown', onMouseDown);
    window.removeEventListener('mouseup', onMouseUp);
  };
}

// Merge keys + autopilot into one flight input for the ship.
export function flightInput(input, ship, camera, viewW, viewH) {
  const k = input.keys;
  let thrust = k.has('w') || k.has('arrowup');
  let brake = k.has('s') || k.has('arrowdown') || k.has(' ');
  let turn = 0;
  if (k.has('a') || k.has('arrowleft')) turn -= 1;
  if (k.has('d') || k.has('arrowright')) turn += 1;
  const boost = k.has('shift');

  // Mouse autopilot: steer toward the clicked point until close, or until
  // the pilot takes the stick again.
  const nav = input.navTarget;
  if (nav && !thrust && !brake && turn === 0) {
    const dx = nav.x - ship.x;
    const dy = nav.y - ship.y;
    const d = Math.hypot(dx, dy);
    if (d < 70) {
      input.navTarget = null;
    } else {
      const want = Math.atan2(dy, dx);
      let diff = want - ship.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      turn = Math.max(-1, Math.min(1, diff * 2.2));
      thrust = Math.abs(diff) < 0.6;
    }
  }
  // Any manual key cancels the autopilot.
  if (thrust || brake || turn !== 0) input.navTarget = null;
  return { thrust, brake, turn, boost };
}

export function endFrame(input) {
  input.pressed.clear();
  input.mouse.clicked = false;
}
