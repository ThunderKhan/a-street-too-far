import { nearestRoad, shortestPath, NODES, PLACE_FACTS, LANDMARKS, type Vec2, type PlaceFacts } from './worldData';
import type { CourierCandidate } from './roleAI';

export type RoleCamera = 'third' | 'first' | 'bird';
export type PlayerRole = 'rider' | 'customer';
export type CourierStage = 'riding' | 'waiting' | 'enroute' | 'nearby' | 'delivered';
export interface RoleView {
  role: PlayerRole; camera: RoleCamera; status: string; clues: string[];
  target: string; distance: number; stage: CourierStage; canHandover: boolean;
  provider: 'local' | 'gemini' | 'groq'; name: string; avatar: string;
}
export const UNIFORMS: Record<string,{jacket:string;helmet:string;bag:string}> = {
  teal:{jacket:'#166e70',helmet:'#20666b',bag:'#dd672e'},
  marigold:{jacket:'#dc882b',helmet:'#c66f29',bag:'#284f55'},
  plum:{jacket:'#784c74',helmet:'#663c64',bag:'#d5a053'},
};
export function gateCandidates(): CourierCandidate[] {
  return ['place_blue_gate_14','place_blue_gate_27'].map(id=>{
    const p=PLACE_FACTS[id];
    return {id,label:p.label,features:[p.gateColor+' gate',p.exteriorColor+' house',p.vehicle,
      p.tankCount+' rooftop tanks',p.floorCount+' floors',...p.clues,p.roadName,...p.nearbyLandmarkIds.map(k=>LANDMARKS[k]?.name).filter(Boolean)]};
  });
}
export function shortGateClues(p: PlaceFacts): string[] {
  return ['There is a blue gate.', 'There is a '+p.vehicle+' outside my gate.',
    p.exteriorColor+' house with '+p.tankCount+' rooftop tanks, on '+p.roadName+'.'];
}
const gap=(a:Vec2,b:Vec2)=>Math.hypot(a.x-b.x,a.z-b.z);
/** Route between projections onto legal road segments, not straight across blocks. */
export function streetRoute(origin:Vec2, target:Vec2, blocked:string[]=[]):Vec2[]|null {
  const a=nearestRoad(origin.x,origin.z), b=nearestRoad(target.x,target.z);
  const ap={x:a.px,z:a.pz},bp={x:b.px,z:b.pz},ban=new Set(blocked);
  const ak=a.road.id+':'+a.segIndex,bk=b.road.id+':'+b.segIndex;
  if(ban.has(ak)||ban.has(bk))return null;
  let best:Vec2[]|null=null, bestCost=Infinity;
  if(ak===bk){best=[ap,bp];bestCost=gap(ap,bp);}
  for(const start of a.road.nodeIds.slice(a.segIndex,a.segIndex+2))for(const end of b.road.nodeIds.slice(b.segIndex,b.segIndex+2)){
    const path=shortestPath(start,end,ban);if(!path)continue;
    const cost=gap(ap,NODES[start])+path.distance+gap(bp,NODES[end]);
    if(cost<bestCost){bestCost=cost;best=[ap,...path.nodes.map(id=>NODES[id]),bp];}
  }
  return best?.filter((v,i,arr)=>i===0||gap(v,arr[i-1])>0.015)??null;
}
export function advanceCourier(position:Vec2,points:Vec2[],budget:number):{x:number;z:number;heading:number|null;distance:number}{
  let x=position.x,z=position.z,heading:number|null=null,moved=0;
  while(points.length&&budget>0){
    const next=points[0],dx=next.x-x,dz=next.z-z,d=Math.hypot(dx,dz);
    if(d<0.012){points.shift();continue;}
    const step=Math.min(budget,d);x+=dx*step/d;z+=dz*step/d;budget-=step;moved+=step;heading=Math.atan2(dx,dz);
    if(d-step<0.012)points.shift();
  }
  return {x,z,heading,distance:moved};
}
