/**
 * Deterministic cosine-weighted ambient accessibility for this single-mesh GLB.
 * Usage: node bake-ao.mjs model.glb ao.bin
 * Output: one little-endian float32 per vertex in the source POSITION order.
 * A value of one means unobstructed. The floor is excluded from the bake.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';

const [source, target] = process.argv.slice(2);
if (!source || !target) throw new Error('Usage: node bake-ao.mjs model.glb ao.bin');
const bytes = readFileSync(source);
assert.equal(
  createHash('sha256').update(bytes).digest('hex'),
  'a2bbd5c18abe951cafb73478e0e438dec86d71e4b50762b097032510acc9162a',
  'Unexpected source model',
);
const jsonEnd = 20 + bytes.readUInt32LE(12);
const gltf = JSON.parse(bytes.subarray(20, jsonEnd).toString('utf8'));
const bin = bytes.subarray(jsonEnd + 8);
const mesh = gltf.meshes[0].primitives[0];
function accessor(index, Type, size) {
  const a = gltf.accessors[index],
    v = gltf.bufferViews[a.bufferView];
  return new Type(bin.buffer, bin.byteOffset + (v.byteOffset || 0) + (a.byteOffset || 0), a.count * size);
}
const positions = accessor(mesh.attributes.POSITION, Float32Array, 3);
const normals = accessor(mesh.attributes.NORMAL, Float32Array, 3);
const indices = accessor(mesh.indices, Uint32Array, 1);
const count = positions.length / 3;
assert.equal(count, 28660);

// UV seams split vertices that must receive identical occlusion values.
const roots = new Map(),
  ids = new Uint32Array(count),
  unique = [],
  adjacent = [];
for (let i = 0; i < count; i++) {
  const key = [0, 1, 2].map((k) => Math.round(positions[3 * i + k] * 1e6)).join(',');
  if (!roots.has(key)) {
    roots.set(key, unique.length);
    unique.push(i);
    adjacent.push(new Set());
  }
  ids[i] = roots.get(key);
}
for (let i = 0; i < indices.length; i += 3) {
  for (let j = 0; j < 3; j++) {
    const a = ids[indices[i + j]],
      b = ids[indices[i + ((j + 1) % 3)]];
    if (a === b) continue;
    adjacent[a].add(b);
    adjacent[b].add(a);
  }
}

const directions = 128,
  pixels = 1152,
  center = pixels / 2;
const radius = Math.max(...unique.map((i) => Math.hypot(...positions.subarray(3 * i, 3 * i + 3))));
const scale = (center - 3) / radius;
const depth = new Float32Array(pixels * pixels);
const X = new Float64Array(count),
  Y = new Float64Array(count),
  Z = new Float64Array(count);
const blocked = new Float64Array(unique.length),
  total = new Float64Array(unique.length);
const step = Math.PI * (3 - Math.sqrt(5));

for (let direction = 0; direction < directions; direction++) {
  // A Fibonacci sphere approximates uniform samples over the full sphere.
  const angle = step * direction,
    ca = Math.cos(angle),
    sa = Math.sin(angle);
  const ny = 1 - (2 * (direction + 0.5)) / directions,
    r = Math.sqrt(1 - ny * ny);
  const nx = r * ca,
    nz = r * sa;
  for (let i = 0; i < count; i++) {
    const x = positions[3 * i],
      y = positions[3 * i + 1],
      z = positions[3 * i + 2];
    X[i] = center + scale * (sa * x - ca * z);
    Y[i] = center + scale * (-ny * ca * x + r * y - ny * sa * z);
    Z[i] = nx * x + ny * y + nz * z;
  }
  depth.fill(-Infinity);
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i],
      b = indices[i + 1],
      c = indices[i + 2];
    const u = X[a],
      v = Y[a],
      x1 = X[b] - u,
      x2 = X[c] - u,
      y1 = Y[b] - v,
      y2 = Y[c] - v;
    const det = x1 * y2 - y1 * x2;
    if (det <= 1e-9) continue; // outward-facing surface only
    const left = Math.ceil(Math.min(u, X[b], X[c])),
      right = Math.floor(Math.max(u, X[b], X[c]));
    const top = Math.ceil(Math.min(v, Y[b], Y[c])),
      bottom = Math.floor(Math.max(v, Y[b], Y[c]));
    const z0 = Z[a],
      dz1 = (Z[b] - z0) / det,
      dz2 = (Z[c] - z0) / det;
    for (let y = top; y <= bottom; y++) {
      const row = y * pixels;
      let s = (left - u) * y2 - (y - v) * x2,
        t = (y - v) * x1 - (left - u) * y1;
      for (let x = left; x <= right; x++, s += y2, t -= y1) {
        if (s < 0 || t < 0 || s + t > det) continue;
        const z = z0 + s * dz1 + t * dz2;
        if (z > depth[row + x]) depth[row + x] = z;
      }
    }
  }
  for (let j = 0; j < unique.length; j++) {
    const i = unique[j],
      k = 3 * i;
    const cosine = nx * normals[k] + ny * normals[k + 1] + nz * normals[k + 2];
    if (cosine <= 0) continue;
    total[j] += cosine;
    const p = Math.floor(X[i]) + pixels * Math.floor(Y[i]);
    // A conservative 2x2 depth test suppresses self-shadowing and silhouette noise.
    const z = Math.min(depth[p], depth[p + 1], depth[p + pixels], depth[p + pixels + 1]);
    const distance = z - Z[i];
    if (distance <= 0.0016) continue;
    const biasRamp = Math.min(1, (distance - 0.0016) / 0.0025);
    const falloff = 1 / (1 + (distance / 0.28) ** 2);
    blocked[j] += cosine * biasRamp * falloff;
  }
}

// A small bilateral pass smooths sampling noise without washing out panel edges.
const raw = blocked.map((value, j) => 1 - value / total[j]);
const result = raw.map((value, j) => {
  const i = 3 * unique[j];
  let sum = 0,
    weight = 0;
  for (const n of adjacent[j]) {
    const k = 3 * unique[n];
    const similarity = Math.max(
      0,
      normals[i] * normals[k] + normals[i + 1] * normals[k + 1] + normals[i + 2] * normals[k + 2],
    );
    const w = similarity ** 4;
    sum += raw[n] * w;
    weight += w;
  }
  return weight > 0.0001 ? 0.6 * value + (0.4 * sum) / weight : value;
});
const output = Buffer.alloc(count * 4);
for (let i = 0; i < count; i++) {
  const a = result[ids[i]];
  assert.ok(a >= 0 && a <= 1);
  output.writeFloatLE(a, 4 * i);
}
writeFileSync(target, output, { flag: 'wx' });
const sorted = result.slice().sort();
console.log({
  count,
  unique: unique.length,
  directions,
  bytes: output.length,
  sha256: createHash('sha256').update(output).digest('hex'),
  quantiles: [0, 0.01, 0.05, 0.1, 0.25, 0.5, 0.75, 0.99, 1].map((p) =>
    Number(sorted[Math.floor((sorted.length - 1) * p)].toFixed(5)),
  ),
});
