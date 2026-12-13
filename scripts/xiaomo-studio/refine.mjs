import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import jpg from 'jpeg-js';
import { PNG } from 'pngjs';
const [dir, aoFile, output = '.'] = process.argv.slice(2);
if (!dir || !aoFile) throw Error('Usage: node refine.mjs viewer-dir ao.bin [output-dir]');
const T = await import(pathToFileURL(path.resolve(dir, 'vendor/three/three.module.min.js')));
const source = readFileSync(path.join(dir, 'xiaomo-a2bbd5c1.glb'));
const sha = (x) => createHash('sha256').update(x).digest('hex');
if (sha(source) !== 'a2bbd5c18abe951cafb73478e0e438dec86d71e4b50762b097032510acc9162a')
  throw Error('unexpected base mesh');
const size = source.readUInt32LE(12),
  model = JSON.parse(source.subarray(20, 20 + size));
const views = model.bufferViews.map((e) =>
  source.subarray(28 + size + e.byteOffset, 28 + size + e.byteOffset + e.byteLength),
);
const floats = (x) => new Float32Array(x.buffer, x.byteOffset, x.length / 4);
const pos = floats(views[1]),
  uv = floats(views[2]),
  norm = floats(views[3]);
const ids = new Uint32Array(views[0].buffer, views[0].byteOffset, views[0].length / 4);
const occl = floats(readFileSync(aoFile));
if (
  occl.length * 3 !== pos.length ||
  sha(Buffer.from(occl.buffer, occl.byteOffset, occl.byteLength)) !==
    '6a938990b4e8bed7085c78f740b311b8a92ebf3a2967d4699e22cdcbf57fd039'
)
  throw Error('Bad AO input');
const albedo = jpg.decode(views[4]),
  orm = jpg.decode(views[5]);
const N = orm.width,
  base = albedo.data,
  channels = orm.data;
const prim = model.meshes[0].primitives[0],
  material = model.materials[0],
  P = material.pbrMetallicRoughness;
let seed = 284707;
function random() {
  seed = (1664525 * seed + 1013904223) >>> 0;
  return seed / 4294967296;
}
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smooth = (a, b, x) => {
  const v = clamp((x - a) / (b - a));
  return v * v * (3 - 2 * v);
};
const byte = (x) => Math.round(clamp(x) * 255);
const px = (u, v) => 4 * (clamp(Math.floor(v * N), 0, N - 1) * N + clamp(Math.floor(u * N), 0, N - 1));
const cv = new T.Color();
const V = T.Vector3;
function attr(arr, dim, type, normalize = false, bounds = false) {
  const id = views.push(Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength)) - 1;
  model.bufferViews.push({ target: 34962, buffer: 0 });
  const acc = { bufferView: id, componentType: type, count: arr.length / dim, type: 'VEC' + dim };
  if (normalize) acc.normalized = true;
  if (bounds) {
    acc.min = Array(dim).fill(Infinity);
    acc.max = Array(dim).fill(-Infinity);
    for (let i = 0; i < arr.length; i++) {
      const k = i % dim;
      acc.min[k] = Math.min(acc.min[k], arr[i]);
      acc.max[k] = Math.max(acc.max[k], arr[i]);
    }
  }
  return model.accessors.push(acc) - 1;
}
const g = new T.BufferGeometry();
g.setAttribute('position', new T.BufferAttribute(pos, 3));
g.setAttribute('normal', new T.BufferAttribute(norm, 3));
g.setAttribute('uv', new T.BufferAttribute(uv, 2));
g.setIndex(new T.BufferAttribute(ids, 1));
g.computeTangents();
const tan = g.getAttribute('tangent').array;
for (let i = 0; i < tan.length; i += 4) {
  if (!(Math.hypot(tan[i], tan[i + 1], tan[i + 2]) > 0.99)) {
    const n = new V().fromArray(norm, (i / 4) * 3);
    const t = new V(1, 0, 0);
    if (Math.abs(n.x) > 0.9) t.set(0, 1, 0);
    t.cross(n).normalize().toArray(tan, i);
    tan[i + 3] = 1;
  }
}
prim.attributes.TANGENT = attr(tan, 4, 5126);
function skin(x, y, z, r, m) {
  const q = z + 0.0114,
    Q = Math.abs(q);
  if (y > 0.206 && Q < 0.162) {
    if (x > 0.099 && ((Q - 0.048) / 0.016) ** 2 + ((y - 0.366) / 0.015) ** 2 < 1) return 2;
    if (x > 0.196 && (q / 0.031) ** 2 + ((y - 0.336) / 0.019) ** 2 < 1) return 3;
    if (x > 0.144 && (q / 0.042) ** 2 + ((y - 0.29) / 0.017) ** 2 < 1) return 4;
    if (m < 0.35) return 1;
  }
  if (
    m < 0.35 &&
    r > 0.73 &&
    ((y < -0.071 && Q < 0.27) || (q < -0.19 && y < 0.21)) &&
    !(y < -0.45 && x > 0.058)
  )
    return 5;
  return 0;
}
const packed = Buffer.alloc(channels.length, 255),
  lights = Buffer.alloc(channels.length),
  covered = new Uint8Array(N * N);
const setMaterial = (i, x, y, z, ao) => {
  const R = base[i],
    G = base[i + 1],
    B = base[i + 2];
  const m = channels[i + 2] / 255,
    r = channels[i + 1] / 255;
  let zone = skin(x, y, z, r, m);
  let metal = m,
    rough = r;
  const q = z + 0.0114,
    d = Math.hypot(q, y - 0.05855);
  if (x > 0.193 && (q / 0.034) ** 2 + ((y - 0.336) / 0.023) ** 2 < 1 && R < 105) zone = 3;
  if (x > 0.133 && (q / 0.052) ** 2 + ((y - 0.288) / 0.024) ** 2 < 1 && R < 151) zone = 4;
  const amber = R > B + 50 && R > G + 8 && R > 135;
  const core = x > 0.18 && d < 0.052 && amber,
    ring = x > 0.17 && d > 0.047 && d < 0.063 && B > R + 23;
  const detail =
    amber &&
    ((x > 0.1 && q > 0.36) ||
      (y < -0.23 && x > 0.025) ||
      (x > 0.18 && Math.abs(y - 0.183) < 0.023 && Math.abs(q) < 0.034));
  if (zone === 1 || zone === 5) {
    metal = 0;
    rough = 0.84 + r * 0.075;
  } else if (zone === 2 || zone === 3 || zone === 4) {
    metal = 0;
    rough = zone === 2 ? 0.29 : zone === 3 ? 0.565 : 0.674;
  } else if (core || ring || detail) {
    // Luminous amber lenses, with a thin cyan status ring at the rim.
    metal = core ? 0.17 : ring ? 0.285 : 0.5;
    rough = core ? 0.165 : ring ? 0.25 : 0.26;
    if (ring) {
      const t = 0.12 + 0.88 * Math.exp(-(((d - 0.054) / 0.0019) ** 2));
      lights[i] = byte(0.18 * t);
      lights[i + 1] = byte(0.76 * t);
      lights[i + 2] = byte(t);
    } else {
      const size = 0.0046;
      const cellZ = q / size,
        cellY = (y - 0.05855) / size;
      const row = Math.round(cellY / 1.5);
      const dz = cellZ / Math.sqrt(3) - (row % 2) * 0.5;
      const u = Math.abs(dz - Math.round(dz)) * Math.sqrt(3),
        v = Math.abs(cellY - 1.5 * row);
      const edge = Math.max(u / Math.sqrt(0.75), v + u / Math.sqrt(3));
      const power = core
        ? (0.66 + 0.34 * clamp(0.5 + (0.059 - y) * 11)) * (1 - 0.24 * smooth(0.835, 1, edge))
        : 0.46;
      lights[i] = byte(power);
      lights[i + 1] = byte(power * (core ? 0.41 : 0.49));
      lights[i + 2] = byte(power * 0.085);
    }
  } else {
    const lightPaint = smooth(113, 176, Math.min(R, G, B));
    metal = clamp(m * 0.92 * (1 - lightPaint * 0.89), 0.015, 0.94);
    rough = clamp(0.225 + r * 0.5 + lightPaint * 0.082, 0.25, 0.86);
  }
  lights[i + 3] = 255;
  const noise = (random() + random() - 1) * (zone === 3 ? 0.185 : 0.066);
  if (zone === 4) ao *= 0.58;
  packed[i] = byte(0.16 + 0.84 * ao);
  packed[i + 1] = byte(rough + noise);
  packed[i + 2] = byte(metal);
  covered[i / 4] = 1;
};
const hairPos = [],
  hairColor = [],
  hairNormal = [];
const p = new V(),
  n = new V(),
  v = new V(),
  l = new V(),
  w = new V(),
  axis = new V(),
  tmp = new V();
const put = (v, n, c, shade) => {
  hairPos.push(v.x, v.y, v.z);
  hairNormal.push(n.x, n.y, n.z);
  hairColor.push(byte(c.r * shade), byte(c.g * shade), byte(c.b * shade), 255);
};
function groom(i, zone, ao) {
  const { x, y, z } = p,
    q = z + 0.0114,
    Q = Math.abs(q),
    head = zone === 1;
  const eye = Math.hypot(Q - 0.048, y - 0.366);
  const cheek = clamp((Q - 0.055) * 16);
  const ear = y > 0.404 && Q > 0.065 && base[i] < 106;
  const muzzle = clamp((x - 0.134) * 21);
  const tail = x < -0.185 && y < -0.12;
  const s = q < 0 ? -1 : 1;
  let len;
  if (head) {
    const top = smooth(0.367, 0.46, y);
    l.set(-0.46, -0.85 + top * 1.56, s * (0.34 + cheek * 0.24));
    if (x > 0.075) l.x -= 0.3;
    if (ear) l.set(-0.22, 0.9, s * 0.42);
    len =
      (0.007 + 0.005 * cheek + 0.0018 * top) *
      (1 - 0.63 * muzzle) *
      (0.36 + 0.64 * smooth(0.017, 0.045, eye));
    if (ear) len = 0.0068;
  } else {
    l.set(-0.13, -1, 0.12 * s);
    if (q < -0.22 && y > -0.125) l.set(0.12, -0.86, -0.63);
    if (y < -0.365) l.x = 0.52;
    if (tail) l.set(-0.7, -0.5, s * 0.55);
    len = y < -0.38 ? 0.0075 : 0.0125;
  }
  // Near-parallel fibres form flowing clumps, with shorter hair around the muzzle.
  len *= (0.56 + random() * 0.75) * (random() < 0.024 ? 1.48 : 1);
  l.x += 0.11 * Math.sin(195 * z + 113 * y);
  l.z += 0.14 * Math.sin(185 * x + 91 * y);
  l.y += 0.095 * Math.sin(92 * x - 118 * z);
  l.addScaledVector(n, -n.dot(l));
  if (l.lengthSq() < 0.002) l.set(0, 0, 1).cross(n);
  l.normalize();
  w.crossVectors(l, n).normalize();
  l.addScaledVector(w, (random() - 0.5) * 0.45).normalize();
  w.crossVectors(l, n).normalize();
  const tilt = 0.185 + random() * 0.25;
  const radius =
    (head ? 0.00049 : 0.00058) * (0.72 + random() * 0.65) * (0.6 + 0.4 * smooth(0.0025, 0.006, len));
  cv.setRGB(base[i] / 255, base[i + 1] / 255, base[i + 2] / 255, T.SRGBColorSpace);
  const shade = (0.47 + 0.53 * ao) * (0.72 + random() * 0.46);
  const soot = cv.g < 0.15;
  const tip = soot ? 1.45 : 1.1;
  axis
    .copy(n)
    .addScaledVector(w, (random() - 0.5) * 0.33)
    .normalize();
  const lift = (random() - 0.68) * 0.00044;
  tmp.copy(p).addScaledVector(n, lift);
  put(v.copy(tmp).addScaledVector(w, -radius), axis, cv, shade * 0.76);
  put(v.copy(tmp).addScaledVector(w, radius), axis, cv, shade * 0.76);
  put(
    v
      .copy(p)
      .addScaledVector(l, len)
      .addScaledVector(n, len * tilt),
    axis,
    cv,
    shade * tip,
  );
}
const aP = new V(),
  bP = new V(),
  cP = new V(),
  cross = new V(),
  edge = new V(),
  aN = new V(),
  bN = new V(),
  cN = new V();
for (let j = 0; j < ids.length; j += 3) {
  const a = ids[j],
    b = ids[j + 1],
    c = ids[j + 2];
  const ax = uv[2 * a] * N - 0.5,
    ay = uv[2 * a + 1] * N - 0.5;
  const bx = uv[2 * b] * N - 0.5,
    by = uv[2 * b + 1] * N - 0.5,
    cx = uv[2 * c] * N - 0.5,
    cy = uv[2 * c + 1] * N - 0.5;
  const det = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  aP.fromArray(pos, a * 3);
  bP.fromArray(pos, b * 3);
  cP.fromArray(pos, c * 3);
  aN.fromArray(norm, a * 3);
  bN.fromArray(norm, b * 3);
  cN.fromArray(norm, c * 3);
  const minX = Math.max(0, Math.ceil(Math.min(ax, bx, cx))),
    maxX = Math.min(N - 1, Math.floor(Math.max(ax, bx, cx)));
  const minY = Math.max(0, Math.ceil(Math.min(ay, by, cy))),
    maxY = Math.min(N - 1, Math.floor(Math.max(ay, by, cy)));
  if (Math.abs(det) > 1e-7)
    for (let y = minY; y <= maxY; y++)
      for (let x = minX; x <= maxX; x++) {
        const u = ((x - ax) * (cy - ay) - (y - ay) * (cx - ax)) / det,
          t = ((y - ay) * (bx - ax) - (x - ax) * (by - ay)) / det,
          k = 1 - u - t;
        if (u < 0 || t < 0 || k < 0) continue;
        p.copy(aP).multiplyScalar(k).addScaledVector(bP, u).addScaledVector(cP, t);
        setMaterial(4 * (y * N + x), p.x, p.y, p.z, occl[a] * k + occl[b] * u + occl[c] * t);
      }
  const area = 0.5 * cross.subVectors(bP, aP).cross(edge.subVectors(cP, aP)).length();
  const count = Math.floor(area * (aP.y > 0.206 ? 468000 : 166000) + random());
  for (let it = 0; it < count; it++) {
    const rad = Math.sqrt(random()),
      k = 1 - rad,
      u = rad * random(),
      t = rad - u;
    const i = px(
      uv[2 * a] * k + uv[2 * b] * u + uv[2 * c] * t,
      uv[2 * a + 1] * k + uv[2 * b + 1] * u + uv[2 * c + 1] * t,
    );
    p.copy(aP).multiplyScalar(k).addScaledVector(bP, u).addScaledVector(cP, t);
    const zone = skin(p.x, p.y, p.z, channels[i + 1] / 255, channels[i + 2] / 255);
    if ((zone !== 1 && zone !== 5) || p.y < -0.486) continue;
    n.copy(aN).multiplyScalar(k).addScaledVector(bN, u).addScaledVector(cN, t).normalize();
    groom(i, zone, occl[a] * k + occl[b] * u + occl[c] * t);
  }
}
console.log('Fibre count', hairPos.length / 9);
// Pad the UV islands before generating mipmaps.
for (let pass = 1; pass <= 10; pass++)
  for (let k = 0; k < covered.length; k++) {
    if (covered[k]) continue;
    let s = k - 1;
    if (!(covered[s] && covered[s] <= pass)) s = k + 1;
    if (!(covered[s] && covered[s] <= pass)) s = k + N;
    if (!(covered[s] && covered[s] <= pass)) s = k - N;
    if (!(covered[s] && covered[s] <= pass)) continue;
    covered[k] = pass + 1;
    for (let i = 0; i < 3; i++) {
      packed[k * 4 + i] = packed[s * 4 + i];
      lights[k * 4 + i] = lights[s * 4 + i];
    }
  }
for (let i = 3; i < lights.length; i += 4) lights[i] = 255;
const encode = (data) => PNG.sync.write({ width: N, height: N, data }, { colorType: 2, deflateLevel: 8 });
views[5] = encode(packed);
model.images[1] = { bufferView: 5, mimeType: 'image/png', name: 'Occlusion · Roughness · Metallic' };
material.occlusionTexture = { index: 1, strength: 0.87 };
model.images.push({ bufferView: views.length, mimeType: 'image/png', name: 'Amber and cyan indicators' });
model.bufferViews.push({ buffer: 0 });
views.push(encode(lights));
model.textures.push({ source: 3 });
material.emissiveTexture = { index: 3 };
material.emissiveFactor = [1, 1, 1];
material.name = 'Xiaomo • ceramic and graphite';
material.normalTexture.scale = 0.82;
model.meshes[0].name = 'Xiaomo';
model.nodes[0].name = 'Xiaomo';
// Store all features as standard glTF attributes so the file opens in other viewers.
for (let i = 0; i < 4; i++) model.bufferViews[i].target = i === 0 ? 34963 : 34962;
model.extensionsUsed = ['KHR_mesh_quantization'];
model.extensionsRequired = ['KHR_mesh_quantization'];
const hpos = new Int16Array((hairPos.length / 3) * 4),
  hn = new Int8Array(hpos.length);
const lo = [32767, 32767, 32767],
  hi = [-32767, -32767, -32767];
for (let i = 0; i < hairPos.length; i++) {
  const j = Math.floor(i / 3) * 4 + (i % 3);
  hpos[j] = Math.round(hairPos[i] * 32767);
  hn[j] = Math.round(hairNormal[i] * 127);
  lo[i % 3] = Math.min(lo[i % 3], hpos[j]);
  hi[i % 3] = Math.max(hi[i % 3], hpos[j]);
}
const hpID = attr(hpos, 4, 5122, true),
  hnID = attr(hn, 4, 5120, true);
for (let id of [hpID, hnID]) {
  const a = model.accessors[id];
  a.type = 'VEC3';
  model.bufferViews[a.bufferView].byteStride = id === hpID ? 8 : 4;
}
model.accessors[hpID].min = lo;
model.accessors[hpID].max = hi;
const hairMesh = {
  name: 'Groom • guard hairs',
  primitives: [
    {
      attributes: {
        POSITION: hpID,
        NORMAL: hnID,
        COLOR_0: attr(new Uint8Array(hairColor), 4, 5121, true),
      },
      material: 1,
      mode: 4,
    },
  ],
};
model.nodes.push({ name: 'Groom', mesh: model.meshes.push(hairMesh) - 1 });
model.nodes[0].children = [1];
model.nodes[0].rotation = [0, -Math.SQRT1_2, 0, Math.SQRT1_2];
model.materials.push({
  name: 'Panda fur',
  pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.92 },
  doubleSided: false,
});
// Small convex lenses and layered, radially striated irises fitted to the eye sockets.
{
  const positions = [],
    normals = [],
    colors = [],
    indices = [];
  const radial = 30,
    angular = 96;
  for (const side of [1, -1]) {
    const start = positions.length / 3;
    const center = new V(0.1278, 0.3656, -0.0114 + side * 0.0476);
    const normal = new V(1, 0.047, side * 0.18).normalize();
    const horiz = new V(-normal.z, 0, normal.x).normalize();
    const vert = horiz.clone().cross(normal).normalize();
    for (let r = 0; r <= radial; r++)
      for (let k = 0; k < angular; k++) {
        const t = r / radial,
          theta = (2 * Math.PI * k) / angular;
        const u = t * Math.cos(theta),
          v = t * Math.sin(theta);
        const x = u * 0.0114,
          y = v * 0.01145;
        const depth = 0.00155 - 0.0055 * t * t;
        const local = center
          .clone()
          .addScaledVector(horiz, x)
          .addScaledVector(vert, y)
          .addScaledVector(normal, depth);
        const no = normal
          .clone()
          .addScaledVector(horiz, u * 0.95)
          .addScaledVector(vert, v * 0.95)
          .normalize();
        positions.push(...local.toArray());
        normals.push(...no.toArray());
        const dist = Math.hypot(u + 0.094 * side, v - 0.018);
        const rim = smooth(0.65, 0.78, dist),
          pupil = smooth(0.535, 0.592, dist);
        const iris =
          (0.5 + random() * 0.27 + 0.16 * Math.sin(theta * 29) + 0.1 * Math.sin(theta * 39)) *
          (1 - 0.46 * v) *
          (1 - rim) *
          pupil;
        const white = smooth(0.82, 0.89, dist) * clamp(1.1 - t * 0.62 - v * 0.22);
        const R = 0.0035 + iris * 0.109 + white * 0.61,
          G = 0.0037 + iris * 0.049 + white * 0.562,
          B = 0.0042 + iris * 0.019 + white * 0.502;
        colors.push(byte(R), byte(G), byte(B), 255);
        if (r > 0) {
          const a = start + (r - 1) * angular + k,
            b = start + (r - 1) * angular + ((k + 1) % angular);
          if (r > 1) indices.push(a, b, b + angular);
          indices.push(a, b + angular, a + angular);
        }
      }
  }
  const idx = new Uint16Array(indices);
  const idxView = views.push(Buffer.from(idx.buffer)) - 1;
  model.bufferViews.push({ buffer: 0, target: 34963 });
  const acc =
    model.accessors.push({
      bufferView: idxView,
      componentType: 5123,
      count: idx.length,
      type: 'SCALAR',
    }) - 1;
  const mat =
    model.materials.push({
      name: 'Cornea • amber iris',
      pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.136 },
    }) - 1;
  const mesh =
    model.meshes.push({
      name: 'Eyes',
      primitives: [
        {
          attributes: {
            POSITION: attr(new Float32Array(positions), 3, 5126, false, true),
            NORMAL: attr(new Float32Array(normals), 3, 5126),
            COLOR_0: attr(new Uint8Array(colors), 4, 5121, true),
          },
          indices: acc,
          material: mat,
          mode: 4,
        },
      ],
    }) - 1;
  model.nodes[0].children.push(model.nodes.push({ name: 'Eyes', mesh }) - 1);
}

model.asset.generator = 'Xiaomo Studio / Tripo base mesh';
let length = 0;
const parts = [];
const pad = (bytes, value = 0) =>
  Buffer.concat([bytes, Buffer.alloc((4 - (bytes.length % 4)) % 4, value)]);
for (let i = 0; i < views.length; i++) {
  let buf = views[i];
  model.bufferViews[i].byteOffset = length;
  model.bufferViews[i].byteLength = buf.length;
  buf = pad(buf);
  parts.push(buf);
  length += buf.length;
}
model.buffers[0].byteLength = length;
const json = pad(Buffer.from(JSON.stringify(model)), 32);
const hdr = Buffer.alloc(20);
hdr.write('glTF');
hdr.writeUInt32LE(2, 4);
hdr.writeUInt32LE(length + 28 + json.length, 8);
hdr.writeUInt32LE(json.length, 12);
hdr.write('JSON', 16);
const end = Buffer.alloc(8);
end.writeUInt32LE(length);
end.write('BIN', 4);
const result = Buffer.concat([hdr, json, end, ...parts]);
const digest = sha(result);
const filename = path.join(output, 'xiaomo-studio-' + digest.slice(0, 10) + '.glb');
console.log(filename, digest, result.length);

const validator = (await import('gltf-validator')).default;
const report = await validator.validateBytes(new Uint8Array(result));
console.log(JSON.stringify(report.issues).slice(0, 1200));
if (report.issues.numErrors) throw Error('Invalid asset');

if (!existsSync(filename)) writeFileSync(filename, result, { flag: 'wx' });
else if (sha(readFileSync(filename)) !== digest) throw Error('Existing file differs');
