import { paving, drizzle } from './monsoon';
import { batchStreetProps } from './streetPrint';
import { buildCityBlocks } from './cityBlocks';
import * as THREE from 'three';
import {
  ROADS, SPECIALS, ROAD_FEATURES, CHAI_STALL, HUB, ROAD_BY_ID, roadFrame, mulberry32,
  type Road,
} from './worldData';
import {
  GEO, addMesh, addBox, lam, basicMat, addGlow, addSignBoard, addTreeAt, signTexture, textPlate, canvasTexture, dustTexture, type Env, type Blocker,
} from './worldKit';
import { buildChaiStall, buildHub, buildMarket, buildTempleSite, buildSchoolSite, buildWeddingSite, buildConstruction, buildWaterTowerPark } from './worldSites';
import { buildStandardBuildings } from './worldBuildings';
import { createAutoRickshaw, createCow, createDog } from './actors';

export interface WorldHandles {
  setNight(night: boolean): void;
  setBlocked(blocked: boolean): void;
  setProgress(completed: number, nextOrder?: string): void;
  update(dt: number, time: number, focusX: number, focusZ: number): void;
  blockers: Blocker[];
  night: boolean;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

function dirtTexture(): THREE.CanvasTexture {
  return canvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#c1a17a';
    ctx.fillRect(0, 0, w, h);
    const rnd = mulberry32(9182);
    for (let i = 0; i < 900; i++) {
      const x = rnd() * w;
      const y = rnd() * h;
      const r = 1 + rnd() * 12;
      ctx.globalAlpha = 0.05 + rnd() * 0.11;
      ctx.fillStyle = rnd() > 0.5 ? '#8d7050' : '#e2c69e';
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * (0.4 + rnd()), rnd() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 140; i++) {
      ctx.globalAlpha = 0.2;
      ctx.fillStyle = rnd() > 0.5 ? '#79624a' : '#d8b88d';
      ctx.beginPath();
      ctx.arc(rnd() * w, rnd() * h, 1 + rnd() * 2.2, 0, 6.3);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  });
}

function roadAngle(r: Road, i: number): number {
  const a = r.points[i];
  const b = r.points[i + 1];
  return Math.atan2(b.x - a.x, b.z - a.z);
}

function shoulder(roadId: string, seg: number, t: number, side: number, extra: number) {
  const f = roadFrame(roadId, seg, t);
  const nx = f.rx * side;
  const nz = f.rz * side;
  return { x: f.x + nx * (f.width / 2 + extra), z: f.z + nz * (f.width / 2 + extra), nx, nz, tx: f.tx, tz: f.tz, f };
}

export function buildWorld(scene: THREE.Scene): WorldHandles {
  /* ---------------------------------------------------------------- */
  /* Environment registry                                             */
  /* ---------------------------------------------------------------- */
  const glassMat = lam('#2f4350');
  const nightWindowsMat = new THREE.MeshBasicMaterial({ color: '#ffd58c', toneMapped: false });
  const nightGroup = new THREE.Group();
  nightGroup.visible = false;
  scene.add(nightGroup);
  const wet={value:0};
  const lamps=[new THREE.Vector3(CHAI_STALL.x,2.4,CHAI_STALL.z)];
  const nearestLamps=Array.from({length:4},()=>new THREE.Vector3());
  const rain=window.matchMedia('(prefers-reduced-motion: reduce)').matches ? null : drizzle(nightGroup);
  const mainRoad=paving(wet,nearestLamps,'#484e58'), lane=paving(wet,nearestLamps,'#605e59');
  const env: Env = {
    scene, windows: [], cloths: [], trees: [], steam: [], flags: [], parcels: [],
    nightGroup, barrier: null, blockers: [], glassMat, nightWindowsMat,
  };

  /* ---------------------------------------------------------------- */
  /* Sky, sun, clouds                                                 */
  /* ---------------------------------------------------------------- */
  const skyUniforms = {
    topColor: { value: new THREE.Color('#4599cf') },
    horizonColor: { value: new THREE.Color('#c4e4e8') },
    bottomColor: { value: new THREE.Color('#a7ac9f') },
    sunDir: { value: new THREE.Vector3(-0.62, 0.36, 0.56).normalize() },
  };
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 topColor; uniform vec3 horizonColor; uniform vec3 bottomColor; uniform vec3 sunDir;
      varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 col = mix(horizonColor, topColor, smoothstep(0.0, 0.52, h));
        col = mix(bottomColor, col, smoothstep(-0.22, 0.02, h));
        float glow = pow(max(dot(d, normalize(sunDir)), 0.0), 24.0);
        col += vec3(1.0, 0.58, 0.28) * glow * 0.32;
        float disc = pow(max(dot(d, normalize(sunDir)), 0.0), 420.0);
        col += vec3(1.0, 0.86, 0.6) * disc * 1.25;
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(430, 28, 16), skyMat);
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  scene.add(sky);

  const dayDir = new THREE.Vector3(-0.62, 0.36, 0.56).normalize();
  const moonDir = new THREE.Vector3(0.32, 0.52, -0.48).normalize();
  let activeDir = dayDir.clone();
  let isNight = false;

  const sun = new THREE.DirectionalLight('#ffead4', 2.7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -44;
  sun.shadow.camera.right = 44;
  sun.shadow.camera.top = 44;
  sun.shadow.camera.bottom = -44;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 170;
  sun.shadow.bias = -0.0009;
  sun.shadow.normalBias = 0.035;
  scene.add(sun);
  scene.add(sun.target);
  const hemi = new THREE.HemisphereLight('#b8d9ff', '#aab2a2', 1.18);
  scene.add(hemi);
  const ambient = new THREE.AmbientLight('#f5efdf', 0.26);
  scene.add(ambient);
  scene.fog = new THREE.Fog('#bccecd', 68, 278);

  const rnd = mulberry32(4451);
  const cloudMat = new THREE.MeshBasicMaterial({ color: '#fff8e9', transparent: true, opacity: 0.9, depthWrite: false, fog: false, toneMapped: false });
  const clouds: { group: THREE.Group; speed: number }[] = [];
  for (let i = 0; i < 9; i++) {
    const g = new THREE.Group();
    const puffs = 3 + Math.floor(rnd() * 3);
    for (let k = 0; k < puffs; k++) {
      const m = new THREE.Mesh(GEO.ico1, cloudMat);
      const sx = 7 + rnd() * 8;
      m.scale.set(sx, 2.2 + rnd() * 2.2, 4 + rnd() * 4);
      m.position.set((k - (puffs - 1) / 2) * (6 + rnd() * 3), rnd() * 2.2, rnd() * 3);
      m.rotation.y = rnd() * 3;
      g.add(m);
    }
    g.position.set(-180 + rnd() * 360, 58 + rnd() * 26, -210 + rnd() * 290);
    g.userData.baseY = g.position.y;
    scene.add(g);
    clouds.push({ group: g, speed: 0.7 + rnd() * 0.9 });
  }

  const birds: { group: THREE.Group; wingL: THREE.Mesh; wingR: THREE.Mesh; cx: number; cz: number; rx: number; rz: number; speed: number; phase: number; y: number }[] = [];
  const birdMat = new THREE.MeshBasicMaterial({ color: '#3c3835', side: THREE.DoubleSide, toneMapped: false });
  for (let i = 0; i < 6; i++) {
    const g = new THREE.Group();
    const wl = new THREE.Mesh(GEO.box, birdMat);
    wl.scale.set(0.7, 0.035, 0.22);
    wl.position.x = -0.36;
    const wr = wl.clone();
    wr.position.x = 0.36;
    g.add(wl, wr);
    const body = new THREE.Mesh(GEO.box, birdMat);
    body.scale.set(0.16, 0.08, 0.46);
    g.add(body);
    scene.add(g);
    birds.push({ group: g, wingL: wl, wingR: wr, cx: (i % 2 ? -12 : 12), cz: (i % 3 ? -8 : 20), rx: 38 + i * 6, rz: 26 + i * 4, speed: 0.055 + i * 0.008, phase: i * 1.9, y: 26 + i * 2.2 });
  }

  /* ---------------------------------------------------------------- */
  /* Ground, roads, markings                                          */
  /* ---------------------------------------------------------------- */
  const dirt = dirtTexture();
  dirt.wrapS = dirt.wrapT = THREE.RepeatWrapping;
  dirt.repeat.set(26, 26);
  const groundMat = new THREE.MeshLambertMaterial({ map: dirt });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(460, 460, 1, 1), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.02;
  ground.receiveShadow = true;
  scene.add(ground);

  // dusty verges / paving patches around the hub and market
  addBox(scene, paving(wet,nearestLamps,'#91816e'), HUB.yard.x1 + 7.0, -0.03, HUB.yard.z1 + 6.8, 22, 0.045, 18, 0, 0.05, 0, false, true);

  for (const road of ROADS) {
    const mat = road.kind === 'main' ? mainRoad : lane;
    for (let i = 0; i < road.points.length - 1; i++) {
      const a = road.points[i];
      const b = road.points[i + 1];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      if (len < 0.1) continue;
      const ang = roadAngle(road, i);
      addBox(scene, mat, (a.x + b.x) / 2, -0.025, (a.z + b.z) / 2, road.width, 0.05, len + 0.3, 0, ang, 0, false, true);
      // Broken kerb paint stops before junctions and never changes the road mesh.
      if(len>6 && road.kind==='main'){
        for(const side of [-1,1]){
          const offset=side*(road.width*.5-.23);
          addBox(scene,lam('#d1c8af'),(a.x+b.x)/2+Math.cos(ang)*offset,.008,
            (a.z+b.z)/2-Math.sin(ang)*offset,.092,.012,len-5,0,ang,0,false,true);
        }
      }
      // dusty worn shoulders on the narrower lanes
      if (road.kind === 'lane') {
        for (const s of [-1, 1]) {
          addBox(scene, lam('#ad8f68'), (a.x + b.x) / 2 + Math.cos(ang) * s * (road.width / 2 + 0.28), -0.028, (a.z + b.z) / 2 - Math.sin(ang) * s * (road.width / 2 + 0.28), 0.55, 0.03, len + 0.3, 0, ang, 0, false, false);
        }
      }
    }
    // sidewalk slabs on the bazaars
    if (road.id === 'bazaar_west' || road.id === 'bazaar_east') {
      for (let i = 0; i < road.points.length - 1; i++) {
        const a = road.points[i];
        const b = road.points[i + 1];
        const len = Math.hypot(b.x - a.x, b.z - a.z);
        const f = roadFrame(road.id, i, 0.5);
        for (const s of [-1, 1]) {
          addBox(scene, lam('#bcb9a9'), f.x + f.rx * s * (road.width / 2 + 0.68), 0.035, f.z + f.rz * s * (road.width / 2 + 0.68), 1.28, 0.09, len, 0, Math.atan2(f.tx, f.tz), 0, false, true);
          addBox(scene, lam('#e2d4bd'), f.x + f.rx * s * (road.width / 2 + 1.31), 0.085, f.z + f.rz * s * (road.width / 2 + 1.31), 0.08, 0.1, len, 0, Math.atan2(f.tx, f.tz), 0, false, false);
        }
      }
    }
    // kerb edges for the ring
    if (road.id.startsWith('ring_seg_')) {
      for (let i = 0; i < road.points.length - 1; i++) {
        const f = roadFrame(road.id, i, 0.5);
        for (const s of [-1, 1]) addBox(scene, lam('#acaaa3'), f.x + f.rx * s * (road.width / 2 + 0.2), 0.035, f.z + f.rz * s * (road.width / 2 + 0.2), 0.32, 0.09, road.points[i].x && Math.hypot(road.points[i + 1].x - road.points[i].x, road.points[i + 1].z - road.points[i].z), 0, Math.atan2(f.tx, f.tz), 0, false, false);
      }
    }
  }

  // main-road centre dashes (instanced)
  {
    const trans: { x: number; z: number; ry: number }[] = [];
    for (const road of ROADS) {
      if (!(road.kind === 'main') || road.id === 'hub_access') continue;
      for (let i = 0; i < road.points.length - 1; i++) {
        const a = road.points[i];
        const b = road.points[i + 1];
        const len = Math.hypot(b.x - a.x, b.z - a.z);
        const ang = roadAngle(road, i);
        const tx = (b.x - a.x) / len;
        const tz = (b.z - a.z) / len;
        for (let s = 3.5; s < len - 3.2; s += 4.6) trans.push({ x: a.x + tx * s, z: a.z + tz * s, ry: ang });
      }
    }
    const geo = new THREE.BoxGeometry(0.12, 0.012, 1.8);
    const inst = new THREE.InstancedMesh(geo, basicMat('#d8c9ab'), trans.length);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const scl = new THREE.Vector3(1, 1, 1);
    trans.forEach((t, i) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), t.ry);
      m.compose(new THREE.Vector3(t.x, 0.012, t.z), q, scl);
      inst.setMatrixAt(i, m);
    });
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    scene.add(inst);
  }

  // zebra crossing on Bazaar Road near the hub junction
  {
    const f = roadFrame('bazaar_west', 2, 0.16);
    for (let i = 0; i < 7; i++) {
      const off = -f.width / 2 + 0.75 + i * ((f.width - 1.5) / 6);
      addBox(scene, basicMat('#f2ead6'), f.x + f.rx * off, 0.012, f.z + f.rz * off, 0.44, 0.012, 2.4, 0, Math.atan2(f.tx, f.tz), 0, false, false);
    }
  }

  // hub yard: concrete pad, parking bay lines, worn DAAK stencil
  {
    const y = HUB.yard;
    addBox(scene, paving(wet,nearestLamps,'#998b7b'), (y.x1 + y.x2) / 2, 0.0, (y.z1 + y.z2) / 2, y.x2 - y.x1, 0.052, y.z2 - y.z1, 0, 0, 0, false, true);
    const lineMat = basicMat('#d9b44f');
    for (const x of [-70.6, -68.6, -66.6]) addBox(scene, lineMat, x, 0.031, -32.0, 0.08, 0.012, 3.5, 0, 0, 0, false, false);
    // hand-painted DAAK stencil on the yard floor
    const stencil = canvasTexture(512, 256, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.globalAlpha = 0.6;
      ctx.fillStyle = '#e7b34d';
      ctx.font = '800 190px "Baloo 2", "Arial Black", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('DAAK', w / 2, h / 2 + 8);
      ctx.font = '700 42px "Baloo 2", "Arial Black", sans-serif';
      ctx.fillStyle = '#f1e2c6';
      ctx.fillText('GHAR SE GHAR TAK', w / 2, h - 28);
    });
    const stM = new THREE.Mesh(GEO.plane, new THREE.MeshBasicMaterial({ map: stencil, transparent: true, opacity: 0.86, depthWrite: false, toneMapped: false }));
    stM.rotation.x = -Math.PI / 2;
    stM.rotation.z = 1.2;
    stM.scale.set(4.2, 2.1, 1);
    stM.position.set(-65.0, 0.031, -31.6);
    scene.add(stM);
  }

  // potholes and speed breakers
  for (const f of ROAD_FEATURES) {
    const info = roadFrame(f.roadId, nearestFeatureSegment(f.roadId, f.x, f.z), 0.5);
    const a = roadFrame(f.roadId, nearestFeatureSegment(f.roadId, f.x, f.z), 0.0);
    void a;
    const rr = ROAD_BY_ID[f.roadId];
    const seg = nearestFeatureSegment(f.roadId, f.x, f.z);
    const fr = roadFrame(f.roadId, seg, 0.5);
    void info;
    const ang = Math.atan2(fr.tx, fr.tz);
    if (f.type === 'breaker') {
      addBox(scene, lam('#d9a93a'), f.x, 0.05, f.z, rr.width * 0.86, 0.085, 0.75, 0, ang, 0, true, true);
      for (let k = 0; k < 7; k++) {
        const off = -rr.width * 0.43 + 0.3 + k * ((rr.width * 0.86 - 0.6) / 6);
        addBox(scene, lam('#2e2c2a'), f.x + fr.rx * off, 0.095, f.z + fr.rz * off, 0.38, 0.012, 0.59, 0, ang, 0, false, false);
      }
    } else {
      const m = new THREE.Mesh(new THREE.CircleGeometry(f.r, 11), lam('#39332f'));
      m.rotation.x = -Math.PI / 2;
      m.scale.set(1, 0.72, 1);
      m.position.set(f.x, 0.008, f.z);
      m.receiveShadow = false;
      scene.add(m);
      const m2 = new THREE.Mesh(new THREE.CircleGeometry(f.r * 0.62, 9), lam('#2d2825'));
      m2.rotation.x = -Math.PI / 2;
      m2.scale.set(1, 0.7, 1);
      m2.position.set(f.x + 0.08, 0.01, f.z + 0.04);
      scene.add(m2);
    }
  }

  /* ---------------------------------------------------------------- */
  /* Buildings and hand-built sites                                   */
  /* ---------------------------------------------------------------- */
  buildStandardBuildings(scene, env);
  buildChaiStall(scene, env);
  buildHub(scene, env);
  buildMarket(scene, env);
  buildTempleSite(scene, env);
  buildSchoolSite(scene, env);
  buildWeddingSite(scene, env);
  buildConstruction(scene, env);
  buildWaterTowerPark(scene, env);
  buildCityBlocks(scene, env);

  // extra trees in safe pockets
  const trees: ['neem' | 'gulmohar' | 'banyan' | 'ashoka' | 'fruit', number, number, number][] = [
    ['neem', -80.9, -37.6, 0.86],
    ['gulmohar', -88.8, -9.4, 0.8],
    ['ashoka', -29.8, -30.8, 0.82],
    ['neem', 39.6, 46.7, 0.85],
    ['fruit', 12.1, 27.0, 0.7],
    ['gulmohar', 53.2, -54.4, 0.95],
    ['neem', 58.7, -40.0, 0.8],
    ['ashoka', -33.0, -68.0, 0.86],
    ['gulmohar', -53.4, -46.6, 0.9],
    ['neem', -70.1, -49.5, 0.8],
  ];
  for (const [kind, x, z, s] of trees) addTreeAt(scene, env, kind, x, z, s);
  // a second, smaller tree near the temple lane, without stealing the temple's silhouette
  addTreeAt(scene, env, 'fruit', 1.8, -60.8, 0.65);

  /* ---------------------------------------------------------------- */
  /* Streetlights                                                     */
  /* ---------------------------------------------------------------- */
  const lampSpecs: [string, number, number, number][] = [
    ['bazaar_west', 0, 0.6, -1], ['bazaar_west', 1, 0.55, 1], ['bazaar_west', 2, 0.72, -1], ['bazaar_west', 3, 0.5, 1],
    ['bazaar_east', 0, 0.45, -1], ['bazaar_east', 1, 0.7, 1], ['bazaar_east', 2, 0.5, -1],
    ['ring_seg_1', 0, 0.55, -1], ['ring_seg_3', 0, 0.55, -1], ['ring_seg_5', 0, 0.55, -1], ['ring_seg_7', 0, 0.55, -1],
    ['south_road', 2, 0.5, -1], ['south_road', 4, 0.35, 1], ['north_road', 1, 0.5, 1], ['market_lane', 1, 0.5, 1],
    ['hub_access', 1, 0.5, 2],
  ];
  const poleMat = lam('#59605f');
  const lampBulbMat = basicMat('#fff0c4');
  const poolTex = getPoolTex();
  for (const [roadId, seg, t, side] of lampSpecs) {
    const pos = shoulder(roadId, seg, t, side, 0.95);
    const g = new THREE.Group();
    g.position.set(pos.x, 0, pos.z);
    // local +Z points toward the road centre
    g.rotation.y = Math.atan2(-pos.nx, -pos.nz);
    scene.add(g);
    addMesh(g, GEO.cyl, poleMat, 0, 2.7, 0, 0.085, 5.4, 0.085, 0, 0, 0, true);
    addMesh(g, GEO.cylTap, lam('#6e7574'), 0, 0.25, 0, 0.2, 0.5, 0.2, 0, 0, 0, false);
    addMesh(g, GEO.cyl, poleMat, 0, 5.35, 0.56, 0.055, 1.4, 0.055, 1.38, 0, 0, true);
    addBox(g, lam('#4e5555'), 0, 5.16, 1.3, 0.44, 0.16, 0.68, 0, 0, 0, true);
    addMesh(g, GEO.sph, lampBulbMat, 0, 5.06, 1.32, 0.11, 0.06, 0.2, 0, 0, 0, false);
    addMesh(g, GEO.cyl, lam('#6b4f3b'), 0, 0.68, 0, 0.1, 0.1, 0.1, 0, 0, 0, false);
    // night-only glow and pool of light on the road
    const gp = shoulder(roadId, seg, t, side, 0.95 - 1.3);
    lamps.push(new THREE.Vector3(gp.x,5.05,gp.z));
    addGlow(nightGroup, gp.x + pos.nx * 0.0, 5.05, gp.z, 2.1, 'rgba(255,215,150,0.95)', 'rgba(255,150,60,0)', 0.6);
    const pool = new THREE.Mesh(GEO.plane, new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    pool.rotation.x = -Math.PI / 2;
    pool.scale.set(7.5, 7.5, 1);
    pool.position.set(gp.x, 0.028, gp.z);
    nightGroup.add(pool);
    addBox(scene, lam('#b5482d'), pos.x - pos.nx * 0.55, 0.44, pos.z - pos.nz * 0.55, 0.3, 0.5, 0.3, 0, 0.2, 0, true);
  }

  /* ---------------------------------------------------------------- */
  /* Electric poles and sagging cables                                */
  /* ---------------------------------------------------------------- */
  const wireMat = new THREE.LineBasicMaterial({ color: '#2f2b29', transparent: true, opacity: 0.76 });
  const cableLines: { roadId: string; seg: number; t: number; side: number; extra: number }[][] = [
    [
      { roadId: 'bazaar_west', seg: 0, t: 0.2, side: -1, extra: 1.02 }, { roadId: 'bazaar_west', seg: 1, t: 0.22, side: -1, extra: 1.02 },
      { roadId: 'bazaar_west', seg: 2, t: 0.25, side: -1, extra: 1.02 }, { roadId: 'bazaar_west', seg: 3, t: 0.3, side: -1, extra: 1.02 },
    ],
    [
      { roadId: 'bazaar_east', seg: 0, t: 0.35, side: -1, extra: 1.0 }, { roadId: 'bazaar_east', seg: 1, t: 0.34, side: -1, extra: 1.0 },
      { roadId: 'bazaar_east', seg: 2, t: 0.36, side: -1, extra: 1.0 },
    ],
    [
      { roadId: 'ring_seg_1', seg: 0, t: 0.35, side: -1, extra: 1.0 }, { roadId: 'ring_seg_3', seg: 0, t: 0.35, side: -1, extra: 1.0 },
      { roadId: 'ring_seg_5', seg: 0, t: 0.35, side: -1, extra: 1.0 }, { roadId: 'ring_seg_7', seg: 0, t: 0.35, side: -1, extra: 1.0 },
    ],
    [
      { roadId: 'south_road', seg: 2, t: 0.35, side: 1, extra: 1.0 }, { roadId: 'south_road', seg: 3, t: 0.4, side: 1, extra: 1.0 },
      { roadId: 'south_road', seg: 4, t: 0.35, side: 1, extra: 1.0 },
    ],
  ];
  const poleWood = lam('#77614d');
  for (const line of cableLines) {
    const anchors: THREE.Vector3[][] = [];
    for (const c of line) {
      const pos = shoulder(c.roadId, c.seg, c.t, c.side, c.extra);
      const g = new THREE.Group();
      g.position.set(pos.x, 0, pos.z);
      scene.add(g);
      addMesh(g, GEO.cylTap, poleWood, 0, 3.25, 0, 0.13, 6.5, 0.13, 0, 0, 0, true);
      addMesh(g, GEO.sph, lam('#6e5a49'), 0, 6.52, 0, 0.14, 0.12, 0.14, 0, 0, 0, false);
      const crossarm = new THREE.Group();
      crossarm.rotation.y = Math.atan2(-pos.nz, pos.nx);
      g.add(crossarm);
      addBox(crossarm, poleWood, 0, 6.0, 0, 1.65, 0.09, 0.09, 0, 0, 0, true);
      addBox(crossarm, poleWood, 0, 5.55, 0, 1.15, 0.07, 0.08, 0, 0, 0, false);
      addMesh(crossarm, GEO.torus, lam('#2f2b29'), 0.35, 5.93, 0, 0.18, 0.24, 0.3, 0, 0, 0, false);
      const wires = [-0.62, 0, 0.62].map((off) => new THREE.Vector3(pos.x + pos.nx * off, 6.16, pos.z + pos.nz * off));
      anchors.push(wires);
      for (const off of [-0.62, 0, 0.62]) addMesh(g, GEO.cyl, basicMat('#d7d1c4'), pos.nx * off, 6.2, pos.nz * off, 0.055, 0.16, 0.055, 0, 0, 0, false);
    }
    for (let i = 0; i < anchors.length - 1; i++) {
      for (let k = 0; k < 3; k++) addWire(scene, anchors[i][k], anchors[i + 1][k], 0.75, wireMat);
    }
  }

  /* ---------------------------------------------------------------- */
  /* Street-level details: cow, dogs, benches, stray scooter at hospital */
  /* ---------------------------------------------------------------- */
  const cow = createCow();
  cow.position.set(0.6, 0.02, -62.4);
  cow.rotation.y = 0.55;
  scene.add(cow);
  const cow2 = createCow();
  cow2.position.set(-18.5, 0.02, 57.2);
  cow2.rotation.y = -0.6;
  cow2.scale.setScalar(0.86);
  scene.add(cow2);
  const dog1 = createDog(true);
  dog1.position.set(12.2, 0.03, 45.0);
  dog1.rotation.y = 2.2;
  scene.add(dog1);
  const dog2 = createDog(false);
  dog2.position.set(-58.95, 0.03, -24.9);
  dog2.rotation.y = 1.2;
  scene.add(dog2);
  // Both street entrances display the same generated name used by the map and customer.
  // Place signs at the road shoulder, face each inbound approach and keep the roadway free.
  const quarter=ROAD_BY_ID.yard_spine;
  for(const [seg,t,inbound] of [[0,.19,1],[quarter.points.length-2,.81,-1]] as const) {
    const at=shoulder(quarter.id,seg,t,1,1.25), plaque=new THREE.Group();
    plaque.position.set(at.x,0,at.z);plaque.rotation.y=Math.atan2(-at.tx*inbound,-at.tz*inbound);
    scene.add(plaque);
    addMesh(plaque,GEO.cyl,lam('#555e57'),0,1.38,0,.065,2.76,.065,0,0,0,true);
    addSignBoard(plaque,textPlate(quarter.shortName.toUpperCase(),'#175954','#f8e8b1',{w:550,h:100,border:'#c7c8a5'}),0,2.66,0,2.75,.54,'#263b36');
  }
  // little signpost for the wedding lane (helps the music mission)
  const wedLbl = new THREE.Group();
  wedLbl.position.set(-10.4, 0, -55.4);
  wedLbl.rotation.y = -0.4;
  scene.add(wedLbl);
  addMesh(wedLbl, GEO.cyl, lam('#6b5b4a'), 0, 1.2, 0, 0.06, 2.4, 0.06, 0, 0, 0, true);
  addSignBoard(wedLbl, textPlate('ROSEWOOD BAGH\nBARAAT LANE', '#e8d7b6', '#7a2d26', { w: 420, h: 220, border: '#c78f3d' }), 0, 2.35, 0.02, 1.55, 0.7, '#5c4030', 0);

  /* ---------------------------------------------------------------- */
  /* Day / night switching                                            */
  /* ---------------------------------------------------------------- */
  const applyWindowMaterials = () => {
    for (const w of env.windows) {
      if (w.mesh.material !== nightWindowsMat && w.mesh.material !== glassMat) continue;
      w.mesh.material = isNight && w.lit ? nightWindowsMat : glassMat;
    }
  };
  const setNight = (night: boolean) => {
    if (night === isNight) return;
    isNight = night;
    wet.value=Number(night);
    if (isNight) {
      activeDir.copy(moonDir);
      sun.color.set('#9fb6ff');
      sun.intensity = 0.67;
      hemi.color.set('#42588a');
      hemi.groundColor.set('#3a2d24');
      hemi.intensity = 0.58;
      ambient.color.set('#4a5a86');
      ambient.intensity = 0.34;
      (scene.fog as THREE.Fog).color.set('#243248');
      (scene.fog as THREE.Fog).near = 32;
      (scene.fog as THREE.Fog).far = 185;
      skyUniforms.topColor.value.set('#061226');
      skyUniforms.horizonColor.value.set('#243556');
      skyUniforms.bottomColor.value.set('#0a1220');
      cloudMat.color.set('#48546f');
      cloudMat.opacity = 0.55;
    } else {
      activeDir.copy(dayDir);
      sun.color.set('#ffead4');
      sun.intensity = 2.7;
      hemi.color.set('#b8d9ff');
      hemi.groundColor.set('#aab2a2');
      hemi.intensity = 1.18;
      ambient.color.set('#f5efdf');
      ambient.intensity = 0.26;
      (scene.fog as THREE.Fog).color.set('#bccecd');
      (scene.fog as THREE.Fog).near = 68;
      (scene.fog as THREE.Fog).far = 278;
      skyUniforms.topColor.value.set('#4599cf');
      skyUniforms.horizonColor.value.set('#c4e4e8');
      skyUniforms.bottomColor.value.set('#a7ac9f');
      cloudMat.color.set('#fff8e9');
      cloudMat.opacity = 0.9;
    }
    skyUniforms.sunDir.value.copy(activeDir);
    env.nightGroup.visible = isNight;
    applyWindowMaterials();
  };
  skyUniforms.sunDir.value.copy(activeDir);

  const setBlocked = (blocked: boolean) => {
    if (env.barrier) env.barrier.visible = blocked;
  };

  const setProgress = (completed: number, nextOrder = '042') => {
    env.dispatch?.redraw(completed, nextOrder);
    const dots = env.parcels.filter((p) => p.userData.mapDot);
    const boxes = env.parcels.filter((p) => p.userData.isParcel);
    dots.forEach((d, i) => { d.visible = i < Math.min(dots.length, 2 + completed); });
    boxes.forEach((b, i) => { b.visible = i < Math.min(boxes.length, 4 + completed); });
  };

  const update = (dt: number, time: number, focusX: number, focusZ: number) => {
    if(isNight){
      rain?.(time,focusX,focusZ);
      const distance=(p:THREE.Vector3)=>(p.x-focusX)**2+(p.z-focusZ)**2;
      lamps.sort((a,b)=>distance(a)-distance(b));
      nearestLamps.forEach((v,i)=>v.copy(lamps[i]));
    }
    // sun follows the player so shadows stay crisp around them
    sun.position.set(focusX + activeDir.x * 72, activeDir.y * 72, focusZ + activeDir.z * 72);
    sun.target.position.set(focusX, 0, focusZ);
    sun.target.updateMatrixWorld();

    for (const c of env.cloths) {
      c.pivot.rotation.x = Math.sin(time * 1.9 + c.phase) * 0.22 - 0.1;
      c.pivot.rotation.z = Math.sin(time * 1.25 + c.phase * 0.7) * 0.06;
    }
    for (const f of env.flags) {
      f.pivot.rotation.y = Math.sin(time * f.speed + f.phase) * f.amp;
      f.pivot.rotation.z = -0.13 + Math.sin(time * f.speed * 0.7 + f.phase) * f.amp * 0.28;
    }
    for (const t of env.trees) {
      t.crown.rotation.z = Math.sin(time * 0.62 + t.phase) * 0.018;
      t.crown.rotation.x = Math.sin(time * 0.47 + t.phase) * 0.013;
    }
    for (const s of env.steam) {
      const cyc = (time * s.speed + s.phase) % 1;
      s.sprite.position.y = s.baseY + cyc * s.height;
      const sc = s.baseScale * (0.5 + cyc * 1.5);
      s.sprite.scale.set(sc, sc * 1.35, 1);
      (s.sprite.material as THREE.SpriteMaterial).opacity = Math.sin(Math.PI * cyc) * 0.46;
    }
    for (const c of clouds) {
      c.group.position.x += c.speed * dt;
      c.group.position.y = (c.group.userData.baseY as number) + Math.sin(time * 0.08 + c.speed * 3) * 0.8;
      if (c.group.position.x > 200) c.group.position.x = -200;
    }
    for (const b of birds) {
      const a = b.phase + time * b.speed;
      b.group.position.set(b.cx + Math.cos(a) * b.rx, b.y + Math.sin(a * 1.6) * 1.8, b.cz + Math.sin(a) * b.rz);
      b.group.rotation.y = -a;
      const flap = Math.sin(time * 8.5 + b.phase) * 0.5;
      b.wingL.rotation.z = 0.25 + flap;
      b.wingR.rotation.z = -0.25 - flap;
    }
  };

  const animated = new Set<THREE.Object3D>([nightGroup,sky,...clouds.map(c=>c.group),...birds.map(b=>b.group),
    ...env.windows.map(w=>w.mesh),...env.cloths.map(c=>c.pivot),...env.flags.map(f=>f.pivot),...env.trees.map(t=>t.crown),
    ...env.steam.map(s=>s.sprite),...env.parcels]);
  if(env.barrier)animated.add(env.barrier);
  batchStreetProps(scene,animated);
  setProgress(0);
  update(0, 0, HUB.spawn.x, HUB.spawn.z);

  return {
    setNight, setBlocked, setProgress, update,
    blockers: env.blockers,
    get night() { return isNight; },
  };
}

/* ------------------------------------------------------------------ */
/* Local helpers                                                       */
/* ------------------------------------------------------------------ */

function nearestFeatureSegment(roadId: string, x: number, z: number): number {
  const road = ROAD_BY_ID[roadId];
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < road.points.length - 1; i++) {
    const a = road.points[i];
    const b = road.points[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len2 = dx * dx + dz * dz;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / len2));
    const d = Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t));
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

function getPoolTex(): THREE.CanvasTexture {
  let t = poolCache;
  if (!t) {
    t = canvasTexture(128, 128, (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 3, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(255,214,150,0.7)');
      g.addColorStop(0.55, 'rgba(255,190,110,0.25)');
      g.addColorStop(1, 'rgba(255,170,90,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });
    poolCache = t;
  }
  return t;
}
let poolCache: THREE.CanvasTexture | null = null;

function addWire(scene: THREE.Scene, a: THREE.Vector3, b: THREE.Vector3, sag: number, mat: THREE.LineBasicMaterial): void {
  const pts: THREE.Vector3[] = [];
  const n = 12;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push(new THREE.Vector3(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - 4 * sag * t * (1 - t), a.z + (b.z - a.z) * t));
  }
  const geo = new THREE.BufferGeometry().setFromPoints(pts);
  const line = new THREE.Line(geo, mat);
  line.frustumCulled = true;
  scene.add(line);
}

void SPECIALS;
void dustTexture;
void addGlow;
void signTexture;
void createAutoRickshaw;
void clamp01;
