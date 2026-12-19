import * as THREE from 'three';
import openUrl from './assets/sounds/minecraft-sound-effects-chest-sound-effect.mp3';
import closeUrl from './assets/sounds/Chest_close1.ogg';

export function setupChest(model, camera, canvas, tour) {
  const dialog = document.querySelector('#chest');
  const opening = new Audio(openUrl);
  const closing = new Audio(closeUrl);
  function playSound(sound, previous) {
    previous.pause();
    sound.currentTime = 0;
    sound.volume = 0.45;
    sound.play().catch(error => {
      if (error.name !== 'AbortError') console.warn('Chest audio unavailable', error);
    });
  }
  dialog.addEventListener('close', () => playSound(closing, opening));
  const items = [...dialog.querySelectorAll('.items button')];
  const grid = dialog.querySelector('.items');
  while (grid.childElementCount < 27) {
    const slot = document.createElement('span');
    slot.setAttribute('aria-hidden', 'true');
    grid.append(slot);
  }
  const stories = dialog.querySelectorAll('section');
  function select(index) {
    items.forEach((button, i) => {
      button.setAttribute('aria-pressed', i === index);
      stories[i].hidden = i !== index;
    });
  }
  items.forEach((button, i) => button.onclick = () => select(i));
  enableRearranging(dialog, grid);
  dialog.querySelector('#close-chest').onclick = () => dialog.close();

  const chests = [];
  model.traverse(mesh => {
    if (mesh.isMesh && mesh.material.name.includes('chest-normal')) chests.push(mesh);
  });
  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const available = () => tour.current === 'room' && !tour.moving && !dialog.open;
  function hit(event) {
    if (!available()) return false;
    pointer.set(event.clientX / innerWidth * 2 - 1, 1 - event.clientY / innerHeight * 2);
    ray.setFromCamera(pointer, camera);
    return ray.intersectObjects(chests, false).length > 0;
  }
  function highlight(on) {
    canvas.classList.toggle('chest-hover', on);
    for (const mesh of chests) mesh.material.emissive.setHex(on ? 0x80501b : 0);
  }
  function open() {
    highlight(false);
    select(0);
    dialog.showModal();
    playSound(opening, closing);
  }
  canvas.addEventListener('pointermove', event => {
    if (available()) highlight(hit(event));
  });
  canvas.addEventListener('pointerleave', () => highlight(false));
  canvas.addEventListener('click', event => { if (hit(event)) open(); });
  window.addEventListener('keydown', () => highlight(false));
  document.querySelector('#location').addEventListener('click', event => {
    if (available() && event.target.id === 'open-chest') open();
  });
}

// Move the buttons themselves so their story handlers follow them to new slots.
function enableRearranging(dialog, grid) {
  let drag;
  function slotAt(event) {
    return document.elementFromPoint(event.clientX, event.clientY)?.closest('.items > *');
  }
  function clear() {
    if (!drag) return;
    drag.icon?.remove();
    drag.target?.classList.remove('drop-target');
    drag.button.classList.remove('picked');
    grid.classList.remove('dragging');
    drag = null;
  }

  grid.addEventListener('pointerdown', event => {
    const button = event.target.closest('button');
    if (!button || drag || event.button !== 0 || !event.isPrimary) return;
    button.setPointerCapture(event.pointerId);
    drag = { button, id: event.pointerId, x: event.clientX, y: event.clientY };
  });
  grid.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    if (!drag.icon) {
      if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 6) return;
      const image = drag.button.querySelector('img');
      drag.icon = image.cloneNode();
      drag.icon.className = 'held-item';
      drag.icon.width = drag.icon.height = image.clientWidth;
      dialog.append(drag.icon);
      drag.button.classList.add('picked');
      grid.classList.add('dragging');
    }
    drag.icon.style.left = event.clientX + 'px';
    drag.icon.style.top = event.clientY + 'px';
    drag.target?.classList.remove('drop-target');
    drag.target = slotAt(event);
    drag.target?.classList.add('drop-target');
  });
  grid.addEventListener('pointerup', event => {
    if (drag?.id !== event.pointerId) return;
    const { button, icon } = drag;
    const target = slotAt(event);
    clear();
    if (!icon || !target || target === button) return;
    const marker = document.createComment('slot');
    target.replaceWith(marker);
    button.replaceWith(target);
    marker.replaceWith(button);
  });
  grid.addEventListener('lostpointercapture', event => {
    if (drag?.id === event.pointerId) clear();
  });
  dialog.addEventListener('close', clear);
}
