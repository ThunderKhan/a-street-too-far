// Exercise the application's real data module, not a copied map. No DOM renderer or provider required.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
const out=await build({entryPoints:['src/game/worldData.ts'],bundle:true,platform:'node',format:'esm',write:false});
const url='data:text/javascript;base64,'+Buffer.from(out.outputFiles[0].contents).toString('base64');
const layouts=new Set(),signs=new Set(),roads=new Set();let cases=0;
for(const seed of ['0','mango','mango','replay-7',...Array.from({length:64},(_,i)=>'shift-'+i)]) {
  globalThis.window={location:{href:'https://street.test/?town='+seed}};
  const m=await import(url+'#'+cases++);
  assert.equal(m.TOWN.seed,seed);
  assert.deepEqual(m.TOWN,m.createTownPlan(seed));
  const digest=JSON.stringify(m.TOWN.nodes);layouts.add(digest);roads.add(m.ROAD_BY_ID.yard_cross.nodeIds[0]);
  signs.add(m.TOWN.target.sign);
  const graphNodes=new Set(m.EDGES.flatMap(e=>[e.a,e.b]));
  assert.equal(Object.keys(m.NODES).length,graphNodes.size,'disconnected node');
  for(const id of Object.keys(m.NODES)){assert(m.shortestPath('hub_yard',id));}
  for(const mission of m.MISSIONS) {
    const dst=m.PLACE_FACTS[mission.targetKey];assert(dst); assert(m.CUSTOMERS[mission.customerId]);
    const path=m.shortestPath('hub_yard',dst.nodeId,new Set(mission.blockEdges||[]));
    assert(path && path.distance>0,mission.id+' not connected');assert(!path.steps.some(s=>mission.blockEdges?.includes(s.edge.key)));
  }
  // A connected graph alone is not a street: sample the drivable ribbon against actual
  // rotated plots with rider + wall clearance, including the historically awkward shortcut.
  for(const r of [m.ROAD_BY_ID.yard_spine,m.ROAD_BY_ID.yard_cross]) for(let i=1;i<r.points.length;i++){
    const a=r.points[i-1],b=r.points[i],steps=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.6);
    for(let j=0;j<=steps;j++){const x=a.x+(b.x-a.x)*j/steps,z=a.z+(b.z-a.z)*j/steps;
      for(const p of Object.values(m.PLACEMENTS)){
        const dx=x-p.x,dz=z-p.z,co=Math.cos(p.yaw),si=Math.sin(p.yaw);
        assert(!(Math.abs(co*dx-si*dz)<p.w/2+.9&&Math.abs(si*dx+co*dz)<p.d/2+.9),seed+' road crosses '+p.id);
      }
    }
  }
  for(const b of m.TOWN_BLOCKS){
    const lm=m.LANDMARKS[b.id], f=m.PLACE_FACTS['place_'+b.id];
    assert.equal(lm.roadId,'yard_spine',seed+': landmark is closer to a different road');
    assert.equal(f.floorCount,b.floors);assert.equal(f.gateColor,b.gate);assert.equal(f.houseNo,b.number);
    assert.equal(f.tankCount,b.tanks);assert(lm.description.includes(b.sign));
    assert(m.nearestRoad(f.standSpot.x,f.standSpot.z).d<6);
  }
}
delete globalThis.window;
assert(layouts.size>60); assert.equal(roads.size,2); assert.equal(signs.size,6);
console.log(`town: ${cases} imports • ${layouts.size} layouts • ${signs.size} workshop identities • both alternate junctions • all authored/generated handoffs have connected routes`);
