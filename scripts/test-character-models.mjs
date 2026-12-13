import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { isValidGlb } from '../game/xiaomo-a2bbd5c1/glb.js';

const root = new URL('../game/', import.meta.url);
const index = await readFile(new URL('index.html', root), 'utf8');
const controller = await readFile(new URL('characters/viewer.mjs', root), 'utf8');
const models = new Set();

// 原模型和绑定版都必须是独立可加载的 GLB，属性按展厅渲染器支持的格式紧密排列。
function inspect(bytes, id) {
  assert.ok(isValidGlb(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)));
  const end = 20 + bytes.readUInt32LE(12);
  const gltf = JSON.parse(bytes.toString('utf8', 20, end));
  assert.equal(bytes.readUInt32LE(end + 4), 0x004e4942);
  const binary = bytes.subarray(end + 8);
  assert.equal(binary.length, bytes.readUInt32LE(end));
  assert.equal(gltf.meshes.length, 1);
  assert.equal(gltf.nodes[0].name, id);
  assert.equal(gltf.nodes[0].mesh, 0);
  assert.ok(!gltf.buffers[0].uri);
  assert.ok(gltf.images.length && gltf.images.every(img => Number.isInteger(img.bufferView)));
  for (const view of gltf.bufferViews) {
    assert.equal(view.buffer, 0);
    assert.ok(view.byteLength > 0 && (view.byteOffset ?? 0) + view.byteLength <= binary.length);
  }
  function values(i, type, allowed = [5126]) {
    const a = gltf.accessors[i];
    const view = gltf.bufferViews[a.bufferView];
    assert.ok(!view.byteStride && !a.sparse);
    assert.equal(a.type, type);
    assert.ok(allowed.includes(a.componentType));
    const ArrayType = {5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array}[a.componentType];
    const size = {SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16}[type];
    const length = a.count * size;
    const offset = a.byteOffset ?? 0;
    assert.ok(length > 0 && offset + length * ArrayType.BYTES_PER_ELEMENT <= view.byteLength);
    return new ArrayType(binary.buffer, binary.byteOffset + (view.byteOffset ?? 0) + offset, length);
  }
  assert.ok(gltf.meshes[0].primitives.length);
  for (const mesh of gltf.meshes[0].primitives) {
    const attr = mesh.attributes;
    const count = values(attr.POSITION, 'VEC3').length / 3;
    assert.equal(values(attr.NORMAL, 'VEC3').length, count * 3);
    assert.equal(values(attr.TEXCOORD_0, 'VEC2').length, count * 2);
    const indices = values(mesh.indices, 'SCALAR', [5123, 5125]);
    assert.ok(indices.length % 3 === 0 && indices.every(i => i < count));
    const texture = gltf.materials[mesh.material].pbrMetallicRoughness.baseColorTexture.index;
    assert.ok(Number.isInteger(texture) && gltf.images[gltf.textures[texture].source]);
  }
  return {gltf, values};
}

function checkRig({gltf, values}) {
  const {nodes, skins} = gltf;
  assert.equal(skins.length, 1);
  assert.equal(nodes[0].skin, 0);
  const {joints, skeleton, inverseBindMatrices} = skins[0];
  assert.ok(joints.length > 0 && joints.length <= 36);
  assert.equal(new Set(joints).size, joints.length);
  const roots = gltf.scenes[gltf.scene ?? 0].nodes;
  assert.ok(roots.includes(0) && roots.includes(skeleton));
  const positions = new Map();
  function visit(i, parent) {
    assert.ok(!positions.has(i), '骨骼层级存在循环或重复父节点');
    const node = nodes[i];
    // 当前导出器在绑定姿势仅使用平移，逆绑定矩阵应抵消关节的全局平移。
    assert.deepEqual(node.rotation ?? [0,0,0,1], [0,0,0,1]);
    assert.deepEqual(node.scale ?? [1,1,1], [1,1,1]);
    assert.equal(node.matrix, undefined);
    const position = parent.map((x,k) => x + (node.translation ?? [0,0,0])[k]);
    positions.set(i, position);
    for (const child of node.children ?? []) visit(child, position);
  }
  visit(skeleton, [0,0,0]);
  const inverse = values(inverseBindMatrices, 'MAT4');
  assert.equal(inverse.length, joints.length * 16);
  joints.forEach((i, slot) => {
    assert.ok(positions.has(i), '关节未接入骨骼树');
    const [x,y,z] = positions.get(i);
    const expected = [1,0,0,0, 0,1,0,0, 0,0,1,0, -x,-y,-z,1];
    assert.ok(expected.every((v,k) => Math.abs(inverse[slot*16+k] - v) < 1e-5), nodes[i].name + ' 逆绑定错误');
  });

  const used = new Set();
  for (const {attributes: attr} of gltf.meshes[0].primitives) {
    const slots = values(attr.JOINTS_0, 'VEC4', [5121, 5123]);
    const weights = values(attr.WEIGHTS_0, 'VEC4');
    assert.equal(slots.length, gltf.accessors[attr.POSITION].count * 4);
    assert.equal(weights.length, slots.length);
    for (let i = 0; i < slots.length; i += 4) {
      let sum = 0;
      for (let k = i; k < i + 4; k++) {
        assert.ok(slots[k] < joints.length && weights[k] >= 0 && weights[k] <= 1, '无效的关节编号或权重');
        if (weights[k] > 0) used.add(joints[slots[k]]);
        sum += weights[k];
      }
      assert.ok(Math.abs(sum - 1) < 1e-5, '顶点蒙皮权重之和不为 1');
    }
  }
  assert.deepEqual(used, new Set(joints), '存在未绑定顶点的关节');

  const durations = new Map();
  for (const clip of gltf.animations) {
    assert.ok(!durations.has(clip.name), '动作名称重复');
    const targets = new Set(), moving = new Set();
    let duration = 0;
    for (const {target, sampler} of clip.channels) {
      const {input, output, interpolation} = clip.samplers[sampler];
      const {node, path} = target;
      const label = [clip.name, nodes[node].name, path].join('/');
      assert.ok(used.has(node) && ['translation','rotation'].includes(path) && !targets.has(label), label);
      targets.add(label);
      assert.equal(interpolation ?? 'LINEAR', 'LINEAR');
      const times = values(input, 'SCALAR');
      assert.ok(times.length > 2 && times[0] === 0 && times.every((t,i) =>
        Number.isFinite(t) && (i === 0 || t > times[i-1])), label + ' 时间轴异常');
      duration = Math.max(duration, times.at(-1));
      const rotation = path === 'rotation';
      const frames = values(output, rotation ? 'VEC4' : 'VEC3');
      const size = rotation ? 4 : 3;
      assert.equal(frames.length, times.length * size);
      assert.ok(frames.every(Number.isFinite), label);
      for (let i = 0; i < frames.length; i += size) {
        const frame = frames.subarray(i, i + size);
        if (rotation) assert.ok(Math.abs(Math.hypot(...frame) - 1) < 1e-5, label + ' 四元数未归一化');
        // q 与 -q 表示同一个旋转。
        const sign = rotation && frame.reduce((sum,x,k) => sum + x*frames[k], 0) < 0 ? -1 : 1;
        const changed = frame.some((x,k) => Math.abs(sign*x - frames[k]) > 1e-5);
        if (i + size === frames.length) assert.ok(!changed, label + ' 首尾姿势不连续');
        if (changed && rotation) moving.add(nodes[node].name);
      }
    }
    assert.ok(moving.size > 0, clip.name + ' 缺少实际关节运动');
    if (clip.name === 'walk' || clip.name === 'run') {
      for (const limb of ['Thigh.R','Thigh.L','Shin.R','Shin.L','UpperArm.R','UpperArm.L']) {
        assert.ok(moving.has(limb), clip.name + ' 缺少肢体运动 ' + limb);
      }
    }
    durations.set(clip.name, duration);
  }
  assert.deepEqual([...durations.keys()].sort(), ['idle','run','walk']);
  assert.ok(durations.get('run') < durations.get('walk'), '跑步周期应短于步行');
}

for (const [id, name] of [['duyu','杜宇'], ['dakui','大魁'], ['xiaomo','小貘']]) {
  const panel = index.split('<details class="figure" id="' + id + '">')[1]?.split('</details>')[0];
  assert.ok(panel?.includes(name) && panel.includes('data-model="' + id + '"'), name + ' 应有独立展台');
  assert.ok(controller.includes(id + ': {'));
  const asset = ext => readFile(new URL('characters/models/' + id + ext, root));
  for (const ext of ['.webp', '-face.webp']) {
    assert.equal((await asset(ext)).toString('ascii',8,12), 'WEBP');
  }
  const {gltf} = inspect(await asset('.glb'), id);
  assert.equal(gltf.nodes.length, 1);
  models.add(gltf.nodes[0].name);
  checkRig(inspect(await asset('-rig.glb'), id));
}
assert.equal(models.size, 3);
console.log('三个人物的独立入口、内嵌贴图、网格、静态预览、骨骼蒙皮及待机、步行、跑步循环检查通过');
