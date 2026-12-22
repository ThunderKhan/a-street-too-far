import { streetPrint } from './streetPrint';
import * as THREE from 'three';
import { GEO, addSignBoard, textPlate, type Env } from './worldKit';
import { TOWN_BLOCKS,TOWN_SEED, ROADS, LANDMARK_LIST, PLACEMENTS, nearestRoad, placeFlank, mulberry32, hashString, type Placement } from './worldData';

interface Facade {p:Placement; floors:number; color:string;tile:number;accent:string; tanks:number; sign?:string; number?:string}
type Transform = {p:THREE.Matrix4; c:THREE.Color};
const TWALL=['#b8b7aa','#d3bd9a','#e4ceb4','#91a599','#bf9b84','#c2b3a3'];
const ACCENT=['#287972','#b55a4a','#cc972c','#4f7397'];
const ink='#28312f', glass='#3c585f';

export function buildCityBlocks(scene:THREE.Scene,env:Env) {
  const r=mulberry32(hashString(TOWN_SEED+'|buildings-v1'));
  const lots:Facade[]=TOWN_BLOCKS.map(b=>({p:b.p,floors:b.floors,color:b.color,tile:b.tile,accent:b.gateHex,tanks:b.tanks,sign:b.sign,number:b.number}));
  const reserved=Object.values(PLACEMENTS).map(p=>({x:p.x,z:p.z,r:Math.hypot(p.w,p.d)*.5+1.5}));
  for (const lm of LANDMARK_LIST) reserved.push({x:lm.position.x,z:lm.position.z,r:['tower','school','venue','temple','site','market','hub'].includes(lm.type)?16:6});
  const lights:THREE.Matrix4[]=[];
  const boxes:Transform[]=[], tanks:Transform[]=[], panes:THREE.Matrix4[][]=[[],[],[],[]];
  const v=new THREE.Vector3(),q=new THREE.Quaternion(),scale=new THREE.Vector3(),up=new THREE.Vector3(0,1,0);
  function orient(p:Placement,x:number,y:number,z:number,w:number,h:number,d:number,yaw=0){
    return new THREE.Matrix4().compose(v.set(p.x+Math.cos(p.yaw)*x+Math.sin(p.yaw)*z,y,p.z-Math.sin(p.yaw)*x+Math.cos(p.yaw)*z),q.setFromAxisAngle(up,p.yaw+yaw),scale.set(w,h,d));
  }
  // Only add fill in free pockets. Authored entrance clearances and all road edges reserve their space first.
  const candidates=ROADS.filter(road=>road.id!=='hub_access'&&!road.id.startsWith('ring_seg'));
  for(const road of candidates) for(let i=0;i<road.points.length-1;i++){
    const a=road.points[i],b=road.points[i+1],length=Math.hypot(b.x-a.x,b.z-a.z);
    for(let s=4+r()*2;s<length-2;s+=8+r()*3) for(const side of [-1,1]){
      const w=5+r()*2.8,d=5+r()*2, p=placeFlank('shopfront',road.id,i,s/length,side,w,d,1.55+r()*1.2);
      if(p.x<-101||p.x>98||p.z<-81||p.z>77)continue;
      const radius=Math.hypot(w,d)*.5;
      if(reserved.some(t=>Math.hypot(t.x-p.x,t.z-p.z)<t.r+radius)) continue;
      if(env.blockers.some(t=>Math.hypot(t.x-p.x,t.z-p.z)<radius+Math.hypot(t.hw,t.hd)))continue;
      if(Math.hypot(p.x,p.z)<30|| (p.x<-53&&p.x>-96&&p.z<-20&&p.z>-42))continue;
      // Check the footprint, not only its centre (junctions and angled plots).
      let blocked=false;for(const dx of [-w/2,0,w/2]) for(const dz of [-d/2,0,d/2]){
        const px=p.x+Math.cos(p.yaw)*dx+Math.sin(p.yaw)*dz,pz=p.z-Math.sin(p.yaw)*dx+Math.cos(p.yaw)*dz;
        const n=nearestRoad(px,pz);if(n.d<n.road.width/2+.65)blocked=true;
      }
      if(blocked)continue;
      reserved.push({x:p.x,z:p.z,r:radius+.6});
      lots.push({p,floors:r()<.29?3:2,color:TWALL[Math.floor(r()*TWALL.length)],tile:Math.floor(r()*4),accent:ACCENT[Math.floor(r()*ACCENT.length)],tanks:0});
    }
  }
  for(const f of lots){
    const {p}=f, w=p.w,d=p.d,height=3.03*f.floors,front=d/2;
    const add=(x:number,y:number,z:number,sx:number,sy:number,sz:number,c:string)=>boxes.push({p:orient(p,x,y,z,sx,sy,sz),c:new THREE.Color(c)});
    // Orthogonal ink ribbons, overhanging coping and inset glass make the silhouettes readable from a moving camera.
    add(0,height*.5,0,w,height,d,f.color);
    // Service windows, sills and sunshades wrap the non-shop elevations.
    for(let k=0;k<f.floors;k++){
      const y=k*3.03+1.64;
      for(const side of [-1,1]){
        add(w*side*.5,y,0,.13,1.45,d*.61,ink);
        add((w*.5+.08)*side,y,0,.05,1.28,d*.57,glass);
        add((w*.5+.11)*side,y,0,.06,1.28,.095,ink);
        add((w*.5+.11)*side,y-.75,0,.25,.12,d*.65,'#d5c8ac');
        add(w*.23*side,y,-front,1.53,1.30,.12,ink);
        add(w*.23*side,y,-front-.08,1.37,1.14,.055,glass);
      }
      if(k && (k+f.tile)%2)lights.push(orient(p,0,y-.54,front+.17,(w-.83)*.31,1.42,.03));
    }
    add(0,.28,0,w+.14,.56,d+.14,'#626463');
    add(0,height+.06,0,w+.30,.16,d+.3,ink);
    add(0,height+.22,0,w+.23,.20,d+.22,'#ded1b1');
    add(0,2.86,front+.06,w,.12,.17,ink);
    for(const x of [-w*.5+.07,w*.5-.07]) add(x,height/2,front+.04,.09,height,.10,'#665f54');
    for(let k=1;k<f.floors;k++){
      const y=3.1*k+1.1;
      add(0,y,front+.05,w-.7,1.75,.12,ink);
      for(const x of [-.32,0,.32]) {
        add(x*(w-.7),y,front+.13,(w-.83)*.315,1.53,.04,glass);
        add(x*(w-.7),y-.55,front+.16,(w-.92)*.28,.11,.045,'#789595');
      }
      add(0,3.04*k+.06,0,w+.18,.10,d+.17,'#817c6c');
    }
    // Small projecting balconies with separate rails, brackets and drainpipes.
    if(f.floors>1){
      const span=w*.63;
      add(0,3.13,front+.39,span,.16,.82,'#b9ada0');
      for(const y of [3.32,3.98])add(0,y,front+.76,span,.045,.045,ink);
      for(let i=0;i<=10;i++)add(span*(i/10-.5),3.64,front+.76,.035,.70,.035,ink);
      for(const side of [-1,1]){
        add(side*span*.5,3.98,front+.41,.045,.045,.72,ink);
        add(side*span*.39,2.98,front+.24,.11,.18,.43,ink);
      }
      add(-w*.46,height*.5,front+.115,.095,height,.10,'#695f51');
    }
    add(0,1.40,front+.12,w-.55,2.44,.13,ink);
    add(0,1.40,front+.20,w-.73,2.24,.13,f.accent);
    // Leave the generated target gate paint visible: art goes on the neighboring display, not over the clue.
    if(f.sign) {
      const at=orient(p,-w*.23,1.42,front+.29,w*.39,1.95,1);panes[f.tile].push(at);
      add(w*.20,1.35,front+.26,w*.42,2.04,.06,f.accent);
      for(const x of [.03,.11,.19,.27,.35])add(w*x,1.35,front+.32,.055,2.0,.07,ink);
    }else panes[f.tile].push(orient(p,0,1.4,front+.29,w-.85,2.1,1));
    add(0,2.72,front+.38,w+.35,.17,.95,f.accent);
    add(0,2.62,front+.8,w+.35,.12,.11,ink);
    for(let i=0;i<9;i+=2)add((i-4)*w/9,2.81,front+.38,w/9,.025,.89,'#efe1bb');
    lights.push(orient(p,0,2.59,front+.54,w*.69,.045,.065));
    if(f.sign){
      const g=new THREE.Group();g.position.set(p.x,0,p.z);g.rotation.y=p.yaw;scene.add(g);
      addSignBoard(g,textPlate(f.sign, '#166c69','#ffefc5',{w:640,h:128,border:'#202c31'}),0,3.32,front+.2,w-.4,.70,ink);
      addSignBoard(g,textPlate(f.number!, '#f3d48d','#2d312d',{w:120,h:90,border:'#434842'}),w*.34,2.17,front+.35,.69,.50,ink);
    }
    for(let i=0;i<f.tanks;i++){
      const m=orient(p,(i-(f.tanks-1)*.5)*1.5,height+.95,front-1.05,1.03,1.25,1.03);
      // Cylinder radius is .5 on this local geometry.
      tanks.push({p:m,c:new THREE.Color('#303a3b')});
      add((i-(f.tanks-1)*.5)*1.5,height+1.58,front-1.05,.95,.11,.95,ink);
    }
    env.blockers.push({x:p.x,z:p.z,hw:w/2,hd:d/2,yaw:p.yaw,h:height+.5});
  }
  const paint=streetPrint(new THREE.MeshLambertMaterial({color:0xffffff,flatShading:true}));
  const batches=(geo:THREE.BufferGeometry,set:Transform[])=>{
    if(!set.length)return;
    const mesh=new THREE.InstancedMesh(geo,paint,set.length);set.forEach(({p,c},i)=>{mesh.setMatrixAt(i,p);mesh.setColorAt(i,c);});mesh.castShadow=true;mesh.receiveShadow=true;mesh.computeBoundingSphere();scene.add(mesh);
  };
  batches(GEO.box,boxes);batches(new THREE.CylinderGeometry(.5,.52,1,10),tanks);
  const lit=new THREE.InstancedMesh(GEO.box,env.nightWindowsMat,lights.length);
  lights.forEach((matrix,i)=>lit.setMatrixAt(i,matrix));
  env.nightGroup.add(lit);
  const img=new Image();img.onload=()=>{
    const base=new THREE.Texture(img);base.colorSpace=THREE.SRGBColorSpace;base.needsUpdate=true;
    panes.forEach((arr,index)=>{
      if(!arr.length)return;
      const tex=base.clone();tex.repeat.set(.498,.498);tex.offset.set(index%2*.5+.001,index<2?.501:.001);tex.colorSpace=THREE.SRGBColorSpace;tex.needsUpdate=true;
      const material=new THREE.MeshLambertMaterial({map:tex,color:0xffffff});
      const batch=new THREE.InstancedMesh(GEO.plane,material,arr.length);arr.forEach((m,i)=>batch.setMatrixAt(i,m));batch.receiveShadow=true;batch.computeBoundingSphere();scene.add(batch);
    });base.dispose();
  }; img.src=new URL('art/mohalla-panels.webp',document.baseURI).href;
}
