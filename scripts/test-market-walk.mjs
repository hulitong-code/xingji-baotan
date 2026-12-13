import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { places, district } from '../game/market/places.mjs';
import { createRouter, minX, maxX, minZ, maxZ, radius, meters } from '../game/market/routes.mjs';

// 沿导航折线每厘米独立采样，验证杜宇的整个人物碰撞体都能通过。
function verify(route, obstacles, start, end) {
  assert(route.length>=2, '应存在路线');
  assert.deepEqual(route[0],start);
  assert.deepEqual(route.at(-1),end);
  let total=0;
  for (let i=1;i<route.length;i++) {
    const a=route[i-1], b=route[i];
    const length=Math.hypot(a.x-b.x,a.z-b.z);
    total+=length;
    const samples=Math.max(1,Math.ceil(length*meters*100));
    for (let j=0;j<=samples;j++) {
      const x=a.x+(b.x-a.x)*j/samples, z=a.z+(b.z-a.z)*j/samples;
      assert(x>=minX && x<=maxX && z>=minZ && z<=maxZ,'越过地图边界');
      for (const o of obstacles) {
        const dx=Math.abs(x-o.x), dz=Math.abs(z-o.z);
        const gap=o.r==null ? Math.hypot(Math.max(0,dx-o.w/2),Math.max(0,dz-o.d/2)) : Math.hypot(dx,dz)-o.r;
        assert(gap>=radius-1e-6,'障碍物间距不足 '+JSON.stringify({x,z,gap,o}));
      }
    }
  }
  return total;
}
assert.deepEqual([minX,maxX,minZ,maxZ,meters],[-154,154,-154,146,1.25]);
assert(Math.abs(radius*meters-.34)<1e-6);
const nw={x:-154,z:-154}, se={x:154,z:146};
const direct=createRouter([]);
assert.deepEqual(direct(nw,se),[nw,se]);
assert.deepEqual(direct({x:155,z:1},nw),[]);
const start={x:-7,z:0}, end={x:7,z:0};
for (const obstacle of [{x:0,z:0,w:4,d:6},{x:0,z:0,r:3},{x:.24,z:.25,w:.01,d:6}]) {
  const obstacles=[obstacle];
  const find=createRouter(obstacles);
  const route=find(start,end);
  const length=verify(route,obstacles,start,end);
  assert(length>14 && length<19 && route.length<=8,'障碍绕行距离过长或拐点过密');
  verify(find(end,start),obstacles,end,start);
  assert.deepEqual(find(start,{x:0,z:0}),[]);
  assert.deepEqual(find({x:0,z:0},end),[]);
}
const blocks=[{x:0,z:0,w:4,d:4},{x:6,z:0,r:1.5}];
const around=createRouter(blocks);
for (const from of [{x:-2-radius,z:.1},{x:-2-radius,z:-2},{x:7.5+radius,z:0}]) {
  const to={x:from.x<0?9:-6,z:.1};
  verify(around(from,to),blocks,from,to);
}
const wall=[{x:.25,z:0,w:.008,d:320}];
assert.deepEqual(createRouter(wall)(nw,se),[],'封闭边界不能绕行或穿过薄墙');
const closed=[{x:0,z:-3,w:6,d:.1},{x:0,z:3,w:6,d:.1},{x:-3,z:0,w:.1,d:6},{x:3,z:0,w:.1,d:6}];
assert.deepEqual(createRouter(closed)({x:0,z:0},end),[],'封闭院落不可达');
const gap=[{x:0,z:-3,w:2,d:5},{x:0,z:3,w:2,d:5}];
assert.deepEqual(createRouter(gap)(start,end),[start,end],'一米宽的通道应可直行');
const city=[{x:125,z:82,w:2,d:25},{x:123,z:72,r:7},{x:127,z:96,r:2}];
const outer={x:108,z:82}, destination={x:142,z:82};
verify(createRouter(city)(outer,destination),city,outer,destination);
assert.deepEqual(places.map(p=>p.name),['中央市场','飞船港口','旧酒吧','大魁安全屋','旧物回收店','废旧居民楼']);
assert.equal(new Set(places.map(p=>p.id)).size,6);
for(const p of places)assert.equal(district(p),p);
const base=new URL('../game/market/',import.meta.url);
assert.match(await readFile(new URL('../index.html',base),'utf8'),/href="\.\/market\/"/);
for (const name of ['yinglong','terminal','../characters/models/duyu-rig']){
  const buf=await readFile(new URL(name+'.glb',base));
  assert.equal(buf.toString('ascii',0,4),'glTF');
  assert.equal(buf.readUInt32LE(4),2);
  assert.equal(buf.readUInt32LE(8),buf.length);
  assert.equal(buf.toString('ascii',16,20),'JSON');
  const gltf=JSON.parse(buf.toString('utf8',20,20+buf.readUInt32LE(12)));
  assert.ok(gltf.meshes?.length>0 && gltf.buffers.every(b=>!b.uri));
  assert.ok(gltf.images?.length>0 && gltf.images.every(i=>Number.isInteger(i.bufferView)));
  if(name.endsWith('duyu-rig')){
    for(const clip of ['idle','walk','run'])assert.ok(gltf.animations.some(a=>a.name===clip));
  }
}
console.log('市场星六个地标、地图入口、碰撞绕行、边界、模型和动作检查通过。');
