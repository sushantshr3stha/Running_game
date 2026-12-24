import * as THREE from 'three';

/**
 * Generates crisp procedural canvas textures so the road, barriers,
 * buildings, and meme billboards look bright, playful, and Subway-Surfers-style
 * without needing large external image downloads.
 */

export function createRoadTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Sunny slate asphalt base
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle asphalt grain
  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const alpha = 0.04 + Math.random() * 0.06;
    ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(15,23,42,${alpha})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Sidewalk curbs
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 32, 512);
  ctx.fillRect(480, 0, 32, 512);

  // Red & white painted curb stripes
  for (let y = 0; y < 512; y += 64) {
    ctx.fillStyle = (y / 64) % 2 === 0 ? '#ef4444' : '#ffffff';
    ctx.fillRect(20, y, 16, 64);
    ctx.fillRect(476, y, 16, 64);
  }

  // Bright yellow edge lines
  ctx.fillStyle = '#facc15';
  ctx.fillRect(44, 0, 8, 512);
  ctx.fillRect(460, 0, 8, 512);

  // 3-lane subtle tinted strips for great readability
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  ctx.fillRect(178, 0, 156, 512);

  // Dashed white lane dividers (matches 3 lanes inside trackWidth)
  ctx.fillStyle = '#f1f5f9';
  for (let y = 16; y < 512; y += 96) {
    ctx.fillRect(172, y, 10, 56);
    ctx.fillRect(330, y, 10, 56);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function createHazardStripeTexture(primary = '#facc15', secondary = '#111827') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, 256, 128);

  ctx.fillStyle = secondary;
  for (let x = -128; x < 384; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 24, 0);
    ctx.lineTo(x - 40, 128);
    ctx.lineTo(x - 64, 128);
    ctx.closePath();
    ctx.fill();
  }

  // Dark border frame
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 246, 118);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createSignTexture(text, bg = '#facc15', fg = '#111827') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 192);

  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 18;
  ctx.strokeRect(9, 9, 494, 174);

  // Inner comic accent dots
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  for (let i = 0; i < 12; i++) {
    ctx.beginPath();
    ctx.arc(36 + i * 40, 34, 6, 0, Math.PI * 2);
    ctx.arc(36 + i * 40, 158, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const fontSize = text.length > 9 ? 62 : 84;
  ctx.font = `900 ${fontSize}px Impact, "Arial Black", sans-serif`;
  ctx.fillText(text, 256, 102);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createBuildingWindowTexture(baseColor, windowColor = '#fef08a') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 256, 512);

  // Subtle vertical stripes
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.fillRect(0, 0, 36, 512);
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  ctx.fillRect(220, 0, 36, 512);

  // Colorful cartoon windows
  const cols = 4;
  const rows = 8;
  const padX = 24;
  const padY = 26;
  const winW = 36;
  const winH = 38;
  const gapX = (256 - padX * 2 - winW * cols) / (cols - 1);
  const gapY = (512 - padY * 2 - winH * rows) / (rows - 1);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = padX + c * (winW + gapX);
      const y = padY + r * (winH + gapY);
      const lit = (r * 3 + c * 5) % 4 !== 0;
      ctx.fillStyle = lit ? windowColor : '#bae6fd';
      ctx.fillRect(x, y, winW, winH);
      // Window reflection slash
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(x + 4, y + 4, 8, winH - 8);
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 4;
      ctx.strokeRect(x, y, winW, winH);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createSidewalkTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 6;
  for (let y = 0; y <= 256; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  for (let x = 0; x <= 256; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createCoinFaceTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(64, 64, 62, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#ca8a04';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(64, 64, 50, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#854d0e';
  ctx.font = '900 72px Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('$', 64, 68);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
