// 市场星开场主线交互预览。情节依据用户提供的原书第一章与任务方案。
// 点击地图地点推动情节；本预览尚未实现移动、战斗、潜行或飞船驾驶。
const locations = [
  { id: 'harbor', name: '飞船港口', x: 47.2, y: 24.0, description: '外来飞船停靠的港口，应龙号在这里降落。' },
  { id: 'bar', name: '旧酒吧', x: 16.2, y: 75.0, description: '暗巷尽头的旧酒吧，大魁在这里打听情报、遇见阿叉。' },
  { id: 'market', name: '中央市场', x: 50.5, y: 53.0, description: '人潮涌动的交易中心，周围有检查点和商铺。' },
  { id: 'building', name: '废旧居民楼', x: 85.0, y: 37.0, description: '旧物回收店对面的废弃居民楼，可以观察店铺及保镖。' },
  { id: 'shop', name: '旧物回收店', x: 79.5, y: 75.0, description: '鼠老板经营的小店，门面后有一座庭院。' },
  { id: 'safehouse', name: '大魁安全屋', x: 16.0, y: 32.0, description: '大魁躲避追捕的藏身之处。' },
];
const place = (id) => locations.find((location) => location.id === id);
const objectives = {
  bar: '以大魁的视角，前往旧酒吧打听消息。',
  checkpoint: '前往中央市场，经过检查点。',
  arrival: '次日到飞船港口，寻找离开市场星的机会。',
  materials: '操控小貘到中央市场寻找制作材料。',
  observe: '前往废旧居民楼，观察旧物回收店。',
  swap: '前往旧物回收店，配合大魁的调包计划。',
  return_ship: '返回飞船港口，与大魁会合。',
  safehouse: '前往大魁的安全屋，查看联结器。',
  escape: '从密道脱身后，赶回飞船港口。',
  complete: '应龙号已离开市场星。',
};
const nextLocation = {bar:'bar', checkpoint:'market', arrival:'harbor', materials:'market', observe:'building', swap:'shop', return_ship:'harbor', safehouse:'safehouse', escape:'harbor'};
const notes = {
  bar: { id:'bar', title:'旧酒吧里的零件', description:'大魁在酒吧见到阿叉推销黑色零件；他没有买下。' },
  checkpoint: { id:'checkpoint', title:'检查点与安全屋', description:'大魁易容后仍被气味指纹识破，逃进安全屋。' },
  arrival: { id:'arrival', title:'应龙号抵达', description:'大魁接近杜宇和小貘，得知他们在寻找失窃的虫洞联结器。' },
  materials: { id:'materials', title:'调包准备', description:'小貘购买材料，杜宇留下看着大魁制作赝品。' },
  observe: { id:'observe', title:'回收店的布防', description:'三人在旧物回收店对面观察，大魁准备伪装买家验货。' },
  swap: { id:'swap', title:'旧物店调包', description:'外面的动静引开注意，大魁完成调包，杜宇和小貘先回船。' },
  return_ship: { id:'return_ship', title:'大魁的说法', description:'大魁称联结器落在安全屋，杜宇和小貘前往寻找。' },
  safehouse: { id:'safehouse', title:'骗局被识破', description:'大魁制作了两件赝品，真货仍在他身上；杜宇早已锁定应龙号。' },
  escape: { id:'escape', title:'离开市场星', description:'小貘装回真正的联结器，杜宇驾驶应龙号逃离。' },
};
const prompts = {
  swap: {
    text:'大魁伪装成买家进入旧物回收店。杜宇和小貘留在对面的废旧居民楼观察。大魁验货时，什么时候制造动静？',
    options:[{id:'swap_now',label:'刚进店时立刻制造动静'},{id:'swap_signal',label:'等大魁发出信号后制造动静'},{id:'swap_rush',label:'带武器冲进店里'}],
    answer:'swap_signal',
    retry:'店内戒备森严，也不能带武器进入。请等大魁发出信号，再制造动静。',
    outcome:'大魁验货时发出信号，杜宇和小貘制造爆炸声分散注意。大魁趁机调换联结器；两人先行返回应龙号，大魁独自撤离。',
    next:'return_ship',
  },
  safehouse: {
    text:'安全屋里的联结器看起来可疑，屋外也有埋伏。杜宇通过监控看到大魁在船上拿着真联结器：原来他做了两件赝品，并通知阿叉到安全屋设伏。应龙号已被锁定。杜宇答应带他离开，换取密道位置。接下来从哪里离开？',
    options:[{id:'house_front',label:'从被包围的正门冲出去'},{id:'house_closet',label:'推开衣柜，寻找墙后的密道'},{id:'house_wait',label:'留在原地等待追兵'}],
    answer:'house_closet',
    retry:'外面有埋伏；大魁已说出安全屋另一个出口的位置。',
    outcome:'小貘推开衣柜，发现通往外面的密道。两人从密道脱身，赶回应龙号。',
    next:'escape',
  },
  escape: {
    text:'大魁误以为喝下杜宇交给他的试管里的液体能通过身份识别，尝试开船时却被拘束；船载 AI 醒来。杜宇和小貘回船后，阿叉赶到并攻击飞船。小貘用机甲挡下攻击，大魁意外脱困。现在怎样离开？',
    options:[{id:'ship_install',label:'让小貘装回真联结器，杜宇驾驶飞船离开'},{id:'ship_deal',label:'把大魁交给阿叉作为交换'},{id:'ship_wait',label:'留在港口等追兵离开'}],
    answer:'ship_install',
    retry:'追兵已经到达，必须取回真联结器并启动应龙号。',
    outcome:'小貘安装真正的虫洞联结器，大魁再次被约束，杜宇驾驶应龙号起飞并离开市场星。大魁暂时留在船上做杂务，杜宇对他的去留仍有保留。',
    next:'complete',
  },
};
function initialState() {
  return { version:2, step:'bar', visited:[], evidence:[], active:null, complete:false, objective:objectives.bar };
}
function show(state, id, text, options = []) {
  return { ...state, active:{ locationId:id, title:place(id).name, text, options } };
}
function visit(state, id) {
  return state.visited.includes(id) ? state : { ...state, visited:[...state.visited,id] };
}
function advance(state, id, next, text) {
  const entry = notes[state.step];
  const visited = visit(state, id);
  const evidence = entry && !state.evidence.some((item)=>item.id===entry.id) ? [...state.evidence,{...entry}] : state.evidence;
  return show({ ...visited, evidence, step:next, complete:next==='complete', objective:objectives[next] }, id, text);
}
function interact(state, id) {
  const location = place(id);
  if (!location) return state;
  const current = visit(state,id);
  if (state.complete) return show(current,id,`${location.description}\n\n应龙号已离开市场星；这是一张剧情预览地图。`);
  if (nextLocation[state.step] !== id) return show(current,id,`${location.description}\n\n${state.objective}`);
  switch (state.step) {
    case 'bar':
      return advance(current,id,'checkpoint','大魁走进旧酒吧打听情报。小偷阿叉向他推销一件黑色零件，大魁认出是宝贝，但不愿和阿叉扯上关系。');
    case 'checkpoint':
      return advance(current,id,'arrival','大魁前往中央市场时被警察拦下。他易容骗过面部识别，却被气味指纹识破，趁机逃走并躲进安全屋。第二天，他前往港口寻找飞船。');
    case 'arrival':
      return advance(current,id,'materials','应龙号降落。大魁认出这艘飞船，上前接近杜宇和小貘。两人寻找的虫洞联结器是在冥王星找到、随后在补给站被偷的；大魁认出了阿叉展示过的黑色零件，提出帮助，并要求他们带他离开市场星。');
    case 'materials':
      return advance(current,id,'observe','大魁提出制作赝品、以假换真的计划。小貘在中央市场购买材料，杜宇留下来看着大魁；当晚，大魁制作出以假乱真的联结器。');
    case 'observe':
      return advance(current,id,'swap','次日，三人在旧物回收店对面的废旧居民楼观察。大魁准备伪装成买家进入店铺，杜宇和小貘在外配合。店内不能带武器。');
    case 'swap': case 'safehouse': case 'escape': {
      const prompt=prompts[state.step];
      return show(current,id,prompt.text,prompt.options);
    }
    case 'return_ship':
      return advance(current,id,'safehouse','大魁回到应龙号，声称联结器落在安全屋，请杜宇和小貘去取，自己留在船上。临行前，杜宇交给他一支试管，请他保管。');
    default: return current;
  }
}
function choose(state, optionId) {
  if (!state.active?.options?.some((option)=>option.id===optionId)) return state;
  const prompt=prompts[state.step];
  if (!prompt) return state;
  if (optionId !== prompt.answer) return show(state,state.active.locationId,`${prompt.retry}\n\n${prompt.text}`,prompt.options);
  return advance(state,state.active.locationId,prompt.next,prompt.outcome);
}
export { initialState, interact, choose };
export default {
  id:'market-star', siteLabel:'市场星', kicker:'开放世界 · 主线预览', title:'初次见面·别欺负小朋友！',
  introTitle:'旧酒吧的情报', intro:'市场星的街巷人来人往。大魁正在寻找离开的机会；选择旧酒吧开始，也可以先浏览地图上的其他地点。',
  map:{src:'../市场星开放世界地图-初版.png',alt:'市场星概念地图，标有飞船港口、中央市场、旧酒吧、安全屋、旧物回收店及废旧居民楼。',width:1672,height:941},
  // 使用新的版本键，不读取或覆盖旧原型的存档。
  storageKey:'xingji-baotan.market-star.story.v2', hidePinLabels:true, locations, initialState, interact, choose,
};
