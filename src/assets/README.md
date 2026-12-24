# Customizing Assets

This folder holds procedural texture builders (`proceduralTextures.js`) used by the 3D scene.

Replaceable media files live in `public/assets/` so you can swap them with a single path edit in `src/config.js`:

- **Meme character faces**: `public/assets/skins/*.svg` (or drop in your own `.png`, `.jpg`, or `.webp`!)
  - Update `DEFAULT_CHARACTER_IMAGE` (or any entry in `SKINS`) inside `src/config.js`.
- **Sound effects & music**: `public/assets/audio/*.wav`
  - Replace `jump.wav`, `slide.wav`, `lane.wav`, `coin.wav`, `powerup.wav`, `crash.wav`, `shield-break.wav`, or `bgm.wav` directly — or update `AUDIO_CONFIG` inside `src/config.js`.
  - To regenerate the default placeholder WAV files at any time, run:
    ```bash
    npm run generate:audio
    ```
