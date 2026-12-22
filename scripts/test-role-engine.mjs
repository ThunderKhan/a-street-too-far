import assert from 'node:assert/strict';
import {build} from 'esbuild';
const out=await build({stdin:{contents:"export {GameEngine} from './src/game/engine'; export * from './src/game/customerRide'; export * from './src/game/worldData'; export * from './src/game/gameTypes';",resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',write:false,logLevel:'silent'});
const mod=await import('data:text/javascript;base64,'+Buffer.from(out.outputFiles[0].contents).toString('base64'));
const {GameEngine,PLACE_FACTS,MISSIONS,HUB,streetRoute,advanceCourier,gateCandidates}=mod;
const no=()=>{};
const engine=Object.create(GameEngine.prototype),place=PLACE_FACTS.place_blue_gate_27;
const m={serial:4,place,customerPos:{...place.standSpot},customerYaw:0,customerRig:null,customerState:'at_stand',targetKey:place.key,blockEdges:[],hasPackage:true,waveT:0,route:[],travelled:0,history:[],phoneCalls:0,elapsed:0};
Object.assign(engine,{role:'customer',cameraChoice:'third',phase:'playing',character:{avatar:'teal',name:'Ayan'},mission:m,phonePending:false,typing:false,phoneOpen:false,mapOpen:false,rankedWaiting:false,courierStage:'waiting',courierRoute:[],courierTarget:null,lastSource:'local',veh:{...HUB.spawn,speed:0,wheelSpin:0},clockTime:0,simTime:0,keys:{},audio:{speechBubble:no,horn:no},world:{blockers:[]},uiId:0,emitNow:no,updateVehicleRig:no,updateAmbient:no,showToast:no});
const wait=()=>new Promise(r=>setTimeout(r,3));
async function say(text){engine.sendCustomerClue(text);for(let i=0;i<100&&engine.phonePending;i++)await wait();assert.equal(engine.phonePending,false);}
function advance(){for(let i=0;i<5000&&engine.courierStage==='enroute';i++)engine.stepCustomer(1/60,m);}
assert.equal(gateCandidates().length,2);
for(const job of MISSIONS){const p=PLACE_FACTS[job.targetKey];assert.ok(streetRoute(HUB.spawn,p.standSpot,job.blockEdges||[]),job.id+' must have a legal curb route');}
const locked=streetRoute(HUB.spawn,HUB.spawn,['daak_yard:0']);void locked;
assert.equal(engine.roleView().canHandover,false);
await say('There is a blue gate.');assert.equal(engine.courierStage,'waiting');assert.equal(engine.roleView().canHandover,false);assert.equal(engine.lastSource,'local');
await say('A cream house with a garden and one tank.');advance();assert.equal(engine.courierTarget,'place_blue_gate_14');assert.equal(engine.roleView().canHandover,false,'wrong gate cannot finish');
await say('A red motorcycle and two rooftop tanks.');advance();assert.equal(engine.courierTarget,place.key);assert.equal(engine.courierStage,'nearby');
assert.ok(engine.roleView().canHandover,'curb and correct doorstep must be within handoff range (distance '+engine.roleView().distance+')');
let handoffs=0;engine.startDeliveryAnim=()=>{handoffs++;engine.deliveryAnim={};};engine.interact();engine.interact();assert.equal(handoffs,1);
const trace=[{x:1,z:0},{x:1,z:1}];const step=advanceCourier({x:0,z:0},trace,1.25);assert.deepEqual([step.x,step.z],[1,.25]);
console.log('PASS: all authored destinations reachable; vague clue holds; wrong-gate handoff rejected; changing clue reroutes courier; correct doorstep receives exactly once. No live provider calls.');

// Context ownership: typing, platform shortcuts and keyboard activation of a button are not game inputs.
const realKey=GameEngine.prototype.onKeyDown;
Object.assign(engine,{phase:'playing',typing:false,keys:{forward:false},clearBubbles:no});
const key=(e)=>realKey.call(engine,{code:'KeyW',target:null,preventDefault:no,...e});
key({target:{tagName:'INPUT'}});assert.equal(engine.keys.forward,false);
key({ctrlKey:true});assert.equal(engine.keys.forward,false);
key({});assert.equal(engine.keys.forward,true);engine.clearKeys();assert.equal(engine.keys.forward,false);
Object.assign(engine,{phonePending:false,role:'rider',partnerPresent:false,phase:'playing',deliveryAnim:null,phoneOpen:true,
  character:{name:'Ayan',avatar:'teal'},unread:0,audio:{init:no,speechBubble:no,horn:no,successJingle:no},world:{blockers:[],setProgress:no,setNight:no,setBlocked:no}});
Object.assign(m,{customer:mod.CUSTOMERS.mrs_verma,def:MISSIONS[0],customerState:'at_stand',place,serial:9,hasPackage:true,history:[],phoneCalls:0});
assert.equal(engine.getPartnerCard(),null);engine.setPartnerPresent(true);
assert.equal(engine.partnerSignal('not-a-cue'),false);
engine.sendMessage('Which gate?');assert.equal(m.phoneCalls,1);assert.equal(engine.phonePending,false);assert.equal(engine.getPartnerCard().lastQuestion,'Which gate?');
assert.equal(engine.partnerSignal('wave'),true);assert.ok(m.waveT>0);assert.equal(m.history.at(-1).role,'customer');
engine.setPartnerPresent(false);assert.equal(engine.partnerSignal('wave'),false);
Object.assign(engine,{role:'customer',courierTarget:m.targetKey,courierStage:'delivered',progress:{xp:0,deliveries:0,coins:0,streak:0,bestStreak:0,dailyBests:{}},
  mode:'career',simTime:20,challengeActive:false,challengeRef:null,cameraChoice:'third',recovered:false,deliveryAnim:null,rig:{rider:{group:{visible:true}}},marker:{visible:false},packageMesh:{visible:false},
  audio:{successJingle:no,speechBubble:no},saveProgress:no,nextCareerOrderNo:()=>'043',removeCustomerActors:no});
Object.assign(m,{route:[{...HUB.spawn},{...m.customerPos}],wrongAddressAttempts:0,uturns:0,title:m.def.title,packageName:m.def.packageName,orderNo:m.def.orderNo,parSeconds:m.def.parSeconds,seed:'case'});
engine.finishDelivery();assert.equal(engine.phase,'receipt');assert.equal(engine.progress.deliveries,1);const balance=engine.progress.coins;assert.ok(balance>0);engine.finishDelivery();assert.equal(engine.progress.deliveries,1);assert.equal(engine.progress.coins,balance);
Object.assign(engine,{phase:'title',role:'customer',partnerPresent:true,audio:{init:no},pickCareerTemplate:()=>MISSIONS[0],beginMission:no});
engine.startShift('career');assert.equal(engine.role,'rider');assert.equal(engine.partnerPresent,false,'new solo must not route to prior human');
console.log('PASS: text/browser shortcuts do not drive; focus release clears keys; couch question stays with human; wave changes pose; new solo clears the seat; receipt credits exactly once.');

const token=mod.encodeChallenge({v:1,mode:'nomap',m:'two_blue_gates',seed:'race',t:11.8,calls:3,d:83.2,tuning:4});
const challenge=mod.decodeChallenge(token);assert.equal(challenge.mode,'nomap');assert.equal(challenge.d,83.2);assert.equal(challenge.t,11.8);
engine.setIncomingChallengeToken(token);let received;engine.beginMission=(plan)=>{received=plan;};engine.startChallenge();
assert.equal(received.mode,'nomap');assert.equal(received.noMapOverride,true);assert.equal(received.tuning,4);assert.equal(engine.challengeRef.targetDistance,83.2);
assert.ok(mod.beatsChallenge({distance:83.1,calls:9,time:99},engine.challengeRef));assert.ok(!mod.beatsChallenge({distance:83.3,calls:1,time:9},engine.challengeRef));
assert.ok(mod.beatsChallenge({distance:83.2,calls:2,time:99},engine.challengeRef));assert.ok(!mod.beatsChallenge({distance:83.2,calls:3,time:11.8},engine.challengeRef));
console.log('PASS: No Map challenge encode/decode/start preserves rules, route distance first, then calls, then active time.');

// Traffic can brake inside the rider's collision radius at the bazaar crossing.
const crossing=Object.create(GameEngine.prototype);
Object.assign(crossing,{veh:{x:-60,z:-2},traffic:[{x:-60,z:-1,radius:.85}],mission:null});
assert.equal(crossing.canStand(-60,-2),false,'overlap is not a safe recovery point');
assert.equal(crossing.canStand(-60,-1.95),false,'cannot push farther inside traffic');
assert.equal(crossing.canStand(-60,-2.05),true,'rider can reverse out of overlap');
crossing.veh.z=-2.42;
assert.equal(crossing.canStand(-60,-2.38),false,'cannot enter traffic from outside');
