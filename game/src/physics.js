// Fixed-timestep circle physics for the pinball table: gravity, wall segments,
// bumper circles, slingshots and rotating flippers. No libraries, no network.
import { BALL_R, GRAVITY, STEP, SUBSTEPS, WALLS, BUMPERS, FLIPPERS } from './config.js';

export function makeBall(x, y) {
  return { x, y, vx: 0, vy: 0, r: BALL_R, held: false, holdT: 0 };
}

// Closest point on segment (x1,y1)-(x2,y2) to (px,py); returns [cx, cy, t].
function closestOnSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return [x1 + dx * t, y1 + dy * t, t];
}

// Reflect the ball off a static segment. Returns true on a hit.
function collideSegment(ball, seg, events) {
  const [cx, cy] = closestOnSegment(ball.x, ball.y, seg[0], seg[1], seg[2], seg[3]);
  let dx = ball.x - cx, dy = ball.y - cy;
  let d = Math.hypot(dx, dy);
  if (d >= ball.r || d === 0) return false;
  dx /= d; dy /= d;
  const vn = ball.vx * dx + ball.vy * dy;
  if (vn < 0) {
    const bounce = seg[4] ?? 0.35;
    ball.vx -= (1 + bounce) * vn * dx;
    ball.vy -= (1 + bounce) * vn * dy;
    if (events) events.push({ type: 'wall', x: cx, y: cy, speed: -vn });
  }
  ball.x = cx + dx * ball.r;
  ball.y = cy + dy * ball.r;
  return true;
}

// Bounce off a bumper circle; a hard hit kicks the ball away and scores.
function collideBumper(ball, bumper, events) {
  const dx = ball.x - bumper.x, dy = ball.y - bumper.y;
  const d = Math.hypot(dx, dy);
  const min = ball.r + bumper.r;
  if (d >= min || d === 0) return false;
  const nx = dx / d, ny = dy / d;
  const vn = ball.vx * nx + ball.vy * ny;
  const kick = 620; // bumpers always throw the ball back, hard
  if (vn < 0) {
    ball.vx = nx * kick + ball.vx * 0.15;
    ball.vy = ny * kick + ball.vy * 0.15;
    if (events) events.push({ type: 'bumper', bumper, x: bumper.x, y: bumper.y, speed: -vn });
  }
  ball.x = bumper.x + nx * min;
  ball.y = bumper.y + ny * min;
  return true;
}

// A flipper is a rotating segment from its pivot. `angle` is its current angle,
// `angVel` its angular velocity (rad/s). Contact adds the surface velocity at the
// contact point, so a rising flipper throws the ball up the table.
function flipperTip(f) {
  return { x: f.px + Math.cos(f.angle) * f.len, y: f.py + Math.sin(f.angle) * f.len };
}
function collideFlipper(ball, f, events) {
  const tip = flipperTip(f);
  const [cx, cy, t] = closestOnSegment(ball.x, ball.y, f.px, f.py, tip.x, tip.y);
  let dx = ball.x - cx, dy = ball.y - cy;
  let d = Math.hypot(dx, dy);
  if (d >= ball.r || d === 0) return false;
  dx /= d; dy /= d;
  // Surface velocity at the contact point from the flipper's rotation.
  const rx = cx - f.px, ry = cy - f.py;
  const svx = -f.angVel * ry, svy = f.angVel * rx;
  const relVx = ball.vx - svx, relVy = ball.vy - svy;
  const vn = relVx * dx + relVy * dy;
  if (vn < 0) {
    const bounce = 0.25;
    ball.vx -= (1 + bounce) * vn * dx;
    ball.vy -= (1 + bounce) * vn * dy;
    // A rising flipper adds its snap to the ball.
    if (f.angVel !== 0) {
      ball.vx += svx * 0.55;
      ball.vy += svy * 0.55;
    }
    if (events) events.push({ type: 'flipper', x: cx, y: cy, speed: -vn });
  }
  ball.x = cx + dx * ball.r;
  ball.y = cy + dy * ball.r;
  return true;
}

// Slingshot faces are WALLS indices 32-33 (left) and 34-35 (right).
export function isSlingWall(index) {
  return index >= 32 && index <= 35;
}

export function stepBall(ball, flippers, events, dt) {
  ball.vy += GRAVITY * dt;
  // Light air drag so the ball never gains energy forever.
  ball.vx *= 0.9995;
  ball.vy *= 0.9995;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  for (let i = 0; i < WALLS.length; i++) {
    if (collideSegment(ball, WALLS[i], events) && isSlingWall(i)) {
      // Sling kick: down and toward the same side's flipper.
      const left = i <= 33;
      ball.vx += (left ? -260 : 260);
      ball.vy += 180;
      if (events) events.push({ type: 'sling', side: left ? 'left' : 'right', x: ball.x, y: ball.y, speed: 300 });
    }
  }
  for (const b of BUMPERS) collideBumper(ball, b, events);
  collideFlipper(ball, flippers.left, events);
  collideFlipper(ball, flippers.right, events);
}

// Advance one fixed step: move the flippers toward their target angles, then
// move every live ball in substeps.
export function stepPhysics(world, dt) {
  const sub = dt / SUBSTEPS;
  for (const side of ['left', 'right']) {
    const f = world.flippers[side];
    const target = world.flipperHeld[side] && !world.tilted ? FLIPPERS[side].up : FLIPPERS[side].rest;
    const speed = 22; // rad/s — flippers snap
    const diff = target - f.angle;
    const step = Math.max(-speed * dt, Math.min(speed * dt, diff));
    f.angVel = step / dt;
    f.angle += step;
    if (Math.abs(diff) < 0.001) f.angVel = 0;
  }
  for (const ball of world.balls) {
    if (ball.held) {
      ball.holdT -= dt;
      continue;
    }
    for (let s = 0; s < SUBSTEPS; s++) {
      stepBall(ball, world.flippers, world.events, sub);
    }
  }
  void STEP;
}
