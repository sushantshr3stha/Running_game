import * as THREE from 'three';
import gsap from 'gsap';
import { GAME_CONFIG, MEME_TEXT, SKINS } from '../config.js';
import {
  CHASER_CONFIG,
  BRUH_REACTIONS,
  CAUGHT_TITLES,
  LEAVING_LINES,
  getChaserById,
  pickRandomChaser,
} from '../chasers.js';
import { CONTROLS, PREVENT_DEFAULT_CODES, matchesKey } from '../controls.js';
import { useGameStore } from '../store/useGameStore.js';
import { createPlayerCharacter } from './playerBuilder.js';
import { createChaserCharacter } from './chaserBuilder.js';
import { createEnvironment } from './environmentBuilder.js';
import { createEntityFactories } from './entityBuilders.js';
import { createProjectileFactories } from './projectileBuilders.js';
import { ObjectPool } from './objectPool.js';
import { soundManager } from './soundManager.js';

const MIN_LANE_INDEX = 0;
const MAX_LANE_INDEX = GAME_CONFIG.laneCount - 1;
const CENTER_LANE_INDEX = Math.floor(GAME_CONFIG.laneCount / 2);

function clampLane(index) {
  return Math.max(MIN_LANE_INDEX, Math.min(MAX_LANE_INDEX, index));
}

function getLaneX(laneIndex) {
  return GAME_CONFIG.lanes[clampLane(laneIndex)] * GAME_CONFIG.laneWidth;
}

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
    this.lane = CENTER_LANE_INDEX; // 0 = left | 1 = center | 2 = right
    this.playerX = getLaneX(this.lane);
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

    // Chaser state machine: 'HIDDEN' | 'ARRIVING' | 'CHASING' | 'LEAVING' | 'CAUGHT'
    this.chaserState = 'HIDDEN';
    this.activeChaser = getChaserById(useGameStore.getState().activeChaserId);
    this.chaserMotion = { z: CHASER_CONFIG.leaveEndZ };
    this.chaserZ = CHASER_CONFIG.leaveEndZ;
    this.targetChaserZ = CHASER_CONFIG.stumbleZ;
    this.chaserX = 0;
    this.chaserAnimTime = 0;
    this.chaserMood = 'chase';
    this.chaserMoodTimer = 0;
    this.stumbles = 0;
    this.chaseTimer = 0;
    this.stumbleSlowTimer = 0;
    this.recoveryDelayTimer = 0;
    this.speechTimer = 0;
    this.attackTimer = 0;
    this.caughtInProgress = false;
    this.caughtTimer = 0;
    this.pendingCaughtReason = '';
    this.pendingCaughtTitle = CAUGHT_TITLES[0];
    this.caughtZoomProgress = { t: 0 };

    // Camera state (pulled back slightly so the chaser is clearly visible behind the player)
    this.baseCamPos = new THREE.Vector3(0, 5.6, 11.4);
    this.baseCamLook = new THREE.Vector3(0, 1.7, -12);
    this.camTilt = 0;
    this.shakeOffset = { x: 0, y: 0 };

    // Touch & mouse swipe tracking
    this.swipeStartX = 0;
    this.swipeStartY = 0;
    this.swipeActive = false;
    this.swipePointerId = null;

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

    // Chaser character (pooled in scene, HIDDEN by default until first stumble!)
    this.chaser = createChaserCharacter(this.activeChaser, this.textureLoader);
    this.chaser.root.position.set(0, 0, this.chaserZ);
    this.chaser.root.visible = false;
    this.scene.add(this.chaser.root);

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

    // Pooled chaser projectiles
    const projectileFactories = createProjectileFactories();
    this.slipperPool = new ObjectPool(projectileFactories.createSlipper, GAME_CONFIG.pools.slipper);
    this.parcelPool = new ObjectPool(projectileFactories.createParcel, GAME_CONFIG.pools.parcel);
    this.chalkPool = new ObjectPool(projectileFactories.createChalk, GAME_CONFIG.pools.chalk);
    this.rentCoinPool = new ObjectPool(projectileFactories.createRentCoin, GAME_CONFIG.pools.rentCoin);

    this.slipperPool.mountAll(this.entitiesGroup);
    this.parcelPool.mountAll(this.entitiesGroup);
    this.chalkPool.mountAll(this.entitiesGroup);
    this.rentCoinPool.mountAll(this.entitiesGroup);
  }

  _releaseAllProjectiles() {
    this.slipperPool.releaseAll();
    this.parcelPool.releaseAll();
    this.chalkPool.releaseAll();
    this.rentCoinPool.releaseAll();
  }

  _selectChaserForRun() {
    const selected = useGameStore.getState().selectedChaser;
    this.activeChaser =
      selected === 'random'
        ? pickRandomChaser(this.activeChaser?.id)
        : getChaserById(selected);
    this.chaser.applyChaser(this.activeChaser);
    useGameStore.getState().setActiveChaser(this.activeChaser.id);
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

      // Always prevent scrolling / default button activation for nav keys
      if (PREVENT_DEFAULT_CODES.has(code)) {
        e.preventDefault();
      }

      // Ignore auto-repeat while a key is held down
      if (e.repeat) return;

      const state = useGameStore.getState();

      if (code === 'Escape' && state.shopOpen) {
        state.setShopOpen(false);
        return;
      }

      const isModifierKey =
        code === 'ShiftLeft' ||
        code === 'ShiftRight' ||
        code === 'ControlLeft' ||
        code === 'ControlRight';
      const hasSystemModifier = e.metaKey || e.altKey || (!isModifierKey && e.ctrlKey);

      if (!hasSystemModifier && matchesKey(code, CONTROLS.mute)) {
        soundManager.unlock();
        state.toggleMute();
        return;
      }

      if (!hasSystemModifier && matchesKey(code, CONTROLS.fullscreen)) {
        this.toggleFullscreen();
        return;
      }

      if (!hasSystemModifier && matchesKey(code, CONTROLS.pause)) {
        if (state.phase === 'playing') {
          this.pause();
          state.pauseGame();
        } else if (state.phase === 'paused') {
          this.resume();
          state.resumeGame();
        }
        return;
      }

      if (
        !hasSystemModifier &&
        matchesKey(code, CONTROLS.restart) &&
        !state.shopOpen &&
        state.phase !== 'menu'
      ) {
        soundManager.unlock();
        state.startGame();
        this.start();
        return;
      }

      if (state.phase !== 'playing') {
        if (
          !hasSystemModifier &&
          !state.shopOpen &&
          ((state.phase === 'menu' && matchesKey(code, CONTROLS.start)) ||
            (state.phase === 'gameover' && matchesKey(code, CONTROLS.restartOnGameOver)))
        ) {
          soundManager.unlock();
          state.startGame();
          this.start();
        }
        return;
      }

      // Movement actions (ignore Alt/Meta chords; allow Shift/Ctrl themselves for slide)
      if (e.metaKey || e.altKey) return;

      if (matchesKey(code, CONTROLS.left)) this.switchLane(-1);
      else if (matchesKey(code, CONTROLS.right)) this.switchLane(1);
      else if (matchesKey(code, CONTROLS.jump)) this.jump();
      else if (matchesKey(code, CONTROLS.slide)) this.slide();
    };

    this._onPointerDown = (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      this.swipeStartX = e.clientX;
      this.swipeStartY = e.clientY;
      this.swipeActive = true;
      this.swipePointerId = e.pointerId;
    };

    this._onPointerMove = (e) => {
      if (!this.swipeActive || e.pointerId !== this.swipePointerId) return;
      const state = useGameStore.getState();
      if (state.phase !== 'playing') return;

      const dx = e.clientX - this.swipeStartX;
      const dy = e.clientY - this.swipeStartY;
      const threshold = 28;

      if (Math.abs(dx) > threshold || Math.abs(dy) > threshold) {
        this.swipeActive = false;
        this.swipePointerId = null;
        if (Math.abs(dx) > Math.abs(dy)) {
          this.switchLane(dx > 0 ? 1 : -1);
        } else {
          if (dy < 0) this.jump();
          else this.slide();
        }
      }
    };

    this._onPointerUp = (e) => {
      if (e.pointerId === this.swipePointerId) {
        this.swipeActive = false;
        this.swipePointerId = null;
      }
    };

    this._onVisibilityChange = () => {
      if (document.hidden && this.running && !this.paused) {
        this.pause();
        useGameStore.getState().pauseGame();
      }
    };

    window.addEventListener('resize', this._onResize);
    window.addEventListener('keydown', this._onKeyDown, { passive: false });
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('pointercancel', this._onPointerUp);
    document.addEventListener('visibilitychange', this._onVisibilityChange);
    this.container.addEventListener('pointerdown', this._onPointerDown);
    this.container.addEventListener('pointermove', this._onPointerMove);
  }

  _clearChaserTweens() {
    gsap.killTweensOf(this.chaserMotion);
    gsap.killTweensOf(this.caughtZoomProgress);
    gsap.killTweensOf(this.chaser.root.position);
    gsap.killTweensOf(this.chaser.ringLight.scale);
    gsap.killTweensOf(this.chaser.rig.scale);
    gsap.killTweensOf(this.chaser.rig.rotation);
    gsap.killTweensOf(this.chaser.headGroup.rotation);
    gsap.killTweensOf(this.chaser.leftArmPivot.rotation);
    gsap.killTweensOf(this.chaser.rightArmPivot.rotation);
  }

  _resetChaserPose() {
    this.chaser.ringLight.scale.set(1, 1, 1);
    this.chaser.rig.position.set(0, 0, 0);
    this.chaser.rig.scale.set(1, 1, 1);
    this.chaser.rig.rotation.set(0, 0, 0);
    this.chaser.headGroup.rotation.set(0, 0, 0);
    this.chaser.leftArmPivot.rotation.set(0, 0, 0);
    this.chaser.rightArmPivot.rotation.set(0, 0, 0);
  }

  /**
   * Central chaser state machine:
   * HIDDEN -> ARRIVING -> CHASING -> LEAVING -> HIDDEN
   * ARRIVING / CHASING -> CAUGHT (on second crash)
   */
  _setChaserState(nextState, opts = {}) {
    const prevState = this.chaserState;
    this.chaserState = nextState;
    const store = useGameStore.getState();

    // Always clear previous chaser tweens on state transitions so nothing leaks
    this._clearChaserTweens();
    console.log('[chaser-state]', `${prevState} -> ${nextState}`, {
      chaser: this.activeChaser?.id,
      stumbles: this.stumbles,
    });

    if (nextState === 'HIDDEN') {
      this.chaser.root.visible = false;
      this._resetChaserPose();
      this.chaserMotion.z = CHASER_CONFIG.leaveEndZ;
      this.chaserZ = CHASER_CONFIG.leaveEndZ;
      this.targetChaserZ = CHASER_CONFIG.stumbleZ;
      this.chaserMood = 'chase';
      this.chaserMoodTimer = 0;
      this.stumbles = 0;
      this.chaseTimer = 0;
      this.stumbleSlowTimer = 0;
      this.recoveryDelayTimer = 0;
      this.speechTimer = 0;
      this.attackTimer = 0;
      store.clearChaserSpeech();
      store.syncRunStats({
        score: Math.floor(this.scoreFloat),
        distance: Math.floor(this.distance),
        speed: this.speed,
        powerUps: { ...this.powerUpTimers },
        chaserState: 'HIDDEN',
        stumbles: 0,
        stumbleTimer: 0,
        chaserDistance: 1,
        chaserMood: 'chase',
      });
      return;
    }

    if (nextState === 'ARRIVING') {
      // Pick the chaser NOW (when it arrives), not at game start!
      this._selectChaserForRun();
      this._resetChaserPose();
      this.chaser.root.visible = true;
      this.chaserX = this.playerX;
      this.chaserMotion.z = CHASER_CONFIG.arriveStartZ;
      this.chaserZ = CHASER_CONFIG.arriveStartZ;
      this.targetChaserZ = CHASER_CONFIG.stumbleZ;
      this.chaser.root.position.set(this.chaserX, 0, this.chaserZ);

      this.stumbles = 1;
      this.chaseTimer = CHASER_CONFIG.CHASE_DURATION;
      this.stumbleSlowTimer = CHASER_CONFIG.stumbleSlowDuration;
      this.recoveryDelayTimer = CHASER_CONFIG.recoveryDelaySec;
      this.invulnerableTimer = CHASER_CONFIG.stumbleInvulnerableSec;
      this.chaserMood = 'chase';
      this.chaserMoodTimer = 0;
      this.speechTimer = 0;
      this.attackTimer = 0;

      soundManager.play('vineBoom');
      soundManager.play('crash');
      if (Math.random() < 0.75) soundManager.play('voiceShout');
      this._triggerShake(0.55, 0.36);
      this._spawnBurst(this.playerX, this.playerY + 0.9, 0, 0xfacc15, 14);

      gsap.fromTo(
        this.player.rig.rotation,
        { x: 0.42, z: 0.38 },
        { x: 0, z: 0, duration: 0.48, ease: 'elastic.out(1, 0.45)', overwrite: 'auto' }
      );
      gsap.fromTo(
        this.chaser.rig.scale,
        { x: 1.16, y: 1.16, z: 1.16 },
        { x: 1, y: 1, z: 1, duration: 0.36, ease: 'back.out(2)' }
      );
      gsap.to(this.chaserMotion, {
        z: CHASER_CONFIG.stumbleZ,
        duration: CHASER_CONFIG.ARRIVE_DURATION,
        ease: 'power3.out',
        onComplete: () => {
          if (!this.disposed && this.running && this.chaserState === 'ARRIVING') {
            this._setChaserState('CHASING');
          }
        },
      });

      store.setChaserState('ARRIVING');
      store.triggerMemePopup('BRUH', 'red');
      store.triggerChaserSpeech(pickRandom(this.activeChaser.speechLines), this.activeChaser, false);
      return;
    }

    if (nextState === 'CHASING') {
      this.chaser.root.visible = true;
      this.chaserZ = this.chaserMotion.z;
      this.targetChaserZ = Math.max(CHASER_CONFIG.stumbleZ, this.chaserMotion.z);
      this.speechTimer = 1.8;
      this.attackTimer = CHASER_CONFIG.firstAttackDelay;
      store.setChaserState('CHASING');
      return;
    }

    if (nextState === 'LEAVING') {
      this.chaser.root.visible = true;
      this.chaserMood = 'chase';
      this.chaserMoodTimer = 0;
      this.chaseTimer = 0;
      this.speechTimer = 0;
      this.attackTimer = 0;
      this.chaserMotion.z = this.chaserZ;
      store.setChaserState('LEAVING');
      store.triggerChaserSpeech(pickRandom(LEAVING_LINES), this.activeChaser, false);

      gsap.to(this.chaserMotion, {
        z: CHASER_CONFIG.leaveEndZ,
        duration: CHASER_CONFIG.LEAVE_DURATION,
        ease: 'power2.in',
        onComplete: () => {
          if (!this.disposed && this.chaserState === 'LEAVING') {
            this._setChaserState('HIDDEN');
          }
        },
      });
      return;
    }

    if (nextState === 'CAUGHT') {
      this.chaser.root.visible = true;
      this.running = false;
      this.caughtInProgress = true;
      this.caughtTimer = CHASER_CONFIG.caughtFreezeSec;
      this.pendingCaughtReason = opts.reason || 'You got bonked';
      this.pendingCaughtTitle = pickRandom(CAUGHT_TITLES);
      this.chaserMood = 'caught';
      this.chaserMotion.z = this.chaserZ;
      this.chaseTimer = 0;
      this.speechTimer = 0;
      this.attackTimer = 0;

      soundManager.pauseBgm();
      soundManager.play('vineBoom');
      soundManager.play('caughtHorn');
      this._triggerShake(0.75, 0.42);
      this._spawnBurst(this.playerX, this.playerY + 1.1, 0, 0xf43f5e, 20);

      gsap.killTweensOf(this.player.rig.rotation);
      gsap.to(this.player.rig.rotation, { x: -0.75, z: 0.35, duration: 0.25, ease: 'power2.out' });
      gsap.to(this.player.rig.position, { y: 0.35, duration: 0.14, yoyo: true, repeat: 1 });
      gsap.to(this.chaser.root.position, { z: CHASER_CONFIG.caughtZ, x: this.playerX, duration: 0.22, ease: 'power3.out' });
      gsap.fromTo(
        this.chaser.rig.scale,
        { x: 1.25, y: 1.25, z: 1.25 },
        { x: 1.08, y: 1.08, z: 1.08, duration: 0.35, ease: 'back.out(2)' }
      );
      gsap.to(this.caughtZoomProgress, { t: 1, duration: 0.65, ease: 'power3.out' });

      store.setChaserState('CAUGHT');
      store.triggerMemePopup(this.pendingCaughtTitle.toUpperCase(), 'red');
      store.triggerChaserSpeech(pickRandom(this.activeChaser.speechLines), this.activeChaser, false);
    }
  }

  start() {
    this.lowPool.releaseAll();
    this.highPool.releaseAll();
    this.fullPool.releaseAll();
    this.coinPool.releaseAll();
    this.powerUpPool.releaseAll();
    this._releaseAllProjectiles();

    gsap.killTweensOf(this);
    gsap.killTweensOf(this.shakeOffset);
    gsap.killTweensOf(this.player.rig.scale);
    gsap.killTweensOf(this.player.rig.rotation);
    gsap.killTweensOf(this.player.rig.position);

    this.running = true;
    this.paused = false;
    this.gameOver = false;
    this.caughtInProgress = false;
    this.caughtTimer = 0;
    this.caughtZoomProgress.t = 0;
    this.lane = CENTER_LANE_INDEX;
    this.playerX = getLaneX(this.lane);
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
    this.player.rig.visible = true;

    // Reset chaser state machine to HIDDEN (never visible at game start!)
    this._setChaserState('HIDDEN');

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
    gsap.getTweensOf(this.chaserMotion).forEach((t) => t.pause());
    soundManager.pauseBgm();
  }

  resume() {
    this.paused = false;
    this.lastTime = performance.now();
    gsap.getTweensOf(this.chaserMotion).forEach((t) => t.resume());
    soundManager.playBgm();
  }

  stopToMenu() {
    this.running = false;
    this.paused = false;
    this.gameOver = false;
    this.caughtInProgress = false;
    this.caughtTimer = 0;
    this.caughtZoomProgress.t = 0;
    gsap.killTweensOf(this.player.rig.rotation);
    gsap.killTweensOf(this.player.rig.position);
    gsap.killTweensOf(this.player.rig.scale);
    this.lowPool.releaseAll();
    this.highPool.releaseAll();
    this.fullPool.releaseAll();
    this.coinPool.releaseAll();
    this.powerUpPool.releaseAll();
    this._releaseAllProjectiles();
    this.powerUpTimers = { magnet: 0, shield: 0, double: 0 };
    this.lane = CENTER_LANE_INDEX;
    this.playerX = getLaneX(this.lane);
    this.playerY = 0;
    this.camTilt = 0;
    this.player.root.position.set(0, 0, 0);
    this.player.rig.position.set(0, 0, 0);
    this.player.rig.rotation.set(0, 0, 0);
    this.player.rig.scale.set(1, 1, 1);
    this.player.rig.visible = true;
    this._setChaserState('HIDDEN');
    soundManager.pauseBgm();
  }

  toggleFullscreen() {
    try {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    } catch {
      // Ignore fullscreen API errors
    }
  }

  switchLane(delta) {
    if (
      !this.running ||
      this.paused ||
      this.gameOver ||
      useGameStore.getState().phase !== 'playing'
    ) {
      return;
    }
    const targetLane = clampLane(this.lane + delta);
    if (targetLane === this.lane) return;
    this.lane = targetLane;

    soundManager.play('lane');

    // Slight punchy bank tilt on character & camera (camera tilt damped per frame)
    const tiltDir = -delta;
    this.camTilt = tiltDir * 0.048;
    gsap.fromTo(
      this.player.rig.rotation,
      { z: tiltDir * 0.26 },
      { z: 0, duration: 0.26, ease: 'power2.out', overwrite: 'auto' }
    );
  }

  jump() {
    if (
      !this.running ||
      this.paused ||
      this.gameOver ||
      useGameStore.getState().phase !== 'playing'
    ) {
      return;
    }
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
    if (
      !this.running ||
      this.paused ||
      this.gameOver ||
      useGameStore.getState().phase !== 'playing'
    ) {
      return;
    }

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
    item.lane = clampLane(laneIndex);
    item.mesh.position.set(getLaneX(item.lane), 0, zPos);
    return item;
  }

  _spawnCoinLine(laneIndex, startZ, count, spacing = 2.4, arcHeight = 0) {
    const x = getLaneX(laneIndex);
    for (let i = 0; i < count; i++) {
      const coin = this.coinPool.acquire(this.entitiesGroup);
      const t = count > 1 ? i / (count - 1) : 0.5;
      const y = 1.05 + Math.sin(t * Math.PI) * arcHeight;
      coin.baseY = y;
      coin.phase = i * 0.45;
      coin.mesh.position.set(x, y, startZ - i * spacing);
    }
  }

  _spawnPowerUp(laneIndex, zPos) {
    const kinds = ['magnet', 'shield', 'double'];
    const kind = pickRandom(kinds);
    const p = this.powerUpPool.acquire(this.entitiesGroup);
    p.kind = kind;
    p.setKind(kind);
    p.baseY = 1.45;
    p.mesh.position.set(getLaneX(laneIndex), 1.45, zPos);
  }

  _spawnWave(zPos) {
    this.spawnCounter++;
    const lanes = [0, 1, 2];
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

  _triggerChaserBruh(pushback = CHASER_CONFIG.powerUpPushback) {
    // Only react when the chaser is actively pursuing (never appear out of HIDDEN!)
    if (this.chaserState !== 'ARRIVING' && this.chaserState !== 'CHASING') return;

    const store = useGameStore.getState();
    this.targetChaserZ = Math.min(CHASER_CONFIG.farZ, this.targetChaserZ + pushback);
    this.chaserMood = 'bruh';
    this.chaserMoodTimer = 1.6;
    soundManager.play('bruhSfx');

    // Comedic slow disappointed headshake + slight stumble back
    gsap.killTweensOf(this.chaser.headGroup.rotation);
    gsap.fromTo(
      this.chaser.headGroup.rotation,
      { y: -0.42 },
      { y: 0.42, duration: 0.16, yoyo: true, repeat: 3, ease: 'sine.inOut', onComplete: () => {
        this.chaser.headGroup.rotation.y = 0;
      } }
    );
    gsap.fromTo(
      this.chaser.rig.scale,
      { x: 1.08, y: 0.9, z: 1.08 },
      { x: 1, y: 1, z: 1, duration: 0.35, ease: 'back.out(2)' }
    );

    store.triggerChaserSpeech(pickRandom(BRUH_REACTIONS), this.activeChaser, true);
  }

  _triggerChaserAttack() {
    if (
      !this.running ||
      this.paused ||
      this.gameOver ||
      this.chaserState !== 'CHASING'
    ) {
      return;
    }
    const chaser = this.activeChaser;
    const store = useGameStore.getState();
    this.chaserMood = 'attack';
    this.chaserMoodTimer = 0.9;

    // Dramatic throw arm windup
    gsap.fromTo(
      this.chaser.rightArmPivot.rotation,
      { x: -1.65 },
      { x: 0.8, duration: 0.28, ease: 'power2.out' }
    );

    switch (chaser.specialAttack) {
      case 'slipper': {
        const item = this.slipperPool.acquire(this.entitiesGroup);
        item.lane = this.lane;
        item.stage = 'lob';
        item.t = 0;
        item.startX = this.chaserX;
        item.startZ = this.chaserZ;
        item.targetX = getLaneX(item.lane);
        item.targetZ = -40;
        item.mesh.position.set(item.startX, 1.8, item.startZ);
        soundManager.play('whooshThrow');
        if (Math.random() < 0.7) {
          store.triggerChaserSpeech(pickRandom(chaser.speechLines.slice(0, 4)), chaser, false);
        }
        break;
      }
      case 'flash': {
        soundManager.play('cameraFlash');
        store.triggerFlash();
        store.triggerChaserSpeech(
          Math.random() < 0.65 ? "Don't forget to like and subscribe!" : pickRandom(chaser.speechLines),
          chaser,
          false
        );
        // Pulse the chaser's ring light prop brightly
        gsap.fromTo(
          this.chaser.ringLight.scale,
          { x: 1.55, y: 1.55, z: 1.55 },
          { x: 1, y: 1, z: 1, duration: 0.45, ease: 'power2.out' }
        );
        break;
      }
      case 'parcel': {
        const item = this.parcelPool.acquire(this.entitiesGroup);
        item.lane = Math.random() < 0.7 ? this.lane : Math.floor(Math.random() * 3);
        item.stage = 'lob';
        item.t = 0;
        item.startX = this.chaserX;
        item.startZ = this.chaserZ;
        item.targetX = getLaneX(item.lane);
        item.targetZ = -42;
        item.mesh.position.set(item.startX, 1.6, item.startZ);
        soundManager.play('whooshThrow');
        store.triggerChaserSpeech('Your order is here, sir!', chaser, false);
        break;
      }
      case 'chalk': {
        const item = this.chalkPool.acquire(this.entitiesGroup);
        item.lane = this.lane;
        item.stage = 'lob';
        item.t = 0;
        item.startX = this.chaserX;
        item.startZ = this.chaserZ;
        item.targetX = getLaneX(item.lane);
        item.targetZ = -38;
        item.mesh.position.set(item.startX, 2.0, item.startZ);
        soundManager.play('whooshThrow');
        // Wave homework paper in left hand!
        gsap.fromTo(
          this.chaser.leftArmPivot.rotation,
          { z: -0.65, x: -1.3 },
          { z: 0.45, x: -0.6, duration: 0.16, yoyo: true, repeat: 3, onComplete: () => {
            this.chaser.leftArmPivot.rotation.z = 0;
          } }
        );
        store.triggerChaserSpeech('Where is your homework?', chaser, false);
        break;
      }
      case 'rentCoin': {
        const count = Math.random() < 0.55 ? 2 : 3;
        const lanes = [0, 1, 2].sort(() => Math.random() - 0.5);
        for (let i = 0; i < count; i++) {
          const item = this.rentCoinPool.acquire(this.entitiesGroup);
          item.lane = lanes[i % 3];
          item.stage = 'lob';
          item.t = 0;
          item.startX = this.chaserX;
          item.startZ = this.chaserZ;
          item.targetX = getLaneX(item.lane);
          item.targetZ = -38 - i * 4.5;
          item.mesh.position.set(item.startX, 1.8, item.startZ);
        }
        soundManager.play('whooshThrow');
        store.triggerChaserSpeech('Rent is due!', chaser, false);
        break;
      }
      case 'flex': {
        this.chaserMood = 'flex';
        this.chaserMoodTimer = 1.0;
        soundManager.play('voiceShout');
        store.triggerChaserSpeech('Bro, do you even lift?', chaser, false);
        // Temporary intimidation lunge closer + double-bicep flex pose!
        this.targetChaserZ = Math.max(CHASER_CONFIG.stumbleZ + 0.25, this.targetChaserZ - 0.6);
        gsap.fromTo(
          this.chaser.rig.scale,
          { x: 1.28, y: 1.08, z: 1.22 },
          { x: 1, y: 1, z: 1, duration: 0.65, ease: 'elastic.out(1, 0.5)' }
        );
        gsap.fromTo(
          this.chaser.leftArmPivot.rotation,
          { z: -1.35, x: -0.5 },
          { z: 0, x: 0, duration: 0.65, ease: 'power2.out' }
        );
        gsap.fromTo(
          this.chaser.rightArmPivot.rotation,
          { z: 1.35, x: -0.5 },
          { z: 0, x: 0, duration: 0.65, ease: 'power2.out' }
        );
        break;
      }
      default:
        break;
    }
  }

  _updateProjectilePool(pool, dt, dz) {
    const pHalfW = GAME_CONFIG.playerHitbox.halfWidth;
    const pHalfD = GAME_CONFIG.playerHitbox.halfDepth;
    const pMinY = this.playerY;
    const pMaxY =
      this.playerY +
      (this.isSliding
        ? GAME_CONFIG.playerHitbox.slideHeight
        : GAME_CONFIG.playerHitbox.standHeight);

    pool.forEachActive((item) => {
      if (item.stage === 'lob') {
        item.t += dt / item.lobDuration;
        if (item.t >= 1) {
          item.stage = 'incoming';
          item.mesh.position.set(item.targetX, 0, item.targetZ);
          item.body.position.y = item.kind === 'chalk' ? 1.38 : item.kind === 'rentCoin' ? 1.05 : item.kind === 'parcel' ? 0.65 : 0.9;
        } else {
          const p = item.t;
          const x = item.startX + (item.targetX - item.startX) * p;
          const z = item.startZ + (item.targetZ - item.startZ) * p;
          const arcY = Math.sin(p * Math.PI) * 7.2;
          item.mesh.position.set(x, 0, z);
          item.body.position.y = 1.2 + arcY;
        }
        item.body.rotation.y += dt * 11;
        item.body.rotation.x += dt * 9;
        item.shadow.scale.setScalar(0.75 + Math.sin(item.t * Math.PI) * 0.25);
        return;
      }

      // Incoming stage: rushes toward player along its lane
      const speedMult = item.kind === 'slipper' || item.kind === 'chalk' ? 1.16 : 1.0;
      item.mesh.position.z += dz * speedMult;
      const z = item.mesh.position.z;

      if (item.kind === 'slipper') {
        item.body.rotation.y += dt * 14;
        item.body.rotation.x = Math.sin(z * 0.6) * 0.25;
      } else if (item.kind === 'parcel') {
        item.body.rotation.x += dt * 5;
        item.body.rotation.z += dt * 3;
      } else if (item.kind === 'chalk') {
        item.body.rotation.z += dt * 12;
      } else if (item.kind === 'rentCoin') {
        item.body.rotation.y += dt * 5.2;
        item.body.position.y = 1.05 + Math.sin(z * 0.45) * 0.16;
      }

      if (z > GAME_CONFIG.despawnZ) {
        pool.release(item);
        return;
      }

      if (!this.running) return;

      const xDiff = Math.abs(item.mesh.position.x - this.playerX);
      const zDiff = Math.abs(z);

      if (
        xDiff < item.halfWidth + pHalfW - 0.12 &&
        zDiff < item.halfDepth + pHalfD - 0.1 &&
        pMaxY > item.hitMinY &&
        pMinY < item.hitMaxY
      ) {
        pool.release(item);
        if (item.kind === 'rentCoin') {
          // Cursed rent coin: reduces score instead of killing!
          this.scoreFloat = Math.max(0, this.scoreFloat - CHASER_CONFIG.rentCoinPenalty);
          soundManager.play('badCoin');
          this._spawnBurst(this.playerX, this.playerY + 1.1, 0, 0xdc2626, 10);
          useGameStore
            .getState()
            .triggerMemePopup(`-${CHASER_CONFIG.rentCoinPenalty} RENT!`, 'red');
          return;
        }
        if (this.invulnerableTimer > 0) return;
        this._handleCrash(item.kind, item.crashReason);
      }
    });
  }

  _handleCrash(obstacleType, customReason = null) {
    const store = useGameStore.getState();

    // Shield saves the player AND makes the chaser do a "Bruh moment"!
    if (this.powerUpTimers.shield > 0) {
      this.powerUpTimers.shield = 0;
      this.invulnerableTimer = 1.1;
      this._triggerShake(0.35, 0.25);
      this._spawnBurst(this.playerX, this.playerY + 1.2, 0, 0x38bdf8, 16);
      soundManager.play('shieldBreak');
      store.triggerMemePopup(pickRandom(MEME_TEXT.shieldSave), 'sky');
      store.setPowerUps({ ...this.powerUpTimers });
      this._triggerChaserBruh(CHASER_CONFIG.shieldSavePushback);
      return;
    }

    const reasons = {
      low: 'Tripped on a barrier 💀',
      high: 'Forgot to slide lmao',
      full: 'Head-on truck BONK',
    };
    const reason = customReason || reasons[obstacleType] || 'You got bonked';

    // Crash while HIDDEN (or LEAVING) -> 1st stumble, chaser ARRIVES!
    if (this.chaserState === 'HIDDEN' || this.chaserState === 'LEAVING') {
      this._setChaserState('ARRIVING');
      return;
    }

    // Crash while ARRIVING or CHASING -> CAUGHT! Game over!
    if (this.chaserState === 'ARRIVING' || this.chaserState === 'CHASING') {
      this._setChaserState('CAUGHT', { reason });
    }
  }

  _updateChaser(dt) {
    if (this.chaserState === 'HIDDEN') {
      this.chaser.root.visible = false;
      return;
    }

    // Keep slowdown timer ticking while running
    if (this.running && this.stumbleSlowTimer > 0) {
      this.stumbleSlowTimer = Math.max(0, this.stumbleSlowTimer - dt);
    }

    if (this.running && this.chaserMoodTimer > 0) {
      this.chaserMoodTimer -= dt;
      if (this.chaserMoodTimer <= 0) this.chaserMood = 'chase';
    }

    if (this.chaserState === 'ARRIVING' && this.running) {
      this.chaseTimer = Math.max(0, this.chaseTimer - dt);
      const followRate = 9.0 * (this.activeChaser?.speed || 1);
      this.chaserX += (this.playerX - this.chaserX) * (1 - Math.exp(-followRate * dt));
      this.chaserZ = this.chaserMotion.z;
      this.chaser.root.position.set(this.chaserX, 0, this.chaserZ);
    } else if (this.chaserState === 'CHASING' && this.running) {
      this.chaseTimer = Math.max(0, this.chaseTimer - dt);

      if (this.recoveryDelayTimer > 0) {
        this.recoveryDelayTimer -= dt;
      } else {
        this.targetChaserZ = Math.min(
          CHASER_CONFIG.baseZ + 0.85,
          this.targetChaserZ + CHASER_CONFIG.recoveryRate * dt
        );
      }

      // Speech bubble cadence (ONLY during CHASING)
      this.speechTimer -= dt;
      if (this.speechTimer <= 0) {
        this.speechTimer =
          CHASER_CONFIG.speechMinInterval +
          Math.random() * (CHASER_CONFIG.speechMaxInterval - CHASER_CONFIG.speechMinInterval);
        const line = pickRandom(this.activeChaser.speechLines);
        useGameStore.getState().triggerChaserSpeech(line, this.activeChaser, false);
        if (Math.random() < 0.45) soundManager.play('voiceShout');
      }

      // Signature chaser special attack cadence (ONLY during CHASING)
      this.attackTimer -= dt;
      if (this.attackTimer <= 0) {
        this.attackTimer = this.activeChaser.attackInterval * (0.9 + Math.random() * 0.25);
        this._triggerChaserAttack();
      }

      // Track player X & target Z
      const followRate = 7.5 * (this.activeChaser?.speed || 1);
      this.chaserX += (this.playerX - this.chaserX) * (1 - Math.exp(-followRate * dt));
      this.chaserZ += (this.targetChaserZ - this.chaserZ) * (1 - Math.exp(-4.8 * dt));
      this.chaserMotion.z = this.chaserZ;
      this.chaser.root.position.set(this.chaserX, 0, this.chaserZ);

      // Survived CHASE_DURATION without another crash -> LEAVING!
      if (this.chaseTimer <= 0) {
        this._setChaserState('LEAVING');
      }
    } else if (this.chaserState === 'LEAVING') {
      this.chaserX += (this.playerX - this.chaserX) * (1 - Math.exp(-4.5 * dt));
      this.chaserZ = this.chaserMotion.z;
      this.chaser.root.position.set(this.chaserX, 0, this.chaserZ);
    }

    // Limb run cycle (slower as chaser leaves, frozen when caught)
    const speedFactor = (this.activeChaser?.speed || 1) * (this.chaserState === 'LEAVING' ? 0.6 : 1);
    const animSpeed = (10 + (this.speed / GAME_CONFIG.baseSpeed) * 6.5) * speedFactor;
    this.chaserAnimTime += dt * (this.caughtInProgress || this.gameOver ? 0 : animSpeed);
    const swing =
      this.caughtInProgress || this.gameOver
        ? 0.25
        : Math.sin(this.chaserAnimTime) * (this.chaserState === 'LEAVING' ? 0.55 : 0.92);

    this.chaser.leftLegPivot.rotation.x = swing;
    this.chaser.rightLegPivot.rotation.x = -swing;
    if (this.chaserMood !== 'flex' && this.chaserMood !== 'attack') {
      this.chaser.leftArmPivot.rotation.x = -swing * 0.85;
      this.chaser.rightArmPivot.rotation.x = swing * 0.85;
    }
    this.chaser.rig.position.y =
      this.caughtInProgress || this.gameOver ? 0 : Math.abs(Math.sin(this.chaserAnimTime)) * 0.16;
    this.chaser.headGroup.rotation.z =
      this.caughtInProgress || this.gameOver ? 0 : Math.sin(this.chaserAnimTime * 0.5) * 0.1;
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
    // Smoothly move playerX toward the latest lane index every frame
    const targetX = getLaneX(this.lane);
    const xLerp = 1 - Math.exp(-GAME_CONFIG.laneSwitchSpeed * dt);
    this.playerX += (targetX - this.playerX) * xLerp;
    if (Math.abs(targetX - this.playerX) < 0.002) {
      this.playerX = targetX;
    }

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
        this._triggerChaserBruh(CHASER_CONFIG.powerUpPushback);
      }
    });
  }

  _updateCamera(dt) {
    const tiltLerp = 1 - Math.exp(-10 * dt);
    this.camTilt += (0 - this.camTilt) * tiltLerp;
    if (Math.abs(this.camTilt) < 0.0005) {
      this.camTilt = 0;
    }

    if (this.caughtInProgress || this.gameOver) {
      // Dramatic zoom right onto the player's goofy face with the chaser behind!
      const z = this.caughtZoomProgress.t;
      const startX = this.playerX * 0.36;
      const startY = this.baseCamPos.y + this.playerY * 0.18;
      const startZ = this.baseCamPos.z;
      const endX = this.playerX + 0.9;
      const endY = this.playerY + 2.35;
      const endZ = 3.9;

      this.camera.position.set(
        startX + (endX - startX) * z + this.shakeOffset.x * 0.6,
        startY + (endY - startY) * z + this.shakeOffset.y * 0.6,
        startZ + (endZ - startZ) * z
      );
      this.camera.fov = 62 - z * 16;
      this.camera.updateProjectionMatrix();
      this.camera.lookAt(
        this.playerX,
        this.playerY + 1.85,
        0.2
      );
      return;
    }

    if (this.running) {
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

    if (this.caughtInProgress) {
      // Freeze-frame + zoom on face before showing Game Over modal
      this.caughtTimer -= dt;
      this._updateParticles(dt);
      this._updateCamera(dt);
      this.renderer.render(this.scene, this.camera);
      if (this.caughtTimer <= 0) {
        this.caughtInProgress = false;
        this.gameOver = true;
        useGameStore
          .getState()
          .endGame(
            Math.floor(this.scoreFloat),
            this.pendingCaughtReason,
            this.pendingCaughtTitle,
            this.activeChaser.id
          );
      }
      return;
    }

    if (this.running) {
      this.elapsedRunTime += dt;
      const baseRunSpeed = Math.min(
        GAME_CONFIG.maxSpeed,
        GAME_CONFIG.baseSpeed + this.elapsedRunTime * GAME_CONFIG.speedIncreasePerSec
      );
      this.speed =
        this.stumbleSlowTimer > 0
          ? baseRunSpeed * CHASER_CONFIG.stumbleSlowFactor
          : baseRunSpeed;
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
      this._updateChaser(dt);
      this._checkObstaclePool(this.lowPool, dz);
      this._checkObstaclePool(this.highPool, dz);
      this._checkObstaclePool(this.fullPool, dz);
      this._updateCoins(dt, dz);
      this._updatePowerUps(dt, dz);
      this._updateProjectilePool(this.slipperPool, dt, dz);
      this._updateProjectilePool(this.parcelPool, dt, dz);
      this._updateProjectilePool(this.chalkPool, dt, dz);
      this._updateProjectilePool(this.rentCoinPool, dt, dz);

      // Throttled Zustand HUD sync (~15-20 fps for ultra-smooth UI without React spam)
      this.uiSyncTimer += dt;
      if (this.uiSyncTimer >= 0.06) {
        this.uiSyncTimer = 0;
        const normDist = Math.max(
          0,
          Math.min(
            1,
            (this.chaserZ - CHASER_CONFIG.caughtZ) /
              (CHASER_CONFIG.farZ - CHASER_CONFIG.caughtZ)
          )
        );
        useGameStore.getState().syncRunStats({
          score: Math.floor(this.scoreFloat),
          distance: Math.floor(this.distance),
          speed: this.speed,
          powerUps: { ...this.powerUpTimers },
          chaserState: this.chaserState,
          stumbles: this.stumbles,
          stumbleTimer: this.chaseTimer,
          chaserDistance: this.chaserState === 'HIDDEN' ? 1 : normDist,
          chaserMood: this.chaserMood,
        });
      }
    } else if (!this.gameOver) {
      // Idle gentle jog on the menu screen (chaser stays HIDDEN!)
      this.env.update(dt, 7);
      this._updatePlayer(dt);
    }

    this._updateParticles(dt);
    this._updateCamera(dt);
    this.renderer.render(this.scene, this.camera);
  };

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    gsap.killTweensOf(this);
    gsap.killTweensOf(this.shakeOffset);
    gsap.killTweensOf(this.player.rig.scale);
    gsap.killTweensOf(this.player.rig.rotation);
    gsap.killTweensOf(this.player.rig.position);
    this._clearChaserTweens();
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('pointercancel', this._onPointerUp);
    document.removeEventListener('visibilitychange', this._onVisibilityChange);
    this.container.removeEventListener('pointerdown', this._onPointerDown);
    this.container.removeEventListener('pointermove', this._onPointerMove);
    soundManager.stopBgm();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
