import * as THREE from 'three';
import { OrbitControls } from './vendor/addons/controls/OrbitControls.js';
import { GLTFLoader } from './vendor/addons/loaders/GLTFLoader.js';
import { isValidGlb } from './glb.js';
import { groundShadow, lightStudio } from './light.js';

const host = document.querySelector('#viewer');
const message = document.querySelector('#message');
const info = message.querySelector('span');
const progress = message.querySelector('progress');
const embedded = window.top !== window;
document.body.classList.toggle('embed', embedded);
const file = './xiaomo-studio-2add3d167b.glb';
const buttons = [...document.querySelectorAll('[data-view]')];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const V = THREE.Vector3;

function report(text) {
  message.hidden = false;
  info.textContent = text;
  progress.hidden = true;
  if (!message.querySelector('a')) {
    const retry = document.createElement('a');
    retry.href = './classic.html';
    retry.textContent = '打开轻量版';
    message.append(retry);
  }
}
async function load() {
  const res = await fetch(file);
  if (!res.ok) throw Error('Model unavailable');
  let data;
  const total = Number(res.headers.get('Content-Length'));
  if (res.body && total > 0 && total < 50000000 && !res.headers.has('Content-Encoding')) {
    const reader = res.body.getReader();
    const bytes = new Uint8Array(total);
    let loaded = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes.set(value, loaded);
      loaded += value.byteLength;
      progress.value = (94 * loaded) / total;
    }
    if (loaded !== total) throw Error('Incomplete asset');
    data = bytes.buffer;
  } else {
    data = await res.arrayBuffer();
  }
  if (!isValidGlb(data)) throw Error('Invalid model');
  info.textContent = '正在准备毛发和机甲材质';
  progress.value = 96;
  return (await new GLTFLoader().parseAsync(data, './')).scene;
}

function start(renderer, model) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 0.009, 20);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.845;
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enablePan = false;
  controls.rotateSpeed = 0.69;
  controls.zoomSpeed = 0.92;
  controls.minPolarAngle = 0.19;
  controls.maxPolarAngle = Math.PI - 0.21;
  controls.maxDistance = 10;
  const body = model.getObjectByName('Xiaomo');
  const eyes = model.getObjectByName('Eyes');
  const coat = model.getObjectByName('Groom');
  if (!body?.isMesh || !coat?.isMesh || !eyes?.isMesh) throw Error('Missing character layers');
  eyes.receiveShadow = true;
  body.castShadow = true;
  body.receiveShadow = true;
  body.material.emissiveIntensity = 1.36;
  coat.receiveShadow = true;
  const fur = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.94,
    metalness: 0,
    sheen: 0.28,
    sheenColor: 0x999fa8,
    sheenRoughness: 0.84,
  });
  coat.material.dispose();
  coat.material = fur;
  scene.add(model);
  lightStudio(renderer, scene);
  const ground = groundShadow(body, -0.49078);
  scene.add(ground);

  // The full character and detail shots share the same world-space model.
  const shots = {
    full: { at: [0, -0.036, 0.0], dir: [-0.31, 0.109, 1], h: 1.305, w: 1.12, min: 0.84 },
    face: { at: [0.013, 0.349, 0.081], dir: [-0.222, 0.049, 1], h: 0.42, w: 0.435, min: 0.24 },
    armor: { at: [0.011, 0.033, 0.13], dir: [-0.175, 0.072, 1], h: 0.582, w: 0.61, min: 0.32 },
    arm: { at: [-0.346, -0.008, 0.065], dir: [-0.87, 0.29, 1], h: 0.75, w: 0.49, min: 0.32 },
  };
  let view = 'full',
    frame = 0,
    motion;
  const requestDraw = () => {
    if (!frame) frame = requestAnimationFrame(draw);
  };
  function draw(now) {
    frame = 0;
    if (motion) {
      const t = THREE.MathUtils.clamp((now - motion.start) / 520, 0, 1);
      const amount = t * t * (3 - 2 * t);
      const q = new THREE.Quaternion().slerpQuaternions(motion.fromQ, motion.toQ, amount);
      controls.target.lerpVectors(motion.from, motion.at, amount);
      camera.position
        .set(0, 0, THREE.MathUtils.lerp(motion.fromD, motion.d, amount))
        .applyQuaternion(q)
        .add(controls.target);
      if (t >= 1) motion = null;
      controls.update();
      requestDraw();
    }
    ground.material.opacity = THREE.MathUtils.smoothstep(camera.position.y, -0.45, -0.04);
    renderer.render(scene, camera);
  }
  function focus(id, instant = false) {
    const pose = shots[id];
    view = id;
    document.body.classList.toggle('close', id !== 'full');
    for (const el of buttons) el.setAttribute('aria-pressed', String(el.dataset.view === id));
    const at = new V(...pose.at);
    const dir = new V(...pose.dir).normalize();
    const small = host.clientHeight < 650;
    const width = camera.aspect < 0.92 && id !== 'full' ? pose.w * 1.12 : pose.w;
    const height = small ? pose.h * 1.13 : pose.h;
    const d =
      Math.max(height, width / camera.aspect) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    controls.maxDistance = Math.max(10, d * 1.5);
    controls.minDistance = pose.min;
    if (instant || reduced.matches) {
      motion = null;
      controls.target.copy(at);
      camera.position.copy(at).addScaledVector(dir, d);
      controls.update();
    } else {
      const from = controls.target.clone();
      const toQ = new THREE.Quaternion().setFromRotationMatrix(
        new THREE.Matrix4().lookAt(dir, new V(), camera.up),
      );
      motion = {
        start: performance.now(),
        from,
        at,
        d,
        fromQ: camera.quaternion.clone(),
        toQ,
        fromD: camera.position.distanceTo(from),
      };
    }
    requestDraw();
  }
  function resize() {
    const w = host.clientWidth,
      h = host.clientHeight;
    if (w < 2 || h < 2) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2, Math.sqrt(4000000 / (w * h))));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    focus(view, true);
  }
  function zoom(by) {
    motion = null;
    camera.position.sub(controls.target).multiplyScalar(by).add(controls.target);
    controls.update();
  }
  controls.addEventListener('start', () => {
    motion = null;
  });
  controls.addEventListener('change', requestDraw);
  for (const el of buttons) el.addEventListener('click', () => focus(el.dataset.view));
  document.querySelector('#plus').addEventListener('click', () => zoom(0.8));
  document.querySelector('#minus').addEventListener('click', () => zoom(1.25));
  document.querySelector('#reset').addEventListener('click', () => focus('full'));
  window.addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const key = event.key;
    if (key === '+' || key === '=') zoom(0.84);
    else if (key === '-') zoom(1.19);
    else if (/^[0-4]$/.test(key)) focus(['full', 'full', 'face', 'armor', 'arm'][Number(key)]);
    else if (key.startsWith('Arrow')) {
      motion = null;
      const s = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
      if (key === 'ArrowRight') s.theta += 0.12;
      if (key === 'ArrowLeft') s.theta -= 0.12;
      if (key === 'ArrowDown') s.phi += 0.1;
      if (key === 'ArrowUp') s.phi -= 0.1;
      camera.position.setFromSpherical(s).add(controls.target);
      controls.update();
    } else return;
    event.preventDefault();
  });
  if (typeof ResizeObserver === 'function') new ResizeObserver(resize).observe(host);
  else window.addEventListener('resize', resize);
  resize();
  for (const el of document.querySelectorAll('button')) el.disabled = false;
  renderer.domElement.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    report('三维画面已暂停，请重新载入或使用轻量版。');
  });
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    renderer.shadowMap.needsUpdate = true;
    message.hidden = true;
    requestDraw();
  });
  requestAnimationFrame(() => {
    message.hidden = true;
  });
}
async function init() {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    host.prepend(renderer.domElement);
  } catch {
    info.textContent = '此设备无法启动 WebGL 2，请尝试开启浏览器的硬件加速。';
    progress.hidden = true;
    return;
  }
  try {
    start(renderer, await load());
  } catch (err) {
    console.error(err);
    report('无法加载高清模型，请重试或使用轻量版。');
  }
}
init();
