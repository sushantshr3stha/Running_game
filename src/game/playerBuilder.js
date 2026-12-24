import * as THREE from 'three';

/**
 * Builds the meme-style 3D runner character with a swappable face image.
 * The face sits on both sides of a bold cartoon head medallion so the player
 * ALWAYS sees the hilarious meme face while running (even from the chase camera!).
 */
export function createPlayerCharacter(skin, textureLoader) {
  const root = new THREE.Group();

  // Dynamic body container (handles run bob, squash/stretch, jump pose, slide tilt)
  const rig = new THREE.Group();
  root.add(rig);

  // Materials driven by the selected skin
  const bodyMat = new THREE.MeshStandardMaterial({
    color: skin.bodyColor,
    roughness: 0.45,
    metalness: 0.05,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: skin.accentColor,
    roughness: 0.35,
    metalness: 0.1,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.65,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: skin.shoeColor,
    roughness: 0.4,
  });
  const outlineMat = new THREE.MeshBasicMaterial({
    color: 0x111827,
  });

  // Ground contact shadow
  const shadowGeo = new THREE.CircleGeometry(0.72, 24);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x0f172a,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);

  // Hoodie torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.88, 0.54), bodyMat);
  torso.position.y = 1.08;
  torso.castShadow = true;
  rig.add(torso);

  // Backpack (adds Subway-Surfers silhouette & pops nicely from behind)
  const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.28), accentMat);
  backpack.position.set(0, 1.1, 0.36);
  backpack.castShadow = true;
  rig.add(backpack);

  // Backpack strap detail
  const strapLeft = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.72, 0.56), outlineMat);
  strapLeft.position.set(-0.22, 1.12, 0.04);
  rig.add(strapLeft);
  const strapRight = strapLeft.clone();
  strapRight.position.x = 0.22;
  rig.add(strapRight);

  // Left & Right Arms
  const armGeo = new THREE.BoxGeometry(0.24, 0.68, 0.26);
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.56, 1.4, 0);
  const leftArm = new THREE.Mesh(armGeo, bodyMat);
  leftArm.position.y = -0.26;
  leftArm.castShadow = true;
  const leftHand = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 12), accentMat);
  leftHand.position.y = -0.6;
  leftArmPivot.add(leftArm, leftHand);
  rig.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.56, 1.4, 0);
  const rightArm = new THREE.Mesh(armGeo, bodyMat);
  rightArm.position.y = -0.26;
  rightArm.castShadow = true;
  const rightHand = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 12), accentMat);
  rightHand.position.y = -0.6;
  rightArmPivot.add(rightArm, rightHand);
  rig.add(rightArmPivot);

  // Left & Right Legs + chunky sneakers
  const legGeo = new THREE.BoxGeometry(0.29, 0.56, 0.3);
  const shoeGeo = new THREE.BoxGeometry(0.32, 0.2, 0.46);

  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.22, 0.64, 0);
  const leftLeg = new THREE.Mesh(legGeo, pantsMat);
  leftLeg.position.y = -0.24;
  leftLeg.castShadow = true;
  const leftShoe = new THREE.Mesh(shoeGeo, shoeMat);
  leftShoe.position.set(0, -0.54, -0.08);
  leftShoe.castShadow = true;
  leftLegPivot.add(leftLeg, leftShoe);
  rig.add(leftLegPivot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.22, 0.64, 0);
  const rightLeg = new THREE.Mesh(legGeo, pantsMat);
  rightLeg.position.y = -0.24;
  rightLeg.castShadow = true;
  const rightShoe = new THREE.Mesh(shoeGeo, shoeMat);
  rightShoe.position.set(0, -0.54, -0.08);
  rightShoe.castShadow = true;
  rightLegPivot.add(rightLeg, rightShoe);
  rig.add(rightLegPivot);

  // Meme head group (big expressive cartoon head billboard mounted on neck)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.98, 0.04);
  rig.add(headGroup);

  const faceTexture = textureLoader.load(skin.image);
  faceTexture.colorSpace = THREE.SRGBColorSpace;

  const faceMat = new THREE.MeshBasicMaterial({
    map: faceTexture,
    transparent: true,
    alphaTest: 0.05,
    side: THREE.DoubleSide,
  });

  // Slightly puffy coin-shaped head backing so the silhouette looks chunky in 3D
  // Sized neatly inside the SVG head so cat ears, crowns, and square jaws stay crisp!
  const headRim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.49, 0.49, 0.08, 24),
    outlineMat
  );
  headRim.rotation.x = Math.PI / 2;
  headRim.castShadow = true;
  headGroup.add(headRim);

  // Face plane facing the camera (+Z) so you ALWAYS laugh at your meme character!
  const facePlaneGeo = new THREE.PlaneGeometry(1.42, 1.42);
  const faceBack = new THREE.Mesh(facePlaneGeo, faceMat);
  faceBack.position.z = 0.06;
  headGroup.add(faceBack);

  // Also put face on the front (-Z) for clean silhouette depth
  const faceFront = new THREE.Mesh(facePlaneGeo, faceMat);
  faceFront.position.z = -0.06;
  faceFront.rotation.y = Math.PI;
  headGroup.add(faceFront);

  // Power-up visual auras (toggled by RunnerEngine)
  const shieldBubble = new THREE.Mesh(
    new THREE.SphereGeometry(1.48, 24, 20),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    })
  );
  shieldBubble.position.y = 1.25;
  shieldBubble.visible = false;
  root.add(shieldBubble);

  const shieldRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.5, 0.06, 10, 32),
    new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.85 })
  );
  shieldRing.position.y = 1.25;
  shieldRing.visible = false;
  root.add(shieldRing);

  const magnetRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.18, 0.07, 10, 32),
    new THREE.MeshBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.9 })
  );
  magnetRing.rotation.x = Math.PI / 2;
  magnetRing.position.y = 1.05;
  magnetRing.visible = false;
  root.add(magnetRing);

  const doubleRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.05, 0.055, 8, 28),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.95 })
  );
  doubleRing.rotation.x = Math.PI / 2;
  doubleRing.position.y = 0.22;
  doubleRing.visible = false;
  root.add(doubleRing);

  function applySkin(newSkin) {
    bodyMat.color.set(newSkin.bodyColor);
    accentMat.color.set(newSkin.accentColor);
    shoeMat.color.set(newSkin.shoeColor);
    const nextTex = textureLoader.load(newSkin.image);
    nextTex.colorSpace = THREE.SRGBColorSpace;
    const oldMap = faceMat.map;
    faceMat.map = nextTex;
    faceMat.needsUpdate = true;
    if (oldMap) oldMap.dispose();
  }

  return {
    root,
    rig,
    shadow,
    headGroup,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    shieldBubble,
    shieldRing,
    magnetRing,
    doubleRing,
    applySkin,
  };
}
