import * as THREE from 'three';

// The export uses one world unit per block. Record the highest flat surface
// in each column once so flakes don't need raycasts during the tour.
function surfaceHeights(model, origin, width, depth) {
  const heights = new Float32Array(width * depth).fill(origin.y);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  model.traverse((mesh) => {
    if (!mesh.isMesh) return;
    const { index, attributes: { position } } = mesh.geometry;
    const read = (v, i) => v.fromBufferAttribute(position, index ? index.getX(i) : i)
      .applyMatrix4(mesh.matrixWorld).sub(origin);
    for (let i = 0; i < (index ?? position).count; i += 3) {
      read(a, i);
      read(b, i + 1);
      read(c, i + 2);
      if (Math.abs(a.y - b.y) > 0.001 || Math.abs(a.y - c.y) > 0.001) continue;
      const left = Math.floor(Math.min(a.x, b.x, c.x) + 0.001);
      const back = Math.floor(Math.min(a.z, b.z, c.z) + 0.001);
      for (let z = back; z < Math.max(a.z, b.z, c.z) - 0.001; z++) {
        for (let x = left; x < Math.max(a.x, b.x, c.x) - 0.001; x++) {
          const cell = z * width + x;
          heights[cell] = Math.max(heights[cell], origin.y + a.y);
        }
      }
    }
  });
  return heights;
}

export function createSnow(scene, model) {
  const bounds = new THREE.Box3().setFromObject(model);
  const size = bounds.getSize(new THREE.Vector3());
  const width = Math.ceil(size.x), depth = Math.ceil(size.z);
  const heights = surfaceHeights(model, bounds.min, width, depth);
  const top = bounds.max.y + 3;
  const count = 2000;
  const positions = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  positions.setUsage(THREE.DynamicDrawUsage);
  const flakes = Array.from({ length: count }, (_, i) => {
    const cell = Math.floor(Math.random() * heights.length);
    const x = bounds.min.x + cell % width + 0.25 + Math.random() * 0.5;
    const z = bounds.min.z + Math.floor(cell / width) + 0.05 + Math.random() * 0.9;
    const floor = heights[cell];
    positions.setXYZ(i, x, floor + Math.random() * (top - floor), z);
    return { x, floor, speed: 0.8 + Math.random(), phase: Math.random() * Math.PI * 2 };
  });

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', positions);
  geometry.boundingSphere = bounds.expandByScalar(3).getBoundingSphere(new THREE.Sphere());
  const snow = new THREE.Points(geometry, new THREE.PointsMaterial({
    color: 0xd8e7ff, size: 0.065, transparent: true, opacity: 0.85, depthWrite: false,
  }));
  scene.add(snow);

  let previous;
  let elapsed = 0;
  return function updateSnow(time) {
    const dt = Math.min((time - (previous ?? time)) / 1000, 0.1);
    previous = time;
    elapsed += dt;
    flakes.forEach(({ x, floor, speed, phase }, i) => {
      const y = positions.getY(i) - speed * dt;
      positions.setY(i, y < floor ? top : y);
      // Keep the drift within the block whose height we measured.
      positions.setX(i, x + 0.2 * Math.sin(elapsed + phase));
    });
    positions.needsUpdate = true;
  };
}
