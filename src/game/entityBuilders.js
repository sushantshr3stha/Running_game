import * as THREE from 'three';
import {
  createCoinFaceTexture,
  createHazardStripeTexture,
  createSignTexture,
} from '../assets/proceduralTextures.js';

/**
 * Shared geometries & materials for pooled obstacles, coins, and power-ups
 * so GPU memory stays tiny and draw speed stays locked at 60 FPS.
 */
export function createEntityFactories() {
  const hazardTex = createHazardStripeTexture('#facc15', '#111827');
  const highBarTex = createSignTexture('SLIDE!', '#f43f5e', '#ffffff');
  const lowBarTex = createSignTexture('JUMP!', '#facc15', '#111827');
  const blockTex = createSignTexture('BONK', '#ef4444', '#ffffff');
  const coinFaceTex = createCoinFaceTexture();

  const legMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 });
  const hazardMat = new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.5 });
  const lowSignMat = new THREE.MeshStandardMaterial({ map: lowBarTex, roughness: 0.45 });
  const highSignMat = new THREE.MeshStandardMaterial({ map: highBarTex, roughness: 0.45 });
  const blockBodyMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 });
  const blockFrontMat = new THREE.MeshStandardMaterial({ map: blockTex, roughness: 0.4 });
  const blockTopMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.45 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 });

  const coinRimMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    metalness: 0.72,
    roughness: 0.25,
    emissive: 0x713f12,
    emissiveIntensity: 0.25,
  });
  const coinFaceMat = new THREE.MeshStandardMaterial({
    map: coinFaceTex,
    metalness: 0.45,
    roughness: 0.28,
    emissive: 0xca8a04,
    emissiveIntensity: 0.18,
  });

  // 1. LOW BARRIER (Jump over it!)
  function createLowBarrier() {
    const mesh = new THREE.Group();

    const plank = new THREE.Mesh(
      new THREE.BoxGeometry(2.35, 0.72, 0.36),
      [hazardMat, hazardMat, hazardMat, hazardMat, lowSignMat, hazardMat]
    );
    plank.position.y = 0.88;
    plank.castShadow = true;
    mesh.add(plank);

    const legGeo = new THREE.BoxGeometry(0.22, 0.95, 0.28);
    const leftLeg = new THREE.Mesh(legGeo, legMat);
    leftLeg.position.set(-0.92, 0.47, 0);
    leftLeg.castShadow = true;
    const rightLeg = leftLeg.clone();
    rightLeg.position.x = 0.92;
    mesh.add(leftLeg, rightLeg);

    // Cute cone caps for bright visibility
    const coneGeo = new THREE.ConeGeometry(0.18, 0.34, 8);
    const coneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 });
    const cL = new THREE.Mesh(coneGeo, coneMat);
    cL.position.set(-0.92, 1.4, 0);
    const cR = cL.clone();
    cR.position.x = 0.92;
    mesh.add(cL, cR);

    return {
      mesh,
      type: 'low',
      lane: 0,
      active: false,
      hitMinY: 0,
      hitMaxY: 1.24,
      halfWidth: 1.12,
      halfDepth: 0.32,
    };
  }

  // 2. HIGH BARRIER (Slide under it!)
  function createHighBarrier() {
    const mesh = new THREE.Group();

    const postGeo = new THREE.BoxGeometry(0.24, 3.05, 0.26);
    const leftPost = new THREE.Mesh(postGeo, legMat);
    leftPost.position.set(-1.12, 1.52, 0);
    leftPost.castShadow = true;
    const rightPost = leftPost.clone();
    rightPost.position.x = 1.12;
    mesh.add(leftPost, rightPost);

    // Overhead beam leaving clear gap below y = 1.12 (player slides to height 0.85)
    const beam = new THREE.Mesh(
      new THREE.BoxGeometry(2.48, 1.15, 0.42),
      [hazardMat, hazardMat, hazardMat, hazardMat, highSignMat, hazardMat]
    );
    beam.position.y = 2.08;
    beam.castShadow = true;
    mesh.add(beam);

    // Warning feet pads
    const footGeo = new THREE.BoxGeometry(0.42, 0.16, 0.56);
    const fL = new THREE.Mesh(footGeo, hazardMat);
    fL.position.set(-1.12, 0.08, 0);
    const fR = fL.clone();
    fR.position.x = 1.12;
    mesh.add(fL, fR);

    return {
      mesh,
      type: 'high',
      lane: 0,
      active: false,
      hitMinY: 1.12,
      hitMaxY: 3.1,
      halfWidth: 1.16,
      halfDepth: 0.34,
    };
  }

  // 3. FULL BLOCK (Cartoon meme bus / delivery van — switch lanes!)
  function createFullBlock() {
    const mesh = new THREE.Group();

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(2.26, 2.55, 4.6),
      [blockBodyMat, blockBodyMat, blockTopMat, darkMat, blockFrontMat, blockFrontMat]
    );
    body.position.y = 1.62;
    body.castShadow = true;
    body.receiveShadow = true;
    mesh.add(body);

    // Windshield stripe facing player
    const windshield = new THREE.Mesh(
      new THREE.BoxGeometry(1.92, 0.68, 0.12),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.2, metalness: 0.35 })
    );
    windshield.position.set(0, 2.05, 2.31);
    mesh.add(windshield);

    // Headlights
    const lightGeo = new THREE.BoxGeometry(0.38, 0.24, 0.14);
    const lMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const l1 = new THREE.Mesh(lightGeo, lMat);
    l1.position.set(-0.7, 0.92, 2.32);
    const l2 = l1.clone();
    l2.position.x = 0.7;
    mesh.add(l1, l2);

    // Bumper
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.28, 0.25), whiteMat);
    bumper.position.set(0, 0.52, 2.36);
    mesh.add(bumper);

    // Wheels
    const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.26, 12);
    wheelGeo.rotateZ(Math.PI / 2);
    for (const wx of [-1.06, 1.06]) {
      for (const wz of [-1.45, 1.45]) {
        const w = new THREE.Mesh(wheelGeo, darkMat);
        w.position.set(wx, 0.42, wz);
        mesh.add(w);
      }
    }

    return {
      mesh,
      type: 'full',
      lane: 0,
      active: false,
      hitMinY: 0,
      hitMaxY: 3.1,
      halfWidth: 1.08,
      halfDepth: 2.25,
    };
  }

  // 4. COIN (spinning golden meme coin)
  const coinGeo = new THREE.CylinderGeometry(0.44, 0.44, 0.14, 18);
  coinGeo.rotateX(Math.PI / 2);
  function createCoin() {
    const mesh = new THREE.Mesh(coinGeo, [coinRimMat, coinFaceMat, coinFaceMat]);
    mesh.castShadow = false;
    return {
      mesh,
      baseY: 1.0,
      phase: Math.random() * Math.PI * 2,
      active: false,
    };
  }

  // 5. POWER-UP (magnet | shield | double)
  function createPowerUp() {
    const mesh = new THREE.Group();

    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.56, 0),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.45,
        roughness: 0.2,
        metalness: 0.35,
      })
    );
    mesh.add(core);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.76, 0.08, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    mesh.add(ring);

    // Distinct icon badge sprite on front
    const spriteMat = new THREE.SpriteMaterial({ transparent: true, depthWrite: false });
    const badge = new THREE.Sprite(spriteMat);
    badge.scale.set(0.95, 0.95, 1);
    badge.position.y = 0.05;
    mesh.add(badge);

    // Prebuilt canvas textures per power-up type
    const textures = {
      magnet: createBadgeTexture('M', '#f43f5e'),
      shield: createBadgeTexture('S', '#0ea5e9'),
      double: createBadgeTexture('2X', '#facc15', '#111827'),
    };

    const colors = {
      magnet: { body: 0xf43f5e, emissive: 0xbe123c, ring: 0xfda4af },
      shield: { body: 0x38bdf8, emissive: 0x0284c7, ring: 0xbae6fd },
      double: { body: 0xfacc15, emissive: 0xb45309, ring: 0xfef08a },
    };

    function setKind(kind) {
      const c = colors[kind];
      core.material.color.setHex(c.body);
      core.material.emissive.setHex(c.emissive);
      ring.material.color.setHex(c.ring);
      spriteMat.map = textures[kind];
      spriteMat.needsUpdate = true;
    }

    return {
      mesh,
      core,
      ring,
      kind: 'shield',
      setKind,
      baseY: 1.45,
      phase: Math.random() * Math.PI * 2,
      active: false,
    };
  }

  return {
    createLowBarrier,
    createHighBarrier,
    createFullBlock,
    createCoin,
    createPowerUp,
  };
}

function createBadgeTexture(label, bgColor, fgColor = '#ffffff') {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bgColor;
  ctx.beginPath();
  ctx.arc(64, 64, 54, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 10;
  ctx.stroke();

  ctx.fillStyle = fgColor;
  ctx.font = `900 ${label.length > 1 ? 52 : 66}px Impact, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 64, 68);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
