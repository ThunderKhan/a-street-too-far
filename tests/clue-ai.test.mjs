import test from 'node:test';
import assert from 'node:assert/strict';
import {createClueHandler,resetClueTestState} from '../api/customer.ts';
import {createTownPlan} from '../src/game/townPlan.ts';
import {sceneFor,localDecision,speak,validateDecision,shareableClue,knownFact} from '../src/game/clueContract.ts';
import {newClueRun,decideTurn,invalidateClueRun,setLiveCluesEnabled,decideCourierRoute} from '../src/game/roleAI.ts';

const gate14='place_blue_gate_14',gate27='place_blue_gate_27';
const courier=sceneFor('courier',null,[gate14,gate27],'demo'),customer=sceneFor('customer',gate27,undefined,'demo');
const mockEnv={GROQ_API_KEY:'FAKE-test-only',CUSTOMER_AI_PROVIDER:'groq',GROQ_MODEL:'openai/gpt-oss-20b'};
const runId='test-session-a'; const body=(over={})=>({v:1,seed:'demo',runId,turn:1,role:'courier',mission:null,candidateIds:[gate14,gate27],language:'en',message:'I see a garden',riderShare:null,...over});
function req(b,extra={}){return{method:'POST',headers:{host:'game.test',origin:'https://game.test','content-type':'application/json'},body:b,...extra};}
function recorder(){const rec={code:0,data:null,headers:{},status(n){this.code=n;return this;},setHeader(k,v){this.headers[k]=v;},json(j){this.data=j;}};return rec;}
async function invoke(handler,r){const dest=recorder();await handler(r,dest);return dest;}
const fakeJson=raw=>new Response(JSON.stringify({choices:[{message:{content:JSON.stringify(raw)}}]}),{status:200,headers:{'content-type':'application/json'}});
const good={intent:'approach',candidateId:gate14,factIds:[gate14+':3'],evidence:'garden'};
const fake=()=>Promise.resolve(fakeJson(good));
test('vague shared clue holds the courier until a distinguishing observation',()=>{
  assert.equal(localDecision(courier,'I’m at a blue gate').intent,'clarify');
  assert.equal(localDecision(courier,'there is a little lawn').candidateId,gate14);
  assert.equal(localDecision(courier,'I count two water drums above me').candidateId,gate27);
  assert.equal(localDecision(courier,'no bike').candidateId,gate14);
  assert.equal(localDecision(courier,"Not the garden. I see two black rooftop tanks.").candidateId,gate27);
  assert.equal(localDecision(courier,"Not the yellow house, a little garden.").candidateId,gate14);
  assert.equal(localDecision(customer,'there is a little lawn').intent,'contrast');
  assert.match(speak(customer,localDecision(customer,'there is a little lawn')),/not mine.*yellow/i);
  assert.equal(localDecision(customer,'can you step outside?').intent,'come_outside');
});
test('generated signs, gates and tanks are regenerated identically for a fresh browser/server',()=>{
  const specs=new Set();
  for(let i=0;i<15;i++){const seed='shift-'+i,p=createTownPlan(seed),id='place_'+p.target.id,scene=sceneFor('customer',id,undefined,seed);
    assert.equal(scene.candidates.length,2);const target=scene.candidates.find(c=>c.id===id);
    assert.ok(target.features.includes(p.target.gate+' gate'));assert.ok(target.features.includes(p.target.sign+' sign'));assert.ok(target.features.includes('two rooftop tanks'));
    assert.equal(localDecision(scene,'I see two rooftop tanks').candidateId,id);
    assert.deepEqual(scene,sceneFor('customer',id,undefined,seed));specs.add(target.features.join(':'));}
  assert.ok(specs.size>=3);
});
test('privacy projection strips real contact patterns, unknown proper names and coordinates',()=>{
  assert.equal(shareableClue('call me at +91 99888 87777'),null);assert.equal(shareableClue('I am at 26.7516, 80.7662'),null);
  assert.equal(shareableClue('a green door near FOOBARXYZHEIM'), 'a green door near');assert.equal(shareableClue('mail me at person@example.com'),null);
});
test('grounding rejects shared-only or unlisted evidence and impossible customer/courier actions',()=>{
  assert.equal(validateDecision({...good,factIds:[gate14+':0']},courier),null);
  assert.equal(validateDecision({...good,factIds:[gate14+':99']},courier),null);assert.equal(validateDecision({...good,candidateId:'street-world-fake'},courier),null);
  assert.equal(validateDecision({...good,intent:'handoff'},courier),null);assert.equal(validateDecision({...good,intent:'come_outside'},courier),null);
  assert.equal(knownFact(courier,gate27+':3').value,'red motorcycle');
});
test('ready is not live; opted-in model interprets clue; only genuine validated result is labelled as provider',async()=>{
  resetClueTestState();let observed;
  const h=createClueHandler(mockEnv,async(url,opts)=>{assert.equal(new URL(url).hostname,'api.groq.com');const sent=JSON.parse(opts.body);assert.equal(sent.model,'openai/gpt-oss-20b');assert.equal(sent.reasoning_effort,'low');assert.equal(sent.include_reasoning,false);assert.equal(sent.max_completion_tokens,384);observed=JSON.parse(sent.messages[1].content);return fakeJson(good);});
  const health=await invoke(h,{method:'GET'});assert.equal(health.data.configured,true);assert.equal(health.data.live,false);
  const res=await invoke(h,req(body({message:'I see a tiny garden near FOOBARXYZHEIM'})));assert.equal(res.code,200);
  assert.equal(res.data.source,'groq');assert.equal(res.data.decision.candidateId,gate14);assert.equal(observed.customerHome,null);
  assert.ok(!JSON.stringify(observed).includes('FOOBARXYZHEIM'));assert.ok(!JSON.stringify(observed).includes('FAKE-test-only'));assert.ok(!('seed' in observed));
  const duplicate=await invoke(h,req(body()));assert.equal(duplicate.code,409);
});
test('Gemini shape, API key only in header; model metadata, not prose, drives the visible action',async()=>{
  resetClueTestState();const h=createClueHandler({CUSTOMER_AI_PROVIDER:'gemini',GEMINI_API_KEY:'fake-gemini',GEMINI_MODEL:'test-fixture'},async(url,init)=>{
    assert.ok(!String(url).includes('fake-gemini'));assert.equal(init.headers['x-goog-api-key'],'fake-gemini');
    const text=JSON.stringify({intent:'come_outside',candidateId:null,factIds:[],evidence:''});return Response.json({candidates:[{content:{parts:[{text}]}}]});
  });const r=await invoke(h,req(body({role:'customer',mission:gate27,message:'Can you come outside?'})));
  assert.equal(r.code,200);assert.equal(r.data.source,'gemini');assert.equal(r.data.decision.intent,'come_outside');assert.match(speak(customer,r.data.decision),/to the gate/);
});
test('server rejects outside-origin, unbounded fields, unknown candidates, secrets and provider errors without remote or raw detail',async()=>{
  resetClueTestState();let calls=0;const h=createClueHandler(mockEnv,async()=>{calls++;throw Error('upstream FAKE-test-only');});
  assert.equal((await invoke(h,req(body(),{headers:{host:'game.test',origin:'https://other.test','content-type':'application/json'}}))).code,403);
  assert.equal((await invoke(h,req(body({facts:'x'.repeat(30)})))).code,400);
  assert.equal((await invoke(h,req(body({candidateIds:[gate14,'made-up']})))).code,400);
  assert.equal((await invoke(h,req(body({message:'contact person@example.org'})))).code,400);assert.equal(calls,0);
  const bad=await invoke(h,req(body()));assert.equal(calls,1);assert.equal(bad.code,503);assert.ok(!JSON.stringify(bad.data).includes('FAKE-test-only'));
});
test('bad evidence, implausible contradiction and ungrounded shared-only clue fall back; no fake-live label',async()=>{
  for(const [msg,reply] of [['I see a garden',{...good,evidence:'motorcycle'}],['I see a garden',{...good,candidateId:gate27,factIds:[gate27+':3']}],['I see a blue gate',{...good,evidence:'blue gate'}]]){
    resetClueTestState();const h=createClueHandler(mockEnv,()=>Promise.resolve(fakeJson(reply)));const r=await invoke(h,req(body({message:msg})));assert.equal(r.code,502);assert.equal(r.data.source,undefined);
  }
});
test('deterministic fallback with a free retry after transient failure, and opted-out client sends nothing',async(t)=>{
  let calls=0;const fetchMock=t.mock.method(globalThis,'fetch',async(_url,opts)=>{calls++;if(calls===1)return new Response('',{status:503});const b=JSON.parse(opts.body);return Response.json({ok:true,source:'groq',runId:b.runId,turn:b.turn,decision:good});});
  const session=newClueRun();setLiveCluesEnabled(false);assert.equal((await decideTurn(courier,'I see a garden',[],session)).provider,'local');assert.equal(calls,0);
  setLiveCluesEnabled(true);try{assert.equal((await decideTurn(courier,'I see a garden',[],session)).provider,'local');assert.equal(calls,1);
    assert.equal((await decideTurn(courier,'I see a garden',[],session)).reason,'cooldown');session.retryAt=0;
    assert.equal((await decideTurn(courier,'I see a garden',[],session)).provider,'groq');assert.equal(calls,2);
  }finally{setLiveCluesEnabled(false);fetchMock.mock.restore();}
  const vague=await decideCourierRoute({message:'a blue gate',candidates:courier.candidates});assert.equal(vague.candidateId,null);
  const unique=await decideCourierRoute({message:'there is a little garden',candidates:courier.candidates});assert.equal(unique.candidateId,gate14);
});
test('deployment cap / per-session burst cap precede provider, no undeclared second model',async()=>{
  resetClueTestState();let calls=0;const h=createClueHandler({...mockEnv,CUSTOMER_AI_DAILY_LIMIT:'1'},async()=>{calls++;return fake();});
  assert.equal((await invoke(h,req(body()))).code,200);assert.equal((await invoke(h,req(body({turn:2})))).code,429);assert.equal(calls,1);
  resetClueTestState();const capped=createClueHandler(mockEnv,fake);
  for(let i=1;i<=6;i++)assert.equal((await invoke(capped,req(body({turn:i})))).code,200);
  assert.equal((await invoke(capped,req(body({turn:7})))).code,429);
  resetClueTestState();const multi=createClueHandler({...mockEnv,NODE_ENV:'production'},()=>{throw Error('must remain closed');});
  assert.equal((await invoke(multi,req(body()))).code,429);
});
test('repeated click and late result after quitting cannot move a courier or carry source into the next run',async(t)=>{
  setLiveCluesEnabled(true);let release; let calls=0;
  const f=t.mock.method(globalThis,'fetch',(_url,init)=>{calls++;const b=JSON.parse(init.body);return new Promise(resolve=>{release=()=>resolve(Response.json({ok:true,runId:b.runId,turn:b.turn,source:'groq',decision:good}));});});
  try{
    const session=newClueRun();const first=decideTurn(courier,'I see a garden',[],session);
    const double=await decideTurn(courier,'I see a garden',[],session);assert.equal(double.reason,'busy');assert.equal(double.decision.candidateId,null);assert.equal(calls,1);
    invalidateClueRun(session);release();const stale=await first;assert.equal(stale.reason,'cancelled');assert.equal(stale.provider,'local');assert.equal(stale.decision.candidateId,null);
    assert.equal(newClueRun().turn,0);
  }finally{f.mock.restore();setLiveCluesEnabled(false);}
});
test('mismatched envelope cannot earn model attribution; delayed server timeout returns 504 and later turn may succeed',async(t)=>{
  setLiveCluesEnabled(true);const f=t.mock.method(globalThis,'fetch',async()=>Response.json({ok:true,runId:'previous-run',turn:99,source:'gemini',decision:good}));
  try{const turn=await decideTurn(courier,'I see a garden',[],newClueRun());assert.equal(turn.provider,'local');assert.equal(turn.reason,'unavailable');}
  finally{f.mock.restore();setLiveCluesEnabled(false);}
  resetClueTestState();let calls=0;
  const handler=createClueHandler(mockEnv,async(_url,init)=>{calls++;if(calls===1)return new Promise((_r,reject)=>{init.signal.addEventListener('abort',()=>reject(Error('aborted')),{once:true});});return fake();});
  const first=await invoke(handler,req(body()));assert.equal(first.code,504);assert.equal(first.data.source,undefined);
  const retry=await invoke(handler,req(body({turn:2})));assert.equal(retry.code,200);assert.equal(retry.data.source,'groq');
});

test('provider, credential AND model must be explicit; a partial/wrong config never consumes model quota',async()=>{
  for(const env of [{GROQ_API_KEY:'fake'}, {...mockEnv,GROQ_MODEL:''}, {...mockEnv,CUSTOMER_AI_PROVIDER:''}, {...mockEnv,GROQ_MODEL:'bad id'}, {...mockEnv,CUSTOMER_AI_PROVIDER:'gemini'}]){
    let spent=0;const h=createClueHandler(env,()=>{spent++;throw Error('must not call');});
    assert.deepEqual((await invoke(h,{method:'GET'})).data,{ok:true,configured:false,live:false,provider:null});
    assert.equal((await invoke(h,req(body()))).code,503);assert.equal(spent,0);
  }
});
test('serverless cannot opt out of shared hard cap by flipping the single-instance flag; Redis stopped calls even across cold starts',async()=>{
  for(const host of [{VERCEL:'1'}, {VERCEL_ENV:'preview'},{VERCEL_ENV:'production'}, {AWS_LAMBDA_FUNCTION_NAME:'fixture'}]){
    resetClueTestState();let modelCalls=0;
    const blocked=createClueHandler({...mockEnv,...host,CUSTOMER_AI_SINGLE_INSTANCE:'1'},()=>{modelCalls++;return fake();});
    assert.equal((await invoke(blocked,req(body()))).code,429);assert.equal(modelCalls,0);
  }
  resetClueTestState();let reserved=0,modelCalls=0;const shared={...mockEnv,VERCEL:'1',CUSTOMER_AI_DAILY_LIMIT:'1',UPSTASH_REDIS_REST_URL:'https://fixture-only.upstash.io',UPSTASH_REDIS_REST_TOKEN:'local-test-no-network'};
  const noNetwork=async(url,init)=>{
    if(url===shared.UPSTASH_REDIS_REST_URL){const c=JSON.parse(init.body);assert.equal(c[0],'EVAL');assert.equal(c[2],'1');assert.match(c[3],/^street:ai:\d{4}-\d{2}-\d{2}$/);return Response.json({result:++reserved});}
    assert.equal(url,'https://api.groq.com/openai/v1/chat/completions');modelCalls++;return fake();
  };
  assert.equal((await invoke(createClueHandler(shared,noNetwork),req(body()))).code,200);
  resetClueTestState();assert.equal((await invoke(createClueHandler(shared,noNetwork),req(body({runId:'second-worker'})))).code,429);
  assert.equal(modelCalls,1);assert.equal(reserved,2);
  // A quota-store outage must never cause a model fallback at uncapped cost.
  resetClueTestState();let attempts=0;
  const down=createClueHandler(shared,async(url)=>{assert.equal(url,shared.UPSTASH_REDIS_REST_URL);attempts++;return new Response('',{status:503});});
  assert.equal((await invoke(down,req(body()))).code,503);assert.equal(attempts,1);
});

test('Groq deployment probe distinguishes missing budget without calling the provider', async()=>{
  let calls=0;
  for(const cap of ['0','1']){
    const handler=createClueHandler({...mockEnv,VERCEL:'1',CUSTOMER_AI_PROVIDER_HARD_CAP:cap},()=>{calls++;throw Error()});
    const {data}=await invoke(handler,{method:'GET'});
    assert.deepEqual(data,{ok:true,configured:true,live:false,provider:'groq',budgetConfigured:cap==='1'});
  }
  assert.equal(calls,0);
});
