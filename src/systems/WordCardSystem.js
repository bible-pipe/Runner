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
    // Visual feedback - remove card
    if (obj.mesh) {
      this.scene.remove(obj.mesh);
      obj.mesh.visible = false;
    }
  }

  onWrongCollected(obj) {
    // Visual feedback - remove card
    if (obj.mesh) {
      this.scene.remove(obj.mesh);
      obj.mesh.visible = false;
    }
  }

  update(dt) {
    // Word card animation (floating effect)
    const objects = this.objectSpawner.getActiveObjects();
    for (const obj of objects) {
      if (obj.type === 'word_card_correct' || obj.type === 'word_card_wrong') {
        if (obj.mesh && obj.mesh.visible) {
          obj.mesh.position.y = 1.2 + Math.sin(Date.now() * 0.003 + obj.mesh.id) * 0.15;
        }
      }
    }
  }
}
