import * as THREE from 'three';
import { assetLoader } from '../core/AssetLoader.js';

export class EffectSystem {
  constructor(scene) {
    this.scene = scene;
    this.effects = [];

    // Simple single geometry for sparkles to save memory
    this.sparkleGeo = new THREE.PlaneGeometry(0.4, 0.4);
    this.sparkleMat = new THREE.MeshBasicMaterial({ 
      color: 0xffffff, 
      transparent: true, 
      opacity: 0.8,
      side: THREE.DoubleSide
    });
  }

  reset() {
    for (const eff of this.effects) {
      if (eff.mesh) this.scene.remove(eff.mesh);
    }
    this.effects = [];
  }

  spawnText(text, position, color = '#ffffff') {
    const sprite = assetLoader.createTextSprite(text, color);
    sprite.position.copy(position);
    sprite.position.y += 1; // start above object
    this.scene.add(sprite);
    this.effects.push({ mesh: sprite, life: 1.0, maxLife: 1.0, type: 'text' });
  }

  spawnSparkles(position, count = 5, colorHex = 0xffd700) {
    const mat = this.sparkleMat.clone();
    mat.color.setHex(colorHex);

    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this.sparkleGeo, mat);
      mesh.position.copy(position);
      // random velocity
      const vx = (Math.random() - 0.5) * 4;
      const vy = Math.random() * 4 + 2;
      const vz = (Math.random() - 0.5) * 4;
      
      // random rotation
      mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
      
      this.scene.add(mesh);
      this.effects.push({ 
        mesh, 
        vel: new THREE.Vector3(vx, vy, vz), 
        life: 0.6 + Math.random() * 0.4, 
        maxLife: 1.0, 
        type: 'sparkle' 
      });
    }
  }

  spawnGlow(position, colorHex = 0x44ff44) {
    // Simple expanding flash
    const geo = new THREE.SphereGeometry(1, 16, 16);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.6,
      blending: THREE.AdditiveBlending
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(position);
    this.scene.add(mesh);
    this.effects.push({ mesh, life: 0.4, maxLife: 0.4, type: 'glow' });
  }

  update(dt) {
    const toRemove = [];
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const eff = this.effects[i];
      eff.life -= dt;
      
      if (eff.life <= 0) {
        this.scene.remove(eff.mesh);
        if (eff.mesh.material && eff.type !== 'text') { // avoid disposing shared mat
          eff.mesh.material.dispose();
        }
        toRemove.push(i);
        continue;
      }

      const ratio = Math.max(0, eff.life / eff.maxLife);

      if (eff.type === 'text') {
        eff.mesh.position.y += 1.5 * dt; // float up
        eff.mesh.material.opacity = ratio;
      } else if (eff.type === 'sparkle') {
        eff.mesh.position.addScaledVector(eff.vel, dt);
        eff.vel.y -= 10 * dt; // gravity
        eff.mesh.rotation.x += 10 * dt;
        eff.mesh.rotation.y += 10 * dt;
        eff.mesh.material.opacity = ratio;
        eff.mesh.scale.setScalar(ratio);
      } else if (eff.type === 'glow') {
        const scale = 1 + (1 - ratio) * 2; // expand
        eff.mesh.scale.setScalar(scale);
        eff.mesh.material.opacity = ratio * 0.6;
      }
    }

    for (let i = 0; i < toRemove.length; i++) {
        this.effects.splice(toRemove[i], 1);
    }
  }
}
