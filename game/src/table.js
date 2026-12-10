// The world: balls, flippers, sensors and per-ball state. One step advances the
// physics and then reads every sensor (lanes, targets, spinner, vault, ramps,
// drain, plunger) into events the modes module scores.
import {
  BALL_SAVE_SECONDS, BUMPERS, DRAIN_Y, FLIPPERS, LANES, LANE_R, MODES, PLUNGER,
  RAMPS, SPINNER, STEP, TARGETS, VAULT,
} from './config.js';
import { makeBall, stepPhysics } from './physics.js';
import { mulberry32 } from './random.js';

export function makeWorld(seed) {
  const rng = mulberry32(seed);
  return {
    rng, seed,
    balls: [], // live balls (1 during normal play, up to 3 in multiball)
    ballsLeft: 3, // balls remaining including the one in play
    flippers: {
      left: { px: FLIPPERS.left.px, py: FLIPPERS.left.py, len: FLIPPERS.left.len, angle: FLIPPERS.left.rest, angVel: 0 },
      right: { px: FLIPPERS.right.px, py: FLIPPERS.right.py, len: FLIPPERS.right.len, angle: FLIPPERS.right.rest, angVel: 0 },
    },
    flipperHeld: { left: false, right: false },
    events: [], // physics events this step (wall, bumper, flipper, sling)
    sensorEvents: [], // sensor events this step (lane, target, spinner, vault, ramp, drain)
    plunger: { power: 0, charging: false },
    ballSaveT: 0, // seconds of ball save left
    tilt: { count: 0, windowT: 0, tilted: false, tiltT: 0 },
    locked: 0, // balls locked in the Vault
    multiball: false,
    time: 0,
    over: false,
    // scoring state lives here so render + modes read one place
    score: 0, best: 0,
    combo: 1, comboT: 0, // combo multiplier and seconds left on its timer
    lanesLit: new Array(LANES.length).fill(false),
    targetsLit: new Array(TARGETS.length).fill(false),
    rampsLit: [false, false],
    modeIndex: -1, // -1 = no mode running; 0..3 = MODES[modeIndex]
    modeT: 0,
    jackpotLit: false,
    skillLane: 0, // which MARKET lane the skill shot is lit on (set at launch)
    popups: [], // floating score texts {x, y, text, t, color}
    flashes: [], // lit-target flashes {x, y, t}
    banner: null, // big centre banner {text, sub, t}
    nextShot: 'MARIGOLD RAMP', // the lit next-shot callout on the playfield
    spinnerSpin: 0,
  };
}

// Put a fresh ball in the shooter lane, ready for the plunger.
export function serveBall(world) {
  const ball = makeBall(PLUNGER.x, PLUNGER.y);
  ball.inLane = true;
  world.balls = [ball];
  world.ballSaveT = BALL_SAVE_SECONDS;
  world.skillLane = Math.floor(world.rng() * LANES.length);
  return ball;
}

function dist2(ax, ay, bx, by) {
  const dx = ax - bx, dy = ay - by;
  return dx * dx + dy * dy;
}

// Read every sensor after the physics step. Sensors are circles/segments the ball
// passes through; each one fires at most once per pass (a small cooldown per sensor).
function readSensors(world) {
  const out = world.sensorEvents;
  for (const ball of world.balls) {
    if (ball.held || ball.inLane) continue;
    // Rollover lanes
    for (let i = 0; i < LANES.length; i++) {
      const lane = LANES[i];
      if (dist2(ball.x, ball.y, lane.x, lane.y) < (LANE_R + 11) * (LANE_R + 11)) {
        if (!ball['lane' + i]) {
          ball['lane' + i] = true;
          out.push({ type: 'lane', index: i, x: lane.x, y: lane.y });
        }
      } else ball['lane' + i] = false;
    }
    // Standup targets (short segments on the left wall)
    for (let i = 0; i < TARGETS.length; i++) {
      const t = TARGETS[i];
      const mx = (t.x1 + t.x2) / 2, my = (t.y1 + t.y2) / 2;
      if (dist2(ball.x, ball.y, mx, my) < 26 * 26 && !ball['target' + i]) {
        ball['target' + i] = true;
        out.push({ type: 'target', index: i, x: mx, y: my });
      } else if (dist2(ball.x, ball.y, mx, my) > 34 * 34) ball['target' + i] = false;
    }
    // Spinner
    const sx = (SPINNER.x1 + SPINNER.x2) / 2, sy = (SPINNER.y1 + SPINNER.y2) / 2;
    if (Math.abs(ball.x - sx) < 16 && ball.y > SPINNER.y1 && ball.y < SPINNER.y2 && ball.vx !== 0) {
      if (!ball.spun || world.time - ball.spun > 0.25) {
        ball.spun = world.time;
        world.spinnerSpin = Math.min(10, world.spinnerSpin + 1);
        out.push({ type: 'spinner', x: sx, y: sy });
      }
    }
    // Vault saucer
    if (dist2(ball.x, ball.y, VAULT.x, VAULT.y) < VAULT.r * VAULT.r) {
      if (!ball.vaulted) {
        ball.vaulted = true;
        out.push({ type: 'vault', x: VAULT.x, y: VAULT.y });
      }
    } else ball.vaulted = false;
    // Ramp mouths
    for (let i = 0; i < RAMPS.length; i++) {
      const m = RAMPS[i].mouth;
      if (dist2(ball.x, ball.y, m.x, m.y) < m.r * m.r) {
        if (!ball['ramp' + i]) {
          ball['ramp' + i] = true;
          out.push({ type: 'ramp', index: i, x: m.x, y: m.y });
        }
      } else ball['ramp' + i] = false;
    }
    // Drain
    if (ball.y > DRAIN_Y) out.push({ type: 'drain', ball });
  }
}

// One fixed step of the whole world: physics, sensors, timers.
export function stepWorld(world, dt) {
  world.events.length = 0;
  world.sensorEvents.length = 0;
  stepPhysics(world, dt);
  world.time += dt;
  // A ball that fell back into the shooter lane and came to rest is back on the
  // plunger: mark it so the player can launch it again.
  for (const ball of world.balls) {
    if (!ball.inLane && !ball.held && ball.x > 832 && ball.x < 868 && ball.y > 600
      && Math.abs(ball.vx) < 60 && Math.abs(ball.vy) < 60) {
      ball.inLane = true;
      ball.vx = 0;
      ball.vy = 0;
    }
  }
  // A held ball whose hold time ran out is kicked out of the Vault.
  for (const ball of world.balls) {
    if (ball.held && ball.holdT <= 0) {
      ball.held = false;
      ball.vx = (world.rng() < 0.5 ? -1 : 1) * 320;
      ball.vy = -260;
    }
  }
  // Stuck-ball rescue: a ball wedged on a wall corner at near-zero speed gets a
  // small shove toward the centre, so the game can never soft-lock.
  for (const ball of world.balls) {
    if (ball.held || ball.inLane) { ball.stuckT = 0; continue; }
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed < 30) {
      ball.stuckT = (ball.stuckT || 0) + dt;
      if (ball.stuckT > 2) {
        ball.vx += ball.x < 560 ? 140 : -140;
        ball.vy -= 160;
        ball.stuckT = 0;
      }
    } else ball.stuckT = 0;
  }
  readSensors(world);
  // Timers
  if (world.ballSaveT > 0) world.ballSaveT -= dt;
  if (world.comboT > 0) {
    world.comboT -= dt;
    if (world.comboT <= 0) world.combo = 1;
  }
  if (world.modeT > 0) {
    world.modeT -= dt;
    if (world.modeT <= 0) {
      world.modeIndex = -1;
      world.jackpotLit = false;
    }
  }
  if (world.tilt.tiltT > 0) {
    world.tilt.tiltT -= dt;
    if (world.tilt.tiltT <= 0) world.tilt.tilted = false;
  }
  if (world.tilt.windowT > 0) {
    world.tilt.windowT -= dt;
    if (world.tilt.windowT <= 0) world.tilt.count = 0;
  }
  for (const p of world.popups) p.t -= dt;
  world.popups = world.popups.filter((p) => p.t > 0);
  for (const f of world.flashes) f.t -= dt;
  world.flashes = world.flashes.filter((f) => f.t > 0);
  if (world.banner) {
    world.banner.t -= dt;
    if (world.banner.t <= 0) world.banner = null;
  }
  if (world.spinnerSpin > 0) world.spinnerSpin = Math.max(0, world.spinnerSpin - dt * 2);
  void STEP;
}

// Nudge the table: shifts every ball a little. Too many nudges in the window tilts.
export function nudge(world, dx, dy) {
  if (world.tilt.tilted) return;
  for (const ball of world.balls) {
    ball.vx += dx * 260;
    ball.vy += dy * 160;
  }
  world.tilt.count += 1;
  world.tilt.windowT = 2;
  if (world.tilt.count >= 3) {
    world.tilt.tilted = true;
    world.tilt.tiltT = 5;
    world.tilt.count = 0;
    world.banner = { text: 'TILT!', sub: 'Flippers dead — play it cool', t: 2.5 };
  }
}
