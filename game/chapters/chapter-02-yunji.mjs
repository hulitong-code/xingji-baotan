// 云岬星任务 · 原型
// 由 game/mission.mjs 整理而来，用于技术验证与第二章素材保留。
// 玩法：在云岬星地图上调查线索，沿「寻找失联的父亲」主线收集证据。

const locations = [
  { id: 'market', name: '曙光集市', x: 35, y: 32, description: '货摊和码头工人交换着旧航道的消息。', action: '打听观测队' },
  { id: 'workshop', name: '潮汐工坊', x: 17, y: 65, description: '父亲留在工坊的旧记录仪仍可读取。', action: '修复记录仪' },
  { id: 'bay', name: '镜湖湾', x: 68, y: 53, description: '退潮时，湖岸会露出旧观测点的标记。', action: '核对岸边标记' },
  { id: 'observatory', name: '天穹观测台', x: 40, y: 15, description: '观测台的旧航图能把时间与地点对在一起。', action: '查阅旧航图' },
  { id: 'station', name: '云环航站', x: 76, y: 70, description: '航站档案保留了观测船的离港记录。', action: '查询离港档案' },
];

const evidenceByLocation = {
  market: { id: 'market', title: '旧观测队的消息', description: '集市商人记得有人把记录仪送往工坊，也曾在镜湖湾见过观测队。此为口述线索。' },
  workshop: { id: 'workshop', title: '恢复的观测日志', description: '记录仪最后一条有效日志注明，观测队在 18:20 从北岸发出信号。' },
  bay: { id: 'bay', title: '北岸观测标记', description: '北岸石桩刻有旧观测队的识别编号 N-03。这是现场确认的观测点。' },
  observatory: { id: 'observatory', title: '观测艇识别号', description: '旧航图显示 18:20 从 N-03 离开的观测艇编号为 YJ-07。' },
  station: { id: 'station', title: '离港档案', description: 'YJ-07 的申报目的地是北风中继站。档案只记录申报去向，尚待查证。' },
};

const puzzles = {
  workshop: {
    text: '记录仪只剩三段日志。维修贴纸写着「按时间由早到晚读取」。该用哪组次序？',
    retry: '记录仪提示次序不符。再看维修贴纸，先读时间最早的一段。',
    options: [
      { id: 'workshop-reverse', label: '18:20 → 17:55 → 17:40' },
      { id: 'workshop-forward', label: '17:40 → 17:55 → 18:20' },
      { id: 'workshop-mixed', label: '17:55 → 18:20 → 17:40' },
    ],
    answer: 'workshop-forward',
  },
  bay: {
    text: '父亲的笔记画着三道短划，并写着「北岸石桩」。湖边的三处标记中，哪一处应该拍照归档？',
    retry: '这处标记与笔记没有完全吻合。要同时核对方位和刻痕数量。',
    options: [
      { id: 'bay-east-three', label: '东岸石桩，三道短划' },
      { id: 'bay-north-two', label: '北岸石桩，两道短划' },
      { id: 'bay-north-three', label: '北岸石桩，三道短划' },
    ],
    answer: 'bay-north-three',
  },
};

const hasEvidence = (state, id) => state.evidence.some((entry) => entry.id === id);

function getObjective(state) {
  if (state.complete) return '保存离港档案，下一站是北风中继站。';
  if (hasEvidence(state, 'observatory')) return '去云环航站查询 YJ-07 的离港档案。';
  if (hasEvidence(state, 'workshop') && hasEvidence(state, 'bay')) return '去天穹观测台，把观测日志和北岸标记对照旧航图。';
  if (hasEvidence(state, 'workshop')) return '去镜湖湾核对父亲笔记上的观测标记。';
  if (hasEvidence(state, 'bay')) return '去潮汐工坊修复旧记录仪。';
  if (hasEvidence(state, 'market')) return '调查潮汐工坊和镜湖湾，两处可任选顺序。';
  return '前往曙光集市，打听父亲所属观测队的消息。';
}

function initialState() {
  const base = { visited: [], evidence: [], active: null, complete: false };
  return { ...base, objective: getObjective(base) };
}

function show(state, location, text, options = []) {
  return { ...state, active: { locationId: location.id, title: location.name, text, options } };
}

function collect(state, location) {
  const entry = evidenceByLocation[location.id];
  const next = {
    ...state,
    evidence: [...state.evidence, { ...entry }],
    complete: location.id === 'station' || state.complete,
  };
  return show({ ...next, objective: getObjective(next) }, location, entry.description);
}

function interact(state, id) {
  const location = locations.find((place) => place.id === id);
  if (!location) return state;

  const next = state.visited.includes(id) ? state : { ...state, visited: [...state.visited, id] };
  if (hasEvidence(next, id)) return show(next, location, evidenceByLocation[id].description);
  if (id === 'market') return collect(next, location);
  if (!hasEvidence(next, 'market')) return show(next, location, '父亲的笔记没有留下具体的调查对象。先去曙光集市打听观测队。');

  const puzzle = puzzles[id];
  if (puzzle) return show(next, location, puzzle.text, puzzle.options);

  if (id === 'observatory' && (!hasEvidence(next, 'workshop') || !hasEvidence(next, 'bay'))) {
    return show(next, location, '航图检索需要准确时间和观测点编号。请带齐潮汐工坊的日志与镜湖湾的标记。');
  }
  if (id === 'station' && !hasEvidence(next, 'observatory')) {
    return show(next, location, '航站档案按观测艇编号索引。到天穹观测台查明编号后再回来。');
  }
  return collect(next, location);
}

function choose(state, optionId) {
  if (!state.active?.options.some((option) => option.id === optionId)) return state;

  const id = state.active.locationId;
  const puzzle = puzzles[id];
  const location = locations.find((place) => place.id === id);
  if (optionId === puzzle.answer) return collect(state, location);
  return show(state, location, `${puzzle.retry}\n\n${puzzle.text}`, puzzle.options);
}

const chapter = {
  id: 'chapter-02',
  navLabel: '云岬星 · 原型',
  siteLabel: '云岬星 · 原型',
  kicker: '原型 · 技术验证',
  title: '寻找失联的父亲',
  introTitle: '抵达云岬星',
  intro: '杜宇收到一份提到父亲的旧观测记录。选择地图上的地点，或用地图下方的地点列表开始调查。',
  map: {
    src: '../云岬星-原创地图.png',
    alt: '云岬星原版地图，城市沿高原和峡谷铺开，河湾和航站位于东侧。',
    width: 1672,
    height: 941,
  },
  storageKey: 'xingji-baotan.yunji.v1',
  locations,
  initialState,
  interact,
  choose,
};

export default chapter;
