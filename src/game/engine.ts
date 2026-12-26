import { InkPass } from './monsoon';
import * as THREE from 'three';
import { decideCourierRoute, resetCourierConversation } from './roleAI';
import { advanceCourier, gateCandidates, shortGateClues, streetRoute, UNIFORMS, type RoleView, type RoleCamera, type PlayerRole, type CourierStage } from './customerRide';
import {
  TOWN_SEED, AMBIENT_PEOPLE, BASE_ROAD_IDS, CUSTOMERS, DELIVER_RADIUS, DELIVER_SPEED_LIMIT, HUB, IQBAL_WALK,
  LANDMARK_LIST, LANDMARKS, LOCAL_STORAGE_KEY, MISSIONS, MISSION_BY_ID, NODES, PLACE_FACTS, PLACEMENTS,
  ROAD_BY_ID, ROAD_FEATURES, ROADS, RUSH_SECONDS, SCOOTER_COLORS, SPECIALS,
  clamp, dailyPlan, dist2, hashString, nearestNode, nearestRoad, shortestPath, todaySeed, wrapAngle,
  type CustomerDef, type Landmark, type MissionTemplate, type Personality, type PlaceFacts, type Vec2, mulberry32,
} from './worldData';
import { buildWorld, type WorldHandles } from './world';
import { GEO, addMesh, createAutoRickshaw, createDeliveryVehicle, createHuman, createNpcScooter, lam, type HumanRig, type VehicleRig } from './actors';
import { animateHuman } from './actors';
import { bubbleTexture, canvasTexture, dustTexture, textPlate } from './tex';
import { AudioEngine, type AmbientAudioState, type VehicleAudioState } from './audio';
import {
  CustomerBrain, isExplicitLocationShare,
  type AgentReply, type AskContext, type ChatMsg, type RiderShare,
} from './agent';
import {
  beatsChallenge, encodeChallenge, decodeChallenge,
  type ActiveDelivery, type DailyView, type GameMode, type GameSnapshot, type IncomingChallenge,
  type MapLandmarkView, type MapRoadView, type PersonalMarker, type Phase, type ProgressView,
  type ReceiptData, type ReceiptRushDrop, type RushCard, type SoundHint, type Ticker, type Toast,
} from './gameTypes';

const FIXED = 1 / 60;
const PED_Y = 0.035;
const LEVEL_XP = 140;
const LEVEL_TITLES = ['Naya Sevak', 'Galli Explorer', 'Mohalla Regular', 'Bazaar Ka Star', 'Shanti Nagar Legend'];
const PERKS = [
  { name: 'Tuned carburettor', description: '+6% acceleration on every scooter', unlockAt: 2 },
  { name: 'Soft compound tyres', description: '+8% steering response', unlockAt: 4 },
  { name: 'Quick clutch', description: 'Boost cooldown cut by 20%', unlockAt: 6 },
];
const DEFAULT_AUDIO = { master: 0.8, music: 0.55, sfx: 0.8, muted: false };

interface ProgressState {
  v: 1;
  xp: number;
  coins: number;
  deliveries: number;
  streak: number;
  bestStreak: number;
  careerIndex: number;
  discoveredLandmarks: string[];
  discoveredRoads: string[];
  selectedPaint: string;
  dailyBests: Record<string, { time: number; calls: number;distance?:number }>;
  audio: { master: number; music: number; sfx: number; muted: boolean };
}

function defaultProgress(): ProgressState {
  return {
    v: 1, xp: 0, coins: 0, deliveries: 0, streak: 0, bestStreak: 0, careerIndex: 0,
    discoveredLandmarks: [], discoveredRoads: [], selectedPaint: SCOOTER_COLORS[0].id, dailyBests: {},
    audio: { ...DEFAULT_AUDIO },
  };
}

export function loadProgress(): ProgressState {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return defaultProgress();
    const parsed = JSON.parse(raw) as Partial<ProgressState>;
    const d = defaultProgress();
    return {
      v: 1,
      xp: Number.isFinite(parsed.xp) ? Number(parsed.xp) : d.xp,
      coins: Number.isFinite(parsed.coins) ? Number(parsed.coins) : d.coins,
      deliveries: Number.isFinite(parsed.deliveries) ? Math.max(0, Math.floor(Number(parsed.deliveries))) : 0,
      streak: Number.isFinite(parsed.streak) ? Math.max(0, Math.floor(Number(parsed.streak))) : 0,
      bestStreak: Number.isFinite(parsed.bestStreak) ? Math.max(0, Math.floor(Number(parsed.bestStreak))) : 0,
      careerIndex: Number.isFinite(parsed.careerIndex) ? Math.abs(Math.floor(Number(parsed.careerIndex))) % MISSIONS.length : 0,
      discoveredLandmarks: Array.isArray(parsed.discoveredLandmarks) ? parsed.discoveredLandmarks.filter((x): x is string => typeof x === 'string') : [],
      discoveredRoads: Array.isArray(parsed.discoveredRoads) ? parsed.discoveredRoads.filter((x): x is string => typeof x === 'string') : [],
      selectedPaint: typeof parsed.selectedPaint === 'string' ? parsed.selectedPaint : d.selectedPaint,
      dailyBests: parsed.dailyBests && typeof parsed.dailyBests === 'object' ? parsed.dailyBests : {},
      audio: { ...DEFAULT_AUDIO, ...(parsed.audio ?? {}) },
    };
  } catch {
    return defaultProgress();
  }
}

function levelInfo(xp: number): { level: number; title: string; nextLevelXp: number } {
  const level = Math.max(1, Math.floor(xp / LEVEL_XP) + 1);
  return { level, title: LEVEL_TITLES[Math.min(LEVEL_TITLES.length - 1, level - 1)], nextLevelXp: level * LEVEL_XP };
}

function makeMarkerTexture(label: string): THREE.CanvasTexture {
  return canvasTexture(512, 132, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(42,27,18,0.9)';
    const r = 26;
    ctx.beginPath();
    ctx.moveTo(r, 8); ctx.lineTo(w - r, 8); ctx.quadraticCurveTo(w - 8, 8, w - 8, 8 + r);
    ctx.lineTo(w - 8, h - 34 - r); ctx.quadraticCurveTo(w - 8, h - 34, w - 8 - r, h - 34);
    ctx.lineTo(w / 2 + 22, h - 34); ctx.lineTo(w / 2, h - 8); ctx.lineTo(w / 2 - 22, h - 34);
    ctx.lineTo(r, h - 34); ctx.quadraticCurveTo(8, h - 34, 8, h - 34 - r);
    ctx.lineTo(8, 8 + r); ctx.quadraticCurveTo(8, 8, r, 8);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#f2a23e';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fillStyle = '#fff0d6';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let size = 50;
    ctx.font = `800 ${size}px "Baloo 2", "Arial Black", sans-serif`;
    while (ctx.measureText(label).width > w - 60 && size > 24) {
      size -= 2;
      ctx.font = `800 ${size}px "Baloo 2", "Arial Black", sans-serif`;
    }
    ctx.fillText(label, w / 2, (h - 34) / 2 + 2);
  });
}

interface Keys {
  forward: boolean; back: boolean; left: boolean; right: boolean; handbrake: boolean;
  touchForward: boolean; touchBack: boolean; touchLeft: boolean; touchRight: boolean; touchBrake: boolean;
}

interface VehicleState {
  x: number; z: number; heading: number; speed: number; steer: number; lean: number;
  bounce: number; bounceVel: number; wheelSpin: number;
  boostTime: number; boostCooldown: number; skid: number; brakeAmount: number; throttleAmount: number;
  accelSmooth: number; roadId: string; rough: number; commerceTarget: number;
}

interface PedAgent {
  data: (typeof AMBIENT_PEOPLE)[number];
  rig: HumanRig;
  pos: Vec2;
  yaw: number;
  t: number;
  dir: 1 | -1;
  pauseT: number;
  startle: number;
  walking: boolean;
}

interface TrafficAgent {
  kind: 'auto' | 'scooter';
  group: THREE.Group;
  pts: Vec2[];
  closed: boolean;
  cum: number[];
  total: number;
  s: number;
  dir: 1 | -1;
  speed: number;
  baseSpeed: number;
  lane: number;
  radius: number;
  pause: number;
  x: number;
  z: number;
  heading: number;
  tx: number;
  tz: number;
}

interface BubbleEntry {
  sprite: THREE.Sprite;
  material: THREE.SpriteMaterial;
  texture: THREE.CanvasTexture;
  x: number; z: number; y: number;
  baseW: number;
  baseH: number;
  age: number;
  life: number;
}

interface DustParticle {
  sprite: THREE.Sprite;
  material: THREE.SpriteMaterial;
  vx: number; vy: number; vz: number;
  life: number; maxLife: number; size: number;
}

interface DeliveryAnim {
  t: number; dur: number; from: THREE.Vector3; to: THREE.Vector3;
}

interface MissionPlan {
  tuning?:number;
  template: MissionTemplate;
  mode: GameMode;
  noMapOverride?: boolean;
  seed: string;
  condition?: 'day' | 'night';
  blockEdges?: string[];
  packageName?: string;
  orderNo?: string;
  titleTemplate?: string;
  dailySeed?: string;
  autoPickup: boolean;
  teleportHub: boolean;
  snapCamera: boolean;
}

interface RuntimeMission {
  def: MissionTemplate;
  orderNo: string;
  title: string;
  packageName: string;
  addressLine: string;
  landmarkHint: string;
  instructions: string;
  initialMessage: string;
  customer: CustomerDef;
  targetKey: string;
  place: PlaceFacts;
  serial: number;
  elapsed: number;
  parSeconds: number;
  hasPackage: boolean;
  history: ChatMsg[];
  phoneCalls: number;
  search: { x: number; z: number; r: number } | null;
  blockEdges: string[];
  condition: 'day' | 'night';
  seed: string;
  dailySeed?: string;
  customerRig: HumanRig | null;
  customerState: 'home' | 'coming_out' | 'at_stand' | 'walking' | 'at_shop';
  customerPos: Vec2;
  customerFrom: Vec2;
  customerTo: Vec2;
  comeT: number;
  customerYaw: number;
  waveT: number;
  greetedNear: boolean;
  movingTriggered: boolean;
  walkPts: Vec2[];
  walkIdx: number;
  decoyRig: HumanRig | null;
  wrongAddressAttempts: number;
  lastWrongKey: string;
  lastWrongAt: number;
  travelled: number;
  route: Vec2[];
  lastRouteAt: number;
  uturns: number;
  lastUturnAt: number;
  headingSamples: { t: number; h: number }[];
  lastHeadingSampleT: number;
}

interface RushState {
  timeLeft: number;
  drops: number;
  coinsEarned: number;
  xpEarned: number;
  starsSum: number;
  calls: number;
  wrongGates: number;
  wrongTurns: number;
  log: ReceiptRushDrop[];
  unlockedPaints: { id: string; name: string }[];
  unlockedPerks: { name: string; description: string }[];
  levelUp: boolean;
  lastTemplateId: string | null;
}

interface ChallengeRef { targetTime: number; targetCalls: number; targetDistance?:number }

export class GameEngine {

  private role: PlayerRole = 'rider';
  private character = { name:'Rider', avatar:'teal' };
  private courierRoute: Vec2[] = [];
  private courierTarget: string | null = null;
  private courierStage: CourierStage = 'waiting';
  private courierStatus = '';
  private lastSource: RoleView['provider'] = 'local';
  private courierCtrl: AbortController | null = null;
  private bufferedUntil = -1;
  private driverSafe: Vec2 & {heading:number} = {...HUB.spawn};
  private safeSampleAt = -1;
  private recovered = false;
  // Freeze scooter perks at dispatch so a replay uses the same equipment as its sender.
  private rideTuning = 0;
  private rankedWaiting = false;
  private cameraChoice: RoleCamera = 'third';
  private readonly renderPreference=typeof location==='undefined'?'auto':(new URLSearchParams(location.search).get('quality')||'auto');
  private lowDetail=this.renderPreference==='low';
  private ink?: InkPass;
  private slowFrames=0;
  private readonly reducedMotion=typeof window!=='undefined'&&!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  private readonly hidden = () => { if (document.hidden && this.phase === 'playing') this.pauseGame(); };

  roleView(): RoleView {
    const m=this.mission, customer=this.role==='customer';
    const distance=m?dist2(this.veh.x,this.veh.z,m.customerPos.x,m.customerPos.z):0;
    return {role:this.role,camera:this.cameraChoice,name:this.character.name,avatar:this.character.avatar,
      status:customer?this.courierStatus:'Pick up the parcel, ask for landmarks and meet your customer.',
      clues:customer&&m?shortGateClues(m.place):[],target:m?.place.label??'',distance:Math.round(distance),
      stage:this.phase==='receipt'?'delivered':customer?this.courierStage:'riding',provider:this.lastSource,
      canHandover:!!m&&m.hasPackage&&!this.deliveryAnim&&distance<=DELIVER_RADIUS&&Math.abs(this.veh.speed)<=DELIVER_SPEED_LIMIT&&(!customer||this.courierStage==='nearby'&&this.courierTarget===m.targetKey)};
  }

  setPlayerCharacter(input:{name:string;avatar:string}):void {
    if(this.phase!=='title')return;
    this.character={name:(input.name??'').trim().slice(0,28)||'Rider',avatar:Object.prototype.hasOwnProperty.call(UNIFORMS,input.avatar)?input.avatar:'teal'};
    this.rig.setRiderLook(UNIFORMS[this.character.avatar]);
    this.emitNow();
  }

  setCameraView(view:RoleCamera):void {
    if(!['first','third','bird'].includes(view)||!['playing','paused'].includes(this.phase))return;
    this.cameraChoice=view;this.cameraMode=view==='first'?'first':view==='bird'?'elevated':'chase';
    this.orbitYaw=0;this.orbitYawT=0;this.orbitPitchT=0.18;this.orbitZoomT=1;
    this.syncBodyVisibility();this.snapCameraBehind();this.emitNow();
  }
  private syncBodyVisibility():void {
    const first=this.cameraChoice==='first'&&this.phase!=='title'&&this.phase!=='receipt';
    this.rig.rider.group.visible=!(first&&this.role==='rider');
    if(this.mission?.customerRig)this.mission.customerRig.root.visible=!(first&&this.role==='customer');
  }
  private resetCourier():void {
    resetCourierConversation();this.courierCtrl?.abort();this.courierCtrl=null;this.courierRoute=[];this.courierTarget=null;
    this.courierStage='waiting';this.courierStatus='';this.bufferedUntil=-1;this.rankedWaiting=false;
    this.lastSource='local';
  }

  startCustomerShift():void {
    if(this.phase!=='title')return;
    this.role='customer';this.resetCourier();this.challengeActive=false;this.challengeRef=null;this.incomingChallenge=null;this.rush=null;this.receipt=null;this.personalMarkers=[];
    const def=MISSION_BY_ID.two_blue_gates;
    this.beginMission({template:def,mode:'career',seed:'customer-two-gates',autoPickup:true,teleportHub:true,snapCamera:true});
    const m=this.mission;if(!m)return;
    m.customerPos={...m.place.standSpot};m.customerState='at_stand';const curb=nearestRoad(m.customerPos.x,m.customerPos.z);m.customerYaw=Math.atan2(curb.px-m.customerPos.x,curb.pz-m.customerPos.z);
    if(m.customerRig){m.customerRig.root.position.set(m.customerPos.x,PED_Y,m.customerPos.z);m.customerRig.root.rotation.y=m.customerYaw;}
    m.history=[{role:'rider',text:'I have your parcel. Both houses have blue gates. What do you see outside yours?'}];
    this.courierStatus='The courier is waiting for a clue. Describe something that sets your gate apart.';
    this.ticker=null;this.snapCameraBehind();this.syncBodyVisibility();this.emitNow();
  }

  sendCustomerClue(input:string):void {
    const m=this.mission;if(this.role!=='customer'||!m||this.phase!=='playing'||this.deliveryAnim||this.phonePending)return;
    const message=input.trim().slice(0,400);if(!message)return;
    const serial=m.serial, candidates=gateCandidates(), history=m.history.slice(-12);
    const ctrl=new AbortController();this.courierCtrl=ctrl;this.phonePending=true;this.rankedWaiting=true;m.phoneCalls++;
    m.history.push({role:'customer',text:message});this.courierStatus='Courier is reading your clue…';this.emitNow();
    const finish=(result:{candidateId:string|null;message:string;provider:RoleView['provider']})=>{
      if(ctrl.signal.aborted||this.disposed||this.mission?.serial!==serial||this.role!=='customer'||this.courierCtrl!==ctrl)return;
      this.courierCtrl=null;this.phonePending=false;this.rankedWaiting=false;this.lastSource=result.provider;
      const place=result.candidateId&&candidates.some(p=>p.id===result.candidateId)?PLACE_FACTS[result.candidateId]:null;
      this.courierStatus=result.message;
      if(place){const route=streetRoute(this.veh,place.standSpot,m.blockEdges);
        if(route){this.courierRoute=route;this.courierTarget=place.key;this.courierStage='enroute';}
        else this.courierStatus='The approach is blocked. Can you describe another landmark?';}
      m.history.push({role:'rider',text:this.courierStatus,provider:result.provider});this.audio.speechBubble();
      this.ticker={id:this.uiId++,from:'Courier',text:this.courierStatus,until:this.clockTime+5};this.emitNow();
    };
    void decideCourierRoute({message,candidates,previousCandidateId:this.courierTarget,history},ctrl.signal).then(finish).catch(()=>finish({candidateId:null,message:'Radio cut out. Please send your clue again.',provider:'local'}));
  }

  private stepCustomer(dt:number,m:RuntimeMission):void {
    const k=this.keys, cp=m.customerPos;
    if(!this.phoneOpen&&!this.mapOpen&&!this.typing){
      const turn=Number(k.left||k.touchLeft)-Number(k.right||k.touchRight);
      m.customerYaw=wrapAngle(m.customerYaw+turn*2.7*dt);
      const walk=Number(k.forward||k.touchForward)-Number(k.back||k.touchBack);
      const nx=cp.x+Math.sin(m.customerYaw)*walk*3.8*dt,nz=cp.z+Math.cos(m.customerYaw)*walk*3.8*dt;
      const oldX=cp.x,oldZ=cp.z;
      if(walk&&dist2(nx,nz,m.place.standSpot.x,m.place.standSpot.z)<=12&&!this.world.blockers.some(b=>{
        const dx=nx-b.x,dz=nz-b.z,c=Math.cos(b.yaw),s=Math.sin(b.yaw);
        return b.h>0.6&&Math.abs(dx*c-dz*s)<b.hw+0.13&&Math.abs(dx*s+dz*c)<b.hd+0.13;})){cp.x=nx;cp.z=nz;}
      if(m.customerRig){m.customerRig.root.position.set(cp.x,PED_Y,cp.z);m.customerRig.root.rotation.y=m.customerYaw;animateHuman(m.customerRig,dt,Math.hypot(cp.x-oldX,cp.z-oldZ)>.0001,this.simTime);
        if(m.waveT>0){m.customerRig.armR.rotation.z=2.25+Math.sin(this.simTime*10)*.25;m.waveT=Math.max(0,m.waveT-dt);}}
    }
    const move=advanceCourier(this.veh,this.courierRoute,dt*6.7);
    this.veh.x=move.x;this.veh.z=move.z;this.veh.speed=move.distance/dt;
    if(move.heading!==null)this.veh.heading=move.heading;
    this.veh.wheelSpin+=move.distance/0.27;this.updateVehicleRig(dt);
    if(this.courierStage==='enroute'&&!this.courierRoute.length){this.veh.speed=0;this.courierStage='nearby';this.audio.horn();
      this.courierStatus=this.courierTarget===m.targetKey?'I am outside your gate. Come close and accept the parcel.':'I am at the other blue gate. Which landmark did I miss?';
      m.history.push({role:'rider',text:this.courierStatus});this.emitNow();}
    if(!this.rankedWaiting&&!this.deliveryAnim)m.elapsed+=dt;
    const last=m.route[m.route.length-1];if(!last||dist2(last.x,last.z,this.veh.x,this.veh.z)>1.2)m.route.push({x:this.veh.x,z:this.veh.z});
    m.travelled+=move.distance;
    if(this.deliveryAnim){this.updateDeliveryAnim(dt);if(!this.mission)return;}
    this.updateAmbient(dt);
  }

  private partnerPresent=false;
  setPartnerPresent(on:boolean):void{this.partnerPresent=on&&this.role==='rider'&&this.phase==='playing';this.emitNow();}
  getPartnerCard():{name:string;home:string;lastQuestion?:string;cues:{key:string;label:string;text:string}[]}|null {
    const m=this.mission;if(!this.partnerPresent||this.role!=='rider'||!m||this.phase!=='playing'||!m.hasPackage)return null;
    const p=m.place;
    const lm=p.nearbyLandmarkIds.map(i=>LANDMARKS[i]?.name).find(Boolean);
    const feature=p.vehicle&&p.vehicle.toLowerCase()!=='none'?p.vehicle:p.clues[0]||p.exteriorColor+' building';
    return {name:m.customer.shortName,home:p.label,lastQuestion:[...m.history].reverse().find(x=>x.role==='rider')?.text,cues:[
      {key:'landmark',label:'Landmark',text:lm?'Look for '+lm+' near my street.':'Look for '+p.roadName+'.'},
      {key:'building',label:'Facade',text:'Look for the '+p.exteriorColor+' exterior, near '+p.roadName+'.'},
      {key:'detail',label:'Street detail',text:'A clue by the entrance: '+feature+'.'},
      {key:'wave',label:'Come outside & wave',text:'I will step outside and wave.'}]};
  }
  partnerSignal(key:string):boolean {
    const m=this.mission,card=this.getPartnerCard(),cue=card?.cues.find(c=>c.key===key);
    if(!m||!cue||this.deliveryAnim)return false;
    m.history.push({role:'customer',text:cue.text,source:'partner'});this.ticker={id:this.uiId++,from:'Partner · '+m.customer.shortName,text:cue.text,until:this.clockTime+6};
    if(key==='wave'){this.startComeOutside(m);m.waveT=3.4;}
    if(!this.phoneOpen)this.unread=Math.min(99,this.unread+1);
    this.audio.speechBubble();this.emitNow();return true;
  }

  private container: HTMLElement;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private canvas: HTMLCanvasElement;
  private world: WorldHandles;
  private audio: AudioEngine;
  private brain: CustomerBrain;
  private rig: VehicleRig;
  private roadY = 0.012;
  private phase: Phase = 'title';
  private mode: GameMode = 'career';
  private noMap = false;
  private mission: RuntimeMission | null = null;
  private receipt: ReceiptData | null = null;
  private incomingChallenge: IncomingChallenge | null = null;
  private challengeActive = false;
  private challengeRef: ChallengeRef | null = null;
  private lastPlan: MissionPlan | null = null;
  private rush: RushState | null = null;
  private missionSerial = 0;
  private uiId = 1;

  private progress: ProgressState;
  private discoveredLandmarks: Set<string>;
  private discoveredRoads: Set<string>;
  private personalMarkers: PersonalMarker[] = [];
  private markerId = 1;

  private veh: VehicleState;
  private keys: Keys = { forward: false, back: false, left: false, right: false, handbrake: false, touchForward: false, touchBack: false, touchLeft: false, touchRight: false, touchBrake: false };
  private typing = false;
  private phoneOpen = false;
  private phonePending = false;
  private unread = 0;
  private mapOpen = false;
  private waveT = 0;
  private interactArmT = 0;
  private deliveryAnim: DeliveryAnim | null = null;
  private packageMesh: THREE.Group;
  private marker: THREE.Sprite;
  private markerMaterial: THREE.SpriteMaterial;
  private markerKey = '';
  private markerTextures = new Map<string, THREE.CanvasTexture>();

  private ticker: (Ticker & { until: number }) | null = null;
  private toast: (Toast & { until: number }) | null = null;
  private rushCard: (RushCard & { until: number }) | null = null;

  private bubbles: BubbleEntry[] = [];
  private peds: PedAgent[] = [];
  private traffic: TrafficAgent[] = [];
  private dust: DustParticle[] = [];
  private dustTimer = 0;
  private featureCooldown: number[] = ROAD_FEATURES.map(() => 0);

  private cameraMode: 'chase' | 'elevated' | 'first' = 'chase';
  private orbitYaw = 0; private orbitYawT = 0;
  private orbitPitch = 0.18; private orbitPitchT = 0.18;
  private orbitZoom = 1; private orbitZoomT = 1;
  private camLook = new THREE.Vector3();
  private dragging = false;
  private lastPointer = { x: 0, y: 0 };
  private lastOrbitInput = -10;
  private viewYaw = 0;
  private shake = 0;
  private headlight: THREE.SpotLight;

  private acc = 0;
  private lastFrame = 0;
  private simTime = 0;
  private clockTime = 0;
  private lastEmit = 0;
  private raf = 0;
  private disposed = false;
  private commerce = 0.35;

  private mapRoadsView: MapRoadView[];
  private mapLandmarksView: MapLandmarkView[];

  private snapshot: GameSnapshot;
  private listeners = new Set<() => void>();

  // bound handlers
  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundBlur: () => void;
  private boundResize: () => void;
  private boundPointerDown: (e: PointerEvent) => void;
  private boundPointerMove: (e: PointerEvent) => void;
  private boundPointerUp: (e: PointerEvent) => void;
  private boundWheel: (e: WheelEvent) => void;
  private resizeObs: ResizeObserver | null = null;

  constructor(container: HTMLElement, audio = new AudioEngine()) {
    this.container = container;
    this.progress = loadProgress();
    this.audio = audio;
    this.audio.setVolumes(this.progress.audio);
    this.audio.setMuted(!!this.progress.audio.muted);
    this.brain = new CustomerBrain();
    this.discoveredLandmarks = new Set<string>([...LANDMARK_LIST.filter((l) => l.knownAtStart).map((l) => l.id), ...this.progress.discoveredLandmarks.filter((id) => !!LANDMARKS[id])]);
    this.discoveredRoads = new Set<string>([...BASE_ROAD_IDS, ...this.progress.discoveredRoads.filter((id) => !!ROAD_BY_ID[id])]);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(56, 1, 0.12, 760);
    this.renderer = new THREE.WebGLRenderer({ antialias: !this.lowDetail, powerPreference: 'high-performance', stencil: false });
    this.renderer.setPixelRatio(this.lowDetail ? 0.7 : Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.shadowMap.enabled = !this.lowDetail;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.canvas = this.renderer.domElement;
    this.canvas.className = 'game-canvas';
    container.appendChild(this.canvas);

    this.world = buildWorld(this.scene);
    this.world.setProgress(this.progress.deliveries, this.nextCareerOrderNo());
    this.world.setNight(false);
    this.world.setBlocked(false);

    this.mapRoadsView = ROADS.map((r) => ({ id: r.id, name: r.name, shortName: r.shortName, points: r.points.map((p) => ({ x: p.x, z: p.z })), width: r.width, kind: r.kind, ring: r.id.startsWith('ring_seg_') }));
    this.mapLandmarksView = LANDMARK_LIST.map((l) => ({ id: l.id, name: l.name, type: l.type, icon: l.icon, position: { x: l.position.x, z: l.position.z } }));

    const paint = this.selectedPaint();
    this.rig = createDeliveryVehicle(paint);
    this.rig.root.position.set(HUB.spawn.x, this.roadY, HUB.spawn.z);
    this.rig.root.rotation.y = HUB.spawn.heading;
    this.scene.add(this.rig.root);
    this.veh = {
      x: HUB.spawn.x, z: HUB.spawn.z, heading: HUB.spawn.heading, speed: 0, steer: 0, lean: 0,
      bounce: 0, bounceVel: 0, wheelSpin: 0, boostTime: 0, boostCooldown: 0, skid: 0, brakeAmount: 0, throttleAmount: 0,
      accelSmooth: 0, roadId: 'hub_access', rough: 0.25, commerceTarget: 0.35,
    };
    this.rig.root.position.y = this.roadY;
    this.headlight = new THREE.SpotLight('#ffdfad', 0, 34, 0.62, 0.55, 1.2);
    this.headlight.position.set(0, 0.95, 0.62);
    const hlTarget = new THREE.Object3D();
    hlTarget.position.set(0, 0.2, 13);
    this.rig.base.bob.add(this.headlight, hlTarget);
    this.headlight.target = hlTarget;

    this.packageMesh = this.makePackageMesh();
    this.markerMaterial = new THREE.SpriteMaterial({ map: makeMarkerTexture('E · interact'), transparent: true, depthTest: false, depthWrite: false, toneMapped: false });
    this.marker = new THREE.Sprite(this.markerMaterial);
    this.marker.scale.set(2.7, 0.7, 1);
    this.marker.renderOrder = 40;
    this.marker.visible = false;
    this.scene.add(this.marker);
    this.buildDustPool();
    this.buildPeds();
    this.buildTraffic();
    this.resetTraffic('title');

    this.snapshot = null as unknown as GameSnapshot;
    this.emitNow();

    // listeners
    this.boundKeyDown = (e) => this.onKeyDown(e);
    this.boundKeyUp = (e) => this.onKeyUp(e);
    this.boundBlur = () => this.clearKeys();
    this.boundResize = () => this.onResize();
    this.boundPointerDown = (e) => this.onPointerDown(e);
    this.boundPointerMove = (e) => this.onPointerMove(e);
    this.boundPointerUp = (e) => this.onPointerUp(e);
    this.boundWheel = (e) => this.onWheel(e);
    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('blur', this.boundBlur);
    document.addEventListener('visibilitychange',this.hidden);
    window.addEventListener('resize', this.boundResize);
    this.canvas.addEventListener('pointerdown', this.boundPointerDown);
    this.canvas.addEventListener('pointermove', this.boundPointerMove);
    this.canvas.addEventListener('pointerup', this.boundPointerUp);
    this.canvas.addEventListener('pointercancel', this.boundPointerUp);
    this.canvas.addEventListener('wheel', this.boundWheel, { passive: false });
    const anyGesture = () => this.audio.init();
    window.addEventListener('pointerdown', anyGesture, { capture: true, passive: true });
    window.addEventListener('keydown', anyGesture, { capture: true });
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObs = new ResizeObserver(() => this.onResize());
      this.resizeObs.observe(container);
    }
    this.onResize();
    this.lastFrame = performance.now();
    this.lastEmit = this.lastFrame;
    this.updateTitleCamera();
    this.audio.update(0, this.audioVehicleState(), this.audioAmbientState());
    this.emitNow();

    // provider probe never blocks gameplay; the local simulation is available immediately
    void this.brain.probe().then(() => { this.emitNow(); }).catch(() => { /* local mode */ });

    this.raf = requestAnimationFrame(this.frame);
  }

  /* ================================================================ */
  /* Public API used by React                                         */
  /* ================================================================ */

  readonly subscribe = (cb: () => void): (() => void) => {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  };

  readonly getSnapshot = (): GameSnapshot => this.snapshot;

  startShift(mode: GameMode): void {
    if (this.phase !== 'title') return;
    this.audio.init();
    this.role='rider';this.partnerPresent=false;this.resetCourier();this.mode = mode;
    this.noMap = mode === 'nomap';
    this.challengeActive = false;
    this.challengeRef = null;
    this.incomingChallenge = null;
    this.rush = null;
    this.receipt = null;
    this.rushCard = null;
    this.ticker = null;
    this.toast = null;
    this.personalMarkers = [];
    if (mode === 'daily') { this.startDaily(todaySeed(), false); return; }
    if (mode === 'rush') { this.startRush(); return; }
    const template = this.pickCareerTemplate();
    this.beginMission({
      template, mode, seed: `career-${template.id}`, autoPickup: false, teleportHub: true,
      snapCamera: false, noMapOverride: this.noMap,
    });
  }

  startChallenge(): void {
    const ch = this.incomingChallenge;
    if (!ch || this.phase !== 'title') return;
    this.audio.init();
    this.challengeActive = true;
    this.role='rider';this.resetCourier();this.partnerPresent=false;this.challengeRef = { targetTime: ch.targetTime, targetCalls: ch.targetCalls, targetDistance:ch.targetDistance };
    this.incomingChallenge = null;
    this.receipt = null; this.rush = null; this.rushCard = null; this.ticker = null; this.toast = null; this.personalMarkers = [];
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('c');
      window.history.replaceState({}, '', url.toString());
    } catch { /* ignore */ }
    if (ch.mode === 'daily') {
      const plan = dailyPlan(ch.seed);
      const template = MISSION_BY_ID[plan.templateId] ?? MISSION_BY_ID[ch.missionId] ?? MISSIONS[0];
      this.mode = 'daily';
      this.noMap = false;
      this.beginMission({
        template, mode: 'daily', seed: plan.seed, dailySeed: plan.seed, condition: plan.condition, blockEdges: template.blockEdges,
        packageName: plan.packageName, autoPickup: false, teleportHub: true, snapCamera: false,
      });
    } else {
      const template = MISSION_BY_ID[ch.missionId] ?? MISSIONS[0];
      this.mode = ch.mode;
      this.noMap = ch.mode==='nomap';
      this.beginMission({
        template, mode: ch.mode, noMapOverride:this.noMap, tuning:ch.tuning??0, seed: ch.seed, condition: template.condition, blockEdges: template.blockEdges,
        packageName: template.packageName, autoPickup: false, teleportHub: true, snapCamera: false,
      });
    }
  }

  nextDelivery(): void {
    if (this.phase !== 'receipt') return;
    if(this.role==='customer'){this.returnToTitle();this.startCustomerShift();return;}
    this.audio.init();
    const r = this.receipt;
    if (!r) return;
    if (r.mode === 'daily') {
      this.startDaily(r.dailySeed ?? todaySeed(), true);
      return;
    }
    if (r.mode === 'rush') {
      this.rush = null;
      this.receipt = null;
      this.startRush();
      return;
    }
    this.mode = r.mode === 'nomap' ? 'nomap' : 'career';
    this.noMap = r.mode === 'nomap';
    this.challengeActive = false;
    this.challengeRef = null;
    this.rush = null;
    this.receipt = null;
    const template = this.pickCareerTemplate();
    this.beginMission({ template, mode: this.mode, seed: `career-${template.id}`, autoPickup: false, teleportHub: true, snapCamera: true, noMapOverride: this.noMap });
  }

  restartMission(): void {
    if(this.role==='customer'){this.returnToTitle();this.startCustomerShift();return;}
    this.audio.init();
    this.clearKeys();
    this.phoneOpen = false;
    this.mapOpen = false;
    this.phonePending = false;
    this.unread = 0;
    this.typing = false;
    this.clearBubbles();
    if (this.mode === 'rush' || this.rush) {
      this.restartAsRush();
      return;
    }
    if (this.receipt?.mode === 'daily' || this.mode === 'daily') {
      const seed = this.receipt?.dailySeed ?? this.mission?.dailySeed ?? this.lastPlan?.dailySeed ?? todaySeed();
      this.startDaily(seed, true);
      return;
    }
    if (this.lastPlan) {
      const plan = this.lastPlan;
      this.lastPlan = plan;
      this.beginMission({ ...plan, teleportHub: true, snapCamera: true });
      return;
    }
    this.returnToTitle();
  }

  private restartAsRush(): void {
    this.removeCustomerActors();
    this.mission = null;
    this.rush = null;
    this.receipt = null;
    this.phase = 'title';
    this.startShift('rush');
  }

  /** Internal restart used when the receipt/pause screen is active; bypasses the title-only guard. */
  returnToTitle(): void {
    this.resetCourier();this.role='rider';this.partnerPresent=false;this.cameraChoice='third';this.cameraMode='chase';this.rig.rider.group.visible=true;this.audio.setPaused(false);
    this.phase = 'title';
    this.mode = 'career';
    this.noMap = false;
    this.challengeActive = false;
    this.challengeRef = null;
    this.lastPlan = null;
    this.incomingChallenge = null;
    this.receipt = null;
    this.rush = null;
    this.rushCard = null;
    this.ticker = null;
    this.toast = null;
    this.phoneOpen = false;
    this.phonePending = false;
    this.unread = 0;
    this.mapOpen = false;
    this.typing = false;
    this.deliveryAnim = null;
    this.packageMesh.visible = false;
    this.marker.visible = false;
    this.clearBubbles();
    this.removeCustomerActors();
    this.mission = null;
    this.clearKeys();
    this.world.setNight(false);
    this.world.setBlocked(false);
    this.resetVehicleAtHub();
    this.resetTraffic('title');
    this.world.setProgress(this.progress.deliveries, this.nextCareerOrderNo());
    this.audio.update(0, this.audioVehicleState(), this.audioAmbientState());
    this.saveProgress();
    this.emitNow();
  }

  pauseGame(): void {
    if (this.phase !== 'playing') return;
    this.phase = 'paused';this.bufferedUntil=-1;this.audio.setPaused(true);this.clearKeys();
    this.phoneOpen = false;
    this.mapOpen = false;
    this.typing = false;
    this.keys.handbrake = true;
    this.audio.update(0, { ...this.audioVehicleState(), engineOn: false }, this.audioAmbientState());
    this.emitNow();
  }

  resumeGame(): void {
    if (this.phase !== 'paused') return;
    this.phase = 'playing';this.audio.setPaused(false);this.audio.init();
    this.keys.handbrake = false;
    this.acc = 0;
    this.lastFrame = performance.now();
    this.emitNow();
  }

  togglePhone(): void {
    if (this.phase !== 'playing') return;
    if (this.phoneOpen) {
      this.phoneOpen = false;
      this.typing = false;
      this.emitNow();
      return;
    }
    if (!this.mission) return;
    this.mapOpen = false;
    this.clearKeys();this.bufferedUntil=-1;this.phoneOpen = true;
    this.unread = 0;
    this.typing = false;
    // Count accepted outgoing questions, not opening or re-reading the conversation.
    this.audio.init();
    this.audio.phoneRing();
    window.setTimeout(() => { if (this.phoneOpen) this.audio.callConnect(); }, 320);
    if (this.mission.def.moving && !this.mission.movingTriggered && this.mission.customerState === 'home') {
      this.startIqbalMove(false);
    } else if (this.mission.def.moving && !this.mission.movingTriggered && this.mission.customerState !== 'walking' && this.mission.customerState !== 'at_shop') {
      this.startIqbalMove(false);
    }
    this.emitNow();
  }

  closePhone(): void {
    if (!this.phoneOpen) return;
    this.phoneOpen = false;
    this.typing = false;
    this.emitNow();
  }

  toggleMap(): void {
    if (this.phase !== 'playing') return;
    if (this.mapOpen) { this.mapOpen = false; this.emitNow(); return; }
    if (this.noMap) {
      this.showToast('info', 'No Map challenge', 'Map is switched off. Trust the landmarks, sound and the customer.');
      return;
    }
    if (this.phoneOpen) { this.phoneOpen = false; this.typing = false; }
    this.clearKeys();this.bufferedUntil=-1;this.mapOpen = true;
    this.audio.init();
    this.emitNow();
  }

  closeMap(): void {
    if (!this.mapOpen) return;
    this.mapOpen = false;
    this.emitNow();
  }

  closeOverlays(): boolean {
    if (this.mapOpen) { this.mapOpen = false; this.emitNow(); return true; }
    if (this.phoneOpen) { this.phoneOpen = false; this.typing = false; this.emitNow(); return true; }
    return false;
  }

  setTyping(on: boolean): void {
    this.typing = on;
    if (on) this.clearKeys(false);
  }

  sendMessage(raw: string): void {
    if (this.phase !== 'playing' || !this.phoneOpen) return;
    if(this.role==='customer'){this.sendCustomerClue(raw);return;}
    const m = this.mission;
    if (!m || this.phonePending) return;
    const text = raw.trim().slice(0, 400);
    if (!text) return;
    const serial = m.serial;
    m.history.push({ role: 'rider', text });
    m.phoneCalls++;this.typing=false;
    if(this.partnerPresent){this.audio.speechBubble();this.emitNow();return;}
    this.phonePending = true;this.rankedWaiting=true;
    this.typing = false;
    this.emitNow();
    const share = this.buildShare(m, text);
    const ctx = this.makeAskContext(m, share);
    const historyBefore: ChatMsg[] = m.history.slice(0, -1);
    this.audio.speechBubble();
    void this.brain.ask(text, ctx, historyBefore)
      .then((reply) => this.onAgentReply(serial, reply))
      .catch(() => this.onAgentReply(serial, this.fallbackAgentReply(m)));
  }

  // Independent of keyboard and on-screen holds, including when a controller leaves.
  private wheel: { steer: number; gas: number; brake: number; reverse: boolean; handbrake: boolean } | null = null;
  setWheel(input: GameEngine['wheel']): void {
    this.wheel = input;
  }

  setVirtualControl(name: 'forward' | 'back' | 'left' | 'right' | 'brake', on: boolean): void {
    if (this.phase !== 'playing') return;
    if (name === 'forward') this.keys.touchForward = on;
    else if (name === 'back') this.keys.touchBack = on;
    else if (name === 'left') this.keys.touchLeft = on;
    else if (name === 'right') this.keys.touchRight = on;
    else this.keys.touchBrake = on;
  }

  triggerBoost(): void {
    if(this.role==='customer')return;
    if (this.phase !== 'playing') return;
    const cool = this.rideTuning >= 6 ? 4.4 : 5.5;
    if (this.veh.boostCooldown <= 0 && this.veh.boostTime <= 0) {
      this.veh.boostTime = 1.45;
      this.veh.boostCooldown = cool;
      this.audio.pickup();
    }
  }

  pressHorn(): void {
    if (this.phase !== 'playing') return;
    this.audio.horn();
    for (const p of this.peds) {
      if (dist2(p.pos.x, p.pos.z, this.veh.x, this.veh.z) < 12) {
        p.startle = 1.2;
      }
    }
  }

  wave(): void {
    if (this.phase !== 'playing') return;
    if(this.role==='customer'&&this.mission){this.mission.waveT=2.4;this.audio.speechBubble();if(this.courierStage==='nearby')this.courierStatus=this.courierTarget===this.mission.targetKey?'I see you waving. Come close to accept the parcel.':'I cannot see you at this gate. Please describe the entrance.';this.emitNow();return;}
    this.waveT = 1.7;
    if (this.mission && this.customerPresent(this.mission) && dist2(this.mission.customerPos.x, this.mission.customerPos.z, this.veh.x, this.veh.z) < 18) {
      this.mission.waveT = 2.2;
    }
  }

  interact(): void {
    if (this.phase !== 'playing' || this.deliveryAnim) return;
    const m = this.mission;
    if (!m) return;
    if(this.role==='customer'){if(this.roleView().canHandover){this.courierStage='delivered';this.startDeliveryAnim(m);}else{this.showToast('info','Meet the courier',this.courierStage==='nearby'?'Walk to the courier at the correct gate before accepting.':'Guide the courier to your gate before accepting the parcel.');}return;}
    this.bufferedUntil=this.simTime+0.16;
    if (!m.hasPackage) {
      if (dist2(this.veh.x, this.veh.z, HUB.pickupPoint.x, HUB.pickupPoint.z) <= HUB.pickupRadius) {
        m.hasPackage = true;this.bufferedUntil=-1;m.route=[{x:this.veh.x,z:this.veh.z}];m.elapsed=0;m.travelled=0;m.uturns=0;m.headingSamples=[];
        this.audio.pickup();
        this.showToast('good', 'Parcel collected', 'The parcel is in your bag. Find the customer’s door.');
        this.emitNow();
      }
      return;
    }
    if (this.customerPresent(m)) {
      const d = dist2(this.veh.x, this.veh.z, m.customerPos.x, m.customerPos.z);
      if (d <= DELIVER_RADIUS) {
        if (Math.abs(this.veh.speed) <= DELIVER_SPEED_LIMIT) {
          this.startDeliveryAnim(m);
        } else {
          this.showToast('info', 'Stop at the gate', 'Brake beside the customer, then hand over the parcel.');
        }
        return;
      }
    }
    this.tryWrongHouse(m);
  }

  recoverVehicle(): void {
    if (this.phase !== 'playing' || this.deliveryAnim) return;
    if(this.role==='customer'&&this.mission){this.mission.customerPos={...this.mission.place.standSpot};this.recovered=true;this.clearKeys();this.snapCameraBehind();this.showToast('info','Back at your door','Describe the gate or the vehicle outside to guide the courier.');return;}
    this.recovered=true;
    const nr = nearestRoad(this.driverSafe.x, this.driverSafe.z);
    const f = ROAD_BY_ID[nr.road.id];
    const a = f.points[nr.segIndex];
    const b = f.points[nr.segIndex + 1];
    const tx = (b.x - a.x) / Math.hypot(b.x - a.x, b.z - a.z);
    const tz = (b.z - a.z) / Math.hypot(b.x - a.x, b.z - a.z);
    const nx = a.x + (b.x - a.x) * nr.t;
    const nz = a.z + (b.z - a.z) * nr.t;
    const dir = Math.sin(this.veh.heading) * tx + Math.cos(this.veh.heading) * tz;
    this.veh.x = nx; this.veh.z = nz;
    this.veh.heading = Math.atan2(tx * (dir < 0 ? -1 : 1), tz * (dir < 0 ? -1 : 1));
    this.veh.speed = 0; this.veh.steer = 0; this.veh.lean = 0; this.veh.skid = 0; this.veh.bounce = 0; this.veh.bounceVel = 0;
    this.veh.speed = 0;
    this.waveT = 0;
    this.shake = 0;
    this.clearKeys();
    this.bufferedUntil=-1;this.snapCameraBehind();this.showToast('info','Back on the road','Returned to your last safe lane. This run is marked assisted.');
    this.emitNow();
  }

  toggleCameraMode(): void {
    if (this.phase !== 'playing' && this.phase !== 'paused') return;
    this.setCameraView(this.cameraChoice==='third'?'first':this.cameraChoice==='first'?'bird':'third');
    this.orbitYawT = 0; this.orbitPitchT = 0.18; this.orbitZoomT = 1;
    this.emitNow();
  }

  recenterCamera(): void {
    this.orbitYawT = 0; this.orbitYaw = 0; this.orbitPitchT = 0.18; this.orbitPitch = 0.18; this.orbitZoomT = 1; this.orbitZoom = 1;
    this.lastOrbitInput = this.clockTime;
    if (this.phase === 'playing') {
      // snap once so recenter is immediate and predictable
      this.updateCamera(0.0001, true);
    }
  }

  addPersonalMarker(x: number, z: number): void {
    this.personalMarkers.push({ id: this.markerId++, x: clamp(x, -100, 96), z: clamp(z, -88, 82) });
    this.showToast('info', 'Street marked', 'You marked this spot on your paper map.');
    this.emitNow();
  }

  clearPersonalMarkers(): void {
    this.personalMarkers = [];
    this.emitNow();
  }

  setAudioVolume(kind: 'master' | 'music' | 'sfx', value: number): void {
    this.progress.audio[kind] = clamp(value, 0, 1);
    this.audio.setVolumes(this.progress.audio);
    this.audio.setMuted(!!this.progress.audio.muted);
    this.saveProgress();
    this.emitNow();
  }

  setMuted(muted: boolean): void {
    this.progress.audio.muted = muted;
    this.audio.setMuted(muted);
    this.saveProgress();
    this.emitNow();
  }

  selectPaint(id: string): void {
    const unlockedIds = SCOOTER_COLORS.filter((c) => c.unlockAt <= this.progress.deliveries).map((c) => c.id);
    if (!unlockedIds.includes(id)) return;
    this.progress.selectedPaint = id;
    this.applyPaintToVehicle();
    this.saveProgress();
    this.emitNow();
  }

  resetProgress(): void {
    this.progress = defaultProgress();
    this.discoveredLandmarks = new Set(LANDMARK_LIST.filter((l) => l.knownAtStart).map((l) => l.id));
    this.discoveredRoads = new Set(BASE_ROAD_IDS);
    this.personalMarkers = [];
    this.applyPaintToVehicle();
    this.world.setProgress(0, this.nextCareerOrderNo());
    this.audio.init();
    this.saveProgress();
    this.emitNow();
  }

  setIncomingChallengeToken(token: string | null): void {
    if (!token) return;
    const p = decodeChallenge(token);
    if (!p) return;
    let title = '';
    let kicker = '';
    if (p.mode === 'daily') {
      const plan = dailyPlan(p.seed);
      const t = MISSION_BY_ID[plan.templateId];
      if (!t) return;
      title = t.title;
      kicker = `Daily challenge · ${p.seed}`;
    } else {
      const t = MISSION_BY_ID[p.m];
      if (!t) return;
      title = t.title;
      kicker = p.mode==='nomap'?'No Map challenge':'Career challenge';
    }
    this.incomingChallenge = { mode: p.mode, missionId: p.m, seed: p.seed, targetTime: p.t, targetCalls: p.calls, targetDistance:p.d, tuning:p.tuning, title, kicker };
    this.emitNow();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('blur', this.boundBlur);
    document.removeEventListener('visibilitychange',this.hidden);this.courierCtrl?.abort();this.brain.resetConversation();
    window.removeEventListener('resize', this.boundResize);
    this.canvas.removeEventListener('pointerdown', this.boundPointerDown);
    this.canvas.removeEventListener('pointermove', this.boundPointerMove);
    this.canvas.removeEventListener('pointerup', this.boundPointerUp);
    this.canvas.removeEventListener('pointercancel', this.boundPointerUp);
    this.canvas.removeEventListener('wheel', this.boundWheel);
    this.resizeObs?.disconnect();
    this.audio.dispose();
    for (const b of this.bubbles) { b.material.dispose(); b.texture.dispose(); }
    this.bubbles = [];
    this.ink?.dispose();
    this.renderer.dispose();
    if (this.canvas.parentElement === this.container) this.container.removeChild(this.canvas);
    this.listeners.clear();
  }

  /* ================================================================ */
  /* Progression / garage                                             */
  /* ================================================================ */

  private selectedPaint() {
    const available = SCOOTER_COLORS.filter((c) => c.unlockAt <= this.progress.deliveries);
    return available.find((c) => c.id === this.progress.selectedPaint) ?? available[0];
  }

  private applyPaintToVehicle(): void {
    const p = this.selectedPaint();
    this.rig.setPaint({ body: p.body, panel: p.panel, accent: p.accent });
  }

  private saveProgress(): void {
    try {
      this.progress.discoveredLandmarks = [...this.discoveredLandmarks];
      this.progress.discoveredRoads = [...this.discoveredRoads];
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(this.progress));
    } catch { /* storage may be unavailable in private mode */ }
  }

  private nextCareerOrderNo(): string {
    const t = this.pickCareerTemplate();
    return t.orderNo;
  }

  private pickCareerTemplate(): MissionTemplate {
    const n = MISSIONS.length;
    for (let k = 0; k < n; k++) {
      const idx = (this.progress.careerIndex + k) % n;
      if (MISSIONS[idx].unlockDeliveries <= this.progress.deliveries) return MISSIONS[idx];
    }
    return MISSIONS[0];
  }

  private advanceCareerIndex(completedTemplateId: string): void {
    const idx = MISSIONS.findIndex((m) => m.id === completedTemplateId);
    if (idx < 0) return;
    const n = MISSIONS.length;
    for (let k = 1; k <= n; k++) {
      const j = (idx + k) % n;
      if (MISSIONS[j].unlockDeliveries <= this.progress.deliveries) {
        this.progress.careerIndex = j;
        return;
      }
    }
    this.progress.careerIndex = (idx + 1) % n;
  }

  private pickRushTemplate(): MissionTemplate {
    const pool = MISSIONS.filter((m) => m.rushEligible && m.condition === 'day' && m.unlockDeliveries <= this.progress.deliveries);
    const usable = this.rush && pool.length > 1 ? pool.filter((m) => m.id !== this.rush?.lastTemplateId) : pool;
    const list = usable.length ? usable : pool;
    return list[Math.floor(Math.random() * list.length)] ?? MISSIONS[0];
  }

  /* ================================================================ */
  /* Session and mission setup                                        */
  /* ================================================================ */

  private startDaily(seed: string, fromReceipt: boolean): void {
    this.mode = 'daily';
    this.noMap = false;
    this.challengeActive = false;
    this.challengeRef = null;
    this.rush = null;
    this.rushCard = null;
    this.receipt = null;
    this.ticker = null;
    this.toast = null;
    this.personalMarkers = [];
    const plan = dailyPlan(seed);
    const template = MISSION_BY_ID[plan.templateId] ?? MISSIONS[0];
    this.beginMission({
      template, mode: 'daily', seed: plan.seed, dailySeed: plan.seed, condition: plan.condition, blockEdges: template.blockEdges,
      packageName: plan.packageName, autoPickup: false, teleportHub: true, snapCamera: fromReceipt,
    });
  }

  private startRush(): void {
    this.mode = 'rush';
    this.noMap = false;
    this.challengeActive = false;
    this.challengeRef = null;
    this.incomingChallenge = null;
    this.receipt = null;
    this.rushCard = null;
    this.ticker = null;
    this.toast = null;
    this.personalMarkers = [];
    this.rush = {
      timeLeft: RUSH_SECONDS, drops: 0, coinsEarned: 0, xpEarned: 0, starsSum: 0, calls: 0, wrongGates: 0, wrongTurns: 0,
      log: [], unlockedPaints: [], unlockedPerks: [], levelUp: false, lastTemplateId: null,
    };
    const template = this.pickRushTemplate();
    this.beginMission({
      template, mode: 'rush', seed: `rush-${template.id}`, condition: template.condition, blockEdges: template.blockEdges,
      packageName: template.packageName, autoPickup: true, teleportHub: true, snapCamera: false,
    });
  }

  private beginMission(plan: MissionPlan): void {
    this.brain.resetConversation();const serial = ++this.missionSerial;
    const template = plan.template;
    const mode = plan.mode;
    this.rideTuning=mode==='daily'?0:Math.min(6,Math.max(0,plan.tuning??this.progress.deliveries));
    const cond = plan.condition ?? template.condition;
    const blockEdges = plan.blockEdges ?? template.blockEdges ?? [];
    const targetKey = template.targetKey;
    const place = PLACE_FACTS[targetKey];
    const customer = CUSTOMERS[template.customerId];
    this.bufferedUntil=-1;this.recovered=false;this.rankedWaiting=false;this.safeSampleAt=-1;
    const isRushNext = mode === 'rush' && this.rush !== null && !plan.teleportHub;
    if (!isRushNext) {
      // fresh entry into a delivery (or the first rush drop)
      this.removeCustomerActors();
      this.mission = null;
      this.receipt = null;
      this.rushCard = null;
      this.phoneOpen = false;
      this.mapOpen = false;
      this.phonePending = false;
      this.unread = 1;
      this.typing = false;
      this.clearKeys();
      this.clearBubbles();
    }
    this.mode = mode;
    this.noMap = plan.noMapOverride ?? (mode === 'nomap');
    this.phase = 'playing';this.audio.setPaused(false);
    this.lastPlan = plan;
    const m: RuntimeMission = {
      def: template, orderNo: plan.orderNo ?? template.orderNo, title: plan.titleTemplate ?? template.title,
      packageName: plan.packageName ?? template.packageName, addressLine: template.addressLine, landmarkHint: template.landmarkHint,
      instructions: template.instructions, initialMessage: template.initialMessage, customer, targetKey, place,
      serial, elapsed: 0, parSeconds: template.parSeconds, hasPackage: plan.autoPickup, history: [],
      phoneCalls: 0, search: { x: template.searchCenter.x, z: template.searchCenter.z, r: template.searchRadius },
      blockEdges, condition: cond, seed: plan.seed, dailySeed: plan.dailySeed,
      customerRig: null, customerState: 'home', customerPos: { ...place.homeSpot }, customerFrom: { ...place.homeSpot },
      customerTo: { ...place.standSpot }, comeT: 0, customerYaw: 0, waveT: 0, greetedNear: false, movingTriggered: false,
      walkPts: [], walkIdx: 0, decoyRig: null, wrongAddressAttempts: 0, lastWrongKey: '', lastWrongAt: -10,
      travelled: 0, route: [{ x: this.veh.x, z: this.veh.z }], lastRouteAt: 0, uturns: 0, lastUturnAt: -10,
      headingSamples: [], lastHeadingSampleT: 0,
    };
    m.history.push({ role: 'customer', text: template.initialMessage });
    this.mission = m;
    this.phoneOpen = false;
    this.mapOpen = false;
    this.phonePending = false;
    this.deliveryAnim = null;
    this.packageMesh.visible = false;
    this.marker.visible = false;
    this.typing = false;

    if (mode === 'rush' && !this.rush) {
      this.rush = {
        timeLeft: RUSH_SECONDS, drops: 0, coinsEarned: 0, xpEarned: 0, starsSum: 0, calls: 0, wrongGates: 0, wrongTurns: 0,
        log: [], unlockedPaints: [], unlockedPerks: [], levelUp: false, lastTemplateId: null,
      };
    }
    if (mode === 'rush' && this.rush) this.rush.lastTemplateId = template.id;
    if (mode !== 'rush') this.rush = null;

    this.world.setNight(cond === 'night');
    this.world.setBlocked(blockEdges.includes(SPECIALS.barrier.blockedEdge));
    this.headlight.intensity = cond === 'night' ? 60 : 0;
    this.world.setProgress(this.progress.deliveries, template.orderNo);

    if (plan.teleportHub) {
      this.resetVehicleAtHub();
      this.resetTraffic(plan.seed);
      this.veh.speed = 0; this.veh.steer = 0; this.veh.lean = 0;
      if (plan.snapCamera) this.snapCameraBehind(); else this.orbitYawT = 0;
    } else {
      this.veh.speed = 0; this.veh.steer = 0; this.veh.lean = 0; this.veh.bounce = 0; this.veh.bounceVel = 0;
    }
    this.orbitYawT = 0; this.orbitPitchT = 0.18; this.orbitZoomT = 1;
    this.lastOrbitInput = this.clockTime;
    this.waveT = 0;
    this.driverSafe={x:this.veh.x,z:this.veh.z,heading:this.veh.heading};m.route=[{x:this.veh.x,z:this.veh.z}];
    this.spawnCustomerForMission(m);this.syncBodyVisibility();
    if (targetKey === 'place_blue_gate_27') this.spawnDecoyForM1(m);
    this.ticker = { id: this.uiId++, from: customer.shortName, text: template.initialMessage, until: this.clockTime + 5.5 };
    this.toast = null;
    this.world.setProgress(this.progress.deliveries, template.orderNo);
    this.acc = 0;
    this.lastFrame = performance.now();
    this.audio.init();
    this.applyPaintToVehicle();
    this.emitNow();
  }

  private resetVehicleAtHub(): void {
    this.veh.x = HUB.spawn.x; this.veh.z = HUB.spawn.z; this.veh.heading = HUB.spawn.heading;
    this.veh.speed = 0; this.veh.steer = 0; this.veh.lean = 0; this.veh.bounce = 0; this.veh.bounceVel = 0;
    this.veh.boostTime = 0; this.veh.boostCooldown = 0; this.veh.skid = 0; this.veh.wheelSpin = 0;
    this.rig.root.position.set(this.veh.x, this.roadY, this.veh.z);
    this.rig.root.rotation.y = this.veh.heading;
    this.rig.lean.rotation.z = 0; this.rig.bob.rotation.x = 0; this.rig.bob.position.y = 0;
  }

  private spawnCustomerForMission(m: RuntimeMission): void {
    if (m.customerRig) this.scene.remove(m.customerRig.root);
    const rig = createHuman({ asset:'resident_'+m.customer.id, kind: m.customer.profile, look:this.role==='customer'?{...m.customer.look,top:UNIFORMS[this.character.avatar].jacket}:m.customer.look });
    const p = m.place;
    m.customerPos = { ...p.homeSpot };
    m.customerFrom = { ...p.homeSpot };
    m.customerTo = { ...p.standSpot };
    m.customerYaw = Math.atan2(p.standSpot.x - p.homeSpot.x, p.standSpot.z - p.homeSpot.z);
    rig.root.position.set(m.customerPos.x, PED_Y, m.customerPos.z);
    rig.root.rotation.y = m.customerYaw;
    rig.root.scale.setScalar(Math.max(0.9, rig.look.height ?? 1) * 0.94);
    this.scene.add(rig.root);
    m.customerRig = rig;
    m.customerState = 'home'; m.waveT = 0; m.comeT = 0; m.greetedNear = false;
  }

  private spawnDecoyForM1(m: RuntimeMission): void {
    const dec = PLACE_FACTS.place_blue_gate_14;
    const rig = createHuman({ asset:'neighbour', kind: 'aunty', look: { ...CUSTOMERS.mrs_verma.look, top: '#7e9f83', bottom: '#b26d45', accessory: 'bindi' } });
    rig.root.position.set(dec.homeSpot.x, PED_Y, dec.homeSpot.z);
    rig.root.rotation.y = Math.atan2(dec.standSpot.x - dec.homeSpot.x, dec.standSpot.z - dec.homeSpot.z);
    rig.root.scale.setScalar(0.92);
    this.scene.add(rig.root);
    m.decoyRig = rig;
  }

  private removeCustomerActors(): void {
    const m = this.mission;
    if (m) {
      if (m.customerRig) this.scene.remove(m.customerRig.root);
      if (m.decoyRig) this.scene.remove(m.decoyRig.root);
      m.customerRig = null; m.decoyRig = null;
    }
  }

  private makePackageMesh(): THREE.Group {
    const g = new THREE.Group();
    const paper = lam('#b98653');
    addMesh(g, GEO.box, paper, 0, 0, 0, 0.36, 0.27, 0.3, 0, 0, 0, true);
    addMesh(g, GEO.box, lam('#f1e2c4'), 0, 0.035, 0, 0.105, 0.275, 0.305, 0, 0, 0, false);
    addMesh(g, GEO.box, lam('#e0752d'), 0, 0.14, 0, 0.105, 0.012, 0.305, 0, 0, 0, false);
    const label = new THREE.MeshBasicMaterial({ map: textPlate('DAAK', '#f4e6cb', '#b34c2d', { w: 256, h: 128 }), toneMapped: false });
    addMesh(g, GEO.plane, label, 0, -0.015, 0.153, 0.2, 0.105, 1, 0, 0, 0, false);
    addMesh(g, GEO.plane, label, 0, -0.015, -0.153, 0.2, 0.105, 1, 0, Math.PI, 0, false);
    g.visible = false;
    this.scene.add(g);
    return g;
  }

  /* ================================================================ */
  /* Inputs and pointer orbit                                         */
  /* ================================================================ */

  private clearKeys(clearTouch = true): void {
    this.wheel = null;
    this.keys.forward = false; this.keys.back = false; this.keys.left = false; this.keys.right = false; this.keys.handbrake = false;
    if (clearTouch) {
      this.keys.touchForward = false; this.keys.touchBack = false; this.keys.touchLeft = false; this.keys.touchRight = false; this.keys.touchBrake = false;
    }
  }

  private onKeyDown(e: KeyboardEvent): void {
    const target = e.target as HTMLElement | null;
    if(e.metaKey||e.ctrlKey||e.altKey)return;
    if(target?.closest?.('button,select,[role=button]')&&['Space','Enter','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))return;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
    if (this.typing) return;
    const code = e.code;
    const handled = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight', 'KeyH', 'KeyQ', 'KeyE', 'KeyF', 'KeyM', 'KeyV', 'KeyZ', 'KeyX', 'KeyB', 'KeyC', 'KeyR', 'Escape', 'Enter'];
    if (!handled.includes(code)) return;
    if (this.phase !== 'title') e.preventDefault();
    if (code === 'Escape') {
      if (this.closeOverlays()) return;
      if (this.phase === 'paused') { this.resumeGame(); return; }
      if (this.phase === 'playing') {
        if (this.phonePending) return;
        this.pauseGame(); return;
      }
      return;
    }
    if (this.phase !== 'playing') return;
    if (e.repeat) return;
    switch (code) {
      case 'KeyW': case 'ArrowUp': this.keys.forward = true; break;
      case 'KeyS': case 'ArrowDown': this.keys.back = true; break;
      case 'KeyA': case 'ArrowLeft': this.keys.left = true; break;
      case 'KeyD': case 'ArrowRight': this.keys.right = true; break;
      case 'Space': this.keys.handbrake = true; break;
      case 'ShiftLeft': case 'ShiftRight': this.triggerBoost(); break;
      case 'KeyH': this.pressHorn(); break;
      case 'KeyQ': this.togglePhone(); break;
      case 'KeyE': this.interact(); break;
      case 'KeyF': this.wave(); break;
      case 'KeyM': this.toggleMap(); break;
      case 'KeyZ': this.setCameraView('third'); break;
      case 'KeyX': this.setCameraView('first'); break;
      case 'KeyB': this.setCameraView('bird'); break;
      case 'KeyV': this.toggleCameraMode(); break;
      case 'KeyC': this.recenterCamera(); break;
      case 'KeyR': this.recoverVehicle(); break;
      default: break;
    }
  }

  private onKeyUp(e: KeyboardEvent): void {
    switch (e.code) {
      case 'KeyW': case 'ArrowUp': this.keys.forward = false; break;
      case 'KeyS': case 'ArrowDown': this.keys.back = false; break;
      case 'KeyA': case 'ArrowLeft': this.keys.left = false; break;
      case 'KeyD': case 'ArrowRight': this.keys.right = false; break;
      case 'Space': this.keys.handbrake = false; break;
      default: break;
    }
  }

  private onPointerDown(e: PointerEvent): void {
    if (this.phase !== 'playing') return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    this.dragging = true;
    this.lastPointer.x = e.clientX; this.lastPointer.y = e.clientY;
    this.lastOrbitInput = this.clockTime;
    try { this.canvas.setPointerCapture(e.pointerId); } catch { /* ignore */ }
  }

  private onPointerMove(e: PointerEvent): void {
    if (!this.dragging || this.phase !== 'playing') return;
    const dx = e.clientX - this.lastPointer.x;
    const dy = e.clientY - this.lastPointer.y;
    this.lastPointer.x = e.clientX; this.lastPointer.y = e.clientY;
    this.orbitYawT = clamp(this.orbitYawT - dx * 0.0048, -2.7, 2.7);
    this.orbitPitchT = clamp(this.orbitPitchT + dy * 0.0026, -0.18, 0.72);
    this.lastOrbitInput = this.clockTime;
  }

  private onPointerUp(e: PointerEvent): void {
    this.dragging = false;
    this.lastOrbitInput = this.clockTime;
    try { this.canvas.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
  }

  private onWheel(e: WheelEvent): void {
    if (this.phase !== 'playing') return;
    e.preventDefault();
    this.orbitZoomT = clamp(this.orbitZoomT + Math.sign(e.deltaY) * 0.06, 0.82, 1.24);
    this.lastOrbitInput = this.clockTime;
  }

  private onResize(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = Math.max(0.4, w / Math.max(1, h));
    this.camera.updateProjectionMatrix();
  }

  /* ================================================================ */
  /* Physics and movement                                             */
  /* ================================================================ */

  private onRoadAt(x: number, z: number): { on: boolean; roadId: string; centerDist: number } {
    const info = nearestRoad(x, z);
    const inYard = x >= HUB.yard.x1 + 0.42 && x <= HUB.yard.x2 - 0.42 && z >= HUB.yard.z1 + 0.42 && z <= HUB.yard.z2 - 0.42;
    if (inYard) return { on: true, roadId: 'hub_yard', centerDist: info.d };
    return { on: info.d <= info.road.width / 2 - 0.41, roadId: info.road.id, centerDist: info.d };
  }

  private canStand(x: number, z: number, withTraffic = true): boolean {
    const r = this.onRoadAt(x, z);
    if (!r.on) return false;
    const m = this.mission;
    if (m && m.blockEdges.includes('mochi_lane:1')) {
      for (const o of SPECIALS.barrier.obstacles) if (dist2(x, z, o.x, o.z) < o.r + 0.46) return false;
    }
    if (withTraffic) {
      for (const a of this.traffic) {
        // A braking auto can enter our clearance circle. Allow only motion
        // away from it until separated, without accepting this as a safe pose.
        const next = dist2(x,z,a.x,a.z);
        if (next < a.radius + .55 && next <= dist2(this.veh.x,this.veh.z,a.x,a.z)) return false;
      }
    }
    return true;
  }

  private tryMove(dx: number, dz: number): 'ok' | 'slide' | 'blocked' {
    const x = this.veh.x; const z = this.veh.z;
    if (this.canStand(x + dx, z + dz, true)) { this.veh.x += dx; this.veh.z += dz; return 'ok'; }
    const best = (Math.min(Math.abs(dx), Math.abs(dz)) > 1e-5) ? (Math.abs(dx) > Math.abs(dz) ? 'x' : 'z') : 'none';
    if (best === 'x' && this.canStand(x + dx, z, true)) { this.veh.x += dx; return 'slide'; }
    if (best === 'z' && this.canStand(x, z + dz, true)) { this.veh.z += dz; return 'slide'; }
    if (Math.abs(dx) > 1e-5 && this.canStand(x + dx, z, true)) { this.veh.x += dx; return 'slide'; }
    if (Math.abs(dz) > 1e-5 && this.canStand(x, z + dz, true)) { this.veh.z += dz; return 'slide'; }
    return 'blocked';
  }

  private updateVehiclePhysics(dt: number): void {
    const m = this.mission;
    if (!m) return;
    const k = this.keys;
    const controllable = !this.mapOpen && !this.typing && !this.deliveryAnim;
    const wheel = controllable ? this.wheel : null;
    const gas = controllable && (k.forward || k.touchForward) ? 1 : wheel?.gas ?? 0;
    const wantFwd = gas > 0;
    const wantBack = controllable && (k.back || k.touchBack || wheel?.reverse);
    const wantLeft = controllable && (k.left || k.touchLeft);
    const wantRight = controllable && (k.right || k.touchRight);
    const wantBrake = controllable && (k.handbrake || k.touchBrake || wheel?.handbrake);
    const v = this.veh;
    const poth = this.rideTuning;
    const boost = v.boostTime > 0 && v.boostCooldown > 0;
    let top = (12.2 * (poth >= 2 ? 1.04 : 1) * (1 - v.rough * 0.11)) * (boost ? 1.3 : 1);
    const accel = 7.4 * (poth >= 2 ? 1.06 : 1) * (boost ? 1.65 : 1);
    const handbrakeF = wantBrake ? 1 : 0;
    let speed = v.speed;

    if (wantFwd) {
      if (speed < -0.25) speed += 15 * gas * dt;
      else speed += accel * gas * dt * (1 - Math.max(0, speed) / top * 0.55);
    }
    if (wantBack) {
      if (speed > 0.3) speed -= 15.5 * dt;
      else speed -= 5.4 * dt;
    }
    if (!wantFwd && !wantBack) {
      const dec = (1.7 + Math.abs(speed) * 0.28 + v.rough * 0.9) * dt;
      speed -= Math.sign(speed) * Math.min(Math.abs(speed), dec);
    }
    const braking = wantBrake ? 1 : wheel?.brake ?? 0;
    if (braking) speed -= Math.sign(speed) * Math.min(Math.abs(speed), 10.5 * braking * dt);
    if (this.deliveryAnim) speed -= Math.sign(speed) * Math.min(Math.abs(speed), 24 * dt);
    speed = clamp(speed, -4.2, top);

    const steerIn = wantLeft || wantRight ? Number(wantLeft) - Number(wantRight) : -(wheel?.steer ?? 0);
    v.steer += (steerIn - v.steer) * (1 - Math.exp(-dt * 9));
    const maxSteer = 0.62 * (1 + (poth >= 4 ? 0.08 : 0)) * (1 + handbrakeF * 0.4);
    const steerAngle = v.steer * maxSteer * (1 / (1 + Math.abs(speed) * 0.105));
    const yawRate = Math.abs(speed) < 0.04 ? 0 : (speed * Math.tan(steerAngle) / 1.9) * (1 + handbrakeF * 0.24 * Math.min(1, Math.abs(speed) / 6));
    v.heading = wrapAngle(v.heading + yawRate * dt);

    const dx = Math.sin(v.heading) * speed * dt;
    const dz = Math.cos(v.heading) * speed * dt;
    const res = this.tryMove(dx, dz);
    if (res === 'blocked') {
      const impact = Math.abs(speed);
      if (impact > 1.2) {
        v.speed = -speed * 0.2;
        if (impact > 2.0) {
          this.audio.collision(clamp(impact / 10, 0.25, 1));
          this.veh.bounceVel -= clamp(impact * 0.12, 0, 1.1);
          this.shake = Math.min(0.22, this.shake + impact * 0.013);
        }
      } else {
        v.speed = 0;
      }
    } else {
      if (res === 'slide') speed *= 1 - 0.65 * dt * 6;
      v.speed = speed;
    }
    if (res !== 'blocked') v.speed = clamp(speed, -4.2, top);
    v.skid += ((handbrakeF > 0.5 && Math.abs(v.speed) > 3.5 ? 1 : 0) - v.skid) * (1 - Math.exp(-dt * 8));
    v.brakeAmount += ((wantBack ? 1 : 0) * (v.speed > 0.2 ? 1 : 0) + braking * 0.8 - v.brakeAmount) * (1 - Math.exp(-dt * 10));
    v.throttleAmount += (gas - v.throttleAmount) * (1 - Math.exp(-dt * 7));
    v.accelSmooth += (((v.speed - this.lastSpeedForAccel) / dt) - v.accelSmooth) * (1 - Math.exp(-dt * 6));
    this.lastSpeedForAccel = v.speed;
    v.boostTime = Math.max(0, v.boostTime - dt);
    v.boostCooldown = Math.max(0, v.boostCooldown - dt);
    v.wheelSpin += v.speed * dt / 0.285;
    v.lean += (-v.steer * clamp(v.speed / top, -1, 1) * 0.3 - v.lean) * (1 - Math.exp(-dt * 8));
    v.bounceVel += (-58 * v.bounce - 9.5 * v.bounceVel) * dt;
    v.bounce += v.bounceVel * dt;

    // route / surface
    const nr = nearestRoad(v.x, v.z);
    const on = this.onRoadAt(v.x, v.z);
    v.roadId = on.roadId;
    v.rough = on.roadId === 'hub_yard' ? 0.3 : nr.road.kind === 'lane' ? 0.46 : 0.16;
    if (on.on) {
      v.commerceTarget = /bazaar_(west|east)|market_lane/.test(nr.road.id) ? 0.95 : /ring_seg/.test(nr.road.id) ? 0.5 : /hub_access|south_road/.test(nr.road.id) ? 0.45 : 0.26;
    }

    // potholes and speed breakers
    for (let i = 0; i < ROAD_FEATURES.length; i++) {
      this.featureCooldown[i] = Math.max(0, this.featureCooldown[i] - dt);
      const f = ROAD_FEATURES[i];
      if (this.featureCooldown[i] > 0 || Math.abs(v.speed) < 1.6) continue;
      if (dist2(v.x, v.z, f.x, f.z) > f.r) continue;
      this.featureCooldown[i] = 0.85;
      const strength = clamp(Math.abs(v.speed) / 10, 0.25, 1);
      if (f.type === 'pothole') {
        v.bounceVel -= 1.5 * strength;
        v.speed *= 0.93;
        this.shake = Math.min(0.2, this.shake + 0.055);
        this.audio.bump(0.55 + strength * 0.35);
      } else {
        v.bounceVel -= 0.95 * strength;
        v.speed *= 0.89;
        this.shake = Math.min(0.16, this.shake + 0.034);
        this.audio.bump(0.4 + strength * 0.25);
      }
      this.emitDust(6, true);
    }

  }

  private lastSpeedForAccel = 0;

  private updateVehicleRig(dt: number): void {
    const v = this.veh;
    const rig = this.rig;
    rig.root.position.set(v.x, this.roadY + 0.0, v.z);
    rig.root.rotation.y = v.heading;
    rig.lean.rotation.z = v.lean;
    const time = this.simTime;
    const idle = Math.abs(v.speed) < 0.6 && !this.deliveryAnim ? Math.sin(time * 41) * 0.0022 : 0;
    rig.bob.position.y = v.bounce + idle;
    rig.bob.rotation.x = clamp(-v.accelSmooth * 0.009 + v.brakeAmount * 0.03, -0.045, 0.065);
    rig.base.frontWheel.rotation.x = v.wheelSpin;
    rig.base.rearWheel.rotation.x = v.wheelSpin;
    rig.base.fork.rotation.y = v.steer * 0.36;
    rig.base.fork.position.y = 0.3 + Math.sin(v.wheelSpin * 2.1) * 0.0 + v.bounce * 0.22;
    const braking = v.brakeAmount > 0.2 || (this.keys.handbrake && Math.abs(v.speed) > 0.4);
    rig.base.tailMat.color.setHex(braking ? 0xff5c2e : 0x7c1717);
    rig.base.tailGlowMat.opacity += ((braking ? 0.95 : 0) - rig.base.tailGlowMat.opacity) * (1 - Math.exp(-dt * 14));
    rig.base.headMat.color.setHex(this.mission?.condition === 'night' || this.world.night ? 0xfff4cf : 0xffedc0);

    // rider: look around when stopped, wave on F, hand over a parcel with E
    const rider = rig.rider;
    const stopped = Math.abs(v.speed) < 0.5;
    const headTarget = stopped && !this.deliveryAnim ? Math.sin(time * 0.7) * 0.46 : v.steer * 0.11;
    rider.head.rotation.y += (headTarget - rider.head.rotation.y) * (1 - Math.exp(-dt * 4.5));
    rider.head.rotation.x = Math.sin(time * 1.3) * 0.012 - v.accelSmooth * 0.004;
    rider.torso.rotation.z = -v.lean * 0.35;
    rider.torso.rotation.x = 0.12 + v.accelSmooth * 0.009;
    if (this.waveT > 0) this.waveT = Math.max(0, this.waveT - dt);
    if (this.interactArmT > 0) this.interactArmT = Math.max(0, this.interactArmT - dt);
    const waveAmt = clamp(this.waveT / 0.28, 0, 1);
    const giveAmt = clamp(this.interactArmT / 0.25, 0, 1);
    const armR = rider.armR;
    const restX = rider.armRrest.x; const restZ = rider.armRrest.z;
    const targetX = giveAmt > 0 ? restX - 0.62 * giveAmt : restX;
    const targetZ = waveAmt > 0 ? restZ + (2.0 - restZ) * waveAmt : restZ - 0.28 * giveAmt;
    armR.rotation.x += (targetX - armR.rotation.x) * (1 - Math.exp(-dt * 14));
    armR.rotation.z += (targetZ + (waveAmt > 0.05 ? Math.sin(time * 12) * 0.28 * waveAmt : 0) - armR.rotation.z) * (1 - Math.exp(-dt * 16));
  }

  private emitDust(count = 1, boost = false): void {
    let emitted = 0;
    for (const p of this.dust) {
      if (emitted >= count) break;
      if (p.life > 0) continue;
      const side = (Math.random() - 0.5) * 0.7;
      const back = -0.72 - Math.random() * 0.25;
      const fx = Math.sin(this.veh.heading); const fz = Math.cos(this.veh.heading);
      const rx = Math.cos(this.veh.heading); const rz = -Math.sin(this.veh.heading);
      p.sprite.position.set(this.veh.x + fx * back + rx * side, 0.18 + Math.random() * 0.1, this.veh.z + fz * back + rz * side);
      p.vx = (Math.random() - 0.5) * (boost ? 1.3 : 0.7);
      p.vy = 0.25 + Math.random() * 0.35;
      p.vz = (Math.random() - 0.5) * (boost ? 1.3 : 0.7);
      p.maxLife = (boost ? 0.95 : 0.65) + Math.random() * 0.35;
      p.life = p.maxLife;
      p.size = (boost ? 0.65 : 0.45) + Math.random() * 0.45;
      p.material.opacity = 0;
      p.sprite.visible = true;
      p.sprite.scale.set(p.size, p.size, 1);
      emitted++;
    }
  }

  private updateDust(dt: number): void {
    for (const p of this.dust) {
      if (p.life <= 0) continue;
      p.life -= dt;
      const age = 1 - p.life / p.maxLife;
      if (p.life <= 0) { p.sprite.visible = false; continue; }
      p.sprite.position.x += p.vx * dt;
      p.sprite.position.y += p.vy * dt * (1 - age);
      p.sprite.position.z += p.vz * dt;
      const s = p.size * (0.7 + age * 1.6);
      p.sprite.scale.set(s, s, 1);
      p.material.opacity = Math.sin(Math.PI * Math.min(1, age * 1.05)) * 0.34;
    }
  }

  private buildDustPool(): void {
    const tex = dustTexture();
    for (let i = 0; i < 26; i++) {
      const material = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0, color: '#d6b58a', toneMapped: false });
      const sprite = new THREE.Sprite(material);
      sprite.visible = false;
      this.scene.add(sprite);
      this.dust.push({ sprite, material, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.1, size: 0.5 });
    }
  }

  /* ================================================================ */
  /* Mission logic                                                    */
  /* ================================================================ */

  private makeAskContext(m: RuntimeMission, share: RiderShare | null): AskContext {
    return {
      place: m.place, customer: m.customer, blockedEdges: m.blockEdges, condition: m.condition,
      hasPackage: m.hasPackage, riderShare: share,
    };
  }

  private buildShare(m: RuntimeMission, text: string): RiderShare | null {
    if (!isExplicitLocationShare(text)) return null;
    const p = { x: this.veh.x, z: this.veh.z };
    let lm: Landmark | null = null;
    let ld = Infinity;
    for (const l of LANDMARK_LIST) {
      const d = dist2(p.x, p.z, l.position.x, l.position.z);
      if (d < ld) { ld = d; lm = l; }
    }
    const node = nearestNode(p.x, p.z).id;
    const dTarget = dist2(p.x, p.z, m.customerPos.x, m.customerPos.z);
    return {
      landmarkId: lm && ld <= 24 ? lm.id : null,
      nodeId: node,
      distanceBand: dTarget <= 14 ? 'near' : dTarget <= 42 ? 'mid' : 'far',
    };
  }

  private fallbackAgentReply(m: RuntimeMission): AgentReply {
    return {
      message: `${m.place.clues[0] ?? 'Main apne ghar ke paas hoon.'} Koi landmark batao to rasta bata doon.`,
      action: 'ask_clarification', referenceLandmarkId: m.place.nearbyLandmarkIds[0] ?? null, targetRoadId: m.place.roadId,
      estimatedPlayerLocationId: null, confidence: 0.5, gesture: 'none', emotion: 'confused', provider: 'local',
    };
  }

  private onAgentReply(serial: number, reply: AgentReply): void {
    const m = this.mission;
    if (this.disposed || !m || m.serial !== serial || (this.phase!=='playing'&&this.phase!=='paused')) return;
    this.phonePending = false;this.rankedWaiting=false;this.lastSource=reply.provider;
    m.history.push({ role: 'customer', text: reply.message,provider:reply.provider });
    if (!this.phoneOpen) this.unread = Math.min(99, this.unread + 1);
    this.ticker = { id: this.uiId++, from: m.customer.shortName, text: reply.message, until: this.clockTime + 6.0 };
    this.audio.speechBubble();
    if (reply.action === 'come_outside' || reply.action === 'confirm_arrival') {
      if (m.customerState === 'home' && !(m.def.moving && m.movingTriggered)) this.startComeOutside(m);
      if (this.customerPresent(m) && dist2(this.veh.x, this.veh.z, m.customerPos.x, m.customerPos.z) < 26) {
        m.waveT = 3.0;
        this.audio.correctLocation();
      }
    } else if (reply.action === 'wave') {
      if (m.customerState === 'at_stand' || m.customerState === 'at_shop') m.waveT = 3.0;
    }
    if (m.customerRig && dist2(this.veh.x, this.veh.z, m.customerPos.x, m.customerPos.z) < 52) {
      this.showBubble(m.customer.shortName, reply.message, m.customerPos.x, m.customerPos.z, 2.2);
    }
    this.emitNow();
  }

  private startComeOutside(m: RuntimeMission): void {
    if (m.customerState !== 'home') return;
    if (m.def.moving && m.movingTriggered) return;
    m.customerState = 'coming_out';
    m.customerFrom = { ...m.customerPos };
    m.customerTo = { ...m.place.standSpot };
    m.comeT = 0;
    m.waveT = 0;
    m.greetedNear = false;
  }

  private updateCustomer(dt: number): void {
    const m = this.mission;
    if (!m) return;
    const rig = m.customerRig;
    if (!rig) return;
    const cp = m.customerPos;
    const dPlayer = dist2(this.veh.x, this.veh.z, cp.x, cp.z);
    let moving = false;
    if (m.waveT > 0) m.waveT = Math.max(0, m.waveT - dt);
    switch (m.customerState) {
      case 'home': {
        if (!(m.def.moving && m.movingTriggered) && dPlayer < 16 && !this.mapOpen) this.startComeOutside(m);
        break;
      }
      case 'coming_out': {
        const from = m.customerFrom; const to = m.customerTo;
        const len = Math.max(0.05, dist2(from.x, from.z, to.x, to.z));
        m.comeT += (dt * 2.0) / len;
        const e = clamp(m.comeT, 0, 1);
        const eased = e * e * (3 - 2 * e);
        cp.x = from.x + (to.x - from.x) * eased; cp.z = from.z + (to.z - from.z) * eased;
        m.customerYaw = Math.atan2(to.x - from.x, to.z - from.z);
        moving = true;
        if (e >= 1) {
          m.customerState = 'at_stand';
          m.waveT = 3.2;
          moving = false;
          this.onCustomerArrived(m);
        }
        break;
      }
      case 'walking': {
        moving = true;
        let remaining = dt * 2.35;
        let guard = 0;
        while (remaining > 0.0001 && guard++ < 5) {
          if (m.walkIdx >= m.walkPts.length) {
            m.customerState = 'at_shop'; m.waveT = 3.2; moving = false;
            this.onIqbalArrived(m);
            break;
          }
          const target = m.walkPts[m.walkIdx];
          const d = dist2(cp.x, cp.z, target.x, target.z);
          if (d <= remaining) {
            cp.x = target.x; cp.z = target.z;
            remaining -= d;
            m.walkIdx++;
            if (m.walkIdx >= m.walkPts.length) {
              m.customerState = 'at_shop'; m.waveT = 3.2; moving = false;
              this.onIqbalArrived(m);
              break;
            }
          } else {
            m.customerYaw = Math.atan2(target.x - cp.x, target.z - cp.z);
            cp.x += ((target.x - cp.x) / d) * remaining;
            cp.z += ((target.z - cp.z) / d) * remaining;
            remaining = 0;
          }
        }
        break;
      }
      case 'at_stand':
      case 'at_shop': {
        if (dPlayer < 13) {
          const targetYaw = Math.atan2(this.veh.x - cp.x, this.veh.z - cp.z);
          m.customerYaw = wrapAngle(m.customerYaw + wrapAngle(targetYaw - m.customerYaw) * (1 - Math.exp(-dt * 2.8)));
          if (dPlayer < 8 && m.waveT <= 0.02 && !m.greetedNear) { m.greetedNear = true; m.waveT = 2.6; }
        } else if (dPlayer > 14) {
          m.greetedNear = false;
        }
        break;
      }
    }
    rig.root.position.set(cp.x, PED_Y, cp.z);
    rig.root.rotation.y = m.customerYaw;
    animateHuman(rig, dt, moving, this.simTime);
    if (m.customerState === 'at_stand' || m.customerState === 'at_shop') {
      if (m.waveT > 0) {
        rig.armR.rotation.x = -0.1;
        rig.armR.rotation.z = 2.15 + Math.sin(this.simTime * 10) * 0.26;
        rig.body.position.y = Math.abs(Math.sin(this.simTime * 6.5)) * 0.04;
        rig.torso.rotation.x = 0.03;
      } else {
        rig.armR.rotation.z = 0.08;
      }
    } else {
      rig.armR.rotation.z = 0.08;
    }
    if (m.decoyRig) {
      const dr = m.decoyRig;
      if (dr.armR.rotation.x === 0) dr.armR.rotation.x = 0;
      animateHuman(dr, dt, false, this.simTime + 1.7);
      const d = dist2(this.veh.x, this.veh.z, decoyPos().x, decoyPos().z);
      if (d < 12) {
        const ty = Math.atan2(this.veh.x - dr.root.position.x, this.veh.z - dr.root.position.z);
        dr.root.rotation.y = wrapAngle(dr.root.rotation.y + wrapAngle(ty - dr.root.rotation.y) * (1 - Math.exp(-dt * 2)));
      }
    }
  }

  private onCustomerArrived(m: RuntimeMission): void {
    const line = arrivalLine(m.customer);
    m.history.push({ role: 'customer', text: line });
    if (!this.phoneOpen) this.unread = Math.min(99, this.unread + 1);
    this.ticker = { id: this.uiId++, from: m.customer.shortName, text: line, until: this.clockTime + 5.5 };
    this.audio.speechBubble();
    if (dist2(this.veh.x, this.veh.z, m.customerPos.x, m.customerPos.z) < 46) this.showBubble(m.customer.shortName, line, m.customerPos.x, m.customerPos.z, 2.25, 4.2);
    if (this.phoneOpen) this.audio.messagePop();
    this.emitNow();
  }

  private onIqbalArrived(m: RuntimeMission): void {
    const line = 'Aa gaya main! Rahul General Store ke saamne khada hoon, Bazaar Road ke south side pe.';
    m.history.push({ role: 'customer', text: line });
    if (!this.phoneOpen) this.unread = Math.min(99, this.unread + 1);
    this.ticker = { id: this.uiId++, from: m.customer.shortName, text: line, until: this.clockTime + 6.0 };
    this.showToast('info', 'Iqbal is waiting', 'Meet him in front of Rahul General Store. Call if you need another landmark.');
    if (dist2(this.veh.x, this.veh.z, m.customerPos.x, m.customerPos.z) < 46) this.showBubble(m.customer.shortName, line, m.customerPos.x, m.customerPos.z, 2.25, 4.2);
    this.emitNow();
  }

  private startIqbalMove(fromTimer: boolean): void {
    const m = this.mission;
    if (!m || !m.def.moving || m.movingTriggered) return;
    m.movingTriggered = true;
    const shop = PLACE_FACTS.place_iqbal_shop;
    m.place = shop; m.targetKey = 'place_iqbal_shop';
    const dest = shop.standSpot;
    m.walkPts = [{ ...IQBAL_WALK.mid }, { x: -56.0, z: 1.5 }, { x: dest.x, z: dest.z }];
    m.walkIdx = 0;
    m.customerFrom = { ...m.customerPos };
    m.customerTo = { x: dest.x, z: dest.z };
    m.customerState = 'walking';
    m.search = { x: dest.x, z: dest.z, r: 28 };
    if (fromTimer) {
      const line = 'Bhaiya, main nikal gaya hoon! Rahul General Store ke saamne milo — Bazaar Road ke south side pe.';
      m.history.push({ role: 'customer', text: line });
      if (!this.phoneOpen) this.unread = Math.min(99, this.unread + 1);
      this.ticker = { id: this.uiId++, from: m.customer.shortName, text: line, until: this.clockTime + 6.0 };
      this.audio.phoneRing();
      this.showToast('info', 'Your customer moved', 'Iqbal left home. Meet him at Rahul General Store, or call (Q).');
    }
    this.emitNow();
  }

  private customerPresent(m: RuntimeMission): boolean {
    return m.customerState === 'at_stand' || m.customerState === 'at_shop';
  }

  private startDeliveryAnim(m: RuntimeMission): void {
    this.bufferedUntil=-1;
    const cp = m.customerPos;
    const from = new THREE.Vector3(this.veh.x + Math.sin(this.veh.heading) * 0.35, 1.28, this.veh.z + Math.cos(this.veh.heading) * 0.35);
    const to = new THREE.Vector3(cp.x, 1.0, cp.z);
    this.deliveryAnim = { t: 0, dur: 0.92, from, to };
    this.packageMesh.visible = true;
    this.packageMesh.position.copy(from);
    this.packageMesh.scale.setScalar(0.8);
    this.packageMesh.rotation.set(0.2, this.veh.heading + 0.4, 0.12);
    this.interactArmT = 1.3;
    this.marker.visible = false;
    this.audio.pickup();
    m.waveT = 3.2;
    const line = deliveryLine(m.customer);
    this.showBubble(m.customer.shortName, line, cp.x, cp.z, 2.35, 2.8, 'yellow');
    this.veh.speed = Math.min(this.veh.speed, 0.4);
    this.clearKeys(false);
  }

  private updateDeliveryAnim(dt: number): void {
    const a = this.deliveryAnim;
    if (!a) return;
    a.t += dt;
    const e = clamp(a.t / a.dur, 0, 1);
    const ez = e * e * (3 - 2 * e);
    this.packageMesh.position.lerpVectors(a.from, a.to, ez);
    this.packageMesh.position.y += Math.sin(Math.PI * ez) * 0.38;
    this.packageMesh.rotation.y += dt * 1.6;
    this.packageMesh.scale.setScalar(0.8 + Math.sin(Math.PI * ez) * 0.12);
    if (e >= 1) {
      this.packageMesh.visible = false;
      this.deliveryAnim = null;
      this.finishDelivery();
    }
  }

  private updateMissionSystems(dt: number): void {
    const m = this.mission;
    if (!m) return;
    if(m.hasPackage&&!this.rankedWaiting&&!this.deliveryAnim)m.elapsed += dt;
    this.updateDiscovery();

    // Route observation starts with the parcel, not time spent walking around the depot.
    if(!m.hasPackage){this.updateMarker(m);return;}
    const last = m.route[m.route.length - 1];
    if (!last || (dist2(last.x, last.z, this.veh.x, this.veh.z) >= 2.4 && this.simTime - m.lastRouteAt > 0.12)) {
      m.route.push({ x: this.veh.x, z: this.veh.z });
      m.lastRouteAt = this.simTime;
    }
    // Ground displacement is accumulated after each actual physics step, not wheel speed.
    if (this.simTime - m.lastHeadingSampleT > 0.2) {
      m.lastHeadingSampleT = this.simTime;
      m.headingSamples.push({ t: this.simTime, h: this.veh.heading });
      while (m.headingSamples.length && this.simTime - m.headingSamples[0].t > 2.3) m.headingSamples.shift();
      const old = m.headingSamples[0];
      const delta = Math.abs(wrapAngle(this.veh.heading - old.h));
      if (delta > 2.05 && Math.abs(this.veh.speed) > 2.4 && m.elapsed - m.lastUturnAt > 2.4) {
        m.uturns++;
        m.lastUturnAt = m.elapsed;
        m.headingSamples = [{ t: this.simTime, h: this.veh.heading }];
      }
    }

    if (m.def.moving && !m.movingTriggered && m.elapsed > 22) this.startIqbalMove(true);
    this.updateCustomer(dt);
    this.updateMarker(m);

    // dust emission
    this.dustTimer -= dt;
    if (Math.abs(this.veh.speed) > 3 && (this.veh.throttleAmount > 0.4 || this.veh.skid > 0.25) && this.dustTimer <= 0) {
      this.dustTimer = this.veh.skid > 0.25 ? 0.035 : 0.085;
      this.emitDust(this.veh.skid > 0.25 ? 3 : 1, this.veh.boostTime > 0 || this.veh.skid > 0.25);
    }
    if (this.veh.boostTime > 0.9 && Math.random() < 0.35) this.emitDust(1, true);
    if (Math.abs(this.veh.speed) > 8) this.addSpeedSense();
  }

  private addSpeedSense(): void {
    // reserved for subtle speed cues; intentionally lightweight
  }

  private updateMarker(m: RuntimeMission): void {
    let label = '';
    let key = '';
    let px = 0; let py = 0; let pz = 0; let scaleY = 0.7;
    let show = false;
    if (!this.mapOpen && !this.deliveryAnim) {
      if (!m.hasPackage) {
        const d = dist2(this.veh.x, this.veh.z, HUB.pickupPoint.x, HUB.pickupPoint.z);
        if (d <= HUB.pickupRadius) { this.marker.visible = false; return; }
        else if (d <= HUB.pickupRadius + 5.5) { label = 'DAAK PARCEL COUNTER'; key = 'pickup_cold'; px = HUB.pickupPoint.x; py = 2.05; pz = HUB.pickupPoint.z; show = true; }
      }
      if (!show && m.hasPackage && this.customerPresent(m)) {
        const d = dist2(this.veh.x, this.veh.z, m.customerPos.x, m.customerPos.z);
        if (d <= DELIVER_RADIUS + 4.2) {
          const ok = d <= DELIVER_RADIUS && Math.abs(this.veh.speed) <= DELIVER_SPEED_LIMIT;
          label = ok ? 'E  ·  HAND OVER PARCEL' : (d <= DELIVER_RADIUS ? 'STOP  ·  HOLD BRAKE' : 'CUSTOMER  ·  MOVE CLOSER');
          key = ok ? 'deliver_hot' : (d <= DELIVER_RADIUS ? 'brake' : 'approach');
          px = m.customerPos.x; py = 2.3; pz = m.customerPos.z; show = true;
        }
      }
    }
    if (!show) { this.marker.visible = false; return; }
    if (this.markerKey !== key) {
      this.markerKey = key;
      let tex = this.markerTextures.get(key);
      if (!tex) { tex = makeMarkerTexture(label.replace('  ·  ', ' · ')); this.markerTextures.set(key, tex); }
      this.markerMaterial.map = tex;
      this.markerMaterial.needsUpdate = true;
      this.marker.scale.set(1.85, scaleY * .69, 1);
    }
    this.marker.position.set(px, py + Math.sin(this.simTime * 2.6) * 0.06, pz);
    this.marker.visible = true;
  }

  private tryWrongHouse(m: RuntimeMission): void {
    const p = this.veh;
    const b14 = PLACE_FACTS.place_blue_gate_14;
    const checks: { key: string; x: number; z: number; radius: number; title: string; text: string; decoyLine?: string }[] = [];
    checks.push({
      key: 'blue14', x: b14.homeSpot.x, z: b14.homeSpot.z, radius: 4.5,
      title: 'The Sharma house', text: m.targetKey === 'place_blue_gate_27' ? 'This is another blue gate. Call the customer and compare what is outside.' : 'This is not your customer’s gate. Check the street signs.',
      decoyLine: m.targetKey === 'place_blue_gate_27' ? 'We are the Sharmas, beta! The Vermas live at the other blue gate.' : 'Sharma house! Who are you looking for?',
    });
    if (m.targetKey === 'place_pink_back') {
      const pk = PLACEMENTS.pink_apartments;
      checks.push({
        key: 'pink_front', x: pk.frontX + pk.dirX * 0.9, z: pk.frontZ + pk.dirZ * 0.9, radius: 4.0,
        title: 'Front gate', text: 'Anand is at the back gate. Turn into Laxmi Kucha from South Road.',
      });
    }
    for (const c of checks) {
      if (dist2(p.x, p.z, c.x, c.z) > c.radius) continue;
      if (m.lastWrongKey === c.key && m.elapsed - m.lastWrongAt < 3.0) return;
      m.lastWrongKey = c.key; m.lastWrongAt = m.elapsed; m.wrongAddressAttempts++;
      this.showToast('warn', c.title, c.text);
      this.audio.collision(0.3);
      this.audio.speechBubble();
      if (c.key === 'blue14' && m.decoyRig && c.decoyLine) {
        const dp = b14.homeSpot;
        this.showBubble('Sharma Aunty', c.decoyLine, dp.x, dp.z, 2.15, 4.4);
      }
      this.emitNow();
      return;
    }
  }

  private updateDiscovery(): void {
    const p = this.veh;
    const nr = nearestRoad(p.x, p.z);
    if (nr.d <= nr.road.width / 2 + 2.4 && !this.discoveredRoads.has(nr.road.id)) {
      this.discoveredRoads.add(nr.road.id);
      this.audio.landmark();
      this.saveProgress();
    }
    for (const l of LANDMARK_LIST) {
      if (this.discoveredLandmarks.has(l.id)) continue;
      if (dist2(p.x, p.z, l.position.x, l.position.z) <= l.discoveryRadius) {
        this.discoveredLandmarks.add(l.id);
        this.showToast('landmark', `${this.noMap ? 'Spotted' : 'New landmark'}: ${l.name}`, this.noMap ? 'No map this shift. Remember this landmark.' : 'Added to your paper map (M).');
        this.audio.landmark();
        this.saveProgress();
        this.emitNow();
      }
    }
  }

  private finishDelivery(): void {
    const m = this.mission;
    if (!m) return;
    const template = m.def;
    const mode = this.mode;
    const freshProgressBefore = { ...this.progress };
    const oldLevel = levelInfo(this.progress.xp).level;
    const oldDeliveries = this.progress.deliveries;
    const oldPaints = new Set(SCOOTER_COLORS.filter((c) => c.unlockAt <= oldDeliveries).map((c) => c.id));
    const oldPerks = new Set(PERKS.filter((p) => p.unlockAt <= oldDeliveries).map((p) => p.name));
    const stars = this.rateDelivery(m);
    const tip = mode === 'rush' ? 0 : stars === 5 ? 18 : stars === 4 ? 9 : 0;
    const streakNext = stars >= 3 ? this.progress.streak + 1 : 0;
    const streakBonus = streakNext > 1 ? Math.min(streakNext - 1, 5) * 2 : 0;
    const payout = template.rewardBase + stars * 10 + tip + streakBonus + (mode === 'rush' ? 4 : 0);
    const xpGained = 45 + stars * 14 + (m.elapsed > m.parSeconds ? 0 : 10) + (streakNext > 1 ? 4 : 0);
    const newDeliveries = oldDeliveries + 1;
    const newXp = this.progress.xp + xpGained;
    const newCoins = this.progress.coins + payout;
    const newPaints = SCOOTER_COLORS.filter((c) => c.unlockAt <= newDeliveries && !oldPaints.has(c.id)).map((c) => ({ id: c.id, name: c.name }));
    const newPerks = PERKS.filter((p) => p.unlockAt <= newDeliveries && !oldPerks.has(p.name)).map((p) => ({ name: p.name, description: p.description }));
    const newLevelInfo = levelInfo(newXp);
    const levelUp = newLevelInfo.level > oldLevel;

    this.progress.deliveries = newDeliveries;
    this.progress.xp = newXp;
    this.progress.coins = newCoins;
    this.progress.streak = streakNext;
    this.progress.bestStreak = Math.max(this.progress.bestStreak, streakNext);

    let dailyBest: number | undefined;
    let isDailyBest = false;
    if (mode === 'daily' && m.dailySeed && !this.recovered) {
      const bestKey=TOWN_SEED+':'+m.dailySeed;const prev = this.progress.dailyBests[bestKey];
      if (!prev || beatsChallenge({distance:m.travelled,calls:m.phoneCalls,time:m.elapsed},{targetDistance:prev.distance,targetCalls:prev.calls,targetTime:prev.time})) {
        this.progress.dailyBests[bestKey] = { time: Math.round(m.elapsed * 10) / 10, calls: m.phoneCalls,distance:Math.round(m.travelled*10)/10 };
        isDailyBest = true;
      }
      dailyBest = this.progress.dailyBests[bestKey].time;
    }
    const challengeActiveHere = this.challengeActive;
    const challengeRef = this.challengeRef;
    if (this.role==='rider'&&mode !== 'daily' && mode !== 'rush' && !challengeActiveHere) this.advanceCareerIndex(template.id);
    this.challengeActive = false;
    this.challengeRef = null;
    this.saveProgress();
    this.world.setProgress(this.progress.deliveries, this.nextCareerOrderNo());

    const routeInfo = this.buildRouteInfo(m);
    const receipt: ReceiptData = {
      kind: 'delivery', role:this.role,assisted:this.recovered, mode, missionId: template.id, orderNo: m.orderNo, title: m.title, deliveryNo: this.progress.deliveries,
      customerName: m.customer.name, placeLabel: m.place.label, packageName: m.packageName,
      actualDistance: routeInfo.actualDistance, travelled: m.travelled, wrongTurns: m.uturns, wrongGates: m.wrongAddressAttempts,
      calls: m.phoneCalls, timeTaken: Math.round(m.elapsed * 10) / 10, parSeconds: m.parSeconds, late: m.elapsed > m.parSeconds,
      stars, quote: quoteFor(m.customer, stars), payout, tip, xpGained, coinsTotal: this.progress.coins, xpTotal: this.progress.xp,
      level: newLevelInfo.level, levelTitle: newLevelInfo.title, levelUp, streak: streakNext,
      unlockedPaints: newPaints, unlockedPerks: newPerks, shortestRoute: routeInfo.shortest, actualRoute: this.simplifyRoute(m.route),
      challengeLink: null, challengeResult: null, dailySeed: m.dailySeed, dailyBest, isDailyBest: mode === 'daily' ? isDailyBest : undefined,
      seed: m.seed,
    };
    if (challengeActiveHere && challengeRef && !this.recovered) {
      receipt.challengeResult = {
        active: true, ...challengeRef,
        result: beatsChallenge({distance:receipt.travelled,calls:receipt.calls,time:receipt.timeTaken},challengeRef) ? 'beat' : 'missed',
      };
    }
    if (this.role==='rider'&&mode !== 'rush'&&!this.recovered) {
      receipt.challengeLink = this.makeChallengeLink(mode, template.id, m.seed, receipt.timeTaken, m.phoneCalls,receipt.travelled);
    }
    void freshProgressBefore; void oldPerks;

    if (mode === 'rush' && this.rush) {
      const r = this.rush;
      r.drops += 1; r.coinsEarned += payout; r.xpEarned += xpGained; r.starsSum += stars;
      r.calls += m.phoneCalls; r.wrongGates += m.wrongAddressAttempts; r.wrongTurns += m.uturns;
      r.log.push({ orderNo: m.orderNo, customer: m.customer.shortName, stars, seconds: Math.round(m.elapsed), title: m.title });
      r.unlockedPaints.push(...newPaints); r.unlockedPerks.push(...newPerks); if (levelUp) r.levelUp = true;
      this.rushCard = { drop: r.drops, orderNo: m.orderNo, stars, seconds: Math.round(m.elapsed), payout, quote: quoteFor(m.customer, stars), until: this.clockTime + 2.7 };
      this.audio.successJingle(stars);
      const keepPos = { ...this.veh };
      this.phoneOpen = false; this.phonePending = false; this.unread = 0; this.mapOpen = false; this.typing = false; this.phonePending = false;
      this.deliveryAnim = null; this.packageMesh.visible = false; this.marker.visible = false;
      this.removeCustomerActors();
      this.mission = null;
      if (r.timeLeft > 0.05) {
        const nextTemplate = this.pickRushTemplate();
        this.beginMission({
          template: nextTemplate, mode: 'rush', seed: `rush-${nextTemplate.id}`, condition: nextTemplate.condition, blockEdges: nextTemplate.blockEdges,
          packageName: nextTemplate.packageName, autoPickup: true, teleportHub: false, snapCamera: false,
        });
        this.veh.x = keepPos.x; this.veh.z = keepPos.z; this.veh.heading = keepPos.heading; this.veh.speed = 0;
        this.veh.steer = 0; this.veh.lean = 0; this.veh.bounce = 0; this.veh.bounceVel = 0;
      } else {
        this.finishRushRun(r);
      }
      return;
    }

    // regular delivery: assemble the receipt experience
    this.audio.successJingle(stars);
    this.clearKeys();
    this.phoneOpen = false; this.phonePending = false; this.unread = 0; this.mapOpen = false; this.typing = false;
    this.clearBubbles();
    this.removeCustomerActors();
    this.mission = null;
    this.marker.visible = false;
    this.packageMesh.visible = false;
    this.deliveryAnim = null;
    this.lastPlan = null;
    this.receipt = receipt;
    this.phase = 'receipt';this.syncBodyVisibility();
    this.world.setNight(false);
    this.world.setBlocked(false);
    this.emitNow();
  }

  private rateDelivery(m: RuntimeMission): number {
    const par = this.mode === 'rush' ? Math.min(m.parSeconds * 0.5, 95) : m.parSeconds;
    const ratio = m.elapsed / par;
    let stars = ratio <= 0.85 ? 5 : ratio <= 1.05 ? 4 : ratio <= 1.35 ? 3 : ratio <= 1.75 ? 2 : 1;
    if (this.mode !== 'rush') {
      // Clarifying an ambiguous address is the intended mechanic, not a punishable action.
      if (m.wrongAddressAttempts >= 2 && stars > 1) stars--;
    }
    return clamp(stars, 1, 5);
  }

  private makeChallengeLink(mode: 'career' | 'daily' | 'nomap', missionId: string, seed: string, time: number, calls: number, distance:number): string {
    try {
      const payload = encodeChallenge({ v: 1, mode, m: missionId, seed, t: Math.max(.1,time), calls, tuning:this.rideTuning,d:Math.round(distance*10)/10 });
      const url = new URL(window.location.href);
      const town=TOWN_SEED;
      url.search = '';url.searchParams.set('town',town);
      url.searchParams.set('c', payload);
      return url.toString();
    } catch {
      return '';
    }
  }

  private buildRouteInfo(m: RuntimeMission): { actualDistance: number; shortest: Vec2[]; target: Vec2 } {
    const blocked = new Set(m.blockEdges);
    const origin=m.route[0]??HUB.spawn;const curb=streetRoute(origin,m.customerPos,m.blockEdges);
    if(curb?.length){const pts=[{x:origin.x,z:origin.z},...curb,{...m.customerPos}];let length=0;for(let i=1;i<pts.length;i++)length+=dist2(pts[i-1].x,pts[i-1].z,pts[i].x,pts[i].z);return {actualDistance:length,shortest:pts,target:{...m.customerPos}};}
    const path = shortestPath('hub_yard', m.place.nodeId, blocked) ?? shortestPath('j_hub', m.place.nodeId, blocked);
    const target = { x: m.customerPos.x, z: m.customerPos.z };
    if (!path) return { actualDistance: dist2(HUB.spawn.x, HUB.spawn.z, target.x, target.z), shortest: [{ x: HUB.spawn.x, z: HUB.spawn.z }, target], target };
    const pts: Vec2[] = path.nodes.map((id) => ({ x: NODES[id].x, z: NODES[id].z }));
    const last = pts[pts.length - 1];
    const actualDistance = path.distance + dist2(last.x, last.z, target.x, target.z);
    pts.push(target);
    return { actualDistance, shortest: pts, target };
  }

  private simplifyRoute(route: Vec2[]): Vec2[] {
    if (route.length <= 2) return route.map((p) => ({ ...p }));
    const out: Vec2[] = [{ ...route[0] }];
    let last = out[0];
    for (let i = 1; i < route.length - 1; i++) {
      const p = route[i];
      if (dist2(last.x, last.z, p.x, p.z) >= 3.6) { out.push({ ...p }); last = p; }
    }
    out.push({ ...route[route.length - 1] });
    return out.slice(0, 160);
  }

  private finishRushRun(r: RushState): void {
    const avg = r.drops > 0 ? Math.round(r.starsSum / r.drops) : 1;
    const levelNow = levelInfo(this.progress.xp);
    const timeUsed = RUSH_SECONDS - Math.max(0, r.timeLeft);
    const receipt: ReceiptData = {
      kind: 'rush', mode: 'rush', missionId: 'rush_hour', orderNo: 'RUSH', title: 'Rush Hour', deliveryNo: this.progress.deliveries,
      customerName: 'Shanti Nagar', placeLabel: `${r.drops} ${r.drops === 1 ? 'delivery' : 'deliveries'}`, packageName: 'A bag full of parcels',
      actualDistance: 0, travelled: 0, wrongTurns: r.wrongTurns, wrongGates: r.wrongGates, calls: r.calls, timeTaken: Math.round(timeUsed),
      parSeconds: RUSH_SECONDS, late: false, stars: avg, quote: r.drops >= 4 ? 'Paach minute mein itne drops? Shanti Nagar aapko yaad rakhega, bhaiya.' : r.drops >= 2 ? 'Theek hai, pace ban raha hai. Chai baad mein, pehle drop khatam karo.' : 'Ek drop mein hi shift khatam ho gaya? Koi baat nahi, agli baar tez nikalna.',
      payout: r.coinsEarned, tip: 0, xpGained: r.xpEarned, coinsTotal: this.progress.coins, xpTotal: this.progress.xp, level: levelNow.level, levelTitle: levelNow.title, levelUp: r.levelUp,
      streak: this.progress.streak, unlockedPaints: r.unlockedPaints, unlockedPerks: r.unlockedPerks, shortestRoute: [], actualRoute: [],
      challengeLink: null, challengeResult: null, rush: { drops: r.drops, coins: r.coinsEarned, xp: r.xpEarned, avgStars: avg, timeUsed: Math.round(timeUsed), log: r.log },
      seed: 'rush-hour',
    };
    this.rush = null;
    this.receipt = receipt;
    this.phase = 'receipt';
    this.phoneOpen = false; this.phonePending = false; this.unread = 0; this.mapOpen = false; this.typing = false;
    this.audio.timeUp();
    this.clearBubbles();
    this.removeCustomerActors();
    this.mission = null;
    this.marker.visible = false;
    this.world.setNight(false);
    this.world.setBlocked(false);
    this.emitNow();
  }

  private updateRush(dt: number): void {
    if (this.mode !== 'rush' || !this.rush || this.phase !== 'playing') return;
    if (!this.deliveryAnim&&!this.rankedWaiting) this.rush.timeLeft = Math.max(0, this.rush.timeLeft - dt);
    if (this.rush.timeLeft <= 0 && !this.deliveryAnim) {
      this.finishRushRun(this.rush);
    }
  }

  /* ================================================================ */
  /* Fixed-step gameplay / ambient update                             */
  /* ================================================================ */

  private fixedGameplay(dt: number): void {
    if (!this.mission) return;
    if(this.role==='customer'){this.stepCustomer(dt,this.mission);return;}
    const x0=this.veh.x,z0=this.veh.z;
    this.updateVehiclePhysics(dt);
    if(this.mission.hasPackage)this.mission.travelled+=dist2(x0,z0,this.veh.x,this.veh.z);
    if(this.simTime-this.safeSampleAt>1.2&&Math.abs(this.veh.speed)>1.2&&this.canStand(this.veh.x,this.veh.z,true)){this.driverSafe={x:this.veh.x,z:this.veh.z,heading:this.veh.heading};this.safeSampleAt=this.simTime;}
    if(this.bufferedUntil>=this.simTime&&!this.deliveryAnim){const m=this.mission;if(!m.hasPackage&&dist2(this.veh.x,this.veh.z,HUB.pickupPoint.x,HUB.pickupPoint.z)<=HUB.pickupRadius){this.bufferedUntil=-1;this.interact();}else if(m.hasPackage&&this.customerPresent(m)&&dist2(this.veh.x,this.veh.z,m.customerPos.x,m.customerPos.z)<=DELIVER_RADIUS&&Math.abs(this.veh.speed)<=DELIVER_SPEED_LIMIT){this.startDeliveryAnim(m);}}

    this.updateVehicleRig(dt);
    if (this.deliveryAnim) {
      this.marker.visible = false;
      this.updateDeliveryAnim(dt);
      if (!this.mission) return;
    }
    this.updateMissionSystems(dt);
    if (!this.mission) return;
    if (this.phase !== 'playing') return;
    this.updateRush(dt);
    if (this.phase !== 'playing') return;
    this.updateAmbient(dt);
  }

  private fixedAmbient(dt: number): void {
    this.updateAmbient(dt);
  }

  /* ================================================================ */
  /* Ambient residents and traffic                                    */
  /* ================================================================ */

  private buildPeds(): void {
    for (const data of AMBIENT_PEOPLE) {
      const rig = createHuman({ kind: data.kind });
      rig.root.position.set(data.x, PED_Y, data.z);
      rig.root.rotation.y = data.yaw;
      this.scene.add(rig.root);
      const ped: PedAgent = { data, rig, pos: { x: data.x, z: data.z }, yaw: data.yaw, t: data.phase ?? 0.35, dir: 1, pauseT: 0, startle: 0, walking: false };
      if (data.route) {
        const len = dist2(data.route[0].x, data.route[0].z, data.route[1].x, data.route[1].z) || 1;
        ped.pos = { x: data.route[0].x + (data.route[1].x - data.route[0].x) * ped.t, z: data.route[0].z + (data.route[1].z - data.route[0].z) * ped.t };
        ped.yaw = Math.atan2(data.route[1].x - data.route[0].x, data.route[1].z - data.route[0].z);
        rig.root.position.set(ped.pos.x, PED_Y, ped.pos.z);
        rig.root.rotation.y = ped.yaw;
        void len;
      }
      this.peds.push(ped);
    }
  }

  private updatePeds(dt: number): void {
    for (const p of this.peds) {
      const data = p.data;
      let moving = false;
      if (data.route) {
        const [a, b] = data.route;
        const dx = b.x - a.x; const dz = b.z - a.z;
        const len = Math.hypot(dx, dz) || 1;
        if (p.pauseT > 0) p.pauseT -= dt;
        else {
          const speed = (data.speed ?? 1.0) * (p.startle > 0 ? 1.55 : 1);
          p.t += p.dir * (speed * dt) / len;
          if (p.t >= 1) { p.t = 1; p.dir = -1; p.pauseT = data.pause ?? 2.2; }
          else if (p.t <= 0) { p.t = 0; p.dir = 1; p.pauseT = data.pause ?? 2.2; }
          moving = true;
        }
        p.pos.x = a.x + dx * p.t; p.pos.z = a.z + dz * p.t;
        p.yaw = p.dir > 0 ? Math.atan2(dx, dz) : Math.atan2(-dx, -dz);
        p.rig.root.position.set(p.pos.x, PED_Y, p.pos.z);
        p.rig.root.rotation.y = p.yaw;
      } else {
        p.pos.x = data.x; p.pos.z = data.z;
      }
      if (p.startle > 0) p.startle = Math.max(0, p.startle - dt);
      animateHuman(p.rig, dt, moving, this.simTime + p.rig.idlePhase);
    }
  }

  private makeRoute(pts: Vec2[], closed: boolean): { cum: number[]; total: number } {
    const cum = [0];
    const n = closed ? pts.length : pts.length - 1;
    for (let i = 0; i < n; i++) {
      const a = pts[i]; const b = pts[(i + 1) % pts.length];
      cum.push(cum[cum.length - 1] + Math.hypot(b.x - a.x, b.z - a.z));
    }
    return { cum, total: cum[cum.length - 1] };
  }

  private buildTraffic(): void {
    const defs: { kind: 'auto' | 'scooter'; pts: Vec2[]; closed: boolean; baseSpeed: number; lane: number; radius: number; routeName: string }[] = [
      { kind: 'auto', pts: [NODES.r_w, NODES.r_nw, NODES.r_n, NODES.r_ne, NODES.r_e, NODES.r_se, NODES.r_s, NODES.r_sw], closed: true, baseSpeed: 3.5, lane: 1.28, radius: 1.05, routeName: 'ring_auto' },
      { kind: 'auto', pts: [NODES.hub_yard, NODES.hub_1, NODES.j_hub], closed: false, baseSpeed: 3.25, lane: 1.12, radius: 1.05, routeName: 'hub_auto' },
      { kind: 'scooter', pts: [NODES.r_se, NODES.se_1, NODES.se_2, NODES.j_se2, NODES.se_3, NODES.j_east_south, NODES.j_east_chowk, NODES.b_e1, NODES.r_e], closed: true, baseSpeed: 4.15, lane: 0.95, radius: 0.55, routeName: 'east_scooter' },
    ];
    for (const d of defs) {
      let group: THREE.Group;
      if (d.kind === 'auto') {
        group = createAutoRickshaw();
        group.scale.setScalar(0.92);
        group.name = d.routeName;
      } else {
        group = createNpcScooter({ body: '#a34a55', panel: '#f0e2c9', accent: '#d5a33f' }, 'newcomer');
        group.name = d.routeName;
      }
      this.scene.add(group);
      const { cum, total } = this.makeRoute(d.pts, d.closed);
      const ag: TrafficAgent = {
        kind: d.kind, group, pts: d.pts, closed: d.closed, cum, total, s: 0, dir: 1, speed: 0, baseSpeed: d.baseSpeed,
        lane: d.lane, radius: d.radius, pause: 0, x: 0, z: 0, heading: 0, tx: 0, tz: 1,
      };
      this.traffic.push(ag);
    }
  }

  private resetTraffic(seed: string): void {
    const rng = mulberry32(hashString(seed || 'shanti'));
    this.traffic.forEach((a, i) => {
      if (i === 1 && !a.closed) a.s = 5 + rng() * 3.2; // hub auto starts near the hub yard, in view during the title shot
      else a.s = rng() * a.total;
      a.dir = 1; a.speed = 0; a.pause = 0;
      this.sampleTraffic(a, 0);
    });
  }

  private sampleTraffic(a: TrafficAgent, _dt: number): void {
    const n = a.closed ? a.pts.length : a.pts.length - 1;
    let u = a.closed ? ((a.s % a.total) + a.total) % a.total : clamp(a.s, 0, a.total);
    let idx = n - 1;
    for (let i = 0; i < n; i++) {
      if (u <= a.cum[i + 1] + 1e-6) { idx = i; break; }
    }
    const A = a.pts[idx]; const B = a.pts[(idx + 1) % a.pts.length];
    const segLen = Math.max(0.0001, a.cum[idx + 1] - a.cum[idx]);
    const f = clamp((u - a.cum[idx]) / segLen, 0, 1);
    const dx = (B.x - A.x) / segLen; const dz = (B.z - A.z) / segLen;
    const t = a.dir > 0 ? 1 : -1;
    const tx = dx * t; const tz = dz * t;
    const lx = tz; const lz = -tx; // driver's left
    a.x = A.x + (B.x - A.x) * f + lx * a.lane;
    a.z = A.z + (B.z - A.z) * f + lz * a.lane;
    a.tx = tx; a.tz = tz;
    a.heading = Math.atan2(tx, tz);
    a.group.position.set(a.x, a.kind === 'auto' ? 0.012 : 0.01, a.z);
    a.group.rotation.y = a.heading;
    a.group.rotation.z = 0;
  }

  private playerBlocksTraffic(a: TrafficAgent): boolean {
    if (this.phase !== 'playing') return false;
    const dx = this.veh.x - a.x; const dz = this.veh.z - a.z;
    const ahead = dx * a.tx + dz * a.tz;
    const side = Math.abs(dx * a.tz - dz * a.tx);
    return ahead > 0.4 && ahead < 5.4 && side < 1.9;
  }

  private updateTraffic(dt: number): void {
    for (const a of this.traffic) {
      let target = 0;
      if (a.pause > 0) {
        a.pause -= dt;
        target = 0;
      } else {
        target = a.baseSpeed;
        if (this.playerBlocksTraffic(a)) target = 0;
        const acc = target > a.speed ? 2.6 : 6.5;
        a.speed += clamp(target - a.speed, -acc * dt, acc * dt);
        a.s += a.dir * a.speed * dt;
        if (a.closed) {
          a.s = ((a.s % a.total) + a.total) % a.total;
        } else {
          if (a.s >= a.total) { a.s = a.total; a.dir = -1; a.pause = 1.3; }
          else if (a.s <= 0) { a.s = 0; a.dir = 1; a.pause = 1.3; }
        }
      }
      this.sampleTraffic(a, dt);
    }
  }

  private updateAmbient(dt: number): void {
    this.updatePeds(dt);
    this.updateTraffic(dt);
    this.updateDust(dt);
    this.updateBubbles(dt);
    for (const c of this.world.blockers) void c;
  }

  /* ================================================================ */
  /* Bubbles, toasts and tickers                                       */
  /* ================================================================ */

  private showBubble(speaker: string, text: string, x: number, z: number, y: number, life = 5.8, tone: 'cream' | 'yellow' | 'white' = 'cream'): void {
    // one bubble per speaker pair region: remove old ones near the same spot
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      if (dist2(b.x, b.z, x, z) < 0.8) this.removeBubble(i);
    }
    while (this.bubbles.length >= 3) this.removeBubble(0);
    const { texture, aspect } = bubbleTexture(text, speaker, tone);
    const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false, depthTest: true, toneMapped: false });
    const sprite = new THREE.Sprite(material);
    const W = clamp(3.7 + text.length * 0.018, 4.2, 5.9);
    const H = W / aspect;
    sprite.position.set(x, y + 0.15 + H * 0.5, z);
    sprite.scale.set(W * 0.25, H * 0.25, 1);
    sprite.renderOrder = 20;
    this.scene.add(sprite);
    this.bubbles.push({ sprite, material, texture, x, z, y: y + 0.15, baseW: W, baseH: H, age: 0, life });
  }

  private removeBubble(index: number): void {
    const b = this.bubbles[index];
    if (!b) return;
    this.scene.remove(b.sprite);
    b.material.dispose();
    b.texture.dispose();
    this.bubbles.splice(index, 1);
  }

  private clearBubbles(): void {
    for (let i = this.bubbles.length - 1; i >= 0; i--) this.removeBubble(i);
  }

  private updateBubbles(dt: number): void {
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      b.age += dt;
      if (b.age >= b.life) { this.removeBubble(i); continue; }
      const inT = clamp(b.age / 0.24, 0, 1);
      const outT = clamp((b.life - b.age) / 0.36, 0, 1);
      const ease = 1 - Math.pow(1 - inT, 3);
      const pop = ease * (0.9 + 0.1 * Math.sin(inT * Math.PI));
      const sc = Math.min(outT, 1) * pop;
      b.sprite.scale.set(b.baseW * sc, b.baseH * sc, 1);
      b.sprite.position.y = b.y + b.baseH * 0.5 + Math.sin(Math.min(1, b.age / 0.4) * Math.PI * 0.5) * 0.18 + b.age * 0.035;
      b.material.opacity = Math.min(1, outT * 1.6);
    }
  }

  private showToast(kind: Toast['kind'], title: string, text: string, seconds = 4.0): void {
    this.toast = { id: this.uiId++, kind, title, text, until: this.clockTime + seconds };
    this.emitNow();
  }

  /* ================================================================ */
  /* Camera                                                           */
  /* ================================================================ */

  private updateTitleCamera(): void {
    const t = this.clockTime;
    const px = -56.8 + Math.sin(t * 0.052) * 1.6;
    const pz = -18.9 + Math.cos(t * 0.043) * 0.7;
    const py = 3.55 + Math.sin(t * 0.08) * 0.22;
    const lx = -67.0 + Math.sin(t * 0.038) * 1.1;
    const lz = -31.0 + Math.cos(t * 0.031) * 0.5;
    const ly = 2.55 + Math.sin(t * 0.06) * 0.15;
    this.camera.position.set(px, py, pz);
    this.camera.fov = 53;
    this.camLook.set(lx, ly, lz);
    this.camera.lookAt(this.camLook);
    this.camera.updateProjectionMatrix();
    this.viewYaw = Math.atan2(lx - px, lz - pz);
  }

  private snapCameraBehind(): void {
    const look = new THREE.Vector3();
    const pos = this.desiredCameraPosition(look);
    this.camera.position.copy(this.cameraChoice==='first'?pos:this.resolveCameraCollision(look, pos, true));
    this.camLook.copy(look);
    this.camera.lookAt(this.camLook);
  }

  private desiredCameraPosition(outLook: THREE.Vector3): THREE.Vector3 {
    const m=this.mission;
    const v=this.role==='customer'&&m?{x:m.customerPos.x,z:m.customerPos.z,heading:m.customerYaw,speed:0}:this.veh;
    const a = v.heading + this.orbitYaw;
    if(this.cameraChoice==='first'){const y=this.role==='customer'?1.58:1.6;const forward=.43;const px=v.x+forward*Math.sin(v.heading),pz=v.z+forward*Math.cos(v.heading);outLook.set(px+6*Math.sin(a),y-.24+this.orbitPitch*.42,pz+6*Math.cos(a));return new THREE.Vector3(px,y,pz);}
    if(this.cameraChoice==='bird'){outLook.set(v.x,0,v.z);const reach=4.0*this.orbitZoom;return new THREE.Vector3(v.x-Math.sin(a)*reach,19*this.orbitZoom,v.z-Math.cos(a)*reach);}
    const fx = Math.sin(v.heading); const fz = Math.cos(v.heading);
    const lookAhead = this.phase === 'playing' ? clamp(1.4 + Math.abs(v.speed) * 0.15, 1.4, 3.0) : 1.4;
    const elev = this.cameraMode === 'elevated';
    const dist = elev ? 16.5 * this.orbitZoom : 5.15 * this.orbitZoom;
    const height = elev ? 13.2 + this.orbitPitch * 2.4 : 2.55 + this.orbitPitch * 2.55;
    const lookY = elev ? 0.75 : 1.53;
    outLook.set(v.x + fx * lookAhead, lookY, v.z + fz * lookAhead);
    const shoulder = elev || this.role==='customer' ? 0 : .86;
    const px = v.x - Math.sin(a) * dist + Math.cos(a)*shoulder;
    const pz = v.z - Math.cos(a) * dist - Math.sin(a)*shoulder;
    return new THREE.Vector3(px, height, pz);
  }

  private resolveCameraCollision(look: THREE.Vector3, pos: THREE.Vector3, ignoreSmoothing = false): THREE.Vector3 {
    void ignoreSmoothing;
    const out = pos.clone();
    const high = out.y > 11.8;
    let best = 1;
    for (const b of this.world.blockers) {
      if (high && b.h < out.y + 0.4) continue;
      if (b.h < Math.min(out.y, look.y) - 0.1) continue;
      const hit = segmentOBB(look.x, look.z, out.x, out.z, b.x, b.z, b.hw + 0.32, b.hd + 0.32, b.yaw);
      if (hit < best) best = hit;
    }
    if (best < 1) {
      const nt = Math.max(0.1, best - 0.055);
      out.sub(look).multiplyScalar(nt).add(look);
    }
    out.y = Math.max(0.72, out.y);
    return out;
  }

  private updateCamera(dt: number, fromRecenter = false): void {
    if (this.phase === 'title') {
      this.updateTitleCamera();
      return;
    }
    if (this.phase === 'paused') return;
    if (this.phase === 'playing' && !this.dragging) {
      const since = this.clockTime - this.lastOrbitInput;
      if ((since > 1.6 && Math.abs(this.veh.speed) > 2.0) || since > 5.0) {
        this.orbitYawT += (0 - this.orbitYawT) * (1 - Math.exp(-Math.min(1, dt * 2.4)));
        this.orbitPitchT += (0.18 - this.orbitPitchT) * (1 - Math.exp(-Math.min(1, dt * 2.4)));
        if (since > 5.0) this.orbitZoomT += (1 - this.orbitZoomT) * (1 - Math.exp(-Math.min(1, dt * 1.8)));
      }
    }
    const kOrbit = 1 - Math.exp(-Math.min(1, dt) * (fromRecenter ? 30 : 9));
    this.orbitYaw += (this.orbitYawT - this.orbitYaw) * kOrbit;
    this.orbitPitch += (this.orbitPitchT - this.orbitPitch) * kOrbit;
    this.orbitZoom += (this.orbitZoomT - this.orbitZoom) * kOrbit;
    const look = new THREE.Vector3();
    const desired = this.desiredCameraPosition(look);
    const resolved = this.cameraChoice==='first'?desired:this.resolveCameraCollision(look, desired, false);
    const k = fromRecenter||this.cameraChoice==='first' ? 1 : 1 - Math.exp(-Math.min(1, dt) * (this.phase === 'receipt' ? 3.0 : 6.4));
    // Retract immediately behind a wall; ease outward after the obstruction clears.
    if(resolved.distanceToSquared(desired)>.02&&resolved.distanceTo(look)+.12<this.camera.position.distanceTo(look))this.camera.position.copy(resolved);
    else this.camera.position.lerp(resolved,k);
    this.camLook.lerp(look, k);
    const elev = this.cameraMode === 'elevated';
    const targetFov = elev ? 49 : this.reducedMotion ? 62 : 62 + clamp(Math.abs(this.veh.speed) / 12.2, 0, 1.15) * 6.5 + (this.veh.boostTime > 0 ? 4 : 0);
    this.camera.fov += (targetFov - this.camera.fov) * (fromRecenter ? 1 : 1 - Math.exp(-dt * 3.2));
    this.camera.updateProjectionMatrix();
    if(this.reducedMotion)this.shake=0;
    if (this.shake > 0.001) {
      this.shake = Math.max(0, this.shake - dt * 0.8);
      const s = this.shake;
      this.camera.position.x += Math.sin(this.clockTime * 67) * s * 0.55;
      this.camera.position.y += Math.cos(this.clockTime * 53) * s * 0.38;
    }
    this.camera.lookAt(this.camLook);
    this.viewYaw = Math.atan2(this.camLook.x - this.camera.position.x, this.camLook.z - this.camera.position.z);
  }

  /* ================================================================ */
  /* Audio glue + snapshot                                            */
  /* ================================================================ */

  private audioVehicleState(): VehicleAudioState {
    const v = this.veh;
    const top = 12.2 * (this.veh.boostTime > 0 ? 1.3 : 1);
    return {
      engineOn: this.phase === 'playing' && (this.role==='rider'||!!this.mission&&dist2(v.x,v.z,this.mission.customerPos.x,this.mission.customerPos.z)<16),
      speedNorm: clamp(Math.abs(v.speed) / Math.max(1, top), 0, 1.1),
      throttle: clamp(v.throttleAmount, 0, 1),
      braking: clamp(v.brakeAmount, 0, 1),
      skid: clamp(v.skid, 0, 1),
      roughness: clamp(v.rough, 0, 1),
    };
  }

  private audioAmbientState(): AmbientAudioState {
    const urgency = this.urgency();
    const autos = this.traffic.filter((a) => a.kind === 'auto').map((a) => ({ x: a.x, z: a.z, speed: a.speed * a.dir }));
    const listener=this.role==='customer'&&this.mission?this.mission.customerPos:this.veh;
    return { x: listener.x, z: listener.z, heading: this.viewYaw, commerce: this.commerce, urgency, night: this.mission?.condition === 'night' || this.world.night, autos };
  }

  private urgency(): number {
    if (this.phase !== 'playing') return 0;
    if (this.mode === 'rush' && this.rush) {
      const left = this.rush.timeLeft;
      return clamp(1 - Math.max(0, left - 40) / 80, 0, 1);
    }
    const m = this.mission;
    if (!m) return 0;
    const left = m.parSeconds - m.elapsed;
    return clamp(1 - Math.max(0, left - 22) / 58, 0, 1);
  }

  private updateAudio(dt: number): void {
    this.commerce += (this.veh.commerceTarget - this.commerce) * (1 - Math.exp(-dt * 0.8));
    this.audio.update(dt, this.audioVehicleState(), this.audioAmbientState());
  }

  private makeDailyView(): DailyView {
    const seed = todaySeed();
    const plan = dailyPlan(seed);
    const template = MISSION_BY_ID[plan.templateId] ?? MISSIONS[0];
    const best = this.progress.dailyBests[TOWN_SEED+':'+seed] ?? null;
    return { seed, dateText: seed, title: template.title, condition: plan.condition, packageName: plan.packageName, parSeconds: template.parSeconds, best };
  }

  private progressView(): ProgressView {
    const li = levelInfo(this.progress.xp);
    const unlocked = SCOOTER_COLORS.filter((c) => c.unlockAt <= this.progress.deliveries).map((c) => c.id);
    const selected = this.selectedPaint().id;
    return {
      xp: this.progress.xp, coins: this.progress.coins, deliveries: this.progress.deliveries, level: li.level, levelTitle: li.title,
      streak: this.progress.streak, bestStreak: this.progress.bestStreak, nextLevelXp: li.nextLevelXp,
      paints: SCOOTER_COLORS.map((c) => ({ id: c.id, name: c.name, body: c.body, panel: c.panel, accent: c.accent, unlockAt: c.unlockAt, unlocked: unlocked.includes(c.id), selected: c.id === selected })),
      perks: PERKS.map((p) => ({ name: p.name, description: p.description, unlockAt: p.unlockAt, unlocked: p.unlockAt <= this.progress.deliveries })),
    };
  }

  private activeDeliveryView(m: RuntimeMission): ActiveDelivery {
    const has = m.hasPackage;
    const present = this.customerPresent(m);
    const near = present && dist2(this.veh.x, this.veh.z, m.customerPos.x, m.customerPos.z) <= DELIVER_RADIUS + 1.0;
    let objective = '';
    let kind: ActiveDelivery['objectiveKind'] = 'find';
    if (!has) { objective = 'Collect your parcel at the DAAK counter (E).'; kind = 'pickup'; }
    else if (m.customerState === 'walking') { objective = 'Iqbal is walking to Rahul General Store. Meet him there, or call (Q).'; kind = 'moving'; }
    else if (m.def.moving && m.targetKey === 'place_iqbal_shop' && m.customerState === 'at_shop') { objective = near ? 'Stop beside Iqbal, then hand over the parcel (E).' : 'Meet Iqbal in front of Rahul General Store.'; kind = 'deliver'; }
    else if (present) { objective = near ? 'Brake to a stop beside the customer. Press E to deliver.' : 'The customer is waiting outside. Find their gate.'; kind = 'deliver'; }
    else if (m.customerState === 'coming_out') { objective = 'The customer is coming outside. Wait by the gate.'; kind = 'find'; }
    else { objective = 'Look for landmarks. Open the phone (Q) to ask a question.'; kind = 'find'; }
    if(this.role==='customer'){objective=this.courierStatus;kind=this.roleView().canHandover?'deliver':'find';}
    const remaining = m.parSeconds - m.elapsed;
    return {
      serial: m.serial, orderNo: m.orderNo, missionId: m.def.id, title: m.title, customerName: m.customer.name, customerShort: m.customer.shortName,
      profile: m.customer.profile, addressLine: m.addressLine, landmarkHint: m.landmarkHint, instructions: m.instructions, packageName: m.packageName,
      hasPackage: m.hasPackage, objective, objectiveKind: kind, elapsedSeconds: m.elapsed, parSeconds: m.parSeconds,
      remainingSeconds: Math.max(0, remaining), late: remaining < 0, lateBy: Math.max(0, -remaining), moving: !!m.def.moving,
      customerArrived: present,
    };
  }

  private computeSoundHints(): SoundHint[] {
    const src: { id: string; label: string; x: number; z: number; max: number }[] = [
      { id: 'chai', label: 'Chai Corner', x: LANDMARKS.chai_corner.position.x, z: LANDMARKS.chai_corner.position.z, max: 30 },
      { id: 'temple', label: 'Temple bell', x: LANDMARKS.temple.position.x, z: LANDMARKS.temple.position.z, max: 58 },
      { id: 'school', label: 'School bell', x: LANDMARKS.school.position.x, z: LANDMARKS.school.position.z, max: 55 },
      { id: 'wedding', label: 'Wedding music', x: LANDMARKS.wedding_venue.position.x, z: LANDMARKS.wedding_venue.position.z, max: 72 },
      { id: 'construction', label: 'Construction hammer', x: LANDMARKS.construction_site.position.x, z: LANDMARKS.construction_site.position.z, max: 45 },
      { id: 'bakery', label: 'Bakery bell', x: LANDMARKS.bakery.position.x, z: LANDMARKS.bakery.position.z, max: 34 },
    ];
    const hints: SoundHint[] = [];
    const ear=this.role==='customer'&&this.mission?this.mission.customerPos:this.veh;
    for (const s of src) {
      const dx = s.x - ear.x; const dz = s.z - ear.z;
      const d = Math.hypot(dx, dz);
      if (d > s.max || d < 1) continue;
      const b = Math.atan2(dx, dz) - this.viewYaw;
      const bb = Math.atan2(Math.sin(b), Math.cos(b));
      const direction = Math.abs(bb) < 0.5 ? 'ahead' : bb > 0.5 && bb < 2.2 ? 'left' : bb < -0.5 && bb > -2.2 ? 'right' : 'behind';
      hints.push({ id: s.id, label: s.label, distance: Math.round(d), direction, arrow: -bb * 180 / Math.PI });
    }
    return hints.sort((a, b) => a.distance - b.distance).slice(0, 3);
  }

  private emitNow(): void {
    const phase = this.phase;
    const m = this.mission;
    const showDelivery = (phase === 'playing' || phase === 'paused') && m ? true : false;
    const active = showDelivery && m ? this.activeDeliveryView(m) : null;
    const phoneOpen = phase === 'playing' && this.phoneOpen;
    const phonePending = phase === 'playing' && this.phonePending;
    const rush = this.rush;
    const late = !!m && m.elapsed > m.parSeconds;
    const snapshot: GameSnapshot = {
      phase, mode: this.mode, noMap: this.noMap, challengeActive: this.challengeActive,
      progress: this.progressView(), daily: this.makeDailyView(),
      ai: { label: this.brain.modeLabel(), live: this.brain.live.live, detail: this.brain.modeDetail() },
      audio: { master: this.progress.audio.master, music: this.progress.audio.music, sfx: this.progress.audio.sfx, muted: !!this.progress.audio.muted },
      player: { x: this.veh.x, z: this.veh.z, heading: this.veh.heading, speedKmh: Math.round(Math.abs(this.veh.speed) * 3.6), speedNorm: clamp(Math.abs(this.veh.speed) / 12.2, 0, 1.2), boostCharge: clamp(1 - this.veh.boostCooldown / (this.rideTuning >= 6 ? 4.4 : 5.5), 0, 1), boostActive: this.veh.boostTime > 0 },
      cameraMode: this.cameraMode,
      phone: { open: phoneOpen, pending: phonePending, messages: m ? m.history.map((x) => ({ ...x })) : [], unread: this.unread },
      mapOpen: phase === 'playing' && this.mapOpen,
      delivery: active,
      timer: {
        kind: this.mode === 'rush' && rush && phase !== 'title' && phase !== 'receipt' ? 'rush' : 'par',
        elapsed: m ? m.elapsed : 0, parSeconds: m ? m.parSeconds : 0, late, lateBy: m ? Math.max(0, m.elapsed - m.parSeconds) : 0,
        rushTimeLeft: rush ? rush.timeLeft : RUSH_SECONDS, rushDrops: rush ? rush.drops : 0,
      },
      ticker: this.ticker && this.ticker.until > this.clockTime ? { id: this.ticker.id, text: this.ticker.text, from: this.ticker.from } : null,
      toast: this.toast && this.toast.until > this.clockTime ? { id: this.toast.id, kind: this.toast.kind, title: this.toast.title, text: this.toast.text } : null,
      rushCard: this.rushCard && this.rushCard.until > this.clockTime ? { drop: this.rushCard.drop, orderNo: this.rushCard.orderNo, stars: this.rushCard.stars, seconds: this.rushCard.seconds, payout: this.rushCard.payout, quote: this.rushCard.quote } : null,
      map: {
        roads: this.mapRoadsView, landmarks: this.mapLandmarksView,
        discoveredRoads: [...this.discoveredRoads], discoveredLandmarks: [...this.discoveredLandmarks],
        markers: this.personalMarkers.map((p) => ({ ...p })), search: m && phase === 'playing' ? (m.search ? { ...m.search } : null) : null,
        player: { x: this.veh.x, z: this.veh.z, heading: this.veh.heading },
      },
      soundHints: this.computeSoundHints(),
      receipt: this.receipt,
      incomingChallenge: this.incomingChallenge,
    };
    this.snapshot = snapshot;
    for (const cb of this.listeners) cb();
  }

  /* ================================================================ */
  /* Main loop                                                        */
  /* ================================================================ */

  private frame = (): void => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.frame);
    const now = performance.now();
    let dt = (now - this.lastFrame) / 1000;
    this.lastFrame = now;
    // Based on measured frame times rather than identifying the GPU. Keep HUD text at native resolution.
    if(this.renderPreference==='auto'&&!this.lowDetail&&this.phase==='playing'&&!document.hidden){
      this.slowFrames=dt>.095?this.slowFrames+1:Math.max(0,this.slowFrames-2);
      if(this.slowFrames>=18){this.lowDetail=true;this.renderer.shadowMap.enabled=false;this.renderer.setPixelRatio(.8);this.onResize();}
    }
    if (dt > 0.05) dt = 0.05;
    if (dt < 0) dt = 0;
    if (this.phase !== 'paused') this.clockTime += dt;
    this.acc += dt;
    let steps = 0;
    while (this.acc >= FIXED && steps < 5) {
      this.simTime += FIXED;
      if (this.phase === 'playing') this.fixedGameplay(FIXED);
      else if (this.phase === 'title' || this.phase === 'receipt') this.fixedAmbient(FIXED);
      this.acc -= FIXED;
      steps++;
    }
    if (steps >= 5) this.acc = 0;
    this.world.update(dt, this.clockTime, this.veh.x, this.veh.z);
    if (this.phase !== 'paused') {
      this.updateCamera(dt);
      this.updateAudio(dt);
    }
    if (this.lowDetail || !this.renderer.extensions.has("EXT_color_buffer_float")) {
      this.ink?.dispose(); this.ink=undefined;
      this.renderer.render(this.scene,this.camera);
    } else (this.ink ??= new InkPass()).draw(this.renderer,this.scene,this.camera);
    if (now - this.lastEmit > (this.phase === 'playing' ? 110 : 380)) {
      this.lastEmit = now;
      this.emitNow();
    }
  };
}

/* ------------------------------------------------------------------ */
/* Module helpers                                                      */
/* ------------------------------------------------------------------ */

function decoyPos(): Vec2 {
  return PLACE_FACTS.place_blue_gate_14.homeSpot;
}

function arrivalLine(c: CustomerDef): string {
  switch (c.profile) {
    case 'aunty': return 'Arre beta, aa gaye! Main gate ke saamne hi khadi hoon, haath hila rahi hoon.';
    case 'uncle': return 'Dekha? Main kehta tha na, yahin hoon. Gaadi side lagao beta.';
    case 'student': return 'Bro, main bahar aa gaya. Jaldi do, lecture chal raha hai.';
    case 'distracted': return 'Haan haan... main yahan hoon, parityak ke saamne. Haath hila rahi hoon.';
    case 'expert': return 'Arre bhai, aa gaye! Sahi rasta pakda. Main yahin hoon.';
    case 'newcomer': return 'Oh, aap aa gaye! Main bahar aa gayi hoon, dekho idhar.';
    default: return 'Main yahan hoon, gate ke saamne.';
  }
}

function deliveryLine(c: CustomerDef): string {
  switch (c.profile) {
    case 'aunty': return 'Haan beta, yeh raha mera parcel. Bhagwan tumhara bhala kare.';
    case 'uncle': return 'Shukriya beta. Main keh raha tha na, seedhi baat hai.';
    case 'student': return 'Thanks bro, ab lecture join kar leta hoon.';
    case 'distracted': return 'Arre wah, aa gaya! Thank you, main ise andar rakh leti hoon.';
    case 'expert': return 'Perfect, bhai. Tere jaisa rider chahiye mohalle ko.';
    case 'newcomer': return 'Thank you so much! Aap jaldi pahunch gaye.';
    default: return 'Thank you!';
  }
}

function quoteFor(c: CustomerDef, stars: number): string {
  const q: Record<Personality, [string, string, string, string]> = {
    aunty: ['Beta, itni der kar di... agli baar seedha ghar pe aa jaana.', 'Aa gaye beta, thoda late hue. Koi baat, chai peene aa jana.', 'Theek hai beta, mil gaya ghar. Dhyan se jaana.', 'Bhagwan tumhara bhala kare beta! Bilkul time pe.'], // eslint-disable-line
    uncle: ['Tab tak main khud hi dhoond leta... agli baar dhyaan se chalana.', 'Hmm, aakhir aa hi gaye. Chalo, thik hai.', 'Dekha? Mera ghar itna mushkil nahi hai. Bas dhyan se aana agli baar.', 'Bilkul time pe! Main kehta tha na, seedha rasta hai.'], // eslint-disable-line
    student: ['Bro, itni der? Lecture khatam ho gaya. Phir bhi thanks.', 'Late ho gaye bro, par chalega. Thanks.', 'Theek hai bhai, mil gaya. Ab main wapas padhai pe.', 'Bro, OP! Bilkul time pe, thanks!'], // eslint-disable-line
    distracted: ['Arre, aap yahan? Main to kuch aur hi dhoondh rahi thi... thanks though.', 'Haan haan, mil gaya. Thank you, agli baar jaldi aana.', 'Oh, aa gaye! Thank you. Main dhyaan se dekhungi agli baar.', 'Arre wah, time pe aa gaye! Thank you so much.'], // eslint-disable-line
    expert: ['Hmm, late ho. Koi baat nahi, par agli baar shortcut se aana.', 'Mil gaya. Bheed thi kya? Chalo, theek hai.', 'Sahi jagah aa gaye. Bas agli baar thoda jaldi.', 'Ekdum sahi time pe! Tum to pakke local ho.'], // eslint-disable-line
    newcomer: ['Oh, late ho gaye... mujhe bhi pata chalne mein time laga. Koi baat nahi.', 'Thank you, aap aa gaye. Agli baar shayad main jaldi samajh loon.', 'Mil gaya, thank you! Mujhe bhi ab thoda pata chal raha hai.', 'Thank you so much! Aap time pe aa gaye.'], // eslint-disable-line
  };
  const idx = stars >= 5 ? 3 : stars === 4 ? 2 : stars === 3 ? 1 : 0;
  return q[c.profile][idx];
}

function segmentOBB(sx: number, sz: number, ex: number, ez: number, cx: number, cz: number, hw: number, hd: number, yaw: number): number {
  const c = Math.cos(yaw); const s = Math.sin(yaw);
  const toLocal = (x: number, z: number) => {
    const dx = x - cx; const dz = z - cz;
    return { x: c * dx - s * dz, z: s * dx + c * dz };
  };
  const a = toLocal(sx, sz); const b = toLocal(ex, ez);
  const dx = b.x - a.x; const dz = b.z - a.z;
  let t0 = 0; let t1 = 1;
  for (const [origin, delta, lo, hi] of [[a.x, dx, -hw, hw], [a.z, dz, -hd, hd]] as const) {
    if (Math.abs(delta) < 1e-8) {
      if (origin < lo || origin > hi) return 1;
    } else {
      let u0 = (lo - origin) / delta; let u1 = (hi - origin) / delta;
      if (u0 > u1) [u0, u1] = [u1, u0];
      t0 = Math.max(t0, u0); t1 = Math.min(t1, u1);
      if (t0 > t1) return 1;
    }
  }
  if (t0 < 0) return 0;
  return t0;
}
