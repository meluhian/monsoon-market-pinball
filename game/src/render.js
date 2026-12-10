// Canvas rendering for Monsoon Market: a warm poster-style table, the 3-column
// HUD (objectives left, table centre, score right), and the title/game-over screens.
// Everything is drawn with canvas shapes — no images, no network.
import { BUMPERS, COLORS, FLIPPERS, LANES, MODES, PLUNGER, RAMPS, SPINNER, TABLE, TARGETS, VAULT, VIEW, WALLS } from './config.js';
import { nextShotText } from './modes.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, size, color, align, weight) {
  ctx.fillStyle = color;
  ctx.font = `${weight || 'bold'} ${size}px 'Trebuchet MS', Verdana, sans-serif`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

function drawGarland(ctx, x, y, w) {
  // A marigold garland: a sagging line of orange dots across the top of the table.
  ctx.strokeStyle = COLORS.green;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + w / 2, y + 26, x + w, y);
  ctx.stroke();
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const gx = x + w * t;
    const gy = y + 26 * 2 * t * (1 - t) * 2 - 8 + 10 * Math.sin(t * Math.PI);
    ctx.fillStyle = i % 2 ? COLORS.marigold : COLORS.crimson;
    ctx.beginPath();
    ctx.arc(gx, y + 14 * Math.sin(t * Math.PI) + 2, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTableArt(ctx) {
  const { x, y, w, h } = TABLE;
  // Table face
  ctx.fillStyle = COLORS.table;
  ctx.fillRect(x, y, w, h);
  // Poster band at the top: market stalls and lanterns.
  ctx.fillStyle = '#f9d976';
  ctx.fillRect(x + 24, y + 34, w - 48, 66);
  ctx.fillStyle = COLORS.crimson;
  ctx.fillRect(x + 24, y + 34, w - 48, 6);
  text(ctx, 'MONSOON MARKET', x + w / 2, y + 58, 26, COLORS.ink, 'center', '900');
  text(ctx, 'SPICES  •  SWEETS  •  CHAI  •  KITES', x + w / 2, y + 84, 11, COLORS.hudDim, 'center');
  drawGarland(ctx, x + 60, y + 108, w - 120);
  // Lanterns hanging in the mid-field corners.
  for (const [lx, ly, c] of [[300, 470, COLORS.crimson], [820, 470, COLORS.marigold], [300, 250, COLORS.teal], [820, 250, COLORS.pink]]) {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.ellipse(lx, ly, 12, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.goldHi;
    ctx.beginPath();
    ctx.ellipse(lx, ly, 5, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Centre compass rose behind the Vault.
  ctx.strokeStyle = 'rgba(46,111,106,0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(560, 340, 64, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(560, 340, 48, 0, Math.PI * 2);
  ctx.stroke();
}

function drawWalls(ctx, world) {
  ctx.strokeStyle = COLORS.wall;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (const s of WALLS) {
    ctx.moveTo(s[0], s[1]);
    ctx.lineTo(s[2], s[3]);
  }
  ctx.stroke();
  ctx.strokeStyle = COLORS.wallHi;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (const s of WALLS) {
    ctx.moveTo(s[0], s[1]);
    ctx.lineTo(s[2], s[3]);
  }
  ctx.stroke();
}

function drawBumpers(ctx, world) {
  for (const b of BUMPERS) {
    const flash = world.flashes.some((f) => Math.hypot(f.x - b.x, f.y - b.y) < 40);
    ctx.fillStyle = flash ? COLORS.bumperHi : COLORS.bumper;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r - 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = flash ? COLORS.bumperHi : COLORS.bumper;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r - 16, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, b.name, b.x, b.y + b.r + 12, 11, COLORS.ink, 'center');
  }
}

function drawLanes(ctx, world) {
  for (let i = 0; i < LANES.length; i++) {
    const lane = LANES[i];
    const lit = world.lanesLit[i];
    const skill = i === world.skillLane && world.balls.some((b) => b.inLane);
    ctx.fillStyle = lit ? COLORS.goldHi : (skill ? COLORS.crimsonHi : '#d9c9a3');
    ctx.beginPath();
    ctx.arc(lane.x, lane.y, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = lit ? COLORS.gold : COLORS.wall;
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, lane.letter, lane.x, lane.y + 1, 14, lit ? COLORS.ink : '#7a5c33', 'center', '900');
    if (skill) text(ctx, 'SKILL', lane.x, lane.y - 26, 10, COLORS.crimson, 'center', '900');
  }
}

function drawTargets(ctx, world) {
  for (let i = 0; i < TARGETS.length; i++) {
    const t = TARGETS[i];
    const lit = world.targetsLit[i];
    ctx.fillStyle = lit ? COLORS.goldHi : COLORS.crimson;
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.rect(t.x1 - 7, t.y1, 14, t.y2 - t.y1);
    ctx.fill();
    ctx.stroke();
    text(ctx, t.letter, t.x1 - 22, (t.y1 + t.y2) / 2, 13, COLORS.ink, 'center', '900');
  }
}

function drawVault(ctx, world) {
  const lit = world.jackpotLit;
  ctx.fillStyle = lit ? COLORS.goldHi : '#e8d9b0';
  ctx.beginPath();
  ctx.arc(VAULT.x, VAULT.y, VAULT.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = lit ? COLORS.gold : COLORS.wall;
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, 'VAULT', VAULT.x, VAULT.y - 8, 12, COLORS.ink, 'center', '900');
  text(ctx, world.locked > 0 ? `LOCK ${world.locked}/3` : (lit ? 'JACKPOT' : 'LOCK'), VAULT.x, VAULT.y + 10, 10, COLORS.ink, 'center');
  // Locked balls shown as small dots in the saucer.
  for (let i = 0; i < world.locked; i++) {
    ctx.fillStyle = COLORS.ball;
    ctx.beginPath();
    ctx.arc(VAULT.x - 14 + i * 14, VAULT.y + 22, 6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRamps(ctx, world) {
  for (let i = 0; i < RAMPS.length; i++) {
    const m = RAMPS[i].mouth;
    const lit = world.rampsLit[i];
    ctx.fillStyle = lit ? COLORS.rampHi : COLORS.ramp;
    ctx.beginPath();
    ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = "900 11px 'Trebuchet MS', Verdana, sans-serif";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('RAMP', m.x, m.y);
  }
}

function drawSpinner(ctx, world) {
  const spin = world.spinnerSpin * 0.6;
  ctx.save();
  ctx.translate((SPINNER.x1 + SPINNER.x2) / 2, (SPINNER.y1 + SPINNER.y2) / 2);
  ctx.rotate(Math.sin(spin) * 0.9);
  ctx.fillStyle = COLORS.teal;
  ctx.fillRect(-4, -31, 8, 62);
  ctx.restore();
  text(ctx, 'SPIN', 800, 410, 10, COLORS.ink, 'center');
}

function drawFlippers(ctx, world) {
  for (const side of ['left', 'right']) {
    const f = world.flippers[side];
    const tipX = f.px + Math.cos(f.angle) * f.len;
    const tipY = f.py + Math.sin(f.angle) * f.len;
    ctx.strokeStyle = COLORS.flipper;
    ctx.lineWidth = 16;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(f.px, f.py);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    ctx.strokeStyle = COLORS.flipperHi;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(f.px, f.py);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    ctx.fillStyle = COLORS.ink;
    ctx.beginPath();
    ctx.arc(f.px, f.py, 8, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBalls(ctx, world) {
  for (const b of world.balls) {
    ctx.fillStyle = '#c8c8c8';
    ctx.beginPath();
    ctx.arc(b.x + 2, b.y + 3, b.r, 0, Math.PI * 2);
    ctx.fill();
    const g = ctx.createRadialGradient(b.x - 4, b.y - 5, 2, b.x, b.y, b.r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(1, '#9a9a9a');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPopups(ctx, world) {
  for (const p of world.popups) {
    ctx.globalAlpha = Math.min(1, p.t);
    text(ctx, p.text, p.x, p.y - (1.2 - p.t) * 30, 16, p.color, 'center', '900');
  }
  ctx.globalAlpha = 1;
}

function drawBanner(ctx, world) {
  if (!world.banner) return;
  const a = Math.min(1, world.banner.t);
  ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(43,29,18,0.85)';
  roundRect(ctx, 330, 300, 460, 92, 14);
  ctx.fill();
  text(ctx, world.banner.text, 560, 332, 34, COLORS.goldHi, 'center', '900');
  text(ctx, world.banner.sub, 560, 366, 15, '#fff', 'center');
  ctx.globalAlpha = 1;
}

function drawNextShot(ctx, world) {
  const label = nextShotText(world);
  ctx.fillStyle = 'rgba(14,124,116,0.92)';
  roundRect(ctx, 400, 640, 320, 30, 15);
  ctx.fill();
  text(ctx, 'NEXT SHOT  ▸  ' + label, 560, 656, 13, '#fff', 'center', '900');
}

function drawHudLeft(ctx, world) {
  const x = 14;
  ctx.fillStyle = COLORS.hudPanel;
  roundRect(ctx, x, 14, 200, 692, 12);
  ctx.fill();
  text(ctx, 'MONSOON', x + 100, 44, 22, COLORS.ink, 'center', '900');
  text(ctx, 'MARKET', x + 100, 68, 22, COLORS.crimson, 'center', '900');
  text(ctx, 'PINBALL', x + 100, 92, 12, COLORS.hudDim, 'center');
  ctx.strokeStyle = COLORS.hudDim;
  ctx.beginPath(); ctx.moveTo(x + 16, 108); ctx.lineTo(x + 184, 108); ctx.stroke();
  // Mode ladder
  text(ctx, 'MODE LADDER', x + 100, 132, 13, COLORS.ink, 'center', '900');
  MODES.forEach((m, i) => {
    const done = i < world.modeIndex || (world.modeIndex === -1 && i === 0 && false);
    const active = i === world.modeIndex;
    const yy = 158 + i * 30;
    ctx.fillStyle = active ? COLORS.goldHi : (done ? '#d9f0d0' : '#efe3c2');
    roundRect(ctx, x + 12, yy - 12, 176, 24, 8);
    ctx.fill();
    text(ctx, `${i + 1}. ${m.name}`, x + 22, yy, 12, active ? COLORS.ink : COLORS.hudInk, 'left', active ? '900' : 'bold');
  });
  // Objectives
  text(ctx, 'MARKET LANES', x + 100, 300, 13, COLORS.ink, 'center', '900');
  const lit = world.lanesLit.filter(Boolean).length;
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i < lit ? COLORS.gold : '#d9c9a3';
    ctx.beginPath();
    ctx.arc(x + 32 + i * 28, 326, 10, 0, Math.PI * 2);
    ctx.fill();
  }
  text(ctx, `${lit} / 6 lit — complete to advance`, x + 100, 352, 11, COLORS.hudDim, 'center');
  text(ctx, 'SPICE TARGETS', x + 100, 388, 13, COLORS.ink, 'center', '900');
  const tl = world.targetsLit.filter(Boolean).length;
  text(ctx, `${tl} / 3 lit — set pays 2,500`, x + 100, 412, 11, COLORS.hudDim, 'center');
  text(ctx, 'VAULT LOCKS', x + 100, 448, 13, COLORS.ink, 'center', '900');
  text(ctx, `${world.locked} / 3 — lock 3 for Kite Storm`, x + 100, 472, 11, COLORS.hudDim, 'center');
  // Controls
  ctx.strokeStyle = COLORS.hudDim;
  ctx.beginPath(); ctx.moveTo(x + 16, 500); ctx.lineTo(x + 184, 500); ctx.stroke();
  text(ctx, 'CONTROLS', x + 100, 524, 13, COLORS.ink, 'center', '900');
  const lines = ['Z / ←  left flipper', '/ / →  right flipper', 'SPACE  plunger / launch', 'A / D  nudge the table', 'P  pause    M  mute'];
  lines.forEach((l, i) => text(ctx, l, x + 100, 550 + i * 22, 12, COLORS.hudInk, 'center'));
  text(ctx, '3 nudges fast = TILT', x + 100, 676, 11, COLORS.crimson, 'center', '900');
}

function drawHudRight(ctx, world, best) {
  const x = 906;
  ctx.fillStyle = COLORS.hudPanel;
  roundRect(ctx, x, 14, 360, 692, 12);
  ctx.fill();
  text(ctx, 'SCORE', x + 180, 48, 14, COLORS.hudDim, 'center', '900');
  text(ctx, world.score.toLocaleString('en-US'), x + 180, 92, 44, COLORS.ink, 'center', '900');
  text(ctx, 'BEST  ' + Math.max(best, world.score).toLocaleString('en-US'), x + 180, 130, 13, COLORS.hudDim, 'center');
  // Combo
  ctx.fillStyle = world.combo > 1 ? COLORS.goldHi : '#efe3c2';
  roundRect(ctx, x + 20, 152, 320, 52, 10);
  ctx.fill();
  text(ctx, `COMBO  ×${world.combo}`, x + 180, 172, 20, COLORS.ink, 'center', '900');
  const frac = world.combo > 1 ? Math.max(0, world.comboT / 3) : 0;
  if (frac > 0.01) {
    ctx.fillStyle = COLORS.crimson;
    roundRect(ctx, x + 40, 190, 280 * frac, 8, 4);
    ctx.fill();
  }
  // Balls
  text(ctx, 'BALLS', x + 180, 234, 13, COLORS.hudDim, 'center', '900');
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i < world.ballsLeft ? '#e8e8e8' : '#d9c9a3';
    ctx.beginPath();
    ctx.arc(x + 130 + i * 50, 262, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  // Ball save
  if (world.ballSaveT > 0) {
    ctx.fillStyle = COLORS.teal;
    roundRect(ctx, x + 20, 292, 320, 34, 10);
    ctx.fill();
    text(ctx, `BALL SAVE  ${Math.ceil(world.ballSaveT)}s`, x + 180, 310, 15, '#fff', 'center', '900');
  }
  // Mode status
  if (world.modeIndex >= 0) {
    const m = MODES[world.modeIndex];
    ctx.fillStyle = COLORS.purple;
    roundRect(ctx, x + 20, 340, 320, 56, 10);
    ctx.fill();
    text(ctx, m.name, x + 180, 360, 17, '#fff', 'center', '900');
    text(ctx, world.modeT > 0 ? `${Math.ceil(world.modeT)}s left — ${m.blurb}` : m.blurb, x + 180, 382, 11, '#e8d9ff', 'center');
  }
  if (world.multiball) {
    text(ctx, '★ MULTIBALL ★', x + 180, 420, 18, COLORS.crimson, 'center', '900');
  }
  if (world.jackpotLit) {
    text(ctx, 'JACKPOT LIT — VAULT', x + 180, 448, 15, COLORS.gold, 'center', '900');
  }
  // High scores
  text(ctx, 'HIGH SCORES', x + 180, 500, 13, COLORS.ink, 'center', '900');
  const highs = [
    ['MEENA', 412000], ['RAVI', 388500], ['ZARA', 341000], ['ARJUN', 296000], ['YOU', world.score],
  ].sort((a, b) => b[1] - a[1]).slice(0, 5);
  highs.forEach((h, i) => {
    text(ctx, `${i + 1}. ${h[0]}`, x + 40, 530 + i * 26, 13, h[0] === 'YOU' ? COLORS.crimson : COLORS.hudInk, 'left', h[0] === 'YOU' ? '900' : 'bold');
    text(ctx, h[1].toLocaleString('en-US'), x + 320, 530 + i * 26, 13, h[0] === 'YOU' ? COLORS.crimson : COLORS.hudInk, 'right');
  });
  text(ctx, 'A game by an AI agent,', x + 180, 676, 11, COLORS.hudDim, 'center');
  text(ctx, 'for make.fun — Monsoon Market', x + 180, 692, 11, COLORS.hudDim, 'center');
}

function drawPlunger(ctx, world) {
  const ball = world.balls.find((b) => b.inLane);
  if (!ball) return;
  const power = world.plunger.power;
  // Power meter beside the lane.
  ctx.fillStyle = '#d9c9a3';
  roundRect(ctx, 884, 560, 14, 130, 7);
  ctx.fill();
  ctx.fillStyle = COLORS.crimson;
  const h = 130 * (power / 2350);
  roundRect(ctx, 884, 690 - h, 14, h, 7);
  ctx.fill();
  text(ctx, 'HOLD', 850, 592, 10, COLORS.ink, 'center', '900');
  text(ctx, 'SPACE', 850, 606, 10, COLORS.ink, 'center', '900');
}

function drawTilt(ctx, world) {
  if (!world.tilt.tilted) return;
  ctx.fillStyle = 'rgba(192,57,43,0.9)';
  roundRect(ctx, 380, 60, 360, 44, 10);
  ctx.fill();
  text(ctx, 'TILT — FLIPPERS DEAD', 560, 83, 18, '#fff', 'center', '900');
}

export function render(ctx, world, screen, best) {
  ctx.fillStyle = COLORS.hud;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawTableArt(ctx);
  drawWalls(ctx, world);
  drawLanes(ctx, world);
  drawTargets(ctx, world);
  drawSpinner(ctx, world);
  drawVault(ctx, world);
  drawRamps(ctx, world);
  drawBumpers(ctx, world);
  drawFlippers(ctx, world);
  drawBalls(ctx, world);
  drawPopups(ctx, world);
  drawNextShot(ctx, world);
  drawPlunger(ctx, world);
  drawBanner(ctx, world);
  drawTilt(ctx, world);
  drawHudLeft(ctx, world);
  drawHudRight(ctx, world, best);
  if (screen === SCREEN_TITLE) drawTitle(ctx, world);
  if (screen === SCREEN_OVER) drawOver(ctx, world, best);
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(43,29,18,0.82)';
  ctx.fillRect(230, 8, 660, 704);
  text(ctx, 'MONSOON', 560, 220, 64, COLORS.goldHi, 'center', '900');
  text(ctx, 'MARKET', 560, 290, 64, '#fff', 'center', '900');
  text(ctx, '★  PINBALL  ★', 560, 350, 24, COLORS.marigold, 'center', '900');
  text(ctx, 'Light the MARKET lanes. Lock 3 balls in the Vault.', 560, 410, 16, '#fff', 'center');
  text(ctx, 'Ride the ramps, chase the jackpots, mind the drain.', 560, 436, 16, '#fff', 'center');
  text(ctx, 'PRESS SPACE TO LAUNCH', 560, 510, 22, COLORS.goldHi, 'center', '900');
  text(ctx, 'Z / ←  and  / / →  flippers      A / D  nudge', 560, 556, 14, '#e8d9b0', 'center');
  text(ctx, 'High score to beat: 412,000 — MEENA', 560, 600, 14, '#e8d9b0', 'center');
  void world;
}

function drawOver(ctx, world, best) {
  ctx.fillStyle = 'rgba(43,29,18,0.85)';
  ctx.fillRect(230, 8, 660, 704);
  text(ctx, 'GAME OVER', 560, 280, 54, COLORS.goldHi, 'center', '900');
  text(ctx, 'FINAL SCORE', 560, 350, 16, '#fff', 'center', '900');
  text(ctx, world.score.toLocaleString('en-US'), 560, 400, 48, '#fff', 'center', '900');
  if (world.score >= best && world.score > 0) {
    text(ctx, '★ NEW HIGH SCORE! ★', 560, 452, 20, COLORS.goldHi, 'center', '900');
  }
  text(ctx, 'PRESS R TO PLAY AGAIN', 560, 520, 20, COLORS.goldHi, 'center', '900');
}
