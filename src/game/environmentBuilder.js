import * as THREE from 'three';
import { GAME_CONFIG, MEME_TEXT } from '../config.js';
import {
  createBuildingWindowTexture,
  createRoadTexture,
  createSidewalkTexture,
  createSignTexture,
} from '../assets/proceduralTextures.js';

const BUILDING_PALETTES = [
  { base: '#f43f5e', win: '#fef08a', trim: '#be123c' }, // coral pink
  { base: '#3b82f6', win: '#bae6fd', trim: '#1d4ed8' }, // electric blue
  { base: '#f59e0b', win: '#fef9c3', trim: '#b45309' }, // warm yellow-orange
  { base: '#10b981', win: '#d1fae5', trim: '#047857' }, // mint green
  { base: '#8b5cf6', win: '#ede9fe', trim: '#5b21b6' }, // bright violet
  { base: '#ec4899', win: '#fce7f3', trim: '#9d174d' }, // bubblegum
  { base: '#06b6d4', win: '#cffafe', trim: '#0e7490' }, // turquoise
];

/**
 * Builds bright, colorful Subway-Surfers-style city segments that loop infinitely.
 */
export function createEnvironment(scene) {
  const { trackWidth, segmentLength, segmentCount } = GAME_CONFIG;

  const roadTexture = createRoadTexture();
  roadTexture.repeat.set(1, segmentLength / 10);
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTexture,
    roughness: 0.85,
    metalness: 0.05,
  });

  const sidewalkTexture = createSidewalkTexture();
  sidewalkTexture.repeat.set(2, segmentLength / 6);
  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: sidewalkTexture,
    roughness: 0.9,
  });

  const grassMat = new THREE.MeshStandardMaterial({
    color: 0x4ade80,
    roughness: 0.95,
  });

  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 });
  const lampGlowMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.9 });
  const leafMatA = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.7 });
  const leafMatB = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.7 });

  const buildingMaterials = BUILDING_PALETTES.map((p) => ({
    wall: new THREE.MeshStandardMaterial({
      map: createBuildingWindowTexture(p.base, p.win),
      roughness: 0.65,
    }),
    roof: new THREE.MeshStandardMaterial({ color: p.trim, roughness: 0.7 }),
  }));

  const billboardMaterials = MEME_TEXT.billboardWords.map(
    (b) =>
      new THREE.MeshBasicMaterial({
        map: createSignTexture(b.text, b.bg, b.fg),
      })
  );

  // Subtle decorative sky sun & fluffy clouds in the distance
  const sun = new THREE.Mesh(
    new THREE.CircleGeometry(14, 32),
    new THREE.MeshBasicMaterial({ color: 0xfef08a, fog: false })
  );
  sun.position.set(24, 38, -125);
  scene.add(sun);

  const clouds = [];
  const cloudMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.92,
    fog: false,
  });
  for (let i = 0; i < 8; i++) {
    const cloud = new THREE.Group();
    const p1 = new THREE.Mesh(new THREE.SphereGeometry(3.2, 10, 8), cloudMat);
    const p2 = new THREE.Mesh(new THREE.SphereGeometry(2.4, 10, 8), cloudMat);
    p2.position.set(2.8, -0.4, 0);
    const p3 = new THREE.Mesh(new THREE.SphereGeometry(2.2, 10, 8), cloudMat);
    p3.position.set(-2.6, -0.5, 0);
    cloud.add(p1, p2, p3);
    cloud.position.set(
      (i % 2 === 0 ? -1 : 1) * (14 + Math.random() * 28),
      20 + Math.random() * 14,
      -35 - i * 16
    );
    cloud.scale.set(1.3, 0.7, 0.8);
    scene.add(cloud);
    clouds.push(cloud);
  }

  // Infinite scrolling track segments
  const segments = [];
  const roadGeo = new THREE.PlaneGeometry(trackWidth, segmentLength);
  const sidewalkGeo = new THREE.BoxGeometry(5.5, 0.45, segmentLength);
  const grassGeo = new THREE.PlaneGeometry(60, segmentLength);
  const railGeo = new THREE.BoxGeometry(0.28, 0.9, segmentLength);
  const railMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
  const railTopMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.45 });

  for (let i = 0; i < segmentCount; i++) {
    const seg = new THREE.Group();
    seg.position.z = -i * segmentLength + 12;

    // Road plane
    const road = new THREE.Mesh(roadGeo, roadMat);
    road.rotation.x = -Math.PI / 2;
    road.receiveShadow = true;
    seg.add(road);

    // Sidewalks + guard stripe curbs
    for (const side of [-1, 1]) {
      const sidewalk = new THREE.Mesh(sidewalkGeo, sidewalkMat);
      sidewalk.position.set(side * (trackWidth / 2 + 2.75), 0.22, 0);
      sidewalk.receiveShadow = true;
      seg.add(sidewalk);

      const grass = new THREE.Mesh(grassGeo, grassMat);
      grass.rotation.x = -Math.PI / 2;
      grass.position.set(side * (trackWidth / 2 + 35), -0.02, 0);
      seg.add(grass);

      // Low colorful trackside rail (symmetric red/white highway barrier look)
      const rail = new THREE.Mesh(railGeo, railMat);
      rail.position.set(side * (trackWidth / 2 + 0.32), 0.44, 0);
      seg.add(rail);
      const railCap = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.18, segmentLength),
        railTopMat
      );
      railCap.position.set(side * (trackWidth / 2 + 0.32), 0.92, 0);
      seg.add(railCap);

      // Buildings along each side (2 per segment per side for dense lively city)
      for (let b = 0; b < 2; b++) {
        const palIdx = (i * 3 + b * 2 + (side > 0 ? 1 : 0)) % buildingMaterials.length;
        const bMat = buildingMaterials[palIdx];
        const width = 7 + ((i + b) % 3) * 1.4;
        const depth = 9.5 + ((i * 2 + b) % 3) * 1.5;
        const height = 10 + ((i * 5 + b * 3 + (side > 0 ? 2 : 0)) % 5) * 4.2;

        const building = new THREE.Mesh(
          new THREE.BoxGeometry(width, height, depth),
          bMat.wall
        );
        const zOff = b === 0 ? -segmentLength * 0.24 : segmentLength * 0.26;
        building.position.set(
          side * (trackWidth / 2 + 5.6 + width / 2 + (b % 2) * 0.8),
          height / 2,
          zOff
        );
        seg.add(building);

        // Colorful roof cap
        const cap = new THREE.Mesh(
          new THREE.BoxGeometry(width + 0.6, 0.7, depth + 0.6),
          bMat.roof
        );
        cap.position.set(building.position.x, height + 0.35, zOff);
        seg.add(cap);

        // Occasional funny meme billboard facing the player!
        if ((i + b + (side > 0 ? 1 : 0)) % 3 === 0) {
          const signMat = billboardMaterials[(i * 2 + b) % billboardMaterials.length];
          const board = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.1, 0.25), [
            poleMat,
            poleMat,
            poleMat,
            poleMat,
            signMat,
            signMat,
          ]);
          board.position.set(
            side * (trackWidth / 2 + 3.4),
            5.6 + (i % 2) * 1.6,
            zOff + depth * 0.42
          );
          board.rotation.y = side * -0.35;
          seg.add(board);
        }
      }

      // Street lamp
      const lamp = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 5.2, 8), poleMat);
      pole.position.y = 2.6;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.14, 0.14), poleMat);
      arm.position.set(-side * 0.65, 5.1, 0);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), lampGlowMat);
      bulb.position.set(-side * 1.25, 4.92, 0);
      lamp.add(pole, arm, bulb);
      lamp.position.set(side * (trackWidth / 2 + 1.05), 0.42, 0);
      seg.add(lamp);

      // Chunky cartoon street tree
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 1.8, 8), trunkMat);
      trunk.position.y = 0.9;
      const crown = new THREE.Mesh(
        new THREE.DodecahedronGeometry(1.25, 0),
        (i + side) % 2 === 0 ? leafMatA : leafMatB
      );
      crown.position.y = 2.55;
      tree.add(trunk, crown);
      tree.position.set(side * (trackWidth / 2 + 2.45), 0.42, segmentLength * 0.34);
      seg.add(tree);
    }

    scene.add(seg);
    segments.push(seg);
  }

  function update(dt, speed) {
    const move = speed * dt;
    const totalLength = segmentLength * segmentCount;

    for (const seg of segments) {
      seg.position.z += move;
      if (seg.position.z > segmentLength * 1.15) {
        seg.position.z -= totalLength;
      }
    }

    for (const cloud of clouds) {
      cloud.position.x += dt * 0.6;
      if (cloud.position.x > 46) cloud.position.x = -46;
    }
  }

  return { segments, update };
}
