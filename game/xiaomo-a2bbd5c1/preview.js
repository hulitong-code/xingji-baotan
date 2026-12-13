import * as THREE from 'three';
import { isValidGlb } from './glb.js';
import { OrbitControls } from './vendor/addons/controls/OrbitControls.js';
import { GLTFLoader } from './vendor/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from './vendor/addons/loaders/DRACOLoader.js';

const host = document.querySelector('#viewer');
const message = document.querySelector('#message');
const badge = document.querySelector('#badge');
const reset = document.querySelector('#reset');
let renderer;

function status(title, detail, failed = false) {
  message.hidden = false;
  message.classList.toggle('error', failed);
  message.querySelector('strong').textContent = title;
  message.querySelector('span').textContent = detail;
  badge.textContent = failed ? '暂不可用' : '正在加载';
  badge.className = failed ? 'badge error' : 'badge';
}

function createViewer() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(37, 1, 0.01, 10000);
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  host.prepend(renderer.domElement);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.enabled = false;
  controls.minPolarAngle = 0.12;
  controls.maxPolarAngle = Math.PI / 2 + 0.15;
  scene.add(new THREE.HemisphereLight(0xd9f5ff, 0x43515d, 2.1));
  const key = new THREE.DirectionalLight(0xfff3dc, 3.2);
  key.position.set(4, 7, 6);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x8bdcff, 2.2);
  rim.position.set(-4, 4, -5);
  scene.add(rim);
  let mixer, targetHeight, radius;
  const clock = new THREE.Clock();
  const resize = () => {
    const width = host.clientWidth, height = host.clientHeight;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  };
  const resetView = () => {
    if (!radius) return;
    const verticalFov = THREE.MathUtils.degToRad(camera.fov);
    const horizontalFov = 2 * Math.atan(Math.tan(verticalFov / 2) * camera.aspect);
    const fov = Math.min(verticalFov, horizontalFov);
    const distance = radius / Math.sin(fov / 2) * 1.18;
    const direction = new THREE.Vector3(0.75, 0.36, 1.65).normalize();
    controls.target.set(0, targetHeight, 0);
    camera.position.copy(controls.target).addScaledVector(direction, distance);
    camera.near = Math.max(0.001, radius / 1000);
    camera.far = Math.max(100, distance * 30);
    camera.updateProjectionMatrix();
    controls.minDistance = Math.max(0.001, radius * 1.05);
    controls.maxDistance = Math.max(controls.minDistance * 2, radius * 15);
    controls.update();
  };
  reset.addEventListener('click', resetView);
  const resizeAndFit = () => { resize(); if (radius) resetView(); };
  window.addEventListener('resize', resizeAndFit);
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(resizeAndFit).observe(host);
  resize();
  const tick = () => {
    requestAnimationFrame(tick);
    const delta = Math.min(clock.getDelta(), 0.1);
    if (mixer) mixer.update(delta);
    controls.update();
    renderer.render(scene, camera);
  };
  tick();
  return { scene, controls, camera, resize, resetView, setModel(gltf) {
    if (!gltf.scene) throw new Error('模型未包含场景');
    gltf.scene.updateWorldMatrix(true, true);
    const box = new THREE.Box3().setFromObject(gltf.scene);
    if (box.isEmpty()) throw new Error('模型未包含可显示的几何体');
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    radius = Math.max(size.length() * 0.5, 0.001);
    if (!Number.isFinite(radius)) throw new Error('模型边界无效');
    targetHeight = size.y / 2;
    const group = new THREE.Group();
    group.position.set(-center.x, -box.min.y, -center.z);
    group.add(gltf.scene);
    scene.add(group);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(radius * 1.5, 64), new THREE.MeshStandardMaterial({color:0x28404a,roughness:0.95,transparent:true,opacity:0.5}));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -Math.max(radius * 0.002, 0.0001);
    scene.add(floor);
    if (gltf.animations?.length) {
      const idle = gltf.animations.find((clip) => /idle|stand|待机/i.test(clip.name));
      if (idle) { mixer = new THREE.AnimationMixer(gltf.scene); mixer.clipAction(idle).play(); }
    }
    controls.enabled = true;
    reset.disabled = false;
    resetView();
  }};
}

async function loadModel() {
  let viewer;
  try { viewer = createViewer(); }
  catch (error) { status('无法启动三维预览', '当前浏览器或设备无法使用 WebGL，请尝试其他浏览器或设备。', true); return; }
  try {
    const response = await fetch('./xiaomo-a2bbd5c1.glb', {cache:'no-store'});
    if (!response.ok) throw new Error('MODEL_UNAVAILABLE');
    const data = await response.arrayBuffer();
    // Some site configurations return an HTML page with status 200 for missing assets.
    if (!isValidGlb(data)) throw new Error('MODEL_INVALID');
    const draco = new DRACOLoader();
    draco.setDecoderPath('./vendor/addons/libs/draco/');
    const loader = new GLTFLoader();
    loader.setDRACOLoader(draco);
    const gltf = await loader.parseAsync(data, new URL('./', window.location.href).href);
    viewer.setModel(gltf);
    message.hidden = true;
    badge.textContent = '可交互预览';
    badge.className = 'badge ready';
  } catch (error) {
    const missing = error.message === 'MODEL_UNAVAILABLE' || error.message === 'MODEL_INVALID';
    status(missing ? '模型暂未就绪' : '模型加载失败', missing ? '模型文件尚未上传或格式不正确，请稍后再试。' : '文件无法解析或网络连接异常，请刷新页面重试。', true);
  }
}

loadModel();
