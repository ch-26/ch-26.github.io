import * as THREE from 'three';
import { SIGNS } from './stops.js';

// Give each board its own material slot. Slot zero keeps the posts and
// unrelated signs unchanged. Use all three corners to exclude adjoining posts.
function groupBoards(mesh) {
  const geometry = mesh.geometry.clone();
  const { index, attributes: { position } } = geometry;
  const boxes = SIGNS.map(sign => new THREE.Box3().setFromCenterAndSize(
    new THREE.Vector3(...sign.position), new THREE.Vector3(1.1, 0.76, 0.55)
  ));
  mesh.updateWorldMatrix(true, false);
  const corners = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const slots = Array.from({ length: SIGNS.length + 1 }, () => []);
  for (let i = 0; i < (index ?? position).count; i += 3) {
    corners.forEach((v, j) => v.fromBufferAttribute(position, index ? index.getX(i + j) : i + j)
      .applyMatrix4(mesh.matrixWorld));
    const slot = 1 + boxes.findIndex(box => corners.every(v => box.containsPoint(v)));
    for (let j = i; j < i + 3; j++) slots[slot].push(index ? index.getX(j) : j);
  }
  if (!slots.slice(1).some(slot => slot.length)) return false;
  geometry.setIndex(slots.flat());
  geometry.clearGroups();
  let start = 0;
  slots.forEach((indices, slot) => {
    if (indices.length) geometry.addGroup(start, indices.length, slot);
    start += indices.length;
  });
  mesh.geometry = geometry;
  mesh.material = [mesh.material, ...SIGNS.map(() => mesh.material.clone())];
  return true;
}

export function setupSigns(model, camera, canvas, tour) {
  const meshes = [];
  model.traverse(child => {
    if (child.isMesh && child.material.name.includes('signs-spruce') && groupBoards(child)) meshes.push(child);
  });
  if (!meshes.length) return;
  const buttons = [...document.querySelectorAll('.sign-label')];
  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let overCanvas = false;
  let active = -1;

  function point(event) {
    overCanvas = event.target === canvas;
    pointer.set(event.clientX / innerWidth * 2 - 1, 1 - event.clientY / innerHeight * 2);
  }

  function hit() {
    if (tour.moving || tour.current !== 'home') return -1;
    if (!overCanvas) return buttons.findIndex(button => button.matches(':hover, :focus-visible'));
    camera.updateMatrixWorld();
    ray.setFromCamera(pointer, camera);
    const face = ray.intersectObjects(meshes, false)[0]?.face;
    return (face?.materialIndex ?? 0) - 1;
  }

  function update() {
    const next = hit();
    if (next === active) return;
    if (active >= 0) {
      for (const mesh of meshes) mesh.material[active + 1].emissive.copy(mesh.material[0].emissive);
      buttons[active].classList.remove('is-lit');
    }
    active = next;
    canvas.classList.toggle('sign-hover', active >= 0);
    if (active >= 0) {
      for (const mesh of meshes) mesh.material[active + 1].emissive.setHex(0x81501e);
      buttons[active].classList.add('is-lit');
    }
  }

  window.addEventListener('pointermove', point);
  canvas.addEventListener('pointerleave', () => { overCanvas = false; });
  canvas.addEventListener('click', event => {
    point(event);
    buttons[hit()]?.click();
  });
  return update;
}
