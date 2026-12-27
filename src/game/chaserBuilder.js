import * as THREE from 'three';

function createPaperTexture(label, bg = '#f8fafc', fg = '#dc2626') {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 128, 160);
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 120, 152);
  ctx.fillStyle = fg;
  ctx.font = '900 28px Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 64, 52);
  ctx.fillStyle = '#334155';
  for (let y = 84; y <= 130; y += 16) {
    ctx.fillRect(20, y, 88, 6);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds the original 3D Gen Z chaser character running behind the player.
 * Face sprite is swappable from `src/chasers.js`, and signature props switch automatically.
 */
export function createChaserCharacter(chaser, textureLoader) {
  const root = new THREE.Group();
  const rig = new THREE.Group();
  root.add(rig);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: chaser.bodyColor,
    roughness: 0.45,
    metalness: 0.05,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: chaser.accentColor,
    roughness: 0.35,
    metalness: 0.1,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.65,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: chaser.shoeColor,
    roughness: 0.4,
  });
  const outlineMat = new THREE.MeshBasicMaterial({ color: 0x111827 });

  // Ground shadow
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.78, 24),
    new THREE.MeshBasicMaterial({
      color: 0x0f172a,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);

  // Slightly larger/chunkier torso so chaser reads menacingly (and hilariously)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.94, 0.58), bodyMat);
  torso.position.y = 1.12;
  torso.castShadow = true;
  rig.add(torso);

  // Bold chest stripe
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.99, 0.18, 0.6), accentMat);
  stripe.position.y = 1.08;
  rig.add(stripe);

  // Arms
  const armGeo = new THREE.BoxGeometry(0.27, 0.72, 0.28);
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.62, 1.44, 0);
  const leftArm = new THREE.Mesh(armGeo, bodyMat);
  leftArm.position.y = -0.27;
  leftArm.castShadow = true;
  const leftHand = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 12), accentMat);
  leftHand.position.y = -0.62;
  leftArmPivot.add(leftArm, leftHand);
  rig.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.62, 1.44, 0);
  const rightArm = new THREE.Mesh(armGeo, bodyMat);
  rightArm.position.y = -0.27;
  rightArm.castShadow = true;
  const rightHand = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 12), accentMat);
  rightHand.position.y = -0.62;
  rightArmPivot.add(rightArm, rightHand);
  rig.add(rightArmPivot);

  // Legs + shoes
  const legGeo = new THREE.BoxGeometry(0.31, 0.6, 0.32);
  const shoeGeo = new THREE.BoxGeometry(0.35, 0.22, 0.48);

  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.24, 0.66, 0);
  const leftLeg = new THREE.Mesh(legGeo, pantsMat);
  leftLeg.position.y = -0.25;
  leftLeg.castShadow = true;
  const leftShoe = new THREE.Mesh(shoeGeo, shoeMat);
  leftShoe.position.set(0, -0.56, -0.09);
  leftShoe.castShadow = true;
  leftLegPivot.add(leftLeg, leftShoe);
  rig.add(leftLegPivot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.24, 0.66, 0);
  const rightLeg = new THREE.Mesh(legGeo, pantsMat);
  rightLeg.position.y = -0.25;
  rightLeg.castShadow = true;
  const rightShoe = new THREE.Mesh(shoeGeo, shoeMat);
  rightShoe.position.set(0, -0.56, -0.09);
  rightShoe.castShadow = true;
  rightLegPivot.add(rightLeg, rightShoe);
  rig.add(rightLegPivot);

  // Big cartoon head medallion
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 2.08, 0.02);
  rig.add(headGroup);

  const faceTex = textureLoader.load(chaser.image);
  faceTex.colorSpace = THREE.SRGBColorSpace;
  const faceMat = new THREE.MeshBasicMaterial({
    map: faceTex,
    transparent: true,
    alphaTest: 0.05,
    side: THREE.DoubleSide,
  });

  const headRim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.54, 0.54, 0.09, 24),
    outlineMat
  );
  headRim.rotation.x = Math.PI / 2;
  headGroup.add(headRim);

  const faceGeo = new THREE.PlaneGeometry(1.56, 1.56);
  const faceBack = new THREE.Mesh(faceGeo, faceMat);
  faceBack.position.z = 0.065;
  headGroup.add(faceBack);

  const faceFront = new THREE.Mesh(faceGeo, faceMat);
  faceFront.position.z = -0.065;
  faceFront.rotation.y = Math.PI;
  headGroup.add(faceFront);

  // --- Signature Held Props ---
  const props = {};

  // 1. Angry Mom: bright pink slipper in right hand
  const slipperProp = new THREE.Group();
  const slipSole = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.1, 0.62),
    new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.4 })
  );
  const slipStrap = new THREE.Mesh(
    new THREE.TorusGeometry(0.15, 0.045, 8, 16, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.35 })
  );
  slipStrap.position.set(0, 0.05, -0.04);
  slipperProp.add(slipSole, slipStrap);
  slipperProp.position.set(0, -0.64, -0.18);
  slipperProp.rotation.x = Math.PI / 2.2;
  rightArmPivot.add(slipperProp);
  props['angry-mom'] = [slipperProp];

  // 2. Influencer: glowing ring light on selfie stick in right hand
  const ringProp = new THREE.Group();
  const stick = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.04, 0.9, 8),
    new THREE.MeshStandardMaterial({ color: 0x1f2937 })
  );
  stick.position.y = 0.38;
  const ringGlowMat = new THREE.MeshBasicMaterial({ color: 0xecfeff });
  const ringLight = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.065, 10, 24), ringGlowMat);
  ringLight.position.y = 0.98;
  const phone = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.28, 0.04),
    new THREE.MeshBasicMaterial({ color: 0x0f172a })
  );
  phone.position.y = 0.98;
  ringProp.add(stick, ringLight, phone);
  ringProp.position.set(0.08, -0.58, -0.18);
  rightArmPivot.add(ringProp);
  props['influencer'] = [ringProp];

  // 3. Delivery guy: cardboard parcel box in right hand
  const parcelProp = new THREE.Group();
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.48, 0.56),
    new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.75 })
  );
  const tape = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.5, 0.12),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.4 })
  );
  parcelProp.add(box, tape);
  parcelProp.position.set(0.06, -0.62, -0.26);
  rightArmPivot.add(parcelProp);
  props['delivery-guy'] = [parcelProp];

  // 4. Strict teacher: "HW?" paper in left hand + chalk in right
  const paperTex = createPaperTexture('HW?', '#f8fafc', '#dc2626');
  const paperProp = new THREE.Mesh(
    new THREE.PlaneGeometry(0.58, 0.72),
    new THREE.MeshBasicMaterial({ map: paperTex, side: THREE.DoubleSide })
  );
  paperProp.position.set(-0.08, -0.62, -0.18);
  paperProp.rotation.y = 0.35;
  leftArmPivot.add(paperProp);

  const chalkProp = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.045, 0.36, 8),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 })
  );
  chalkProp.position.set(0, -0.64, -0.18);
  chalkProp.rotation.x = Math.PI / 2;
  rightArmPivot.add(chalkProp);
  props['strict-teacher'] = [paperProp, chalkProp];

  // 5. Landlord: "RENT" red/gold notice folder in right hand
  const rentTex = createPaperTexture('RENT!', '#fef08a', '#b91c1c');
  const rentProp = new THREE.Mesh(
    new THREE.PlaneGeometry(0.62, 0.74),
    new THREE.MeshBasicMaterial({ map: rentTex, side: THREE.DoubleSide })
  );
  rentProp.position.set(0.04, -0.62, -0.22);
  rightArmPivot.add(rentProp);
  props['landlord'] = [rentProp];

  // 6. Gym bro: chunky dumbbell in right hand
  const dumbbellProp = new THREE.Group();
  const bar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.045, 0.68, 8),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.6, roughness: 0.3 })
  );
  bar.rotation.z = Math.PI / 2;
  const plateGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.14, 12);
  plateGeo.rotateZ(Math.PI / 2);
  const plateMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.5 });
  const pL = new THREE.Mesh(plateGeo, plateMat);
  pL.position.x = -0.28;
  const pR = pL.clone();
  pR.position.x = 0.28;
  dumbbellProp.add(bar, pL, pR);
  dumbbellProp.position.set(0.02, -0.64, -0.14);
  rightArmPivot.add(dumbbellProp);
  props['gym-bro'] = [dumbbellProp];

  function applyChaser(next) {
    bodyMat.color.set(next.bodyColor);
    accentMat.color.set(next.accentColor);
    shoeMat.color.set(next.shoeColor);

    const nextTex = textureLoader.load(next.image);
    nextTex.colorSpace = THREE.SRGBColorSpace;
    const oldMap = faceMat.map;
    faceMat.map = nextTex;
    faceMat.needsUpdate = true;
    if (oldMap) oldMap.dispose();

    // Beefier silhouette for gym bro!
    const isGymBro = next.id === 'gym-bro';
    torso.scale.set(isGymBro ? 1.24 : 1, 1, isGymBro ? 1.16 : 1);

    // Toggle signature props
    for (const [id, list] of Object.entries(props)) {
      const show = id === next.id;
      for (const obj of list) obj.visible = show;
    }
  }

  applyChaser(chaser);

  return {
    root,
    rig,
    shadow,
    headGroup,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    ringLight,
    ringGlowMat,
    applyChaser,
  };
}
