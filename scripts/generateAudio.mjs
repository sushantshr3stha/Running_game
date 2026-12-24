/**
 * Generates lightweight, punchy placeholder WAV sound effects and a cheerful
 * looping meme-runner beat into `public/assets/audio/`.
 *
 * You can replace any of the generated WAV files with your own MP3/WAV/OGG
 * files and update `src/config.js` -> `AUDIO_CONFIG` if the filename changes.
 */
import fs from 'node:fs';
import path from 'node:path';

const OUT_DIR = path.resolve(process.cwd(), 'public', 'assets', 'audio');
fs.mkdirSync(OUT_DIR, { recursive: true });

const SAMPLE_RATE = 22050;

function writeWav(filename, samples) {
  const numSamples = samples.length;
  const buffer = Buffer.alloc(44 + numSamples * 2);

  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + numSamples * 2, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // PCM chunk size
  buffer.writeUInt16LE(1, 20); // PCM format
  buffer.writeUInt16LE(1, 22); // mono
  buffer.writeUInt32LE(SAMPLE_RATE, 24);
  buffer.writeUInt32LE(SAMPLE_RATE * 2, 28); // byte rate
  buffer.writeUInt16LE(2, 32); // block align
  buffer.writeUInt16LE(16, 34); // bits per sample
  buffer.write('data', 36);
  buffer.writeUInt32LE(numSamples * 2, 40);

  for (let i = 0; i < numSamples; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    buffer.writeInt16LE(Math.round(s * 32767), 44 + i * 2);
  }

  fs.writeFileSync(path.join(OUT_DIR, filename), buffer);
}

function makeSamples(durationSec, fn) {
  const len = Math.floor(SAMPLE_RATE * durationSec);
  const out = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    out[i] = fn(i / SAMPLE_RATE, i / len);
  }
  return out;
}

// 1. Jump: bouncy upward pitch sweep ("boing!")
writeWav(
  'jump.wav',
  makeSamples(0.22, (t, p) => {
    const freq = 230 + p * 490;
    const env = Math.sin(Math.min(1, p * 5) * (Math.PI / 2)) * (1 - p);
    return (Math.sin(2 * Math.PI * freq * t) * 0.7 + Math.sin(4 * Math.PI * freq * t) * 0.25) * env * 0.7;
  })
);

// 2. Slide: quick whoosh downward
writeWav(
  'slide.wav',
  makeSamples(0.22, (t, p) => {
    const freq = 520 - p * 340;
    const noise = (Math.random() * 2 - 1) * 0.28;
    const env = Math.sin(p * Math.PI);
    return (Math.sin(2 * Math.PI * freq * t) * 0.35 + noise) * env * 0.65;
  })
);

// 3. Lane switch: snappy soft pop
writeWav(
  'lane.wav',
  makeSamples(0.09, (t, p) => {
    const freq = 380 + p * 180;
    const env = (1 - p) * (1 - p);
    return Math.sin(2 * Math.PI * freq * t) * env * 0.5;
  })
);

// 4. Coin: crisp bright arcade ding-ding
writeWav(
  'coin.wav',
  makeSamples(0.18, (t, p) => {
    const freq = t < 0.06 ? 987.77 : 1318.51; // B5 -> E6
    const env = Math.pow(1 - p, 1.8);
    return (Math.sin(2 * Math.PI * freq * t) * 0.75 + Math.sin(4 * Math.PI * freq * t) * 0.18) * env * 0.6;
  })
);

// 5. Power-up: ascending major arpeggio fanfare
writeWav(
  'powerup.wav',
  makeSamples(0.42, (t, p) => {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    const idx = Math.min(notes.length - 1, Math.floor(p * notes.length));
    const localP = (p * notes.length) % 1;
    const env = Math.sin(Math.min(1, localP * 6) * (Math.PI / 2)) * (1 - localP * 0.45) * (1 - p * 0.25);
    const f = notes[idx];
    return (Math.sin(2 * Math.PI * f * t) * 0.65 + Math.sign(Math.sin(2 * Math.PI * f * t)) * 0.18) * env * 0.6;
  })
);

// 6. Crash: funny comical "BONK + BRUH" low thud
writeWav(
  'crash.wav',
  makeSamples(0.55, (t, p) => {
    const bonkFreq = 190 * Math.pow(0.28, Math.min(1, t / 0.14));
    const bonk = t < 0.18 ? Math.sin(2 * Math.PI * bonkFreq * t) * (1 - t / 0.18) : 0;
    const buzz = Math.sin(2 * Math.PI * (110 - p * 45) * t) * 0.45 + Math.sin(2 * Math.PI * (164 - p * 60) * t) * 0.25;
    const noise = (Math.random() * 2 - 1) * 0.35 * Math.exp(-t * 14);
    const env = Math.pow(1 - p, 1.3);
    return (bonk * 0.8 + buzz * 0.5 + noise) * env * 0.72;
  })
);

// 7. Shield break: glass shimmer drop
writeWav(
  'shield-break.wav',
  makeSamples(0.28, (t, p) => {
    const f1 = 1200 - p * 600;
    const f2 = 880 - p * 520;
    const env = Math.pow(1 - p, 1.5);
    return (Math.sin(2 * Math.PI * f1 * t) * 0.45 + Math.sin(2 * Math.PI * f2 * t) * 0.35) * env * 0.6;
  })
);

// 8. Background music: upbeat sunny 4-bar chiptune groove (128 BPM, loops cleanly)
const bpm = 128;
const beatSec = 60 / bpm;
const totalBars = 4;
const duration = totalBars * 4 * beatSec;

const bassNotes = [130.81, 130.81, 164.81, 196.0, 146.83, 146.83, 174.61, 196.0];
const leadNotes = [
  523.25, 0, 659.25, 587.33, 523.25, 0, 783.99, 659.25,
  587.33, 0, 659.25, 783.99, 880.0, 0, 783.99, 659.25,
  523.25, 659.25, 783.99, 659.25, 587.33, 523.25, 440.0, 0,
  392.0, 440.0, 523.25, 587.33, 659.25, 0, 523.25, 0,
];

writeWav(
  'bgm.wav',
  makeSamples(duration, (t) => {
    const beatPos = t / beatSec;
    const beatInBar = beatPos % 4;
    const step16 = Math.floor(beatPos * 2) % leadNotes.length;
    const stepPhase = (beatPos * 2) % 1;

    // Kick on every beat
    const kickT = beatPos % 1;
    const kickFreq = 120 * Math.pow(0.32, Math.min(1, kickT / 0.16));
    const kick = kickT < 0.22 ? Math.sin(2 * Math.PI * kickFreq * kickT) * Math.exp(-kickT * 18) * 0.48 : 0;

    // Crisp hi-hat on off-beats
    const hatT = (beatPos + 0.5) % 1;
    const hat = hatT < 0.06 ? (Math.random() * 2 - 1) * Math.exp(-hatT * 60) * 0.14 : 0;

    // Funky bouncy bassline
    const bassFreq = bassNotes[Math.floor(beatPos / 2) % bassNotes.length];
    const bassEnv = Math.exp(-((beatPos * 2) % 1) * 5.2);
    const bass = Math.sin(2 * Math.PI * bassFreq * t) * bassEnv * 0.26;

    // Cheerful lead melody
    const leadFreq = leadNotes[step16];
    let lead = 0;
    if (leadFreq > 0) {
      const env = Math.sin(Math.min(1, stepPhase * 8) * (Math.PI / 2)) * (1 - stepPhase * 0.6);
      const tri = Math.asin(Math.sin(2 * Math.PI * leadFreq * t)) * (2 / Math.PI);
      lead = tri * env * 0.16;
    }

    // Light snare clap on 2 and 4
    const isSnareBeat = Math.floor(beatInBar) === 1 || Math.floor(beatInBar) === 3;
    const snareT = beatPos % 1;
    const snare =
      isSnareBeat && snareT < 0.1 ? (Math.random() * 2 - 1) * Math.exp(-snareT * 30) * 0.18 : 0;

    return (kick + hat + bass + lead + snare) * 0.72;
  })
);

console.log(`Generated placeholder audio files in ${OUT_DIR}`);
