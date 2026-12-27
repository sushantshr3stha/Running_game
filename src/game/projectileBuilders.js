import * as THREE from 'three';

function createRentCoinTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(64, 64, 58, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 10;
  ctx.stroke();

  ctx.fillStyle = '#fef08a';
  ctx.font = '900 58px Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('-$', 64, 68);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createParcelTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#d97706';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#fde68a';
  ctx.fillRect(52, 0, 24, 128);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(14, 18, 40, 28);
  ctx.fillStyle = '#dc2626';
  ctx.font = '900 18px Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FRAGILE', 34, 38);
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 122, 122);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Pooled factories for chaser-thrown objects:
 * slipper (Angry Mom), parcel (Delivery Guy), chalk (Strict Teacher), rentCoin (Landlord).
 * Each object supports a two-stage trajectory:
 *  - 'lob': arcs dramatically from the chaser over the camera into a target lane ahead
 *  - 'incoming': rushes back along that lane toward the player so they can dodge!
 */
export function createProjectileFactories() {
  const rentCoinTex = createRentCoinTexture();
  const parcelTex = createParcelTexture();

  const slipperSoleMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.35 });
  const slipperStrapMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.35 });
  const parcelMat = new THREE.MeshStandardMaterial({ map: parcelTex, roughness: 0.65 });
  const chalkMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe2e8f0,
    emissiveIntensity: 0.3,
    roughness: 0.85,
  });
  const rentRimMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    metalness: 0.5,
    roughness: 0.3,
  });
  const rentFaceMat = new THREE.MeshStandardMaterial({
    map: rentCoinTex,
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.35,
    roughness: 0.35,
  });

  function createShadowRing(colorHex) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.72, 20),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.7,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    return ring;
  }

  function createSlipper() {
    const mesh = new THREE.Group();
    const body = new THREE.Group();
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.18, 1.32), slipperSoleMat);
    const strap = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.09, 8, 16, Math.PI),
      slipperStrapMat
    );
    strap.position.set(0, 0.09, -0.1);
    body.add(sole, strap);
    body.position.y = 0.9;
    mesh.add(body);
    const shadow = createShadowRing(0xf43f5e);
    mesh.add(shadow);

    return {
      mesh,
      body,
      shadow,
      kind: 'slipper',
      lane: 1,
      active: false,
      stage: 'lob',
      t: 0,
      lobDuration: 0.68,
      startX: 0,
      startZ: 3,
      targetX: 0,
      targetZ: -38,
      halfWidth: 0.62,
      halfDepth: 0.68,
      hitMinY: 0.25,
      hitMaxY: 1.45,
      crashReason: 'Caught the flying slipper 💀',
    };
  }

  function createParcel() {
    const mesh = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.98, 1.15), parcelMat);
    body.position.y = 0.65;
    body.castShadow = true;
    mesh.add(body);
    const shadow = createShadowRing(0xf97316);
    mesh.add(shadow);

    return {
      mesh,
      body,
      shadow,
      kind: 'parcel',
      lane: 1,
      active: false,
      stage: 'lob',
      t: 0,
      lobDuration: 0.72,
      startX: 0,
      startZ: 3,
      targetX: 0,
      targetZ: -40,
      halfWidth: 0.72,
      halfDepth: 0.65,
      hitMinY: 0,
      hitMaxY: 1.35,
      crashReason: 'Signed for a face-full of parcel',
    };
  }

  function createChalk() {
    const mesh = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.15, 10), chalkMat);
    body.rotation.x = Math.PI / 2;
    body.position.y = 1.38;
    mesh.add(body);
    const shadow = createShadowRing(0xe2e8f0);
    mesh.add(shadow);

    return {
      mesh,
      body,
      shadow,
      kind: 'chalk',
      lane: 1,
      active: false,
      stage: 'lob',
      t: 0,
      lobDuration: 0.56,
      startX: 0,
      startZ: 3,
      targetX: 0,
      targetZ: -38,
      halfWidth: 0.52,
      halfDepth: 0.62,
      hitMinY: 0.92,
      hitMaxY: 1.85,
      crashReason: 'Nailed by detention chalk',
    };
  }

  const rentCoinGeo = new THREE.CylinderGeometry(0.56, 0.56, 0.18, 18);
  rentCoinGeo.rotateX(Math.PI / 2);
  function createRentCoin() {
    const mesh = new THREE.Group();
    const body = new THREE.Mesh(rentCoinGeo, [rentRimMat, rentFaceMat, rentFaceMat]);
    body.position.y = 1.05;
    mesh.add(body);
    const shadow = createShadowRing(0xdc2626);
    mesh.add(shadow);

    return {
      mesh,
      body,
      shadow,
      kind: 'rentCoin',
      lane: 1,
      active: false,
      stage: 'lob',
      t: 0,
      lobDuration: 0.65,
      startX: 0,
      startZ: 3,
      targetX: 0,
      targetZ: -40,
      halfWidth: 0.68,
      halfDepth: 0.68,
      hitMinY: 0,
      hitMaxY: 1.85,
      crashReason: 'Paid rent by mistake',
    };
  }

  return { createSlipper, createParcel, createChalk, createRentCoin };
}
