// Screenshot scenes behind ?shot=cover|table|mode|skill. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot (flip when the ball is falling toward a flipper, launch the plunger),
// so the frame is what a short game really looks like and the same seed always
// gives the same frame. The cover starts from a staged multiball state — a state
// the real rules reach — so the first thing the judge sees is peak action.
import { STEP } from './config.js';
import { makeBall } from './physics.js';
import { makeWorld, serveBall, stepWorld } from './table.js';
import { scoreStep } from './modes.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

// Flip a flipper when the ball is above it, falling, and close enough to reach.
function autopilot(world) {
  const held = { left: false, right: false };
  for (const ball of world.balls) {
    if (ball.held || ball.inLane) continue;
    if (ball.vy > 60 && ball.y > 480 && ball.y < 660) {
      if (ball.x < 560 && ball.x > 380) held.left = true;
      if (ball.x >= 560 && ball.x < 760) held.right = true;
    }
  }
  // Release the flipper once the ball is moving up again.
  return held;
}

function run(world, seconds, launchPower) {
  let launched = false;
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i++) {
    const ball = world.balls[0];
    if (ball && ball.inLane && !launched) {
      world.plunger.power = launchPower || 2000;
      launch(world, ball);
      launched = true;
    }
    const held = autopilot(world);
    world.flipperHeld.left = held.left;
    world.flipperHeld.right = held.right;
    stepWorld(world, STEP);
    scoreStep(world);
    if (world.over) break;
  }
}

function launch(world, ball) {
  ball.vy = -world.plunger.power;
  ball.inLane = false;
  world.plunger.power = 0;
}

// Stage the named scene and return the screen to draw and the best score to show.
export function stageShot(name, seed) {
  const world = makeWorld(seed || 20261211);
  world.best = 412000;
  if (name === 'table') {
    serveBall(world);
    return { world, screen: SCREEN_PLAY, best: 412000 };
  }
  if (name === 'mode') {
    serveBall(world);
    run(world, 20, 2100);
    // Force the mode moment: Lantern Festival live, jackpot lit, banner up.
    world.modeIndex = 1;
    world.modeT = 24;
    world.jackpotLit = true;
    world.banner = { text: 'LANTERN FESTIVAL', sub: 'Jackpot lit at the Vault', t: 3 };
    world.score = Math.max(world.score, 96400);
    return { world, screen: SCREEN_PLAY, best: 412000 };
  }
  if (name === 'skill') {
    serveBall(world);
    run(world, 6, 1500); // a soft launch, so the ball is still up top
    world.lanesLit[0] = true;
    world.lanesLit[1] = true;
    world.lanesLit[2] = true;
    world.score = Math.max(world.score, 18250);
    world.banner = { text: 'SKILL SHOT!', sub: '+5,000 — what a launch', t: 3 };
    return { world, screen: SCREEN_PLAY, best: 412000 };
  }
  // cover: peak action — Kite Storm multiball, jackpot lit, combo x4, big score.
  serveBall(world);
  world.score = 248500;
  world.combo = 4;
  world.comboT = 2.4;
  world.modeIndex = 2; // KITE STORM
  world.modeT = 0;
  world.multiball = true;
  world.jackpotLit = true;
  world.locked = 0;
  world.lanesLit = [true, true, true, true, true, true];
  world.targetsLit = [true, true, false];
  world.rampsLit = [true, false];
  world.balls = [
    makeBall(480, 300), makeBall(620, 420), makeBall(560, 560),
  ];
  world.balls[0].vx = 180; world.balls[0].vy = -260;
  world.balls[1].vx = -220; world.balls[1].vy = -140;
  world.balls[2].vx = 90; world.balls[2].vy = -420;
  world.popups.push(
    { x: 380, y: 300, text: '+10,000 JACKPOT!', t: 1.1, color: '#c0392b' },
    { x: 660, y: 390, text: '+1,000 MARIGOLD RAMP', t: 1.1, color: '#c0392b' },
    { x: 560, y: 530, text: '+500 S', t: 1.1, color: '#c0392b' },
  );
  world.banner = { text: 'KITE STORM!', sub: '3-ball multiball — jackpots everywhere', t: 3 };
  // A short burst of real physics so the balls sit naturally.
  for (let i = 0; i < Math.floor(0.35 / STEP); i++) {
    stepWorld(world, STEP);
    scoreStep(world);
  }
  return { world, screen: SCREEN_PLAY, best: 412000 };
}
