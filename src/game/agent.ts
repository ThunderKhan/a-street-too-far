import {TOWN_SEED,LANDMARKS, LANDMARK_LIST, NODES, ROAD_BY_ID, shortestPath, type PlaceFacts, type CustomerDef} from './worldData';
import {sceneFor, localDecision, speak, type Source, type ClueDecision, type ClueScene} from './clueContract.ts';
import {decideTurn, newClueRun, invalidateClueRun, liveCluesEnabled} from './roleAI.ts';
export type AgentAction='give_directions'|'ask_clarification'|'describe_landmark'|'describe_house'|'come_outside'|'wave'|'wait'|'correct_previous_instruction'|'confirm_arrival';
export type AgentGesture='none'|'point_left'|'point_right'|'point_back'|'point_forward'|'wave'|'come_here';
export type AgentEmotion='helpful'|'amused'|'worried'|'confused'|'stern'|'happy'|'neutral';
export type AgentProvider=Source;
export interface AgentReply{message:string;action:AgentAction;referenceLandmarkId:string|null;targetRoadId:string|null;estimatedPlayerLocationId:string|null;confidence:number;gesture:AgentGesture;emotion:AgentEmotion;provider:AgentProvider}
export interface RiderShare{landmarkId:string|null;nodeId:string|null;distanceBand:'near'|'mid'|'far'}
export interface AskContext{place:PlaceFacts;customer:CustomerDef;blockedEdges:string[];condition:'day'|'night';hasPackage:boolean;riderShare?:RiderShare|null}
export interface ChatMsg{role:'customer'|'rider';text:string;provider?:AgentProvider;source?:'partner'}
export interface LiveInfo{checked:boolean;live:boolean;provider:string|null;fallbackNote:string|null}
const have=(s:string,term:string)=>s.includes(term.toLowerCase());
export function detectLandmarks(text:string):string[]{const t=text.toLowerCase();return LANDMARK_LIST.filter(l=>have(t,l.name)||have(t,l.id.replace(/_/g,' '))).map(l=>l.id);}
export function isExplicitLocationShare(text:string){return /\b(?:share (?:my |in.game )?(?:location|position)|send (?:my |in.game )?location|meri location share)\b/i.test(text);}
const gameSeed=()=>TOWN_SEED;
function renderReply(d:ClueDecision,scene:ClueScene,ctx:AskContext,source:Source,input:string):AgentReply{
  const act:Record<ClueDecision['intent'],AgentAction>={clarify:'ask_clarification',approach:'describe_landmark',describe:'describe_house',contrast:'correct_previous_instruction',come_outside:'come_outside',wave:'come_outside',wait:'wait'};
  let action=act[d.intent],message=speak(scene,d,ctx.customer.profile),road:string|null=null;
  const share=ctx.riderShare;
  // No guessed turn or secret location; a street name is computed only along an open graph path.
  if(/\b(?:route|directions?|which way|how to get|turn left|turn right)\b/i.test(input)&&!['come_outside','wave'].includes(d.intent)){
    if(share?.nodeId&&NODES[share.nodeId]){
      const path=shortestPath(share.nodeId,ctx.place.nodeId,new Set(ctx.blockedEdges));
      const edge=path?.steps[0]?.edge;
      if(edge&&ROAD_BY_ID[edge.roadId]){road=edge.roadId;action='give_directions';message='From the spot you shared, follow '+ROAD_BY_ID[road].name+'. Then look for '+(scene.candidates.find(c=>c.id===scene.target)?.features[0]??'the entrance')+'.';}
      else if(!path){action='ask_clarification';message='That route is blocked. Name the nearest open junction so we can try another way.';}
    } else {action='ask_clarification';message='Which sign are you facing? Or share your in-game location from the phone. I can’t see your position from here.';}
  }
  return {message:message.slice(0,160),action,referenceLandmarkId:ctx.place.selfLandmarkIds.find(x=>!!LANDMARKS[x])??null,targetRoadId:road,estimatedPlayerLocationId:share?.nodeId??null,confidence:d.intent==='clarify'?0.35:0.8,gesture:action==='come_outside'?'wave':'none',emotion:d.intent==='clarify'?'confused':'helpful',provider:source};
}
export class LocalCustomerAgent{
  async ask(message:string,ctx:AskContext):Promise<AgentReply>{const scene=sceneFor('customer',ctx.place.key,undefined,gameSeed());return renderReply(localDecision(scene,message),scene,ctx,'local',message);}
}
export class CustomerBrain{
  private run=newClueRun();
  private configured:string|null=null;
  private lastPlace:string|null=null;
  live:LiveInfo={checked:false,live:false,provider:null,fallbackNote:null};
  resetConversation(){invalidateClueRun(this.run);this.run=newClueRun();this.lastPlace=null;this.live.live=false;this.live.provider=null;this.live.fallbackNote=null;}
  modeLabel(){if(this.live.live&&this.live.provider)return 'Last reply: '+this.live.provider;return liveCluesEnabled()?(this.configured?'Live clues enabled':'Local directions'):'Local directions';}
  modeDetail(){return this.live.live?'The last reply came from the model shown on that message.':this.live.fallbackNote??(liveCluesEnabled()?'Model access is optional. Each reply shows who answered.':'Offline directions use the same fictional landmarks.');}
  async probe(){if(typeof location!=='undefined'&&location.protocol==='file:')return;if(this.live.checked)return;this.live.checked=true;const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),1800);try{const r=await fetch('/api/customer',{method:'GET',signal:controller.signal,cache:'no-store',headers:{Accept:'application/json'}});if(r.ok&&r.headers.get('content-type')?.includes('application/json')){const x=await r.json();this.configured=x.configured&&x.budgetConfigured!==false&&['groq','gemini'].includes(x.provider)?x.provider:null;}}catch{/* Static/offline builds play normally. */}finally{clearTimeout(timer);}}
  async ask(message:string,ctx:AskContext,history:ChatMsg[]):Promise<AgentReply>{
    if(this.lastPlace&&ctx.place.key!==this.lastPlace)this.resetConversation();this.lastPlace=ctx.place.key;
    const scene=sceneFor('customer',ctx.place.key,undefined,gameSeed()),run=this.run;
    const turn=await decideTurn(scene,message,history,run,undefined,ctx.riderShare??undefined);
    if(this.run===run){this.live.live=turn.provider!=='local';this.live.provider=this.live.live?turn.provider:null;this.live.fallbackNote=turn.reason==='unavailable'||turn.reason==='cooldown'?'This reply used local directions. A later turn can retry live.':null;}
    return renderReply(turn.decision,scene,ctx,turn.provider,message);
  }
}
