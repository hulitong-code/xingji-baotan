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
