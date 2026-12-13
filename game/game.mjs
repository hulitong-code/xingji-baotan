import { choose, initialState, interact, locations } from './mission.mjs';

const storageKey = 'xingji-baotan.yunji.v1';
const map = document.querySelector('#map');
const locationList = document.querySelector('#locations');
const objective = document.querySelector('#objective');
const encounterTitle = document.querySelector('#encounter-title');
const encounterText = document.querySelector('#encounter-text');
const choices = document.querySelector('#choices');
const log = document.querySelector('#evidence-list');
const count = document.querySelector('#evidence-count');
const emptyLog = document.querySelector('#empty-log');
const restart = document.querySelector('#restart');
const restartDialog = document.querySelector('#restart-dialog');
const encounterLabel = document.querySelector('#encounter-label');
const introduction = encounterText.textContent;

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (Array.isArray(saved?.visited) && Array.isArray(saved.evidence) && typeof saved.objective === 'string') {
      return saved;
    }
  } catch {
    // 仍可在不提供本地存储的浏览器里游玩。
  }
  return initialState();
}

let state = loadState();

function createButton(text, className) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = text;
  button.className = className;
  return button;
}

function activate(nextState) {
  state = nextState;
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    // 当前标签页依然保持调查进度。
  }
  render();
  encounterTitle.focus();
}

const controls = new Map();
for (const [index, location] of locations.entries()) {
  const pin = createButton(String(index + 1), 'pin');
  pin.style.setProperty('--x', `${location.x}%`);
  pin.style.setProperty('--y', `${location.y}%`);
  pin.setAttribute('aria-label', location.name);
  pin.title = location.description;
  const label = document.createElement('span');
  label.textContent = location.name;
  pin.append(label);
  const link = createButton(location.name, 'location-button');
  for (const button of [pin, link]) {
    button.setAttribute('aria-controls', 'encounter-title encounter-text choices');
    button.addEventListener('click', () => activate(interact(state, location.id)));
  }
  map.append(pin);
  locationList.append(link);
  controls.set(location.id, [pin, link]);
}

function render() {
  objective.textContent = state.objective;
  encounterLabel.textContent = state.complete ? '首段调查完成' : '调查通讯';
  encounterTitle.textContent = state.active?.title ?? '抵达云岬星';
  encounterText.textContent = state.active?.text ?? introduction;
  choices.replaceChildren();
  for (const option of state.active?.options ?? []) {
    const button = createButton(option.label, 'answer');
    button.addEventListener('click', () => activate(choose(state, option.id)));
    choices.append(button);
  }

  for (const [id, buttons] of controls) {
    for (const button of buttons) {
      button.setAttribute('aria-pressed', String(state.active?.locationId === id));
      button.dataset.visited = String(state.visited.includes(id));
    }
  }

  log.replaceChildren();
  for (const item of state.evidence) {
    const entry = document.createElement('li');
    const title = document.createElement('strong');
    const description = document.createElement('p');
    title.textContent = item.title;
    description.textContent = item.description;
    entry.append(title, description);
    log.append(entry);
  }
  count.textContent = `${state.evidence.length} 条`;
  emptyLog.hidden = state.evidence.length > 0;
}

restart.addEventListener('click', () => {
  restartDialog.returnValue = '';
  restartDialog.showModal();
});
restartDialog.addEventListener('close', () => {
  if (restartDialog.returnValue === 'restart') activate(initialState());
});
render();
