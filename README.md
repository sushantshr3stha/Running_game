# SHEESH RUNNER

A bright, colorful, meme-themed 3-lane 3D endless runner built with Vite, React, Three.js, Tailwind CSS, GSAP, Howler.js, and Zustand.

## Features

- **3-Lane Endless Gameplay:** Switch lanes (`A`/`D` or `Left`/`Right`), jump (`W`/`Up`/`Space`), and slide (`S`/`Down`). Fast-drop mid-air by pressing `Down`/`S`. Includes swipe controls for mobile.
- **Obstacles & Fairness:** Low barriers (jump), high barriers (slide), and full meme trucks (switch lanes). The wave generator guarantees at least one navigable lane.
- **Object Pooling:** Pre-allocated pools for barriers, trucks, coins, and power-ups keep frame rates smooth at 60 FPS.
- **Coins & Power-Ups:** Spinning golden coins (with arcs over low barriers and trails under high barriers), **Magnet**, **Shield**, and **2x Score** power-ups with live timer bars.
- **Meme Theme & Animations:** GSAP-powered lane banking, camera shake on crash, dynamic FOV speed rush, and bouncy pop-ups (`BRUH`, `SHEESH!`, `NICE!`, `CLUTCH!`, `Skill Issue`).
- **Sound Effects & Music:** Howler.js hooks with generated placeholder WAV files for jump, slide, lane switch, coin, power-up, shield break, crash, and background music.
- **Shop & Persistence:** High score, total coins, unlocked skins, equipped skin, and mute preference are saved in `localStorage`.

## Tech Stack

- **Vite + React** — Fast dev server, bundling, and UI layer.
- **Three.js** — 3D scene, lighting, fog, scrolling city street, character, obstacles, coins, power-ups.
- **Tailwind CSS (v4)** — Responsive, comic-styled UI.
- **GSAP** — Smooth lane switching, jump/slide squash & stretch, camera shake, UI transitions, meme pop-ups.
- **Howler.js** — SFX and looping background music.
- **Zustand** — Game state and `localStorage` persistence.
- **lucide-react** — Clean UI icons (pause, mute, coins, trophies, shop, power-up icons) without hand-coding SVGs.

## Swapping Your Own Meme Face or Sounds

Open `src/config.js`:

1. **Character Image:** Drop your PNG/JPG/WebP/SVG into `public/assets/skins/` and change `DEFAULT_CHARACTER_IMAGE` (or any entry inside `SKINS`).
2. **Audio:** Replace any file inside `public/assets/audio/` (`jump.wav`, `slide.wav`, `lane.wav`, `coin.wav`, `powerup.wav`, `crash.wav`, `shield-break.wav`, `bgm.wav`) or update `AUDIO_CONFIG`.

To regenerate the default placeholder WAV files:

```bash
npm run generate:audio
```

## Project Structure

```text
public/assets/
  audio/          # Placeholder WAV SFX & looping music
  skins/          # Placeholder meme face SVGs (swappable in src/config.js)
scripts/
  generateAudio.mjs
src/
  assets/         # Procedural Three.js textures (road, buildings, signs, coins)
  components/     # React UI (StartScreen, HUD, MemePopup, PauseMenu, GameOverScreen, ShopModal, GameCanvas)
  game/           # Decoupled Three.js engine, pools, builders, Howler soundManager
  store/          # Zustand store + localStorage persistence
  config.js       # Central tuning, skin image paths, audio paths, meme phrases
```

## Run Locally

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
npm run preview
```
