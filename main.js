import './fonts.css';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { STOPS, DESTINATIONS } from './stops.js';
import { CameraTour } from './cameraTour.js';
import { setupDebugTools } from './debugTools.js';
import { setupLighting, setupModelLighting } from './lighting.js';
import { loadName3D, applyNamePlacement, animateName, NAME_PLACEMENT } from './name3d.js';
import { setupMonitorScreen } from './monitorScreen.js';
import { createSnow } from './snow.js';
import { setupJukebox } from './jukebox.js';
import { setupChest } from './chest.js';
import { setupResume } from './resume.js';
import { setupSwords } from './swords.js';
import { setupSigns } from './signs.js';

// Open the site with ?debug in the URL to get the free camera + stop tool instead of the tour
const DEBUG = new URLSearchParams(location.search).has('debug');

// ---------- Scene / camera / renderer ----------
const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(90, window.innerWidth / window.innerHeight, 0.05, 500);

// alpha: true lets the monitor's web page show through a see-through spot in the canvas
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
document.body.appendChild(renderer.domElement);

// Second renderer that keeps HTML elements (the name subtitle) glued to 3D positions
const labelRenderer = new CSS2DRenderer();
labelRenderer.setSize(window.innerWidth, window.innerHeight);
labelRenderer.domElement.id = 'labels';
document.body.appendChild(labelRenderer.domElement);

// ---------- Lights, shadows, tone mapping, fog (see lighting.js) ----------
const lighting = setupLighting(scene, renderer);

// ---------- 3D name floating in the sky (see name3d.js) ----------
const name3D = loadName3D(scene);
// Narrow screens can't fit it in view, so they get the HTML title instead (see index.html)
const narrowScreen = window.matchMedia('(max-width: 700px)');
// Also hidden while inside the house (so it's never seen backwards through a window)
let nameWanted = true;
const updateNameVisibility = () => { name3D.visible = nameWanted && !narrowScreen.matches; };
const setNameWanted = (wanted) => { nameWanted = wanted; updateNameVisibility(); };
narrowScreen.addEventListener('change', updateNameVisibility);
updateNameVisibility();

// ---------- Load the house ----------
// new URL(..., import.meta.url) lets Vite find and bundle the file on build.
const houseUrl = new URL('./assets/minecraftHousev6.glb', import.meta.url).href;

new GLTFLoader().load(
  houseUrl,
  (gltf) => {
    const model = gltf.scene;
    model.traverse((child) => {
      if (!child.isMesh) return;
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      for (const mat of materials) {
        // Keep the pixel-art look: no blurry texture filtering
        if (mat.map) {
          mat.map.magFilter = THREE.NearestFilter;
          mat.map.minFilter = THREE.NearestFilter;
          mat.map.generateMipmaps = false;
          mat.map.needsUpdate = true;
        }
        // MCprep exported every block as "BLEND" transparency. Blended materials
        // don't write depth, so walls/floors draw over each other in the wrong
        // order (the see-through mess). Use cut-out transparency instead.
        if (mat.transparent || mat.alphaTest > 0) {
          mat.transparent = false;
          mat.alphaTest = 0.5;
          mat.depthWrite = true;
        }
        // Single-plane blocks (vines, panes, flowers) need both sides drawn
        mat.side = THREE.DoubleSide;
        mat.needsUpdate = true;
      }
    });
    scene.add(model);
    addBedroomPortrait(model);
    if (!DEBUG) setupJukebox(model, camera, renderer.domElement);
    if (!DEBUG) setupChest(model, camera, renderer.domElement, tour);
    if (!DEBUG) setupResume(model, camera, renderer.domElement, tour);
    if (!DEBUG) updateSwords = setupSwords(model, camera, renderer.domElement, tour);
    updateSnow = createSnow(scene, model);
    lighting.lamps = setupModelLighting(model, scene);

    // Real web page (monitor.html) on the monitor screen
    monitorScreen = setupMonitorScreen(model, { camera, canvas: renderer.domElement });
    if (monitorScreen) {
      scene.add(monitorScreen.hole);
      monitorScreen.setPowered(tour?.current === 'monitor' && !tour.moving);
      document.body.prepend(monitorScreen.cssRenderer.domElement); // behind the WebGL canvas
    }
    document.body.classList.add('loaded');
  },
  undefined,
  (err) => console.error('Failed to load the GLB:', err)
);

let monitorScreen = null; // set once the house loads

// Keep the square painting's outer edge and crop the portrait in texture space.
function addBedroomPortrait(model) {
  let painting;
  model.traverse(mesh => {
    if (mesh.material?.name === 'minecraft_painting-match') painting = mesh;
  });
  if (!painting) return;

  const url = new URL('./assets/images/meOnPainting.png', import.meta.url).href;
  new THREE.TextureLoader().load(url, texture => {
    texture.colorSpace = THREE.SRGBColorSpace;
    const { width, height } = texture.image;
    const side = Math.min(width, height);
    texture.repeat.set(side / width, side / height);
    // The face is slightly left of center in the original photo.
    texture.offset.set((width * 0.46 - side / 2) / width, (1 - side / height) / 2);
    const bounds = new THREE.Box3().setFromObject(painting);
    const portrait = new THREE.Mesh(
      new THREE.PlaneGeometry(0.875, 0.875),
      new THREE.MeshBasicMaterial({ map: texture, toneMapped: false })
    );
    bounds.getCenter(portrait.position);
    portrait.position.x -= 0.002;
    portrait.rotation.y = -Math.PI / 2;
    scene.add(portrait);
  });
}
let updateSwords;
let updateSigns;
let updateSnow = null;

// ---------- Mode: debug tool OR guided tour ----------
let controls = null;
let tour = null;

if (DEBUG) {
  camera.position.set(...STOPS.home.position);
  const debugTools = setupDebugTools(camera, renderer, scene);
  controls = debugTools.controls;
  addLightingSliders(debugTools.gui);
  addNameSliders(debugTools.gui);
  controls.target.set(...STOPS.home.target);
  controls.update();
  document.body.classList.add('debug');
} else {
  tour = new CameraTour(camera);
  setupTourUI();
}

// Lighting sliders in the ?debug panel, to fine-tune the look live
function addLightingSliders(gui) {
  const folder = gui.addFolder('Lighting').close();
  folder.add(renderer, 'toneMappingExposure', 0.3, 2.5, 0.05).name('Exposure');
  folder.add(lighting.sun, 'intensity', 0, 6, 0.1).name('Sun');
  folder.add(lighting.hemi, 'intensity', 0, 4, 0.1).name('Sky fill');
  folder.add(scene.fog, 'near', 0, 100, 1).name('Fog start');
  folder.add(scene.fog, 'far', 10, 200, 1).name('Fog end');
  const lamp = { intensity: lighting.preset.lampIntensity, range: lighting.preset.lampRange };
  folder.add(lamp, 'intensity', 0, 15, 0.5).name('Lantern glow')
    .onChange((v) => lighting.lamps?.forEach((l) => (l.intensity = v)));
  folder.add(lamp, 'range', 1, 20, 0.5).name('Lantern range')
    .onChange((v) => lighting.lamps?.forEach((l) => (l.distance = v)));
}

// Name placement sliders in the ?debug panel. "Log" prints the numbers for name3d.js
function addNameSliders(gui) {
  const folder = gui.addFolder('Name').close();
  const p = NAME_PLACEMENT;
  const apply = () => applyNamePlacement(name3D, p);
  folder.add(p.position, '0', -40, 40, 0.1).name('X').onChange(apply);
  folder.add(p.position, '1', 0, 40, 0.1).name('Y').onChange(apply);
  folder.add(p.position, '2', -40, 40, 0.1).name('Z').onChange(apply);
  folder.add(p, 'scale', 0.5, 10, 0.1).name('Size').onChange(apply);
  folder.add(p, 'extraYaw', -90, 90, 1).name('Turn').onChange(apply);
  folder.add({ log: () => console.log('NAME_PLACEMENT =', JSON.stringify(p)) }, 'log').name('Log placement');
}

// ---------- Tour UI ----------
function setupTourUI() {
  const nav = document.querySelector('#nav');
  const navLinks = document.querySelector('#nav-links');
  const locationEl = document.querySelector('#location');

  updateSigns = setupSigns(camera, tour, travel);

  // Inside-the-house nav bar: one button per destination
  for (const dest of DESTINATIONS) {
    const button = document.createElement('button');
    button.textContent = dest.label;
    button.dataset.stop = dest.id;
    button.addEventListener('click', () => travel(dest.id));
    navLinks.appendChild(button);
  }

  document.querySelector('#btn-outside').addEventListener('click', () => travel('home'));
  document.querySelector('#btn-prev').addEventListener('click', () => step(-1));
  document.querySelector('#btn-next').addEventListener('click', () => step(1));

  // Keyboard: arrows = previous/next room, Escape = back outside
  window.addEventListener('keydown', (e) => {
    if (document.querySelector('dialog[open]')) return;
    if (e.key === 'ArrowRight') step(1);
    if (e.key === 'ArrowLeft') step(-1);
    if (e.key === 'Escape') travel('home');
  });

  function step(direction) {
    const index = DESTINATIONS.findIndex((d) => d.id === tour.current);
    const next = index === -1
      ? DESTINATIONS[0]
      : DESTINATIONS[(index + direction + DESTINATIONS.length) % DESTINATIONS.length];
    travel(next.id);
  }

  async function travel(id) {
    if (tour.moving || id === tour.current) return;
    if (id === 'home') setNameWanted(true); // show it again on the way out
    document.body.classList.add('moving');
    document.body.classList.remove('at-home', 'at-monitor', 'at-music');
    monitorScreen?.setPowered(false);
    const arrived = await tour.goTo(id);
    document.body.classList.remove('moving');
    if (arrived) {
      setNameWanted(tour.current === 'home');
      updateUI();
    }
  }

  // On narrow screens the signpost is off-screen, so the nav also shows at home
  narrowScreen.addEventListener('change', () => updateUI());

  function updateUI() {
    const atHome = tour.current === 'home';
    document.body.classList.toggle('at-home', atHome);
    document.body.classList.toggle('at-music', tour.current === 'music');
    // At the monitor, the mouse goes to the web page on the screen (see monitorScreen.js)
    document.body.classList.toggle('at-monitor', tour.current === 'monitor');
    monitorScreen?.setPowered(tour.current === 'monitor');
    nav.hidden = atHome && !narrowScreen.matches;
    const dest = DESTINATIONS.find((d) => d.id === tour.current);
    locationEl.textContent = dest ? dest.label : '';
    if (tour.current === 'lectern') {
      const hint = document.createElement('button');
      hint.textContent = 'Read résumé';
      hint.id = 'read-resume';
      locationEl.replaceChildren(hint);
    }
    if (tour.current === 'room') {
      const hint = document.createElement('button');
      hint.textContent = 'Open the chest';
      hint.id = 'open-chest';
      locationEl.replaceChildren(hint);
    }
    navLinks.querySelectorAll('button').forEach((b) => {
      b.classList.toggle('active', b.dataset.stop === tour.current);
    });
  }

  updateUI();

  // Subtle mouse parallax: the view drifts a couple of degrees toward the mouse
  const maxAngle = THREE.MathUtils.degToRad(2);
  const euler = new THREE.Euler();
  window.addEventListener('pointermove', (e) => {
    if (document.querySelector('dialog[open]')) return;
    const x = (e.clientX / window.innerWidth) * 2 - 1;
    const y = (e.clientY / window.innerHeight) * 2 - 1;
    euler.set(-y * maxAngle, -x * maxAngle, 0, 'YXZ');
    tour.lookOffset.setFromEuler(euler);
  });
}

// ---------- Resize ----------
window.addEventListener('resize', () => {
  applyNamePlacement(name3D);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  labelRenderer.setSize(window.innerWidth, window.innerHeight);
  monitorScreen?.setSize(window.innerWidth, window.innerHeight);
});

// ---------- Loop ----------
renderer.setAnimationLoop((time) => {
  updateSnow?.(time);
  lighting.clouds.position.x = 12 * Math.sin(time * 0.000025);
  animateName(name3D, time);
  if (controls) controls.update();
  if (tour) tour.update();
  updateSwords?.();
  updateSigns?.();
  renderer.render(scene, camera);
  labelRenderer.render(scene, camera);
  monitorScreen?.render(camera);
});
