import { createTownPlan, townSeedFromURL } from './townPlan';
export { createTownPlan, nextTownURL } from './townPlan';
export const TOWN_SEED = townSeedFromURL(typeof window === 'undefined' ? null : window.location.href);
export const TOWN = createTownPlan(TOWN_SEED);
/**
 * SHANTI NAGAR — the single source of truth for the game world.
 * Coordinates are metres: x = east, z = south, y = up.
 * Everything else (rendering, collisions, navigation, the customer agent) reads from here.
 */

export type Vec2 = { x: number; z: number };
export type RoadKind = 'main' | 'lane';
export interface Road {
  id: string;
  name: string;
  shortName: string;
  nodeIds: string[];
  points: Vec2[];
  width: number;
  kind: RoadKind;
}

export const dist = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
export const dist2 = (ax: number, az: number, bx: number, bz: number) => Math.hypot(ax - bx, az - bz);
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const headingTo = (from: Vec2, to: Vec2) => Math.atan2(to.x - from.x, to.z - from.z);
export const wrapAngle = (a: number) => {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
};

/* ------------------------------------------------------------------ */
/* NODES                                                               */
/* ------------------------------------------------------------------ */

const N: Record<string, Vec2> = {
  hub_yard: { x: -66, z: -26 },
  hub_1: { x: -64, z: -14 },
  j_hub: { x: -60, z: -2 },
  j_bazaar_west_end: { x: -94, z: -2 },
  bw_1: { x: -74, z: -2 },
  j_gulmohar: { x: -44, z: -2 },
  r_w: { x: -28, z: 0 },
  r_nw: { x: -23, z: -15 },
  r_n: { x: -4, z: -22 },
  r_ne: { x: 15, z: -21 },
  r_e: { x: 28, z: 0 },
  r_se: { x: 21, z: 15 },
  r_s: { x: 2, z: 21 },
  r_sw: { x: -17, z: 16 },
  b_e1: { x: 46, z: -1 },
  j_east_chowk: { x: 70, z: -5 },
  j_east_end: { x: 88, z: -6 },
  g_1: { x: -42.5, z: -13 },
  g_2: { x: -34, z: -23 },
  n_1: { x: -9, z: -36 },
  j_north_2: { x: -7, z: -52 },
  n_3: { x: -4, z: -64 },
  j_temple_end: { x: -4, z: -72 },
  sc_1: { x: 28, z: -33 },
  sc_2: { x: 40, z: -43 },
  j_school_gate: { x: 48, z: -46 },
  en_1: { x: 74, z: -21 },
  en_2: { x: 68, z: -35 },
  sc_3: { x: 54, z: -45 },
  s_laxmi: { x: 4.1, z: 29 },
  s_0: { x: 6, z: 34 },
  j_south_1: { x: 8, z: 38 },
  s_2: { x: 0, z: 53 },
  s_3: { x: -6, z: 66 },
  s_end: { x: -8, z: 76 },
  mkt_1: { x: 20, z: 41 },
  m_0: { x: 34, z: 41 },
  m_1: { x: 46, z: 31 },
  m_u: { x: 49.5, z: 5.5 },
  j_mochi: { x: 52, z: 11 },
  j_se2: { x: 58, z: 22 },
  se_1: { x: 38, z: 25 },
  se_2: { x: 50, z: 26 },
  se_3: { x: 66, z: 14 },
  j_east_south: { x: 73, z: 7 },
  sw_1: { x: -34, z: 26 },
  sw_2: { x: -50, z: 22 },
  sw_3: { x: -66, z: 14 },
  j_west_bazaar: { x: -76, z: 10 },
  j_west_conn: { x: -85, z: 4 },
  lax_1: { x: 18, z: 26 },
  lax_2: { x: 22, z: 32 },
  l_end: { x: 21, z: 38 },
  wed_1: { x: -22, z: -56 },
  j_wedding_end: { x: -38, z: -61 },
};

Object.assign(N, TOWN.nodes);
export const NODES: Record<string, Vec2> = N;

/* ------------------------------------------------------------------ */
/* ROADS / GRAPH                                                       */
/* ------------------------------------------------------------------ */

interface RoadSeed {
  id: string;
  name: string;
  shortName: string;
  nodes: string[];
  width: number;
  kind: RoadKind;
}

const RING_NAMES = ['Shanti Chowk Ring'];

const ROAD_SEEDS: RoadSeed[] = [
  { id: 'bazaar_west', name: 'Bazaar Road (West)', shortName: 'Bazaar Road', nodes: ['j_bazaar_west_end', 'bw_1', 'j_hub', 'j_gulmohar', 'r_w'], width: 7.2, kind: 'main' },
  { id: 'bazaar_east', name: 'Bazaar Road (East)', shortName: 'Bazaar Road', nodes: ['r_e', 'b_e1', 'j_east_chowk', 'j_east_end'], width: 7.2, kind: 'main' },
  ...Array.from({ length: 8 }, (_, i): RoadSeed => {
    const nodeIds = [['r_w', 'r_nw', 'r_n', 'r_ne', 'r_e', 'r_se', 'r_s', 'r_sw', 'r_w'][i], ['r_w', 'r_nw', 'r_n', 'r_ne', 'r_e', 'r_se', 'r_s', 'r_sw', 'r_w'][i + 1]];
    return { id: `ring_seg_${i}`, name: RING_NAMES[0], shortName: 'Shanti Chowk Ring', nodes: nodeIds, width: 6.2, kind: 'main' };
  }),
  { id: 'hub_access', name: 'DAAK Hub Lane', shortName: 'Hub Lane', nodes: ['hub_yard', 'hub_1', 'j_hub'], width: 5.6, kind: 'main' },
  { id: 'gulmohar_lane', name: 'Gulmohar Gali', shortName: 'Gulmohar Gali', nodes: ['j_gulmohar', 'g_1', 'g_2', 'r_nw'], width: 4.8, kind: 'lane' },
  { id: 'north_road', name: 'Mandir Road', shortName: 'Mandir Road', nodes: ['r_n', 'n_1', 'j_north_2', 'n_3', 'j_temple_end'], width: 5.4, kind: 'lane' },
  { id: 'school_road', name: 'School Road', shortName: 'School Road', nodes: ['r_ne', 'sc_1', 'sc_2', 'j_school_gate'], width: 5.0, kind: 'lane' },
  { id: 'east_north_lane', name: 'School–Chowk Lane', shortName: 'School–Chowk Lane', nodes: ['j_east_chowk', 'en_1', 'en_2', 'sc_3', 'j_school_gate'], width: 4.8, kind: 'lane' },
  { id: 'south_road', name: 'South Road', shortName: 'South Road', nodes: ['r_s', 's_laxmi', 's_0', 'j_south_1', 's_2', 's_3', 's_end'], width: 5.4, kind: 'lane' },
  { id: 'sw_lane', name: 'Gol Kucha', shortName: 'Gol Kucha', nodes: ['r_sw', 'sw_1', 'sw_2', 'sw_3', 'j_west_bazaar', 'j_west_conn', 'j_bazaar_west_end'], width: 4.8, kind: 'lane' },
  { id: 'market_lane', name: 'Sabzi Mandi Gali', shortName: 'Sabzi Mandi Gali', nodes: ['j_south_1', 'mkt_1', 'm_0', 'm_1', 'j_se2'], width: 4.8, kind: 'lane' },
  { id: 'mochi_lane', name: 'Mochi Lane', shortName: 'Mochi Lane', nodes: ['b_e1', 'm_u', 'j_mochi', 'j_se2'], width: 4.8, kind: 'lane' },
  { id: 'se_lane', name: 'Rangoli Road', shortName: 'Rangoli Road', nodes: ['r_se', 'se_1', 'se_2', 'j_se2', 'se_3', 'j_east_south', 'j_east_chowk'], width: 5.0, kind: 'lane' },
  { id: 'laxmi_lane', name: 'Laxmi Kucha', shortName: 'Laxmi Kucha', nodes: ['s_laxmi', 'lax_1', 'lax_2', 'l_end'], width: 4.4, kind: 'lane' },
  { id: 'wedding_lane', name: 'Baraat Lane', shortName: 'Baraat Lane', nodes: ['j_north_2', 'wed_1', 'j_wedding_end'], width: 4.8, kind: 'lane' },
];

ROAD_SEEDS.push(...TOWN.roads);

export const ROADS: Road[] = ROAD_SEEDS.map((r) => ({
  id: r.id,
  name: r.name,
  shortName: r.shortName,
  nodeIds: r.nodes,
  points: r.nodes.map((n) => N[n]),
  width: r.width,
  kind: r.kind,
}));

export const ROAD_BY_ID: Record<string, Road> = Object.fromEntries(ROADS.map((r) => [r.id, r]));

export interface RoadFeature {
  type: 'breaker' | 'pothole';
  roadId: string;
  x: number;
  z: number;
  r: number;
}

export const ROAD_FEATURES: RoadFeature[] = [
  { type: 'breaker', roadId: 'bazaar_west', x: -80, z: -2, r: 3.2 },
  { type: 'breaker', roadId: 'bazaar_east', x: 56, z: -2.7, r: 3.2 },
  { type: 'breaker', roadId: 'south_road', x: 7, z: 36, r: 2.7 },
  { type: 'pothole', roadId: 'ring_seg_5', x: 8.3, z: 19.1, r: 1.25 },
  { type: 'pothole', roadId: 'south_road', x: 3.7, z: 46, r: 1.1 },
  { type: 'pothole', roadId: 'market_lane', x: 29, z: 41.2, r: 1.0 },
  { type: 'pothole', roadId: 'gulmohar_lane', x: -38.4, z: -18.2, r: 0.9 },
];

export const BASE_ROAD_IDS = ROADS.filter((r) => r.kind === 'main').map((r) => r.id);

export interface GraphEdge {
  key: string;
  roadId: string;
  roadName: string;
  segIndex: number;
  a: string;
  b: string;
  length: number;
  /** direction along the road's own node order */
  dirA: Vec2;
}

export const EDGES: GraphEdge[] = [];
export const ADJ: Record<string, { to: string; edge: GraphEdge; forward: boolean }[]> = {};

for (const road of ROADS) {
  for (let i = 0; i < road.nodeIds.length - 1; i++) {
    const a = road.nodeIds[i];
    const b = road.nodeIds[i + 1];
    const pa = N[a];
    const pb = N[b];
    const len = dist(pa, pb);
    const edge: GraphEdge = {
      key: `${road.id}:${i}`,
      roadId: road.id,
      roadName: road.name,
      segIndex: i,
      a,
      b,
      length: len,
      dirA: { x: (pb.x - pa.x) / len, z: (pb.z - pa.z) / len },
    };
    EDGES.push(edge);
    (ADJ[a] ||= []).push({ to: b, edge, forward: true });
    (ADJ[b] ||= []).push({ to: a, edge, forward: false });
  }
}

export const EDGE_BY_KEY: Record<string, GraphEdge> = Object.fromEntries(EDGES.map((e) => [e.key, e]));

export interface PathStep {
  edge: GraphEdge;
  from: string;
  to: string;
}

export interface PathResult {
  nodes: string[];
  steps: PathStep[];
  distance: number;
}

/** Dijkstra. `blocked` keys look like "mochi_lane:1". */
export function shortestPath(fromNode: string, toNode: string, blocked?: Set<string>): PathResult | null {
  if (!N[fromNode] || !N[toNode]) return null;
  if (fromNode === toNode) return { nodes: [fromNode], steps: [], distance: 0 };
  const distMap: Record<string, number> = { [fromNode]: 0 };
  const prev: Record<string, { node: string; step: PathStep }> = {};
  const visited = new Set<string>();
  const queue = new Set<string>(Object.keys(N));
  while (queue.size) {
    let current: string | null = null;
    let best = Infinity;
    for (const n of queue) {
      const d = distMap[n] ?? Infinity;
      if (d < best) {
        best = d;
        current = n;
      }
    }
    if (current === null || best === Infinity) break;
    queue.delete(current);
    visited.add(current);
    if (current === toNode) break;
    for (const link of ADJ[current] ?? []) {
      if (blocked?.has(link.edge.key)) continue;
      const nd = best + link.edge.length;
      if (nd < (distMap[link.to] ?? Infinity)) {
        distMap[link.to] = nd;
        prev[link.to] = { node: current, step: { edge: link.edge, from: current, to: link.to } };
      }
    }
  }
  if (!(toNode in distMap)) return null;
  const steps: PathStep[] = [];
  let cur = toNode;
  while (cur !== fromNode) {
    const p = prev[cur];
    if (!p) return null;
    steps.push(p.step);
    cur = p.node;
  }
  steps.reverse();
  const nodes = [fromNode, ...steps.map((s) => s.to)];
  return { nodes, steps, distance: distMap[toNode] };
}

export function blockedSet(keys?: string[]): Set<string> {
  return new Set(keys ?? []);
}

export function edgeLengthByKey(key: string): number {
  return EDGE_BY_KEY[key]?.length ?? 0;
}

/** Nearest graph node to a world point. Optional predicate to restrict candidate nodes. */
export function nearestNode(x: number, z: number, allow?: (id: string) => boolean): { id: string; d: number } {
  let bestId = Object.keys(N)[0];
  let bestD = Infinity;
  for (const id of Object.keys(N)) {
    if (allow && !allow(id)) continue;
    const d = dist2(x, z, N[id].x, N[id].z);
    if (d < bestD) {
      bestD = d;
      bestId = id;
    }
  }
  return { id: bestId, d: bestD };
}

export interface NearestRoadInfo {
  road: Road;
  segIndex: number;
  t: number;
  px: number;
  pz: number;
  d: number;
}

/** Nearest drivable road centreline. Used for collisions, discovery, AI localisation. */
export function nearestRoad(x: number, z: number, roadIds?: string[]): NearestRoadInfo {
  let best: NearestRoadInfo | null = null;
  for (const road of ROADS) {
    if (roadIds && !roadIds.includes(road.id)) continue;
    for (let i = 0; i < road.points.length - 1; i++) {
      const a = road.points[i];
      const b = road.points[i + 1];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const len2 = dx * dx + dz * dz;
      const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / len2, 0, 1);
      const px = a.x + dx * t;
      const pz = a.z + dz * t;
      const d = Math.hypot(x - px, z - pz);
      if (!best || d < best.d) best = { road, segIndex: i, t, px, pz, d };
    }
  }
  return best!;
}

/** Geometry helpers */
export function roadFrame(roadId: string, segIndex: number, t: number) {
  const road = ROAD_BY_ID[roadId];
  const a = road.points[segIndex];
  const b = road.points[segIndex + 1];
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const len = Math.hypot(dx, dz) || 1;
  const tx = dx / len;
  const tz = dz / len;
  return {
    x: a.x + dx * clamp(t, 0, 1),
    z: a.z + dz * clamp(t, 0, 1),
    tx,
    tz,
    // right-hand normal on the map for someone travelling a -> b
    rx: -tz,
    rz: tx,
    width: road.width,
    road,
  };
}

export function pointOnRoad(roadId: string, segIndex: number, t: number): Vec2 {
  const f = roadFrame(roadId, segIndex, t);
  return { x: f.x, z: f.z };
}

/** Left-hand traffic lane offset, relative to the direction of travel along a -> b. */
export function laneOffset(roadId: string, segIndex: number, lane: number): Vec2 {
  const f = roadFrame(roadId, segIndex, lane);
  // driver's left when moving a -> b
  return { x: -f.tz, z: f.tx };
}

/* ------------------------------------------------------------------ */
/* BUILDING PLACEMENTS (transforms used by the renderer)               */
/* ------------------------------------------------------------------ */

export interface Placement {
  id: string;
  x: number;
  z: number;
  yaw: number;
  w: number;
  d: number;
  dirX: number;
  dirZ: number;
  frontX: number;
  frontZ: number;
  /** centre of the facade footpoint: just outside the front wall */
  rightX: number;
  rightZ: number;
}

function finishPlacement(id: string, x: number, z: number, dirX: number, dirZ: number, w: number, d: number): Placement {
  const len = Math.hypot(dirX, dirZ) || 1;
  dirX /= len;
  dirZ /= len;
  return {
    id,
    x,
    z,
    yaw: Math.atan2(dirX, dirZ),
    w,
    d,
    dirX,
    dirZ,
    frontX: x + dirX * (d / 2),
    frontZ: z + dirZ * (d / 2),
    // right-hand side of the facade when looking at it from the road
    rightX: -dirZ,
    rightZ: dirX,
  };
}

function fixRight(p: Placement): Placement {
  return p;
}

/** building whose front faces `dir` (toward the road) */
export function placeAt(id: string, x: number, z: number, dirX: number, dirZ: number, w: number, d: number): Placement {
  return fixRight(finishPlacement(id, x, z, dirX, dirZ, w, d));
}

/** building flanking a road, `side` = +1 is right-hand side of the node order, -1 left. */
export function placeFlank(id: string, roadId: string, segIndex: number, t: number, side: number, w: number, d: number, setback: number): Placement {
  const f = roadFrame(roadId, segIndex, t);
  const offset = f.width / 2 + setback + d / 2;
  const nx = f.rx * side;
  const nz = f.rz * side;
  const x = f.x + nx * offset;
  const z = f.z + nz * offset;
  // facade faces back toward the road
  return finishPlacement(id, x, z, -nx, -nz, w, d);
}

export const PLACEMENTS: Record<string, Placement> = {
  blue_gate_14: placeAt('blue_gate_14', -69.5, -11, 0, 1, 7, 8),
  medical_store: placeFlank('medical_store', 'bazaar_west', 2, 0.4375, -1, 8, 8, 0.9),
  general_store: placeFlank('general_store', 'bazaar_west', 2, 0.25, 1, 7.5, 8, 0.8),
  barber_shop: placeFlank('barber_shop', 'bazaar_west', 1, 0.27, 1, 6, 5.5, 0.8),
  house_iqbal: placeFlank('house_iqbal', 'bazaar_west', 0, 0.55, -1, 6.5, 7, 1.0),
  house_patel: placeFlank('house_patel', 'bazaar_west', 3, 0.5, -1, 6.5, 7, 1.2),
  blue_gate_27: placeFlank('blue_gate_27', 'gulmohar_lane', 1, 0.45, -1, 6.5, 8, 1.1),
  pink_apartments: placeAt('pink_apartments', 14.5, 40, -1, 0, 11, 8),
  house_kuan: placeFlank('house_kuan', 'south_road', 0, 0.4, 1, 6.5, 7, 1.2),
  house_naik: placeFlank('house_naik', 'south_road', 4, 0.4, -1, 6.5, 7.2, 1.2),
  house_dsouza: placeFlank('house_dsouza', 'sw_lane', 1, 0.5, 1, 7, 7.2, 1.2),
  house_chawla: placeFlank('house_chawla', 'north_road', 1, 0.5, 1, 6.5, 7, 1.2),
  house_saxena: placeFlank('house_saxena', 'north_road', 2, 0.5, 1, 6.5, 7, 1.2),
  house_joshi: placeFlank('house_joshi', 'east_north_lane', 1, 0.5, -1, 6.5, 7, 1.1),
  house_rana: placeFlank('house_rana', 'bazaar_east', 0, 0.5, 1, 7, 7, 1.0),
  house_sethi: placeFlank('house_sethi', 'bazaar_east', 2, 0.15, -1, 6.5, 7, 0.9),
  bakery: placeFlank('bakery', 'mochi_lane', 2, 0.45, 1, 8, 7, 0.8),
  hub: placeAt('hub', -82, -29.8, 1, 0, 12, 9),
};

/* ------------------------------------------------------------------ */
/* SPECIAL SITES                                                       */
/* ------------------------------------------------------------------ */

for (const b of TOWN.blocks) PLACEMENTS[b.id] = placeFlank(b.id,'yard_spine',b.seg,b.t,b.side,b.w,b.d,1.8);
export const TOWN_BLOCKS = TOWN.blocks.map(block=>({...block, p:PLACEMENTS[block.id]}));

export const HUB = {
  yard: { x1: -74, x2: -59.6, z1: -36, z2: -24.6 },
  spawn: { x: -72.3, z: -29.2, heading: Math.atan2(6.2, 3.0) },
  pickupPoint: { x: -73.1, z: -29.3 },
  pickupRadius: 4.8,
  counterFront: { x: -77.45, z: -29.5 },
  buildingCenter: { x: -82, z: -29.8 },
};

export const CHAI_STALL = { x: -55.6, z: -31.2, yaw: -Math.PI / 2 };

function beyond(nodeId: string, fromNodeId: string, distance: number): { x: number; z: number; tx: number; tz: number } {
  const p = N[nodeId];
  const from = N[fromNodeId];
  const dx = p.x - from.x;
  const dz = p.z - from.z;
  const len = Math.hypot(dx, dz) || 1;
  const tx = dx / len;
  const tz = dz / len;
  return { x: p.x + tx * distance, z: p.z + tz * distance, tx, tz };
}

const schoolGate = beyond('j_school_gate', 'sc_2', 1.8);
const schoolBody = beyond('j_school_gate', 'sc_2', 14);
const weddingGate = beyond('j_wedding_end', 'wed_1', 1.6);
const weddingBody = beyond('j_wedding_end', 'wed_1', 11);

export const SPECIALS = {
  temple: { x: -4, z: -83, yaw: 0, w: 11, d: 12 },
  waterTower: { x: 0, z: -6 },
  school: {
    x: schoolBody.x,
    z: schoolBody.z,
    yaw: Math.atan2(-schoolBody.tx, -schoolBody.tz),
    w: 17,
    d: 8,
    gateX: schoolGate.x,
    gateZ: schoolGate.z,
    tx: schoolBody.tx,
    tz: schoolBody.tz,
  },
  wedding: {
    x: weddingBody.x,
    z: weddingBody.z,
    yaw: Math.atan2(-weddingBody.tx, -weddingBody.tz),
    gateX: weddingGate.x,
    gateZ: weddingGate.z,
    tx: weddingBody.tx,
    tz: weddingBody.tz,
  },
  // permanent construction site on the south edge of Bazaar Road (East)
  construction: (() => {
    const f = roadFrame('bazaar_east', 2, 0.45);
    return { x: f.x + f.rx * 6.2, z: f.z + f.rz * 6.2, tx: f.tx, tz: f.tz, gateX: f.x + f.rx * 3.5, gateZ: f.z + f.rz * 3.5 };
  })(),
  // mission 3: temporary full-road obstruction in Mochi Lane
  barrier: (() => {
    const road = ROAD_BY_ID.mochi_lane;
    const a = road.points[1];
    const b = road.points[2];
    const mx = (a.x + b.x) / 2;
    const mz = (a.z + b.z) / 2;
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const tx = (b.x - a.x) / len;
    const tz = (b.z - a.z) / len;
    const rx = -tz;
    const rz = tx;
    return {
      x: mx,
      z: mz,
      tx,
      tz,
      rx,
      rz,
      halfWidth: road.width / 2,
      blockedEdge: 'mochi_lane:1',
      // two overlapping circles close the drivable corridor completely
      obstacles: [
        { x: mx + rx * 1.35, z: mz + rz * 1.35, r: 2.25 },
        { x: mx - rx * 1.35, z: mz - rz * 1.35, r: 2.25 },
      ],
    };
  })(),
};

export const PINK_BACK = {
  dirX: 1,
  dirZ: 0,
  gateX: 18.55,
  gateZ: 40,
};

export const IQBAL_WALK = {
  from: { x: -82.6, z: -5.55 },
  mid: { x: -62, z: -5.35 },
  to: { x: -56.0, z: 1.5 },
};

/* ------------------------------------------------------------------ */
/* LANDMARK REGISTRY                                                   */
/* ------------------------------------------------------------------ */

export type LandmarkType = 'hub' | 'shop' | 'house' | 'apartment' | 'market' | 'temple' | 'site' | 'tower' | 'school' | 'venue';

export interface Landmark {
  id: string;
  name: string;
  type: LandmarkType;
  /** short glyph used on the paper map */
  icon: string;
  position: Vec2;
  facing: number;
  nodeId: string;
  roadId: string;
  roadName: string;
  nearbyLandmarkIds: string[];
  knownAtStart: boolean;
  discoveryRadius: number;
  audio?: 'chai' | 'temple' | 'school' | 'wedding' | 'construction' | 'bakery' | 'auto_stand';
  description: string;
}

const pBlue14 = PLACEMENTS.blue_gate_14;
const pBlue27 = PLACEMENTS.blue_gate_27;
const pPink = PLACEMENTS.pink_apartments;
const pMedical = PLACEMENTS.medical_store;
const pGeneral = PLACEMENTS.general_store;
const pBarber = PLACEMENTS.barber_shop;
const pBakery = PLACEMENTS.bakery;

const landmarkSeeds: Omit<Landmark, 'nodeId' | 'roadId' | 'roadName' | 'nearbyLandmarkIds'>[] = [
  {
    id: 'delivery_hub', name: 'DAAK Delivery Hub', type: 'hub', icon: 'D',
    position: { x: HUB.pickupPoint.x, z: HUB.pickupPoint.z }, facing: Math.PI / 2,
    knownAtStart: true, discoveryRadius: 18, description: 'The orange DAAK warehouse, parcel counter, dispatch board and scooter parking.',
  },
  {
    id: 'medical_store', name: 'Gupta Medical Store', type: 'shop', icon: '+',
    position: { x: pMedical.frontX, z: pMedical.frontZ }, facing: pMedical.yaw,
    knownAtStart: false, discoveryRadius: 15, description: 'Green-and-white medical store with an illuminated green cross, medicine shelves and a parked scooter.',
  },
  {
    id: 'chai_corner', name: 'Sharma Chai Corner', type: 'shop', icon: 'C',
    position: { x: CHAI_STALL.x - 1.7, z: CHAI_STALL.z }, facing: -Math.PI / 2,
    knownAtStart: true, discoveryRadius: 12, audio: 'chai', description: 'Roadside tea stall with a steaming kettle, glasses, benches, biscuit jars and a a small crowd of regulars.',
  },
  {
    id: 'general_store', name: 'Rahul General Store', type: 'shop', icon: 'G',
    position: { x: pGeneral.frontX, z: pGeneral.frontZ }, facing: pGeneral.yaw,
    knownAtStart: false, discoveryRadius: 15, description: 'Crowded neighbourhood kirana: snack strips, biscuit packets, rice sacks, plastic crates and a small counter.',
  },
  {
    id: 'pink_apartments', name: 'Pink Apartments (Anand Bhawan)', type: 'apartment', icon: 'P',
    position: { x: pPink.frontX, z: pPink.frontZ }, facing: pPink.yaw,
    knownAtStart: false, discoveryRadius: 17, description: 'Three-storey faded-pink apartments with balconies, clotheslines, three black rooftop tanks and a back gate opening onto Laxmi Kucha.',
  },
  {
    id: 'blue_gate_14', name: 'Blue Gate House · No. 14', type: 'house', icon: 'B',
    position: { x: pBlue14.frontX, z: pBlue14.frontZ }, facing: pBlue14.yaw,
    knownAtStart: false, discoveryRadius: 11, description: 'Cream house with a bright blue metal gate, a small garden and one black rooftop tank. The Sharma family lives here.',
  },
  {
    id: 'blue_gate_27', name: 'Blue Gate House · No. 27', type: 'house', icon: 'B',
    position: { x: pBlue27.frontX, z: pBlue27.frontZ }, facing: pBlue27.yaw,
    knownAtStart: false, discoveryRadius: 11, description: 'Dusty-yellow house inside Gulmohar Gali: bright blue gate, two black rooftop water tanks, a neem tree and a red motorcycle outside.',
  },
  {
    id: 'vegetable_market', name: 'Sabzi Mandi (Vegetable Market)', type: 'market', icon: 'M',
    position: { x: 34, z: 38.15 }, facing: -Math.PI / 2,
    knownAtStart: false, discoveryRadius: 17, audio: 'construction', description: 'Tarp-canopied vegetable carts, stacked produce, handwritten price boards and narrow, noisy passages along Sabzi Mandi Gali.',
  },
  {
    id: 'temple', name: 'Shanti Nagar Mandir', type: 'temple', icon: 'T',
    position: { x: -4, z: -75.7 }, facing: 0,
    knownAtStart: false, discoveryRadius: 20, audio: 'temple', description: 'A small warm-coloured neighbourhood mandir with a tiered shikhara, flags and a bell that drifts down Mandir Road.',
  },
  {
    id: 'construction_site', name: 'Construction Site', type: 'site', icon: 'X',
    position: { x: SPECIALS.construction.gateX, z: SPECIALS.construction.gateZ }, facing: Math.PI,
    knownAtStart: false, discoveryRadius: 17, audio: 'construction', description: 'A half-finished brick building with sand, cement bags, iron rods and orange barriers on Bazaar Road (East).',
  },
  {
    id: 'barber_shop', name: 'Sanjay Hair Cutting Salon', type: 'shop', icon: 'H',
    position: { x: pBarber.frontX, z: pBarber.frontZ }, facing: pBarber.yaw,
    knownAtStart: false, discoveryRadius: 13, audio: 'bakery', description: 'A tiny neighbourhood barber shop with a striped pole, mirror, stool and hand-painted board.',
  },
  {
    id: 'bakery', name: 'Kuldeep Bakery & Confectionery', type: 'shop', icon: 'K',
    position: { x: pBakery.frontX, z: pBakery.frontZ }, facing: pBakery.yaw,
    knownAtStart: false, discoveryRadius: 14, audio: 'bakery', description: 'Warm yellow bakery on Mochi Lane with a glass display, bread shelves, hanging bulbs and flat 27A above.',
  },
  {
    id: 'water_tower', name: 'Shanti Chowk Water Tower', type: 'tower', icon: 'W',
    position: { x: SPECIALS.waterTower.x, z: SPECIALS.waterTower.z }, facing: 0,
    knownAtStart: false, discoveryRadius: 24, description: 'The rusty orange overhead tank on four legs, visible above the rooftops from half the neighbourhood. The lane around it is Shanti Chowk Ring.',
  },
  {
    id: 'school', name: 'Shanti Nagar Public School', type: 'school', icon: 'S',
    position: { x: SPECIALS.school.gateX, z: SPECIALS.school.gateZ }, facing: SPECIALS.school.yaw,
    knownAtStart: false, discoveryRadius: 20, audio: 'school', description: 'Painted boundary wall, big gate, playground, bell and a teal-and-cream school building at the end of School Road.',
  },
  {
    id: 'wedding_venue', name: 'Rosewood Bagh (Wedding Venue)', type: 'venue', icon: 'R',
    position: { x: SPECIALS.wedding.gateX, z: SPECIALS.wedding.gateZ }, facing: SPECIALS.wedding.yaw,
    knownAtStart: false, discoveryRadius: 22, audio: 'wedding', description: 'A wedding tent at the end of Baraat Lane: flower arch, marigold strings, fairy lights, parked cars, and dhol shehnai music drifting over the rooftops.',
  },
];

for (const b of TOWN_BLOCKS) landmarkSeeds.push({
  id:b.id, name:b.name, type:'shop', icon:'✦', position:{x:b.p.frontX,z:b.p.frontZ}, facing:b.p.yaw,
  knownAtStart:false, discoveryRadius:13,
  description:`${b.name}, number ${b.number} on ${TOWN.label}: a ${b.wall} wall, ${b.gate} gate and ${b.tanks} black rooftop tank${b.tanks===1?'':'s'}. Its sign reads “${b.sign}”.`,
});

function nearestLandmarksTo(x: number, z: number, exclude: string[], count: number): string[] {
  return landmarkSeeds
    .filter((l) => !exclude.includes(l.id))
    .map((l) => ({ id: l.id, d: dist2(x, z, l.position.x, l.position.z) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, count)
    .map((e) => e.id);
}

export const LANDMARKS: Record<string, Landmark> = {};
export const LANDMARK_LIST: Landmark[] = landmarkSeeds.map((seed) => {
  const nr = nearestRoad(seed.position.x, seed.position.z);
  const nn = nearestNode(seed.position.x, seed.position.z);
  const lm: Landmark = {
    ...seed,
    nodeId: nn.id,
    roadId: nr.road.id,
    roadName: nr.road.name,
    nearbyLandmarkIds: [],
  };
  lm.nearbyLandmarkIds = nearestLandmarksTo(seed.position.x, seed.position.z, [seed.id], 4);
  LANDMARKS[seed.id] = lm;
  return lm;
});

export function nearestLandmarkIds(x: number, z: number, excludeIds: string[], count: number): string[] {
  return LANDMARK_LIST.filter((l) => !excludeIds.includes(l.id))
    .map((l) => ({ id: l.id, d: dist2(x, z, l.position.x, l.position.z) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, count)
    .map((e) => e.id);
}

/* ------------------------------------------------------------------ */
/* CUSTOMERS                                                           */
/* ------------------------------------------------------------------ */

export type Personality = 'aunty' | 'uncle' | 'student' | 'distracted' | 'expert' | 'newcomer';

export interface CustomerDef {
  id: string;
  name: string;
  shortName: string;
  profile: Personality;
  relation: string;
  /** a small detail the human model uses */
  look: { skin: string; hair: string; top: string; bottom: string; accent: string; build: 'saree' | 'kurta' | 'hoodie' | 'kurti' | 'shirt'; age: 'young' | 'mid' | 'old'; accessory?: string };
}

export const CUSTOMERS: Record<string, CustomerDef> = {
  mrs_verma: {
    id: 'mrs_verma', name: 'Mrs. Verma', shortName: 'Verma Aunty', profile: 'aunty', relation: 'Retired Hindi teacher. Feeds every delivery rider who looks underweight.',
    look: { skin: '#b97852', hair: '#5b514d', top: '#d99a2b', bottom: '#b3435a', accent: '#f1d98f', build: 'saree', age: 'old', accessory: 'bindi' },
  },
  riya: {
    id: 'riya', name: 'Riya', shortName: 'Riya', profile: 'student', relation: 'Bride’s cousin. Attending an online lecture from a wedding shamiana.',
    look: { skin: '#c58d63', hair: '#221a17', top: '#3f8c8a', bottom: '#33415c', accent: '#e5b449', build: 'hoodie', age: 'young', accessory: 'backpack' },
  },
  naina: {
    id: 'naina', name: 'Naina Mehra', shortName: 'Naina', profile: 'distracted', relation: 'Studying for her CA exams above the bakery and currently looking for her spectacles.',
    look: { skin: '#c18a6d', hair: '#2b201c', top: '#a5c6b0', bottom: '#3f4a5c', accent: '#e5a43c', build: 'kurti', age: 'young', accessory: 'glasses' },
  },
  anand_rao: {
    id: 'anand_rao', name: 'Anand Rao', shortName: 'Anand Uncle', profile: 'uncle', relation: 'Retired bank manager. Has lived here thirty years and assumes you have too.',
    look: { skin: '#a76a48', hair: '#c9c4bb', top: '#f0e2c4', bottom: '#d8d2c2', accent: '#3f7e6e', build: 'kurta', age: 'old', accessory: 'topi' },
  },
  iqbal: {
    id: 'iqbal', name: 'Iqbal Bhai', shortName: 'Iqbal Bhai', profile: 'expert', relation: 'Cycle repair man who knows every kuchha and shortcut in Shanti Nagar.',
    look: { skin: '#9d6a4a', hair: '#2a2421', top: '#7a9e8a', bottom: '#3b3a44', accent: '#c4592e', build: 'shirt', age: 'mid', accessory: 'gamcha' },
  },
  neha: {
    id: 'neha', name: 'Neha', shortName: 'Neha', profile: 'newcomer', relation: 'Software tester who moved into Kuan Wali Gali three weeks ago and still learns the lanes by landmarks.',
    look: { skin: '#c89976', hair: '#30231f', top: '#d9a144', bottom: '#3b5868', accent: '#2f5f70', build: 'hoodie', age: 'young', accessory: 'backpack' },
  },
};

/* ------------------------------------------------------------------ */
/* HOUSES AND PLACES (facts the customer is allowed to know)           */
/* ------------------------------------------------------------------ */

export type PlaceKind = 'house' | 'venue' | 'shop';

export interface PlaceFacts {
  key: string;
  kind: PlaceKind;
  label: string;
  houseNo: string;
  gateColor: string;
  exteriorColor: string;
  floorCount: number;
  tankCount: number;
  tankColor: string;
  vehicle: string;
  gateSpot: Vec2;
  homeSpot: Vec2;
  standSpot: Vec2;
  nodeId: string;
  roadId: string;
  roadName: string;
  nearbyLandmarkIds: string[];
  selfLandmarkIds: string[];
  /** Short, human hints the customer can volunteer. */
  clues: string[];
  description: string;
}

function placeFromPlacement(key: string, p: Placement, extra: Partial<PlaceFacts> & { selfLandmarkIds?: string[]; homeInset?: number; standOut?: number }): PlaceFacts {
  const homeOut = extra.homeInset ?? 0.45;
  const standOut = extra.standOut ?? 1.2;
  const gateSpot = { x: p.frontX + p.dirX * 0.06, z: p.frontZ + p.dirZ * 0.06 };
  const homeSpot = { x: p.frontX + p.dirX * homeOut, z: p.frontZ + p.dirZ * homeOut };
  const standSpot = { x: p.frontX + p.dirX * standOut, z: p.frontZ + p.dirZ * standOut };
  const nn = nearestNode(gateSpot.x, gateSpot.z);
  const nr = nearestRoad(gateSpot.x, gateSpot.z);
  const self = extra.selfLandmarkIds ?? [];
  return {
    key,
    kind: extra.kind ?? 'house',
    label: extra.label ?? key,
    houseNo: extra.houseNo ?? '',
    gateColor: extra.gateColor ?? '',
    exteriorColor: extra.exteriorColor ?? '',
    floorCount: extra.floorCount ?? 1,
    tankCount: extra.tankCount ?? 0,
    tankColor: extra.tankColor ?? 'black',
    vehicle: extra.vehicle ?? 'none',
    gateSpot,
    homeSpot,
    standSpot,
    nodeId: nn.id,
    roadId: nr.road.id,
    roadName: nr.road.name,
    nearbyLandmarkIds: nearestLandmarkIds(gateSpot.x, gateSpot.z, self, 3),
    selfLandmarkIds: self,
    clues: extra.clues ?? [],
    description: extra.description ?? '',
  };
}

function placeCustom(key: string, base: Omit<PlaceFacts, 'key' | 'nodeId' | 'roadId' | 'roadName' | 'nearbyLandmarkIds'> & { nearbyLandmarkIds?: string[] }): PlaceFacts {
  const nn = nearestNode(base.gateSpot.x, base.gateSpot.z);
  const nr = nearestRoad(base.gateSpot.x, base.gateSpot.z);
  return {
    ...base,
    key,
    nodeId: nn.id,
    roadId: nr.road.id,
    roadName: nr.road.name,
    nearbyLandmarkIds: nearestLandmarkIds(base.gateSpot.x, base.gateSpot.z, base.selfLandmarkIds, 3),
  };
}

const pinkBackDir = { x: PINK_BACK.dirX, z: PINK_BACK.dirZ };

const blue27 = placeFromPlacement('place_blue_gate_27', pBlue27, {
  label: 'Yellow house in Gulmohar Gali (House 27)',
  houseNo: '27', kind: 'house',
  gateColor: 'bright blue', exteriorColor: 'dusty yellow',
  floorCount: 2, tankCount: 2, tankColor: 'black', vehicle: 'red motorcycle',
  selfLandmarkIds: ['blue_gate_27'],
  clues: ['blue gate', 'yellow house', 'two black tanks', 'red motorcycle', 'neem tree', 'inside Gulmohar Gali', 'behind Gupta Medical'],
  description: 'House 27: a dusty-yellow house inside Gulmohar Gali with a bright blue gate, a neem tree, two black rooftop water tanks and a red motorcycle parked in front. Mr. Verma’s scooter is at the medicine counter.',
});

const blue14 = placeFromPlacement('place_blue_gate_14', pBlue14, {
  label: 'Blue gate house near the medical store (House 14)',
  houseNo: '14', kind: 'house',
  gateColor: 'bright blue', exteriorColor: 'cream',
  floorCount: 1, tankCount: 1, tankColor: 'black', vehicle: 'none',
  selfLandmarkIds: ['blue_gate_14'],
  clues: ['blue gate', 'cream house', 'one black tank only', 'no motorcycle'],
  description: 'House 14: the first blue-gate house on Bazaar Road, near Gupta Medical Store. Cream plaster, one black rooftop tank, a small garden and no motorcycle. The Sharmas live here.',
});

const pinkBack = placeFromPlacement('place_pink_back', pPink, {
  label: 'Pink Apartments (Anand Bhawan), rear gate',
  houseNo: 'Pink Apartments, Gate 2', kind: 'house',
  gateColor: 'plain grey iron, rear gate', exteriorColor: 'faded pink',
  floorCount: 3, tankCount: 3, tankColor: 'black', vehicle: 'none (just scooters and potted plants)',
  selfLandmarkIds: ['pink_apartments'], homeInset: 0.45, standOut: 1.1,
  clues: ['faded pink building', 'back side gate', 'Laxmi Kucha', 'grey gate', 'three tanks on the roof', 'balconies'],
  description: 'Pink Apartments (locally Anand Bhawan): faded-pink, three floors, rows of balconies and clotheslines, three black tanks. The main blue-grey gate faces South Road; the plain grey back gate opens onto Laxmi Kucha.',
});
// The back gate faces Laxmi Kucha, not the main road.
pinkBack.standSpot = { x: PINK_BACK.gateX + pinkBackDir.x * 1.1, z: PINK_BACK.gateZ + pinkBackDir.z * 1.1 };
pinkBack.homeSpot = { x: PINK_BACK.gateX + pinkBackDir.x * 0.45, z: PINK_BACK.gateZ + pinkBackDir.z * 0.45 };
pinkBack.gateSpot = { x: PINK_BACK.gateX, z: PINK_BACK.gateZ };
pinkBack.nodeId = nearestNode(pinkBack.gateSpot.x, pinkBack.gateSpot.z).id;
pinkBack.roadId = nearestRoad(pinkBack.gateSpot.x, pinkBack.gateSpot.z).road.id;
pinkBack.roadName = nearestRoad(pinkBack.gateSpot.x, pinkBack.gateSpot.z).road.name;

const bakeryFlat = placeFromPlacement('place_bakery_flat', pBakery, {
  label: 'Flat 27A, upar Local Bakery',
  houseNo: '27A', kind: 'house',
  gateColor: 'small mint-green gate beside the bakery shutter', exteriorColor: 'cream and mint',
  floorCount: 2, tankCount: 1, tankColor: 'black', vehicle: 'purple scooter',
  selfLandmarkIds: ['bakery'], homeInset: 0.5, standOut: 1.15,
  clues: ['Local Bakery ke bagal', 'mint-green chhota gate', 'Mochi Lane ke neeche wale bigdi', 'bread ki khushboo', 'purple scooter'],
  description: 'Flat 27A: the small mint-green door beside Kuldeep Bakery on the lower, southern part of Mochi Lane. The bakery is on the ground floor; the Mehras live above it. Mochi Lane is dug up higher up, so the market route is the way in.',
});

const iqbalHouse = placeFromPlacement('place_iqbal_house', PLACEMENTS.house_iqbal, {
  label: 'Iqbal Bhai ka ghar, Bazaar Road',
  houseNo: 'House 31-B', kind: 'house',
  gateColor: 'mint green', exteriorColor: 'weathered turquoise',
  floorCount: 2, tankCount: 1, tankColor: 'black', vehicle: 'black cycle',
  selfLandmarkIds: [],
  clues: ['weathered turquoise house', 'mint green gate', 'black cycle', 'Bazaar Road ke west side pe', 'Gupta Medical se pehle', 'Rahul General Store se thoda aage'],
  description: 'Iqbal Bhai’s first-floor rented room: a weathered turquoise house on the north side of Bazaar Road (West), with a mint-green gate and a black cycle leaning outside. Rahul General Store is about 35 metres east.',
});

// Iqbal goes to the general store on the south side. These are the facts once he has left home.
const iqbalShop = placeCustom('place_iqbal_shop', {
  kind: 'shop',
  label: 'Rahul General Store ke saamne, Bazaar Road',
  houseNo: 'Near Rahul General Store',
  gateColor: 'the shop shutter (snack packets hanging in front)',
  exteriorColor: 'cream with an orange shutter',
  floorCount: 1, tankCount: 1, tankColor: 'black',
  vehicle: 'a few parked scooters and one cycle',
  gateSpot: { x: pGeneral.frontX + pGeneral.dirX * 0.1, z: pGeneral.frontZ + pGeneral.dirZ * 0.1 },
  homeSpot: { x: pGeneral.frontX + pGeneral.dirX * 0.5, z: pGeneral.frontZ + pGeneral.dirZ * 0.5 },
  standSpot: { x: pGeneral.frontX + pGeneral.dirX * 1.15, z: pGeneral.frontZ + pGeneral.dirZ * 1.15 },
  selfLandmarkIds: ['general_store'],
  clues: ['Rahul General Store', 'Bazaar Road', 'snack packets ke neeche', 'main store ke counter ke saamne hoon'],
  description: 'Iqbal Bhai is now waiting in front of Rahul General Store on the south side of Bazaar Road (West), under the hanging snack strips. He walked here from his house for milk and expected you to follow the phone call.',
});

const houseKuan = placeFromPlacement('place_house_kuan', PLACEMENTS.house_kuan, {
  label: 'House No. 12, Kuan Wali Gali, South Road',
  houseNo: '12', kind: 'house',
  gateColor: 'maroon', exteriorColor: 'pale pink',
  floorCount: 2, tankCount: 1, tankColor: 'black', vehicle: 'red bicycle',
  selfLandmarkIds: [],
  clues: ['pale pink house', 'maroon gate', 'red bicycle', 'South Road ke west side pe', 'water tower ki taraf se aate hue', 'Shanti Chowk se South Road par'],
  description: 'House No. 12 on the west side of South Road: pale pink walls, a maroon gate, one black rooftop tank and a red bicycle. The water tower behind Shanti Chowk is the easiest landmark at night.',
});

const weddingPlace = placeCustom('place_wedding_gate', {
  kind: 'venue',
  label: 'Rosewood Bagh, Gate 2 (Baraat Lane)',
  houseNo: 'Rosewood Bagh',
  gateColor: 'maroon gate covered by a marigold-and-rose flower arch',
  exteriorColor: 'red, yellow and cream shamiana tents with fairy lights',
  floorCount: 0, tankCount: 0, tankColor: '—',
  vehicle: 'several parked cars and scooters along Baraat Lane',
  gateSpot: { x: SPECIALS.wedding.gateX, z: SPECIALS.wedding.gateZ },
  homeSpot: { x: SPECIALS.wedding.gateX + SPECIALS.wedding.tx * 0.7, z: SPECIALS.wedding.gateZ + SPECIALS.wedding.tz * 0.7 },
  standSpot: { x: SPECIALS.wedding.gateX - SPECIALS.wedding.tx * 0.9, z: SPECIALS.wedding.gateZ - SPECIALS.wedding.tz * 0.9 },
  selfLandmarkIds: ['wedding_venue'],
  clues: ['Rosewood Bagh', 'Gate 2', 'wedding music', 'flower arch', 'at the end of Baraat Lane', 'yellow fairy lights'],
  description: 'Rosewood Bagh: the wedding venue at the end of Baraat Lane. A flower-covered gate, red-and-yellow shamianas, fairy lights, parked cars and an (original) dhol-shehnai loop that carries all the way to Mandir Road.',
});

export const PLACE_FACTS: Record<string, PlaceFacts> = {
  place_blue_gate_14: blue14,
  place_blue_gate_27: blue27,
  place_pink_back: pinkBack,
  place_bakery_flat: bakeryFlat,
  place_iqbal_house: iqbalHouse,
  place_iqbal_shop: iqbalShop,
  place_house_kuan: houseKuan,
  place_wedding_gate: weddingPlace,
};

/* ------------------------------------------------------------------ */
/* MISSIONS                                                            */
/* ------------------------------------------------------------------ */

for (const b of TOWN_BLOCKS) {
  const key='place_'+b.id;
  PLACE_FACTS[key]=placeFromPlacement(key,b.p,{label:b.name,houseNo:b.number,gateColor:b.gate,exteriorColor:b.wall,
    floorCount:b.floors,tankCount:b.tanks,tankColor:'black',vehicle:'none',selfLandmarkIds:[b.id],kind:'shop',
    clues:[b.sign,`${b.gate} gate`,`${b.tanks} black rooftop tank${b.tanks===1?'':'s'}`,`No. ${b.number}`],
    description:LANDMARKS[b.id].description});
}

export interface MissionTemplate {
  id: string;
  orderNo: string;
  title: string;
  customerId: string;
  targetKey: string;
  packageName: string;
  addressLine: string;
  landmarkHint: string;
  instructions: string;
  initialMessage: string;
  /** target time for a full-tip delivery, in seconds */
  parSeconds: number;
  searchCenter: Vec2;
  searchRadius: number;
  condition: 'day' | 'night';
  blockEdges?: string[];
  unlockDeliveries: number;
  rushEligible: boolean;
  dailyEligible: boolean;
  voiceHint?: string;
  rewardBase: number;
  /** customer moves to another place during this mission */
  moving?: boolean;
}

export const MISSIONS: MissionTemplate[] = [
  {
    id: 'two_blue_gates', orderNo: '042', title: 'The Two Blue Gates', customerId: 'mrs_verma', targetKey: 'place_blue_gate_27',
    packageName: 'Mrs. Verma’s pharmacy parcel',
    addressLine: 'House No. 27, Shanti Nagar', landmarkHint: 'Near Gupta Medical Store',
    instructions: '“It’s the house with the blue gate.”',
    initialMessage: 'Look for a blue gate, not far from the pharmacy.',
    parSeconds: 195, searchCenter: { x: LANDMARKS.medical_store.position.x, z: LANDMARKS.medical_store.position.z }, searchRadius: 36,
    condition: 'day', unlockDeliveries: 0, rushEligible: true, dailyEligible: true, voiceHint: 'Near Gupta Medical Store', rewardBase: 32,
  },
  {
    id: 'follow_the_music', orderNo: '043', title: 'Follow the Music', customerId: 'riya', targetKey: 'place_wedding_gate',
    packageName: 'Riya’s power bank and earphones',
    addressLine: 'Rosewood Bagh, Gate 2, Baraat Lane', landmarkHint: 'Follow the wedding music',
    instructions: '“Follow the wedding music. I’ll meet you by the gate.”',
    initialMessage: 'You should hear music when you get close. Call me at Rosewood Bagh.',
    parSeconds: 210, searchCenter: { x: SPECIALS.wedding.gateX, z: SPECIALS.wedding.gateZ }, searchRadius: 34,
    condition: 'day', unlockDeliveries: 0, rushEligible: true, dailyEligible: true, voiceHint: 'At the end of Baraat Lane', rewardBase: 36,
  },
  {
    id: 'closed_road', orderNo: '044', title: 'The Closed Road', customerId: 'naina', targetKey: 'place_bakery_flat',
    packageName: 'A cake tin and dried fruit',
    addressLine: 'Flat 27A, above the bakery on Mochi Lane', landmarkHint: 'The gate beside the bakery',
    instructions: '“There’s roadwork on Mochi Lane. Try the market entrance.”',
    initialMessage: 'Mochi Lane is blocked. Come through the vegetable market; I’m at the gate beside the bakery.',
    parSeconds: 225, searchCenter: { x: PLACEMENTS.bakery.frontX, z: PLACEMENTS.bakery.frontZ }, searchRadius: 31,
    condition: 'day', blockEdges: [SPECIALS.barrier.blockedEdge], unlockDeliveries: 0, rushEligible: true, dailyEligible: true,
    voiceHint: 'Take the market route to lower Mochi Lane', rewardBase: 38,
  },
  {
    id: 'wrong_side', orderNo: '045', title: 'Wrong Side', customerId: 'anand_rao', targetKey: 'place_pink_back',
    packageName: 'Mr. Rao’s new glasses',
    addressLine: 'Pink Apartments, Gate No. 2', landmarkHint: 'Pink Apartments, South Road',
    instructions: '“I’m on the other side of the building. Gate two.”',
    initialMessage: 'Pink Apartments has two entrances. Please come to the back gate, not the front.',
    parSeconds: 210, searchCenter: { x: pPink.x, z: pPink.z }, searchRadius: 33,
    condition: 'day', unlockDeliveries: 0, rushEligible: true, dailyEligible: true,
    voiceHint: 'Behind the building, on Laxmi Kucha', rewardBase: 36,
  },
  {
    id: 'customer_moving', orderNo: '046', title: 'The Customer Is Moving', customerId: 'iqbal', targetKey: 'place_iqbal_house',
    packageName: 'Iqbal’s prescription delivery',
    addressLine: 'House 31-B, Bazaar Road (West)', landmarkHint: 'Near Rahul General Store',
    instructions: '“I’m about to leave. Call and I’ll tell you where to meet me.”',
    initialMessage: 'One minute, please. I’m stepping out.',
    parSeconds: 220, searchCenter: { x: -69.5, z: -2 }, searchRadius: 37,
    condition: 'day', unlockDeliveries: 2, rushEligible: false, dailyEligible: true,
    voiceHint: 'Bazaar Road (West), turquoise house, mint gate', rewardBase: 38, moving: true,
  },
  {
    id: 'night_shift', orderNo: '047', title: 'Night Shift', customerId: 'neha', targetKey: 'place_house_kuan',
    packageName: 'Neha’s late-night dinner',
    addressLine: 'House No. 12, Kuan Wali Gali, South Road', landmarkHint: 'Approach from the water tower',
    instructions: '“It’s dark here. Look for a maroon gate.”',
    initialMessage: 'Coming from the water tower? It’s the pale pink house with the maroon gate.',
    parSeconds: 240, searchCenter: { x: -4, z: 27 }, searchRadius: 32,
    condition: 'night', unlockDeliveries: 3, rushEligible: true, dailyEligible: true,
    voiceHint: 'West side of South Road, just beyond Shanti Chowk', rewardBase: 46,
  },
];

const townStop=PLACE_FACTS['place_'+TOWN.target.id];
MISSIONS.push({id:'market_delivery',orderNo:'048',title:'The Print Run',customerId:'riya',targetKey:townStop.key,
  packageName:'A fresh set of printing plates',addressLine:TOWN.label,landmarkHint:'One of the two workshops',
  instructions:'There are two workshops on this street. Ask which sign and gate to look for.',
  initialMessage:'I am at the workshop. Both places are open. Which one are you near?',
  parSeconds:205,searchCenter:{...N.yd_steps},searchRadius:42,condition:'day',unlockDeliveries:0,
  rushEligible:true,dailyEligible:true,rewardBase:36});

export const MISSION_BY_ID: Record<string, MissionTemplate> = Object.fromEntries(MISSIONS.map((m) => [m.id, m]));

/* ------------------------------------------------------------------ */
/* DAILY / CHALLENGE SEEDS                                             */
/* ------------------------------------------------------------------ */

export function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function todaySeed(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export interface DailyPlan {
  seed: string;
  dateText: string;
  templateId: string;
  condition: 'day' | 'night';
  packageName: string;
  rushHourTraffic: boolean;
}

const DAILY_PACKAGES = [
  'Two boxes of sweets and a tin of vermilion',
  'A spare house key in an envelope',
  'Replacement parts from the phone repair shop',
  'A box of hot kachoris',
  'A key blank and a pencil case',
  'A freshly tailored kurta',
  'A spare pressure cooker whistle',
  'A small sack of potatoes and onions',
];

const DAILY_POOL = ['two_blue_gates', 'follow_the_music', 'closed_road', 'wrong_side', 'night_shift', 'market_delivery'];

export function dailyPlan(seed: string): DailyPlan {
  const h = hashString(`daak-daily-${seed}`);
  const ids = DAILY_POOL;
  const templateId = ids[h % ids.length];
  const template = MISSION_BY_ID[templateId];
  const traffic = (h >>> 5) % 3 === 0;
  const condition: 'day' | 'night' = template.condition === 'night' || (h >>> 9) % 7 === 0 ? 'night' : 'day';
  const dateText = /^\d{4}-\d{2}-\d{2}$/.test(seed) ? seed : seed.slice(0, 10);
  return {
    seed,
    dateText,
    templateId,
    condition,
    packageName: DAILY_PACKAGES[(h >>> 3) % DAILY_PACKAGES.length],
    rushHourTraffic: traffic,
  };
}

export function dailyPar(seed: string): number {
  return MISSION_BY_ID[dailyPlan(seed).templateId].parSeconds;
}

/* ------------------------------------------------------------------ */
/* AMBIENT PEOPLE (low-poly residents, walkers, vendors)               */
/* ------------------------------------------------------------------ */

export interface AmbientPerson {
  id: string;
  kind: string;
  x: number;
  z: number;
  yaw: number;
  route?: [Vec2, Vec2];
  speed?: number;
  pause?: number;
  phase?: number;
}

const halfPi = Math.PI / 2;

export const AMBIENT_PEOPLE: AmbientPerson[] = [
  // The chai corner outside the hub yard
  { id: 'chaiwala', kind: 'chaiwala', x: -55.25, z: -31.0, yaw: -halfPi },
  { id: 'chai_regular_a', kind: 'uncle', x: -58.75, z: -30.4, yaw: halfPi },
  { id: 'chai_regular_b', kind: 'student', x: -58.5, z: -32.25, yaw: halfPi },
  // Shops
  { id: 'chemist', kind: 'chemist', x: -50.7, z: -6.15, yaw: 0 },
  { id: 'grocer', kind: 'grocer', x: -55.4, z: 3.2, yaw: 0 },
  { id: 'barber', kind: 'barber', x: -69.4, z: 3.75, yaw: 0 },
  // Sabzi Mandi
  { id: 'veg_vendor_1', kind: 'vendor', x: 22.0, z: 37.8, yaw: 0.1 },
  { id: 'veg_vendor_2', kind: 'vendor_green', x: 30.2, z: 37.9, yaw: -0.05 },
  { id: 'veg_vendor_3', kind: 'vendor_red', x: 42.2, z: 38.9, yaw: -2.45 },
  { id: 'veg_shopper_1', kind: 'aunty', x: 27.0, z: 44.5, yaw: Math.PI },
  { id: 'veg_shopper_2', kind: 'uncle', x: 36.4, z: 34.6, yaw: -0.7 },
  // Temple
  { id: 'temple_priest', kind: 'priest', x: -6.6, z: -75.4, yaw: 0 },
  { id: 'temple_visitor', kind: 'aunty_green', x: -1.7, z: -75.6, yaw: 0 },
  // School gate
  { id: 'school_guard', kind: 'guard', x: 49.1, z: -48.9, yaw: 1.25 },
  { id: 'school_kid_1', kind: 'schoolkid', x: 50.6, z: -49.9, yaw: 1.3 },
  { id: 'school_kid_2', kind: 'schoolkid_blue', x: 52.0, z: -50.6, yaw: 1.3 },
  // Wedding venue
  { id: 'wedding_guest_1', kind: 'guest', x: -41.8, z: -61.1, yaw: 1.3 },
  { id: 'wedding_guest_2', kind: 'guest_pink', x: -42.6, z: -63.0, yaw: 1.3 },
  { id: 'wedding_guest_3', kind: 'wedding_uncle', x: -44.2, z: -62.0, yaw: 1.3 },
  // Hub staff
  { id: 'hub_loader', kind: 'hub_staff', x: -75.3, z: -33.1, yaw: 1.8 },
  // Pavement walkers (ping-pong along short safe stretches)
  { id: 'walk_bazaar_aunty', kind: 'aunty_pink', x: -67, z: -6.05, yaw: Math.PI / 2, route: [{ x: -67, z: -6.05 }, { x: -84.5, z: -6.05 }], speed: 1.0, pause: 2.8, phase: 0.15 },
  { id: 'walk_bazaar_student', kind: 'student', x: -50.2, z: -6.05, yaw: -halfPi, route: [{ x: -50.2, z: -6.05 }, { x: -31.0, z: -5.15 }], speed: 1.15, pause: 1.5, phase: 0.05 },
  { id: 'walk_south_uncle', kind: 'uncle_grey', x: 9.6, z: 36.2, yaw: 2.6, route: [{ x: 9.6, z: 36.2 }, { x: 4.4, z: 49.2 }], speed: 0.95, pause: 2.2, phase: 0.4 },
  { id: 'walk_market_north', kind: 'woman_mint', x: 16.5, z: 36.8, yaw: halfPi, route: [{ x: 16.5, z: 36.8 }, { x: 31.0, z: 38.1 }], speed: 1.05, pause: 2.6, phase: 0.3 },
  { id: 'walk_market_south', kind: 'woman_yellow', x: 22.0, z: 44.35, yaw: halfPi, route: [{ x: 22.0, z: 44.35 }, { x: 31.0, z: 44.35 }], speed: 0.95, pause: 3.0, phase: 0.7 },
  { id: 'walk_hub_woman', kind: 'worker_woman', x: -59.15, z: -27.0, yaw: Math.PI, route: [{ x: -59.15, z: -27.0 }, { x: -59.15, z: -35.1 }], speed: 1.0, pause: 2.4, phase: 0.55 },
  { id: 'walk_park_a', kind: 'student_girl', x: -11.0, z: -8.0, yaw: 0.9, route: [{ x: -11.0, z: -8.0 }, { x: 10.5, z: 3.0 }], speed: 1.0, pause: 1.8, phase: 0.2 },
  { id: 'walk_park_b', kind: 'oldman', x: 8.0, z: 9.0, yaw: 0.9, route: [{ x: 6.0, z: 9.0 }, { x: -9.0, z: 11.0 }], speed: 0.7, pause: 3.5, phase: 0.8 },
  { id: 'walk_wedding_lane', kind: 'guest_yellow', x: -17.0, z: -55.0, yaw: 1.2, route: [{ x: -17.5, z: -55.2 }, { x: -33.0, z: -59.6 }], speed: 1.0, pause: 2.0, phase: 0.5 },
];

/** Vehicle that loops around the ring; route is one full circle of ring_seg_* edges. */
/* ------------------------------------------------------------------ */
/* MISC CONSTANTS                                                      */
/* ------------------------------------------------------------------ */

for (const [i,b] of TOWN_BLOCKS.entries()) {
  const t=TOWN.phase, p=b.p;
  AMBIENT_PEOPLE.push({id:'yard_neighbor_'+i,kind:i===0?(t>0.5?'student':'uncle_grey'):(t>0.5?'woman_mint':'student_girl'),
    x:p.frontX+p.dirX*0.8+p.rightX*2.3,z:p.frontZ+p.dirZ*0.8+p.rightZ*2.3,yaw:p.yaw});
}
export const DELIVER_RADIUS = 3;
export const DELIVER_SPEED_LIMIT = 0.5;
export const RUSH_SECONDS = 300;
export const SCOOTER_COLORS = [
  { id: 'daak_teal', name: 'DAAK Teal', body: '#1c7f83', panel: '#f1e3c7', accent: '#f27a2b', unlockAt: 0 },
  { id: 'marigold', name: 'Marigold', body: '#d99a24', panel: '#f3e6cc', accent: '#263d3e', unlockAt: 1 },
  { id: 'rosewood', name: 'Rosewood', body: '#b04a55', panel: '#f0dfc9', accent: '#2e4c4c', unlockAt: 2 },
  { id: 'parrot', name: 'Parrot Green', body: '#3f8a63', panel: '#f1e6cb', accent: '#e64f2f', unlockAt: 3 },
  { id: 'midnight', name: 'Midnight', body: '#263d5a', panel: '#e6d6b7', accent: '#f1a33b', unlockAt: 5 },
  { id: 'mogra', name: 'Mogra Chrome', body: '#b9b1a0', panel: '#f5ebd8', accent: '#c2572f', unlockAt: 8 },
];

export const LOCAL_STORAGE_KEY = 'bhaiya-kahan-ho-v1';
export const ACHIEVEMENT_FEED_LINES = [
  'Is mohalle mein pehli baar? Welcome, ghunghroo nahi pehnao.',
  'Shanti Nagar ki galliyan aapki ho gayi hain.',
  'Log ab aapko pehchaanne lage hain.',
  'Bazaar ke saare kandhe aapke hain.',
];

/** A shorter, human-readable hint for an address, used by the agent. */
export function placeHints(p: PlaceFacts): string[] {
  return p.clues.length ? p.clues : [p.gateColor, p.exteriorColor, p.vehicle].filter(Boolean);
}

/** Builds the neighbourhood fact sheet sent to the remote model. No rider coordinates are included. */
export function worldFactSheetForAgent() {
  return {
    locality: 'Shanti Nagar',
    roads: ROADS.map((r) => ({ id: r.id, name: r.name, widthMeters: r.width, nodes: r.nodeIds })),
    junctions: Object.fromEntries(Object.entries(NODES).map(([id, p]) => [id, { x: p.x, z: p.z }])),
    landmarks: LANDMARK_LIST.map((l) => ({
      id: l.id, name: l.name, type: l.type, position: { x: Math.round(l.position.x), z: Math.round(l.position.z) },
      roadId: l.roadId, nodeId: l.nodeId, nearby: l.nearbyLandmarkIds, visualDescription: l.description,
    })),
    blockedEdges: [SPECIALS.barrier.blockedEdge],
  };
}
