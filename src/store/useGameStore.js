import { create } from 'zustand';
import { GAME_CONFIG, SKINS, STORAGE_KEY } from '../config.js';
import { CHASERS } from '../chasers.js';

function loadSave() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function writeSave(data) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota or private mode issues
  }
}

const saved = loadSave();
const initialHighScore = typeof saved?.highScore === 'number' ? saved.highScore : 0;
const initialTotalCoins = typeof saved?.totalCoins === 'number' ? saved.totalCoins : 0;
const initialUnlocked =
  Array.isArray(saved?.unlockedSkins) && saved.unlockedSkins.length > 0
    ? Array.from(new Set(['sheesh-bro', ...saved.unlockedSkins]))
    : ['sheesh-bro'];
const initialSelected =
  typeof saved?.selectedSkin === 'string' && initialUnlocked.includes(saved.selectedSkin)
    ? saved.selectedSkin
    : 'sheesh-bro';
const defaultUnlockedChasers = CHASERS.filter((c) => c.price === 0).map((c) => c.id);
const initialUnlockedChasers =
  Array.isArray(saved?.unlockedChasers) && saved.unlockedChasers.length > 0
    ? Array.from(new Set([...defaultUnlockedChasers, ...saved.unlockedChasers]))
    : defaultUnlockedChasers;
const initialSelectedChaser =
  saved?.selectedChaser === 'random' ||
  (typeof saved?.selectedChaser === 'string' && initialUnlockedChasers.includes(saved.selectedChaser))
    ? saved.selectedChaser
    : 'random';
const initialMuted = Boolean(saved?.muted);

let popupSeq = 0;
let speechSeq = 0;
let flashSeqCounter = 0;

function persistFromState(state) {
  writeSave({
    highScore: state.highScore,
    totalCoins: state.totalCoins,
    unlockedSkins: state.unlockedSkins,
    selectedSkin: state.selectedSkin,
    unlockedChasers: state.unlockedChasers,
    selectedChaser: state.selectedChaser,
    muted: state.muted,
  });
}

export const useGameStore = create((set, get) => ({
  // Game lifecycle: 'menu' | 'playing' | 'paused' | 'gameover'
  phase: 'menu',
  shopOpen: false,

  // Current run stats
  score: 0,
  runCoins: 0,
  distance: 0,
  speed: GAME_CONFIG.baseSpeed,
  coinStreak: 0,
  newBest: false,
  crashReason: '',

  // Persisted stats
  highScore: initialHighScore,
  totalCoins: initialTotalCoins,
  unlockedSkins: initialUnlocked,
  selectedSkin: initialSelected,
  unlockedChasers: initialUnlockedChasers,
  selectedChaser: initialSelectedChaser, // 'random' or a specific chaser ID
  muted: initialMuted,

  // Chaser runtime state machine (synced from RunnerEngine)
  // 'HIDDEN' | 'ARRIVING' | 'CHASING' | 'LEAVING' | 'CAUGHT'
  chaserState: 'HIDDEN',
  activeChaserId: CHASERS[0].id,
  stumbles: 0, // 0, 1, or 2 (caught!)
  stumbleTimer: 0, // seconds remaining in CHASE_DURATION
  chaserDistance: 1, // normalized 0 (caught) -> 1 (far back / hidden)
  chaserMood: 'chase', // 'chase' | 'bruh' | 'attack' | 'flex' | 'caught'
  chaserSpeech: null, // { id, text, chaserId, chaserName, chaserImage, accentColor, isBruh }
  flashSeq: 0, // increments to trigger Influencer ring-light flash overlay
  caughtTitle: 'Skill Issue',
  caughtByChaserId: null,

  // Active power-up timers (seconds remaining, 0 = inactive)
  powerUps: {
    magnet: 0,
    shield: 0,
    double: 0,
  },

  // Meme pop-up notification (GSAP animates whenever id increments)
  memePopup: null,

  // Actions
  startGame: () =>
    set({
      phase: 'playing',
      shopOpen: false,
      score: 0,
      runCoins: 0,
      distance: 0,
      speed: GAME_CONFIG.baseSpeed,
      coinStreak: 0,
      newBest: false,
      crashReason: '',
      powerUps: { magnet: 0, shield: 0, double: 0 },
      memePopup: null,
      chaserState: 'HIDDEN',
      stumbles: 0,
      stumbleTimer: 0,
      chaserDistance: 1,
      chaserMood: 'chase',
      chaserSpeech: null,
      caughtByChaserId: null,
    }),

  pauseGame: () =>
    set((state) => (state.phase === 'playing' ? { phase: 'paused' } : state)),

  resumeGame: () =>
    set((state) => (state.phase === 'paused' ? { phase: 'playing' } : state)),

  returnToMenu: () =>
    set({
      phase: 'menu',
      shopOpen: false,
      powerUps: { magnet: 0, shield: 0, double: 0 },
      memePopup: null,
      chaserState: 'HIDDEN',
      chaserSpeech: null,
      stumbles: 0,
      stumbleTimer: 0,
      chaserDistance: 1,
    }),

  setShopOpen: (open) => set({ shopOpen: open }),

  setChaserState: (chaserState) => set({ chaserState }),

  clearChaserSpeech: () => set({ chaserSpeech: null }),

  syncRunStats: ({
    score,
    distance,
    speed,
    powerUps,
    chaserState,
    stumbles,
    stumbleTimer,
    chaserDistance,
    chaserMood,
  }) =>
    set({
      score,
      distance,
      speed,
      powerUps,
      ...(chaserState !== undefined ? { chaserState } : {}),
      ...(stumbles !== undefined ? { stumbles } : {}),
      ...(stumbleTimer !== undefined ? { stumbleTimer } : {}),
      ...(chaserDistance !== undefined ? { chaserDistance } : {}),
      ...(chaserMood !== undefined ? { chaserMood } : {}),
    }),

  setActiveChaser: (activeChaserId) => set({ activeChaserId }),

  triggerChaserSpeech: (text, chaser, isBruh = false) =>
    set({
      chaserSpeech: {
        id: ++speechSeq,
        text,
        chaserId: chaser.id,
        chaserName: chaser.name,
        chaserImage: chaser.image,
        accentColor: chaser.bodyColor,
        isBruh,
      },
    }),

  triggerFlash: () => set({ flashSeq: ++flashSeqCounter }),

  addCoin: (amount = 1) =>
    set((state) => {
      const totalCoins = state.totalCoins + amount;
      const runCoins = state.runCoins + amount;
      const next = {
        totalCoins,
        runCoins,
        coinStreak: state.coinStreak + 1,
      };
      persistFromState({ ...state, ...next });
      return next;
    }),

  resetCoinStreak: () => set({ coinStreak: 0 }),

  setPowerUps: (powerUps) => set({ powerUps }),

  triggerMemePopup: (text, tone = 'yellow') =>
    set({
      memePopup: {
        id: ++popupSeq,
        text,
        tone,
      },
    }),

  endGame: (finalScore, crashReason = 'You got bonked', caughtTitle = 'Skill Issue', caughtByChaserId = null) =>
    set((state) => {
      const isNewBest = finalScore > state.highScore;
      const highScore = isNewBest ? finalScore : state.highScore;
      const next = {
        phase: 'gameover',
        score: finalScore,
        highScore,
        newBest: isNewBest,
        crashReason,
        caughtTitle,
        caughtByChaserId,
        chaserState: 'CAUGHT',
        stumbles: 2,
        stumbleTimer: 0,
        chaserDistance: 0,
        chaserMood: 'caught',
        chaserSpeech: null,
        powerUps: { magnet: 0, shield: 0, double: 0 },
      };
      persistFromState({ ...state, ...next });
      return next;
    }),

  selectChaser: (chaserId) =>
    set((state) => {
      if (chaserId !== 'random' && !state.unlockedChasers.includes(chaserId)) return state;
      persistFromState({ ...state, selectedChaser: chaserId });
      return { selectedChaser: chaserId };
    }),

  buyChaser: (chaserId) => {
    const state = get();
    const chaser = CHASERS.find((c) => c.id === chaserId);
    if (!chaser) return false;
    if (state.unlockedChasers.includes(chaserId)) {
      get().selectChaser(chaserId);
      return true;
    }
    if (state.totalCoins < chaser.price) return false;
    const next = {
      totalCoins: state.totalCoins - chaser.price,
      unlockedChasers: [...state.unlockedChasers, chaserId],
      selectedChaser: chaserId,
    };
    persistFromState({ ...state, ...next });
    set(next);
    return true;
  },

  toggleMute: () =>
    set((state) => {
      const muted = !state.muted;
      persistFromState({ ...state, muted });
      return { muted };
    }),

  selectSkin: (skinId) =>
    set((state) => {
      if (!state.unlockedSkins.includes(skinId)) return state;
      persistFromState({ ...state, selectedSkin: skinId });
      return { selectedSkin: skinId };
    }),

  buySkin: (skinId) => {
    const state = get();
    const skin = SKINS.find((s) => s.id === skinId);
    if (!skin) return false;
    if (state.unlockedSkins.includes(skinId)) {
      get().selectSkin(skinId);
      return true;
    }
    if (state.totalCoins < skin.price) return false;
    const next = {
      totalCoins: state.totalCoins - skin.price,
      unlockedSkins: [...state.unlockedSkins, skinId],
      selectedSkin: skinId,
    };
    persistFromState({ ...state, ...next });
    set(next);
    return true;
  },
}));
