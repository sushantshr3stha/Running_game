import * as THREE from 'three';
import gsap from 'gsap';
import { GAME_CONFIG, MEME_TEXT, SKINS } from '../config.js';
import { useGameStore } from '../store/useGameStore.js';
import { createPlayerCharacter } from './playerBuilder.js';
import { createEnvironment } from './environmentBuilder.js';
import { createEntityFactories } from './entityBuilders.js';
import { ObjectPool } from './objectPool.js';
import { soundManager } from './soundManager.js';

function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

/**
 * Decoupled 3D runner engine powered by Three.js + GSAP + ObjectPool.
 * React only mounts the container canvas and reads lightweight throttled UI state from Zustand.
 */
export class RunnerEngine {
  constructor(container) {
    this.container = container;
    this.disposed = false;
    this.rafId = 0;
    this.lastTime = 0;
    this.uiSyncTimer = 0;

    // Gameplay state
    this.running = false;
    this.paused = false;
    this.gameOver = false;
    this.lane = 0; // -1 | 0 | 1
    this.playerX = 0;
    this.playerY = 0;
    this.speed = GAME_CONFIG.baseSpeed;
    this.distance = 0;
    this.scoreFloat = 0;
    this.elapsedRunTime = 0;
    this.runAnimTime = 0;

    // Jump & slide state
    this.isJumping = false;
    this.jumpTime = 0;
    this.isSliding = false;
    this.slideTimer = 0;
    this.bufferedJump = false;

    // Spawner state
    this.nextSpawnZ = -34;
    this.lastPatternGap = 24;
    this.spawnCounter = 0;
    this.powerUpTimers = { magnet: 0, shield: 0, double: 0 };
    this.invulnerableTimer = 0;
    this.lastSpeedMilestone = 0;

    // Camera state
    this.baseCamPos = new THREE.Vector3(0, 5.4, 9.6);
    this.baseCamLook = new THREE.Vector3(0, 1.5, -10);
    this.camTilt = 0;
    this.shakeOffset = { x: 0, y: 0 };

    // Touch swipe tracking
    this.touchStartX = 0;
    this.touchStartY = 0;
    this.touchActive = false;

    // Pop particle pool for juicy coin / shield / crash bursts
    this.particles = [];

    this._initScene();
    this._initPools();
    this._bindEvents();
    this._applyCurrentSkin();

    this.lastTime = performance.now();
    this._loop(this.lastTime);
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(GAME_CONFIG.skyColor);
    this.scene.fog = new THREE.Fog(
      GAME_CONFIG.fogColor,
      GAME_CONFIG.fogNear,
      GAME_CONFIG.fogFar
    );

    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(62, width / height, 0.1, 220);
    this.camera.position.copy(this.baseCamPos);
    this.camera.lookAt(this.baseCamLook);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.container.appendChild(this.renderer.domElement);

    // Bright sunny lighting rig
    const hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x4ade80, 1.15);
    this.scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xfffbeb, 1.45);
    dirLight.position.set(14, 26, 18);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(1024, 1024);
    dirLight.shadow.camera.near = 2;
    dirLight.shadow.camera.far = 85;
    const d = 18;
    dirLight.shadow.camera.left = -d;
    dirLight.shadow.camera.right = d;
    dirLight.shadow.camera.top = d;
    dirLight.shadow.camera.bottom = -d;
    this.scene.add(dirLight);

    // Subtle warm rim fill from behind-left
    const fillLight = new THREE.DirectionalLight(0xfde68a, 0.45);
    fillLight.position.set(-12, 8, -10);
    this.scene.add(fillLight);

    // Environment
    this.env = createEnvironment(this.scene);

    // Player character
    this.textureLoader = new THREE.TextureLoader();
    const initialSkinId = useGameStore.getState().selectedSkin;
    const skin = SKINS.find((s) => s.id === initialSkinId) || SKINS[0];
    this.player = createPlayerCharacter(skin, this.textureLoader);
    this.scene.add(this.player.root);

    // Particle burst container (simple pooled spheres)
    const pGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
    for (let i = 0; i < 36; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
      const mesh = new THREE.Mesh(pGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        mat,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.45,
      });
    }
  }

  _initPools() {
    this.entitiesGroup = new THREE.Group();
    this.scene.add(this.entitiesGroup);

    const factories = createEntityFactories();
    this.lowPool = new ObjectPool(factories.createLowBarrier, GAME_CONFIG.pools.lowBarrier);
    this.highPool = new ObjectPool(factories.createHighBarrier, GAME_CONFIG.pools.highBarrier);
    this.fullPool = new ObjectPool(factories.createFullBlock, GAME_CONFIG.pools.fullBlock);
    this.coinPool = new ObjectPool(factories.createCoin, GAME_CONFIG.pools.coin);
    this.powerUpPool = new ObjectPool(factories.createPowerUp, GAME_CONFIG.pools.powerUp);

    this.lowPool.mountAll(this.entitiesGroup);
    this.highPool.mountAll(this.entitiesGroup);
    this.fullPool.mountAll(this.entitiesGroup);
    this.coinPool.mountAll(this.entitiesGroup);
    this.powerUpPool.mountAll(this.entitiesGroup);
  }

  _applyCurrentSkin() {
    const skinId = useGameStore.getState().selectedSkin;
    const skin = SKINS.find((s) => s.id === skinId) || SKINS[0];
    this.player.applySkin(skin);
  }

  setSkin(skinId) {
    const skin = SKINS.find((s) => s.id === skinId) || SKINS[0];
    this.player.applySkin(skin);
  }

  _bindEvents() {
    this._onResize = () => {
      if (this.disposed) return;
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    };

    this._onKeyDown = (e) => {
      const code = e.code;
      const state = useGameStore.getState();

      if (code === 'Escape' && state.shopOpen) {
        state.setShopOpen(false);
        return;
      }

      if (code === 'Escape' || code === 'KeyP') {
        if (state.phase === 'playing') {
          this.pause();
          state.pauseGame();
        } else if (state.phase === 'paused') {
          this.resume();
          state.resumeGame();
        }
        return;
      }

      if (state.phase !== 'playing') {
        if (
          (code === 'Space' || code === 'Enter') &&
          !state.shopOpen &&
          (state.phase === 'gameover' || state.phase === 'menu')
        ) {
          e.preventDefault();
          soundManager.unlock();
          state.startGame();
          this.start();
        }
        return;
      }

      if (
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'Space'
      ) {
        e.preventDefault();
      }

      if (code === 'ArrowLeft' || code === 'KeyA') this.switchLane(-1);
      else if (code === 'ArrowRight' || code === 'KeyD') this.switchLane(1);
      else if (code === 'ArrowUp' || code === 'KeyW' || code === 'Space') this.jump();
      else if (code === 'ArrowDown' || code === 'KeyS') this.slide();
    };

    this._onTouchStart = (e) => {
      if (e.touches.length !== 1) return;
      const t = e.touches[0];
      this.touchStartX = t.clientX;
      this.touchStartY = t.clientY;
      this.touchActive = true;
    };

    this._onTouchMove = (e) => {
      if (!this.touchActive || e.touches.length !== 1) return;
      const state = useGameStore.getState();
      if (state.phase !== 'playing') return;

      const t = e.touches[0];
      const dx = t.clientX - this.touchStartX;
      const dy = t.clientY - this.touchStartY;
      const threshold = 28;

      if (Math.abs(dx) > threshold || Math.abs(dy) > threshold) {
        this.touchActive = false;
        if (Math.abs(dx) > Math.abs(dy)) {
          this.switchLane(dx > 0 ? 1 : -1);
        } else {
          if (dy < 0) this.jump();
          else this.slide();
        }
      }
    };

    this._onTouchEnd = () => {
      this.touchActive = false;
    };

    this._onVisibilityChange = () => {
      if (document.hidden && this.running && !this.paused) {
        this.pause();
        useGameStore.getState().pauseGame();
      }
    };

    window.addEventListener('resize', this._onResize);
    window.addEventListener('keydown', this._onKeyDown, { passive: false });
    document.addEventListener('visibilitychange', this._onVisibilityChange);
    this.container.addEventListener('touchstart', this._onTouchStart, { passive: true });
    this.container.addEventListener('touchmove', this._onTouchMove, { passive: true });
    this.container.addEventListener('touchend', this._onTouchEnd, { passive: true });
  }

  start() {
    this.lowPool.releaseAll();
    this.highPool.releaseAll();
    this.fullPool.releaseAll();
    this.coinPool.releaseAll();
    this.powerUpPool.releaseAll();

    gsap.killTweensOf(this);
    gsap.killTweensOf(this.shakeOffset);
    gsap.killTweensOf(this.player.rig.scale);
    gsap.killTweensOf(this.player.rig.rotation);

    this.running = true;
    this.paused = false;
    this.gameOver = false;
    this.lane = 0;
    this.playerX = 0;
    this.playerY = 0;
    this.camTilt = 0;
    this.shakeOffset.x = 0;
    this.shakeOffset.y = 0;
    this.speed = GAME_CONFIG.baseSpeed;
    this.distance = 0;
    this.scoreFloat = 0;
    this.elapsedRunTime = 0;
    this.isJumping = false;
    this.jumpTime = 0;
    this.isSliding = false;
    this.slideTimer = 0;
    this.bufferedJump = false;
    this.spawnCounter = 0;
    this.lastSpeedMilestone = 0;
    this.invulnerableTimer = 0;
    this.powerUpTimers = { magnet: 0, shield: 0, double: 0 };

    this.player.root.position.set(0, 0, 0);
    this.player.rig.position.set(0, 0, 0);
    this.player.rig.scale.set(1, 1, 1);
    this.player.rig.rotation.set(0, 0, 0);

    // Pre-populate track ahead so action begins immediately
    this.nextSpawnZ = -34;
    while (this.nextSpawnZ > GAME_CONFIG.spawnZ) {
      this._spawnWave(this.nextSpawnZ);
      this.nextSpawnZ -= this._computeNextGap();
    }

    soundManager.playBgm();
  }

  pause() {
    this.paused = true;
    soundManager.pauseBgm();
  }

  resume() {
    this.paused = false;
    this.lastTime = performance.now();
    soundManager.playBgm();
  }

  stopToMenu() {
    this.running = false;
    this.paused = false;
    this.gameOver = false;
    this.lowPool.releaseAll();
    this.highPool.releaseAll();
    this.fullPool.releaseAll();
    this.coinPool.releaseAll();
    this.powerUpPool.releaseAll();
    this.powerUpTimers = { magnet: 0, shield: 0, double: 0 };
    this.lane = 0;
    this.playerX = 0;
    this.playerY = 0;
    this.player.root.position.set(0, 0, 0);
    this.player.rig.position.set(0, 0, 0);
    this.player.rig.rotation.set(0, 0, 0);
    this.player.rig.scale.set(1, 1, 1);
    soundManager.pauseBgm();
  }

  switchLane(delta) {
    if (!this.running || this.paused || this.gameOver) return;
    const targetLane = Math.max(-1, Math.min(1, this.lane + delta));
    if (targetLane === this.lane) return;
    this.lane = targetLane;
    const targetX = this.lane * GAME_CONFIG.laneWidth;

    soundManager.play('lane');

    gsap.to(this, {
      playerX: targetX,
      duration: GAME_CONFIG.laneSwitchDuration,
      ease: 'power2.out',
      overwrite: true,
    });

    // Slight punchy bank tilt on character & camera
    const tiltDir = -delta;
    gsap.fromTo(
      this,
      { camTilt: tiltDir * 0.048 },
      { camTilt: 0, duration: 0.28, ease: 'power2.out', overwrite: true }
    );
    gsap.fromTo(
      this.player.rig.rotation,
      { z: tiltDir * 0.26 },
      { z: 0, duration: 0.26, ease: 'power2.out', overwrite: 'auto' }
    );
  }

  jump() {
    if (!this.running || this.paused || this.gameOver) return;
    if (this.isJumping) {
      this.bufferedJump = true;
      return;
    }

    // Cancel slide immediately if player jumps out of a slide
    if (this.isSliding) {
      this.isSliding = false;
      this.slideTimer = 0;
      gsap.killTweensOf(this.player.rig.scale);
      gsap.killTweensOf(this.player.rig.rotation, 'x');
      this.player.rig.scale.set(1, 1, 1);
      this.player.rig.rotation.x = 0;
    }

    this.isJumping = true;
    this.jumpTime = 0;
    this.bufferedJump = false;
    soundManager.play('jump');
    this._spawnBurst(this.playerX, 0.2, 0.2, 0xe2e8f0, 4);

    // Quick cartoon stretch on takeoff
    gsap.fromTo(
      this.player.rig.scale,
      { x: 0.86, y: 1.2, z: 0.86 },
      { x: 1, y: 1, z: 1, duration: 0.22, ease: 'back.out(2)', overwrite: true }
    );
  }

  slide() {
    if (!this.running || this.paused || this.gameOver) return;

    // Fast-drop if player hits Down while mid-air (super crisp Subway Surfers feel!)
    if (this.isJumping) {
      this.isJumping = false;
      this.jumpTime = 0;
      this.playerY = 0;
      this._spawnBurst(this.playerX, 0.15, 0.2, 0xe2e8f0, 6);
    }

    this.isSliding = true;
    this.slideTimer = GAME_CONFIG.slideDuration;
    soundManager.play('slide');

    gsap.to(this.player.rig.scale, {
      x: 1.12,
      y: 0.56,
      z: 1.12,
      duration: 0.1,
      ease: 'power2.out',
      overwrite: true,
    });
    gsap.to(this.player.rig.rotation, {
      x: -0.45,
      duration: 0.1,
      ease: 'power2.out',
      overwrite: 'auto',
    });
  }

  _computeNextGap() {
    const speedFactor = (this.speed - GAME_CONFIG.baseSpeed) / (GAME_CONFIG.maxSpeed - GAME_CONFIG.baseSpeed);
    const minGap = GAME_CONFIG.minObstacleGap + speedFactor * 4.5;
    const maxGap = GAME_CONFIG.maxObstacleGap + speedFactor * 5.0;
    return minGap + Math.random() * (maxGap - minGap);
  }

  _spawnObstacleInLane(pool, laneIndex, zPos) {
    const item = pool.acquire(this.entitiesGroup);
    item.lane = laneIndex;
    item.mesh.position.set(laneIndex * GAME_CONFIG.laneWidth, 0, zPos);
    return item;
  }

  _spawnCoinLine(laneIndex, startZ, count, spacing = 2.4, arcHeight = 0) {
    for (let i = 0; i < count; i++) {
      const coin = this.coinPool.acquire(this.entitiesGroup);
      const t = count > 1 ? i / (count - 1) : 0.5;
      const y = 1.05 + Math.sin(t * Math.PI) * arcHeight;
      coin.baseY = y;
      coin.phase = i * 0.45;
      coin.mesh.position.set(
        laneIndex * GAME_CONFIG.laneWidth,
        y,
        startZ - i * spacing
      );
    }
  }

  _spawnPowerUp(laneIndex, zPos) {
    const kinds = ['magnet', 'shield', 'double'];
    const kind = pickRandom(kinds);
    const p = this.powerUpPool.acquire(this.entitiesGroup);
    p.kind = kind;
    p.setKind(kind);
    p.baseY = 1.45;
    p.mesh.position.set(laneIndex * GAME_CONFIG.laneWidth, 1.45, zPos);
  }

  _spawnWave(zPos) {
    this.spawnCounter++;
    const lanes = [-1, 0, 1];
    // Shuffle lanes for variety
    for (let i = lanes.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [lanes[i], lanes[j]] = [lanes[j], lanes[i]];
    }

    const patternRoll = Math.random();
    let coinLane = lanes[2];

    if (patternRoll < 0.25) {
      // Single jump barrier with reward arc of coins above it!
      this._spawnObstacleInLane(this.lowPool, lanes[0], zPos);
      this._spawnCoinLine(lanes[0], zPos + 4.2, 5, 2.1, 2.2);
      coinLane = lanes[1];
      if (Math.random() < 0.45) {
        this._spawnCoinLine(coinLane, zPos + 2, 4, 2.4, 0);
      }
    } else if (patternRoll < 0.45) {
      // Single high slide barrier with floor coins straight underneath!
      this._spawnObstacleInLane(this.highPool, lanes[0], zPos);
      this._spawnCoinLine(lanes[0], zPos + 3.6, 4, 2.3, 0);
      if (Math.random() < 0.65) {
        this._spawnObstacleInLane(this.fullPool, lanes[1], zPos);
      }
    } else if (patternRoll < 0.72) {
      // Two blocked lanes (always leaves at least 1 guaranteed open lane!)
      const firstType = Math.random() < 0.65 ? this.fullPool : this.lowPool;
      const secondType = Math.random() < 0.5 ? this.fullPool : Math.random() < 0.5 ? this.lowPool : this.highPool;
      this._spawnObstacleInLane(firstType, lanes[0], zPos);
      this._spawnObstacleInLane(secondType, lanes[1], zPos);
      // Guide coins along the open lane
      this._spawnCoinLine(lanes[2], zPos + 4.5, 5, 2.4, 0);
      coinLane = lanes[2];
    } else {
      // Classic full-block truck + jump/slide combo, keeping lanes[2] open
      this._spawnObstacleInLane(this.fullPool, lanes[0], zPos);
      const comboPool = Math.random() < 0.5 ? this.highPool : this.lowPool;
      this._spawnObstacleInLane(comboPool, lanes[1], zPos + (Math.random() < 0.5 ? 2.5 : -2.5));
      this._spawnCoinLine(lanes[2], zPos + 4, 4, 2.5, 0);
      coinLane = lanes[2];
    }

    // Spawn a juicy power-up every ~5 waves
    if (this.spawnCounter % 5 === 0 && Math.random() < 0.85) {
      this._spawnPowerUp(coinLane, zPos - 7.5);
    }
  }

  _spawnBurst(x, y, z, colorHex, count = 10) {
    let spawned = 0;
    for (const p of this.particles) {
      if (p.life > 0) continue;
      p.life = 0.42 + Math.random() * 0.2;
      p.maxLife = p.life;
      p.mat.color.setHex(colorHex);
      p.mesh.position.set(x, y, z);
      p.mesh.scale.setScalar(1);
      p.mesh.visible = true;
      p.vx = (Math.random() - 0.5) * 9;
      p.vy = 2.5 + Math.random() * 6.5;
      p.vz = (Math.random() - 0.5) * 7;
      spawned++;
      if (spawned >= count) break;
    }
  }

  _triggerShake(intensity = 0.55, duration = 0.42) {
    gsap.killTweensOf(this.shakeOffset);
    const tl = gsap.timeline();
    const steps = 7;
    const stepDur = duration / steps;
    for (let i = 0; i < steps - 1; i++) {
      const falloff = 1 - i / steps;
      tl.to(this.shakeOffset, {
        x: (Math.random() * 2 - 1) * intensity * falloff,
        y: (Math.random() * 2 - 1) * intensity * falloff,
        duration: stepDur,
        ease: 'none',
      });
    }
    tl.to(this.shakeOffset, { x: 0, y: 0, duration: stepDur, ease: 'power2.out' });
  }

  _handleCrash(obstacleType) {
    const store = useGameStore.getState();

    // Shield saves the player with a huge "CLUTCH!" pop-up!
    if (this.powerUpTimers.shield > 0) {
      this.powerUpTimers.shield = 0;
      this.invulnerableTimer = 1.05;
      this._triggerShake(0.35, 0.25);
      this._spawnBurst(this.playerX, this.playerY + 1.2, 0, 0x38bdf8, 16);
      soundManager.play('shieldBreak');
      store.triggerMemePopup(pickRandom(MEME_TEXT.shieldSave), 'sky');
      store.setPowerUps({ ...this.powerUpTimers });
      return;
    }

    this.running = false;
    this.gameOver = true;
    soundManager.pauseBgm();
    soundManager.play('crash');
    this._triggerShake(0.75, 0.48);
    this._spawnBurst(this.playerX, this.playerY + 1.1, 0, 0xf43f5e, 18);

    // Funny knockback tumble
    gsap.to(this.player.rig.rotation, { x: -1.15, z: 0.4, duration: 0.28, ease: 'power2.out' });
    gsap.to(this.player.rig.position, { y: 0.4, duration: 0.16, yoyo: true, repeat: 1 });

    const reasons = {
      low: 'Tripped on a barrier 💀',
      high: 'Forgot to slide lmao',
      full: 'Head-on truck BONK',
    };
    const finalScore = Math.floor(this.scoreFloat);
    store.triggerMemePopup(pickRandom(MEME_TEXT.crash), 'red');
    store.endGame(finalScore, reasons[obstacleType] || 'You got bonked');
  }

  _updateParticles(dt) {
    for (const p of this.particles) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        continue;
      }
      p.vy -= 18 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += dt * 7;
      p.mesh.rotation.y += dt * 6;
      p.mesh.scale.setScalar(Math.max(0.05, p.life / p.maxLife));
    }
  }

  _updatePlayer(dt) {
    // Jump parabolic arc
    if (this.isJumping) {
      this.jumpTime += dt;
      const t = this.jumpTime / GAME_CONFIG.jumpDuration;
      if (t >= 1) {
        this.isJumping = false;
        this.jumpTime = 0;
        this.playerY = 0;
        // Squash on landing
        gsap.fromTo(
          this.player.rig.scale,
          { x: 1.15, y: 0.84, z: 1.15 },
          { x: 1, y: 1, z: 1, duration: 0.16, ease: 'power2.out' }
        );
        if (this.bufferedJump) {
          this.jump();
        }
      } else {
        this.playerY = 4 * GAME_CONFIG.jumpHeight * t * (1 - t);
      }
    } else {
      this.playerY = 0;
    }

    // Slide timer
    if (this.isSliding) {
      this.slideTimer -= dt;
      if (this.slideTimer <= 0) {
        this.isSliding = false;
        this.slideTimer = 0;
        gsap.to(this.player.rig.scale, {
          x: 1,
          y: 1,
          z: 1,
          duration: 0.14,
          ease: 'power2.out',
        });
        gsap.to(this.player.rig.rotation, {
          x: 0,
          duration: 0.14,
          ease: 'power2.out',
        });
      }
    }

    // Position & shadow scale
    this.player.root.position.set(this.playerX, this.playerY, 0);
    const shadowScale = Math.max(0.42, 1 - this.playerY * 0.16);
    this.player.shadow.position.y = -this.playerY + 0.03;
    this.player.shadow.scale.setScalar(shadowScale);

    // Invulnerability blink after shield break
    if (this.invulnerableTimer > 0) {
      this.invulnerableTimer -= dt;
      this.player.rig.visible = Math.floor(this.invulnerableTimer * 18) % 2 === 0;
    } else {
      this.player.rig.visible = true;
    }

    // Limb run cycle
    const animSpeed = 9 + (this.speed / GAME_CONFIG.baseSpeed) * 6;
    this.runAnimTime += dt * (this.running ? animSpeed : 4);
    const swing = this.isJumping ? 0.5 : Math.sin(this.runAnimTime) * (this.running ? 0.85 : 0.25);

    this.player.leftLegPivot.rotation.x = swing;
    this.player.rightLegPivot.rotation.x = -swing;
    this.player.leftArmPivot.rotation.x = -swing * 0.9;
    this.player.rightArmPivot.rotation.x = swing * 0.9;

    // Fun head bob & wobble
    if (!this.isSliding && !this.isJumping) {
      this.player.rig.position.y = Math.abs(Math.sin(this.runAnimTime)) * 0.14;
      this.player.headGroup.rotation.z = Math.sin(this.runAnimTime * 0.5) * 0.08;
    } else {
      this.player.rig.position.y = 0;
      this.player.headGroup.rotation.z = 0;
    }

    // Update power-up aura visuals
    const now = this.runAnimTime;
    this.player.shieldBubble.visible = this.powerUpTimers.shield > 0;
    this.player.shieldRing.visible = this.powerUpTimers.shield > 0;
    if (this.powerUpTimers.shield > 0) {
      this.player.shieldRing.rotation.y = now * 0.35;
      this.player.shieldRing.rotation.x = Math.sin(now * 0.2) * 0.5;
    }

    this.player.magnetRing.visible = this.powerUpTimers.magnet > 0;
    if (this.powerUpTimers.magnet > 0) {
      const pulse = 1 + Math.sin(now * 0.7) * 0.14;
      this.player.magnetRing.scale.setScalar(pulse);
    }

    this.player.doubleRing.visible = this.powerUpTimers.double > 0;
    if (this.powerUpTimers.double > 0) {
      this.player.doubleRing.rotation.z = now * 0.4;
    }
  }

  _checkObstaclePool(pool, dz) {
    const pHalfW = GAME_CONFIG.playerHitbox.halfWidth;
    const pHalfD = GAME_CONFIG.playerHitbox.halfDepth;
    const pMinY = this.playerY;
    const pMaxY =
      this.playerY +
      (this.isSliding
        ? GAME_CONFIG.playerHitbox.slideHeight
        : GAME_CONFIG.playerHitbox.standHeight);

    pool.forEachActive((item) => {
      item.mesh.position.z += dz;
      const z = item.mesh.position.z;

      if (z > GAME_CONFIG.despawnZ) {
        pool.release(item);
        return;
      }

      if (this.invulnerableTimer > 0 || !this.running) return;

      const xDiff = Math.abs(item.mesh.position.x - this.playerX);
      const zDiff = Math.abs(z);

      if (
        xDiff < item.halfWidth + pHalfW - 0.18 &&
        zDiff < item.halfDepth + pHalfD - 0.16 &&
        pMaxY > item.hitMinY + 0.08 &&
        pMinY < item.hitMaxY - 0.08
      ) {
        pool.release(item);
        this._handleCrash(item.type);
      }
    });
  }

  _updateCoins(dt, dz) {
    const store = useGameStore.getState();
    const magnetOn = this.powerUpTimers.magnet > 0;
    const magnetR2 = GAME_CONFIG.magnetRadius * GAME_CONFIG.magnetRadius;
    const pY = this.playerY + (this.isSliding ? 0.55 : 1.05);

    this.coinPool.forEachActive((coin) => {
      coin.mesh.position.z += dz;
      coin.phase += dt * 4.5;
      coin.mesh.rotation.y += dt * 3.8;

      if (magnetOn) {
        const dx = this.playerX - coin.mesh.position.x;
        const dy = pY - coin.mesh.position.y;
        const dzp = -coin.mesh.position.z;
        const dist2 = dx * dx + dy * dy + dzp * dzp;
        if (dist2 < magnetR2 && dist2 > 0.01) {
          const dist = Math.sqrt(dist2);
          const pull = Math.min(dist, GAME_CONFIG.magnetPullSpeed * dt);
          coin.mesh.position.x += (dx / dist) * pull;
          coin.mesh.position.y += (dy / dist) * pull;
          coin.mesh.position.z += (dzp / dist) * pull;
        }
      } else {
        coin.mesh.position.y = coin.baseY + Math.sin(coin.phase) * 0.14;
      }

      if (coin.mesh.position.z > GAME_CONFIG.despawnZ) {
        this.coinPool.release(coin);
        return;
      }

      // Coin pickup collision
      const dx = coin.mesh.position.x - this.playerX;
      const dy = coin.mesh.position.y - pY;
      const dzp = coin.mesh.position.z;
      if (Math.abs(dx) < 1.08 && Math.abs(dy) < 1.18 && Math.abs(dzp) < 1.15) {
        this.coinPool.release(coin);
        const mult = this.powerUpTimers.double > 0 ? 2 : 1;
        store.addCoin(1);
        this.scoreFloat += GAME_CONFIG.coinScoreValue * mult;
        soundManager.play('coin');
        this._spawnBurst(coin.mesh.position.x, coin.mesh.position.y, 0, 0xfacc15, 5);

        const streak = useGameStore.getState().coinStreak;
        if (streak > 0 && streak % GAME_CONFIG.coinStreakThreshold === 0) {
          store.triggerMemePopup(pickRandom(MEME_TEXT.streak), 'yellow');
        }
      }
    });
  }

  _updatePowerUps(dt, dz) {
    const store = useGameStore.getState();
    const pY = this.playerY + 1.05;

    this.powerUpPool.forEachActive((p) => {
      p.mesh.position.z += dz;
      p.phase += dt * 3.8;
      p.mesh.position.y = p.baseY + Math.sin(p.phase) * 0.24;
      p.core.rotation.y += dt * 2.8;
      p.core.rotation.x += dt * 1.4;
      p.ring.rotation.z -= dt * 2.6;

      if (p.mesh.position.z > GAME_CONFIG.despawnZ) {
        this.powerUpPool.release(p);
        return;
      }

      if (
        Math.abs(p.mesh.position.x - this.playerX) < 1.18 &&
        Math.abs(p.mesh.position.y - pY) < 1.38 &&
        Math.abs(p.mesh.position.z) < 1.2
      ) {
        const kind = p.kind;
        this.powerUpPool.release(p);
        this.powerUpTimers[kind] = GAME_CONFIG.powerUpDuration[kind];
        soundManager.play('powerup');
        const burstColors = { magnet: 0xf43f5e, shield: 0x38bdf8, double: 0xfacc15 };
        this._spawnBurst(this.playerX, pY, 0, burstColors[kind], 14);
        store.triggerMemePopup(pickRandom(MEME_TEXT.powerup), kind === 'shield' ? 'sky' : kind === 'magnet' ? 'pink' : 'yellow');
        store.setPowerUps({ ...this.powerUpTimers });
      }
    });
  }

  _updateCamera() {
    if (this.running || this.gameOver) {
      // Dynamic FOV widens smoothly with speed for that exhilarating rush!
      const speedRatio = Math.max(
        0,
        Math.min(1, (this.speed - GAME_CONFIG.baseSpeed) / (GAME_CONFIG.maxSpeed - GAME_CONFIG.baseSpeed))
      );
      const targetFov = 62 + speedRatio * 10;
      if (Math.abs(this.camera.fov - targetFov) > 0.05) {
        this.camera.fov += (targetFov - this.camera.fov) * 0.08;
        this.camera.updateProjectionMatrix();
      }

      // Smooth slight follow behind player X with tilt and crash shake
      this.camera.position.x =
        this.playerX * 0.36 + this.shakeOffset.x;
      this.camera.position.y =
        this.baseCamPos.y + this.playerY * 0.18 + this.shakeOffset.y;
      this.camera.position.z = this.baseCamPos.z;
      this.camera.lookAt(
        this.playerX * 0.24 + this.shakeOffset.x * 0.5,
        1.7 + this.playerY * 0.12,
        -12
      );
      this.camera.rotateZ(this.camTilt);
    } else {
      if (Math.abs(this.camera.fov - 62) > 0.1) {
        this.camera.fov = 62;
        this.camera.updateProjectionMatrix();
      }
      // Lively hero angle on the start screen
      const t = performance.now() * 0.0005;
      this.camera.position.set(
        Math.sin(t) * 1.4,
        4.1 + Math.cos(t * 1.3) * 0.2,
        7.6
      );
      this.camera.lookAt(0, 1.55, -8);
    }
  }

  _loop = (now) => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this._loop);

    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(rawDt, 0.05); // clamp for tab-switch safety

    if (this.paused) {
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (this.running) {
      this.elapsedRunTime += dt;
      this.speed = Math.min(
        GAME_CONFIG.maxSpeed,
        GAME_CONFIG.baseSpeed + this.elapsedRunTime * GAME_CONFIG.speedIncreasePerSec
      );
      const dz = this.speed * dt;
      this.distance += dz;
      const mult = this.powerUpTimers.double > 0 ? 2 : 1;
      this.scoreFloat += dz * GAME_CONFIG.distanceScoreMultiplier * 0.1 * mult;

      // Fun milestone pop-up when speed jumps noticeably
      const speedMilestone = Math.floor((this.speed - GAME_CONFIG.baseSpeed) / 10);
      if (speedMilestone > this.lastSpeedMilestone && speedMilestone <= 3) {
        this.lastSpeedMilestone = speedMilestone;
        useGameStore.getState().triggerMemePopup(pickRandom(MEME_TEXT.speedUp), 'green');
      }

      // Tick power-up timers
      for (const k of ['magnet', 'shield', 'double']) {
        if (this.powerUpTimers[k] > 0) {
          this.powerUpTimers[k] = Math.max(0, this.powerUpTimers[k] - dt);
        }
      }

      // Scroll world & spawn waves ahead
      this.env.update(dt, this.speed);
      this.nextSpawnZ += dz;
      while (this.nextSpawnZ > GAME_CONFIG.spawnZ) {
        this._spawnWave(this.nextSpawnZ);
        this.nextSpawnZ -= this._computeNextGap();
      }

      this._updatePlayer(dt);
      this._checkObstaclePool(this.lowPool, dz);
      this._checkObstaclePool(this.highPool, dz);
      this._checkObstaclePool(this.fullPool, dz);
      this._updateCoins(dt, dz);
      this._updatePowerUps(dt, dz);

      // Throttled Zustand HUD sync (~15-20 fps for ultra-smooth UI without React spam)
      this.uiSyncTimer += dt;
      if (this.uiSyncTimer >= 0.06) {
        this.uiSyncTimer = 0;
        useGameStore.getState().syncRunStats({
          score: Math.floor(this.scoreFloat),
          distance: Math.floor(this.distance),
          speed: this.speed,
          powerUps: { ...this.powerUpTimers },
        });
      }
    } else if (!this.gameOver) {
      // Idle gentle jog on the menu screen
      this.env.update(dt, 7);
      this._updatePlayer(dt);
    }

    this._updateParticles(dt);
    this._updateCamera();
    this.renderer.render(this.scene, this.camera);
  };

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    gsap.killTweensOf(this);
    gsap.killTweensOf(this.shakeOffset);
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('keydown', this._onKeyDown);
    document.removeEventListener('visibilitychange', this._onVisibilityChange);
    this.container.removeEventListener('touchstart', this._onTouchStart);
    this.container.removeEventListener('touchmove', this._onTouchMove);
    this.container.removeEventListener('touchend', this._onTouchEnd);
    soundManager.stopBgm();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
