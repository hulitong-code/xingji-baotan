import * as T from 'three';
import { places,district } from './places.mjs';
import { createRouter, meters } from './routes.mjs';
import { islands } from './island.mjs';

const $ = id=>document.getElementById(id);
const dist=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z);
const length=path=>path.reduce((sum,p,i)=>sum+(i?dist(path[i-1],p):0),0)*meters;
const directions=['北','东北','东','东南','南','西南','西','西北'];
const names=['中央市场','飞船港口','旧酒吧','安全屋','回收店','居民楼'];
const bearing= Array.from({length:49},(_,i)=>{
  const tick=document.createElement('span');
  tick.textContent=i%4?'':directions[(i/4)%8];
  if(i%32===0)tick.style.color='#ffe49c';
  $('bearings').append(tick);
  return tick;
});

// 小地图与行走碰撞、运河共用坐标，预绘街区，只更新玩家附近的窗口。
function cartography(blocks) {
  const paper=document.createElement('canvas');
  paper.width=paper.height=1600;
  const ctx=paper.getContext('2d');
  ctx.translate(800,800); ctx.scale(5,5);
  ctx.fillStyle='#174357';ctx.fillRect(-160,-160,320,320);
  ctx.fillStyle='#405570';
  for(const [a,b,c,d] of islands)ctx.fillRect(a,b,c-a,d-b);
  ctx.fillStyle='#728095';
  for(const n of [-93,93]){
    ctx.fillRect(n-4,-149,8,289);ctx.fillRect(-148,n-4,296,8);
  }
  ctx.fillRect(-110,-4,220,8);ctx.fillRect(-4,-110,8,222);
  for(const [z,r] of [[0,19],[-44,18]]){
    ctx.beginPath();ctx.arc(0,z,r,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#d2bc94';ctx.lineWidth=.7;ctx.stroke();
  }
  for(const b of blocks) {
    if (b.h<1.15||b.r<.45)continue;
    ctx.fillStyle=b.h>6?'#aab9c5':'#cba697'; ctx.strokeStyle='#283854';ctx.lineWidth=.38;
    ctx.beginPath();
    if(b.r)ctx.arc(b.x,b.z,b.r,0,Math.PI*2);
    else ctx.rect(b.x-b.w/2,b.z-b.d/2,b.w,b.d);
    ctx.fill();ctx.stroke();
  }
  const g=$('mini').getContext('2d');
  const x=p=>p.x*5+800,z=p=>p.z*5+800;
  return (p,yaw,path)=>{
    g.save();
    g.fillStyle='#174357';g.fillRect(0,0,380,380);
    g.translate(190,190);
    g.drawImage(paper,-x(p),-z(p));
    if(path.length){
      g.beginPath();g.moveTo(0,0);
      for(const dest of path.slice(1))g.lineTo(x(dest)-x(p),z(dest)-z(p));
      g.lineWidth=7;g.strokeStyle='#ffd178';g.stroke();
    }
    for(const dest of places) {
      const dx=x(dest)-x(p),dy=z(dest)-z(p);
      if(Math.hypot(dx,dy)<18||Math.hypot(dx,dy)>186)continue;
      g.fillStyle='#142338';g.strokeStyle='#ffe29e';g.lineWidth=4;
      g.beginPath();g.moveTo(dx,dy-11);g.lineTo(dx+9,dy);g.lineTo(dx,dy+11);g.lineTo(dx-9,dy);g.closePath();g.fill();g.stroke();
    }
    g.rotate(yaw);
    const cone=g.createRadialGradient(0,0,5,0,0,125);
    cone.addColorStop(0,'#7df3f885');cone.addColorStop(1,'#7df3f800');
    g.fillStyle=cone;g.beginPath();g.moveTo(0,0);g.arc(0,0,125,-2.23,-.91);g.fill();
    g.fillStyle='#adffff';g.lineWidth=5;g.strokeStyle='#0d3048';g.beginPath();g.moveTo(0,-23);g.lineTo(16,15);g.lineTo(0,8);g.lineTo(-16,15);g.closePath();g.stroke();g.fill();
    g.restore();
  };
}

function trail(scene) {
  const geometry=new T.CircleGeometry(.11,8).rotateX(-Math.PI/2);
  const paint=new T.MeshBasicMaterial({color:0xffdc61,transparent:true,opacity:.94,depthWrite:false});
  const dots=new T.InstancedMesh(geometry,paint,520);
  dots.frustumCulled=false;dots.count=0;
  const matrix=new T.Matrix4();
  const marker=new T.Group();
  const gem=new T.Mesh(new T.OctahedronGeometry(.52),new T.MeshBasicMaterial({color:0xffd049}));
  gem.scale.y=1.65;marker.add(gem);
  const rim=new T.Mesh(new T.OctahedronGeometry(.65),new T.MeshBasicMaterial({color:0xfff6cc,wireframe:true}));
  rim.scale.y=1.65;marker.add(rim);
  marker.visible=false;
  scene.add(dots,marker);
  return {
    set(path) {
      let n=0;
      for(let i=1;i<path.length;i++){
        const a=path[i-1],b=path[i],steps=Math.ceil(dist(a,b)/.92);
        for(let j=0;j<steps&&n<520;j++)dots.setMatrixAt(n++,matrix.makeTranslation(a.x+(b.x-a.x)*j/steps,.11,a.z+(b.z-a.z)*j/steps));
      }
      dots.count=n;dots.instanceMatrix.needsUpdate=true;
      marker.visible=path.length>0;
      if(path.length)marker.position.set(path.at(-1).x,2.5,path.at(-1).z);
    },
    tick(t){marker.position.y=2.4+.21*Math.sin(t*3);marker.rotation.y=t*1.6}
  };
}

export function navigation(scene,walker,obstacles,notify) {
  const route=createRouter(obstacles), radar=cartography(obstacles), line=trail(scene);
  const p=walker.player.position;
  const atlas=$('atlas'),hud=$('hud'),help=$('instructions');
  let destination=null,path=[],selected,preview,lastTime=-1;
  const top=new T.OrthographicCamera(-175,175,175,-175,1,700);
  const playerDot=new T.Mesh(new T.RingGeometry(2.9,4,32).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({depthTest:false,color:0x65ffff,transparent:true}));
  playerDot.renderOrder=100;playerDot.visible=false;scene.add(playerDot);
  const pins=places.map((place,index)=>{
    const btn=document.createElement('button');
    btn.dataset.id=place.id;
    btn.setAttribute('aria-label',place.name);
    btn.title=place.name;
    btn.onclick=()=>select(place);
    $('pins').append(btn);
    return btn;
  });
  function select(place){
    selected=place;
    preview=route(p,place);
    for(let i=0;i<pins.length;i++)pins[i].setAttribute('aria-pressed',String(places[i]===place));
    $('place').textContent=place.name;
    $('length').textContent=place.type+' · '+(preview.length?Math.ceil(length(preview))+' 米':'暂无可行路线');
    $('navigate').disabled=!preview.length;
    line.set(preview);
  }
  function resize(){
    const aspect=innerWidth/innerHeight;
    const scale=Math.max(82,78/aspect,Math.abs(p.x)*1.09/aspect,Math.abs(p.z)*1.4);
    top.left=-scale*aspect;top.right=scale*aspect;top.top=scale;top.bottom=-scale;
    top.position.set(0,401,123);top.lookAt(0,0,4);top.updateProjectionMatrix();top.updateMatrixWorld();
    const tight=innerWidth<680||innerHeight<530;
    const shift=[ [0,0],[0,-10],[-11,8],[-11,-7],[11,8],[11,-7] ];
    pins.forEach((btn,i)=>{
      const place=places[i],pt=new T.Vector3(place.x,0,place.z).project(top);
      btn.textContent=tight?names[i]:place.name;
      const dx=tight?shift[i][0]:0,dy=tight?shift[i][1]:0;
      btn.style.left=Math.max(32,Math.min(innerWidth-32,(pt.x+1)*innerWidth/2+dx))+'px';
      btn.style.top=Math.max(35,Math.min(innerHeight-(innerHeight<530?68:110),(1-pt.y)*innerHeight/2+dy))+'px';
    });
  }
  function showMap(open) {
    if(help.open)return;
    walker.setEnabled(!open);
    atlas.hidden=!open;hud.hidden=open;
    playerDot.visible=open;
    if(open){
      playerDot.position.set(p.x,2,p.z);
      select(destination||district(p));resize();$('close-map').focus();
    }else {
      line.set(path);
      $('world').focus();
    }
  }
  function stop(){
    destination=null;path=[];line.set(path);$('guide').hidden=true;
  }
  function jump(place){
    stop();showMap(false);
    walker.teleport(place.x,place.z,place.yaw);
    $('district').textContent=place.name;
  }
  $('open-map').onclick=()=>showMap(true);
  $('close-map').onclick=()=>showMap(false);
  $('jump').onclick=()=>jump(selected);
  $('navigate').onclick=()=>{
    destination=selected;path=preview;showMap(false);
    if(path.length>1)walker.turn(Math.atan2(path[1].x-p.x,p.z-path[1].z));
  };
  $('cancel').onclick=stop;
  $('help').onclick=()=>{walker.setEnabled(false);help.showModal()};
  help.addEventListener('close',()=>walker.setEnabled(true));
  $('home').onclick=()=>{help.close();walker.setEnabled(true);jump(places[0])};
  if(!document.fullscreenEnabled)$('full').hidden=true;
  $('full').onclick=async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
    catch{notify('当前浏览器无法进入全屏')}
  };
  window.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey||e.repeat||help.open)return;
    if(e.code==='KeyM')showMap(atlas.hidden);
    if(e.key==='Escape'&&!atlas.hidden)showMap(false);
  });
  window.addEventListener('resize',resize);
  return function update({yaw,moving,running},t) {
    if(!atlas.hidden)return top;
    line.tick(t);
    if(t-lastTime>.07 || t<lastTime) {
      lastTime=t;
      $('district').textContent=district(p).name;
      $('pace').textContent=running?'跑步':moving?'行走':'驻足';
      if(destination) {
        if(dist(p,destination)<1.65){notify('已抵达 · '+destination.name);stop()}
        else {
          if(!path.length||dist(p,path[0])>.72){path=route(p,destination);line.set(path)}
          $('guide').hidden=false;
          const remaining=length(path);
          $('distance').textContent='◆  '+destination.name+'   '+(path.length?Math.ceil(remaining)+' 米':'请先离开障碍边缘');
        }
      }
      radar(p,yaw,path);
      for(let i=0;i<bearing.length;i++){
        const delta=((i*11.25-yaw*180/Math.PI+540)%360)-180;
        const active=i<32&&Math.abs(delta)<72;
        bearing[i].hidden=!active;
        if(active)bearing[i].style.left=(delta*3.3)+'px';
      }
    }
    return null;
  };
}
