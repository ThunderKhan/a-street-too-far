import {townSeedFromURL} from './townPlan.ts';
import { localDecision, sceneFor, shareableClue, speak, validateDecision, type ClueCandidate, type ClueDecision, type ClueScene, type Source } from './clueContract.ts';

export type CourierCandidate = ClueCandidate;
export interface PastClue { role:'rider'|'customer'; text:string }
type WireSource=Exclude<Source,'local'>;
interface Runtime { runId:string; turn:number; retryAt:number; active:boolean; invalid?:boolean; abort?:AbortController }
function makeRuntime():Runtime {
  const bytes = new Uint8Array(12);
  if(globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(bytes);
  else for(let i=0;i<bytes.length;i++)bytes[i]=Math.floor(Math.random()*256);
  return {runId:Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join(''),turn:0,retryAt:0,active:false};
}
export const newClueRun = makeRuntime;
let courierRun=makeRuntime();
export function invalidateClueRun(r:Runtime){r.invalid=true;r.abort?.abort();}
export function resetCourierConversation(){invalidateClueRun(courierRun);courierRun=makeRuntime();}
const SESSION_SEED=townSeedFromURL(typeof window==='undefined'?null:window.location.href);
const CONSENT_KEY='astreettoofar.live-clues.v1';
let memoryConsent:boolean|undefined;
export function liveCluesEnabled(){
  if(typeof location!=='undefined'&&location.protocol==='file:')return false;
  if(memoryConsent!==undefined)return memoryConsent;
  try {return typeof window!=='undefined'&&window.localStorage.getItem(CONSENT_KEY)==='yes';}catch{return false;}
}
export function setLiveCluesEnabled(enabled:boolean){
  memoryConsent=enabled===true;
  try{if(typeof window!=='undefined')window.localStorage.setItem(CONSENT_KEY,enabled?'yes':'no');}catch{/* Session consent works without storage. */}
}
export type DecisionTurn={decision:ClueDecision;provider:Source;reason?:'offline'|'private'|'cooldown'|'unavailable'|'cancelled'|'busy'};
export async function decideTurn(scene:ClueScene,rawMessage:string,history:PastClue[],runtime:Runtime,signal?:AbortSignal,share?:{landmarkId:string|null;distanceBand:'near'|'far'|'mid'}):Promise<DecisionTurn>{
  const current=rawMessage.slice(0,280);
  const recent=history.slice(-8).filter(h=>h.role===(scene.role==='customer'?'rider':'customer')).slice(-1)[0]?.text??'';
  let fallback=localDecision(scene,current);
  if(fallback.intent==='clarify'&&recent&&/\b(one|two|three|same|other|only|yes|no)\b/i.test(current))fallback=localDecision(scene,recent.slice(0,160)+' '+current);
  const local=(reason:DecisionTurn['reason']):DecisionTurn=>({decision:fallback,provider:'local',reason});
  const held=(reason:'cancelled'|'busy'):DecisionTurn=>({decision:{intent:'wait',candidateId:null,factIds:[]},provider:'local',reason});
  if(signal?.aborted||runtime.invalid)return held('cancelled');
  if(!liveCluesEnabled())return local('offline');
  const message=shareableClue(current); if(!message)return local('private');
  if(runtime.active)return held('busy');
  if(!scene.candidates.length||Date.now()<runtime.retryAt)return local('cooldown');
  runtime.active=true;const turn=++runtime.turn;const requestId=runtime.runId;
  const ctrl=new AbortController(), abort=()=>ctrl.abort(); runtime.abort=ctrl;signal?.addEventListener('abort',abort,{once:true});
  const timer=setTimeout(abort,5000);
  try {
    const res=await fetch('/api/customer',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},credentials:'same-origin',cache:'no-store',signal:ctrl.signal,body:JSON.stringify({
      v:1,seed:scene.seed,runId:requestId,turn,role:scene.role,mission:scene.target,candidateIds:scene.candidates.map(c=>c.id),
      message,language:'en',riderShare:scene.role==='customer'&&share?.landmarkId?{landmarkId:share.landmarkId,distanceBand:share.distanceBand}:null,
    })});
    if(!res.ok||!res.headers.get('content-type')?.includes('application/json'))throw new Error('unavailable');
    const result=await res.json() as{ok?:boolean;decision?:unknown;source?:string;runId?:string;turn?:number};
    if(result.runId!==requestId||result.turn!==turn||!result.ok||(result.source!=='gemini'&&result.source!=='groq'))throw new Error('uncertified response');
    const decision=validateDecision(result.decision,scene);
    if(!decision)throw new Error('bad decision');
    if(signal?.aborted||runtime.invalid||!liveCluesEnabled()||runtime.runId!==requestId)return held('cancelled');
    if(ctrl.signal.aborted)throw new Error('timeout');
    return {decision,provider:result.source as WireSource};
  }catch{if(signal?.aborted||runtime.invalid||!liveCluesEnabled())return held('cancelled');runtime.retryAt=Date.now()+8000;return local('unavailable');}
  finally{runtime.active=false;runtime.abort=undefined;clearTimeout(timer);signal?.removeEventListener('abort',abort);}
}
export async function decideCourierRoute(input:{message:string;candidates:ClueCandidate[];history?:PastClue[];previousCandidateId?:string|null},signal?:AbortSignal) {
  // Caller passes observable candidates only, NEVER the actual customer's position/target.
  // Stable catalog IDs prevent altered clients from injecting arbitrary labels or private data.
  const candidates=[...new Set(input.candidates.map(c=>c.id))];const scene=sceneFor('courier',null,candidates,SESSION_SEED);
  const turn=await decideTurn(scene,input.message,input.history??[],courierRun,signal);
  return {candidateId:turn.decision.intent==='approach'&&candidates.includes(turn.decision.candidateId??'')?turn.decision.candidateId:null,message:speak(scene,turn.decision),provider:turn.provider};
}
