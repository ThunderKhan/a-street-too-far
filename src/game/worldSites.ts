import * as THREE from 'three';
import { CHAI_STALL, SPECIALS, PLACEMENTS, roadFrame } from './worldData';
import {
  GEO, addMesh, addBox, lam, basicMat, addGlow, addSignBoard, addTreeAt, poster,
  signTexture, textPlate, steamTexture, stripesTexture, canvasTexture, fitFont, FONT_DISPLAY, type Env,
} from './worldKit';
import { createAutoRickshaw } from './actors';

/* ------------------------------------------------------------------ */
/* Small shared helpers                                                */
/* ------------------------------------------------------------------ */

function floorPlane(parent: THREE.Object3D, color: string, x: number, y: number, z: number, w: number, d: number, rx = 0, ry = 0, rz = 0, opacity = 1): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, toneMapped: false, depthWrite: opacity >= 1 });
  return addBox(parent, mat, x, y, z, w, 0.02, d, rx, ry, rz, false, false);
}

/* ------------------------------------------------------------------ */
/* SHARMA CHAI CORNER                                                  */
/* ------------------------------------------------------------------ */

export function buildChaiStall(scene: THREE.Scene, env: Env): THREE.Group {
  const g = new THREE.Group();
  g.position.set(CHAI_STALL.x, 0, CHAI_STALL.z);
  g.rotation.y = CHAI_STALL.yaw;
  scene.add(g);
  const wood = lam('#7c5537');
  const woodDark = lam('#5b3d29');
  const brass = lam('#c79a45');
  const steel = lam('#b8bdbb');
  const steelDark = lam('#878d8c');

  // raised small platform
  addBox(g, lam('#927d66'), 0, 0.07, 0.85, 3.9, 0.14, 4.8, 0, 0, 0, false, true);
  addBox(g, lam('#e5d4b5'), 0, 0.145, 0.85, 3.7, 0.02, 4.6, 0, 0, 0, false, false);

  // tin back wall with ribs
  addBox(g, lam('#7b8b8e'), 0, 1.3, -1.28, 3.6, 2.55, 0.08, 0, 0, 0, true);
  for (let i = 0; i < 9; i++) addBox(g, lam(i % 2 ? '#8a9a9d' : '#748387'), -1.6 + i * 0.4, 1.3, -1.22, 0.045, 2.52, 0.05, 0, 0, 0, false);
  addBox(g, lam('#708286'), -1.78, 1.3, -0.15, 0.08, 2.4, 2.25, 0, 0, 0, true);
  // posts
  for (const x of [-1.8, 1.8]) for (const z of [-1.25, 1.58]) addBox(g, wood, x, 1.38, z, 0.1, 2.6, 0.1, 0, 0, 0, true);

  // corrugated sloping roof
  addBox(g, lam('#985f47'), 0, 2.78, 0.22, 4.2, 0.09, 3.8, 0.055, 0, 0, true);
  for (let i = 0; i < 10; i++) addBox(g, lam(i % 2 ? '#a76b50' : '#8d5640'), -1.9 + i * 0.42, 2.83 - (0.02 * (i - 5)) * 0, 0.22, 0.14, 0.04, 3.76, 0.055, 0, 0, false);

  // counter body and top
  addBox(g, woodDark, 0, 0.65, 0.68, 3.4, 1.0, 0.46, 0, 0, 0, true);
  addBox(g, lam('#8e603d'), 0, 1.17, 0.68, 3.56, 0.07, 0.62, 0, 0, 0, true);
  addBox(g, lam('#b0482d'), 0, 0.82, 0.925, 2.5, 0.22, 0.02, 0, 0, 0, false);
  const frontStripe = new THREE.MeshBasicMaterial({ map: stripesTexture(['#e9d5ad', '#b64a2d', '#3f7a68'], 5, false), toneMapped: false });
  addBox(g, frontStripe, 0, 0.47, 0.917, 3.2, 0.38, 0.028, 0, 0, 0, false);

  // kettle (aluminium, with spout, lid and handle)
  const kx = -0.78;
  const kz = 0.62;
  addMesh(g, GEO.cyl, steel, kx, 1.48, kz, 0.24, 0.5, 0.24, 0, 0, 0, true);
  addMesh(g, GEO.sph, steel, kx, 1.73, kz, 0.2, 0.1, 0.2, 0, 0, 0, false);
  addMesh(g, GEO.cyl, steelDark, kx, 1.82, kz, 0.055, 0.09, 0.055, 0, 0, 0, false);
  addMesh(g, GEO.sph, brass, kx, 1.885, kz, 0.04, 0.035, 0.04, 0, 0, 0, false);
  addMesh(g, GEO.cyl, steel, kx + 0.28, 1.66, kz + 0.02, 0.045, 0.4, 0.04, 0, 0, -0.95, false);
  addMesh(g, GEO.cyl, steel, kx + 0.46, 1.78, kz + 0.02, 0.05, 0.07, 0.05, 0, 0, -0.95, false);
  addMesh(g, GEO.torus, steelDark, kx - 0.02, 1.93, kz, 0.2, 0.18, 0.2, 0, 0, 0, false);
  addMesh(g, GEO.cyl, lam('#3a3a3a'), kx, 1.24, kz, 0.2, 0.05, 0.2, 0, 0, 0, false);

  // steam (animated by the engine)
  const steamTex = steamTexture();
  for (let i = 0; i < 5; i++) {
    const mat = new THREE.SpriteMaterial({ map: steamTex, transparent: true, opacity: 0.2, depthWrite: false, color: '#fff2dd', toneMapped: false });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(kx + 0.15 + i * 0.025, 1.94, kz);
    g.add(sprite);
    env.steam.push({ sprite, baseY: 1.94, height: 1.9 + i * 0.15, phase: i / 5, speed: 0.17 + i * 0.022, baseScale: 0.42 + i * 0.05 });
  }

  // rows of glasses and jars
  const glassMat = lam('#cfe3e2', { transparent: true, opacity: 0.5 });
  const teaMat = lam('#9b5a23');
  for (let i = 0; i < 3; i++) {
    const x = 0.07 + i * 0.23;
    addMesh(g, GEO.cylTap, glassMat, x, 1.35, kz, 0.065, 0.2, 0.065, 0, 0, 0, false);
    addMesh(g, GEO.cylTap, teaMat, x, 1.29, kz, 0.052, 0.14, 0.052, 0, 0, 0, false);
  }
  const jarMat = lam('#d7e4df', { transparent: true, opacity: 0.38 });
  for (let i = 0; i < 2; i++) {
    const x = 0.98 + i * 0.38;
    addMesh(g, GEO.cylTap, jarMat, x, 1.5, kz - 0.03, 0.15, 0.42, 0.15, 0, 0, 0, false);
    addMesh(g, GEO.cylTap, lam(i ? '#c58b42' : '#b67845'), x, 1.36, kz - 0.03, 0.115, 0.2, 0.115, 0, 0, 0, false);
    addMesh(g, GEO.cyl, lam('#9a6b3d'), x, 1.73, kz - 0.03, 0.155, 0.06, 0.155, 0, 0, 0, false);
  }
  // biscuit tray + small bell
  addBox(g, lam('#c7a262'), 1.37, 1.25, kz, 0.34, 0.06, 0.3, 0, 0, 0, false);
  addMesh(g, GEO.sph, basicMat('#e9ad3c'), 1.37, 1.42, kz, 0.14, 0.09, 0.16, 0, 0, 0, false);

  // benches
  for (const [bx, bz] of [[-0.95, 2.5], [0.95, 2.5]]) {
    addBox(g, lam('#8d633d'), bx, 0.55, bz, 1.45, 0.08, 0.38, 0, 0, 0, true);
    addBox(g, lam('#75502f'), bx, 0.86, bz + 0.17, 1.45, 0.48, 0.07, -0.12, 0, 0, true);
    for (const sx of [-0.55, 0.55]) addBox(g, woodDark, bx + sx, 0.35, bz, 0.08, 0.38, 0.34, 0, 0, 0, false);
  }

  // a small stool near the counter
  addMesh(g, GEO.cyl, woodDark, -1.25, 0.35, 1.35, 0.19, 0.38, 0.19, 0, 0, 0, true);

  // signboard and menu board
  addSignBoard(g, signTexture({ line1: 'SHARMA CHAI', line2: 'Kulhad · Cutting · Biscuit', bottom: 'SINCE 1984 · THANDA MAT LO', bg: '#ead7ad', fg: '#4a2a1c', accent: '#b64a2d', seed: 4 }), 0, 2.38, 1.7, 2.85, 0.68, '#5a3c29');
  addMesh(g, GEO.cyl, brass, 0.4, 2.02, 1.7, 0.02, 0.55, 0.02, 0, 0, 0, false);

  // hanging bulbs
  for (const x of [-1.35, 0, 1.35]) {
    addMesh(g, GEO.sph, basicMat('#ffe6ab'), x, 2.48, 1.2, 0.06, 0.08, 0.06, 0, 0, 0, false);
    addGlow(g, x, 2.48, 1.2, 0.75, 'rgba(255,215,140,1)', 'rgba(255,160,70,0)', 0.55);
  }

  // little pennant near the roof
  const flagPole = new THREE.Group();
  flagPole.position.set(1.82, 2.9, 1.5);
  g.add(flagPole);
  addMesh(flagPole, GEO.cyl, lam('#d1b78f'), 0, 0.45, 0, 0.018, 0.9, 0.018, 0, 0, 0, false);
  const flagMat = new THREE.MeshLambertMaterial({ color: '#e7802e', side: THREE.DoubleSide, flatShading: true });
  const flag = new THREE.Mesh(GEO.plane, flagMat);
  flag.scale.set(0.52, 0.32, 1);
  flag.position.set(0.27, 0.75, 0);
  flagPole.add(flag);
  env.flags.push({ pivot: flag, phase: 1.1, speed: 3.8, amp: 0.22 });

  // warm area glow so the stall reads from the hub yard
  addGlow(g, 0, 1.6, 1.1, 3.2, 'rgba(255,190,110,0.5)', 'rgba(255,140,60,0)', 0.32);
  return g;
}

/* ------------------------------------------------------------------ */
/* DAAK DELIVERY HUB                                                   */
/* ------------------------------------------------------------------ */

export function buildHub(scene: THREE.Scene, env: Env): THREE.Group {
  const p = PLACEMENTS.hub;
  const g = new THREE.Group();
  g.position.set(p.x, 0, p.z);
  g.rotation.y = p.yaw;
  scene.add(g);
  const w = p.w; // along local X
  const d = p.d;
  const front = d / 2;
  const baseCol = lam('#e9dbc2');
  const orange = lam('#d7712f');

  // warehouse shell
  addBox(g, lam('#a99780'), 0, 0.18, 0, w + 0.35, 0.36, d + 0.35, 0, 0, 0, true, true);
  addBox(g, baseCol, 0, 2.9, 0, w, 5.2, d, 0, 0, 0, true, true);
  addBox(g, orange, 0, 0.82, 0, w + 0.05, 1.0, d + 0.05, 0, 0, 0, false);
  addBox(g, lam('#9c5c37'), 0, 1.35, 0, w + 0.07, 0.1, d + 0.07, 0, 0, 0, false);
  addBox(g, lam('#f1e7d5'), 0, 5.55, 0, w + 0.5, 0.22, d + 0.5, 0, 0, 0, true, true);
  // corrugated roof sheets
  for (let i = 0; i < 12; i++) addBox(g, lam(i % 2 ? '#8c9a9d' : '#78878b'), -5.5 + i, 5.72, 0, 0.94, 0.08, d + 0.75, 0, 0, 0.018 * (i % 2 ? 1 : -1), false);
  addBox(g, lam('#71818a'), 8.2, 5.72, 0, 1.6, 0.08, d + 0.78, 0, 0, 0, false);
  // rear parapet
  addBox(g, lam('#d5c5ab'), 0, 5.92, -d / 2 - 0.2, w + 0.3, 0.5, 0.2, 0, 0, 0, true);
  for (const s of [-1, 1]) addBox(g, lam('#d5c5ab'), s * (w / 2 + 0.05), 5.92, -0.1, 0.2, 0.5, d + 0.2, 0, 0, 0, true);

  // sign
  addSignBoard(g, signTexture({ line1: 'DAAK', line2: 'SHANTI NAGAR HUB', top: 'HAR PARCEL, APNE GHAR TAK', bottom: 'ORDER COUNTER · 9AM–9PM', bg: '#e57a2e', fg: '#fff3dc', accent: '#2a3c42', seed: 9 }), 0, 4.05, front + 0.075, 7.6, 1.25, '#24373e');

  // left bay: closed orange shutter
  addBox(g, lam('#a9542b'), -3.95, 1.78, front + 0.05, 2.75, 2.85, 0.1, 0, 0, 0, false);
  for (let i = 0; i < 10; i++) addBox(g, lam(i % 2 ? '#b95e31' : '#984a26'), -3.95, 0.46 + i * 0.29, front + 0.11, 2.7, 0.045, 0.03, 0, 0, 0, false);
  addBox(g, lam('#e9dbc2'), -3.95, 3.28, front + 0.11, 3.0, 0.14, 0.12, 0, 0, 0, false);
  for (const x of [-5.36, -2.54]) addBox(g, lam('#e9dbc2'), x, 1.8, front + 0.1, 0.12, 2.95, 0.12, 0, 0, 0, false);
  // "DAAK" stencil on shutter
  addSignBoard(g, textPlate('DAAK', '#a9542b', '#f6dcb2', { w: 512, h: 240, marks: '1' }), -3.95, 2.05, front + 0.15, 1.5, 0.72);

  // centre parcel counter opening (warm interior)
  addBox(g, lam('#4e3a2c'), 0.25, 1.68, front + 0.045, 2.65, 2.3, 0.06, 0, 0, 0, false);
  const warm = new THREE.MeshBasicMaterial({ color: '#ffcf87', toneMapped: false });
  addMesh(g, GEO.plane, warm, 0.25, 1.85, front + 0.08, 2.2, 1.55, 1, 0, 0, 0, false);
  addBox(g, lam('#7e4d32'), 0.25, 1.28, front + 0.1, 2.45, 0.08, 0.28, 0, 0, 0, false);
  addBox(g, lam('#7e4d32'), 0.25, 2.05, front + 0.1, 2.45, 0.07, 0.22, 0, 0, 0, false);
  for (const sx of [-1.34, 1.84]) addBox(g, lam('#f1e1c5'), sx, 1.68, front + 0.085, 0.17, 2.4, 0.14, 0, 0, 0, true);
  addBox(g, lam('#f1e1c5'), 0.25, 2.88, front + 0.085, 3.2, 0.16, 0.15, 0, 0, 0, true);
  addBox(g, lam('#5a3c2a'), 0.25, 1.48, front + 0.13, 2.4, 0.06, 0.04, 0, 0, 0, false);
  // paper notices on the counter wall
  poster(g, 0, -0.55, 2.38, front + 0.12, 0.38, 0.5);
  poster(g, 5, 0.95, 2.42, front + 0.12, 0.34, 0.44);

  // right bay: open, deeper dark interior
  addBox(g, lam('#312c2a'), 4.0, 1.82, front + 0.045, 2.85, 2.9, 0.06, 0, 0, 0, false);
  addMesh(g, GEO.plane, new THREE.MeshBasicMaterial({ color: '#84603f', toneMapped: false }), 4.0, 2.15, front + 0.08, 2.5, 1.8, 1, 0, 0, 0, false);
  addBox(g, lam('#5b4636'), 4.0, 1.3, front + 0.11, 2.6, 0.08, 0.42, 0, 0, 0, false);
  addBox(g, lam('#5b4636'), 4.0, 2.12, front + 0.11, 2.6, 0.08, 0.42, 0, 0, 0, false);
  for (const x of [2.62, 5.38]) addBox(g, lam('#ecdcc2'), x, 1.85, front + 0.08, 0.14, 3.05, 0.12, 0, 0, 0, true);
  addBox(g, lam('#ecdcc2'), 4.0, 3.3, front + 0.08, 3.1, 0.16, 0.14, 0, 0, 0, true);
  // hand-truck leaning by the open bay
  addBox(g, lam('#b74a2d'), 5.65, 0.75, front + 0.5, 0.08, 1.5, 0.08, 0.16, 0, 0, true);
  addBox(g, lam('#43494a'), 5.65, 0.12, front + 0.7, 0.5, 0.08, 0.22, 0, 0, 0, false);
  addMesh(g, GEO.cyl, lam('#242424'), 5.77, 0.11, front + 0.66, 0.12, 0.07, 0.12, 0, 0, Math.PI / 2, false);

  // dispatch board (live canvas texture updates when deliveries complete)
  const cvs = document.createElement('canvas');
  cvs.width = 360;
  cvs.height = 470;
  const ctx = cvs.getContext('2d')!;
  const dispatchTex = new THREE.CanvasTexture(cvs);
  dispatchTex.colorSpace = THREE.SRGBColorSpace;
  dispatchTex.anisotropy = 4;
  const redraw = (completed: number, nextOrder = '042') => {
    ctx.fillStyle = '#263a35';
    ctx.fillRect(0, 0, 360, 470);
    ctx.strokeStyle = '#dca64c';
    ctx.lineWidth = 7;
    ctx.strokeRect(10, 10, 340, 450);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f5e6c7';
    fitFont(ctx, 'AAJ KA DISPATCH', 300, 38, 22, FONT_DISPLAY, 800);
    ctx.fillText('AAJ KA DISPATCH', 180, 62);
    ctx.fillStyle = '#e8a23f';
    ctx.fillRect(36, 84, 288, 4);
    ctx.font = `700 25px ${FONT_DISPLAY}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f2e3c5';
    ctx.fillText('DROP', 48, 130);
    ctx.fillStyle = '#2d5c52';
    ctx.fillRect(44, 148, 272, 56);
    ctx.fillStyle = '#f6e8ca';
    ctx.fillText(`#${nextOrder}  NIKAL CHUKA`, 56, 186);
    ctx.fillStyle = '#f2e3c5';
    ctx.fillText('HOME', 48, 260);
    ctx.fillStyle = '#b64b30';
    ctx.fillRect(44, 278, 272, 56);
    ctx.fillStyle = '#f6e8ca';
    ctx.fillText(`#${nextOrder}  TAIYAR HAI`, 56, 316);
    ctx.fillStyle = '#f2e3c5';
    ctx.font = `700 22px ${FONT_DISPLAY}`;
    ctx.fillText('Ghar se ghar tak.', 48, 388);
    fitFont(ctx, `${completed} deliveries`, 300, 34, 18, FONT_DISPLAY, 800);
    ctx.fillStyle = '#e8a23f';
    ctx.fillText(`${completed} DELIVERIES`, 48, 430);
    dispatchTex.needsUpdate = true;
  };
  redraw(0);
  const dbMat = new THREE.MeshBasicMaterial({ map: dispatchTex, toneMapped: false });
  addBox(g, lam('#453225'), -5.1, 2.55, front + 0.075, 1.28, 1.62, 0.06, 0, 0, 0, false);
  addMesh(g, GEO.plane, dbMat, -5.1, 2.55, front + 0.11, 1.15, 1.48, 1, 0, 0, 0, false);
  env.dispatch = { ctx, texture: dispatchTex, redraw };

  // wall map with pins (grows with progress)
  addBox(g, lam('#4f3a2a'), 5.1, 2.65, front + 0.075, 1.35, 1.45, 0.06, 0, 0, 0, false);
  const mapTex = canvasTexture(300, 300, (c) => {
    c.fillStyle = '#e8d8b8';
    c.fillRect(0, 0, 300, 300);
    c.strokeStyle = '#8b7660';
    c.lineWidth = 3;
    c.strokeRect(12, 12, 276, 276);
    c.strokeStyle = '#4b6d78';
    c.lineWidth = 12;
    c.beginPath(); c.arc(150, 150, 68, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.moveTo(20, 150); c.lineTo(280, 150); c.stroke();
    c.fillStyle = '#c3573b';
    c.beginPath(); c.arc(150, 150, 10, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#54402f';
    c.font = `700 24px ${FONT_DISPLAY}`;
    c.textAlign = 'center';
    c.fillText('SHANTI NAGAR', 150, 38);
  });
  addMesh(g, GEO.plane, new THREE.MeshBasicMaterial({ map: mapTex, toneMapped: false }), 5.1, 2.65, front + 0.11, 1.23, 1.33, 1, 0, 0, 0, false);
  for (let i = 0; i < 9; i++) {
    const dot = addMesh(g, GEO.sph, basicMat('#d24f31'), -0.42 + (i % 3) * 0.42, 0.31 - Math.floor(i / 3) * 0.31, 0.015, 0.035, 0.035, 0.02, 0, 0, 0, false);
    dot.visible = false;
    dot.userData.mapDot = true;
    dot.userData.index = i;
    env.parcels.push(dot);
  }

  // counter desk in front of the pick-up window
  addBox(g, lam('#835a3a'), 0.25, 0.56, front + 0.52, 2.8, 1.0, 0.55, 0, 0, 0, true);
  addBox(g, lam('#c98952'), 0.25, 1.08, front + 0.52, 2.95, 0.075, 0.7, 0, 0, 0, true);
  addBox(g, orange, 0.25, 0.65, front + 0.795, 2.5, 0.5, 0.025, 0, 0, 0, false);
  addMesh(g, GEO.cyl, lam('#e9d6b4'), 0.25, 1.16, front + 0.55, 0.25, 0.035, 0.2, 0, 0, 0, false);
  addGlow(g, 0.25, 2.25, front + 0.12, 2.2, 'rgba(255,206,130,0.9)', 'rgba(255,150,60,0)', 0.34);

  // parcels visible on the counter and shelf; indexed by delivery progress
  const parcelCols = ['#c98a4a', '#d8a35f', '#b9763c', '#e0b378'];
  for (let i = 0; i < 14; i++) {
    const onCounter = i < 4;
    const x = onCounter ? -0.75 + i * 0.62 : -0.95 + (i % 5) * 0.45;
    const y = onCounter ? 1.38 : 1.35 + Math.floor((i - 4) / 5) * 0.5;
    const z = onCounter ? front + 0.68 : front + 0.22;
    const box = addBox(g, lam(parcelCols[i % parcelCols.length]), x, y, z, onCounter ? 0.34 : 0.27, onCounter ? 0.26 : 0.25, onCounter ? 0.32 : 0.2, 0, 0.2 * (i % 3), 0, true);
    if (i < 5) box.visible = false;
    box.userData.isParcel = true;
    env.parcels.push(box);
  }

  // pallets and bigger parcels by the open bay (static and lively)
  addBox(g, lam('#7c5b3d'), 5.75, 0.15, 5.3, 1.6, 0.12, 1.5, 0, 0, 0, true);
  for (let i = 0; i < 3; i++) addBox(g, lam('#c8c0b1'), 5.2 + i * 0.5, 0.36, 5.4 + (i % 2) * 0.2, 0.42, 0.3, 0.8, 0, 0, 0.3, true);
  addBox(g, lam('#d59a58'), 5.8, 0.92, 5.35, 0.9, 0.7, 0.75, 0, 0.25, 0, true);
  addBox(g, lam('#f1e3c9'), 5.8, 0.92, 5.74, 0.42, 0.34, 0.02, 0, 0.25, 0, false);
  addSignBoard(g, textPlate('DAAK', '#f1e3c9', '#d06a2c', { w: 256, h: 128 }), 5.8, 1.03, 5.77, 0.38, 0.2, '#f1e3c9', 0.25);

  env.blockers.push({ x: p.x, z: p.z, hw: w / 2 + 0.3, hd: d / 2 + 0.3, yaw: p.yaw, h: 6.4 });
  return g;
}

/* ------------------------------------------------------------------ */
/* SABZI MANDI (the vegetable market)                                  */
/* ------------------------------------------------------------------ */

interface CartSpec {
  roadId: string; seg: number; t: number; side: number; offset: number;
  canopy: string; valance: string; goods: string[]; label: string; seed: number;
}

function createVegCart(spec: CartSpec): THREE.Group {
  const g = new THREE.Group();
  const wood = lam('#87603f');
  const woodDark = lam('#5f412b');
  const bamboo = lam('#b99b63');
  const tarp = lam(spec.canopy);
  // cart body / table with four legs
  addBox(g, woodDark, 0, 0.7, 0, 2.2, 0.14, 1.02, 0, 0, 0, true);
  addBox(g, wood, 0, 0.84, 0, 2.25, 0.16, 1.08, 0, 0, 0, true);
  for (const sx of [-0.93, 0.93]) for (const sz of [-0.4, 0.4]) addBox(g, woodDark, sx, 0.33, sz, 0.09, 0.66, 0.09, 0, 0, 0, true);
  // wheels (handcart look)
  for (const sx of [-1.15, 1.15]) {
    addMesh(g, GEO.cyl, lam('#4a3324'), sx, 0.42, 0, 0.42, 0.09, 0.42, 0, 0, Math.PI / 2, true);
    addMesh(g, GEO.cyl, lam('#b7a78d'), sx, 0.42, 0, 0.18, 0.1, 0.18, 0, 0, Math.PI / 2, false);
    addBox(g, woodDark, sx, 0.1, 0.36, 0.08, 0.7, 0.08, 0.25, 0, 0, false);
  }
  addBox(g, woodDark, 0, 0.55, -0.54, 2.2, 0.08, 0.06, 0, 0, 0, false);
  // produce trays
  const trayCols = ['#a95436', '#3d6f6e', '#b48b45', '#7e4b31'];
  for (let i = 0; i < 4; i++) {
    const x = -0.82 + i * 0.55;
    addBox(g, lam(trayCols[i % trayCols.length]), x, 0.98, 0.06, 0.5, 0.16, 0.8, 0, 0, 0, false);
    const good = spec.goods[i % spec.goods.length];
    for (let k = 0; k < 6; k++) {
      const gx = x + ((k % 3) - 1) * 0.14;
      const gz = 0.06 + (Math.floor(k / 3) - 0.5) * 0.32 + ((k * 7 + spec.seed) % 5) * 0.01;
      if (spec.seed % 3 === 0) addMesh(g, GEO.sph, lam(good), gx, 1.11, gz, 0.105, 0.12, 0.105, 0, 0, 0, false);
      else if (spec.seed % 3 === 1) addMesh(g, GEO.cylTap, lam(good), gx, 1.11, gz, 0.08, 0.22, 0.08, 0.2, 0, 0.2, false);
      else addMesh(g, GEO.sph, lam(good), gx, 1.11, gz, 0.085, 0.16, 0.085, 0, 0.5, 0, false);
    }
  }
  // sacks beneath
  addMesh(g, GEO.cylTap, lam('#d9ccb0'), -0.6, 0.3, -0.62, 0.36, 0.55, 0.34, 0, 0, 0.05, true);
  addMesh(g, GEO.cylTap, lam('#cdbb99'), 0.05, 0.28, -0.66, 0.33, 0.52, 0.3, 0, 0.5, 0, true);
  // bamboo posts + tarp canopy
  for (const sx of [-1.02, 1.02]) for (const sz of [-0.42, 0.48]) addMesh(g, GEO.cyl, bamboo, sx, 1.72, sz, 0.035, 1.9, 0.035, 0, 0, 0, true);
  addBox(g, tarp, 0, 2.62, 0.02, 2.55, 0.07, 1.52, 0.08, 0, 0.02, true);
  for (let i = 0; i < 7; i++) addBox(g, lam(spec.valance), -1.02 + i * 0.34, 2.51, 0.79, 0.3, 0.16, 0.035, 0, 0, 0, false);
  addBox(g, lam(spec.valance), 0, 2.58, 0.79, 2.2, 0.06, 0.04, 0, 0, 0, false);
  // tied shirt / cloth hanging from a post
  addBox(g, lam(spec.goods[0]), 1.06, 1.58, 0.36, 0.05, 0.5, 0.34, 0, 0.1, 0.02, false);
  // price slate
  addSignBoard(g, textPlate(spec.label, '#e6d5b5', '#3b2e25', { w: 384, h: 256, border: '#8e6a43' }), 0.25, 1.48, 0.43, 0.6, 0.4, '#5d4330');
  addMesh(g, GEO.cyl, woodDark, 0.25, 1.2, 0.43, 0.018, 0.28, 0.018, 0, 0, 0, false);
  // weighing scale
  addMesh(g, GEO.cyl, lam('#b9b3a5'), -0.92, 1.04, 0.36, 0.13, 0.035, 0.13, 0, 0, 0, false);
  addBox(g, lam('#6d6a63'), -0.92, 1.1, 0.36, 0.04, 0.32, 0.04, 0, 0, 0, false);
  addBox(g, lam('#8b8780'), -0.92, 1.25, 0.36, 0.5, 0.035, 0.05, 0, 0, 0.06, false);
  return g;
}

export function buildMarket(scene: THREE.Scene, _env: Env): THREE.Group {
  const root = new THREE.Group();
  scene.add(root);
  const specs: CartSpec[] = [
    { roadId: 'market_lane', seg: 0, t: 0.7, side: -1, offset: 3.5, canopy: '#2e736e', valance: '#ecc267', goods: ['#8b9c3d', '#d07a3c', '#b84f4a'], label: 'PYAZ ₹30 / KG', seed: 2 },
    { roadId: 'market_lane', seg: 1, t: 0.22, side: -1, offset: 3.5, canopy: '#ce5b42', valance: '#f2dfb5', goods: ['#d95035', '#c68a36', '#7c9a45'], label: 'TAMATAR ₹20 / KG', seed: 5 },
    { roadId: 'market_lane', seg: 1, t: 0.76, side: -1, offset: 3.5, canopy: '#d9a13e', valance: '#3f7c6d', goods: ['#8f9d3f', '#d1a24a', '#e4ded1'], label: 'GOBHI ₹25 / PC', seed: 6 },
    { roadId: 'market_lane', seg: 1, t: 0.52, side: 1, offset: 3.5, canopy: '#b44e62', valance: '#f0d692', goods: ['#7b9b4d', '#c96c3e', '#8b4a6d'], label: 'BHINDI ₹28 / KG', seed: 8 },
    { roadId: 'market_lane', seg: 2, t: 0.58, side: 1, offset: 3.55, canopy: '#3f7c8c', valance: '#e9bd5e', goods: ['#e2b24b', '#b84f3d', '#7e9c4c'], label: 'KHARBUJA ₹22 / KG', seed: 9 },
    { roadId: 'market_lane', seg: 2, t: 0.55, side: -1, offset: 3.55, canopy: '#d37f35', valance: '#3f6b60', goods: ['#d35c3e', '#f0dca6', '#869a45'], label: 'AALU ₹18 / KG', seed: 11 },
  ];
  for (const s of specs) {
    const f = roadFrame(s.roadId, s.seg, s.t);
    const nx = f.rx * s.side;
    const nz = f.rz * s.side;
    const x = f.x + nx * (f.width / 2 + s.offset);
    const z = f.z + nz * (f.width / 2 + s.offset);
    const cart = createVegCart(s);
    cart.position.set(x, 0, z);
    cart.rotation.y = Math.atan2(-nx, -nz);
    root.add(cart);
  }
  // a couple of baskets, crates and tarpaulin rolls on the lane shoulders
  addMesh(root, GEO.cyl, lam('#c9a568'), 13.6, 0.3, 37.5, 0.42, 0.45, 0.42, 0, 0.3, 0, true);
  addMesh(root, GEO.cyl, lam('#9a7b4f'), 13.6, 0.52, 37.5, 0.45, 0.06, 0.45, 0, 0.3, 0, false);
  addBox(root, lam('#2e7b92'), 38.5, 0.3, 46.2, 0.9, 0.5, 0.6, 0, 0.3, 0, true);
  addBox(root, lam('#b64c33'), 37.3, 0.3, 46.0, 0.8, 0.42, 0.58, 0, -0.15, 0, true);
  addBox(root, lam('#eed9ae'), 20.0, 0.12, 47.0, 2.4, 0.2, 0.85, 0, 0.2, 0, false);
  return root;
}

/* ------------------------------------------------------------------ */
/* SHANTI NAGAR MANDIR                                                 */
/* ------------------------------------------------------------------ */

export function buildTempleSite(scene: THREE.Scene, env: Env): void {
  const sp = SPECIALS.temple;
  const g = new THREE.Group();
  g.position.set(sp.x, 0, sp.z);
  g.rotation.y = sp.yaw;
  scene.add(g);
  const stone = lam('#ead9bd');
  const mantapa = lam('#c8764c');
  const mantapaDark = lam('#a85d3e');
  const gold = lam('#d7ad4d');

  // wide stone plinth and steps facing the road (+Z)
  addBox(g, stone, 0, 0.25, 0, 11, 0.5, 11.5, 0, 0, 0, true, true);
  addBox(g, lam('#d6bf9f'), 0, 0.56, 0.7, 9.8, 0.12, 10.0, 0, 0, 0, false);
  for (let i = 0; i < 4; i++) addBox(g, lam('#dcc7a8'), 0, 0.24 - i * 0.02, 6.05 + i * 0.38, 5.4 - i * 0.25, 0.14, 0.42, 0, 0, 0, true);
  // sanctum
  addBox(g, mantapa, 0, 2.62, -1.3, 5.6, 4.0, 5.0, 0, 0, 0, true, true);
  addBox(g, mantapaDark, 0, 4.72, -1.3, 6.0, 0.25, 5.4, 0, 0, 0, true);
  for (const sx of [-2.45, -1.25, 0, 1.25, 2.45]) addBox(g, stone, sx, 2.6, 1.24, 0.36, 3.9, 0.28, 0, 0, 0, true);
  // doorway with warm lamp
  addBox(g, lam('#e7d3b3'), 0, 2.0, 1.53, 2.25, 2.95, 0.18, 0, 0, 0, true);
  addBox(g, lam('#4a2d21'), 0, 1.82, 1.64, 1.55, 2.45, 0.06, 0, 0, 0, false);
  addMesh(g, GEO.plane, new THREE.MeshBasicMaterial({ color: '#ffc872', toneMapped: false }), 0, 2.0, 1.69, 1.0, 1.5, 1, 0, 0, 0, false);
  for (const sx of [-0.62, 0.62]) addBox(g, gold, sx, 2.6, 1.76, 0.06, 0.35, 0.06, 0, 0, 0, false);
  addGlow(g, 0, 2.3, 1.8, 2.4, 'rgba(255,190,100,0.85)', 'rgba(255,120,40,0)', 0.45);
  // mandapa porch in front: four pillars and a flat roof
  for (const sx of [-1.85, 1.85]) for (const sz of [2.6, 4.9]) addBox(g, mantapa, sx, 2.0, sz, 0.33, 3.4, 0.33, 0, 0, 0, true);
  addBox(g, mantapaDark, 0, 3.82, 3.78, 4.5, 0.22, 3.1, 0, 0, 0, true);
  addBox(g, stone, 0, 3.96, 3.78, 4.9, 0.14, 3.4, 0, 0, 0, true);
  // steps in the porch
  for (let i = 0; i < 2; i++) addBox(g, stone, 0, 0.6 + i * 0.05, 5.5 + i * 0.28, 3.2, 0.12, 0.36, 0, 0, 0, true);
  // tiered shikhara
  let y = 5.0;
  const tiers: [number, number][] = [[4.6, 0.6], [3.8, 0.62], [3.0, 0.62], [2.2, 0.62], [1.45, 0.65]];
  for (let i = 0; i < tiers.length; i++) {
    const [base, h] = tiers[i];
    addBox(g, i % 2 ? stone : mantapa, 0, y + h / 2, -1.3, base, h, base * 0.86, 0, 0, 0, true);
    y += h;
    if (i < tiers.length - 1) addBox(g, gold, 0, y - 0.03, -1.3, base - 0.16, 0.08, (base - 0.16) * 0.86, 0, 0, 0, false);
  }
  addMesh(g, GEO.cone, mantapaDark, 0, y + 1.1, -1.3, 1.2, 2.2, 1.12, 0, 0.785, 0, true);
  addMesh(g, GEO.sph, gold, 0, y + 2.36, -1.3, 0.22, 0.28, 0.22, 0, 0, 0, true);
  addMesh(g, GEO.cone, gold, 0, y + 2.72, -1.3, 0.08, 0.42, 0.08, 0, 0, 0, true);
  addBox(g, gold, 0, 5.5, 1.3, 0.12, 0.7, 0.12, 0, 0, 0, false);
  // brass bell under the porch
  addMesh(g, GEO.cyl, gold, 0, 3.55, 4.25, 0.04, 0.5, 0.04, 0, 0, 0, false);
  addMesh(g, GEO.cone, gold, 0, 3.2, 4.25, 0.23, 0.42, 0.23, 0, 0, 0, true);
  addMesh(g, GEO.sph, gold, 0, 2.95, 4.25, 0.07, 0.09, 0.07, 0, 0, 0, false);
  // marigold garlands over the door
  for (const sx of [-0.9, -0.45, 0, 0.45, 0.9]) {
    addMesh(g, GEO.torus, basicMat('#e59b2e'), sx, 3.27 - Math.abs(sx) * 0.22, 1.72, 0.11, 0.12, 0.11, 0, 0, 0, false);
  }
  // three flags on tall poles, to flutter in the wind
  const flagCols = ['#e68a25', '#d94e35', '#3f8f78'];
  flagCols.forEach((col, i) => {
    const pivot = new THREE.Group();
    pivot.position.set(-2.2 + i * 2.2, 0, 2.0 - i * 0.6);
    g.add(pivot);
    addMesh(pivot, GEO.cyl, lam('#7b5b3d'), 0, 4.7, 0, 0.035, 9.4, 0.035, 0, 0, 0.02, true);
    const mat = new THREE.MeshLambertMaterial({ color: col, side: THREE.DoubleSide, flatShading: true });
    const cloth = new THREE.Mesh(GEO.plane, mat);
    cloth.scale.set(1.2, 0.72, 1);
    cloth.position.set(0.65, 9.0, 0);
    pivot.add(cloth);
    env.flags.push({ pivot: cloth, phase: i * 1.7, speed: 4.2, amp: 0.26 });
  });
  // brass lamps by the door
  for (const sx of [-1.55, 1.55]) {
    addMesh(g, GEO.cyl, brassOf(), sx, 0.85, 1.8, 0.085, 0.55, 0.085, 0, 0, 0, false);
    addMesh(g, GEO.sph, basicMat('#ffdc94'), sx, 1.2, 1.8, 0.1, 0.12, 0.1, 0, 0, 0, false);
    addGlow(g, sx, 1.22, 1.82, 0.9, 'rgba(255,205,120,0.9)', 'rgba(255,140,50,0)', 0.4);
  }
  // tiny front sign on stone
  addSignBoard(g, textPlate('SHANTI NAGAR\nMANDIR', '#d6b074', '#5b2c22', { w: 384, h: 256, border: '#974733' }), 0, 3.7, 5.13, 1.35, 0.62, '#683f2c');

  addTreeAt(scene, env, 'banyan', -11.2, -79.5, 1.18);
  addTreeAt(scene, env, 'ashoka', 4.7, -80.5, 0.9);
  addTreeAt(scene, env, 'neem', -9.7, -73.8, 0.76);
  env.trees[env.trees.length - 1].group.rotation.y = 2.2;
  // a shoe rack near the steps
  addBox(g, lam('#8a653f'), 2.8, 0.58, 5.85, 1.25, 0.55, 0.4, 0, 0.1, 0, true);
  for (let i = 0; i < 3; i++) addBox(g, lam('#5b3e2b'), 2.8, 0.4 + i * 0.16, 5.88, 1.14, 0.035, 0.36, 0, 0.1, 0, false);
}

function brassOf(): THREE.MeshLambertMaterial {
  return lam('#c89b45');
}

/* ------------------------------------------------------------------ */
/* SCHOOL (gate, walls, playground, bell) — building comes from world  */
/* ------------------------------------------------------------------ */

export function buildSchoolSite(scene: THREE.Scene, env: Env): void {
  const sp = SPECIALS.school;
  const gx = sp.gateX;
  const gz = sp.gateZ;
  const yaw = sp.yaw;
  const g = new THREE.Group();
  g.position.set(gx, 0, gz);
  g.rotation.y = yaw; // local +Z points toward the road
  scene.add(g);

  const teal = lam('#3f7f7a');
  const cream = lam('#f0dfc0');
  const yellow = lam('#e5b04a');
  // gate pillars and arch
  for (const s of [-1, 1]) {
    addBox(g, cream, s * 2.65, 1.55, 0, 0.55, 3.1, 0.55, 0, 0, 0, true);
    addBox(g, teal, s * 2.65, 3.3, 0, 0.7, 0.22, 0.7, 0, 0, 0, true);
    addMesh(g, GEO.sph, basicMat('#ffe2a2'), s * 2.65, 3.55, 0, 0.18, 0.18, 0.18, 0, 0, 0, false);
  }
  addBox(g, teal, 0, 3.05, 0, 5.3, 0.38, 0.35, 0, 0, 0, true);
  addSignBoard(g, textPlate('SHANTI NAGAR\nPUBLIC SCHOOL', '#f0dfc0', '#285753', { w: 768, h: 300, border: '#d6a545' }), 0, 3.55, 0.25, 4.0, 0.74, '#3f7f7a');
  // painted boundary walls running back from the pillars on both sides
  for (const s of [-1, 1]) {
    addBox(g, teal, s * 4.6, 1.05, -3.6, 3.6, 2.1, 0.32, 0, 0, 0, true);
    addBox(g, cream, s * 4.6, 2.18, -3.6, 3.7, 0.18, 0.42, 0, 0, 0, true);
    addBox(g, cream, s * 3.1, 1.02, -4.3, 0.32, 2.05, 10.6, 0, 0, 0, true);
    addBox(g, teal, s * 3.1, 2.12, -4.3, 0.4, 0.15, 10.8, 0, 0, 0, true);
    // painted alphabet/number mural on the wall facing the road side
    for (let i = 0; i < 4; i++) {
      const mat = new THREE.MeshBasicMaterial({ map: textPlate(i % 2 ? 'A B C' : '1 2 3', ['#e8b74c', '#e8785e', '#f1dfc0', '#78b8aa'][i], '#2a4442', { w: 384, h: 192, border: '#f1dfc0' }), toneMapped: false });
      addMesh(g, GEO.plane, mat, s * (3.26 + 0.015), 1.1, -1.1 - i * 2.2, 1.65, 0.72, 1, 0, s > 0 ? Math.PI / 2 : -Math.PI / 2, 0, false);
    }
  }
  // gate leaves (open inward) painted blue
  for (const s of [-1, 1]) {
    addBox(g, lam('#2f6482'), s * 2.3, 1.25, -0.55, 0.12, 2.2, 1.6, 0, s * 0.55, 0, true);
    for (let i = 0; i < 6; i++) addBox(g, lam('#6ba0ad'), s * 2.3, 0.35 + i * 0.34, -0.55, 0.14, 0.05, 1.5, 0, s * 0.55, 0, false);
  }
  // gravel drive from gate toward school
  addBox(g, lam('#cbb492'), 0, 0.055, -5.2, 4.2, 0.08, 10.0, 0, 0, 0, false, true);
  // playground toward the left inside the walls (local negative Z = toward school)
  const play = new THREE.Group();
  play.position.set(-1.6, 0, -7.0);
  g.add(play);
  addBox(play, lam('#d9bd8f'), 0, 0.06, 0, 4.6, 0.08, 5.2, 0, 0, 0, false, true);
  // swings
  for (const sx of [-1.2, 1.2]) {
    addMesh(play, GEO.cyl, yellow, sx, 1.35, -0.7, 0.06, 2.7, 0.06, 0.14, 0, 0, true);
    addMesh(play, GEO.cyl, yellow, sx, 1.35, 0.7, 0.06, 2.7, 0.06, -0.14, 0, 0, true);
  }
  addMesh(play, GEO.cyl, teal, 0, 2.62, 0, 0.065, 2.75, 0.065, Math.PI / 2, 0, 0, true);
  for (const sx of [-0.65, 0.65]) {
    addBox(play, lam('#c84d3d'), sx, 0.82, 0.05, 0.06, 1.7, 0.06, 0.06, 0, 0, true);
    addBox(play, lam('#d4a23e'), sx, 0.9, 0.08, 0.55, 0.06, 0.24, 0, 0, 0, true);
  }
  // slide
  addBox(play, teal, 1.55, 0.9, 1.0, 0.75, 0.12, 2.6, 0.55, 0.3, 0, true);
  addBox(play, lam('#497a69'), 1.05, 0.75, -0.15, 0.8, 1.4, 0.8, 0, 0, 0, true);
  addBox(play, lam('#d2a343'), 1.55, 1.5, 2.05, 0.75, 0.08, 0.3, 0, 0.3, 0, true);
  // painted hopscotch
  for (let i = 0; i < 5; i++) {
    floorPlane(g, i % 2 ? '#f0e2c4' : '#df8a3e', 0.15, 0.065, -3.3 - i * 0.72, 0.7, 0.48, 0, 0.05, 0, 1);
  }
  // signpost just inside the gate
  addMesh(g, GEO.cyl, lam('#7a5a3d'), 2.15, 1.35, -1.9, 0.05, 2.7, 0.05, 0, 0, 0, true);
  addSignBoard(g, textPlate('GYAN\nCLASS 1–12', '#e9d6b4', '#2d504e', { w: 300, h: 220, border: '#3f7f7a' }), 2.2, 2.15, -1.86, 0.95, 0.55, '#3f7f7a', 0.25);
  // gates/pillars are minor camera obstacles
  env.blockers.push({ x: gx, z: gz, hw: 3.0, hd: 0.5, yaw, h: 3.4 });
}

/* ------------------------------------------------------------------ */
/* ROSEWOOD BAGH (wedding venue)                                       */
/* ------------------------------------------------------------------ */

export function buildWeddingSite(scene: THREE.Scene, env: Env): void {
  const sp = SPECIALS.wedding;
  // --- flower arch at the lane end ---
  const g = new THREE.Group();
  g.position.set(sp.gateX, 0, sp.gateZ);
  g.rotation.y = sp.yaw; // front toward the lane
  scene.add(g);
  const marigold = lam('#df922c');
  const rose = lam('#d5697c');
  const ivory = lam('#f1e1c2');
  const green = lam('#4e7d4e');
  for (const s of [-1, 1]) {
    addMesh(g, GEO.cyl, lam('#5c4433'), s * 2.55, 2.65, 0, 0.13, 5.3, 0.13, 0, 0, 0, true);
    for (let i = 0; i < 8; i++) addMesh(g, GEO.sph, lam(i % 3 === 0 ? '#d5697c' : i % 3 === 1 ? '#e6a23a' : '#f1e2c4'), s * 2.55 + (i % 1) * 0.03, 0.6 + i * 0.62, 0.14, 0.25, 0.22, 0.22, 0, 0, 0, false);
    addMesh(g, GEO.sph, green, s * 2.55, 1.25, -0.07, 0.34, 0.6, 0.18, 0, 0, 0, false);
  }
  const archGeo = new THREE.TorusGeometry(2.55, 0.28, 6, 18, Math.PI);
  const arch = new THREE.Mesh(archGeo, marigold);
  arch.position.set(0, 4.8, 0);
  arch.castShadow = true;
  g.add(arch);
  for (let i = 0; i <= 16; i++) {
    const a = (i / 16) * Math.PI;
    const colors = ['#e29a31', '#d56074', '#f2e2c9', '#e29a31'];
    addMesh(g, GEO.sph, lam(colors[i % 4]), Math.cos(a) * 2.55, 4.8 + Math.sin(a) * 2.55, 0.27, 0.2, 0.2, 0.16, 0, 0, 0, false);
    addMesh(g, GEO.sph, lam(colors[(i + 1) % 4]), Math.cos(a) * 2.55, 4.8 + Math.sin(a) * 2.55, -0.27, 0.2, 0.2, 0.16, 0, 0, 0, false);
  }
  // Gate pillars and a hanging board
  for (const s of [-1, 1]) {
    addBox(g, ivory, s * 3.5, 1.55, 0.1, 0.55, 3.1, 0.55, 0, 0, 0, true);
    addBox(g, rose, s * 3.5, 3.22, 0.1, 0.7, 0.2, 0.7, 0, 0, 0, true);
    addGlow(g, s * 3.5, 3.45, 0.1, 1.3, 'rgba(255,205,130,0.9)', 'rgba(255,140,60,0)', 0.5);
  }
  addSignBoard(g, textPlate('ROSEWOOD BAGH', '#f3e3c4', '#923b31', { w: 900, h: 220, border: '#d3923a' }), 0, 5.65, 0.05, 4.8, 0.86, '#7d3a2c');
  // small warm bulbs along the arch base
  for (let i = 0; i < 7; i++) addGlow(g, -3 + i, 4.56 + Math.sin((i / 6) * Math.PI) * 0.55, 0.36, 0.55, 'rgba(255,210,140,0.9)', 'rgba(255,150,60,0)', 0.6);

  // --- tent compound beyond the gate ---
  const v = new THREE.Group();
  v.position.set(sp.x, 0, sp.z);
  v.rotation.y = sp.yaw;
  scene.add(v);
  const tentWall = lam('#a8443c');
  const tentCream = lam('#eddab8');
  const tentYellow = lam('#dfa93f');
  // courtyard mat
  addBox(v, lam('#c9b18c'), 0, 0.06, 1.0, 14, 0.1, 13, 0, 0, 0, false, true);
  // shamiana structure: platform, posts, tiered fabric roof
  addBox(v, tentCream, 0, 0.22, -1.6, 11.5, 0.35, 8.5, 0, 0, 0, true, true);
  addBox(v, lam('#9e3b34'), 0, 0.42, 3.35, 4.4, 0.2, 0.5, 0, 0, 0, true); // stage step
  for (const sx of [-5.1, -1.7, 1.7, 5.1]) for (const sz of [-5.2, 1.9]) addBox(v, lam('#e4c264'), sx, 2.05, sz, 0.22, 3.4, 0.22, 0, 0, 0, true);
  addBox(v, lam('#f0dfc1'), 0, 3.62, -1.5, 12.2, 0.26, 9.4, 0, 0, 0, true);
  addBox(v, tentWall, 0, 4.05, -1.5, 10.8, 0.45, 8.0, 0, 0, 0, true);
  addBox(v, tentYellow, 0, 4.48, -1.5, 8.8, 0.42, 6.4, 0, 0, 0, true);
  addBox(v, tentCream, 0, 4.86, -1.5, 6.6, 0.34, 4.6, 0, 0, 0, true);
  addMesh(v, GEO.sph, tentWall, 0, 5.15, -1.5, 1.3, 0.45, 1.0, 0, 0, 0, true);
  addMesh(v, GEO.cone, lam('#d7a33e'), 0, 5.65, -1.5, 0.32, 0.8, 0.32, 0, 0, 0, false);
  // scalloped valance along the front edge of the tent
  for (let i = 0; i < 13; i++) addBox(v, lam(['#a8443c', '#e0a83d', '#f0dfc1'][i % 3]), -5.7 + i * 0.95, 3.42, 3.15, 0.48, 0.32, 0.08, 0.2, 0, 0, false);
  // inner tent curtains and a warm stage backdrop
  addBox(v, tentWall, 0, 2.0, 2.5, 10.2, 3.0, 0.12, 0, 0, 0, true);
  addBox(v, lam('#7e2e2a'), 0, 2.0, 2.62, 4.6, 2.8, 0.1, 0, 0, 0, false);
  for (const sx of [-3.9, -2.9, 2.9, 3.9]) addBox(v, tentCream, sx, 1.9, 2.7, 0.11, 3.0, 0.12, 0, 0, 0.04, false);
  // mandap / little stage under the tent with flower pillars
  for (const sx of [-1.8, -0.6, 0.6, 1.8]) {
    addMesh(v, GEO.cyl, lam('#d9b154'), sx, 2.25, 0.1, 0.08, 3.4, 0.08, 0, 0, 0, false);
    for (let k = 0; k < 3; k++) addMesh(v, GEO.sph, lam(k % 2 ? '#e5a23a' : '#d76a7c'), sx, 0.9 + k * 0.85, 0.1, 0.16, 0.16, 0.16, 0, 0, 0, false);
  }
  addBox(v, lam('#e8b34b'), 0, 3.95, 0.1, 4.9, 0.28, 1.4, 0, 0, 0, true);
  addBox(v, lam('#a43d36'), 0, 4.18, 0.1, 3.6, 0.2, 1.0, 0, 0, 0, true);
  addBox(v, tentCream, 0, 0.78, 0.75, 3.2, 0.2, 1.4, 0, 0, 0, true);
  // chairs in rows
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 5; c++) {
      const x = -3.4 + c * 1.7 + (r % 2) * 0.25;
      const z = 5.2 + r * 1.35;
      addBox(v, ivory, x, 0.62, z, 0.42, 0.07, 0.42, 0, 0, 0, true);
      addBox(v, ivory, x, 0.89, z - 0.19, 0.42, 0.5, 0.06, -0.1, 0, 0, true);
      for (const sx of [-0.17, 0.17]) for (const sz of [-0.17, 0.17]) addBox(v, lam('#b69860'), x + sx, 0.32, z + sz, 0.035, 0.55, 0.035, 0, 0, 0, false);
    }
  }
  // fairy-light strings across the courtyard
  for (let row = 0; row < 4; row++) addMesh(v, GEO.cyl, lam('#5a4332'), 0, 0.0001, 0, 0.001, 0.001, 0.001, 0, 0, 0, false);
  for (const z of [3.1, 4.8, 6.5]) lampLine(v, -5.3, 5.3, 3.2, z, 0.14, 0.9);
  // potted palms near the entrance (inside)
  for (const sx of [-2.9, 2.9]) {
    addMesh(v, GEO.cylTap, lam('#b36242'), sx, 0.45, 5.6, 0.26, 0.5, 0.26, 0, 0, 0, true);
    addMesh(v, GEO.ico, lam('#4b7c4f'), sx, 1.1, 5.6, 0.45, 0.55, 0.42, 0, 0.5, 0.2, true);
    addMesh(v, GEO.ico, lam('#5d8f59'), sx + 0.2, 1.38, 5.55, 0.3, 0.34, 0.28, 0.2, 0, 0.6, false);
  }
  // parked white car beside the tent, off the drive
  const car = createSimpleCar();
  car.position.set(-4.7, 0, 0.9);
  car.rotation.y = Math.PI / 2 + 0.15;
  v.add(car);
  // static rickshaw at the lane end (a familiar Indian silhouette)
  const auto = createAutoRickshaw();
  auto.position.set(sp.gateX - 0.4, 0, sp.gateZ + 0.55);
  auto.rotation.y = sp.yaw + 1.25;
  scene.add(auto);
  env.blockers.push({ x: sp.gateX, z: sp.gateZ, hw: 3.7, hd: 0.5, yaw: sp.yaw, h: 5.4 });
}

function lampLine(parent: THREE.Object3D, x1: number, x2: number, y: number, z: number, sag: number, bulbSize = 0.09): void {
  const n = 11;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = x1 + (x2 - x1) * t;
    const yy = y - Math.sin(Math.PI * t) * sag;
    if (i % 2 === 0) {
      addMesh(parent, GEO.sph, basicMat('#ffe0a0'), x, yy, z, bulbSize, bulbSize, bulbSize, 0, 0, 0, false);
      addGlow(parent, x, yy, z + 0.12, bulbSize * 7, 'rgba(255,206,130,0.9)', 'rgba(255,150,70,0)', 0.45);
    }
  }
}

function createSimpleCar(): THREE.Group {
  const c = new THREE.Group();
  const white = lam('#e8e2d7');
  const glass = lam('#5c7d88', { transparent: true, opacity: 0.65 });
  const dark = lam('#2d2b2a');
  addMesh(c, GEO.box, white, 0, 0.58, 0, 1.65, 0.55, 3.7, 0, 0, 0, true);
  addMesh(c, GEO.box, white, 0, 1.03, -0.15, 1.45, 0.5, 1.9, 0, 0, 0, true);
  addMesh(c, GEO.box, glass, 0, 1.06, 0.84, 1.35, 0.38, 0.06, 0.25, 0, 0, false);
  addMesh(c, GEO.box, glass, 0, 1.06, -1.12, 1.35, 0.35, 0.06, -0.2, 0, 0, false);
  for (const s of [-1, 1]) {
    addMesh(c, GEO.box, glass, s * 0.74, 1.05, -0.15, 0.03, 0.34, 1.35, 0, 0, 0, false);
    addMesh(c, GEO.sph, basicMat('#fff0c4'), s * 0.55, 0.62, 1.87, 0.2, 0.13, 0.04, 0, 0, 0, false);
    addMesh(c, GEO.sph, basicMat('#c53a2c'), s * 0.56, 0.66, -1.87, 0.2, 0.11, 0.04, 0, 0, 0, false);
    for (const z of [-1.2, 1.15]) {
      addMesh(c, GEO.cyl, dark, s * 0.77, 0.38, z, 0.38, 0.18, 0.38, 0, 0, Math.PI / 2, true);
      addMesh(c, GEO.cyl, lam('#c7c1b5'), s * 0.79, 0.38, z, 0.19, 0.2, 0.19, 0, 0, Math.PI / 2, false);
    }
  }
  addMesh(c, GEO.sph, lam('#d2a53e'), 0, 2.3, -0.4, 0.32, 0.32, 0.14, 0, 0, 0, false);
  return c;
}

/* ------------------------------------------------------------------ */
/* CONSTRUCTION SITE + mission-3 barrier                              */
/* ------------------------------------------------------------------ */

export function buildConstruction(scene: THREE.Scene, env: Env): void {
  const sp = SPECIALS.construction;
  const g = new THREE.Group();
  g.position.set(sp.x, 0, sp.z);
  // local +Z faces the road, local X runs along Bazaar Road (East)
  {
    const f = roadFrame('bazaar_east', 2, 0.45);
    g.rotation.y = Math.atan2(-f.rx, -f.rz);
  }
  scene.add(g);
  const brick = lam('#b65b40');
  const brickDark = lam('#984a34');
  const cement = lam('#8c8a83');
  const sand = lam('#d8b77e');
  const orange = lam('#e2742d');
  const white = lam('#f1e6d3');

  // rough dirt pad
  addBox(g, lam('#b18f66'), 0, 0.035, -0.7, 9.0, 0.07, 4.6, 0, 0, 0, false, true);
  // half-built walls with gaps and exposed rebar
  addBox(g, brick, -2.3, 1.05, -1.4, 3.4, 2.1, 0.32, 0, 0, 0, true);
  addBox(g, brickDark, -2.3, 0.35, -1.4, 3.45, 0.7, 0.36, 0, 0, 0, false);
  for (let i = 0; i < 4; i++) addBox(g, brick, -3.65 + i * 0.9, 2.2, -1.4, 0.82, 0.2, 0.32, 0, 0, 0, false);
  addBox(g, brick, -3.2, 0.95, -0.2, 0.32, 1.9, 2.2, 0, 0, 0, true);
  addBox(g, brick, 0.9, 0.75, -1.9, 2.2, 1.5, 0.32, 0, 0, 0, true);
  addBox(g, cement, 0.2, 1.25, 0.45, 0.3, 2.5, 0.3, 0, 0, 0, true);
  for (const [sx, sz, h] of [[2.6, 0.3, 1.6], [-0.2, -0.6, 2.3]] as const) {
    for (let i = 0; i < 4; i++) addMesh(g, GEO.cyl, brickDark, sx + (i % 2) * 0.08, 0.9 + i * 0.1, sz + (i - 1.5) * 0.06, 0.025, h + i * 0.2, 0.025, 0, 0, (i - 1.5) * 0.05, false);
  }
  // brick stacks
  for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) addBox(g, i % 2 ? brick : brickDark, 2.5 + k * 0.48, 0.16 + i * 0.19, -0.45, 0.42, 0.17, 0.72, 0, 0.05 * (i + k), 0, true);
  addBox(g, lam('#7c5a3c'), 2.98, 0.07, -0.45, 1.65, 0.12, 0.9, 0, 0, 0, false);
  // sand pile and cement bags
  addMesh(g, GEO.cone, sand, -1.1, 0.55, 0.35, 1.25, 1.05, 0.95, 0, 0.3, 0, true);
  addMesh(g, GEO.sph, sand, -0.2, 0.12, 0.1, 0.6, 0.16, 0.45, 0, 0.2, 0, false);
  for (let i = 0; i < 5; i++) {
    const r = Math.floor(i / 3);
    const c = i % 3;
    addBox(g, lam(i % 2 ? '#d9d0c0' : '#c2b9a9'), 1.4 + c * 0.68 - r * 0.25, 0.22 + r * 0.28, 0.62, 0.62, 0.25, 0.42, 0, 0.15 * (i % 2 ? 1 : -1), 0, true);
  }
  // barriers (orange boards on A-frames) along the road-facing side of the site
  for (let i = 0; i < 3; i++) {
    const x = -3.0 + i * 2.6;
    addBox(g, orange, x, 0.92, 1.85, 2.2, 0.28, 0.08, 0, 0, 0, true);
    addBox(g, white, x, 0.92, 1.9, 1.5, 0.13, 0.02, 0, 0, 0, false);
    for (const s of [-0.85, 0.85]) addBox(g, lam('#5d5048'), x + s, 0.5, 1.85, 0.07, 1.0, 0.07, 0, 0, s * 0.18, false);
  }
  // site sign
  addSignBoard(g, signTexture({ line1: 'EENT · BHARAI', line2: 'DHYAN SE!', bottom: 'MAZDOOR HAJIR HAI', bg: '#e0a43c', fg: '#3e2a20', accent: '#3a3b3b', seed: 12 }), 0.2, 2.25, 2.0, 2.1, 0.75, '#4c382a', 0);
  addMesh(g, GEO.cyl, lam('#6e5238'), -0.6, 1.36, 1.97, 0.035, 2.7, 0.035, 0, 0, 0, true);
  addMesh(g, GEO.cyl, lam('#6e5238'), 1.0, 1.36, 1.97, 0.035, 2.7, 0.035, 0, 0, 0, true);
  // a small cement mixer drum
  addMesh(g, GEO.sph, lam('#b7b1a6'), -3.6, 0.75, 0.7, 0.55, 0.52, 0.6, 0, 0, 0.4, true);
  addMesh(g, GEO.cyl, lam('#5f5d58'), -3.6, 0.35, 0.7, 0.1, 0.7, 0.1, 0, 0, 0, true);
  // stack of tarp sheets
  addMesh(g, GEO.cyl, lam('#4f7565'), -4.1, 0.22, 1.3, 0.3, 0.95, 0.3, Math.PI / 2, 0, 0.4, true);

  // Mission 3: temporary barrier across Mochi Lane
  const b = SPECIALS.barrier;
  const bar = new THREE.Group();
  bar.position.set(b.x, 0, b.z);
  bar.rotation.y = Math.atan2(b.tx, b.tz);
  bar.visible = false;
  scene.add(bar);
  const roadHalf = b.halfWidth + 0.35;
  for (const sx of [-1.75, 0, 1.75]) {
    addBox(bar, orange, sx, 0.88, 0, 1.62, 0.3, 0.08, 0, 0, 0, true);
    addBox(bar, white, sx, 0.88, 0.055, 1.05, 0.14, 0.025, 0, 0, 0, false);
    for (const s of [-0.62, 0.62]) addBox(bar, lam('#57514a'), sx + s, 0.48, 0.02, 0.07, 1.0, 0.78, 0, 0, s * 0.25, false);
  }
  addMesh(bar, GEO.cyl, orange, -roadHalf + 0.45, 0.5, 0.55, 0.34, 0.95, 0.34, 0, 0, 0, true);
  addMesh(bar, GEO.cyl, white, -roadHalf + 0.45, 0.82, 0.55, 0.345, 0.16, 0.345, 0, 0, 0, false);
  addMesh(bar, GEO.cyl, orange, roadHalf - 0.45, 0.5, 0.55, 0.34, 0.95, 0.34, 0, 0, 0, true);
  addMesh(bar, GEO.cyl, white, roadHalf - 0.45, 0.82, 0.55, 0.345, 0.16, 0.345, 0, 0, 0, false);
  addMesh(bar, GEO.cone, sand, 1.3, 0.35, -0.35, 0.85, 0.7, 0.7, 0, 0, 0, true);
  addSignBoard(bar, textPlate('MOCHI LANE\nBAND HAI', '#e8bb45', '#3e2a20', { w: 420, h: 320, border: '#3c3a37' }), 0, 2.05, 0.1, 1.35, 1.0, '#4b382a');
  addMesh(bar, GEO.cyl, lam('#6e5238'), -0.5, 1.5, 0.03, 0.035, 3.0, 0.035, 0, 0, 0, true);
  addMesh(bar, GEO.cyl, lam('#6e5238'), 0.5, 1.5, 0.03, 0.035, 3.0, 0.035, 0, 0, 0, true);
  // blinking amber lamp on top
  addMesh(bar, GEO.sph, basicMat('#ffb12e'), 0, 3.04, 0.03, 0.1, 0.1, 0.1, 0, 0, 0, false);
  addGlow(bar, 0, 3.04, 0.03, 1.4, 'rgba(255,176,60,0.95)', 'rgba(255,120,30,0)', 0.8);
  env.barrier = bar;

  env.blockers.push({ x: sp.x, z: sp.z, hw: 4.4, hd: 2.2, yaw: g.rotation.y, h: 2.2 });
}

/* ------------------------------------------------------------------ */
/* WATER TOWER + CENTRAL PARK                                          */
/* ------------------------------------------------------------------ */

export function buildWaterTowerPark(scene: THREE.Scene, env: Env): void {
  const wt = SPECIALS.waterTower;
  // green park disc + walking path (inside the ring, not drivable by scooter)
  const parkMat = new THREE.MeshLambertMaterial({ color: '#86a36a', flatShading: true });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(15.2, 28), parkMat);
  disc.rotation.x = -Math.PI / 2;
  disc.position.set(0, 0.018, 0);
  disc.receiveShadow = true;
  scene.add(disc);
  const pathMat = new THREE.MeshLambertMaterial({ color: '#d6c09a' });
  const ringPath = new THREE.Mesh(new THREE.RingGeometry(10.6, 11.8, 30), pathMat);
  ringPath.rotation.x = -Math.PI / 2;
  ringPath.position.set(0, 0.025, 0);
  scene.add(ringPath);
  // radial paths
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 10.4), pathMat);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = a;
    m.position.set(Math.sin(a) * 6.9, 0.024, Math.cos(a) * 6.9);
    m.receiveShadow = true;
    scene.add(m);
  }

  // Tower
  const g = new THREE.Group();
  g.position.set(wt.x, 0, wt.z);
  scene.add(g);
  const legMat = lam('#b7b0a4');
  const tankMat = lam('#c46a45');
  const tankBand = lam('#ead7b7');
  const dark = lam('#5c5a55');
  for (const [sx, sz] of [[-1.8, -1.8], [1.8, -1.8], [-1.8, 1.8], [1.8, 1.8]] as const) {
    addMesh(g, GEO.cylTap, legMat, sx, 7.4, sz, 0.26, 14.8, 0.26, -sz * 0.035, 0, sx * 0.035, true);
    addBox(g, lam('#8f8b82'), sx * 1.15, 0.25, sz * 1.15, 0.9, 0.5, 0.9, 0, 0, 0, true);
    // crossbraces
    addMesh(g, GEO.cyl, dark, sx * 0.83, 5.1, sz * 1.05, 0.07, 6.2, 0.07, 0, 0, 0, false);
  }
  addMesh(g, GEO.cyl, legMat, 0, 7.5, 0, 0.58, 15.0, 0.58, 0, 0, 0, true);
  addMesh(g, GEO.cyl, dark, 0, 5.1, 0, 0.68, 0.35, 0.68, 0, 0, 0, false);
  // tank + bands
  addMesh(g, GEO.cyl, tankMat, 0, 16.2, 0, 4.1, 3.4, 4.1, 0, 0, 0, true);
  addMesh(g, GEO.cyl, tankBand, 0, 17.15, 0, 4.15, 0.24, 4.15, 0, 0, 0, false);
  addMesh(g, GEO.cyl, tankBand, 0, 15.05, 0, 4.17, 0.2, 4.17, 0, 0, 0, false);
  addMesh(g, GEO.cone, lam('#8d5f43'), 0, 18.35, 0, 4.22, 1.1, 4.22, 0, 0, 0, true);
  addMesh(g, GEO.sph, tankBand, 0, 18.98, 0, 0.22, 0.24, 0.22, 0, 0, 0, false);
  // faded lettering facing the south-east
  const label = textPlate('SHANTI NAGAR\nWATER WORKS', '#c46a45', '#f1dfc0', { w: 768, h: 360 });
  const plane = new THREE.Mesh(GEO.plane, new THREE.MeshBasicMaterial({ map: label, toneMapped: false }));
  plane.position.set(2.3, 16.25, 3.2);
  plane.rotation.y = 0.62;
  plane.scale.set(4.2, 2.0, 1);
  g.add(plane);
  // ladder on the south side
  for (const sx of [-0.3, 0.3]) addMesh(g, GEO.cyl, dark, sx, 7.4, 4.12, 0.045, 15.0, 0.045, 0, 0, 0, true);
  for (let i = 0; i < 22; i++) addMesh(g, GEO.cyl, dark, 0, 0.6 + i * 0.65, 4.12, 0.03, 0.6, 0.03, 0, 0, Math.PI / 2, false);
  // small shed at the base
  addBox(g, lam('#d2bd9a'), 3.0, 1.15, 2.0, 2.2, 2.0, 1.8, 0, 0, 0, true);
  addBox(g, lam('#9c5c42'), 3.0, 2.25, 2.0, 2.5, 0.2, 2.05, 0.08, 0, 0, true);
  addBox(g, lam('#4e756f'), 3.0, 0.95, 2.92, 0.9, 1.7, 0.06, 0, 0, 0, true);
  addSignBoard(g, textPlate('JAL BOARD', '#eddab8', '#2f5e59', { w: 300, h: 120, border: '#b0543a' }), 3.0, 2.62, 2.95, 1.4, 0.46, '#5c4330');
  env.blockers.push({ x: wt.x, z: wt.z, hw: 2.6, hd: 2.6, yaw: 0.3, h: 4.0 });

  // park furniture, flower beds and benches
  const bench = (x: number, z: number, ry: number) => {
    const b = new THREE.Group();
    b.position.set(x, 0, z);
    b.rotation.y = ry;
    scene.add(b);
    addBox(b, lam('#99663f'), 0, 0.48, 0, 1.7, 0.08, 0.46, 0, 0, 0, true);
    addBox(b, lam('#7f5334'), 0, 0.8, -0.2, 1.7, 0.45, 0.07, -0.12, 0, 0, true);
    for (const sx of [-0.7, 0.7]) addBox(b, lam('#47423b'), sx, 0.24, 0, 0.08, 0.48, 0.42, 0, 0, 0, true);
  };
  bench(-9.2, 1.4, Math.PI / 2);
  bench(8.4, 8.6, -Math.PI / 2 - 0.4);
  bench(-5.2, -10.8, 0.45);
  for (const [fx, fz, col] of [[-9.5, -2.6, '#e0a13a'], [-8.9, -3.4, '#c55a6c'], [9.2, 1.2, '#e9c35f'], [8.4, 2.1, '#d97b45'], [-2.2, 10.4, '#e4b247'], [10.5, -6.2, '#d5677c']] as const) {
    addMesh(scene, GEO.ico, lam(col), fx, 0.24, fz, 0.35, 0.26, 0.32, 0, fx, 0, true);
    addMesh(scene, GEO.ico, lam('#4e7f4a'), fx, 0.13, fz, 0.38, 0.2, 0.34, 0, 0, 0, true);
  }
  addTreeAt(scene, env, 'banyan', -8.2, -8.4, 1.1);
  addTreeAt(scene, env, 'neem', 8.6, -12.2, 0.9);
  addTreeAt(scene, env, 'gulmohar', -12.2, 2.8, 0.84);
  addTreeAt(scene, env, 'neem', 10.9, 4.2, 0.8);
  addTreeAt(scene, env, 'fruit', -4.4, 11.8, 0.82);
  addTreeAt(scene, env, 'ashoka', 4.2, -12.5, 0.78);
  // circular bench around the tree
  addMesh(scene, GEO.cyl, lam('#d6c3a1'), -8.2, 0.2, -8.4, 2.0, 0.38, 2.0, 0, 0, 0, true);
  // tiny parks board at the ring-side entrance
  addMesh(scene, GEO.cyl, lam('#7a5a3d'), -16.5, 0.9, -4.2, 0.05, 1.8, 0.05, 0, 0, 0, true);
  addSignBoard(scene, textPlate('SHANTI CHOWK\nBAUG', '#e8d8b7', '#355f55', { w: 300, h: 200, border: '#c48e3e' }), -16.5, 1.93, -4.2, 0.98, 0.6, '#5d4330', 0.35);
}
