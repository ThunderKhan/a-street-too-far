import * as THREE from 'three';
import { PLACEMENTS, SPECIALS, placeAt, hashString, type Placement } from './worldData';
import {
  GEO, addMesh, addBox, lam, basicMat, addGlow, addSignBoard, addTreeAt, clothOnLine, poster,
  signTexture, textPlate, canvasTexture, fitFont, FONT_DISPLAY, PAL, type Env,
} from './worldKit';
import { createMotorbike, createNpcScooter } from './actors';

export interface BDef {
  id: string;
  p: Placement;
  floors: number;
  color: string;
  trim: string;
  roof?: string;
  dado?: string;
  shutterColor?: string;
  gateColor?: string;
  nameplate?: string;
  nameText?: string;
  tanks?: number;
  tankColor?: string;
  balcony?: 'none' | 'single' | 'full';
  clothesline?: boolean;
  dish?: boolean;
  ac?: boolean;
  potted?: boolean;
  garden?: boolean;
  shopType?: 'medical' | 'general' | 'barber' | 'bakery' | 'electronics';
  /** no compound wall / gate (school, etc.) */
  wall?: boolean;
  doorWood?: string;
  blankGround?: boolean;
}

const schoolP = placeAt(
  'school_building', SPECIALS.school.x, SPECIALS.school.z,
  Math.sin(SPECIALS.school.yaw), Math.cos(SPECIALS.school.yaw), SPECIALS.school.w, SPECIALS.school.d,
);
const P = PLACEMENTS;

export const DEFS: Record<string, BDef> = {
  medical_store: {
    id: 'medical_store', p: P.medical_store, floors: 2, color: '#d8e5d7', trim: '#f4ecd9', roof: '#8b8f86', dado: '#e9f0e6',
    shutterColor: '#386a54', shopType: 'medical', wall: false, tankColor: '#2c2c2c', tanks: 1, dish: true,
  },
  general_store: {
    id: 'general_store', p: P.general_store, floors: 2, color: '#dcb267', trim: '#f2e3c8', roof: '#985f45', dado: '#c58f49',
    shutterColor: '#2f5c7a', shopType: 'general', wall: false, tanks: 1, clothesline: true, ac: true,
  },
  barber_shop: {
    id: 'barber_shop', p: P.barber_shop, floors: 1, color: '#cfe0d7', trim: '#f0e3ca', roof: '#98614b', dado: '#e6d5ba',
    shutterColor: '#375a6d', shopType: 'barber', wall: false, tanks: 1, dish: true,
  },
  bakery: {
    id: 'bakery', p: P.bakery, floors: 2, color: '#f0ddc2', trim: '#a5c9b4', roof: '#9c6850', dado: '#d9be95',
    shutterColor: '#3e7d6e', shopType: 'bakery', wall: false, tanks: 1, clothesline: true, potted: true, ac: true,
  },
  sethi_electronics: {
    id: 'sethi_electronics', p: P.house_sethi, floors: 2, color: '#decfb4', trim: '#f3e7d2', roof: '#8f5e47', dado: '#a9bfc7',
    shutterColor: '#50646e', shopType: 'electronics', wall: false, tanks: 1, ac: true, dish: true,
  },
  blue_gate_14: {
    id: 'blue_gate_14', p: P.blue_gate_14, floors: 1, color: '#f0e0c4', trim: '#d9c29c', roof: '#a35d42', dado: '#e2ceac',
    shutterColor: '#2c5b7e', gateColor: '#2176cf', nameplate: '14', nameText: 'SHARMA NIWAS',
    tanks: 1, tankColor: '#232323', potted: true, garden: true, ac: true, clothesline: false, dish: false,
  },
  blue_gate_27: {
    id: 'blue_gate_27', p: P.blue_gate_27, floors: 2, color: '#dfa957', trim: '#f4e4c6', roof: '#8d583e', dado: '#c98f4a',
    shutterColor: '#2a5f88', gateColor: '#2176cf', nameplate: '27', nameText: 'VERMA NIWAS',
    tanks: 2, tankColor: '#232323', potted: true, clothesline: true, ac: true, dish: true,
  },
  pink_apartments: {
    id: 'pink_apartments', p: P.pink_apartments, floors: 3, color: '#e5a1a3', trim: '#f2e4cc', roof: '#9f6658', dado: '#d68d92',
    shutterColor: '#3a6281', gateColor: '#3f556a', nameplate: 'GATE 1', nameText: 'ANAND BHAWAN',
    tanks: 3, tankColor: '#222222', balcony: 'full', clothesline: true, potted: true, dish: true,
  },
  house_iqbal: {
    id: 'house_iqbal', p: P.house_iqbal, floors: 2, color: '#68a49c', trim: '#efdfc5', roof: '#925d45', dado: '#4f8b84',
    shutterColor: '#4a6f80', gateColor: '#80bf94', nameplate: '31-B', nameText: 'IQBAL',
    tanks: 1, tankColor: '#242424', clothesline: true, potted: true, dish: false, ac: false,
  },
  house_kuan: {
    id: 'house_kuan', p: P.house_kuan, floors: 2, color: '#ecc3be', trim: '#efe0c7', roof: '#9b624c', dado: '#d9a49f',
    shutterColor: '#3e5e78', gateColor: '#7b2d31', nameplate: '12', nameText: 'KUAN WALI GALI',
    tanks: 1, tankColor: '#222222', clothesline: true, potted: true, ac: true, dish: false,
  },
  house_patel: {
    id: 'house_patel', p: P.house_patel, floors: 2, color: '#c56e4f', trim: '#eddbc0', roof: '#8f5a42', dado: '#a6543c',
    shutterColor: '#255c74', gateColor: '#356b60', nameplate: '18', nameText: 'PATEL NIWAS',
    tanks: 1, tankColor: '#262626', balcony: 'single', clothesline: true, potted: true, dish: true,
  },
  house_rana: {
    id: 'house_rana', p: P.house_rana, floors: 2, color: '#a9c6ad', trim: '#f1e5cf', roof: '#97614a', dado: '#8aaf90',
    shutterColor: '#2e5b7e', gateColor: '#855a3d', nameplate: '6', nameText: 'RANA NIWAS',
    tanks: 1, tankColor: '#242424', balcony: 'single', clothesline: false, potted: true, ac: true, dish: true,
  },
  house_naik: {
    id: 'house_naik', p: P.house_naik, floors: 2, color: '#d08a5c', trim: '#f0dfc4', roof: '#8c5741', dado: '#b47048',
    shutterColor: '#335f72', gateColor: '#2f6d78', nameplate: '42', nameText: 'NAIK BHAVAN',
    tanks: 2, tankColor: '#212121', balcony: 'single', clothesline: true, potted: true, ac: true, dish: false,
  },
  house_dsouza: {
    id: 'house_dsouza', p: P.house_dsouza, floors: 1, color: '#e1a6a5', trim: '#f0e2ca', roof: '#965c49', dado: '#cf8f90',
    shutterColor: '#355e74', gateColor: '#3d6c8a', nameplate: '21', nameText: 'DSOUZA',
    tanks: 1, tankColor: '#232323', clothesline: true, potted: true, dish: false, ac: true,
  },
  house_chawla: {
    id: 'house_chawla', p: P.house_chawla, floors: 2, color: '#5fa69f', trim: '#f2e3ca', roof: '#8e5a44', dado: '#4b8d87',
    shutterColor: '#2b5b7c', gateColor: '#315f6f', nameplate: '9', nameText: 'CHAWLA COTTAGE',
    tanks: 1, tankColor: '#252525', clothesline: true, potted: true, dish: true, ac: false,
  },
  house_saxena: {
    id: 'house_saxena', p: P.house_saxena, floors: 1, color: '#deb168', trim: '#f2e4cb', roof: '#99614b', dado: '#c5944e',
    shutterColor: '#2d5c7f', gateColor: '#3a5a78', nameplate: '33', nameText: 'SAXENA SADAN',
    tanks: 1, tankColor: '#232323', potted: true, dish: false, ac: true, clothesline: true,
  },
  house_joshi: {
    id: 'house_joshi', p: P.house_joshi, floors: 1, color: '#e6d5b4', trim: '#d1ac7f', roof: '#925e48', dado: '#c9b28d',
    shutterColor: '#356178', gateColor: '#7c3f3a', nameplate: '11', nameText: 'JOSHI',
    tanks: 1, tankColor: '#242424', potted: true, dish: false, clothesline: false,
  },
  school_building: {
    id: 'school_building', p: schoolP, floors: 2, color: '#cfe2d8', trim: '#f3e7d1', roof: '#995d47', dado: '#4b8883',
    shutterColor: '#316779', wall: false, blankGround: true, tanks: 1, tankColor: '#262626', potted: true,
  },
};

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function windowIsLit(id: string, floor: number, index: number): boolean {
  return hashString(`${id}-win-${floor}-${index}`) % 6 !== 0;
}

function addFrontWindow(g: THREE.Group, env: Env, x: number, y: number, z: number, w: number, h: number, shutter: string | undefined, frameColor: string, trimColor: string, lit: boolean): void {
  addBox(g, lam(frameColor), x, y, z + 0.035, w + 0.16, h + 0.16, 0.065, 0, 0, 0, false);
  const glass = addBox(g, env.glassMat, x, y, z + 0.075, w, h, 0.028, 0, 0, 0, false);
  glass.userData.window = true;
  env.windows.push({ mesh: glass, lit });
  addBox(g, lam(trimColor), x, y, z + 0.094, 0.045, h, 0.022, 0, 0, 0, false);
  addBox(g, lam(trimColor), x, y + h * 0.16, z + 0.094, w, 0.035, 0.022, 0, 0, 0, false);
  addBox(g, lam(trimColor), x, y - h / 2 - 0.065, z + 0.115, w + 0.28, 0.07, 0.19, 0, 0, 0, false);
  if (shutter) {
    const sMat = lam(shutter);
    for (const s of [-1, 1]) {
      addBox(g, sMat, x + s * (w / 2 + w * 0.23), y, z + 0.085, w * 0.36, h + 0.05, 0.045, 0, 0, 0, false);
      addBox(g, lam('#d9c9aa'), x + s * (w / 2 + w * 0.23), y, z + 0.108, w * 0.3, 0.035, 0.018, 0, 0, 0, false);
      addBox(g, lam('#d9c9aa'), x + s * (w / 2 + w * 0.23), y - h * 0.28, z + 0.108, w * 0.3, 0.035, 0.018, 0, 0, 0, false);
    }
  }
}

function addSideWindow(g: THREE.Group, env: Env, side: number, xWall: number, y: number, z: number, lit: boolean, frameColor: string, trimColor: string): void {
  addBox(g, lam(frameColor), xWall + side * 0.035, y, z, 0.065, 1.32, 1.0, 0, 0, 0, false);
  const glass = addBox(g, env.glassMat, xWall + side * 0.075, y, z, 0.028, 1.16, 0.84, 0, 0, 0, false);
  env.windows.push({ mesh: glass, lit });
  addBox(g, lam(trimColor), xWall + side * 0.094, y, z, 0.022, 1.16, 0.04, 0, 0, 0, false);
  addBox(g, lam(trimColor), xWall + side * 0.12, y - 0.7, z, 0.18, 0.07, 1.16, 0, 0, 0, false);
}

function makeHousePlate(num: string, name?: string): THREE.CanvasTexture {
  return canvasTexture(512, 190, (ctx, w, h) => {
    ctx.fillStyle = '#f0e2c7';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#4d3b2c';
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.strokeStyle = '#b35a37';
    ctx.lineWidth = 3;
    ctx.strokeRect(22, 22, w - 44, h - 44);
    ctx.fillStyle = '#b34b2f';
    ctx.fillRect(34, 40, 170, h - 80);
    ctx.fillStyle = '#fff2de';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    fitFont(ctx, num, 190, 96, 38, FONT_DISPLAY, 800);
    ctx.fillText(num, 119, h / 2 + 4);
    if (name) {
      ctx.fillStyle = '#43332a';
      ctx.textAlign = 'left';
      fitFont(ctx, name, 240, 38, 17, FONT_DISPLAY, 800);
      ctx.fillText(name, 228, 92);
      ctx.fillStyle = '#7e6753';
      ctx.font = `600 22px ${FONT_DISPLAY}`;
      ctx.fillText('SHANTI NAGAR', 230, 134);
    }
  });
}

function addTanks(g: THREE.Group, _env: Env, w: number, d: number, roofY: number, count: number, color: string, frontClue = false): void {
  const tankMat = lam(color);
  const dark = lam('#34312d');
  const xs = count >= 3 ? [-w * 0.3, 0.2, w * 0.3] : count === 2 ? [-w * 0.24, w * 0.22] : [w * 0.22];
  xs.forEach((x, i) => {
    // On the paired-gates order the tank count is evidence, not skyline dressing.
    // Keep these tanks above the front parapet from a normal street-height camera.
    const z = d * (frontClue ? 0.32 : -0.16) + (i === 1 ? d * 0.05 : 0);
    for (const lx of [-0.34, 0.34]) for (const lz of [-0.34, 0.34]) addBox(g, dark, x + lx, roofY + 0.2, z + lz, 0.055, 0.42, 0.055, 0, 0, 0, false);
    addMesh(g, GEO.cyl, tankMat, x, roofY + 0.95, z, 0.55, 1.12, 0.55, 0, 0, 0, true);
    addMesh(g, GEO.cyl, lam('#1e1e1e'), x, roofY + 1.55, z, 0.57, 0.08, 0.57, 0, 0, 0, false);
    addMesh(g, GEO.cone, dark, x, roofY + 1.68, z, 0.2, 0.16, 0.2, 0, 0, 0, false);
    addMesh(g, GEO.cyl, tankMat, x + 0.56, roofY + 1.1, z, 0.035, 0.6, 0.035, 0, 0, 0, false);
  });
}

function addParapet(g: THREE.Group, w: number, d: number, roofY: number, mat: THREE.Material): void {
  addBox(g, mat, 0, roofY + 0.17, d / 2 + 0.02, w + 0.3, 0.3, 0.18, 0, 0, 0, false);
  addBox(g, mat, 0, roofY + 0.17, -d / 2 - 0.02, w + 0.3, 0.3, 0.18, 0, 0, 0, false);
  addBox(g, mat, w / 2 + 0.02, roofY + 0.17, 0, 0.18, 0.3, d + 0.3, 0, 0, 0, false);
  addBox(g, mat, -w / 2 - 0.02, roofY + 0.17, 0, 0.18, 0.3, d + 0.3, 0, 0, 0, false);
}

function addBalcony(g: THREE.Group, env: Env, x: number, y: number, zFront: number, width: number, depth: number, railColor: string, trim: string): void {
  const rail = lam(railColor);
  addBox(g, lam(trim), x, y - 0.09, zFront + depth / 2, width, 0.14, depth, 0, 0, 0, true);
  // front railing
  addBox(g, rail, x, y + 0.72, zFront + depth - 0.04, width, 0.055, 0.055, 0, 0, 0, false);
  addBox(g, rail, x, y + 0.34, zFront + depth - 0.04, width, 0.045, 0.045, 0, 0, 0, false);
  const bars = 7;
  for (let i = 0; i < bars; i++) addBox(g, rail, x - width / 2 + 0.1 + (i / (bars - 1)) * (width - 0.2), y + 0.36, zFront + depth - 0.04, 0.04, 0.78, 0.04, 0, 0, 0, false);
  for (const s of [-1, 1]) {
    addBox(g, rail, x + s * width / 2 + (s > 0 ? -0.02 : 0.02), y + 0.62, zFront + depth / 2, 0.045, 0.78, depth, 0, 0, 0, false);
    addBox(g, rail, x + s * width / 2, y + 0.72, zFront + depth / 2, 0.05, 0.05, depth, 0, 0, 0, false);
  }
  // little potted plants on the edge
  for (const s of [-1, 1]) {
    addMesh(g, GEO.cylTap, lam('#b45a3f'), x + s * (width / 2 - 0.28), y + 0.13, zFront + depth - 0.15, 0.13, 0.23, 0.13, 0, 0, 0, false);
    addMesh(g, GEO.ico, lam('#4f7c4b'), x + s * (width / 2 - 0.28), y + 0.36, zFront + depth - 0.15, 0.24, 0.22, 0.22, 0, 0, 0, false);
  }
  const clothCols = ['#d56767', '#e5bb4b', '#78b5b0', '#f1e7d2', '#e18c48'];
  const n = width > 2.5 ? 2 : 1;
  for (let i = 0; i < n; i++) {
    clothOnLine(g, env, clothCols[(Math.abs(Math.round(x * 10)) + i) % clothCols.length], x - width * 0.22 + i * width * 0.38, y + 1.25, zFront + depth * 0.55, 0.36, 0.7, x + i);
  }
}

function addClotheslineRoof(g: THREE.Group, env: Env, w: number, d: number, roofY: number, seed: number): void {
  const rope = lam('#b9a689');
  const y = roofY + 2.05;
  const x1 = -w * 0.28;
  const x2 = w * 0.3;
  const z = -d * 0.1;
  for (const x of [x1, x2]) addMesh(g, GEO.cyl, lam('#5e4b3d'), x, y - 0.3, z, 0.035, 2.1, 0.035, 0, 0, 0, true);
  addMesh(g, GEO.cyl, rope, (x1 + x2) / 2, y + 0.02, z, 0.018, x2 - x1, 0.018, 0, 0, Math.PI / 2, false);
  addMesh(g, GEO.cyl, rope, (x1 + x2) / 2, y + 0.02, z + 0.2, 0.018, x2 - x1, 0.018, 0, 0, Math.PI / 2, false);
  const cols = ['#d8676e', '#edc552', '#75b4b1', '#f3e7d2', '#e58745', '#87a86f'];
  for (let i = 0; i < 4; i++) {
    const t = 0.14 + i * 0.23;
    const x = x1 + (x2 - x1) * t;
    clothOnLine(g, env, cols[(seed + i) % cols.length], x, y, z + (i % 2) * 0.2, 0.5 + (i % 2) * 0.14, 0.64 + (i % 3) * 0.12, seed + i * 1.3);
  }
}

function addPotted(g: THREE.Group, x: number, z: number, scale = 1, kind = 0): void {
  addMesh(g, GEO.cylTap, lam(kind % 2 ? '#a8543d' : '#c47652'), x, 0.2 * scale, z, 0.2 * scale, 0.4 * scale, 0.2 * scale, 0, 0, 0, false);
  if (kind % 3 === 0) {
    addMesh(g, GEO.cyl, lam('#4e7c4f'), x, 0.62 * scale, z, 0.05 * scale, 0.5 * scale, 0.05 * scale, 0, 0, 0, false);
    addMesh(g, GEO.ico, lam('#5e8e51'), x, 0.94 * scale, z, 0.25 * scale, 0.28 * scale, 0.25 * scale, 0, x, 0, false);
  } else if (kind % 3 === 1) {
    addMesh(g, GEO.ico, lam('#4a7a52'), x, 0.55 * scale, z, 0.28 * scale, 0.3 * scale, 0.28 * scale, 0, x, 0, false);
  } else {
    addMesh(g, GEO.ico, lam('#e08a3e'), x, 0.58 * scale, z, 0.18 * scale, 0.15 * scale, 0.18 * scale, 0, 0, 0, false);
    addMesh(g, GEO.ico, lam('#5e8a4f'), x, 0.5 * scale, z, 0.26 * scale, 0.21 * scale, 0.26 * scale, 0, 0, 0, false);
  }
}

function addGateAndWalls(g: THREE.Group, def: BDef): void {
  const w = def.p.w;
  const d = def.p.d;
  const z = d / 2;
  const trim = lam(def.trim);
  const gateMat = lam(def.gateColor ?? '#6b4630');
  // pillars
  for (const s of [-1, 1]) {
    addBox(g, trim, s * 1.3, 1.32, z + 0.26, 0.34, 2.64, 0.34, 0, 0, 0, true);
    addBox(g, lam('#d7c19d'), s * 1.3, 2.69, z + 0.26, 0.44, 0.12, 0.44, 0, 0, 0, true);
    addMesh(g, GEO.sph, lam('#c59a52'), s * 1.3, 2.84, z + 0.26, 0.11, 0.12, 0.11, 0, 0, 0, false);
  }
  // wall halves
  const ww = w / 2 - 1.47;
  if (ww > 0.2) {
    for (const s of [-1, 1]) {
      addBox(g, trim, s * (1.47 + ww / 2), 0.42, z + 0.26, ww, 0.84, 0.28, 0, 0, 0, true);
      addBox(g, lam('#d8c5a4'), s * (1.47 + ww / 2), 0.9, z + 0.26, ww + 0.08, 0.11, 0.38, 0, 0, 0, false);
      addBox(g, lam(def.dado ?? def.trim), s * (1.47 + ww / 2), 0.14, z + 0.41, ww, 0.28, 0.03, 0, 0, 0, false);
    }
  }
  // metal double gate: two leaves with rails and a central latch
  for (const s of [-1, 1]) {
    addBox(g, gateMat, s * 0.57, 1.2, z + 0.145, 1.08, 2.28, 0.075, 0, 0, 0, true);
    // raised frame and bars
    addBox(g, lam('#2b4a59'), s * 0.57, 2.28, z + 0.185, 1.06, 0.075, 0.035, 0, 0, 0, false);
    addBox(g, lam('#2b4a59'), s * 0.57, 0.15, z + 0.185, 1.06, 0.075, 0.035, 0, 0, 0, false);
    for (let k = 0; k < 4; k++) addBox(g, lam('#54748c'), s * 0.57, 0.5 + k * 0.44, z + 0.19, 0.04, 0.36, 0.025, 0, 0, 0, false);
    addMesh(g, GEO.sph, lam('#cba14e'), s * 0.13, 1.14, z + 0.2, 0.045, 0.07, 0.045, 0, 0, 0, false);
  }
  // house plaque above the gate
  if (def.nameplate) {
    const tex = makeHousePlate(def.nameplate, def.nameText);
    const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
    addMesh(g, GEO.plane, mat, -0.05, 2.72, z + 0.11, 0.92, 0.34, 1, 0, 0, 0, false);
  }
  // steps
  addBox(g, lam('#cbb590'), 0, 0.06, z + 0.66, 2.5, 0.12, 0.56, 0, 0, 0, true);
  addBox(g, lam('#dcc8a7'), 0, 0.03, z + 0.98, 2.1, 0.08, 0.36, 0, 0, 0, true);
}

function addWoodDoor(g: THREE.Group, def: BDef): void {
  const d = def.p.d;
  const z = d / 2;
  const door = lam(def.doorWood ?? def.gateColor ?? '#6b4630');
  addBox(g, lam('#d9c7a8'), 0, 1.3, z + 0.05, 1.68, 2.55, 0.12, 0, 0, 0, true);
  addBox(g, door, 0, 1.26, z + 0.11, 1.22, 2.24, 0.08, 0, 0, 0, true);
  addBox(g, door, 0, 1.26, z + 0.15, 0.035, 2.18, 0.025, 0, 0, 0, false);
  addMesh(g, GEO.sph, lam('#cba14e'), 0.2, 1.22, z + 0.18, 0.05, 0.06, 0.05, 0, 0, 0, false);
  addBox(g, lam('#b9a181'), 0, 0.12, z + 0.58, 1.8, 0.12, 0.62, 0, 0, 0, true);
  addBox(g, lam('#cdb795'), 0, 0.06, z + 0.92, 1.4, 0.08, 0.36, 0, 0, 0, true);
  if (def.nameplate) {
    const tex = makeHousePlate(def.nameplate, def.nameText);
    const plate = addMesh(g, GEO.plane, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), 0, 2.73, z + 0.13, 0.82, 0.3, 1, 0, 0, 0, false);
    plate.renderOrder = 1;
  }
}

/* ------------------------------------------------------------------ */
/* Shopfronts                                                          */
/* ------------------------------------------------------------------ */

function addShopFront(g: THREE.Group, def: BDef, _env: Env): void {
  const w = def.p.w;
  const d = def.p.d;
  const z = d / 2;
  const trim = lam(def.trim);
  const type = def.shopType!;
  if (type === 'electronics') {
    // closed shop: tidy blue shutter, sign and a small step
    addBox(g, lam('#49626e'), 0, 1.72, z + 0.045, w - 1.8, 2.65, 0.09, 0, 0, 0, false);
    for (let i = 0; i < 9; i++) addBox(g, lam(i % 2 ? '#59737f' : '#405862'), 0, 0.55 + i * 0.28, z + 0.1, w - 1.85, 0.035, 0.024, 0, 0, 0, false);
    for (const s of [-1, 1]) addBox(g, trim, s * (w / 2 - 0.76), 1.82, z + 0.06, 0.3, 2.86, 0.1, 0, 0, 0, true);
    addBox(g, trim, 0, 3.22, z + 0.06, w - 1.3, 0.2, 0.12, 0, 0, 0, true);
    addSignBoard(g, signTexture({ line1: 'SETHI ELECTRONICS', line2: 'Repair · Batteries · Fans', bg: '#e6d7ba', fg: '#2c4a55', accent: '#b55237', seed: 13 }), 0, 2.95, z + 0.16, w - 1.0, 0.64, '#4d3729');
    addBox(g, lam('#cbb48f'), 0, 0.075, z + 0.55, w - 2.2, 0.15, 0.75, 0, 0, 0, true);
    poster(g, 1, -1.8, 1.65, z + 0.13, 0.4, 0.52);
    return;
  }

  if (type === 'medical') {
    // half-raised green shutter and a brightly lit medicine display
    addBox(g, lam('#375c50'), 0, 1.58, z + 0.045, w - 1.85, 2.35, 0.07, 0, 0, 0, false);
    addBox(g, lam('#dcebdc'), 0, 2.35, z + 0.1, w - 2.05, 0.75, 0.05, 0, 0, 0, false);
    for (let i = 0; i < 8; i++) addBox(g, lam(i % 2 ? '#77a88a' : '#548a6d'), 0, 2.03 + i * 0.087, z + 0.135, w - 2.07, 0.02, 0.025, 0, 0, 0, false);
    for (const s of [-1, 1]) addBox(g, trim, s * (w / 2 - 0.79), 1.65, z + 0.07, 0.32, 2.62, 0.12, 0, 0, 0, true);
    addBox(g, trim, 0, 2.96, z + 0.07, w - 1.25, 0.18, 0.13, 0, 0, 0, true);
    // shelves and medicine boxes
    const shelf = lam('#e6dcc7');
    for (let r = 0; r < 3; r++) {
      addBox(g, shelf, 0, 0.78 + r * 0.42, z + 0.115, w - 2.3, 0.06, 0.23, 0, 0, 0, false);
      const cols = ['#f4f1e7', '#d9603f', '#3e8f6f', '#e7b23e', '#587da3', '#c95056', '#f1ede5'];
      for (let i = 0; i < 9; i++) {
        const bw = 0.14 + ((i + r) % 3) * 0.045;
        addBox(g, lam(cols[(i + r * 2) % cols.length]), -w / 2 + 1.3 + i * ((w - 3.2) / 8), 0.88 + r * 0.42, z + 0.245, bw, 0.18 + ((i + r) % 2) * 0.05, 0.075, 0, 0, 0, false);
      }
    }
    // entrance steps and a little queue rail
    addBox(g, lam('#c7b391'), 0, 0.07, z + 0.55, w - 2.1, 0.14, 0.9, 0, 0, 0, true);
    addBox(g, lam('#d8c4a2'), 0, 0.03, z + 1.08, w - 2.8, 0.08, 0.5, 0, 0, 0, true);
    for (const s of [-0.9, 0.9]) addMesh(g, GEO.cyl, lam('#b9b2a6'), s, 0.55, z + 1.0, 0.03, 0.8, 0.03, 0, 0, 0, false);
    addMesh(g, GEO.cyl, lam('#b9b2a6'), 0, 0.95, z + 1.0, 0.025, 1.9, 0.025, 0, 0, Math.PI / 2, false);
    // green illuminated cross
    const crossMat = new THREE.MeshBasicMaterial({ color: '#f0fff2', toneMapped: false });
    const crossGreen = new THREE.MeshBasicMaterial({ color: '#39d97e', toneMapped: false });
    const cg = new THREE.Group();
    cg.position.set(-w / 2 + 0.62, 4.02, z + 0.18);
    g.add(cg);
    addBox(cg, lam('#2a4f42'), 0, 0, -0.035, 1.08, 1.08, 0.06, 0, 0, 0, false);
    addBox(cg, crossMat, 0, 0, 0.01, 0.96, 0.96, 0.035, 0, 0, 0, false);
    addBox(cg, crossGreen, 0, 0, 0.04, 0.22, 0.76, 0.045, 0, 0, 0, false);
    addBox(cg, crossGreen, 0, 0, 0.04, 0.76, 0.22, 0.045, 0, 0, 0, false);
    addGlow(cg, 0, 0, 0.08, 2.2, 'rgba(100,255,160,0.9)', 'rgba(60,220,120,0)', 0.42);
    addSignBoard(g, signTexture({ line1: 'GUPTA MEDICAL STORE', line2: 'Dawa · First Aid · Bharosa', bg: '#e4efe2', fg: '#1e5b45', accent: '#3c8a68', seed: 2, bottom: 'LICENSED CHEMIST · 1962 SE' }), 0, 4.06, z + 0.13, w - 0.72, 0.84, '#35584b');
    // green-and-white striped awning
    addBox(g, lam('#edf2e4'), 0, 3.04, z + 0.62, w - 1.5, 0.08, 1.05, 0.16, 0, 0, true);
    for (let i = 0; i < 7; i++) addBox(g, lam('#3f8a68'), -w / 2 + 1.55 + i * ((w - 2.9) / 6), 3.04, z + 1.16, 0.23, 0.09, 0.075, 0.16, 0, 0, false);
    // poster and small parked scooter outside (populated by addBuildingExtras)
    poster(g, 4, 2.3, 1.7, z + 0.14, 0.38, 0.5);
    return;
  }

  if (type === 'general') {
    addBox(g, lam('#4d3a2b'), 0, 1.62, z + 0.045, w - 2.0, 2.3, 0.065, 0, 0, 0, false);
    addMesh(g, GEO.plane, new THREE.MeshBasicMaterial({ color: '#ffd18a', toneMapped: false }), 0, 1.95, z + 0.075, w - 2.3, 1.55, 1, 0, 0, 0, false);
    for (const s of [-1, 1]) addBox(g, trim, s * (w / 2 - 0.82), 1.7, z + 0.07, 0.34, 2.7, 0.12, 0, 0, 0, true);
    addBox(g, trim, 0, 3.02, z + 0.08, w - 1.25, 0.2, 0.14, 0, 0, 0, true);
    // shelves of jars and boxes seen inside
    const shelf = lam('#8a603e');
    for (let r = 0; r < 3; r++) {
      addBox(g, shelf, 0, 1.0 + r * 0.44, z + 0.13, w - 2.7, 0.055, 0.22, 0, 0, 0, false);
      for (let i = 0; i < 7; i++) addMesh(g, GEO.cyl, lam(['#d8603a', '#e8b944', '#82a65e', '#e9e1cf', '#c6554f'][i % 5]), -w / 2 + 1.65 + i * 0.48, 1.14 + r * 0.44, z + 0.26, 0.11, 0.23, 0.11, 0, 0, 0, false);
    }
    // hanging snack strips
    const snackCols = ['#e8b33f', '#d64d3a', '#4d8f74', '#ec7d32', '#4e78a0', '#e7c85d', '#bd4d74'];
    for (let i = 0; i < 10; i++) {
      const x = -w / 2 + 1.35 + i * ((w - 2.65) / 9);
      addMesh(g, GEO.cyl, lam('#d7c8aa'), x, 2.92, z + 0.22, 0.012, 0.24, 0.012, 0, 0, 0, false);
      for (let k = 0; k < 4; k++) addBox(g, lam(snackCols[(i + k * 2) % snackCols.length]), x, 2.68 - k * 0.15, z + 0.24, 0.19, 0.125, 0.035, 0, 0, 0.05 * (k % 2 ? 1 : -1), false);
    }
    // counter at the open front, cash box, jar and weighing scale
    addBox(g, lam('#855c3d'), 0, 0.68, z + 0.52, w - 2.3, 0.96, 0.48, 0, 0, 0, true);
    addBox(g, lam('#c08f5c'), 0, 1.19, z + 0.52, w - 2.1, 0.075, 0.62, 0, 0, 0, true);
    addBox(g, lam('#704c34'), 1.25, 1.38, z + 0.52, 0.42, 0.28, 0.32, 0, 0, 0, false);
    addMesh(g, GEO.sph, basicMat('#e3b446'), 1.25, 1.55, z + 0.52, 0.07, 0.055, 0.07, 0, 0, 0, false);
    addMesh(g, GEO.cyl, lam('#d6dad6', { transparent: true, opacity: 0.5 }), -1.35, 1.45, z + 0.52, 0.17, 0.46, 0.17, 0, 0, 0, false);
    addMesh(g, GEO.cyl, lam('#c68b44'), -1.35, 1.3, z + 0.52, 0.13, 0.22, 0.13, 0, 0, 0, false);
    // crates and sacks on the shoulder
    for (let i = 0; i < 2; i++) {
      addBox(g, lam(i % 2 ? '#3b7b91' : '#bf4b39'), -w / 2 + 0.55 + i * 0.7, 0.27 + i * 0.42, z + 0.92, 0.62, 0.38, 0.7, 0, 0.06, 0, true);
      for (let k = 0; k < 4; k++) addMesh(g, GEO.sph, lam(['#f0c04a', '#da563a', '#7fa45b', '#f1e1bf'][k]), -w / 2 + 0.34 + i * 0.7 + (k % 2) * 0.3, 0.48 + i * 0.42, z + 0.92 + (k > 1 ? 0.16 : -0.14), 0.11, 0.11, 0.11, 0, 0, 0, false);
    }
    addMesh(g, GEO.sph, lam('#e7dcc8'), w / 2 - 0.75, 0.4, z + 0.82, 0.42, 0.46, 0.36, 0, 0, 0.1, true);
    addMesh(g, GEO.cyl, lam('#d9cdb6'), w / 2 - 1.05, 0.24, z + 1.07, 0.28, 0.42, 0.26, 0, 0, 0.2, true);
    addBox(g, lam('#b34e35'), w / 2 - 0.75, 0.62, z + 0.83, 0.28, 0.03, 0.26, 0.1, 0, 0.03, false);
    addBox(g, lam('#b34e35'), w / 2 - 0.05, 0.25, z + 0.82, 0.08, 0.5, 0.08, 0, 0, 0.35, true);
    addSignBoard(g, signTexture({ line1: 'RAHUL GENERAL STORE', line2: 'Ghar ka sab kuch, ek hi dukaan', bg: '#e9d7b6', fg: '#7a2b21', accent: '#2f5f7e', seed: 7, top: 'KIRANA · PROVISION · COSMETICS', bottom: 'THOK · PHUTKAR · UDHAR' }), 0, 4.0, z + 0.14, w - 0.6, 0.8, '#4d3325');
    addBox(g, lam('#c7ac86'), 0, 0.075, z + 0.75, w - 2.1, 0.15, 0.95, 0, 0, 0, true);
    return;
  }

  if (type === 'barber') {
    addBox(g, lam('#3e4a4f'), 0, 1.6, z + 0.045, w - 2.45, 2.3, 0.07, 0, 0, 0, false);
    addMesh(g, GEO.plane, new THREE.MeshBasicMaterial({ color: '#f0d9a9', toneMapped: false }), 0, 1.95, z + 0.075, w - 2.75, 1.65, 1, 0, 0, 0, false);
    // mirror and shelf
    addBox(g, lam('#6b4a33'), -0.1, 2.0, z + 0.085, 1.35, 1.32, 0.06, 0, 0, 0, false);
    addMesh(g, GEO.plane, new THREE.MeshBasicMaterial({ color: '#b9d5d7', toneMapped: false }), -0.1, 2.0, z + 0.12, 1.16, 1.13, 1, 0, 0, 0, false);
    addBox(g, lam('#d6c29e'), -0.1, 1.38, z + 0.15, 1.6, 0.08, 0.2, 0, 0, 0, false);
    for (const sx of [-0.65, 0.15, 0.4]) addMesh(g, GEO.cyl, lam(['#d34f4a', '#3d7c8c', '#e6bf52'][Math.abs(Math.round(sx * 100)) % 3]), -0.1 + sx, 1.48, z + 0.18, 0.05, 0.16, 0.05, 0, 0, 0, false);
    // barber chair
    addMesh(g, GEO.cyl, lam('#c4c0b6'), 0.8, 0.3, z + 0.3, 0.22, 0.5, 0.22, 0, 0, 0, false);
    addBox(g, lam('#2e403e'), 0.8, 0.73, z + 0.3, 0.62, 0.16, 0.58, 0, 0, 0, true);
    addBox(g, lam('#39534e'), 0.8, 1.18, z + 0.06, 0.58, 0.72, 0.12, -0.14, 0, 0, true);
    for (const s of [-1, 1]) addBox(g, lam('#293a37'), 0.8 + s * 0.34, 0.98, z + 0.3, 0.08, 0.32, 0.44, 0, 0, 0, false);
    for (const s of [-1, 1]) addBox(g, trim, s * (w / 2 - 1.0), 1.7, z + 0.07, 0.32, 2.7, 0.12, 0, 0, 0, true);
    addBox(g, lam('#e4c15f'), 0, 1.48, z + 0.11, 0.55, 0.05, 0.03, 0, 0, 0, false);
    // barber pole
    const poleTex = stripesHex();
    const pole = new THREE.Mesh(GEO.cyl, new THREE.MeshLambertMaterial({ map: poleTex, flatShading: true }));
    pole.scale.set(0.13, 1.5, 0.13);
    pole.position.set(w / 2 - 0.1, 1.75, z + 0.22);
    pole.castShadow = true;
    g.add(pole);
    addMesh(g, GEO.sph, lam('#e8e4db'), w / 2 - 0.1, 2.56, z + 0.22, 0.15, 0.14, 0.15, 0, 0, 0, false);
    addMesh(g, GEO.sph, lam('#e8e4db'), w / 2 - 0.1, 0.94, z + 0.22, 0.15, 0.14, 0.15, 0, 0, 0, false);
    addMesh(g, GEO.cyl, lam('#c8c2b4'), w / 2 - 0.1, 0.72, z + 0.22, 0.035, 0.44, 0.035, 0, 0, 0, false);
    addSignBoard(g, signTexture({ line1: 'SANJAY HAIR CUTTING SALON', line2: 'Style · Cut · Chai', bg: '#f0e3ca', fg: '#2c3f45', accent: '#b84b36', seed: 15, bottom: 'BACHCHON KE LIYE ₹40' }), 0, 3.38, z + 0.13, w - 0.7, 0.88, '#4a3325');
    addBox(g, lam('#cbb48f'), 0, 0.08, z + 0.55, w - 2.2, 0.16, 0.8, 0, 0, 0, true);
    poster(g, 3, -w / 2 + 0.85, 1.55, z + 0.12, 0.4, 0.54);
    return;
  }

  // bakery — warmest shopfront in Shanti Nagar
  addBox(g, lam('#4a3525'), 0, 1.64, z + 0.045, w - 2.2, 2.3, 0.07, 0, 0, 0, false);
  addMesh(g, GEO.plane, new THREE.MeshBasicMaterial({ color: '#ffd289', toneMapped: false }), -0.25, 1.98, z + 0.075, w - 2.7, 1.64, 1, 0, 0, 0, false);
  for (const s of [-1, 1]) addBox(g, trim, s * (w / 2 - 0.9), 1.72, z + 0.07, 0.34, 2.72, 0.12, 0, 0, 0, true);
  addBox(g, trim, 0, 3.04, z + 0.08, w - 1.3, 0.2, 0.14, 0, 0, 0, true);
  // wooden display shelf with loaves and buns
  addBox(g, lam('#7e5537'), -1.2, 1.0, z + 0.15, 3.1, 0.1, 0.32, 0, 0, 0, false);
  addBox(g, lam('#7e5537'), -1.2, 1.5, z + 0.15, 3.1, 0.08, 0.26, 0, 0, 0, false);
  for (let i = 0; i < 6; i++) {
    addMesh(g, GEO.sph, lam('#d59a4d'), -2.55 + i * 0.5, 1.14, z + 0.22, 0.22, 0.13, 0.13, 0, 0, 0.3, false);
    addMesh(g, GEO.box, lam('#f0d6a0'), -2.55 + i * 0.5, 1.6, z + 0.22, 0.32, 0.16, 0.14, 0, 0, 0, false);
  }
  // glass display case with pastries
  addBox(g, lam('#5c4230'), -0.6, 0.78, z + 0.55, 2.9, 0.9, 0.52, 0, 0, 0, true);
  addBox(g, lam('#e5c887'), -0.6, 1.25, z + 0.55, 2.9, 0.06, 0.56, 0, 0, 0, true);
  addMesh(g, GEO.box, lam('#bfe0de', { transparent: true, opacity: 0.32 }), -0.6, 1.62, z + 0.72, 2.8, 0.7, 0.04, -0.12, 0, 0, false);
  for (let i = 0; i < 4; i++) {
    addBox(g, lam('#d9bb8e'), -1.65 + i * 0.7, 1.37, z + 0.55, 0.38, 0.13, 0.3, 0, 0, 0, false);
    addMesh(g, GEO.sph, lam(['#d37b6a', '#efd18d', '#a76b4e', '#e7a14a'][i]), -1.65 + i * 0.7, 1.47, z + 0.55, 0.13, 0.1, 0.13, 0, 0, 0, false);
  }
  // shelves behind the counter
  for (let r = 0; r < 2; r++) {
    addBox(g, lam('#865b3a'), 0.25, 1.9 + r * 0.38, z + 0.13, 2.4, 0.065, 0.2, 0, 0, 0, false);
    for (let i = 0; i < 5; i++) addBox(g, lam(i % 2 ? '#e9cf9f' : '#d8964c'), -0.75 + i * 0.5, 2.03 + r * 0.38, z + 0.25, 0.3, 0.2, 0.14, 0, 0, 0, false);
  }
  // hanging warm bulbs
  for (const bx of [-1.65, -0.55, 0.55]) {
    addMesh(g, GEO.cyl, lam('#4c3726'), bx, 2.88, z + 0.45, 0.015, 0.3, 0.015, 0, 0, 0, false);
    addMesh(g, GEO.sph, basicMat('#ffe4a5'), bx, 2.68, z + 0.45, 0.075, 0.095, 0.075, 0, 0, 0, false);
    addGlow(g, bx, 2.68, z + 0.48, 1.05, 'rgba(255,212,140,0.95)', 'rgba(255,160,70,0)', 0.55);
  }
  addGlow(g, 0, 1.8, z + 0.8, 3.4, 'rgba(255,190,110,0.55)', 'rgba(255,140,60,0)', 0.28);
  // small mint-green door beside the shutter — Flat 27A
  addBox(g, lam('#dfe7d5'), w / 2 - 0.55, 1.32, z + 0.06, 0.92, 2.45, 0.1, 0, 0, 0, true);
  addBox(g, lam('#8fbfa2'), w / 2 - 0.55, 1.28, z + 0.13, 0.72, 2.06, 0.07, 0, 0, 0, true);
  addBox(g, lam('#6c9d86'), w / 2 - 0.55, 1.84, z + 0.175, 0.6, 0.05, 0.025, 0, 0, 0, false);
  addMesh(g, GEO.sph, lam('#d2aa5b'), w / 2 - 0.28, 1.2, z + 0.19, 0.04, 0.055, 0.04, 0, 0, 0, false);
  addMesh(g, GEO.plane, new THREE.MeshBasicMaterial({ map: makeHousePlate('27A', 'MEHRA'), toneMapped: false }), w / 2 - 0.55, 2.72, z + 0.13, 0.74, 0.28, 1, 0, 0, 0, false);
  addBox(g, lam('#cbb48f'), w / 2 - 0.55, 0.08, z + 0.55, 1.3, 0.16, 0.75, 0, 0, 0, true);
  addSignBoard(g, signTexture({ line1: 'KULDEEP BAKERY', line2: 'Taza bread · Mithai · Cake', bg: '#f3e4c5', fg: '#71331f', accent: '#c2522f', seed: 21, top: 'CONFECTIONERY · SINCE 1978', bottom: 'SHAADI KE CAKE BHI MILTE HAIN' }), -0.3, 4.02, z + 0.14, w - 1.2, 0.84, '#563726');
  addBox(g, lam('#cbb48f'), 0.1, 0.08, z + 0.55, w - 2.6, 0.16, 0.85, 0, 0, 0, true);
}

function stripesHex(): THREE.CanvasTexture {
  return canvasTexture(64, 128, (ctx, w, h) => {
    const cols = ['#d24a3e', '#f4eee0', '#2f5d86', '#f4eee0'];
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = cols[i % 4];
      ctx.beginPath();
      const y0 = (i / 8) * h;
      ctx.moveTo(0, y0);
      ctx.lineTo(w, y0 + h * 0.16);
      ctx.lineTo(w, y0 + h * 0.28);
      ctx.lineTo(0, y0 + h * 0.12);
      ctx.closePath();
      ctx.fill();
    }
  });
}

/* ------------------------------------------------------------------ */
/* Standard building                                                   */
/* ------------------------------------------------------------------ */

export function createStandardBuilding(def: BDef, env: Env): THREE.Group {
  const p = def.p;
  const w = p.w;
  const d = p.d;
  const fh = 3.0;
  const plinth = 0.35;
  const wallH = def.floors * fh;
  const roofY = plinth + wallH;
  const g = new THREE.Group();
  g.name = `bldg_${def.id}`;
  const wallMat = lam(def.color);
  const trimMat = lam(def.trim);
  const roofMat = lam(def.roof ?? PAL.roof);
  const frameColor = '#eadfca';

  // plinth and main walls
  addBox(g, lam('#b3a18b'), 0, plinth / 2, 0, w + 0.34, plinth, d + 0.34, 0, 0, 0, true, true);
  addBox(g, wallMat, 0, plinth + wallH / 2, 0, w, wallH, d, 0, 0, 0, true, true);
  // weathered dado strip and a patchy repaint near the top
  addBox(g, lam(def.dado ?? def.trim), 0, plinth + 0.34, d / 2 + 0.012, w - 0.06, 0.66, 0.025, 0, 0, 0, false);
  addBox(g, lam(def.color), 0, roofY - 0.09, d / 2 + 0.03, w + 0.02, 0.15, 0.07, 0, 0, 0, false);
  // floor bands
  for (let f = 1; f < def.floors; f++) {
    addBox(g, trimMat, 0, plinth + f * fh, d / 2 + 0.035, w + 0.12, 0.12, 0.08, 0, 0, 0, false);
    addBox(g, trimMat, w / 2 + 0.035, plinth + f * fh, 0, 0.08, 0.12, d + 0.12, 0, 0, 0, false);
    addBox(g, trimMat, -w / 2 - 0.035, plinth + f * fh, 0, 0.08, 0.12, d + 0.12, 0, 0, 0, false);
  }
  // roof slab + parapet
  addBox(g, roofMat, 0, roofY + 0.09, 0, w + 0.36, 0.2, d + 0.36, 0, 0, 0, true, true);
  addBox(g, wallMat, 0, roofY + 0.29, 0, w + 0.1, 0.22, d + 0.1, 0, 0, 0, true, true);
  addParapet(g, w, d, roofY + 0.3, trimMat);

  // windows. Shops lose their ground-floor windows to the shopfront.
  const frontZ = d / 2;
  const skipGround = !!def.shopType || !!def.blankGround;
  for (let f = 0; f < def.floors; f++) {
    if (f === 0 && skipGround) continue;
    const y = plinth + f * fh + 1.66;
    if (f === 0) {
      const xx = w >= 7.5 ? [-w * 0.35, w * 0.35] : [-w * 0.3, w * 0.3];
      xx.forEach((x, i) => addFrontWindow(g, env, x, y, frontZ + 0.02, 0.9, 1.25, def.shutterColor, frameColor, def.trim, windowIsLit(def.id, f, i)));
    } else {
      const n = w >= 9.5 ? 4 : w >= 6 ? 2 : 1;
      const xs = n === 4 ? [-w * 0.33, -w * 0.11, w * 0.11, w * 0.33] : n === 2 ? [-w * 0.23, w * 0.23] : [0];
      xs.forEach((x, i) => addFrontWindow(g, env, x, y, frontZ + 0.02, 0.95, 1.28, def.shutterColor, frameColor, def.trim, windowIsLit(def.id, f, i)));
    }
  }
  // Service elevations face the depot and alleys. No entrance paint or clue signs here.
  const rear = new THREE.Group();
  rear.rotation.y=Math.PI;
  g.add(rear);
  const pipe=lam('#545956');
  addBox(rear,pipe,w*.42,roofY/2,d/2+.08,.10,roofY,.10);
  for(let level=0;level<def.floors;level++){
    const y=plinth+level*fh;
    addBox(rear,trimMat,0,y+.08,d/2+.04,w,.15,.12);
    for(const x of [-w*.24,w*.16]){
      addBox(rear,pipe,x,y+1.64,d/2+.04,1.39,1.32,.10);
      addBox(rear,lam('#345462'),x,y+1.64,d/2+.10,1.21,1.16,.04);
      addBox(rear,pipe,x,y+1.64,d/2+.14,.055,1.18,.05);
      addBox(rear,trimMat,x,y+.94,d/2+.12,1.55,.10,.24);
      addBox(rear,trimMat,x,y+2.36,d/2+.19,1.61,.09,.43);
    }
  }
  // side windows on the side walls
  for (let f = 0; f < def.floors; f++) {

    const y = plinth + f * fh + 1.7;
    for (const s of [-1, 1]) {
      addSideWindow(g, env, s, s * w / 2, y, -d * 0.16, windowIsLit(def.id, f, 7 + s), frameColor, def.trim);
      if (d >= 7.5) addSideWindow(g, env, s, s * w / 2, y, d * 0.2, windowIsLit(def.id, f, 11 + s), frameColor, def.trim);
    }
  }

  // ground floor entrance
  if (!def.shopType && !def.blankGround) {
    if (def.gateColor) addGateAndWalls(g, def); else addWoodDoor(g, def);
  }

  // roof tanks
  if (def.tanks && def.tanks > 0) addTanks(g, env, w, d, roofY + 0.32, def.tanks, def.tankColor ?? '#232323', def.id === 'blue_gate_14' || def.id === 'blue_gate_27');

  // balcony
  if (def.balcony === 'full' && def.floors > 1) {
    for (let f = 1; f < def.floors; f++) {
      const y = plinth + f * fh + 0.12;
      for (const bx of [-w * 0.3, 0, w * 0.3]) addBalcony(g, env, bx, y, frontZ, w * 0.25, 0.72, '#42565a', def.trim);
    }
  } else if (def.balcony === 'single' && def.floors > 1) {
    addBalcony(g, env, 0, plinth + fh + 0.12, frontZ, w * 0.56, 0.72, '#46575a', def.trim);
  } else if (!def.shopType && def.floors > 1 && (def.tanks ?? 0) > 0 && hashString(def.id) % 3 === 0) {
    addBalcony(g, env, w * 0.2, plinth + fh + 0.12, frontZ, w * 0.34, 0.6, '#5d4a3b', def.trim);
  }

  // clothesline on the roof
  if (def.clothesline) addClotheslineRoof(g, env, w, d, roofY + 0.3, hashString(def.id) % 7);

  // rooftop clutter: dish and/or water drum
  if (def.dish) {
    const dx = -w * 0.34;
    const dz = d * 0.18;
    addMesh(g, GEO.cyl, lam('#6a6b6b'), dx, roofY + 0.55, dz, 0.035, 0.7, 0.035, 0, 0, 0, false);
    addMesh(g, GEO.sph, lam('#dcd7cc'), dx, roofY + 0.92, dz, 0.36, 0.16, 0.36, 0.6, 0.3, 0, false);
    addMesh(g, GEO.cyl, lam('#8c8a84'), dx, roofY + 0.82, dz + 0.1, 0.045, 0.3, 0.045, 0.5, 0, 0, false);
  }
  if (hashString(def.id) % 4 === 0) addBox(g, lam('#6f6f6c'), w * 0.34, roofY + 0.52, d * 0.2, 0.36, 0.42, 0.3, 0, 0.4, 0, true);
  if (hashString(def.id + 'c') % 5 === 0) addMesh(g, GEO.cylTap, lam('#5c4032'), w * 0.34, roofY + 0.65, -d * 0.05, 0.22, 0.62, 0.22, 0, 0, 0, true);

  // AC unit on the side facade
  if (def.ac) {
    const s = hashString(def.id) % 2 ? 1 : -1;
    const ay = plinth + (def.floors > 1 ? fh : 0) + 2.25;
    addBox(g, lam('#e2ded4'), s * (w / 2 + 0.18), ay, -d * 0.15, 0.34, 0.42, 0.74, 0, 0, 0, true);
    addMesh(g, GEO.cyl, lam('#777772'), s * (w / 2 + 0.37), ay, -d * 0.15, 0.17, 0.03, 0.17, 0, 0, Math.PI / 2, false);
    addBox(g, lam('#a9a59c'), s * (w / 2 + 0.3), ay - 0.24, -d * 0.15, 0.2, 0.05, 0.7, 0, 0, 0, false);
  }

  // mottled paint and stains near the plinth
  addBox(g, lam('#a89379'), w * 0.3, roofY + 0.42, d / 2 + 0.22, w * 0.18, 0.35, 0.018, 0, 0, 0, false);
  addBox(g, lam('#9b846e'), -w * 0.28, plinth + 1.1, d / 2 + 0.035, w * 0.1, 0.6, 0.025, 0, 0, 0, false);

  // shopfronts are added after the facade shell
  if (def.shopType) addShopFront(g, def, env);
  // potted plants
  if (def.potted) {
    addPotted(g, -w / 2 + 0.62, frontZ + 0.65, 0.95, hashString(def.id + 'p1') % 3);
    addPotted(g, w / 2 - 0.62, frontZ + 0.65, 0.85, hashString(def.id + 'p2') % 3);
  }
  if (def.garden) {
    const hedge = lam('#5d8a4f');
    for (const s of [-1, 1]) {
      addBox(g, hedge, s * (w * 0.31), 0.32, frontZ + 0.72, w * 0.2, 0.5, 0.36, 0, 0, 0, true);
      for (let i = 0; i < 3; i++) addMesh(g, GEO.sph, basicMat(['#f0bf45', '#e98370', '#f3e5cb'][i]), s * (w * 0.31) + (i - 1) * 0.3, 0.6, frontZ + 0.73, 0.075, 0.075, 0.075, 0, 0, 0, false);
    }
  }

  return g;
}

function makeBicycle(color: string): THREE.Group {
  const g = new THREE.Group();
  const frame = lam(color);
  const dark = lam('#252322');
  const chrome = lam('#c9c3b7');
  for (const z of [-0.52, 0.52]) {
    addMesh(g, GEO.torus, dark, 0, 0.33, z, 0.3, 0.3, 0.09, 0, Math.PI / 2, 0, true);
    addMesh(g, GEO.cyl, chrome, 0, 0.33, z, 0.03, 0.12, 0.03, 0, 0, Math.PI / 2, false);
  }
  addMesh(g, GEO.cyl, frame, 0, 0.55, 0.04, 0.03, 0.78, 0.03, Math.PI / 2, 0, 0.35, true);
  addMesh(g, GEO.cyl, frame, 0, 0.6, -0.08, 0.03, 0.9, 0.03, 0.45, 0, 0, true);
  addMesh(g, GEO.cyl, frame, 0, 0.74, 0.18, 0.028, 0.58, 0.028, -0.6, 0, 0, false);
  addBox(g, dark, 0, 0.86, -0.2, 0.18, 0.06, 0.3, 0, 0, 0, true);
  addMesh(g, GEO.cyl, chrome, 0, 1.02, 0.46, 0.022, 0.58, 0.022, 0, 0, Math.PI / 2, false);
  addMesh(g, GEO.cyl, dark, 0, 1.02, 0.46, 0.03, 0.14, 0.03, 0, 0, Math.PI / 2, false);
  addBox(g, dark, 0, 0.65, -0.62, 0.2, 0.04, 0.36, 0, 0, 0, false);
  addMesh(g, GEO.cyl, chrome, 0, 0.38, -0.08, 0.045, 0.05, 0.045, 0, 0, Math.PI / 2, false);
  addMesh(g, GEO.cyl, dark, 0, 0.45, -0.08, 0.1, 0.04, 0.1, 0, 0, Math.PI / 2, false);
  addBox(g, dark, 0, 0.78, 0.5, 0.3, 0.26, 0.25, 0, 0, 0, false);
  return g;
}

function localToWorld(p: Placement, lx: number, lz: number): { x: number; z: number } {
  const c = Math.cos(p.yaw);
  const s = Math.sin(p.yaw);
  return { x: p.x + c * lx + s * lz, z: p.z - s * lx + c * lz };
}

function addBuildingExtras(g: THREE.Group, def: BDef, scene: THREE.Scene, env: Env): void {
  const p = def.p;
  const w = p.w;
  const d = p.d;
  const z = d / 2;
  switch (def.id) {
    case 'blue_gate_27': {
      const bike = createMotorbike('#c02f2c');
      bike.position.set(2.35, 0.035, z + 0.62);
      bike.rotation.y = Math.PI / 2 + 0.08;
      g.add(bike);
      const np = localToWorld(p, -w / 2 - 1.15, z - 0.75);
      addTreeAt(scene, env, 'neem', np.x, np.z, 0.78);
      addPotted(g, 2.0, z + 0.55, 0.95, 0);
      addPotted(g, 1.25, z + 0.72, 0.78, 2);
      // a small tulsi chaura near the gate
      addBox(g, lam('#e4d5b8'), 1.0, 0.23, z + 0.58, 0.36, 0.46, 0.36, 0, 0.2, 0, true);
      break;
    }
    case 'blue_gate_14': {
      // garden: shrubs and flowers either side of the blue gate, no motorcycle anywhere near
      break;
    }
    case 'pink_apartments': {
      // the back gate, facing Laxmi Kucha (local -Z)
      const back = -z - 0.07;
      addBox(g, lam('#b8a48a'), 0, 1.3, back, 2.7, 2.55, 0.14, 0, 0, 0, true);
      addBox(g, lam('#7d8588'), 0, 1.22, back - 0.08, 2.28, 2.22, 0.08, 0, 0, 0, true);
      for (const s of [-1, 1]) {
        addBox(g, lam('#8d9497'), s * 0.58, 1.22, back - 0.13, 0.05, 2.1, 0.03, 0, 0, 0, false);
        addBox(g, lam('#e8d9bf'), s * 1.52, 1.45, back - 0.12, 0.34, 2.8, 0.34, 0, 0, 0, true);
        addMesh(g, GEO.sph, lam('#2c2c2c'), s * 1.52, 2.9, back - 0.12, 0.1, 0.12, 0.1, 0, 0, 0, false);
      }
      for (const s of [-1, 1]) addMesh(g, GEO.sph, lam('#cda14a'), s * 0.14, 1.12, back - 0.15, 0.045, 0.065, 0.04, 0, 0, 0, false);
      addBox(g, lam('#cbb590'), 0, 0.06, back - 0.5, 2.4, 0.12, 0.6, 0, 0, 0, true);
      addMesh(g, GEO.plane, new THREE.MeshBasicMaterial({ map: textPlate('ANAND BHAWAN\nGATE 2', '#f0e2c7', '#4d3b2c', { w: 384, h: 200, border: '#b35a37' }), toneMapped: false }), 0.45, 2.72, back - 0.15, 0.86, 0.44, 1, 0, Math.PI, 0, false);
      // small night bulb over the back gate
      addMesh(g, GEO.sph, basicMat('#ffe4a5'), 0.9, 2.9, back - 0.14, 0.07, 0.09, 0.07, 0, 0, 0, false);
      addGlow(g, 0.9, 2.9, back - 0.16, 0.9, 'rgba(255,210,140,0.9)', 'rgba(255,150,70,0)', 0.35);
      break;
    }
    case 'house_kuan': {
      const bike = makeBicycle('#b3332f');
      bike.position.set(-w / 2 + 0.9, 0.03, z + 0.85);
      bike.rotation.y = -0.28;
      g.add(bike);
      break;
    }
    case 'house_iqbal': {
      const bike = makeBicycle('#262626');
      bike.position.set(-w / 2 + 0.9, 0.03, z + 0.8);
      bike.rotation.y = 0.25;
      g.add(bike);
      addSignBoard(g, textPlate('IQBAL\nCYCLE REPAIR', '#e8d6b4', '#2f5b55', { w: 320, h: 240, border: '#a96d3f' }), -w / 2 + 1.25, 2.3, z + 0.11, 0.7, 0.5, '#4f3829');
      break;
    }
    default:
      break;
  }
}

export function buildStandardBuildings(scene: THREE.Scene, env: Env): void {
  for (const def of Object.values(DEFS)) {
    const g = createStandardBuilding(def, env);
    g.position.set(def.p.x, 0, def.p.z);
    g.rotation.y = def.p.yaw;
    scene.add(g);
    addBuildingExtras(g, def, scene, env);
    const h = 0.35 + def.floors * 3.0 + 2.0;
    env.blockers.push({ x: def.p.x, z: def.p.z, hw: def.p.w / 2 + 0.3, hd: def.p.d / 2 + 0.3, yaw: def.p.yaw, h });
  }
  // medical store's parked scooter on the shoulder outside the shop
  const pm = P.medical_store;
  const ps = localToWorld(pm, -pm.w / 2 + 0.75, pm.d / 2 + 0.86);
  const parked = createNpcScooter({ body: '#3b8a70', panel: '#efe1c7', accent: '#d88032' }, 'chemist');
  parked.position.set(ps.x, 0.035, ps.z);
  parked.rotation.y = pm.yaw + 1.15;
  scene.add(parked);
  // bakery's purple scooter, and a bicycle by the general store
  const pb = P.bakery;
  const bsc = localToWorld(pb, -pb.w / 2 - 0.3, pb.d / 2 + 0.92);
  const purple = createNpcScooter({ body: '#6f5682', panel: '#e9dfc9', accent: '#d1a34c' }, 'distracted');
  purple.position.set(bsc.x, 0.035, bsc.z);
  purple.rotation.y = pb.yaw + 1.2;
  scene.add(purple);
}
