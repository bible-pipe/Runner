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
    this.placeholderMesh = this._createVillainMesh();
    this.villainMesh = this.placeholderMesh;
    this.villainMesh.visible = false;
    this.scene.add(this.villainMesh);

    // Track position on spline independently for smoothing
    this.currentTravelDistance = 0;
    this.isFirstUpdate = true;

    // Animation properties
    this.mixer = null;
    this.modelLoaded = false;

    // Load actual model
    this._loadModel();
  }

  async _loadModel() {
    try {
      const gltf = await assetLoader.loadGLB('/assets/models/Meshy_AI_Rome.glb');
      const model = gltf.scene;
      
      model.scale.set(1.8, 1.8, 1.8); // Villain should be slightly larger
      model.rotation.y = Math.PI; // Face forward
      
      // Add a point light to make the villain stand out (Reduced intensity)
      const vLight = new THREE.PointLight(0xffffff, 15, 12);
      vLight.position.set(0, 3, 2);
      model.add(vLight);

      model.traverse(node => {
        if (node.isMesh) {
          node.castShadow = true;
          node.receiveShadow = true;
          // Balanced brightness (Reduced from 100% white)
          if (node.material) {
            node.material.emissive = new THREE.Color(0x888888); // Gray
            node.material.emissiveIntensity = 0.5;
          }
        }
      });

      // Maintain visibility state from placeholder
      const wasVisible = this.villainMesh.visible;
      
      // Remove placeholder, add model
      this.scene.remove(this.placeholderMesh);
      this.scene.add(model);
      this.villainMesh = model;
      this.villainMesh.visible = wasVisible;

      // Setup animations
      if (gltf.animations.length > 0) {
        this.mixer = new THREE.AnimationMixer(model);
        console.log("Villain animations:", gltf.animations.map(a => a.name));
        
        // Try to find a run or walk animation
        const runClip = gltf.animations.find(a => 
          a.name.toLowerCase().includes('run') || 
          a.name.toLowerCase().includes('walk')
        ) || gltf.animations[0];
        
        this.mixer.clipAction(runClip).play();
      }

      this.modelLoaded = true;
    } catch (err) {
      console.error("Failed to load villain character model:", err);
    }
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
    this.isFirstUpdate = true;
  }

  onHitObstacle() {
    this.distance = Math.max(0, this.distance - HIT_PENALTY);
  }

  update(dt, distanceTraveled, trackGenerator, playerPosition) {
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
    if (this.villainMesh.visible && trackGenerator) {
      const closeness = 1 - ratio;
      
      let tensionOffset = 0;
      if (ratio <= 0.2) {
        tensionOffset = Math.max(0, Math.sin(Date.now() * 0.004)) * 2.5;
      }

      const zBehind = VILLAIN_Z_BEHIND_PLAYER - closeness * 8 - tensionOffset;
      const targetDist = Math.max(0, distanceTraveled - Math.max(zBehind, 1.5));
      
      // Initialize or smoothly follow target
      if (this.isFirstUpdate) {
        this.currentTravelDistance = targetDist;
        this.isFirstUpdate = false;
      } else {
        // Lower factor (e.g. 1.0 - 2.0) makes it feel more "heavy" and slow to catch up
        // when the player suddenly accelerates with a booster.
        const lerpFactor = targetDist > this.currentTravelDistance ? 1.5 : 5.0;
        this.currentTravelDistance += (targetDist - this.currentTravelDistance) * lerpFactor * dt;
      }

      const curveData = trackGenerator.getCurvePointAtWorldDistance(this.currentTravelDistance);
      if (curveData && curveData.position) {
          this.villainMesh.position.copy(curveData.position);
          
          if (playerPosition) {
             // Look slightly above player to avoid clipping
             const lookTarget = playerPosition.clone();
             lookTarget.y += 1;
             this.villainMesh.lookAt(lookTarget);
          }
      }

      // Villain grows when closer to catching player
      const scale = 1 + closeness * 0.5;
      this.villainMesh.scale.set(scale, scale, scale);
    }

    // Update Animation Mixer
    if (this.mixer) {
      this.mixer.update(dt);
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
