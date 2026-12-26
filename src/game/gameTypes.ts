import type { ChatMsg } from './agent';
import type { Personality, Vec2 } from './worldData';

export type GameMode = 'career' | 'rush' | 'daily' | 'nomap';
export type Phase = 'title' | 'playing' | 'paused' | 'receipt';
export type TimerKind = 'par' | 'rush';

export const RIDER_PROMPTS = ['What’s parked outside?', 'How many water tanks?', 'Can you wave?'] as const;

export const QUICK_QUESTIONS = [
  'What can you see outside?',
  'What colour is your gate?',
  'Which side of the medical store?',
  'How many floors does your building have?',
  'Can you come outside?',
  'Can you wave?',
  'Is there a vehicle parked outside?',
  'Which landmark is closest?',
  'I think I am here.',
  'Share my location',
] as const;

export const MODE_INFO: { mode: GameMode; name: string; kicker: string; description: string }[] = [
  { mode: 'career', name: 'Delivery Career', kicker: 'The long shift', description: 'Six kinds of trouble, one neighbourhood. Learn the lanes, build your reputation, unlock paint and a tuned scooter.' },
  { mode: 'rush', name: 'Rush Hour', kicker: '5 minutes', description: 'As many successful drops as you can manage before the shift clock dies. Calls cost time. Wrong gates cost pride.' },
  { mode: 'daily', name: 'Daily Delivery', kicker: 'Same seed for everyone', description: 'One shared mission for today’s date. Same customer, same weather, same package — compare times and calls with a friend.' },
  { mode: 'nomap', name: 'No Map', kicker: 'Landmarks only', description: 'The paper map stays folded. Navigate by shop signs, sound, and whatever the customer bothers to tell you.' },
];

export interface ProgressView {
  xp: number;
  coins: number;
  deliveries: number;
  level: number;
  levelTitle: string;
  streak: number;
  bestStreak: number;
  nextLevelXp: number;
  paints: { id: string; name: string; body: string; panel: string; accent: string; unlockAt: number; unlocked: boolean; selected: boolean }[];
  perks: { name: string; description: string; unlocked: boolean; unlockAt: number }[];
}

export interface DailyView {
  seed: string;
  dateText: string;
  title: string;
  condition: 'day' | 'night';
  packageName: string;
  parSeconds: number;
  best: { time: number; calls: number } | null;
}

export interface PlayerView {
  x: number;
  z: number;
  heading: number;
  speedKmh: number;
  speedNorm: number;
  boostCharge: number;
  boostActive: boolean;
}

export interface ActiveDelivery {
  serial: number;
  orderNo: string;
  missionId: string;
  title: string;
  customerName: string;
  customerShort: string;
  profile: Personality;
  addressLine: string;
  landmarkHint: string;
  instructions: string;
  packageName: string;
  hasPackage: boolean;
  objective: string;
  objectiveKind: 'pickup' | 'find' | 'deliver' | 'moving';
  elapsedSeconds: number;
  parSeconds: number;
  remainingSeconds: number;
  late: boolean;
  lateBy: number;
  moving: boolean;
  customerArrived: boolean;
}

export interface Ticker {
  id: number;
  text: string;
  from: string;
}

export interface Toast {
  id: number;
  kind: 'landmark' | 'info' | 'warn' | 'good';
  title: string;
  text: string;
}

export interface RushCard {
  drop: number;
  orderNo: string;
  stars: number;
  seconds: number;
  payout: number;
  quote: string;
}

export interface SoundHint {
  id: string;
  label: string;
  distance: number;
  direction: 'ahead' | 'left' | 'right' | 'behind';
  /** degrees to rotate an upward arrow (CSS convention) */
  arrow: number;
}

export interface MapRoadView {
  id: string;
  name: string;
  shortName: string;
  points: Vec2[];
  width: number;
  kind: 'main' | 'lane';
  ring: boolean;
}

export interface MapLandmarkView {
  id: string;
  name: string;
  type: string;
  icon: string;
  position: Vec2;
}

export interface PersonalMarker {
  id: number;
  x: number;
  z: number;
}

export interface MapView {
  roads: MapRoadView[];
  landmarks: MapLandmarkView[];
  discoveredRoads: string[];
  discoveredLandmarks: string[];
  markers: PersonalMarker[];
  search: { x: number; z: number; r: number } | null;
  player: { x: number; z: number; heading: number };
}

export interface ReceiptRushDrop {
  orderNo: string;
  customer: string;
  stars: number;
  seconds: number;
  title: string;
}

export interface ReceiptData {
  role?: 'rider'|'customer';
  assisted?: boolean;
  kind: 'delivery' | 'rush';
  mode: GameMode;
  missionId: string;
  orderNo: string;
  title: string;
  deliveryNo: number;
  customerName: string;
  placeLabel: string;
  packageName: string;
  actualDistance: number;
  travelled: number;
  wrongTurns: number;
  wrongGates: number;
  calls: number;
  timeTaken: number;
  parSeconds: number;
  late: boolean;
  stars: number;
  quote: string;
  payout: number;
  tip: number;
  xpGained: number;
  coinsTotal: number;
  xpTotal: number;
  level: number;
  levelTitle: string;
  levelUp: boolean;
  streak: number;
  unlockedPaints: { id: string; name: string }[];
  unlockedPerks: { name: string; description: string }[];
  shortestRoute: Vec2[];
  actualRoute: Vec2[];
  challengeLink: string | null;
  challengeResult: { active: boolean; targetTime: number; targetDistance?: number; targetCalls: number; result: 'beat' | 'missed' } | null;
  dailySeed?: string;
  dailyBest?: number;
  isDailyBest?: boolean;
  rush?: {
    drops: number;
    coins: number;
    xp: number;
    avgStars: number;
    timeUsed: number;
    log: ReceiptRushDrop[];
  };
  seed: string;
}

export interface IncomingChallenge {
  mode: 'career' | 'daily' | 'nomap';
  missionId: string;
  seed: string;
  targetTime: number;
  targetDistance?: number;
  tuning?: number;
  targetCalls: number;
  title: string;
  kicker: string;
}

export interface GameSnapshot {
  phase: Phase;
  mode: GameMode;
  noMap: boolean;
  challengeActive: boolean;
  progress: ProgressView;
  daily: DailyView;
  ai: { label: string; live: boolean; detail: string };
  audio: { master: number; music: number; sfx: number; muted: boolean };
  player: PlayerView;
  cameraMode: 'chase' | 'elevated' | 'first';
  phone: { open: boolean; pending: boolean; messages: ChatMsg[]; unread: number };
  mapOpen: boolean;
  delivery: ActiveDelivery | null;
  timer: { kind: TimerKind; elapsed: number; parSeconds: number; late: boolean; lateBy: number; rushTimeLeft: number; rushDrops: number };
  ticker: Ticker | null;
  toast: Toast | null;
  rushCard: RushCard | null;
  map: MapView;
  soundHints: SoundHint[];
  receipt: ReceiptData | null;
  incomingChallenge: IncomingChallenge | null;
}

export interface ChallengePayload {
  v: 1;
  d?: number;
  tuning?: number;
  mode: 'career' | 'daily' | 'nomap';
  m: string;
  seed: string;
  t: number;
  calls: number;
}

export function encodeChallenge(p: ChallengePayload): string {
  const json = JSON.stringify(p);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function decodeChallenge(token: string): ChallengePayload | null {
  try {
    if(typeof token!=='string'||token.length>1100||!/^[A-Za-z0-9_-]+$/.test(token))return null;
    const b64 = token.replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
    const bin = atob(pad);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const obj = JSON.parse(new TextDecoder().decode(bytes)) as Partial<ChallengePayload>;
    if (!obj || obj.v !== 1) return null;
    if (obj.mode !== 'career' && obj.mode !== 'daily' && obj.mode !== 'nomap') return null;
    if(obj.tuning!==undefined&&(!Number.isInteger(obj.tuning)||obj.tuning<0||obj.tuning>6))return null;
    if(typeof obj.d!=='undefined'&&(typeof obj.d!=='number'||!Number.isFinite(obj.d)||obj.d<0||obj.d>100000))return null;
    if (typeof obj.m !== 'string' || typeof obj.seed !== 'string'||obj.m.length>80||obj.seed.length>100) return null;
    if (typeof obj.t !== 'number' || !isFinite(obj.t) || obj.t <= 0 || obj.t > 36000) return null;
    if (typeof obj.calls !== 'number' || !isFinite(obj.calls) || obj.calls < 0 || obj.calls>1000 || !Number.isInteger(obj.calls)) return null;
    return { v: 1, mode: obj.mode, m: obj.m, seed: obj.seed, tuning:obj.tuning, t: Math.round(obj.t*10)/10, d:obj.d===undefined?undefined:Math.round(obj.d*10)/10, calls: obj.calls };
  } catch {
    return null;
  }
}

export function fmtClock(sec: number): string {
  const s = Math.max(0, Math.round(Math.abs(sec)));
  return `${Math.floor(s / 60).toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`;
}

export function fmtSeconds(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  if (s < 60) return `${s} sec`;
  return `${Math.floor(s / 60)}m ${(s % 60).toString().padStart(2, '0')}s`;
}

export function beatsChallenge(run:{distance:number;calls:number;time:number},target:{targetDistance?:number;targetCalls:number;targetTime:number}):boolean{
  const tenth=(v:number)=>Math.round(v*10);
  if(target.targetDistance!==undefined){const d=tenth(run.distance)-tenth(target.targetDistance);if(d!==0)return d<0;
    if(run.calls!==target.targetCalls)return run.calls<target.targetCalls;}
  return tenth(run.time)<tenth(target.targetTime);
}
