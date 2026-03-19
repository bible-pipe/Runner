import * as THREE from 'three';
import { ObjectPool } from './ObjectPool.js';
import { assetLoader } from '../core/AssetLoader.js';

const SEGMENT_LENGTH = 20;
const NUM_VISIBLE_SEGMENTS = 8;
const CURVE_ANGLE = 0.06; // radians — gentle curve per segment
const SEGMENT_TYPES = ['straight', 'left_curve', 'right_curve'];

export class TrackGenerator {
  constructor(scene) {
    this.scene = scene;
    this.segmentPool = new ObjectPool(() => assetLoader.createTrackSegmentMesh(), 12);
    this.activeSegments = [];
    this.nextZ = 0;
    this._segmentId = 0;
    this._currentRotY = 0;   // cumulative Y rotation for track curves
    this._currentOffsetX = 0; // cumulative X offset from curves
  }

  reset(scene) {
    for (const seg of this.activeSegments) {
      this.scene.remove(seg.mesh);
      this.segmentPool.release(seg.mesh);
    }
    this.activeSegments = [];
    this.nextZ = 0;
    this._segmentId = 0;
    this._currentRotY = 0;
    this._currentOffsetX = 0;
  }

  generateInitial() {
    for (let i = 0; i < NUM_VISIBLE_SEGMENTS; i++) {
      this._spawnSegment();
    }
  }

  _pickSegmentType() {
    // First few segments are always straight
    if (this._segmentId < 3) return 'straight';
    const r = Math.random();
    if (r < 0.55) return 'straight';
    if (r < 0.775) return 'left_curve';
    return 'right_curve';
  }

  _spawnSegment() {
    const mesh = this.segmentPool.acquire();
    const segType = this._pickSegmentType();

    // Apply curve rotation
    let rotY = 0;
    if (segType === 'left_curve') {
      rotY = -CURVE_ANGLE;
    } else if (segType === 'right_curve') {
      rotY = CURVE_ANGLE;
    }
    this._currentRotY += rotY;

    // Compute offset from curves (shift X based on cumulative rotation)
    const xOffset = this._currentOffsetX + Math.sin(this._currentRotY) * SEGMENT_LENGTH * 0.1;
    this._currentOffsetX = xOffset;

    const z = this.nextZ - SEGMENT_LENGTH / 2;
    mesh.position.set(xOffset, 0, -z);
    // Track rotates on Y, but the plane is already rotated on X
    mesh.rotation.set(-Math.PI / 2, this._currentRotY, 0);
    mesh.visible = true;
    this.scene.add(mesh);

    const segment = {
      id: this._segmentId++,
      mesh,
      type: segType,
      zStart: this.nextZ,
      zEnd: this.nextZ + SEGMENT_LENGTH,
      spawned: false
    };

    this.activeSegments.push(segment);
    this.nextZ += SEGMENT_LENGTH;

    return segment;
  }

  update(moveAmount, distanceTraveled) {
    const newSegments = [];

    // Move all segments toward player
    for (const seg of this.activeSegments) {
      seg.mesh.position.z += moveAmount;
    }

    // Remove segments that passed behind the player
    while (this.activeSegments.length > 0) {
      const first = this.activeSegments[0];
      if (first.mesh.position.z > SEGMENT_LENGTH) {
        this.scene.remove(first.mesh);
        first.mesh.visible = false;
        this.segmentPool.release(first.mesh);
        this.activeSegments.shift();
      } else {
        break;
      }
    }

    // Spawn new segments ahead
    while (this.activeSegments.length < NUM_VISIBLE_SEGMENTS) {
      const seg = this._spawnSegment();
      seg.mesh.position.z = -(seg.zStart - distanceTraveled) - SEGMENT_LENGTH / 2;
      newSegments.push(seg);
    }

    return newSegments;
  }

  getActiveSegments() {
    return this.activeSegments;
  }
}
