// Monsoon Market — game loop. Title screen, play, game over; fixed-step physics;
// the plunger charges while Space is held and launches on release. A ?shot=
// query stages a deterministic screenshot scene instead of starting a game.
import { PLUNGER, STEP, VIEW } from './config.js';
import { makeWorld, serveBall, stepWorld, nudge } from './table.js';
import { scoreStep } from './modes.js';
import { render, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { makeInput } from './input.js';
import { ensureAudio, setMuted, isMuted, sfx } from './audio.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seed = parseInt(params.get('seed') || '20261211', 10);

const canvas = document.querySelector('canvas');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');

let best = 412000;
let world = makeWorld(seed);
let screen = SCREEN_TITLE;
let paused = false;
const input = makeInput();

function newGame() {
  world = makeWorld((seed + Math.floor(Math.random() * 100000)) >>> 0);
  world.best = best;
  serveBall(world);
  screen = SCREEN_PLAY;
  paused = false;
}

function launchBall() {
  const ball = world.balls.find((b) => b.inLane);
  if (!ball) return;
  ball.vy = -world.plunger.power;
  ball.inLane = false;
  world.plunger.power = 0;
  sfx('launch');
}

function update(dt) {
  if (input.consume('KeyP')) paused = !paused;
  if (input.consume('KeyM')) setMuted(!isMuted());
  if (input.consume('KeyR') && screen === SCREEN_OVER) { newGame(); return; }
  if (paused || screen !== SCREEN_PLAY) return;

  // Plunger: hold Space to charge, release to launch.
  const laneBall = world.balls.find((b) => b.inLane);
  if (laneBall) {
    if (input.plunger) {
      world.plunger.power = Math.min(PLUNGER.maxPower, world.plunger.power + 2600 * dt);
      world.plunger.charging = true;
    } else if (world.plunger.charging) {
      world.plunger.power = Math.max(PLUNGER.minPower, world.plunger.power);
      launchBall();
      world.plunger.charging = false;
    }
  }

  // Nudges (A/D/W). The table module tilts on abuse.
  if (input.consume('KeyA')) nudge(world, -1, 0);
  if (input.consume('KeyD')) nudge(world, 1, 0);
  if (input.consume('KeyW')) nudge(world, 0, -1);

  world.flipperHeld.left = input.left;
  world.flipperHeld.right = input.right;

  const before = world.score;
  stepWorld(world, dt);
  const result = scoreStep(world);
  // Sound for the step's events.
  for (const e of world.events) {
    if (e.type === 'bumper') sfx('bumper');
    else if (e.type === 'sling') sfx('sling');
  }
  for (const e of world.sensorEvents) {
    if (e.type === 'lane') sfx('lane');
    else if (e.type === 'target') sfx('target');
    else if (e.type === 'ramp') sfx('ramp');
    else if (e.type === 'vault') sfx(world.jackpotLit ? 'jackpot' : 'mode');
    else if (e.type === 'drain') sfx(world.ballSaveT > 0 ? 'save' : 'drain');
  }
  if (world.events.some((e) => e.type === 'flipper')) sfx('flipper');
  if (result === 'gameover' || world.over) {
    best = Math.max(best, world.score);
    screen = SCREEN_OVER;
  }
  void before;
}

let last = performance.now();
let acc = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += dt;
  while (acc >= STEP) {
    update(STEP);
    acc -= STEP;
  }
  render(ctx, world, screen, best);
  requestAnimationFrame(frame);
}

if (shotName) {
  // Screenshot mode: stage the scene once, draw it, and signal readiness.
  const staged = stageShot(shotName, seed);
  world = staged.world;
  screen = staged.screen;
  best = staged.best;
  render(ctx, world, screen, best);
  window.__shotReady = true;
} else {
  // Title screen: pressing Space starts a game.
  const startOnSpace = (e) => {
    if (e.code === 'Space' && screen === SCREEN_TITLE) {
      ensureAudio();
      newGame();
      e.preventDefault();
    }
  };
  window.addEventListener('keydown', startOnSpace);
  render(ctx, world, screen, best);
  requestAnimationFrame(frame);
}
