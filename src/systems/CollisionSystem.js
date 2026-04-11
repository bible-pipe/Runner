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
      if (obj.collected || obj.type === 'tree' || obj.noCollision) continue;

      // Use World Position since some objects might be nested (though now they are in scene)
      if (!this._objPos) this._objPos = new THREE.Vector3();
      obj.mesh.getWorldPosition(this._objPos);

      // Precise 3D check instead of naive Z check (since the track curves now)
      const playerPos = player.getPosition().clone();
      playerPos.y += 0.9; // Shift from feet to center for better distance matching
      
      const checkPos = this._objPos.clone();
      // If the object is a buried obstacle, treat its collision center as slightly higher 
      // (effectively 0.5m above its mesh position)
      if (obj.type === 'obstacle') {
        checkPos.y += 0.5; 
      }
      const dist = playerPos.distanceTo(checkPos);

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
        // --- DEBUG LOG ---
        console.warn(`[Collision] Hit ${obj.type} at distance ${dist.toFixed(2)}m (Threshold: ${threshold}m)`);
        console.warn(`Object Pos: X:${this._objPos.x.toFixed(1)}, Y:${this._objPos.y.toFixed(1)}, Z:${this._objPos.z.toFixed(1)}`);
        console.warn(`Player Pos: X:${playerPos.x.toFixed(1)}, Y:${playerPos.y.toFixed(1)}, Z:${playerPos.z.toFixed(1)}`);
        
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
