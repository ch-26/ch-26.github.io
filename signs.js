import { CSS3DObject, CSS3DRenderer } from 'three/addons/renderers/CSS3DRenderer.js';
import * as THREE from 'three';
import { SIGNS } from './stops.js';

// Place real buttons on the board faces so mouse, touch and keyboard all work.
export function setupSigns(camera, tour, travel) {
  const layer = new CSS3DRenderer();
  layer.domElement.id = 'signs';
  document.body.append(layer.domElement);
  const scene = new THREE.Scene();
  const resize = () => layer.setSize(innerWidth, innerHeight);
  resize();
  window.addEventListener('resize', resize);

  for (const sign of SIGNS) {
    const board = document.createElement('div');
    board.className = 'sign-board';
    for (const line of sign.lines) {
      const button = document.createElement('button');
      button.textContent = line.label;
      button.onclick = () => {
        if (tour.moving || tour.current !== 'home') return;
        if (line.url) window.open(line.url, '_blank', 'noopener,noreferrer');
        else travel(line.goTo);
      };
      board.append(button);
    }
    const text = new CSS3DObject(board);
    text.position.set(...sign.position);
    text.rotation.y = sign.yaw;
    text.scale.setScalar(1 / 400);
    scene.add(text);
  }

  return () => {
    layer.domElement.hidden = tour.moving || tour.current !== 'home';
    if (!layer.domElement.hidden) layer.render(scene, camera);
  };
}
