// Camera stop tool: free orbit + a panel to tune FOV and save camera spots.
// Only loaded when the site is opened with ?debug in the URL (e.g. localhost:5173/?debug).
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import GUI from 'three/addons/libs/lil-gui.module.min.js';

export function setupDebugTools(camera, renderer, scene) {
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.zoomToCursor = true; // scroll zooms toward the mouse -> easier to get inside rooms
  window.debug = { camera, controls, scene };

  const round = (n) => Math.round(n * 100) / 100;
  const loadStops = () => {
    try { return JSON.parse(localStorage.getItem('cameraStops')) || {}; } catch { return {}; }
  };
  const stops = loadStops();
  const persistStops = () => {
    try { localStorage.setItem('cameraStops', JSON.stringify(stops)); } catch { /* storage unavailable */ }
  };

  const gui = new GUI({ title: 'Camera tool (debug)' });
  const tool = {
    fov: camera.fov,
    name: 'home',
    goTo: '',
    saveStop() {
      const p = camera.position, t = controls.target;
      stops[tool.name] = {
        position: [round(p.x), round(p.y), round(p.z)],
        target: [round(t.x), round(t.y), round(t.z)],
        fov: round(camera.fov),
      };
      persistStops();
      refreshStopList();
      console.log(`Saved stop "${tool.name}":`, stops[tool.name]);
    },
    deleteStop() {
      delete stops[tool.name];
      persistStops();
      refreshStopList();
    },
    copyAll() {
      const text = `const STOPS = ${JSON.stringify(stops, null, 2)};`;
      console.log(text);
      navigator.clipboard?.writeText(text).then(
        () => console.log('Copied all stops to clipboard'),
        () => console.log('Clipboard blocked: copy the text above instead')
      );
    },
  };

  gui.add(tool, 'fov', 15, 100, 1).name('FOV').onChange((v) => {
    camera.fov = v;
    camera.updateProjectionMatrix();
  });
  gui.add(tool, 'name').name('Stop name');
  gui.add(tool, 'saveStop').name('Save stop (or press C)');
  gui.add(tool, 'deleteStop').name('Delete stop with this name');
  gui.add(tool, 'copyAll').name('Copy all stops as code');

  let goToCtrl;
  function refreshStopList() {
    goToCtrl?.destroy();
    goToCtrl = gui.add(tool, 'goTo', ['', ...Object.keys(stops)]).name('Preview stop').onChange((key) => {
      const s = stops[key];
      if (!s) return;
      camera.position.set(...s.position);
      controls.target.set(...s.target);
      camera.fov = tool.fov = s.fov;
      tool.name = key;
      camera.updateProjectionMatrix();
      gui.controllersRecursive().forEach((c) => c.updateDisplay());
      controls.update();
    });
  }
  refreshStopList();

  // "C" = save the current view under the current name (ignored while typing in the panel)
  window.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() !== 'c' || e.target.tagName === 'INPUT') return;
    tool.saveStop();
  });

  return { controls, gui };
}
