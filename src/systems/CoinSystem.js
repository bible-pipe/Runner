export class CoinSystem {
  constructor() {
    // Future: particle effects, sound
  }

  onCollect(obj) {
    // Remove the coin from scene
    if (obj.mesh) {
      obj.mesh.visible = false;
    }
  }
}
