import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';

/**
 * AssetLoader — placeholder-first asset loading.
 * Provides methods to create placeholder meshes and load real assets later.
 */
export class AssetLoader {
  constructor() {
    this.textureLoader = new THREE.TextureLoader();
    this.gltfLoader = new GLTFLoader();
    this.objLoader = new OBJLoader();
    this.cache = new Map();
  }

  /**
   * Load a texture (cached).
   */
  loadTexture(url) {
    if (this.cache.has(url)) return this.cache.get(url);
    const tex = this.textureLoader.load(url);
    this.cache.set(url, tex);
    return tex;
  }

  /**
   * Load a GLB/GLTF model.
   * Returns a promise that resolves to the GLTF object.
   */
  async loadGLB(url) {
    if (this.cache.has(url)) return this.cache.get(url);
    
    return new Promise((resolve, reject) => {
      this.gltfLoader.load(
        url,
        (gltf) => {
          this.cache.set(url, gltf);
          resolve(gltf);
        },
        undefined,
        (error) => {
          console.error(`Error loading GLB from ${url}:`, error);
          reject(error);
        }
      );
    });
  }

  /**
   * Load an OBJ model.
   */
  async loadOBJ(url) {
    if (this.cache.has(url)) return this.cache.get(url);
    
    return new Promise((resolve, reject) => {
      this.objLoader.load(
        url,
        (obj) => {
          this.cache.set(url, obj);
          resolve(obj);
        },
        undefined,
        (error) => {
          console.error(`Error loading OBJ from ${url}:`, error);
          reject(error);
        }
      );
    });
  }

  /**
   * Load an OBJ model.
   */
  async loadOBJ(url) {
    if (this.cache.has(url)) return this.cache.get(url);
    
    return new Promise((resolve, reject) => {
      this.objLoader.load(
        url,
        (obj) => {
          this.cache.set(url, obj);
          resolve(obj);
        },
        undefined,
        (error) => {
          console.error(`Error loading OBJ from ${url}:`, error);
          reject(error);
        }
      );
    });
  }

  /**
   * Create a canvas-based text texture for word cards.
   */
  createTextTexture(text, options = {}) {
    const {
      fontSize = 48,
      fontFamily = 'Outfit, sans-serif',
      color = '#ffffff',
      bgColor = 'rgba(0,0,0,0.8)',
      padding = 20,
      borderColor = '#c44dff',
      borderWidth = 3,
      width = 256,
      height = 128
    } = options;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');

    // Background
    ctx.fillStyle = bgColor;
    ctx.beginPath();
    ctx.roundRect(4, 4, width - 8, height - 8, 12);
    ctx.fill();

    // Border
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = borderWidth;
    ctx.beginPath();
    ctx.roundRect(4, 4, width - 8, height - 8, 12);
    ctx.stroke();

    // Text
    ctx.fillStyle = color;
    ctx.font = `bold ${fontSize}px ${fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, width / 2, height / 2);

    const texture = new THREE.CanvasTexture(canvas);
    texture.needsUpdate = true;
    return texture;
  }

  /**
   * Preload all essential game assets
   */
  async preloadAssets() {
    const assetsToLoad = [
      { id: 'pine', path: '/assets/models/forest_tree_pine.glb' },
      { id: 'oak', path: '/assets/models/forest_tree_oak.glb' },
      { id: 'rock', path: '/assets/models/forest_rock_mossy.glb' },
      { id: 'bush', path: '/assets/models/forest_bush.glb' },
      { id: 'cloud_ridge', path: '/assets/models/cloud_ridge.glb' },
    ];

    // --- Pack Selected (Flower, Grass, Rock) ---
    const packPath = '/assets/Ultimate_Stylized_Nature_Pack/glTF/';
    const objPath = '/assets/Ultimate_Stylized_Nature_Pack/OBJ/';

    for (let i = 1; i <= 5; i++) {
        assetsToLoad.push({ id: `pack_flower_${i}`, path: `${packPath}Flower_${i}_Clump.gltf` });
    }
    assetsToLoad.push({ id: 'pack_grass_large', path: `${packPath}Grass_Large_Extruded.gltf` });

    const rockAssets = [];
    for (let i = 1; i <= 5; i++) {
        if (i === 4) continue; // Skip Rock_4 as requested
        rockAssets.push({ id: `pack_rock_${i}`, path: `${objPath}Rock_${i}.obj` });
    }

    const mountainAssets = [];
    for (let i = 1; i <= 8; i++) {
        mountainAssets.push({ id: `mountain_0${i}`, path: `/assets/models/mountain_0${i}.glb` });
    }

    const gltfPromises = [...assetsToLoad, ...mountainAssets].map(asset => this.loadGLB(asset.path).then(gltf => {
      this.cache.set(asset.id, gltf);
    }));

    const objPromises = rockAssets.map(asset => this.loadOBJ(asset.path).then(obj => {
      this.cache.set(asset.id, obj);
    }));

    return Promise.all([...gltfPromises, ...objPromises]);
  }

  /**
   * Helper to get a pre-processed model clone
   */
  _getModel(id, scale = 1.0, castShadow = true) {
    const asset = this.cache.get(id);
    if (!asset) return null;

    const model = (asset.scene) ? asset.scene.clone() : asset.clone();
    
    model.scale.set(scale, scale, scale);
    model.traverse((node) => {
      if (node.isMesh) {
        node.castShadow = castShadow;
        node.receiveShadow = true;
      }
    });
    return model;
  }

  createPackRock(idx) { return this._getModel(`pack_rock_${idx}`, 1.2); }
  createPackFlower(idx) { return this._getModel(`pack_flower_${idx}`, 1.3); }
  createPackGrassLarge() { return this._getModel('pack_grass_large', 1.8); }

  createPineMesh() {
    return this._getModel('pine', 1.5);
  }

  createOakMesh() {
    return this._getModel('oak', 1.8);
  }

  createRockMesh() {
    return this._getModel('rock', 1.0);
  }

  createBushMesh() {
    return this._getModel('bush', 1.0);
  }



  /**
   * Placeholder coin mesh
   */
  createCoinMesh() {
    const group = new THREE.Group();
    
    // Create Gradient Texture for Gold Coin
    const canvas = document.createElement('canvas');
    canvas.width = 64; canvas.height = 64;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 64);
    grad.addColorStop(0, '#fff3a1'); // Light shine
    grad.addColorStop(0.5, '#ffd700'); // Gold
    grad.addColorStop(1, '#a67c00'); // Darker gold/bronze
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    const goldTex = new THREE.CanvasTexture(canvas);

    // Increased size by 30% (Current 0.16 -> 0.21)
    const geo = new THREE.CylinderGeometry(0.21, 0.21, 0.05, 16);
    const mat = new THREE.MeshStandardMaterial({
      map: goldTex,        
      color: 0xffffff,     
      metalness: 1.0,
      roughness: 0.1,
      emissive: 0xffd700, 
      emissiveIntensity: 0.9
    });
    const coin = new THREE.Mesh(geo, mat);
    coin.rotation.z = Math.PI / 2;
    coin.castShadow = true;
    group.add(coin);

    // Add slightly larger "sparkles"
    const sparkleGeo = new THREE.PlaneGeometry(0.05, 0.05); 
    const sparkleMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.8,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending
    });

    for (let i = 0; i < 4; i++) {
        const sparkle = new THREE.Mesh(sparkleGeo, sparkleMat.clone());
        const angle = (i / 4) * Math.PI * 2;
        const radius = 0.23; // Adjusted for new coin size
        sparkle.position.set(0, Math.cos(angle) * radius, Math.sin(angle) * radius);
        sparkle.name = `sparkle_${i}`;
        sparkle.userData = {
          baseScale: 0.25 + (i * 0.05), // Slightly larger scales
          timeOffset: i * 0.5        
        };
        group.add(sparkle);
    }

    return group;
  }

  /**
   * Placeholder obstacle mesh - we'll use a rock or stone
   */
  createObstacleMesh() {
    const model = this._getModel('rock', 1.5, true);
    if (model) return model;

    // Fallback if not loaded
    const geo = new THREE.BoxGeometry(1.2, 1.2, 1.2);
    const mat = new THREE.MeshStandardMaterial({ color: 0xff3333 });
    return new THREE.Mesh(geo, mat);
  }

  /**
   * Real Tree model from GLB
   */
  createTreeMesh() {
    // Alternate between pine and oak IDs
    const treeId = Math.random() > 0.5 ? 'pine' : 'oak';
    const model = this._getModel(treeId, 2.5, true);
    if (model) return model;

    // Fallback
    const group = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 1.5, 6), new THREE.MeshStandardMaterial({ color: 0x8B4513 }));
    trunk.position.y = 0.75;
    group.add(trunk);
    const foliage = new THREE.Mesh(new THREE.ConeGeometry(0.8, 2, 8), new THREE.MeshStandardMaterial({ color: 0x228B22 }));
    foliage.position.y = 2.2;
    group.add(foliage);
    return group;
  }

  createFlowerMesh() {
    return this._getModel('bush', 1.2, false) || new THREE.Group();
  }

  createStoneMesh() {
    return this._getModel('rock', 1.0, false) || new THREE.Group();
  }

  createRockMesh() {
    return this._getModel('rock', 2.0, true) || new THREE.Group();
  }

  createCloudMesh() {
    const model = this._getModel('cloud_ridge', 1.0, false);
    if (model) {
      model.traverse(node => {
        if (node.isMesh && node.material) {
          node.material.transparent = true;
          node.material.opacity = 0.55; // Slightly transparent as requested
          node.material.depthWrite = false; // Prevents transparency artifacts with fog/mountains
          node.material.needsUpdate = true;
        }
      });
    }
    return model;
  }

  createMountain(idx) {
    const id = `mountain_0${idx}`;
    return this._getModel(id, 1.0, true);
  }

  createBushMesh() {
    return this._getModel('bush', 1.0);
  }


  /**
   * Placeholder player mesh
   */
  createPlayerMesh() {
    const group = new THREE.Group();

    // Body
    const bodyGeo = new THREE.CapsuleGeometry(0.35, 0.8, 8, 16);
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x4488ff,
      roughness: 0.4,
      metalness: 0.1
    });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = 1.0;
    body.castShadow = true;
    group.add(body);

    // Head
    const headGeo = new THREE.SphereGeometry(0.28, 16, 16);
    const headMat = new THREE.MeshStandardMaterial({
      color: 0xffcc99,
      roughness: 0.6
    });
    const head = new THREE.Mesh(headGeo, headMat);
    head.position.y = 1.85;
    head.castShadow = true;
    group.add(head);

    return group;
  }

  /**
   * Create word card sprite — all cards look identical (Fix 4)
   */
  createWordCardSprite(text, isCorrect = false) {
    // Same color for all cards — player must read the text
    const borderColor = '#c44dff';
    const bgColor = 'rgba(30, 15, 60, 0.92)';

    const texture = this.createTextTexture(text, {
      fontSize: 40,
      borderColor,
      bgColor,
      width: 256,
      height: 128
    });

    const mat = new THREE.SpriteMaterial({
      map: texture,
      transparent: true
    });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(2, 1, 1);
    return sprite;
  }

  /**
   * Create a track segment mesh
   */
  createTrackSegmentMesh() {
    const group = new THREE.Group();
    
    // 1. The Main Path (Solid Sand Color)
    const pathGeo = new THREE.PlaneGeometry(6, 20.02);
    const pathMat = new THREE.MeshStandardMaterial({
      color: '#e8d5b5',
      roughness: 0.9,
      metalness: 0.0,
      side: THREE.DoubleSide
    });
    
    const pathMesh = new THREE.Mesh(pathGeo, pathMat);
    pathMesh.rotation.x = -Math.PI / 2;
    pathMesh.receiveShadow = true;
    pathMesh.position.y = 0.02; // Slightly above ground to prevent Z-fighting
    group.add(pathMesh);

    // 2. 3D Borders/Curbs (Animal Crossing Style)
    // Using simple box geometry to provide a tangible edge
    const borderGeo = new THREE.BoxGeometry(0.3, 0.2, 20.02);
    const borderMat = new THREE.MeshStandardMaterial({
      color: '#8b4513', // Dark earth brown
      roughness: 0.8
    });

    const leftBorder = new THREE.Mesh(borderGeo, borderMat);
    leftBorder.position.set(-3, 0.1, 0);
    leftBorder.castShadow = true;
    group.add(leftBorder);

    const rightBorder = new THREE.Mesh(borderGeo, borderMat);
    rightBorder.position.set(3, 0.1, 0);
    rightBorder.castShadow = true;
    group.add(rightBorder);

    return group;
  }


  /**
   * Lightweight floating text sprite
   */
  createTextSprite(text, color = '#ffffff') {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    
    ctx.fillStyle = color;
    ctx.font = 'bold 40px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    
    // Nice text shadow for readability
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetX = 2;
    ctx.shadowOffsetY = 2;
    
    ctx.fillText(text, 64, 32);
    
    const texture = new THREE.CanvasTexture(canvas);
    const mat = new THREE.SpriteMaterial({ map: texture, transparent: true });
    return new THREE.Sprite(mat);
  }

  /**
   * Magnet Power-up
   */
  createMagnetMesh() {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    
    ctx.font = '80px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    
    // Nice yellow/orange glow behind the magnet emoji
    ctx.shadowColor = 'rgba(255, 200, 50, 0.8)';
    ctx.shadowBlur = 15;
    ctx.fillText('🧲', 64, 64);
    
    const texture = new THREE.CanvasTexture(canvas);
    const mat = new THREE.SpriteMaterial({ map: texture, transparent: true });
    
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(1.5, 1.5, 1);
    
    return sprite;
  }
}

// Singleton
export const assetLoader = new AssetLoader();
