import * as THREE from 'three';

const COLLISION_DISTANCE = 1.2;

export class CollisionSystem {
  constructor() {
    this._tempBox = new THREE.Box3();
    this._tempSphere = new THREE.Sphere();
  }

  check(player, activeObjects) {
    const collisions = [];
    const playerCollider = player.getCollider();

    for (const obj of activeObjects) {
      if (obj.collected || obj.type === 'tree') continue;

      const objPos = obj.mesh.position;
      const playerPos = player.getPosition();

      // Simple distance check first (optimization)
      const dz = Math.abs(objPos.z - playerPos.z);
      if (dz > 5) continue; // Increased from 2 for high-speed reliability

      const dx = Math.abs(objPos.x - playerPos.x);
      if (dx > 1.5) continue;

      // More precise check
      const dist = playerPos.distanceTo(objPos);

      let threshold;
      switch (obj.type) {
        case 'coin':
          threshold = 1.0;
          break;
        case 'word_card_correct':
        case 'word_card_wrong':
          threshold = 1.5; // Increased from 1.2 for better sprite-width coverage
          // Check if player is jumping over the card
          if (player.isJumping && playerPos.y > 1.5) continue;
          break;
        case 'obstacle':
          threshold = 0.9;
          // Check if player is jumping over obstacle
          if (player.isJumping && playerPos.y > 1.5) continue;
          // Check if player is sliding under obstacle (if obstacle is tall)
          if (player.isSliding && playerPos.y < 0.3) continue;
          break;
        default:
          threshold = 1.0;
      }

      if (dist < threshold) {
        collisions.push({
          type: obj.type,
          object: obj
        });
        obj.collected = true;
      }
    }

    return collisions;
  }
}
