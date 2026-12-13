// 与行走模块共享人物碰撞半径及人物中心点的可达范围，使用场景坐标。
export const minX = -154, maxX = 154, minZ = -154, maxZ = 146;
// 城市按 1.25 米每单位标定，角色、步速、碰撞和导航距离共用同一个换算值。
export const meters = 1.25, radius = .34 / meters;
const margin = radius + .065;
const step = .5;
const cols = (maxX-minX)/step+1, rows = (maxZ-minZ)/step+1;
const size = cols*rows;
const point = i => ({x:minX+i%cols*step,z:minZ+Math.floor(i/cols)*step});
const inside = p => p.x>=minX && p.x<=maxX && p.z>=minZ && p.z<=maxZ;
const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);

// 圆柱等价于有半径的零尺寸矩形。矩形拐角保留圆弧，与人物滑墙时一致。
function gap(x,z,b) {
  return Math.hypot(Math.max(0,Math.abs(x-b.x)-b.w),Math.max(0,Math.abs(z-b.z)-b.d))-b.r;
}

function corner(x,z,dx,dz,len2,limit) {
  const projection = x*dx+z*dz;
  if (projection <= 0 || projection >= len2) return false;
  return (x*dz-z*dx)**2 < limit*limit*len2;
}

// 端点已确认不在障碍内。判断线段是否穿过矩形，或与任一角点距离过近。
function crosses(a,c,b,pad) {
  const dx=c.x-a.x, dz=c.z-a.z, len2=dx*dx+dz*dz;
  const x=b.x-a.x, z=b.z-a.z, r=pad+b.r;
  if (!len2) return false;
  if (b.r) return corner(x,z,dx,dz,len2,r);
  const w=b.w, d=b.d;
  if (Math.abs(2*x-dx)<=2*w+Math.abs(dx) && Math.abs(2*z-dz)<=2*d+Math.abs(dz) &&
      Math.abs(x*dz-z*dx)<=w*Math.abs(dz)+d*Math.abs(dx)) return true;
  return corner(x-w,z-d,dx,dz,len2,r) || corner(x+w,z-d,dx,dz,len2,r) ||
         corner(x-w,z+d,dx,dz,len2,r) || corner(x+w,z+d,dx,dz,len2,r);
}

// 前四个方向与后四个方向互为反向，格点之间的每条边只需检查一次。
const offsets = [1,cols,cols+1,cols-1,-1,-cols,-cols-1,-cols+1];
const blocked = 255;
function buildGrid(boxes) {
  const walls = new Uint8Array(size);
  for (const b of boxes) {
    const pad = margin+b.r+step;
    const left=Math.max(0,Math.ceil((b.x-b.w-pad-minX)/step));
    const right=Math.min(cols-1,Math.floor((b.x+b.w+pad-minX)/step));
    const top=Math.max(0,Math.ceil((b.z-b.d-pad-minZ)/step));
    const bottom=Math.min(rows-1,Math.floor((b.z+b.d+pad-minZ)/step));
    for (let row=top;row<=bottom;row++) {
      for (let col=left;col<=right;col++) {
        const i=row*cols+col;
        if (walls[i]===blocked) continue;
        const a=point(i);
        if (gap(a.x,a.z,b)<margin) {
          walls[i]=blocked;
          continue;
        }
        for (let k=0;k<4;k++) {
          if ((col===0 && k===3) || (col===cols-1 && (k===0||k===2))) continue;
          const j=i+offsets[k];
          if (j>=size || walls[j]===blocked || !crosses(a,point(j),b,margin)) continue;
          walls[i]|=1<<k;
          walls[j]|=1<<(k+4);
        }
      }
    }
  }
  // 封住边界上的外向边，防止一行结尾与下一行开头错误相连。
  for (let i=0;i<size;i+=cols) {
    walls[i]|=0b01011000;
    walls[i+cols-1]|=0b10000101;
  }
  for (let i=0;i<cols;i++) {
    walls[i]|=0b11100000;
    walls[size-cols+i]|=0b00001110;
  }
  return walls;
}

export function createRouter(obstacles) {
  const boxes = obstacles.map(b => ({x:b.x,z:b.z,w:b.r==null?b.w/2:0,d:b.r==null?b.d/2:0,r:b.r??0}));
  const walls = buildGrid(boxes);
  const costs = new Float64Array(size);
  const parent = new Int32Array(size);
  const closed = new Uint8Array(size);
  const heap = [];

  function visible(a,c) {
    const left=Math.min(a.x,c.x)-margin, right=Math.max(a.x,c.x)+margin;
    const top=Math.min(a.z,c.z)-margin, bottom=Math.max(a.z,c.z)+margin;
    for (const b of boxes) {
      if (b.x+b.w+b.r<left || b.x-b.w-b.r>right || b.z+b.d+b.r<top || b.z-b.d-b.r>bottom) continue;
      // 起点可能刚好贴墙。仅对与端点接触的障碍放宽余量，不允许切入墙体。
      const pad = Math.min(margin,gap(a.x,a.z,b),gap(c.x,c.z,b));
      if (pad<radius-1e-6 || crosses(a,c,b,pad-1e-8)) return false;
    }
    return true;
  }

  function nearest(p) {
    const col=Math.round((p.x-minX)/step), row=Math.round((p.z-minZ)/step);
    let chosen=-1, best=Infinity;
    for (let z=Math.max(0,row-3);z<=Math.min(rows-1,row+3);z++) {
      for (let x=Math.max(0,col-3);x<=Math.min(cols-1,col+3);x++) {
        const i=z*cols+x;
        if (walls[i]===blocked) continue;
        const cell=point(i), dist=distance(p,cell);
        if (dist<best && visible(p,cell)) { best=dist; chosen=i; }
      }
    }
    return chosen;
  }

  // A* 的最小堆。代价相同时优先取离目标近的格点。
  function push(i,g,goal) {
    const dx=Math.abs(i%cols-goal%cols), dz=Math.abs(Math.floor(i/cols)-Math.floor(goal/cols));
    const h=Math.max(dx,dz)+(Math.SQRT2-1)*Math.min(dx,dz);
    const item={i,f:g+h*1.000001};
    let n=heap.length;
    while (n>0) {
      const p=(n-1)>>1;
      if (heap[p].f<=item.f) break;
      heap[n]=heap[p];
      n=p;
    }
    heap[n]=item;
  }
  function pop() {
    const i=heap[0].i, last=heap.pop();
    if (heap.length) {
      let n=0;
      while (2*n+1<heap.length) {
        let next=2*n+1;
        if (next+1<heap.length && heap[next+1].f<heap[next].f) next++;
        if (last.f<=heap[next].f) break;
        heap[n]=heap[next];
        n=next;
      }
      heap[n]=last;
    }
    return i;
  }

  function simplify(start,goal,end) {
    const path=[end];
    for (let i=goal;i!==-1;i=parent[i]) path.push(point(i));
    path.reverse();
    const result=[start];
    let anchor=start;
    for (let i=1;i<path.length;i++) {
      if (visible(anchor,path[i])) continue;
      anchor=path[i-1];
      if (distance(result.at(-1),anchor)>1e-7) result.push(anchor);
    }
    if (distance(result.at(-1),end)>1e-7) result.push(end);
    return result;
  }

  return function route(from,to) {
    const start={x:from.x,z:from.z}, end={x:to.x,z:to.z};
    if (!inside(start) || !inside(end)) return [];
    if (visible(start,end)) return [start,end];
    const first=nearest(start), goal=nearest(end);
    if (first<0 || goal<0) return [];
    heap.length=0;
    costs.fill(Infinity);
    closed.fill(0);
    costs[first]=0;
    parent[first]=-1;
    push(first,0,goal);
    while (heap.length) {
      const i=pop();
      if (closed[i]) continue;
      if (i===goal) return simplify(start,goal,end);
      closed[i]=1;
      for (let k=0;k<8;k++) {
        if (walls[i] & (1<<k)) continue;
        const j=i+offsets[k];
        if (closed[j] || walls[j]===blocked) continue;
        const g=costs[i]+((k&2)?Math.SQRT2:1);
        if (g>=costs[j]) continue;
        costs[j]=g;
        parent[j]=i;
        push(j,g,goal);
      }
    }
    return [];
  };
}
