import * as THREE from 'three';

// Rectangular softboxes in a linear, high dynamic range studio panorama.
export function lightStudio(renderer, scene) {
  const width = 512,
    height = 256;
  const pixels = new Uint16Array(width * height * 4);
  const panels = [
    [-1.15, 0.95, 0.85, 0.61, 0.7, [5.6, 5.05, 4.55]],
    [1, 0.45, 0.45, 0.44, 0.88, [1.55, 1.91, 2.5]],
    [-1, 0.15, -0.76, 0.115, 0.77, [6.1, 7.3, 9]],
    [0.78, 0.46, -0.81, 0.19, 0.68, [4.4, 6.7, 9.2]],
    [0, 1, -0.35, 0.98, 0.26, [2.65, 2.9, 3.3]],
    [0.17, 0.28, 1, 0.19, 0.065, [2.5, 2.3, 2.1]],
  ].map(([x, y, z, halfW, halfH, rgb]) => {
    const axis = new THREE.Vector3(x, y, z).normalize();
    const side = new THREE.Vector3(z, 0, -x).normalize();
    const up = new THREE.Vector3().crossVectors(axis, side);
    return { axis, side, up, halfW, halfH, rgb };
  });
  const dir = new THREE.Vector3();
  for (let j = 0; j < height; ++j) {
    const phi = Math.PI * ((j + 0.5) / height - 0.5);
    for (let i = 0; i < width; ++i) {
      const theta = 2 * Math.PI * ((i + 0.5) / width - 0.5);
      dir.set(Math.cos(theta) * Math.cos(phi), Math.sin(phi), Math.sin(theta) * Math.cos(phi));
      const ambient = 0.095 + 0.1 * Math.max(dir.y, 0) + 0.1 * Math.max(-dir.y, 0);
      const rgb = [ambient, ambient * 1.07, ambient * 1.21];
      for (const panel of panels) {
        const facing = dir.dot(panel.axis);
        if (facing < 0.45) continue;
        const edge =
          Math.max(
            Math.abs(dir.dot(panel.side)) / panel.halfW,
            Math.abs(dir.dot(panel.up)) / panel.halfH,
          ) / facing;
        const factor = 1 - THREE.MathUtils.smoothstep(edge, 0.87, 1.1);
        for (let k = 0; k < 3; k++) rgb[k] += panel.rgb[k] * factor;
      }
      const offset = (j * width + i) * 4;
      for (let k = 0; k < 3; k++) pixels[offset + k] = THREE.DataUtils.toHalfFloat(rgb[k]);
      pixels[offset + 3] = THREE.DataUtils.toHalfFloat(1);
    }
  }
  const panorama = new THREE.DataTexture(pixels, width, height, THREE.RGBAFormat, THREE.HalfFloatType);
  panorama.mapping = THREE.EquirectangularReflectionMapping;
  panorama.needsUpdate = true;
  const generator = new THREE.PMREMGenerator(renderer);
  const target = generator.fromEquirectangular(panorama);
  scene.environment = target.texture;
  scene.environmentIntensity = 0.7;
  generator.dispose();
  panorama.dispose();
  const key = new THREE.DirectionalLight(0xffefda, 1.95);
  key.position.set(-2.8, 4.8, 3.6);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, {
    left: -0.74,
    right: 0.74,
    top: 0.74,
    bottom: -0.74,
    near: 4,
    far: 9,
  });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.bias = -0.00011;
  key.shadow.normalBias = 0.00125;
  key.shadow.radius = 3;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xb6ddff, 2.35);
  rim.position.set(2.25, 2.6, -3.45);
  scene.add(rim);
  const fill = new THREE.DirectionalLight(0xe2edff, 0.44);
  fill.position.set(2, 0.9, 3);
  scene.add(fill);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
}

// Project the actual stance onto the floor. Occlusion softens as the surface
// moves away from the ground, from toe contact to the broad cast shadow.
function softMask(ctx, layer, radius) {
  if ('filter' in ctx) {
    ctx.filter = 'blur(' + radius + 'px)';
    ctx.drawImage(layer, 0, 0);
    return;
  }
  // Older WebKit does not expose CanvasRenderingContext2D.filter.
  const n = layer.width;
  const mask = layer.getContext('2d').getImageData(0, 0, n, n);
  let src = new Float32Array(n * n),
    dst = new Float32Array(n * n);
  for (let i = 0; i < src.length; i++) src[i] = mask.data[i * 4 + 3];
  const r = Math.round(radius);
  for (let pass = 0; pass < 6; pass++) {
    for (let row = 0; row < n; row++) {
      let sum = 0;
      const line = row * n;
      for (let x = -r; x < n; x++) {
        if (x + r < n) sum += src[line + x + r];
        if (x - r > 0) sum -= src[line + x - r - 1];
        if (x >= 0) dst[x * n + row] = sum / (2 * r + 1);
      }
    }
    [src, dst] = [dst, src];
  }
  for (let i = 0; i < src.length; i++) mask.data[i * 4 + 3] = src[i];
  layer.getContext('2d').putImageData(mask, 0, 0);
  ctx.drawImage(layer, 0, 0);
}
export function groundShadow(body, floor) {
  const size = 512,
    width = 2.8;
  const layer = document.createElement('canvas');
  layer.width = layer.height = size;
  const canvas = layer.cloneNode();
  const ctx = canvas.getContext('2d'),
    pen = layer.getContext('2d');
  const geo = body.geometry,
    idx = geo.index.array,
    pos = geo.getAttribute('position');
  const p = new THREE.Vector3();
  const points = new Float32Array(pos.count * 3);
  body.updateWorldMatrix(true, false);
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i).applyMatrix4(body.matrixWorld);
    points[3 * i] = p.x;
    points[3 * i + 1] = p.y - floor;
    points[3 * i + 2] = p.z;
  }
  for (const [limit, blur, opacity, bias] of [
    [1.1, 27, 0.3, 0.46],
    [0.45, 17, 0.36, 0.13],
    [0.12, 6.5, 0.6, 0.05],
    [0.034, 2.4, 0.88, 0],
    [0.011, 1, 0.94, 0],
  ]) {
    pen.clearRect(0, 0, size, size);
    pen.fillStyle = '#040810';
    for (let i = 0; i < idx.length; i += 3) {
      const a = 3 * idx[i],
        b = 3 * idx[i + 1],
        c = 3 * idx[i + 2];
      if (Math.min(points[a + 1], points[b + 1], points[c + 1]) > limit) continue;
      pen.beginPath();
      for (const k of [a, b, c]) {
        const d = bias * points[k + 1];
        pen.lineTo(
          size * (0.5 + (points[k] + d * 0.72) / width),
          size * (0.5 + (points[k + 2] - d) / width),
        );
      }
      pen.fill();
    }
    ctx.globalAlpha = opacity;
    softMask(ctx, layer, blur);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(width, width),
    new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = floor - 0.0005;
  return shadow;
}
