import * as THREE from 'three';
import './resume.css';

export function setupResume(model, camera, canvas, tour) {
  const book = model.getObjectByName('book');
  const dialog = document.querySelector('#resume');
  const pages = [...dialog.querySelectorAll('section')];
  const previous = dialog.querySelector('#prev-page');
  const next = dialog.querySelector('#next-page');
  let page = 0;
  function showPage(index) {
    page = Math.max(0, Math.min(index, pages.length - 1));
    pages.forEach((section, i) => { section.hidden = i !== page; });
    previous.disabled = page === 0;
    next.disabled = page === pages.length - 1;
    dialog.querySelector('.pages').scrollTop = 0;
  }
  previous.onclick = () => showPage(page - 1);
  next.onclick = () => showPage(page + 1);
  dialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') showPage(page - 1);
    if (event.key === 'ArrowRight') showPage(page + 1);
  });
  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const available = () => tour.current === 'lectern' && !tour.moving && !dialog.open;

  function hitsBook(event) {
    if (!available() || !book) return false;
    pointer.set(event.clientX / innerWidth * 2 - 1, 1 - event.clientY / innerHeight * 2);
    ray.setFromCamera(pointer, camera);
    return ray.intersectObject(book).length > 0;
  }

  const original = book?.material.emissive.clone();
  function highlight(on) {
    canvas.classList.toggle('book-hover', on);
    if (book) book.material.emissive.copy(original).addScalar(on ? 0.18 : 0);
  }
  function open() {
    highlight(false);
    showPage(0);
    dialog.showModal();
    dialog.scrollTop = 0;
  }
  canvas.addEventListener('pointermove', event => {
    if (available()) highlight(hitsBook(event));
  });
  canvas.addEventListener('pointerleave', () => highlight(false));
  window.addEventListener('keydown', () => highlight(false));
  canvas.addEventListener('click', event => {
    if (hitsBook(event)) open();
  });
  document.querySelector('#location').addEventListener('click', event => {
    if (available() && event.target.id === 'read-resume') open();
  });
  document.querySelector('#close-resume').onclick = () => dialog.close();
}
