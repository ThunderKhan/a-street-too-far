import test from 'node:test';
import assert from 'node:assert/strict';
import { controls } from '../src/phones/controller.ts';

test('phone actions require a current seat and the right phase, including after a drop', t => {
  const handlers = new Map(), views = new Map(), signals = [];
  const room = {
    session:{on:()=>()=>{}}, expires:new Date(Date.now()+60000).toISOString(),
    view:(id,view)=>views.set(id,view),
    on(type,cb){handlers.set(type,cb);return ()=>handlers.delete(type);},
    remove(id){players.delete(id);sync();}, close(){},
  };
  const players = new Map([['a',{connected:true}],['b',{connected:true}]]);
  players.online = true;
  let sync;
  const sdk = {trackPlayers(_, {changed}){sync=()=>changed(players);sync();return {close(){}};}};
  const snapshot = {phase:'playing',phone:{open:false},delivery:{addressLine:'Hidden gate'}};
  let wheel, actions = 0, shared = false;
  const engine = {
    getSnapshot:()=>snapshot, setWheel:v=>{wheel=v;}, interact:()=>actions++,
    getPartnerCard:()=>shared && snapshot.phase==='playing' ? {home:'Hidden door'} : null,
    partnerSignal:key=>signals.push(key), nextDelivery:()=>actions++,
  };
  const desk = controls({room,sdk},()=>{},assert.fail);
  t.after(()=>desk.close());
  const update = ()=>desk.update({engine,prepare(){},pairing:false});
  const choose = (playerId,target)=>handlers.get('event')({playerId,event:'choice',payload:{target}});
  const drive = playerId=>handlers.get('input')({playerId,input:{axes:[.4],buttons:[1,0,0,0,0,0,0,.7]}});
  update();
  choose('b','resident');
  assert.equal(views.get('b').surface.root.type,'lcd');
  choose('a','resident');
  choose('a','rider');
  choose('b','rider');
  drive('b');
  choose('b','one');
  assert.deepEqual(signals,[]);
  assert.equal(actions,0);
  drive('a');drive('a');
  assert.equal(actions,1);
  assert.equal(wheel.gas,.7);
  assert.equal(wheel.steer,.4);
  shared=true;update();
  choose('a','wave');choose('b','__proto__');choose('b','two');
  assert.deepEqual(signals,['building']);
  assert.doesNotMatch(JSON.stringify([...views.values()]),/Hidden/);
  players.get('a').connected=false;sync();
  drive('a');
  assert.equal(wheel,null);
  choose('b','wave');
  assert.deepEqual(signals,['building','wave']);
  players.get('a').connected=true;sync();
  assert.equal(views.get('a').playerLabel,'P1 Rider #1');
  drive('a');
  players.online=false;sync();
  assert.equal(wheel,null);
  players.online=true;sync();
  snapshot.phase='receipt';update();
  choose('b','next');choose('b','one');drive('a');
  assert.equal(actions,2);
  choose('a','next');
  assert.equal(actions,3);
  handlers.get('event')({playerId:'a',event:'controller-leave',payload:{playerId:'b'}});
  assert.deepEqual([...players.keys()],['b']);
});
