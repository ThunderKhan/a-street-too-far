import {model,part,finishes} from './models';
import { streetPrint } from './streetPrint';
import * as THREE from 'three';
import { softDiscTexture, steamTexture, textPlate, dustTexture } from './tex';

/* ------------------------------------------------------------------ */
/* Shared geometry + materials                                         */
/* ------------------------------------------------------------------ */

export const GEO = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 8),
  cylTap: new THREE.CylinderGeometry(0.8, 1, 1, 8),
  sph: new THREE.SphereGeometry(1, 10, 7),
  ico: new THREE.IcosahedronGeometry(1, 0),
  ico1: new THREE.IcosahedronGeometry(1, 1),
  cone: new THREE.ConeGeometry(1, 1, 8),
  plane: new THREE.PlaneGeometry(1, 1),
  torus: new THREE.TorusGeometry(1, 0.12, 6, 14),
  circle: new THREE.CircleGeometry(1, 16),
};

type MatOpts = {
  emissive?: string;
  emissiveIntensity?: number;
  transparent?: boolean;
  opacity?: number;
  side?: THREE.Side;
};

const lamCache = new Map<string, THREE.MeshLambertMaterial>();
export function lam(color: string, opts: MatOpts = {}): THREE.MeshLambertMaterial {
  const key = `${color}|${JSON.stringify(opts)}`;
  let m = lamCache.get(key);
  if (!m) {
    m = new THREE.MeshLambertMaterial({
      color,
      flatShading: true,
      emissive: opts.emissive ?? '#000000',
      emissiveIntensity: opts.emissiveIntensity ?? 1,
      transparent: opts.transparent ?? false,
      opacity: opts.opacity ?? 1,
      side: opts.side ?? THREE.FrontSide,
    });
    streetPrint(m);
    lamCache.set(key, m);
  }
  return m;
}

const basicCache = new Map<string, THREE.MeshBasicMaterial>();
export function basicMat(color: string, opts: { transparent?: boolean; opacity?: number; side?: THREE.Side; blending?: THREE.Blending; depthWrite?: boolean } = {}): THREE.MeshBasicMaterial {
  const key = `${color}|${JSON.stringify(opts)}`;
  let m = basicCache.get(key);
  if (!m) {
    m = new THREE.MeshBasicMaterial({
      color,
      transparent: opts.transparent ?? false,
      opacity: opts.opacity ?? 1,
      side: opts.side ?? THREE.FrontSide,
      blending: opts.blending ?? THREE.NormalBlending,
      depthWrite: opts.depthWrite ?? true,
      toneMapped: false,
    });
    basicCache.set(key, m);
  }
  return m;
}

export function uniqueLam(color: string, opts: MatOpts = {}): THREE.MeshLambertMaterial {
  return streetPrint(new THREE.MeshLambertMaterial({
    color,
    flatShading: true,
    emissive: opts.emissive ?? '#000000',
    emissiveIntensity: opts.emissiveIntensity ?? 1,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    side: opts.side ?? THREE.FrontSide,
  }));
}

export function addMesh(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x = 0, y = 0, z = 0,
  sx = 1, sy = 1, sz = 1,
  rx = 0, ry = 0, rz = 0,
  cast = true, receive = false,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.scale.set(sx, sy, sz);
  m.castShadow = cast;
  m.receiveShadow = receive;
  parent.add(m);
  return m;
}

const blobGeo = new THREE.PlaneGeometry(1, 1);
let blobMat: THREE.MeshBasicMaterial | null = null;
export function addBlobShadow(parent: THREE.Object3D, w: number, d: number, y = 0.035, opacity = 0.5) {
  if (!blobMat) {
    blobMat = new THREE.MeshBasicMaterial({
      map: softDiscTexture('rgba(20,12,8,0.6)', 'rgba(20,12,8,0.24)'),
      transparent: true,
      opacity,
      depthWrite: false,
      toneMapped: false,
    });
  }
  const m = new THREE.Mesh(blobGeo, blobMat);
  m.rotation.x = -Math.PI / 2;
  m.position.y = y;
  m.scale.set(w, d, 1);
  m.renderOrder = 2;
  parent.add(m);
  return m;
}

/* ------------------------------------------------------------------ */
/* Humans — low-poly rigs with clear head, torso, arms, legs           */
/* ------------------------------------------------------------------ */

export type BuildKind = 'saree' | 'kurta' | 'hoodie' | 'kurti' | 'shirt';

export interface HumanLook {
  skin: string;
  hair: string;
  top: string;
  bottom: string;
  accent: string;
  build: BuildKind;
  age: 'young' | 'mid' | 'old';
  accessory?: string;
  height?: number;
}

const mk = (
  build: BuildKind, skin: string, hair: string, top: string, bottom: string, accent: string,
  age: 'young' | 'mid' | 'old' = 'mid', accessory?: string, height?: number,
): HumanLook => ({ build, skin, hair, top, bottom, accent, age, accessory, height });

const LOOKS: Record<string, HumanLook> = {
  // customer profiles
  aunty: mk('saree', '#b97852', '#514744', '#d99a2b', '#b3435a', '#f1d98f', 'old', 'bindi', 0.94),
  uncle: mk('kurta', '#a76a48', '#cfcac1', '#f0e2c4', '#d8d2c2', '#3f7e6e', 'old', 'topi', 0.97),
  student: mk('hoodie', '#c58d63', '#221a17', '#3f8c8a', '#33415c', '#e5b449', 'young', 'backpack', 0.98),
  distracted: mk('kurti', '#c18a6d', '#2b201c', '#a5c6b0', '#3f4a5c', '#e5a43c', 'young', 'glasses', 0.95),
  expert: mk('shirt', '#9d6a4a', '#2a2421', '#7a9e8a', '#3b3a44', '#c4592e', 'mid', 'gamcha', 0.96),
  newcomer: mk('hoodie', '#c89976', '#30231f', '#d9a144', '#3b5868', '#2f5f70', 'young', 'backpack', 0.95),
  // ambient residents
  chaiwala: mk('shirt', '#9a6a49', '#2b2320', '#f0e7d4', '#5a5a54', '#c95b2f', 'mid', 'gamcha', 0.97),
  chemist: mk('shirt', '#b98562', '#26201c', '#f4f1e8', '#4e5a64', '#2f7d59', 'mid', 'apron', 0.99),
  grocer: mk('shirt', '#a97753', '#2c2522', '#e7b23e', '#4a4a4f', '#8d3d2e', 'mid', 'apron', 0.98),
  barber: mk('shirt', '#a26f4f', '#211c1a', '#e9e6de', '#3b4252', '#b6452f', 'mid', 'apron', 0.97),
  vendor: mk('kurta', '#b27a54', '#302722', '#d7b25a', '#e8dfcb', '#8a3d2d', 'mid', 'gamcha', 0.96),
  vendor_green: mk('saree', '#b77f5c', '#413633', '#4f8d6b', '#c5523f', '#e9d18a', 'mid', 'bindi', 0.93),
  vendor_red: mk('kurti', '#bd8764', '#2a211e', '#a9463d', '#ded4bd', '#e3b059', 'mid', 'bindi', 0.94),
  aunty_green: mk('saree', '#b67d58', '#463d3a', '#4d886a', '#c9603f', '#efd692', 'old', 'bindi', 0.93),
  aunty_pink: mk('saree', '#c28c68', '#4d4340', '#d9798a', '#5f8a76', '#f2d28f', 'old', 'bindi', 0.93),
  priest: mk('kurta', '#a66c4a', '#b7b2a8', '#e8a23c', '#e7dcc5', '#8f2f25', 'old', 'tilak', 0.96),
  guard: mk('shirt', '#9c6e4f', '#2a2320', '#c8b48d', '#39414a', '#f0d277', 'mid', 'cap', 0.98),
  schoolkid: mk('shirt', '#c08b67', '#241e1b', '#f3f0e8', '#2d446b', '#c83e38', 'young', 'backpack', 0.72),
  schoolkid_blue: mk('shirt', '#bd8964', '#241e1b', '#dfeaf2', '#2d446b', '#2f6fa5', 'young', 'backpack', 0.7),
  guest: mk('kurta', '#aa7654', '#28211d', '#f0d79b', '#efe6d3', '#8f3a2e', 'mid', 'topi', 0.98),
  guest_pink: mk('saree', '#b9805c', '#3c322f', '#e27f93', '#e8c267', '#f6dfa2', 'mid', 'bindi', 0.94),
  guest_yellow: mk('kurta', '#a97452', '#2c2420', '#7f9f63', '#f0e5ce', '#d28732', 'mid', 'gamcha', 0.97),
  wedding_uncle: mk('shirt', '#a46d4d', '#cac5bb', '#d6c09a', '#4f463d', '#8e3a2e', 'old', 'cap', 0.97),
  hub_staff: mk('hoodie', '#ad7857', '#231d1a', '#e77a2f', '#2f3b4c', '#f3e2c0', 'young', 'cap', 0.99),
  uncle_grey: mk('kurta', '#a36d4c', '#c9c3b8', '#e6ddc9', '#ded5c2', '#5f7b6a', 'old', 'topi', 0.96),
  woman_mint: mk('kurti', '#bf8762', '#2e2420', '#a5c9b7', '#e9e0cb', '#dc9e37', 'young', 'bindi', 0.94),
  woman_yellow: mk('kurti', '#b57f5c', '#342925', '#e5b44c', '#b95b4b', '#f2dca4', 'young', 'bindi', 0.95),
  worker_woman: mk('saree', '#a97454', '#3f3532', '#b45c46', '#7a9f87', '#edc87c', 'mid', 'bindi', 0.93),
  student_girl: mk('kurti', '#c08a66', '#2a211d', '#6f9d8e', '#37445f', '#e5b45d', 'young', 'backpack', 0.9),
  oldman: mk('kurta', '#9f6d4e', '#d2cec5', '#e1d5bd', '#e1d5bd', '#7e4a2e', 'old', 'stick', 0.95),
};

export function lookFor(kind: string, override?: Partial<HumanLook>): HumanLook {
  const base = LOOKS[kind] ?? LOOKS.uncle;
  return { ...base, ...(override ?? {}) };
}

export interface HumanRig {
  root: THREE.Group;
  body: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  kneeL: THREE.Group | null;
  kneeR: THREE.Group | null;
  skirt: THREE.Group | null;
  look: HumanLook;
  kind: string;
  /** animated by engine */
  phase: number;
  walkSpeed: number;
  idlePhase: number;
}

export function createHuman(opts:{kind:string;asset?:string;look?:Partial<HumanLook>}):HumanRig{
  const {kind}=opts, id=opts.asset??'ped_'+kind;
  const root=model(id), look=lookFor(kind,opts.look);
  if(opts.look?.top && opts.look.top!==root.userData.shirt){
    const original=new THREE.Color(root.userData.shirt);
    root.traverse(o=>{
      if(o instanceof THREE.Mesh && o.material.color.equals(original)){
        o.material=o.material.clone();o.material.color.set(look.top);
      }
    });
  }
  const get=(key:string)=>part(root,id+'_'+key);
  const optional=(key:string)=>(root.getObjectByName(id+'_'+key) as THREE.Group)??null;
  return {root,kind,look,body:get('body'),head:get('head'),torso:get('torso'),
    armL:get('armL'),armR:get('armR'),legL:get('legL'),legR:get('legR'),
    kneeL:optional('kneeL'),kneeR:optional('kneeR'),skirt:optional('skirt'),
    phase:0,walkSpeed:0,idlePhase:Math.random()*10};
}

/** Standard walk-cycle/idle pose for non-player humans. */
export function animateHuman(rig: HumanRig, dt: number, moving: boolean, time: number) {
  const speed = moving ? 1 : 0;
  rig.walkSpeed += (speed - rig.walkSpeed) * Math.min(1, dt * 7);
  rig.phase += dt * (moving ? 6.2 : 1.2);
  const sw = Math.sin(rig.phase) * 0.55 * rig.walkSpeed;
  rig.legL.rotation.x = sw;
  rig.legR.rotation.x = -sw;
  if (rig.kneeL) rig.kneeL.rotation.x = Math.max(0, -sw) * 0.7;
  if (rig.kneeR) rig.kneeR.rotation.x = Math.max(0, sw) * 0.7;
  rig.armL.rotation.x = -sw * 0.75;
  rig.armR.rotation.x = sw * 0.75;
  rig.body.position.y = Math.abs(Math.sin(rig.phase)) * 0.028 * rig.walkSpeed;
  rig.torso.rotation.x = moving ? 0.055 : 0.015 + Math.sin(time * 0.8 + rig.idlePhase) * 0.012;
  rig.torso.rotation.z = Math.sin(time * 0.55 + rig.idlePhase) * 0.014;
  rig.head.rotation.y = moving ? Math.sin(rig.phase * 0.5 + rig.idlePhase) * 0.08 : Math.sin(time * 0.45 + rig.idlePhase) * 0.26;
  rig.head.rotation.x = Math.sin(time * 0.7 + rig.idlePhase) * 0.025;
  if (rig.skirt) rig.skirt.rotation.z = Math.sin(rig.phase) * 0.045 * rig.walkSpeed;
  rig.body.rotation.z = Math.sin(rig.phase) * 0.022 * rig.walkSpeed;
}

/* ------------------------------------------------------------------ */
/* Delivery scooter + seated rider                                     */
/* ------------------------------------------------------------------ */

export interface ScooterPaint { body: string; panel: string; accent: string }

export interface RiderRig {
  group: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  backpack: THREE.Group | null;
  wardrobe?: {jacket: THREE.MeshStandardMaterial; skin: THREE.MeshStandardMaterial; helmet: THREE.MeshStandardMaterial; bag?: THREE.MeshStandardMaterial};
  armLrest: { x: number; z: number };
  armRrest: { x: number; z: number };
  headRest: number;
}



interface ScooterBase {
  bob: THREE.Group;
  fork: THREE.Group;
  frontWheel: THREE.Group;
  rearWheel: THREE.Group;
  bodyMat: THREE.MeshStandardMaterial;
  panelMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  tailMat: THREE.Material & {color:THREE.Color};
  headMat: THREE.Material & {color:THREE.Color};
  tailGlowMat: THREE.Material;
  beam: THREE.Object3D;
}



export interface VehicleRig {
  root: THREE.Group;
  lean: THREE.Group;
  bob: THREE.Group;
  base: ScooterBase;
  rider: RiderRig;
  wheels: { front: THREE.Group; rear: THREE.Group };
  setPaint(p: ScooterPaint): void;
  setRiderLook(look:{jacket?:string;skin?:string;helmet?:string;bag?:string}):void;
}

export function createDeliveryVehicle(paint:ScooterPaint):VehicleRig{
  const root=model('courier'), m=finishes(root);
  const get=(name:string)=>part(root,name);
  const base:ScooterBase={
    bob:get('bob'),fork:get('fork'),frontWheel:get('frontWheel'),rearWheel:get('rearWheel'),
    bodyMat:m.bodyMat,panelMat:m.panelMat,accentMat:m.accentMat,beam:get('beam'),
    headMat:m.headMat,tailMat:m.tailMat,tailGlowMat:m.tailGlowMat
  };
  const rest=root.userData.rest;
  const rider:RiderRig={group:get('group'),torso:get('torso'),head:get('head'),
    armL:get('armL'),armR:get('armR'),legL:get('legL'),legR:get('legR'),backpack:get('backpack'),
    wardrobe:{jacket:m.jacket,skin:m.skin,helmet:m.helmet,bag:m.bag},
    armLrest:rest,armRrest:{x:rest.x,z:-rest.z},headRest:0};
  const rig:VehicleRig={root,lean:get('lean'),bob:base.bob,base,rider,
    wheels:{front:base.frontWheel,rear:base.rearWheel},
    setPaint(p){m.bodyMat.color.set(p.body);m.panelMat.color.set(p.panel);m.accentMat.color.set(p.accent)},
    setRiderLook(look){
      for(const key of ['jacket','skin','helmet','bag'] as const)if(look[key])m[key].color.set(look[key]!);
    }};
  rig.setPaint(paint);
  return rig;
}

function recolor(root:THREE.Group,palette:Record<string,string>){
  root.traverse(o=>{
    if(!(o instanceof THREE.Mesh))return;
    const color=palette[o.material.color.getHexString()];
    if(color){o.material=o.material.clone();o.material.color.set(color)}
  });
  return root;
}
export function createNpcScooter(paint:ScooterPaint,kind='student'){
  const look=lookFor(kind),base=lookFor('newcomer');
  return recolor(model('scooter'),{a34a55:paint.body,f0e2c9:paint.panel,d5a33f:paint.accent,
    [base.top.slice(1)]:look.top,[base.bottom.slice(1)]:look.bottom,[base.skin.slice(1)]:look.skin});
}
export function createMotorbike(color:string){return recolor(model('motorbike'),{c02f2c:color})}
export function createAutoRickshaw(){return model('rickshaw')}

export interface TreeRig {
  group: THREE.Group;
  crown: THREE.Group;
  phase: number;
}

export function createTree(kind: 'neem' | 'gulmohar' | 'banyan' | 'ashoka' | 'fruit' = 'neem', scale = 1): TreeRig {
  const group=model(kind);
  group.scale.setScalar(scale);
  return {group,crown:part(group,kind+'Crown'),phase:Math.random()*6.28};
}
export function createCow(){return model('cow')}
export function createDog(brown=true){return model(brown?'brownDog':'creamDog')}

export function makeSandwichBoard(text: string, bg = '#e9d8b4', fg = '#3a2b22'): THREE.Group {
  const g = new THREE.Group();
  const wood = lam('#6b4a33');
  addMesh(g, GEO.box, wood, 0, 0.55, -0.05, 0.72, 1.0, 0.06, -0.14, 0, 0, true);
  addMesh(g, GEO.box, wood, 0, 0.55, 0.05, 0.72, 1.0, 0.06, 0.14, 0, 0, true);
  const mat = new THREE.MeshBasicMaterial({ map: textPlate(text, bg, fg, { w: 384, h: 512, border: '#a3743f' }), toneMapped: false });
  addMesh(g, GEO.plane, mat, 0, 0.58, 0.084, 0.56, 0.78, 1, -0.14, 0, 0, false);
  return g;
}

export function softPuffAsset() {
  return steamTexture();
}

export function dustPuffAsset() {
  return dustTexture();
}
