import * as THREE from 'three';
import type { MapId } from '../types';
import { buildSakuraBlossom, registerPresetFurnitureTemplate } from './furniture';
import type { ProceduralTextures } from './textures';

export interface PortalPoint {
  id: string;
  pos: THREE.Vector3;
  targetMap: MapId;
  targetSpawn: { x: number; z: number };
  label: string;
  actionLabel: string;
  shortTitle: string;
}

interface RoomRect {
  name: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

interface BoxAABB {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  presetId?: string;
}

let activeHiddenPresetIds = new Set<string>();

export function setHiddenPresetIds(ids: string[]): void {
  activeHiddenPresetIds = new Set(ids);
}

export interface ManorInteriorHandles {
  indoor1fGroup: THREE.Group;
  indoor2fGroup: THREE.Group;
  indoorB1Group: THREE.Group;
  portals1f: PortalPoint[];
  portals2f: PortalPoint[];
  portalsB1: PortalPoint[];
  interactables1f: THREE.Object3D[];
  interactables2f: THREE.Object3D[];
  interactablesB1: THREE.Object3D[];
  workbenchPos1f: THREE.Vector3;
  lights1f: THREE.PointLight[];
  lights2f: THREE.PointLight[];
  lightsB1: THREE.PointLight[];
  flickerLights: THREE.PointLight[];
  orreryRings: THREE.Object3D[];
  portalRings: THREE.Mesh[];
  interiorWindowMaterials: THREE.MeshStandardMaterial[];
  lampHaloMaterials: THREE.MeshBasicMaterial[];
  presetObjects: Map<string, THREE.Object3D>;
  presetObjectsByMap: Record<MapId, THREE.Object3D[]>;
}

// ============================================================================
// EXACT WALKABLE ROOMS, DOORWAY BRIDGES & OBSTACLES PER FLOOR
// ============================================================================

const ROOMS_1F: RoomRect[] = [
  { name: '迎賓大廳', minX: -4.7, maxX: 4.7, minZ: -5.0, maxZ: 8.3 },
  { name: '宴會餐廳', minX: 5.8, maxX: 12.9, minZ: -8.3, maxZ: 8.3 },
  { name: '休憩室', minX: -12.9, maxX: -5.8, minZ: -0.2, maxZ: 8.3 },
  { name: '典藏書房', minX: -12.9, maxX: -5.8, minZ: -8.3, maxZ: -1.3 },
];

const BRIDGES_1F: BoxAABB[] = [
  // Grand Hall <-> Dining Hall archway (x = 5.25)
  { minX: 4.2, maxX: 6.3, minZ: -1.2, maxZ: 2.2 },
  // Grand Hall <-> Parlor/Lounge archway (x = -5.25)
  { minX: -6.3, maxX: -4.2, minZ: 1.8, maxZ: 5.2 },
  // Parlor/Lounge <-> Study archway (z = -0.75)
  { minX: -11.0, maxX: -7.6, minZ: -1.8, maxZ: 0.3 },
];

const OBSTACLES_1F: BoxAABB[] = [
  // Banquet table + chairs centerpiece in north Dining Hall
  { minX: 7.7, maxX: 11.3, minZ: -5.7, maxZ: -1.5, presetId: 'preset_1f_banquet' },
  // Buffet credenza against north Dining wall
  { minX: 7.5, maxX: 11.5, minZ: -8.7, maxZ: -7.3, presetId: 'preset_1f_buffet' },
  // Study desk (north-east of Study)
  { minX: -8.7, maxX: -5.9, minZ: -8.5, maxZ: -6.1, presetId: 'preset_1f_study_desk' },
  // Secret stairwell rim (NW Study)
  { minX: -12.8, maxX: -10.0, minZ: -8.5, maxZ: -6.2 },
  // Parlor fireplace & hearth (West wall)
  { minX: -13.3, maxX: -11.4, minZ: 1.4, maxZ: 5.8 },
  // Indoor workbench (south-east corner of Grand Hall)
  { minX: 2.7, maxX: 4.7, minZ: 5.7, maxZ: 7.6 },
  // Dining Hall south-west open kitchen range & sink counter
  { minX: 5.6, maxX: 7.25, minZ: 3.65, maxZ: 7.65 },
  // Dining Hall marble kitchen prep island & barstools
  { minX: 8.85, maxX: 11.55, minZ: 4.65, maxZ: 6.75 },
  // Parlor vintage vinyl record player console (West wall north of fireplace)
  { minX: -13.3, maxX: -11.7, minZ: -0.25, maxZ: 1.55, presetId: 'preset_1f_vinyl_console' },
  // Parlor North 2-seater loveseat (facing South toward coffee table)
  { minX: -10.35, maxX: -8.35, minZ: 1.8, maxZ: 2.9, presetId: 'preset_1f_parlor_loveseat' },
  // Parlor South 3-seater main sofa (facing North toward coffee table)
  { minX: -10.65, maxX: -8.05, minZ: 6.7, maxZ: 7.85, presetId: 'preset_1f_parlor_sofa' },
  // Parlor East-South plush reading armchair (facing NW toward coffee table)
  { minX: -7.5, maxX: -6.15, minZ: 5.55, maxZ: 6.9, presetId: 'preset_1f_parlor_chair' },
  // Parlor side table & globe lamp
  { minX: -7.85, maxX: -7.0, minZ: 7.0, maxZ: 7.9, presetId: 'preset_1f_parlor_sidetable' },
  // Parlor far-left corner standing floor lamp (SW window corner)
  { minX: -12.95, maxX: -11.95, minZ: 7.55, maxZ: 8.45, presetId: 'preset_1f_parlor_lamp' },
  // Parlor circular walnut & marble coffee table (center of rug)
  { minX: -9.9, maxX: -8.4, minZ: 4.0, maxZ: 5.5, presetId: 'preset_1f_parlor_coffee' },
];

const ROOMS_2F: RoomRect[] = [
  { name: '二樓長廊', minX: -13.6, maxX: 5.4, minZ: -1.0, maxZ: 3.9 },
  { name: '薔薇客房', minX: -13.6, maxX: -8.0, minZ: -7.6, maxZ: -2.0 },
  { name: '青藤客房', minX: -7.0, maxX: -1.3, minZ: -7.6, maxZ: -2.0 },
  { name: '晴海客房', minX: -0.2, maxX: 5.4, minZ: -7.6, maxZ: -2.0 },
  { name: '莊園主臥室', minX: 6.5, maxX: 13.6, minZ: -7.6, maxZ: 7.6 },
];

const BRIDGES_2F: BoxAABB[] = [
  // Hallway <-> Rose Guest Room
  { minX: -12.0, maxX: -9.6, minZ: -2.5, maxZ: -0.5 },
  // Hallway <-> Botanical Guest Room
  { minX: -5.4, maxX: -3.0, minZ: -2.5, maxZ: -0.5 },
  // Hallway <-> Azure Guest Room
  { minX: 1.4, maxX: 3.8, minZ: -2.5, maxZ: -0.5 },
  // Hallway <-> Master Suite double archway
  { minX: 5.0, maxX: 7.0, minZ: 0.0, maxZ: 2.8 },
];

const OBSTACLES_2F: BoxAABB[] = [
  // Rose Guest Bed & nightstand
  { minX: -12.1, maxX: -9.9, minZ: -7.9, maxZ: -5.1, presetId: 'preset_2f_rose_bed' },
  { minX: -10.1, maxX: -9.3, minZ: -7.6, maxZ: -6.8, presetId: 'preset_2f_rose_ns' },
  // Botanical Guest Bed & nightstand
  { minX: -5.4, maxX: -3.2, minZ: -7.9, maxZ: -5.1, presetId: 'preset_2f_botanical_bed' },
  { minX: -3.4, maxX: -2.6, minZ: -7.6, maxZ: -6.8, presetId: 'preset_2f_botanical_ns' },
  // Azure Guest Bed & nightstand
  { minX: 1.3, maxX: 3.5, minZ: -7.9, maxZ: -5.1, presetId: 'preset_2f_azure_bed' },
  { minX: 3.3, maxX: 4.1, minZ: -7.6, maxZ: -6.8, presetId: 'preset_2f_azure_ns' },
  // Master Royal Canopy Bed & twin nightstands
  { minX: 8.7, maxX: 11.6, minZ: -7.9, maxZ: -4.6, presetId: 'preset_2f_master_bed' },
  { minX: 7.8, maxX: 8.6, minZ: -7.6, maxZ: -6.6, presetId: 'preset_2f_master_ns_l' },
  { minX: 11.7, maxX: 12.6, minZ: -7.6, maxZ: -6.6, presetId: 'preset_2f_master_ns_r' },
  // Master Vanity Table (East wall)
  { minX: 12.0, maxX: 13.9, minZ: -2.0, maxZ: 1.0, presetId: 'preset_2f_master_vanity' },
  // Stairwell railing opening
  { minX: -5.7, maxX: -1.8, minZ: 2.85, maxZ: 4.4 },
  // Master Suite south-west velvet loveseat & standing floor lamp
  { minX: 6.6, maxX: 8.45, minZ: 3.35, maxZ: 6.15, presetId: 'preset_2f_master_sofa' },
  { minX: 7.0, maxX: 7.9, minZ: 6.25, maxZ: 7.2, presetId: 'preset_2f_master_lamp' },
  // Master Suite marble coffee table & ottoman
  { minX: 8.95, maxX: 10.45, minZ: 3.95, maxZ: 5.75, presetId: 'preset_2f_master_table' },
  { minX: 9.2, maxX: 10.2, minZ: 6.05, maxZ: 7.05, presetId: 'preset_2f_master_ottoman' },
];

const ROOMS_B1: RoomRect[] = [
  { name: '神秘地下綜合區', minX: -12.1, maxX: 1.65, minZ: -6.8, maxZ: 6.8 },
  { name: '秘藏星象密室', minX: 2.85, maxX: 12.1, minZ: -6.8, maxZ: 6.8 },
];

const BRIDGES_B1: BoxAABB[] = [
  // Vault <-> Secret Chamber gothic archway (x = 2.25)
  { minX: 1.2, maxX: 3.3, minZ: -1.6, maxZ: 2.0 },
];

const OBSTACLES_B1: BoxAABB[] = [
  // Stone staircase ascending to 1F Study
  { minX: -11.5, maxX: -7.7, minZ: -7.2, maxZ: -4.85 },
  // Wine racks & oak casks along north wall
  { minX: -6.5, maxX: 0.9, minZ: -7.2, maxZ: -5.0, presetId: 'preset_b1_cellar' },
  // Alchemy & curio table along west wall
  { minX: -12.4, maxX: -10.2, minZ: -1.0, maxZ: 4.6, presetId: 'preset_b1_alchemy' },
  // Celestial Starlight Orrery pedestal in Secret Chamber
  { minX: 6.1, maxX: 9.5, minZ: -5.5, maxZ: -2.3 },
];

function filterActiveObstacles(list: BoxAABB[]): BoxAABB[] {
  if (activeHiddenPresetIds.size === 0) return list;
  return list.filter((o) => !o.presetId || !activeHiddenPresetIds.has(o.presetId));
}

function getFloorNav(mapId: MapId): {
  rooms: RoomRect[];
  bridges: BoxAABB[];
  obstacles: BoxAABB[];
} {
  if (mapId === 'indoor_2f') {
    return { rooms: ROOMS_2F, bridges: BRIDGES_2F, obstacles: filterActiveObstacles(OBSTACLES_2F) };
  }
  if (mapId === 'indoor_b1') {
    return { rooms: ROOMS_B1, bridges: BRIDGES_B1, obstacles: filterActiveObstacles(OBSTACLES_B1) };
  }
  return { rooms: ROOMS_1F, bridges: BRIDGES_1F, obstacles: filterActiveObstacles(OBSTACLES_1F) };
}

function insideBox(x: number, z: number, b: BoxAABB): boolean {
  return x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ;
}

export function isIndoorPointWalkable(mapId: MapId, x: number, z: number): boolean {
  const { rooms, bridges, obstacles } = getFloorNav(mapId);
  const inArea =
    rooms.some((r) => insideBox(x, z, r)) || bridges.some((b) => insideBox(x, z, b));
  if (!inArea) return false;
  if (obstacles.some((o) => insideBox(x, z, o))) return false;
  return true;
}

/**
 * Smooth wall-sliding collision resolver for all 3 indoor floors of the Grand Manor.
 */
export function clampIndoorPosition(
  mapId: MapId,
  targetX: number,
  targetZ: number,
  prevX?: number,
  prevZ?: number
): { x: number; z: number } {
  if (isIndoorPointWalkable(mapId, targetX, targetZ)) {
    return { x: targetX, z: targetZ };
  }
  // Smooth wall sliding along X or Z if previous position is known
  if (typeof prevX === 'number' && typeof prevZ === 'number') {
    if (isIndoorPointWalkable(mapId, targetX, prevZ)) {
      return { x: targetX, z: prevZ };
    }
    if (isIndoorPointWalkable(mapId, prevX, targetZ)) {
      return { x: prevX, z: targetZ };
    }
    if (isIndoorPointWalkable(mapId, prevX, prevZ)) {
      return { x: prevX, z: prevZ };
    }
  }

  // Fallback: project to nearest walkable room rectangle & push out of obstacles
  const { rooms, obstacles } = getFloorNav(mapId);
  let bestX = targetX;
  let bestZ = targetZ;
  let bestDistSq = Infinity;
  for (const r of rooms) {
    const cx = THREE.MathUtils.clamp(targetX, r.minX + 0.1, r.maxX - 0.1);
    const cz = THREE.MathUtils.clamp(targetZ, r.minZ + 0.1, r.maxZ - 0.1);
    const d2 = (cx - targetX) ** 2 + (cz - targetZ) ** 2;
    if (d2 < bestDistSq) {
      bestDistSq = d2;
      bestX = cx;
      bestZ = cz;
    }
  }
  for (const o of obstacles) {
    if (insideBox(bestX, bestZ, o)) {
      // Push south of obstacle (generally toward open center)
      bestZ = o.maxZ + 0.25;
    }
  }
  return { x: bestX, z: bestZ };
}

export function getIndoorRoomName(mapId: MapId, x: number, z: number): string {
  const { rooms } = getFloorNav(mapId);
  for (const r of rooms) {
    if (insideBox(x, z, r)) return r.name;
  }
  // Nearest room fallback when standing inside a doorway arch
  let nearest = rooms[0].name;
  let best = Infinity;
  for (const r of rooms) {
    const cx = THREE.MathUtils.clamp(x, r.minX, r.maxX);
    const cz = THREE.MathUtils.clamp(z, r.minZ, r.maxZ);
    const d = (cx - x) ** 2 + (cz - z) ** 2;
    if (d < best) {
      best = d;
      nearest = r.name;
    }
  }
  return nearest;
}

export function getFloorLabel(mapId: MapId): string {
  switch (mapId) {
    case 'outdoor':
      return '戶外庭園';
    case 'indoor':
      return '莊園大宅 1F';
    case 'indoor_2f':
      return '莊園大宅 2F';
    case 'indoor_b1':
      return '莊園大宅 B1';
  }
}

export function getRandomIndoorWanderPoint(mapId: MapId): { x: number; z: number } {
  const { rooms } = getFloorNav(mapId);
  for (let i = 0; i < 12; i++) {
    const room = rooms[Math.floor(Math.random() * rooms.length)];
    const x = room.minX + 0.6 + Math.random() * Math.max(0.5, room.maxX - room.minX - 1.2);
    const z = room.minZ + 0.6 + Math.random() * Math.max(0.5, room.maxZ - room.minZ - 1.2);
    if (isIndoorPointWalkable(mapId, x, z)) return { x, z };
  }
  return mapId === 'indoor_2f'
    ? { x: -3.5, z: 1.0 }
    : mapId === 'indoor_b1'
      ? { x: -4.0, z: 1.5 }
      : { x: 0, z: 2.0 };
}

export function isIndoorBuildCellValid(
  mapId: MapId,
  gx: number,
  gz: number,
  gridStep: number
): boolean {
  const wx = gx * gridStep;
  const wz = gz * gridStep;
  const { rooms, obstacles } = getFloorNav(mapId);
  // Must be squarely inside a room (not blocking doorway bridges!)
  const inRoom = rooms.some(
    (r) => wx >= r.minX + 0.35 && wx <= r.maxX - 0.35 && wz >= r.minZ + 0.35 && wz <= r.maxZ - 0.35
  );
  if (!inRoom) return false;
  if (obstacles.some((o) => wx >= o.minX - 0.35 && wx <= o.maxX + 0.35 && wz >= o.minZ - 0.35 && wz <= o.maxZ + 0.35)) {
    return false;
  }
  // Keep portal landings clear
  if (mapId === 'indoor') {
    if (Math.hypot(wx - 0, wz - 7.7) < 2.0) return false;
    if (Math.hypot(wx - 0, wz - -4.65) < 2.0) return false;
    if (Math.hypot(wx - -11.2, wz - -5.4) < 1.9) return false;
    // Keep doorway mouths clear
    if (Math.hypot(wx - 5.25, wz - 0.5) < 1.7) return false;
    if (Math.hypot(wx - -5.25, wz - 3.5) < 1.7) return false;
    if (Math.hypot(wx - -9.3, wz - -0.75) < 1.7) return false;
  } else if (mapId === 'indoor_2f') {
    if (Math.hypot(wx - -3.75, wz - 2.35) < 2.0) return false;
    if (Math.hypot(wx - 6.0, wz - 1.4) < 1.7) return false;
  } else if (mapId === 'indoor_b1') {
    if (Math.hypot(wx - -9.6, wz - -4.2) < 2.0) return false;
    if (Math.hypot(wx - 2.25, wz - 0.2) < 1.7) return false;
  }
  return true;
}

// ============================================================================
// SHARED ARCHITECTURAL BUILDER HELPERS
// ============================================================================

function enableInteriorShadows(obj: THREE.Object3D) {
  obj.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      const m = c as THREE.Mesh;
      if (m.userData?.noShadowCast) {
        m.castShadow = false;
      } else {
        m.castShadow = true;
      }
      m.receiveShadow = true;
    }
  });
}

function createTurnedColumn(
  height: number,
  radius: number,
  mat: THREE.Material,
  goldMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(radius * 2.8, 0.2, radius * 2.8), mat);
  base.position.y = 0.1;
  const plinthRing = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.25, radius * 1.35, 0.14, 14), goldMat);
  plinthRing.position.y = 0.26;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.9, radius * 1.04, height - 0.56, 16), mat);
  shaft.position.y = 0.32 + (height - 0.56) / 2;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.28, radius * 0.95, 0.16, 14), goldMat);
  neck.position.y = height - 0.22;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(radius * 2.9, 0.14, radius * 2.9), mat);
  cap.position.y = height - 0.07;
  g.add(base, plinthRing, shaft, neck, cap);
  return g;
}

/**
 * Isometric-friendly interior partition wall with a wide ornate archway cutout.
 * Built at low-to-mid cutaway height (1.65m dado walls) with sculpted full-height arch piers (2.75m)
 * so rooms read clearly without blocking camera visibility!
 */
interface ArchLightSpec {
  glowMat: THREE.Material;
  haloMat: THREE.MeshBasicMaterial;
  lightColor: string;
  lightList: THREE.PointLight[];
  scale?: number;
}

function addArchCenterLamp(
  g: THREE.Group,
  x: number,
  headerY: number,
  z: number,
  goldMat: THREE.Material,
  spec: ArchLightSpec
) {
  const mount = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.08, 12), goldMat);
  mount.position.set(x, headerY - 0.04, z);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.16, 8), goldMat);
  stem.position.set(x, headerY - 0.14, z);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.11, 0.07, 12), goldMat);
  cap.position.set(x, headerY - 0.22, z);
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 10), spec.glowMat);
  orb.position.set(x, headerY - 0.31, z);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.108, 0.014, 8, 16), goldMat);
  band.rotation.x = Math.PI / 2;
  band.position.set(x, headerY - 0.31, z);
  const halo = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), spec.haloMat);
  halo.position.set(x, headerY - 0.31, z);
  halo.userData.noShadowCast = true;
  g.add(mount, stem, cap, orb, band, halo);

  const pt = new THREE.PointLight(spec.lightColor, 0.2, 6.2, 1.95);
  pt.position.set(x, headerY - 0.44, z);
  pt.userData.lightScale = spec.scale ?? 0.45;
  g.add(pt);
  spec.lightList.push(pt);
}

function buildArchedPartitionX(
  x: number,
  zStart: number,
  zEnd: number,
  doorZMin: number,
  doorZMax: number,
  mats: {
    wall: THREE.Material;
    wainscot: THREE.Material;
    trim: THREE.Material;
    gold: THREE.Material;
  },
  isFullHeight = false,
  wallHeightOverride?: number,
  archLight?: ArchLightSpec
): THREE.Group {
  const g = new THREE.Group();
  const wallH = wallHeightOverride ?? (isFullHeight ? 3.5 : 1.68);
  const pierH = isFullHeight ? 3.5 : 2.65;
  const thickness = 0.34;

  const addSeg = (a: number, b: number) => {
    const len = b - a;
    if (len < 0.2) return;
    const mid = (a + b) / 2;
    const body = new THREE.Mesh(new THREE.BoxGeometry(thickness, wallH, len), mats.wall);
    body.position.set(x, wallH / 2, mid);
    const dado = new THREE.Mesh(new THREE.BoxGeometry(thickness + 0.06, 0.95, len), mats.wainscot);
    dado.position.set(x, 0.48, mid);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(thickness + 0.12, 0.09, len), mats.trim);
    rail.position.set(x, 0.98, mid);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(thickness + 0.14, 0.12, len), mats.trim);
    cap.position.set(x, wallH + 0.05, mid);
    g.add(body, dado, rail, cap);
  };

  addSeg(zStart, doorZMin);
  addSeg(doorZMax, zEnd);

  // Ornate arch piers flanking the doorway
  for (const pz of [doorZMin, doorZMax]) {
    const pier = createTurnedColumn(pierH, 0.19, mats.trim, mats.gold);
    pier.position.set(x, 0, pz);
    g.add(pier);
  }

  // Sculpted arch beam / header crowning the doorway
  const doorW = doorZMax - doorZMin;
  const doorMid = (doorZMin + doorZMax) / 2;
  const header = new THREE.Mesh(new THREE.BoxGeometry(thickness + 0.18, 0.28, doorW + 0.56), mats.trim);
  header.position.set(x, pierH + 0.12, doorMid);
  const goldFillet = new THREE.Mesh(new THREE.BoxGeometry(thickness + 0.22, 0.06, doorW + 0.48), mats.gold);
  goldFillet.position.set(x, pierH - 0.02, doorMid);
  const keystone = new THREE.Mesh(new THREE.BoxGeometry(thickness + 0.26, 0.38, 0.34), mats.gold);
  keystone.position.set(x, pierH + 0.14, doorMid);
  g.add(header, goldFillet, keystone);

  if (archLight) {
    addArchCenterLamp(g, x, pierH, doorMid, mats.gold, archLight);
  }

  return g;
}

function buildArchedPartitionZ(
  z: number,
  xStart: number,
  xEnd: number,
  doorXMin: number,
  doorXMax: number,
  mats: {
    wall: THREE.Material;
    wainscot: THREE.Material;
    trim: THREE.Material;
    gold: THREE.Material;
  },
  isFullHeight = false,
  wallHeightOverride?: number,
  archLight?: ArchLightSpec
): THREE.Group {
  const g = new THREE.Group();
  const wallH = wallHeightOverride ?? (isFullHeight ? 3.5 : 1.68);
  const pierH = isFullHeight ? 3.5 : 2.65;
  const thickness = 0.34;

  const addSeg = (a: number, b: number) => {
    const len = b - a;
    if (len < 0.2) return;
    const mid = (a + b) / 2;
    const body = new THREE.Mesh(new THREE.BoxGeometry(len, wallH, thickness), mats.wall);
    body.position.set(mid, wallH / 2, z);
    const dado = new THREE.Mesh(new THREE.BoxGeometry(len, 0.95, thickness + 0.06), mats.wainscot);
    dado.position.set(mid, 0.48, z);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.09, thickness + 0.12), mats.trim);
    rail.position.set(mid, 0.98, z);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(len, 0.12, thickness + 0.14), mats.trim);
    cap.position.set(mid, wallH + 0.05, z);
    g.add(body, dado, rail, cap);
  };

  addSeg(xStart, doorXMin);
  addSeg(doorXMax, xEnd);

  for (const px of [doorXMin, doorXMax]) {
    const pier = createTurnedColumn(pierH, 0.19, mats.trim, mats.gold);
    pier.position.set(px, 0, z);
    g.add(pier);
  }

  const doorW = doorXMax - doorXMin;
  const doorMid = (doorXMin + doorXMax) / 2;
  const header = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.56, 0.28, thickness + 0.18), mats.trim);
  header.position.set(doorMid, pierH + 0.12, z);
  const goldFillet = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.48, 0.06, thickness + 0.22), mats.gold);
  goldFillet.position.set(doorMid, pierH - 0.02, z);
  const keystone = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.38, thickness + 0.26), mats.gold);
  keystone.position.set(doorMid, pierH + 0.14, z);
  g.add(header, goldFillet, keystone);

  if (archLight) {
    addArchCenterLamp(g, doorMid, pierH, z, mats.gold, archLight);
  }

  return g;
}

function buildInteriorArchedWindow(
  width: number,
  height: number,
  glassMat: THREE.Material,
  trimMat: THREE.Material,
  curtainMat: THREE.Material,
  goldMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const rectH = height * 0.72;
  const archR = width * 0.5;

  // Frame surround
  const frameBox = new THREE.Mesh(new THREE.BoxGeometry(width + 0.26, rectH + 0.14, 0.18), trimMat);
  frameBox.position.y = rectH / 2;
  const sill = new THREE.Mesh(new THREE.BoxGeometry(width + 0.44, 0.12, 0.3), trimMat);
  sill.position.set(0, -0.04, 0.08);

  const archFrame = new THREE.Mesh(
    new THREE.CylinderGeometry(archR + 0.12, archR + 0.12, 0.18, 18, 1, false, 0, Math.PI),
    trimMat
  );
  archFrame.rotation.z = Math.PI / 2;
  archFrame.rotation.y = Math.PI / 2;
  archFrame.position.y = rectH;

  // Glass pane
  const paneRect = new THREE.Mesh(new THREE.BoxGeometry(width - 0.08, rectH - 0.04, 0.1), glassMat);
  paneRect.position.set(0, rectH / 2, 0.05);
  const paneArch = new THREE.Mesh(
    new THREE.CylinderGeometry(archR - 0.04, archR - 0.04, 0.1, 18, 1, false, 0, Math.PI),
    glassMat
  );
  paneArch.rotation.z = Math.PI / 2;
  paneArch.rotation.y = Math.PI / 2;
  paneArch.position.set(0, rectH, 0.05);

  // Mullions
  const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.06, rectH + archR - 0.05, 0.14), trimMat);
  vBar.position.set(0, (rectH + archR) * 0.5 - 0.02, 0.07);
  const hBar1 = new THREE.Mesh(new THREE.BoxGeometry(width, 0.06, 0.14), trimMat);
  hBar1.position.set(0, rectH * 0.48, 0.07);
  const hBar2 = new THREE.Mesh(new THREE.BoxGeometry(width, 0.07, 0.15), trimMat);
  hBar2.position.set(0, rectH, 0.07);

  // Brass curtain rod + pleated drapes
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, width + 0.96, 10), goldMat);
  rod.rotation.z = Math.PI / 2;
  rod.position.set(0, rectH + archR + 0.16, 0.16);
  for (const s of [-1, 1]) {
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), goldMat);
    finial.position.set(s * (width * 0.5 + 0.5), rectH + archR + 0.16, 0.16);
    const drape = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.24, height + 0.28, 10),
      curtainMat
    );
    drape.scale.set(1.0, 1.0, 0.55);
    drape.position.set(s * (width * 0.5 + 0.22), (height + 0.1) * 0.5, 0.15);
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.026, 8, 14), goldMat);
    tie.rotation.x = Math.PI / 2;
    tie.position.set(s * (width * 0.5 + 0.22), rectH * 0.45, 0.15);
    g.add(finial, drape, tie);
  }

  g.add(frameBox, sill, archFrame, paneRect, paneArch, vBar, hBar1, hBar2, rod);
  return g;
}

function buildFramedPainting(
  w: number,
  h: number,
  canvasHex: string,
  accentHex: string,
  goldMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.18, h + 0.18, 0.1), goldMat);
  const canvas = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, 0.11),
    new THREE.MeshStandardMaterial({ color: canvasHex, roughness: 0.85 })
  );
  canvas.position.z = 0.01;
  const motif = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.55, h * 0.45, 0.12),
    new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.8 })
  );
  motif.position.set(0, -h * 0.06, 0.015);
  const sun = new THREE.Mesh(
    new THREE.CircleGeometry(Math.min(w, h) * 0.16, 14),
    new THREE.MeshStandardMaterial({ color: '#FCE5B4', roughness: 0.6 })
  );
  sun.position.set(w * 0.18, h * 0.2, 0.08);
  g.add(frame, canvas, motif, sun);
  return g;
}

function buildWallSconce(
  goldMat: THREE.Material,
  glowMat: THREE.Material,
  haloMat: THREE.MeshBasicMaterial
): THREE.Group {
  const g = new THREE.Group();
  const backplate = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.06, 12), goldMat);
  backplate.rotation.x = Math.PI / 2;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.24), goldMat);
  arm.position.set(0, -0.02, 0.12);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.06, 0.08, 12), goldMat);
  cup.position.set(0, 0.04, 0.22);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), glowMat);
  bulb.position.set(0, 0.16, 0.22);
  const halo = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10), haloMat);
  halo.position.set(0, 0.16, 0.22);
  halo.userData.noShadowCast = true;
  g.add(backplate, arm, cup, bulb, halo);
  return g;
}

function addLampHalo(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  radius: number,
  haloMat: THREE.MeshBasicMaterial
) {
  const halo = new THREE.Mesh(new THREE.SphereGeometry(radius, 12, 10), haloMat);
  halo.position.set(x, y, z);
  halo.userData.noShadowCast = true;
  parent.add(halo);
}

function buildPortalHitbox(
  portal: PortalPoint,
  interactables: THREE.Object3D[],
  parent: THREE.Group,
  hitboxSize: [number, number, number] = [2.2, 2.2, 2.0]
) {
  const hitbox = new THREE.Mesh(
    new THREE.BoxGeometry(...hitboxSize),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitbox.position.set(portal.pos.x, hitboxSize[1] / 2, portal.pos.z);
  hitbox.userData = {
    interactKind: 'portal',
    targetMap: portal.targetMap,
    targetSpawn: portal.targetSpawn,
  };
  parent.add(hitbox);
  interactables.push(hitbox);
}

// ============================================================================
// HERO FURNITURE / ARCHITECTURE BUILDERS FOR EACH ROOM
// ============================================================================

function buildGrandImperialStaircase(
  marbleMat: THREE.Material,
  mahoganyMat: THREE.Material,
  carpetMat: THREE.Material,
  goldMat: THREE.Material,
  glowMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();

  // Central lower sweeping flight (8 stepped marble risers rising toward -z)
  const stepCount = 8;
  const stepH = 0.22;
  const stepD = 0.34;
  for (let i = 0; i < stepCount; i++) {
    const w = 3.2 - i * 0.06;
    const riser = new THREE.Mesh(
      new THREE.BoxGeometry(w, stepH * (i + 1), stepD),
      marbleMat
    );
    riser.position.set(0, (stepH * (i + 1)) / 2, -i * stepD);
    // Velvet stair runner carpet
    const runner = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.56, 0.03, stepD + 0.02),
      carpetMat
    );
    runner.position.set(0, stepH * (i + 1) + 0.015, -i * stepD);
    // Brass stair rod
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, w * 0.62, 8), goldMat);
    rod.rotation.z = Math.PI / 2;
    rod.position.set(0, stepH * (i + 1) + 0.02, -i * stepD + stepD * 0.45);
    g.add(riser, runner, rod);
  }

  // Grand upper mezzanine landing spanning behind the central flight
  const landY = stepCount * stepH;
  const landing = new THREE.Mesh(new THREE.BoxGeometry(9.6, landY, 1.35), marbleMat);
  landing.position.set(0, landY / 2, -stepCount * stepD - 0.5);
  const landingCarpet = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.035, 0.92), carpetMat);
  landingCarpet.position.set(0, landY + 0.018, -stepCount * stepD - 0.5);
  g.add(landing, landingCarpet);

  // Twin upper-wing side stairs rising left & right along the mezzanine balcony
  for (const s of [-1, 1]) {
    for (let j = 0; j < 4; j++) {
      const sh = landY + (j + 1) * 0.22;
      const wingStep = new THREE.Mesh(new THREE.BoxGeometry(0.45, sh, 1.15), marbleMat);
      wingStep.position.set(s * (2.6 + j * 0.45), sh / 2, -stepCount * stepD - 0.5);
      const wingRug = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.03, 0.7), carpetMat);
      wingRug.position.set(s * (2.6 + j * 0.45), sh + 0.016, -stepCount * stepD - 0.5);
      g.add(wingStep, wingRug);
    }

    // Sweeping side mahogany handrail & turned balusters along lower flight
    const railLen = Math.hypot(stepCount * stepD, stepCount * stepH);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, railLen), mahoganyMat);
    rail.position.set(s * 1.48, landY * 0.5 + 0.72, -stepCount * stepD * 0.5 + 0.1);
    rail.rotation.x = Math.atan2(stepH, stepD);
    g.add(rail);

    for (let i = 0; i < stepCount; i++) {
      const bal = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.72, 8), marbleMat);
      bal.position.set(s * (1.52 - i * 0.03), stepH * (i + 1) + 0.36, -i * stepD);
      g.add(bal);
    }

    // Grand sculpted newel pedestal + glowing crystal globe lamp at foot of stairs!
    const newel = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.05, 0.46), marbleMat);
    newel.position.set(s * 1.66, 0.525, 0.25);
    const newelCap = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.12, 0.56), goldMat);
    newelCap.position.set(s * 1.66, 1.08, 0.25);
    const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.09, 0.38, 10), goldMat);
    lampStem.position.set(s * 1.66, 1.32, 0.25);
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), glowMat);
    globe.position.set(s * 1.66, 1.62, 0.25);
    g.add(newel, newelCap, lampStem, globe);

    // Mezzanine balcony balustrade
    const balTop = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.1, 0.14), mahoganyMat);
    balTop.position.set(s * 2.9, landY + 0.75, -stepCount * stepD + 0.12);
    g.add(balTop);
    for (let b = 0; b < 7; b++) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.72, 8), marbleMat);
      post.position.set(s * (1.75 + b * 0.38), landY + 0.36, -stepCount * stepD + 0.12);
      g.add(post);
    }
  }

  return g;
}

function buildBanquetTableSet(
  mahoganyMat: THREE.Material,
  creamLinenMat: THREE.Material,
  velvetRoseMat: THREE.Material,
  goldMat: THREE.Material,
  glowMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();

  // Long sculpted mahogany table
  const top = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.14, 3.4), mahoganyMat);
  top.position.y = 0.86;
  const apron = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.16, 3.12), mahoganyMat);
  apron.position.y = 0.72;
  const runner = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.025, 3.48), creamLinenMat);
  runner.position.y = 0.94;
  const runnerTrim = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.02, 3.44), goldMat);
  runnerTrim.position.y = 0.935;
  g.add(top, apron, runner, runnerTrim);

  // 4 Turned legs
  for (const [lx, lz] of [
    [-0.84, -1.4],
    [0.84, -1.4],
    [-0.84, 1.4],
    [0.84, 1.4],
  ]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.78, 12), mahoganyMat);
    leg.position.set(lx, 0.39, lz);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.05, 0.1, 12), goldMat);
    foot.position.set(lx, 0.05, lz);
    g.add(leg, foot);
  }

  // Porcelain plates & golden goblets + central sakura floral vase + twin candelabra
  const plateMat = new THREE.MeshStandardMaterial({ color: '#FFFDF8', roughness: 0.25 });
  for (const lz of [-1.05, 0, 1.05]) {
    for (const s of [-1, 1]) {
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.03, 14), plateMat);
      plate.position.set(s * 0.68, 0.945, lz);
      const goblet = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.03, 0.16, 10), goldMat);
      goblet.position.set(s * 0.52, 1.01, lz + 0.18);
      g.add(plate, goblet);

      // Carved Velvet Dining Chair
      const chair = new THREE.Group();
      chair.position.set(s * 1.24, 0, lz);
      chair.rotation.y = s === -1 ? Math.PI / 2 : -Math.PI / 2;
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.1, 0.5), velvetRoseMat);
      seat.position.y = 0.48;
      const seatFrame = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 0.54), mahoganyMat);
      seatFrame.position.y = 0.44;
      const backFrame = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.62, 0.08), mahoganyMat);
      backFrame.position.set(0, 0.8, -0.22);
      const backPad = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.09, 14), velvetRoseMat);
      backPad.rotation.x = Math.PI / 2;
      backPad.position.set(0, 0.82, -0.21);
      for (const [cx, cz] of [
        [-0.22, -0.2],
        [0.22, -0.2],
        [-0.22, 0.2],
        [0.22, 0.2],
      ]) {
        const cLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.025, 0.44, 8), mahoganyMat);
        cLeg.position.set(cx, 0.22, cz);
        chair.add(cLeg);
      }
      chair.add(seat, seatFrame, backFrame, backPad);
      g.add(chair);
    }
  }

  // Centerpiece golden urn with sakura blossoms + twin 3-branch candelabra
  const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.11, 0.34, 14), goldMat);
  vase.position.set(0, 1.12, 0);
  g.add(vase);
  for (let i = 0; i < 4; i++) {
    const bl = buildSakuraBlossom('#F5A7BC', '#F5D57C', 0.65);
    const ang = (i / 4) * Math.PI * 2;
    bl.position.set(Math.cos(ang) * 0.14, 1.32 + (i % 2) * 0.06, Math.sin(ang) * 0.14);
    g.add(bl);
  }
  for (const cz of [-0.72, 0.72]) {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.07, 0.32, 10), goldMat);
    stem.position.set(0, 1.1, cz);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), glowMat);
    flame.position.set(0, 1.32, cz);
    g.add(stem, flame);
  }

  return g;
}

function buildLibraryBookcaseWall(
  width: number,
  height: number,
  mahoganyMat: THREE.Material,
  goldMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const back = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.48), mahoganyMat);
  back.position.set(0, height / 2, 0);
  const crown = new THREE.Mesh(new THREE.BoxGeometry(width + 0.16, 0.18, 0.62), mahoganyMat);
  crown.position.set(0, height + 0.08, 0.04);
  const base = new THREE.Mesh(new THREE.BoxGeometry(width + 0.1, 0.26, 0.56), mahoganyMat);
  base.position.set(0, 0.13, 0.03);
  g.add(back, crown, base);

  // Brass library ladder rail
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, width - 0.2, 8), goldMat);
  rail.rotation.z = Math.PI / 2;
  rail.position.set(0, height - 0.38, 0.32);
  g.add(rail);

  const bookColors = ['#8F3B4A', '#3B5E53', '#3D4F78', '#B87A42', '#6C4B7A', '#C98A95', '#5A6D4C'];
  const bookMats = bookColors.map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.76 })
  );
  const shelfLevels = [0.68, 1.26, 1.84, 2.42];
  shelfLevels.forEach((sy, sIdx) => {
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(width - 0.12, 0.07, 0.44), mahoganyMat);
    shelf.position.set(0, sy, 0.08);
    g.add(shelf);
    // Row of leather-bound books
    let cursor = -width / 2 + 0.24;
    let bIdx = sIdx * 7;
    while (cursor < width / 2 - 0.26) {
      const bw = 0.1 + ((bIdx * 13) % 5) * 0.018;
      const bh = 0.34 + ((bIdx * 17) % 4) * 0.035;
      const book = new THREE.Mesh(
        new THREE.BoxGeometry(bw, bh, 0.28),
        bookMats[bIdx % bookMats.length]
      );
      book.position.set(cursor + bw / 2, sy + 0.04 + bh / 2, 0.12);
      g.add(book);
      cursor += bw + 0.025;
      bIdx++;
    }
  });

  return g;
}

function buildGuestOrMasterBed(
  kind: 'rose' | 'botanical' | 'azure' | 'master',
  woodMat: THREE.Material,
  goldMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const isMaster = kind === 'master';
  const w = isMaster ? 2.85 : 1.75;
  const d = isMaster ? 2.5 : 2.25;

  const palette = {
    rose: { quilt: '#E79EB0', sheet: '#FFF7F4', accent: '#C6687E' },
    botanical: { quilt: '#8FAE82', sheet: '#FAF7EF', accent: '#5D7D54' },
    azure: { quilt: '#86B0CC', sheet: '#F7FBFE', accent: '#5882A3' },
    master: { quilt: '#DC859B', sheet: '#FFF9F5', accent: '#B85A74' },
  }[kind];

  const quiltMat = new THREE.MeshStandardMaterial({ color: palette.quilt, roughness: 0.82 });
  const sheetMat = new THREE.MeshStandardMaterial({ color: palette.sheet, roughness: 0.78 });
  const accentMat = new THREE.MeshStandardMaterial({ color: palette.accent, roughness: 0.75 });

  // Bed frame + legs
  const frame = new THREE.Mesh(new THREE.BoxGeometry(w, 0.36, d), woodMat);
  frame.position.y = 0.32;
  const mattress = new THREE.Mesh(new THREE.BoxGeometry(w - 0.14, 0.28, d - 0.14), sheetMat);
  mattress.position.y = 0.56;
  const quilt = new THREE.Mesh(new THREE.BoxGeometry(w - 0.08, 0.24, d * 0.68), quiltMat);
  quilt.position.set(0, 0.6, d * 0.14);
  const foldTrim = new THREE.Mesh(new THREE.BoxGeometry(w - 0.06, 0.08, 0.24), accentMat);
  foldTrim.position.set(0, 0.72, -d * 0.18);

  // Carved headboard
  const hb = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, isMaster ? 1.55 : 1.2, 0.16), woodMat);
  hb.position.set(0, isMaster ? 0.92 : 0.74, -d / 2 + 0.04);
  const hbPad = new THREE.Mesh(new THREE.BoxGeometry(w - 0.28, isMaster ? 1.05 : 0.76, 0.12), accentMat);
  hbPad.position.set(0, isMaster ? 0.95 : 0.76, -d / 2 + 0.11);

  // Pillows
  const pillowCount = isMaster ? 3 : 2;
  for (let i = 0; i < pillowCount; i++) {
    const px = ((i - (pillowCount - 1) / 2) * (w - 0.55)) / Math.max(1, pillowCount - 1);
    const pillow = new THREE.Mesh(
      new THREE.BoxGeometry(isMaster ? 0.68 : 0.56, 0.18, 0.42),
      sheetMat
    );
    pillow.position.set(px, 0.76, -d / 2 + 0.42);
    pillow.rotation.x = 0.18;
    g.add(pillow);
  }

  g.add(frame, mattress, quilt, foldTrim, hb, hbPad);

  // Royal Four-Poster Canopy for Master Suite!
  if (isMaster) {
    const postH = 2.65;
    for (const [px, pz] of [
      [-w / 2 + 0.06, -d / 2 + 0.06],
      [w / 2 - 0.06, -d / 2 + 0.06],
      [-w / 2 + 0.06, d / 2 - 0.06],
      [w / 2 - 0.06, d / 2 - 0.06],
    ]) {
      const post = createTurnedColumn(postH, 0.075, woodMat, goldMat);
      post.position.set(px, 0.1, pz);
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), goldMat);
      finial.position.set(px, postH + 0.16, pz);
      g.add(post, finial);
    }
    // Canopy valance rails + draped silk sheer roof
    const canopyF = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.22, 0.1), accentMat);
    canopyF.position.set(0, postH + 0.04, d / 2 - 0.06);
    const canopyB = canopyF.clone();
    canopyB.position.z = -d / 2 + 0.06;
    const canopyL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, d + 0.08), accentMat);
    canopyL.position.set(-w / 2 + 0.06, postH + 0.04, 0);
    const canopyR = canopyL.clone();
    canopyR.position.x = w / 2 - 0.06;
    const sheer = new THREE.Mesh(
      new THREE.PlaneGeometry(w - 0.1, d - 0.1),
      new THREE.MeshStandardMaterial({
        color: '#FFF4F6',
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        roughness: 0.65,
      })
    );
    sheer.rotation.x = -Math.PI / 2;
    sheer.position.y = postH + 0.06;
    g.add(canopyF, canopyB, canopyL, canopyR, sheer);
  }

  return g;
}

function buildCelestialOrreryAltar(
  marbleMat: THREE.Material,
  brassMat: THREE.Material,
  crystalMat: THREE.Material,
  orreryRings: THREE.Object3D[]
): THREE.Group {
  const g = new THREE.Group();

  // Stepped octagonal marble & brass altar plinth
  const step1 = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.72, 0.2, 8), marbleMat);
  step1.position.y = 0.1;
  const step2 = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.32, 0.22, 8), marbleMat);
  step2.position.y = 0.31;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.04, 8, 24), brassMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.43;

  // Sculpted pedestal column
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.54, 0.92, 16), marbleMat);
  ped.position.y = 0.88;
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.34, 0.18, 16), brassMat);
  dish.position.y = 1.4;
  g.add(step1, step2, rim, ped, dish);

  // Rotating concentric brass armillary sphere rings + glowing levitating moonstone orb!
  const orreryCenter = new THREE.Group();
  orreryCenter.position.y = 2.25;

  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.032, 10, 32), brassMat);
  ring1.rotation.x = 0.45;
  ring1.userData.orrerySpeed = 0.45;
  orreryCenter.add(ring1);
  orreryRings.push(ring1);

  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.028, 10, 28), brassMat);
  ring2.rotation.y = 0.8;
  ring2.rotation.z = 0.55;
  ring2.userData.orrerySpeed = -0.7;
  orreryCenter.add(ring2);
  orreryRings.push(ring2);

  const ring3 = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.024, 8, 24), brassMat);
  ring3.rotation.x = Math.PI / 2;
  ring3.userData.orrerySpeed = 1.05;
  orreryCenter.add(ring3);
  orreryRings.push(ring3);

  const coreOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 1), crystalMat);
  coreOrb.userData.orrerySpeed = 0.85;
  orreryCenter.add(coreOrb);
  orreryRings.push(coreOrb);

  g.add(orreryCenter);
  return g;
}

/**
 * Collector-grade European Manor Open Kitchen: Vintage Hearth Stove, Copper Cookware,
 * Farmhouse Sink & Veined-Marble Pastry Prep Island with Barstools!
 */
function buildEuropeanKitchenSet(
  trimIvoryMat: THREE.Material,
  mahoganyMat: THREE.Material,
  warmOakMat: THREE.Material,
  velvetRoseMat: THREE.Material,
  goldMat: THREE.Material,
  ironMat: THREE.Material,
  glowMat: THREE.Material,
  haloMat: THREE.MeshBasicMaterial
): THREE.Group {
  const g = new THREE.Group();

  const sageCabMat = new THREE.MeshStandardMaterial({ color: '#8CA484', roughness: 0.72 });
  const marbleTopMat = new THREE.MeshStandardMaterial({ color: '#FAF5EE', roughness: 0.26, metalness: 0.06 });
  const copperMat = new THREE.MeshStandardMaterial({ color: '#C97B53', roughness: 0.28, metalness: 0.78 });
  const ovenGlowMat = new THREE.MeshStandardMaterial({
    color: '#FFB462',
    emissive: '#FF7D2E',
    emissiveIntensity: 1.5,
    roughness: 0.25,
  });
  const glassDomeMat = new THREE.MeshStandardMaterial({
    color: '#EAF4FA',
    transparent: true,
    opacity: 0.42,
    roughness: 0.1,
    metalness: 0.18,
  });
  const breadMat = new THREE.MeshStandardMaterial({ color: '#D69A56', roughness: 0.85 });
  const wineMat = new THREE.MeshStandardMaterial({ color: '#396B4A', roughness: 0.22, metalness: 0.18 });

  // --- A) West Wall European Kitchen Counter, Vintage Stove & Farmhouse Sink (at x = 6.32, z = 5.65, facing +X) ---
  const counter = new THREE.Group();
  counter.position.set(6.32, 0, 5.65);

  // Main cabinetry base + cream marble countertop
  const cabBody = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.88, 3.65), sageCabMat);
  cabBody.position.set(0, 0.44, 0);
  const cabTop = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.08, 3.76), marbleTopMat);
  cabTop.position.set(0.02, 0.92, 0);
  const backsplash = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.44, 3.72), trimIvoryMat);
  backsplash.position.set(-0.44, 1.18, 0);
  counter.add(cabBody, cabTop, backsplash);

  // Carved drawer panels & brass pulls along front (+x face)
  for (const dz of [-1.25, 1.25]) {
    for (const dy of [0.28, 0.64]) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.26, 0.9), trimIvoryMat);
      panel.position.set(0.49, dy, dz);
      const pull = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.22), goldMat);
      pull.position.set(0.52, dy, dz);
      counter.add(panel, pull);
    }
  }

  // Center Vintage Cast-Iron & Brass Range Stove (z = -0.05)
  const stoveBody = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.92, 1.18), ironMat);
  stoveBody.position.set(0.03, 0.46, -0.05);
  const ovenWindow = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.34, 0.72), ovenGlowMat);
  ovenWindow.position.set(0.54, 0.44, -0.05);
  const ovenHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.82, 8), goldMat);
  ovenHandle.rotation.x = Math.PI / 2;
  ovenHandle.position.set(0.58, 0.7, -0.05);
  counter.add(stoveBody, ovenWindow, ovenHandle);

  // 4 Burners + Copper Stockpot + Brass Whistling Kettle
  for (const [bx, bz] of [
    [-0.18, -0.34],
    [0.2, -0.34],
    [-0.18, 0.24],
    [0.2, 0.24],
  ]) {
    const burner = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.03, 12), ironMat);
    burner.position.set(bx, 0.97, bz);
    counter.add(burner);
  }
  const copperPot = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.16, 0.24, 14), copperMat);
  copperPot.position.set(-0.08, 1.1, -0.32);
  const potLid = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.03, 14), copperMat);
  potLid.position.set(-0.08, 1.23, -0.32);
  const potKnob = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), goldMat);
  potKnob.position.set(-0.08, 1.27, -0.32);

  const kettle = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), goldMat);
  kettle.scale.set(1, 0.82, 1);
  kettle.position.set(0.12, 1.08, 0.24);
  const kettleHandle = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.018, 6, 14, Math.PI), ironMat);
  kettleHandle.position.set(0.12, 1.16, 0.24);
  counter.add(copperPot, potLid, potKnob, kettle, kettleHandle);

  // North Farmhouse Porcelain Sink + Curved Brass Faucet (z = -1.25)
  const sinkBasin = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.16, 0.88),
    new THREE.MeshStandardMaterial({ color: '#DDE6EC', roughness: 0.2 })
  );
  sinkBasin.position.set(0.08, 0.92, -1.25);
  const faucetStem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.032, 0.26, 8), goldMat);
  faucetStem.position.set(-0.3, 1.08, -1.25);
  const faucetArc = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.022, 8, 14, Math.PI), goldMat);
  faucetArc.position.set(-0.2, 1.2, -1.25);
  counter.add(sinkBasin, faucetStem, faucetArc);

  // South Cutting Board, Fresh Bread & Countertop Brass Kitchen Lamp (z = +1.25)
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.04, 0.62), warmOakMat);
  board.position.set(0.08, 0.98, 1.05);
  const loaf = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.26, 6, 10), breadMat);
  loaf.rotation.x = Math.PI / 2;
  loaf.position.set(0.08, 1.06, 1.05);

  const kLampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 0.34, 10), goldMat);
  kLampBase.position.set(-0.14, 1.13, 1.56);
  const kLampGlobe = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), glowMat);
  kLampGlobe.position.set(-0.14, 1.38, 1.56);
  addLampHalo(counter, -0.14, 1.38, 1.56, 0.42, haloMat);
  counter.add(board, loaf, kLampBase, kLampGlobe);

  g.add(counter);

  // --- B) Veined-Marble Kitchen Prep Island & Pastry Bar + 2 Barstools (x = 10.2, z = 5.4) ---
  const island = new THREE.Group();
  island.position.set(10.2, 0, 5.4);

  const isBody = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.88, 1.05), trimIvoryMat);
  isBody.position.y = 0.44;
  const isAccent = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.64, 1.1), sageCabMat);
  isAccent.position.y = 0.45;
  const isTop = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.1, 1.32), marbleTopMat);
  isTop.position.y = 0.93;
  const isRail = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.85, 8), goldMat);
  isRail.rotation.x = Math.PI / 2;
  isRail.position.set(-1.2, 0.72, 0);
  island.add(isBody, isAccent, isTop, isRail);

  // Glass Cake Cloche with Sakura Pastry on Marble Island
  const standBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.14, 0.12, 16), goldMat);
  standBase.position.set(-0.42, 1.04, -0.05);
  const cake = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.19, 0.14, 16),
    new THREE.MeshStandardMaterial({ color: '#F6C2CE', roughness: 0.65 })
  );
  cake.position.set(-0.42, 1.17, -0.05);
  const cloche = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), glassDomeMat);
  cloche.position.set(-0.42, 1.1, -0.05);
  const clocheKnob = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), goldMat);
  clocheKnob.position.set(-0.42, 1.36, -0.05);

  // Stacked Porcelain Plates + Vintage Wine Bottle + Glowing Brass Candle Lantern
  for (let i = 0; i < 3; i++) {
    const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.16, 0.03, 14), trimIvoryMat);
    pl.position.set(0.32, 1.0 + i * 0.036, 0.14);
    island.add(pl);
  }
  const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.065, 0.34, 10), wineMat);
  bottle.position.set(0.74, 1.15, -0.18);
  const bNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.05, 0.14, 8), wineMat);
  bNeck.position.set(0.74, 1.36, -0.18);
  const islandCandle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.16, 10), trimIvoryMat);
  islandCandle.position.set(0.12, 1.06, -0.26);
  const islandFlame = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), glowMat);
  islandFlame.position.set(0.12, 1.19, -0.26);
  addLampHalo(island, 0.12, 1.19, -0.26, 0.32, haloMat);
  island.add(standBase, cake, cloche, clocheKnob, bottle, bNeck, islandCandle, islandFlame);

  // 2 Sculpted Velvet & Mahogany Barstools on south side of island
  for (const sx of [-0.58, 0.58]) {
    const stool = new THREE.Group();
    stool.position.set(sx, 0, 0.88);
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.09, 14), velvetRoseMat);
    seat.position.y = 0.64;
    const seatRim = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.022, 8, 16), goldMat);
    seatRim.rotation.x = Math.PI / 2;
    seatRim.position.y = 0.6;
    const footRing = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.016, 6, 14), goldMat);
    footRing.rotation.x = Math.PI / 2;
    footRing.position.y = 0.22;
    for (const [lx, lz] of [
      [-0.14, -0.14],
      [0.14, -0.14],
      [-0.14, 0.14],
      [0.14, 0.14],
    ]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.02, 0.62, 8), mahoganyMat);
      leg.position.set(lx, 0.31, lz);
      stool.add(leg);
    }
    stool.add(seat, seatRim, footRing);
    island.add(stool);
  }

  g.add(island);
  return g;
}

/**
 * Royal Master Bedroom Sitting Lounge: Tufted Velvet Loveseat, Oval Marble Coffee Table
 * with Porcelain Tea Service, Velvet Ottoman & Victorian Standing Floor Lamp!
 */
function buildMasterLoungeSet(
  trimIvoryMat: THREE.Material,
  velvetRoseMat: THREE.Material,
  creamLinenMat: THREE.Material,
  goldMat: THREE.Material,
  glowMat: THREE.Material,
  haloMat: THREE.MeshBasicMaterial,
  onPreset?: (presetId: string, itemId: string, obj: THREE.Object3D) => void
): THREE.Group {
  const g = new THREE.Group();
  const deepRoseMat = new THREE.MeshStandardMaterial({ color: '#B4566E', roughness: 0.85 });
  const marbleMat = new THREE.MeshStandardMaterial({ color: '#FAF4EC', roughness: 0.24, metalness: 0.06 });

  // --- 1) Tufted Rose-Velvet Royal Loveseat (x = 7.55, z = 4.85, facing East +X toward camera!) ---
  const sofa = new THREE.Group();
  sofa.position.set(7.55, 0, 4.85);
  sofa.rotation.y = Math.PI / 2;

  const baseFrame = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.24, 0.96), trimIvoryMat);
  baseFrame.position.y = 0.28;
  const goldSkirt = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.05, 1.0), goldMat);
  goldSkirt.position.y = 0.18;
  // Twin plush velvet seat cushions
  for (const sx of [-0.56, 0.56]) {
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.22, 0.82), velvetRoseMat);
    cushion.position.set(sx, 0.48, 0.04);
    sofa.add(cushion);
  }
  // Curved tufted velvet backrest + ivory-gold crown frame
  const backrest = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.72, 0.24), velvetRoseMat);
  backrest.position.set(0, 0.84, -0.36);
  const backCrest = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.26, 16, 1, false, 0, Math.PI), deepRoseMat);
  backCrest.rotation.z = Math.PI / 2;
  backCrest.rotation.y = Math.PI / 2;
  backCrest.scale.set(1, 0.42, 1);
  backCrest.position.set(0, 1.18, -0.36);
  const backTrim = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.08, 0.28), goldMat);
  backTrim.position.set(0, 1.2, -0.36);

  // Scrolled rolled velvet armrests
  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.48, 0.94), deepRoseMat);
    arm.position.set(s * 1.16, 0.62, 0);
    const armRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.96, 12), velvetRoseMat);
    armRoll.rotation.x = Math.PI / 2;
    armRoll.position.set(s * 1.16, 0.86, 0);
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.16), creamLinenMat);
    pillow.position.set(s * 0.82, 0.74, -0.14);
    pillow.rotation.y = s * -0.35;
    pillow.rotation.z = s * 0.14;
    sofa.add(arm, armRoll, pillow);
  }
  // 4 Carved cabriole legs
  for (const [lx, lz] of [
    [-1.08, -0.38],
    [1.08, -0.38],
    [-1.08, 0.38],
    [1.08, 0.38],
  ]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.032, 0.2, 8), goldMat);
    leg.position.set(lx, 0.1, lz);
    sofa.add(leg);
  }
  sofa.add(baseFrame, goldSkirt, backrest, backCrest, backTrim);
  onPreset?.('preset_2f_master_sofa', 'preset_master_sofa', sofa);
  g.add(sofa);

  // --- 2) Oval Veined-Marble & Brass Coffee Table with Afternoon Tea Set (x = 9.7, z = 4.85) ---
  const table = new THREE.Group();
  table.position.set(9.7, 0, 4.85);
  const tTop = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.08, 24), marbleMat);
  tTop.scale.set(0.86, 1, 1.32);
  tTop.position.y = 0.52;
  const tRim = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.04, 24), goldMat);
  tRim.scale.set(0.86, 1, 1.32);
  tRim.position.y = 0.49;
  for (const [lx, lz] of [
    [-0.36, -0.58],
    [0.36, -0.58],
    [-0.36, 0.58],
    [0.36, 0.58],
  ]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.022, 0.48, 8), goldMat);
    leg.position.set(lx, 0.24, lz);
    table.add(leg);
  }
  // Golden tea tray, teapot, 2 teacups, miniature sakura bud vase & glowing table candle
  const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.3, 0.025, 18), goldMat);
  tray.position.set(0, 0.575, 0.12);
  const teapot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), trimIvoryMat);
  teapot.position.set(-0.08, 0.68, 0.1);
  const cup1 = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.04, 0.08, 10), trimIvoryMat);
  cup1.position.set(0.14, 0.63, 0.04);
  const cup2 = cup1.clone();
  cup2.position.set(0.12, 0.63, 0.24);
  const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.14, 10), creamLinenMat);
  candle.position.set(-0.08, 0.63, -0.36);
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), glowMat);
  flame.position.set(-0.08, 0.74, -0.36);
  addLampHalo(table, -0.08, 0.74, -0.36, 0.28, haloMat);
  const budBlossom = buildSakuraBlossom('#F5A7BC', '#F5D57C', 0.48);
  budBlossom.position.set(0.16, 0.72, -0.32);
  table.add(tTop, tRim, tray, teapot, cup1, cup2, candle, flame, budBlossom);
  onPreset?.('preset_2f_master_table', 'preset_master_table', table);
  g.add(table);

  // --- 3) Plush Round Velvet Tufted Ottoman (x = 9.7, z = 6.55) ---
  const ottoman = new THREE.Group();
  ottoman.position.set(9.7, 0, 6.55);
  const otBase = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.1, 20), goldMat);
  otBase.position.y = 0.05;
  const otBody = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.42, 0.34, 20), velvetRoseMat);
  otBody.position.y = 0.27;
  const otButton = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), goldMat);
  otButton.position.y = 0.45;
  ottoman.add(otBase, otBody, otButton);
  onPreset?.('preset_2f_master_ottoman', 'preset_master_ottoman', ottoman);
  g.add(ottoman);

  // --- 4) Victorian Brass & Pleated-Silk Standing Floor Lamp (x = 7.45, z = 6.72) ---
  const floorLamp = new THREE.Group();
  floorLamp.position.set(7.45, 0, 6.72);
  const fBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.1, 16), marbleMat);
  fBase.position.y = 0.05;
  const fCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 0.12, 14), goldMat);
  fCollar.position.y = 0.16;
  const fPole = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.048, 1.72, 12), goldMat);
  fPole.position.y = 1.06;
  const fTray = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.18, 0.04, 14), goldMat);
  fTray.position.y = 0.92;
  const fShade = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.42, 0.46, 18), glowMat);
  fShade.position.y = 2.02;
  const fShadeRim = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.022, 8, 20), goldMat);
  fShadeRim.rotation.x = Math.PI / 2;
  fShadeRim.position.y = 1.8;
  const fFinial = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), goldMat);
  fFinial.position.y = 2.3;
  addLampHalo(floorLamp, 0, 2.02, 0, 0.62, haloMat);
  floorLamp.add(fBase, fCollar, fPole, fTray, fShade, fShadeRim, fFinial);
  onPreset?.('preset_2f_master_lamp', 'preset_floor_lamp', floorLamp);
  g.add(floorLamp);

  return g;
}

/**
 * 1F Parlor Cozy Fireside Sofa Lounge + Spinning Vintage Vinyl Record Player Console!
 */
function buildParlorSofaAndVinylSet(
  trimIvoryMat: THREE.Material,
  mahoganyMat: THREE.Material,
  warmOakMat: THREE.Material,
  velvetRoseMat: THREE.Material,
  creamLinenMat: THREE.Material,
  goldMat: THREE.Material,
  glowMat: THREE.Material,
  haloMat: THREE.MeshBasicMaterial,
  orreryRings: THREE.Object3D[],
  onPreset?: (presetId: string, itemId: string, obj: THREE.Object3D) => void
): THREE.Group {
  const g = new THREE.Group();

  const plushCreamMat = new THREE.MeshStandardMaterial({ color: '#FAF0E6', roughness: 0.88 });
  const warmBlushMat = new THREE.MeshStandardMaterial({ color: '#E8A5B4', roughness: 0.86 });
  const knitThrowMat = new THREE.MeshStandardMaterial({ color: '#D97B90', roughness: 0.94 });
  const vinylBlackMat = new THREE.MeshStandardMaterial({
    color: '#181820',
    roughness: 0.22,
    metalness: 0.32,
  });
  const vinylGrooveMat = new THREE.MeshStandardMaterial({
    color: '#2A2A36',
    roughness: 0.3,
    metalness: 0.45,
  });
  const speakerClothMat = new THREE.MeshStandardMaterial({ color: '#D8C5A8', roughness: 0.92 });
  const vuGlowMat = new THREE.MeshStandardMaterial({
    color: '#FFE39E',
    emissive: '#FFAA3C',
    emissiveIntensity: 1.6,
    roughness: 0.25,
  });
  const marbleBaseMat = new THREE.MeshStandardMaterial({ color: '#FAF4EC', roughness: 0.24, metalness: 0.06 });

  // Exact conversation circle center (coffee table) — every seating piece faces straight toward this point!
  const centerX = -9.15;
  const centerZ = 4.75;
  const faceCenter = (x: number, z: number) => Math.atan2(centerX - x, centerZ - z);

  // --- 1) Deep Plush Fireside 3-Seater Main Sofa (South of rug, facing NORTH directly at coffee table!) ---
  const sofa = new THREE.Group();
  sofa.position.set(-9.35, 0, 7.25);
  sofa.rotation.y = faceCenter(-9.35, 7.25);

  const sBase = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.24, 1.04), warmOakMat);
  sBase.position.y = 0.26;
  for (const sx of [-0.72, 0, 0.72]) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.24, 0.9), plushCreamMat);
    c.position.set(sx, 0.48, 0.04);
    sofa.add(c);
  }
  const sBack = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.68, 0.24), plushCreamMat);
  sBack.position.set(0, 0.78, -0.39);
  for (const [bx, mat] of [
    [-0.7, warmBlushMat],
    [0, plushCreamMat],
    [0.7, warmBlushMat],
  ] as [number, THREE.Material][]) {
    const bp = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.44, 0.2), mat);
    bp.position.set(bx, 0.78, -0.22);
    bp.rotation.x = -0.14;
    sofa.add(bp);
  }
  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.46, 1.0), plushCreamMat);
    arm.position.set(s * 1.14, 0.62, 0);
    const armTop = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.02, 12), plushCreamMat);
    armTop.rotation.x = Math.PI / 2;
    armTop.position.set(s * 1.14, 0.85, 0);
    sofa.add(arm, armTop);
  }
  const accentPillow = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.16), velvetRoseMat);
  accentPillow.position.set(-0.84, 0.76, -0.02);
  accentPillow.rotation.y = 0.42;
  accentPillow.rotation.z = -0.18;
  // Knitted rose throw draped over back & armrest (looks cozy from both rear & front!)
  const throwTop = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.08, 0.46), knitThrowMat);
  throwTop.position.set(0.42, 1.14, -0.36);
  const throwBack = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.54, 0.08), knitThrowMat);
  throwBack.position.set(0.42, 0.84, -0.52);
  for (const [lx, lz] of [
    [-1.08, -0.38],
    [1.08, -0.38],
    [-1.08, 0.38],
    [1.08, 0.38],
  ]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.028, 0.18, 8), warmOakMat);
    leg.position.set(lx, 0.09, lz);
    sofa.add(leg);
  }
  sofa.add(sBase, sBack, accentPillow, throwTop, throwBack);
  onPreset?.('preset_1f_parlor_sofa', 'preset_parlor_sofa', sofa);
  g.add(sofa);

  // --- 2) Matching Cozy 2-Seater Loveseat Sofa (North of rug, facing SOUTH directly at coffee table & camera!) ---
  const loveseat = new THREE.Group();
  loveseat.position.set(-9.35, 0, 2.35);
  loveseat.rotation.y = faceCenter(-9.35, 2.35);

  const lBase = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.24, 0.98), warmOakMat);
  lBase.position.y = 0.26;
  for (const sx of [-0.42, 0.42]) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.24, 0.86), plushCreamMat);
    c.position.set(sx, 0.48, 0.04);
    loveseat.add(c);
  }
  const lBack = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.68, 0.24), plushCreamMat);
  lBack.position.set(0, 0.78, -0.37);
  for (const [bx, mat] of [
    [-0.4, warmBlushMat],
    [0.4, warmBlushMat],
  ] as [number, THREE.Material][]) {
    const bp = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.44, 0.2), mat);
    bp.position.set(bx, 0.78, -0.2);
    bp.rotation.x = -0.14;
    loveseat.add(bp);
  }
  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.46, 0.94), plushCreamMat);
    arm.position.set(s * 0.86, 0.62, 0);
    const armTop = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.96, 12), plushCreamMat);
    armTop.rotation.x = Math.PI / 2;
    armTop.position.set(s * 0.86, 0.85, 0);
    loveseat.add(arm, armTop);
  }
  const lPillow = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.16), velvetRoseMat);
  lPillow.position.set(0.54, 0.76, -0.02);
  lPillow.rotation.y = -0.38;
  lPillow.rotation.z = 0.16;
  const lThrowTop = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, 0.68), knitThrowMat);
  lThrowTop.position.set(-0.84, 0.96, 0.06);
  const lThrowSide = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.52, 0.64), knitThrowMat);
  lThrowSide.position.set(-1.02, 0.66, 0.06);
  for (const [lx, lz] of [
    [-0.82, -0.36],
    [0.82, -0.36],
    [-0.82, 0.36],
    [0.82, 0.36],
  ]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.026, 0.18, 8), warmOakMat);
    leg.position.set(lx, 0.09, lz);
    loveseat.add(leg);
  }
  loveseat.add(lBase, lBack, lPillow, lThrowTop, lThrowSide);
  onPreset?.('preset_1f_parlor_loveseat', 'preset_parlor_loveseat', loveseat);
  g.add(loveseat);

  // --- 3) Plush Reading Armchair + Warm Globe Side Table (East-South of rug, facing NW directly at coffee table!) ---
  const chair = new THREE.Group();
  chair.position.set(-6.8, 0, 6.2);
  chair.rotation.y = faceCenter(-6.8, 6.2);

  const chBase = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.22, 0.98), warmOakMat);
  chBase.position.y = 0.25;
  const chSeat = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.24, 0.86), warmBlushMat);
  chSeat.position.set(0, 0.46, 0.04);
  const chBack = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.7, 0.22), warmBlushMat);
  chBack.position.set(0, 0.78, -0.36);
  const chBlanket = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.46, 0.08), creamLinenMat);
  chBlanket.position.set(0.08, 0.86, -0.48);
  const chBlanketFold = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 0.28), creamLinenMat);
  chBlanketFold.position.set(0.08, 1.14, -0.36);
  for (const s of [-1, 1]) {
    const cArm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.42, 0.94), warmBlushMat);
    cArm.position.set(s * 0.5, 0.58, 0);
    chair.add(cArm);
  }
  for (const [lx, lz] of [
    [-0.46, -0.38],
    [0.46, -0.38],
    [-0.46, 0.38],
    [0.46, 0.38],
  ]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.025, 0.18, 8), warmOakMat);
    leg.position.set(lx, 0.09, lz);
    chair.add(leg);
  }
  chair.add(chBase, chSeat, chBack, chBlanket, chBlanketFold);
  onPreset?.('preset_1f_parlor_chair', 'preset_parlor_chair', chair);
  g.add(chair);

  // Brass & Marble Side Table with Cozy Warm Globe Lamp tucked between the Main Sofa & Reading Armchair
  const sideTable = new THREE.Group();
  sideTable.position.set(-7.42, 0, 7.45);
  const stTop = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.06, 18), trimIvoryMat);
  stTop.position.y = 0.64;
  const stRim = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.018, 8, 18), goldMat);
  stRim.rotation.x = Math.PI / 2;
  stRim.position.y = 0.64;
  const stStem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.055, 0.6, 10), goldMat);
  stStem.position.y = 0.32;
  const stBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.06, 14), goldMat);
  stBase.position.y = 0.03;
  const lampFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.24, 10), goldMat);
  lampFoot.position.y = 0.79;
  const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.26, 14), glowMat);
  lampShade.position.y = 1.02;
  addLampHalo(sideTable, 0, 1.02, 0, 0.46, haloMat);
  sideTable.add(stTop, stRim, stStem, stBase, lampFoot, lampShade);
  onPreset?.('preset_1f_parlor_sidetable', 'preset_parlor_sidetable', sideTable);
  g.add(sideTable);

  // --- 4) Tall Victorian Brass & Pleated-Silk Standing Floor Lamp in the Far-Left Corner (SW corner: -12.45, 8.0) ---
  const cornerLamp = new THREE.Group();
  cornerLamp.position.set(-12.45, 0, 8.0);
  const clBase = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.29, 0.1, 16), marbleBaseMat);
  clBase.position.y = 0.05;
  const clCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 0.12, 14), goldMat);
  clCollar.position.y = 0.16;
  const clPole = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.048, 1.78, 12), goldMat);
  clPole.position.y = 1.09;
  const clTray = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.18, 0.04, 14), goldMat);
  clTray.position.y = 0.94;
  const clShade = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.42, 0.46, 18), glowMat);
  clShade.position.y = 2.08;
  const clShadeRim = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.022, 8, 20), goldMat);
  clShadeRim.rotation.x = Math.PI / 2;
  clShadeRim.position.y = 1.86;
  const clFinial = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), goldMat);
  clFinial.position.y = 2.36;
  addLampHalo(cornerLamp, 0, 2.08, 0, 0.62, haloMat);
  cornerLamp.add(clBase, clCollar, clPole, clTray, clShade, clShadeRim, clFinial);
  onPreset?.('preset_1f_parlor_lamp', 'preset_floor_lamp', cornerLamp);
  g.add(cornerLamp);

  // --- 5) Carved Round Walnut & Marble Fireside Coffee Table (Exact Center of Conversation Circle: -9.15, 4.75) ---
  const coffeeTable = new THREE.Group();
  coffeeTable.position.set(centerX, 0, centerZ);
  const ctTop = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 0.07, 26), trimIvoryMat);
  ctTop.position.y = 0.46;
  const ctRim = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.026, 8, 26), warmOakMat);
  ctRim.rotation.x = Math.PI / 2;
  ctRim.position.y = 0.46;
  const ctShelf = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.04, 22), warmOakMat);
  ctShelf.position.y = 0.18;
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.024, 0.45, 8), warmOakMat);
    leg.position.set(Math.cos(ang) * 0.54, 0.225, Math.sin(ang) * 0.54);
    coffeeTable.add(leg);
  }
  // Wooden serving tray + 2 cozy cocoa mugs + open book + glowing pillar candle + sakura blossom
  const tray = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.03, 0.36), warmOakMat);
  tray.position.set(0.16, 0.51, 0.12);
  const mug1 = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.11, 10), velvetRoseMat);
  mug1.position.set(0.04, 0.58, 0.12);
  const mug2 = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.11, 10), creamLinenMat);
  mug2.position.set(0.26, 0.58, 0.14);
  const book = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.045, 0.26),
    new THREE.MeshStandardMaterial({ color: '#5D7B6F', roughness: 0.78 })
  );
  book.position.set(-0.26, 0.515, 0.2);
  book.rotation.y = 0.32;
  const ctCandle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.16, 10), creamLinenMat);
  ctCandle.position.set(-0.14, 0.57, -0.24);
  const ctFlame = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), glowMat);
  ctFlame.position.set(-0.14, 0.69, -0.24);
  addLampHalo(coffeeTable, -0.14, 0.69, -0.24, 0.3, haloMat);
  const ctFlower = buildSakuraBlossom('#F5A7BC', '#F5D57C', 0.5);
  ctFlower.position.set(0.22, 0.58, -0.26);
  coffeeTable.add(ctTop, ctRim, ctShelf, tray, mug1, mug2, book, ctCandle, ctFlame, ctFlower);
  onPreset?.('preset_1f_parlor_coffee', 'preset_parlor_coffee', coffeeTable);
  g.add(coffeeTable);

  // --- 4) Vintage Walnut Hi-Fi Vinyl Record Player Console & Spinning 12" Vinyl! (x = -12.52, z = 0.72, facing +X!) ---
  const vinylConsole = new THREE.Group();
  vinylConsole.position.set(-12.52, 0, 0.72);
  vinylConsole.rotation.y = Math.PI / 2;

  // Sculpted Mid-Century European Walnut Cabinet + Tapered Legs
  const cabMain = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.68, 0.68), mahoganyMat);
  cabMain.position.y = 0.6;
  const cabTop = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.06, 0.74), warmOakMat);
  cabTop.position.y = 0.96;
  const speakerGrill = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.48, 0.04), speakerClothMat);
  speakerGrill.position.set(-0.4, 0.6, 0.34);
  const speakerRim = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.52, 0.02), goldMat);
  speakerRim.position.set(-0.4, 0.6, 0.33);
  for (const [lx, lz] of [
    [-0.64, -0.24],
    [0.64, -0.24],
    [-0.64, 0.24],
    [0.64, 0.24],
  ]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.022, 0.28, 8), mahoganyMat);
    leg.position.set(lx, 0.14, lz);
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.02, 0.07, 8), goldMat);
    tip.position.set(lx, 0.035, lz);
    vinylConsole.add(leg, tip);
  }
  // Open Vinyl Album Cubby on Right Side filled with colorful upright LP sleeves!
  const cubbyBack = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.5, 0.06),
    new THREE.MeshStandardMaterial({ color: '#3E271E', roughness: 0.9 })
  );
  cubbyBack.position.set(0.32, 0.6, 0.3);
  const sleeveColors = ['#E79EB0', '#FAF0DC', '#7EA58B', '#547396', '#D9A758', '#A67BB0', '#C96E7E', '#88B4B8'];
  for (let i = 0; i < 8; i++) {
    const sleeve = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, 0.42, 0.42),
      new THREE.MeshStandardMaterial({ color: sleeveColors[i], roughness: 0.72 })
    );
    sleeve.position.set(0.04 + i * 0.078, 0.57, 0.18);
    sleeve.rotation.z = i === 7 ? 0.16 : 0;
    vinylConsole.add(sleeve);
  }
  vinylConsole.add(cabMain, cabTop, speakerGrill, speakerRim, cubbyBack);

  // Turntable Plinth + Spinning Black 12" Vinyl Disc + Blush Label + Brass Tonearm!
  const deckBase = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.09, 0.58), warmOakMat);
  deckBase.position.set(-0.22, 1.03, 0.0);
  const deckTrim = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.03, 0.62), goldMat);
  deckTrim.position.set(-0.22, 1.0, 0.0);

  // Spinning Vinyl Platter Group (rotates smoothly around Y axis in EstateEngine!)
  const vinylPlatter = new THREE.Group();
  vinylPlatter.position.set(-0.3, 1.09, 0.0);
  vinylPlatter.userData.orrerySpeed = 1.65;
  vinylPlatter.userData.spinAxis = 'y';
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.018, 28), vinylBlackMat);
  const grooveRing = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.006, 6, 26), vinylGrooveMat);
  grooveRing.rotation.x = Math.PI / 2;
  grooveRing.position.y = 0.01;
  const label = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.022, 18), velvetRoseMat);
  // Tiny cream stripe on label so you can actually SEE the vinyl spinning!
  const labelStripe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.024, 0.025), creamLinenMat);
  const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.055, 8), goldMat);
  spindle.position.y = 0.02;
  vinylPlatter.add(disc, grooveRing, label, labelStripe, spindle);
  orreryRings.push(vinylPlatter);

  // Brass Tonearm & Cartridge resting over the vinyl + glowing amber VU tube meter + control knobs!
  const armPivot = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.09, 10), goldMat);
  armPivot.position.set(0.1, 1.12, -0.18);
  const toneArm = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.32, 8), goldMat);
  toneArm.rotation.z = Math.PI / 2;
  toneArm.rotation.y = -0.68;
  toneArm.position.set(-0.02, 1.15, -0.06);
  const cartridge = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.032, 0.04), mahoganyMat);
  cartridge.position.set(-0.12, 1.13, 0.04);
  const vuDial = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.03), vuGlowMat);
  vuDial.position.set(0.05, 1.04, 0.29);
  for (const kx of [-0.52, -0.38]) {
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.03, 10), goldMat);
    knob.rotation.x = Math.PI / 2;
    knob.position.set(kx, 1.04, 0.3);
    vinylConsole.add(knob);
  }

  // Ornate Vintage Brass Gramophone-Style Acoustic Horn Accent & Stacked Vinyls on Right of Console Top
  const hornNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.24, 10), goldMat);
  hornNeck.position.set(0.46, 1.1, -0.14);
  hornNeck.rotation.z = -0.22;
  const hornBell = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.38, 16, 1, true), goldMat);
  hornBell.material = new THREE.MeshStandardMaterial({
    color: '#DFB66A',
    roughness: 0.24,
    metalness: 0.84,
    side: THREE.DoubleSide,
  });
  hornBell.position.set(0.42, 1.32, -0.02);
  hornBell.rotation.x = -Math.PI * 0.38;
  hornBell.rotation.z = 0.25;

  // Leaning "Now Playing" Framed Sakura Album Sleeve on Console Top
  const nowPlaying = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.32, 0.025),
    new THREE.MeshStandardMaterial({ color: '#F3B6C4', roughness: 0.65 })
  );
  nowPlaying.position.set(0.5, 1.14, 0.14);
  nowPlaying.rotation.x = -0.2;
  nowPlaying.rotation.y = -0.35;
  const npFlower = buildSakuraBlossom('#FFF2F5', '#F5D57C', 0.32);
  npFlower.rotation.x = Math.PI / 2;
  npFlower.position.set(0.5, 1.14, 0.16);
  npFlower.rotation.z = 0.2;

  vinylConsole.add(deckBase, deckTrim, vinylPlatter, armPivot, toneArm, cartridge, vuDial, hornNeck, hornBell, nowPlaying, npFlower);
  onPreset?.('preset_1f_vinyl_console', 'preset_vinyl_console', vinylConsole);
  g.add(vinylConsole);

  return g;
}

// ============================================================================
// MAIN BUILDER: 3-FLOOR EUROPEAN GRAND MANOR INTERIOR
// ============================================================================

export function buildManorInterior(
  textures: ProceduralTextures,
  createWorkbench: (kind: 'outdoor' | 'indoor') => THREE.Group,
  nightGlowMaterials: THREE.MeshStandardMaterial[],
  dayNightWindows: THREE.MeshStandardMaterial[]
): ManorInteriorHandles {
  const indoor1fGroup = new THREE.Group();
  const indoor2fGroup = new THREE.Group();
  const indoorB1Group = new THREE.Group();

  const interactables1f: THREE.Object3D[] = [];
  const interactables2f: THREE.Object3D[] = [];
  const interactablesB1: THREE.Object3D[] = [];
  const presetObjects = new Map<string, THREE.Object3D>();
  const presetObjectsByMap: Record<MapId, THREE.Object3D[]> = {
    outdoor: [],
    indoor: [],
    indoor_2f: [],
    indoor_b1: [],
  };
  const registerPreset = (
    mapId: MapId,
    presetId: string,
    itemId: string,
    obj: THREE.Object3D
  ) => {
    obj.userData.presetId = presetId;
    presetObjects.set(presetId, obj);
    presetObjectsByMap[mapId].push(obj);
    registerPresetFurnitureTemplate(itemId, obj);
  };
  const lights1f: THREE.PointLight[] = [];
  const lights2f: THREE.PointLight[] = [];
  const lightsB1: THREE.PointLight[] = [];
  const flickerLights: THREE.PointLight[] = [];
  const orreryRings: THREE.Object3D[] = [];
  const portalRings: THREE.Mesh[] = [];
  const interiorWindowMaterials: THREE.MeshStandardMaterial[] = [];
  const lampHaloMaterials: THREE.MeshBasicMaterial[] = [];

  // Soft additive warm glow halo material for night lamp blooms
  const warmHaloMat = new THREE.MeshBasicMaterial({
    color: '#FFBA5C',
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const arcaneHaloMat = new THREE.MeshBasicMaterial({
    color: '#9B82FF',
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  lampHaloMaterials.push(warmHaloMat);

  // Shared Collector-Grade Interior PBR Materials
  const creamPlasterMat = new THREE.MeshStandardMaterial({
    map: textures.wallPlasterMap,
    color: '#F7EFE6',
    roughness: 0.84,
  });
  const blushWallMat = new THREE.MeshStandardMaterial({
    map: textures.wallPlasterMap,
    color: '#F5E0E2',
    roughness: 0.84,
  });
  const sageWallMat = new THREE.MeshStandardMaterial({
    map: textures.wallPlasterMap,
    color: '#E5EDE0',
    roughness: 0.84,
  });
  const azureWallMat = new THREE.MeshStandardMaterial({
    map: textures.wallPlasterMap,
    color: '#E1ECF4',
    roughness: 0.84,
  });
  const walnutWallMat = new THREE.MeshStandardMaterial({
    color: '#6E5042',
    roughness: 0.78,
  });
  const wainscotCreamMat = new THREE.MeshStandardMaterial({
    color: '#EFE3D6',
    roughness: 0.74,
  });
  const trimIvoryMat = new THREE.MeshStandardMaterial({
    color: '#FAF4EC',
    roughness: 0.62,
  });
  const marbleMat = new THREE.MeshStandardMaterial({
    map: textures.marbleFloorMap,
    roughness: 0.28,
    metalness: 0.08,
  });
  const oakFloorMat = new THREE.MeshStandardMaterial({
    map: textures.woodFloorMap,
    roughness: 0.64,
  });
  const darkWoodFloorMat = new THREE.MeshStandardMaterial({
    map: textures.woodFloorMap,
    color: '#9C7B63',
    roughness: 0.68,
  });
  const mahoganyMat = new THREE.MeshStandardMaterial({
    color: '#6A4434',
    roughness: 0.56,
  });
  const warmOakMat = new THREE.MeshStandardMaterial({
    color: '#B58963',
    roughness: 0.62,
  });
  const velvetRoseMat = new THREE.MeshStandardMaterial({
    color: '#C96E84',
    roughness: 0.86,
  });
  const curtainBlushMat = new THREE.MeshStandardMaterial({
    color: '#E49BAD',
    roughness: 0.84,
  });
  const curtainSageMat = new THREE.MeshStandardMaterial({
    color: '#9AB38C',
    roughness: 0.84,
  });
  const curtainAzureMat = new THREE.MeshStandardMaterial({
    color: '#8BB2CC',
    roughness: 0.84,
  });
  const creamLinenMat = new THREE.MeshStandardMaterial({
    color: '#FFF9F2',
    roughness: 0.82,
  });
  const brassGoldMat = new THREE.MeshStandardMaterial({
    color: '#D9B166',
    roughness: 0.24,
    metalness: 0.84,
  });
  const wroughtIronMat = new THREE.MeshStandardMaterial({
    color: '#343642',
    roughness: 0.42,
    metalness: 0.76,
  });
  const warmLampMat = new THREE.MeshStandardMaterial({
    color: '#FFF2C8',
    emissive: '#FFC266',
    emissiveIntensity: 0.65,
    roughness: 0.2,
  });
  nightGlowMaterials.push(warmLampMat);

  // Interior window glass shows outside sky: sunlit blue by day, sunset coral at dusk, starry dark indigo at night
  const interiorWinGlassMat = new THREE.MeshStandardMaterial({
    color: '#95C9EC',
    emissive: '#78B6E4',
    emissiveIntensity: 0.3,
    roughness: 0.14,
    metalness: 0.28,
  });
  interiorWindowMaterials.push(interiorWinGlassMat);
  void dayNightWindows;

  // =========================================================================
  // FLOOR 1: 莊園大宅 1F (27m × 18m: 迎賓大廳 + 宴會餐廳 + 休憩室 + 典藏書房)
  // =========================================================================
  {
    const W = 27.0;
    const D = 18.0;
    const wallH = 3.75;

    // Architectural diorama outer foundation slab
    const foundation = new THREE.Mesh(
      new THREE.BoxGeometry(W + 0.8, 0.56, D + 0.8),
      new THREE.MeshStandardMaterial({ color: '#D7C4B4', roughness: 0.86 })
    );
    foundation.position.set(0, -0.32, 0);
    indoor1fGroup.add(foundation);

    // 4 Room Floors with distinct luxury surfaces (offset +0.01 above y=0 cleanly)
    // 1) Grand Hall polished cream-blush marble
    const hallFloor = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.08, 18.0), marbleMat);
    hallFloor.position.set(0, -0.04, 0);
    // Grand Hall central golden-rose marble mosaic medallion
    const medallionOuter = new THREE.Mesh(
      new THREE.RingGeometry(1.55, 2.05, 36),
      new THREE.MeshStandardMaterial({
        color: '#E5B8B4',
        roughness: 0.32,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      })
    );
    medallionOuter.rotation.x = -Math.PI / 2;
    medallionOuter.position.set(0, 0.014, 1.4);
    medallionOuter.userData.noShadowCast = true;
    const medallionRing = new THREE.Mesh(
      new THREE.RingGeometry(1.42, 1.54, 36),
      brassGoldMat
    );
    medallionRing.rotation.x = -Math.PI / 2;
    medallionRing.position.set(0, 0.016, 1.4);
    medallionRing.userData.noShadowCast = true;
    indoor1fGroup.add(hallFloor, medallionOuter, medallionRing);

    // 2) Dining Hall honey-oak parquet
    const diningFloor = new THREE.Mesh(new THREE.BoxGeometry(8.25, 0.08, 18.0), oakFloorMat);
    diningFloor.position.set(9.375, -0.04, 0);
    // Dining woven rug under banquet table
    const diningRug = new THREE.Mesh(
      new THREE.BoxGeometry(4.6, 0.025, 5.4),
      new THREE.MeshStandardMaterial({ color: '#E8D9CA', roughness: 0.92 })
    );
    diningRug.position.set(9.45, 0.012, -3.6);
    diningRug.userData.noShadowCast = true;
    const diningRugBorder = new THREE.Mesh(
      new THREE.BoxGeometry(4.9, 0.02, 5.7),
      new THREE.MeshStandardMaterial({ color: '#9AB08D', roughness: 0.9 })
    );
    diningRugBorder.position.set(9.45, 0.009, -3.6);
    diningRugBorder.userData.noShadowCast = true;
    indoor1fGroup.add(diningFloor, diningRug, diningRugBorder);

    // 3) Parlor / Lounge oak parquet + dusty-rose salon rug centered under the 3-piece sofa lounge!
    const loungeFloor = new THREE.Mesh(new THREE.BoxGeometry(8.25, 0.08, 9.75), oakFloorMat);
    loungeFloor.position.set(-9.375, -0.04, 4.125);
    const loungeRug = new THREE.Mesh(
      new THREE.CylinderGeometry(2.75, 2.8, 0.028, 32),
      new THREE.MeshStandardMaterial({ color: '#E9B7C3', roughness: 0.92 })
    );
    loungeRug.position.set(-9.15, 0.014, 4.75);
    loungeRug.userData.noShadowCast = true;
    const loungeRugInner = new THREE.Mesh(
      new THREE.CylinderGeometry(2.3, 2.3, 0.032, 32),
      new THREE.MeshStandardMaterial({ color: '#FAF1EC', roughness: 0.92 })
    );
    loungeRugInner.position.set(-9.15, 0.016, 4.75);
    loungeRugInner.userData.noShadowCast = true;
    indoor1fGroup.add(loungeFloor, loungeRug, loungeRugInner);

    // 4) Study deep walnut floor + antique emerald-gold study carpet
    const studyFloor = new THREE.Mesh(new THREE.BoxGeometry(8.25, 0.08, 8.25), darkWoodFloorMat);
    studyFloor.position.set(-9.375, -0.04, -4.875);
    const studyRug = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 0.026, 3.6),
      new THREE.MeshStandardMaterial({ color: '#4E6B5E', roughness: 0.9 })
    );
    studyRug.position.set(-8.6, 0.013, -4.2);
    studyRug.userData.noShadowCast = true;
    const studyRugTrim = new THREE.Mesh(
      new THREE.BoxGeometry(4.1, 0.02, 3.9),
      brassGoldMat
    );
    studyRugTrim.position.set(-8.6, 0.009, -4.2);
    studyRugTrim.userData.noShadowCast = true;
    indoor1fGroup.add(studyFloor, studyRug, studyRugTrim);

    // Full-height North Back Wall (z = -9.0) & West Back Wall (x = -13.5)
    const northWall = new THREE.Mesh(new THREE.BoxGeometry(W + 0.4, wallH, 0.36), creamPlasterMat);
    northWall.position.set(0, wallH / 2, -D / 2 - 0.18);
    const northDado = new THREE.Mesh(new THREE.BoxGeometry(W + 0.3, 1.15, 0.42), wainscotCreamMat);
    northDado.position.set(0, 0.58, -D / 2 - 0.14);
    const northCornice = new THREE.Mesh(new THREE.BoxGeometry(W + 0.6, 0.22, 0.56), trimIvoryMat);
    northCornice.position.set(0, wallH + 0.06, -D / 2 - 0.14);

    const westWall = new THREE.Mesh(new THREE.BoxGeometry(0.36, wallH, D + 0.4), creamPlasterMat);
    westWall.position.set(-W / 2 - 0.18, wallH / 2, 0);
    const westDado = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.15, D + 0.3), wainscotCreamMat);
    westDado.position.set(-W / 2 - 0.14, 0.58, 0);
    const westCornice = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.22, D + 0.6), trimIvoryMat);
    westCornice.position.set(-W / 2 - 0.14, wallH + 0.06, 0);

    // Low isometric cutaway South & East marble-capped borders
    const southBorder = new THREE.Mesh(new THREE.BoxGeometry(W + 0.5, 0.34, 0.34), trimIvoryMat);
    southBorder.position.set(0, 0.17, D / 2 + 0.15);
    const eastBorder = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, D + 0.5), trimIvoryMat);
    eastBorder.position.set(W / 2 + 0.15, 0.17, 0);
    indoor1fGroup.add(
      northWall,
      northDado,
      northCornice,
      westWall,
      westDado,
      westCornice,
      southBorder,
      eastBorder
    );

    // Interior Cutaway Partition Walls with Wide Ornate Archways!
    const partMats = {
      wall: creamPlasterMat,
      wainscot: wainscotCreamMat,
      trim: trimIvoryMat,
      gold: brassGoldMat,
    };
    const archLight1f: ArchLightSpec = {
      glowMat: warmLampMat,
      haloMat: warmHaloMat,
      lightColor: '#FFBF6B',
      lightList: lights1f,
      scale: 0.44,
    };
    // 1) Grand Hall <-> Dining Hall wall at x = +5.25 (archway z: -1.35..+2.35)
    indoor1fGroup.add(buildArchedPartitionX(5.25, -8.84, 8.84, -1.35, 2.35, partMats, false, undefined, archLight1f));
    // 2) Grand Hall <-> Parlor/Study wall at x = -5.25 (ONLY archway into Parlor at z: +1.65..+5.35!)
    indoor1fGroup.add(buildArchedPartitionX(-5.25, -8.84, 8.84, 1.65, 5.35, partMats, false, undefined, archLight1f));
    // 3) Parlor <-> Study wall at z = -0.75 (stops cleanly flush at west face of x = -5.25 white wall, slightly lower cap so mahogany NEVER pokes through!)
    indoor1fGroup.add(
      buildArchedPartitionZ(
        -0.75,
        -13.34,
        -5.44,
        -11.15,
        -7.45,
        {
          wall: creamPlasterMat,
          wainscot: walnutWallMat,
          trim: mahoganyMat,
          gold: brassGoldMat,
        },
        false,
        1.56,
        archLight1f
      )
    );

    // --- GRAND HALL HEROES ---
    // Grand Imperial Double-Wing Staircase at North-Center (z = -5.5..-8.8)
    const grandStairs = buildGrandImperialStaircase(
      trimIvoryMat,
      mahoganyMat,
      velvetRoseMat,
      brassGoldMat,
      warmLampMat
    );
    grandStairs.position.set(0, 0, -5.55);
    indoor1fGroup.add(grandStairs);

    // Flanking tall arched windows & gilded wall sconces on Grand Hall North Wall
    for (const wx of [-3.3, 3.3]) {
      const win = buildInteriorArchedWindow(
        1.65,
        2.15,
        interiorWinGlassMat,
        trimIvoryMat,
        curtainBlushMat,
        brassGoldMat
      );
      win.position.set(wx, 1.35, -8.92);
      indoor1fGroup.add(win);
    }

    // Grand Front Entry Threshold Mat (south center z = +8.15)
    const entryMat = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.05, 1.35),
      velvetRoseMat
    );
    entryMat.position.set(0, 0.025, 8.2);
    const entryTrim = new THREE.Mesh(new THREE.BoxGeometry(3.38, 0.035, 1.5), brassGoldMat);
    entryTrim.position.set(0, 0.018, 8.2);
    for (const sx of [-1.85, 1.85]) {
      const entryPillar = createTurnedColumn(1.45, 0.18, trimIvoryMat, brassGoldMat);
      entryPillar.position.set(sx, 0, 8.85);
      const urn = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), warmLampMat);
      urn.position.set(sx, 1.62, 8.85);
      addLampHalo(indoor1fGroup, sx, 1.62, 8.85, 0.52, warmHaloMat);
      indoor1fGroup.add(entryPillar, urn);
    }
    // Soft halos on the Grand Staircase crystal globe lamps
    addLampHalo(indoor1fGroup, -1.66, 1.62, -5.3, 0.56, warmHaloMat);
    addLampHalo(indoor1fGroup, 1.66, 1.62, -5.3, 0.56, warmHaloMat);
    indoor1fGroup.add(entryMat, entryTrim);

    // Indoor Workbench neatly positioned in front-right Grand Hall craft alcove
    const workbenchPos1f = new THREE.Vector3(3.75, 0, 6.65);
    const wb1f = createWorkbench('indoor');
    wb1f.position.copy(workbenchPos1f);
    wb1f.rotation.y = -Math.PI / 2;
    indoor1fGroup.add(wb1f);
    wb1f.traverse((o) => {
      if (o.userData?.interactKind === 'workbench') interactables1f.push(o);
    });

    // --- DINING HALL HEROES ---
    // Tall garden bay window + sideboard buffet along North Wall
    const diningWin = buildInteriorArchedWindow(
      2.5,
      2.2,
      interiorWinGlassMat,
      trimIvoryMat,
      curtainSageMat,
      brassGoldMat
    );
    diningWin.position.set(9.45, 1.35, -8.92);
    indoor1fGroup.add(diningWin);

    // Carved Buffet Credenza against North Wall (below window / slightly offset)
    const buffet = new THREE.Group();
    buffet.position.set(9.45, 0, -8.1);
    const bufBody = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.96, 0.72), mahoganyMat);
    bufBody.position.y = 0.54;
    const bufTop = new THREE.Mesh(new THREE.BoxGeometry(3.56, 0.09, 0.82), trimIvoryMat);
    bufTop.position.y = 1.05;
    // Tea service & tiered cake stand
    const teapot = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), brassGoldMat);
    teapot.position.set(-0.95, 1.24, 0);
    const cakeStand1 = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.04, 14), trimIvoryMat);
    cakeStand1.position.set(0.85, 1.24, 0);
    const cakeStand2 = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.04, 14), trimIvoryMat);
    cakeStand2.position.set(0.85, 1.44, 0);
    const standPole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.38, 10), brassGoldMat);
    standPole.position.set(0.85, 1.28, 0);
    buffet.add(bufBody, bufTop, teapot, cakeStand1, cakeStand2, standPole);
    registerPreset('indoor', 'preset_1f_buffet', 'preset_buffet', buffet);
    indoor1fGroup.add(buffet);

    // Sculpted 6-seat European Banquet Table Set
    const banquet = buildBanquetTableSet(
      mahoganyMat,
      creamLinenMat,
      velvetRoseMat,
      brassGoldMat,
      warmLampMat
    );
    banquet.position.set(9.45, 0, -3.6);
    registerPreset('indoor', 'preset_1f_banquet', 'preset_banquet_table', banquet);
    indoor1fGroup.add(banquet);

    // European Open Kitchen Range, Copper Cookware & Marble Pastry Prep Island (South Dining Wing!)
    const kitchenSet = buildEuropeanKitchenSet(
      trimIvoryMat,
      mahoganyMat,
      warmOakMat,
      velvetRoseMat,
      brassGoldMat,
      wroughtIronMat,
      warmLampMat,
      warmHaloMat
    );
    indoor1fGroup.add(kitchenSet);

    // --- PARLOR / LOUNGE HEROES ---
    // Sculpted Limestone & Rose-Marble Hearth Fireplace on West Wall (x = -13.1, z = 3.6)
    const hearth = new THREE.Group();
    hearth.position.set(-13.1, 0, 3.6);
    hearth.rotation.y = Math.PI / 2;
    const hBase = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.16, 1.25), trimIvoryMat);
    hBase.position.set(0, 0.08, 0.25);
    const hBody = new THREE.Mesh(new THREE.BoxGeometry(2.7, 1.75, 0.85), trimIvoryMat);
    hBody.position.set(0, 0.96, 0);
    const hMantel = new THREE.Mesh(new THREE.BoxGeometry(3.05, 0.18, 1.05), trimIvoryMat);
    hMantel.position.set(0, 1.88, 0.06);
    const hChimney = new THREE.Mesh(new THREE.BoxGeometry(1.95, 1.9, 0.65), creamPlasterMat);
    hChimney.position.set(0, 2.85, -0.06);
    const firebox = new THREE.Mesh(
      new THREE.BoxGeometry(1.42, 1.08, 0.56),
      new THREE.MeshStandardMaterial({ color: '#281F1D', roughness: 0.95 })
    );
    firebox.position.set(0, 0.68, 0.2);
    const emberMat = new THREE.MeshStandardMaterial({
      color: '#FF8A38',
      emissive: '#FF5B1F',
      emissiveIntensity: 1.65,
      roughness: 0.4,
    });
    const embers = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), emberMat);
    embers.scale.set(1.6, 0.72, 0.9);
    embers.position.set(0, 0.36, 0.26);
    const mantelClock = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.18, 14), brassGoldMat);
    mantelClock.rotation.x = Math.PI / 2;
    mantelClock.position.set(0, 2.18, 0.15);
    const landscape = buildFramedPainting(1.35, 0.95, '#D7E5EE', '#88A679', brassGoldMat);
    landscape.position.set(0, 2.95, 0.3);
    hearth.add(hBase, hBody, hMantel, hChimney, firebox, embers, mantelClock, landscape);
    indoor1fGroup.add(hearth);

    const hearthLight = new THREE.PointLight('#FF8836', 1.6, 10.2, 1.8);
    hearthLight.position.set(-11.7, 1.25, 3.6);
    addLampHalo(indoor1fGroup, -12.82, 0.52, 3.6, 0.58, warmHaloMat);
    indoor1fGroup.add(hearthLight);
    flickerLights.push(hearthLight);

    // Tall sunlit Parlor Window on West Wall south of fireplace
    const parlorWin = buildInteriorArchedWindow(
      1.85,
      2.1,
      interiorWinGlassMat,
      trimIvoryMat,
      curtainBlushMat,
      brassGoldMat
    );
    parlorWin.rotation.y = Math.PI / 2;
    parlorWin.position.set(-13.42, 1.25, 6.9);
    indoor1fGroup.add(parlorWin);

    // Cozy Fireside Sofa Lounge + Coffee Table + Spinning Vintage Vinyl Record Player Console!
    const parlorLounge = buildParlorSofaAndVinylSet(
      trimIvoryMat,
      mahoganyMat,
      warmOakMat,
      velvetRoseMat,
      creamLinenMat,
      brassGoldMat,
      warmLampMat,
      warmHaloMat,
      orreryRings,
      (presetId, itemId, obj) => registerPreset('indoor', presetId, itemId, obj)
    );
    indoor1fGroup.add(parlorLounge);

    // --- STUDY HEROES (典藏書房) ---
    // Floor-to-ceiling Mahogany Bookcase along North Wall & West Wall
    const northBookcase = buildLibraryBookcaseWall(4.3, 3.05, mahoganyMat, brassGoldMat);
    northBookcase.position.set(-7.6, 0, -8.72);
    indoor1fGroup.add(northBookcase);

    const westBookcase = buildLibraryBookcaseWall(3.8, 3.05, mahoganyMat, brassGoldMat);
    westBookcase.rotation.y = Math.PI / 2;
    westBookcase.position.set(-13.22, 0, -3.2);
    indoor1fGroup.add(westBookcase);

    // Carved Scholar's Writing Desk + Antique Globe + Green Banker's Lamp
    const desk = new THREE.Group();
    desk.position.set(-7.3, 0, -7.2);
    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.12, 1.0), mahoganyMat);
    deskTop.position.y = 0.84;
    const leatherInlay = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.02, 0.72),
      new THREE.MeshStandardMaterial({ color: '#395C4E', roughness: 0.72 })
    );
    leatherInlay.position.y = 0.91;
    for (const sx of [-0.72, 0.72]) {
      const ped = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.8, 0.88), mahoganyMat);
      ped.position.set(sx, 0.4, 0);
      desk.add(ped);
    }
    // Classic Green Banker's Lamp
    const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.36, 10), brassGoldMat);
    lampBase.position.set(-0.62, 1.08, -0.2);
    const lampShade = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.14, 0.18),
      new THREE.MeshStandardMaterial({
        color: '#2F8A64',
        emissive: '#3AA87A',
        emissiveIntensity: 0.75,
        roughness: 0.25,
      })
    );
    lampShade.position.set(-0.62, 1.28, -0.2);
    // Antique Terrestrial Globe on stand
    const globeStand = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.12, 0.24, 10), brassGoldMat);
    globeStand.position.set(0.68, 1.02, -0.15);
    const globeBall = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 14, 12),
      new THREE.MeshStandardMaterial({ color: '#86B3BE', roughness: 0.48 })
    );
    globeBall.position.set(0.68, 1.28, -0.15);
    const globeArc = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.02, 8, 20, Math.PI), brassGoldMat);
    globeArc.position.set(0.68, 1.28, -0.15);
    globeArc.rotation.z = -0.35;
    desk.add(deskTop, leatherInlay, lampBase, lampShade, globeStand, globeBall, globeArc);
    registerPreset('indoor', 'preset_1f_study_desk', 'preset_study_desk', desk);
    indoor1fGroup.add(desk);

    // SECRET DESCENDING STONE STAIRCASE TO B1 (NW corner of Study, x = -11.4, z = -7.2)
    const cellarStairs = new THREE.Group();
    cellarStairs.position.set(-11.4, 0, -7.2);
    const stoneRimMat = new THREE.MeshStandardMaterial({
      map: textures.basementStoneMap,
      roughness: 0.85,
    });
    const deepVoidMat = new THREE.MeshStandardMaterial({ color: '#141320', roughness: 0.95 });
    const arcaneGlowMat = new THREE.MeshStandardMaterial({
      color: '#B8A8FF',
      emissive: '#7E6EF2',
      emissiveIntensity: 1.4,
      roughness: 0.2,
    });
    // Carved stone surround + recessed dark pit + descending steps
    const pit = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.06, 2.2), deepVoidMat);
    pit.position.set(0, 0.02, 0);
    for (let s = 0; s < 5; s++) {
      const step = new THREE.Mesh(
        new THREE.BoxGeometry(1.72, 0.12, 0.36),
        stoneRimMat
      );
      step.position.set(0, 0.06 - s * 0.02, 0.72 - s * 0.34);
      cellarStairs.add(step);
    }
    // Wrought-iron gothic archway + mysterious violet-blue beacon lantern!
    for (const sx of [-1.05, 1.05]) {
      const railWall = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.82, 2.3), stoneRimMat);
      railWall.position.set(sx, 0.41, 0);
      const ironPost = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.65, 8), wroughtIronMat);
      ironPost.position.set(sx, 0.85, -1.0);
      cellarStairs.add(railWall, ironPost);
    }
    const archTop = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.08, 8, 22, Math.PI), wroughtIronMat);
    archTop.position.set(0, 1.68, -1.0);
    const secretLantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), arcaneGlowMat);
    secretLantern.position.set(0, 2.38, -0.95);
    cellarStairs.add(pit, archTop, secretLantern);
    indoor1fGroup.add(cellarStairs);

    const secretHintLight = new THREE.PointLight('#9C82FF', 3.8, 8.5, 1.85);
    secretHintLight.position.set(-11.4, 2.25, -6.5);
    addLampHalo(indoor1fGroup, -11.4, 2.38, -8.15, 0.45, arcaneHaloMat);
    indoor1fGroup.add(secretHintLight);

    // Wall sconces + focused fixture-anchored golden pools on 1F (unlit corners fall into cozy shadow at night!)
    for (const [sx, sy, sz] of [
      [-1.9, 2.8, -8.8],
      [1.9, 2.8, -8.8],
      [6.8, 2.8, -8.8],
      [12.1, 2.8, -8.8],
      [-13.25, 2.8, 1.0],
    ]) {
      const sc = buildWallSconce(brassGoldMat, warmLampMat, warmHaloMat);
      sc.position.set(sx, sy, sz);
      if (sx < -13) sc.rotation.y = Math.PI / 2;
      indoor1fGroup.add(sc);
    }
    // Dining table candelabra soft halos
    addLampHalo(indoor1fGroup, 9.45, 1.32, -4.32, 0.36, warmHaloMat);
    addLampHalo(indoor1fGroup, 9.45, 1.32, -2.88, 0.36, warmHaloMat);
    // Study desk banker's lamp soft halo
    addLampHalo(indoor1fGroup, -7.92, 1.24, -7.4, 0.42, warmHaloMat);

    // Physically anchored fixture lights (tight radius + higher decay for dramatic chiaroscuro night lighting!)
    const f1LightSpecs: [number, number, number, string, number, number, number?][] = [
      // Grand Staircase twin crystal globes
      [0, 2.25, -5.25, '#FFBA5E', 10.5, 1.85],
      // Front entrance pillar lanterns
      [0, 2.1, 7.65, '#FFC06A', 8.8, 1.9],
      // Banquet table candlelight pool
      [9.45, 2.15, -3.6, '#FFB352', 9.8, 1.85],
      // Dining north wall sconces grazing sideboard
      [9.45, 2.85, -8.1, '#FFC474', 7.6, 1.95],
      // Open Kitchen range & marble island warm pendant glow
      [8.35, 2.35, 5.55, '#FFBC66', 9.2, 1.85],
      // Parlor cozy sofa side-table lamp glow
      [-7.4, 2.0, 6.9, '#FFBC68', 8.0, 1.9, 0.72],
      // Parlor far-left window corner standing floor lamp glow
      [-11.85, 2.25, 7.55, '#FFBA60', 9.0, 1.85, 0.92],
      // Parlor vintage vinyl console warm sconce spotlight
      [-11.8, 2.15, 0.85, '#FFC576', 6.4, 1.95, 0.58],
      // Study scholar's writing desk lamp
      [-7.85, 1.85, -7.1, '#FFC972', 7.8, 1.95],
    ];
    for (const [lx, ly, lz, color, dist, decay, scale] of f1LightSpecs) {
      const pt = new THREE.PointLight(color, 0.35, dist, decay);
      pt.position.set(lx, ly, lz);
      if (scale !== undefined) pt.userData.lightScale = scale;
      indoor1fGroup.add(pt);
      lights1f.push(pt);
    }

    // 1F Portals (invisible clickable hitboxes — no floating floor rings!)
    const portals1f: PortalPoint[] = [
      {
        id: 'portal_exit_outdoor',
        pos: new THREE.Vector3(0, 0, 7.7),
        targetMap: 'outdoor',
        targetSpawn: { x: 0, z: -6.2 },
        label: '回到戶外庭園',
        actionLabel: '離開大宅',
        shortTitle: '大宅正門',
      },
      {
        id: 'portal_1f_to_2f',
        pos: new THREE.Vector3(0, 0, -4.65),
        targetMap: 'indoor_2f',
        targetSpawn: { x: -3.75, z: 1.0 },
        label: '上二樓（走廊與客房）',
        actionLabel: '走上二樓',
        shortTitle: '大廳階梯',
      },
      {
        id: 'portal_study_to_b1',
        pos: new THREE.Vector3(-11.2, 0, -5.4),
        targetMap: 'indoor_b1',
        targetSpawn: { x: -9.6, z: -2.2 },
        label: '下樓（神秘地下室）',
        actionLabel: '前往地下室',
        shortTitle: '書房密道階梯',
      },
    ];
    buildPortalHitbox(portals1f[0], interactables1f, indoor1fGroup, [2.8, 1.8, 1.6]);
    buildPortalHitbox(portals1f[1], interactables1f, indoor1fGroup, [3.2, 2.4, 2.4]);
    buildPortalHitbox(portals1f[2], interactables1f, indoor1fGroup, [2.4, 2.2, 2.4]);

    enableInteriorShadows(indoor1fGroup);

    // =========================================================================
    // FLOOR 2: 莊園大宅 2F (二樓長廊 + 3間客房 + 1間豪華主臥室)
    // =========================================================================
    {
      const wallH2 = 3.65;

      // Foundation slabs matching the L-shaped 2F manor silhouette (Gallery+3 Guest Rooms + deep Master Suite)
      const f2Left = new THREE.Mesh(
        new THREE.BoxGeometry(20.9, 0.56, 13.4),
        new THREE.MeshStandardMaterial({ color: '#D7C4B4', roughness: 0.86 })
      );
      f2Left.position.set(-4.15, -0.32, -1.85);
      const f2Right = new THREE.Mesh(
        new THREE.BoxGeometry(8.9, 0.56, 17.2),
        new THREE.MeshStandardMaterial({ color: '#D7C4B4', roughness: 0.86 })
      );
      f2Right.position.set(10.125, -0.32, 0);
      indoor2fGroup.add(f2Left, f2Right);

      // Floors
      const leftMainFloor = new THREE.Mesh(new THREE.BoxGeometry(20.25, 0.08, 12.75), oakFloorMat);
      leftMainFloor.position.set(-4.125, -0.04, -1.875);
      const masterFloor = new THREE.Mesh(new THREE.BoxGeometry(8.25, 0.08, 16.5), marbleMat);
      masterFloor.position.set(10.125, -0.04, 0);
      indoor2fGroup.add(leftMainFloor, masterFloor);

      // Gallery Corridor plush crimson-rose runner carpet
      const hallRunner = new THREE.Mesh(new THREE.BoxGeometry(17.5, 0.028, 2.1), velvetRoseMat);
      hallRunner.position.set(-4.3, 0.014, 0.8);
      hallRunner.userData.noShadowCast = true;
      const hallRunnerTrim = new THREE.Mesh(new THREE.BoxGeometry(17.7, 0.02, 2.3), brassGoldMat);
      hallRunnerTrim.position.set(-4.3, 0.01, 0.8);
      hallRunnerTrim.userData.noShadowCast = true;
      indoor2fGroup.add(hallRunner, hallRunnerTrim);

      // Full-height North Back Wall (x: -14.25..+14.25, z = -8.25) & West Back Wall (x = -14.25, z: -8.25..+4.5)
      const nWall2 = new THREE.Mesh(new THREE.BoxGeometry(28.9, wallH2, 0.36), creamPlasterMat);
      nWall2.position.set(0, wallH2 / 2, -8.43);
      const nDado2 = new THREE.Mesh(new THREE.BoxGeometry(28.7, 1.1, 0.42), wainscotCreamMat);
      nDado2.position.set(0, 0.55, -8.39);
      const nCornice2 = new THREE.Mesh(new THREE.BoxGeometry(29.1, 0.2, 0.54), trimIvoryMat);
      nCornice2.position.set(0, wallH2 + 0.06, -8.39);

      const wWall2 = new THREE.Mesh(new THREE.BoxGeometry(0.36, wallH2, 13.1), creamPlasterMat);
      wWall2.position.set(-14.43, wallH2 / 2, -1.875);
      const wDado2 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.1, 13.0), wainscotCreamMat);
      wDado2.position.set(-14.39, 0.55, -1.875);
      const wCornice2 = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.2, 13.3), trimIvoryMat);
      wCornice2.position.set(-14.39, wallH2 + 0.06, -1.875);

      // Cutaway low borders on South & East outer edges
      const sBorderLeft = new THREE.Mesh(new THREE.BoxGeometry(20.6, 0.34, 0.34), trimIvoryMat);
      sBorderLeft.position.set(-4.125, 0.17, 4.65);
      const sBorderMaster = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.34, 0.34), trimIvoryMat);
      sBorderMaster.position.set(10.125, 0.17, 8.4);
      const eBorderMaster = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 16.9), trimIvoryMat);
      eBorderMaster.position.set(14.4, 0.17, 0);
      const masterSouthWestReturn = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 4.0), trimIvoryMat);
      masterSouthWestReturn.position.set(6.0, 0.17, 6.4);
      indoor2fGroup.add(
        nWall2,
        nDado2,
        nCornice2,
        wWall2,
        wDado2,
        wCornice2,
        sBorderLeft,
        sBorderMaster,
        eBorderMaster,
        masterSouthWestReturn
      );

      // Colored Accent Back Wall Panels for the 3 distinct Guest Rooms + Master Suite
      const guestPanelConfigs: { x: number; w: number; mat: THREE.Material }[] = [
        { x: -10.875, w: 6.5, mat: blushWallMat },
        { x: -4.125, w: 6.5, mat: sageWallMat },
        { x: 2.625, w: 6.5, mat: azureWallMat },
        { x: 10.125, w: 8.0, mat: blushWallMat },
      ];
      for (const p of guestPanelConfigs) {
        const panel = new THREE.Mesh(new THREE.BoxGeometry(p.w, 2.35, 0.06), p.mat);
        panel.position.set(p.x, 2.3, -8.22);
        indoor2fGroup.add(panel);
      }

      const archLight2f: ArchLightSpec = {
        glowMat: warmLampMat,
        haloMat: warmHaloMat,
        lightColor: '#FFBF6B',
        lightList: lights2f,
        scale: 0.42,
      };
      // Interior Partition Walls on 2F (clean T-junction clearances — zero cap overlap!)
      // 1) Row of 3 Guest Room front walls along z = -1.5 with arched doorways + center arch lamps
      indoor2fGroup.add(
        buildArchedPartitionZ(-1.5, -14.24, -7.5, -12.1, -9.5, {
          wall: blushWallMat,
          wainscot: wainscotCreamMat,
          trim: trimIvoryMat,
          gold: brassGoldMat,
        }, false, 1.6, archLight2f)
      );
      indoor2fGroup.add(
        buildArchedPartitionZ(-1.5, -7.5, -0.75, -5.5, -2.9, {
          wall: sageWallMat,
          wainscot: wainscotCreamMat,
          trim: trimIvoryMat,
          gold: brassGoldMat,
        }, false, 1.6, archLight2f)
      );
      indoor2fGroup.add(
        buildArchedPartitionZ(-1.5, -0.75, 5.82, 1.3, 3.9, {
          wall: azureWallMat,
          wainscot: wainscotCreamMat,
          trim: trimIvoryMat,
          gold: brassGoldMat,
        }, false, 1.6, archLight2f)
      );
      // 2) Solid cutaway dividers between the 3 Guest Rooms (stop flush behind z = -1.5 wall)
      for (const divX of [-7.5, -0.75]) {
        const div = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.6, 6.52), creamPlasterMat);
        div.position.set(divX, 0.8, -4.96);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.12, 6.52), trimIvoryMat);
        cap.position.set(divX, 1.65, -4.96);
        indoor2fGroup.add(div, cap);
      }
      // 3) Master Suite partition wall at x = +6.0 (z: -8.12..+4.4) with grand double archway at z: -0.2..+3.0!
      indoor2fGroup.add(
        buildArchedPartitionX(6.0, -8.12, 4.4, -0.2, 3.0, partMats, false, undefined, archLight2f)
      );

      // --- 3 THEMED GUEST ROOMS ---
      const guestSpecs: {
        cx: number;
        kind: 'rose' | 'botanical' | 'azure';
        rugHex: string;
        curtainMat: THREE.Material;
        wood: THREE.Material;
      }[] = [
        { cx: -10.85, kind: 'rose', rugHex: '#F3CED8', curtainMat: curtainBlushMat, wood: trimIvoryMat },
        { cx: -4.15, kind: 'botanical', rugHex: '#D3E2CA', curtainMat: curtainSageMat, wood: warmOakMat },
        { cx: 2.55, kind: 'azure', rugHex: '#CBE0EE', curtainMat: curtainAzureMat, wood: trimIvoryMat },
      ];

      for (const gSpec of guestSpecs) {
        // Arched window centered on North wall
        const win = buildInteriorArchedWindow(
          1.75,
          1.95,
          interiorWinGlassMat,
          trimIvoryMat,
          gSpec.curtainMat,
          brassGoldMat
        );
        win.position.set(gSpec.cx, 1.38, -8.18);
        indoor2fGroup.add(win);

        // Guest Bed + Nightstand + Porcelain Lamp + Cozy Circular Rug
        const bed = buildGuestOrMasterBed(gSpec.kind, gSpec.wood, brassGoldMat);
        bed.position.set(gSpec.cx - 0.15, 0, -6.5);
        registerPreset(
          'indoor_2f',
          `preset_2f_${gSpec.kind}_bed`,
          `preset_${gSpec.kind}_bed`,
          bed
        );
        indoor2fGroup.add(bed);

        const ns = new THREE.Group();
        ns.position.set(gSpec.cx + 1.15, 0, -7.2);
        const nsBody = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.62, 0.52), gSpec.wood);
        nsBody.position.y = 0.31;
        const lampS = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.24, 10), brassGoldMat);
        lampS.position.y = 0.74;
        const lampB = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.22, 12), warmLampMat);
        lampB.position.y = 0.94;
        addLampHalo(ns, 0, 0.96, 0, 0.36, warmHaloMat);
        ns.add(nsBody, lampS, lampB);
        registerPreset(
          'indoor_2f',
          `preset_2f_${gSpec.kind}_ns`,
          gSpec.kind === 'botanical' ? 'preset_guest_ns_oak' : 'preset_guest_ns_ivory',
          ns
        );
        indoor2fGroup.add(ns);

        const rug = new THREE.Mesh(
          new THREE.CylinderGeometry(1.55, 1.6, 0.025, 24),
          new THREE.MeshStandardMaterial({ color: gSpec.rugHex, roughness: 0.92 })
        );
        rug.position.set(gSpec.cx, 0.012, -3.5);
        rug.userData.noShadowCast = true;
        registerPreset(
          'indoor_2f',
          `preset_2f_${gSpec.kind}_rug`,
          `preset_${gSpec.kind}_rug`,
          rug
        );
        indoor2fGroup.add(rug);
      }

      // --- MASTER BEDROOM SUITE HEROES (x: 6.0..14.25, z: -8.25..+8.25) ---
      for (const mwx of [8.2, 12.1]) {
        const mWin = buildInteriorArchedWindow(
          1.85,
          2.1,
          interiorWinGlassMat,
          trimIvoryMat,
          curtainBlushMat,
          brassGoldMat
        );
        mWin.position.set(mwx, 1.35, -8.18);
        indoor2fGroup.add(mWin);
      }

      // Royal Four-Poster Canopy Bed + Twin Marble Nightstands + Crystal Lamps
      const masterBed = buildGuestOrMasterBed('master', trimIvoryMat, brassGoldMat);
      masterBed.position.set(10.15, 0, -6.3);
      registerPreset('indoor_2f', 'preset_2f_master_bed', 'preset_master_bed', masterBed);
      indoor2fGroup.add(masterBed);
      for (const s of [-1, 1]) {
        const mNs = new THREE.Group();
        mNs.position.set(10.15 + s * 1.95, 0, -7.1);
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.68, 0.6), trimIvoryMat);
        body.position.y = 0.34;
        const top = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.06, 0.66), brassGoldMat);
        top.position.y = 0.7;
        const globe = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), warmLampMat);
        globe.position.y = 0.98;
        addLampHalo(mNs, 0, 0.98, 0, 0.42, warmHaloMat);
        mNs.add(body, top, globe);
        registerPreset(
          'indoor_2f',
          s < 0 ? 'preset_2f_master_ns_l' : 'preset_2f_master_ns_r',
          'preset_master_ns',
          mNs
        );
        indoor2fGroup.add(mNs);
      }

      // Ornate Victorian Vanity Dressing Table + Tri-fold Gilded Mirror + Velvet Stool (East side)
      const vanity = new THREE.Group();
      vanity.position.set(13.0, 0, -0.5);
      vanity.rotation.y = -Math.PI / 2;
      const vTop = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.1, 0.72), trimIvoryMat);
      vTop.position.y = 0.82;
      for (const sx of [-0.72, 0.72]) {
        const drawer = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.78, 0.64), trimIvoryMat);
        drawer.position.set(sx, 0.39, 0);
        vanity.add(drawer);
      }
      const mirFrame = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.15, 0.08), brassGoldMat);
      mirFrame.position.set(0, 1.48, -0.26);
      const mirGlass = new THREE.Mesh(
        new THREE.BoxGeometry(0.92, 1.0, 0.09),
        new THREE.MeshStandardMaterial({ color: '#C6DDEA', roughness: 0.08, metalness: 0.75 })
      );
      mirGlass.position.set(0, 1.48, -0.25);
      const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.48, 14), velvetRoseMat);
      stool.position.set(0, 0.24, 0.62);
      // Delicate tabletop brass lamp on Master Vanity
      const vLampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.06, 0.24, 10), brassGoldMat);
      vLampStem.position.set(-0.74, 0.99, -0.08);
      const vLampOrb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), warmLampMat);
      vLampOrb.position.set(-0.74, 1.18, -0.08);
      addLampHalo(vanity, -0.74, 1.18, -0.08, 0.34, warmHaloMat);
      vanity.add(vTop, mirFrame, mirGlass, stool, vLampStem, vLampOrb);
      registerPreset('indoor_2f', 'preset_2f_master_vanity', 'preset_master_vanity', vanity);
      indoor2fGroup.add(vanity);

      // Plush Master Suite Tapestry Medallion Rug framing the south-west sitting lounge!
      const masterRugGroup = new THREE.Group();
      masterRugGroup.position.set(9.65, 0, 4.7);
      const mRug = new THREE.Mesh(
        new THREE.CylinderGeometry(2.65, 2.7, 0.028, 36),
        new THREE.MeshStandardMaterial({ color: '#EBBAC6', roughness: 0.9 })
      );
      mRug.position.set(0, 0.014, 0);
      mRug.userData.noShadowCast = true;
      const mRugIn = new THREE.Mesh(
        new THREE.CylinderGeometry(2.15, 2.15, 0.032, 36),
        new THREE.MeshStandardMaterial({ color: '#FAF2EE', roughness: 0.9 })
      );
      mRugIn.position.set(0, 0.016, 0);
      mRugIn.userData.noShadowCast = true;
      masterRugGroup.add(mRug, mRugIn);
      registerPreset('indoor_2f', 'preset_2f_master_rug', 'preset_master_rug', masterRugGroup);
      indoor2fGroup.add(masterRugGroup);

      // Master Suite Royal Sitting Lounge (Tufted Loveseat + Oval Tea Table + Ottoman + Standing Floor Lamp!)
      const masterLounge = buildMasterLoungeSet(
        trimIvoryMat,
        velvetRoseMat,
        creamLinenMat,
        brassGoldMat,
        warmLampMat,
        warmHaloMat,
        (presetId, itemId, obj) => registerPreset('indoor_2f', presetId, itemId, obj)
      );
      indoor2fGroup.add(masterLounge);

      // --- 2F GRAND DESCENDING STAIRWELL (at Corridor South-Center, x = -3.75, z = +3.55) ---
      const stairwell2f = new THREE.Group();
      stairwell2f.position.set(-3.75, 0, 3.55);
      const wellPit = new THREE.Mesh(
        new THREE.BoxGeometry(3.4, 0.06, 1.35),
        new THREE.MeshStandardMaterial({ color: '#4A3832', roughness: 0.9 })
      );
      wellPit.position.y = 0.02;
      stairwell2f.add(wellPit);
      for (let i = 0; i < 4; i++) {
        const sMesh = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.12, 0.28), trimIvoryMat);
        sMesh.position.set(0, 0.05 - i * 0.015, -0.45 + i * 0.3);
        const sRug = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.13, 0.26), velvetRoseMat);
        sRug.position.set(0, 0.055 - i * 0.015, -0.45 + i * 0.3);
        stairwell2f.add(sMesh, sRug);
      }
      // Carved balustrade framing left, right & back edge of the stairwell
      for (const sx of [-1.72, 1.72]) {
        const post = createTurnedColumn(1.15, 0.12, trimIvoryMat, brassGoldMat);
        post.position.set(sx, 0, -0.68);
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 1.4), mahoganyMat);
        rail.position.set(sx, 0.92, 0);
        const globe = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), warmLampMat);
        globe.position.set(sx, 1.3, -0.68);
        addLampHalo(stairwell2f, sx, 1.3, -0.68, 0.42, warmHaloMat);
        stairwell2f.add(post, rail, globe);
      }
      indoor2fGroup.add(stairwell2f);

      // Portrait paintings along West Corridor Wall
      const p1 = buildFramedPainting(1.2, 1.5, '#F5DEE4', '#B97A8F', brassGoldMat);
      p1.rotation.y = Math.PI / 2;
      p1.position.set(-14.22, 2.25, 1.2);
      indoor2fGroup.add(p1);

      // Focused bedside, stairwell & Master Lounge lamp pools on 2F
      const f2LightSpecs: [number, number, number, string, number, number, number?][] = [
        // 2F descending stairwell twin crystal globes
        [-3.75, 1.95, 2.55, '#FFBA5E', 9.2, 1.9],
        // Rose guest room bedside lamp
        [-9.7, 1.6, -6.9, '#FFBD74', 7.4, 1.95],
        // Botanical guest room bedside lamp
        [-3.0, 1.6, -6.9, '#FFC270', 7.4, 1.95],
        // Azure guest room bedside lamp
        [3.7, 1.6, -6.9, '#FFC97E', 7.4, 1.95],
        // Master suite twin bedside crystal lamps
        [10.15, 1.85, -6.8, '#FFBA60', 9.5, 1.85],
        // Master suite sitting lounge standing floor lamp & tea table candlelight
        [8.45, 2.2, 5.45, '#FFB85C', 9.8, 1.82, 1.05],
        // Master vanity gentle accent glow
        [12.35, 1.75, -0.25, '#FFC578', 6.4, 1.95, 0.55],
      ];
      for (const [lx, ly, lz, color, dist, decay, scale] of f2LightSpecs) {
        const pt = new THREE.PointLight(color, 0.35, dist, decay);
        pt.position.set(lx, ly, lz);
        if (scale !== undefined) pt.userData.lightScale = scale;
        indoor2fGroup.add(pt);
        lights2f.push(pt);
      }

      const portals2f: PortalPoint[] = [
        {
          id: 'portal_2f_to_1f',
          pos: new THREE.Vector3(-3.75, 0, 2.35),
          targetMap: 'indoor',
          targetSpawn: { x: 0, z: -3.6 },
          label: '下樓（回一樓大廳）',
          actionLabel: '返回一樓',
          shortTitle: '二樓階梯',
        },
      ];
      buildPortalHitbox(portals2f[0], interactables2f, indoor2fGroup, [3.0, 2.0, 2.0]);

      enableInteriorShadows(indoor2fGroup);

      // =========================================================================
      // FLOOR B1: 莊園大宅 B1 (神秘地下室：綜合區 + 秘藏星象密室)
      // =========================================================================
      {
        const WB = 25.5;
        const DB = 15.0;
        const wallHB = 3.8;

        const stoneWallMat = new THREE.MeshStandardMaterial({
          map: textures.basementStoneMap,
          color: '#C6C4DC',
          roughness: 0.86,
        });
        const stoneFloorMat = new THREE.MeshStandardMaterial({
          map: textures.basementStoneMap,
          color: '#B2B0C8',
          roughness: 0.72,
          metalness: 0.08,
        });
        const arcaneSlateFloorMat = new THREE.MeshStandardMaterial({
          map: textures.basementStoneMap,
          color: '#8E94C4',
          roughness: 0.52,
          metalness: 0.16,
        });
        const stoneTrimMat = new THREE.MeshStandardMaterial({
          color: '#7C7996',
          roughness: 0.78,
        });
        const crystalLavenderMat = new THREE.MeshStandardMaterial({
          color: '#C7B8FF',
          emissive: '#8A6EFF',
          emissiveIntensity: 1.55,
          roughness: 0.18,
          metalness: 0.25,
        });
        const crystalCyanMat = new THREE.MeshStandardMaterial({
          color: '#A5F0FF',
          emissive: '#4DC4E6',
          emissiveIntensity: 1.45,
          roughness: 0.16,
          metalness: 0.25,
        });
        const torchFlameMat = new THREE.MeshStandardMaterial({
          color: '#FFD78A',
          emissive: '#FF9233',
          emissiveIntensity: 1.9,
          roughness: 0.25,
        });

        // Subterranean carved stone foundation
        const bFound = new THREE.Mesh(
          new THREE.BoxGeometry(WB + 0.9, 0.65, DB + 0.9),
          new THREE.MeshStandardMaterial({ color: '#242334', roughness: 0.92 })
        );
        bFound.position.set(0, -0.36, 0);
        indoorB1Group.add(bFound);

        // Room 1 Floor: Multi-purpose Vault (x: -12.75..+2.25)
        const vaultFloor = new THREE.Mesh(new THREE.BoxGeometry(15.0, 0.08, DB), stoneFloorMat);
        vaultFloor.position.set(-5.25, -0.04, 0);
        // Room 2 Floor: Secret Arcane Chamber (x: +2.25..+12.75)
        const chamberFloor = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.08, DB), arcaneSlateFloorMat);
        chamberFloor.position.set(7.5, -0.04, 0);
        indoorB1Group.add(vaultFloor, chamberFloor);

        // Glowing Golden-Starlight Celestial Floor Inlay in Secret Chamber!
        for (const [rIn, rOut] of [
          [2.55, 2.7],
          [1.65, 1.74],
        ]) {
          const ring = new THREE.Mesh(
            new THREE.RingGeometry(rIn, rOut, 40),
            new THREE.MeshStandardMaterial({
              color: '#E5C67E',
              emissive: '#B89042',
              emissiveIntensity: 0.55,
              roughness: 0.32,
              metalness: 0.72,
              polygonOffset: true,
              polygonOffsetFactor: -1,
            })
          );
          ring.rotation.x = -Math.PI / 2;
          ring.position.set(7.8, 0.015, 1.4);
          ring.userData.noShadowCast = true;
          indoorB1Group.add(ring);
        }

        // Full-height North & West Subterranean Vault Walls with Gothic Stone Buttress Ribs!
        const nWallB = new THREE.Mesh(new THREE.BoxGeometry(WB + 0.4, wallHB, 0.42), stoneWallMat);
        nWallB.position.set(0, wallHB / 2, -DB / 2 - 0.21);
        const wWallB = new THREE.Mesh(new THREE.BoxGeometry(0.42, wallHB, DB + 0.4), stoneWallMat);
        wWallB.position.set(-WB / 2 - 0.21, wallHB / 2, 0);
        const sBorderB = new THREE.Mesh(new THREE.BoxGeometry(WB + 0.5, 0.38, 0.38), stoneTrimMat);
        sBorderB.position.set(0, 0.19, DB / 2 + 0.16);
        const eBorderB = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, DB + 0.5), stoneTrimMat);
        eBorderB.position.set(WB / 2 + 0.16, 0.19, 0);
        indoorB1Group.add(nWallB, wWallB, sBorderB, eBorderB);

        // Gothic stone pilasters + wall torches along North & West walls
        for (const bx of [-10.8, -6.2, -1.6, 4.6, 10.6]) {
          const pil = new THREE.Mesh(new THREE.BoxGeometry(0.55, wallHB + 0.1, 0.55), stoneTrimMat);
          pil.position.set(bx, wallHB / 2, -DB / 2 + 0.06);
          const torchBracket = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.36, 8), wroughtIronMat);
          torchBracket.position.set(bx, 2.35, -DB / 2 + 0.42);
          const flame = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.26, 8), torchFlameMat);
          flame.position.set(bx, 2.64, -DB / 2 + 0.42);
          indoorB1Group.add(pil, torchBracket, flame);
        }

        // Dramatic Stone & Wrought-Iron Partition Wall between Vault & Secret Chamber (x = +2.25) with arcane arch lantern
        indoorB1Group.add(
          buildArchedPartitionX(
            2.25,
            -7.32,
            7.32,
            -1.75,
            2.15,
            {
              wall: stoneWallMat,
              wainscot: stoneTrimMat,
              trim: stoneTrimMat,
              gold: brassGoldMat,
            },
            false,
            undefined,
            {
              glowMat: crystalLavenderMat,
              haloMat: arcaneHaloMat,
              lightColor: '#B59CFF',
              lightList: lightsB1,
              scale: 0.65,
            }
          )
        );
        // Twin glowing crystal braziers flanking the Secret Chamber entrance!
        for (const bz of [-2.05, 2.45]) {
          const brazier = new THREE.Group();
          brazier.position.set(1.55, 0, bz);
          const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 0.92, 8), wroughtIronMat);
          ped.position.y = 0.46;
          const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.16, 0.22, 8), brassGoldMat);
          bowl.position.y = 1.0;
          const crys = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), crystalLavenderMat);
          crys.position.y = 1.28;
          brazier.add(ped, bowl, crys);
          indoorB1Group.add(brazier);
        }

        // --- ROOM 1 (神秘地下綜合區) HERO PROPS ---
        // 1) Ascending Stone Staircase back to 1F Study (NW corner x = -9.6, z = -6.0)
        const upStairsB1 = new THREE.Group();
        upStairsB1.position.set(-9.6, 0, -5.0);
        for (let i = 0; i < 8; i++) {
          const st = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.24 * (i + 1), 0.34), stoneTrimMat);
          st.position.set(0, 0.12 * (i + 1), -i * 0.3);
          upStairsB1.add(st);
        }
        for (const sx of [-1.28, 1.28]) {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 2.6), wroughtIronMat);
          rail.position.set(sx, 1.45, -1.1);
          rail.rotation.x = 0.65;
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.15, 8), wroughtIronMat);
          post.position.set(sx, 0.58, 0.12);
          const orb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), torchFlameMat);
          orb.position.set(sx, 1.25, 0.12);
          upStairsB1.add(rail, post, orb);
        }
        indoorB1Group.add(upStairsB1);

        // 2) European Vintage Wine Cellar Casks & Bottle Rack (North Vault Wall)
        const cellarArea = new THREE.Group();
        cellarArea.position.set(-2.8, 0, -6.2);
        const rackFrame = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.35, 0.72), mahoganyMat);
        rackFrame.position.set(1.4, 1.18, -0.55);
        cellarArea.add(rackFrame);
        const bottleColors = ['#2C6E49', '#7D283B', '#4B3E78'];
        for (let r = 0; r < 3; r++) {
          for (let c = 0; c < 7; c++) {
            const bMat = new THREE.MeshStandardMaterial({
              color: bottleColors[(r + c) % 3],
              roughness: 0.22,
              metalness: 0.2,
            });
            const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.42, 8), bMat);
            bottle.rotation.x = Math.PI / 2;
            bottle.position.set(0.1 + c * 0.42, 0.55 + r * 0.58, -0.25);
            cellarArea.add(bottle);
          }
        }
        // 3 Banded Oak Wine Casks on wooden cradles
        for (let i = 0; i < 3; i++) {
          const barrel = new THREE.Group();
          barrel.position.set(-2.8 + i * 1.12, 0, -0.1);
          const cradle = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.26, 0.72), mahoganyMat);
          cradle.position.y = 0.13;
          const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.96, 16), warmOakMat);
          drum.rotation.x = Math.PI / 2;
          drum.position.y = 0.62;
          for (const bz of [-0.3, 0.3]) {
            const band = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.028, 8, 18), wroughtIronMat);
            band.position.set(0, 0.62, bz);
            barrel.add(band);
          }
          const spigot = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.18, 8), brassGoldMat);
          spigot.rotation.x = Math.PI / 2;
          spigot.position.set(0, 0.54, 0.54);
          barrel.add(cradle, drum, spigot);
          cellarArea.add(barrel);
        }
        registerPreset('indoor_b1', 'preset_b1_cellar', 'preset_wine_cellar', cellarArea);
        indoorB1Group.add(cellarArea);

        // 3) Alchemy & Relic Research Table + Glowing Crystals + Antique Treasure Chest (West Wall)
        const alchemyStation = new THREE.Group();
        alchemyStation.position.set(-11.4, 0, 1.8);
        alchemyStation.rotation.y = Math.PI / 2;
        const aTop = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.14, 1.05), mahoganyMat);
        aTop.position.y = 0.86;
        for (const sx of [-1.35, 1.35]) {
          const aLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.84, 0.9), mahoganyMat);
          aLeg.position.set(sx, 0.42, 0);
          alchemyStation.add(aLeg);
        }
        // Glowing potion flasks & amethyst crystal cluster on the table
        for (const [fx, fMat] of [
          [-0.85, crystalCyanMat],
          [-0.45, crystalLavenderMat],
          [0.65, crystalCyanMat],
        ] as [number, THREE.Material][]) {
          const flask = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), fMat);
          flask.position.set(fx, 1.06, 0.1);
          const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.18, 8), brassGoldMat);
          neck.position.set(fx, 1.24, 0.1);
          alchemyStation.add(flask, neck);
        }
        // Crystal cluster
        for (let c = 0; c < 4; c++) {
          const shard = new THREE.Mesh(
            new THREE.ConeGeometry(0.11, 0.42 + (c % 2) * 0.16, 6),
            c % 2 === 0 ? crystalLavenderMat : crystalCyanMat
          );
          shard.position.set(0.12 + (c - 1.5) * 0.12, 1.12, -0.1);
          shard.rotation.z = (c - 1.5) * 0.22;
          alchemyStation.add(shard);
        }
        // Brass-bound Antique Treasure Chest beside the alchemy table
        const chest = new THREE.Group();
        chest.position.set(-2.35, 0, 0.1);
        const cBox = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.56, 0.74), mahoganyMat);
        cBox.position.y = 0.28;
        const cLid = new THREE.Mesh(
          new THREE.CylinderGeometry(0.37, 0.37, 1.1, 14, 1, false, 0, Math.PI),
          mahoganyMat
        );
        cLid.rotation.z = Math.PI / 2;
        cLid.position.y = 0.56;
        const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.1), brassGoldMat);
        clasp.position.set(0, 0.52, 0.38);
        chest.add(cBox, cLid, clasp);
        alchemyStation.add(aTop, chest);
        registerPreset('indoor_b1', 'preset_b1_alchemy', 'preset_alchemy_table', alchemyStation);
        indoorB1Group.add(alchemyStation);

        // --- ROOM 2 (秘藏星象密室) HERO PROPS ---
        // 1) Rotating Brass & Moonstone Celestial Orrery Altar!
        const orrery = buildCelestialOrreryAltar(
          stoneTrimMat,
          brassGoldMat,
          crystalCyanMat,
          orreryRings
        );
        orrery.position.set(7.8, 0, -3.9);
        indoorB1Group.add(orrery);

        // 2) Glowing Gothic Stained-Glass Starlight Rose Window on North Secret Chamber Wall
        const roseWin = new THREE.Group();
        roseWin.position.set(7.8, 2.35, -7.35);
        const roseRim = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.14, 10, 28), stoneTrimMat);
        const roseGlass = new THREE.Mesh(
          new THREE.CircleGeometry(1.06, 24),
          new THREE.MeshStandardMaterial({
            color: '#6D68B8',
            emissive: '#4D4796',
            emissiveIntensity: 1.15,
            roughness: 0.22,
          })
        );
        const starCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), crystalCyanMat);
        starCore.position.z = 0.08;
        for (let k = 0; k < 6; k++) {
          const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.1, 0.1), wroughtIronMat);
          spoke.rotation.z = (k / 6) * Math.PI;
          spoke.position.z = 0.06;
          roseWin.add(spoke);
        }
        roseWin.add(roseRim, roseGlass, starCore);
        indoorB1Group.add(roseWin);

        // 3) Illuminated Grimoire Lectern + Tall Crystal Spires in corners of Secret Chamber
        for (const [cx, cz, mat] of [
          [4.2, -6.2, crystalLavenderMat],
          [11.4, -6.2, crystalCyanMat],
        ] as [number, number, THREE.Material][]) {
          const spire = new THREE.Group();
          spire.position.set(cx, 0, cz);
          for (let j = 0; j < 3; j++) {
            const sh = new THREE.Mesh(new THREE.ConeGeometry(0.24 - j * 0.05, 1.15 - j * 0.22, 6), mat);
            sh.position.set((j - 1) * 0.22, (1.15 - j * 0.22) * 0.5, j * 0.1);
            sh.rotation.z = (j - 1) * 0.18;
            spire.add(sh);
          }
          indoorB1Group.add(spire);
        }

        // Atmospheric Subterranean Lighting on B1 (warm flickering torches + arcane crystal pools)
        const bTorch1 = new THREE.PointLight('#FF9C46', 5.6, 13.5, 1.55);
        bTorch1.position.set(-8.6, 2.6, -4.4);
        const bTorch2 = new THREE.PointLight('#FFA852', 5.2, 13.0, 1.55);
        bTorch2.position.set(-2.2, 2.7, -5.6);
        const bArcane1 = new THREE.PointLight('#A68CFF', 5.2, 12.5, 1.55);
        bArcane1.position.set(-10.4, 2.2, 1.8);
        const bArcane2 = new THREE.PointLight('#6CD8FF', 5.8, 14.0, 1.55);
        bArcane2.position.set(7.8, 2.8, -3.6);
        const bChamberWarm = new THREE.PointLight('#A68CFF', 4.6, 12.0, 1.55);
        bChamberWarm.position.set(1.6, 2.0, 0.2);
        indoorB1Group.add(bTorch1, bTorch2, bArcane1, bArcane2, bChamberWarm);
        lightsB1.push(bTorch1, bTorch2, bArcane1, bArcane2, bChamberWarm);
        flickerLights.push(bTorch1, bTorch2);

        const portalsB1: PortalPoint[] = [
          {
            id: 'portal_b1_to_study',
            pos: new THREE.Vector3(-9.6, 0, -4.2),
            targetMap: 'indoor',
            targetSpawn: { x: -10.2, z: -3.6 },
            label: '上樓（回一樓書房）',
            actionLabel: '返回書房',
            shortTitle: '地下石階',
          },
        ];
        buildPortalHitbox(portalsB1[0], interactablesB1, indoorB1Group, [2.6, 2.2, 2.2]);

        enableInteriorShadows(indoorB1Group);

        indoor1fGroup.visible = false;
        indoor2fGroup.visible = false;
        indoorB1Group.visible = false;

        return {
          indoor1fGroup,
          indoor2fGroup,
          indoorB1Group,
          portals1f,
          portals2f,
          portalsB1,
          interactables1f,
          interactables2f,
          interactablesB1,
          workbenchPos1f,
          lights1f,
          lights2f,
          lightsB1,
          flickerLights,
          orreryRings,
          portalRings,
          interiorWindowMaterials,
          lampHaloMaterials,
          presetObjects,
          presetObjectsByMap,
        };
      }
    }
  }
}
