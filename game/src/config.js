// Floodlight FC: every tuning number in one place. Distances are metres, times seconds.

export const PITCH = {
  length: 96,
  width: 60,
  goalHalfWidth: 3.7,
  goalHeight: 2.45,
  goalDepth: 2.2,
  boxDepth: 15,
  boxHalfWidth: 17,
  sixDepth: 5,
  sixHalfWidth: 8,
  spot: 10.5,
  circle: 8.2,
  apron: 7, // grass beyond the lines, before the ad boards
};

export const STEP = 1 / 60;

export const PLAYER = {
  radius: 0.55,
  jog: 6.2,
  sprint: 8.6,
  accel: 26,
  controlReach: 1.05,
  tackleReach: 1.6,
  slideReach: 2.8,
  slideSpeed: 11,
  slideTime: 0.55,
  staminaDrain: 0.16, // per second sprinting
  staminaRegen: 0.07,
  tiredBelow: 0.25,
};

export const BALL = {
  radius: 0.22,
  gravity: 18,
  groundFriction: 1.15, // velocity fraction lost per second, rolling
  airDrag: 0.12,
  bounce: 0.5,
  passSpeedMin: 13,
  passSpeedMax: 23,
  shotSpeedMin: 18,
  shotSpeedMax: 33,
  chargeTime: 0.9,
};

export const KEEPER = {
  reach: 1.9,
  diveSpeed: 9,
  holdTime: 1.2,
};

export const MATCH = {
  lengths: [2, 4, 6], // real minutes for 90 match minutes
  defaultLength: 1,
  kickoffDelay: 1.4,
  restartDelay: 1.1,
  celebrateTime: 3.2,
};

export const DIFFICULTY = [
  { name: 'Amateur', aiSpeed: 0.86, reaction: 0.42, tackleWin: 0.32, shotError: 0.16, keeper: 0.55 },
  { name: 'Pro', aiSpeed: 0.95, reaction: 0.26, tackleWin: 0.45, shotError: 0.1, keeper: 0.7 },
  { name: 'Legend', aiSpeed: 1.03, reaction: 0.14, tackleWin: 0.58, shotError: 0.06, keeper: 0.82 },
];

// Seven a side. x is depth from own goal line as a share of the half (0 = own line, 1 = halfway),
// y is across as a share of the width. Attack shifts these forward.
export const FORMATION = [
  { role: 'GK', x: 0.05, y: 0.5 },
  { role: 'DF', x: 0.38, y: 0.3 },
  { role: 'DF', x: 0.38, y: 0.7 },
  { role: 'MF', x: 0.72, y: 0.18 },
  { role: 'MF', x: 0.66, y: 0.5 },
  { role: 'MF', x: 0.72, y: 0.82 },
  { role: 'FW', x: 0.94, y: 0.5 },
];
