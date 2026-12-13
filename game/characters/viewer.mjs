const characters = {
  duyu: {
    name: '杜宇', role: '应龙号少年船长', number: '01', roman: 'DU YU',
    bio: '十三岁的杜宇刚降落在市场星，就发现虫洞联结器不见了。他得靠手腕上的星探宝典，找回离开这里的办法。',
    costume: ['红色围巾', '翠绿胸甲', '星探宝典'],
  },
  dakui: {
    name: '大魁', role: '市场星魔术师', number: '02', roman: 'DA KUI',
    bio: '礼帽下藏着一双精明的眼睛。大魁熟悉市场星的每条暗巷，愿意帮杜宇寻找联结器，条件是搭应龙号离开。',
    costume: ['黑色礼帽', '银色臂甲', '白边长外套'],
  },
  xiaomo: {
    name: '小貘', role: '机甲太空熊猫', number: '03', roman: 'XIAO MO',
    bio: '小貘总是先打量陌生人，再决定要不要相信他们。那双宽大的机械手，既能护住队友，也能装好精密的联结器。',
    costume: ['银白机甲', '金色胸饰', '机械手套'],
  },
};
const paths = {
  portrait:'M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5M8 10a4 4 0 1 0 8 0 4 4 0 1 0-8 0M6 18q6-8 12 0',
  idle:'M15 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0M5 15l2-4 5-1 5 1 2 4m-10-4v5l-1 6m7-11v5l1 6M9 16h6',
  walk:'M16 4a2 2 0 1 1-4 0 2 2 0 1 1 4 0M5 12l2-3 5-1 4 4 4 1m-8-5-2 6 5 3 1 5m-6-8-2 5-4 2',
  run:'M20 4a2 2 0 1 1-4 0 2 2 0 1 1 4 0M6 8l4-2 5 2 2 5 5-2m-7-3-5 6 6 2-3 6m-3-8-4 3-4-3M2 11h4',
  pose:'M14 4a2 2 0 1 1-4 0 2 2 0 1 1 4 0M2 7l7 2h6l7-2M9 9l1 6-3 7m8-13-1 6 3 7m-7-7h4',
  pause:'M7 5h3v14H7zM14 5h3v14h-3z',
  play:'M7 4l12 8-12 8z',
  rotate:'M20 11a8 8 0 1 1-2.5-5.8L20 8m0-6v6h-6M9 9l5 3-5 3z',
  stop:'M20 11a8 8 0 1 1-2.5-5.8L20 8m0-6v6h-6M10 10v4m4-4v4',
  reset:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6M8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0',
  plus:'M5 12h14M12 5v14', minus:'M5 12h14',
  expand:'M5 19 19 5M6 5h13v13',
};
const motions = {idle:'待机', walk:'走路', run:'跑步', pose:'原始姿势'};
function icon(name) {
  return '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' + paths[name] + '"/></svg>';
}
const asset = file => new URL('./models/' + file, import.meta.url).href;
const single = document.body.classList.contains('single');
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

function mount(host) {
  const id = host.dataset.model;
  const {name, number, roman, role, bio, costume} = characters[id];
  const panel = host.closest('details');
  // 仅使用上方配置中的角色名和内部素材路径。
  host.innerHTML = `
    <div class="info">
      <div class="serial">NO. ${number} <i></i> ${roman}</div>
      <h2>${name}</h2><strong>${role}</strong>
      <p>${bio}</p>
      <ul>${costume.map(item => '<li>' + item + '</li>').join('')}</ul>
      ${single ? '' : '<a class="large-link" href="./characters/?model=' + id + '" target="_blank" rel="noopener">独立大图' + icon('expand') + '</a>'}
    </div>
    <div class="booth">
      <div class="platform">
        <div class="orbit"></div>
        <div class="floor"></div>
        <img class="poster" alt="${name}全身渲染图" src="${asset(id+'.webp?v=rig1')}">
        <canvas tabindex="0" aria-label="${name} 3D 模型，方向键旋转，加减键缩放，Home 键复位"></canvas>
        <button type="button" data-act="portrait" aria-pressed="false" hidden>${icon('portrait')}<span>面部特写</span></button>
        <span class="loading" role="status">正在加载 3D 模型…</span>
      </div>
      <div class="toolbar">
        <div class="buttons motions" role="group" aria-label="${name}动作">
          ${Object.entries(motions).map(([key, label]) =>
            `<button type="button" data-motion="${key}" aria-pressed="${key === 'idle'}">${icon(key)}${label}</button>`
          ).join('')}
        </div>
        <div class="buttons playback" role="group" aria-label="动作播放">
          <button type="button" data-act="pause" aria-label="暂停动作" title="暂停动作">${icon('pause')}<span>暂停</span></button>
          <select aria-label="动作速度" title="动作速度">
            <option value=".5">0.5×</option>
            <option value="1" selected>1×</option>
            <option value="1.5">1.5×</option>
            <option value="2">2×</option>
          </select>
        </div>
        <div class="buttons camera" role="group" aria-label="视角控制">
          <button type="button" data-act="rotate" aria-label="自动旋转" title="自动旋转" aria-pressed="false">${icon('rotate')}<span>自动旋转</span></button>
          <button type="button" data-act="minus" aria-label="缩小" title="缩小">${icon('minus')}</button>
          <button type="button" data-act="plus" aria-label="放大" title="放大">${icon('plus')}</button>
          <button type="button" data-act="reset" title="恢复视角" aria-label="恢复视角">${icon('reset')}<span>复位</span></button>
        </div>
        <span class="how">拖动旋转 · 滚轮或双指缩放</span>
      </div>
    </div>`;
  const canvas = host.querySelector('canvas');
  const message = host.querySelector('.loading');
  const spin = host.querySelector('[data-act=rotate]');
  const portrait = host.querySelector('[data-act=portrait]');
  const pause = host.querySelector('[data-act=pause]');
  const speed = host.querySelector('.playback select');
  const choices = host.querySelectorAll('[data-motion]');
  const buttons = host.querySelectorAll('[data-act]');
  const pointers = new Map();
  let viewer, frame, lastTime, drawn = false, onScreen = false;
  let rigged = false, paused = false, spinning = false, transition = 0;
  const view = { yaw: 0, pitch: 0, zoom: 1, motion:'idle', time:0 };
  const playing = () => rigged && !paused && view.motion !== 'pose';
  const animating = () => spinning || playing() || (view.blend && !paused);
  const visible = () => drawn && onScreen && !document.hidden && (!panel || panel.open);
  function draw() {
    if (!visible() || !canvas.clientWidth || !canvas.clientHeight) return;
    try {
      viewer.draw(view);
    } catch {
      showPoster();
    }
  }
  function animate(t) {
    frame = null;
    if (!visible()) return;
    const dt = clamp((t - lastTime) / 1000, 0, .1);
    lastTime = t;
    if (spinning) view.yaw += dt * .55;
    if (playing()) view.time += dt * Number(speed.value);
    if (view.blend && !paused) {
      transition = Math.min(1, transition + dt / .22);
      view.blend.weight = transition * transition * (3 - 2 * transition);
      if (transition === 1) delete view.blend;
    }
    draw();
    if (drawn && animating()) frame = requestAnimationFrame(animate);
  }
  function updateLoop() {
    cancelAnimationFrame(frame);
    frame = null;
    if (visible()) {
      draw();
      if (drawn && animating()) {
        lastTime = performance.now();
        frame = requestAnimationFrame(animate);
      }
    }
  }
  function updatePlayback() {
    choices.forEach(btn => {
      btn.disabled = !drawn || !rigged;
      btn.setAttribute('aria-pressed', String(btn.dataset.motion === view.motion));
    });
    pause.disabled = speed.disabled = !drawn || !rigged || view.motion === 'pose';
    const label = paused ? '继续' : '暂停';
    pause.title = label + '动作';
    pause.setAttribute('aria-label', pause.title);
    pause.querySelector('span').textContent = label;
    pause.querySelector('path').setAttribute('d', paused ? paths.play : paths.pause);
    updateLoop();
  }
  for (const btn of choices) btn.onclick = () => {
    const next = btn.dataset.motion;
    if (view.motion !== next) {
      view.blend = {motion:view.motion, time:view.time, weight:0};
      transition = 0;
      view.motion = next;
      view.time = 0;
    }
    paused = false;
    updatePlayback();
  };
  function setSpin(active) {
    spinning = active;
    spin.setAttribute('aria-pressed', String(active));
    spin.title = active ? '暂停旋转' : '自动旋转';
    spin.querySelector('span').textContent = spin.title;
    spin.querySelector('path').setAttribute('d', active ? paths.stop : paths.rotate);
    updateLoop();
  }
  function frameSubject(close) {
    Object.assign(view, { yaw:0, pitch:0, zoom:1, close });
    portrait.setAttribute('aria-pressed',String(close));
    portrait.querySelector('span').textContent = close ? '返回全身' : '面部特写';
    host.classList.toggle('close-up',close);
    setSpin(false);
  }
  function reset() { frameSubject(false); }
  function adjust(dx, dy, factor = 1) {
    view.yaw += dx;
    view.pitch = clamp(view.pitch + dy, -1.18, 1.18);
    view.zoom = clamp(view.zoom * factor, .6, 2.6);
    draw();
  }
  const actions = {
    portrait: () => frameSubject(!view.close),
    pause: () => { paused = !paused; updatePlayback(); },
    rotate: () => setSpin(!spinning),
    minus: () => adjust(0,0,1/1.15), plus: () => adjust(0,0,1.15), reset,
  };
  for (const btn of buttons) btn.onclick = actions[btn.dataset.act];
  new ResizeObserver(draw).observe(canvas);
  new IntersectionObserver(entries => {
    onScreen = entries.at(-1).isIntersecting;
    updateLoop();
  }).observe(canvas);
  document.addEventListener('visibilitychange', updateLoop);
  panel?.addEventListener('toggle', () => {
    if (panel.open) updateLoop();
    else setSpin(false);
  });

  canvas.onpointerdown = e => {
    setSpin(false);
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, e);
  };
  const distance = ([a,b]) => Math.hypot(a.clientX-b.clientX, a.clientY-b.clientY);
  canvas.onpointermove = e => {
    const last = pointers.get(e.pointerId);
    if (!last) return;
    const before = [...pointers.values()];
    pointers.set(e.pointerId, e);
    if (pointers.size === 2) adjust(0,0,distance([...pointers.values()])/Math.max(1,distance(before)));
    if (pointers.size === 1) adjust((e.clientX-last.clientX)*.011, (e.clientY-last.clientY)*.008);
  };
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = e => pointers.delete(e.pointerId);
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    adjust(0,0,Math.exp(-e.deltaY*.0014));
  }, {passive:false});
  canvas.onkeydown = e => {
    const keys = { ArrowLeft:[-.2,0], ArrowRight:[.2,0], ArrowUp:[0,.12], ArrowDown:[0,-.12],
      '+':[0,0,1.15], '=':[0,0,1.15], '-':[0,0,1/1.15] };
    if (Object.hasOwn(keys,e.key)) adjust(...keys[e.key]);
    else if (e.key === 'Home') reset();
    else return;
    e.preventDefault();
  };

  function showInteractive(active) {
    drawn = active;
    host.classList.toggle('ready',active);
    buttons.forEach(b => b.disabled = !active);
    portrait.hidden = !active || !rigged;
    message.hidden = active;
    if (!active) setSpin(false);
    updatePlayback();
  }
  function showPoster() {
    showInteractive(false);
    message.textContent = '当前显示静态渲染图';
  }
  async function load() {
    message.textContent = '正在加载 3D 模型…';
    showInteractive(false);
    try {
      const { createRenderer } = await import('./renderer.mjs?v=rig1');
      viewer = createRenderer(canvas);
      try {
        await viewer.load(asset(id+'-rig.glb'));
        rigged = true;
        if (single && new URLSearchParams(location.search).get('view') === 'face') frameSubject(true);
      } catch {
        // 杜宇的旧模型尚未校正面部，加载失败时仅展示修复后的全身渲染图。
        if (id === 'duyu') return showPoster();
        // 其他两人的旧版资源仍可旋转和缩放。
        await viewer.load(asset(id+'.glb'));
        rigged = false;
        reset();
        delete view.blend;
        view.motion = 'pose';
      }
      showInteractive(true);
      if (drawn && !rigged) {
        message.textContent = '当前模型仅支持查看原始姿势';
        message.hidden = false;
      }
    } catch {
      showPoster();
    }
  }
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    showPoster();
  });
  canvas.addEventListener('webglcontextrestored', load);
  load();
}

if (single) {
  const query = new URLSearchParams(location.search).get('model');
  const id = Object.hasOwn(characters,query) ? query : 'duyu';
  document.title = characters[id].name + ' · 3D 模型 · 星际宝探';
  document.querySelector('#back').href = '../#' + id;
  const host = document.querySelector('.display');
  host.dataset.model = id;
  mount(host);
} else {
  // 每个折叠区拥有自己的相机和资源，首次展开前只请求头像。
  const figures = document.querySelectorAll('.figures .figure');
  for (const panel of figures) {
    const host = panel.querySelector('.display');
    panel.addEventListener('toggle', () => {
      if (panel.open && !host.childElementCount) mount(host);
    });
  }
  function openTarget() {
    const target = [...figures].find(panel => location.hash === '#' + panel.id);
    if (target) {
      target.open = true;
      requestAnimationFrame(() => target.scrollIntoView({block:'start'}));
    }
  }
  window.addEventListener('hashchange', openTarget);
  openTarget();
}
