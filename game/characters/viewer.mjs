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
  rotate:'M20 11a8 8 0 1 1-2.5-5.8L20 8m0-6v6h-6M9 9l5 3-5 3z',
  stop:'M20 11a8 8 0 1 1-2.5-5.8L20 8m0-6v6h-6M10 10v4m4-4v4',
  reset:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6M8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0',
  plus:'M5 12h14M12 5v14', minus:'M5 12h14',
  expand:'M5 19 19 5M6 5h13v13',
};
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
        <img class="poster" alt="${name}全身渲染图" src="${asset(id+'.webp')}">
        <canvas tabindex="0" aria-label="${name} 3D 模型，方向键旋转，加减键缩放，Home 键复位"></canvas>
        <span class="loading" role="status">正在加载 3D 模型…</span>
      </div>
      <div class="toolbar">
        <span class="how">拖动旋转 · 滚轮或双指缩放</span>
        <div class="buttons">
          <button type="button" data-act="rotate" aria-label="自动旋转" title="自动旋转" aria-pressed="false">${icon('rotate')}<span>自动旋转</span></button>
          <button type="button" data-act="minus" aria-label="缩小" title="缩小">${icon('minus')}</button>
          <button type="button" data-act="plus" aria-label="放大" title="放大">${icon('plus')}</button>
          <button type="button" data-act="reset" title="恢复视角" aria-label="恢复视角">${icon('reset')}<span>复位</span></button>
        </div>
      </div>
    </div>`;
  const canvas = host.querySelector('canvas');
  const message = host.querySelector('.loading');
  const spin = host.querySelector('[data-act=rotate]');
  const buttons = host.querySelectorAll('button');
  const pointers = new Map();
  let viewer, frame, lastTime, drawn = false, onScreen = false;
  const view = { yaw: 0, pitch: 0, zoom: 1 };
  function draw() {
    if (drawn && canvas.clientWidth && canvas.clientHeight) viewer.draw(view);
  }
  function animate(t) {
    view.yaw += Math.min(60, t - lastTime) * .00055;
    lastTime = t;
    draw();
    frame = requestAnimationFrame(animate);
  }
  function updateSpin() {
    cancelAnimationFrame(frame);
    if (drawn && onScreen && !document.hidden && spin.getAttribute('aria-pressed') === 'true') {
      lastTime = performance.now();
      frame = requestAnimationFrame(animate);
    }
  }
  function setSpin(active) {
    spin.setAttribute('aria-pressed', String(active));
    spin.title = active ? '暂停旋转' : '自动旋转';
    spin.querySelector('span').textContent = spin.title;
    spin.querySelector('path').setAttribute('d', active ? paths.stop : paths.rotate);
    updateSpin();
  }
  function reset() {
    setSpin(false);
    Object.assign(view, { yaw:0, pitch:0, zoom:1 });
    draw();
  }
  function adjust(dx, dy, factor = 1) {
    view.yaw += dx;
    view.pitch = clamp(view.pitch + dy, -1.18, 1.18);
    view.zoom = clamp(view.zoom * factor, .6, 2.6);
    draw();
  }
  const actions = {
    rotate: () => setSpin(spin.getAttribute('aria-pressed') !== 'true'),
    minus: () => adjust(0,0,1/1.15), plus: () => adjust(0,0,1.15), reset,
  };
  for (const btn of buttons) btn.onclick = actions[btn.dataset.act];
  new ResizeObserver(draw).observe(canvas);
  new IntersectionObserver(entries => {
    onScreen = entries[0].isIntersecting;
    updateSpin();
  }).observe(canvas);
  document.addEventListener('visibilitychange', updateSpin);
  panel?.addEventListener('toggle', () => {
    if (panel.open) draw();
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
    message.hidden = active;
    if (!active) setSpin(false);
  }
  async function load() {
    showInteractive(false);
    try {
      const { createRenderer } = await import('./renderer.mjs');
      viewer = createRenderer(canvas);
      await viewer.load(asset(id+'.glb'));
      showInteractive(true);
      draw();
    } catch {
      showInteractive(false);
      message.textContent = '当前显示静态渲染图';
    }
  }
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    showInteractive(false);
    message.textContent = '当前显示静态渲染图';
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
