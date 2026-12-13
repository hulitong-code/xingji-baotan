import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { isValidGlb } from '../game/xiaomo-a2bbd5c1/glb.js';

const root = new URL('../game/xiaomo-a2bbd5c1/', import.meta.url);
const file = await readFile(new URL('xiaomo-a2bbd5c1.glb', root));
const bytes = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);
assert.ok(isValidGlb(bytes), '模型必须是完整的 GLB 2.0');
assert.equal(isValidGlb(new TextEncoder().encode('<html>fallback</html>').buffer), false, '不能把 HTML 回退页当模型');
const jsonLength = file.readUInt32LE(12);
assert.equal(file.toString('ascii', 16, 20), 'JSON');
const gltf = JSON.parse(file.subarray(20, 20 + jsonLength).toString('utf8').trim());
assert.ok(gltf.meshes?.length > 0, '模型必须包含网格');
assert.ok(gltf.materials?.length > 0 && gltf.textures?.length > 0, '模型必须包含贴图材质');
assert.ok(gltf.images?.every((image) => Number.isInteger(image.bufferView)), '贴图应嵌入 GLB');
const viewer = await readFile(new URL('preview.js', root), 'utf8');
assert.match(viewer, /xiaomo-a2bbd5c1\.glb/);
for (const asset of ['vendor/three/three.module.min.js', 'vendor/three/three.core.min.js', 'vendor/addons/controls/OrbitControls.js', 'vendor/addons/loaders/GLTFLoader.js', 'vendor/addons/utils/BufferGeometryUtils.js']) await readFile(new URL(asset, root));
console.log('小貘 GLB、内嵌贴图、HTML 回退防护与预览依赖检查通过');

const { createHash } = await import('node:crypto');
const sha = data => createHash('sha256').update(data).digest('hex');
assert.equal(sha(file), 'a2bbd5c18abe951cafb73478e0e438dec86d71e4b50762b097032510acc9162a');
const html = await readFile(new URL('index.html', root), 'utf8');
const classic = await readFile(new URL('classic.html', root), 'utf8');
assert.match(classic, /preview\.js/);
assert.match(html, /studio\.js/);
for (const asset of ['studio.css', 'light.js']) await readFile(new URL(asset, root));
const studio = await readFile(new URL('studio.js', root), 'utf8');
const [, name, digest] = studio.match(/(xiaomo-studio-([0-9a-f]{10})\.glb)/);
const hd = await readFile(new URL(name, root));
assert.ok(isValidGlb(hd.buffer.slice(hd.byteOffset, hd.byteOffset + hd.length)));
assert.equal(sha(hd).slice(0, 10), digest);
assert.ok(hd.length < 50_000_000);
const content = JSON.parse(hd.toString('utf8', 20, 20 + hd.readUInt32LE(12)));
const [body, groom, eyes] = ['Xiaomo', 'Groom', 'Eyes'].map(name =>
  content.meshes[content.nodes.find(node => node.name === name).mesh].primitives[0]
);
assert.equal(content.accessors[body.indices].count, gltf.accessors[0].count);
assert.ok(Number.isInteger(body.attributes.TANGENT));
assert.equal(content.accessors[groom.attributes.POSITION].count, 213232 * 3);
assert.ok(content.accessors[eyes.indices].count > 0);
assert.ok(content.images.every(image => image.uri == null && content.bufferViews[image.bufferView]));
assert.ok(content.materials[body.material].occlusionTexture && content.materials[body.material].emissiveTexture);
for (const view of ['full', 'face', 'armor', 'arm']) assert.ok(html.includes('data-view="' + view + '"'));
console.log('小貘高清模型、原版校验值、毛发、眼睛、材质和镜头入口检查通过');
