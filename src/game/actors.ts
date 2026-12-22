import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { streetPrint } from './streetPrint';
import * as THREE from 'three';
import { glowTexture, softDiscTexture, steamTexture, textPlate, dustTexture } from './tex';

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

function buildHead(parent: THREE.Group, look: HumanLook): THREE.Group {
  const head = new THREE.Group();
  parent.add(head);
  const skin = lam(look.skin);
  const hair = lam(look.hair);
  const dark = lam('#2a1c15');
  addMesh(head, GEO.cyl, skin, 0, 0.015, 0, 0.06, 0.09, 0.06, 0, 0, 0, true);
  addMesh(head, GEO.sph, skin, 0, 0.17, 0, 0.148, 0.175, 0.15, 0, 0, 0, true);
  // nose, eyes, mouth — enough to make a readable, friendly low-poly face
  addMesh(head, GEO.box, skin, 0, 0.15, 0.154, 0.034, 0.06, 0.045, 0.12, 0, 0, false);
  const eyeW = look.age === 'old' ? 0.023 : 0.026;
  for (const s of [-1, 1]) {
    addMesh(head, GEO.box, dark, s * 0.052, 0.205, 0.144, eyeW, 0.034, 0.012, 0, 0, 0, false);
    if (look.age === 'old') addMesh(head, GEO.box, hair, s * 0.054, 0.242, 0.141, 0.045, 0.01, 0.012, 0, 0, s * 0.15, false);
  }
  addMesh(head, GEO.box, lam('#8f3e32'), 0, 0.092, 0.144, 0.055, 0.012, 0.012, 0, 0, 0, false);
  // hair cap / bun / style
  addMesh(head, GEO.sph, hair, 0, 0.235, -0.025, 0.16, 0.115, 0.158, 0, 0, 0, true);
  if (look.build === 'saree' || look.build === 'kurti') addMesh(head, GEO.sph, hair, 0, 0.185, -0.155, 0.078, 0.078, 0.065, 0, 0, 0, false);
  if (look.age === 'old' && look.build !== 'saree' && look.build !== 'kurti') addMesh(head, GEO.sph, hair, 0, 0.27, -0.05, 0.1, 0.055, 0.1, 0, 0, 0, false);
  if (look.accessory === 'topi' || look.accessory === 'cap') {
    addMesh(head, GEO.cyl, lam(look.accent), 0, 0.345, -0.005, 0.128, 0.11, 0.13, 0, 0, 0, true);
    addMesh(head, GEO.cyl, lam(look.accent), 0, 0.315, 0.055, 0.13, 0.02, 0.11, 0, 0, 0, false);
  }
  if (look.accessory === 'bindi' || look.accessory === 'tilak') {
    addMesh(head, GEO.sph, lam(look.accessory === 'tilak' ? '#e9b44a' : '#a32c2c'), 0, 0.258, 0.146, 0.018, 0.022, 0.006, 0, 0, 0, false);
  }
  if (look.accessory === 'glasses') {
    for (const s of [-1, 1]) {
      addMesh(head, GEO.torus, dark, s * 0.053, 0.205, 0.152, 0.036, 0.03, 0.022, 0, 0, 0, false);
      addMesh(head, GEO.box, dark, s * 0.105, 0.21, 0.1, 0.06, 0.01, 0.012, 0, 0, 0, false);
    }
  }
  if (look.build === 'kurta' || look.build === 'shirt') {
    const stacheCol = look.age === 'old' ? look.hair : '#2c211c';
    if (look.accessory !== 'bindi') addMesh(head, GEO.box, lam(stacheCol), 0, 0.11, 0.16, 0.075, 0.02, 0.018, 0, 0, -0.05, false);
  }
  if (look.accessory === 'apron') {
    // green chemist apron lapel visible at collar
    addMesh(parent, GEO.box, lam('#2f7d59'), 0, 0.36, 0.115, 0.2, 0.16, 0.03, 0, 0, 0, false);
  }
  return head;
}

function buildLeg(parent: THREE.Group, x: number, look: HumanLook, visible: boolean, side: number) {
  const leg = new THREE.Group();
  leg.position.set(x, 0.84, 0);
  parent.add(leg);
  let knee: THREE.Group | null = null;
  if (visible) {
    const trouserMat = lam(look.build === 'shirt' ? look.bottom : look.build === 'kurta' ? look.bottom : look.bottom);
    const skin = lam(look.skin);
    addMesh(leg, GEO.cylTap, look.build === 'kurti' ? skin : trouserMat, 0, -0.19, 0, 0.065, 0.38, 0.07, 0, 0, 0, true);
    knee = new THREE.Group();
    knee.position.y = -0.38;
    leg.add(knee);
    addMesh(knee, GEO.cylTap, look.build === 'kurti' ? skin : trouserMat, 0, -0.2, 0, 0.055, 0.4, 0.06, 0, 0, 0, true);
    addMesh(knee, GEO.box, lam(look.build === 'saree' ? '#5a3b2c' : '#2f2a26'), 0, -0.41, 0.045, 0.095, 0.07, 0.22, 0, 0, 0, true);
    if (look.build === 'kurti' || look.build === 'kurta') addMesh(knee, GEO.box, lam(look.accent), 0, -0.36, 0.0, 0.1, 0.035, 0.1, 0, 0, 0, false);
    void side;
  }
  return { leg, knee };
}

function buildArm(torso: THREE.Group, x: number, look: HumanLook): { shoulder: THREE.Group; elbow: THREE.Group } {
  const shoulder = new THREE.Group();
  shoulder.position.set(x, 0.43, 0);
  torso.add(shoulder);
  const longSleeve = look.build === 'hoodie' || look.build === 'shirt';
  addMesh(shoulder, GEO.cylTap, lam(longSleeve ? look.top : look.top), 0, -0.14, 0, 0.054, 0.28, 0.055, 0, 0, 0, true);
  const elbow = new THREE.Group();
  elbow.position.y = -0.28;
  shoulder.add(elbow);
  addMesh(elbow, GEO.cylTap, lam(longSleeve ? look.top : look.skin), 0, -0.125, 0, 0.043, 0.25, 0.045, 0, 0, 0, true);
  addMesh(elbow, GEO.sph, lam(look.skin), 0, -0.26, 0, 0.052, 0.058, 0.052, 0, 0, 0, false);
  shoulder.rotation.z = x < 0 ? -0.08 : 0.08;
  elbow.rotation.x = -0.14;
  return { shoulder, elbow };
}

export function createHuman(opts: { kind?: string; look?: Partial<HumanLook>; shadow?: boolean } = {}): HumanRig {
  const kind = opts.kind ?? 'uncle';
  const look = lookFor(kind, opts.look);
  const root = new THREE.Group();
  root.name = `human_${kind}`;
  const scale = look.height ?? 1;
  root.scale.setScalar(scale);
  const body = new THREE.Group();
  root.add(body);
  if (opts.shadow !== false) addBlobShadow(root, 0.78, 0.58, 0.03, 0.5);

  const torso = new THREE.Group();
  torso.position.y = 0.84;
  body.add(torso);
  const topMat = lam(look.top);
  const bottomMat = lam(look.bottom);
  const accentMat = lam(look.accent);
  let skirt: THREE.Group | null = null;
  let legVisible = true;
  const legLPos = { x: -0.105, side: -1 };
  const legRPos = { x: 0.105, side: 1 };

  if (look.build === 'saree') {
    legVisible = false;
    skirt = new THREE.Group();
    skirt.position.y = 0.86;
    body.add(skirt);
    addMesh(skirt, GEO.cylTap, bottomMat, 0, -0.41, 0, 0.35, 0.82, 0.28, 0, 0, 0, true);
    addMesh(skirt, GEO.cylTap, accentMat, 0, -0.79, 0, 0.352, 0.06, 0.282, 0, 0, 0, false);
    for (const s of [-1, 1]) addMesh(body, GEO.box, lam('#4a3326'), s * 0.12, 0.035, 0.09, 0.095, 0.055, 0.2, 0, 0, 0, false);
    // pallu draped from shoulder to hip
    const pallu = addMesh(torso, GEO.box, bottomMat, -0.055, 0.22, 0.135, 0.15, 0.62, 0.03, 0, 0, -0.46, true);
    void pallu;
    addMesh(torso, GEO.box, accentMat, 0.035, 0.12, 0.14, 0.022, 0.66, 0.032, 0, 0, -0.46, false);
    addMesh(torso, GEO.cylTap, accentMat, 0, 0.35, 0.11, 0.11, 0.14, 0.04, 0.18, 0, 0.05, false);
  } else if (look.build === 'kurta') {
    addMesh(torso, GEO.cylTap, topMat, 0, 0.035, 0, 0.25, 0.74, 0.165, 0, 0, 0, true);
    addMesh(torso, GEO.cyl, bottomMat, 0, 0.38, 0, 0.075, 0.05, 0.08, 0, 0, 0, false);
    addMesh(torso, GEO.box, accentMat, 0, 0.46, 0.1, 0.055, 0.28, 0.03, 0.06, 0, 0, false);
    for (let i = 0; i < 4; i++) addMesh(torso, GEO.sph, lam('#f6eedb'), 0, 0.5 - i * 0.12, 0.148, 0.014, 0.014, 0.01, 0, 0, 0, false);
    addMesh(body, GEO.box, accentMat, 0, 0.12, 0, 0.0, 0.0, 0.0, 0, 0, 0, false);
  } else if (look.build === 'hoodie') {
    addMesh(torso, GEO.cylTap, topMat, 0, 0.25, 0, 0.255, 0.5, 0.17, 0, 0, 0, true);
    addMesh(torso, GEO.sph, topMat, 0, 0.5, -0.02, 0.2, 0.12, 0.12, 0, 0, 0, true);
    addMesh(torso, GEO.box, lam(look.accent), 0, 0.21, 0.163, 0.24, 0.075, 0.02, 0.08, 0, 0, false);
    addMesh(torso, GEO.box, lam('#e7dcc5'), 0, 0.44, -0.12, 0.28, 0.16, 0.035, 0, 0, 0, false);
    if (look.accessory === 'backpack') {
      addMesh(torso, GEO.box, lam(look.accent), 0, 0.26, -0.21, 0.34, 0.42, 0.18, 0, 0, 0, true);
      addMesh(torso, GEO.box, lam('#2c2b2a'), 0, 0.5, -0.19, 0.36, 0.035, 0.06, 0, 0, 0, false);
    } else {
      addMesh(torso, GEO.box, lam('#2d2b2b'), 0, 0.01, 0.0, 0.27, 0.045, 0.19, 0, 0, 0, false);
    }
  } else if (look.build === 'kurti') {
    addMesh(torso, GEO.cylTap, topMat, 0, 0.19, 0, 0.235, 0.56, 0.16, 0, 0, 0, true);
    addMesh(skirt ?? torso, GEO.cylTap, topMat, 0, 0.22, 0, 0.24, 0.2, 0.17, 0, 0, 0, false);
    // dupatta scarf on one shoulder
    addMesh(torso, GEO.box, accentMat, -0.13, 0.31, 0.13, 0.11, 0.5, 0.028, 0, 0, -0.18, false);
    addMesh(torso, GEO.box, accentMat, -0.08, -0.02, -0.11, 0.12, 0.42, 0.03, 0, 0, 0.12, false);
    addMesh(torso, GEO.box, lam('#2f4f57'), 0, 0.35, 0.135, 0.045, 0.32, 0.028, 0.1, 0, 0, false);
  } else {
    // shirt: untucked, practical
    addMesh(torso, GEO.cylTap, topMat, 0, 0.235, 0, 0.24, 0.48, 0.16, 0, 0, 0, true);
    addMesh(torso, GEO.box, bottomMat, 0, -0.015, 0, 0.255, 0.05, 0.17, 0, 0, 0, false);
    if (look.accessory === 'apron') {
      addMesh(torso, GEO.box, lam('#f1ead9'), 0, 0.16, 0.166, 0.3, 0.5, 0.025, 0, 0, 0, false);
      addMesh(torso, GEO.box, lam('#2f7d59'), 0, 0.16, 0.181, 0.105, 0.5, 0.016, 0, 0, 0, false);
    }
    if (look.accessory === 'gamcha') {
      addMesh(torso, GEO.box, accentMat, 0, 0.43, 0.135, 0.33, 0.075, 0.055, 0.14, 0, 0, false);
      addMesh(torso, GEO.box, accentMat, 0.15, 0.25, 0.13, 0.065, 0.38, 0.035, 0.08, 0, 0.1, true);
    }
  }

  // neck + head
  const head = buildHead(torso, look);
  head.position.set(0, 0.53, 0);

  let armRig = buildArm(torso, -0.235, look);
  const armL = armRig.shoulder;
  armRig = buildArm(torso, 0.235, look);
  const armR = armRig.shoulder;

  // legs (or empty swing groups for sarees)
  const left = buildLeg(body, legLPos.x, look, legVisible, -1);
  const right = buildLeg(body, legRPos.x, look, legVisible, 1);

  if (look.accessory === 'stick') {
    addMesh(armR, GEO.cyl, lam('#5a3d2c'), 0.02, -0.35, 0.04, 0.022, 0.9, 0.022, 0.16, 0, 0, true);
  }

  return {
    root, body, torso, head, armL, armR,
    legL: left.leg, legR: right.leg, kneeL: left.knee, kneeR: right.knee,
    skirt, look, kind, phase: 0, walkSpeed: 0, idlePhase: Math.random() * 10,
  };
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
  wardrobe?: {jacket: THREE.MeshLambertMaterial; skin: THREE.MeshLambertMaterial; helmet: THREE.MeshLambertMaterial; bag?: THREE.MeshLambertMaterial};
  armLrest: { x: number; z: number };
  armRrest: { x: number; z: number };
  headRest: number;
}

function buildSeatedRider(paint: ScooterPaint, withBag: boolean, lookOverride?: Partial<HumanLook>): RiderRig {
  const look: HumanLook = {
    skin: '#b47a57', hair: '#221a17', top: '#e8792e', bottom: '#27364a', accent: '#f1e2c5',
    build: 'hoodie', age: 'young', ...(lookOverride ?? {}),
  };
  const group = new THREE.Group();
  group.position.set(0, 0.92, -0.12);
  const skin = withBag ? uniqueLam(look.skin) : lam(look.skin);
  const uniform = withBag ? uniqueLam(look.top) : lam(look.top);
  const trouser = lam(look.bottom);
  const cream = lam('#f0e1c3');
  const shoe = lam('#282522');
  const black = lam('#252525');
  const dark = lam('#2a1c15');

  // hips / seat
  addMesh(group, GEO.box, trouser, 0, 0.02, 0.0, 0.3, 0.16, 0.26, 0, 0, 0, true);

  const torso = new THREE.Group();
  torso.position.set(0, 0.08, 0);
  torso.rotation.x = 0.12;
  group.add(torso);
  addMesh(torso, GEO.cylTap, uniform, 0, 0.25, 0, 0.245, 0.5, 0.16, 0, 0, 0, true);
  // reflector tape across uniform
  addMesh(torso, GEO.box, cream, 0, 0.3, 0.13, 0.3, 0.038, 0.03, 0.02, 0, 0, false);
  addMesh(torso, GEO.box, lam('#2b3d4b'), 0, 0.41, 0.125, 0.34, 0.07, 0.03, 0, 0, 0, false);
  // small DAAK chest print
  const chestTex = textPlate('DAAK', '#e8792e', '#fff1d6', { w: 256, h: 128, weight: 800, marks: '1' });
  const chestMat = new THREE.MeshBasicMaterial({ map: chestTex, transparent: true, toneMapped: false });
  addMesh(torso, GEO.plane, chestMat, 0.075, 0.33, 0.133, 0.14, 0.07, 1, 0, 0, 0, false);
  // shoulders
  addMesh(torso, GEO.sph, uniform, 0.225, 0.43, 0.0, 0.115, 0.1, 0.12, 0, 0, 0, true);
  addMesh(torso, GEO.sph, uniform, -0.225, 0.43, 0.0, 0.115, 0.1, 0.12, 0, 0, 0, true);
  // neck
  addMesh(torso, GEO.cyl, skin, 0, 0.51, 0, 0.06, 0.09, 0.06, 0, 0, 0, true);

  const head = new THREE.Group();
  head.position.set(0, 0.53, 0);
  torso.add(head);
  const headMesh = addMesh(head, GEO.sph, skin, 0, 0.16, 0, 0.15, 0.18, 0.155, 0, 0, 0, true);
  void headMesh;
  addMesh(head, GEO.sph, dark, 0, 0.17, -0.035, 0.158, 0.165, 0.16, 0, 0, 0, false);
  // face
  addMesh(head, GEO.box, skin, 0, 0.145, 0.155, 0.033, 0.052, 0.04, 0.1, 0, 0, false);
  addMesh(head, GEO.box, dark, -0.053, 0.188, 0.142, 0.026, 0.024, 0.012, 0, 0, 0, false);
  addMesh(head, GEO.box, dark, 0.053, 0.188, 0.142, 0.026, 0.024, 0.012, 0, 0, 0, false);
  addMesh(head, GEO.box, lam('#8f3e32'), 0, 0.102, 0.146, 0.052, 0.014, 0.012, 0, 0, 0, false);
  // half helmet: dome, peak, stripe, chin strap
  const helmetMat = withBag ? uniqueLam(paint.accent) : lam(paint.accent);
  addMesh(head, GEO.sph, helmetMat, 0, 0.23, -0.01, 0.178, 0.145, 0.185, 0, 0, 0, true);
  addMesh(head, GEO.box, cream, 0, 0.205, 0.175, 0.2, 0.03, 0.085, 0.06, 0, 0, false);
  addMesh(head, GEO.box, lam(paint.body), 0, 0.34, -0.005, 0.035, 0.07, 0.26, 0, 0, 0, false);
  addMesh(head, GEO.box, black, 0.11, 0.06, 0.085, 0.018, 0.2, 0.02, 0.18, 0, -0.1, false);
  addMesh(head, GEO.box, black, -0.11, 0.06, 0.085, 0.018, 0.2, 0.02, 0.18, 0, 0.1, false);

  // arms holding the bars
  const armRest = { x: -1.02, z: -0.23 };
  const armL = new THREE.Group();
  armL.position.set(-0.225, 0.43, 0.02);
  armL.rotation.set(armRest.x, 0, armRest.z);
  torso.add(armL);
  addMesh(armL, GEO.cylTap, uniform, 0, -0.14, 0, 0.058, 0.28, 0.06, 0, 0, 0, true);
  const elbowL = new THREE.Group();
  elbowL.position.y = -0.28;
  elbowL.rotation.x = -0.48;
  armL.add(elbowL);
  addMesh(elbowL, GEO.cylTap, uniform, 0, -0.13, 0, 0.048, 0.26, 0.05, 0, 0, 0, true);
  addMesh(elbowL, GEO.box, black, 0, -0.29, 0, 0.075, 0.085, 0.085, 0, 0, 0, true);
  // small cream reflective band
  addMesh(armL, GEO.cyl, cream, 0, -0.21, 0, 0.061, 0.035, 0.063, 0, 0, 0, false);

  const armR = new THREE.Group();
  armR.position.set(0.225, 0.43, 0.02);
  armR.rotation.set(armRest.x, 0, -armRest.z);
  torso.add(armR);
  addMesh(armR, GEO.cylTap, uniform, 0, -0.14, 0, 0.058, 0.28, 0.06, 0, 0, 0, true);
  const elbowR = new THREE.Group();
  elbowR.position.y = -0.28;
  elbowR.rotation.x = -0.48;
  armR.add(elbowR);
  addMesh(elbowR, GEO.cylTap, uniform, 0, -0.13, 0, 0.048, 0.26, 0.05, 0, 0, 0, true);
  addMesh(elbowR, GEO.box, black, 0, -0.29, 0, 0.075, 0.085, 0.085, 0, 0, 0, true);
  addMesh(armR, GEO.cyl, cream, 0, -0.21, 0, 0.061, 0.035, 0.063, 0, 0, 0, false);

  // legs bent along the footboard
  const legL = new THREE.Group();
  legL.position.set(-0.13, 0.0, 0.02);
  group.add(legL);
  legL.rotation.x = -1.12;
  addMesh(legL, GEO.cylTap, trouser, 0, -0.18, 0, 0.085, 0.36, 0.09, 0, 0, 0, true);
  const kneeL = new THREE.Group();
  kneeL.position.y = -0.36;
  kneeL.rotation.x = 1.72;
  legL.add(kneeL);
  addMesh(kneeL, GEO.cylTap, trouser, 0, -0.22, 0, 0.07, 0.44, 0.075, 0, 0, 0, true);
  addMesh(kneeL, GEO.box, shoe, 0, -0.46, 0.05, 0.1, 0.075, 0.22, 0, 0, 0, true);

  const legR = new THREE.Group();
  legR.position.set(0.13, 0.0, 0.02);
  group.add(legR);
  legR.rotation.x = -1.12;
  addMesh(legR, GEO.cylTap, trouser, 0, -0.18, 0, 0.085, 0.36, 0.09, 0, 0, 0, true);
  const kneeR = new THREE.Group();
  kneeR.position.y = -0.36;
  kneeR.rotation.x = 1.72;
  legR.add(kneeR);
  addMesh(kneeR, GEO.cylTap, trouser, 0, -0.22, 0, 0.07, 0.44, 0.075, 0, 0, 0, true);
  addMesh(kneeR, GEO.box, shoe, 0, -0.46, 0.05, 0.1, 0.075, 0.22, 0, 0, 0, true);

  // insulated DAAK bag
  let backpack: THREE.Group | null = null;
  if (withBag) {
    backpack = new THREE.Group();
    backpack.position.set(0, 0.3, -0.3);
    torso.add(backpack);
    const bagMat = uniqueLam('#ef792c');
    addMesh(backpack, GEO.box, bagMat, 0, 0, 0, 0.54, 0.62, 0.4, 0, 0, 0.015, true);
    addMesh(backpack, GEO.box, uniqueLam('#d9661f'), 0, 0.32, 0.0, 0.56, 0.07, 0.42, 0, 0, 0.015, true);
    addMesh(backpack, GEO.box, lam('#3a2a21'), 0, 0.33, -0.199, 0.5, 0.035, 0.02, 0, 0, 0, false);
    addMesh(backpack, GEO.box, lam('#f3e2c0'), 0, -0.17, -0.201, 0.55, 0.045, 0.02, 0, 0, 0, false);
    // Bound seams, lid clasps and reflective tabs on the insulated box.
    for(const side of [-1,1]){
      addMesh(backpack,GEO.box,black,side*.251,0,-.205,.024,.61,.022);
      addMesh(backpack,GEO.box,black,side*.176,.251,-.219,.052,.116,.026);
      addMesh(backpack,GEO.box,cream,side*.176,.242,-.235,.032,.024,.012);
      addMesh(backpack,GEO.box,cream,side*.176,-.261,-.21,.115,.024,.02);
    }
    // side pockets
    for (const s of [-1, 1]) addMesh(backpack, GEO.box, lam('#d96822'), s * 0.282, -0.04, 0.0, 0.035, 0.3, 0.28, 0, 0, 0, false);
    // straps
    for (const s of [-1, 1]) addMesh(backpack, GEO.box, lam('#2d2a28'), s * 0.18, 0.0, 0.215, 0.055, 0.56, 0.03, 0, 0, 0, false);
    const bagTex = textPlate('DAAK', '#ef792c', '#fff2da', { w: 384, h: 256, weight: 800, border: '#f7d9ac' });
    const bagMat2 = new THREE.MeshBasicMaterial({ map: bagTex, toneMapped: false });
    addMesh(backpack, GEO.plane, bagMat2, 0, 0.06, -0.203, 0.42, 0.28, 1, 0, Math.PI, 0, false);
    addMesh(backpack, GEO.box, bagMat2, 0.2845, 0.06, 0.0, 0.001, 0.0, 0.0, 0, 0, 0, false);
  }

  return {
    group, torso, head, armL, armR, legL, legR, backpack,
    wardrobe: {jacket:uniform,skin,helmet:helmetMat,bag:backpack ? (backpack.children[0] as THREE.Mesh).material as THREE.MeshLambertMaterial : undefined},
    armLrest: armRest, armRrest: { x: armRest.x, z: -armRest.z },
    headRest: 0,
  };
}

interface ScooterBase {
  bob: THREE.Group;
  fork: THREE.Group;
  frontWheel: THREE.Group;
  rearWheel: THREE.Group;
  bodyMat: THREE.MeshStandardMaterial;
  panelMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  tailMat: THREE.MeshBasicMaterial;
  headMat: THREE.MeshBasicMaterial;
  tailGlowMat: THREE.MeshBasicMaterial;
  beam: THREE.Object3D;
}

function buildScooterBase(paint: ScooterPaint): ScooterBase {
  const bob = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({color:paint.body,roughness:.31,metalness:.14});
  const panelMat = new THREE.MeshStandardMaterial({color:paint.panel,roughness:.31,metalness:.14});
  const accentMat = new THREE.MeshStandardMaterial({color:paint.accent,roughness:.31,metalness:.14});
  const chrome = new THREE.MeshPhongMaterial({color:0xaeb7ba,specular:0xffffff,shininess:45});
  const tireMat = lam('#211f1e');
  const dark = lam('#2c2c2c');
  const seatMat = lam('#4a3125');
  const tailMat = new THREE.MeshBasicMaterial({ color: '#8f1717', toneMapped: false });
  const headMat = new THREE.MeshBasicMaterial({ color: '#ffefc4', toneMapped: false });
  const tailGlowMat = new THREE.MeshBasicMaterial({ map: glowTexture('rgba(255,60,40,0.9)', 'rgba(255,30,20,0)'), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });

  // rear wheel
  const makeWheel = (radius: number, width: number) => {
    const w = new THREE.Group();
    const rubber = new THREE.MeshStandardMaterial({color:0x242426,roughness:.88});
    const tyre = new THREE.TorusGeometry(radius-width*.62,width*.62,14,40);
    addMesh(w,tyre,rubber,0,0,0,1,1,1,0,Math.PI/2);
    const rim = new THREE.TorusGeometry(radius*.54,.015,8,32);
    addMesh(w,rim,chrome,0,0,0,1,1,1,0,Math.PI/2);
    addMesh(w,GEO.cyl,tireMat,0,0,0,radius*.62,width*.72,radius*.62,0,0,Math.PI/2);
    addMesh(w, GEO.cyl, chrome, 0, 0, 0, radius * 0.52, width + 0.012, radius * 0.52, 0, 0, Math.PI / 2, false);
    addMesh(w, GEO.cyl, dark, 0, 0, 0, radius * 0.2, width + 0.03, radius * 0.2, 0, 0, Math.PI / 2, false);
    for (let i = 0; i < 5; i++) addMesh(w, GEO.box, chrome, 0, 0, 0, width * 0.5, radius * 0.92, 0.025, (i * Math.PI) / 5, 0, 0, false);
    return w;
  };
  const rearWheel = makeWheel(0.285, 0.11);
  rearWheel.position.set(0, 0.285, -0.64);
  bob.add(rearWheel);

  // front fork + wheel
  const fork = new THREE.Group();
  fork.position.set(0, 0.3, 0.72);
  bob.add(fork);
  const frontWheel = makeWheel(0.285, 0.1);
  fork.add(frontWheel);
  for (const s of [-1, 1]) addMesh(fork, GEO.cyl, chrome, s * 0.105, 0.31, -0.045, 0.028, 0.62, 0.028, 0.3, 0, 0, true);
  addMesh(fork, GEO.box, bodyMat, 0, 0.32, -0.03, 0.2, 0.055, 0.62, 0.1, 0, 0, false);
  addMesh(fork, GEO.cyl, dark, 0.12, 0.01, 0, 0.055, 0.06, 0.055, 0, 0, Math.PI / 2, false);

  // floorboard / chassis
  addMesh(bob, GEO.box, dark, 0, 0.4, 0.02, 0.38, 0.065, 0.98, 0, 0, 0, true);
  addMesh(bob, GEO.box, lam('#3b3a37'), 0, 0.437, 0.02, 0.3, 0.012, 0.76, 0, 0, 0, false);
  for (let i = 0; i < 5; i++) addMesh(bob, GEO.box, bodyMat, 0, 0.445, -0.28 + i * 0.16, 0.08, 0.009, 0.016, 0, 0, 0, false);
  addMesh(bob, GEO.box, dark, 0, 0.56, 0.31, 0.15, 0.2, 0.34, 0.22, 0, 0, false);

  // main rear body
  addMesh(bob, GEO.box, bodyMat, 0, 0.62, -0.24, 0.36, 0.32, 0.78, 0.04, 0, 0, true);
  addMesh(bob, GEO.cyl, bodyMat, 0, 0.6, -0.52, 0.19, 0.65, 0.19, Math.PI / 2, 0, 0, true);
  for (const s of [-1, 1]) {
    addMesh(bob, GEO.box, bodyMat, s * 0.2, 0.56, -0.2, 0.12, 0.36, 0.72, 0.06, 0, 0, true);
    addMesh(bob, GEO.box, accentMat, s * 0.213, 0.57, -0.05, 0.058, 0.055, 0.82, 0.06, 0, 0, true);
    addMesh(bob, GEO.box, panelMat, s * 0.19, 0.67, -0.56, 0.07, 0.24, 0.34, 0.08, 0, 0, false);
    // suspension springs
    addMesh(bob, GEO.cyl, chrome, s * 0.155, 0.43, -0.58, 0.028, 0.34, 0.028, 0.3, 0, 0, false);
    // sari guard / foot rest
    addMesh(bob, GEO.box, chrome, s * 0.26, 0.37, 0.16, 0.16, 0.025, 0.05, 0, 0, 0, false);
  }
  addMesh(bob, GEO.box, dark, 0, 0.34, -0.32, 0.2, 0.1, 0.52, 0, 0, 0, false);
  // exhaust
  addMesh(bob, GEO.cyl, chrome, 0.225, 0.35, -0.42, 0.048, 0.62, 0.048, Math.PI / 2, 0, 0.12, true);
  addMesh(bob, GEO.cyl, dark, 0.225, 0.35, -0.755, 0.058, 0.16, 0.058, Math.PI / 2, 0, 0.12, false);

  // front apron / leg shield
  addMesh(bob, GEO.box, bodyMat, 0, 0.69, 0.5, 0.46, 0.65, 0.13, -0.16, 0, 0, true);
  addMesh(bob, GEO.box, panelMat, 0, 0.75, 0.575, 0.34, 0.3, 0.045, -0.16, 0, 0, true);
  addMesh(bob, GEO.box, accentMat, 0, 0.57, 0.6, 0.4, 0.04, 0.065, -0.13, 0, 0, false);
  addMesh(bob, GEO.box, chrome, 0, 0.49, 0.63, 0.24, 0.035, 0.06, 0, 0, 0, false);
  // headlight
  addMesh(bob, GEO.cyl, headMat, 0, 0.88, 0.6, 0.095, 0.05, 0.095, Math.PI / 2, 0, 0, false);
  addMesh(bob, GEO.cyl, chrome, 0, 0.88, 0.585, 0.117, 0.035, 0.117, Math.PI / 2, 0, 0, false);
  const beam = new THREE.Object3D();
  beam.position.set(0, 0.88, 0.64);
  bob.add(beam);
  // indicators on the apron
  for (const s of [-1, 1]) addMesh(bob, GEO.sph, basicMat('#ffb23e'), s * 0.215, 0.85, 0.55, 0.042, 0.035, 0.04, 0, 0, 0, false);

  // seat and grab rail
  addMesh(bob, GEO.box, seatMat, 0, 0.9, -0.24, 0.35, 0.115, 0.7, 0.035, 0, 0, true);
  addMesh(bob, GEO.box, chairMat(), 0, 0.9, -0.24, 0.37, 0.03, 0.72, 0.035, 0, 0, false);
  addMesh(bob, GEO.box, seatMat, 0, 0.86, -0.62, 0.33, 0.06, 0.22, 0.02, 0, 0, true);
  for (const s of [-1, 1]) addMesh(bob, GEO.cyl, chrome, s * 0.19, 0.93, -0.55, 0.017, 0.5, 0.017, Math.PI / 2, 0, 0, false);

  // handlebar assembly
  addMesh(bob, GEO.cyl, dark, 0, 1.02, 0.43, 0.024, 0.66, 0.024, 0, 0, Math.PI / 2, true);
  for (const s of [-1, 1]) {
    addMesh(bob, GEO.cyl, dark, s * 0.31, 1.02, 0.43, 0.038, 0.14, 0.038, 0, 0, Math.PI / 2, true);
    // mirrors
    addMesh(bob, GEO.cyl, chrome, s * 0.3, 1.14, 0.43, 0.012, 0.28, 0.012, 0, 0, s * 0.36, false);
    addMesh(bob, GEO.box, lam('#4e6c7a', { emissive: '#22333a', emissiveIntensity: 0.3 }), s * 0.365, 1.27, 0.43, 0.115, 0.085, 0.03, 0.1, s * 0.2, 0, false);
    addMesh(bob, GEO.cyl, chrome, s * 0.3, 0.99, 0.44, 0.009, 0.15, 0.009, 0.2, 0, s * 0.2, false);
  }
  // head cowl / speedometer
  addMesh(bob, GEO.sph, bodyMat, 0, 0.98, 0.51, 0.19, 0.14, 0.13, 0, 0, 0, true);
  addMesh(bob, GEO.cyl, panelMat, 0, 1.045, 0.47, 0.065, 0.035, 0.065, 0.4, 0, 0, false);

  // Curved fairing, steel grab rail and inset rear lamp.
  for(const side of [-1,1]){
    addMesh(bob,GEO.sph,bodyMat,side*.182,.606,-.45,.115,.17,.36);
    addMesh(bob,GEO.cyl,chrome,side*.206,.805,-.61,.014,.44,.014,1.42,0,0);
  }
  addMesh(bob,GEO.cyl,chrome,0,.84,-.825,.016,.43,.016,0,0,Math.PI/2);
  addMesh(bob,GEO.box,dark,0,.695,-.861,.285,.13,.058);
  // tail lamp and registration plate
  addMesh(bob, GEO.box, tailMat, 0, 0.7, -0.897, 0.235, 0.085, 0.055, 0, 0, 0, false);
  const glow = addMesh(bob, GEO.plane, tailGlowMat, 0, 0.7, -0.935, 0.5, 0.36, 1, 0, Math.PI, 0, false);
  glow.renderOrder = 3;
  for (const s of [-1, 1]) addMesh(bob, GEO.sph, basicMat('#ffb23e'), s * 0.21, 0.67, -0.77, 0.04, 0.03, 0.035, 0, 0, 0, false);
  const plateTex = textPlate('MH 12 DQ 0421', '#f2e7c9', '#2f2a24', { w: 384, h: 128, border: '#2f2a24', weight: 800, marks: '1' });
  const plateMat = new THREE.MeshBasicMaterial({ map: plateTex, toneMapped: true });
  addMesh(bob, GEO.plane, plateMat, 0, 0.52, -0.865, 0.26, 0.095, 1, 0.12, Math.PI, 0, false);
  // rear mudguard
  addMesh(bob, GEO.box, bodyMat, 0, 0.55, -0.67, 0.16, 0.075, 0.46, 0.32, 0, 0, false);

  return { bob, fork, frontWheel, rearWheel, bodyMat, panelMat, accentMat, tailMat, headMat, tailGlowMat, beam };
}

function chairMat(): THREE.MeshLambertMaterial {
  return lam('#5a3c2d');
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

function finishScooter(base:ScooterBase,rider:RiderRig){
  // Preserve animation pivots and wardrobe material references. Round in metres
  // before applying the original transform so narrow panels keep an even bevel.
  const oval = new THREE.SphereGeometry(1,28,18);
  const tube = new THREE.CylinderGeometry(1,1,1,24);
  const cloth = new THREE.LatheGeometry([
    [.05,-.5],[.83,-.49],[.97,-.39],[.92,-.15],[.94,.04],
    [.86,.3],[.79,.42],[.64,.48],[.05,.5]
  ].map(([x,y])=>new THREE.Vector2(x,y)),20);
  base.bob.traverse(node=>{
    if(!(node instanceof THREE.Mesh))return;
    const {x,y,z}=node.scale;
    const thin=Math.min(x,y,z);
    if(node.geometry===GEO.box && thin>.026){
      const radius=Math.min(.085,thin*.36);
      node.geometry=new RoundedBoxGeometry(x,y,z,2,radius).scale(1/x,1/y,1/z);
    }else if(node.geometry===GEO.sph)node.geometry=oval;
    else if(node.geometry===GEO.cyl)node.geometry=tube;
    else if(node.geometry===GEO.cylTap)node.geometry=cloth;
    if(node.material instanceof THREE.MeshLambertMaterial && node.material.flatShading){
      // Shared scenery materials must retain their own shading.
      if(Object.values(rider.wardrobe??{}).includes(node.material))node.material.flatShading=false;
      else {node.material=node.material.clone();node.material.flatShading=false;}
    }
  });
  // Rolled enamel side cowls and polished trim following the rear wheel arch.
  for(const side of [-1,1]){
    addMesh(base.bob,oval,base.bodyMat,.20*side,.585,-.355,.128,.205,.46);
    const rail=new THREE.CatmullRomCurve3([
      new THREE.Vector3(.17*side,.62,-.84),new THREE.Vector3(.30*side,.65,-.64),
      new THREE.Vector3(.33*side,.64,-.36),new THREE.Vector3(.28*side,.56,.02)]);
    addMesh(base.bob,new THREE.TubeGeometry(rail,24,.012,8,false),
      new THREE.MeshPhongMaterial({color:0xdce3dd,shininess:65}));
  }
  if(rider.backpack){
    rider.backpack.scale.set(.88,.84,.94);
    rider.backpack.position.y-=.045;
  }
}

export function createDeliveryVehicle(paint: ScooterPaint): VehicleRig {
  const root = new THREE.Group();
  root.name = 'daak_scooter';
  const lean = new THREE.Group();
  root.add(lean);
  const base = buildScooterBase(paint);
  lean.add(base.bob);
  const rider = buildSeatedRider(paint, true);
  base.bob.add(rider.group);
  finishScooter(base,rider);
  addBlobShadow(root, 1.06, 2.15, 0.036, 0.62);
  // tiny headlight glow visible in golden hour / night
  const glowMat = new THREE.MeshBasicMaterial({ map: glowTexture('rgba(255,240,190,0.75)', 'rgba(255,220,150,0)'), transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), glowMat);
  halo.position.set(0, 0.88, 0.72);
  base.bob.add(halo);
  const rig: VehicleRig = {
    root, lean, bob: base.bob, base, rider,
    wheels: { front: base.frontWheel, rear: base.rearWheel },
    setRiderLook(look) {
      for (const key of ['jacket','skin','helmet','bag'] as const) if(look[key]) rider.wardrobe?.[key]?.color.set(look[key]!);
    },
    setPaint(p: ScooterPaint) {
      base.bodyMat.color.set(p.body);
      base.panelMat.color.set(p.panel);
      base.accentMat.color.set(p.accent);
      if (rider.backpack) {
        // keep the bag bright orange and instantly readable; only the lid follows the scooter accent
        const lid = rider.backpack.children[1] as THREE.Mesh | undefined;
        if (lid && (lid.material as THREE.MeshLambertMaterial).color) (lid.material as THREE.MeshLambertMaterial).color.set('#d9661f');
      }
    },
  };
  return rig;
}

/** A simpler optional NPC scooter used in traffic; has a rider but no parcel bag. */
export function createNpcScooter(paint: ScooterPaint, kind = 'student'): THREE.Group {
  const root = new THREE.Group();
  const lean = new THREE.Group();
  root.add(lean);
  const base = buildScooterBase(paint);
  lean.add(base.bob);
  const look = lookFor(kind);
  const rider = buildSeatedRider(paint, false, { skin: look.skin, hair: look.hair, top: look.top, bottom: look.bottom, accent: look.accent });
  base.bob.add(rider.group);
  finishScooter(base,rider);
  addBlobShadow(root, 1.05, 2.1, 0.036, 0.55);
  void rider;
  return root;
}

/** Parked motorbike (used as the red motorcycle clue outside House 27). */
export function createMotorbike(color: string): THREE.Group {
  const g = new THREE.Group();
  const body = uniqueLam(color);
  const dark = lam('#252322');
  const chrome = lam('#c7c1b4');
  const tire = lam('#1f1d1c');
  addBlobShadow(g, 0.85, 1.95, 0.03, 0.5);
  for (const z of [-0.58, 0.58]) {
    const w = addMesh(g, GEO.cyl, tire, 0, 0.3, z, 0.3, 0.09, 0.3, 0, 0, Math.PI / 2, true);
    void w;
    addMesh(g, GEO.cyl, chrome, 0, 0.3, z, 0.15, 0.1, 0.15, 0, 0, Math.PI / 2, false);
  }
  addMesh(g, GEO.box, dark, 0, 0.48, 0.02, 0.2, 0.3, 0.7, 0, 0, 0, true);
  addMesh(g, GEO.sph, body, 0, 0.76, 0.12, 0.21, 0.19, 0.38, -0.15, 0, 0, true);
  addMesh(g, GEO.box, body, 0, 0.72, 0.42, 0.3, 0.28, 0.08, 0.25, 0, 0, true);
  addMesh(g, GEO.box, dark, 0, 0.81, -0.32, 0.24, 0.085, 0.5, 0.04, 0, 0, true);
  addMesh(g, GEO.box, chrome, 0, 0.57, -0.6, 0.2, 0.06, 0.38, 0.3, 0, 0, false);
  addMesh(g, GEO.cyl, chrome, 0, 0.99, 0.5, 0.026, 0.66, 0.026, 0, 0, Math.PI / 2, true);
  addMesh(g, GEO.cyl, dark, 0, 0.71, 0.5, 0.03, 0.55, 0.03, 0.3, 0, 0, false);
  addMesh(g, GEO.sph, basicMat('#fff0c5'), 0, 0.86, 0.58, 0.09, 0.09, 0.06, 0, 0, 0, false);
  addMesh(g, GEO.cyl, chrome, 0, 0.46, -0.45, 0.05, 0.85, 0.05, Math.PI / 2, 0, 0.14, true);
  addMesh(g, GEO.cyl, dark, 0.12, 0.46, -0.84, 0.06, 0.2, 0.06, Math.PI / 2, 0, 0.14, false);
  return g;
}

/* ------------------------------------------------------------------ */
/* Auto-rickshaw                                                       */
/* ------------------------------------------------------------------ */

export function createAutoRickshaw(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'auto_rickshaw';
  const yellow = uniqueLam('#e1aa30');
  const green = uniqueLam('#3d7254');
  const dark = lam('#252423');
  const tire = lam('#1d1c1b');
  const chrome = lam('#c9c2b3');
  addBlobShadow(g, 1.35, 2.55, 0.036, 0.6);
  // body tub
  addMesh(g, GEO.box, yellow, 0, 0.6, -0.18, 1.25, 0.6, 1.9, 0, 0, 0, true);
  addMesh(g, GEO.sph, yellow, 0, 0.82, 0.62, 0.62, 0.48, 0.55, 0, 0, 0, true);
  addMesh(g, GEO.box, yellow, 0, 0.45, 0.8, 1.14, 0.34, 0.35, -0.18, 0, 0, true);
  addMesh(g, GEO.box, dark, 0, 0.26, 0, 1.08, 0.13, 2.1, 0, 0, 0, true);
  // green canopy
  addMesh(g, GEO.cyl, green, 0, 1.73, -0.15, 0.76, 0.11, 1.18, 0, 0, 0, true);
  addMesh(g, GEO.box, green, 0, 1.65, -0.2, 1.28, 0.2, 1.86, 0, 0, 0, true);
  addMesh(g, GEO.sph, green, 0, 1.65, 0.66, 0.67, 0.23, 0.56, 0, 0, 0, true);
  // windscreen
  addMesh(g, GEO.box, lam('#9cc0c9', { transparent: true, opacity: 0.38 }), 0, 1.37, 0.74, 1.1, 0.65, 0.045, -0.24, 0, 0, false);
  addMesh(g, GEO.cyl, dark, 0, 1.72, 0.77, 0.03, 1.25, 0.03, 0, 0, Math.PI / 2, false);
  // headlight + indicators
  addMesh(g, GEO.cyl, basicMat('#fff1c7'), 0, 0.98, 1.0, 0.14, 0.06, 0.14, Math.PI / 2, 0, 0, false);
  addMesh(g, GEO.sph, yellow, 0, 0.82, 1.0, 0.27, 0.2, 0.15, 0, 0, 0, true);
  for (const s of [-1, 1]) addMesh(g, GEO.sph, basicMat('#ffb43c'), s * 0.4, 0.7, 0.98, 0.065, 0.055, 0.045, 0, 0, 0, false);
  // seat + driver
  addMesh(g, GEO.box, lam('#2f2a26'), 0, 0.89, -0.1, 1.08, 0.12, 0.95, 0, 0, 0, true);
  addMesh(g, GEO.box, lam('#b6402e'), 0, 0.95, -0.05, 1.04, 0.04, 0.62, 0, 0, 0, false);
  // rear seat bench and cover
  addMesh(g, GEO.box, dark, 0, 0.9, -0.65, 1.06, 0.16, 0.35, 0, 0, 0, false);
  addMesh(g, GEO.box, lam('#d9c9a7'), 0, 1.38, -1.08, 1.12, 0.62, 0.06, 0.12, 0, 0, false);
  // wheels
  for (const [x, z] of [[0, 0.72], [-0.6, -0.65], [0.6, -0.65]] as const) {
    addMesh(g, GEO.cyl, tire, x, 0.29, z, 0.29, 0.12, 0.29, 0, 0, Math.PI / 2, true);
    addMesh(g, GEO.cyl, chrome, x, 0.29, z, 0.13, 0.135, 0.13, 0, 0, Math.PI / 2, false);
  }
  addMesh(g, GEO.cyl, chrome, 0, 0.8, 0.45, 0.024, 0.62, 0.024, 0, 0, Math.PI / 2, false);
  for (const s of [-1, 1]) addMesh(g, GEO.box, dark, s * 0.56, 1.02, 0.58, 0.03, 0.36, 0.03, 0, 0, 0, false);
  // driver, seated
  const driver = createHuman({ kind: 'uncle_grey', shadow: false });
  driver.root.scale.setScalar(0.82);
  driver.root.position.set(0, 0.16, 0.25);
  driver.torso.rotation.x = 0.12;
  driver.armL.rotation.x = -0.9;
  driver.armR.rotation.x = -0.9;
  driver.legL.rotation.x = -1.15;
  driver.legR.rotation.x = -1.15;
  if (driver.kneeL) driver.kneeL.rotation.x = 1.3;
  if (driver.kneeR) driver.kneeR.rotation.x = 1.3;
  g.add(driver.root);
  return g;
}

/* ------------------------------------------------------------------ */
/* Trees, cows, dogs, lamps                                            */
/* ------------------------------------------------------------------ */

export interface TreeRig {
  group: THREE.Group;
  crown: THREE.Group;
  phase: number;
}

export function createTree(kind: 'neem' | 'gulmohar' | 'banyan' | 'ashoka' | 'fruit' = 'neem', scale = 1): TreeRig {
  const group = new THREE.Group();
  const crown = new THREE.Group();
  group.add(crown);
  const trunkMat = lam('#6b4c33');
  const leafMat = lam(kind === 'gulmohar' ? '#5c8b43' : kind === 'ashoka' ? '#3e6c46' : kind === 'banyan' ? '#3d6a3d' : '#4e7c43');
  const leaf2 = lam(kind === 'gulmohar' ? '#6f9c4e' : '#6e9550');
  const trunkH = kind === 'banyan' ? 3.0 : kind === 'ashoka' ? 2.8 : 3.2;
  addMesh(group, GEO.cylTap, trunkMat, 0, trunkH / 2, 0, 0.28, trunkH, 0.28, 0, 0, 0.03, true);
  if (kind === 'banyan') {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.3;
      addMesh(group, GEO.cylTap, trunkMat, Math.cos(a) * 0.6, 1.5, Math.sin(a) * 0.6, 0.045, 3.0, 0.045, 0.05, 0, 0, false);
    }
  }
  const cy = trunkH + 0.75;
  const blobs: [number, number, number, number][] = [
    [0, 0, 0, 2.25], [-1.35, 0.25, 0.35, 1.45], [1.3, 0.2, -0.35, 1.5], [0.15, 0.75, -1.25, 1.55], [-0.2, 0.62, 1.25, 1.35],
  ];
  blobs.forEach(([x, y, z, r], i) => {
    addMesh(crown, GEO.ico, i % 2 ? leaf2 : leafMat, x, cy + y * 1.15, z, r * 1.1, r * 0.8, r, 0.2 * i, i, 0.3 * i, true);
  });
  if (kind === 'gulmohar') {
    const flower = basicMat('#e98532');
    for (let i = 0; i < 7; i++) {
      const a = i * 1.7;
      addMesh(crown, GEO.sph, flower, Math.cos(a) * 1.7, cy + 0.35 + Math.sin(i) * 0.5, Math.sin(a) * 1.4, 0.27, 0.2, 0.27, 0, 0, 0, false);
    }
  }
  if (kind === 'fruit') {
    const fruit = basicMat('#d8a435');
    for (let i = 0; i < 5; i++) addMesh(crown, GEO.sph, fruit, Math.cos(i * 1.5) * 1.2, cy - 0.2 + (i % 2) * 0.5, Math.sin(i * 1.5) * 1.1, 0.16, 0.16, 0.16, 0, 0, 0, false);
  }
  group.scale.setScalar(scale);
  return { group, crown, phase: Math.random() * 6.28 };
}

export function createCow(): THREE.Group {
  const g = new THREE.Group();
  const white = lam('#e9e2d1');
  const grey = lam('#8a8377');
  const black = lam('#3a3631');
  const pink = lam('#d79a8b');
  addBlobShadow(g, 1.9, 3.0, 0.03, 0.45);
  // body
  addMesh(g, GEO.sph, white, 0, 0.95, -0.1, 0.55, 0.58, 1.05, 0, 0, 0, true);
  addMesh(g, GEO.box, white, 0, 1.25, -1.0, 0.9, 0.2, 0.36, 0, 0, 0, false);
  // legs folded / resting
  for (const [x, z] of [[-0.3, 0.45], [0.3, 0.45], [-0.32, -0.55], [0.32, -0.55]] as const) {
    addMesh(g, GEO.cylTap, grey, x, 0.22, z, 0.13, 0.44, 0.13, 0.3, 0, 0, true);
    addMesh(g, GEO.box, black, x, 0.08, z + 0.07, 0.15, 0.14, 0.2, 0, 0, 0, false);
  }
  // neck + head
  const neck = addMesh(g, GEO.cylTap, white, 0, 1.05, 0.92, 0.3, 0.9, 0.32, 0.85, 0, 0, true);
  void neck;
  addMesh(g, GEO.sph, white, 0, 1.26, 1.36, 0.27, 0.3, 0.38, -0.15, 0, 0, true);
  addMesh(g, GEO.sph, pink, 0, 1.13, 1.67, 0.19, 0.15, 0.2, 0, 0, 0, true);
  addMesh(g, GEO.sph, pink, 0, 1.08, 1.52, 0.16, 0.09, 0.14, 0, 0, 0, false);
  for (const s of [-1, 1]) {
    addMesh(g, GEO.box, black, s * 0.115, 1.39, 1.55, 0.045, 0.06, 0.045, 0, 0, 0, false);
    addMesh(g, GEO.sph, white, s * 0.23, 1.34, 1.24, 0.1, 0.07, 0.07, 0, 0, 0, false);
    addMesh(g, GEO.cone, grey, s * 0.15, 1.55, 1.25, 0.055, 0.3, 0.055, 0.2, 0, s * 0.85, true);
    addMesh(g, GEO.box, black, s * 0.31, 1.22, 1.22, 0.09, 0.2, 0.06, 0, 0, s * 0.3, false);
  }
  // neck bell + rope
  addMesh(g, GEO.torus, basicMat('#c99a2e'), 0, 1.02, 1.25, 0.16, 0.17, 0.16, Math.PI / 2, 0, 0, false);
  addMesh(g, GEO.cone, lam('#c4952c'), 0, 0.86, 1.3, 0.07, 0.13, 0.07, 0, 0, Math.PI, false);
  // tail
  addMesh(g, GEO.cyl, black, 0.05, 0.75, -1.15, 0.035, 0.8, 0.035, 0.4, 0, 0.2, false);
  addMesh(g, GEO.sph, black, 0.1, 0.32, -1.32, 0.1, 0.15, 0.1, 0, 0, 0, false);
  g.rotation.y = 0.45;
  return g;
}

export function createDog(brown = true): THREE.Group {
  const g = new THREE.Group();
  const fur = lam(brown ? '#b27f4f' : '#d9cfbe');
  const dark = lam('#3a2b22');
  addBlobShadow(g, 0.9, 1.4, 0.025, 0.4);
  addMesh(g, GEO.cylTap, fur, 0, 0.37, 0, 0.16, 0.7, 0.18, Math.PI / 2, 0, 0, true);
  addMesh(g, GEO.sph, fur, 0, 0.5, 0.42, 0.18, 0.19, 0.24, 0, 0, 0, true);
  addMesh(g, GEO.box, fur, 0, 0.56, 0.63, 0.17, 0.14, 0.21, 0.08, 0, 0, true);
  addMesh(g, GEO.box, dark, 0, 0.52, 0.745, 0.06, 0.045, 0.045, 0, 0, 0, false);
  for (const s of [-1, 1]) {
    addMesh(g, GEO.cone, dark, s * 0.13, 0.68, 0.55, 0.06, 0.16, 0.05, 0.25, 0, s * 0.4, true);
    addMesh(g, GEO.box, dark, s * 0.06, 0.46, 0.76, 0.03, 0.025, 0.02, 0, 0, 0, false);
    for (const z of [-0.22, 0.2]) addMesh(g, GEO.cylTap, fur, s * 0.1, 0.14, z, 0.045, 0.28, 0.045, 0, 0, 0, true);
  }
  addMesh(g, GEO.cyl, fur, 0, 0.46, -0.42, 0.035, 0.35, 0.035, -0.9, 0, 0, false);
  return g;
}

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
