import * as T from 'three';

const ivory=0xf6ead5, silver=0xb7c9d2, blue=0x637d99, steel=0x485b75, dark=0x25364f;
const ink=0x1a2a42, petrol=0x247e93, gold=0xf1a332, lemon=0xffdc63, rust=0xbd583a;
const cyan=0x76f8ff, lamp=0xffdb8b, coral=0xff6252, violet=0x76618f;
const PI=Math.PI;
const containers=[0x328595,0xc95d50,0xd69538,0x4e7aaf,0x668676,0x837094];

export function buildIndustrial({scene,box,circle}) {
  const zone=new T.Group();
  zone.name='飞船港口停机坪与旧物回收分拣线';
  const groups=new Map(), updates=[];
  const geometries={
    panel:new T.BoxGeometry(),
    drum:new T.CylinderGeometry(.5,.5,1,16),
    rim:new T.TorusGeometry(.463,.037,5,20),
    cone:new T.CylinderGeometry(.31,.5,1,16)
  };
  const paints={
    coat:new T.MeshStandardMaterial({roughness:.65,metalness:.18}),
    frame:new T.MeshStandardMaterial({roughness:.48,metalness:.43}),
    lamp:new T.MeshBasicMaterial({toneMapped:false}),
    stripe:new T.MeshLambertMaterial({polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
  };
  const helper=new T.Object3D(), up=new T.Vector3(0,1,0);
  let parent=zone;
  // 静态零件按几何和材质合批。活动机构只更新父级变换。
  function part(shape,paint,color,x,y,z,w,h,d,rotation) {
    if(!groups.has(parent)) groups.set(parent,new Map());
    const bucket=groups.get(parent), key=shape+'/'+paint;
    if(!bucket.has(key)) bucket.set(key,{shape,paint,matrices:[],colors:[]});
    helper.position.set(x,y,z);
    helper.scale.set(w,h,d);
    if(rotation?.isQuaternion) helper.quaternion.copy(rotation);
    else helper.rotation.set(0,rotation||0,0);
    helper.updateMatrix();
    const batch=bucket.get(key);
    batch.matrices.push(helper.matrix.clone());
    batch.colors.push(color);
  }
  const wall=(...args)=>part('panel','coat',...args);
  const bar=(...args)=>part('panel','frame',...args);
  const glow=(...args)=>part('panel','lamp',...args);
  const road=(color,x,z,w,d,angle=0,y=.036)=>part('panel','stripe',color,x,y,z,w,.012,d,angle);
  const pipe=(color,x,y,z,r,h)=>part('drum','frame',color,x,y,z,r*2,h,r*2);
  function line(color,a,b,width,depth=width,shape='panel') {
    const dir=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    const length=dir.length();
    part(shape,'frame',color,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,
      width,length,depth,new T.Quaternion().setFromUnitVectors(up,dir.normalize()));
  }
  function animated(name,build,move) {
    const obj=new T.Group();
    obj.name=name;
    zone.add(obj);
    parent=obj;
    build();
    parent=zone;
    updates.push(t=>move(obj,t));
  }

  // 共享港务局导视图集，所有标牌均以实际阅读方向铺设。
  const sheet=document.createElement('canvas');
  sheet.width=2048; sheet.height=1024;
  const pen=sheet.getContext('2d');
  const labels=[
    ['飞船港口','SPACEPORT','02'],['旧物回收','SALVAGE','02'],
    ['推进工坊','PROPULSION','A1'],['船体总装','ASSEMBLY','A2'],
    ['动力中心','POWER   HUB','B1'],['制氧站','OXYGEN','B2'],
    ['集装箱库','CONTAINERS','C1'],['港务调度','DISPATCH','C2'],
    ['冷链仓储','COLD   STORAGE','D1'],['航材库','SPARE   PARTS','D2'],
    ['货运专线','AUTO   FREIGHT','L1'],['进港检查','PORT   CONTROL','L2'],
    ['停机坪 02','LANDING   PAD','P'],['分拣线','SORTING   LINE','B'],
    ['起吊作业','KEEP   CLEAR','!'],['维修甲板','SERVICE   DECK','03']
  ];
  labels.forEach(([title,sub,no],i)=>{
    pen.save();
    pen.translate((i%4)*512,Math.floor(i/4)*256);
    pen.fillStyle='#152c45'; pen.fillRect(0,0,512,256);
    const tint=i%2===0?'#ffca58':'#7eeef4';
    pen.strokeStyle=tint; pen.lineWidth=6; pen.strokeRect(12,12,488,232);
    pen.fillStyle=tint; pen.fillRect(25,29,118,198);
    pen.textAlign='center';
    pen.fillStyle='#152c45'; pen.font='bold 84px monospace';
    pen.fillText(no,84,157,100);
    pen.fillStyle='#fff6df'; pen.font='bold 75px "Microsoft YaHei","PingFang SC",sans-serif';
    pen.fillText(title,321,126,311);
    pen.fillStyle=tint; pen.font='bold 29px monospace'; pen.fillText(sub,321,185,306);
    for(let j=0;j<4;j++) pen.fillRect(158+83*j,210,72,5);
    pen.restore();
  });
  const verts=[],uv=[],indices=[];
  function sign(id,x,y,z,w,angle=0) {
    const c=Math.cos(angle),s=Math.sin(angle),h=w*.428;
    bar(dark,x-.14*s,y,z-.14*c,w+.24,h+.24,.25,angle);
    const k=verts.length/3, u=id%4/4, v=1-(Math.floor(id/4)+1)/4;
    for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]) {
      verts.push(x+c*a*w/2,y+b*h/2,z-s*a*w/2);
      uv.push(u+.125+.122*a,v+.125+.119*b);
    }
    indices.push(k,k+1,k+2,k,k+2,k+3);
  }

  function ladder(x,y,z,h) {
    for(const s of [-1,1]) bar(steel,x+s*.416,y+h/2,z,.067,h,.085);
    for(let i=.25;i<h;i+=.4) bar(silver,x,y+i,z,.83,.062,.07);
  }
  function rail(x,y,z,w) {
    for(const h of [.47,1.02]) bar(steel,x,y+h,z,w,.075,.084);
    const n=Math.ceil(w/2);
    for(let j=0;j<=n;j++) bar(steel,x+w*(j/n-.5),y+.51,z,.09,1.02,.096);
  }
  function beacon(x,y,z) {
    pipe(steel,x,y+.41,z,.07,.82);
    part('drum','lamp',coral,x,y+.93,z,.235,.28,.235);
  }
  function hazard(x,y,z,w) {
    bar(dark,x,y,z,w,.44,.11);
    const n=Math.floor(w/.64);
    for(let i=0;i<n;i++) {
      const u=x+w*((i+.5)/n-.5);
      line(lemon,[u-.13,y-.2,z+.067],[u+.13,y+.2,z+.067],.27,.045);
    }
  }
  function flood(x,z,turn=1) {
    circle(x,z,.44,7);
    pipe(steel,x,3.36,z,.122,6.72);
    pipe(dark,x,.42,z,.395,.84);
    pipe(gold,x,.89,z,.26,.16);
    bar(steel,x,6.67,z+.65*turn,.19,.21,1.58);
    line(steel,[x,5.76,z],[x,6.63,z+turn],.125);
    bar(dark,x,6.54,z+1.43*turn,1.46,.38,.8);
    glow(lamp,x,6.32,z+1.43*turn,1.28,.11,.69);
    glow(ivory,x,6.47,z+1.84*turn,1.23,.12,.045);
  }
  // 货箱的端门在 ±X，横向波纹板可从装卸区两边看见。
  function container(x,y,z,color) {
    wall(color,x,y+1.32,z,6.18,2.54,2.68);
    for(const s of [-1,1]) {
      for(const h of [.1,2.54]) bar(steel,x,y+h,z+s*1.33,6.25,.16,.12);
      for(let i=-5;i<=5;i++) wall(color,x+i*.5,y+1.31,z+s*1.362,.168,2.26,.088);
      const end=x+s*3.105;
      bar(dark,end,y+1.32,z,.076,2.57,2.72);
      for(const side of [-1,1]) {
        wall(color,end+s*.049,y+1.31,z+side*.65,.074,2.33,1.22);
        bar(silver,end+s*.1,y+1.3,z+side*.42,.055,2.2,.072);
      }
      wall(ivory,end+s*.094,y+1.94,z+.89,.052,.305,.45);
      wall(ivory,x-1.93,y+1.98,z+s*1.414,1.21,.38,.024);
      wall(dark,x-1.99,y+1.98,z+s*1.433,.77,.087,.015);
    }
  }
  let cargoId=0;
  function stack(x,z,rows,levels) {
    box(x,z,6.46,rows*3,levels*2.67);
    for(let i=0;i<rows;i++) {
      const h=levels>1 && i%2===1 ? levels-1 : levels;
      for(let j=0;j<h;j++) container(x,j*2.66,z+3*(i-(rows-1)/2),containers[(cargoId++*5+i)%6]);
    }
    for(const s of [-1,1]) road(ivory,x+s*3.54,z,.095,rows*3+.38);
  }
  function tank(x,z,r,h,accent) {
    circle(x,z,r+.23,h+1.4);
    pipe(silver,x,h/2,z,r,h);
    for(const y of [.35,h*.42,h-.44]) pipe(steel,x,y,z,r+.088,.28);
    pipe(accent,x,h*.67,z,r+.046,h*.18);
    part('drum','lamp',cyan,x,h*.42+.23,z,r*2+.1,.13,r*2+.1);
    part('cone','frame',ivory,x,h+.48,z,r*2,.96,r*2);
    pipe(dark,x,h+1,z,r*.626,.23);
    pipe(steel,x+.43*r,h+1.56,z,.18,1.14);
    ladder(x,.47,z+r+.09,h-.32);
    beacon(x,h+1.12,z);
  }
  function warehouse(x,z,w,d,h,id,accent) {
    box(x,z,w+.34,d+.42,h);
    wall(silver,x,h/2,z,w,h,d);
    bar(steel,x,.64,z,w+.21,1.28,d+.21);
    bar(dark,x,h-.52,z,w+.4,.95,d+.4);
    wall(accent,x,h-.055,z,w+.65,.27,d+.65);
    for(const s of [-1,1]) {
      const front=z+s*d/2;
      const gate=Math.min(6,w*.54);
      bar(dark,x,2.82,front,gate+.48,5.64,.29);
      for(let i=0;i<9;i++) bar(blue,x,i*.55+.42,front+s*.183,gate,.49,.13);
      glow(id%2 ? cyan : lamp,x,4.23,front+s*.263,gate*.78,.17,.061);
      bar(steel,x,5.47,front+s*.49,gate+.9,.36,1.15);
      glow(lamp,x,5.248,front+s*.92,gate-.44,.09,.13);
      for(const k of [-1,1]) {
        bar(steel,x+k*(w/2-.44),h/2,front,.74,h,.42);
        wall(accent,x+k*(gate*.5+.16),1.38,front+s*.19,.35,2.76,.36);
        line(blue,[x+k*(w/2-.88),h-1,front],[x+k*(w/2-2.8),h-3.25,front],.31,.51);
      }
      const u=x+s*w/2;
      const n=Math.floor(d/3.1);
      for(let j=0;j<n;j++) {
        const a=z+d*((j+.5)/n-.5);
        bar(steel,u,h*.5,a-d/n*.41,.39,h,.31);
        for(const y of [2.74,h-2.23]) {
          bar(ink,u,y,a,.34,1.51,d/n*.68);
          glow((j+id)%3?lamp:cyan,u+.184*s,y,a,.058,.93,d/n*.56);
          bar(dark,u+.224*s,y,a,.043,1.31,.088);
        }
      }
      sign(id,x,h-2.48,front+s*.35,Math.min(w*.53,5.64),s===1?0:PI);
    }
    // 屋顶锯齿采光带、风机和排风立管。
    for(let j=-1;j<=1;j++) {
      const u=x+j*w*.262;
      wall(blue,u,h+.49,z,w*.184,.89,d*.7);
      wall(petrol,u,h+.985,z,w*.158,.11,d*.64);
      for(let k=-1;k<=1;k++) bar(steel,u,h+1.05,z+k*d*.22,w*.19,.11,.14);
    }
    for(const s of [-1,1]) {
      const u=x+s*w*.4;
      pipe(steel,u,h+1.45,z-d*.32,.25,3.1);
      pipe(dark,u,h+2.94,z-d*.32,.34,.29);
    }
    rail(x,h+.1,z+d/2-.29,w-.6);
    if(h>12) beacon(x-w*.4,h+1.07,z+d/2-.29);
  }
  function dock() {
    // 船台中央留宽 40、深 30、高 17 米的净空，雨盖只覆盖边廊和后半部。
    wall(blue,0,.008,-125,50,.064,32);
    road(steel,0,-125,38,29,0,.05);
    for(const s of [-1,1]) {
      const x=s*23.16;
      box(x,-125,4.8,32,19);
      wall(steel,x,2.63,-125,4.6,5.26,32);
      wall(ivory,x,5.27,-125,5,.39,32);
      wall(blue,x,10.25,-125,3.19,9.96,31.36);
      bar(steel,x,15.29,-125,4.17,.54,32);
      wall(ivory,s*20.68,18.61,-125,9.28,.65,32);
      bar(petrol,s*16.21,18.35,-125,.54,.83,32);
      bar(dark,s*20.55,5.4,-125,.27,.64,32);
      for(let j=0;j<7;j++) {
        const z=-138.5+j*4.5;
        bar(ink,s*21.49,9.8,z,.33,4.24,4.22);
        for(const h of [8.55,10.28]) glow((j+h)%3>1?lamp:cyan,s*21.29,h,z,.09,1.23,3.87);
        bar(ink,s*20.79,2.51,z,.21,4.37,3.86);
        for(let k=0;k<5;k++) bar(blue,s*20.63,.83+k*.69,z,.21,.55,3.66);
        glow(cyan,s*20.49,4.32,z,.07,.16,3.38);
        bar(steel,s*24.87,9.73,z,.47,10.2,.63);
        glow(j%2?lamp:cyan,s*24.82,11,z,.19,1.72,3.62);
        pipe(steel,x,16.76,z,.12,2.45);
        road(lemon,s*16.31,z,1.87,.19,0,.064);
        road(ivory,s*12.06,z,.15,3.27,0,.064);
        glow(cyan,s*18.92,.079,z,.2,.038,1.68);
      }
      for(const z of [-140,-130,-120,-110]) {
        bar(dark,x,9.31,z,3.89,18.62,1.24);
        wall(ivory,x,8.48,z+.51,3.37,16.97,1.04);
        wall(petrol,x,3.56,z+1.1,2.76,6.31,.2);
        glow(cyan,x,9.73,z+1.08,.28,4.85,.155);
        line(blue,[s*22.43,13.45,z],[s*17.75,18.23,z],.74,.97);
        line(ivory,[s*22.43,15.22,z],[s*19.64,18.01,z],.56,.96);
        bar(steel,s*19.83,18.99,z,10.96,.36,.64);
        if(z===-110) {
          hazard(x,3.4,z+1.24,2.67);
          sign(15,x,14.24,z+1.35,3.57);
          ladder(x+s*1.18,6.88,z+1.23,5.87);
          beacon(x,19.15,z);
        }
      }
      // 轨道走行梁下的维修吊臂，钢索和吊具局限在两侧设备带。
      const z=s>0?-115:-128;
      bar(dark,18.12*s,17.86,-125,.64,.71,30);
      wall(gold,s*18.12,17.23,z,2.82,.65,3.42);
      for(const k of [-1,1]) {
        pipe(dark,s*18.12,14.74,z+k*.88,.044,4.54);
        line(gold,[s*20.36,6.11,z+k*.64],[s*17.37,8.45,z+k*.64],.29);
      }
      wall(gold,s*18.12,12.55,z,.74,.79,2.58);
      part('rim','frame',dark,s*18.12,11.78,z,1.25,1.25,1.25,PI/2);
      bar(blue,s*17.34,8.45,z,2.4,.32,2.24);
      glow(lamp,s*17.23,17.91,z-2.76,1.45,.12,.67);
      // 入口对称的折线导向标记。
      road(lemon,s*15.23,-125,.16,30,0,.064);
      road(ivory,s*8.13,-105,.22,6.5);
      for(let j=0;j<4;j++) road(gold,s*(7.11+j*.66),-107.32,.32,1.07,s*.47);
    }
    box(0,-142.65,50,3.29,19);
    wall(blue,0,9.54,-142.65,50,19.08,3.26);
    for(let j=-4;j<=4;j++) {
      const x=j*4.54;
      bar(steel,x,7.86,-140.91,4.36,15.68,.39);
      wall(silver,x,6.49,-140.63,3.88,12.6,.29);
      bar(petrol,x,5.98,-140.44,3.92,.99,.15);
      glow(lamp,x,14.19,-140.62,3.88,1.76,.27);
      for(let k=0;k<3;k++) bar(blue,x,1.15+k*.49,-140.435,2.59,.24,.125);
    }
    wall(ivory,0,19.16,-134.46,49.58,.47,18.66);
    for(let j=-4;j<=4;j++) {
      bar(blue,4.75*j,19.49,-134.46,.57,.36,18.48);
      glow(cyan,4.75*j,18.87,-134.46,.29,.13,13.26);
    }
    for(const z of [-138,-126,-110]) {
      for(const h of [18.17,21.37]) bar(steel,0,h,z,50,.76,1.53);
      for(let i=0;i<16;i++) {
        const x=-24.32+i*3.04;
        line(blue,[x,i%2?21.3:18.17,z],[x+3.04,i%2?18.17:21.3,z],.37,.83);
      }
      for(const s of [-1,1]) glow(cyan,s*14,18.17,z+.795,15.48,.2,.075);
    }
    wall(petrol,0,19.81,-109.63,13.52,4.84,1.23);
    sign(0,0,19.79,-108.81,10.16);
    rail(0,21.75,-109.57,49.57);
  }

  function crane() {
    // 起重机横梁沿码头延伸；装卸通道从两组斜撑之间穿过。
    for(const s of [-1,1]) {
      const z=s*11.85;
      for(const x of [117.68,134.32]) {
        box(x,z,4.13,5.26,17.5);
        bar(dark,x,.67,z,3.02,1.34,5.01);
        wall(gold,x,1.77,z,3.41,1.11,4.84);
        for(const a of [-1,1]) {
          bar(steel,x,1.44,z+a*1.58,3.67,1.16,.72);
          glow(lamp,x-1.86,1.43,z+a*1.58,.09,.24,.37);
        }
        const upper=126+(x-126)*.57;
        line(gold,[x,1.88,z],[upper,17.47,z],1.94,1.95);
        line(steel,[x,2.43,z+1.01],[upper,17.21,z+1.01],.27);
        line(gold,[x,3.72,z],[upper,16.97,z-s*4.14],.73);
        bar(steel,upper,17.52,z,2.77,1.27,3.13);
      }
      bar(gold,126,16.87,z,13.68,1.49,2.16);
      bar(dark,126,16.02,z,14.01,.41,2.51);
      for(const x of [117.68,134.32]) {
        road(steel,x,z,4.56,6.41);
        for(const k of [-1,1]) road(lemon,x+k*2.46,z,.15,6.57);
      }
      glow(lamp,126,15.77,z,9.63,.13,.34);
      road(lemon,126,s*7.97,39.27,.19);
      // 两道桁架、倾斜支塔以及拉索。
      const x=126+s*4.54;
      for (const h of [18.05,20.84]) bar(gold,x,h,0,1.06,.89,52);
      for(let j=0;j<20;j++) {
        const za=-25.92+j*2.592;
        line(gold,[x,j%2?18:20.86,za],[x,j%2?20.86:18,za+2.592],.32);
        bar(steel,x,21.8,za,.098,1.19,.11);
      }
      bar(steel,x,22.31,0,.11,.11,52);
      line(gold,[x,21,-12],[x,33,-6],1.07);
      line(gold,[x,21,1],[x,33,-6],1.07);
      for (const end of [-25.63,12,25.58])
        line(dark,[x,32.67,-6],[x,21,end],.108);
      beacon(x,33.52,-6);
      for(const end of [-25.58,25.58]) beacon(x,21.32,end);
    }
    wall(gold,126,33,-6,10.49,1.25,1.41);
    for(let z=-25;z<=25;z+=5) bar(steel,126,19.65,z,9.21,.56,.42);
    wall(steel,126,22.38,-19,8.96,3.21,9.26);
    wall(ivory,126,24.15,-19,9.31,.43,9.62);
    for(const s of [-1,1]) {
      bar(dark,126+s*4.5,22.69,-19,.23,1.69,7.67);
      for(let j=-2;j<=2;j++) glow(cyan,126+s*4.68,22.74,-19+j*1.44,.16,.97,1.27);
    }
    // 面向西侧落点的驾驶舱与作业标识。
    wall(gold,120.23,17.3,-5.73,3.35,3.62,4.27);
    bar(dark,120.23,17.77,-5.73,3.46,1.75,4.38);
    for(let i=-1;i<=1;i++) glow(lamp,118.42,17.78,-5.73+1.35*i,.16,1.34,1.15);
    bar(steel,120.23,19.2,-5.73,3.7,.31,4.91);
    sign(1,120.74,19.47,1.66,8.33,-PI/2);
    for(let i=0;i<5;i++) for(const k of [-1,1])
      road(ivory,107+i*3.1,k*4.12,.32,1.37,-k*.59);
    animated('回收分拣吊具',()=>{
      bar(steel,0,18.38,0,9.93,1.02,3.75);
      wall(gold,0,17.62,0,7.56,.64,3.3);
    },(obj,t)=>obj.position.set(126,0,5+Math.sin(t*.21)*8));
    animated('钢索',()=>{
      for(const x of [-2.56,2.56]) for(const z of [-1.07,1.07]) bar(dark,x,-.5,z,.061,1,.061);
    },(obj,t)=>{
      obj.position.set(126,17.47,5+Math.sin(t*.21)*8);
      obj.scale.y=6.51+3*Math.cos(t*.42);
    });
    animated('吊运中的集装箱',()=>{
      wall(gold,0,-.12,0,6.92,.52,3.18);
      hazard(0,-.14,1.64,6.43);
      container(0,-3,0,petrol);
    },(obj,t)=>obj.position.set(126,10.96-3*Math.cos(t*.42),5+Math.sin(t*.21)*8));
  }
  // 货运线架空，支撑立柱仅占用货场边缘。
  function transit(x,z) {
    for(let j=-2;j<=2;j++) {
      // 让出两座侧桥向东延伸的直行带。
      const v=z+j*10+(j===0 ? 4*Math.sign(z) : 0);
      box(x,v,1.29,1.29,6.83);
      wall(steel,x,3.32,v,1.23,6.64,1.23);
      wall(gold,x,1.1,v,1.31,.52,1.31);
      for(const s of [-1,1]) line(blue,[x,4.45,v],[x+s*1.64,6.27,v],.47);
    }
    bar(blue,x,6.51,z,4.41,.71,44);
    for(const s of [-1,1]) {
      bar(dark,x+s*1.48,6.92,z,.34,.24,44);
      glow(cyan,x+s*2.23,6.59,z,.095,.115,43.61);
    }
    sign(10,x-.28,4.51,z+4*Math.sign(z)+.92,3.73);
    animated('自动物流车',()=>{
      bar(dark,0,7.13,0,3.84,.48,7.81);
      wall(ivory,0,8.15,0,3.31,1.72,7.13);
      wall(petrol,0,8.83,0,3.44,.47,7.26);
      for(const end of [-1,1]) {
        bar(steel,0,8.18,end*3.55,3.03,.91,.16);
        for(const s of [-1,1]) glow(cyan,s*1.26,7.6,end*3.64,.46,.2,.15);
      }
    },(obj,t)=>obj.position.set(x,0,z+17.97*Math.sin(.31*t+z)));
  }
  dock();
  crane();
  // 停机坪两翼错开高度，留出南北向检修道路和环路的交叉口。
  for(const s of [-1,1]) {
    warehouse(59*s,-116.6,24,17.4,12.76,s<0?2:3,s<0?petrol:gold);
    warehouse(78.32*s,-139.36,16.23,16.61,16.08,s<0?4:5,blue);
    warehouse(45.7*s,-141.6,24.26,12.51,10.83,9,petrol);
    tank(62.67*s,-140,2.63,14.14,gold);
    tank(67.11*s,-131.6,2.01,10.83,petrol);
    line(steel,[62.67*s,12.12,-140],[67.11*s,9.46,-131.6],.57,.57,'drum');
    stack(31.88*s,-121.65,4,2);
    stack(79.81*s,-118.71,3,2);
    flood(30.71*s,-104.31);
    flood(51.15*s,-103.21);
    flood(84.45*s,-104.76);
    warehouse(118.8*s,-138.47,33.65,18.64,18.89,4,steel);
    warehouse(137.68*s,-113.41,21.88,17.48,11.19,6,gold);
    for(const x of [106.61,114.5]) {
      tank(s*x,-113.45,3.41,x<110?17.66:13.61,rust);
      tank(s*x,-105.12,2.17,8.83,petrol);
    }
    // 桥侧只安排低矮货位和照明，桥头中线与外环均可通行。
    for(const x of [19,63,114,139]) stack(s*x,-83.61,2,1);
    for(const x of [9,31,50,83,128]) flood(s*x,-82.44);
    for(const x of [31,72,101,145]) flood(s*x,-129.36);
    for(const z of [12.4,45.62]) flood(84,s*z);
    stack(83.11,54*s,3,1);
    stack(83.14,18*s,2,1);
    warehouse(137.12,s*48.31,22.66,23.14,s>0?15.81:11.71,s>0?8:7,s>0?petrol:rust);
    warehouse(114.43,s*55.9,16.88,14.91,s>0?9.71:13.61,s>0?6:9,blue);
    stack(143.72,21.17*s,5,3);
    stack(117.87,35.75*s,3,2);
    stack(128.08,22.3*s,4,2);
    flood(136.34,30.08*s);
    flood(111.91,11.21*s);
    transit(102.8,32.07*s);
  }
  // 低位导视牌供步行时辨认方向，不挤占直通车道。
  for(const [x,z,id,angle] of [[-9.46,-103.24,0,0],[9.46,-103.24,12,0],
    [113.47,8.98,1,-PI/2],[113.47,-8.98,14,-PI/2],[83.78,36.7,13,-PI/2],
    [47.76,-83.33,11,0]]) {
    const c=Math.cos(angle),s=Math.sin(angle);
    box(x,z,angle ? .62 : 4.31,angle ? 4.31 : .62,3.58);
    for(const k of [-1,1]) {
      const u=x+k*1.68*c,v=z-k*1.68*s;
      pipe(steel,u,1.37,v,.133,2.74);
      pipe(gold,u,.33,v,.216,.66);
    }
    sign(id,x+s*.29,2.67,z+c*.29,4.11,angle);
    sign(id,x-s*.29,2.67,z-c*.29,4.11,angle+PI);
    glow(cyan,x,3.71,z,3.87,.075,.22,angle);
  }
  tank(114.82,-70.16,3.08,14.81,gold);
  tank(121.82,-69.71,2.43,11.28,steel);
  stack(139.11,-69.55,3,2);

  const atlas=new T.CanvasTexture(sheet);
  atlas.colorSpace=T.SRGBColorSpace;
  atlas.anisotropy=4;
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);
  const lettering=new T.Mesh(geometry,new T.MeshBasicMaterial({map:atlas,toneMapped:false}));
  lettering.name='港区指示牌';
  zone.add(lettering);
  const tint=new T.Color();
  for(const [owner,batches] of groups) {
    for(const {shape,paint,matrices,colors} of batches.values()) {
      const mesh=new T.InstancedMesh(geometries[shape],paints[paint],matrices.length);
      mesh.name='港区 · '+shape+' / '+paint;
      matrices.forEach((m,i)=>{
        mesh.setMatrixAt(i,m);
        mesh.setColorAt(i,tint.setHex(colors[i]));
      });
      mesh.castShadow=paint==='coat';
      mesh.receiveShadow=paint!=='lamp';
      mesh.computeBoundingSphere();
      owner.add(mesh);
    }
  }
  scene.add(zone);
  function update(t) {for(const run of updates) run(t);}
  update(0);
  return update;
}
