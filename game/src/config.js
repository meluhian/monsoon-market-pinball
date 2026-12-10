// Monsoon Market — a bright night-market pinball table.
// All coordinates are canvas pixels. Canvas 1280x720: left panel 0..220 (objectives),
// table 230..890, right panel 900..1280 (score). The table is a portrait playfield
// 660 wide x 704 tall with its origin at (230, 8).
export const VIEW = { width: 1280, height: 720 };
export const TABLE = { x: 230, y: 8, w: 660, h: 704 };
export const STEP = 1 / 120; // fixed physics step, seconds
export const SUBSTEPS = 2; // substeps per STEP (240 Hz)
export const GRAVITY = 1500; // px/s^2, pulls the ball toward the drain
export const BALL_R = 11;
export const FLIPPER_LEN = 74;
export const MAX_BALLS = 3; // balls per game
export const BALL_SAVE_SECONDS = 12;

// Warm poster palette — deliberately not the field's dark-navy neon.
export const COLORS = {
  table: '#f6e7c8', tableEdge: '#8a5a2b', tableInner: '#fdf3dc',
  wall: '#2e6f6a', wallHi: '#57b3a6',
  gold: '#e8a020', goldHi: '#ffd76a', crimson: '#c0392b', crimsonHi: '#ff6b5e',
  teal: '#0e7c74', green: '#2e7d32', cream: '#fff8e7', ink: '#3b2a1a',
  marigold: '#f2a007', pink: '#e84393', purple: '#6c3fb5',
  bumper: '#e84393', bumperHi: '#ff9ecf', sling: '#c0392b',
  lane: '#0e7c74', ramp: '#6c3fb5', rampHi: '#a678ff',
  flipper: '#e8a020', flipperHi: '#ffd76a', ball: '#f5f5f5',
  hud: '#2b1d12', hudPanel: '#fff3d6', hudInk: '#3b2a1a', hudDim: '#8a6d4b',
};

// A wall is a segment [x1, y1, x2, y2, bounce] in canvas coords. bounce is restitution.
function arc(cx, cy, r, a0, a1, n, bounce) {
  const segs = [];
  for (let i = 0; i < n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    const b = a0 + ((a1 - a0) * (i + 1)) / n;
    segs.push([cx + r * Math.cos(a), cy + r * Math.sin(a), cx + r * Math.cos(b), cy + r * Math.sin(b), bounce]);
  }
  return segs;
}

// Table outline: left wall, top arch (centre 560,340 r=310: top at y=30), right wall,
// shooter-lane divider at x=830 curving into the arch.
export const WALLS = [
  [250, 660, 250, 340, 0.35], // left outer wall
  ...arc(560, 340, 310, Math.PI, Math.PI * 2, 24, 0.35), // top arch
  [870, 340, 870, 660, 0.35], // right outer wall
  [830, 660, 830, 340, 0.35], // shooter lane divider (ends at y=340: the ball
  // flies over its top into the playfield after the arch deflects it left)
  [830, 660, 870, 660, 0.2], // shooter lane floor — the ball rests here for the plunger
  // outlane dividers + inlane guides (feed the flippers)
  [310, 540, 310, 620, 0.4],
  [310, 620, 470, 668, 0.4],
  [810, 540, 810, 620, 0.4],
  [810, 620, 650, 668, 0.4],
  // slingshot triangles above the flippers (the lower face kicks the ball)
  [370, 545, 430, 600, 0.55],
  [430, 600, 430, 545, 0.55],
  [750, 545, 690, 600, 0.55],
  [690, 600, 690, 545, 0.55],
  // left ramp channel: mouth (330,430), over the top, exit near (467,220)
  ...arc(560, 430, 230, Math.PI, 5.13, 12, 0.3),
  ...arc(560, 430, 180, Math.PI, 5.13, 12, 0.3),
  // right ramp channel: mouth (790,430), over the top, exit near (467,220) mirrored
  ...arc(560, 430, 230, -1.99, 0, 12, 0.3),
  ...arc(560, 430, 180, -1.99, 0, 12, 0.3),
  // deflector under the arch: a ball coming down the left wall is bounced toward
  // the bumpers instead of dropping straight into an outlane.
  [280, 190, 400, 260, 0.5],
];

// Pop bumpers: {x, y, r, name, points}
export const BUMPERS = [
  { x: 430, y: 250, r: 27, name: 'CHAI', points: 100 },
  { x: 560, y: 205, r: 27, name: 'SPICE', points: 100 },
  { x: 690, y: 250, r: 27, name: 'SWEET', points: 100 },
];

// Rollover lanes across the top, spelling MARKET. Each is a sensor circle.
export const LANES = [
  { x: 330, y: 150, letter: 'M' }, { x: 385, y: 138, letter: 'A' },
  { x: 440, y: 132, letter: 'R' }, { x: 495, y: 130, letter: 'K' },
  { x: 550, y: 132, letter: 'E' }, { x: 605, y: 140, letter: 'T' },
];
export const LANE_R = 15;

// Standup targets on the left wall: S-P-I (spice). Each is a small segment.
export const TARGETS = [
  { x1: 268, y1: 330, x2: 268, y2: 372, letter: 'S', points: 500 },
  { x1: 268, y1: 384, x2: 268, y2: 426, letter: 'P', points: 500 },
  { x1: 268, y1: 438, x2: 268, y2: 480, letter: 'I', points: 500 },
];

// Spinner in the right mid-field: a short segment the ball spins through.
export const SPINNER = { x1: 800, y1: 330, x2: 800, y2: 392, points: 100 };

// The Market Vault: a saucer that catches the ball, holds it, then kicks it out.
// Lock 3 balls here to start Kite Storm multiball.
export const VAULT = { x: 560, y: 340, r: 34, points: 1000 };

// Ramp sensors: ball passing the mouth of a ramp scores and lights it.
export const RAMPS = [
  { name: 'MARIGOLD RAMP', mouth: { x: 330, y: 430, r: 30 }, exit: { x: 610, y: 250 }, points: 1000 },
  { name: 'KITE RAMP', mouth: { x: 790, y: 430, r: 30 }, exit: { x: 510, y: 250 }, points: 1000 },
];

// Flippers: pivots at the bottom of the table. Tips at rest nearly meet (54 px drain gap).
// Angles are canvas angles (y down): left rests pointing down-right, flips up-right.
export const FLIPPERS = {
  left: { px: 470, py: 668, rest: 0.55, up: -0.55, len: FLIPPER_LEN },
  right: { px: 650, py: 668, rest: Math.PI - 0.55, up: Math.PI + 0.55, len: FLIPPER_LEN },
};
// Drain: the gap between the flipper tips. Ball below y=712 is gone.
export const DRAIN_Y = 712;
// Plunger: right shooter lane, x 830..870, ball rests at y 640.
export const PLUNGER = { x: 850, y: 640, minPower: 900, maxPower: 2350 };
// Skill shot: the lit lane at the top after a launch (one of the MARKET lanes).
export const SKILL_SHOT_POINTS = 5000;

// Modes on the ladder, in order. Completing MARKET advances one mode.
export const MODES = [
  { name: 'SPICE RUSH', seconds: 30, blurb: 'All targets pay double' },
  { name: 'LANTERN FESTIVAL', seconds: 30, blurb: 'Jackpot lit at the Vault' },
  { name: 'KITE STORM', seconds: 0, blurb: '3-ball multiball' },
  { name: 'GRAND BAZAAR', seconds: 60, blurb: 'Wizard mode — everything lit' },
];
export const COMBO_WINDOW = 3; // seconds between scoring hits to keep the combo alive
export const COMBO_MAX = 5;
export const TILT_LIMIT = 3; // nudges within the window before a tilt
export const TILT_WINDOW = 2; // seconds
