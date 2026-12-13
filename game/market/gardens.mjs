import * as T from 'three';

const { PI, sin, cos } = Math;
const TAU = PI * 2;
const vec = (x,y,z) => new T.Vector3(x,y,z);
const offset = (p,a,r,h) => vec(p.x+r*sin(a),p.y+h,p.z+r*cos(a));
function randomFrom(seed) {
  return () => {
    seed = (Math.imul(seed,1664525)+1013904223) >>> 0;
    return seed/4294967296;
  };
}

// 用程序生成贴图，保留近看时的花瓣轮廓。
// 图集前两格是花枝，第三格是花朵，最后一格是飘落的花瓣。
function flowerAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const random = randomFrom(143);
  function petal(tint) {
    ctx.fillStyle = tint;
    ctx.beginPath();
    ctx.moveTo(0,0);
    ctx.bezierCurveTo(-.48,-.21,-.72,-.91,-.13,-1);
    ctx.lineTo(0,-.82);
    ctx.lineTo(.125,-1);
    ctx.bezierCurveTo(.73,-.89,.42,-.25,0,0);
    ctx.fill();
  }
  function flower(x,y,r,tint) {
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(r,r);
    ctx.rotate(random()*TAU);
    for(let i=0;i<5;i++) {
      ctx.rotate(TAU/5);
      petal(tint);
      ctx.save();
      ctx.scale(.37,.51);
      petal('#fa809f');
      ctx.restore();
    }
    ctx.fillStyle = '#ffedac';
    for(let i=0;i<5;i++) {
      ctx.rotate(TAU/5);
      ctx.beginPath();
      ctx.arc(0,-.163,.063,0,TAU);
      ctx.fill();
    }
    ctx.restore();
  }
  const colors = ['#ed5686','#f97995','#ffb0c5','#ffc6d3','#ffe1dc','#fff6e7'];
  for(let i=0;i<2;i++) {
    for(let k=0;k<44;k++) {
      const a=random()*TAU, d=Math.sqrt(random())*(96-k*.83);
      const color=Math.floor(2.6*random()+k*.066+i*.48);
      flower(i*256+128+sin(a)*d,128+cos(a)*d*.83,13+random()*15,colors[color]);
    }
  }
  flower(640,128,117,'#fff2ef');
  ctx.translate(896,225);
  ctx.scale(186,194);
  petal('#fff5f1');
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  return map;
}

function breezeMaterial() {
  return new T.ShaderMaterial({
    uniforms:T.UniformsUtils.merge([
      T.UniformsLib.fog,
      {clock:{value:0}, blossoms:{value:null}},
    ]),
    fog:true,
    vertexShader:`
      #include <fog_pars_vertex>
      attribute vec4 params;
      attribute vec3 shade;
      varying vec2 tile;
      varying vec3 tint;
      uniform float clock;
      void main(){
        float size=params.x, phase=params.y, id=params.z;
        float time=clock*.87+phase;
        vec3 p=position;
        vec2 corner=uv-.5;
        float angle=phase+.17*sin(time);
        if(id>2.5) {
          float fall=fract(phase+clock*params.w);
          p.y*=1.-fall;
          p.x+=1.41*fall+.35*sin(time*1.42);
          p.z+=.44*cos(time);
          angle+=clock*1.3;
          size*=smoothstep(.0,.065,fall)*(1.-smoothstep(.91,1.,fall));
          corner.y*=.34+.66*abs(sin(2.*time));
        } else {
          p.x+=params.w*sin(time+p.y);
          p.y+=params.w*.38*sin(time*1.4);
        }
        vec4 mvPosition=modelViewMatrix*vec4(p,1.);
        mvPosition.xy+=size*mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*corner;
        gl_Position=projectionMatrix*mvPosition;
        tile=vec2((id+uv.x)*.25,uv.y);
        tint=shade;
        #include <fog_vertex>
      }`,
    fragmentShader:`
      #include <fog_pars_fragment>
      varying vec2 tile;
      varying vec3 tint;
      uniform sampler2D blossoms;
      void main(){
        vec4 flower=texture2D(blossoms,tile);
        if(flower.a<.34) discard;
        gl_FragColor=vec4(flower.rgb*tint,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}

function geometry(attributes, indices) {
  const geo=new T.BufferGeometry();
  for(const [name,values,width] of attributes) {
    geo.setAttribute(name,new T.Float32BufferAttribute(values,width));
  }
  if(indices) geo.setIndex(indices);
  geo.computeBoundingSphere();
  return geo;
}

export function buildGardens({scene, circle}) {
  const grove=new T.Group();
  grove.name='市场星 · 晴樱花园';
  scene.add(grove);
  const stone=new T.MeshStandardMaterial({vertexColors:true,roughness:.83,side:T.DoubleSide});
  const flowers=breezeMaterial();
  flowers.uniforms.blossoms.value=flowerAtlas();
  const ico = new T.IcosahedronGeometry(1,0).getAttribute('position');
  const random=randomFrom(20261213);
  const choose=colors=>colors[Math.floor(random()*colors.length)];
  const pinks=[0xff8faa,0xffaec1,0xff94be,0xf76d98,0xffccd1,0xffb7c8];
  const leaves=[0x268364,0x60b85b,0x8ac751,0x41934f,0x96ca63,0x238576];
  const wood=[0x613a44,0x854947,0x744544,0x553641,0x904e46];
  const paper=[0xff94bc,0xffcae1,0xffeef1,0xff84b2];
  const tint=new T.Color(), edge=vec(), face=vec();
  let positions,normals,colors,center,params,corners,shades,indices;
  function triangle(a,b,c,color,brightness=1) {
    face.subVectors(b,a).cross(edge.subVectors(c,a)).normalize();
    tint.set(color).multiplyScalar(brightness);
    for(const p of [a,b,c]) {
      positions.push(p.x,p.y,p.z);
      normals.push(face.x,face.y,face.z);
      colors.push(tint.r,tint.g,tint.b);
    }
  }
  function strip(bottom,top,palette) {
    const n=bottom.length;
    for(let j=0;j<n;j++){
      const k=(j+1)%n;
      const c=Array.isArray(palette) ? palette[j%palette.length] : palette;
      triangle(bottom[j],bottom[k],top[j],c);
      triangle(top[j],bottom[k],top[k],c);
    }
  }
  function sprite(p,width,id,color,speed) {
    const index=center.length/3;
    const phase=random()*TAU;
    tint.set(color);
    for(let i=0;i<4;i++) {
      center.push(p.x,p.y,p.z);
      corners.push(i%2,Math.floor(i/2));
      params.push(width,phase,id,speed);
      shades.push(tint.r,tint.g,tint.b);
    }
    indices.push(index,index+1,index+2,index+2,index+1,index+3);
  }

  function branch(points,radii,sides) {
    const palette=Array.from({length:sides},()=>choose(wood));
    let previous;
    const basis=vec(0,0,1);
    for(let i=0;i<points.length;i++) {
      const axis=points[Math.min(i+1,points.length-1)].clone().sub(points[Math.max(0,i-1)]).normalize();
      const right=axis.clone().cross(basis).normalize();
      basis.crossVectors(right,axis);
      const row=[];
      for(let j=0;j<sides;j++){
        const a=TAU*j/sides;
        const r=radii[i]*(.9+.17*random());
        row.push(points[i].clone().addScaledVector(right,r*sin(a)).addScaledVector(basis,r*cos(a)));
      }
      if(i) strip(previous,row,palette);
      previous=row;
    }
  }

  function cluster(p,r,shade) {
    // 树冠内部的多面体投影，花簇打散外缘轮廓。
    const scale=vec(r,r*(.51+random()*.21),r*(.86+.25*random()));
    const points=[];
    for(let i=0;i<ico.count;i++) {
      points.push(vec().fromBufferAttribute(ico,i).multiply(scale).add(p));
    }
    for(let i=0;i<points.length;i+=3) {
      const light=.85+.17*(points[i].y-p.y)/r+.19*random();
      triangle(points[i],points[i+1],points[i+2],shade,light);
    }
    for(let j=0;j<12;j++) {
      const a=TAU*j*.381966+random()*.33;
      const y=(j+.5)/6-1;
      const h=Math.sqrt(1-y*y);
      const q=vec(sin(a)*h,y,cos(a)*h).multiply(scale).multiplyScalar(.87).add(p);
      const hue=y<-.42 ? 0xe68ba2 : y<.19 ? 0xffb8cb : 0xffeee6;
      sprite(q,r*(.7+.36*random()),y<0 ? 0 : 1,hue,.023+random()*.048);
      if(j<3) sprite(offset(q,a,.17,-.11),.135+random()*.153,2,choose(paper),.055);
    }
  }

  function flowerBed(p) {
    const ring=(r,y)=>Array.from({length:28},(_,i)=>offset(p,TAU*i/28,r,y));
    // 陶瓷压顶、黄铜边和凹嵌的青色瓷砖。
    let prev=ring(1.47,.008);
    const profile=[
      [1.5,.094,0x485169],[1.41,.155,0xbb8351],[1.38,.334,[0x148077,0x207986,0x24687d,0x207986]],
      [1.46,.366,0xffbd62],[1.49,.49,0xffe7bd],[1.265,.51,0xfff6db],
      [1.238,.391,0xd7aa76],[.01,.391,0x486842],
    ];
    for(const [radius,y,material] of profile){
      const row=ring(radius,y);
      strip(prev,row,material);
      prev=row;
    }
    for(let j=0;j<14;j++) {
      const a=TAU*(j+.5)/14;
      const b=offset(p,a,1.398,.243);
      const [l,r]=[-1,1].map(s=>offset(b,a+PI/2,s*.104,0));
      triangle(l,offset(b,a,0,-.08),r,0xffb647);
      triangle(l,r,offset(b,a,0,.08),0xffea9f);
    }
    for(let j=0;j<40;j++) {
      const a=TAU*j/40;
      const h=.17+random()*.22;
      const root=offset(p,a,.84+.31*random(),.397);
      for(let k=0;k<4;k++) {
        const dir=a+k*1.57+random()*.36;
        const tip=offset(root,dir,.11+random()*.28,h);
        const mid=root.clone().lerp(tip,.54);
        mid.y+=.089;
        const color=choose(leaves);
        const left=offset(mid,dir+PI/2,.091,-.04);
        const right=offset(mid,dir-PI/2,.091,-.04);
        triangle(root,left,tip,color);
        triangle(tip,right,root,color,.84);
      }
      if(j%3) {
        sprite(offset(root,a,0,h+.029),.18+random()*.18,2,choose([0xff89ad,0xffe291,0xfff9ef]),.013);
      }
    }
    // 散落的花瓣集中在花池下风侧。
    for(let j=0;j<97;j++) {
      const a=random()*TAU, d=1.54+random()**2*1.76;
      const at=offset(p,a,d,.018+random()*.007);
      const heading=random()*TAU;
      const length=.034+random()*.053;
      const a1=offset(at,heading,length,0), b1=offset(at,heading,-length*.6,.002);
      const c=choose(paper);
      triangle(a1,b1,offset(at,heading+PI/2,length*.43,.005),c);
      triangle(b1,a1,offset(at,heading-PI/2,length*.43,.004),c);
    }
  }

  function sakura(x,z) {
    const p=vec(x,0,z);
    circle(x,z,1.5,1);
    flowerBed(p);
    const a=random()*TAU;
    const height=5.47+random()*1.26;
    const spread=1.52+.38*random();
    const trunk=[
      offset(p,a,-.024,.35),offset(p,a,.045,.76),offset(p,a,.143,1.34),
      offset(p,a,-.054,1.97),offset(p,a,-.18,2.55),offset(p,a,.061,height*.581),
      offset(p,a,.226,height*.731),offset(p,a,.13,height*.89),
    ];
    branch(trunk,[.445,.302,.231,.214,.189,.149,.103,.067],9);
    for(let i=0;i<5;i++) {
      const r=TAU*i/5+a;
      branch([offset(p,r,.824,.357),offset(p,r,.384,.52),trunk[1]],[.029,.108,.168],5);
    }
    for(let i=0;i<7;i++) {
      const theta=TAU*i/7+a+.22*random();
      const length=spread*(.75+.36*random());
      const level=height*(.583+.144*random()+(i%2)*.065);
      const start=trunk[3+(i%3)];
      const fork=offset(p,theta,length*.714,level-.61);
      const end=offset(p,theta-.117,length,level);
      const joint=offset(start,theta+.137,length*.22,.438);
      branch([start,joint,offset(fork,theta-.22,-.368,-.209),fork,end],[.14,.115,.091,.074,.034],6);
      cluster(end,.717+.23*random(),choose(pinks));
      for(const turn of [-1,1]) {
        const dir=theta+turn*(.65+.33*random());
        const branchEnd=offset(fork,dir,.64+.38*random(),.38+.518*random());
        const along=offset(fork,dir+turn*.25,.42,.195);
        branch([fork,along,branchEnd],[.069,.052,.025],5);
        cluster(branchEnd,.558+.314*random(),choose(pinks));
      }
      const mid=offset(p,theta,length*.532,height*(.785+.081*random()));
      branch([trunk[5],offset(mid,theta,-.138,-.396),mid],[.094,.061,.022],5);
      cluster(mid,.76+.297*random(),choose(pinks.slice(1)));
    }
    cluster(trunk[7],.986,0xffbaca);
    for(let j=0;j<52;j++) {
      const b=offset(p,random()*TAU,Math.sqrt(random())*2.23,height*(.566+random()*.23));
      sprite(b,.066+random()*.077,3,choose(paper),.087+.094*random());
    }
  }

  // 树木按位置分四批，便于整组剔除。
  for(const east of [-1,1]) for(const south of [-1,1]) {
    positions=[]; normals=[]; colors=[];
    center=[]; params=[]; corners=[]; shades=[]; indices=[];
    sakura(13.8*east,13.8*south);
    sakura(21.8*east,9*south);
    sakura(21.8*east,32*south);
    sakura(31*east,5.8*south);
    if(south>0) sakura(35*east,50);
    const mesh=new T.Mesh(geometry([
      ['position',positions,3],['normal',normals,3],['color',colors,3],
    ]),stone);
    mesh.name='樱花树与釉面花坛';
    mesh.castShadow=true;
    mesh.receiveShadow=true;
    const sprays=new T.Mesh(geometry([
      ['position',center,3],['uv',corners,2],['params',params,4],['shade',shades,3],
    ],indices),flowers);
    sprays.name='枝头繁花与落樱';
    sprays.geometry.boundingSphere.radius+=3;
    grove.add(mesh,sprays);
  }
  return function update(t) {
    flowers.uniforms.clock.value=t;
  };
}
