import * as THREE from 'three';
import { CSS3DRenderer, CSS3DObject } from 'three/addons/renderers/CSS3DRenderer.js';

// Puts a real web page (monitor.html, in an iframe) onto the monitor's "Screen" mesh.
//
// How it works:
//  1. A CSS3DRenderer draws the iframe in 3D, in a layer BEHIND the WebGL canvas.
//  2. A see-through "hole" mesh is drawn where the screen is. It writes fully
//     transparent pixels into the WebGL canvas, so the iframe behind shows through.
//     Anything in front of the screen (the lantern...) still draws over it normally.
//  3. Mouse input: browsers are unreliable at clicking into 3D-transformed iframes, so
//     when the camera is at the monitor we forward it ourselves: a ray from the camera
//     finds where the mouse is on the screen, that becomes a pixel position on the
//     page, and whatever is there gets clicked / hovered / scrolled.

const PAGE_WIDTH_PX = 1280; // the iframe's layout width; height follows the screen's shape

export function setupMonitorScreen(model, { camera, canvas, url = '/monitor.html' }) {
  const screenMesh = model.getObjectByName('Screen');
  if (!screenMesh) {
    console.warn('No "Screen" object in the model: monitor page not added');
    return null;
  }

  // ---- Measure the screen in world space (works even if you move/rescale it in Blender)
  screenMesh.updateWorldMatrix(true, false);
  const pos = screenMesh.geometry.attributes.position;
  const corners = [];
  for (let i = 0; i < pos.count; i++) {
    corners.push(new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(screenMesh.matrixWorld));
  }
  const center = corners.reduce((sum, c) => sum.add(c), new THREE.Vector3()).divideScalar(corners.length);

  // Facing direction = the mesh's normal in world space
  const normal = new THREE.Vector3().fromBufferAttribute(screenMesh.geometry.attributes.normal, 0)
    .transformDirection(screenMesh.matrixWorld).normalize();
  // "Up" on the screen = world up, flattened onto the screen; "right" = up x normal
  const up = new THREE.Vector3(0, 1, 0).projectOnPlane(normal).normalize();
  const right = new THREE.Vector3().crossVectors(up, normal).normalize();

  let width = 0, height = 0;
  for (const c of corners) {
    const offset = c.clone().sub(center);
    width = Math.max(width, Math.abs(offset.dot(right)) * 2);
    height = Math.max(height, Math.abs(offset.dot(up)) * 2);
  }

  const rotation = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, normal));
  const surface = center.clone().addScaledVector(normal, 0.003); // a hair in front of the mesh

  // ---- 1. The web page, as a 3D-positioned iframe
  const pageHeightPx = Math.round(PAGE_WIDTH_PX * (height / width));
  const iframe = document.createElement('iframe');
  iframe.src = url;
  iframe.title = 'Projects screen';
  iframe.style.width = `${PAGE_WIDTH_PX}px`;
  iframe.style.height = `${pageHeightPx}px`;
  iframe.style.border = '0';
  iframe.style.background = '#000';

  // The page layer runs at a bigger scale than the 3D world (1 unit = WORLD_TO_CSS px), so the
  // iframe sits at its natural 1:1 pixel size and stays crisp.
  const WORLD_TO_CSS = PAGE_WIDTH_PX / width;
  const cssObject = new CSS3DObject(iframe);
  cssObject.position.copy(surface).multiplyScalar(WORLD_TO_CSS);
  cssObject.quaternion.copy(rotation);

  const cssScene = new THREE.Scene();
  cssScene.add(cssObject);
  const cssCamera = new THREE.PerspectiveCamera(); // copy of the main camera, scaled the same way

  const cssRenderer = new CSS3DRenderer();
  cssRenderer.setSize(window.innerWidth, window.innerHeight);
  cssRenderer.domElement.id = 'screen-layer';

  // ---- 2. The "hole" in the WebGL canvas where the page shows through
  const hole = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({
      color: 0x000000,
      opacity: 1, // Solid black until the tour reaches the monitor.
      blending: THREE.NoBlending, // write the transparent pixels as-is
      side: THREE.DoubleSide,
      fog: false,
      toneMapped: false,
    })
  );
  hole.position.copy(surface);
  hole.quaternion.copy(rotation);
  hole.name = 'ScreenHole';

  // ---- 3. Mouse forwarding (only while `interactive`, i.e. the camera is at the monitor)
  let interactive = false;
  let hovered = null;
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  // Mouse position on the canvas -> pixel position on the page, or null if not on the screen
  function pagePointFromEvent(event) {
    const rect = canvas.getBoundingClientRect();
    pointer.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1
    );
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObject(hole)[0];
    if (!hit?.uv) return null;
    return { x: hit.uv.x * PAGE_WIDTH_PX, y: (1 - hit.uv.y) * pageHeightPx };
  }

  function elementAt(event) {
    const doc = iframe.contentDocument;
    const p = doc && pagePointFromEvent(event);
    return p ? doc.elementFromPoint(p.x, p.y) : null;
  }

  // Hover: CSS :hover can't be triggered from outside, so the page styles a .is-hover class too
  function setHovered(el) {
    const target = el?.closest('a, button, .card') ?? null;
    if (target === hovered) return;
    hovered?.classList.remove('is-hover');
    hovered = target;
    hovered?.classList.add('is-hover');
    canvas.style.cursor = el?.closest('a, button') ? 'pointer' : '';
  }

  canvas.addEventListener('pointermove', (event) => {
    if (interactive) setHovered(elementAt(event));
  });

  canvas.addEventListener('click', (event) => {
    if (!interactive) return;
    const el = elementAt(event);
    if (!el) return;
    const link = el.closest('a[href]');
    if (link && link.getAttribute('href') !== '#') {
      // Open from this (top) page so the browser treats it as a real user click
      window.open(link.href, link.target || '_self', 'noopener');
    } else if (!link) {
      el.click();
    }
  });

  canvas.addEventListener('wheel', (event) => {
    if (!interactive) return;
    // Scroll the nearest scrollable box under the mouse (the page's <main>)
    let box = elementAt(event);
    if (!box) return;
    while (box && box.scrollHeight <= box.clientHeight) box = box.parentElement;
    box?.scrollBy({ top: event.deltaY });
    event.preventDefault();
  }, { passive: false });

  return {
    hole,          // add to the main scene
    cssRenderer,   // its domElement goes behind the WebGL canvas
    iframe,
    setPowered(on) {
      interactive = on;
      hole.material.opacity = on ? 0 : 1;
      cssRenderer.domElement.hidden = !on;
      if (!on) setHovered(null);
    },
    render(mainCamera) {
      if (!interactive) return;
      cssCamera.fov = mainCamera.fov;
      cssCamera.aspect = mainCamera.aspect;
      cssCamera.near = mainCamera.near * WORLD_TO_CSS;
      cssCamera.far = mainCamera.far * WORLD_TO_CSS;
      cssCamera.updateProjectionMatrix();
      cssCamera.position.copy(mainCamera.position).multiplyScalar(WORLD_TO_CSS);
      cssCamera.quaternion.copy(mainCamera.quaternion);
      cssCamera.updateMatrixWorld();
      cssRenderer.render(cssScene, cssCamera);
    },
    setSize(w, h) { cssRenderer.setSize(w, h); },
  };
}
