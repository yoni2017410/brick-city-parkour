// All tunable numbers in one place.
export const PHYS = {
  gravity: 26,
  maxFall: 40,
  runSpeed: 7.5,
  sprintSpeed: 10.5,
  groundAccel: 55,
  groundDecel: 45,
  airAccel: 20,
  jumpVel: 9.5,
  jumpCut: 0.5,          // vertical speed multiplier when jump is released early
  doubleJumpVel: 9.0,
  coyoteTime: 0.12,
  jumpBuffer: 0.15,
  stepHeight: 0.55,      // auto step-up onto curbs and small ledges
  mantleReach: 1.3,      // ledge grab: how far above the feet a ledge can be
  mantleTime: 0.28,
  wallRunTime: 1.1,
  wallRunMinSpeed: 4.5,
  wallRunGravity: 0.22,
  wallJumpOut: 7.5,
  wallJumpUp: 9.0,
  slideTime: 0.8,
  slideBoost: 12.5,
  slideFriction: 6,
  trampolineVel: 17,
  playerW: 0.7,
  playerH: 1.8,
  playerHSlide: 1.0,
  fixedDt: 1 / 120,
};

export const PALETTE = {
  red: 0xe3342f, yellow: 0xf7c948, blue: 0x2f80ed, green: 0x3bb273,
  white: 0xf4f1ea, dark: 0x3a3f47, orange: 0xf2994a, teal: 0x2ec4b6,
  purple: 0x8e6cd8, tan: 0xd9b382, grey: 0x9aa3ad, lime: 0xa7d82f,
};

export const BUILDING_COLORS = ["red", "yellow", "blue", "white", "orange", "teal", "tan", "purple", "green"];

export const QUALITY = {
  low:    { shadows: false, shadowMap: 0,    pixelRatio: 0.85, fogFar: 150, studSegments: 6,  anisotropy: 1 },
  medium: { shadows: true,  shadowMap: 1024, pixelRatio: 1.25, fogFar: 230, studSegments: 8,  anisotropy: 4 },
  high:   { shadows: true,  shadowMap: 2048, pixelRatio: 2.0,  fogFar: 320, studSegments: 12, anisotropy: 8 },
};

export const CITY = {
  seed: 7,
  blocks: 6,          // blocks per side
  blockSize: 24,      // land per block (m)
  road: 8,            // road width (m)
  waterMargin: 60,
};
