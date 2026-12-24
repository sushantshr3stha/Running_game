import { create } from 'zustand';
import { GAME_CONFIG, SKINS, STORAGE_KEY } from '../config.js';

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
const initialMuted = Boolean(saved?.muted);

let popupSeq = 0;

function persistFromState(state) {
  writeSave({
    highScore: state.highScore,
    totalCoins: state.totalCoins,
    unlockedSkins: state.unlockedSkins,
    selectedSkin: state.selectedSkin,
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
  muted: initialMuted,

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
    }),

  setShopOpen: (open) => set({ shopOpen: open }),

  syncRunStats: ({ score, distance, speed, powerUps }) =>
    set({ score, distance, speed, powerUps }),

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

  endGame: (finalScore, crashReason = 'You got bonked') =>
    set((state) => {
      const isNewBest = finalScore > state.highScore;
      const highScore = isNewBest ? finalScore : state.highScore;
      const next = {
        phase: 'gameover',
        score: finalScore,
        highScore,
        newBest: isNewBest,
        crashReason,
        powerUps: { magnet: 0, shield: 0, double: 0 },
      };
      persistFromState({ ...state, ...next });
      return next;
    }),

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
