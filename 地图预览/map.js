(() => {
  'use strict';
  const viewport = document.querySelector('#viewport');
  const map = document.querySelector('#map');
  const art = document.querySelector('#map-art');
  const zoomText = document.querySelector('#zoom-level');
  const detailName = document.querySelector('#detail-name');
  const detailDescription = document.querySelector('#detail-description');
  const locations = {
    market: {name:'中央市场', description:'各色商人与探宝者聚集于此，是市场星最热闹的交易区域之一。', x:.495, y:.485},
    harbor: {name:'飞船港口', description:'来往飞船在此停靠。应龙号也在这里降落，开启了一场意外的相遇。', x:.46, y:.25},
    bar: {name:'旧酒吧', description:'藏在暗巷尽头的旧酒吧，是大魁打听情报和遇见阿叉的地方。', x:.28, y:.62},
    safehouse: {name:'大魁安全屋', description:'大魁躲避追捕的藏身之处，后来也成为关键线索所在。', x:.25, y:.34},
    shop: {name:'旧物回收店', description:'鼠老板经营的店铺；这处看似寻常的小店与失窃宝贝有关。', x:.70, y:.61},
    building: {name:'废旧居民楼', description:'从这里可以观察旧物回收店和周围街区的动静。', x:.77, y:.37}
  };
  const iw = 1672, ih = 941;
  let scale = 1, fitScale = 1, tx = 0, ty = 0;
  let pointers = new Map(), drag = null, pinch = null;
  const clamp = (n,min,max) => Math.max(min,Math.min(max,n));
  function render() {
    map.style.transform = `translate3d(${tx}px,${ty}px,0) scale(${scale})`;
    map.style.setProperty('--pin-scale', String(1 / scale));
    zoomText.textContent = `${Math.round(scale / fitScale * 100)}%`;
  }
  function fit() {
    fitScale = Math.min(viewport.clientWidth / iw, viewport.clientHeight / ih);
    scale = fitScale;
    tx = (viewport.clientWidth - iw*scale)/2;
    ty = (viewport.clientHeight - ih*scale)/2;
    render();
  }
  function setZoom(next, ax, ay) {
    next = clamp(next, fitScale * .8, Math.max(fitScale * 5, 1.4));
    const wx = (ax - tx) / scale, wy = (ay - ty) / scale;
    scale = next;
    tx = ax - wx * scale; ty = ay - wy * scale;
    render();
  }
  function centerZoom(factor) {setZoom(scale*factor,viewport.clientWidth/2,viewport.clientHeight/2);}
  function select(key) {
    const item = locations[key]; if (!item) return;
    document.querySelectorAll('[data-location]').forEach(el => {
      const active = el.dataset.location === key;
      el.classList.toggle('active',active);
      if (el.classList.contains('location')) el.setAttribute('aria-pressed', String(active));
    });
    detailName.textContent=item.name;
    detailDescription.textContent=item.description;
    scale = Math.max(scale,fitScale * 1.45);
    tx = viewport.clientWidth/2 - item.x*iw*scale;
    ty = viewport.clientHeight/2 - item.y*ih*scale;
    render();
  }
  document.querySelectorAll('[data-location]').forEach(el=>el.addEventListener('click',()=>select(el.dataset.location)));
  document.querySelector('#zoom-in').addEventListener('click',()=>centerZoom(1.25));
  document.querySelector('#zoom-out').addEventListener('click',()=>centerZoom(.8));
  document.querySelector('#reset').addEventListener('click',fit);
  viewport.addEventListener('wheel',event=>{event.preventDefault();const rect=viewport.getBoundingClientRect();setZoom(scale * Math.exp(-event.deltaY*.0015),event.clientX-rect.left,event.clientY-rect.top);},{passive:false});
  viewport.addEventListener('pointerdown',event=>{
    if(event.target.closest('button')) return;
    event.preventDefault(); viewport.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if(pointers.size===1){drag={x:event.clientX,y:event.clientY,tx,ty};viewport.classList.add('dragging');}
    if(pointers.size===2){const p=[...pointers.values()];const rect=viewport.getBoundingClientRect();pinch={distance:Math.hypot(p[1].x-p[0].x,p[1].y-p[0].y),scale,tx,ty,midX:(p[0].x+p[1].x)/2-rect.left,midY:(p[0].y+p[1].y)/2-rect.top};drag=null;}
  });
  viewport.addEventListener('pointermove',event=>{
    if(!pointers.has(event.pointerId))return;
    pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if(pointers.size===2 && pinch){const p=[...pointers.values()],rect=viewport.getBoundingClientRect();const distance=Math.hypot(p[1].x-p[0].x,p[1].y-p[0].y);const next=clamp(pinch.scale*distance/Math.max(pinch.distance,1),fitScale*.8,Math.max(fitScale*5,1.4));const midX=(p[0].x+p[1].x)/2-rect.left,midY=(p[0].y+p[1].y)/2-rect.top;const wx=(pinch.midX-pinch.tx)/pinch.scale,wy=(pinch.midY-pinch.ty)/pinch.scale;scale=next;tx=midX-wx*scale;ty=midY-wy*scale;render();}
    else if(pointers.size===1 && drag){tx=drag.tx+event.clientX-drag.x;ty=drag.ty+event.clientY-drag.y;render();}
  });
  function endPointer(event){pointers.delete(event.pointerId);pinch=null;if(pointers.size===1){const p=[...pointers.values()][0];drag={x:p.x,y:p.y,tx,ty};}else{drag=null;viewport.classList.remove('dragging');}}
  viewport.addEventListener('pointerup',endPointer);viewport.addEventListener('pointercancel',endPointer);viewport.addEventListener('lostpointercapture',endPointer);
  viewport.addEventListener('keydown',event=>{const step=50;if(event.key==='+'||event.key==='=')centerZoom(1.25);else if(event.key==='-'||event.key==='_')centerZoom(.8);else if(event.key==='0')fit();else if(event.key==='ArrowLeft')tx+=step;else if(event.key==='ArrowRight')tx-=step;else if(event.key==='ArrowUp')ty+=step;else if(event.key==='ArrowDown')ty-=step;else return;event.preventDefault();render();});
  window.addEventListener('resize',fit);
  if(art.complete)fit();else art.addEventListener('load',fit,{once:true});
})();
