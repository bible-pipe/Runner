import * as THREE from 'three';
import { assetLoader } from '../core/AssetLoader.js';

const LANES = [-2, 0, 2]; // left, center, right
const JUMP_HEIGHT = 2;
const JUMP_DURATION = 0.6;

export class Player {
  constructor(scene) {
    this.scene = scene;
    this.mesh = assetLoader.createPlayerMesh();
    // Fix 6: Move player closer to camera (z=3 instead of z=0)
    this.mesh.position.set(0, 0, 3);
    this.scene.add(this.mesh);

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

  reset() {
    this.mesh.position.set(0, 0, 3);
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
    this.mesh.position.x += (targetX - this.mesh.position.x) * 0.25;

    // Hard snap (anti floating error)
    if (Math.abs(this.mesh.position.x - targetX) < 0.01) {
      this.mesh.position.x = targetX;
    }

    // Debug logs
    console.log("Lane:", this.currentLane, "TargetX:", targetX, "ActualX:", this.mesh.position.x);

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
        this.mesh.position.y = this.baseY;
        this.jumpTime = 0;
      } else {
        // Parabolic arc
        this.mesh.position.y = this.baseY + JUMP_HEIGHT * 4 * t * (1 - t);
      }
    }

    // Running animation (slight bob)
    if (!this.isJumping) {
      this.mesh.position.y = this.baseY + Math.sin(Date.now() * 0.01) * 0.05;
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

    // Stun shake effect
    if (this.isStunned) {
      const shake = Math.sin(Date.now() * 0.03) * 0.05;
      this.mesh.position.x += shake;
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

    // Update collider
    this._updateCollider();
  }

  _updateCollider() {
    const pos = this.mesh.position;
    const half = this._colliderSize.clone().multiplyScalar(0.5);
    const center = pos.clone().add(this._colliderCenter);

    this.collider.setFromCenterAndSize(center, half.clone().multiplyScalar(2));
  }

  getPosition() {
    return this.mesh.position;
  }

  getCollider() {
    return this.collider;
  }
}
