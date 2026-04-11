import * as THREE from 'three';
import { assetLoader } from '../core/AssetLoader.js';

export class EnvironmentSystem {
  constructor(scene) {
    this.scene = scene;
    this.sky = null;
    this.ground = null;
    this.textureLoader = new THREE.TextureLoader();
    
    this.decorations = [];
    this.mountains = [];
    this.lastSpawnZ = 0;
    this.lastMountainSpawnZ = 0;
    this.spawnInterval = 15; // Spawn decorations every 15 meters
    this.mountainSpawnInterval = 80; // Spawn mountains every 80 meters
    
    this.clouds = [];
    this.skyGroup = null;
    
    // Model paths (Standard)
    this.assetPaths = {
        pine: '/assets/models/forest_tree_pine.glb',
        oak: '/assets/models/forest_tree_oak.glb',
        rock: '/assets/models/forest_rock_mossy.glb',
        bush: '/assets/models/forest_bush.glb'
    };
  }

  async init() {
    // 1. Setup Fog (Forest atmosphere - adjusted for 3D mountains)
    // Linear fog: No fog for 500m, then fade to 3000m. Better for distant background.
    this.scene.fog = new THREE.Fog(0xabcdef, 500, 3000); 

    // 2. Setup Pollen Particles (Faint floating dust/pollen)
    const pollenGeo = new THREE.BufferGeometry();
    this.pollenCount = 400; // Reduced by 50% for cleaner UX
    const pollenPos = new Float32Array(this.pollenCount * 3);
    const pollenColors = new Float32Array(this.pollenCount * 3);

    for (let i = 0; i < this.pollenCount; i++) {
        pollenPos[i*3] = (Math.random() - 0.5) * 80;
        pollenPos[i*3+1] = (Math.random() - 0.5) * 40;
        pollenPos[i*3+2] = (Math.random() - 0.5) * 80;
        
        pollenColors[i*3] = 1.0;
        pollenColors[i*3+1] = 0.9;
        pollenColors[i*3+2] = 0.6;
    }

    pollenGeo.setAttribute('position', new THREE.BufferAttribute(pollenPos, 3));
    pollenGeo.setAttribute('color', new THREE.BufferAttribute(pollenColors, 3));

    const pollenMat = new THREE.PointsMaterial({
        size: 0.15,
        vertexColors: true,
        transparent: true,
        opacity: 0.4,
        sizeAttenuation: true
    });

    this.pollenSystem = new THREE.Points(pollenGeo, pollenMat);
    this.scene.add(this.pollenSystem);

    console.log('Environment System Initialized (Standard Assets)');

    // Pre-spawn 360-Degree Mountain Skybox
    this.mountainGroup = new THREE.Group();
    this.scene.add(this.mountainGroup);

    const numMountains = 16;
    this.mountainRingRadius = 1500;
    
    for (let i = 0; i < numMountains; i++) {
        // Base angle + slight random jitter so it looks organic
        const angle = (i / numMountains) * Math.PI * 2 + (Math.random() - 0.5) * 0.2;
        const radius = this.mountainRingRadius + (Math.random() - 0.5) * 200;
        
        const x = Math.cos(angle) * radius;
        const z = Math.sin(angle) * radius;
        
        // Random mountain index (1-8)
        const idx = Math.floor(Math.random() * 8) + 1;
        const model = assetLoader.createMountain(idx);
        if (!model) continue;

        model.traverse(node => {
            if (node.isMesh && node.material) {
                node.material.vertexColors = true;
                node.material.roughness = 1.0;
                node.material.metalness = 0.0;
                node.material.needsUpdate = true;
            }
        });

        // Set position relative to the center of the ring
        model.position.set(x, -50, z); // safely buried
        
        // Random inward/outward rotation
        model.rotation.y = Math.random() * Math.PI * 2;
        
        // Scale 15x - 30x
        const s = 15.0 + Math.random() * 15.0; 
        model.scale.multiplyScalar(s);
        
        this.mountainGroup.add(model);
    }

    // --- NEW: Sky Assets (Sun & Clouds) ---
    this.skyGroup = new THREE.Group();
    this.scene.add(this.skyGroup);

    // 2. 12 Ridge Clouds (2-Sphere simple blobs)
    for (let i = 0; i < 12; i++) {
        const cloud = assetLoader.createCloudMesh();
        if (cloud) {
            // Random angle around the mountain ring
            const angle = (i / 12) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
            const radius = this.mountainRingRadius + (Math.random() - 0.5) * 100;
            
            const x = Math.cos(angle) * radius;
            const y = 200 + Math.random() * 100; // Increased to 200~300m as requested
            const z = Math.sin(angle) * radius;
            
            cloud.position.set(x, y, z);
            
            const s = 15 + Math.random() * 15;
            cloud.scale.set(s, s, s);
            cloud.rotation.y = Math.random() * Math.PI * 2 + Math.PI / 2; // Rotated 90 deg right

            cloud.userData = {
                angle: angle,
                radius: radius,
                driftSpeed: (0.05 + Math.random() * 0.05) * 0.25, // 25% of original (another 50% slower)
                bobSpeed: (0.3 + Math.random() * 0.3) * 0.5,     // 50% slower bob
                bobAmount: 4 + Math.random() * 6,
                initialY: y
            };
            this.skyGroup.add(cloud);
            this.clouds.push(cloud);
        }
    }
  }

  _spawnDecoration(distance, trackGenerator) {
    const types = ['pine', 'oak', 'rock', 'bush'];
    // Random side: -1 (left) or 1 (right)
    const side = Math.random() > 0.5 ? 1 : -1;
    // Offset from center: Ribbon spans out to 25m. We place props between 4m and 22m.
    const xOffset = (4.0 + Math.random() * 18) * side;
    
    const curveData = trackGenerator.getCurvePointAtWorldDistance(distance);
    if (!curveData || !curveData.position) return;

    // Calculate perpendicular vector for side offset
    const up = new THREE.Vector3(0, 1, 0);
    const perp = new THREE.Vector3().crossVectors(curveData.tangent, up).normalize();
    
    const spawnPos = curveData.position.clone().add(perp.multiplyScalar(xOffset));
    // Approximate terrain Y based on ribbon profile
    const normalizedDist = (Math.abs(xOffset) - 4) / (25 - 4); // 0 to 1
    const terrainHeightOffset = -0.2 + (4.5 - -0.2) * normalizedDist; 
    spawnPos.y = curveData.position.y + terrainHeightOffset + 0.15; // Fine-tuned to +0.15m for grounding
    const type = types[Math.floor(Math.random() * types.length)];
    let model;
    if (type === 'pine') model = assetLoader.createPineMesh();
    else if (type === 'oak') model = assetLoader.createOakMesh();
    else if (type === 'rock') model = assetLoader.createRockMesh();
    else model = assetLoader.createBushMesh();

    if (model) {
        model.position.copy(spawnPos);
        model.rotation.y = Math.random() * Math.PI * 2;
        const s = 0.8 + Math.random() * 0.5;
        model.scale.multiplyScalar(s);
        
        this.scene.add(model);
        this.decorations.push({
            mesh: model,
            distance: distance
        });
    }
  }

  update(playerPos, distanceTraveled, trackGenerator, dt = 0.016) {
    // 1. Update Pollen Particles
    if (this.pollenSystem) {
       this.pollenSystem.position.copy(playerPos);
       this.pollenSystem.rotation.y += 0.2 * dt;
       
       const pos = this.pollenSystem.geometry.attributes.position.array;
       const col = this.pollenSystem.geometry.attributes.color.array;
       const time = Date.now() * 0.002;

       for (let i = 0; i < this.pollenCount; i++) {
           // 1. Gently floating motion (no longer falling)
           const iOffset = i * 1.1;
           pos[i*3]   += Math.sin(time * 0.5 + iOffset) * 0.3 * dt; 
           pos[i*3+1] += Math.cos(time * 0.8 + iOffset) * 0.5 * dt; 
           pos[i*3+2] += Math.sin(time * 0.3 + iOffset) * 0.3 * dt;
           
           // Keep particles within a local bounds (80x40x80)
           if (pos[i*3] > 40) pos[i*3] -= 80;
           if (pos[i*3] < -40) pos[i*3] += 80;
           if (pos[i*3+1] > 20) pos[i*3+1] -= 40;
           if (pos[i*3+1] < -20) pos[i*3+1] += 40;
           if (pos[i*3+2] > 40) pos[i*3+2] -= 80;
           if (pos[i*3+2] < -40) pos[i*3+2] += 80;
           
           // 2. Color: Yellow + White flickering
           const blink = 0.4 + 0.6 * Math.sin(time * 5 + i * 2.0); 
           // Lerp between Yellow (1, 0.9, 0) and White (1, 1, 1)
           col[i*3]   = 1.0; 
           col[i*3+1] = 0.9 + 0.1 * blink; 
           col[i*3+2] = 0.0 + 1.0 * blink;
       }
       this.pollenSystem.geometry.attributes.position.needsUpdate = true;
       this.pollenSystem.geometry.attributes.color.needsUpdate = true;
    }

    // 2. Procedural Spawning
    if (trackGenerator && distanceTraveled > this.lastSpawnZ - 20) {
        const spawnDistance = distanceTraveled + 150; 
        if (spawnDistance > this.lastSpawnZ) {
            this._spawnDecoration(spawnDistance, trackGenerator);
            this.lastSpawnZ = spawnDistance + this.spawnInterval;
        }
    }



    // 4. Cleanup old decorations
    for (let i = this.decorations.length - 1; i >= 0; i--) {
        const d = this.decorations[i];
        if (d.distance < distanceTraveled - 50) {
            this.scene.remove(d.mesh);
            this.decorations.splice(i, 1);
        }
    }

    // 5. Skybox Positioning for Background Mountains
    if (this.mountainGroup) {
        // Y syncs so there's no unnatural vertical bobbing when jumping.
        this.mountainGroup.position.set(playerPos.x, playerPos.y, playerPos.z);
    }

    // 6. Sky Assets Positioning & Animation
    if (this.skyGroup) {
        // Keeps sky assets relative to player (distant horizon effect)
        this.skyGroup.position.set(playerPos.x, playerPos.y, playerPos.z);

        const time = Date.now() * 0.001;
        this.clouds.forEach(cloud => {
            const { radius, driftSpeed, bobSpeed, bobAmount, initialY } = cloud.userData;
            
            // Angular Drift along the mountain ring
            cloud.userData.angle += driftSpeed * dt;
            cloud.position.x = Math.cos(cloud.userData.angle) * radius;
            cloud.position.z = Math.sin(cloud.userData.angle) * radius;
            
            // Vertical Bobbing (Y)
            cloud.position.y = initialY + Math.sin(time * bobSpeed) * bobAmount;
            
            // Subtle Rotation
            cloud.rotation.y += 0.03 * dt;
        });
    }
  }

  destroy() {
    if (this.pollenSystem) this.scene.remove(this.pollenSystem);
    this.decorations.forEach(d => this.scene.remove(d.mesh));
    if (this.mountainGroup) this.scene.remove(this.mountainGroup);
    if (this.skyGroup) this.scene.remove(this.skyGroup);
    this.decorations = [];
    this.clouds = [];
  }
}
