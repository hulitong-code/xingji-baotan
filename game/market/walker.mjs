import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { minX, maxX, minZ, maxZ, radius, meters } from './routes.mjs';

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const wrap = angle => Math.atan2(Math.sin(angle), Math.cos(angle));

// 把人物圆形碰撞体沿最近的法线推出墙壁或圆柱，保留切向位移。
function resolve(p, obstacles) {
  for (let pass = 0; pass < 8; pass++) {
    const beforeX = p.x, beforeZ = p.z;
    for (const b of obstacles) {
      const x = p.x - b.x, z = p.z - b.z;
      const w = b.r == null ? b.w / 2 : 0;
      const d = b.r == null ? b.d / 2 : 0;
      const r = radius + (b.r ?? 0);
      if (Math.abs(x) >= w + r || Math.abs(z) >= d + r) continue;
      const dx = x - clamp(x, -w, w), dz = z - clamp(z, -d, d);
      const distance = Math.hypot(dx, dz);
      if (distance >= r) continue;
      if (distance > 1e-8) {
        p.x += dx * (r / distance - 1);
        p.z += dz * (r / distance - 1);
      } else if (w - Math.abs(x) < d - Math.abs(z)) {
        p.x = b.x + (x < 0 ? -1 : 1) * (w + r);
      } else {
        p.z = b.z + (z < 0 ? -1 : 1) * (d + r);
      }
    }
    p.x = clamp(p.x, minX, maxX);
    p.z = clamp(p.z, minZ, maxZ);
    if (Math.abs(beforeX-p.x) + Math.abs(beforeZ-p.z) < 1e-8) break;
  }
}

function clear(p, obstacles) {
  return !obstacles.some(b => {
    const x = Math.abs(p.x-b.x), z = Math.abs(p.z-b.z);
    const gap = b.r == null ? Math.hypot(Math.max(0,x-b.w/2), Math.max(0,z-b.d/2))
                            : Math.hypot(x,z) - b.r;
    return gap < radius - 1e-6;
  });
}

// 传送点可能落在重叠建筑或地图边缘的夹缝里，沿同心圆向外寻找空位。
function place(p, x, z, obstacles) {
  p.x = x = clamp(x, minX, maxX);
  p.z = z = clamp(z, minZ, maxZ);
  resolve(p, obstacles);
  if (clear(p, obstacles)) return;
  const diagonal = Math.hypot(maxX-minX,maxZ-minZ);
  for (let r = .5; r <= diagonal; r += .5) {
    for (let k = 0; k < 32; k++) {
      p.x = clamp(x + r*Math.sin(k*Math.PI/16), minX, maxX);
      p.z = clamp(z + r*Math.cos(k*Math.PI/16), minZ, maxZ);
      if (clear(p, obstacles)) return;
    }
  }
}

function slide(p, dx, dz, obstacles) {
  const steps = Math.max(1, Math.ceil(Math.hypot(dx,dz) / (radius*.4)));
  for (let i = 0; i < steps; i++) {
    const x = p.x, z = p.z;
    p.x += dx / steps;
    p.z += dz / steps;
    resolve(p, obstacles);
    // 多面墙同时挤压时回退到上一个安全点。
    if (!clear(p, obstacles)) {
      p.x = x;
      p.z = z;
      break;
    }
  }
}

// 计算人物到镜头之间无遮挡的水平距离，预留近裁剪面，忽略低于视线的摊位。
function freeBoom(p, ux, uz, length, height, slope, obstacles) {
  const pad = .16;
  for (const b of obstacles) {
    const x = b.x - p.x, z = b.z - p.z;
    const h = (b.h ?? Infinity) + pad;
    if (h < height) continue;
    let enter;
    if (b.r != null) {
      const along = x*ux + z*uz;
      if (along <= 0 || along > length + b.r + pad) continue;
      const disc = (b.r+pad)**2 - (x*uz-z*ux)**2;
      if (disc < 0) continue;
      enter = along - Math.sqrt(disc);
    } else {
      const w = b.w/2 + pad, d = b.d/2 + pad;
      if (Math.abs(x)>w+length || Math.abs(z)>d+length) continue;
      const tx = Math.abs(ux)<1e-8 ? 1e-8 : ux;
      const tz = Math.abs(uz)<1e-8 ? 1e-8 : uz;
      const x1 = (x-w)/tx, x2 = (x+w)/tx, z1 = (z-d)/tz, z2 = (z+d)/tz;
      enter = Math.max(Math.min(x1,x2),Math.min(z1,z2));
      if (enter > Math.min(Math.max(x1,x2),Math.max(z1,z2))) continue;
    }
    if (enter >= 0 && enter < length && height + enter*slope <= h) length = enter;
  }
  return length;
}

function shadow() {
  const surface = document.createElement('canvas');
  surface.width = surface.height = 96;
  const ctx = surface.getContext('2d');
  const fade = ctx.createRadialGradient(48,48,0,48,48,48);
  fade.addColorStop(0,'rgba(0,0,0,.66)');
  fade.addColorStop(.43,'rgba(0,0,0,.37)');
  fade.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0,0,96,96);
  const disc = new T.Mesh(new T.PlaneGeometry(1.15,1.36),new T.MeshBasicMaterial({
    map:new T.CanvasTexture(surface), transparent:true, depthWrite:false,
    polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-1
  }));
  disc.rotation.x = -Math.PI/2;
  disc.position.y = .024;
  return disc;
}

function standIn() {
  const figure = new T.Group();
  const sphere = new T.SphereGeometry(1,16,12);
  function part(color,x,y,z,a,b,c) {
    const mesh = new T.Mesh(sphere,new T.MeshStandardMaterial({color}));
    mesh.position.set(x,y,z);
    mesh.scale.set(a,b,c);
    figure.add(mesh);
  }
  part(0x268674,0,.88,0,.258,.365,.187);
  part(0xffc490,0,1.38,0,.267,.284,.235);
  part(0x271e28,0,1.49,-.046,.286,.191,.248);
  part(0xe34421,0,1.14,0,.296,.099,.24);
  part(0xe34421,.12,.97,-.196,.075,.237,.047);
  for (const s of [-1,1]) {
    part(0x271e28,s*.112,1.388,.213,.021,.04,.018);
    part(0x273245,s*.118,.363,0,.106,.339,.111);
    part(0xbed1c7,s*.118,.105,.057,.128,.105,.185);
    part(0x268674,s*.269,.869,0,.083,.241,.092);
    part(0x273245,s*.279,.666,.033,.089,.098,.093);
  }
  return figure;
}

async function loadDuyu(player, fallback) {
  const url = new URL('../characters/models/duyu-rig.glb',import.meta.url);
  const {scene,animations} = await new GLTFLoader().loadAsync(url.href);
  const hips = scene.getObjectByName('Hips');
  const mixer = new T.AnimationMixer(scene);
  const actions = ['idle','walk','run'].map(name => {
    const clip = T.AnimationClip.findByName(animations,name);
    if (!clip) throw new Error('缺少杜宇动作 ' + name);
    return mixer.clipAction(clip).setEffectiveWeight(name==='idle' ? 1 : 0).play();
  });
  // 围巾使包围盒偏斜。水平位置按静止骨盆居中，垂直位置沿用动画校准过的鞋底高度。
  const bounds = new T.Box3().setFromObject(scene);
  const scale = 1.68 / (bounds.max.y-bounds.min.y);
  scene.scale.setScalar(scale);
  scene.position.set(-hips.position.x, -bounds.min.y, -hips.position.z).multiplyScalar(scale);
  scene.traverse(node => {
    if (!node.isMesh) return;
    node.castShadow = true;
    node.frustumCulled = false;
  });
  mixer.update(0);
  player.add(scene);
  player.remove(fallback);
  const resources = new Set();
  fallback.traverse(n => { if (n.isMesh) { resources.add(n.geometry); resources.add(n.material); } });
  resources.forEach(resource => resource.dispose());

  // 步行与跑步共享迈步相位，换挡时避免突然交换支撑脚。
  let phase = 0;
  return (dt, moving, running, pace) => {
    const index = moving ? (running ? 2 : 1) : 0;
    const amount = 1 - Math.exp(-dt * 15);
    if (moving) phase = (phase + dt * pace / actions[index].getClip().duration) % 1;
    actions.forEach((action,i) => {
      action.setEffectiveWeight(action.weight + ((i === index ? 1 : 0)-action.weight) * amount);
      if (i) {
        action.paused = true;
        action.time = phase * action.getClip().duration;
      }
    });
    mixer.update(dt);
  };
}

export function createWalker({scene,camera,canvas,stick,runButton,obstacles=[],onReady}) {
  const player = new T.Group();
  player.scale.setScalar(1/meters);
  player.name = '杜宇';
  const fallback = standIn();
  player.add(shadow(),fallback);
  scene.add(player);
  const p = player.position;
  let enabled = true, yaw = 0, pitch, zoom = 1, boom;
  let facing = 0, animate, runToggle = false;
  let look, joystick, stickX = 0, stickZ = 0;
  const knob = stick.querySelector('i');
  const keys = new Set();
  const controls = new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown',
    'ArrowLeft','ArrowRight','ShiftLeft','ShiftRight']);

  function centerStick() {
    joystick = null;
    stickX = stickZ = 0;
    knob.style.translate = '0px 0px';
  }
  function release() {
    keys.clear();
    centerStick();
    look = null;
  }
  function setEnabled(active) {
    enabled = active;
    if (!enabled) release();
  }
  window.addEventListener('blur',release);
  document.addEventListener('visibilitychange',release);
  window.addEventListener('keydown',e => {
    if (!enabled || e.ctrlKey || e.altKey || e.metaKey || !controls.has(e.code) ||
        e.target?.isContentEditable || e.target?.matches?.('input,textarea,select')) return;
    if (!e.code.startsWith('Shift')) e.preventDefault();
    keys.add(e.code);
  });
  window.addEventListener('keyup',e => keys.delete(e.code));

  runButton.setAttribute('aria-pressed','false');
  runButton.addEventListener('click',() => {
    if (!enabled) return;
    runToggle = !runToggle;
    runButton.classList.toggle('active',runToggle);
    runButton.setAttribute('aria-pressed',String(runToggle));
  });
  function readStick(e) {
    if (joystick?.id !== e.pointerId) return;
    const x = e.clientX-joystick.x, z = e.clientY-joystick.y;
    const length = Math.hypot(x,z);
    const limit = Math.max(1, length/joystick.radius);
    knob.style.translate = (x/limit)+'px '+(z/limit)+'px';
    const gain = clamp((length/joystick.radius-.115)/.885,0,1) / Math.max(1,length);
    stickX = x*gain;
    stickZ = z*gain;
  }
  stick.style.touchAction = canvas.style.touchAction = 'none';
  stick.addEventListener('pointerdown',e => {
    if (!enabled || joystick || e.button !== 0) return;
    const rect = stick.getBoundingClientRect();
    joystick = {id:e.pointerId, x:rect.left+rect.width/2, y:rect.top+rect.height/2,
      radius:Math.max(1,(rect.width-knob.offsetWidth)/2)};
    stick.setPointerCapture(e.pointerId);
    readStick(e);
  });
  stick.addEventListener('pointermove',readStick);
  canvas.addEventListener('pointerdown',e => {
    if (!enabled || look || e.button !== 0) return;
    look = {id:e.pointerId, x:e.clientX, y:e.clientY};
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove',e => {
    if (look?.id !== e.pointerId) return;
    const sensitivity = Math.min(.008,4.3/Math.max(1,canvas.clientHeight));
    yaw = wrap(yaw+(e.clientX-look.x)*sensitivity);
    pitch = clamp(pitch+(e.clientY-look.y)*sensitivity*.64,-.24,1.11);
    look.x = e.clientX;
    look.y = e.clientY;
  });
  for (const event of ['pointerup','pointercancel','lostpointercapture']) {
    canvas.addEventListener(event,e => { if (look?.id === e.pointerId) look = null; });
    stick.addEventListener(event,e => { if (joystick?.id === e.pointerId) centerStick(); });
  }
  canvas.addEventListener('wheel',e => {
    if (!enabled) return;
    e.preventDefault();
    const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 500 : 1);
    zoom = clamp(zoom * Math.exp(delta*.001),.48,1.65);
  },{passive:false});

  function follow(dt, snap=false) {
    if (!enabled) return;
    const ux = -Math.sin(yaw), uz = Math.cos(yaw);
    // 初始镜头约三米高，水平线在上三分之一附近，人物占画面高度约四分之一。
    const focus = (1.1 + 1.1*Math.min(1,zoom))/meters;
    const distance = 1.68 * zoom / (.52 * meters * Math.tan(camera.fov*Math.PI/360));
    const horizontal = Math.cos(pitch) * distance;
    const height = Math.max(.4,focus+distance*Math.sin(pitch));
    const free = freeBoom(p,ux,uz,horizontal,1.05/meters,(height-1.05/meters)/horizontal,obstacles);
    // 遇墙立即收近，离墙后平滑恢复。背靠墙时升高镜头，避免钻进人物体内。
    if (snap || boom == null) boom = free;
    else boom = Math.min(free, boom+(free-boom)*(1-Math.exp(-dt*7)));
    const lift = Math.max(0,1-boom/3.1);
    camera.position.set(p.x+ux*boom,height+lift*lift*2.65,p.z+uz*boom);
    camera.lookAt(p.x,1.05/meters+(focus-1.05/meters)*boom/horizontal,p.z);
  }
  function turn(angle) {
    yaw = wrap(angle);
    follow(0,true);
  }
  function teleport(x,z,angle=0) {
    release();
    place(p,x,z,obstacles);
    p.y = 0;
    facing = wrap(angle);
    player.rotation.y = Math.PI-facing;
    // 入场视线稍微抬高，让中央塔尖和两侧街楼完整入镜。
    pitch = Math.atan((Math.hypot(x,z)<11?-.054:.19) * Math.tan(camera.fov*Math.PI/360));
    zoom = 1;
    turn(facing);
  }

  function update(dt) {
    if (!enabled) return {yaw,moving:false,running:false};
    dt = clamp(dt,0,.12);
    const east = stickX + Number(keys.has('KeyD')||keys.has('ArrowRight'))
                       - Number(keys.has('KeyA')||keys.has('ArrowLeft'));
    const north = -stickZ + Number(keys.has('KeyW')||keys.has('ArrowUp'))
                         - Number(keys.has('KeyS')||keys.has('ArrowDown'));
    const magnitude = Math.hypot(east,north);
    const fast = runToggle || keys.has('ShiftLeft') || keys.has('ShiftRight');
    const speed = (fast ? 6.6 : 2.75)/meters;
    const x = p.x, z = p.z;
    if (magnitude > .001) {
      const amount = speed * dt / Math.max(1,magnitude);
      const c = Math.cos(yaw), s = Math.sin(yaw);
      slide(p,(east*c+north*s)*amount,(east*s-north*c)*amount,obstacles);
    }
    const actual = Math.hypot(p.x-x,p.z-z) / Math.max(dt,.00001);
    const moving = actual > .03;
    const running = moving && fast;
    if (moving) {
      const target = Math.atan2(p.x-x,z-p.z);
      facing = wrap(facing+wrap(target-facing)*(1-Math.exp(-dt*19)));
      player.rotation.y = Math.PI-facing;
    }
    animate?.(dt,moving,running,clamp(actual/speed,.38,1)*(running ? 1.18 : 1.16));
    follow(dt);
    return {yaw,moving,running};
  }

  teleport(0,12);
  loadDuyu(player,fallback).then(step => {
    animate = step;
    onReady?.();
  },err => onReady?.(err));
  return {player,update,teleport,setEnabled,turn};
}
