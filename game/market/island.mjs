import * as T from 'three';

export const bridges = [-40,0,40], crossings = [-29,0,29];
export const islands = [
  [-64,-65,64,56], [-155,-155,155,-77], [-155,68,155,147],
  [-155,-77,-76,68], [76,-77,155,68]
];
for (const x of bridges) islands.push([x-5,-77,x+5,-65],[x-5,56,x+5,68]);
for (const z of crossings) islands.push([-76,z-5,-64,z+5],[64,z-5,76,z+5]);

// 使用同一套地砖贴图和世界坐标 UV，铺地及车道不受单块地面长宽比影响。
function tiles() {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=1024;
  const g=canvas.getContext('2d');
  let seed=7281;
  const random=()=>((seed=Math.imul(48271,seed)>>>0)/4294967296);
  g.fillStyle='#97919b';
  g.fillRect(0,0,1024,1024);
  for(let i=0;i<8;i++)for(let j=0;j<8;j++){
    const x=i*128,y=j*128;
    const glow=g.createLinearGradient(x,y,x+92,y+106);
    const l=82+random()*8;
    glow.addColorStop(0,'hsl(31 25% '+l+'%)');
    glow.addColorStop(1,'hsl(23 18% '+(l-3)+'%)');
    g.fillStyle=glow;
    g.beginPath();g.roundRect(x+1,y+1,126,126,4);g.fill();
    g.fillStyle='#fffc';g.fillRect(x+3,y+1,122,1);
    if((i+j)%4===0){
      g.fillStyle='#ab998a88';
      for(const dx of [9,119])for(const dy of [9,119]){
        g.beginPath();g.arc(x+dx,y+dy,1.5,0,Math.PI*2);g.fill();
      }
    }
    if(i===4&&j===3)for(let k=0;k<8;k++) {
      g.fillStyle='#7c727160'; g.fillRect(x+28+10*k,y+17,5,14);
    }
  }
  const pixels=g.getImageData(0,0,1024,1024);
  for(let i=0;i<pixels.data.length;i+=4) {
    const noise=(random()-.5)*11;
    for(let j=0;j<3;j++)pixels.data[i+j]+=noise;
  }
  g.putImageData(pixels,0,0);
  const map=new T.CanvasTexture(canvas);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.anisotropy=4;
  map.colorSpace=T.SRGBColorSpace;
  return map;
}

export function batches(scene){
  const groups=new Map(),dummy=new T.Object3D();
  const geometries={block:new T.BoxGeometry(),rod:new T.CylinderGeometry(1,1,1,12),
    taper:new T.CylinderGeometry(.65,1,1,8),pane:new T.PlaneGeometry(1,1).rotateX(-Math.PI/2)};
  function add(kind,x,y,z,w,h,d,tint,angle=0,lit=false,cast=false){
    const key=kind+lit+cast;
    if(!groups.has(key))groups.set(key,{kind,lit,cast,items:[]});
    dummy.position.set(x,y,z);dummy.rotation.set(0,angle,0);dummy.scale.set(w,h,d);dummy.updateMatrix();
    groups.get(key).items.push([dummy.matrix.clone(),new T.Color(tint)]);
  }
  function flush(){
    for (const {kind,lit,cast,items} of groups.values()){
      const material=lit ? new T.MeshBasicMaterial() : new T.MeshStandardMaterial({roughness:.76,metalness:.10});
      const mesh=new T.InstancedMesh(geometries[kind],material,items.length);
      items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)});
      mesh.castShadow=cast;mesh.receiveShadow=!lit;
      scene.add(mesh);
    }
    groups.clear();
  }
  return {add,flush};
}

export function buildIsland({scene,box,circle}){
  const batch=batches(scene),add=batch.add;
  const tileMap=tiles();
  const ground = new T.MeshStandardMaterial({map:tileMap,vertexColors:true,roughness:.89});
  const pos=[],uv=[],col=[],idx=[];
  function slab(x,z,w,d,y,color) {
    const k=pos.length/3;
    for(const [dx,dz] of [[-1,-1],[-1,1],[1,1],[1,-1]]){
      const u=x+w*dx/2, v=z+d*dz/2;
      pos.push(u,y,v);uv.push(u/11,v/11);
      col.push(...new T.Color(color).toArray());
    }
    idx.push(k,k+1,k+2,k,k+2,k+3);
  }
  // 水面低于路面，内城外有四条运河、十二座跨水步行桥。
  const water=new T.Mesh(new T.PlaneGeometry(490,490).rotateX(-Math.PI/2),new T.ShaderMaterial({
    uniforms:{clock:{value:0}},fog:false,
    vertexShader:'varying vec2 v;void main(){v=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 v; uniform float clock;void main(){ float f=sin(v.x*2.1+sin(v.y*4.+clock))+sin(v.y*6.1+clock+sin(v.x*1.35+clock*.46));float s=smoothstep(1.76,2.,f);vec3 c=mix(vec3(.025,.29,.385),vec3(.097,.53,.54),.51+.24*f);c+=vec3(.58,.51,.29)*s;gl_FragColor=vec4(mix(c,vec3(.86,.5,.46),smoothstep(45.,180.,cameraPosition.y>200.?0.:length(v-cameraPosition.xz))),1.);\n#include <colorspace_fragment>\n}'
  }));
  water.position.y=-2.4;scene.add(water);
  const steel=0x43516a, light=0xe7dfca, blue=0x76e5ed, amber=0xffbc48;
  for(const [x0,z0,x1,z1] of islands){
    const x=(x0+x1)/2, z=(z0+z1)/2;
    const bridge=x1-x0<=12;
    slab(x,z,x1-x0,z1-z0,-.02,bridge?0xbac4d1:0xfff8f3);
    add('block',x,-1.62,z,x1-x0,3.16,z1-z0,steel);
  }
  function road(x,z,w,d,vertical,outer){
    const len=vertical?d:w, half=(vertical?w:d)/2;
    slab(x,z,w,d,vertical?-.015:-.011,outer?0x8993ac:0xb4b3bc);
    function band(u,v,a,b,color){
      add('pane',x+(vertical?u:v),(vertical?-.009:-.005)+(color===blue?.002:0),z+(vertical?v:u),vertical?a:b,1,vertical?b:a,color);
    }
    for(const s of [-1,1]){
      band((half-.22)*s,0,.27,len,steel);
      band((half-.51)*s,0,.14,len,outer?amber:light);
      for(let i=2;i<len-2;i+=5)band((half-.23)*s,i-len/2,.085,1.45,blue);
    }
    if(outer)for(let i=3;i<len-2;i+=5)band(0,i-len/2,.13,2.6,0xfbe2a7);
  }
  for(const x of [-93,93])road(x,-4,10,290,true,true);
  for(const z of [-93,93])road(0,z,298,10,false,true);
  for(const x of bridges){
    road(x,-71,9,48,true,true);
    road(x,77,9,62,true,true);
  }
  for(const z of crossings)for(const s of [-1,1])road(78*s,z,49,9,false,true);
  road(0,0,122,9.6,false,false);
  road(0,12,9.6,86,true,false);
  for(const x of [-20,20])road(x,-3,6,104,true,false);
  for(const z of [-8.8,8.8])for(const x of [-38,38])road(x,z,39,4,false,false);

  function ring(x,z,r,width,y,tint,start=0,arc=Math.PI*2) {
    const geo=new T.RingGeometry(r-width,r,100,1,start,arc).rotateX(-Math.PI/2);
    const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({color:tint}));
    mesh.position.set(x,y,z);mesh.receiveShadow=true;scene.add(mesh);
  }
  function plaza(z,r,base) {
    const geo=new T.CircleGeometry(r,112).rotateX(-Math.PI/2);
    const p=geo.attributes.position;
    for(let i=0;i<p.count;i++)geo.attributes.uv.setXY(i,p.getX(i)/11,p.getZ(i)/11);
    const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({color:base,map:tileMap}));
    mesh.position.set(0,.001,z);mesh.receiveShadow=true;scene.add(mesh);
    for(const [k,w,tint] of [[0,.42,steel],[.55,.115,amber],[1,.12,steel],[r*.54,.13,steel],[r*.56,.07,amber]]){
      ring(0,z,r-k,w,.009,tint);
    }
    for(let i=0;i<96;i++){
      const a=i*Math.PI/48,c=Math.cos(a),s=Math.sin(a);
      const big=i%4===0;
      add('pane',(r-1.31)*s,.011,z+(r-1.31)*c,.1,1,big?.68:.22,big?amber:steel,a);
      if(big)add('pane',r*.688*s,.01,z+r*.688*c,.044,1,r*.48,0x8a8390,a);
    }
  }
  plaza(0,19.45,0xfff2dc);
  plaza(-44,19.4,0xaeb4c1);
  ring(0,-44,13.95,.21,.014,amber);
  for (let i=0;i<8;i++){
    const a=i*Math.PI/4;
    for(let j=-3;j<=3;j++){
      add('pane',Math.sin(a)*15.6+Math.cos(a)*j*.48,.015,-44+Math.cos(a)*15.6-Math.sin(a)*j*.48,.27,1,1.28,light,a);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setAttribute('color',new T.Float32BufferAttribute(col,3));
  geo.setIndex(idx);geo.computeVertexNormals();
  const mesh=new T.Mesh(geo,ground);mesh.receiveShadow=true;scene.add(mesh);

  function rail(x1,z1,x2,z2){
    const len=Math.hypot(x2-x1,z2-z1),count=Math.ceil(len/3.5);
    const x=(x1+x2)/2,z=(z1+z2)/2,angle=x1===x2?Math.PI/2:0;
    for(const [y,w,h,c] of [[.1,.41,.2,steel],[.51,.08,.08,light],[1.08,.16,.13,steel],[1.15,.09,.03,blue]]){
      add('block',x,y,z,len,h,w,c,angle,y>1.13);
    }
    for(let i=0;i<=count;i++) {
      const u=x1+(x2-x1)*i/count,v=z1+(z2-z1)*i/count;
      add('block',u,.64,v,.21,1.22,.21,steel);
      add('block',u,1.24,v,.24,.09,.24,i%4?light:amber,0,true);
    }
  }
  // 水道的碰撞体留出桥面，桥边栏杆延续至外城。
  for(const [from,to] of [[-77,-65],[56,68]]){
    for(const [a,b] of [[-76,-45],[-35,-5],[5,35],[45,76]]){
      box((a+b)/2,(from+to)/2,b-a,to-from,1.1);
      rail(a,from,b,from);rail(a,to,b,to);
    }
    for(const x of bridges)for(const s of [-5,5])rail(x+s,from,x+s,to);
  }
  for(const [from,to] of [[-76,-64],[64,76]]){
    for(const [a,b] of [[-65,-34],[-24,-5],[5,24],[34,56]]){
      box((from+to)/2,(a+b)/2,to-from,b-a,1.1);
      rail(from,a,from,b);rail(to,a,to,b);
    }
    for(const z of crossings)for(const s of [-5,5])rail(from,z+s,to,z+s);
  }
  for(const x of [-154.6,154.6])rail(x,-154.6,x,146.6);
  for(const z of [-154.6,146.6])rail(-154.6,z,154.6,z);
  // 铸铜街灯、陶瓷底座和双层棱形灯罩。
  function lamp(x,z) {
    circle(x,z,.33,4.15);
    for (const [y,r,h,tint,lit] of [[.15,.34,.3,steel],[.4,.22,.22,light],[2,.094,3.1,steel],[3.28,.13,.17,amber],[3.54,.31,.11,steel],[3.86,.245,.56,0xffefaa,true],[4.19,.37,.15,steel],[4.3,.21,.08,amber,true]]){
      add('rod',x,y,z,r,h,r,tint,0,lit,true);
    }
  }
  for (const s of [-1,1]){
    for(const x of [-48,-24,24,48])lamp(x,s*5.4);
    for(const z of [-58,-28,-21,20,34,51])lamp(s*(z===-58?12:5.3),z);
    for(const z of [-43,-18,18,44])lamp(s*24,z);
    for(let n=-132;n<=132;n+=22){lamp(n,s*87.5);lamp(s*87.5,n)}
  }
  batch.flush();
  return t=>water.material.uniforms.clock.value=t*.64;
}
