// 历史模块占位；原有独立剧情已移除，当前不注册为可玩内容。
const initialState = () => ({ visited: [], evidence: [], active: null, complete: false, objective: '' });
const preserveState = (state) => state;
export default {
  id: 'legacy-placeholder',
  siteLabel: '尚未启用',
  kicker: '',
  title: '尚未启用',
  introTitle: '尚未启用',
  intro: '后续内容尚未设置。',
  map: { src: '', alt: '', width: 1, height: 1 },
  storageKey: 'xingji-baotan.legacy-placeholder',
  locations: [],
  initialState,
  interact: preserveState,
  choose: preserveState,
};
