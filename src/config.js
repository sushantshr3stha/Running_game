/**
 * Central configuration for SHEESH RUNNER.
 *
 * EASY SWAP GUIDE:
 * 1. To replace the default meme character face, drop your PNG/JPG/SVG/WebP into
 *    `public/assets/skins/` and change `DEFAULT_CHARACTER_IMAGE` (or any skin's `image`) below.
 * 2. To replace any sound effect or music track, drop your WAV/MP3/OGG into
 *    `public/assets/audio/` and change its path in `AUDIO_CONFIG`.
 */

export const DEFAULT_CHARACTER_IMAGE = '/assets/skins/sheesh-bro.svg';

export const SKINS = [
  {
    id: 'sheesh-bro',
    name: 'Sheesh Bro',
    tagline: 'Certified cool guy',
    image: DEFAULT_CHARACTER_IMAGE,
    price: 0,
    bodyColor: '#2563eb', // hoodie blue
    accentColor: '#facc15', // gold trim
    shoeColor: '#ef4444',
  },
  {
    id: 'bruh-head',
    name: 'Bruh Guy',
    tagline: 'Not even mad, just disappointed',
    image: '/assets/skins/bruh-head.svg',
    price: 80,
    bodyColor: '#dc2626',
    accentColor: '#fef08a',
    shoeColor: '#111827',
  },
  {
    id: 'drip-cat',
    name: 'Drip Cat',
    tagline: 'Nine lives, zero chill',
    image: '/assets/skins/drip-cat.svg',
    price: 160,
    bodyColor: '#06b6d4',
    accentColor: '#fb923c',
    shoeColor: '#ffffff',
  },
  {
    id: 'sus-goblin',
    name: 'Sus Goblin',
    tagline: 'Acting kinda weird ngl',
    image: '/assets/skins/sus-goblin.svg',
    price: 260,
    bodyColor: '#65a30d',
    accentColor: '#f472b6',
    shoeColor: '#1f2937',
  },
  {
    id: 'giga-cube',
    name: 'Giga Cube',
    tagline: 'Absolute jawline legend',
    image: '/assets/skins/giga-cube.svg',
    price: 450,
    bodyColor: '#7c3aed',
    accentColor: '#fde047',
    shoeColor: '#f97316',
  },
];

export const AUDIO_CONFIG = {
  jump: '/assets/audio/jump.wav',
  slide: '/assets/audio/slide.wav',
  lane: '/assets/audio/lane.wav',
  coin: '/assets/audio/coin.wav',
  powerup: '/assets/audio/powerup.wav',
  crash: '/assets/audio/crash.wav',
  shieldBreak: '/assets/audio/shield-break.wav',
  vineBoom: '/assets/audio/vine-boom.wav',
  whooshThrow: '/assets/audio/whoosh-throw.wav',
  cameraFlash: '/assets/audio/camera-flash.wav',
  badCoin: '/assets/audio/bad-coin.wav',
  bruhSfx: '/assets/audio/bruh-sfx.wav',
  caughtHorn: '/assets/audio/caught-horn.wav',
  voiceShout: '/assets/audio/voice-shout.wav',
  bgm: '/assets/audio/bgm.wav',
  volumes: {
    jump: 0.45,
    slide: 0.35,
    lane: 0.25,
    coin: 0.38,
    powerup: 0.55,
    crash: 0.65,
    shieldBreak: 0.55,
    vineBoom: 0.72,
    whooshThrow: 0.48,
    cameraFlash: 0.55,
    badCoin: 0.55,
    bruhSfx: 0.45,
    caughtHorn: 0.62,
    voiceShout: 0.38,
    bgm: 0.24,
  },
};

export const GAME_CONFIG = {
  // Track & lanes (laneIndex: 0 = left, 1 = center, 2 = right)
  laneWidth: 2.9,
  laneCount: 3,
  laneSwitchSpeed: 18, // frame-rate-independent smoothing rate toward target lane X
  lanes: [-1, 0, 1], // x offset multipliers for laneIndex 0, 1, 2
  trackWidth: 10.6,
  segmentLength: 28,
  segmentCount: 8,

  // Speed & progression (units per second)
  baseSpeed: 21,
  maxSpeed: 54,
  speedIncreasePerSec: 0.42,

  // Player physics
  laneSwitchDuration: 0.13, // seconds (GSAP tween)
  jumpHeight: 3.15,
  jumpDuration: 0.62, // seconds
  slideDuration: 0.68, // seconds
  playerHitbox: {
    halfWidth: 0.56,
    standHeight: 2.05,
    slideHeight: 0.85,
    halfDepth: 0.48,
  },

  // Spawning & pooling
  spawnZ: -128,
  despawnZ: 18,
  minObstacleGap: 17,
  maxObstacleGap: 29,
  coinStreakThreshold: 8,
  coinScoreValue: 5,
  distanceScoreMultiplier: 2.2,

  // Power-ups (seconds)
  powerUpDuration: {
    magnet: 9,
    shield: 12,
    double: 10,
  },
  magnetRadius: 9.5,
  magnetPullSpeed: 28,

  // Object pool sizes
  pools: {
    lowBarrier: 14,
    highBarrier: 12,
    fullBlock: 16,
    coin: 90,
    powerUp: 6,
    slipper: 8,
    parcel: 8,
    chalk: 10,
    rentCoin: 12,
  },

  // Visual theme (bright sunny meme city)
  fogColor: 0x7dd3fc,
  fogNear: 38,
  fogFar: 138,
  skyColor: 0x38bdf8,
};

export const MEME_TEXT = {
  crash: ['BRUH', 'BONK!', 'WASTED', 'OOF!', 'RIP BOZO'],
  streak: ['SHEESH!', 'SHEEEESH!', 'BUSSIN!', 'NO CAP!', 'GOATED!'],
  powerup: ['NICE!', 'LESGOOO!', 'BIG W!', 'OP!', 'CLUTCH!'],
  shieldSave: ['SAVED!', 'NOT TODAY!', 'CLUTCH!', 'NOPE!'],
  speedUp: ['FASTER!', 'ZOOOM!', 'NYOOM!'],
  gameOverTitle: 'Skill Issue',
  billboardWords: [
    { text: 'SHEESH!', bg: '#facc15', fg: '#111827' },
    { text: 'NO CAP', bg: '#f43f5e', fg: '#ffffff' },
    { text: 'BONK', bg: '#8b5cf6', fg: '#fef08a' },
    { text: 'BIG W', bg: '#10b981', fg: '#111827' },
    { text: 'TOUCH GRASS', bg: '#38bdf8', fg: '#111827' },
    { text: 'DRIP 100', bg: '#fb923c', fg: '#111827' },
    { text: 'BRUH HQ', bg: '#ef4444', fg: '#ffffff' },
  ],
};

export const STORAGE_KEY = 'sheesh_runner_save_v1';
