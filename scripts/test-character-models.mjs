import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { isValidGlb } from '../game/xiaomo-a2bbd5c1/glb.js';

const root = new URL('../game/', import.meta.url);
const index = await readFile(new URL('index.html', root), 'utf8');
const controller = await readFile(new URL('characters/viewer.mjs', root), 'utf8');
const models = new Set();
for (const [id, name] of [['duyu','杜宇'], ['dakui','大魁'], ['xiaomo','小貘']]) {
  const panel = index.split('<details class="figure" id="' + id + '">')[1]?.split('</details>')[0];
  assert.ok(panel?.includes(name) && panel.includes('data-model="' + id + '"'), name + ' 应有独立展台');
  assert.ok(controller.includes(id + ': {'));
  const asset = ext => readFile(new URL('characters/models/' + id + ext, root));
  for (const ext of ['.webp', '-face.webp']) {
    assert.equal((await asset(ext)).toString('ascii',8,12), 'WEBP');
  }
  const bytes = await asset('.glb');
  assert.ok(isValidGlb(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset + bytes.byteLength)));
  const gltf = JSON.parse(bytes.toString('utf8',20,20 + bytes.readUInt32LE(12)));
  assert.equal(gltf.meshes.length,1);
  assert.equal(gltf.nodes.length,1);
  assert.equal(gltf.nodes[0].name,id);
  assert.ok(!gltf.buffers[0].uri);
  assert.ok(gltf.images.length && gltf.images.every(img => Number.isInteger(img.bufferView)));
  for (const mesh of gltf.meshes[0].primitives) {
    const attr = mesh.attributes;
    for (const property of ['POSITION','NORMAL','TEXCOORD_0']) {
      const accessor = gltf.accessors[attr[property]];
      assert.equal(accessor.componentType,5126);
      assert.ok(!gltf.bufferViews[accessor.bufferView].byteStride);
    }
    assert.ok([5123,5125].includes(gltf.accessors[mesh.indices].componentType));
    assert.ok(Number.isInteger(gltf.materials[mesh.material].pbrMetallicRoughness.baseColorTexture.index));
  }
  models.add(gltf.nodes[0].name);
}
assert.equal(models.size,3);
console.log('三个人物的独立入口、内嵌贴图、网格属性和静态预览检查通过');
