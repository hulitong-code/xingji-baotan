import * as T from 'three';

// 只绘制铺装饰面。门廊跟随原地砖，机坪避让原有同心环、路灯和八条人行横线。
export function buildGroundwork({scene}) {
  const PI=Math.PI;
  const gold=0xf3cb83, brass=0xb58d56, edge=0x7d7370, slate=0x535e73;
  const ink=0x344355, white=0xffefd1, amber=0xffbb52, cyan=0x84f9f8;
  const color=new T.Color();
  const coords=[],colors=[],litCoords=[],litColors=[];

  // 沿 XZ 平面生成面片，层间错开深度，发光嵌条与普通涂料各合为一次绘制。
  function quad(tint,a,b,c,d,level=0,lit=false) {
    const points=lit ? litCoords : coords;
    const shades=lit ? litColors : colors;
    const y=.018+level*.003;
    color.setHex(tint);
    for(const p of [a,d,b,b,d,c]) {
      points.push(p[0],y,p[1]);
      shades.push(color.r,color.g,color.b);
    }
  }
  function plate(tint,x,z,w,h,angle=0,level=0,lit=false) {
    const u=Math.cos(angle)*w/2, v=Math.sin(angle)*w/2;
    const p=-Math.sin(angle)*h/2, q=Math.cos(angle)*h/2;
    quad(tint,[x-u-p,z-v-q],[x+u-p,z+v-q],[x+u+p,z+v+q],[x-u+p,z-v+q],level,lit);
  }
  function line(tint,x1,z1,x2,z2,width,level=0,lit=false) {
    plate(tint,(x1+x2)/2,(z1+z2)/2,Math.hypot(x2-x1,z2-z1),width,
      Math.atan2(z2-z1,x2-x1),level,lit);
  }
  function grate(x,z,w) {
    plate(edge,x,z,w+.082,.315);
    plate(ink,x,z,w,.248,0,1);
    const n=Math.round(w/.111);
    for(let i=1;i<n;i++) plate(0x929697,x+w*(i/n-.5),z,.037,.243,0,2);
    for(const s of [-1,1]) plate(brass,x+s*w*.434,z,.086,.251,0,3);
  }
  // 四处入口以双层嵌边和菱形铜钉呼应店招，中央留出进出店的通路。
  for(const x of [-39,39]) for(const face of [-1,1]) {
    const front=face===1 ? -21.4 : 23.4;
    const at=d=>front+face*d;
    const threshold=x===39 && face<0 ? 2.08 : 1.54;
    for(const side of [-1,1]) {
      const u=d=>x+side*d;
      grate(u(4.99),at(1.44),2.44);
      for(const [width,col,layer] of [[.093,edge,0],[.041,gold,1]]) {
        line(col,u(6.57),at(1.11),u(6.57),at(1.78),width,layer);
        line(col,u(6.57),at(1.78),u(6.18),at(2.17),width,layer);
        line(col,u(6.18),at(2.17),u(threshold+.49),at(2.17),width,layer);
        line(col,u(threshold+.49),at(2.17),u(threshold),at(1.68),width,layer);
        line(col,u(threshold),at(1.68),u(threshold),at(.86),width,layer);
      }
      line(brass,u(5.95),at(1.96),u(threshold+.6),at(1.96),.034);
      for(const r of [threshold+.15,threshold+.45,threshold+.75]) {
        plate(edge,u(r),at(2.465),.132,.132,PI/4);
        plate(gold,u(r),at(2.465),.085,.085,PI/4,1);
      }
      plate(brass,u(.79),at(1.93),1.09,.035);
    }
    plate(edge,x,at(1.93),.282,.282,PI/4);
    plate(gold,x,at(1.93),.194,.194,PI/4,1);
    plate(slate,x,at(1.93),.085,.085,PI/4,2);
  }

  const radial=(angle,r)=>[r*Math.sin(angle),-44+r*Math.cos(angle)];
  function arc(tint,r,w,a,b,level,lit=false) {
    const n=Math.ceil((b-a)*r/.37);
    for(let j=0;j<n;j++) {
      const p=a+(b-a)*j/n, q=a+(b-a)*(j+1)/n;
      quad(tint,radial(p,r-w/2),radial(q,r-w/2),radial(q,r+w/2),radial(p,r+w/2),level,lit);
    }
  }
  // 每两条人行横线之间设置独立引导灯和黄黑警示条，径向留出检修缝。
  for(let i=0;i<8;i++) {
    const a=(i+.5)*PI/4;
    arc(slate,16.61,.265,a-.239,a+.239,0);
    for(const s of [-1,1]) {
      const mid=a+s*.119;
      arc(cyan,16.61,.087,mid-.103,mid+.103,1,true);
      arc(white,14.36,.058,mid-.098,mid+.098,0);
      const angle=a+s*.216;
      const [x,z]=radial(angle,15.29);
      plate(ink,x,z,.325,.534,-angle);
      plate(amber,x,z,.158,.35,-angle,1,true);
    }
    arc(ink,15.46,.38,a-.147,a+.147,0);
    for(let j=-7;j<=7;j++) {
      const angle=a+j*.019;
      quad(amber,radial(angle-.012,15.29),radial(angle-.003,15.29),
        radial(angle+.012,15.63),radial(angle+.003,15.63),1);
    }
    arc(slate,11.52,.063,a-.215,a+.215,0);
    for(let j=-2;j<=2;j++) {
      const t=a+j*.023;
      const [x,z]=radial(t,11.815);
      plate(j===0?amber:white,x,z,.095,j===0?.46:.238,-t);
    }
  }

  // 用切角钢印绘制 A01，避免依赖系统字体，南侧步行入口可以正向阅读。
  const mark=(x,z,w,h,angle=0)=>plate(white,x,-31.85+z,w,h,angle,1,true);
  mark(-1.985,0,.209,1.72,.344);
  mark(-1.393,0,.209,1.72,-.344);
  mark(-1.689,.175,.749,.156);
  mark(-1.689,-.787,.229,.121);
  for(const s of [-1,1]) {
    mark(.506*s,0,.207,1.317);
    mark(0,s*.746,.844,.192);
    for(const k of [-1,1]) mark(s*.419,k*.663,.189,.263,s*k*.745);
    plate(amber,s*2.855,-31.85,.081,1.647);
    for(let j=0;j<3;j++) plate(amber,s*(3.26+j*.345),-31.94,.149,.698,s*.42);
    for(let j=0;j<3;j++) {
      const z=-29.38+j*1.32;
      plate(ink,s*3.472,z,.224,.978);
      plate(cyan,s*3.472,z,.087,.795,0,1,true);
    }
  }
  mark(1.554,0,.217,1.687);
  mark(1.386,-.642,.453,.19,-.582);
  mark(1.554,.746,.733,.192);

  for(const [positions,tints,lit] of [[coords,colors,false],[litCoords,litColors,true]]) {
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(tints,3));
    const options={vertexColors:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1};
    if(!lit) geometry.computeVertexNormals();
    const material=lit ? new T.MeshBasicMaterial({...options,toneMapped:false})
      : new T.MeshLambertMaterial(options);
    const mesh=new T.Mesh(geometry,material);
    mesh.name=lit?'机坪引导灯':'门廊嵌线与机坪标识';
    scene.add(mesh);
  }
}
