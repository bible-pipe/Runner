import * as THREE from 'three';
import { ObjectPool } from './ObjectPool.js';
import { assetLoader } from '../core/AssetLoader.js';

const LANE_POSITIONS = [-2, 0, 2];
const DESPAWN_Z = 10;    // behind player
const TREE_X_RANGE = [4, 8]; // trees on the sides

export class ObjectSpawner {
  constructor(scene) {
    this.scene = scene;

    // Pools
    this.coinPool = new ObjectPool(() => assetLoader.createCoinMesh(), 30);
    this.obstaclePool = new ObjectPool(() => assetLoader.createObstacleMesh(), 15);
    this.treePool = new ObjectPool(() => assetLoader.createTreeMesh(), 20);
    this.magnetPool = new ObjectPool(() => assetLoader.createMagnetMesh(), 3);

    // Word card pools are dynamic (text changes), so we store them differently
    this.wordCardObjects = [];

    // All active objects for collision
    this.activeObjects = [];

    // Track which segments have been spawned
    this._spawnedSegmentIds = new Set();

    // Spawn Pattern Queue
    this.spawnQueue = [];
    this.lastSpawnZ = 0;
  }

  reset(scene) {
    // Return all to pools
    this.coinPool.releaseAll();
    this.obstaclePool.releaseAll();
    this.treePool.releaseAll();
    this.magnetPool.releaseAll();

    // Remove word cards
    for (const wc of this.wordCardObjects) {
      this.scene.remove(wc.mesh);
    }
    this.wordCardObjects = [];

    // Remove all active from scene
    for (const obj of this.activeObjects) {
      this.scene.remove(obj.mesh);
    }
    this.activeObjects = [];
    this._spawnedSegmentIds.clear();

    this.spawnQueue = [];
    this.lastSpawnZ = 0;
  }

  spawnForSegments(segments, currentLevel, totalDistance) {
    for (const seg of segments) {
      if (this._spawnedSegmentIds.has(seg.id)) continue;
      this._spawnedSegmentIds.add(seg.id);
      this._spawnSegmentObjects(seg, currentLevel, totalDistance);
    }
  }

  _spawnSegmentObjects(segment, currentLevel, totalDistance) {
    const baseZ = segment.mesh.position.z - 10; // middle of segment in world coords

    // Trees on sides (2-3 per segment)
    const numTrees = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < numTrees; i++) {
      const tree = this.treePool.acquire();
      const side = Math.random() > 0.5 ? 1 : -1;
      const x = side * (TREE_X_RANGE[0] + Math.random() * (TREE_X_RANGE[1] - TREE_X_RANGE[0]));
      const z = baseZ - Math.random() * 18;
      tree.position.set(x, 0, z);
      tree.visible = true;
      this.scene.add(tree);
      this.activeObjects.push({
        mesh: tree,
        type: 'tree',
        pool: this.treePool,
        collected: false
      });
    }

    // 5. Magnet Power-up (Rare spawn)
    if (Math.random() < 0.05 && totalDistance > 50) {
      const magnet = this.magnetPool.acquire();
      const lane = LANE_POSITIONS[Math.floor(Math.random() * 3)];
      const z = baseZ - Math.random() * 20;
      magnet.position.set(lane, 1.0, z);
      magnet.visible = true;
      this.scene.add(magnet);
      this.activeObjects.push({ mesh: magnet, type: 'magnet', pool: this.magnetPool, collected: false });
    }

    // 2. Coin Trail Pattern System
    const spawnCoins = Math.random() < 0.8;
    if (spawnCoins) {
      this._spawnCoinPattern(baseZ);
    }

    // 6. Obstacle Pattern System
    if (Math.random() < 0.4 && totalDistance > 20) {
      this._spawnObstaclePattern(baseZ);
    }

    // Word cards (periodic - every ~4 segments after some distance)
    if (totalDistance > 30 && Math.random() < 0.25 && currentLevel) {
      this._spawnWordCards(baseZ, currentLevel);
    }
  }

  _spawnWordCards(baseZ, level) {
    if (!level) return;

    const words = [
      { text: level.correct, isCorrect: true },
    ];

    // Level-based variation
    const levelNum = level.level || 1;
    let wrongCount;
    if (levelNum === 1) wrongCount = 1;
    else if (levelNum === 2) wrongCount = 2;
    else wrongCount = 2 + Math.floor(Math.random() * 2);

    if (level.wrongWords && level.wrongWords.length > 0) {
      const shuffledWrong = [...level.wrongWords].sort(() => Math.random() - 0.5);
      for (let i = 0; i < Math.min(wrongCount, shuffledWrong.length); i++) {
        words.push({ text: shuffledWrong[i], isCorrect: false });
      }
    }

    words.sort(() => Math.random() - 0.5);

    const usedLanes = [...LANE_POSITIONS].sort(() => Math.random() - 0.5);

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

    let startZ = baseZ - 8;
    const MIN_Z_DISTANCE = 4;
    const now = Date.now();

    for (let i = 0; i < words.length; i++) {
      const word = words[i];
      let lane;
      let zOffset;
      let timeDelay;

      if (patternType === 'single') {
        lane = usedLanes[0];
        zOffset = i * 20;
        timeDelay = i * 300;
      } else if (patternType === 'stagger') {
        lane = usedLanes[i % 3];
        zOffset = i * 10;
        timeDelay = i * 200;
      } else if (patternType === 'zigzag') {
        lane = LANE_POSITIONS[(i % 3) === 0 ? 0 : ((i % 3) === 1 ? 2 : 1)];
        zOffset = i * 8;
        timeDelay = i * 150;
      } else if (patternType === 'scattered') {
        lane = LANE_POSITIONS[Math.floor(Math.random() * 3)];
        zOffset = i * Math.random() * 8 + 4;
        timeDelay = Math.random() * 400;
      } else if (patternType === 'delayed_triple') {
        lane = LANE_POSITIONS[i % 3];
        zOffset = i * 5;
        timeDelay = i * 150;
      } else {
        // straight
        lane = LANE_POSITIONS[1];
        zOffset = i * 12;
        timeDelay = i * 250;
      }

      let finalZ = startZ - zOffset;

      // MINIMUM DISTANCE RULE (CRITICAL)
      // Check lastSpawnZ to prevent objects from clustering on Z
      if (Math.abs(finalZ - this.lastSpawnZ) < MIN_Z_DISTANCE) {
        finalZ = this.lastSpawnZ - MIN_Z_DISTANCE - Math.random() * 2;
      }
      this.lastSpawnZ = finalZ;

      this.spawnQueue.push({
        word: word,
        lane: lane,
        z: finalZ,
        spawnTime: now + timeDelay
      });
    }
  }

  _executeSpawnJob(job) {
    const sprite = assetLoader.createWordCardSprite(job.word.text, job.word.isCorrect);
    sprite.position.set(job.lane, 1.2, job.z);
    sprite.visible = true;
    this.scene.add(sprite);

    const type = job.word.isCorrect ? 'word_card_correct' : 'word_card_wrong';
    this.activeObjects.push({
      mesh: sprite,
      type,
      wordText: job.word.text, // Store for verification
      pool: null,
      collected: false,
      isWordCard: true
    });
    this.wordCardObjects.push({
      mesh: sprite,
      type,
      wordText: job.word.text,
      collected: false
    });
  }

  _spawnCoinPattern(baseZ) {
    const r = Math.random();
    const laneIdx = Math.floor(Math.random() * 3);
    const startLane = LANE_POSITIONS[laneIdx];

    // Pattern 1: Straight trail (5 coins)
    if (r < 0.4) {
      for (let i = 0; i < 5; i++) {
        this._addCoin(startLane, 0.7, baseZ - 12 - (i * 3));
      }
    }
    // Pattern 2: Jump arc (3 coins forming an arc)
    else if (r < 0.6) {
      this._addCoin(startLane, 0.7, baseZ - 12);
      this._addCoin(startLane, 2.5, baseZ - 15); // apex
      this._addCoin(startLane, 0.7, baseZ - 18);
    }
    // Pattern 3: Lane zigzag (left -> center -> right)
    else if (r < 0.8) {
      this._addCoin(LANE_POSITIONS[0], 0.7, baseZ - 12);
      this._addCoin(LANE_POSITIONS[1], 0.7, baseZ - 15);
      this._addCoin(LANE_POSITIONS[2], 0.7, baseZ - 18);
    }
    // Pattern 4: Curve trail (2 adjacent lanes)
    else {
      const adjacentLane = laneIdx === 0 ? LANE_POSITIONS[1] : (laneIdx === 2 ? LANE_POSITIONS[1] : LANE_POSITIONS[0]);
      this._addCoin(startLane, 0.7, baseZ - 12);
      this._addCoin(startLane, 0.7, baseZ - 14);
      this._addCoin(adjacentLane, 0.7, baseZ - 16);
      this._addCoin(adjacentLane, 0.7, baseZ - 18);
    }
  }

  _addCoin(x, y, z) {
    const coin = this.coinPool.acquire();
    coin.position.set(x, y, z);
    coin.visible = true;
    this.scene.add(coin);
    this.activeObjects.push({ mesh: coin, type: 'coin', pool: this.coinPool, collected: false });
  }

  _spawnObstaclePattern(baseZ) {
    const r = Math.random();
    const startZ = baseZ - 8 - Math.random() * 4;

    // Pattern A: Center only
    if (r < 0.3) {
      this._addObstacle(LANE_POSITIONS[1], startZ);
    }
    // Pattern B: Left + Right (requires running center)
    else if (r < 0.6) {
      this._addObstacle(LANE_POSITIONS[0], startZ);
      this._addObstacle(LANE_POSITIONS[2], startZ);
    }
    // Pattern C: Staggered (Left -> Center sequence)
    else if (r < 0.85) {
      const side = Math.random() > 0.5 ? 0 : 2;
      this._addObstacle(LANE_POSITIONS[side], startZ);
      this._addObstacle(LANE_POSITIONS[1], startZ - 8);
    }
    // Pattern D: Center -> Jump Gap
    else {
      this._addObstacle(LANE_POSITIONS[1], startZ);
      // coins in jump arc to guide player over next obstacle
      this._addCoin(LANE_POSITIONS[1], 1.5, startZ - 5);
      this._addCoin(LANE_POSITIONS[1], 3.0, startZ - 7);
      this._addObstacle(LANE_POSITIONS[1], startZ - 7); // the obstacle to jump
      this._addCoin(LANE_POSITIONS[1], 1.5, startZ - 9);
    }
  }

  _addObstacle(x, z) {
    const obs = this.obstaclePool.acquire();
    obs.position.set(x, 0.6, z);
    obs.visible = true;
    this.scene.add(obs);
    this.activeObjects.push({ mesh: obs, type: 'obstacle', pool: this.obstaclePool, collected: false });
  }

  update(moveAmount, magnetTarget = null) {
    // Process spawn queue 
    const now = Date.now();
    for (let i = this.spawnQueue.length - 1; i >= 0; i--) {
      const job = this.spawnQueue[i];
      // Keep unspawned jobs anchored to the moving world
      job.z += moveAmount;

      if (now >= job.spawnTime) {
        this._executeSpawnJob(job);
        this.spawnQueue.splice(i, 1);
      }
    }

    // Move all active objects toward player
    const toRemove = [];

    for (let i = this.activeObjects.length - 1; i >= 0; i--) {
      const obj = this.activeObjects[i];
      if (obj.collected) {
        toRemove.push(i);
        continue;
      }

      obj.mesh.position.z += moveAmount;

      // Coin rotation animation and Magnet logic
      if (obj.type === 'coin') {
        obj.mesh.rotation.y += 0.05;

        // 5. Coin Magnet attraction
        if (magnetTarget) {
          const dist = obj.mesh.position.distanceTo(magnetTarget);
          if (dist < 20) {
            const tempTarget = magnetTarget.clone();
            tempTarget.y += 1; // aim for center of player body
            obj.mesh.position.lerp(tempTarget, 0.15);
          }
        }
      }

      // Despawn check
      if (obj.mesh.position.z > DESPAWN_Z) {
        this._despawnObject(obj);
        toRemove.push(i);
      }
    }

    // Remove despawned from active list
    // toRemove contains indices in descending order (from i = length-1 loop)
    // Splicing from highest index to lowest is safe.
    for (let i = 0; i < toRemove.length; i++) {
      this.activeObjects.splice(toRemove[i], 1);
    }

    // Fix 6: Debug Verification
    if (this.activeObjects.length > 50) {
      console.warn("Unexpected active object count: " + this.activeObjects.length);
    }
  }

  _despawnObject(obj) {
    this.scene.remove(obj.mesh);
    obj.mesh.visible = false;
    
    if (obj.pool) {
      obj.pool.release(obj.mesh);
    }
    
    if (obj.isWordCard) {
      // Remove from word card animation list
      const wIdx = this.wordCardObjects.findIndex(w => w.mesh === obj.mesh);
      if (wIdx !== -1) this.wordCardObjects.splice(wIdx, 1);
      
      // Dispose sprite resources
      if (obj.mesh.material) {
        if (obj.mesh.material.map) obj.mesh.material.map.dispose();
        obj.mesh.material.dispose();
      }
    }
  }

  // Fix 2: Collection cleanup — coin/correct
  collectObject(obj) {
    obj.collected = true;
    obj.active = false;
    this.scene.remove(obj.mesh);
    obj.mesh.visible = false;
    if (obj.pool) {
      obj.pool.release(obj.mesh);
    }

    // Fix 5: Remove from activeObjects
    const idx = this.activeObjects.findIndex(item => item.mesh === obj.mesh || (item.mesh.uuid && item.mesh.uuid === obj.mesh.uuid));
    if (idx !== -1) {
      this.activeObjects.splice(idx, 1);
    }
  }

  getActiveObjects() {
    return this.activeObjects.filter(o => !o.collected);
  }

  /**
   * Fix 1: Collision cleanup — obstacle/wrong card
   * Immediately deactivate and pool an object on collision.
   */
  collectAndRemove(obj) {
    obj.collected = true;
    obj.active = false;
    this.scene.remove(obj.mesh);
    obj.mesh.visible = false;
    if (obj.pool) {
      obj.pool.release(obj.mesh);
    }

    // Fix 5: Remove from activeObjects
    const activeIdx = this.activeObjects.findIndex(item => item.mesh === obj.mesh || (item.mesh.uuid && item.mesh.uuid === obj.mesh.uuid));
    if (activeIdx !== -1) {
      this.activeObjects.splice(activeIdx, 1);
    }

    if (obj.isWordCard) {
      const idx = this.wordCardObjects.findIndex(w => w.mesh === obj.mesh);
      if (idx !== -1) this.wordCardObjects.splice(idx, 1);
      if (obj.mesh.material && obj.mesh.material.map) {
        obj.mesh.material.map.dispose();
      }
      if (obj.mesh.material) {
        obj.mesh.material.dispose();
      }
    }
  }
}
