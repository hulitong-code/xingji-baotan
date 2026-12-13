import * as T from 'three';

const { PI, sin, cos }=Math;
const TAU=2*PI;
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const Y=v(0,1,0);
const cream=0xffedce, sea=0x188691;
const dusk=0x374263, slate=0x4e6780, glass=0x3188a7, ruby=0xc74555;
const gold=0xffb343, amber=0xff703d, brass=0xc47842, red=0xfa5970;
const pine=0x22856c, leaf=0x71bb61, soil=0x9e5540;
const ice=0xcbffff, cyan=0x52fffa, lamp=0xffef9c;
const accents=[ruby,sea,0xee9948,0x926899,0x3c70a4,0xd4594b,0x41807b];

// 将同一区域内的静态构件写入同一顶点缓冲区，保留不同顶点的颜色与法线。
function parts() {
  const pos=[],norm=[],colors=[],faces=[];
  const color=new T.Color(), point=v(), dir=v(), nm=new T.Matrix3();
  function add(geo,matrix,tint) {
    const {position,normal}=geo.attributes;
    const base=pos.length/3;
    color.set(tint);
    nm.getNormalMatrix(matrix);
    for(let i=0;i<position.count;i++){
      point.fromBufferAttribute(position,i).applyMatrix4(matrix);
      dir.fromBufferAttribute(normal,i).applyNormalMatrix(nm);
      pos.push(point.x,point.y,point.z);
      norm.push(dir.x,dir.y,dir.z);
      colors.push(color.r,color.g,color.b);
    }
    if(geo.index) for(const i of geo.index.array) faces.push(base+i);
    else for(let i=0;i<position.count;i++) faces.push(base+i);
  }
  function geometry() {
    const geo=new T.BufferGeometry();
    for(const [name,values] of [['position',pos],['normal',norm],['color',colors]]) {
      geo.setAttribute(name,new T.Float32BufferAttribute(values,3));
    }
    geo.setIndex(faces);
    return geo;
  }
  return {add,geometry,faces};
}

// 门楣、窗台、商品陈列和厂房通风栅共享图集，街道两侧无需逐窗加载纹理。
function streetAtlas() {
  const sheet=document.createElement('canvas');
  sheet.width=2048;
  sheet.height=2048;
  const g=sheet.getContext('2d');
  function fill(color,x,y,w,h) {
    g.fillStyle=color;
    g.fillRect(x,y,w,h);
  }
  function circle(x,y,r,color){
    g.fillStyle=color;
    g.beginPath();g.arc(x,y,r,0,TAU);g.fill();
  }
  function type(text,x,y,size,color,limit,latin=false){
    g.fillStyle=color;
    g.font='bold '+size+'px '+(latin?'monospace':'"Microsoft YaHei", "PingFang SC", sans-serif');
    g.textAlign='center';
    g.fillText(text,x,y,limit);
  }
  const catalog=[
    ['旧书','BOOKS'],['面馆','NOODLES'],['钟表修理','REPAIRS'],['茶饮','TEA'],
    ['小食','SNACKS'],['杂货','GOODS'],['灯具','LIGHTS'],['烘焙','BAKERY'],
    ['配件','PARTS'],['五金','TOOLS'],['寄存','LOCKERS'],['维修','SERVICE'],
  ];
  for(let n=0;n<32;n++){
    g.save();
    g.translate(n%4*512,Math.floor(n/4)*256);
    fill('#252a3b',0,0,512,256);
    const ink=['#ffcd78','#ff8869','#8be5f7','#9de9c2'][n%4];
    if(n<12) {
      const [label,latin]=catalog[n];
      fill(ink,10,12,492,232);
      fill(['#392939','#632b2d','#162e4b','#133d44'][n%4],16,18,480,220);
      for(const x of [32,480])for(const y of [33,222])circle(x,y,5,'#f4dfb4');
      g.save();
      g.translate(92,126);
      g.strokeStyle=ink;
      g.lineWidth=8;
      g.lineCap='round';
      g.lineJoin='round';
      g.shadowColor=ink;
      g.shadowBlur=17;
      const draw=d=>g.stroke(new Path2D(d));
      if(n%4===0) {
        draw('M0 -52L46 -24V24L0 52L-46 24V-24ZM-46 -24L0 2L46 -24M0 2V52M-24 -38L23 -10V6');
      } else if(n%4===1) {
        draw('M-51 -4H51Q42 43 0 43Q-42 43 -51 -4ZM-20 51H20');
        for(const x of [-24,0,24]) {g.save();g.translate(x,0);draw('M0 -18Q8 -32 0 -50');g.restore();}
      } else if(n%4===2) {
        g.beginPath();g.arc(0,0,38,0,TAU);g.stroke();
        draw('M0 -23V3L17 11M-15 -48H15M-15 48H15');
      } else {
        draw('M-44 -27H28V14Q24 42 -10 42Q-44 42 -44 14ZM28 -18Q63 -20 50 6Q46 14 28 13M-50 53H44M-18 -41V-56M0 -41V-56');
      }
      g.restore();
      type(label,311,142,label.length>2?78:99,'#fff1d6',311);
      type(latin,311,200,35,ink,283,true);
    } else if(n<20) {
      // 暖黄店内货架与灰蓝反光玻璃。
      const shop=n<16;
      const cool=n===17||n===19;
      const grad=g.createLinearGradient(0,14,0,238);
      grad.addColorStop(0,cool?'#214267':'#b45a33');
      grad.addColorStop(.33,cool?'#447293':'#ffcf7f');
      grad.addColorStop(1,cool?'#acd2dd':'#fff1b4');
      fill(grad,11,10,490,236);
      for(let j=0;j<3;j++) {
        const y=99+j*64;
        if(shop) {
          for(let i=0;i<15;i++) {
            const h=21+(n*17+i*31+j*19)%27;
            fill(['#984348','#744052','#cf8848','#366a70','#edb063'][(i*7+n+j)%5],24+i*31,y-h,25,h);
            fill('#ffe4a3',27+i*31,y-h+6,18,6);
          }
          fill('#64353e',15,y,481,11);
        }
      }
      for(let i=0;i<4;i++)fill('#ffffff35',40+113*i,17,63,222);
      for(const x of [132,256,380])fill('#343247',x-5,7,10,242);
      fill('#412f37',8,53,496,8);
      fill(cool?'#adf7ff':'#fffbd9',29,19,454,9);
    } else if(n<24) {
      // 加筋卷帘门、铭牌与安全警示线。
      fill('#596275',7,7,498,242);
      for(let y=13;y<246;y+=15){
        fill('#444756',10,y,492,4);
        fill('#98a2a9',10,y+4,492,2);
      }
      for(const x of [25,473])fill('#343847',x,12,15,229);
      fill('#263145',184,68,144,87);
      type('0'+(n-17),256,133,64,'#ffdea0',123,true);
      for(let i=0;i<18;i++)fill(i%2?'#ffd682':'#313144',49+23*i,213,23,15);
    } else if(n<28) {
      fill('#8492a3',11,11,490,234);
      for(const x of [132,380]){
        circle(x,128,106,'#354056');
        g.save();g.translate(x,128);
        for(let i=0;i<8;i++){g.rotate(PI/4);fill('#687686',-13,4,38,82);}
        g.restore();
        circle(x,128,34,'#acb5b6');
        for(let j=-3;j<=3;j++)fill('#242c3e',x-95,125+21*j,190,6);
      }
    } else {
      fill('#4b566c',7,7,498,242);
      for(let i=0;i<11;i++){
        fill('#313546',19,14+i*21,474,13);
        fill('#818fa0',19,15+i*21,474,3);
      }
      for(let i=0;i<3;i++)fill('#56677b',35+i*215,8,13,239);
    }
    g.restore();
  }
  const tex=new T.CanvasTexture(sheet);
  tex.colorSpace=T.SRGBColorSpace;
  tex.anisotropy=4;
  return new T.MeshBasicMaterial({map:tex,toneMapped:false});
}

export function buildTerraces({scene,box,circle}) {
  const district=new T.Group();
  district.name='西侧山街与南侧厂房';
  scene.add(district);
  const shell=new T.MeshStandardMaterial({vertexColors:true,roughness:.68,metalness:.11});
  const neon=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
  const cache=new Map();
  const cube=new T.BoxGeometry(), stone=new T.IcosahedronGeometry(1,0), diamond=new T.OctahedronGeometry(1);
  const basis=new T.Matrix4(), transform=new T.Matrix4(), rotation=new T.Quaternion();
  const decals=streetAtlas();
  let positions=[],uv=[],quads=[];
  function panel(id,x,y,z,w,h,angle=0){
    const first=positions.length/3;
    const u=id%4*512, b=Math.floor(id/4)*256;
    for(const [sx,sy] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      const p=v(x+sx*w*.5*cos(angle),y+sy*h*.5,z-sx*w*.5*sin(angle)).applyMatrix4(basis);
      positions.push(p.x,p.y,p.z);
      uv.push((u+256+252*sx)/2048,1-(b+128-124*sy)/2048);
    }
    quads.push(first,first+1,first+2,first+2,first+3,first);
  }
  function flush(name) {
    for (const [batch,material] of [[body,shell],[lights,neon]]) {
      if(!batch.faces.length)continue;
      const obj=new T.Mesh(batch.geometry(),material);
      obj.castShadow=obj.receiveShadow=batch===body;
      obj.name=name+(batch===lights?' · 灯带':'');
      district.add(obj);
    }
    if(quads.length) {
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      geo.setIndex(quads);
      const mesh=new T.Mesh(geo,decals);
      mesh.name=name+' · 临街立面';
      district.add(mesh);
    }
    body=parts();lights=parts();
    positions=[];uv=[];quads=[];
    basis.identity();
  }
  function shape(key,create) {
    if(!cache.has(key)) cache.set(key,create());
    return cache.get(key);
  }
  let body=parts(), lights=parts();
  function local(x,z,a=0,y=0) {
    basis.makeRotationY(a).setPosition(x,y,z);
  }
  function add(geo,c,p,s,q=null,lit=false) {
    transform.compose(p,q||rotation.identity(),s).premultiply(basis);
    (lit?lights:body).add(geo,transform,c);
  }
  function rect(c,x,y,z,w,h,d,lit=false,rz=0,rx=0) {
    add(cube,c,v(x,y,z),v(w,h,d),rz||rx ? rotation.setFromEuler(new T.Euler(rx,0,rz)) : null,lit);
  }
  function cylinder(n,r) {
    return shape('c'+n+':'+r,()=>new T.CylinderGeometry(r,1,1,n));
  }
  function drum(c,x,y,z,r,h,rt=r,n=12,lit=false) {
    add(cylinder(n,rt/r),c,v(x,y,z),v(r,h,r),null,lit);
  }
  function pipe(c,a,b,r,lit=false,n=6) {
    const dir=b.clone().sub(a), len=dir.length();
    add(cylinder(n,1),c,a.clone().lerp(b,.5),v(r,len,r),rotation.setFromUnitVectors(Y,dir.normalize()),lit);
  }
  function jewel(c,x,y,z,w,h=w,d=w,lit=false,geo=diamond) {
    add(geo,c,v(x,y,z),v(w,h,d),null,lit);
  }

  const navy=0x272c42, alloy=0x808699, zinc=0xa6afbb;
  const stonePaint=[0xa4b1bb,0x939eb6,0xc1c3c2,0x8994a8,0xb8c3ce];
  const workshopPaint=[0x706273,0xa58171,0x866e72,0x776d7e,0x697585];
  function shrub(x,y,z,w,k) {
    rect(slate,x,y,z,w,.59,1.09);
    rect(cream,x,y+.249,z,w+.074,.174,1.138);
    for(let i=0;i<7;i++){
      const xx=x+w*(i-3)/7;
      const h=.44+.127*sin(k+i*17);
      jewel([pine,leaf,0x87b848][(i+k)%3],xx,y+.56,z,w/8,h,.597,false,stone);
      if(i%2) jewel(k%2?0xf58296:gold,xx,y+.52+h,z+.093,.252,.216,.278,false,stone);
    }
  }

  // 临街棚雨檐、灯笼与发光柜台。
  function lantern(x,y,z,hot) {
    const c=hot?0xff7542:lamp;
    rect(navy,x,y+.467,z,.043,.62,.043);
    drum(brass,x,y,z,.173,.638,.173,8);
    drum(c,x,y,z,.217,.51,.217,8,true);
    drum(ruby,x,y,z,.224,.08,.224,8);
    jewel(gold,x,y-.37,z,.073,.163,.073);
  }
  function storefront(w,d,i,workshop) {
    const edge=d/2,accent=accents[i%accents.length];
    const sign=workshop?8+i%4:i%8;
    const sw=Math.min(w*.59,5.312);
    rect(navy,0,1.798,edge+.061,w-.481,3.526,.228);
    rect(accent,0,1.694,edge+.179,2.004,3.31,.16);
    for(const s of [-1,1]){
      const x=(w+1.46)*.25*s;
      const width=(w-3.01)*.5;
      rect(slate,x,1.794,edge+.194,width+.109,2.706,.218);
      panel(workshop?20+(i%4):12+((i+1)%4),x,1.853,edge+.315,width-.103,2.36);
      rect(cream,x,.591,edge+.247,width+.116,.22,.471);
      rect(glass,s*.457,1.817,edge+.277,.775,2.245,.065);
      rect(ice,s*.457,2.85,edge+.319,.742,.051,.025,true);
      rect(gold,s*.129,1.38,edge+.358,.063,.573,.086);
      rect(alloy,s*(w/2-.203),1.814,edge+.161,.401,3.596,.461);
      if(!workshop)lantern(s*(w*.5-.676),2.733,edge+1.027,i%3);
    }
    rect(cream,0,.086,edge+.097,2.357,.159,.952);
    rect(accent,0,3.578,edge+.532,w-.263,.18,1.65,false,0,.137);
    rect(navy,0,3.41,edge+1.266,w-.209,.247,.238);
    rect(workshop?gold:lamp,0,3.367,edge+1.398,w-.486,.052,.038,true);
    rect(navy,0,4.132,edge+.251,sw+.192,1.343,.536);
    panel(sign,0,4.136,edge+.533,sw,1.224);
    if(i%3===0) {
      const side=w/2-.303;
      rect(slate,side,4.88,edge+.973,.097,.123,1.915);
      rect(navy,side,4.271,edge+1.353,.166,1.024,1.373);
      for(const s of [-1,1])panel(sign,side+s*.089,4.271,edge+1.353,1.284,.925,s*PI*.5);
    }
  }

  function roofUnit(x,y,z,w) {
    rect(slate,x,y+.674,z,w,1.349,1.902);
    rect(zinc,x,y+1.376,z,w+.164,.15,2.022);
    panel(24,x,y+.704,z+.964,w-.213,1.098);
    panel(28,x,y+.704,z-.964,w-.213,1.098,PI);
    for(const s of [-1,1])rect(navy,x+s*(w/2-.289),y+1.475,z,.111,.057,1.776);
  }
  // 梯形设备箱、铸铜弯管和检修箍。
  function flue(x,y,z,h,r) {
    drum(slate,x,y+h/2,z,r,h,r*.782,10);
    for(const f of [.074,.653,.93]){
      const k=r*(1.146-.229*f);
      drum(f===.653?amber:alloy,x,y+h*f,z,k,.204,k,10);
    }
    drum(navy,x,y+h+.012,z,r*.747,.065,r*.747,10);
  }
  function pipeRun(w,d,h,k) {
    const side=k%2?1:-1;
    const outer=side*(w*.5+.208);
    const z=-d*.206;
    for(const p of [0,.519]) {
      const color=p?brass:slate;
      const radius=p ? .127 : .203;
      const start=v(outer,.733,z+p);
      const elbow=v(outer,h+.432,z+p);
      const end=v(0,h+.432,z+p);
      pipe(color,start,elbow,radius,false,8);
      pipe(color,elbow,end,radius,false,8);
      jewel(alloy,elbow.x,elbow.y,elbow.z,radius*1.37,radius*1.37,radius*1.37,false,stone);
      for(let i=1;i<=3;i++) {
        drum(zinc,outer,i*h/4,z+p,radius+.044,.178,radius+.044,8);
      }
      rect(navy,outer,.641,z+p,.501,.713,.49);
    }
  }

  function building(x,z,a,w,d,levels,k,workshop=false) {
    local(x,z,a);
    const h=4.93+levels*3.065;
    const side=Math.abs(sin(a))>.5;
    const color=(workshop?workshopPaint:stonePaint)[k%5];
    const edge=d*.5;
    box(x,z,side?d+.927:w+.876,side?w+.876:d+.927,h+.376);
    rect(color,0,h*.5,0,w,h,d);
    rect(slate,0,.322,0,w+.383,.644,d+.335);
    rect(dusk,0,4.762,0,w+.402,.354,d+.497);
    storefront(w,d,k,workshop);
    for(const s of [-1,1]) {
      const sx=s*w/2;
      const turn=s*PI/2;
      panel(workshop?28:17,sx+s*.013,2.451,-.611,d*.614,2.731,turn);
      rect(navy,sx,3.888,-.611,.431,.171,d*.687);
      for(const t of [-1,1]) {
        rect(slate,sx,2.322,t*(edge-.509),.267,4.613,.411);
        rect(workshop?gold:cyan,sx+s*.151,2.5,t*(edge-.509),.053,1.555,.14,true);
      }
    }
    // 背街同样有设备检修门、百叶、雨挡和供电线槽。
    panel(20+k%4,w*.147,1.762,-edge-.024,w*.557,3.171,PI);
    panel(24,-w*.303,2.418,-edge-.023,w*.249,1.123,PI);
    rect(slate,0,3.579,-edge-.339,w*.833,.235,.921);
    rect(lamp,0,3.429,-edge-.654,w*.55,.084,.146,true);
    for(let i=0;i<levels;i++) {
      const y=6.416+i*3.065;
      const warm=workshop||((i+k)%3===0);
      for(const s of [-1,1]) {
        const id=warm?16:19;
        panel(id,0,y,s*(edge+.033),w-.921,1.985,s>0?0:PI);
        panel(warm?18:17,s*(w*.5+.033),y,0,d-1.138,1.929,s*PI*.5);
        rect(zinc,s*(w*.5-.114),y,edge-.043,.376,2.893,.403);
        rect(navy,s*(w*.5-.098),y,-edge,.321,3.024,.318);
      }
      rect(k%2?cream:alloy,0,y+1.298,0,w+.411,.213,d+.492);
      if(!workshop&&i%2===0) {
        rect(dusk,0,y-1.206,edge+.496,w+.069,.228,1.442);
        rect(zinc,0,y-.281,edge+1.102,w-.397,.149,.125);
        for(let j=-3;j<=3;j++)rect(slate,j*(w-.495)/6,y-.777,edge+1.102,.089,.879,.135);
        shrub(0,y-.916,edge+.659,w*.521,k);
      }
    }
    rect(dusk,0,h+.076,0,w+.284,.224,d+.313);
    rect(cream,0,h+.254,0,w+.496,.165,d+.546);
    if(workshop) {
      // 圆弧瓦棚与四道金属压条，楣窗和主楼朝向一致。
      const length=w*.457;
      const steelRoof=shape('vault',()=>new T.CylinderGeometry(1,1,1,14,1,false,-PI/2,PI));
      rotation.setFromAxisAngle(v(1,0,0),-PI/2);
      add(steelRoof,k%2?0x68556e:0x46536c,v(0,h+.326,0),v(length,d-.261,1.454),rotation);
      for(let j=-2;j<=2;j++) {
        add(steelRoof,alloy,v(0,h+.317,j*(d-.364)/4),v(length+.032,.111,1.539),rotation);
      }
      panel(16,0,h+.804,edge-.12,w*.535,.665);
      const sx=k%2?-1:1;
      flue(sx*w*.364,h+.377,-d*.265,3.771+(k%3),.562);
      roofUnit(-sx*w*.214,h+1.48,-.634,w*.278);
      pipeRun(w,d,h,k);
    } else {
      for(const s of [-1,1]) {
        rect(slate,s*(w*.5-.128),h+.564,0,.289,.494,d);
        rect(slate,0,h+.564,s*(edge-.133),w,.494,.289);
      }
      roofUnit(-w*.189,h+.322,-.935,w*.482);
      if(k%3!==0)shrub(0,h+.562,edge-1.088,w*.892,k);
      if(k%2) {
        const sx=w*.305;
        drum(slate,sx,h+1.917,-.919,.091,3.344,.068,6);
        rect(cream,sx,h+2.907,-.919,1.89,.088,.21);
        jewel(red,sx,h+3.621,-.919,.144,.187,.144,true);
      }
    }
  }

  // 延续原图左侧的青灰色山壁，岩台缝隙间种植矮树和粉色花灌木。
  const rock=[0x586072,0x69748a,0x7d7b86,0x5a6175,0x717e89];
  for(let i=0;i<21;i++) {
    const z=-69+i*6.38;
    const h=12.5+3.88*cos(i*1.483)+3.71*sin(.79*i)+5.5*cos(i*.14);
    const x=-145.42-.826*sin(i);
    local(x,z);
    const level=Math.abs(z)<7?19.4:Math.max(6.814,h);
    box(x,z,14,7.063,level);
    drum(rock[i%5],0,level/2,0,7.134,level,5.916,7);
    drum(pine,0,level+.088,0,5.996,.283,5.754,7);
    for(let k=0;k<4;k++) {
      const r=1.48+.33*cos(i+k);
      const y=level*(.19+.221*k);
      const dx=5.73+.401*sin(i*6+k);
      const dz=2.136*sin(i*12+k*5);
      jewel(rock[(i*3+k)%5],dx,y,dz,r,level*.278,2.97,false,stone);
      jewel(k%2?leaf:pine,dx+.224,y+.84,dz,r,1.166,2.491,false,stone);
    }
    for(let k=0;k<3;k++) {
      jewel(i%4===0?0xe97f99:leaf,k*2-1,level+.387,k-1,2.539,1.64,2.305,false,stone);
    }
  }
  local(-140.164,-.708);
  rect(rock[1],0,18.867,0,5.673,.741,6.427);
  rect(0x6ecce1,0,19.238,0,5.366,.081,5.675,true);
  for(const s of [-1,1]) {
    jewel(rock[3],.106,18.784,s*3.433,2.948,1.292,1.739,false,stone);
    jewel(pine,.49,19.938,s*3.499,2.482,.821,1.42,false,stone);
  }
  // 水流按世界高度平移，细窄亮线与断续水沫错速下落。
  const flow=new T.ShaderMaterial({
    fog:true,side:T.DoubleSide,
    uniforms:T.UniformsUtils.merge([T.UniformsLib.fog,{time:{value:0}}]),
    vertexShader:`
      #include <fog_pars_vertex>
      varying vec2 coord;
      void main(){
        coord=uv;
        vec4 mvPosition=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader:`
      #include <fog_pars_fragment>
      varying vec2 coord;
      uniform float time;
      void main(){
        float x=coord.x*47.;
        float y=coord.y*14.+time*4.;
        float rib=sin(x*.44+sin(y)*.236)+cos(x*1.43+.19*cos(y));
        float foam=pow(max(0.,.5+.5*sin(x*.91+cos(y*.71)+sin(x*4.)*2.)),6.);
        vec3 c=mix(vec3(.031,.311,.44),vec3(.38,.898,.93),.49+rib*.22);
        c+=.39*foam+.2*(1.-smoothstep(.0,.21,coord.y));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  const sheet=new T.Mesh(new T.PlaneGeometry(5.684,18.638),flow);
  sheet.rotation.order='YXZ';
  sheet.rotation.y=PI/2;
  sheet.rotation.x=-.179;
  sheet.position.set(-136.014,10.082,-.701);
  sheet.name='山壁水流';
  district.add(sheet);
  local(-135.105,-.71);
  box(-135.105,-.71,9.613,12.889,1.24);
  rect(slate,0,.568,0,9.539,1.136,12.734);
  rect(zinc,0,1.163,0,9.666,.194,12.869);
  rect(0x3cbacf,0,1.288,0,9.008,.076,12.143,true);
  for(let i=0;i<21;i++){
    jewel(i%3?ice:cyan,1.027+sin(i*8)*.56,1.442,i*.301-3,.615,.38+.242*sin(i),.61,true,stone);
  }
  shrub(4.106,1.488,4.959,1.028,0);
  shrub(4.106,1.488,-4.953,1.031,2);
  flush('西侧崖壁');

  function boxTree(x,z,k) {
    local(x,z);
    circle(x,z,1.18,1.09);
    drum(slate,0,.366,0,1.126,.732,1.078,9);
    drum(cream,0,.787,0,1.183,.212,1.18,9);
    drum(leaf,0,.928,0,1.046,.153,1.031,9);
    pipe(soil,v(0,.918,0),v(.172,3.032,0),.196);
    for(let i=0;i<5;i++){
      const dx=sin(i*TAU/5+k)*.951, dz=cos(i*TAU/5+k)*.951;
      const y=3.277+i*.371;
      pipe(soil,v(.081,2.089+i*.177,0),v(dx,y,dz),.088,false,5);
      const t=k%4===0?[0xe46991,0xf57694,0xffafbd,0xf9a8b6,0xffc3ca]:[pine,0x469457,leaf,0x7ab554,0x9dc75c];
      jewel(t[i],dx,y,dz,1.533,1.194,1.463,false,stone);
    }
  }
  let id=0;
  for(const s of [-1,1]) {
    for(const [z,w] of [[14.55,13.58],[41.28,11.74],[56.85,12.29]]){
      const k=id++;
      building(-106.995,s*z,PI/2,w,10.93,1+(k%3),k);
      building(-125.75,s*z,PI/2,w+.186,11.338,k%2?2:3,id++);
    }
    if(s<0)building(-116,-69.8,0,16.3,8.824,2,id++);
    for(const z of [9.067,19.83,38.531,51.446,61.664]){
      boxTree(-83.632,z*s,id++);
    }
    for(const z of [10.621,21.274,37.545,48.743,60.415])boxTree(-116.3,z*s,id++);
    local(-81.685,s*14.63,PI/2);
    shrub(0,.381,0,7.119,id++);
    box(-81.685,s*14.63,1.2,7.213,1.13);
    flush('西街灰蓝楼群');
  }

  // 南面三排街坊中间保留横巷。桥头、环线和纵向巷道都留空。
  // 屋顶管道跨过厂房间的窄巷，下方不设置碰撞。
  function connection(x1,x2,z,h,k) {
    local((x1+x2)/2,z);
    const half=Math.abs(x1-x2)/2;
    for(const s of [-1,1]){
      const c=s===1?slate:brass;
      const y=h+.2*s;
      const a=v(-half,y,s*.46),b=v(half,y,s*.46);
      pipe(c,a,b,.274,false,8);
      for(const x of [-half,half]) {
        pipe(c,v(x,y,s*.46),v(x,4.39,s*.46),.273,false,8);
        jewel(alloy,x,y,s*.46,.397,.397,.397,false,stone);
      }
      for(let j=-2;j<=2;j++){
        const x=half*j*.375;
        pipe(j===0?gold:alloy,v(x-.139,y,s*.46),v(x+.139,y,s*.46),.334,false,8);
      }
    }
    rect(navy,0,h+.874,0,2.104,.634,.613);
    panel(20+k%4,0,h+.879,-.318,1.956,.456,PI);
  }

  for(const s of [-1,1]) {
    for(const x of [13,27.5,53,67,81,107,122,139]) {
      const k=id++;
      const west=s<0;
      building(s*x,77.493,0,x===81?9.842:11.143,10.151,k%3===0?1:0,k,!west&&k%2===0);
      if(x!==81)boxTree(s*(x-6.435),84.829,k);
    }
    flush('南街商铺');

    for(const x of [13.5,28.424,52.955,67.2,81.45,107.7,123.32,139.921]){
      const k=id++;
      building(s*x,108.412,PI,x>78&&x<83?10.51:11.91,11.216,k%3?1:0,k,k%3!==0);
    }
    for(const x of [13.8,28.91,54.395,72.51,107.78,124.72,141.73]) {
      building(s*x,133.175,PI,x>49&&x<81?15.561:11.991,14.801,id%2,id++,true);
    }
    for(const [x1,x2,z] of [[13.8,28.91,133],[54.395,72.51,133],[107.78,124.72,133],[52.955,67.2,108.4]]) {
      connection(x1*s,x2*s,z,10.418,id++);
    }
    // 南侧背街的回收周转箱，沿墙布置，巷道中间可行走。
    for(const x of [13.8,28.91,54.395,72.51,107.78,124.72,141.73]) {
      const cx=s*x;
      local(cx,143.018);
      box(cx,143.018,4.613,1.536,2.832);
      for(const [a,b] of [[-1.507,.696],[0,.696],[1.507,.696],[s*1.507,2.073]]) {
        const tint=accents[(Math.floor(x)+Math.round(b))%7];
        rect(tint,a,b,0,1.435,1.307,1.405);
        for(const k of [-1,1]){
          rect(dusk,a,b+k*.602,0,1.488,.132,1.478);
          rect(alloy,a+k*.557,b,0,.103,1.331,1.455);
          rect(cream,a,b+.168,k*.713,.641,.191,.055);
          rect(gold,a,b-.269,k*.713,.152,.152,.049,false,PI*.25);
        }
      }
    }
    flush('低层厂房与管廊');
  }

  for(const geo of cache.values())geo.dispose();
  cube.dispose();stone.dispose();diamond.dispose();
  return t=>{ flow.uniforms.time.value=t; };
}
