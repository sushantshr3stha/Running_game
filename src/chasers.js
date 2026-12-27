/**
 * Central configuration for SHEESH RUNNER's Gen Z-style chasers.
 *
 * EASY SWAP GUIDE:
 * - Drop your own PNG/JPG/SVG/WebP into `public/assets/chasers/` and update `image`.
 * - Edit `speed`, `attackInterval`, `specialAttack`, or `speechLines` right here.
 * - All characters are 100% original cartoon archetypes.
 */

export const CHASER_CONFIG = {
  // Distance along Z behind the player (player is at z = 0, chase cam is at z ~ 11.4)
  caughtZ: 0.75, // game over catch position
  stumbleZ: 1.55, // right behind player after 1st stumble
  baseZ: 3.35, // normal visible running position behind player
  farZ: 4.9, // pushed back after power-up / long clean run

  // Timing & recovery
  stumbleWindowSec: 10.0, // 2nd crash within 10s = caught!
  stumbleSlowFactor: 0.74, // temporary speed drop on 1st stumble
  stumbleSlowDuration: 1.15, // seconds slowed
  recoveryDelaySec: 2.0, // time after stumble before chaser slowly drops back
  recoveryRate: 0.28, // Z units/sec the chaser falls back while player runs clean
  powerUpPushback: 1.25, // Z units pushed back on any power-up pickup
  shieldSavePushback: 1.65, // extra pushback when shield eats a hit
  caughtFreezeSec: 1.15, // dramatic freeze-frame + face zoom before Game Over modal

  // Speech bubble cadence (seconds)
  speechMinInterval: 5.5,
  speechMaxInterval: 9.5,
  speechDuration: 2.4,

  // Thrown / spawned attack tuning
  firstAttackDelay: 4.2,
  rentCoinPenalty: 35, // score lost when player accidentally grabs landlord's rent coin
  flashDuration: 1.15, // Influencer ring-light flash fade duration
};

export const GENERAL_CHASER_LINES = [
  "No cap, I'm catching you!",
  "You're so cooked!",
  'Skibidi chase!',
  "Rizz can't save you now!",
  "It's giving... running.",
  'Not the cardio arc!',
  'Bro thinks he escaped 💀',
];

export const BRUH_REACTIONS = [
  'Bruh moment...',
  'Nah that was foul',
  'Pay to win??',
  'Aint no way bro',
  'Side eye. Huge side eye.',
];

export const CAUGHT_TITLES = ["You're Cooked!", 'Skill Issue'];

export const CHASERS = [
  {
    id: 'angry-mom',
    name: 'Angry Mom',
    tagline: 'Precision slipper sniper',
    image: '/assets/chasers/angry-mom.svg',
    price: 0,
    bodyColor: '#ec4899', // vibrant bathrobe pink
    accentColor: '#fde047', // curler yellow
    shoeColor: '#db2777',
    speed: 1.0,
    specialAttack: 'slipper',
    attackInterval: 5.4,
    speechLines: [
      'Take off your shoes in the house!',
      'Wait till I catch you with this slipper!',
      'Who ate the last snack?!',
      'I counted to THREE!',
      ...GENERAL_CHASER_LINES,
    ],
  },
  {
    id: 'influencer',
    name: 'Clout Queen',
    tagline: 'Ring light flashbang menace',
    image: '/assets/chasers/influencer.svg',
    price: 0,
    bodyColor: '#a855f7', // neon lilac hoodie
    accentColor: '#22d3ee', // cyan ring light glow
    shoeColor: '#ffffff',
    speed: 0.96,
    specialAttack: 'flash',
    attackInterval: 6.4,
    speechLines: [
      "Don't forget to like and subscribe!",
      'Wait hold still for the reel!',
      'This chase is going viral!',
      'Say cheese, bestie!',
      ...GENERAL_CHASER_LINES,
    ],
  },
  {
    id: 'delivery-guy',
    name: 'Speedy Courier',
    tagline: 'Aggressive parcel yeeter',
    image: '/assets/chasers/delivery-guy.svg',
    price: 120,
    bodyColor: '#f97316', // parcel orange vest
    accentColor: '#fef08a', // reflective strip
    shoeColor: '#1f2937',
    speed: 1.02,
    specialAttack: 'parcel',
    attackInterval: 5.2,
    speechLines: [
      'Your order is here, sir!',
      'Sign for the package!',
      'Express delivery incoming!',
      'Out for delivery... YOU!',
      ...GENERAL_CHASER_LINES,
    ],
  },
  {
    id: 'strict-teacher',
    name: 'Ms. Chalk',
    tagline: 'Homework pop-quiz terror',
    image: '/assets/chasers/strict-teacher.svg',
    price: 180,
    bodyColor: '#0f766e', // classic cardigan teal
    accentColor: '#f8fafc', // chalk white
    shoeColor: '#334155',
    speed: 0.98,
    specialAttack: 'chalk',
    attackInterval: 5.0,
    speechLines: [
      'Where is your homework?',
      'That is going in the gradebook!',
      'No running in the hallway!',
      'Pop quiz right now!',
      ...GENERAL_CHASER_LINES,
    ],
  },
  {
    id: 'landlord',
    name: 'Rent Boss',
    tagline: 'Drops cursed rent coins',
    image: '/assets/chasers/landlord.svg',
    price: 240,
    bodyColor: '#15803d', // money green suit
    accentColor: '#facc15', // gold chain
    shoeColor: '#111827',
    speed: 0.95,
    specialAttack: 'rentCoin',
    attackInterval: 5.5,
    speechLines: [
      'Rent is due!',
      'No pets AND no running!',
      'Deposit? Never heard of it!',
      'Tip your landlord!',
      ...GENERAL_CHASER_LINES,
    ],
  },
  {
    id: 'gym-bro',
    name: 'Max Reps',
    tagline: 'Sprints fast, flexes harder',
    image: '/assets/chasers/gym-bro.svg',
    price: 300,
    bodyColor: '#dc2626', // tank top red
    accentColor: '#f8fafc', // sweatband white
    shoeColor: '#0f172a',
    speed: 1.12,
    specialAttack: 'flex',
    attackInterval: 5.8,
    speechLines: [
      'Bro, do you even lift?',
      'CARDIO IS MY WARMUP!',
      'Light weight baby!',
      'Skip leg day? Never!',
      ...GENERAL_CHASER_LINES,
    ],
  },
];

export function getChaserById(id) {
  return CHASERS.find((c) => c.id === id) || CHASERS[0];
}

export function pickRandomChaser(excludeId = null) {
  const pool =
    excludeId && CHASERS.length > 1
      ? CHASERS.filter((c) => c.id !== excludeId)
      : CHASERS;
  return pool[Math.floor(Math.random() * pool.length)];
}
