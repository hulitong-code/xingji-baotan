import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { buildIsland, batches } from './island.mjs';
import { buildBazaar } from './bazaar.mjs';
import { buildGroundwork } from './groundwork.mjs';
import { buildLanes } from './lanes.mjs';
import { buildBlocks } from './blocks.mjs';
import { buildGardens } from './gardens.mjs';
import { buildIndustrial } from './industrial.mjs';
import { buildTerraces } from './terraces.mjs';

const PI=Math.PI;
const slate=0x404b64, cyan=0x58eff3, paper=0xffeed5, saffron=0xffbd4f;
function port({scene,box,circle}) {
  const {add,flush}=batches(scene);
  // 飞船下方分段登记占地，左右保留通往码头后方的步行通道。
  for(const [z,w] of [[-44,29],[-125,33]]){
    box(-.30*w,z,.38*w,.255*w,4);
    box(.067*w,z,.40*w,.495*w,6);
    box(.33*w,z,.28*w,.56*w,5);
  }
  for (const [x,z,r] of [[-25,-54,8.4],[25,-54,7.4]]) {
    circle(x,z,r,22);
    for(const [y,k,h,color] of [[.12,1,.23,slate],[.25,.977,.065,cyan],[.34,.96,.14,paper]]){
      add('rod',x,y,z,r*k,h,r*k,color,0,color===cyan,true);
    }
  }
  // 飞行甲板的引导灯、导航门和成组货柜。
  for (const side of [-1,1]){
    for(let i=0;i<5;i++) {
      const a=side*(.48+i*.535);
      const x=18.47*Math.sin(a),z=-44+18.47*Math.cos(a);
      circle(x,z,.46,3);
      for(const [y,w,h,color] of [[.3,.41,.6,slate],[1.26,.128,1.4,paper],[2.02,.32,.18,slate],[2.34,.23,.51,saffron],[2.64,.27,.1,slate]]){
        add('rod',x,y,z,w,h,w,color,0,color===saffron,true);
      }
    }
    for(const [x,z] of [[22,-39],[21,-46],[15,39],[13,45],[50,-49],[18,-106]]) {
      for(let i=0;i<4;i++){
        const a=(x+(i%3)*1.68)*side, y=.73+Math.floor(i/3)*1.45;
        if(i<3)box(a,z,1.61,1.56,i===0?2.9:1.46);
        add('block',a,y,z,1.55,1.39,1.48,i%2?saffron:0x5494a8,0,false,true);
        for(const dy of [-.61,.61])add('block',a,y+dy,z,1.62,.14,1.56,slate);
        for(const dx of [-.63,.63])add('block',a+dx,y,z,.105,1.34,1.53,slate);
        for(const n of [-1,1])add('block',a,y,z+.746*n,.6,.17,.036,paper);
      }
    }
    const x=side*5.32;
    box(x,-23,.86,1,6.7);
    add('block',x,3.25,-23,.85,6.5,.96,slate,0,false,true);
    add('block',x,3.5,-23,.46,5.4,1.01,paper);
    add('block',x,3.5,-23,.13,5.3,1.04,cyan,0,true);
    add('block',x,.45,-23,1.2,.9,1.2,slate);
    add('block',x,6.72,-23,1.1,.25,1.16,saffron);
  }
  add('block',0,6.38,-23,11.7,1.44,.91,slate,0,false,true);
  add('block',0,5.62,-23,11.36,.078,.82,cyan,0,true);
  for(const z of [-22.53,-23.47]){
    const board=document.createElement('canvas');
    board.width=1024; board.height=128;
    const g=board.getContext('2d');
    g.fillStyle='#1f3447';g.fillRect(0,0,1024,128);
    g.fillStyle='#91f4f6';g.font='bold 46px sans-serif';g.textAlign='center';
    g.fillText('A  /  01',130,80);g.fillText('↑   ↑   ↑',883,80);
    g.fillStyle='#ffe3a0';g.font='bold 78px sans-serif';g.fillText('飞 船 港 口',508,90);
    const map=new T.CanvasTexture(board);map.colorSpace=T.SRGBColorSpace;
    const sign=new T.Mesh(new T.PlaneGeometry(9.4,1.175),new T.MeshBasicMaterial({map}));
    sign.position.set(0,6.39,z);if(z<-23)sign.rotation.y=PI;scene.add(sign);
  }
  flush();
  const loader=new GLTFLoader();
  const fleet=[];
  function load(name,targets) {
    return loader.loadAsync(new URL(name+'.glb',import.meta.url).href).then(({scene:model})=>{
      const b=new T.Box3().setFromObject(model);
      const size=b.getSize(new T.Vector3());
      model.traverse(n=>{
        if(!n.isMesh)return;
        n.castShadow=n.receiveShadow=true;
        n.material.metalness*=.32;
        n.material.roughness=Math.max(.5,n.material.roughness);
      });
      for(const [x,y,z,w] of targets){
        const obj=model.clone();
        obj.scale.setScalar(w/size.x);
        obj.position.set(x,y-b.min.y*obj.scale.x,z);
        obj.name=name==='yinglong'?'应龙号级探索船':'港口塔台';
        scene.add(obj);
      }
      if(name==='yinglong')for(let i=0;i<3;i++){
        const clone=model.clone();
        clone.traverse(n=>n.castShadow=false);
        clone.scale.setScalar((i+7)/size.x);
        clone.rotation.y=i%2?PI:0;
        scene.add(clone);
        fleet.push(clone);
      }
    });
  }
  const ready=Promise.all([
    load('yinglong',[[0,.045,-44,29],[0,.1,-125,33]]),
    load('terminal',[[-25,.42,-54,16.5],[25,.42,-54,14.5]])
  ]);
  function update(t){
    fleet.forEach((o,i)=>o.position.set(((t*(7+i)+136*i)%390-195)*(i%2?1:-1),30+11*i+2*Math.sin(t*.39+i),-80+i*77));
  }
  return {ready,update};
}

// 将街边物件的接触阴影合并到一层。只补阴角，太阳方向的长投影由阴影贴图绘制。
function contact(scene,obstacles) {
  const footprints=obstacles.filter(o=>o.r!==undefined||(o.h>1.11&&o.w<32&&o.d<32));
  const tex=document.createElement('canvas');
  tex.width=tex.height=128;
  const ctx=tex.getContext('2d'),gradient=ctx.createRadialGradient(64,64,1,64,64,64);
  gradient.addColorStop(0,'#fff9');
  gradient.addColorStop(.56,'#fff6');
  gradient.addColorStop(.82,'#fff2');
  gradient.addColorStop(1,'#fff0');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128);
  const shade=new T.InstancedMesh(new T.PlaneGeometry().rotateX(-PI/2),new T.MeshBasicMaterial({
    map:new T.CanvasTexture(tex),color:0x36203f,depthWrite:false,transparent:true,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
  }),footprints.length);
  const m=new T.Matrix4();
  footprints.forEach(({x,z,r,w,d},i)=>{
    const width=r?2*r:w,depth=r?2*r:d;
    const margin=Math.min(2.2,.86+.19*Math.max(width,depth));
    shade.setMatrixAt(i,m.makeScale(width*1.25+margin,1,depth*1.25+margin).setPosition(x,.022,z));
  });
  shade.renderOrder=-1;
  scene.add(shade);
}

function skyline({scene}){
  const {add,flush}=batches(scene);
  let seed=89;
  function rand(){return ((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296}
  const tones=[0x757899,0xbac0cc,0x576783,0x9a99b4,0xe8d5cd];
  // 远岸只作背景。用不同的塔冠、退台和纵向灯带打散天际线轮廓。
  for(let i=0;i<182;i++){
    const side=i%4, x=rand()*430-215, z=175+rand()*55;
    const a=side%2?x:side?-z:z, b=side%2?(side===1?-z:z):x;
    const h=13+rand()**2*70,w=8+rand()*13,d=w*(.5+rand()*.56);
    const tone=tones[i%tones.length];
    const rounded=i%5===0;
    const col=i%3?saffron:cyan;
    if(rounded){
      add('taper',a,h/2-2,b,w*.62,h,d*.62,tone);
      add('rod',a,h-2,b,w*.53,2.3,d*.53,slate);
      add('rod',a,h-.8,b,w*.51,.3,d*.51,col,0,true);
      add('taper',a,h+1,b,w*.4,4,d*.4,paper);
    }else{
      add('block',a,h/2-2,b,w,h,d,tone);
      add('block',a,h-1,b,w*.8,4,d*.8,slate);
      add('block',a,h+1.2,b,w*.75,.34,d*.75,col,0,true);
      if(h>28){
        const ext=4+i%11;
        add('block',a,h+1+ext/2,b,w*.5,ext,d*.5,tone);
        for(const s of [-1,1]){
          const x=side%2?s*w*.37:0,z=side%2?0:s*d*.36;
          add('block',a+x,h*.54,b+z,x?.69:w+.32,h*.65,z?.69:d+.32,slate);
          add('block',a+x,h*.69,b+z,x?.26:w+.43,h*.34,z?.26:d+.43,col,0,true);
        }
      }
      for(let j=0;j<5;j++)add('block',a,h-5-1.85*j,b,w+.34,.64,d+.34,j===1?cyan:slate,0,j===1);
    }
    if(i%3===0){
      add('rod',a,h+6,b,.31,17,.31,slate);
      add('rod',a,h+14.5,b,.49,.88,.49,saffron,0,true);
    }
  }
  // 双层高架轨道，跨过支路，给车站和天际线提供连续的尺度参照。
  for(const [r,y] of [[164,21],[189,33]]){
    for(const [h,dy,col,width] of [[1.4,0,slate,4],[.42,.64,paper,4.6],[.18,.24,cyan,4.7]]){
      const curve=new T.TorusGeometry(r*2/width,1,6,168).rotateX(PI/2);
      curve.scale(width/2,h*.5,width/2);
      const mesh=new T.Mesh(curve,new T.MeshStandardMaterial({color:col}));
      mesh.position.y=y+dy;scene.add(mesh);
    }
    for(let i=0;i<40;i++){
      const angle=PI*i/20,x=r*Math.sin(angle),z=r*Math.cos(angle);
      if(Math.abs(x)<157&&Math.abs(z)<157)continue;
      add('taper',x,y*.5-2,z,1.6,y+4,1.6,slate);
      add('rod',x,y-1.28,z,2.2,1.4,2.2,paper);
    }
  }
  flush();
}

export function buildCity(scene){
  const obstacles=[];
  const ctx={scene,box:(x,z,w,d,h)=>obstacles.push({x,z,w,d,h}),circle:(x,z,r,h)=>obstacles.push({x,z,r,h})};
  const animate=[buildIsland(ctx),buildBazaar(ctx),buildGardens(ctx)];
  buildBlocks(ctx);
  buildLanes(ctx);
  buildGroundwork(ctx);
  const harbor=port(ctx);
  animate.push(harbor.update,buildIndustrial(ctx),buildTerraces(ctx));
  contact(scene,obstacles);
  skyline(ctx);
  const updates=animate.filter(f=>typeof f==='function');
  return {obstacles,ready:harbor.ready,update(t){for(const fn of updates)fn(t)}};
}
