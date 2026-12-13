import { copyFile, mkdir } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const destination = new URL('dist/', root);
await mkdir(destination, { recursive: true });
await copyFile(new URL('game-site/index.html', root), new URL('index.html', destination));
const map = '云岬星-原创地图.png';
await copyFile(new URL(map, root), new URL(map, destination));
