import * as THREE from 'three';

const profiles = {
  linkedin: { label: 'LinkedIn', color: 0x28cecf, url: 'https://www.linkedin.com/in/carlos-humberto-jhon/' },
  github: { label: 'GitHub', color: 0xffebbf, url: 'https://github.com/ch-26' },
};

export function setupSwords(model, camera, canvas, tour) {
  const swords = Object.keys(profiles).map(name => model.getObjectByName(name)).filter(Boolean);
  const original = new Map(swords.map(mesh => [mesh, mesh.material]));
  const lit = new Map(swords.map(mesh => {
    const material = mesh.material.clone();
    material.emissive.setHex(profiles[mesh.name].color);
    material.emissiveMap = material.map;
    material.emissiveIntensity = 1.4;
    return [mesh, material];
  }));
  const tip = document.createElement('div');
  tip.id = 'sword-tip';
  tip.hidden = true;
  document.body.append(tip);
  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let active, inside = false;

  function point(event) {
    inside = true;
    pointer.set(event.clientX / innerWidth * 2 - 1, 1 - event.clientY / innerHeight * 2);
    tip.style.left = Math.max(6, Math.min(innerWidth - 126, event.clientX + 15)) + 'px';
    tip.style.top = Math.max(6, event.clientY - 54) + 'px';
  }

  // Recheck after parallax moves the camera, even if the pointer stays still.
  function update() {
    let hit;
    if (inside && tour.current === 'socials' && !tour.moving) {
      camera.updateMatrixWorld();
      ray.setFromCamera(pointer, camera);
      hit = ray.intersectObjects(swords, false)[0]?.object;
    }
    if (hit === active) return;
    if (active) active.material = original.get(active);
    active = hit;
    tip.hidden = !hit;
    canvas.classList.toggle('profile-link', Boolean(hit && profiles[hit.name].url));
    if (hit) {
      hit.material = lit.get(hit);
      tip.textContent = profiles[hit.name].label;
      tip.style.color = hit.name === 'linkedin' ? '#63ffff' : '#fff4da';
    }
  }

  function clear() {
    inside = false;
    update();
  }
  canvas.addEventListener('pointermove', point);
  canvas.addEventListener('pointerleave', clear);
  window.addEventListener('blur', clear);
  canvas.addEventListener('click', event => {
    point(event);
    update();
    const url = active && profiles[active.name].url;
    if (url) window.open(url, '_blank', 'noopener,noreferrer');
  });
  return update;
}
