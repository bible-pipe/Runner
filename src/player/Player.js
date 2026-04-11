import * as THREE from 'three';
import { assetLoader } from '../core/AssetLoader.js';

const LANES = [-2, 0, 2]; // left, center, right
const JUMP_HEIGHT = 2;
const JUMP_DURATION = 0.6;

export class Player {
  constructor(scene) {
    this.scene = scene;
    this.placeholderMesh = assetLoader.createPlayerMesh();
    this.mesh = this.placeholderMesh;
    // Base position handles curve placing; mesh gets transformed
    this.scene.add(this.mesh);

    // Virtual position relative to current curve point (x: lane offset, y: jump height, z: 0)
    this.localPosition = new THREE.Vector3(0, 0, -2.0);

    // Animation properties
    this.mixer = null;
    this.animations = {};
    this.currentAction = null;
    this.modelLoaded = false;

    // Load actual model
    this._loadModel();

    // Lane system
    this.currentLane = 1; // 0: Left, 1: Center, 2: Right
    
    // Continuous Input Support
    this.lastInput = { left: false, right: false };
    this.lastMoveTime = 0;
    this.moveRepeatDelay = 120; // ms

    // Velocity (kept for jump logic)
    this.velocity = new THREE.Vector3(0, 0, 0);

    this.isJumping = false;
    this.jumpTime = 0;
    this.baseY = 0;

    // Recoil/stun state
    this.isStunned = false;
    this.stunTimer = 0;
    this.stunDuration = 0.4; // 0.4 second stun

    // Collision box
    this.collider = new THREE.Box3();
    this._colliderSize = new THREE.Vector3(0.7, 1.6, 0.7);
    this._colliderCenter = new THREE.Vector3(0, 0.9, 0);

    // Hit flash
    this._hitFlashTime = 0;
    this._originalColor = 0x4488ff;

    // --- BOOSTER SYSTEM ---
    this.boostCharge = 0;
    this.isBoosting = false;
    this.boostTimeRem = 0;
    this.boostCooldown = 10;
  }

  async _loadModel() {
    try {
      const basePath = '/assets/models/Meshy_AI_Joyful_Schoolboy_Runn_biped/Meshy_AI_Joyful_Green_Baseball_biped/';
      
      const animationFiles = {
        run: 'Meshy_AI_Joyful_Green_Baseball_biped_Animation_Running_withSkin.glb',
        sprint: 'Meshy_AI_Joyful_Green_Baseball_biped_Animation_RunFast_withSkin.glb',
        jump: 'Meshy_AI_Joyful_Green_Baseball_biped_Animation_Unarmed_Vault_withSkin.glb',
        hit: 'Meshy_AI_Joyful_Green_Baseball_biped_Animation_Hit_Reaction_withSkin.glb'
      };

      // Load all GLBs in parallel
      const results = {};
      const loadPromises = Object.entries(animationFiles).map(async ([key, fileName]) => {
        try {
          const gltf = await assetLoader.loadGLB(basePath + fileName);
          results[key] = gltf;
        } catch (err) {
          console.error(`Failed to load animation file: ${fileName}`, err);
        }
      });

      await Promise.all(loadPromises);

      // We need at least the 'run' model to start
      if (!results.run) {
        throw new Error("Base 'run' model failed to load.");
      }

      const model = results.run.scene;
      model.position.copy(this.mesh.position);
      model.rotation.y = Math.PI; // Fix for Meshy model orientation
      model.scale.set(1.5, 1.5, 1.5); // Adjust scale if needed
      model.traverse(node => {
        if (node.isMesh) {
          node.castShadow = true;
          node.receiveShadow = true;
        }
      });

      // Remove placeholder, add model
      this.scene.remove(this.placeholderMesh);
      this.scene.add(model);
      this.mesh = model;

      // Setup animations
      this.mixer = new THREE.AnimationMixer(model);
      
      // Map animations from each loaded GLB
      Object.entries(results).forEach(([key, gltf]) => {
        if (gltf.animations && gltf.animations.length > 0) {
          // Meshy GLBs usually have one main animation per file
          this.animations[key] = gltf.animations[0];
          console.log(`Mapped animation '${key}' from ${animationFiles[key]}`);
        }
      });

      this.modelLoaded = true;
      this.playAnimation('run'); // Default
    } catch (err) {
      console.error("Failed to load player character model:", err);
    }
  }

  playAnimation(name) {
    if (!this.mixer || !this.animations[name]) return;
    
    const clip = this.animations[name];
    const newAction = this.mixer.clipAction(clip);
    
    if (this.currentAction === newAction) return;

    if (this.currentAction) {
      this.currentAction.fadeOut(0.2);
    }

    newAction.reset()
      .setEffectiveTimeScale(1)
      .setEffectiveWeight(1)
      .fadeIn(0.2)
      .play();

    this.currentAction = newAction;
  }

  reset() {
    this.localPosition.set(0, 0, -2.0);
    this.mesh.position.set(0, 0, 0);
    this.mesh.rotation.set(0, 0, 0);
    this.mesh.scale.set(1, 1, 1);
    this.currentLane = 1;
    this.lastInput = { left: false, right: false };
    this.lastMoveTime = 0;
    this.velocity.set(0, 0, 0);
    this.isJumping = false;
    this.isStunned = false;
    this.stunTimer = 0;
    this.jumpTime = 0;
    this._hitFlashTime = 0;

    // Reset booster
    this.boostCharge = 0;
    this.isBoosting = false;
    this.boostTimeRem = 0;
  }

  onHitObstacle() {
    this._hitFlashTime = 0.4;
    this.isStunned = true;
    this.stunTimer = 0;
  }

  /**
   * Returns true while stunned (Game.js uses this to pause world movement)
   */
  getIsStunned() {
    return this.isStunned;
  }

  update(dt, input) {
    // Fix 7: Stun timer
    if (this.isStunned) {
      this.stunTimer += dt;
      if (this.stunTimer >= this.stunDuration) {
        this.isStunned = false;
        this.stunTimer = 0;
      }
      this.playAnimation('hit');
    } else if (this.isJumping) {
      this.playAnimation('jump');
    } else if (this.isBoosting) {
      this.playAnimation('sprint');
    } else {
      this.playAnimation('run');
    }

    // --- STRICT LANE-BASED MOVEMENT SYSTEM ---
    const now = Date.now();
    let moveLeft = false;
    let moveRight = false;

    if (input && !this.isStunned) {
      if (input.left) {
        if (!this.lastInput.left || (now - this.lastMoveTime > this.moveRepeatDelay)) {
          moveLeft = true;
          this.lastMoveTime = now;
        }
      } else if (input.right) {
        if (!this.lastInput.right || (now - this.lastMoveTime > this.moveRepeatDelay)) {
          moveRight = true;
          this.lastMoveTime = now;
        }
      }

      this.lastInput.left = input.left;
      this.lastInput.right = input.right;
    } else if (!input || (!input.left && !input.right)) {
      this.lastInput.left = false;
      this.lastInput.right = false;
    }

    if (moveLeft) {
      this.currentLane = Math.max(0, this.currentLane - 1);
    } else if (moveRight) {
      this.currentLane = Math.min(2, this.currentLane + 1);
    }

    const targetX = LANES[this.currentLane];

    // Smooth movement interpolation
    this.localPosition.x += (targetX - this.localPosition.x) * 0.25;

    // Hard snap (anti floating error)
    if (Math.abs(this.localPosition.x - targetX) < 0.01) {
      this.localPosition.x = targetX;
    }

    // --- DIAGONAL MOVEMENT / FULL AIR CONTROL ---
    if (input && input.jump && !this.isJumping && !this.isStunned) {
      this.isJumping = true;
      this.jumpTime = 0;
    }

    // Activate Boost with DOWN key
    // Activate Boost with DOWN key (Allowed from 50% charge)
    // Activate Boost with DOWN key (Allowed from 1% charge)
    if (input && input.down && this.boostCharge >= 0.01 && !this.isBoosting) {
      this.isBoosting = true;
      // Duration is proportional to charge (e.g. 50% = 1.5s, 100% = 3s)
      this.boostTimeRem = this.boostCharge * 3.0;
      this.boostCharge = 0;
      console.log(`BOOSTER ACTIVATED! Duration: ${this.boostTimeRem.toFixed(1)}s`);
    }

    // Jump
    if (this.isJumping) {
      this.jumpTime += dt;
      const t = this.jumpTime / JUMP_DURATION;
      if (t >= 1) {
        this.isJumping = false;
        this.localPosition.y = this.baseY;
        this.jumpTime = 0;
      } else {
        // Parabolic arc
        this.localPosition.y = this.baseY + JUMP_HEIGHT * 4 * t * (1 - t);
      }
    }

    // Running animation (slight bob) - Only for placeholder
    if (!this.isJumping && !this.modelLoaded) {
      this.localPosition.y = this.baseY + Math.sin(Date.now() * 0.01) * 0.05;
    }

    // Hit flash (extended for stun)
    if (this._hitFlashTime > 0) {
      this._hitFlashTime -= dt;
      const body = this.mesh.children[0];
      if (body && body.material) {
        body.material.emissive.setHex(
          Math.sin(this._hitFlashTime * 30) > 0 ? 0xff0000 : 0x000000
        );
        if (this._hitFlashTime <= 0) {
          body.material.emissive.setHex(0x000000);
        }
      }
    }

    // Stun shake effect relies on localX
    if (this.isStunned) {
      const shake = Math.sin(Date.now() * 0.03) * 0.05;
      this.localPosition.x += shake;
    }

    // --- BOOSTER UPDATE ---
    if (this.isBoosting) {
      this.boostTimeRem -= dt;
      if (this.boostTimeRem <= 0) {
        this.isBoosting = false;
      }
    } else {
      // Charge booster (10s for full charge)
      if (this.boostCharge < 1.0) {
        this.boostCharge = Math.min(1.0, this.boostCharge + dt / this.boostCooldown);
      }
    }

    // Update Mixer
    if (this.mixer) {
      this.mixer.update(dt);
    }

    // Update collider
    this._updateCollider();
  }

  _updateCollider() {
    const pos = this.mesh.position;
    const half = this._colliderSize.clone().multiplyScalar(0.5);
    const center = pos.clone().add(this._colliderCenter);

    this.collider.setFromCenterAndSize(center, half.clone().multiplyScalar(2));
  }

  // Now returns the actual world position after Game maps it
  getPosition() {
    return this.mesh.position;
  }

  getLocalPosition() {
    return this.localPosition;
  }

  getCollider() {
    return this.collider;
  }
}
