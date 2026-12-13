import * as T from 'three';
import { buildCity } from './city.mjs';
import { lightCity } from './sky.mjs';
import { createWalker } from './walker.mjs';
import { navigation } from './navigation.mjs';
import { places } from './places.mjs';

const $=id=>document.getElementById(id);
const canvas=$('world');
let timer;
function notify(text) {
  clearTimeout(timer);
  $('notice').textContent=text;
  $('notice').hidden=false;
  timer=setTimeout(()=>$('notice').hidden=true,2600);
}

function fail(err){
  console.error(err);
  $('load').hidden=false;
  $('status').textContent='无法加载市场星，请检查网络及 WebGL 2 支持。';
  $('retry').hidden=false;
}
$('retry').onclick=()=>location.reload();
async function start(){
  const mobile=matchMedia('(pointer:coarse)').matches||innerWidth<760;
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false});
  renderer.setClearColor(0x42687a);
  const scene=new T.Scene();
  const camera=new T.PerspectiveCamera(57,1,.085,370);
  function fit(){
    renderer.setPixelRatio(Math.min(devicePixelRatio,mobile?1.3:1.6,Math.sqrt(2800000/(innerWidth*innerHeight))));
    renderer.setSize(innerWidth,innerHeight,false);
    camera.aspect=innerWidth/innerHeight;
    camera.updateProjectionMatrix();
  }
  fit();
  window.addEventListener('resize',fit);
  const lighting=lightCity(scene,renderer,mobile);
  const city=buildCity(scene);
  const {obstacles}=city;
  let onReady;
  const pilot=new Promise(resolve=>onReady=resolve);
  const walker=createWalker({scene,camera,canvas,stick:$('stick'),runButton:$('run'),obstacles,onReady});
  const hud=navigation(scene,walker,obstacles,notify);
  walker.setEnabled(false);
  $('status').textContent='正在装载杜宇和港口模型…';
  const [assets,character]=await Promise.allSettled([city.ready,pilot]);
  walker.setEnabled(true);
  if(assets.status==='rejected'||character.value){
    console.warn('模型加载失败',assets.reason,character.value);
    notify('部分模型未加载，请刷新重试');
  }
  const start=places.find(p=>p.id===location.hash.slice(1))||places[0];
  walker.teleport(start.x,start.z,start.yaw);
  let then=performance.now(),time=0;
  const fog=scene.fog;
  const sky=scene.children.find(child=>child.renderOrder===-10);
  function frame(now){
    const dt=Math.max(0,Math.min((now-then)*.001,.12));
    then=now;
    if(!document.hidden){
      time+=dt;
      const current=walker.update(dt);
      const atlas=hud(current,time);
      scene.fog=atlas?null:fog;
      sky.visible=!atlas;
      city.update(time);
      lighting(walker.player.position,camera);
      renderer.render(scene,atlas||camera);
    }
    requestAnimationFrame(frame);
  }
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fail(new Error('图形上下文中断'))});
  canvas.addEventListener('webglcontextrestored',()=>location.reload());
  frame(then);
  $('load').hidden=true;
  canvas.focus();
}
start().catch(fail);
