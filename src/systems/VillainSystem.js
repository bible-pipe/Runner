import * as THREE from 'three';
import { assetLoader } from '../core/AssetLoader.js';

const INITIAL_DISTANCE = 100;
const HIT_PENALTY = 20;
const RECOVER_RATE = 0.5;
const VILLAIN_VISIBLE_THRESHOLD = 0.7; // villain appears when distance ratio ≤ 70%
const VILLAIN_CRITICAL_THRESHOLD = 0.10; // ≤10% = instant game over on next hit
const VILLAIN_Z_BEHIND_PLAYER = 12; // how far behind the player
const BASE_CHASE_SPEED = 1.2; // units per second - villain slowly creeps up

export class VillainSystem {
  constructor(scene) {
    this.scene = scene;
    this.maxDistance = INITIAL_DISTANCE;
    this.distance = INITIAL_DISTANCE;

    // Fix 8: Visible villain mesh
    this.villainMesh = this._createVillainMesh();
    this.villainMesh.visible = false;
    this.scene.add(this.villainMesh);

  }

  _createVillainMesh() {
    const group = new THREE.Group();

    // Body — dark menacing figure
    const bodyGeo = new THREE.CapsuleGeometry(0.5, 1.2, 8, 16);
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x220022,
      roughness: 0.3,
      metalness: 0.5,
      emissive: 0x660033,
      emissiveIntensity: 0.6
    });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = 1.1;
    body.castShadow = true;
    group.add(body);

    // Head
    const headGeo = new THREE.SphereGeometry(0.4, 16, 16);
    const headMat = new THREE.MeshStandardMaterial({
      color: 0x440044,
      roughness: 0.3,
      metalness: 0.4,
      emissive: 0xff0044,
      emissiveIntensity: 0.4
    });
    const head = new THREE.Mesh(headGeo, headMat);
    head.position.y = 2.2;
    head.castShadow = true;
    group.add(head);

    // Eyes — glowing red
    const eyeGeo = new THREE.SphereGeometry(0.08, 8, 8);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff0000 });
    const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
    leftEye.position.set(-0.12, 2.25, 0.35);
    group.add(leftEye);

    const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
    rightEye.position.set(0.12, 2.25, 0.35);
    group.add(rightEye);

    return group;
  }

  reset() {
    this.distance = INITIAL_DISTANCE;
    this.villainMesh.visible = false;
  }

  onHitObstacle() {
    this.distance = Math.max(0, this.distance - HIT_PENALTY);
  }

  update(dt, playerPosition) {
    // 1. Slow automatic recovery (when not hit)
    if (this.distance < this.maxDistance) {
      this.distance = Math.min(this.maxDistance, this.distance + RECOVER_RATE * dt);
    }

    // 2. Continuous Creep: villain slowly closes the gap
    // This makes the booster essential for survival
    this.distance = Math.max(0, this.distance - BASE_CHASE_SPEED * dt);

    const ratio = this.distance / this.maxDistance;

    // Villain becomes permanently visible when distance ≤ 70%
    if (ratio <= VILLAIN_VISIBLE_THRESHOLD) {
      this.villainMesh.visible = true;
    }

    // Update villain position when visible
    if (this.villainMesh.visible && playerPosition) {
      const closeness = 1 - ratio;
      
      // 7. Visual tension effect when close (≤ 20% distance)
      // Surges forward and pulls back to avoid permanently blocking camera view
      let tensionOffset = 0;
      if (ratio <= 0.2) {
        tensionOffset = Math.max(0, Math.sin(Date.now() * 0.004)) * 2.5;
      }

      const zBehind = VILLAIN_Z_BEHIND_PLAYER - closeness * 8 - tensionOffset;
      this.villainMesh.position.set(
        playerPosition.x,
        0,
        playerPosition.z + Math.max(zBehind, 1.5) // Minimum 1.5 behind so it never passes player completely
      );

      // Villain grows when closer to catching player
      const scale = 1 + closeness * 0.5;
      this.villainMesh.scale.set(scale, scale, scale);
    }
  }

  isCaught() {
    return this.distance <= 0;
  }

  /**
   * Safety rule: if distance ≤ 5%, next hit = instant game over.
   */
  isCritical() {
    return (this.distance / this.maxDistance) <= VILLAIN_CRITICAL_THRESHOLD;
  }

  getDistanceRatio() {
    return this.distance / this.maxDistance;
  }
}
