import * as THREE from 'three';

const TEXTURE_TILE_SCALE = 4; // meters per texture repeat

export class TrackGenerator {
  constructor(scene) {
    this.scene = scene;
    this.pathPoints = [];
    this.curve = null;
    this.roadMesh = null;
    this.nextSegmentTrigger = 0;
    
    // Curve parameters
    this.segmentLength = 80;
    this.curveRadius = 200; // Increased from 120 for smoother turns
    this.stepsPerSegment = 12;
    this.roadColor = 0x8b5a2b; // Dirt/Earth brown
    this.borderColor = 0x5d4037; // Darker earth curb
    
    // Organic path parameters
    this.currentHeading = 0; // Cumulative angle from Z-axis
    this.currentSlope = 0; // Vertical wandering
    this.maxHeading = Math.PI / 4; // 45 degree limit

    // Load textures once and reuse
    const loader = new THREE.TextureLoader();
    const makeRepeating = (tex) => {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      return tex;
    };
    this._diffuseTex  = makeRepeating(loader.load('/assets/textures/gravel_road/gravel_road_diff_1k.jpg'));
    this._normalTex   = makeRepeating(loader.load('/assets/textures/gravel_road/gravel_road_nor_gl_1k.jpg'));
    this._armTex      = makeRepeating(loader.load('/assets/textures/gravel_road/gravel_road_arm_1k.jpg'));

    // Precompute a stable material
    this.roadMaterial = new THREE.MeshStandardMaterial({
      map:          this._diffuseTex,
      normalMap:    this._normalTex,
      aoMap:        this._armTex,
      roughnessMap: this._armTex,
      roughness:    1.0,
      metalness:    0.0,
      side: THREE.DoubleSide
    });

    // Create Grass Texture for terrain ribbon
    const canvas = document.createElement('canvas');
    canvas.width = 128; canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#6ab04c'; ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 20; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#badc58' : '#4a8a3c';
        ctx.beginPath();
        ctx.arc(Math.random()*128, Math.random()*128, 2+Math.random()*4, 0, Math.PI*2);
        ctx.fill();
    }
    const grassTex = new THREE.CanvasTexture(canvas);
    grassTex.wrapS = THREE.RepeatWrapping;
    grassTex.wrapT = THREE.RepeatWrapping;
    grassTex.colorSpace = THREE.SRGBColorSpace;

    this.grassMaterial = new THREE.MeshStandardMaterial({
      map: grassTex,
      roughness: 0.9,
      metalness: 0.0,
      side: THREE.DoubleSide
    });
  }

  reset() {
    this.currentHeading = 0;
    this.currentSlope = 0;
    if (this.roadMesh) {
      this.roadMesh.geometry.dispose();
      this.scene.remove(this.roadMesh);
      this.roadMesh = null;
    }
    this.pathPoints = [];
    this.nextSegmentTrigger = 60;
    this.totalDroppedDistance = -10; // First point is Z=10, player starts at Z=0
  }

  generateInitial() {
    this.pathPoints = [];
    // Start slightly behind the player zero
    this.pathPoints.push(new THREE.Vector3(0, 0, 10));
    for (let i = 0; i < 10; i++) {
        // Initial straight section is crucial for fair start
        this.pathPoints.push(new THREE.Vector3(0, 0, -i * 10));
    }
    
    // Add a few more segments ahead
    for (let i = 0; i < 3; i++) {
        this._addNextSegment('straight');
    }
    this._rebuildRoadMesh();
  }

  _addNextSegment(forcedType = null) {
    const lastPoint = this.pathPoints[this.pathPoints.length - 1];
    let currentPoint = lastPoint.clone();
    
    // Base direction is still forward-ish
    const baseDir = new THREE.Vector3(0, 0, -1);
    let segmentWander = (10 + Math.random() * 15) * (Math.PI / 180);
    if (Math.random() > 0.5) segmentWander *= -1;

    const stepDist = this.segmentLength / this.stepsPerSegment;

    for (let i = 1; i <= this.stepsPerSegment; i++) {
        // Incrementally nudge the heading
        this.currentHeading += (segmentWander / this.stepsPerSegment) + (Math.random() - 0.5) * 0.02;
        
        // Clamp total heading to 45 degrees
        this.currentHeading = Math.max(-this.maxHeading, Math.min(this.maxHeading, this.currentHeading));

        // Lateral and Vertical Noise
        const latNoise = (Math.random() - 0.5) * 0.5; // ±0.25 lateral noise
        const vertNoise = (Math.random() - 0.5) * 0.2; // ±0.1 vertical noise
        
        // Spring-Damper System for Track Elevation:
        // Ensures the track elegantly rolls up and down but ALWAYS stays above the ground (Y=0).
        const targetY = 2.5; // Average height of the rolling hills
        const currentY = currentPoint.y;
        
        // 1. Add random walk to slope
        this.currentSlope += (Math.random() - 0.5) * 0.005;
        // 2. Add restoring force based on how far we are from targetY (Spring)
        this.currentSlope -= (currentY - targetY) * 0.002;
        // 3. Damping to prevent infinite oscillation
        this.currentSlope *= 0.95; 
        
        // Clamp slope roughly
        this.currentSlope = Math.max(-0.06, Math.min(0.06, this.currentSlope));

        // Calculate direction vector from currentHeading
        const currentDir = new THREE.Vector3(
            Math.sin(this.currentHeading),
            this.currentSlope,
            -Math.cos(this.currentHeading)
        ).normalize();

        // Advance the base point iteratively
        currentPoint.add(currentDir.clone().multiplyScalar(stepDist));
        
        const newPoint = currentPoint.clone();
        
        // Add subtle lateral jitter
        const up = new THREE.Vector3(0, 1, 0);
        const right = new THREE.Vector3().crossVectors(currentDir, up).normalize();
        newPoint.add(right.multiplyScalar(latNoise));
        // vertNoise is clamped tightly to avoid cumulative Y drift
        newPoint.y += vertNoise * 0.3;

        this.pathPoints.push(newPoint);
    }

    // Keep length manageable to avoid massive geometries
    if (this.pathPoints.length > 200) {
        // Build a temporary spline of the points being dropped to get EXACT arc-length
        const droppedSegment = new THREE.CatmullRomCurve3(this.pathPoints.slice(0, 31));
        droppedSegment.curveType = 'centripetal';
        droppedSegment.updateArcLengths();
        const droppedLen = droppedSegment.getLength();
        this.totalDroppedDistance += droppedLen;
        this.pathPoints.splice(0, 30);
    }
  }

  _rebuildRoadMesh() {
    this.curve = new THREE.CatmullRomCurve3(this.pathPoints);
    this.curve.curveType = 'centripetal'; 
    this.curve.arcLengthDivisions = 500; // More divisions for smoother distance mapping
    this.curve.updateArcLengths();

    const numSamples = this.pathPoints.length * 2;
    const points = this.curve.getSpacedPoints(numSamples); 
    const totalArcLength = this.curve.getLength();
    
    const positions = [];
    const uvs = [];
    
    // Multi-material index arrays
    const roadIndices = [];
    const grassIndices = [];

    // Profile definition (x: distance from center, y: relative height)
    // Indexes: 0=LeftEdge, 1=LeftShoulder, 2=LeftRoad, 3=RightRoad, 4=RightShoulder, 5=RightEdge
    const profile = [
      { x: -25, y: 4.5, v: 0.0 },   // L_Outer (High hill)
      { x: -4, y: -0.2, v: 4.0 },   // L_Shoulder (Dip)
      { x: -3, y: 0.02, v: 0.0 },   // L_Road (Track level) - Road V starts here
      { x:  3, y: 0.02, v: 1.0 },   // R_Road (Track level)
      { x:  4, y: -0.2, v: 0.0 },   // R_Shoulder (Dip) - Grass V starts here
      { x:  25, y: 4.5, v: 4.0 }    // R_Outer (High hill)
    ];

    for (let i = 0; i < points.length; i++) {
        const p = points[i];
        
        let tangent;
        if (i < points.length - 1) {
            tangent = new THREE.Vector3().subVectors(points[i+1], p).normalize();
        } else {
            tangent = new THREE.Vector3().subVectors(p, points[i-1]).normalize();
        }
        if (tangent.lengthSq() < 0.001) tangent = new THREE.Vector3(0,0,-1);

        const up = new THREE.Vector3(0, 1, 0);
        const perp = new THREE.Vector3().crossVectors(tangent, up).normalize();

        const u = ((i / (points.length - 1)) * totalArcLength) / TEXTURE_TILE_SCALE;

        for (let j = 0; j < profile.length; j++) {
            const finalPos = p.clone().add(perp.clone().multiplyScalar(profile[j].x));
            finalPos.y += profile[j].y;
            positions.push(finalPos.x, finalPos.y, finalPos.z);
            uvs.push(u, profile[j].v);
        }

        // Build faces if not the last row
        if (i < points.length - 1) {
            const row0 = i * profile.length;
            const row1 = (i + 1) * profile.length;
            
            for (let j = 0; j < profile.length - 1; j++) {
                const a = row0 + j;
                const b = row0 + j + 1;
                const c = row1 + j;
                const d = row1 + j + 1;
                
                // j=2 is the road segment
                if (j === 2) {
                    roadIndices.push(a, c, b, b, c, d);
                } else {
                    grassIndices.push(a, c, b, b, c, d);
                }
            }
        }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv',       new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setAttribute('uv2',      new THREE.Float32BufferAttribute(uvs, 2));
    
    const allIndices = roadIndices.concat(grassIndices);
    geometry.setIndex(allIndices);
    
    // Add groups: start, count, materialIndex
    geometry.addGroup(0, roadIndices.length, 0); // Material 0: Road
    geometry.addGroup(roadIndices.length, grassIndices.length, 1); // Material 1: Grass
    
    geometry.computeVertexNormals();

    if (this.roadMesh) {
      this.roadMesh.geometry.dispose();
      this.scene.remove(this.roadMesh);
    }

    // Pass array of materials
    this.roadMesh = new THREE.Mesh(geometry, [this.roadMaterial, this.grassMaterial]);
    this.roadMesh.receiveShadow = true;
    this.scene.add(this.roadMesh);
  }

  update(distanceTraveled) {
    if (distanceTraveled > this.nextSegmentTrigger) {
      this._addNextSegment();
      this._rebuildRoadMesh();
      this.nextSegmentTrigger += this.segmentLength;
      return true;
    }
    return false;
  }

  getCurvePointAtWorldDistance(distance) {
    if (!this.curve || this.pathPoints.length < 2) {
      return { 
        position: new THREE.Vector3(0, 0, -distance), 
        tangent: new THREE.Vector3(0, 0, -1) 
      };
    }

    // totalDroppedDistance now uses exact spline arc-length (set in _addNextSegment),
    // and this.curve.getLength() returns the exact spline arc-length of the remaining curve.
    // So the mapping is consistent: both use CatmullRom arc-lengths.
    const totalLength = this.curve.getLength();
    
    // localDist = how far along the CURRENT (remaining) curve the requested distance maps to
    let localDist = distance - this.totalDroppedDistance;
    let u = localDist / totalLength;
    u = Math.max(0, Math.min(1, u));

    let position = this.curve.getPointAt(u);
    let tangent = this.curve.getTangentAt(u);

    return { position, tangent };
  }
}

