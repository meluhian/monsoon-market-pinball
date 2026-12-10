// Scoring rules for Monsoon Market: bumpers, lanes, targets, ramps, spinner,
// vault locks, the mode ladder, combos, ball save, multiball and the drain.
// Every scoring hit refreshes the combo timer; the combo multiplies the points.
import {
  BUMPERS, COMBO_MAX, COMBO_WINDOW, LANES, MODES, RAMPS, SKILL_SHOT_POINTS,
  TARGETS, VAULT,
} from './config.js';
import { makeBall, stepPhysics } from './physics.js';
import { serveBall } from './table.js';

function popup(world, x, y, text, color) {
  world.popups.push({ x, y, text, t: 1.2, color: color || '#c0392b' });
}
function flash(world, x, y) {
  world.flashes.push({ x, y, t: 0.35 });
}

export function award(world, base, x, y, label) {
  const mult = world.combo;
  const points = base * mult;
  world.score += points;
  popup(world, x, y, `+${points.toLocaleString('en-US')}${label ? ' ' + label : ''}`, '#c0392b');
  world.combo = Math.min(COMBO_MAX, world.combo + 1);
  world.comboT = COMBO_WINDOW;
  return points;
}

function completeMarket(world) {
  world.lanesLit.fill(false);
  const next = world.modeIndex + 1;
  if (next >= MODES.length) {
    // Ladder complete: the wizard pays out and the ladder restarts.
    award(world, 25000, 560, 200, 'GRAND BAZAAR!');
    world.banner = { text: 'GRAND BAZAAR!', sub: 'The whole market is yours — 25,000', t: 3 };
    world.modeIndex = -1;
    world.jackpotLit = false;
    return;
  }
  world.modeIndex = next;
  const mode = MODES[next];
  world.modeT = mode.seconds;
  world.banner = { text: mode.name, sub: mode.blurb, t: 2.5 };
  if (mode.name === 'LANTERN FESTIVAL') world.jackpotLit = true;
  if (mode.name === 'KITE STORM') startMultiball(world);
}

function startMultiball(world) {
  world.multiball = true;
  world.locked = 0;
  // Release the locked balls and add fresh ones at the Vault, all kicked out.
  const extra = 3 - world.balls.length;
  for (let i = 0; i < extra; i++) {
    const b = makeBall(VAULT.x + (i - 1) * 24, VAULT.y);
    b.vx = (i - 1) * 240;
    b.vy = -320;
    world.balls.push(b);
  }
  for (const b of world.balls) {
    b.held = false;
    if (b.vx === 0 && b.vy === 0) { b.vx = 200; b.vy = -300; }
  }
  world.banner = { text: 'KITE STORM!', sub: '3-ball multiball — jackpots everywhere', t: 3 };
  world.jackpotLit = true;
}

// Score one step's events. Returns 'drained' when a ball was lost and no ball
// is left in play, 'gameover' when the last ball is gone, else null.
export function scoreStep(world) {
  for (const e of world.events) {
    if (e.type === 'bumper') {
      award(world, e.bumper.points, e.x, e.y - 30, e.bumper.name);
      flash(world, e.x, e.y);
    } else if (e.type === 'sling') {
      award(world, 50, e.x, e.y - 20, 'SLING');
    }
  }
  for (const e of world.sensorEvents) {
    if (e.type === 'lane') {
      const lit = !world.lanesLit[e.index];
      world.lanesLit[e.index] = true;
      if (lit) {
        award(world, 250, e.x, e.y - 24, LANES[e.index].letter);
        // Skill shot: the lit lane right after a launch pays 5,000.
        if (e.index === world.skillLane && world.balls.some((b) => b.inLane === false) && world.time < 8) {
          award(world, SKILL_SHOT_POINTS, e.x, e.y - 48, 'SKILL SHOT!');
          world.banner = { text: 'SKILL SHOT!', sub: '+5,000 — what a launch', t: 2 };
        }
        if (world.lanesLit.every(Boolean)) completeMarket(world);
      }
    } else if (e.type === 'target') {
      if (!world.targetsLit[e.index]) {
        world.targetsLit[e.index] = true;
        // SPICE RUSH (mode 0) doubles target points.
        const base = world.modeIndex === 0 ? TARGETS[e.index].points * 2 : TARGETS[e.index].points;
        award(world, base, e.x + 30, e.y, TARGETS[e.index].letter);
        flash(world, e.x, e.y);
        if (world.targetsLit.every(Boolean)) {
          world.targetsLit.fill(false);
          award(world, 2500, 300, 400, 'SPICE SET!');
          world.nextShot = 'MARIGOLD RAMP';
        }
      }
    } else if (e.type === 'spinner') {
      award(world, 100, e.x + 30, e.y, 'SPIN');
    } else if (e.type === 'vault') {
      const ball = world.balls.find((b) => b.vaulted);
      if (world.jackpotLit) {
        award(world, 10000, VAULT.x, VAULT.y - 44, 'JACKPOT!');
        world.banner = { text: 'JACKPOT!', sub: '+10,000 at the Vault', t: 2.5 };
        world.jackpotLit = false;
        if (ball) { ball.held = true; ball.holdT = 1.0; ball.vaulted = false; }
      } else if (world.locked < 2) {
        world.locked += 1;
        award(world, VAULT.points, VAULT.x, VAULT.y - 44, `LOCK ${world.locked}/3`);
        if (ball) { ball.held = true; ball.holdT = 999; ball.vaulted = false; }
        world.nextShot = 'KITE RAMP';
      } else {
        // Third lock: Kite Storm multiball.
        world.locked = 0;
        if (ball) { ball.held = true; ball.holdT = 0.2; ball.vaulted = false; }
        startMultiball(world);
      }
    } else if (e.type === 'ramp') {
      if (!world.rampsLit[e.index]) {
        world.rampsLit[e.index] = true;
        award(world, RAMPS[e.index].points, e.x, e.y - 24, RAMPS[e.index].name);
        world.nextShot = e.index === 0 ? 'KITE RAMP' : 'MARIGOLD RAMP';
      }
    } else if (e.type === 'drain') {
      return handleDrain(world, e.ball);
    }
  }
  // Ramps re-light after a while so they can be shot again.
  return null;
}

function handleDrain(world, ball) {
  // Ball save: a fresh ball, free, if the save timer is still running.
  if (world.ballSaveT > 0) {
    world.balls = world.balls.filter((b) => b !== ball);
    serveBall(world);
    world.banner = { text: 'BALL SAVED!', sub: 'The market gives you another', t: 2 };
    return 'saved';
  }
  world.balls = world.balls.filter((b) => b !== ball);
  if (world.balls.length > 0) return 'drained'; // multiball continues
  world.ballsLeft -= 1;
  if (world.ballsLeft <= 0) {
    world.over = true;
    return 'gameover';
  }
  // Next ball: reset the mode lights that belong to one ball.
  world.combo = 1;
  world.comboT = 0;
  world.modeIndex = -1;
  world.jackpotLit = false;
  world.rampsLit = [false, false];
  serveBall(world);
  return 'drained';
}

// The "next shot" callout: the lit shot the table is teaching the player to aim for.
export function nextShotText(world) {
  if (world.jackpotLit) return 'JACKPOT — VAULT';
  if (world.locked > 0) return 'LOCK BALL — VAULT';
  if (world.lanesLit.some((l) => !l)) return 'LIGHT MARKET — TOP LANES';
  return world.nextShot;
}
