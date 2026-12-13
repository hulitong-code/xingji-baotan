// 坐标是可站立的入口。进入时朝向地标，在街道上保留回转空间。
export const places = [
  {id:'market',name:'中央市场',x:-3.98,z:8.08,yaw:0,type:'市集'},
  {id:'harbor',name:'飞船港口',x:0,z:-27,yaw:0,type:'星港'},
  {id:'bar',name:'旧酒吧',x:-39,z:14.5,yaw:Math.PI,type:'西街'},
  {id:'safe',name:'大魁安全屋',x:-39,z:-12.8,yaw:0,type:'西街'},
  {id:'shop',name:'旧物回收店',x:39,z:14.5,yaw:Math.PI,type:'东街'},
  {id:'ruins',name:'废旧居民楼',x:39,z:-12.8,yaw:0,type:'东街'}
];

export function district({x,z}) {
  if(z<-22&&Math.abs(x)<25||z<-63)return places[1];
  if(Math.abs(x)<23)return places[0];
  return places[(x<0?2:4)+(z<0?1:0)];
}
