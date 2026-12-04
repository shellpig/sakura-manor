import * as THREE from 'three';
import type { MapId } from '../types';
import { buildManorInterior, type PortalPoint } from './manorInterior';
import { buildEuropeanMansion } from './mansion';
import {
  buildOutdoorWings,
  clampWingObstacles,
  isWingBuildCellClear,
  type BobbingObjectState,
  type SteamPuffState,
} from './outdoorWings';
import type { ProceduralTextures } from './textures';

// Shared outdoor geometry & collision constants (Single Source of Truth)
const WALL_WEST_X = -39.0;
const WALL_EAST_X = 39.0;
const WALL_NORTH_Z = -14.2;
const PLAY_MARGIN = 0.65;

const MANSION_Z = -12.0;
const STREAM_ORIGIN_X = 0;
const STREAM_ORIGIN_Z = 18.8;
const STREAM_ANGLE = 0.13; // radians (east end curves gently north to meet the lakeside pier)
const STREAM_HALF_WIDTH = 2.45;
const STREAM_BANK_MARGIN = 0.72;

const _sinStream = Math.sin(STREAM_ANGLE);
const _cosStream = Math.cos(STREAM_ANGLE);

function getStreamSignedV(x: number, z: number): number {
  const dx = x - STREAM_ORIGIN_X;
  const dz = z - STREAM_ORIGIN_Z;
  return dx * _sinStream + dz * _cosStream;
}

/**
 * Exact outdoor walkable clamp shared by player movement, click-to-walk, and wandering animals.
 * Allows walking right up to the north/west/east estate walls while strictly preventing
 * stepping into the stream or clipping into the 2-story European mansion.
 */
export function clampOutdoorPosition(x: number, z: number): { x: number; z: number } {
  let cx = THREE.MathUtils.clamp(x, WALL_WEST_X + PLAY_MARGIN, WALL_EAST_X - PLAY_MARGIN);
  let cz = THREE.MathUtils.clamp(z, WALL_NORTH_Z + PLAY_MARGIN, 15.6);

  // 1. Keep outside main 2-story European mansion wings + conservatory + turret
  const mMinX = -8.55;
  const mMaxX = 8.55;
  const mFrontZ = -9.15;
  if (cx > mMinX && cx < mMaxX && cz < mFrontZ) {
    const pushFront = mFrontZ - cz;
    const pushLeft = cx - mMinX;
    const pushRight = mMaxX - cx;
    if (pushFront <= pushLeft && pushFront <= pushRight) {
      cz = mFrontZ;
    } else if (pushLeft <= pushRight) {
      cx = mMinX;
    } else {
      cx = mMaxX;
    }
  }

  // 2. Keep outside projecting marble portico steps
  const pMinX = -2.45;
  const pMaxX = 2.45;
  const pFrontZ = -8.05;
  if (cx > pMinX && cx < pMaxX && cz < pFrontZ) {
    const pushFront = pFrontZ - cz;
    const pushLeft = cx - pMinX;
    const pushRight = pMaxX - cx;
    if (pushFront <= pushLeft && pushFront <= pushRight) {
      cz = pFrontZ;
    } else if (pushLeft <= pushRight) {
      cx = pMinX;
    } else {
      cx = pMaxX;
    }
  }

  // 3. Push out of West Bamboo/Onsen & East Windmill/Meadow hero landmarks
  const wingClamped = clampWingObstacles(cx, cz);
  cx = THREE.MathUtils.clamp(wingClamped.x, WALL_WEST_X + PLAY_MARGIN, WALL_EAST_X - PLAY_MARGIN);
  cz = THREE.MathUtils.clamp(wingClamped.z, WALL_NORTH_Z + PLAY_MARGIN, 15.6);

  // 4. Strictly prevent stepping onto the stream — glide smoothly along the grassy riverbank
  const maxAllowedV = -(STREAM_HALF_WIDTH + STREAM_BANK_MARGIN);
  const v = getStreamSignedV(cx, cz);
  if (v > maxAllowedV) {
    const excess = v - maxAllowedV;
    cx -= excess * _sinStream;
    cz -= excess * _cosStream;
    cx = THREE.MathUtils.clamp(cx, WALL_WEST_X + PLAY_MARGIN, WALL_EAST_X - PLAY_MARGIN);
  }

  return { x: cx, z: cz };
}

/**
 * Exact outdoor build-grid validation ensuring facilities cannot be placed on water,
 * outside the estate walls, inside the mansion, or blocking the entrance/workbench/wing landmarks.
 */
export function isOutdoorBuildCellValid(gx: number, gz: number, gridStep: number): boolean {
  const wx = gx * gridStep;
  const wz = gz * gridStep;

  if (wx < WALL_WEST_X + 1.1 || wx > WALL_EAST_X - 1.1) return false;
  if (wz < WALL_NORTH_Z + 1.1 || wz > 14.8) return false;

  // Keep clear of 2-story mansion footprint & grand entrance portico
  if (Math.abs(wx) < 9.1 && wz < -8.4) return false;
  if (Math.abs(wx) < 3.0 && wz < -6.2) return false;

  // Keep clear of outdoor workbench
  if (Math.hypot(wx - 9.8, wz - -10.2) < 2.0) return false;

  // Keep clear of stream & immediate riverbank
  if (getStreamSignedV(wx, wz) > -(STREAM_HALF_WIDTH + 1.15)) return false;

  // Keep clear of West Zen/Onsen & East Windmill/Lavender landmarks
  if (!isWingBuildCellClear(wx, wz)) return false;

  return true;
}

export interface EnvironmentHandles {
  outdoorGroup: THREE.Group;
  indoor1fGroup: THREE.Group;
  indoor2fGroup: THREE.Group;
  indoorB1Group: THREE.Group;
  groupsByMap: Record<MapId, THREE.Group>;
  portalsByMap: Record<MapId, PortalPoint[]>;
  workbenchesByMap: Partial<Record<MapId, THREE.Vector3>>;
  interactablesByMap: Record<MapId, THREE.Object3D[]>;
  petalMesh: THREE.InstancedMesh;
  petalStates: {
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    rot: number;
    spin: number;
    scale: number;
  }[];
  nightGlowMaterials: THREE.MeshStandardMaterial[];
  dayNightWindows: THREE.MeshStandardMaterial[];
  outdoorNightLights: THREE.PointLight[];
  lights1f: THREE.PointLight[];
  lights2f: THREE.PointLight[];
  lightsB1: THREE.PointLight[];
  flickerLights: THREE.PointLight[];
  orreryRings: THREE.Object3D[];
  outdoorSpinBlades: THREE.Object3D[];
  steamPuffs: SteamPuffState[];
  bobbingObjects: BobbingObjectState[];
  portalRings: THREE.Mesh[];
  interiorWindowMaterials: THREE.MeshStandardMaterial[];
  lampHaloMaterials: THREE.MeshBasicMaterial[];
  presetObjects: Map<string, THREE.Object3D>;
  presetObjectsByMap: Record<MapId, THREE.Object3D[]>;
}

function enableShadows(obj: THREE.Object3D) {
  obj.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = true;
      c.receiveShadow = true;
    }
  });
}

function createWorkbenchMesh(kind: 'outdoor' | 'indoor'): THREE.Group {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: '#C89B75', roughness: 0.78 });
  const topMat = new THREE.MeshStandardMaterial({ color: '#E8CEB0', roughness: 0.7 });
  const pink = new THREE.MeshStandardMaterial({ color: '#EB9FB0', roughness: 0.65 });
  const sage = new THREE.MeshStandardMaterial({ color: '#94B084', roughness: 0.78 });

  const tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.14, 0.9), topMat);
  tableTop.position.y = 0.76;
  g.add(tableTop);

  for (const [lx, lz] of [
    [-0.62, -0.34],
    [0.62, -0.34],
    [-0.62, 0.34],
    [0.62, 0.34],
  ]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.76, 0.12), wood);
    leg.position.set(lx, 0.38, lz);
    g.add(leg);
  }

  // Shelf + tools + pastel cloth roll
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.08, 0.7), wood);
  shelf.position.y = 0.28;
  const clothRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.42, 12), pink);
  clothRoll.rotation.z = Math.PI / 2;
  clothRoll.position.set(-0.34, 0.92, -0.14);
  const blueprint = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.02, 0.36),
    new THREE.MeshStandardMaterial({ color: '#FFF8F0', roughness: 0.85 })
  );
  blueprint.position.set(0.24, 0.84, 0.08);
  const mallet = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.32, 8), sage);
  mallet.rotation.z = Math.PI / 2;
  mallet.rotation.y = 0.4;
  mallet.position.set(0.42, 0.87, -0.18);
  g.add(shelf, clothRoll, blueprint, mallet);

  const hitbox = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 1.3, 1.2),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitbox.position.y = 0.65;
  hitbox.userData = { interactKind: 'workbench', mapId: kind };
  g.add(hitbox);

  enableShadows(g);
  return g;
}

export function buildEnvironments(textures: ProceduralTextures): EnvironmentHandles {
  const outdoorGroup = new THREE.Group();
  const outdoorInteractables: THREE.Object3D[] = [];
  const nightGlowMaterials: THREE.MeshStandardMaterial[] = [];
  const dayNightWindows: THREE.MeshStandardMaterial[] = [];
  const outdoorNightLights: THREE.PointLight[] = [];
  const portalRings: THREE.Mesh[] = [];

  // =========================================================================
  // 1. OUTDOOR ESTATE (Central Sakura Courtyard + West Bamboo Onsen + East Windmill Meadow)
  // =========================================================================
  textures.grassMap.repeat.set(22, 22);
  const outerTerrain = new THREE.Mesh(
    new THREE.CylinderGeometry(115, 122, 1.2, 64),
    new THREE.MeshStandardMaterial({
      map: textures.grassMap,
      roughness: 0.92,
      metalness: 0.0,
    })
  );
  outerTerrain.position.y = -0.6;
  outerTerrain.receiveShadow = true;
  outdoorGroup.add(outerTerrain);

  // Soft perimeter rolling hills framing the expanded 3-biome estate
  const hillMat = new THREE.MeshStandardMaterial({ color: '#7D9968', roughness: 0.94 });
  const westHillMat = new THREE.MeshStandardMaterial({ color: '#618259', roughness: 0.94 });
  const eastHillMat = new THREE.MeshStandardMaterial({ color: '#9AB26D', roughness: 0.94 });
  const hillSpecs: [number, number, number, number, 'west' | 'center' | 'east'][] = [
    [-49, -26, 15.0, 5.2, 'west'],
    [-53, -4, 14.0, 4.4, 'west'],
    [-50, 20, 14.5, 4.2, 'west'],
    [-28, -32, 15.0, 4.8, 'west'],
    [0, -34, 17.5, 5.2, 'center'],
    [-14, 31, 13.5, 3.6, 'center'],
    [14, 30, 13.5, 3.6, 'center'],
    [-32, 33, 14.0, 3.8, 'west'],
    [28, -32, 15.5, 4.8, 'east'],
    [49, -25, 15.0, 5.0, 'east'],
    [53, -2, 14.0, 4.2, 'east'],
    [50, 22, 14.5, 4.0, 'east'],
    [34, 29, 13.5, 3.6, 'east'],
  ];
  hillSpecs.forEach(([hx, hz, hr, hh, zone]) => {
    const mat = zone === 'west' ? westHillMat : zone === 'east' ? eastHillMat : hillMat;
    const hill = new THREE.Mesh(new THREE.SphereGeometry(hr, 18, 12), mat);
    hill.scale.set(1.28, hh / hr, 1.0);
    hill.position.set(hx, -0.6, hz);
    hill.receiveShadow = true;
    outdoorGroup.add(hill);
  });

  // Gentle pastel stream along the south perimeter (aligned 1:1 with clampOutdoorPosition & East Pier)
  const streamGroup = new THREE.Group();
  streamGroup.position.set(STREAM_ORIGIN_X, 0.036, STREAM_ORIGIN_Z);
  streamGroup.rotation.y = STREAM_ANGLE;

  const streamWater = new THREE.Mesh(
    new THREE.PlaneGeometry(136, STREAM_HALF_WIDTH * 2),
    new THREE.MeshStandardMaterial({
      color: '#6CA2BE',
      roughness: 0.16,
      metalness: 0.12,
      transparent: true,
      opacity: 0.88,
    })
  );
  streamWater.rotation.x = -Math.PI / 2;
  streamWater.renderOrder = 3;
  streamGroup.add(streamWater);

  // Soft sandy pebble rim + rounded stones along the near riverbank so the edge is unmistakable
  const bankStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(136, 0.68),
    new THREE.MeshStandardMaterial({ color: '#D7CBB9', roughness: 0.92 })
  );
  bankStrip.rotation.x = -Math.PI / 2;
  bankStrip.position.set(0, -0.008, -STREAM_HALF_WIDTH - 0.18);
  bankStrip.renderOrder = 2;
  streamGroup.add(bankStrip);

  const bankStoneMat = new THREE.MeshStandardMaterial({ color: '#C5BFB6', roughness: 0.86 });
  const bankStoneMat2 = new THREE.MeshStandardMaterial({ color: '#B4B0A8', roughness: 0.88 });
  for (let u = -44; u <= 44; u += 2.6) {
    // Leave a clean sandy bank gap where the East lakeside wooden pier extends into the water
    if (u > 31.8 && u < 36.0) continue;
    const rock = new THREE.Mesh(
      new THREE.SphereGeometry(0.28 + (Math.abs(u) % 3) * 0.05, 8, 6),
      Math.round(u) % 2 === 0 ? bankStoneMat : bankStoneMat2
    );
    rock.scale.set(1.35, 0.45, 0.95);
    rock.position.set(u, 0.07, -STREAM_HALF_WIDTH - 0.24 - ((Math.abs(u) * 3) % 2) * 0.12);
    rock.castShadow = true;
    rock.receiveShadow = true;
    streamGroup.add(rock);
  }
  outdoorGroup.add(streamGroup);

  // Cobblestone main avenue leading from grand mansion steps across the estate
  const cobbleMat = new THREE.MeshStandardMaterial({
    map: textures.cobbleMap,
    roughness: 0.88,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const pathMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 17.5), cobbleMat);
  pathMesh.rotation.x = -Math.PI / 2;
  pathMesh.position.set(0, 0.03, 1.9);
  pathMesh.receiveShadow = true;
  outdoorGroup.add(pathMesh);

  // Scenic horizontal garden walkway linking the central courtyard seamlessly to West Torii & East Rose Arch
  const crossPath = new THREE.Mesh(new THREE.PlaneGeometry(35.6, 2.2), cobbleMat);
  crossPath.rotation.x = -Math.PI / 2;
  crossPath.position.set(0, 0.028, 2.8);
  crossPath.receiveShadow = true;
  outdoorGroup.add(crossPath);

  // Circular arrival plaza in front of the grand mansion portico
  const plaza = new THREE.Mesh(
    new THREE.CylinderGeometry(3.0, 3.08, 0.05, 32),
    new THREE.MeshStandardMaterial({ map: textures.cobbleMap, roughness: 0.88 })
  );
  plaza.position.set(0, 0.015, -5.0);
  plaza.receiveShadow = true;
  outdoorGroup.add(plaza);

  // Shared pastel materials for outdoor fixtures
  const roofMat = new THREE.MeshStandardMaterial({ color: '#CF7188', roughness: 0.72 });
  const lampGlassMat = new THREE.MeshStandardMaterial({
    color: '#FFF0C2',
    emissive: '#FFBE58',
    emissiveIntensity: 0.35,
    roughness: 0.2,
  });
  nightGlowMaterials.push(lampGlassMat);

  // --- Grand 2-Story European Pastel Manor Mansion (at z = -12.0) ---
  const { group: mansionGroup, doorHitbox } = buildEuropeanMansion(
    textures,
    nightGlowMaterials,
    dayNightWindows,
    outdoorNightLights
  );
  mansionGroup.position.set(0, 0, MANSION_Z);
  enableShadows(mansionGroup);
  outdoorGroup.add(mansionGroup);
  outdoorInteractables.push(doorHitbox);

  // Doorway portal trigger point right at the foot of the marble portico steps (no floating floor ring!)
  const outdoorPortalPos = new THREE.Vector3(0, 0, -7.45);

  // Outdoor Workbench neatly tucked on the right garden terrace beside the turret
  const outdoorWorkbenchPos = new THREE.Vector3(9.8, 0, -10.2);
  const outdoorWorkbench = createWorkbenchMesh('outdoor');
  outdoorWorkbench.position.copy(outdoorWorkbenchPos);
  outdoorWorkbench.rotation.y = -0.32;
  outdoorGroup.add(outdoorWorkbench);
  outdoorWorkbench.traverse((o) => {
    if (o.userData?.interactKind === 'workbench') outdoorInteractables.push(o);
  });

  // Charming pastel-roofed Garden Lamp Posts lining the estate avenues
  const lampPostMat = new THREE.MeshStandardMaterial({ color: '#6E5347', roughness: 0.72 });
  const lampSpecs: [number, number, boolean][] = [
    [-2.5, -1.8, true],
    [2.5, -1.8, true],
    [-8.5, 1.2, true],
    [8.5, 1.2, true],
    [-2.5, 9.2, true],
    [2.5, 9.2, true],
    [11.0, -9.6, true], // Beside workbench
  ];
  for (const [lx, lz, hasLight] of lampSpecs) {
    const lamp = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.24, 8), lampPostMat);
    base.position.y = 0.12;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.05, 8), lampPostMat);
    pole.position.y = 1.15;
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), lampGlassMat);
    globe.position.y = 2.25;
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.24, 8), roofMat);
    hat.position.y = 2.5;
    lamp.add(base, pole, globe, hat);
    lamp.position.set(lx, 0, lz);
    enableShadows(lamp);
    outdoorGroup.add(lamp);

    if (hasLight) {
      const pt = new THREE.PointLight('#FFBC64', 0, 14.5, 1.55);
      pt.position.set(lx, 2.3, lz);
      outdoorGroup.add(pt);
      outdoorNightLights.push(pt);
    }
  }

  // --- Instanced Sakura Tree Grove framing the central courtyard & distant horizon ---
  const treeCoords: [number, number, number][] = [
    // North forest edge behind mansion & north estate wall
    [-19.5, -18.2, 1.2],
    [-14.5, -18.5, 1.12],
    [-9.5, -18.0, 1.15],
    [-4.2, -19.5, 1.25],
    [4.2, -19.5, 1.22],
    [9.8, -18.0, 1.12],
    [14.8, -18.5, 1.16],
    [19.8, -17.8, 1.18],
    // Distant backdrop behind West Bamboo Grove & East Windmill Hill (outside playable bounds)
    [-27.5, -19.5, 1.22],
    [-35.0, -19.8, 1.18],
    [-42.2, -12.5, 1.24],
    [-42.8, 2.5, 1.2],
    [-42.0, 15.5, 1.22],
    [27.5, -19.2, 1.2],
    [35.2, -19.5, 1.18],
    [42.8, -11.5, 1.24],
    [43.2, 1.5, 1.2],
    [42.2, 11.5, 1.18],
    // South scenic treeline across the stream
    [-34.0, 27.5, 1.18],
    [-24.5, 25.8, 1.16],
    [-16.5, 24.0, 1.12],
    [-10.5, 22.8, 1.14],
    [-4.5, 22.4, 1.04],
    [1.5, 22.0, 1.18],
    [7.8, 20.8, 1.08],
    [14.2, 20.0, 1.12],
    [21.5, 19.2, 1.15],
    [29.0, 18.5, 1.14],
    [38.5, 18.2, 1.18],
    // Outer ring depth trees
    [-13, -23.5, 1.3],
    [0, -24.5, 1.32],
    [13, -23.5, 1.28],
    [-8, 26.5, 1.22],
    [8, 26.0, 1.24],
    // Scenic central courtyard accent sakura trees tucked near corners
    [-16.0, -12.2, 1.05],
    [16.0, -12.2, 1.08],
    [-15.6, 13.4, 1.08],
    [14.2, 8.6, 1.04],
  ];

  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.28, 1.9, 8);
  trunkGeo.translate(0, 0.95, 0);
  const trunkInst = new THREE.InstancedMesh(
    trunkGeo,
    new THREE.MeshStandardMaterial({ color: '#845B43', roughness: 0.88 }),
    treeCoords.length
  );
  trunkInst.castShadow = true;
  trunkInst.receiveShadow = true;

  const crownGeo = new THREE.DodecahedronGeometry(1.38, 1);
  crownGeo.translate(0, 2.65, 0);
  const crownInst = new THREE.InstancedMesh(
    crownGeo,
    new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.86 }),
    treeCoords.length
  );
  crownInst.castShadow = true;
  crownInst.receiveShadow = true;

  const crown2Geo = new THREE.DodecahedronGeometry(0.95, 1);
  crown2Geo.translate(0.75, 2.25, 0.35);
  const crown2Inst = new THREE.InstancedMesh(
    crown2Geo,
    new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.86 }),
    treeCoords.length
  );
  crown2Inst.castShadow = true;

  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();
  const sakuraTints = ['#E793A8', '#EEAAC0', '#DF859D', '#F2B5C6', '#E59BB0'];

  treeCoords.forEach(([tx, tz, sc], idx) => {
    dummy.position.set(tx, 0, tz);
    dummy.rotation.set(0, idx * 1.1, 0);
    dummy.scale.set(sc, sc * (0.94 + (idx % 3) * 0.06), sc);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);
    crownInst.setMatrixAt(idx, dummy.matrix);
    crown2Inst.setMatrixAt(idx, dummy.matrix);

    cTmp.set(sakuraTints[idx % sakuraTints.length]);
    crownInst.setColorAt(idx, cTmp);
    cTmp.set(sakuraTints[(idx + 2) % sakuraTints.length]);
    crown2Inst.setColorAt(idx, cTmp);
  });
  trunkInst.instanceMatrix.needsUpdate = true;
  crownInst.instanceMatrix.needsUpdate = true;
  crown2Inst.instanceMatrix.needsUpdate = true;
  if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
  if (crown2Inst.instanceColor) crown2Inst.instanceColor.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  crownInst.computeBoundingSphere();
  crown2Inst.computeBoundingSphere();
  outdoorGroup.add(trunkInst, crownInst, crown2Inst);

  // --- European Pastel Estate Perimeter Wall & Balustrade (Player can walk right up to it!) ---
  const estateWallStoneMat = new THREE.MeshStandardMaterial({ color: '#ECE1D5', roughness: 0.84 });
  const estateWallRailMat = new THREE.MeshStandardMaterial({ color: '#FFF8F2', roughness: 0.74 });
  const estateFinialMat = new THREE.MeshStandardMaterial({
    color: '#EBC27A',
    roughness: 0.3,
    metalness: 0.65,
  });

  const buildEstateWallSegment = (
    x1: number,
    z1: number,
    x2: number,
    z2: number
  ) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const angle = Math.atan2(dx, dz);
    const seg = new THREE.Group();
    seg.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2);
    seg.rotation.y = angle;

    // Low limestone base wall + upper cream rail + picket balusters
    const baseWall = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.36, len),
      estateWallStoneMat
    );
    baseWall.position.y = 0.18;
    const topRail = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.09, len),
      estateWallRailMat
    );
    topRail.position.y = 0.82;
    seg.add(baseWall, topRail);

    // Ornate stone pillars every ~3.2 units + balusters in between
    const pillarCount = Math.max(2, Math.round(len / 3.2) + 1);
    for (let i = 0; i < pillarCount; i++) {
      const pz = -len / 2 + (i / (pillarCount - 1)) * len;
      const pil = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.02, 0.36), estateWallStoneMat);
      pil.position.set(0, 0.51, pz);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.1, 0.44), estateWallRailMat);
      cap.position.set(0, 1.05, pz);
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), estateFinialMat);
      orb.position.set(0, 1.18, pz);
      seg.add(pil, cap, orb);
    }

    const picketCount = Math.floor(len / 0.52);
    for (let i = 1; i < picketCount; i++) {
      const pz = -len / 2 + (i / picketCount) * len;
      const picket = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.036, 0.44, 6),
        estateWallRailMat
      );
      picket.position.set(0, 0.58, pz);
      seg.add(picket);
    }

    enableShadows(seg);
    outdoorGroup.add(seg);
  };

  // Central courtyard north walls flanking the European Mansion cleanly (x ∈ [-18, -8.3] & [8.3, +18])
  buildEstateWallSegment(-18.0, WALL_NORTH_Z, -8.3, WALL_NORTH_Z);
  buildEstateWallSegment(8.3, WALL_NORTH_Z, 18.0, WALL_NORTH_Z);

  // --- West Bamboo & Onsen Zen Garden + East Sunlit Lavender & Windmill Meadow ---
  const wings = buildOutdoorWings(
    textures,
    nightGlowMaterials,
    dayNightWindows,
    outdoorNightLights
  );
  outdoorGroup.add(wings.group);

  // --- Instanced Falling Sakura Petals across the expanded 3-biome estate ---
  const petalCount = 260;
  const petalGeo = new THREE.PlaneGeometry(0.22, 0.22);
  const petalMat = new THREE.MeshBasicMaterial({
    map: textures.petalSpriteMap,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const petalMesh = new THREE.InstancedMesh(petalGeo, petalMat, petalCount);
  petalMesh.frustumCulled = false;
  const petalStates: EnvironmentHandles['petalStates'] = [];
  for (let i = 0; i < petalCount; i++) {
    petalStates.push({
      x: (Math.random() - 0.5) * 86,
      y: Math.random() * 10 + 0.5,
      z: (Math.random() - 0.5) * 42,
      vx: -0.35 - Math.random() * 0.35,
      vy: -0.42 - Math.random() * 0.32,
      vz: 0.2 + Math.random() * 0.25,
      rot: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 2.4,
      scale: 0.65 + Math.random() * 0.65,
    });
  }
  outdoorGroup.add(petalMesh);

  // =========================================================================
  // 2. GRAND EUROPEAN MANOR INTERIOR (1F, 2F, B1 Multi-Room Architecture)
  // =========================================================================
  const interior = buildManorInterior(
    textures,
    createWorkbenchMesh,
    nightGlowMaterials,
    dayNightWindows
  );
  portalRings.push(...interior.portalRings);

  const outdoorPortals: PortalPoint[] = [
    {
      id: 'portal_enter_manor',
      pos: outdoorPortalPos,
      targetMap: 'indoor',
      targetSpawn: { x: 0, z: 6.2 },
      label: '進入莊園大宅',
      actionLabel: '進入大宅',
      shortTitle: '莊園大宅',
    },
  ];

  return {
    outdoorGroup,
    indoor1fGroup: interior.indoor1fGroup,
    indoor2fGroup: interior.indoor2fGroup,
    indoorB1Group: interior.indoorB1Group,
    groupsByMap: {
      outdoor: outdoorGroup,
      indoor: interior.indoor1fGroup,
      indoor_2f: interior.indoor2fGroup,
      indoor_b1: interior.indoorB1Group,
    },
    portalsByMap: {
      outdoor: outdoorPortals,
      indoor: interior.portals1f,
      indoor_2f: interior.portals2f,
      indoor_b1: interior.portalsB1,
    },
    workbenchesByMap: {
      outdoor: outdoorWorkbenchPos,
      indoor: interior.workbenchPos1f,
    },
    interactablesByMap: {
      outdoor: outdoorInteractables,
      indoor: interior.interactables1f,
      indoor_2f: interior.interactables2f,
      indoor_b1: interior.interactablesB1,
    },
    petalMesh,
    petalStates,
    nightGlowMaterials,
    dayNightWindows,
    outdoorNightLights,
    lights1f: interior.lights1f,
    lights2f: interior.lights2f,
    lightsB1: interior.lightsB1,
    flickerLights: interior.flickerLights,
    orreryRings: interior.orreryRings,
    outdoorSpinBlades: wings.spinBlades,
    steamPuffs: wings.steamPuffs,
    bobbingObjects: wings.bobbingObjects,
    portalRings,
    interiorWindowMaterials: interior.interiorWindowMaterials,
    lampHaloMaterials: interior.lampHaloMaterials,
    presetObjects: interior.presetObjects,
    presetObjectsByMap: interior.presetObjectsByMap,
  };
}
