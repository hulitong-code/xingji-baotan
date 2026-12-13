import * as T from 'three';

// 每个建筑在自己的坐标系中朝 +Z，街角店铺和侧立面可以复用相同的构件。
const PI = Math.PI;
const ivory = 0xeee5d7, stone = 0xb1bdcb, cream = 0xffefd2, steel = 0x647488;
const slate = 0x46546b, dusk = 0x635c78, navy = 0x2d374c, shadow = 0x202d41;
const teal = 0x309aa3, cyan = 0x8af6ed, amber = 0xffc45e, gold = 0xffaa40;
const red = 0xd55a73, plum = 0x975279, sky = 0x568bb4;
const leaves = [0x3f8867, 0x70a758, 0x9bc661, 0x4a9a77, 0xc2ce6c];

function frame(x, y, z, angle) {
  const c = Math.cos(angle), s = Math.sin(angle);
  return {
    angle,
    at(u,v,w) { return [x+c*u+s*w, y+v, z-s*u+c*w]; },
    child(u,v,w,a = 0) { return frame(...this.at(u,v,w), angle+a); }
  };
}

// 一张图集容纳店招、门牌和图标，留出边距避免远看时串色。
function signAtlas() {
  const sheet = document.createElement('canvas');
  sheet.width = 2048;
  sheet.height = 2048;
  const g = sheet.getContext('2d');
  const cells = new Map();
  const vertices = [], uvs = [], indices = [];
  function stamp(title, sub, accent, icon) {
    const key = [title, sub, accent, icon].join('/');
    if (cells.has(key)) return cells.get(key);
    const slot = cells.size, x = (slot%4)*512, y = Math.floor(slot/4)*192;
    if (y+192 > sheet.height) throw new Error('Market sign atlas full');
    const color = '#' + accent.toString(16).padStart(6,'0');
    g.save();
    g.translate(x,y);
    g.fillStyle = '#162b43';
    g.fillRect(0,0,512,192);
    g.lineJoin = g.lineCap = 'round';
    g.strokeStyle = color;
    g.lineWidth = 4;
    g.strokeRect(12,12,488,168);
    g.fillStyle = color;
    g.fillRect(15,14,70,7);
    g.fillRect(428,172,70,7);
    g.save();
    g.translate(87,94);
    g.shadowBlur = 16;
    g.shadowColor = color;
    g.lineWidth = 7;
    const draw = path => g.stroke(new Path2D(path));
    if (icon === 'bar') {
      draw('M-48 -32H48L0 18Z M0 18V48 M-25 48H25 M-30 -13H30 M15 -13L36 -54H51');
      g.beginPath(); g.arc(-30,-38,16,0,2*PI); g.stroke();
    } else if (icon === 'cycle') {
      for (let i=0; i<3; i++) {
        draw('M-40 -9L-14 -50H6L28 -15 M8 -20L28 -15L32 -36');
        g.rotate(PI*2/3);
      }
    } else if (icon === 'home') {
      draw('M-49 -5L0 -49L49 -5 M-35 -9V40H35V-9 M-12 40V8H12V40 M21 -29V-44H33V-18');
    } else if (icon === 'shield') {
      draw('M0 -51L45 -34V-7Q43 30 0 53Q-43 30 -45 -7V-34Z M-20 0L-4 15L21 -14');
    } else {
      draw('M0 -48L12 -13L47 0L12 13L0 48L-12 13L-47 0L-12 -13Z');
      g.beginPath(); g.ellipse(0,0,57,22,-.58,0,2*PI); g.stroke();
    }
    g.restore();
    g.fillStyle = '#fff8dd';
    g.font = 'bold 71px "Microsoft YaHei","PingFang SC",sans-serif';
    g.textAlign = 'center';
    g.fillText(title,314,108,334);
    g.fillStyle = color;
    g.font = 'bold 23px monospace';
    g.fillText(sub,314,150,305);
    g.restore();
    const uv = [(x+6)/2048,1-(y+186)/2048,(x+506)/2048,1-(y+6)/2048];
    cells.set(key,uv);
    return uv;
  }
  return {
    add(f,w,h,title,sub,accent,icon) {
      const [u,v,U,V] = stamp(title,sub,accent,icon);
      const i = vertices.length/3;
      for (const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]) vertices.push(...f.at(x*w/2,y*h/2,0));
      uvs.push(u,v,U,v,U,V,u,V);
      indices.push(i,i+1,i+2,i,i+2,i+3);
    },
    finish(group) {
      const tex = new T.CanvasTexture(sheet);
      tex.colorSpace = T.SRGBColorSpace;
      tex.anisotropy = 4;
      const geom = new T.BufferGeometry();
      geom.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
      geom.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
      geom.setIndex(indices);
      const mesh = new T.Mesh(geom,new T.MeshBasicMaterial({map:tex,toneMapped:false}));
      mesh.name = '市场星 · 店招';
      group.add(mesh);
    }
  };
}

// 门窗与招贴共用一张图集。每行对应一处地标，两扇橱窗各画一次。
function streetAtlas() {
  const sheet=document.createElement('canvas');
  sheet.width=sheet.height=2048;
  const g=sheet.getContext('2d'), pos=[], uv=[], index=[];
  const ink='#262136',brass='#e0a15c',milk='#fff0bd';
  const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
  function disc(x,y,r,c) {
    g.beginPath();g.arc(x,y,r,0,PI*2);g.fillStyle=c;g.fill();
  }
  function path(d,c,stroke=0) {
    const shape=new Path2D(d);
    if(stroke){g.strokeStyle=c;g.lineWidth=stroke;g.stroke(shape);}
    else {g.fillStyle=c;g.fill(shape);}
  }
  function text(str,x,y,size,c,limit=320) {
    g.fillStyle=c;g.textAlign='center';g.font='bold '+size+'px sans-serif';
    g.fillText(str,x,y,limit);
  }
  function panel(f,w,h,x,y,W,H,paint) {
    g.save();g.translate(x,y);g.beginPath();g.rect(0,0,W,H);g.clip();paint();g.restore();
    const i=pos.length/3;
    for(const [s,t] of [[0,1],[1,1],[1,0],[0,0]]) {
      pos.push(...f.at((s-.5)*w,(.5-t)*h,0));
      uv.push((x+3+s*(W-6))/2048,1-(y+3+t*(H-6))/2048);
    }
    index.push(i,i+1,i+2,i,i+2,i+3);
  }
  function lamp(x,y) {
    const glow=g.createRadialGradient(x,y,5,x,y,123);
    glow.addColorStop(0,'#fff2ae');glow.addColorStop(.44,'#ffd4609a');glow.addColorStop(1,'#ffc76500');
    rect(x-123,y-123,246,246,glow);
    rect(x-2,0,4,y,ink);
    disc(x,y,15,milk);
    g.save();g.translate(x,y);path('M-37 -4L-13 -31H13L37 -4Z','#562939');
    rect(-38,-6,76,5,brass);g.restore();
  }
  function glass(k,right,door) {
    const W=door?220:768,H=door?390:320;
    const bg=g.createLinearGradient(0,0,0,H);
    const colors=[
      ['#412338','#bc5041','#ffb458','#522234'],['#193a53','#3a787e','#f8c581','#263347'],
      ['#263447','#437380','#ecab5b','#313047'],['#1b2334','#4e4b62','#9b7673','#252138']
    ][k];
    colors.forEach((c,i)=>bg.addColorStop(i/3,c));rect(0,0,W,H,bg);
    if(door) {
      lamp(110,75);
      for(let j=0;j<4;j++)rect(4,280+j*32,213,5,'#26193266');
      rect(0,253,220,32,ink);
      rect(0,255,220,4,brass);
      if(right){
        path('M42 147L110 107L178 147',ink,3);
        rect(29,144,162,70,ink);rect(32,147,156,64,k===0?'#932c41':'#376074');
        text(['营业中','请按铃','','停用'][k],110,191,32,milk);
      }
    } else if(k===0) {
      // 酒架、瓶颈反光、吊灯和吧凳。
      for(let i=0;i<2;i++) {
        const y=133+i*88;
        for(let j=0;j<21;j++) {
          const x=16+j*36, n=(j*7+i*3+(right?5:0))%11;
          const c=['#58313c','#473145','#355650','#874235'][n%4],h=30+n*2;
          rect(x-10,y-h,22,h,c);rect(x-4,y-h-19,10,21,c);
          rect(x-5,y-h-19,12,5,brass);rect(x-8,y-h+6,3,h-10,'#ffc77490');
          rect(x-7,y-21,17,12,n%2?'#dc9a59':'#e9c98b');
        }
        rect(0,y,768,14,ink);rect(0,y,768,3,brass);
      }
      for(const x of [93,337,646])lamp(x+(right?35:0),70+x%32);
      rect(0,235,768,85,'#542736');rect(0,230,768,10,ink);rect(0,229,768,4,milk);
      for(let i=0;i<4;i++){
        const x=100+i*185;rect(x-7,272,14,60,ink);
        rect(x-46,265,92,15,ink);rect(x-46,258,92,9,'#b24e4f');
      }
    } else if(k===1) {
      // 百叶窗下的阅读角和盆栽。
      lamp(right?541:241,101);
      for(let i=0;i<7;i++){rect(0,12+i*12,W,8,'#182739c9');rect(0,19+i*12,W,2,'#85d4c5');}
      for(const x of [70,680])rect(x,0,3,99,ink);
      const x=right?146:605;
      for(let i=0;i<11;i++){
        g.save();g.translate(x,255);g.rotate((i-5)*.24);
        g.scale(1,1.8+(i%4)*.33);
        path('M0 0Q-27 -33 0 -58Q30 -32 0 0',i%2?'#1c4142':'#3b6551');g.restore();
      }
      rect(x-49,229,98,55,'#703e38');rect(x-55,225,110,11,brass);
      for(let i=0;i<9;i++){
        const h=38+i*31%53, u=(right?424:89)+i*25;
        rect(u,281-h,22,h,['#854143','#315464',ink][i%3]);rect(u+2,289-h,18,3,brass);
      }
      rect(0,280,W,44,ink);
    } else if(k===2) {
      // 回收铺陈列旧收音机、涡轮零件和带编号的检测仪。
      for(let row=0;row<2;row++){
        for(let j=0;j<5;j++){
          const x=14+j*154,y=62+row*123;
          rect(x,y,130,100,ink);rect(x+5,y+5,120,86,'#5d6670');
          if((j+row+(right?1:0))%2){
            disc(x+65,y+48,40,ink);
            for(let r=34;r>=9;r-=8){disc(x+65,y+48,r,'#90a4a3');disc(x+65,y+48,r-3,ink);}
            disc(x+65,y+48,9,brass);
          }else{
            rect(x+14,y+17,68,46,'#142335');rect(x+18,y+21,60,38,'#438685');
            text('0'+(row*5+j),x+48,y+49,23,'#96f7db');
            disc(x+104,y+38,14,ink);disc(x+106,y+35,9,brass);
            for(let m=0;m<9;m++)rect(x+14+m*11,y+74,7,11,ink);
          }
        }
        rect(0,162+row*123,W,17,ink);rect(0,162+row*123,W,5,brass);
      }
      rect(28,24,712,9,milk);
    } else {
      for(let i=0;i<8;i++)rect(i*108-20,160+i*39%100,93,180,'#312d3f');
      path('M24 8L166 152 126 227 178 320M166 152L283 165 310 256M126 227L43 240M465 0L530 110 651 156 709 255M530 110L475 175', '#dad8d982',4);
      rect(0,266,W,57,ink);
    }
    // 斜向反光和玻璃四周的压暗层。
    g.save();g.transform(1,0,-.49,1,right?72:0,0);
    for(let i=0;i<3;i++){
      rect(106+i*297,0,62,H,'#fffeec25');rect(182+i*297,0,15,H,'#fffeec28');
    }
    g.restore();
    for(let i=0;i<5;i++){g.strokeStyle='#11192e35';g.lineWidth=4;g.strokeRect(i*4,i*4,W-i*8,H-i*8);}
    rect(0,31,W,3,'#fffbdd75');
  }
  return {
    add(f,k,s,x,w,width){
      const right=s>0, y=k*512;
      panel(f.child(x,1.7,.19),w,1.76,right?768:0,y,768,320,()=>glass(k,right,false));
      if(k!==2)panel(f.child(s*width*.248,1.65,.248),width*.415,1.83,right?1780:1540,y,220,390,()=>glass(k,right,true));
      const col=['#a03546','#2b626b','#cb672c','#70546b'][k];
      panel(f.child(s*4.55,4.08,.125),1.53,.92,right?565:10,y+328,300,178,()=>{
        rect(0,0,300,178,milk);rect(9,9,282,160,col);
        disc(64,69,37,'#ffc471');path('M12 91L119 58 67 84Z',milk);
        rect(19,123,262,32,ink);
        text((right?['驻唱夜','夜间静音','零件寄售','检修通知']:['今日特饮','访客登记','旧机换新','暂停供电'])[k],194,79,36,milk,158);
        text((right?['LIVE   /   21:00','QUIET   /   22:00','PARTS   /   24','SERVICE   /   09']:['JAZZ   /   07','HAVEN   /   NW','TRADE   /   IN','POWER   /   OFF'])[k],150,147,22,milk);
      });
    },
    finish(group){
      const tex=new T.CanvasTexture(sheet);
      tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(index);
      group.add(new T.Mesh(geo,new T.MeshBasicMaterial({map:tex,toneMapped:false})));
    }
  };
}

export function buildBlocks(ctx) {
  const group = new T.Group();
  group.name = '市场星 · 港区街坊';
  const signs = signAtlas();
  let seed = 58237;
  function random() {
    seed = (Math.imul(seed,1664525)+1013904223) >>> 0;
    return seed/4294967296;
  }
  const batches = new Map();
  const geometry = {
    block: new T.BoxGeometry(),
    round: new T.CylinderGeometry(.5,.5,1,16),
    cap: new T.CylinderGeometry(.31,.5,1,16),
    bush: new T.IcosahedronGeometry(.5,0),
    ring: new T.TorusGeometry(.46,.04,6,28)
  };
  const paint = {
    wall: new T.MeshStandardMaterial({roughness:.73,metalness:.12}),
    alloy: new T.MeshStandardMaterial({roughness:.46,metalness:.43}),
    lit: new T.MeshBasicMaterial({toneMapped:false}),
    leaf: new T.MeshLambertMaterial({flatShading:true})
  };
  const helper = new T.Object3D();
  const rotation = new T.Euler(0,0,0,'YXZ');
  function piece(f,shape,mat,color,x,y,z,w,h,d,rx=0,rz=0,ry=0) {
    const key = shape+'-'+mat;
    if (!batches.has(key)) batches.set(key,{shape,mat,matrices:[],colors:[]});
    const b = batches.get(key);
    helper.position.set(...f.at(x,y,z));
    helper.scale.set(w,h,d);
    helper.quaternion.setFromEuler(rotation.set(rx,f.angle+ry,rz));
    helper.updateMatrix();
    b.matrices.push(helper.matrix.clone());
    b.colors.push(color);
  }
  const block = (f,col,...a) => piece(f,'block','wall',col,...a);
  const trim = (f,col,...a) => piece(f,'block','alloy',col,...a);
  const light = (f,col,...a) => piece(f,'block','lit',col,...a);
  const pipe = (f,col,x,y,z,r,h,rx=0,rz=0) => piece(f,'round','alloy',col,x,y,z,2*r,h,2*r,rx,rz);
  function solid(f,w,d,h) {
    const [x,,z] = f.at(0,0,0);
    if (Math.abs(Math.sin(f.angle)) > .5) ctx.box(x,z,d,w,h);
    else ctx.box(x,z,w,d,h);
  }
  function placard(f,w,h,info) {
    trim(f,navy,0,0,0,w+.24,h+.23,.22);
    trim(f,stone,0,0,.121,w+.11,h+.11,.06);
    signs.add(f.child(0,0,.16),w,h,...info);
  }
  function planter(f,w,flowers=false) {
    block(f,stone,0,.19,0,w,.38,.66);
    trim(f,ivory,0,.36,0,w+.09,.12,.75);
    block(f,slate,0,.421,0,w-.08,.035,.59);
    for (let i=0; i<w*2.35; i++) {
      const x = -.5*w+.24+i*.4, h = .38+random()*.5;
      piece(f,'bush','leaf',leaves[i%5],x,.4+h*.31,random()*.26-.13,.76,h,.62,.2,random()-.5,random()*3);
      if (flowers && i%2) piece(f,'bush','leaf',i%3?0xf98ca6:amber,x,.47+h*.66,.08,.44,.38,.36);
    }
  }
  function rail(f,w) {
    for (const y of [.34,.94]) trim(f,slate,0,y,0,w,.065,.072);
    const count = Math.ceil(w/1.55);
    for(let i=0; i<=count; i++) trim(f,steel,w*(i/count-.5),.49,0,.075,.98,.075);
  }
  function windowBay(f,w,h,lit=false,broken=false) {
    const panes = Math.max(2,Math.round(w/1.15));
    trim(f,navy,0,0,0,w+.17,h+.21,.15);
    const pane = (lit?light:block);
    pane(f,lit?(random()<.45?amber:0xffdf90):(broken?shadow:0x53788d),0,0,.083,w,h,.045);
    pane(f,lit?0xffefb0:0x83a5b1,0,h*.335,.11,w,.09,.021);
    for(let j=1;j<panes;j++) trim(f,slate,w*(j/panes-.5),0,.14,.065,h,.06);
    trim(f,stone,0,-h*.5-.09,.08,w+.29,.11,.29);
    if (broken) {
      trim(f,dusk,0,.07,.21,w*.85,.15,.055,0,.25);
      trim(f,steel,w*.11,-.16,.25,w*.67,.18,.065,0,-.31);
    }
  }
  function awning(f,w,accent,striped=false) {
    const count = Math.ceil(w/.67);
    for (let i=0; i<count; i++) {
      const x = w*((i+.5)/count-.5);
      const col = striped && i%2 ? cream : accent;
      block(f,col,x,-.21,.76,w/count-.013,.10,1.64,.28);
      block(f,col,x,-.56,1.53,w/count-.012,.235,.085);
    }
    trim(f,navy,0,-.465,1.45,w+.12,.10,.105);
    light(f,0xffdda0,0,-.522,1.37,w-.19,.063,.08);
    for (const s of [-1,1]) {
      trim(f,steel,s*(w/2-.13),-.56,.71,.07,.095,1.56,-.26);
      trim(f,steel,s*(w/2-.13),-.56,.09,.12,.94,.15);
    }
  }
  function entrance(f,w,accent,industrial=false) {
    const width = industrial ? 3.46 : 2.45;
    trim(f,shadow,0,1.51,0,width+.46,3.02,.21);
    for(const s of [-1,1]) {
      trim(f,steel,s*(width*.5+.12),1.5,.135,.205,3,.26);
      light(f,cyan,s*(width*.5+.12),2.44,.28,.069,.79,.038);
      trim(f,slate,s*width*.247,1.39,.155,width*.48,2.78,.074);
      if (!industrial) {
        light(f,amber,s*width*.248,1.65,.203,width*.415,1.83,.03);
        light(f,0xffe4a0,s*width*.248,2.29,.23,width*.415,.13,.026);
        trim(f,navy,s*.16,1.32,.29,.07,.56,.08);
        trim(f,accent,s*width*.248,.33,.204,width*.4,.18,.045);
      }
    }
    if (industrial) {
      for(let j=0;j<9;j++) trim(f,steel,0,.21+j*.3,.22,width-.09,.224,.095);
      light(f,amber,0,1.93,.284,width*.75,.17,.035);
      trim(f,shadow,0,1.45,.305,.07,2.7,.082);
      for(let i=-3;i<=3;i++) trim(f,gold,i*.42,.33,.28,.21,.23,.05,0,.4);
    }
    trim(f,accent,0,2.956,.16,width+.52,.19,.36);
    block(f,stone,0,.066,.32,width+.43,.132,.68);
    if(w>8) {
      const sideW = (w-width-2.25)*.5;
      for(const s of [-1,1]) {
        const x=s*(width*.5+.66+sideW*.5);
        windowBay(f.child(x,1.7,.06),sideW,1.76,true);
        trim(f,slate,x,.56,.18,sideW+.2,.29,.32);
        for(let k=-1;k<=1;k++) trim(f,steel,x+k*.31,.53,.36,.13,.15,.03);
      }
    }
  }
  function vents(f,w) {
    trim(f,slate,0,.49,0,w,.98,.89);
    block(f,stone,0,.96,0,w+.1,.121,.96);
    for(let j=0;j<4;j++) trim(f,steel,0,.24+j*.167,.46,w-.18,.067,.12);
    for(const s of [-1,1]) pipe(f,navy,s*(w*.5-.11),.45,-.16,.12,1.17);
  }
  function tower(f,h,r) {
    pipe(f,steel,0,h/2,0,r,h);
    piece(f,'cap','alloy',stone,0,h+.22,0,r*2,.44,r*2);
    pipe(f,slate,0,h+.51,0,r*.62,.18);
    for (const y of [.16,h*.57,h-.22]) pipe(f,navy,0,y,0,r+.055,.16);
    piece(f,'round','lit',amber,0,h*.57+.13,0,r*2+.08,.077,r*2+.08);
    pipe(f,dusk,r*.74,h+.77,0,.13,.93);
  }
  function aerial(f,h) {
    pipe(f,slate,0,h/2,0,.057,h);
    for(let i=0;i<3;i++) pipe(f,stone,0,h-.6-i*.4,0,.035,1.22+i*.26,0,PI/2);
    piece(f,'round','lit',0xff786a,0,h,0,.14,.24,.14);
  }
  function tankPipes(f,w) {
    for(const s of [-1,1]) {
      pipe(f,steel,s*(w*.5-.3),1.45,0,.23,2.9);
      pipe(f,steel,s*(w*.5-.49),3.05,0,.23,.59,0,s*.77);
      for (const y of [.42,2.52]) pipe(f,navy,s*(w*.5-.3),y,0,.28,.14);
    }
    pipe(f,steel,0,3.24,0,.23,w-1.1,0,PI/2);
    for(let i=-2;i<=2;i++) pipe(f,navy,i*(w-1.4)/4,3.24,0,.266,.135,0,PI/2);
  }
  function balcony(f,w,flowers) {
    block(f,stone,0,0,.55,w+.22,.22,1.37);
    trim(f,slate,0,-.09,1.185,w+.31,.14,.154);
    rail(f.child(0,.1,1.14),w);
    for (const s of [-1,1]) rail(f.child(s*w/2,.1,.6,s*PI/2),1.12);
    if(flowers) planter(f.child(w*.2,.1,.73),w*.47,true);
  }
  function facades(f,w,d,callback) {
    callback(f.child(0,0,d/2),w,0);
    for (const s of [-1,1]) callback(f.child(s*w/2,0,0,s*PI/2),d,s);
    callback(f.child(0,0,-d/2,PI),w,2);
  }
  function shell(f,w,d,h,wall,accent) {
    block(f,wall,0,h*.5,0,w,h,d);
    trim(f,slate,0,.265,0,w+.18,.53,d+.18);
    trim(f,navy,0,h-.24,0,w+.27,.34,d+.27);
    block(f,accent,0,h-.033,0,w+.45,.18,d+.45);
    for(const s of [-1,1]) for(const k of [-1,1])
      trim(f,steel,s*(w/2-.105),h*.5,k*(d/2-.105),.36,h-.3,.36);
  }
  function floor(f,w,d,h,wall,accent,kind='') {
    shell(f,w,d,h,wall,accent);
    facades(f,w,d,(side,length,face)=>{
      const count = Math.max(1,Math.round(length/3.6)), step = (length-.98)/count;
      const front = face === 0;
      for(let i=0;i<count;i++) {
        const x = step*(i-(count-1)/2);
        const broken = kind==='ruin' && random() < .46;
        windowBay(side.child(x,h*.53,.04),step-.44,h*.48,!broken && random()>.33,broken);
        if (kind==='ruin' && (i%2 || front)) {
          balcony(side.child(x,.31,0),step-.16,random()>.47);
          if (random()>.55) {
            const strand = .82+random()*1.6;
            for (let v=0;v<strand;v+=.23)
              piece(side,'bush','leaf',leaves[Math.floor(random()*4)],x+.65+.13*Math.sin(v*5),.8-v,1.35,.49-v*.12,.45,.32,0,v);
          }
        }
      }
      if (kind==='loft' && face!==2) {
        light(side,cyan,0,h-.29,.17,length*.73,.071,.044);
        trim(side,slate,0,h-.5,.2,length-.46,.1,.5);
      }
    });
  }
  function barrelRoof(f,w,d,accent) {
    const slices = 8;
    for(let i=0;i<slices;i++) {
      const a=(i/slices-.5)*1.26, b=((i+1)/slices-.5)*1.26;
      const radius=(d+.5)/(2*Math.sin(.63)), pitch=(a+b)*.5;
      const z=radius*Math.sin(pitch), y=radius*(Math.cos(pitch)-Math.cos(.63));
      block(f,i===3||i===4?stone:accent,0,y,z,w+.45,.24,2*radius*Math.sin((b-a)/2)+.044,pitch);
      for(let j=-2;j<=2;j++) trim(f,slate,j*(w+.32)/4,y+.12,z,.091,.112,2*radius*Math.sin((b-a)/2)+.07,pitch);
    }
    for(const s of [-1,1]) {
      for(let j=0;j<slices/2;j++) {
        const a=(j+.5)*1.26/slices;
        const r=d/(2*Math.sin(.63)), h=r*(Math.cos(a)-Math.cos(.63))+.04;
        block(f,steel,0,h/2,s*r*Math.sin(a),w,h,r*.16*Math.cos(a));
      }
    }
  }
  // 转角门廊两翼、背墙及设备带。
  function shopBase(f,w,d,h,accent,info,main=false,industrial=false) {
    solid(f,w+.32,d+.44,h);
    shell(f,w,d,h,main?ivory:stone,accent);
    const front=f.child(0,0,d/2);
    trim(front,slate,0,1.67,.02,w-.52,3.23,.083);
    entrance(front,w,accent,industrial);
    const signW = main ? 5.15 : Math.min(3.65,w-.92);
    // 招牌向前伸至篷顶上方，从门前的行人视角也能读到整行字。
    for(const s of [-1,1]) {
      const x=s*signW*.39;
      trim(front,navy,x,main?4.89:4.41,.65,.094,.11,1.31);
      trim(front,steel,x,main?4.09:3.83,.65,.094,.095,1.31);
    }
    placard(front.child(0,main?4.53:4.12,1.35),signW,main?1.68:1.19,info);
    awning(front.child(0,3.59,.16),main ? w-1.25 : w-.67,accent,accent===red||accent===plum);
    facades(f,w,d,(side,length,face)=>{
      if(face===0) return;
      const usable=length-1.38, n=Math.max(1,Math.floor(usable/3.05));
      trim(side,slate,0,3.33,.04,length-.36,.39,.21);
      for(let i=0;i<n;i++) {
        const x=usable*((i+.5)/n-.5);
        windowBay(side.child(x,1.91,.03),usable/n-.55,1.6,random()>.36);
        light(side,i%2?amber:cyan,x,3.33,.152,usable/n-.56,.1,.04);
      }
      if (main && face!==2) placard(side.child(0,4.49,.15),4.33,1.46,info);
      if (face===2 || main) {
        const x=length/2-.48;
        pipe(side,steel,x,h/2,.17,.106,h);
        for (const y of [.73,h-.64]) pipe(side,navy,x,y,.17,.144,.18);
      }
    });
  }
  const tavern=['老酒吧','LAST CALL   /   07',cyan,'bar'];
  const refuge=['大魁安全屋','HAVEN   /   NW',amber,'shield'];
  const salvage=['旧物回收店','RECLAIM   /   24',0x85ffcb,'cycle'];
  const estate=['废旧居民楼','HABITAT   /   09',amber,'home'];

  const street=streetAtlas();
  function frontage(front,info) {
    const k=[tavern,refuge,salvage,estate].indexOf(info);
    const width=k===2?3.46:2.45, w=(14-width-2.25)/2;
    const accent=[red,teal,gold,dusk][k];
    for(const s of [-1,1]) {
      const x=s*(width*.5+.66+w*.5);
      street.add(front,k,s,x,w,width);
      trim(front,steel,x,2.25,.217,w,.048,.072);
      trim(front,accent,x,.767,.237,w+.18,.057,.108);
      if(k===3) {
        for(const i of [-1,1]) {
          trim(front,i>0?0x986956:0xab7e64,x+i*.09,1.64,.282+i*.032,w*.88,.183,.053,0,s*i*.31);
          for(const j of [-1,1])pipe(front,steel,x+i*.09+j*w*.38,1.64+j*s*i*w*.12,.322+i*.032,.034,.021,PI/2);
        }
      }
      // 两侧走线槽和带扣件的金属检修板。
      trim(front,steel,s*5.91,4.21,.083,.14,1.73,.141);
      for(const y of [3.58,4.43,4.89])trim(front,stone,s*5.91,y,.175,.235,.103,.079);
      trim(front,slate,s*4.55,4.08,.065,1.64,1.04,.094);
      trim(front,steel,s*4.5,4.899,.054,2.76,.063,.1);
      for(const y of [.32,1.84,2.91]){
        trim(front,navy,s*(width/2+.12),y,.272,.162,.138,.023);
        pipe(front,stone,s*(width/2+.12),y,.298,.033,.028,PI/2);
      }
      if(k!==2){
        for(const y of [1.09,1.54])trim(front,stone,s*.16,y,.328,.103,.042,.08);
        trim(front,steel,s*.61,2.27,.251,1.04,.042,.032);
        light(front,k===3?red:amber,s*.61,.545,.218,.69,.019,.023);
      }
      const boxX=s*(width/2+.431);
      if(s===1){
        trim(front,navy,boxX,1.35,.137,.283,.522,.184);
        trim(front,stone,boxX,1.35,.235,.253,.47,.037);
        light(front,k===3?red:cyan,boxX,1.49,.266,.176,.078,.02);
        for(let i=-1;i<=1;i++)for(let j=0;j<3;j++)trim(front,navy,boxX+i*.061,1.24+j*.061,.259,.042,.037,.025);
      }else{
        trim(front,accent,boxX,1.85,.143,.28,.649,.16);
        for(const y of [1.67,1.78,1.89,2])trim(front,navy,boxX,y,.24,.211,.053,.071,-.26);
      }
      if(k===2){
        const fan=front.child(s*3.171,4.08,.128);
        pipe(fan,navy,0,0,0,.409,.179,PI/2);
        piece(fan,'ring','alloy',steel,0,0,.099,.863,.863,.73);
        for(let i=0;i<6;i++){
          const a=i*PI/3;
          trim(fan,stone,.203*Math.cos(a),.203*Math.sin(a),.108,.282,.102,.031,0,a+.43);
        }
        pipe(fan,gold,0,0,.142,.091,.05,PI/2);
        for(const y of [.55,.88,1.21,2.45])trim(front,navy,s*1.38,y,.306,.284,.074,.071);
      }
    }
    if(k===2) {
      // 卷帘门中央的机械锁扣。
      trim(front,shadow,0,1.124,.37,1.12,.563,.07);
      for(const s of [-1,1])trim(front,gold,s*.413,1.124,.411,.149,.453,.05);
      pipe(front,steel,0,1.124,.433,.207,.089,PI/2);
      pipe(front,navy,0,1.124,.495,.139,.039,PI/2);
      light(front,cyan,0,1.124,.517,.17,.038,.019);
    }
  }

  function landmark(x,z,info,accent) {
    const f=frame(x,0,z,z<0?0:PI);
    const roof=f.child(0,5.65,0);
    shopBase(f,14,11.2,5.65,accent,info,true,info===salvage);
    frontage(f.child(0,0,5.6),info);
    // 墙前设备和绿化只占门廊两侧，中部留出面向正门的落点。
    for(const s of [-1,1]) {
      const curb=f.child(5.51*s,0,6.12);
      if(info===salvage) {
        solid(curb,2.09,1.05,1.85);
        for(let j=0;j<2;j++) {
          const bin=curb.child(j-.5,0,0);
          const h=j===0?1.59:.87;
          block(bin,steel,0,h/2,0,.92,h,.91);
          trim(bin,navy,0,h-.13,0,.98,.16,.98);
          for(const side of [-1,1]){
            trim(bin,navy,side*.397,h*.45,.462,.053,h*.85,.04);
            trim(bin,stone,side*.257,h-.116,.504,.092,.23,.041);
          }
          for(let i=0;i<4;i++)trim(bin,navy,-.22+i*.145,.207,.475,.059,.081,.034);
          if(j===1){
            pipe(bin,slate,-.164,h+.069,0,.268,.122);
            pipe(bin,stone,-.164,h+.137,0,.15,.039);
            pipe(bin,navy,-.164,h+.168,0,.094,.04);
            for(let n=0;n<2;n++)pipe(bin,n?steel:teal,.236,h+.112,.235-n*.35,.111,.364,.23);
          }
          block(bin,gold,0,h*.46,.472,.63,.22,.035);
        }
      } else {
        planter(curb,2.03,info!==estate);
        solid(curb,2.14,.81,.83);
      }
    }
    if(info===tavern) {
      const loft=roof.child(-.9,0,-.42);
      floor(loft,10.7,8.41,3.76,dusk,steel,'loft');
      barrelRoof(loft.child(0,3.77,0),10.72,8.47,dusk);
      balcony(loft.child(0,.14,4.23),10.35,true);
      tower(roof.child(5.56,0,-2.31),4.36,1.06);
      tankPipes(roof.child(5.65,0,1.73,PI/2),4.5);
      // 墙角圆形发光酒杯徽章。
      const badge=f.child(5.39,7.82,5.37);
      trim(badge,slate,0,-.94,-.36,.22,3.61,.27);
      pipe(badge,navy,0,0,0,1.34,.24,PI/2);
      piece(badge,'ring','lit',cyan,0,0,.169,2.54,2.54,1.35);
      for(const s of [-1,1]) light(badge,cyan,.325*s,.21,.174,.084,.995,.063,0,-s*.71);
      light(badge,cyan,0,.574,.173,1.37,.085,.062);
      light(badge,cyan,0,-.385,.173,.082,.55,.068);
      light(badge,cyan,0,-.69,.173,.74,.081,.063);
      light(badge,red,.384,.618,.187,.066,.56,.065,0,-.54);
    } else if(info===refuge) {
      floor(roof.child(0,0,-.89),12.95,8.5,3.92,ivory,stone,'loft');
      floor(roof.child(-1.21,3.94,-1.76),8.46,5.35,3.37,cream,steel,'loft');
      for(const s of [-1,1]) {
        planter(roof.child(s*3.26,.07,4.64),5.81,true);
        planter(roof.child(s*3.13,4.03,2.43),5.18);
        trim(roof,stone,s*5.94,2.05,3.51,.46,4.52,1.12,-.34);
      }
      rail(roof.child(0,.07,5.46),13.63);
      rail(roof.child(0,4.06,3.14),12.38);
      vents(roof.child(4.83,4.04,-1.88),2.56);
      aerial(roof.child(-4,7.46,-3),3.37);
      planter(roof.child(-1.07,7.44,.33),7.45,true);
      // 屋顶定向天线与三脚底座。
      const dish=roof.child(1.32,7.41,-2.31,-.61);
      pipe(dish,slate,0,.79,0,.119,1.6);
      pipe(dish,stone,0,1.68,0,1.04,.14,.84);
      pipe(dish,steel,0,1.99,.36,.072,1.06,.84);
      pipe(dish,amber,0,2.29,.68,.157,.21,.84);
    } else if(info===salvage) {
      floor(roof.child(-1.46,0,-.49),9.31,8.72,3.03,steel,slate);
      tankPipes(roof.child(-1.53,3.09,-1.68),7.86);
      vents(roof.child(-3.96,3.09,1.63),2.66);
      for(let i=0;i<2;i++) tower(roof.child(4.94,0,-2.97+3.34*i),5.22-i*1.77,1.4);
      rail(roof.child(0,.06,5.24),13.65);
      for(let j=0;j<3;j++) {
        const x=j*1.79-5.7;
        trim(roof,steel,x,.72,4.48,1.61,1.28,1);
        trim(roof,gold,x,1.08,4.48,1.65,.17,1.075);
      }
    } else {
      for(let i=0;i<3;i++) {
        const w=i===2?9.33:12.6;
        floor(roof.child(i===2?1.54:0,i*3.36,-.37),w,9.32,3.36,i===1?stone:0xd5cabe,dusk,'ruin');
      }
      planter(roof.child(2.07,10.18,3.72),7.22);
      planter(roof.child(-4.99,6.81,1.08,PI/2),4.73,true);
      vents(roof.child(2.7,10.18,-2.56),3.2);
      aerial(roof.child(-1.55,10.18,-2.8),2.02);
      rail(roof.child(.97,10.16,4.18),8);
    }
  }
  landmark(-39,29,tavern,red);
  landmark(-39,-27,refuge,teal);
  landmark(39,29,salvage,gold);
  landmark(39,-27,estate,dusk);
  const shops = [
    ['星风书屋','BOOKS  /  12',teal], ['泊岸餐厅','PORT DINER',red],
    ['花屿商店','BOTANICA',plum], ['飞船配件','SHIP PARTS',gold],
    ['浮岛旅社','ISLE INN',sky], ['航海工坊','NAV WORKS',teal],
    ['砂糖烘焙','BAKERY',red], ['行星邮局','POST OFFICE',gold],
    ['云港茶室','HARBOR TEA',teal], ['星光影社','STUDIO',plum],
    ['航线中心','TRANSIT',sky], ['动力维修','ENGINE LAB',gold],
    ['水手食堂','CANTEEN',red], ['船员之家','CREW HOTEL',sky],
    ['齿轮工坊','GEAR WORKS',dusk], ['风帆百货','SAIL MART',teal],
    ['港湾咖啡','PORT COFFEE',red], ['航材商行','AERO SUPPLY',sky],
    ['灯塔钟表','TIMEPIECE',plum], ['海雾药房','PHARMACY',teal],
    ['航运公司','FREIGHT',gold], ['月台面馆','NOODLE BAR',red],
    ['零件仓库','DEPOT',steel], ['风铃杂货','GENERAL STORE',plum],
    ['云帆银行','CLOUD BANK',sky], ['气象站','WEATHER',teal],
    ['雾港修理铺','REPAIRS',gold], ['星尘面包房','BAKERY',red]
  ];
  let next=0;
  function shop(x,z,a,w,d,style) {
    const f=frame(x,0,z,a);
    const [title,sub,accent]=shops[next++];
    const industry=accent===gold || accent===steel;
    shopBase(f,w,d,4.96,accent,[title,sub,industry?amber:cyan,'star'],false,industry);
    const count=[0,1,2,1,2,3][style];
    for(let i=0;i<count;i++) {
      const inset = i===count-1 && style>=3 ? 1.06 : .14;
      floor(f.child(0,4.98+3.08*i,-inset/2),w-.26,d-inset,3.08,
        i%2?stone:ivory,i%2?slate:steel,style>=3?'loft':'');
    }
    const roof=f.child(0,5.07+count*3.08,0);
    if(style===0 || style===3) {
      barrelRoof(roof,w-.3,d-(count?1.06:.1),style===0?steel:dusk);
    } else {
      vents(roof.child(-w*.21,0,-d*.27),w*.38);
      if(industry) tower(roof.child(w*.245,0,0),2.23,Math.min(w*.173,1.23));
      else planter(roof.child(0,0,d*.5-1.64),w*.77,style!==1);
      if(style===1 || style===2) aerial(roof.child(w*.26,0,-d*.32),2.54);
    }
    if(style>=3) {
      const lip=f.child(0,4.98+(count-1)*3.08,d/2-1);
      balcony(lip,w-.46,!industry);
    }
  }
  // 每块街区的两条侧巷与楼后横巷相通，主楼正前方为开放的步行入口。
  let quadrant=0;
  for(const sx of [-1,1]) {
    for(const sz of [-1,1]) {
      const front=sz<0?0:PI;
      const row=sz<0?-27:29;
      shop(sx*29.2,row,front,5.34,8.1,(quadrant+2)%5);
      shop(sx*53.41,row,front,8.11,9.65,(quadrant+4)%6);
      shop(sx*29.38,sz*15.85,sx*PI/2,6.58,5.83,quadrant%3);
      shop(sx*53.26,sz*15.96,-sx*PI/2,6.62,8.38,3-quadrant%3);
      shop(sx*33.04,sz*40.36,front,11.84,6.42,3+quadrant%3);
      shop(sx*49.44,sz*40.36,front,12.76,6.42,(quadrant+2)%5);
      quadrant++;
    }
    for(const sz of [-1,1]) shop(sx*57.22,sz*4.58,-sx*PI/2,7.87,4.81,sz===sx?4:5);
  }
  // 同形状同材质只提交一个实例批次，颜色以实例属性传递。
  const color = new T.Color();
  for(const {shape,mat,matrices,colors} of batches.values()) {
    const mesh = new T.InstancedMesh(geometry[shape],paint[mat],matrices.length);
    mesh.name = '街坊 · '+shape+' / '+mat;
    matrices.forEach((matrix,i)=>{
      mesh.setMatrixAt(i,matrix);
      mesh.setColorAt(i,color.setHex(colors[i]));
    });
    mesh.castShadow = mat==='wall' || mat==='leaf';
    mesh.receiveShadow = mat!=='lit';
    mesh.computeBoundingSphere();
    group.add(mesh);
  }
  street.finish(group);
  signs.finish(group);
  ctx.scene.add(group);
  return group;
}
