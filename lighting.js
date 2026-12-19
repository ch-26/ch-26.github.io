import * as THREE from 'three';

// ---------- Presets ----------
// All the numbers that make "day" or "night". Switch ACTIVE to change the mood
// (a day/night toggle later just means applying the other preset).
export const PRESETS = {
  night: {
    skyTop: '#050a1c',      // sky straight up
    skyHorizon: '#1c2a52',  // sky at the horizon (also the fog color)
    exposure: 1.25,
    hemiSky: '#3b5089', hemiGround: '#141420', hemiIntensity: 0.95,
    sunColor: '#a9c0ff', sunIntensity: 1.5,        // the "sun" is the moon at night
    sunPosition: [-20, 30, 25],
    fogNear: 20, fogFar: 75,
    lampIntensity: 7, lampRange: 10,
    stars: true, moon: true,
  },
  day: {
    skyTop: '#7fb2ec',
    skyHorizon: '#cfe2f5',
    exposure: 1.25,
    hemiSky: '#dbe9ff', hemiGround: '#b8a07e', hemiIntensity: 1.6,
    sunColor: '#fff0d6', sunIntensity: 2.6,
    sunPosition: [25, 35, 30],
    fogNear: 30, fogFar: 90,
    lampIntensity: 4, lampRange: 8,
    stars: false, moon: false,
  },
};
export const ACTIVE = 'night';
const P = PRESETS[ACTIVE];

// Fog fades to the horizon color, so distant ground melts into the sky
export const SKY_COLOR = new THREE.Color(P.skyHorizon);

// Global look: tone mapping, sky, fog, sun/moon with shadows, soft fill light.
export function setupLighting(scene, renderer) {
  // Tone mapping compresses bright/dark values like a camera would -> less washed out
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = P.exposure;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  scene.background = SKY_COLOR;
  scene.fog = new THREE.Fog(SKY_COLOR, P.fogNear, P.fogFar);

  scene.add(createSkyDome(P.skyTop, P.skyHorizon));
  const clouds = createClouds();
  scene.add(clouds);
  if (P.stars) scene.add(createStars());

  // Fill light: so shadows/interiors aren't pitch black
  const hemi = new THREE.HemisphereLight(P.hemiSky, P.hemiGround, P.hemiIntensity);
  scene.add(hemi);

  // Sun (day) or moon (night): casts the shadows
  const sun = new THREE.DirectionalLight(P.sunColor, P.sunIntensity);
  sun.position.set(...P.sunPosition);
  sun.target.position.set(2, 0, 0); // roughly the middle of the house
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  // The shadow "box" only needs to cover the house area: smaller box = sharper shadows
  const s = sun.shadow.camera;
  s.left = -25; s.right = 25; s.top = 25; s.bottom = -25;
  s.near = 1; s.far = 120;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.02; // prevents striped "shadow acne" on flat blocks
  scene.add(sun, sun.target);

  // A visible moon in the sky, in the same direction the moonlight comes from
  if (P.moon) scene.add(createMoon(new THREE.Vector3(...P.sunPosition)));

  return { hemi, sun, clouds, preset: P };
}

// ---------- Sky pieces ----------
// Each cloud is a stepped footprint of adjoining strips, drawn in one batch.
function createClouds() {
  const box = new THREE.BoxGeometry();
  const normals = box.attributes.normal;
  const colors = [];
  for (let i = 0; i < normals.count; i++) {
    const shade = normals.getY(i) < 0 ? 0.52 : normals.getX(i) ? 0.75 : 1;
    colors.push(shade, shade, shade);
  }
  box.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const material = new THREE.MeshBasicMaterial({
    color: ACTIVE === 'night' ? '#354773' : '#ffffff',
    vertexColors: true, fog: false, toneMapped: false,
  });
  // x, altitude, z, followed by the offset and width of each strip
  const banks = [
    [-58, 32, -33, [[0, 17], [-4, 30], [3, 13]]],
    [-31, 35, -63, [[0, 12], [6, 22]]],
    [6, 37, -37, [[0, 16], [-6, 27], [1, 10]]],
    [44, 30, -65, [[0, 20], [7, 31], [5, 14]]],
    [61, 32, -17, [[0, 12], [-5, 24], [0, 16]]],
    [49, 36, 26, [[0, 24], [6, 13]]],
    [-40, 28, 9, [[0, 20], [-4, 11]]],
  ];
  const strips = banks.flatMap(([x, y, z, rows]) => rows.map(([offset, width], i) =>
    new THREE.Matrix4().makeScale(width, 2, 5).setPosition(x + offset, y, z + i * 5)
  ));
  const clouds = new THREE.InstancedMesh(box, material, strips.length);
  strips.forEach((matrix, i) => clouds.setMatrixAt(i, matrix));
  return clouds;
}

// Big inside-out sphere with a vertical gradient (horizon color -> top color)
function createSkyDome(top, horizon) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      topColor: { value: new THREE.Color(top) },
      horizonColor: { value: new THREE.Color(horizon) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 topColor;
      uniform vec3 horizonColor;
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, 0.0, 1.0);
        gl_FragColor = vec4(mix(horizonColor, topColor, pow(h, 0.6)), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(200, 32, 16), material);
  dome.renderOrder = -1;
  return dome;
}

// Square pixel stars scattered over the upper sky (no fog, so they stay crisp)
function createStars(count = 900) {
  const positions = [];
  const v = new THREE.Vector3();
  while (positions.length < count * 3) {
    v.randomDirection();
    if (v.y < 0.12) continue; // keep them above the horizon
    v.multiplyScalar(180);
    positions.push(v.x, v.y, v.z);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    color: '#ffffff', size: 2, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.85,
  });
  return new THREE.Points(geometry, material);
}

// A square, glowing moon (Minecraft's moon is square too)
function createMoon(direction) {
  const moon = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 14),
    new THREE.MeshBasicMaterial({ color: '#f2f5ff', fog: false })
  );
  moon.position.copy(direction.normalize().multiplyScalar(170));
  moon.lookAt(0, 0, 0);
  return moon;
}

// ---------- Model lights ----------
// Call after the model loads: enables shadows on every mesh, makes lanterns/torches
// glow, and places warm point lights where they are.
export function setupModelLighting(model, scene) {
  const glowPoints = [];

  model.traverse((child) => {
    if (!child.isMesh) return;
    child.castShadow = true;
    child.receiveShadow = true;

    const mat = child.material;
    const name = (mat.name || '').toLowerCase();
    const isLight = name.includes('lantern') || name.includes('torch');
    if (!isLight) return;

    // Make the texture itself glow (the flame/lantern pixels light up)
    mat.emissive = new THREE.Color('#ffffff');
    mat.emissiveMap = mat.map;
    mat.emissiveIntensity = 1.4;
    child.castShadow = false; // small light sources shouldn't block their own light

    // Collect world positions of this mesh's vertices to find where each light is
    child.updateWorldMatrix(true, false);
    const pos = child.geometry.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      glowPoints.push(v.fromBufferAttribute(pos, i).applyMatrix4(child.matrixWorld).clone());
    }
  });

  // Group nearby vertices into light spots (each torch/lantern is many vertices).
  // Merge radius is generous so 2 torches side by side share one light (cheaper).
  const MERGE_RADIUS = 2;
  const spots = [];
  for (const p of glowPoints) {
    const spot = spots.find((s) => s.center.distanceTo(p) < MERGE_RADIUS);
    if (spot) {
      spot.sum.add(p);
      spot.count++;
      spot.center.copy(spot.sum).divideScalar(spot.count);
    } else {
      spots.push({ sum: p.clone(), count: 1, center: p.clone() });
    }
  }

  // Each point light costs performance, so cap the number
  const MAX_LIGHTS = 16; // your house has 16 light spots; lower this if phones struggle
  const lights = [];
  for (const spot of spots.slice(0, MAX_LIGHTS)) {
    const light = new THREE.PointLight('#ffa64d', P.lampIntensity, P.lampRange, 1.5); // color, intensity, range, falloff
    light.position.copy(spot.center);
    scene.add(light);
    lights.push(light);
  }
  console.log(`Warm lights placed: ${lights.length} (from ${spots.length} light spots)`);
  return lights;
}
