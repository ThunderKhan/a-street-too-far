import * as THREE from 'three';
import { GEO, addMesh, lam, basicMat, uniqueLam, addBlobShadow, createTree, type TreeRig } from './actors';
import { glowTexture, posterTexture, steamTexture, dustTexture, signTexture, textPlate, canvasTexture, stripesTexture, FONT_DISPLAY, fitFont } from './tex';

export { GEO, addMesh, lam, basicMat, uniqueLam, addBlobShadow, createTree, glowTexture, posterTexture, steamTexture, dustTexture, signTexture, textPlate, canvasTexture, stripesTexture, FONT_DISPLAY, fitFont };
export type { TreeRig };

export const PAL = {
  terracotta: '#c46b4c', terracottaDark: '#9e523c', dustyYellow: '#dfb264', turquoise: '#5aa39c', turquoiseDark: '#3d807b',
  fadedPink: '#e2a2a3', mint: '#a8c6a9', cream: '#f0dfc1', plaster: '#ead8bb', concrete: '#b7a48d', roof: '#93614d',
  blue: '#22507a', deepBlue: '#2a4e6d', brick: '#a4533c', mud: '#b8926a', teal: '#1f6f78', orange: '#e7792f', saffron: '#df8a2e',
  gold: '#d5a43a', leaf: '#54824a', leaf2: '#6f9a54', grass: '#8ca86c', wood: '#6e4c36', darkWood: '#4b3225', offWhite: '#e8dcc6',
};

export interface WindowRef { mesh: THREE.Mesh; lit: boolean }
export interface Blocker { x: number; z: number; hw: number; hd: number; yaw: number; h: number }

export interface Env {
  scene: THREE.Scene;
  windows: WindowRef[];
  cloths: { pivot: THREE.Object3D; phase: number }[];
  trees: TreeRig[];
  steam: { sprite: THREE.Sprite; baseY: number; height: number; phase: number; speed: number; baseScale: number }[];
  flags: { pivot: THREE.Object3D; phase: number; speed: number; amp: number }[];
  parcels: THREE.Object3D[];
  nightGroup: THREE.Group;
  barrier: THREE.Group | null;
  blockers: Blocker[];
  dispatch?: { ctx: CanvasRenderingContext2D; texture: THREE.CanvasTexture; redraw: (completed: number, nextOrder?: string) => void };
  nightWindowsMat: THREE.Material;
  glassMat: THREE.Material;
}

const glowCache = new Map<string, THREE.CanvasTexture>();
export function getGlow(inner: string, outer: string): THREE.CanvasTexture {
  const key = `${inner}|${outer}`;
  let t = glowCache.get(key);
  if (!t) {
    t = glowTexture(inner, outer);
    glowCache.set(key, t);
  }
  return t;
}

/** Soft additive sprite (glows are cheap sprite quads, no extra lights). */
export function addGlow(parent: THREE.Object3D, x: number, y: number, z: number, size: number, inner = 'rgba(255,224,160,1)', outer = 'rgba(255,160,60,0)', opacity = 0.7): THREE.Sprite {
  const mat = new THREE.SpriteMaterial({ map: getGlow(inner, outer), transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const s = new THREE.Sprite(mat);
  s.position.set(x, y, z);
  s.scale.set(size, size, 1);
  parent.add(s);
  return s;
}

export function addBox(parent: THREE.Object3D, mat: THREE.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number, rx = 0, ry = 0, rz = 0, cast = true, receive = false): THREE.Mesh {
  return addMesh(parent, GEO.box, mat, x, y, z, sx, sy, sz, rx, ry, rz, cast, receive);
}

/** A physical signboard: wooden back panel + painted canvas face. */
export function addSignBoard(parent: THREE.Object3D, tex: THREE.Texture, x: number, y: number, z: number, w: number, h: number, back = '#57392a', ry = 0): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  parent.add(g);
  addBox(g, lam(back), 0, 0, -0.055, w + 0.16, h + 0.16, 0.1, 0, 0, 0, true);
  const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  const p = new THREE.Mesh(GEO.plane, mat);
  p.scale.set(w, h, 1);
  p.position.z = 0.004;
  g.add(p);
  return g;
}

export function poster(parent: THREE.Object3D, index: number, x: number, y: number, z: number, w: number, h: number, ry = 0) {
  const mat = new THREE.MeshBasicMaterial({ map: posterTexture(index), toneMapped: false });
  const p = new THREE.Mesh(GEO.plane, mat);
  p.scale.set(w, h, 1);
  p.position.set(x, y, z);
  p.rotation.y = ry;
  parent.add(p);
  return p;
}

/** Add a tree to the scene and register it for wind animation. */
export function addTreeAt(scene: THREE.Scene, env: Env, kind: 'neem' | 'gulmohar' | 'banyan' | 'ashoka' | 'fruit', x: number, z: number, scale = 1): TreeRig {
  const rig = createTree(kind, scale);
  rig.group.position.set(x, 0, z);
  rig.group.rotation.y = x * 0.31 + z * 0.17;
  scene.add(rig.group);
  env.trees.push(rig);
  return rig;
}

export function clothOnLine(parent: THREE.Object3D, env: Env, color: string, x: number, y: number, z: number, w = 0.45, h = 0.8, phase = 0): THREE.Group {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, z);
  parent.add(pivot);
  const mat = new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide, flatShading: true });
  const p = new THREE.Mesh(GEO.plane, mat);
  p.scale.set(w, h, 1);
  p.position.y = -h / 2;
  p.castShadow = false;
  pivot.add(p);
  env.cloths.push({ pivot, phase });
  return pivot;
}
