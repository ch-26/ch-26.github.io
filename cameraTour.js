import * as THREE from 'three';
import { STOPS, PARENT } from './stops.js';

// ---------- Route finding ----------
// List of stops from `id` up to the root (home).
function ancestors(id) {
  const chain = [];
  for (let cur = id; cur; cur = PARENT[cur]) chain.push(cur);
  return chain;
}

// Stops to pass through going from `from` to `to`:
// walk up from `from` to the first stop both share, then down to `to`.
export function findRoute(from, to) {
  const up = ancestors(from);
  const down = ancestors(to);
  const common = up.find((id) => down.includes(id));
  const goingUp = up.slice(0, up.indexOf(common) + 1);
  const goingDown = down.slice(0, down.indexOf(common)).reverse();
  return [...goingUp, ...goingDown];
}

// ---------- Helpers ----------
// Camera rotation for a stop: "stand at position, look at target".
const tmpMatrix = new THREE.Matrix4();
const UP = new THREE.Vector3(0, 1, 0);
function stopQuaternion(stop) {
  tmpMatrix.lookAt(new THREE.Vector3(...stop.position), new THREE.Vector3(...stop.target), UP);
  return new THREE.Quaternion().setFromRotationMatrix(tmpMatrix);
}

const easeInOutSine = (t) => -(Math.cos(Math.PI * t) - 1) / 2;

// ---------- The tour ----------
export class CameraTour {
  constructor(camera) {
    this.camera = camera;
    this.current = 'home';
    this.moving = false;
    this.animation = null;   // the move in progress, if any
    this.lookOffset = new THREE.Quaternion(); // small mouse parallax, set from outside
    this.baseQuaternion = new THREE.Quaternion();
    this.jumpTo('home');
  }

  // Place the camera on a stop instantly (used at startup)
  jumpTo(id) {
    const stop = STOPS[id];
    this.camera.position.set(...stop.position);
    this.baseQuaternion.copy(stopQuaternion(stop));
    this.camera.fov = stop.fov;
    this.camera.updateProjectionMatrix();
    this.current = id;
  }

  // Travel along the route to `id`. Returns a promise that resolves on arrival.
  goTo(id) {
    if (this.moving || id === this.current || !STOPS[id]) return Promise.resolve(false);

    const route = findRoute(this.current, id).map((name) => STOPS[name]);
    const positions = route.map((s) => new THREE.Vector3(...s.position));
    const rotations = route.map(stopQuaternion);
    const fovs = route.map((s) => s.fov);

    // A smooth curve through every stop on the route ("centripetal" avoids overshooting corners)
    const curve = new THREE.CatmullRomCurve3(positions, false, 'centripetal');

    // Longer routes take longer, within reason
    const length = curve.getLength();
    const duration = THREE.MathUtils.clamp(0.8 + length * 0.12, 1, 6) * 1000;

    this.moving = true;
    return new Promise((resolve) => {
      this.animation = {
        start: performance.now(), duration, curve, rotations, fovs,
        done: () => {
          this.moving = false;
          this.animation = null;
          this.current = id;
          resolve(true);
        },
      };
    });
  }

  // Call once per frame
  update(now = performance.now()) {
    const a = this.animation;
    if (a) {
      const raw = Math.min((now - a.start) / a.duration, 1);
      const t = easeInOutSine(raw);

      // Position along the curve
      this.camera.position.copy(a.curve.getPoint(t));

      // Rotation and FOV: blend between the two stops we're between.
      // (getPoint maps t evenly across the route's stops, so the same index math lines up.)
      const segments = a.rotations.length - 1;
      const p = t * segments;
      const i = Math.min(Math.floor(p), segments - 1);
      const local = p - i;
      this.baseQuaternion.slerpQuaternions(a.rotations[i], a.rotations[i + 1], local);
      this.camera.fov = THREE.MathUtils.lerp(a.fovs[i], a.fovs[i + 1], local);
      this.camera.updateProjectionMatrix();

      if (raw >= 1) a.done();
    }

    // Final rotation = stop rotation + the small mouse parallax
    this.camera.quaternion.copy(this.baseQuaternion).multiply(this.lookOffset);
  }
}
