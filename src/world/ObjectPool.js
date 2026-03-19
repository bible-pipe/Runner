/**
 * Generic Object Pool — pre-allocates objects and recycles them.
 */
export class ObjectPool {
  constructor(factoryFn, initialSize = 10) {
    this.factory = factoryFn;
    this.pool = [];
    this.active = [];

    // Pre-allocate
    for (let i = 0; i < initialSize; i++) {
      const obj = this.factory();
      obj.visible = false;
      this.pool.push(obj);
    }
  }

  acquire() {
    let obj;
    if (this.pool.length > 0) {
      obj = this.pool.pop();
    } else {
      obj = this.factory();
    }
    obj.visible = true;
    this.active.push(obj);
    return obj;
  }

  release(obj) {
    obj.visible = false;
    // Fix 1: Reset object state when returned to pool
    obj.position.set(0, 0, 0);
    obj.rotation.set(0, 0, 0);
    obj.scale.set(1, 1, 1);
    
    // Safety generic wipes
    if (obj.userData) obj.userData = {};

    const idx = this.active.findIndex(item => item === obj || item.uuid === obj.uuid);
    if (idx !== -1) {
      this.active.splice(idx, 1);
    }
    
    // Only push if not already in pool
    if (!this.pool.includes(obj)) {
      this.pool.push(obj);
    }
  }

  releaseAll() {
    for (const obj of [...this.active]) {
      this.release(obj);
    }
  }

  getActive() {
    return this.active;
  }
}
