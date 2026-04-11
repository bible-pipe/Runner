export class WordCardSystem {
  constructor(scene, objectSpawner) {
    this.scene = scene;
    this.objectSpawner = objectSpawner;
    this._currentLevel = null;
  }

  reset() {
    this._currentLevel = null;
  }

  onLevelChange(level) {
    this._currentLevel = level;
  }

  onCorrectCollected(obj) {
    // Logic for scores/level advance is handled in Game.js
  }

  onWrongCollected(obj) {
    // Logic for hit reaction is handled in Game.js
  }

  update(dt) {
    // Word card animation (floating effect)
    const objects = this.objectSpawner.getActiveObjects();
    for (const obj of objects) {
      if (obj.type === 'word_card_correct' || obj.type === 'word_card_wrong') {
        if (obj.mesh && obj.mesh.visible) {
          if (obj.baseY === undefined) {
             obj.baseY = obj.mesh.position.y;
          }
          // The floating animation is now relative to the track's height when the card was spawned!
          obj.mesh.position.y = obj.baseY + Math.sin(Date.now() * 0.003 + obj.mesh.id) * 0.15;
        }
      }
    }
  }
}
