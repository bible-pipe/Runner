import * as THREE from 'three';
import { ObjectPool } from './ObjectPool.js';
import { assetLoader } from '../core/AssetLoader.js';

const LANE_POSITIONS = [-2, 0, 2];

export class ObjectSpawner {
  constructor(scene) {
    this.scene = scene;

    this.coinPool = new ObjectPool(() => assetLoader.createCoinMesh(), 30);
    this.obstaclePool = new ObjectPool(() => {
      const validIndices = [1, 2, 3, 5]; // Rock_4 is hidden/buried style, excluding it
      const idx = validIndices[Math.floor(Math.random() * validIndices.length)];
      return assetLoader.createPackRock(idx);
    }, 15);
    this.treePool = new ObjectPool(() => assetLoader.createTreeMesh(), 20);
    this.flowerPool = new ObjectPool(() => assetLoader.createFlowerMesh(), 15);
    this.stonePool = new ObjectPool(() => assetLoader.createStoneMesh(), 15);
    this.rockPool = new ObjectPool(() => {
      const validIndices = [1, 2, 3, 5];
      const idx = validIndices[Math.floor(Math.random() * validIndices.length)];
      return assetLoader.createPackRock(idx);
    }, 10);
    this.packFlowerPool = new ObjectPool(() => {
      const idx = Math.floor(Math.random() * 5) + 1;
      return assetLoader.createPackFlower(idx);
    }, 20);
    this.packGrassPool = new ObjectPool(() => assetLoader.createPackGrassLarge(), 10);
    this.magnetPool = new ObjectPool(() => assetLoader.createMagnetMesh(), 3);

    this.wordCardObjects = [];
    this.activeObjects = [];
    this.fadingObjects = []; // New queue for hit objects

    this.lastSpawnDistance = 40; // Start spawning ahead of player
  }

  reset(scene) {
    this.coinPool.releaseAll();
    this.obstaclePool.releaseAll();
    this.treePool.releaseAll();
    this.flowerPool.releaseAll();
    this.stonePool.releaseAll();
    this.rockPool.releaseAll();
    this.packFlowerPool.releaseAll();
    this.packGrassPool.releaseAll();
    this.magnetPool.releaseAll();

    for (const wc of this.wordCardObjects) this.scene.remove(wc.mesh);
    this.wordCardObjects = [];

    for (const obj of this.activeObjects) this.scene.remove(obj.mesh);
    this.activeObjects = [];

    for (const obj of this.fadingObjects) this.scene.remove(obj.mesh);
    this.fadingObjects = [];
    this.lastSpawnDistance = 40;
  }

  spawnForSpline(trackGenerator, currentLevel, distanceTraveled) {
    // Generate objects for the newly built 80 unit chunk
    const chunkStart = this.lastSpawnDistance;
    const chunkEnd = this.lastSpawnDistance + 80;

    // Accelerated interval: 10 units for more frequent action
    const interval = 10;

    for (let d = chunkStart; d < chunkEnd; d += interval) {

      // Always spawn some nature
      this._spawnNature(trackGenerator, d);

      // Spawn gameplay events based on probability
      const r = Math.random();
      if (r < 0.05 && distanceTraveled > 50) {
        this._spawnMagnet(trackGenerator, d);
      } else if (r < 0.25 && distanceTraveled > 20) { // Obstacles 20% (0.05 to 0.25)
        this._spawnObstaclePattern(trackGenerator, d);
      } else if (r < 0.67) { // Coins (0.25 to 0.67 -> ~42% chance)
        this._spawnCoinPattern(trackGenerator, d);
      } else if (r < 0.95 && distanceTraveled > 5 && currentLevel) { // Word Cards (0.67 to 0.95 -> ~28% chance)
        this._spawnWordCards(trackGenerator, currentLevel, d);
      }
    }

    this.lastSpawnDistance = chunkEnd;
  }

  _getSplinePos(trackGenerator, dist, laneIndex, yOffset = 0) {
    const curveData = trackGenerator.getCurvePointAtWorldDistance(dist);
    if (!curveData || !curveData.position) return null;

    const up = new THREE.Vector3(0, 1, 0);
    // Right Hand Rule: Tangent (-Z) x Up (+Y) = Right (+X)
    const right = new THREE.Vector3().crossVectors(curveData.tangent, up).normalize();

    const laneX = LANE_POSITIONS[laneIndex] !== undefined ? LANE_POSITIONS[laneIndex] : 0;

    const finalPos = curveData.position.clone().add(right.clone().multiplyScalar(laneX));
    finalPos.y += yOffset;

    return { position: finalPos, tangent: curveData.tangent, right: right };
  }

  _spawnNature(trackGenerator, baseDist) {
    const numItems = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < numItems; i++) {
      const itemDist = baseDist + (Math.random() - 0.5) * 15;
      const transform = this._getSplinePos(trackGenerator, itemDist, 1, 0); // Center lane reference
      if (!transform) continue;

      const r = Math.random();
      let pool, type;
      if (r < 0.4) { pool = this.treePool; type = 'tree'; }
      else if (r < 0.6) { pool = this.rockPool; type = 'rock'; }
      else if (r < 0.8) { pool = this.stonePool; type = 'stone'; }
      else { pool = this.flowerPool; type = 'flower'; }

      const item = pool.acquire();
      this._resetObjectMaterial(item);
      const side = Math.random() > 0.5 ? 1 : -1;
      const offsetDist = 5.0 + Math.random() * 5.0; // Road hw=3.0, offset > 5.0 is safe

      item.position.copy(transform.position).add(transform.right.multiplyScalar(offsetDist * side));
      item.rotation.set(0, Math.random() * Math.PI * 2, 0);
      item.visible = true;
      this.scene.add(item);

      // Add spawnDist for despawn logic - Roadside objects should NOT have collisions
      this.activeObjects.push({ mesh: item, type, pool, collected: false, spawnDist: itemDist, noCollision: true });
    }

    // --- NEW: Internal Lane Decorations (Flowers/Grass) ---
    const numTrackDecos = 3 + Math.floor(Math.random() * 4);
    for (let i = 0; i < numTrackDecos; i++) {
      const d = baseDist + (Math.random() - 0.5) * 20;
      const lane = Math.floor(Math.random() * 3);
      const laneX = LANE_POSITIONS[lane] + (Math.random() - 0.5) * 1.5; // Slight jitter within lane

      const transform = this._getSplinePos(trackGenerator, d, 1, 0);
      if (!transform) continue;

      const isFlower = Math.random() > 0.4;
      const pool = isFlower ? this.packFlowerPool : this.packGrassPool;
      const type = isFlower ? 'pack_flower' : 'pack_grass';

      const deco = pool.acquire();
      this._resetObjectMaterial(deco);
      // Offset using right vector slightly within lane
      const pos = transform.position.clone().add(transform.right.clone().multiplyScalar(laneX));
      deco.position.copy(pos);
      deco.rotation.set(0, Math.random() * Math.PI * 2, 0);
      const s = 0.5 + Math.random() * 0.5; // Slightly smaller for track decorations
      deco.scale.set(s, s, s);
      deco.visible = true;
      this.scene.add(deco);

      this.activeObjects.push({ mesh: deco, type, pool, collected: false, spawnDist: d, noCollision: true });
    }
  }

  _spawnMagnet(trackGenerator, baseDist) {
    const lane = Math.floor(Math.random() * 3);
    const transform = this._getSplinePos(trackGenerator, baseDist, lane, 1.0);
    if (!transform) return;

    const magnet = this.magnetPool.acquire();
    this._resetObjectMaterial(magnet);
    magnet.position.copy(transform.position);

    const lookTarget = transform.position.clone().add(transform.tangent);
    magnet.lookAt(lookTarget);

    magnet.visible = true;
    this.scene.add(magnet);

    this.activeObjects.push({ mesh: magnet, type: 'magnet', pool: this.magnetPool, collected: false, spawnDist: baseDist });
  }

  _spawnWordCards(trackGenerator, level, baseDist) {
    if (!level) return;
    const words = [{ text: level.correct, isCorrect: true }];
    const levelNum = level.level || 1;
    // Capped at 2 wrong words to ensure max 3 cards total (1 correct + 2 wrong)
    let wrongCount = Math.min(levelNum, 2);

    if (level.wrongWords && level.wrongWords.length > 0) {
      const shuffledWrong = [...level.wrongWords].sort(() => Math.random() - 0.5);
      for (let i = 0; i < Math.min(wrongCount, shuffledWrong.length); i++) {
        words.push({ text: shuffledWrong[i], isCorrect: false });
      }
    }
    words.sort(() => Math.random() - 0.5);
    const usedLanes = [0, 1, 2].sort(() => Math.random() - 0.5);

    let patternType;
    if (levelNum === 1) patternType = 'single';
    else if (levelNum === 2) patternType = 'stagger';
    else {
      const r = Math.random();
      if (r < 0.25) patternType = 'zigzag';
      else if (r < 0.5) patternType = 'scattered';
      else if (r < 0.75) patternType = 'delayed_triple';
      else patternType = 'straight';
    }

    for (let i = 0; i < words.length; i++) {
      const word = words[i];
      let lane, distOffset;

      // Map time delays from older logic to distance offsets
      // Adjusted distance offsets for denser clusters (reduced from original 8-15)
      // Aggressive distance offsets for dense clusters (global)
      if (patternType === 'single') { lane = usedLanes[0]; distOffset = i * 6; }
      else if (patternType === 'stagger') { lane = usedLanes[i % 3]; distOffset = i * 5; }
      else if (patternType === 'zigzag') { lane = (i % 3) === 0 ? 0 : ((i % 3) === 1 ? 2 : 1); distOffset = i * 4; }
      else if (patternType === 'scattered') { lane = Math.floor(Math.random() * 3); distOffset = i * (Math.random() * 4 + 2); }
      else if (patternType === 'delayed_triple') { lane = i % 3; distOffset = i * 4; }
      else { lane = 1; distOffset = i * 6; }

      const itemDist = baseDist + distOffset;
      const transform = this._getSplinePos(trackGenerator, itemDist, lane, 1.5);
      if (!transform) continue;

      const sprite = assetLoader.createWordCardSprite(word.text, word.isCorrect);
      sprite.position.copy(transform.position);
      sprite.visible = true;
      this.scene.add(sprite);

      const type = word.isCorrect ? 'word_card_correct' : 'word_card_wrong';
      this.activeObjects.push({
        mesh: sprite,
        type,
        wordText: word.text,
        pool: null,
        collected: false,
        isWordCard: true,
        spawnDist: itemDist
      });
      this.wordCardObjects.push({
        mesh: sprite,
        type,
        wordText: word.text,
        collected: false
      });
    }
  }

  _spawnCoinPattern(trackGenerator, baseDist) {
    const r = Math.random();
    const laneIdx = Math.floor(Math.random() * 3);

    if (r < 0.3) {
      this._addCoin(trackGenerator, baseDist, laneIdx, 0.7); // Reduced from 1.2 to 0.7 (Waist height)
    } else if (r < 0.6) {
      for (let i = 0; i < 3; i++) this._addCoin(trackGenerator, baseDist, i, 0.7);
    } else if (r < 0.8) {
      for (let i = 0; i < 5; i++) {
        const d = baseDist + i * 2;
        const y = 0.5 + Math.sin((i / 4) * Math.PI) * 1.5; // Starts lower
        this._addCoin(trackGenerator, d, laneIdx, y);
      }
    } else {
      const coords = [[0, 0], [1, 2], [-1, 2], [0, 4]];
      for (const [laneOff, distOff] of coords) {
        let actualLane = 1 + laneOff;
        if (actualLane >= 0 && actualLane <= 2) {
          this._addCoin(trackGenerator, baseDist + distOff, actualLane, 0.7);
        }
      }
    }
  }

  _spawnObstaclePattern(trackGenerator, baseDist) {
    const r = Math.random();

    if (r < 0.3) {
      this._addObstacle(trackGenerator, baseDist, 1);
    } else if (r < 0.6) {
      this._addObstacle(trackGenerator, baseDist, 0);
      this._addObstacle(trackGenerator, baseDist, 2);
    } else if (r < 0.85) {
      const side = Math.random() > 0.5 ? 0 : 2;
      this._addObstacle(trackGenerator, baseDist, side);
      this._addObstacle(trackGenerator, baseDist + 8, 1);
    } else {
      this._addObstacle(trackGenerator, baseDist, 1);
      this._addCoin(trackGenerator, baseDist + 5, 1, 2.5);
      this._addCoin(trackGenerator, baseDist + 7, 1, 3.0);
      this._addObstacle(trackGenerator, baseDist + 7, 1);
    }
  }

  _addCoin(trackGenerator, dist, lane, y) {
    const transform = this._getSplinePos(trackGenerator, dist, lane, y);
    if (!transform) return;

    const coin = this.coinPool.acquire();
    this._resetObjectMaterial(coin);
    coin.position.copy(transform.position);
    coin.rotation.set(0, 0, 0);
    coin.visible = true;
    this.scene.add(coin);
    this.activeObjects.push({ mesh: coin, type: 'coin', pool: this.coinPool, collected: false, spawnDist: dist });
  }

  _addObstacle(trackGenerator, dist, lane) {
    const transform = this._getSplinePos(trackGenerator, dist, lane, 0.15);
    if (!transform) return;

    const obs = this.obstaclePool.acquire();
    this._resetObjectMaterial(obs);
    obs.position.copy(transform.position);

    const lookTarget = transform.position.clone().add(transform.tangent);
    obs.lookAt(lookTarget);

    obs.visible = true;
    this.scene.add(obs);
    this.activeObjects.push({ mesh: obs, type: 'obstacle', pool: this.obstaclePool, collected: false, spawnDist: dist });
  }

  update(distanceTraveled, dt, magnetTarget = null) {
    const toRemoveActive = [];
    const toRemoveFading = [];

    // 1. Process Active Objects (Despawn + Magnet)
    for (let i = this.activeObjects.length - 1; i >= 0; i--) {
      const obj = this.activeObjects[i];
      if (obj.collected) {
        toRemoveActive.push(i);
        continue;
      }

      if (obj.type === 'coin' && !obj.fading) {
        const time = Date.now() * 0.005 + (obj.spawnDist * 0.5);

        // Rotate the entire group (coin + sparkles)
        obj.mesh.rotation.y += 0.05;

        // Update sparkles individually
        obj.mesh.children.forEach((child) => {
          if (child.name.startsWith('sparkle_')) {
            const { baseScale, timeOffset } = child.userData;
            // Faster, individual blinking
            const blinkTime = time * 4 + timeOffset;
            const blink = 0.5 + Math.sin(blinkTime) * 0.5;

            // Individual rotation
            child.rotation.z += 0.08 + (timeOffset * 0.01);

            // Combined scale: base random scale * blink factor
            const s = baseScale * blink;
            child.scale.set(s, s, s);

            if (child.material) {
              child.material.opacity = 0.3 + blink * 0.7;
            }
          }
        });

        // Magnet logic: move directly to target if nearby
        if (magnetTarget) {
          const distToMagnet = obj.mesh.position.distanceTo(magnetTarget);
          if (distToMagnet < 30) { // Search radius for magnet
            const worldTarget = magnetTarget.clone();
            worldTarget.y += 1; // Aim for center of player

            // Move toward player extremely fast (100 units/sec) 
            // Player runs at ~25 units/sec, so 100 covers it instantly
            const speed = 100 * dt;
            const dir = worldTarget.clone().sub(obj.mesh.position).normalize();

            if (distToMagnet < speed) {
              obj.mesh.position.copy(worldTarget);
            } else {
              obj.mesh.position.add(dir.multiplyScalar(speed));
            }
          }
        }
      }

      // Despawn check: 10 units behind player
      if (obj.spawnDist < distanceTraveled - 10) {
        this._despawnObject(obj);
        toRemoveActive.push(i);
      }
    }

    for (const idx of toRemoveActive) {
      this.activeObjects.splice(idx, 1);
    }

    // 2. Process Fading Objects (0.3s Fade Out)
    const fadeSpeed = 1.0 / 0.3; // 100% opacity in 0.3s
    for (let i = this.fadingObjects.length - 1; i >= 0; i--) {
      const obj = this.fadingObjects[i];
      obj.opacity -= fadeSpeed * dt;

      this._applyOpacity(obj.mesh, obj.opacity);

      if (obj.opacity <= 0) {
        this._despawnObject(obj);
        toRemoveFading.push(i);
      }
    }

    for (const idx of toRemoveFading) {
      this.fadingObjects.splice(idx, 1);
    }
  }

  _resetObjectMaterial(object) {
    object.traverse(child => {
      if (child.isMesh || child.isSprite) {
        if (!child.material) return;
        child.material.opacity = 1.0;
        // Sprites and some specific meshes (like sparkles) must remain transparent.
        // We only force-disable transparency for Meshes to avoid ghosting artifacts, 
        // but it's safer to keep it enabled for Sprites.
        if (child.isSprite) {
          child.material.transparent = true;
        } else {
          // For regular meshes (obstacles, trees), restore opacity and only turn off 
          // transparency if they aren't meant to be transparent.
          // Since this is a reset for reused pooled items:
          child.material.transparent = false;
        }
        child.material.needsUpdate = true;
      }
    });
  }

  _applyOpacity(object, opacity) {
    object.traverse(child => {
      if (child.isMesh || child.isSprite) {
        if (!child.material) return;
        child.material.transparent = true;
        child.material.opacity = opacity;
        child.material.needsUpdate = true;
      }
    });
  }

  _despawnObject(obj) {
    this.scene.remove(obj.mesh);
    obj.mesh.visible = false;

    if (obj.pool) {
      obj.pool.release(obj.mesh);
    }

    if (obj.isWordCard) {
      const wIdx = this.wordCardObjects.findIndex(w => w.mesh === obj.mesh);
      if (wIdx !== -1) this.wordCardObjects.splice(wIdx, 1);
      if (obj.mesh.material) {
        if (obj.mesh.material.map) obj.mesh.material.map.dispose();
        obj.mesh.material.dispose();
      }
    }
  }

  collectObject(obj) {
    obj.collected = true;
    obj.active = false;

    // Fade out for obstacles and wrong words
    if (obj.type === 'obstacle' || obj.type === 'word_card_wrong') {
      // CLONE MATERIALS so only THIS instance fades out
      obj.mesh.traverse(child => {
        if (child.isMesh || child.isSprite) {
          if (child.material) {
            child.material = child.material.clone();
            child.material.transparent = true;
          }
        }
      });

      obj.fading = true;
      obj.opacity = 1.0;
      this.fadingObjects.push(obj);
    } else {
      // Immediate despawn for coins, correct words, magnets
      this._despawnObject(obj);
    }

    const idx = this.activeObjects.indexOf(obj);
    if (idx !== -1) this.activeObjects.splice(idx, 1);
  }

  fadeOutAllWordCards() {
    // Loop backwards to safely remove from activeObjects
    for (let i = this.activeObjects.length - 1; i >= 0; i--) {
      const obj = this.activeObjects[i];
      if (obj.isWordCard && !obj.collected && !obj.fading) {
        // Prepare for fading (similar to collectObject logic)
        obj.collected = true;
        obj.active = false;
        
        obj.mesh.traverse(child => {
          if (child.isMesh || child.isSprite) {
            if (child.material) {
              child.material = child.material.clone();
              child.material.transparent = true;
            }
          }
        });

        obj.fading = true;
        obj.opacity = 1.0;
        this.fadingObjects.push(obj);
        this.activeObjects.splice(i, 1);
      }
    }
  }

  getActiveObjects() {
    return this.activeObjects.filter(o => !o.collected);
  }

  collectAndRemove(obj) {
    this.collectObject(obj);
  }

}
