// floppybird: a Three.js rebuild of the Unity scene Assets/floppy/level1.unity.
//
// Positions, sizes, colours, materials and physics constants below were read
// from the Unity project files (scene, prefabs, materials, terrain and project
// settings). Each one names the Unity value it came from.
//
// Coordinates: the game logic works in Unity's left-handed space (y up, +z
// forward). `toThree` flips z for Three.js's right-handed space, which keeps the
// picture the same: the bird flies to the right of the screen, as in Unity.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Unity renders this project in gamma space (PlayerSettings colour space:
// Gamma), so lighting maths runs on sRGB values directly. Turning off colour
// management and writing linear output reproduces that.
THREE.ColorManagement.enabled = false;

// ---------------------------------------------------------------------------
// Tunable settings
// ---------------------------------------------------------------------------

const params = new URLSearchParams(location.search);

// Bird.cs inspector values from level1.unity: thrust 20000, acceleration 10000,
// topSpeed 15000. With mass 1.5 that is a constant forward acceleration of about
// 133 m/s^2 and a speed cap that is never reached: the bird crosses the whole
// level in about a second. Those values are kept as ORIGINAL (open the page with
// ?original). The default is slowed down to be playable; it changes only
// acceleration and topSpeed.
const ORIGINAL = { thrust: 20000, acceleration: 10000, topSpeed: 15000 };
const PLAYABLE = { thrust: 20000, acceleration: 450, topSpeed: 8 };
const BIRD = params.has('original') ? ORIGINAL : PLAYABLE;

// RandomCube.cs inspector values from level1.unity: gaps every 5-10 m at any
// height from 3 to 19 m. Two neighbouring gaps can be 16 m apart vertically
// but only 5 m apart horizontally, which is close to impossible to fly. The
// default layout is easier: gaps are farther apart, the first one starts
// farther away, and each gap is at most maxStep metres above or below the
// previous one (the first one is measured from the bird's start height).
const ORIGINAL_SPAWN = {
  minDistance: 5,
  maxDistance: 10,
  minHeight: 3,
  maxHeight: 20,
  maxStep: Infinity,
  levelWidth: 10, // obstacles placed at the start, as in Unity
  initialZ: 0,
  endless: false, // Unity stops after levelWidth obstacles
};
const EASY_SPAWN = {
  ...ORIGINAL_SPAWN,
  minDistance: 9,
  maxDistance: 15,
  maxStep: 4,
  initialZ: 10,
  endless: true,
};
const SPAWN = params.has('original') ? ORIGINAL_SPAWN : EASY_SPAWN;

// ---------------------------------------------------------------------------
// Constants from the Unity project
// ---------------------------------------------------------------------------

const FIXED_DT = 0.02; // TimeManager: Fixed Timestep
const GRAVITY = -9.81; // DynamicsManager: m_Gravity.y
const MASS = 1.5; // Seagull Rigidbody: m_Mass
// Bird.cs applies forces from Update(), scaled by the frame time. Forces queued
// during a frame are integrated at the next physics step, so a single flap adds
// thrust * frameTime / mass * FIXED_DT to the vertical speed. That depends on the
// frame rate; this rebuild fixes it at the value for 60 fps (4.44 m/s).
const FLAP_REFERENCE_DT = 1 / 60;

const BIRD_START = new THREE.Vector3(0, 15.24, 0); // Seagull prefab instance position
// CapsuleCollider on the Seagull: radius 0.4, height 1.5, along Z, centre (0, 0.4, -0.3).
const CAPSULE = { radius: 0.4, halfSegment: 1.5 / 2 - 0.4, centerY: 0.4, centerZ: -0.3 };

// Main Camera is a child of the bird at local (18.29, 1, 0), rotated -90 deg
// around Y (looking along -x), FOV 60, near 0.3, far 1000.
const CAMERA_OFFSET = new THREE.Vector3(18.29, 1, 0);

// obstacle.prefab: two 1x30x1 cubes at local y = +18 and -18 (a 6 m gap), a
// 1x6x1 trigger tagged "Score" between them, and a cone particle system at
// local y = -3.17 pointing up.
const CUBE_HEIGHT = 30;
const CUBE_OFFSET = 18;
const GAP_HALF = CUBE_OFFSET - CUBE_HEIGHT / 2; // 3

// New Terrain 2.asset: flat, 513 x 513 heightmap at 0.9765625 m, placed at
// (-50, 0, -50). Grass texture tiled every 15 m.
const TERRAIN_ORIGIN = { x: -50, z: -50 };
const TERRAIN_SIZE = 513 * 0.9765625 - 0.9765625; // 500 m
const TERRAIN_TILE = 15;

const toThree = (x, y, z) => new THREE.Vector3(x, y, -z);

// ---------------------------------------------------------------------------
// Renderer, scene, camera
// ---------------------------------------------------------------------------

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.3, 1000);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------------------------------------------------------------------------
// Sky: an approximation of Unity 5's default procedural skybox (exposure 1.3,
// ground colour (0.369, 0.349, 0.341)). Unity's exact scattering shader is not
// in the project, so the colours are matched by eye.
// ---------------------------------------------------------------------------

const sky = new THREE.Mesh(
  new THREE.SphereGeometry(900, 32, 16),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      zenith: { value: new THREE.Color(0.32, 0.50, 0.78) },
      horizon: { value: new THREE.Color(0.80, 0.86, 0.93) },
      ground: { value: new THREE.Color(0.369 * 1.3, 0.349 * 1.3, 0.341 * 1.3) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 zenith;
      uniform vec3 horizon;
      uniform vec3 ground;
      varying vec3 vDir;
      void main() {
        float y = normalize(vDir).y;
        vec3 skyCol = mix(horizon, zenith, pow(clamp(y, 0.0, 1.0), 0.55));
        vec3 col = mix(skyCol, ground, smoothstep(0.0, -0.02, y));
        gl_FragColor = vec4(col, 1.0);
      }`,
  })
);
sky.renderOrder = -1;
sky.frustumCulled = false;
scene.add(sky);

// ---------------------------------------------------------------------------
// Lights. Directional Light: rotation (50, -30, 0), colour (1, 0.957, 0.839),
// intensity 1, soft shadows. Unity's diffuse term has no 1/pi, so Three.js
// light intensities are multiplied by pi to match. Ambient comes from the
// skybox in Unity; a hemisphere light stands in for it.
// ---------------------------------------------------------------------------

// Light forward vector in Unity space: Ry(-30) * Rx(50) * (0, 0, 1).
const lightDirUnity = new THREE.Vector3(
  Math.cos(THREE.MathUtils.degToRad(50)) * Math.sin(THREE.MathUtils.degToRad(-30)),
  -Math.sin(THREE.MathUtils.degToRad(50)),
  Math.cos(THREE.MathUtils.degToRad(50)) * Math.cos(THREE.MathUtils.degToRad(-30))
);
const lightDir = toThree(lightDirUnity.x, lightDirUnity.y, lightDirUnity.z).normalize();

const sun = new THREE.DirectionalLight(new THREE.Color(1, 0.957, 0.839), Math.PI);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -40;
sun.shadow.camera.right = 40;
sun.shadow.camera.top = 40;
sun.shadow.camera.bottom = -40;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 200;
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target);

const ambient = new THREE.HemisphereLight(
  new THREE.Color(0.40, 0.45, 0.52),
  new THREE.Color(0.22, 0.21, 0.20),
  Math.PI
);
scene.add(ambient);

// ---------------------------------------------------------------------------
// Textures
// ---------------------------------------------------------------------------

const texLoader = new THREE.TextureLoader();
const loadTex = (url, repeat = 1) =>
  new Promise((resolve, reject) => {
    texLoader.load(
      url,
      (t) => {
        t.colorSpace = THREE.NoColorSpace;
        t.anisotropy = renderer.capabilities.getMaxAnisotropy();
        if (repeat !== 1) {
          t.wrapS = t.wrapT = THREE.RepeatWrapping;
          t.repeat.set(repeat, repeat);
        }
        resolve(t);
      },
      undefined,
      reject
    );
  });

// ---------------------------------------------------------------------------
// Game state
// ---------------------------------------------------------------------------

const scoreEl = document.getElementById('score');
const obstacles = [];
const bird = {
  pos: new THREE.Vector3(),
  vel: new THREE.Vector3(),
  score: 0,
  model: null,
  mixer: null,
};
let nextObstacleZ = 0;
let materials;
let terrain;
let particleTexture;

function flapDeltaV() {
  return (BIRD.thrust * FLAP_REFERENCE_DT) / MASS * FIXED_DT;
}

function forwardAccel() {
  // acceleration * frameTime summed over a physics step = acceleration * FIXED_DT
  // newtons, applied for FIXED_DT, so the per-second acceleration is this:
  return (BIRD.acceleration * FIXED_DT) / MASS;
}

// ---------------------------------------------------------------------------
// Obstacles
// ---------------------------------------------------------------------------

const cubeGeometry = new THREE.BoxGeometry(1, CUBE_HEIGHT, 1);

function makeSparkles() {
  // Particle System: cone, angle 25, radius 1, 10 particles/s, lifetime 0.41 s,
  // speed 1.56, size 0.42, colour (1, 0.888, 0.419), Default-Particle texture.
  const max = 16;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(max * 3), 3));
  geometry.setAttribute('alpha', new THREE.BufferAttribute(new Float32Array(max), 1));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      map: { value: particleTexture },
      color: { value: new THREE.Color(1, 0.888, 0.419) },
      size: { value: 0.42 },
      scale: { value: 1 },
    },
    vertexShader: /* glsl */ `
      attribute float alpha;
      uniform float size;
      uniform float scale;
      varying float vAlpha;
      void main() {
        vAlpha = alpha;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = size * scale / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D map;
      uniform vec3 color;
      varying float vAlpha;
      void main() {
        vec4 t = texture2D(map, gl_PointCoord);
        gl_FragColor = vec4(color, t.a * vAlpha);
      }`,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.userData.particles = Array.from({ length: max }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3() }));
  points.userData.emitAcc = Math.random() * 0.1;
  return points;
}

// Random.Range(int, int): max is exclusive.
const randomInt = (min, maxExclusive) => min + Math.floor(Math.random() * (maxExclusive - min));

let lastHeight = Math.round(BIRD_START.y);

function spawnObstacle(z) {
  const lo = Math.max(SPAWN.minHeight, lastHeight - SPAWN.maxStep);
  const hi = Math.min(SPAWN.maxHeight, lastHeight + SPAWN.maxStep + 1);
  const h = randomInt(lo, hi);
  lastHeight = h;
  const group = new THREE.Group();
  group.position.copy(toThree(0, h, z));

  const top = new THREE.Mesh(cubeGeometry, materials.top);
  top.position.y = CUBE_OFFSET;
  const bottom = new THREE.Mesh(cubeGeometry, materials.bottom);
  bottom.position.y = -CUBE_OFFSET;
  for (const m of [top, bottom]) {
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
  }

  const sparkles = makeSparkles();
  sparkles.position.y = -3.17;
  group.add(sparkles);

  scene.add(group);
  obstacles.push({ z, h, group, sparkles, scored: false });
}

function clearObstacles() {
  for (const o of obstacles) {
    scene.remove(o.group);
    o.sparkles.geometry.dispose();
    o.sparkles.material.dispose();
  }
  obstacles.length = 0;
}

function placeLevel() {
  clearObstacles();
  lastHeight = Math.round(BIRD_START.y);
  let z = SPAWN.initialZ;
  for (let i = 0; i < SPAWN.levelWidth; i++) {
    z += randomInt(SPAWN.minDistance, SPAWN.maxDistance);
    spawnObstacle(z);
  }
  nextObstacleZ = z;
}

function updateSparkles(o, dt) {
  const pts = o.sparkles;
  const parts = pts.userData.particles;
  pts.userData.emitAcc += dt * 10;
  while (pts.userData.emitAcc >= 1) {
    pts.userData.emitAcc -= 1;
    const p = parts.find((q) => q.life <= 0);
    if (!p) break;
    // Cone: start on a disc of radius 1, direction within 25 deg of +y.
    const r = Math.sqrt(Math.random());
    const a = Math.random() * Math.PI * 2;
    const ox = Math.cos(a) * r;
    const oz = Math.sin(a) * r;
    const t = Math.tan(THREE.MathUtils.degToRad(25));
    p.p.set(ox, 0, oz);
    p.v.set(ox * t, 1, oz * t).normalize().multiplyScalar(1.56);
    p.life = 0.41;
  }
  const pos = pts.geometry.attributes.position;
  const alpha = pts.geometry.attributes.alpha;
  parts.forEach((p, i) => {
    if (p.life > 0) {
      p.life -= dt;
      p.p.addScaledVector(p.v, dt);
    }
    pos.setXYZ(i, p.p.x, p.p.y, p.p.z);
    alpha.setX(i, p.life > 0 ? 1 : 0);
  });
  pos.needsUpdate = true;
  alpha.needsUpdate = true;
  pts.material.uniforms.scale.value = renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
}

// ---------------------------------------------------------------------------
// Collision: the bird's capsule against axis-aligned boxes, in the y-z plane
// (rotation is frozen and nothing moves along x).
// ---------------------------------------------------------------------------

function capsuleHitsBox(py, pz, boxY0, boxY1, boxZ0, boxZ1) {
  const cy = py + CAPSULE.centerY;
  const s0 = pz + CAPSULE.centerZ - CAPSULE.halfSegment;
  const s1 = pz + CAPSULE.centerZ + CAPSULE.halfSegment;
  const dz = Math.max(0, boxZ0 - s1, s0 - boxZ1);
  const dy = Math.max(0, boxY0 - cy, cy - boxY1);
  return dz * dz + dy * dy < CAPSULE.radius * CAPSULE.radius;
}

function checkCollisions() {
  const { y, z } = bird.pos;
  // Terrain: flat at y = 0. In endless mode it follows the bird; otherwise it
  // ends 450 m ahead, as in Unity, and past that the bird falls forever.
  const overTerrain = SPAWN.endless || (z >= TERRAIN_ORIGIN.z && z <= TERRAIN_ORIGIN.z + TERRAIN_SIZE);
  if (overTerrain && y + CAPSULE.centerY - CAPSULE.radius <= 0) return true;
  for (const o of obstacles) {
    if (Math.abs(o.z - z) > 3) continue;
    const z0 = o.z - 0.5;
    const z1 = o.z + 0.5;
    const hitTop = capsuleHitsBox(y, z, o.h + GAP_HALF, o.h + GAP_HALF + CUBE_HEIGHT, z0, z1);
    const hitBottom = capsuleHitsBox(y, z, o.h - GAP_HALF - CUBE_HEIGHT, o.h - GAP_HALF, z0, z1);
    if (hitTop || hitBottom) return true;
    // OnTriggerEnter with the "Score" trigger adds a point.
    if (!o.scored && capsuleHitsBox(y, z, o.h - GAP_HALF, o.h + GAP_HALF, z0, z1)) {
      o.scored = true;
      bird.score++;
    }
  }
  return false;
}

// ---------------------------------------------------------------------------
// Physics step: Bird.cs Update() plus one PhysX fixed step.
// ---------------------------------------------------------------------------

let flapQueued = false;

function physicsStep() {
  const v = bird.vel;
  // if (rb.velocity.magnitude > topSpeed) rb.velocity = rb.velocity.normalized * topSpeed;
  if (v.length() > BIRD.topSpeed) v.setLength(BIRD.topSpeed);
  // AddRelativeForce(Vector3.forward * acceleration * Time.deltaTime)
  v.z += forwardAccel() * FIXED_DT;
  // if (Input.GetButtonDown("Jump")) AddForce(transform.up * thrust * Time.deltaTime)
  if (flapQueued) {
    v.y += flapDeltaV();
    flapQueued = false;
  }
  v.y += GRAVITY * FIXED_DT;
  bird.pos.addScaledVector(v, FIXED_DT);

  if (checkCollisions()) {
    // OnCollisionEnter: SceneManager.LoadScene("level1")
    resetLevel();
  }

  if (SPAWN.endless) {
    while (nextObstacleZ < bird.pos.z + 120) {
      nextObstacleZ += randomInt(SPAWN.minDistance, SPAWN.maxDistance);
      spawnObstacle(nextObstacleZ);
    }
    while (obstacles.length && obstacles[0].z < bird.pos.z - 40) {
      const o = obstacles.shift();
      scene.remove(o.group);
      o.sparkles.geometry.dispose();
      o.sparkles.material.dispose();
    }
  }
}

let resets = 0;
function resetLevel() {
  resets++;
  bird.pos.copy(BIRD_START);
  bird.vel.set(0, 0, 0);
  bird.score = 0;
  flapQueued = false;
  placeLevel();
}

// ---------------------------------------------------------------------------
// Input: Unity's "Jump" button is Space or joystick button 3. Taps and clicks
// are added for touch screens.
// ---------------------------------------------------------------------------

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && !e.repeat) {
    flapQueued = true;
    e.preventDefault();
  }
});
window.addEventListener('pointerdown', (e) => {
  flapQueued = true;
  e.preventDefault();
});
let padWasDown = false;
function pollGamepad() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  let down = false;
  for (const p of pads) if (p && p.buttons[3] && p.buttons[3].pressed) down = true;
  if (down && !padWasDown) flapQueued = true;
  padWasDown = down;
}

// ---------------------------------------------------------------------------
// Seagull: Sail Character Pack model with the Toon/Basic Outline material
// (Seagull.mat): colour 0.583 grey, texture Seagull.png and the "toony
// lighting" spheremap. Toon/Basic outputs 2 * cubemap(viewNormal) * colour *
// texture, which is what a matcap does. The outline pass is left out: it
// offsets by clip-space z, which is near zero with the reversed depth buffer
// Unity 5.5+ uses on Direct3D 11, so on Windows the original almost certainly
// drew no visible outline.
// ---------------------------------------------------------------------------

function toonMaterial(map, matcap) {
  const c = 2 * 0.5827586;
  return new THREE.MeshMatcapMaterial({ map, matcap, color: new THREE.Color(c, c, c), side: THREE.DoubleSide });
}

async function loadSeagull(map, matcap) {
  const gltf = await new GLTFLoader().loadAsync('./assets/seagull.glb');
  const root = gltf.scene;
  const toon = toonMaterial(map, matcap);
  const skinned = [];
  root.traverse((o) => {
    if (o.isSkinnedMesh) skinned.push(o);
  });
  for (const mesh of skinned) {
    mesh.material = toon;
    mesh.castShadow = true;
    mesh.frustumCulled = false;
  }
  // The model's head points along +z in glTF; in Unity it points along the
  // bird's forward (+z), which is -z here.
  root.rotation.y = Math.PI;
  const holder = new THREE.Group();
  holder.add(root);
  scene.add(holder);

  bird.model = holder;
  bird.mixer = new THREE.AnimationMixer(root);
  const fly = gltf.animations.find((a) => a.name === 'Fly') || gltf.animations[0];
  if (fly) bird.mixer.clipAction(fly).play();
}

function makeParticleTexture() {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.4, 'rgba(255,255,255,0.6)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

// ---------------------------------------------------------------------------
// Startup
// ---------------------------------------------------------------------------

async function init() {
  const [handPainted, handPaintedNormal, tlGrass, tlGrassNormal, seagullTex, toonRamp, terrainGrass, terrainNormal] =
    await Promise.all([
      loadTex('./assets/hand_painted_grass.jpg'),
      loadTex('./assets/hand_painted_grass_normal.jpg'),
      loadTex('./assets/tl_grass_02.jpg'),
      loadTex('./assets/tl_grass_02_normal.jpg'),
      loadTex('./assets/seagull.png'),
      loadTex('./assets/toony_lighting.png'),
      loadTex('./assets/hand_painted_grass.jpg', TERRAIN_SIZE / TERRAIN_TILE),
      loadTex('./assets/tl_grass_02_normal.jpg', TERRAIN_SIZE / TERRAIN_TILE),
    ]);
  seagullTex.flipY = false; // glTF UV convention

  particleTexture = makeParticleTexture();

  materials = {
    // Top cube: Hand_Painted_Grass.mat, Standard shader, smoothness 0.5.
    top: new THREE.MeshStandardMaterial({ map: handPainted, normalMap: handPaintedNormal, roughness: 0.5, metalness: 0 }),
    // Bottom cube: TL_Grass_02.mat, Legacy Bumped Diffuse.
    bottom: new THREE.MeshLambertMaterial({ map: tlGrass, normalMap: tlGrassNormal }),
  };

  // Terrain: one splat layer, Hand_Painted_Grass.tga tiled 15 m with the TL
  // grass normal map, smoothness 0.
  terrain = new THREE.Mesh(
    new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE),
    new THREE.MeshStandardMaterial({ map: terrainGrass, normalMap: terrainNormal, roughness: 1, metalness: 0 })
  );
  terrain.rotation.x = -Math.PI / 2;
  terrain.receiveShadow = true;
  scene.add(terrain);

  await loadSeagull(seagullTex, toonRamp);

  resetLevel();
  if (params.has('debug')) window.floppybird = { bird, obstacles, resets: () => resets, flap: () => (flapQueued = true) };
  document.getElementById('loading').remove();
  renderer.setAnimationLoop(frame);
}

// ---------------------------------------------------------------------------
// Frame loop
// ---------------------------------------------------------------------------

const timer = new THREE.Timer();
let acc = 0;

function frame(time) {
  timer.update(time);
  const dt = Math.min(timer.getDelta(), 1 / 3); // Maximum Allowed Timestep 0.333
  pollGamepad();

  acc += dt;
  while (acc >= FIXED_DT) {
    physicsStep();
    acc -= FIXED_DT;
  }

  // Bird and camera (the camera is the bird's child in Unity).
  const p = toThree(bird.pos.x, bird.pos.y, bird.pos.z);
  bird.model.position.copy(p);
  bird.mixer.update(dt);
  camera.position.copy(p).add(toThree(CAMERA_OFFSET.x, CAMERA_OFFSET.y, CAMERA_OFFSET.z));
  camera.lookAt(camera.position.x - 1, camera.position.y, camera.position.z);

  // Terrain: Unity's is a fixed 500 m square starting 50 m behind the bird. In
  // endless mode it moves forward in whole texture tiles so it never runs out.
  let originZ = TERRAIN_ORIGIN.z;
  if (SPAWN.endless) originZ += Math.max(0, Math.floor(bird.pos.z / TERRAIN_TILE)) * TERRAIN_TILE;
  terrain.position.copy(toThree(TERRAIN_ORIGIN.x + TERRAIN_SIZE / 2, 0, originZ + TERRAIN_SIZE / 2));

  sky.position.copy(camera.position);

  // Shadow camera follows the bird.
  sun.target.position.copy(p);
  sun.position.copy(p).addScaledVector(lightDir, -100);

  for (const o of obstacles) updateSparkles(o, dt);

  scoreEl.textContent = 'Score : ' + bird.score;
  renderer.render(scene, camera);
}

init().catch((err) => {
  console.error(err);
  document.getElementById('loading').textContent = 'Failed to load: ' + err.message;
});
