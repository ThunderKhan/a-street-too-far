import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('all four credited graphics ship as decodable-format originals or derivatives', async () => {
  const images=['assets/title-street.png','assets/title-street.webp','assets/dispatch-riders.webp','art/mohalla-panels.webp'];
  for (const path of images) {
    const b=await readFile(new URL('../public/'+path,import.meta.url));
    assert.ok(b.length>1024,path+' is not an empty graphic');
    if (path.endsWith('.webp')) {
      assert.equal(b.toString('ascii',0,4),'RIFF',path);
      assert.equal(b.toString('ascii',8,12),'WEBP',path);
      assert.equal(b.readUInt32LE(4)+8,b.length,path);
    } else {
      assert.equal(b.subarray(1,4).toString(),'PNG'); assert.ok(b.readUInt32BE(16)>=1000);
    }
  }
});

test('editable GLBs preserve gameplay pivots and labels',async()=>{
  for(const [file,required] of Object.entries({
    courier:['courier','frontWheel','rearWheel','fork','lean','torso','armR','head','beam','tailGlowMat','jacket','bag'],
    street:['rickshaw','motorbike','cow','brownDog','creamDog'],
    trees:['neem','banyan','ashoka','fruit','gulmohar'],
    people:['neighbour','resident_mrs_verma','ped_chaiwala'],
    traffic:['scooter'],architecture:['streetLamp','alleyWindow']
  })){
    const data=await readFile(new URL('../public/assets/'+file+'.glb',import.meta.url));
    assert.equal(data.toString('ascii',0,4),'glTF');
    assert.equal(data.readUInt32LE(8),data.length);
    const model=JSON.parse(data.toString('utf8',20,20+data.readUInt32LE(12)));
    const names=new Set([...model.nodes,...model.materials].map(item=>item.name));
    for(const name of required)assert.ok(names.has(name),file+' needs '+name);
  }
});
