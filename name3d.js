import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { STOPS } from './stops.js';

// Where the 3D name floats: up in the sky, top-right of the home view.
// Tweak live with the "Name" folder in ?debug, then copy the numbers here.
export const NAME_PLACEMENT = {
  position: [6.2, 10.3, 11.4],
  scale: 2.2,
  extraYaw: 0, // degrees; 0 = flat to the home camera's view (no slant)
};

const nameUrl = new URL('./assets/nameInMinecraft.glb', import.meta.url).href;

// Loads the name, stands it upright, styles it like Minecraft title text
// (white letters + dark offset "shadow" copy), and puts the role tag under it.
export function loadName3D(scene, { roleText = 'Computer Science Student' } = {}) {
  const group = new THREE.Group();
  group.name = 'Name3D';
  scene.add(group);

  new GLTFLoader().load(nameUrl, (gltf) => {
    const source = gltf.scene.getObjectByProperty('type', 'Mesh');
    if (!source) return console.error('Name model has no mesh');

    // Blender text exports lying flat; rotate it upright (letters' "up" -> +Y,
    // front face -> +Z) and center it so the group's position is its middle.
    const geometry = source.geometry.clone();
    geometry.rotateX(Math.PI / 2);
    geometry.center();

    // White letters that stay readable at night (slight self-glow, no fog)
    const letters = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
      color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.35, roughness: 1, fog: false,
    }));
    letters.castShadow = false;

    // Dark copy pushed down-right and back = Minecraft's text shadow
    const shadow = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: '#2b2b2b', fog: false }));
    shadow.position.set(0.09, -0.09, -0.06);

    group.add(shadow, letters);

    // Role tag (HTML) pinned just below the name, so it stays aligned on any screen size
    geometry.computeBoundingBox();
    const tag = document.createElement('div');
    tag.className = 'name-tag';
    tag.textContent = roleText;
    const tagLabel = new CSS2DObject(tag);
    tagLabel.position.set(0, geometry.boundingBox.min.y - 0.55, 0);
    group.add(tagLabel);

    applyNamePlacement(group);
  });

  return group;
}

// Position / scale, and turn it so it lies flat to the home camera's view.
// (Turning it toward the camera's *position* made it look slanted, because it
// sits off to the side of the view; matching the camera's rotation avoids that.)
const homeRotation = new THREE.Quaternion().setFromRotationMatrix(
  new THREE.Matrix4().lookAt(
    new THREE.Vector3(...STOPS.home.position),
    new THREE.Vector3(...STOPS.home.target),
    new THREE.Vector3(0, 1, 0)
  )
);
export function applyNamePlacement(group, placement = NAME_PLACEMENT) {
  group.position.set(...placement.position);
  // Keep the same right margin as the 2:1 reference view, allowing for parallax.
  const homeOffset = group.position.clone().sub(new THREE.Vector3(...STOPS.home.position));
  const depth = -homeOffset.applyQuaternion(homeRotation.clone().invert()).z;
  const aspect = Math.min(window.innerWidth / window.innerHeight, 2.4);
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(homeRotation);
  group.position.addScaledVector(right, (aspect - 2) * depth * 0.86);
  group.scale.setScalar(placement.scale);
  group.quaternion.copy(homeRotation);
  group.rotateY(THREE.MathUtils.degToRad(placement.extraYaw));
}

// Gentle floating motion, like a dropped item in Minecraft
export function animateName(group, time) {
  const base = NAME_PLACEMENT.position[1];
  group.position.y = base + Math.sin(time * 0.0012) * 0.25;
}
