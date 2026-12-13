import * as T from 'three';

const TAU = Math.PI * 2;
const { sin, cos, PI } = Math;
const vec = (x, y, z) => new T.Vector3(x, y, z);
const up = vec(0, 1, 0);

// 按顶点色合并带索引的几何体。每个象限独立裁剪，货箱无需逐个绘制。
function batch() {
  const positions = [], normals = [], colors = [], indices = [];
  const point = vec(), normal = vec(), color = new T.Color();
  const normalMatrix = new T.Matrix3();
  return {
    add(geometry, transform, tint) {
      const { position, normal: n } = geometry.attributes;
      const base = positions.length / 3;
      color.set(tint);
      normalMatrix.getNormalMatrix(transform);
      for (let i = 0; i < position.count; i++) {
        point.fromBufferAttribute(position, i).applyMatrix4(transform);
        normal.fromBufferAttribute(n, i).applyNormalMatrix(normalMatrix);
        positions.push(point.x, point.y, point.z);
        normals.push(normal.x, normal.y, normal.z);
        colors.push(color.r, color.g, color.b);
      }
      if (geometry.index) {
        for (const index of geometry.index.array) indices.push(base + index);
      } else {
        for (let i = 0; i < position.count; i++) indices.push(base + i);
      }
    },
    finish(parent, material, name, shadow = false) {
      if (!indices.length) return;
      const geo = new T.BufferGeometry();
      for (const [key, a] of Object.entries({position:positions, normal:normals, color:colors})) {
        geo.setAttribute(key, new T.Float32BufferAttribute(a, 3));
      }
      geo.setIndex(indices);
      const obj = new T.Mesh(geo, material);
      obj.name = name;
      obj.castShadow = shadow;
      obj.receiveShadow = true;
      parent.add(obj);
    },
  };
}

function poolSurface() {
  // 水下交错的焦散纹，八股水柱各自产生向外扩散的涟漪。
  const material = new T.ShaderMaterial({
    uniforms: { seconds: { value: 0 } },
    vertexShader: `
      varying vec2 p;
      void main() {
        p = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 p;
      uniform float seconds;
      void main() {
        float t = seconds;
        float r = length(p);
        float a = atan(p.y,p.x);
        float sector = mod(a+.392699, .785398)-.392699;
        float d = length(r*vec2(cos(sector),sin(sector))-vec2(1.52,0.));
        vec2 v = p*6. + .44*sin(p.yx*7.+t*1.5) + .36*cos(p*3.-t*.9);
        float caustic = pow(max(0., 1.-abs(sin(v.x+t)+cos(v.y-t*.6))), 8.);
        float wave = .5+.5*sin(r*13.-t*2.8+sin(6.*a+.3*t));
        float splash = pow(.5+.5*cos(d*36.-t*5.), 5.) * (1.-smoothstep(.04,.53,d));
        vec3 col = mix(vec3(.007,.24,.48),vec3(.025,.66,.74), .24+.65*wave);
        col += vec3(.39,.46,.47)*(.46*caustic+splash+.26*pow(wave,9.));
        col *= 1.-.42*smoothstep(2.91,3.19,r);
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const surface = new T.Mesh(new T.CircleGeometry(3.195, 96), material);
  surface.name = '浮光池 · 水纹';
  surface.rotation.x = -PI / 2;
  surface.position.y = .515;
  return surface;
}

export function buildBazaar({ scene, circle }) {
  const market = new T.Group();
  market.name = '中央市场';
  scene.add(market);
  const solid = new T.MeshStandardMaterial({ vertexColors:true, roughness:.66, metalness:.08 });
  const metal = new T.MeshStandardMaterial({ vertexColors:true, roughness:.3, metalness:.49 });
  const fabric = new T.MeshStandardMaterial({ vertexColors:true, side:T.DoubleSide, roughness:.94 });
  const light = new T.MeshBasicMaterial({ vertexColors:true, toneMapped:false });
  const glass = new T.MeshBasicMaterial({
    vertexColors:true, transparent:true, opacity:.49, depthWrite:false, toneMapped:false,
  });
  const shapes = new Map();
  function cached(key, create) {
    if (!shapes.has(key)) shapes.set(key, create());
    return shapes.get(key);
  }
  const cube = new T.BoxGeometry();
  const gem = new T.OctahedronGeometry(1);
  const ball = new T.SphereGeometry(1, 9, 6);
  const matrix = new T.Matrix4(), frame = new T.Matrix4(), quat = new T.Quaternion();
  const cream = 0xffedcc, white = 0xfff9e7, gold = 0xf4ad4f, bronze = 0xb36b42;
  const dark = 0x273048, steel = 0x52647b, teal = 0x187e93;
  const aqua = 0x47f6ff, ice = 0xcfffff, lemon = 0xffef95;
  const pink = 0xfa526f, orange = 0xff7835, mint = 0x46d69e;
  const wood = 0x98543b, honey = 0xd58a4c;
  let body, lamps, cloth, polished, glow;
  function begin() {
    body = batch(); lamps = batch(); cloth = batch(); polished = batch(); glow = batch();
  }
  function flush(parent, name) {
    body.finish(parent, solid, name, true);
    lamps.finish(parent, light, name+' · 灯');
    cloth.finish(parent, fabric, name+' · 遮阳帆', true);
    polished.finish(parent, metal, name+' · 合金', true);
    glow.finish(parent, glass, name+' · 光幕');
  }
  function place(target, geo, tint, pos, scale, rotation = null) {
    matrix.compose(pos, rotation || quat.identity(), scale).premultiply(frame);
    target.add(geo, matrix, tint);
  }
  function box(c, x,y,z, w,h,d, target=body, angle=0) {
    place(target,cube,c,vec(x,y,z),vec(w,h,d),angle ? quat.setFromAxisAngle(vec(0,0,1),angle) : null);
  }
  function bead(c, x,y,z, w,h=w,d=w, target=body, geo=ball) {
    place(target,geo,c,vec(x,y,z),vec(w,h,d));
  }
  function barrel(seg, ratio=1) {
    return cached('barrel'+seg+':'+ratio,()=>new T.CylinderGeometry(ratio,1,1,seg));
  }
  function drum(c,x,y,z, r,h, top=r, target=body, segments=10) {
    place(target,barrel(segments,top/r),c,vec(x,y,z),vec(r,h,r));
  }
  function rod(c,a,b,r,target=body,segments=7) {
    const dir = b.clone().sub(a);
    const h = dir.length();
    place(target,barrel(segments),c,a.clone().lerp(b,.5),vec(r,h,r),quat.setFromUnitVectors(up,dir.normalize()));
  }
  function ring(c,r,y,tube,target=polished,tilt=0) {
    const mesh = cached('ring'+r+':'+tube,()=>new T.TorusGeometry(r,tube,8,80));
    place(target,mesh,c,vec(0,y,0),vec(1,1,1),quat.setFromAxisAngle(vec(1,0,0),PI/2+tilt));
  }
  function curve(c, points, thickness, target=polished, segments=30) {
    const spline = new T.CatmullRomCurve3(points);
    place(target,new T.TubeGeometry(spline,segments,thickness,7,false),c,vec(),vec(1,1,1));
  }
  const polar = (a,r,y) => vec(sin(a)*r,y,cos(a)*r);
  const rotor = new T.Group(), crown = new T.Group();
  rotor.name = '星轨';
  crown.name = '悬浮星核';
  market.add(rotor, crown);

  // 池沿兼作矮凳，顺时针排列的嵌饰指向星核。
  begin();
  circle(0,0,3.61,8.14);
  const disk = (c,y,r,h,rt=r,target=body) => drum(c,0,y,0,r,h,rt,target,80);
  disk(steel,.09,3.6,.18,3.55);
  disk(cream,.31,3.51,.36,3.43);
  disk(teal,.49,3.48,.08,3.48);
  ring(gold,3.48,.18,.034);
  ring(aqua,3.455,.46,.028,lamps);
  ring(gold,3.23,.55,.067);
  for (let i=0;i<32;i++) {
    const a=TAU*i/32;
    frame.makeRotationY(a);
    box(white,0,.61,3.4,.645,.17,.4);
    box(gold,0,.692,3.42,.039,.013,.29,polished);
    if (i%4===0) {
      box(dark,0,.39,3.5,.61,.39,.15);
      box(gold,0,.39,3.585,.225,.225,.046,polished,PI/4);
      box(ice,0,.39,3.616,.14,.14,.02,lamps,PI/4);
      drum(steel,0,.62,2.96,.209,.25,.17);
      drum(gold,0,.778,2.96,.17,.08,.132,polished);
      const jet = Array.from({length:10},(_,j)=>{
        const u=j/9;
        return vec(0,.81+3.74*u*(1-u)-.295*u,2.96-1.44*u);
      });
      curve(0x66ebff,jet,.033,glow,18);
      curve(ice,jet,.011,lamps,18);
    }
  }
  frame.identity();
  disk(steel,.68,1.12,.37,.95);
  disk(cream,.95,.95,.25,1.03);
  ring(gold,1.03,1.05,.063);
  disk(dark,1.176,.94,.21,.826);
  ring(aqua,.86,1.2,.046,lamps);
  disk(0x088ad9,3.96,.47,5.32,.41,lamps);
  disk(0x22ccff,3.96,.681,5.32,.632,glow);
  for(let i=0;i<8;i++) {
    frame.makeRotationY(i*PI/4);
    box(i%2 ? aqua : ice,0,3.96,.47,.092,5.33,.05,lamps);
    box(steel,0,3.96,.62,.094,5.36,.089,polished);
    box(gold,0,1.49,.783,.153,.52,.118,polished);
    if (i%2===0) {
      box(cream,0,2.44,.698,.22,2.36,.129);
      box(gold,0,3.6,.702,.22,.215,.127,polished,PI/4);
    }
  }
  frame.identity();
  for (const [y,r,c] of [[1.41,.8,gold],[1.72,.744,steel],[5.98,.715,steel],[6.38,.82,gold]]) {
    ring(c,r,y,.066);
    ring(aqua,r,y+.074,.019,lamps);
  }
  disk(dark,6.58,.75,.24,.974);
  disk(cream,6.77,.975,.16,.862);
  ring(gold,.948,6.71,.061);
  disk(teal,6.89,.833,.102,.65);
  disk(ice,6.954,.558,.04,.49,lamps);
  // 双螺旋飘带，外缘嵌入细发光条。
  for(let side=0;side<2;side++) {
    const path=Array.from({length:49},(_,i)=>{
      const u=i/48;
      return polar(side*PI+u*TAU*1.09,.83+.93*sin(PI*u),1.14+5.53*u);
    });
    curve(cream,path,.178,body,80);
    curve(gold,path.map(v=>vec(v.x,v.y+.139,v.z)),.069,polished,80);
    curve(gold,path.map(v=>vec(v.x,v.y-.139,v.z)),.053,polished,80);
    curve(0x23c7e3,path.map(v=>v.clone().addScaledVector(vec(v.x,0,v.z).normalize(),.163)),.034,lamps,80);
  }
  flush(market,'水池纪念塔');
  const water=poolSurface();
  market.add(water);
  begin();
  ring(gold,1.96,4.42,.045,polished,.48);
  ring(ice,1.96,4.448,.014,lamps,.48);
  for(let i=0;i<5;i++) {
    const a=i*TAU/5;
    const x=1.96*cos(a), y=4.42-1.96*sin(.48)*sin(a), z=1.96*cos(.48)*sin(a);
    bead(gold,x,y,z,.173,.296,.173,polished,gem);
    bead(aqua,x,y,z,.194,.159,.194,lamps,gem);
  }
  flush(rotor,'巡游星');
  begin();
  bead(0x087ed9,0,0,0,.43,.721,.43,body,gem);
  bead(aqua,0,0,0,.49,.637,.49,glow,gem);
  for(let i=0;i<4;i++) {
    const p=polar(i*PI/2,.475,0);
    rod(gold,vec(0,.748,0),p,.034,polished);
    rod(gold,vec(0,-.748,0),p,.034,polished);
    rod(ice,vec(0,.55,0),p,.023,lamps);
  }
  flush(crown,'星核');

  // 帆布条共用一条篷脊，两面临街的下摆都带弧形滚边。
  const span=1.85, depth=1.436;
  const eave=(x,z)=>2.54+.24*(x/span)**2+.56*(1-Math.abs(z)/depth)**1.7;
  function canvasStrip(i, trim) {
    return cached('sail'+i+trim,()=>{
      const points=[], triangles=[];
      const segments=6;
      function row(z, drop) {
        const offset=points.length/3;
        for(let k=0;k<=segments;k++) {
          const u=k/segments;
          const x=span*((i+u)/7-1)*2+span;
          const y=eave(x,z)-drop*(.114+.091*sin(PI*u));
          points.push(x,y,z);
          if(offset && k) {
            const b=offset+k, a=b-segments-1;
            triangles.push(a-1,b-1,a,a,b-1,b);
          }
        }
      }
      row(-depth,1); row(-depth,trim ? .84 : 0);
      if (!trim) {
        for (let k=1;k<10;k++) row(depth*(k/5-1),0);
      } else {
        // 滚边只留在下摆，不横跨篷顶。
        row(depth,.84);
        triangles.splice(-segments*6);
      }
      if(!trim) row(depth,0);
      row(depth,1);
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
      geo.setIndex(triangles);
      geo.computeVertexNormals();
      return geo;
    });
  }
  const palettes=[
    [0xe63966,0xff7192], [0x07869d,0x36cfca], [0xfb7535,0xffb547],
    [0x9851ba,0xd67ad8], [0xc32a36,0xf35f51], [0x325ca5,0x439ceb],
  ];
  function pavilion(index, primary, secondary) {
    for (let i=0;i<7;i++) {
      const color = i%2===0 ? primary : (index%3===0 ? cream : secondary);
      place(cloth,canvasStrip(i,false),color,vec(),vec(1,1,1));
      place(cloth,canvasStrip(i,true),lemon,vec(0,0,0),vec(1,1,1.003));
    }
    for (const side of [-1,1]) {
      for(const end of [-1,1]) {
        const x=1.61*side, z=1.16*end;
        box(dark,x,1.427,z,.095,2.85,.095);
        box(gold,x,1.51,z,.107,.035,.108);
        box(steel,x,.165,z,.193,.33,.193);
        box(gold,x,.325,z,.224,.037,.224);
        rod(bronze,vec(x,2.06,z),vec(x*.687,2.55,z),.04);
        rod(cream,vec(x,2.18,z),vec(x,2.84,z*.31),.042);
      }
      box(wood,side*1.59,2.41,0,.09,.098,2.43);
      box(dark,side*1.628,1.02,-.21,.079,.075,1.87);
      box(primary,side*1.627,.6,-.21,.042,.77,1.87);
      for(const end of [-1,1]) {
        const pts=Array.from({length:9},(_,i)=>{
          const x=span*side;
          const z=end*depth*i/8;
          return vec(x,eave(x,z),z);
        });
        curve(gold,pts,.021,body,10);
      }
    }
    box(dark,0,.059,0,3.41,.118,2.545);
    box(honey,0,.14,0,3.365,.08,2.508);
    // 带嵌灯和拼板的摊柜。
    box(wood,0,.526,.913,3.15,.78,.694);
    box(secondary,0,.553,1.271,3.02,.562,.028);
    for(let i=-3;i<=3;i++) {
      box(primary,.42*i,.546,1.3,.362,.533,.038);
      box(gold,.42*i,.312,1.32,.315,.027,.013);
    }
    box(cream,0,.926,.886,3.324,.109,.83);
    box(lemon,0,.851,1.31,3.264,.042,.027,lamps);
    box(bronze,0,.796,1.31,3.274,.056,.04);
    // 货架和带屏收银台。
    box(dark,0,1.106,-1.17,3.21,1.925,.083);
    box(wood,0,.679,-.951,3.176,1.056,.437);
    for(const h of [1.19,1.62,2.021]) {
      box(honey,0,h,-.939,3.221,.079,.508);
      box(lemon,0,h-.04,-.745,3.057,.033,.06,lamps);
    }
    for(let k=0;k<7;k++) {
      const x=(k-3)*.436;
      box(cream,x,.732,-1.23,.398,.725,.069);
      box(primary,x,.811,-1.276,.326,.416,.049);
      box(gold,x,.532,-1.273,.155,.043,.032);
      box(secondary,x,1.443,-1.204,.374,.469,.025);
      box(honey,x,1.346,-.95,.376,.237,.289);
      box(cream,x,1.373,-.796,.176,.072,.018);
      for(let j=0;j<2;j++) {
        const tint=[aqua,mint,pink,orange,lemon][(k+j+index)%5];
        const sx=x+(j-.5)*.192;
        drum(tint,sx,1.79,-.92,.081,.242,.071,body,7);
        drum(gold,sx,1.938,-.92,.046,.058,.046,body,7);
        box(cream,sx,1.799,-.847,.09,.088,.016);
      }
    }
    box(steel,1.342,1.132,.846,.36,.316,.281);
    box(dark,1.342,1.342,.957,.401,.262,.069);
    box(aqua,1.342,1.342,.995,.338,.202,.014,lamps);
    for(let j=0;j<3;j++) box(teal,1.32,1.28+.058*j,1.005,.24-.043*j,.019,.016);
    // 每个摊位挂两盏小灯笼和一串暖光灯泡。
    const string=[];
    for (let i=-6;i<=6;i++) {
      const x=i*.265, h=2.24+.273*(i/6)**2;
      string.push(vec(x,h,1.177));
      box(bronze,x,h-.039,1.177,.038,.081,.039);
      bead(i%3?lemon:0xffb43c,x,h-.096,1.177,.048,.064,.048,lamps);
    }
    curve(dark,string,.013,body,24);
    for (const s of [-1,1]) {
      const x=s*1.62;
      box(gold,x,2.268,1.334,.039,.48,.045);
      drum(gold,x,1.941,1.334,.15,.438,.15);
      drum(lemon,x,1.947,1.334,.166,.329,.166,lamps);
      drum(primary,x,1.951,1.334,.177,.074,.177);
      bead(gold,x,1.693,1.334,.056,.086,.056,body,gem);
      for (let i=0;i<3;i++) box(primary,x+(i-1)*.041,1.584,1.334,.022,.144,.022);
    }
    // 摊头的珐琅徽章和四角星。
    box(dark,0,2.728,1.408,.54,.54,.105,body,PI/4);
    box(gold,0,2.728,1.468,.48,.48,.036,body,PI/4);
    box(primary,0,2.728,1.492,.399,.399,.024,body,PI/4);
    bead(lemon,0,2.728,1.52,.119,.232,.048,lamps,gem);
    bead(lemon,0,2.728,1.52,.223,.094,.049,lamps,gem);
  }

  // 所有摊主共用两批几何和一个悬浮节点。以柜台后沿为界，机械臂也留在摊内。
  const vendors = new T.Group(), shells = batch(), leds = batch();
  vendors.name = '柜台后的小摊主';
  market.add(vendors);
  const smooth = cached('visor',()=>new T.SphereGeometry(1,16,10));
  function vendor(index, primary) {
    const x = index%3===2 ? .28 : -.23, y = 1.76, z = -.07;
    const accent = index%3===0 ? gold : primary;
    const blue = 0x14243b;
    const part = (c,u,v,w,a,b,d,target=shells,geo=ball)=>
      bead(c,x+u,y+v,z+w,a,b,d,target,geo);
    // 圆润头罩、外凸的深蓝面屏和耳畔的彩色通讯器。
    part(white,0,0,0,.416,.321,.316,shells,smooth);
    part(steel,0,-.008,.128,.37,.251,.232,shells,smooth);
    part(blue,0,-.006,.146,.355,.236,.227,shells,smooth);
    for (const s of [-1,1]) {
      part(accent,s*.386,.006,-.03,.087,.151,.14);
      part(blue,s*.438,.006,-.03,.054,.106,.101);
      part(aqua,s*.479,.006,-.03,.023,.062,.062,leds);
      if(index%3===1) {
        for(const t of [-1,1])
          box(aqua,x+s*.131+t*.032,y+.038,z+.361,.088,.027,.018,leds,-t*.71);
      } else {
        part(aqua,s*.125,.021,.354,.043,.077,.025,leds);
        part(ice,s*.123,.054,.375,.024,.03,.008,leds);
      }
      part(0xff9c84,s*.205,-.073,.313,.039,.016,.021,leds);
      box(aqua,x+s*.022,y-.081,z+.36,.054,.014,.016,leds,s*.35);
    }
    // 不同摊主佩戴小天线、猫耳或售货帽。
    if(index%3===0) {
      rod(steel,vec(x-.169,y+.206,z),vec(x-.272,y+.46,z),.022,shells);
      part(primary,-.272,.465,0,.072,.072,.072);
      part(lemon,-.272,.48,.056,.034,.034,.025,leds);
    } else if(index%3===1) {
      for (const s of [-1,1]){
        part(cream,s*.242,.246,-.02,.119,.197,.101,shells,gem);
        part(primary,s*.242,.287,.05,.063,.107,.054,shells,gem);
      }
    } else {
      drum(accent,x,y+.288,z,.244,.119,.196,shells,14);
      part(accent,0,.246,.189,.314,.033,.197);
      part(lemon,0,.313,.217,.044,.044,.018,leds,gem);
    }
    part(white,0,-.451,0,.228,.251,.191);
    drum(accent,x,y-.281,z,.219,.083,.229,shells,12);
    part(blue,0,-.452,.158,.112,.113,.043);
    part(aqua,0,-.452,.203,.071,.074,.016,leds,gem);
    drum(steel,x,y-.674,z,.117,.092,.165,shells);
    drum(aqua,x,y-.728,z,.106,.035,.108,leds);
    for(const s of [-1,1]) {
      const raised = s===(index%2 ? -1 : 1);
      const end = raised ? vec(x+s*.61,y-.093,z+.193) : vec(x+s*.409,y-.498,z+.334);
      const elbow = vec(x+s*.423,y-.379,z+.066);
      rod(blue,vec(x+s*.147,y-.361,z),elbow,.053,shells);
      part(accent,s*.423,-.379,.066,.086,.087,.084);
      rod(steel,elbow,end,.058,shells);
      bead(cream,end.x,end.y,end.z,.111,.121,.098,shells);
      if (raised) {
        for(const t of [-1,1])
          bead(white,end.x+t*.057,end.y+.107,end.z,.047,.083,.047,shells);
        bead(accent,end.x,end.y,end.z+.081,.049,.05,.026,shells);
      }
    }
  }

  // 小价签用七段式数字和菱形星币，直接并入现有柜台批次。
  function price(x,value) {
    box(dark,x,1.081,1.276,.311,.158,.022);
    box(cream,x,1.081,1.29,.289,.137,.013);
    box(gold,x-.081,1.081,1.301,.062,.062,.012,lamps,PI/4);
    box(orange,x-.081,1.081,1.31,.03,.03,.006,body,PI/4);
    const segments = [63,6,91,79,102,109,125,7,127,111];
    for(const [i,n] of String(value).split('').entries()) {
      const u=x+.009+i*.078;
      for(let j=0;j<7;j++) {
        if(!(segments[Number(n)] & (1<<j))) continue;
        const end = j===0||j===3||j===6;
        const a=end ? 0 : j<3 ? .025 : -.025;
        const b=[.047,.024,-.024,-.047,-.024,.024,0][j];
        box(dark,u+a,1.081+b,1.302,end ? .056 : .013,end ? .013 : .049,.009);
      }
    }
  }

  function merchandise(index, primary) {
    for (let i=0;i<3;i++) {
      const x=-1.095+i*.859;
      box(wood,x,1.048,.902,.798,.131,.68);
      box(honey,x,1.099,1.23,.817,.103,.058);
      price(x+.112,12+index%4*16+i*3);
      const tint=[pink,0xff9a26,mint,0x8964ed,0x14c6ec][(i+index)%5];
      switch(index%4) {
        case 0: // 鲜果
          for(let layer=0;layer<2;layer++) {
            for(let k=0;k<3-layer;k++) for(let j=0;j<3-layer;j++) {
              const sx=x+(k-1+layer*.5)*.233, z=.89+(j-1+layer*.5)*.204;
              const y=1.188+layer*.159;
              bead(tint,sx,y,z,.117,.113,.112);
              if(layer) {
                const lean = (j+k+i)%2 ? 1 : -1;
                rod(wood,vec(sx,y+.091,z),vec(sx+.012*lean,y+.154,z),.011,body,5);
                for(const s of [-1,1]) {
                  const leaf = quat.setFromAxisAngle(vec(0,0,1),s*(s===lean ? .5 : .21));
                  place(body,gem,s===lean ? 0x89cd40 : 0x28a452,vec(sx+s*.045,y+.139,z),
                    vec(s===lean ? .093 : .065,.027,.054),leaf);
                }
              }
            }
          }
          break;
        case 1: // 迷你向导机器人
          for (const offset of [-.184,.184]) {
            const sx=x+offset;
            drum(steel,sx,1.17,.9,.143,.137,.12);
            bead(white,sx,1.349,.9,.193,.178,.168);
            box(dark,sx,1.349,1.047,.263,.113,.065);
            for(const sign of [-1,1]) {
              box(aqua,sx+.059*sign,1.355,1.085,.043,.061,.016,lamps);
              box(tint,sx+.172*sign,1.342,.906,.037,.139,.151);
            }
            rod(steel,vec(sx,1.449,.9),vec(sx+.045,1.626,.9),.012);
            bead(tint,sx+.045,1.626,.9,.047);
          }
          break;
        case 2: // 彩色瓶装饮品
          for (let j=0;j<6;j++) {
            const sx=x+((j%3)-1)*.246;
            const z=j>2 ? 1.04 : .737;
            const h=j>2 ? .265 : .418;
            drum(tint,sx,1.115+h/2,z,.115,h,.093);
            drum(gold,sx,1.134+h,z,.065,.068);
            drum(cream,sx,1.098+h/2,z,.112,.083);
            drum(primary,sx,1.178+h,z,.074,.025);
          }
          break;
        case 3: // 水晶原石
          for(let j=-1;j<=1;j++) {
            const sx=x+j*.215, h=j ? .236 : .365;
            drum(steel,sx,1.153,.9,.137,.08,.117);
            bead(tint,sx,1.18+h*.55,.9,.136,h,.147,body,gem);
            bead(aqua,sx,1.18+h*.55,1.01,.065,h*.32,.04,lamps,gem);
          }
          break;
      }
    }
  }

  for(let quadrant=0;quadrant<4;quadrant++) {
    begin();
    const angles=quadrant%2 ? [26,47.3,64] : [26,42.7,64];
    for(let j=0;j<3;j++) {
      const index=3*quadrant+j;
      const a=quadrant*PI/2+angles[j]*PI/180;
      const radius=j===1 ? 13.6 : 15;
      const pos=polar(a,radius,0);
      frame.makeRotationY(a+PI).setPosition(pos);
      const [primary,secondary]=palettes[(index*5+Math.floor(index/4))%palettes.length];
      pavilion(index,primary,secondary);
      merchandise(index,primary);
      if ([0,2,4,5,7,8,9,11].includes(index)) vendor(index,primary);
      // 用相互覆盖的圆形包住斜放的摊位，保留对角通道。
      for(const x of [-1.09,0,1.09]) for(const z of [-.664,.664]) {
        const center=vec(x,0,z).applyMatrix4(frame);
        circle(center.x,center.z,.793,3.31);
      }
    }
    flush(market,'彩帆摊市 '+(quadrant+1));
  }
  shells.finish(vendors,solid,'摊主 · 机身',true);
  leds.finish(vendors,light,'摊主 · 发光部件');
  for(const geometry of shapes.values()) geometry.dispose();
  cube.dispose(); ball.dispose(); gem.dispose();

  const beads = new T.InstancedMesh(
    new T.SphereGeometry(1,6,4),
    new T.MeshBasicMaterial({color:ice,toneMapped:false}), 64,
  );
  beads.name='弧泉水珠';
  beads.instanceMatrix.setUsage(T.DynamicDrawUsage);
  beads.boundingSphere=new T.Sphere(vec(0,1,0),3.25);
  market.add(beads);
  function update(t) {
    vendors.position.y=.049*sin(t*2.1)+.012*sin(t*3.7);
    water.material.uniforms.seconds.value=t;
    rotor.rotation.y=t*.34;
    crown.position.y=7.78+.113*sin(t*1.93);
    crown.rotation.y=-t*.59;
    for(let i=0;i<64;i++) {
      const a=(i%8)*PI/4;
      const f=(i*.618+t*.91)%1;
      const radius=2.96-1.44*f;
      const height=.81+3.74*f*(1-f)-.295*f;
      const size=.018+.023*(.5+.5*sin(i*18.4));
      matrix.makeScale(size,size*1.65,size);
      matrix.setPosition(sin(a)*radius+.041*cos(i),height+.066*sin(i),cos(a)*radius+.036*sin(i*2));
      beads.setMatrixAt(i,matrix);
    }
    beads.instanceMatrix.needsUpdate=true;
  }
  update(0);
  return update;
}
