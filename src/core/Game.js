import * as THREE from 'three';
import { assetLoader } from './AssetLoader.js';
import { Player } from '../player/Player.js';
import { InputManager } from '../player/InputManager.js';
import { TrackGenerator } from '../world/TrackGenerator.js';
import { ObjectSpawner } from '../world/ObjectSpawner.js';
import { EnvironmentSystem } from '../world/EnvironmentSystem.js';
import { CollisionSystem } from '../systems/CollisionSystem.js';
import { ScoreSystem } from '../systems/ScoreSystem.js';
import { VillainSystem } from '../systems/VillainSystem.js';
import { WordCardSystem } from '../systems/WordCardSystem.js';
import { LevelSystem } from '../systems/LevelSystem.js';
import { CoinSystem } from '../systems/CoinSystem.js';
import { EffectSystem } from '../systems/EffectSystem.js';
import { UIManager } from '../ui/UIManager.js';
import { AudioManager } from '../systems/AudioManager.js';
import { recordGameSession } from '../supabase/leaderboard.js';

export const GameState = {
  MENU: 'MENU',
  PLAYING: 'PLAYING',
  GAME_OVER: 'GAME_OVER',
  LEADERBOARD: 'LEADERBOARD',
  ENDING: 'ENDING'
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
    this._initResizeHandler();
    this.runStartTime = 0;
    this.whiteOverlay = document.getElementById('white-out-overlay');
    this._animate = this._animate.bind(this);
    requestAnimationFrame(this._animate);
  }

  async init() {
    // 1. Load verses from Supabase
    if (!this.levelSystem) this.levelSystem = new LevelSystem();
    await this.levelSystem.initFromDB();
    
    // 2. Load 3D assets from public/assets/
    await assetLoader.preloadAssets();
    
    // 3. Initialize all game systems (now safe with assets loaded)
    this._initSystems();

    // 4. Init Environment (Sky/Ground)
    await this.environmentSystem.init();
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
    // Sky color (soft morning blue)
    this.scene.background = new THREE.Color(0xabcdef);
  }

  _initCamera() {
    this.camera = new THREE.PerspectiveCamera(
      65,
      window.innerWidth / window.innerHeight,
      0.1,
      2000
    );
    this.camera.position.set(0, 5, 12);
    this.camera.lookAt(0, 1, 3);
  }

  _initLighting() {
    // Ambient (ACNH-style: bright and warm)
    const ambient = new THREE.AmbientLight(0xfffacc, 1.2);
    this.scene.add(ambient);
    
    // Hemisphere light for better sky-to-ground shading
    const hemiLight = new THREE.HemisphereLight(0xdcefff, 0x448844, 0.6);
    this.scene.add(hemiLight);

    // Directional (Warm morning sun)
    this.dirLight = new THREE.DirectionalLight(0xfff4e0, 1.5);
    this.dirLight.position.set(20, 30, 15);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.width = 1024;
    this.dirLight.shadow.mapSize.height = 1024;
    this.dirLight.shadow.camera.near = 0.5;
    this.dirLight.shadow.camera.far = 100;
    this.dirLight.shadow.camera.left = -30;
    this.dirLight.shadow.camera.right = 30;
    this.dirLight.shadow.camera.top = 30;
    this.dirLight.shadow.camera.bottom = -30;
    this.scene.add(this.dirLight);
    
    // Add the light's target to the scene as well
    this.scene.add(this.dirLight.target);

  }

  _initSystems() {
    this.player = new Player(this.scene);
    this.inputManager = new InputManager(this.canvas);
    this.trackGenerator = new TrackGenerator(this.scene);
    this.objectSpawner = new ObjectSpawner(this.scene);
    this.environmentSystem = new EnvironmentSystem(this.scene);
    this.collisionSystem = new CollisionSystem();
    this.scoreSystem = new ScoreSystem();
    this.villainSystem = new VillainSystem(this.scene);
    
    // levelSystem is already initialized in init()
    if (!this.levelSystem) this.levelSystem = new LevelSystem();
    
    this.wordCardSystem = new WordCardSystem(this.scene, this.objectSpawner);
    this.coinSystem = new CoinSystem();
    this.audioManager = new AudioManager();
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

    // DEBUG: Press 'E' to test ending immediately
    window.addEventListener('keydown', (e) => {
      if ((e.key === 'e' || e.key === 'E') && this.state === GameState.PLAYING) {
        console.log("DEBUG: Triggering ending sequence...");
        this.startEndingSequence();
      }
    });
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

    // Play BGM immediately on start
    if (this.state === GameState.PLAYING) {
      this.audioManager.playBGM();
    }

    // Generate initial track
    this.trackGenerator.generateInitial();
    // Spawn initial objects (generate 3 chunks ahead)
    const initLevel = this.levelSystem.getCurrentLevel();
    for (let i = 0; i < 3; i++) {
        this.objectSpawner.spawnForSpline(this.trackGenerator, initLevel, this.distanceTraveled);
    }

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

  startEndingSequence() {
    if (this.state === GameState.ENDING) return;
    this.state = GameState.ENDING;

    // 1. Auto-submit score immediately
    this.uiManager.autoSubmitScore(
      this.playerName, 
      this.scoreSystem.score, 
      this.levelSystem.currentLevelIndex + 1
    );
    
    // 2. Initial delay (victory sprint)
    setTimeout(() => {
      // 3. Start White Flush transition
      if (this.whiteOverlay) {
        this.whiteOverlay.classList.add('active');
        // Transition to Outro Music
        this.audioManager.playOutroBGM();
      }

      // 4. Show Ending Screen after fade
      setTimeout(() => {
        this.uiManager.showEndingScreen();
        
        // Hide white overlay after screen is visible
        setTimeout(() => {
          if (this.whiteOverlay) {
            this.whiteOverlay.classList.remove('active');
          }
        }, 1000);
      }, 2000); // Wait for white out to peak
    }, 2000); 
  }

  _animate() {
    requestAnimationFrame(this._animate);

    const delta = this.clock.getDelta();
    // Cap delta to avoid big jumps
    const dt = Math.min(delta, 0.05);

    if (this.state === GameState.PLAYING) {
      this._update(dt);
    } else if (this.state === GameState.ENDING) {
      if (this.mixer) this.mixer.update(dt);
      if (this.player) this.player.update(dt, null); // Dummy update for animation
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

    // Update track - generate new chunk if needed
    const builtNewChunk = this.trackGenerator.update(this.distanceTraveled);

    // --- NEW: Map Player to Spline Curve ---
    const curveData = this.trackGenerator.getCurvePointAtWorldDistance(this.distanceTraveled);
    if (curveData && curveData.position) {
       const localPos = this.player.getLocalPosition();
       const up = new THREE.Vector3(0, 1, 0);
       // Right Hand Rule: Tangent (-Z) x Up (+Y) = Right (+X)
       const right = new THREE.Vector3().crossVectors(curveData.tangent, up).normalize();
       
       // Base curve position
       const finalPos = curveData.position.clone();
       // Add Lane Offset (X translates to Right vector)
       finalPos.add(right.clone().multiplyScalar(localPos.x));
       // Add Z Offset (Z translates to Tangent vector)
       finalPos.add(curveData.tangent.clone().multiplyScalar(localPos.z));
       // Add Jump offset
       finalPos.y += localPos.y; 
       
       this.player.mesh.position.copy(finalPos);
       
       // Orient player to face along the tangent
       const lookTarget = finalPos.clone().add(curveData.tangent);
       this.player.mesh.lookAt(lookTarget);

       // Update Directional Light to follow player (Shadow Map coverage)
       if (this.dirLight) {
          // Offsets for the light from the player
          const lightOffset = new THREE.Vector3(20, 30, 15); 
          this.dirLight.position.copy(finalPos).add(lightOffset);
          this.dirLight.target.position.copy(finalPos);
       }
    }
    const playerPos = this.player.getPosition();

    // 4. Camera follow improvement
    // The camera needs to be behind and slightly above the player.
    // Instead of fixed Z, we put it relative to the Player's backward tangent.
    if (curveData && curveData.tangent) {
        const offsetDist = 5; // Distance behind player
        
        // Camera height = spline Y + fixed offset + jump contribution only.
        // This ensures the camera stays at a stable height above the track
        // regardless of how much the spline itself drifts vertically.
        const localJumpY = this.player.getLocalPosition().y; // 0 on ground, >0 when jumping
        const camHeight = curveData.position.y + 4 + localJumpY * 0.2;
        
        // Backward is -tangent
        const backward = curveData.tangent.clone().multiplyScalar(-1);
        
        let idealCamPos = playerPos.clone().add(backward.multiplyScalar(offsetDist));
        idealCamPos.y = camHeight;
        
        // Smooth lerp
        this.camera.position.lerp(idealCamPos, 0.1);
        
        // Look slightly ahead of the player
        const lookAhead = playerPos.clone().add(curveData.tangent.clone().multiplyScalar(8));
        this.camera.lookAt(lookAhead);
    }

    // Spawn objects on new segments
    if (builtNewChunk) {
      this.objectSpawner.spawnForSpline(this.trackGenerator, this.levelSystem.getCurrentLevel(), this.distanceTraveled);
    }

    // Magnet timer
    if (this.magnetActive) {
      this.magnetTimer -= dt;
      if (this.magnetTimer <= 0) {
        this.magnetActive = false;
      }
    }

    // Move all spawned objects (pass magnetTarget if active)
    this.objectSpawner.update(this.distanceTraveled, dt, this.magnetActive ? playerPos : null);

    // Update word card sprites (rotation/animation)
    this.wordCardSystem.update(dt);

    // Update environment (pollen, procedural decorations, background mountains)
    this.environmentSystem.update(playerPos, this.distanceTraveled, this.trackGenerator, dt);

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
          this.audioManager.playSFX('coin_pickup');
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
            this.audioManager.playSFX('card_pick');
            this.wordCardSystem.onCorrectCollected(col.object);
            this.objectSpawner.collectObject(col.object);
            
            if (this.levelSystem.advance()) {
              this.objectSpawner.fadeOutAllWordCards();
              this.uiManager.updateVerse(this.levelSystem.getCurrentLevel());
              this.wordCardSystem.onLevelChange(this.levelSystem.getCurrentLevel());
            } else {
              // ALL LEVELS COMPLETE!
              this.startEndingSequence();
            }
          } else {
            // If it was a "correct" card from a previous level, treat it as a wrong card now
            // or just collect it without advancing the level. 
            // Better to treat as wrong/obstacle to discourage brainless spamming.
            this.villainSystem.onHitObstacle();
            this.player.onHitObstacle();
            this.audioManager.playSFX('hit_obstacle');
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
          this.audioManager.playSFX('hit_obstacle');
          this.objectSpawner.collectAndRemove(col.object);
          this.wordCardSystem.onWrongCollected(col.object);
          break;
        case 'obstacle':
          this.villainSystem.onHitObstacle();
          this.player.onHitObstacle();
          this.audioManager.playSFX('hit_obstacle');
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

    // Check villain — pass dt, track info, and player position
    this.villainSystem.update(dt, this.distanceTraveled, this.trackGenerator, this.player.getPosition());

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
