import * as T from 'three';

const PI=Math.PI;
const cream=0xffecc9, china=0xe6f2ef, navy=0x253854, iron=0x415878;
const plum=0x8c547b, coral=0xe06960, teal=0x299798, sky=0x658cc5;
const honey=0xe6a35d, gold=0xf8b444, wood=0xb56a40, cocoa=0x754839;
const ice=0x88fbff, light=0xffe9a8, pink=0xff93ad, lime=0xbbde69;

// 所有小店的局部 +Z 指向顾客，角度只取直角，碰撞框可直接交换宽深。
export function buildLanes({scene,box,circle}) {
  const root=new T.Group();
  root.name='中央市场 · 沿街陈设';
  const shapes={
    block:new T.BoxGeometry(),
    round:new T.CylinderGeometry(.5,.5,1,10),
    bowl:new T.CylinderGeometry(.5,.32,1,10),
    berry:new T.IcosahedronGeometry(.5,0),
    ring:new T.TorusGeometry(.44,.06,5,18)
  };
  const materials={
    shell:new T.MeshStandardMaterial({roughness:.62,metalness:.14}),
    enamel:new T.MeshStandardMaterial({roughness:.38,metalness:.27}),
    neon:new T.MeshBasicMaterial({toneMapped:false})
  };
  const batches=new Map(), dummy=new T.Object3D();
  function booth(cx,cz,angle) {
    const c=Math.cos(angle),s=Math.sin(angle);
    const pos=(x,z)=>[cx+x*c+z*s,cz-x*s+z*c];
    function part(key,finish,tint,x,y,z,w,h,d,rx=0,rz=0,ry=0) {
      const tag=key+'/'+finish;
      if(!batches.has(tag)) batches.set(tag,{key,finish,items:[]});
      const [u,v]=pos(x,z);
      dummy.position.set(u,y,v);
      dummy.scale.set(w,h,d);
      dummy.rotation.set(rx,angle+ry,rz,'YXZ');
      dummy.updateMatrix();
      batches.get(tag).items.push([dummy.matrix.clone(),tint]);
    }
    function footprint(x,z,w,d,h) {
      const [u,v]=pos(x,z);
      if(Math.abs(s)>.5) box(u,v,d,w,h);
      else box(u,v,w,d,h);
    }
    function disk(x,z,r,h) {circle(...pos(x,z),r,h);}
    const panel=(...args)=>part('block','shell',...args);
    const metal=(...args)=>part('block','enamel',...args);
    const lit=(...args)=>part('block','neon',...args);
    const tube=(tint,x,y,z,r,h,...rot)=>part('round','enamel',tint,x,y,z,r*2,h,r*2,...rot);
    const ball=(...args)=>part('berry','shell',...args);
    const ring=(...args)=>part('ring','neon',...args);
    const bowl=(...args)=>part('bowl','enamel',...args);
    return {pos,part,footprint,disk,panel,metal,lit,tube,ball,ring,bowl};
  }

  function garden(f,x,z,w) {
    const {panel,metal,ball,footprint}=f;
    footprint(x,z,w,.67,.84);
    panel(iron,x,.14,z,w-.1,.27,.54);
    panel(china,x,.354,z,w,.345,.63);
    metal(gold,x,.491,z,w+.023,.045,.656);
    panel(cocoa,x,.536,z,w-.14,.036,.52);
    const n=Math.floor(w/.26);
    for(let i=0;i<n;i++) {
      const u=x+w*((i+.5)/n-.5);
      for(const k of [-1,1]) {
        ball(k<0?0x409677:0x7daf5f,u,.704,z+k*.116,.397,.44+(i%3)*.09,.31,k*.53,.2*k);
      }
      if(i%3!==1) {
        ball(i%2?0xff8fa9:0xffc069,u,.92,z,.24,.19,.23);
        ball(cream,u+.068,.97,z+.062,.108,.108,.108);
      }
    }
  }
  function bench(f,side) {
    const {metal,panel,lit,footprint}=f;
    footprint(0,0,2.65,.78,1);
    for(const x of [-1.11,1.11]) {
      metal(iron,x,.24,.015,.17,.47,.61);
      metal(navy,x,.054,.016,.28,.105,.73);
      metal(iron,x,.64,-.307,.13,.82,.097,-.13);
      metal(iron,x,.668,0,.093,.082,.63);
      metal(iron,x,.55,.275,.09,.24,.09);
    }
    for(let j=0;j<4;j++) panel(j%2?honey:wood,0,.459,.274-.158*j,2.59,.086,.143);
    for(let j=0;j<3;j++) panel(j%2?wood:honey,0,.637+.151*j,-.272-j*.019,2.59,.133,.071,-.13);
    lit(ice,0,.392,.291,1.92,.039,.039);
    garden(f,side*1.945,0,1.014);
  }
  function cabinet(f) {
    const {metal,panel,lit,tube,footprint}=f;
    footprint(0,0,1.27,.74,1.63);
    metal(navy,0,.119,0,1.31,.238,.768);
    panel(china,0,.907,0,1.204,1.436,.675);
    metal(iron,0,1.613,0,1.29,.153,.746);
    panel(teal,0,1.512,0,1.215,.087,.69);
    metal(navy,-.191,.921,.342,.717,1.052,.05);
    for(let j=0;j<6;j++) metal(iron,-.19,.552+j*.077,.386,.592,.042,.081);
    lit(ice,-.19,1.22,.38,.581,.267,.03);
    for(let j=0;j<4;j++) metal(teal,-.38+j*.107,1.21,.399,.062,.053+.032*j,.019);
    for(let j=0;j<3;j++) tube(j===0?coral:j===1?gold:teal,.379,1.278-j*.154,.379,.052,.077,PI/2);
    for(const side of [-1,1]) {
      metal(iron,.663*side,.56,0,.098,.716,.25);
      panel(gold,.675*side,.799,0,.114,.172,.265);
    }
    // 检修盖上的闪电标识。
    lit(gold,.331,.702,.348,.067,.192,.023,0,-.53);
    lit(gold,.372,.553,.348,.067,.193,.023,0,-.53);
    lit(gold,.354,.63,.348,.188,.044,.023);
  }

  // 路牌两面分别排版，从反方向看时箭头也指向同一地点。
  const canvas=document.createElement('canvas');
  canvas.width=2048; canvas.height=1024;
  const pen=canvas.getContext('2d');
  const boardPos=[],boardUV=[],boardIndex=[];
  const names=[
    ['中央市场','CENTRAL MARKET'],['飞船港口','SPACEPORT'],['旧酒吧','OLD TAVERN'],
    ['大魁安全屋','DAKUI’S SAFEHOUSE'],['旧物回收店','SALVAGE SHOP'],['废旧居民楼','OLD APARTMENTS']
  ];
  function arrow(f,y,direction,index,face) {
    const slot=index*2+(direction*face>0?1:0);
    const col=slot%2, row=Math.floor(slot/2);
    pen.save();
    pen.translate(col*1024,row*164);
    pen.fillStyle='#203552'; pen.fillRect(0,0,1024,164);
    const tint=index<2?'#94f7f5':'#ffce74';
    pen.strokeStyle=tint; pen.lineWidth=6;
    pen.strokeRect(12,10,1000,144);
    pen.textAlign='center';
    pen.fillStyle='#ffefd1';
    pen.font='bold 79px "Microsoft YaHei","PingFang SC",sans-serif';
    pen.fillText(names[index][0],col?437:587,91,732);
    pen.fillStyle=tint; pen.font='bold 36px monospace';
    pen.fillText(names[index][1],col?437:587,137,735);
    pen.translate(col?901:123,82);
    pen.scale(col?1:-1,1);
    pen.lineWidth=17; pen.lineJoin=pen.lineCap='round';
    pen.beginPath(); pen.moveTo(-57,0); pen.lineTo(53,0); pen.moveTo(12,-39);
    pen.lineTo(53,0); pen.lineTo(12,39); pen.stroke();
    pen.restore();
    const base=boardPos.length/3;
    for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]) {
      const [x,z]=f.pos(a*face*1.302,face*.207);
      boardPos.push(x,y+b*.237,z);
      boardUV.push(col*.5+.25+a*.248,1-(row*164+82-b*80)/1024);
    }
    boardIndex.push(base,base+1,base+2,base,base+2,base+3);
  }
  function guide(f,sx,sz) {
    const {tube,metal,lit,disk}=f;
    disk(0,0,.278,3.87);
    tube(navy,0,.179,0,.273,.358);
    tube(iron,0,1.978,0,.092,3.421);
    for(const y of [.385,.562,2.293,3.687]) tube(gold,0,y,0,.138,.086);
    for(let i=0;i<2;i++) {
      const y=3.274-i*.592;
      const index=i===0?(sx>0?4:2)+(sz<0?1:0):(sz>0?0:1);
      for(const face of [-1,1]) {
        metal(iron,0,y,face*.143,2.708,.545,.119);
        arrow(f,y,sx*sz*(i===0||sz<0?1:-1),index,face);
      }
    }
    lit(ice,0,3.818,0,.148,.178,.148);
  }

  // 水果、饮品、点心和微型飞船采用立体零件，近看时有独立轮廓。
  function goods(f,kind,x,y,z,variant) {
    const {panel,metal,lit,tube,ball,bowl,part}=f;
    if(kind===0) {
      const color=[coral,gold,lime][variant%3];
      panel(wood,x,y+.058,z,.817,.116,.55);
      for(const k of [-1,1]) panel(honey,x,y+.099,z+k*.253,.838,.143,.049);
      for(let j=-1;j<=1;j++) for(const k of [-1,1]) {
        ball(color,x+j*.246,y+.211,z+k*.11,.237,.228,.22,0,j*.73);
        ball(0x4f9c69,x+j*.246+.032,y+.307,z+k*.11,.124,.068,.075,0,-.47);
      }
    } else if(kind===1) {
      for(let i=-1;i<=1;i++) {
        const u=x+.216*i, tint=[teal,coral,sky,gold][(variant+i+1)%4];
        const h=i===0?.424:.337;
        tube(tint,u,y+h/2,z,.091,h);
        tube(china,u,y+h*.47,z,.094,.124);
        tube(tint,u,y+h+.042,z,.05,.1);
        tube(gold,u,y+h+.104,z,.059,.043);
      }
    } else if(kind===2) {
      tube(china,x,y+.024,z,.28,.048);
      for(const k of [-1,1]) {
        bowl(k<0?coral:teal,x+.135*k,y+.123,z,.259,.151,.259);
        ball(cream,x+.135*k,y+.214,z,.248,.218,.248);
        ball(coral,x+.135*k,y+.314,z,.101,.097,.102);
      }
    } else {
      const color=[sky,coral,gold][variant%3];
      metal(iron,x,y+.039,z,.493,.078,.312);
      tube(iron,x,y+.154,z,.031,.182);
      panel(color,x,y+.256,z,.718,.071,.16,0,0,-.28);
      part('round','enamel',china,x,y+.284,z,.151,.56,.157,PI/2,0,-.28);
      ball(navy,x-.029,y+.359,z+.068,.116,.102,.169);
      for(const k of [-1,1]) {
        metal(color,x+.223*k,y+.302,z-.091,.107,.105,.263);
        lit(ice,x+.223*k,y+.306,z-.223,.095,.074,.023);
      }
    }
  }

  function emblem(f,kind,y,z) {
    const {tube,ring,lit,part}=f;
    tube(navy,0,y,z,.528,.136,PI/2);
    ring(kind%2?ice:light,0,y,z+.076,1.048,1.048,.65);
    const face=z+.094;
    if(kind===0) {
      ring(pink,0,y-.053,face,.434,.419,.6);
      lit(lime,.062,y+.18,face,.178,.061,.032,0,.47);
    } else if(kind===1) {
      for(const k of [-1,1]) lit(ice,k*.16,y-.043,face,.055,.39,.043,0,-k*.131);
      lit(ice,0,y+.147,face,.487,.05,.037);
      lit(ice,0,y-.228,face,.317,.052,.042);
      lit(pink,.112,y+.22,face,.049,.197,.044,0,-.51);
    } else if(kind===2) {
      part('bowl','neon',pink,0,y-.136,face,.421,.186,.041);
      part('round','neon',light,0,y+.033,face,.374,.113,.367,PI/2);
      part('round','neon',coral,.029,y+.218,face,.132,.15,.13,PI/2);
    } else {
      for(const k of [-1,1]) {
        lit(ice,.121*k,y+.036,face,.067,.459,.034,0,k*.516);
        lit(ice,.14*k,y-.179,face,.249,.061,.034,0,-k*.32);
      }
      lit(light,0,y-.202,face,.078,.157,.04);
    }
  }
  function snackBar(f,kind,color) {
    const {panel,metal,lit,tube,footprint,disk,part}=f;
    footprint(0,0,3.63,2.38,3.14);
    metal(navy,0,.082,0,3.64,.164,2.41);
    panel(wood,0,.166,0,3.56,.068,2.28);
    panel(color,0,.614,.797,3.55,.818,.716);
    metal(iron,0,.269,.81,3.63,.172,.762);
    panel(cream,0,1.041,.819,3.646,.112,.854);
    lit(light,0,.956,1.168,3.44,.052,.033);
    for(let i=-3;i<=3;i++) {
      metal(iron,i*.47,.614,1.167,.364,.412,.044);
      panel(color,i*.47,.616,1.194,.302,.342,.031);
      lit(ice,i*.47,.706,1.217,.19,.031,.011);
    }
    // 店内两层货架，背面是百叶格栅和检修盖。
    panel(iron,0,1.35,-1.095,3.477,2.36,.113);
    panel(navy,0,1.693,-1.019,3.294,1.46,.085);
    for(const x of [-1.06,0,1.06]) {
      panel(color,x,1.432,-1.174,.953,1.85,.09);
      for(let j=0;j<4;j++) metal(navy,x,1.76+j*.118,-1.227,.747,.066,.043);
    }
    for(const level of [1.037,1.731]) {
      panel(honey,0,level,-.808,3.305,.085,.491);
      lit(light,0,level-.057,-.592,3.214,.025,.046);
      for(let i=-1;i<=1;i++) goods(f,kind===3?3:1,.956*i,level+.044,-.816,i+1);
    }
    for(let i=0;i<3;i++) goods(f,kind,-1.19+i*.927,1.102,.811,i);
    metal(navy,1.312,1.27,.713,.411,.318,.266);
    metal(iron,1.312,1.483,.831,.509,.299,.079,-.15);
    lit(ice,1.312,1.485,.881,.433,.241,.019,-.15);
    for(let j=0;j<3;j++) panel(teal,1.311,1.419+j*.061,.911-j*.01,.31-j*.042,.021,.014);
    for(const s of [-1,1]) {
      for(const z of [-1.016,1.021]) {
        tube(iron,s*1.69,1.435,z,.072,2.799);
        tube(gold,s*1.69,2.384,z,.086,.166);
      }
      panel(honey,s*1.695,.673,0,.101,.921,2.161);
      metal(navy,s*1.691,1.141,0,.148,.081,2.262);
      metal(iron,s*1.694,2.63,.083,.139,.154,2.527);
      // 圆座独立碰撞，座位之间留有接近柜台的位置。
      disk(s*1.109,1.868,.329,.68);
      tube(navy,s*1.109,.055,1.868,.294,.113);
      tube(iron,s*1.109,.331,1.868,.074,.573);
      tube(gold,s*1.109,.209,1.868,.172,.044);
      tube(cream,s*1.109,.576,1.868,.32,.089);
      tube(color,s*1.109,.655,1.868,.304,.121);
    }
    // 收边条、棚布拼片和檐下垂灯。
    for(let i=-4;i<=4;i++) {
      const stripe=i%2===0?color:cream;
      panel(stripe,i*.428,2.885,.196,.427,.126,2.989,.191);
      panel(stripe,i*.428,2.493,1.662,.426,.264,.117);
      metal(stripe,i*.428,2.364,1.662,.387,.114,.101,0,0);
    }
    metal(iron,0,3.142,-1.253,3.958,.16,.184);
    metal(iron,0,2.621,1.619,3.994,.118,.161);
    for(let i=-3;i<=3;i++) {
      const x=i*.48;
      if(i===0) continue;
      tube(iron,x,2.373,1.329,.018,.451);
      part('bowl','enamel',gold,x,2.157,1.329,.238,.148,.238,PI);
      part('round','neon',i%2?light:ice,x,2.016,1.329,.118,.193,.118);
    }
    emblem(f,kind,2.725,1.816);
  }
  function cart(f,kind,color) {
    const {metal,panel,lit,tube,ring,footprint}=f;
    footprint(0,0,2.84,1.205,2.59);
    panel(color,0,.656,0,2.73,.708,.95);
    metal(iron,0,.315,0,2.814,.156,1.012);
    panel(cream,0,1.026,0,2.811,.129,1.114);
    for(const s of [-1,1]) {
      tube(navy,s*.927,.285,.508,.281,.161,PI/2);
      ring(light,s*.927,.286,.596,.361,.361,.27);
      tube(iron,s*1.285,1.684,-.304,.048,1.588);
    }
    for(let j=-1;j<=1;j++) goods(f,kind,.852*j,1.096,.041,j+1);
    metal(iron,0,2.392,-.288,2.871,.152,.162);
    panel(color,0,2.44,.054,2.964,.13,1.333,.164);
    lit(light,0,2.275,.624,2.85,.065,.072);
    emblem(f,kind,2.255,.735);
  }

  for(const sx of [-1,1]) {
    const towardCenter=-sx*PI/2;
    snackBar(booth(13*sx,-25,towardCenter),sx<0?3:1,sx<0?sky:teal);
    snackBar(booth(13*sx,27.08,towardCenter),sx<0?2:0,sx<0?plum:coral);
    // 两家南侧摊位各有一张靠花槽的小圆桌。
    const terrace=booth(13*sx,32.41,towardCenter);
    const {tube,disk}=terrace;
    disk(0,0,.67,.813);
    tube(navy,0,.067,0,.424,.127);
    tube(iron,0,.422,0,.096,.713);
    tube(honey,0,.789,0,.675,.093);
    tube(cream,0,.841,0,.632,.026);
    goods(terrace,2,0,.855,0,1);
    for(const k of [-1,1]) {
      disk(k*1.087,0,.304,.591);
      tube(iron,k*1.087,.264,0,.143,.536);
      tube(teal,k*1.087,.546,0,.302,.101);
    }
    garden(terrace,0,-1.266,3.52);
    for(const sz of [-1,1]) {
      guide(booth(23.531*sx,14.177*sz,towardCenter),sx,sz);
      bench(booth(23.64*sx,22.524*sz,towardCenter),-sx*sz);
      cabinet(booth(23.676*sx,25.341*sz,towardCenter));
    }
  }
  // 两辆流动摊车分置斜对街，避开通往四处主楼的纵向通道。
  cart(booth(-45.81,7.462,PI),0,teal);
  cart(booth(45.81,-7.462,0),2,coral);

  const tex=new T.CanvasTexture(canvas);
  tex.colorSpace=T.SRGBColorSpace;
  tex.anisotropy=4;
  const geom=new T.BufferGeometry();
  geom.setAttribute('position',new T.Float32BufferAttribute(boardPos,3));
  geom.setAttribute('uv',new T.Float32BufferAttribute(boardUV,2));
  geom.setIndex(boardIndex);
  const boards=new T.Mesh(geom,new T.MeshBasicMaterial({map:tex,toneMapped:false}));
  boards.name='街道路牌';
  root.add(boards);
  const color=new T.Color();
  for(const {key,finish,items} of batches.values()) {
    const mesh=new T.InstancedMesh(shapes[key],materials[finish],items.length);
    items.forEach(([matrix,tint],i)=>{
      mesh.setMatrixAt(i,matrix);
      mesh.setColorAt(i,color.setHex(tint));
    });
    mesh.name='街景 · '+key+' / '+finish;
    mesh.castShadow=finish==='shell';
    mesh.receiveShadow=finish!=='neon';
    mesh.computeBoundingSphere();
    root.add(mesh);
  }
  scene.add(root);
}
