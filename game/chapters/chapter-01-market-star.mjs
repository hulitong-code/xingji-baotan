// 第一章 · 市场星
// 剧情依据《星际宝探》第一章《初次见面·别欺负小朋友！》：
// 大魁在旧酒吧得知阿叉的行事方式 → 中央市场确认销赃点 → 废旧居民楼观察布防
// → 旧物回收店调包 → 大魁安全屋取回联结器并从密道脱身 → 飞船港口撤离市场星。

const locations = [
  {
    id: 'harbor',
    name: '飞船港口',
    x: 47.2,
    y: 24.0,
    description: '应龙号降落的货运码头，也是离开市场星的唯一通道。',
  },
  {
    id: 'bar',
    name: '旧酒吧',
    x: 16.2,
    y: 75.0,
    description: '暗巷尽头的旧酒吧，大魁在这里打听情报、遇见阿叉。',
  },
  {
    id: 'market',
    name: '中央市场',
    x: 50.5,
    y: 53.0,
    description: '市场星最热闹的交易中心，三教九流在此汇集。',
  },
  {
    id: 'building',
    name: '废旧居民楼',
    x: 85.0,
    y: 37.0,
    description: '旧物回收店对面的废弃居民楼，是观察布防的绝佳位置。',
  },
  {
    id: 'shop',
    name: '旧物回收店',
    x: 79.5,
    y: 75.0,
    description: '鼠老板经营的小店，收赃、销赃，通吃黑白两道。',
  },
  {
    id: 'safehouse',
    name: '大魁安全屋',
    x: 16.0,
    y: 32.0,
    description: '大魁躲避追捕的藏身之处，衣柜后藏着一条密道。',
  },
];

const evidence = {
  dakui: {
    id: 'dakui',
    title: '自称导游的大魁',
    description: '大魁声称熟悉市场星的所有门路，愿意带路。他提到偷走虫洞联结器的人叫“阿叉”。',
  },
  'axcha-habit': {
    id: 'axcha-habit',
    title: '阿叉的销赃习惯',
    description: '阿叉会在第一天亲自兜售赃物；卖不掉就寄售给专门收赃、抽取高额提成的店铺。',
  },
  fence: {
    id: 'fence',
    title: '销赃点：旧物回收店',
    description: '鼠老板的旧物回收店收取高额提成，为赃物介绍买主；阿叉很可能把虫洞联结器寄售在那里。',
  },
  plan: {
    id: 'plan',
    title: '调包计划',
    description: '大魁伪造一件虫洞联结器，假扮买家进店验货调包；杜宇和小貘在店外制造爆炸引开保镖。',
  },
  swap: {
    id: 'swap',
    title: '调包成功',
    description: '爆炸声引开了保镖，大魁用赝品换走了虫洞联结器；为防鼠老板察觉，他把联结器先藏进了自己的安全屋。',
  },
  ambush: {
    id: 'ambush',
    title: '密道脱身',
    description: '安全屋被团团围住，你们推开衣柜、钻进墙后的密道，带着虫洞联结器逃出包围圈。',
  },
  escape: {
    id: 'escape',
    title: '脱离市场星',
    description: '应龙号带着虫洞联结器跃迁离开市场星，大魁被留在船上“打杂”。第一章完。',
  },
};

const puzzles = {
  market: {
    options: [
      { id: 'warehouse', label: '港口边的黑市仓库' },
      { id: 'recycle', label: '巷子尽头、招牌写着“旧物回收”的小店' },
      { id: 'auction', label: '中央市场的连锁商店' },
    ],
    answer: 'recycle',
    retry: '这处地方不合阿叉的路子——他要的店能抽高额提成，而且不问来路。再想想。',
  },
  building: {
    options: [
      { id: 'rush', label: '趁夜潜进去，直接把联结器抢回来。' },
      { id: 'fake', label: '由大魁伪造赝品，假扮买家进店调包。' },
      { id: 'guard', label: '混进保镖队伍，摸清路线再动手。' },
    ],
    answer: 'fake',
    retry: '硬闯和混入都不现实——店里的保镖太多了。别忘了大魁的老本行：他做过魔术师，最擅长做以假乱真的道具。',
  },
  shop: {
    options: [
      { id: 'now', label: '立刻引爆炸药，制造混乱。' },
      { id: 'signal', label: '等大魁在店里发出信号后再引爆炸药。' },
      { id: 'inside', label: '冲进店里，和大魁一起动手。' },
    ],
    answer: 'signal',
    retry: '时机太早了。保镖还没被引开，现在冲进去只会打草惊蛇——等大魁在店里发出信号。',
  },
  safehouse: {
    options: [
      { id: 'front', label: '从正门直接冲出去。' },
      { id: 'closet', label: '推开衣柜，寻找墙后的密道。' },
      { id: 'cellar', label: '躲进地下室，等他们离开。' },
    ],
    answer: 'closet',
    retry: '正门已经被人堵死，地下室也不安全。大魁说过，安全屋还有另一个出口——把衣柜往左边推。',
  },
};

const harborFinal = {
  options: [
    { id: 'jump', label: '装回虫洞联结器，立刻启动虫洞跃迁。' },
    { id: 'deal', label: '把大魁交给阿叉，换一条生路。' },
    { id: 'fight', label: '让应龙号开火，硬碰硬。' },
  ],
  retry: '阿叉的火力压得舱门抬不起来，应龙号必须先离开近地轨道才能跃迁——联结器必须马上装回去。',
  text: '回到港口时，应龙号的舱门半开着。大魁正被拘束带吊在驾驶舱半空，老怪的声音回荡在舱内：“一个大骗子？！”\n\n就在这时，阿叉带着人追到港口，子弹打得舱门火星四溅。“把联结器装回去！”小貘喊道。',
};

const has = (state, id) => state.evidence.some((entry) => entry.id === id);
const place = (id) => locations.find((location) => location.id === id);

function getObjective(state) {
  if (state.complete) return '本章完成：应龙号已经脱离市场星，向下一站进发。';
  if (has(state, 'ambush')) return '赶回飞船港口，准备撤离市场星。';
  if (has(state, 'swap')) return '大魁说联结器先藏进了安全屋——去取回来，小心有埋伏。';
  if (has(state, 'plan')) return '按计划前往旧物回收店，夺回落入鼠老板手中的虫洞联结器。';
  if (has(state, 'fence')) return '到旧物回收店对面的废旧居民楼，观察店里的布防。';
  if (has(state, 'axcha-habit')) return '去中央市场，摸清阿叉会把赃物寄存在哪家店。';
  if (has(state, 'dakui')) return '跟着大魁去旧酒吧，打听阿叉的消息。';
  return '应龙号已经降落在市场星。到飞船港口看看发生了什么。';
}

function addEvidence(state, key) {
  if (!evidence[key] || has(state, key)) return state;
  return { ...state, evidence: [...state.evidence, { ...evidence[key] }] };
}

function show(state, id, text, options = []) {
  return { ...state, active: { locationId: id, title: place(id).name, text, options } };
}

function enter(state, id) {
  return state.visited.includes(id) ? state : { ...state, visited: [...state.visited, id] };
}

function collect(state, key, locationId, text) {
  const next = addEvidence(enter(state, locationId), key);
  return show({ ...next, objective: getObjective(next) }, locationId, text ?? evidence[key].description);
}

const harborIntro = {
  options: [
    { id: 'listen', label: '“你先说说，你能帮上什么忙？”' },
    { id: 'cold', label: '“我们不需要导游，请让开。”' },
  ],
  text: '应龙号穿过小行星带，降落在市场星的货运码头。可刚出舱门，杜宇就发现装载虫洞联结器的工具箱被撬开了。\n\n就在两人手足无措时，一个戴兜帽的男人快步迎了上来：“这位小帅哥，请等一下！”',
};

const listenText =
  '“我叫大魁，市场星没有我不知道的角落。”他压低声音，“你们在找一件黑色零件吧？那是阿叉的作风——他得手后一定会先去旧酒吧兜售。再晚些，宝贝就被他寄售出去了。”';

const coldText =
  '“别急着赶我走。”大魁笑了笑，“你们在找的那块黑色零件，我昨天见过。偷它的人叫阿叉，最爱去旧酒吧兜售刚到手的货。去晚了，宝贝可就不在市场星了。”';

const barText =
  '旧酒吧藏在暗巷尽头。大魁在角落里坐下，把兜帽压低：“阿叉昨天把一块黑色零件拍在我桌上想卖给我，我没接。那家伙的规矩是——第一天自己兜售，卖不掉就寄售给能抽高额提成的店，然后自己消失。”';

const marketText =
  '中央市场人声鼎沸，空气里混着香料和机油的味道。大魁挤过人群，回头问你：“阿叉的货，最后会流进下面哪一家？”\n\n（提示：那家店收取高额提成，通吃黑白两道。）';

const marketSolved =
  '大魁点了点头：“巷子尽头的旧物回收店，老板是鼠老板，一只人形老鼠。货到了他手里，就得按他的规矩来。”';

const buildingText =
  '旧物回收店对面，废旧居民楼的窗户蒙着灰。杜宇举起透视镜：小店门面后方竟藏着一个巨大庭院，西装革履的人形鼠保镖在小道上巡逻。\n\n大魁说：“店里警卫森严，带武器进去等于送死。想拿回联结器，只能智取。”';

const buildingSolved =
  '“我可以照原样做一件赝品。”大魁说，“我扮成买家进店验货，趁他们不注意掉包。你们在店外制造点动静，引开保镖。”';

const shopText =
  '旧物回收店的霓虹灯明明灭灭。大魁戴着兜帽走了进去。杜宇和小貘埋伏在对面巷口，手里攥着制造爆炸的装置——什么时候动手？';

const shopSolved =
  '爆炸声在巷口炸开，保镖们一齐扭头。大魁背着双手从容走出店门，朝你们扬了扬下巴——联结器已经换成了赝品。“太扎眼，我先把它藏进安全屋。”他低声说。';

const safehouseText =
  '杜宇和小貘按大魁说的位置赶到安全屋，巷口的脚步声却突然密集起来——被包围了。\n\n通信器里传来大魁急促的声音：“安全屋还有另一个出口。把衣柜往左边推。”';

const safehouseSolved =
  '衣柜后的密道通向隔壁街区。你们带着虫洞联结器钻出窄门，身后的脚步声被密道甩开。现在只剩下最后一件事：回到飞船港口。';

const escapeText =
  '“应龙号”喷射出蓝色烈焰，把阿叉的叫骂甩在身后。虫洞在舷窗外张开，玫瑰色的市场星缩成一颗小小的光点。\n\n杜宇咬了一口蓝苹果，看着被铐在墙边的大魁：“先铐着吧，船上正好缺一个打杂的。”\n\n本章完 —— 下一站，云岬星。';

export function initialState() {
  const base = { visited: [], evidence: [], active: null, complete: false };
  return { ...base, objective: getObjective(base) };
}

export function interact(state, id) {
  switch (id) {
    case 'harbor': {
      if (state.complete) {
        return show(state, 'harbor', '应龙号已经脱离市场星，港口的灯火被甩在身后。');
      }
      if (has(state, 'ambush')) {
        return show(state, 'harbor', harborFinal.text, harborFinal.options);
      }
      if (has(state, 'dakui')) {
        return show(state, 'harbor', '应龙号停在港口，舱门关着。大魁在等你拿主意——先去旧酒吧打听阿叉的消息。');
      }
      return show(enter(state, 'harbor'), 'harbor', harborIntro.text, harborIntro.options);
    }
    case 'bar': {
      if (!has(state, 'dakui')) {
        return show(state, 'bar', '酒吧里龙蛇混杂，但你还不知道该找谁打听。先去飞船港口看看应龙号那边的情况。');
      }
      if (has(state, 'axcha-habit')) return show(state, 'bar', evidence['axcha-habit'].description);
      return collect(enter(state, 'bar'), 'axcha-habit', 'bar', barText);
    }
    case 'market': {
      if (!has(state, 'axcha-habit')) {
        return show(state, 'market', '中央市场人潮汹涌，你还没有明确的目标。大魁也许知道阿叉的规矩——先去旧酒吧。');
      }
      if (has(state, 'fence')) return show(state, 'market', evidence.fence.description);
      return show(enter(state, 'market'), 'market', marketText, puzzles.market.options);
    }
    case 'building': {
      if (!has(state, 'fence')) {
        return show(state, 'building', '还没确定阿叉的销赃地点。先去中央市场打听。');
      }
      if (has(state, 'plan')) return show(state, 'building', evidence.plan.description);
      return show(enter(state, 'building'), 'building', buildingText, puzzles.building.options);
    }
    case 'shop': {
      if (!has(state, 'plan')) {
        return show(state, 'shop', '计划还没定下来。先去废旧居民楼和大魁观察布防。');
      }
      if (has(state, 'swap')) return show(state, 'shop', evidence.swap.description);
      return show(enter(state, 'shop'), 'shop', shopText, puzzles.shop.options);
    }
    case 'safehouse': {
      if (!has(state, 'swap')) {
        return show(state, 'safehouse', '现在还不是去安全屋的时候——大魁仍留在旧物回收店收尾，计划还没结束。');
      }
      if (has(state, 'ambush')) return show(state, 'safehouse', evidence.ambush.description);
      return show(enter(state, 'safehouse'), 'safehouse', safehouseText, puzzles.safehouse.options);
    }
    default:
      return state;
  }
}

export function choose(state, optionId) {
  const active = state.active;
  if (!active || !active.options.some((option) => option.id === optionId)) return state;
  const id = active.locationId;

  if (id === 'harbor') {
    if (!has(state, 'ambush')) {
      if (optionId === 'listen') return collect(state, 'dakui', 'harbor', listenText);
      if (optionId === 'cold') return collect(state, 'dakui', 'harbor', coldText);
      return state;
    }
    if (optionId === 'jump') {
      const next = addEvidence(enter(state, 'harbor'), 'escape');
      const done = { ...next, complete: true };
      return show({ ...done, objective: getObjective(done) }, 'harbor', escapeText);
    }
    return show(state, 'harbor', `${harborFinal.retry}\n\n${harborFinal.text}`, harborFinal.options);
  }

  const puzzle = puzzles[id];
  if (!puzzle) return state;
  if (optionId !== puzzle.answer) {
    return show(state, id, `${puzzle.retry}\n\n${active.text}`, puzzle.options);
  }

  switch (id) {
    case 'market':
      return collect(state, 'fence', id, marketSolved);
    case 'building':
      return collect(state, 'plan', id, buildingSolved);
    case 'shop':
      return collect(state, 'swap', id, shopSolved);
    case 'safehouse':
      return collect(state, 'ambush', id, safehouseSolved);
    default:
      return state;
  }
}

const chapter = {
  id: 'chapter-01',
  navLabel: '第一章 · 市场星',
  siteLabel: '市场星 · 第一章',
  kicker: '第一章 · 应龙号',
  title: '初次见面·别欺负小朋友！',
  introTitle: '抵达市场星',
  intro: '应龙号穿过小行星带，降落在市场星。玫瑰色的天空下，人潮涌动——而装载虫洞联结器的工具箱被撬开了。选择地图上的地点开始调查，或使用地图下方的地点列表。',
  map: {
    src: '../市场星开放世界地图-初版.png',
    alt: '市场星开放世界地图：飞船港口、大魁安全屋、废旧居民楼、中央市场、旧酒吧、旧物回收店六处地点。',
    width: 1672,
    height: 941,
  },
  storageKey: 'xingji-baotan.chapter-01.v1',
  // 初版地图上已印有六处地名标签，图钉不再重复显示文字。
  hidePinLabels: true,
  locations,
  initialState,
  interact,
  choose,
};

export default chapter;
