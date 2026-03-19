import * as THREE from 'three';
import { Player } from '../player/Player.js';
import { InputManager } from '../player/InputManager.js';
import { TrackGenerator } from '../world/TrackGenerator.js';
import { ObjectSpawner } from '../world/ObjectSpawner.js';
import { CollisionSystem } from '../systems/CollisionSystem.js';
import { ScoreSystem } from '../systems/ScoreSystem.js';
import { VillainSystem } from '../systems/VillainSystem.js';
import { WordCardSystem } from '../systems/WordCardSystem.js';
import { LevelSystem } from '../systems/LevelSystem.js';
import { CoinSystem } from '../systems/CoinSystem.js';
import { EffectSystem } from '../systems/EffectSystem.js';
import { UIManager } from '../ui/UIManager.js';
import { recordGameSession } from '../supabase/leaderboard.js';

export const GameState = {
  MENU: 'MENU',
  PLAYING: 'PLAYING',
  GAME_OVER: 'GAME_OVER',
  LEADERBOARD: 'LEADERBOARD'
};

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.state = GameState.MENU;
    this.clock = new THREE.Clock();

    // Speed
    this.baseSpeed = 10;
    this.speed = this.baseSpeed;
    this.distanceTraveled = 0;

    this._initRenderer();
    this._initScene();
    this._initCamera();
    this._initLighting();
    this._initSystems();
    this._initResizeHandler();

    // Start loop
    this.runStartTime = 0;
    this._animate = this._animate.bind(this);
    requestAnimationFrame(this._animate);
  }

  async initDB() {
    await this.levelSystem.initFromDB();
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
  }

  _initScene() {
    this.scene = new THREE.Scene();
    // Sky gradient
    this.scene.background = new THREE.Color(0x1a0a2e);
    this.scene.fog = new THREE.Fog(0x1a0a2e, 40, 80);
  }

  _initCamera() {
    this.camera = new THREE.PerspectiveCamera(
      65,
      window.innerWidth / window.innerHeight,
      0.1,
      200
    );
    this.camera.position.set(0, 5, 12);
    this.camera.lookAt(0, 1, 3);
  }

  _initLighting() {
    // Ambient
    const ambient = new THREE.AmbientLight(0x8888cc, 0.6);
    this.scene.add(ambient);

    // Directional (sun)
    const dirLight = new THREE.DirectionalLight(0xffeedd, 1.2);
    dirLight.position.set(10, 20, 10);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 1024;
    dirLight.shadow.mapSize.height = 1024;
    dirLight.shadow.camera.near = 0.5;
    dirLight.shadow.camera.far = 60;
    dirLight.shadow.camera.left = -15;
    dirLight.shadow.camera.right = 15;
    dirLight.shadow.camera.top = 15;
    dirLight.shadow.camera.bottom = -15;
    this.scene.add(dirLight);

    // Hemisphere
    const hemiLight = new THREE.HemisphereLight(0x6644aa, 0x223311, 0.4);
    this.scene.add(hemiLight);
  }

  _initSystems() {
    this.player = new Player(this.scene);
    this.inputManager = new InputManager(this.canvas);
    this.trackGenerator = new TrackGenerator(this.scene);
    this.objectSpawner = new ObjectSpawner(this.scene);
    this.collisionSystem = new CollisionSystem();
    this.scoreSystem = new ScoreSystem();
    this.villainSystem = new VillainSystem(this.scene);
    this.levelSystem = new LevelSystem();
    this.wordCardSystem = new WordCardSystem(this.scene, this.objectSpawner);
    this.coinSystem = new CoinSystem();
    this.effectSystem = new EffectSystem(this.scene);
    this.uiManager = new UIManager(this);

    // Magnet state
    this.magnetActive = false;
    this.magnetTimer = 0;
  }

  _initResizeHandler() {
    const observer = new ResizeObserver(() => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.renderer.setSize(w, h);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    });
    observer.observe(document.body);
  }

  startGame(playerName) {
    this.playerName = playerName || 'Player';
    this.state = GameState.PLAYING;
    this.distanceTraveled = 0;
    this.speed = this.baseSpeed;
    this.runStartTime = Date.now();

    // Reset systems
    this.player.reset();
    this.trackGenerator.reset(this.scene);
    this.objectSpawner.reset(this.scene);
    this.scoreSystem.reset();
    this.villainSystem.reset();
    this.levelSystem.reset();
    this.wordCardSystem.reset();
    this.effectSystem.reset();

    this.magnetActive = false;
    this.magnetTimer = 0;

    // Generate initial track
    this.trackGenerator.generateInitial();
    // Spawn initial objects
    this.objectSpawner.spawnForSegments(this.trackGenerator.getActiveSegments(), this.levelSystem.getCurrentLevel(), this.distanceTraveled);

    this.uiManager.showHUD();
    this.uiManager.updateVerse(this.levelSystem.getCurrentLevel());
  }

  gameOver() {
    this.state = GameState.GAME_OVER;

    // Calculate and log session
    const durationSec = Math.floor((Date.now() - this.runStartTime) / 1000);
    recordGameSession(this.playerName, this.scoreSystem.score, durationSec);

    this.uiManager.showGameOver(
      this.scoreSystem.score,
      this.levelSystem.currentLevelIndex + 1,
      this.scoreSystem.coins
    );
  }

  _animate() {
    requestAnimationFrame(this._animate);

    const delta = this.clock.getDelta();
    // Cap delta to avoid big jumps
    const dt = Math.min(delta, 0.05);

    if (this.state === GameState.PLAYING) {
      this._update(dt);
    }

    this.renderer.render(this.scene, this.camera);
  }

  _update(dt) {
    // 1. Gradual speed progression
    let currentBaseSpeed = this.baseSpeed + this.distanceTraveled * 0.002;
    
    // Apply Booster speed multiplier (2x)
    if (this.player.isBoosting) {
      currentBaseSpeed *= 2.0;
    }
    this.speed = currentBaseSpeed;

    // Fix 7: If stunned, pause world movement but keep updating player
    const isStunned = this.player.getIsStunned();
    const moveAmount = isStunned ? 0 : this.speed * dt;
    this.distanceTraveled += moveAmount;

    // Update player (animation, lane lerp, continuous input processing)
    this.player.update(dt, this.inputManager.keys);

    const playerPos = this.player.getPosition();

    // 4. Camera follow improvement
    // Smoothly follow player X and slightly follow jump Y
    this.camera.position.x += (playerPos.x - this.camera.position.x) * 0.1;
    this.camera.position.y += ((5 + playerPos.y * 0.2) - this.camera.position.y) * 0.1;

    // Update track - move segments and recycle
    const newSegments = this.trackGenerator.update(moveAmount, this.distanceTraveled);

    // Spawn objects on new segments
    if (newSegments.length > 0) {
      this.objectSpawner.spawnForSegments(newSegments, this.levelSystem.getCurrentLevel(), this.distanceTraveled);
    }

    // Magnet timer
    if (this.magnetActive) {
      this.magnetTimer -= dt;
      if (this.magnetTimer <= 0) {
        this.magnetActive = false;
      }
    }

    // Move all spawned objects (pass magnetTarget if active)
    this.objectSpawner.update(moveAmount, this.magnetActive ? playerPos : null);

    // Update word card sprites (rotation/animation)
    this.wordCardSystem.update(dt);

    // Update visual effects
    this.effectSystem.update(dt);

    // Collision detection
    const collisions = this.collisionSystem.check(this.player, this.objectSpawner.getActiveObjects());

    // Process collisions
    for (const col of collisions) {
      switch (col.type) {
        case 'coin':
          // 1. Spawn effects FIRST while position is still valid
          this.effectSystem.spawnSparkles(col.object.mesh.position, 5, 0xffd700);
          this.effectSystem.spawnText('+10', col.object.mesh.position, '#ffd700');
          this.effectSystem.spawnGlow(col.object.mesh.position, 0xffaa00);

          // 2. Then collect and remove (which resets position)
          this.scoreSystem.addCoin();
          this.coinSystem.onCollect(col.object);
          this.objectSpawner.collectObject(col.object);
          break;
        case 'word_card_correct':
          // Verify if this is actually the correct word for the CURRENT level
          const currentLevel = this.levelSystem.getCurrentLevel();
          if (currentLevel && col.object.wordText === currentLevel.correct) {
            // 1. Spawn effects FIRST while position is still valid
            this.effectSystem.spawnGlow(col.object.mesh.position, 0x44ff44);
            this.effectSystem.spawnText('+50', col.object.mesh.position, '#44ff44');

            // 2. Then collect and remove
            this.scoreSystem.addCorrectWord();
            this.wordCardSystem.onCorrectCollected(col.object);
            this.objectSpawner.collectObject(col.object);
            
            if (this.levelSystem.advance()) {
              this.uiManager.updateVerse(this.levelSystem.getCurrentLevel());
              this.wordCardSystem.onLevelChange(this.levelSystem.getCurrentLevel());
            }
          } else {
            // If it was a "correct" card from a previous level, treat it as a wrong card now
            // or just collect it without advancing the level. 
            // Better to treat as wrong/obstacle to discourage brainless spamming.
            this.villainSystem.onHitObstacle();
            this.player.onHitObstacle();
            this.objectSpawner.collectAndRemove(col.object);
            this.wordCardSystem.onWrongCollected(col.object);
          }
          break;
        case 'magnet':
          this.magnetActive = true;
          this.magnetTimer = 5.0; // 5 seconds duration
          this.objectSpawner.collectAndRemove(col.object);
          this.effectSystem.spawnGlow(col.object.mesh.position, 0xff4444);
          this.effectSystem.spawnText('MAGNET!', col.object.mesh.position, '#ff4444');
          break;
        case 'word_card_wrong':
          // Fix 4: Wrong word cards penalize like obstacles
          this.villainSystem.onHitObstacle();
          this.player.onHitObstacle();
          this.objectSpawner.collectAndRemove(col.object);
          this.wordCardSystem.onWrongCollected(col.object);
          break;
        case 'obstacle':
          this.villainSystem.onHitObstacle();
          this.player.onHitObstacle();
          this.objectSpawner.collectAndRemove(col.object);
          // Fix 3 safety: if critical (≤5%), instant game over
          if (this.villainSystem.isCritical()) {
            this.gameOver();
            return;
          }
          break;
      }
    }

    // Distance score
    this.scoreSystem.addDistance(moveAmount);

    // Check villain — pass dt and player position for Fix 8 visual updates
    this.villainSystem.update(dt, this.player.getPosition());

    // If boosting, recover distance from villain more aggressively
    if (this.player.isBoosting) {
      this.villainSystem.distance = Math.min(
        this.villainSystem.maxDistance,
        this.villainSystem.distance + 15 * dt // Gain 15 units per second while boosting
      );
    }

    if (this.villainSystem.isCaught()) {
      this.gameOver();
      return;
    }

    // Update HUD
    this.uiManager.updateHUD(
      this.scoreSystem.score,
      this.scoreSystem.coins,
      this.levelSystem.currentLevelIndex + 1,
      this.villainSystem.getDistanceRatio(),
      this.player.boostCharge,
      this.player.isBoosting
    );
  }
}
