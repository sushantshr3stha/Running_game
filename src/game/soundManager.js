import { Howl, Howler } from 'howler';
import { AUDIO_CONFIG } from '../config.js';

/**
 * Howler.js audio manager.
 * All file paths come from `src/config.js` -> `AUDIO_CONFIG`.
 * Silently handles missing files or blocked autoplay until user gesture.
 */
class SoundManager {
  constructor() {
    this.sounds = {};
    this.bgm = null;
    this.muted = false;
    this.initialized = false;
  }

  init() {
    if (this.initialized) return;
    this.initialized = true;

    const sfxKeys = [
      'jump',
      'slide',
      'lane',
      'coin',
      'powerup',
      'crash',
      'shieldBreak',
      'vineBoom',
      'whooshThrow',
      'cameraFlash',
      'badCoin',
      'bruhSfx',
      'caughtHorn',
      'voiceShout',
    ];
    for (const key of sfxKeys) {
      const src = AUDIO_CONFIG[key];
      if (!src) continue;
      this.sounds[key] = new Howl({
        src: [src],
        volume: AUDIO_CONFIG.volumes?.[key] ?? 0.4,
        preload: true,
        onloaderror: () => {
          // Placeholder missing or failed — keep running silently
        },
      });
    }

    if (AUDIO_CONFIG.bgm) {
      this.bgm = new Howl({
        src: [AUDIO_CONFIG.bgm],
        volume: AUDIO_CONFIG.volumes?.bgm ?? 0.24,
        loop: true,
        preload: true,
        onloaderror: () => {},
      });
    }
  }

  setMuted(muted) {
    this.muted = muted;
    Howler.mute(muted);
  }

  unlock() {
    if (Howler.ctx && Howler.ctx.state === 'suspended') {
      Howler.ctx.resume().catch(() => {});
    }
  }

  play(key) {
    if (!this.initialized) this.init();
    if (this.muted) return;
    const sound = this.sounds[key];
    if (!sound) return;
    try {
      // Slight pitch variation on coins makes streaks feel super juicy!
      if (key === 'coin') {
        sound.rate(0.95 + Math.random() * 0.14);
      }
      sound.play();
    } catch {
      // Ignore playback errors
    }
  }

  playBgm() {
    if (!this.initialized) this.init();
    this.unlock();
    if (!this.bgm) return;
    try {
      if (!this.bgm.playing()) {
        this.bgm.play();
      }
    } catch {
      // Ignore playback errors
    }
  }

  pauseBgm() {
    if (this.bgm && this.bgm.playing()) {
      this.bgm.pause();
    }
  }

  stopBgm() {
    if (this.bgm) {
      this.bgm.stop();
    }
  }
}

export const soundManager = new SoundManager();
