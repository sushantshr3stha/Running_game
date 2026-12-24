/**
 * Generic lightweight Object Pool to prevent GC stutter and keep gameplay at 60 FPS.
 * Pooled items are Three.js Object3D instances (or wrappers with `.mesh` and `.active`).
 */
export class ObjectPool {
  constructor(factory, initialSize = 10) {
    this.factory = factory;
    this.items = [];
    for (let i = 0; i < initialSize; i++) {
      const obj = this.factory();
      obj.mesh.visible = false;
      obj.active = false;
      this.items.push(obj);
    }
  }

  acquire(parent) {
    let obj = this.items.find((item) => !item.active);
    if (!obj) {
      obj = this.factory();
      this.items.push(obj);
      if (parent) parent.add(obj.mesh);
    }
    obj.active = true;
    obj.mesh.visible = true;
    return obj;
  }

  release(obj) {
    obj.active = false;
    obj.mesh.visible = false;
  }

  releaseAll() {
    for (const obj of this.items) {
      obj.active = false;
      obj.mesh.visible = false;
    }
  }

  forEachActive(callback) {
    for (let i = 0; i < this.items.length; i++) {
      const item = this.items[i];
      if (item.active) {
        callback(item, i);
      }
    }
  }

  mountAll(parent) {
    for (const obj of this.items) {
      parent.add(obj.mesh);
    }
  }
}
