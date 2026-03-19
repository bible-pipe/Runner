import * as THREE from 'three';

/**
 * AssetLoader — placeholder-first asset loading.
 * Provides methods to create placeholder meshes and load real assets later.
 */
export class AssetLoader {
  constructor() {
    this.textureLoader = new THREE.TextureLoader();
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
   * Placeholder coin mesh
   */
  createCoinMesh() {
    const geo = new THREE.CylinderGeometry(0.4, 0.4, 0.08, 16);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffd700,
      metalness: 0.8,
      roughness: 0.2,
      emissive: 0xffaa00,
      emissiveIntensity: 0.3
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.z = Math.PI / 2;
    mesh.castShadow = true;
    return mesh;
  }

  /**
   * Placeholder obstacle mesh
   */
  createObstacleMesh() {
    const geo = new THREE.BoxGeometry(1.2, 1.2, 1.2);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xff3333,
      roughness: 0.6,
      metalness: 0.1
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  /**
   * Placeholder tree mesh
   */
  createTreeMesh() {
    const group = new THREE.Group();

    // Trunk
    const trunkGeo = new THREE.CylinderGeometry(0.15, 0.2, 1.5, 6);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x8B4513 });
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 0.75;
    trunk.castShadow = true;
    group.add(trunk);

    // Foliage
    const foliageGeo = new THREE.ConeGeometry(0.8, 2, 8);
    const foliageMat = new THREE.MeshStandardMaterial({
      color: 0x228B22,
      roughness: 0.8
    });
    const foliage = new THREE.Mesh(foliageGeo, foliageMat);
    foliage.position.y = 2.2;
    foliage.castShadow = true;
    group.add(foliage);

    return group;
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
    const geo = new THREE.PlaneGeometry(6, 20);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x333355,
      roughness: 0.9,
      metalness: 0.0,
      side: THREE.DoubleSide
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.receiveShadow = true;

    // Lane lines
    const lineGeo = new THREE.PlaneGeometry(0.05, 20);
    const lineMat = new THREE.MeshBasicMaterial({
      color: 0x666688,
      side: THREE.DoubleSide
    });

    const line1 = new THREE.Mesh(lineGeo, lineMat);
    line1.rotation.x = -Math.PI / 2;
    line1.position.set(-1, 0.01, 0);
    mesh.add(line1);

    const line2 = new THREE.Mesh(lineGeo, lineMat);
    line2.rotation.x = -Math.PI / 2;
    line2.position.set(1, 0.01, 0);
    mesh.add(line2);

    // Edge lines
    const edgeGeo = new THREE.PlaneGeometry(0.1, 20);
    const edgeMat = new THREE.MeshBasicMaterial({
      color: 0xc44dff,
      side: THREE.DoubleSide
    });

    const edge1 = new THREE.Mesh(edgeGeo, edgeMat);
    edge1.rotation.x = -Math.PI / 2;
    edge1.position.set(-3, 0.01, 0);
    mesh.add(edge1);

    const edge2 = new THREE.Mesh(edgeGeo, edgeMat);
    edge2.rotation.x = -Math.PI / 2;
    edge2.position.set(3, 0.01, 0);
    mesh.add(edge2);

    return mesh;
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
   * Magnet Power-up mesh (horseshoe shape)
   */
  createMagnetMesh() {
    const group = new THREE.Group();
    
    const geo = new THREE.CylinderGeometry(0.3, 0.3, 0.2, 16, 1, false, 0, Math.PI);
    const mat = new THREE.MeshStandardMaterial({ 
      color: 0xee2222, 
      roughness: 0.3,
      metalness: 0.4
    });
    const arc = new THREE.Mesh(geo, mat);
    arc.rotation.x = Math.PI / 2;
    arc.position.y = 0.3;
    
    const poleGeo = new THREE.BoxGeometry(0.2, 0.3, 0.2);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0xdddddd });
    
    const pole1 = new THREE.Mesh(poleGeo, poleMat);
    pole1.position.set(0.3, 0.15, 0);
    const pole2 = new THREE.Mesh(poleGeo, poleMat);
    pole2.position.set(-0.3, 0.15, 0);
    
    group.add(arc);
    group.add(pole1);
    group.add(pole2);
    
    group.scale.set(1.5, 1.5, 1.5);
    return group;
  }
}

// Singleton
export const assetLoader = new AssetLoader();
