import * as THREE from 'three';
import type { ProceduralTextures } from './textures';

export interface SteamPuffState {
  mesh: THREE.Mesh;
  baseX: number;
  baseY: number;
  baseZ: number;
  phase: number;
  speed: number;
  maxRise: number;
}

export interface BobbingObjectState {
  obj: THREE.Object3D;
  baseY: number;
  phase: number;
  amp: number;
  rollAmp: number;
}

export interface OutdoorWingsHandles {
  group: THREE.Group;
  spinBlades: THREE.Object3D[];
  steamPuffs: SteamPuffState[];
  bobbingObjects: BobbingObjectState[];
}

// ---------------------------------------------------------------------------
// Single Source of Truth: Wing Obstacle Circles / Boxes for Walking & Building
// ---------------------------------------------------------------------------
interface ObstacleBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

interface ObstacleCircle {
  x: number;
  z: number;
  r: number;
}

// Solid hero landmarks & archway pillars (generous open walkways remain everywhere!)
const WING_BOX_OBSTACLES: ObstacleBox[] = [
  // West Gateway side wing-walls (leaving wide 10-unit boulevard z ∈ [-2.4, +7.6]!)
  { minX: -18.55, maxX: -17.45, minZ: -14.4, maxZ: -2.6 },
  { minX: -18.55, maxX: -17.45, minZ: 7.8, maxZ: 14.2 },
  // East Gateway side wing-walls (leaving wide 10-unit boulevard z ∈ [-2.4, +7.6]!)
  { minX: 17.45, maxX: 18.55, minZ: -14.4, maxZ: -2.6 },
  { minX: 17.45, maxX: 18.55, minZ: 7.8, maxZ: 12.2 },
  // West Bamboo Shrine plinth & Ema board
  { minX: -36.0, maxX: -31.0, minZ: -11.4, maxZ: -5.4 },
  // East Picnic Pergola Table
  { minX: 22.8, maxX: 25.8, minZ: -10.8, maxZ: -8.6 },
];

const WING_CIRCLE_OBSTACLES: ObstacleCircle[] = [
  // West Torii Gate Pillars (frame the boulevard cleanly)
  { x: -18.0, z: -0.6, r: 0.55 },
  { x: -18.0, z: 6.2, r: 0.55 },
  // East Rose Arch Pillars
  { x: 18.0, z: -0.6, r: 0.55 },
  { x: 18.0, z: 6.2, r: 0.55 },
  // West Steaming Hinoki Rock Onsen Pool (walk right up to the wooden soaking deck!)
  { x: -29.2, z: 7.2, r: 3.45 },
  // West Tsukubai stone water basin
  { x: -27.2, z: -8.2, r: 0.95 },
  // West Zen courtyard centerpiece rocks
  { x: -25.4, z: -4.8, r: 1.05 },
  // East Storybook Stone Windmill Tower + Barrel Cluster
  { x: 34.0, z: -8.2, r: 3.35 },
  // East Beehive & Cider Cart cluster
  { x: 35.6, z: 0.8, r: 1.45 },
];

/**
 * Smoothly pushes the player or wandering companion out of West/East hero landmarks.
 */
export function clampWingObstacles(x: number, z: number): { x: number; z: number } {
  let cx = x;
  let cz = z;

  for (const b of WING_BOX_OBSTACLES) {
    if (cx > b.minX && cx < b.maxX && cz > b.minZ && cz < b.maxZ) {
      const dLeft = cx - b.minX;
      const dRight = b.maxX - cx;
      const dTop = cz - b.minZ;
      const dBottom = b.maxZ - cz;
      const m = Math.min(dLeft, dRight, dTop, dBottom);
      if (m === dLeft) cx = b.minX;
      else if (m === dRight) cx = b.maxX;
      else if (m === dTop) cz = b.minZ;
      else cz = b.maxZ;
    }
  }

  for (const c of WING_CIRCLE_OBSTACLES) {
    const dx = cx - c.x;
    const dz = cz - c.z;
    const dist = Math.hypot(dx, dz);
    if (dist < c.r) {
      if (dist < 1e-4) {
        cz = c.z + c.r;
      } else {
        cx = c.x + (dx / dist) * c.r;
        cz = c.z + (dz / dist) * c.r;
      }
    }
  }

  return { x: cx, z: cz };
}

/**
 * Ensures placed outdoor facilities never overlap West/East landmarks, flower furrows, or gates.
 */
export function isWingBuildCellClear(wx: number, wz: number): boolean {
  // Keep clear of box landmarks + 0.65 margin
  for (const b of WING_BOX_OBSTACLES) {
    if (
      wx > b.minX - 0.65 &&
      wx < b.maxX + 0.65 &&
      wz > b.minZ - 0.65 &&
      wz < b.maxZ + 0.65
    ) {
      return false;
    }
  }
  // Keep clear of circular landmarks + 0.7 margin
  for (const c of WING_CIRCLE_OBSTACLES) {
    if (Math.hypot(wx - c.x, wz - c.z) < c.r + 0.7) {
      return false;
    }
  }
  // Keep West Zen raked gravel garden unobstructed
  if (wx > -30.5 && wx < -21.5 && wz > -10.5 && wz < -2.0) return false;
  // Keep East terraced lavender rows unobstructed
  if (wx > 20.5 && wx < 31.8 && wz > 4.2 && wz < 10.6) return false;
  // Keep East lakeside pier approach unobstructed
  if (wx > 31.2 && wx < 36.2 && wz > 7.5 && wz < 12.2) return false;

  return true;
}

// ---------------------------------------------------------------------------
// Bespoke Procedural Textures for West (Zen Moss/Sand) & East (Sunlit Meadow)
// ---------------------------------------------------------------------------
function createBiomeGroundTexture(kind: 'west_moss' | 'east_meadow'): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  if (kind === 'west_moss') {
    // Cool deep emerald-jade forest moss with dappled fern shade & fallen maple leaves
    ctx.fillStyle = '#6A8B63';
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 85; i++) {
      const x = (i * 113 + 29) % size;
      const y = (i * 191 + 47) % size;
      const r = 24 + (i % 56);
      const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
      grad.addColorStop(
        0,
        i % 3 === 0 ? 'rgba(72, 108, 70, 0.42)' : 'rgba(130, 166, 114, 0.28)'
      );
      grad.addColorStop(1, 'rgba(106, 139, 99, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Fine velvety moss grain & slender bamboo needles
    for (let i = 0; i < 700; i++) {
      const x = (i * 271 + 13) % size;
      const y = (i * 163 + 37) % size;
      ctx.fillStyle =
        i % 3 === 0 ? 'rgba(60, 92, 62, 0.36)' : 'rgba(155, 186, 136, 0.26)';
      ctx.fillRect(x, y, 3, 2);
    }

    // Scattered warm crimson-apricot autumn maple leaf specks & slim bamboo leaves
    for (let i = 0; i < 42; i++) {
      const x = (i * 157 + 19) % size;
      const y = (i * 239 + 53) % size;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate((i * 1.35) % Math.PI);
      if (i % 3 === 0) {
        ctx.fillStyle = 'rgba(216, 112, 92, 0.82)';
        ctx.beginPath();
        ctx.ellipse(0, 0, 5.2, 3.2, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(148, 178, 118, 0.72)';
        ctx.beginPath();
        ctx.ellipse(0, 0, 7.2, 1.8, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  } else {
    // Sun-drenched Provence honey-meadow grass with warm clover, lavender & chamomile specks
    ctx.fillStyle = '#A4B972';
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 85; i++) {
      const x = (i * 101 + 23) % size;
      const y = (i * 179 + 41) % size;
      const r = 28 + (i % 54);
      const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
      grad.addColorStop(
        0,
        i % 3 === 0 ? 'rgba(196, 208, 128, 0.36)' : 'rgba(136, 162, 92, 0.3)'
      );
      grad.addColorStop(1, 'rgba(164, 185, 114, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = 0; i < 680; i++) {
      const x = (i * 293 + 17) % size;
      const y = (i * 181 + 31) % size;
      ctx.fillStyle =
        i % 2 === 0 ? 'rgba(214, 220, 146, 0.32)' : 'rgba(122, 146, 78, 0.28)';
      ctx.fillRect(x, y, 3, 2);
    }

    // Dainty wildflowers: lilac lavender specks & cream-gold chamomile buds
    for (let i = 0; i < 52; i++) {
      const x = (i * 149 + 33) % size;
      const y = (i * 223 + 61) % size;
      ctx.fillStyle =
        i % 2 === 0 ? 'rgba(176, 150, 214, 0.85)' : 'rgba(255, 245, 210, 0.86)';
      ctx.beginPath();
      ctx.arc(x, y, i % 2 === 0 ? 3.2 : 2.8, 0, Math.PI * 2);
      ctx.fill();
      if (i % 2 === 1) {
        ctx.fillStyle = 'rgba(235, 188, 86, 0.9)';
        ctx.beginPath();
        ctx.arc(x, y, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 7);
  tex.anisotropy = 4;
  return tex;
}

function createZenRakedSandTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#EAE3D6';
  ctx.fillRect(0, 0, size, size);

  // Subtle fine gravel grain
  for (let i = 0; i < 1800; i++) {
    const x = (i * 197 + 11) % size;
    const y = (i * 331 + 23) % size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(175,165,150,0.28)' : 'rgba(255,252,246,0.34)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Parallel sinuous karesansui raked waves
  for (let row = 12; row < size; row += 16) {
    ctx.strokeStyle = 'rgba(162, 150, 134, 0.55)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    for (let x = 0; x <= size; x += 8) {
      const y = row + Math.sin((x / size) * Math.PI * 4) * 5.5;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 252, 245, 0.65)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let x = 0; x <= size; x += 8) {
      const y = row - 2.6 + Math.sin((x / size) * Math.PI * 4) * 5.5;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Concentric ripple rings around the zen rock focal point
  const cx = size * 0.52;
  const cy = size * 0.56;
  for (let r = 34; r <= 126; r += 16) {
    ctx.strokeStyle = 'rgba(155, 143, 128, 0.58)';
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createSandstonePathTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#C8B08E';
  ctx.fillRect(0, 0, size, size);

  const tiles = [
    [6, 6, 114, 72, '#EAD6BA'],
    [128, 6, 120, 72, '#E2C7A6'],
    [6, 86, 78, 76, '#DFC19E'],
    [92, 86, 156, 76, '#EFE0C6'],
    [6, 170, 140, 78, '#E7CFAF'],
    [154, 170, 94, 78, '#DFC09C'],
  ] as const;

  for (const [x, y, w, h, col] of tiles) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 118, 86, 0.28)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 2);
  tex.anisotropy = 4;
  return tex;
}

function createSoftEdgeAlphaMask(fadeSide: 'right' | 'left'): THREE.CanvasTexture {
  const w = 128;
  const h = 32;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, w, 0);
  if (fadeSide === 'right') {
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.82, '#FFFFFF');
    grad.addColorStop(1, '#000000');
  } else {
    grad.addColorStop(0, '#000000');
    grad.addColorStop(0.18, '#FFFFFF');
    grad.addColorStop(1, '#FFFFFF');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

function enableShadows(obj: THREE.Object3D) {
  obj.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = true;
      c.receiveShadow = true;
    }
  });
}

// ---------------------------------------------------------------------------
// Main Builder: West Bamboo & Onsen Grove + East Sunlit Lavender & Windmill
// ---------------------------------------------------------------------------
export function buildOutdoorWings(
  textures: ProceduralTextures,
  nightGlowMaterials: THREE.MeshStandardMaterial[],
  dayNightWindows: THREE.MeshStandardMaterial[],
  outdoorNightLights: THREE.PointLight[]
): OutdoorWingsHandles {
  const group = new THREE.Group();
  const spinBlades: THREE.Object3D[] = [];
  const steamPuffs: SteamPuffState[] = [];
  const bobbingObjects: BobbingObjectState[] = [];

  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();

  // Shared materials
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#B7B3AA', roughness: 0.9 });
  const darkStoneMat = new THREE.MeshStandardMaterial({ color: '#8C8B84', roughness: 0.92 });
  const mossCapMat = new THREE.MeshStandardMaterial({ color: '#6E915E', roughness: 0.92 });
  const cedarMat = new THREE.MeshStandardMaterial({ color: '#8E6246', roughness: 0.8 });
  const darkCedarMat = new THREE.MeshStandardMaterial({ color: '#5E4132', roughness: 0.82 });
  const vermilionMat = new THREE.MeshStandardMaterial({ color: '#D66A5A', roughness: 0.66 });
  const creamWoodMat = new THREE.MeshStandardMaterial({ color: '#F6EBDC', roughness: 0.78 });
  const terracottaMat = new THREE.MeshStandardMaterial({ color: '#DB8670', roughness: 0.74 });
  const warmGoldMat = new THREE.MeshStandardMaterial({
    color: '#EAC574',
    roughness: 0.3,
    metalness: 0.65,
  });

  const zenLanternGlowMat = new THREE.MeshStandardMaterial({
    color: '#FFEBC2',
    emissive: '#FFA94D',
    emissiveIntensity: 0.38,
    roughness: 0.25,
  });
  nightGlowMaterials.push(zenLanternGlowMat);

  // =========================================================================
  // PART A: WEST WING (x ∈ [-39, -18]) — 幽篁溫泉竹林 (Whispering Bamboo & Onsen)
  // =========================================================================
  const westGroup = new THREE.Group();

  // 1. Deep emerald-moss ground blend seamlessly feathering into central sakura lawn at x = -18
  const westMossTex = createBiomeGroundTexture('west_moss');
  const westGround = new THREE.Mesh(
    new THREE.PlaneGeometry(28, 38),
    new THREE.MeshStandardMaterial({
      map: westMossTex,
      alphaMap: createSoftEdgeAlphaMask('right'),
      transparent: true,
      depthWrite: false,
      roughness: 0.94,
    })
  );
  westGround.rotation.x = -Math.PI / 2;
  westGround.position.set(-31.2, 0.008, 1.5);
  westGround.renderOrder = 1;
  westGround.receiveShadow = true;
  westGroup.add(westGround);

  // 2. West Gateway — Vermilion Japanese Garden Torii Gate (x = -18, z = 2.8)
  const torii = new THREE.Group();
  torii.position.set(-18.0, 0, 2.8);
  torii.rotation.y = Math.PI / 2;

  for (const side of [-1, 1] as const) {
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.42, 10), darkStoneMat);
    plinth.position.set(side * 3.4, 0.21, 0);
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 3.8, 12), vermilionMat);
    pillar.position.set(side * 3.4, 2.25, 0);
    // Hanging warm paper lantern under the eaves
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.45, 6), darkCedarMat);
    cord.position.set(side * 2.55, 3.3, 0);
    const lanternBody = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 12, 10),
      zenLanternGlowMat
    );
    lanternBody.scale.set(0.92, 1.22, 0.92);
    lanternBody.position.set(side * 2.55, 2.95, 0);
    const lCap = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.08, 10), darkCedarMat);
    lCap.position.set(side * 2.55, 3.22, 0);
    torii.add(plinth, pillar, cord, lanternBody, lCap);
  }
  const nuki = new THREE.Mesh(new THREE.BoxGeometry(8.1, 0.22, 0.24), vermilionMat);
  nuki.position.y = 3.55;
  const kasagi = new THREE.Mesh(new THREE.BoxGeometry(8.9, 0.28, 0.42), vermilionMat);
  kasagi.position.y = 4.18;
  const kasagiCap = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.14, 0.5), darkCedarMat);
  kasagiCap.position.y = 4.38;
  const tablet = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.72, 0.14), darkCedarMat);
  tablet.position.y = 3.85;
  const tabletBorder = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.56, 0.16), warmGoldMat);
  tabletBorder.position.y = 3.85;
  torii.add(nuki, kasagi, kasagiCap, tablet, tabletBorder);
  enableShadows(torii);
  westGroup.add(torii);

  const toriiLight = new THREE.PointLight('#FFB35C', 0, 14, 1.5);
  toriiLight.position.set(-18.0, 3.0, 2.8);
  westGroup.add(toriiLight);
  outdoorNightLights.push(toriiLight);

  // 3. Woven Bamboo Kenninji Perimeter Fence along West (x = -39) & North-West (z = -14.2) + gateway wings
  const bambooFenceMat = new THREE.MeshStandardMaterial({ color: '#9DAE76', roughness: 0.85 });
  const bambooRailMat = new THREE.MeshStandardMaterial({ color: '#7D915A', roughness: 0.8 });
  const buildBambooFence = (x1: number, z1: number, x2: number, z2: number) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const seg = new THREE.Group();
    seg.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2);
    seg.rotation.y = Math.atan2(dx, dz);

    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.28, len), bambooFenceMat);
    panel.position.y = 0.64;
    const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, len, 8), bambooRailMat);
    topCap.rotation.x = Math.PI / 2;
    topCap.position.y = 1.3;
    const midRail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, len), darkCedarMat);
    midRail.position.y = 0.78;
    seg.add(panel, topCap, midRail);

    const postCount = Math.max(2, Math.round(len / 3.0) + 1);
    for (let i = 0; i < postCount; i++) {
      const pz = -len / 2 + (i / (postCount - 1)) * len;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 1.44, 8), darkCedarMat);
      post.position.set(0, 0.72, pz);
      seg.add(post);
    }
    enableShadows(seg);
    westGroup.add(seg);
  };
  buildBambooFence(-39.0, -14.2, -18.0, -14.2);
  buildBambooFence(-39.0, -14.2, -39.0, 15.8);
  // Short transition wing-fences at x = -18 (leaving wide 10-unit entrance open!)
  buildBambooFence(-18.0, -14.2, -18.0, -2.6);
  buildBambooFence(-18.0, 7.8, -18.0, 14.0);

  // 4. Irregular Slate Stepping-Stone Trail (飛び石) curving through the bamboo grove
  const steppingPathCoords: [number, number, number][] = [
    [-16.8, 2.8, 0.72],
    [-18.3, 2.8, 0.78],
    [-19.8, 2.9, 0.68],
    [-21.2, 2.5, 0.66],
    [-22.6, 2.0, 0.7],
    [-24.0, 1.6, 0.65],
    [-25.4, 1.8, 0.74],
    // Branch south-west to the Hinoki Onsen Deck
    [-26.2, 2.9, 0.68],
    [-27.2, 3.8, 0.72],
    [-28.4, 4.1, 0.75],
    // Branch north-west past Zen garden toward the Bamboo Shrine
    [-26.9, 0.8, 0.66],
    [-28.3, -0.3, 0.7],
    [-29.8, -1.6, 0.66],
    [-31.2, -2.8, 0.72],
    [-32.4, -4.0, 0.76],
    [-33.3, -4.9, 0.82],
    // Branch far west toward open bamboo picnic clearing
    [-27.4, 1.8, 0.64],
    [-29.2, 1.6, 0.68],
    [-31.0, 1.4, 0.65],
    [-32.8, 1.5, 0.7],
    [-34.6, 1.8, 0.74],
  ];
  steppingPathCoords.forEach(([sx, sz, sr], idx) => {
    const stone = new THREE.Mesh(
      new THREE.CylinderGeometry(sr * 0.88, sr, 0.08, 9),
      idx % 2 === 0 ? stoneMat : darkStoneMat
    );
    stone.scale.set(1.12, 1.0, 0.86);
    stone.rotation.y = idx * 0.9;
    stone.position.set(sx, 0.035, sz);
    stone.receiveShadow = true;
    stone.castShadow = true;
    westGroup.add(stone);
  });

  // 5. Karesansui Raked Dry-Sand Zen Courtyard (枯山水白砂坪, x ∈ [-30, -22], z ∈ [-10, -2.4])
  const zenGarden = new THREE.Group();
  zenGarden.position.set(-26.0, 0, -6.2);
  const zenSand = new THREE.Mesh(
    new THREE.BoxGeometry(7.6, 0.07, 6.8),
    new THREE.MeshStandardMaterial({
      map: createZenRakedSandTexture(),
      roughness: 0.95,
    })
  );
  zenSand.position.y = 0.035;
  zenSand.receiveShadow = true;
  zenGarden.add(zenSand);

  // Low mossy granite curb framing the sand courtyard
  const curbSpecs: [number, number, number, number][] = [
    [0, -3.45, 7.9, 0.24],
    [0, 3.45, 7.9, 0.24],
    [-3.85, 0, 0.24, 6.9],
    [3.85, 0, 0.24, 6.9],
  ];
  for (const [cx, cz, cw, cd] of curbSpecs) {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(cw, 0.16, cd), darkStoneMat);
    curb.position.set(cx, 0.08, cz);
    zenGarden.add(curb);
  }
  // Sculpted Sanzon-seki (three-rock triad) + mossy island
  const zenRocks: [number, number, number, number, number, number][] = [
    [0.5, 0.45, 0.6, 0.72, 1.15, 0.65],
    [-0.25, 0.3, 0.95, 0.56, 0.68, 0.54],
    [1.15, 0.24, 0.82, 0.48, 0.52, 0.48],
    [-2.2, 0.28, -1.6, 0.62, 0.62, 0.55],
  ];
  for (const [rx, ry, rz, sx, sy, sz] of zenRocks) {
    const rk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 1), darkStoneMat);
    rk.scale.set(sx, sy, sz);
    rk.position.set(rx, ry, rz);
    rk.rotation.set(0.2, rx * 2.1, 0.1);
    const moss = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), mossCapMat);
    moss.scale.set(sx * 1.15, 0.28, sz * 1.15);
    moss.position.set(rx, 0.08, rz);
    zenGarden.add(rk, moss);
  }
  enableShadows(zenGarden);
  westGroup.add(zenGarden);

  // 6. HERO LANDMARK 1 — Steaming Hinoki Rock Onsen Pool (露天檜木岩風呂, x = -29.2, z = 7.2)
  const onsen = new THREE.Group();
  onsen.position.set(-29.2, 0, 7.2);

  // Milky-turquoise thermal hot-spring water basin
  const onsenWaterMat = new THREE.MeshStandardMaterial({
    color: '#80CAD0',
    emissive: '#479AA6',
    emissiveIntensity: 0.18,
    roughness: 0.14,
    metalness: 0.1,
    transparent: true,
    opacity: 0.9,
  });
  const onsenWater = new THREE.Mesh(new THREE.CylinderGeometry(2.55, 2.55, 0.16, 24), onsenWaterMat);
  onsenWater.scale.set(1.12, 1.0, 0.94);
  onsenWater.position.y = 0.14;
  onsen.add(onsenWater);

  // Ring of 18 sculpted mossy river boulders enclosing the hot spring
  for (let i = 0; i < 18; i++) {
    const ang = (i / 18) * Math.PI * 2;
    const radX = 2.85 + (i % 3) * 0.16;
    const radZ = 2.42 + ((i + 1) % 3) * 0.14;
    const bx = Math.cos(ang) * radX;
    const bz = Math.sin(ang) * radZ;
    // Leave a neat gap on the north-east side for the hinoki soaking deck!
    if (ang > -1.85 && ang < -1.15) continue;

    const rScale = 0.56 + (i % 4) * 0.14;
    const boulder = new THREE.Mesh(
      new THREE.DodecahedronGeometry(rScale, 1),
      i % 2 === 0 ? stoneMat : darkStoneMat
    );
    boulder.scale.set(1.25, 0.72 + (i % 3) * 0.16, 1.05);
    boulder.position.set(bx, rScale * 0.42, bz);
    boulder.rotation.set(i * 0.4, i * 1.1, 0);
    onsen.add(boulder);

    if (i % 3 === 0) {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(rScale * 0.62, 8, 6), mossCapMat);
      cap.scale.set(1.1, 0.32, 0.95);
      cap.position.set(bx, rScale * 0.74, bz);
      onsen.add(cap);
    }
  }

  // Waterfall rock + Bamboo Kakehi Spout pouring into the pool (south-west rim)
  const spoutRock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15, 1), darkStoneMat);
  spoutRock.scale.set(1.1, 1.15, 0.95);
  spoutRock.position.set(-2.2, 0.78, 1.5);
  const spoutPost = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 1.4, 8), bambooRailMat);
  spoutPost.position.set(-2.35, 0.75, 1.25);
  const spoutPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.15, 8), bambooFenceMat);
  spoutPipe.rotation.z = -1.28;
  spoutPipe.rotation.y = -0.5;
  spoutPipe.position.set(-1.85, 1.18, 0.95);
  const waterPour = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.09, 1.0, 8),
    new THREE.MeshStandardMaterial({
      color: '#D4F4F7',
      transparent: true,
      opacity: 0.72,
      roughness: 0.1,
    })
  );
  waterPour.position.set(-1.32, 0.64, 0.68);
  onsen.add(spoutRock, spoutPost, spoutPipe, waterPour);

  // Hinoki Wooden Deck (緣側) + Soaking Bucket (木桶) + Folded Pastel Towel
  const hinokiMat = new THREE.MeshStandardMaterial({ color: '#DEB98B', roughness: 0.72 });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.16, 1.15), hinokiMat);
  deck.position.set(0.2, 0.14, -2.55);
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.28, 12), hinokiMat);
  bucket.position.set(0.85, 0.36, -2.42);
  const bucketBand = new THREE.Mesh(new THREE.TorusGeometry(0.225, 0.018, 6, 14), warmGoldMat);
  bucketBand.rotation.x = Math.PI / 2;
  bucketBand.position.set(0.85, 0.36, -2.42);
  const towel = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.08, 0.26),
    new THREE.MeshStandardMaterial({ color: '#F6CED6', roughness: 0.9 })
  );
  towel.position.set(0.32, 0.26, -2.52);
  towel.rotation.y = 0.28;
  onsen.add(deck, bucket, bucketBand, towel);

  // Floating Onsen Lotus Blossom
  const lotusPad = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.32, 0.02, 12),
    new THREE.MeshStandardMaterial({ color: '#6E9A64', roughness: 0.8 })
  );
  lotusPad.position.set(0.75, 0.24, 0.45);
  const lotusFlower = new THREE.Mesh(
    new THREE.ConeGeometry(0.14, 0.14, 7),
    new THREE.MeshStandardMaterial({ color: '#F6C2D0', roughness: 0.65 })
  );
  lotusFlower.rotation.x = Math.PI;
  lotusFlower.position.set(0.75, 0.32, 0.45);
  onsen.add(lotusPad, lotusFlower);

  // Soft rising translucent thermal steam puffs (animated in EstateEngine!)
  const steamGeo = new THREE.SphereGeometry(0.42, 10, 8);
  for (let s = 0; s < 8; s++) {
    const sMat = new THREE.MeshBasicMaterial({
      color: '#F5FBFC',
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    });
    const puff = new THREE.Mesh(steamGeo, sMat);
    const ang = (s / 8) * Math.PI * 2;
    const rad = 0.45 + (s % 3) * 0.58;
    const bx = Math.cos(ang) * rad;
    const bz = Math.sin(ang) * rad * 0.85;
    puff.position.set(bx, 0.45 + (s % 4) * 0.3, bz);
    onsen.add(puff);
    steamPuffs.push({
      mesh: puff,
      baseX: bx,
      baseY: 0.32,
      baseZ: bz,
      phase: s * 0.95,
      speed: 0.38 + (s % 3) * 0.08,
      maxRise: 1.85,
    });
  }

  enableShadows(onsen);
  westGroup.add(onsen);

  const onsenLight = new THREE.PointLight('#8CE4E8', 0, 13, 1.55);
  onsenLight.position.set(-29.2, 1.25, 7.2);
  westGroup.add(onsenLight);
  outdoorNightLights.push(onsenLight);

  // 7. HERO LANDMARK 2 — Vermilion Bamboo Forest Shrine & Wish Ema Rack (x = -33.6, z = -8.4)
  const shrine = new THREE.Group();
  shrine.position.set(-33.6, 0, -8.4);
  shrine.rotation.y = 0.32;

  const sBase1 = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.24, 2.8), stoneMat);
  sBase1.position.y = 0.12;
  const sBase2 = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.22, 2.3), darkStoneMat);
  sBase2.position.y = 0.35;
  const sStep = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.2, 0.65), stoneMat);
  sStep.position.set(0, 0.16, 1.55);
  const sHall = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.55, 1.65), creamWoodMat);
  sHall.position.y = 1.24;
  const sDoor = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.15, 0.08), darkCedarMat);
  sDoor.position.set(0, 1.1, 0.84);
  const sOfferBox = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.42, 0.45), cedarMat);
  sOfferBox.position.set(0, 0.68, 1.25);

  // Pillars & sweeping upturned gable roof
  for (const [px, pz] of [
    [-1.15, 0.92],
    [1.15, 0.92],
    [-1.15, -0.82],
    [1.15, -0.82],
  ]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 1.75, 8), vermilionMat);
    col.position.set(px, 1.32, pz);
    shrine.add(col);
  }
  const roofMain = new THREE.Mesh(new THREE.ConeGeometry(2.35, 1.15, 4), darkCedarMat);
  roofMain.rotation.y = Math.PI / 4;
  roofMain.scale.set(1.18, 0.92, 0.95);
  roofMain.position.set(0, 2.65, 0.05);
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.18, 0.22), warmGoldMat);
  ridge.position.set(0, 3.16, 0.05);

  // Shimenawa rope + brass suzu bell
  const rope = new THREE.Mesh(
    new THREE.TorusGeometry(0.65, 0.065, 8, 18, Math.PI),
    new THREE.MeshStandardMaterial({ color: '#E8D5A8', roughness: 0.92 })
  );
  rope.rotation.z = Math.PI;
  rope.position.set(0, 2.08, 0.96);
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), warmGoldMat);
  bell.position.set(0, 1.82, 1.0);
  shrine.add(sBase1, sBase2, sStep, sHall, sDoor, sOfferBox, roofMain, ridge, rope, bell);

  // Wooden Ema Wish Plaque Rack standing beside the shrine
  const emaRack = new THREE.Group();
  emaRack.position.set(2.15, 0, 0.35);
  emaRack.rotation.y = -0.35;
  for (const side of [-0.65, 0.65]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.55, 0.1), cedarMat);
    p.position.set(side, 0.775, 0);
    emaRack.add(p);
  }
  const eRoof = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.14, 0.45), darkCedarMat);
  eRoof.position.y = 1.58;
  const eBar1 = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.05, 0.05), cedarMat);
  eBar1.position.y = 1.2;
  const eBar2 = eBar1.clone();
  eBar2.position.y = 0.85;
  emaRack.add(eRoof, eBar1, eBar2);

  const emaColors = ['#F7D6DC', '#F4DFB0', '#D9E8CE', '#F8E9D2', '#E5D3EC'];
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 5; col++) {
      const plaque = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.14, 0.025),
        new THREE.MeshStandardMaterial({
          color: emaColors[(row * 5 + col) % emaColors.length],
          roughness: 0.78,
        })
      );
      plaque.position.set(-0.46 + col * 0.23, row === 0 ? 1.07 : 0.72, 0.02);
      plaque.rotation.z = ((col + row) % 3 - 1) * 0.08;
      emaRack.add(plaque);
    }
  }
  shrine.add(emaRack);
  enableShadows(shrine);
  westGroup.add(shrine);

  // Stone Tsukubai Basin (蹲踞) beside the Zen garden & shrine path
  const tsukubai = new THREE.Group();
  tsukubai.position.set(-27.2, 0, -8.2);
  const tBasin = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.36, 0.56, 10), stoneMat);
  tBasin.position.y = 0.28;
  const tWater = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.3, 0.04, 12),
    onsenWaterMat
  );
  tWater.position.y = 0.56;
  const tLadle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.65, 6), bambooFenceMat);
  tLadle.rotation.z = Math.PI / 2;
  tLadle.position.set(0.06, 0.6, 0.14);
  tsukubai.add(tBasin, tWater, tLadle);
  enableShadows(tsukubai);
  westGroup.add(tsukubai);

  // 8. Snow-Viewing Stone Lanterns (雪見燈籠) guiding the West Bamboo Grove
  const yukimiCoords: [number, number, boolean][] = [
    [-21.2, 0.4, true],
    [-25.4, 3.8, true],
    [-31.2, 4.1, false],
    [-30.8, -5.6, true],
    [-35.8, -4.5, false],
    [-35.4, 5.2, true],
  ];
  for (const [lx, lz, hasPt] of yukimiCoords) {
    const yl = new THREE.Group();
    const leg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.45, 6), stoneMat);
    leg1.position.set(-0.14, 0.22, 0.08);
    const leg2 = leg1.clone();
    leg2.position.set(0.14, 0.22, 0.08);
    const leg3 = leg1.clone();
    leg3.position.set(0, 0.22, -0.14);
    const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.12, 6), stoneMat);
    tray.position.y = 0.48;
    const firebox = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.2, 0.34, 6),
      zenLanternGlowMat
    );
    firebox.position.y = 0.7;
    const umbrella = new THREE.Mesh(new THREE.ConeGeometry(0.54, 0.24, 6), darkStoneMat);
    umbrella.position.y = 0.98;
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), stoneMat);
    finial.position.y = 1.14;
    yl.add(leg1, leg2, leg3, tray, firebox, umbrella, finial);
    yl.position.set(lx, 0, lz);
    enableShadows(yl);
    westGroup.add(yl);

    if (hasPt) {
      const pt = new THREE.PointLight('#FFB358', 0, 12.5, 1.6);
      pt.position.set(lx, 0.95, lz);
      westGroup.add(pt);
      outdoorNightLights.push(pt);
    }
  }

  // 9. Dense Instanced Emerald Bamboo Grove (72 segmented stalks framing the West sanctuary!)
  const bambooCoords: [number, number, number, number][] = [];
  // West outer thicket (x = -38.5..-35.5)
  for (let i = 0; i < 24; i++) {
    const bx = -38.4 + ((i * 37) % 10) * 0.24;
    const bz = -13.4 + i * 1.22;
    bambooCoords.push([bx, bz, 3.6 + (i % 4) * 0.65, (i % 5 - 2) * 0.03]);
  }
  // North-West border bamboo screen (z = -13.6..-11.8)
  for (let i = 0; i < 18; i++) {
    const bx = -37.2 + i * 1.05;
    const bz = -13.6 + (i % 3) * 0.55;
    bambooCoords.push([bx, bz, 3.8 + (i % 3) * 0.7, (i % 3 - 1) * 0.035]);
  }
  // Scenic inner bamboo clusters flanking the onsen, shrine & west gate
  const innerBambooClusters: [number, number, number][] = [
    [-20.2, -10.5, 4.2], [-20.8, -9.8, 3.7], [-19.8, -9.2, 4.5],
    [-20.4, 9.6, 4.0], [-21.2, 10.4, 4.6], [-20.0, 11.2, 3.8],
    [-24.2, 11.8, 4.3], [-25.0, 12.5, 3.9], [-23.6, 12.8, 4.7],
    [-33.8, 10.8, 4.4], [-34.6, 11.6, 3.9], [-35.2, 10.2, 4.8],
    [-36.5, -1.8, 4.2], [-37.1, -0.8, 4.9], [-36.2, -0.2, 3.7],
    [-36.8, 4.2, 4.5], [-37.4, 5.1, 4.0], [-36.3, 5.8, 4.7],
    [-30.4, -11.4, 4.3], [-29.6, -12.0, 3.8], [-31.5, -11.8, 4.8],
    [-22.2, -11.5, 4.1], [-23.1, -12.2, 4.6], [-21.6, -12.4, 3.9],
    // Outer depth forest beyond x = -39
    [-41.2, -8.5, 5.2], [-42.0, -2.0, 5.5], [-41.4, 4.5, 5.0],
    [-42.2, 10.5, 5.3], [-41.0, -14.0, 5.4], [-40.6, 14.5, 4.8],
  ];
  for (const [bx, bz, bh] of innerBambooClusters) {
    bambooCoords.push([bx, bz, bh, ((bx * 7) % 3 - 1) * 0.028]);
  }

  const bStalkGeo = new THREE.CylinderGeometry(0.085, 0.11, 1.0, 7);
  bStalkGeo.translate(0, 0.5, 0);
  const bStalkInst = new THREE.InstancedMesh(
    bStalkGeo,
    new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.62 }),
    bambooCoords.length
  );
  bStalkInst.castShadow = true;
  bStalkInst.receiveShadow = true;

  const bNodeGeo = new THREE.TorusGeometry(0.102, 0.022, 5, 8);
  bNodeGeo.rotateX(Math.PI / 2);
  const bNodeInst = new THREE.InstancedMesh(
    bNodeGeo,
    new THREE.MeshStandardMaterial({ color: '#587849', roughness: 0.72 }),
    bambooCoords.length * 3
  );

  const bCanopyGeo = new THREE.DodecahedronGeometry(0.76, 0);
  const bCanopyInst = new THREE.InstancedMesh(
    bCanopyGeo,
    new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.84 }),
    bambooCoords.length
  );
  bCanopyInst.castShadow = true;

  const bambooShades = ['#7DA76B', '#689359', '#8FB87B', '#739D62'];
  bambooCoords.forEach(([bx, bz, bh, lean], i) => {
    dummy.position.set(bx, 0, bz);
    dummy.rotation.set(lean, i * 0.8, lean * 0.8);
    dummy.scale.set(1, bh, 1);
    dummy.updateMatrix();
    bStalkInst.setMatrixAt(i, dummy.matrix);
    tmpColor.set(bambooShades[i % bambooShades.length]);
    bStalkInst.setColorAt(i, tmpColor);

    // 3 bamboo node rings per stalk
    for (let n = 0; n < 3; n++) {
      const ny = bh * (0.26 + n * 0.24);
      dummy.position.set(bx + Math.sin(lean * 0.8) * ny, ny, bz + Math.sin(lean) * ny);
      dummy.rotation.set(lean, 0, lean * 0.8);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      bNodeInst.setMatrixAt(i * 3 + n, dummy.matrix);
    }

    // Feathery top foliage puff
    dummy.position.set(
      bx + Math.sin(lean * 0.8) * bh,
      bh - 0.15,
      bz + Math.sin(lean) * bh
    );
    dummy.rotation.set(0, i * 1.4, 0);
    dummy.scale.set(1.25, 0.52, 1.15);
    dummy.updateMatrix();
    bCanopyInst.setMatrixAt(i, dummy.matrix);
    tmpColor.set(bambooShades[(i + 1) % bambooShades.length]);
    bCanopyInst.setColorAt(i, tmpColor);
  });
  bStalkInst.instanceMatrix.needsUpdate = true;
  bNodeInst.instanceMatrix.needsUpdate = true;
  bCanopyInst.instanceMatrix.needsUpdate = true;
  if (bStalkInst.instanceColor) bStalkInst.instanceColor.needsUpdate = true;
  if (bCanopyInst.instanceColor) bCanopyInst.instanceColor.needsUpdate = true;
  bStalkInst.computeBoundingSphere();
  bNodeInst.computeBoundingSphere();
  bCanopyInst.computeBoundingSphere();
  westGroup.add(bStalkInst, bNodeInst, bCanopyInst);

  // 10. Four Sculpted Autumn Crimson Japanese Maple Trees (紅楓 — striking contrast!)
  const mapleCoords: [number, number, number][] = [
    [-22.2, -3.0, 1.08],
    [-33.2, 9.2, 1.15],
    [-36.5, -10.8, 1.12],
    [-25.2, 10.6, 1.02],
  ];
  const mapleTints = ['#D86858', '#E48462', '#CC594E'];
  for (const [mx, mz, msc] of mapleCoords) {
    const maple = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.24, 1.95, 8),
      darkCedarMat
    );
    trunk.position.y = 0.95;
    trunk.rotation.z = 0.08;
    maple.add(trunk);
    const puffs: [number, number, number, number][] = [
      [0.0, 2.35, 0.0, 1.15],
      [0.75, 2.05, 0.35, 0.85],
      [-0.68, 2.1, -0.25, 0.88],
      [0.15, 2.75, -0.2, 0.78],
    ];
    puffs.forEach(([px, py, pz, pr], pi) => {
      const c = new THREE.Mesh(
        new THREE.DodecahedronGeometry(pr, 1),
        new THREE.MeshStandardMaterial({
          color: mapleTints[pi % mapleTints.length],
          roughness: 0.85,
        })
      );
      c.scale.set(1.22, 0.68, 1.12);
      c.position.set(px, py, pz);
      maple.add(c);
    });
    maple.position.set(mx, 0, mz);
    maple.scale.setScalar(msc);
    enableShadows(maple);
    westGroup.add(maple);
  }

  group.add(westGroup);

  // =========================================================================
  // PART B: EAST WING (x ∈ [+18, +39]) — 薰衣草茶丘與風車花田 (Provence Meadow)
  // =========================================================================
  const eastGroup = new THREE.Group();

  // 1. Warm sunlit golden-meadow grass overlay feathering seamlessly from x = +18
  const eastMeadowTex = createBiomeGroundTexture('east_meadow');
  const eastGround = new THREE.Mesh(
    new THREE.PlaneGeometry(28, 38),
    new THREE.MeshStandardMaterial({
      map: eastMeadowTex,
      alphaMap: createSoftEdgeAlphaMask('left'),
      transparent: true,
      depthWrite: false,
      roughness: 0.94,
    })
  );
  eastGround.rotation.x = -Math.PI / 2;
  eastGround.position.set(31.2, 0.008, 1.5);
  eastGround.renderOrder = 1;
  eastGround.receiveShadow = true;
  eastGroup.add(eastGround);

  // 2. East Gateway — European Cream-Stone Rose Pergola Arch (x = +18, z = 2.8)
  const roseArch = new THREE.Group();
  roseArch.position.set(18.0, 0, 2.8);
  roseArch.rotation.y = Math.PI / 2;

  const limestoneMat = new THREE.MeshStandardMaterial({
    map: textures.limestoneMap,
    color: '#F6ECE0',
    roughness: 0.82,
  });
  const roseVineMat = new THREE.MeshStandardMaterial({ color: '#7D9E6C', roughness: 0.86 });
  const roseBloomMat = new THREE.MeshStandardMaterial({ color: '#F096AC', roughness: 0.72 });
  const peachBloomMat = new THREE.MeshStandardMaterial({ color: '#F6C098', roughness: 0.72 });

  for (const side of [-1, 1] as const) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.5, 0.66), limestoneMat);
    base.position.set(side * 3.4, 0.25, 0);
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.46, 3.1, 0.46), limestoneMat);
    col.position.set(side * 3.4, 1.95, 0);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.18, 0.62), creamWoodMat);
    cap.position.set(side * 3.4, 3.56, 0);
    // Wrought-iron lantern bracket on inner side of pillar
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), zenLanternGlowMat);
    globe.position.set(side * 2.95, 2.85, 0);
    roseArch.add(base, col, cap, globe);
  }
  // Curved arched timber trellis spanning the top
  const archSpan = new THREE.Mesh(
    new THREE.TorusGeometry(3.4, 0.14, 8, 22, Math.PI),
    creamWoodMat
  );
  archSpan.position.set(0, 3.55, 0);
  archSpan.scale.set(1, 0.42, 1);
  roseArch.add(archSpan);

  // Climbing rose clusters draping across the arch
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const ang = t * Math.PI;
    const ax = Math.cos(ang) * 3.4;
    const ay = 3.55 + Math.sin(ang) * 3.4 * 0.42;
    const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), roseVineMat);
    leaf.position.set(ax, ay, (i % 2 === 0 ? 1 : -1) * 0.14);
    roseArch.add(leaf);
    if (i % 2 === 0) {
      const rose = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 8, 6),
        i % 4 === 0 ? roseBloomMat : peachBloomMat
      );
      rose.position.set(ax, ay + 0.08, 0.22);
      roseArch.add(rose);
    }
  }
  enableShadows(roseArch);
  eastGroup.add(roseArch);

  const archLight = new THREE.PointLight('#FFC270', 0, 14, 1.5);
  archLight.position.set(18.0, 3.1, 2.8);
  eastGroup.add(archLight);
  outdoorNightLights.push(archLight);

  // 3. Whitewashed European Countryside Picket Fence along East (x = 39) & North-East (z = -14.2)
  const buildCountryFence = (x1: number, z1: number, x2: number, z2: number) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const seg = new THREE.Group();
    seg.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2);
    seg.rotation.y = Math.atan2(dx, dz);

    const rail1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, len), creamWoodMat);
    rail1.position.y = 0.36;
    const rail2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, len), creamWoodMat);
    rail2.position.y = 0.84;
    seg.add(rail1, rail2);

    const postCount = Math.max(2, Math.round(len / 2.8) + 1);
    for (let i = 0; i < postCount; i++) {
      const pz = -len / 2 + (i / (postCount - 1)) * len;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.1, 0.22), limestoneMat);
      post.position.set(0, 0.55, pz);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.14, 4), terracottaMat);
      cap.rotation.y = Math.PI / 4;
      cap.position.set(0, 1.16, pz);
      seg.add(post, cap);
    }

    const picketCount = Math.floor(len / 0.46);
    for (let i = 1; i < picketCount; i++) {
      const pz = -len / 2 + (i / picketCount) * len;
      const picket = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.88, 0.14), creamWoodMat);
      picket.position.set(0, 0.46, pz);
      seg.add(picket);
    }
    enableShadows(seg);
    eastGroup.add(seg);
  };
  buildCountryFence(18.0, -14.2, 39.0, -14.2);
  buildCountryFence(39.0, -14.2, 39.0, 10.6);
  buildCountryFence(18.0, -14.2, 18.0, -2.6);
  buildCountryFence(18.0, 7.8, 18.0, 12.0);

  // 4. Warm Sandstone Flagstone Promenade winding through the East Meadow
  const sandstoneMat = new THREE.MeshStandardMaterial({
    map: createSandstonePathTexture(),
    roughness: 0.88,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const eastMainWalk = new THREE.Mesh(new THREE.PlaneGeometry(18.5, 2.2), sandstoneMat);
  eastMainWalk.rotation.x = -Math.PI / 2;
  eastMainWalk.position.set(24.5, 0.03, 2.6);
  eastMainWalk.receiveShadow = true;
  eastGroup.add(eastMainWalk);

  // Circular sunny plaza connecting windmill, lavender terrace & lakeside pier
  const eastPlaza = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.68, 0.05, 24), sandstoneMat);
  eastPlaza.position.set(32.5, 0.02, 2.0);
  eastPlaza.receiveShadow = true;
  eastGroup.add(eastPlaza);

  // Branch north to the Storybook Windmill & south to the Lakeside Pier
  const eastNorthBranch = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 7.5), sandstoneMat);
  eastNorthBranch.rotation.x = -Math.PI / 2;
  eastNorthBranch.position.set(33.2, 0.028, -2.5);
  eastNorthBranch.receiveShadow = true;
  eastGroup.add(eastNorthBranch);

  const eastSouthBranch = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 6.2), sandstoneMat);
  eastSouthBranch.rotation.x = -Math.PI / 2;
  eastSouthBranch.position.set(33.4, 0.028, 6.4);
  eastSouthBranch.receiveShadow = true;
  eastGroup.add(eastSouthBranch);

  // 5. HERO LANDMARK 1 — Storybook Pastel Stone Windmill Tower (粉彩石砌風車塔, x = 34.0, z = -8.2)
  const windmill = new THREE.Group();
  windmill.position.set(34.0, 0, -8.2);
  windmill.rotation.y = -0.45;

  const wmBase = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.65, 1.35, 16), stoneMat);
  wmBase.position.y = 0.675;
  const wmTower = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 2.28, 5.2, 18), limestoneMat);
  wmTower.position.y = 3.8;
  // Wooden gallery balcony ring
  const wmBalcony = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.05, 0.2, 16), cedarMat);
  wmBalcony.position.y = 4.4;
  const wmRail = new THREE.Mesh(new THREE.TorusGeometry(2.08, 0.055, 8, 22), creamWoodMat);
  wmRail.rotation.x = Math.PI / 2;
  wmRail.position.y = 5.0;
  // Terracotta domed conical roof + brass weathervane finial
  const wmRoof = new THREE.Mesh(new THREE.ConeGeometry(2.02, 2.35, 16), terracottaMat);
  wmRoof.position.y = 7.52;
  const wmFinial = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.75, 6), warmGoldMat);
  wmFinial.position.y = 8.95;
  const wmOrb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), warmGoldMat);
  wmOrb.position.y = 8.72;
  // Arched oak entrance door + warm cottage window
  const wmDoor = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.75, 0.2), cedarMat);
  wmDoor.position.set(0, 0.92, 2.38);
  const wmWinMat = new THREE.MeshStandardMaterial({
    color: '#D5E5EE',
    emissive: '#FFBE6B',
    emissiveIntensity: 0.2,
    roughness: 0.22,
    metalness: 0.3,
  });
  dayNightWindows.push(wmWinMat);
  const wmWin = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.92, 0.16), wmWinMat);
  wmWin.position.set(0, 3.35, 2.04);
  const wmWinBox = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.22, 0.28), cedarMat);
  wmWinBox.position.set(0, 2.82, 2.12);
  const wmWinFlower = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.18, 0.22), roseBloomMat);
  wmWinFlower.position.set(0, 2.98, 2.14);

  // Rotating 4-Sail Windmill Hub!
  const sailHub = new THREE.Group();
  sailHub.position.set(0, 5.75, 1.88);
  const hubCap = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.42, 12), cedarMat);
  hubCap.rotation.x = Math.PI / 2;
  sailHub.add(hubCap);

  const sailClothMat = new THREE.MeshStandardMaterial({
    color: '#FFF6E8',
    roughness: 0.85,
    side: THREE.DoubleSide,
  });
  const sailTrimMat = new THREE.MeshStandardMaterial({ color: '#E8A2B0', roughness: 0.78 });
  for (let b = 0; b < 4; b++) {
    const arm = new THREE.Group();
    arm.rotation.z = (b * Math.PI) / 2;
    const spar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.25, 0.1), cedarMat);
    spar.position.y = 1.68;
    const canvasPanel = new THREE.Mesh(new THREE.BoxGeometry(0.76, 2.55, 0.04), sailClothMat);
    canvasPanel.position.set(0.42, 1.92, 0.04);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.16, 0.06), sailTrimMat);
    trim.position.set(0.42, 3.12, 0.05);
    arm.add(spar, canvasPanel, trim);
    sailHub.add(arm);
  }
  spinBlades.push(sailHub);

  // Stacked flour barrels & peach baskets beside the windmill door
  for (const [bx, bz, by] of [
    [-2.1, 1.65, 0.38],
    [-1.45, 2.1, 0.38],
    [-1.78, 1.85, 1.06],
  ]) {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.72, 10), cedarMat);
    barrel.position.set(bx, by, bz);
    windmill.add(barrel);
  }
  windmill.add(
    wmBase,
    wmTower,
    wmBalcony,
    wmRail,
    wmRoof,
    wmFinial,
    wmOrb,
    wmDoor,
    wmWin,
    wmWinBox,
    wmWinFlower,
    sailHub
  );
  enableShadows(windmill);
  eastGroup.add(windmill);

  const wmLight = new THREE.PointLight('#FFC068', 0, 15, 1.45);
  wmLight.position.set(32.5, 2.8, -5.8);
  eastGroup.add(wmLight);
  outdoorNightLights.push(wmLight);

  // 6. HERO LANDMARK 2 — Terraced Provence Lavender & Golden Chamomile Flower Rows
  const lavenderRowsGroup = new THREE.Group();
  const rowZList = [4.9, 6.2, 7.5, 8.8];
  const spikeCountPerRow = 28;
  const totalSpikes = rowZList.length * spikeCountPerRow;

  const herbMoundGeo = new THREE.SphereGeometry(0.36, 8, 6);
  const herbMoundInst = new THREE.InstancedMesh(
    herbMoundGeo,
    new THREE.MeshStandardMaterial({ color: '#7A996C', roughness: 0.9 }),
    totalSpikes
  );
  const bloomSpikeGeo = new THREE.ConeGeometry(0.11, 0.42, 6);
  const bloomSpikeInst = new THREE.InstancedMesh(
    bloomSpikeGeo,
    new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.78 }),
    totalSpikes * 2
  );
  bloomSpikeInst.castShadow = true;

  const lavenderPalette = ['#9A82C4', '#B29AD8', '#896FB4', '#C3ACE2'];
  const chamomilePalette = ['#F4D06E', '#FFF4CE', '#F0BE5C'];

  let sIdx = 0;
  rowZList.forEach((rz, rIdx) => {
    const isChamomile = rIdx === 1;
    // Whitewashed wooden garden bed edging rail
    const bedEdge = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.16, 0.72), creamWoodMat);
    bedEdge.position.set(26.2, 0.08, rz);
    bedEdge.receiveShadow = true;
    lavenderRowsGroup.add(bedEdge);

    for (let c = 0; c < spikeCountPerRow; c++) {
      const sx = 21.2 + c * 0.36 + ((c % 2) - 0.5) * 0.06;
      const sz = rz + ((c % 3) - 1) * 0.14;
      dummy.position.set(sx, 0.22, sz);
      dummy.rotation.set(0, c * 0.8, 0);
      dummy.scale.set(1.05, 0.62, 0.92);
      dummy.updateMatrix();
      herbMoundInst.setMatrixAt(sIdx, dummy.matrix);

      for (let k = 0; k < 2; k++) {
        dummy.position.set(sx + (k - 0.5) * 0.12, 0.46 + (c % 2) * 0.06, sz + (k - 0.5) * 0.08);
        dummy.rotation.set((k - 0.5) * 0.18, c * 1.1, (c % 3 - 1) * 0.1);
        dummy.scale.set(isChamomile ? 1.15 : 0.95, isChamomile ? 0.55 : 1.1, 1.0);
        dummy.updateMatrix();
        bloomSpikeInst.setMatrixAt(sIdx * 2 + k, dummy.matrix);
        const pal = isChamomile ? chamomilePalette : lavenderPalette;
        tmpColor.set(pal[(c + k + rIdx) % pal.length]);
        bloomSpikeInst.setColorAt(sIdx * 2 + k, tmpColor);
      }
      sIdx++;
    }
  });
  herbMoundInst.instanceMatrix.needsUpdate = true;
  bloomSpikeInst.instanceMatrix.needsUpdate = true;
  if (bloomSpikeInst.instanceColor) bloomSpikeInst.instanceColor.needsUpdate = true;
  herbMoundInst.computeBoundingSphere();
  bloomSpikeInst.computeBoundingSphere();
  lavenderRowsGroup.add(herbMoundInst, bloomSpikeInst);
  eastGroup.add(lavenderRowsGroup);

  // 7. HERO LANDMARK 3 — Sunlit Wooden Lakeside Pier & Moored Pastel Rowboat (x = 33.4, z = 11.4)
  const pier = new THREE.Group();
  pier.position.set(33.4, 0, 10.6);
  pier.rotation.y = 0.13; // align cleanly perpendicular to the gentle south stream!

  for (let p = 0; p < 8; p++) {
    const plank = new THREE.Mesh(
      new THREE.BoxGeometry(2.35, 0.1, 0.42),
      p % 2 === 0 ? creamWoodMat : new THREE.MeshStandardMaterial({ color: '#E2CBAF', roughness: 0.82 })
    );
    plank.position.set(0, 0.24, p * 0.48);
    pier.add(plank);
  }
  for (const [px, pz] of [
    [-1.08, 0.3],
    [1.08, 0.3],
    [-1.08, 1.9],
    [1.08, 1.9],
    [-1.08, 3.4],
    [1.08, 3.4],
  ]) {
    const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 1.05, 8), cedarMat);
    piling.position.set(px, 0.32, pz);
    pier.add(piling);
  }
  // Pier warm brass lantern on the front-right bollard
  const pierGlow = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), zenLanternGlowMat);
  pierGlow.position.set(1.08, 0.98, 3.4);
  const pierCap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.16, 8), terracottaMat);
  pierCap.position.set(1.08, 1.16, 3.4);
  pier.add(pierGlow, pierCap);
  enableShadows(pier);
  eastGroup.add(pier);

  const pierLight = new THREE.PointLight('#FFC472', 0, 12.5, 1.5);
  pierLight.position.set(34.2, 1.35, 13.8);
  eastGroup.add(pierLight);
  outdoorNightLights.push(pierLight);

  // Charming Moored Pastel Sky-Blue & Cream Rowboat gently bobbing on the stream!
  const boat = new THREE.Group();
  boat.position.set(36.2, 0.16, 13.2);
  boat.rotation.y = 0.38;
  const boatHullMat = new THREE.MeshStandardMaterial({ color: '#9AC6DA', roughness: 0.62 });
  const hull = new THREE.Mesh(new THREE.SphereGeometry(1.15, 14, 10, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52), boatHullMat);
  hull.scale.set(0.68, 0.48, 1.35);
  hull.position.y = 0.25;
  const gunwale = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.065, 8, 18), creamWoodMat);
  gunwale.rotation.x = Math.PI / 2;
  gunwale.scale.set(0.82, 1.56, 1);
  gunwale.position.y = 0.26;
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.07, 0.34), cedarMat);
  seat.position.set(0, 0.2, 0);
  const oar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.5, 6), cedarMat);
  oar.rotation.x = Math.PI / 2 - 0.12;
  oar.rotation.z = 0.15;
  oar.position.set(0.32, 0.28, 0.15);
  boat.add(hull, gunwale, seat, oar);
  enableShadows(boat);
  eastGroup.add(boat);
  bobbingObjects.push({ obj: boat, baseY: 0.16, phase: 0.4, amp: 0.055, rollAmp: 0.045 });

  // 8. Cozy Countryside Details: Pergola Tea Picnic Table + Wooden Beehives + Orchard Trees & Cypresses
  const picnic = new THREE.Group();
  picnic.position.set(24.3, 0, -9.7);
  const pTop = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 1.15), creamWoodMat);
  pTop.position.y = 0.78;
  const pCloth = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 0.14, 1.2),
    new THREE.MeshStandardMaterial({ color: '#F3C2CE', roughness: 0.85 })
  );
  pCloth.position.y = 0.79;
  const teapot = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), creamWoodMat);
  teapot.position.set(-0.22, 0.96, 0.05);
  const sconePlate = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.18, 0.04, 12),
    new THREE.MeshStandardMaterial({ color: '#F5D6A2', roughness: 0.75 })
  );
  sconePlate.position.set(0.24, 0.88, -0.06);
  picnic.add(pTop, pCloth, teapot, sconePlate);
  for (const [lx, lz] of [
    [-0.85, -0.42],
    [0.85, -0.42],
    [-0.85, 0.42],
    [0.85, 0.42],
  ]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.78, 0.11), cedarMat);
    leg.position.set(lx, 0.39, lz);
    picnic.add(leg);
  }
  for (const bz of [-0.95, 0.95]) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.09, 0.38), cedarMat);
    bench.position.set(0, 0.44, bz);
    picnic.add(bench);
  }
  enableShadows(picnic);
  eastGroup.add(picnic);

  // Honey Beehives & Rustic Harvest Cart near x = 35.6, z = 0.8
  const apiary = new THREE.Group();
  apiary.position.set(35.6, 0, 0.8);
  for (const [hx, hz, rot] of [
    [-0.45, -0.3, 0.25],
    [0.45, 0.25, -0.2],
  ]) {
    const hive = new THREE.Group();
    const hBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.72, 0.56),
      new THREE.MeshStandardMaterial({ color: '#F2DA9B', roughness: 0.8 })
    );
    hBox.position.y = 0.48;
    const hRoof = new THREE.Mesh(new THREE.ConeGeometry(0.52, 0.28, 4), terracottaMat);
    hRoof.rotation.y = Math.PI / 4;
    hRoof.position.y = 0.98;
    const hStand = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.5), cedarMat);
    hStand.position.y = 0.07;
    hive.add(hStand, hBox, hRoof);
    hive.position.set(hx, 0, hz);
    hive.rotation.y = rot;
    apiary.add(hive);
  }
  enableShadows(apiary);
  eastGroup.add(apiary);

  // Slender Mediterranean Cypress Trees framing the windmill hill & east edge
  const cypressCoords: [number, number, number][] = [
    [29.8, -11.8, 1.15],
    [31.2, -12.4, 1.28],
    [37.4, -11.2, 1.22],
    [37.8, -4.6, 1.08],
    [37.5, 4.8, 1.12],
    [20.2, -12.2, 1.1],
    [41.4, -9.5, 1.32],
    [42.0, -2.5, 1.25],
    [41.2, 4.5, 1.28],
  ];
  const cypressMat1 = new THREE.MeshStandardMaterial({ color: '#5F825A', roughness: 0.88 });
  const cypressMat2 = new THREE.MeshStandardMaterial({ color: '#6F9266', roughness: 0.88 });
  cypressCoords.forEach(([cx, cz, sc], idx) => {
    const cyp = new THREE.Group();
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 1.1, 7), cedarMat);
    tr.position.y = 0.55;
    const body = new THREE.Mesh(
      new THREE.ConeGeometry(0.72, 4.1, 9),
      idx % 2 === 0 ? cypressMat1 : cypressMat2
    );
    body.position.y = 2.85;
    cyp.add(tr, body);
    cyp.position.set(cx, 0, cz);
    cyp.scale.setScalar(sc);
    enableShadows(cyp);
    eastGroup.add(cyp);
  });

  // Sunlit Peach & Citrus Orchard Trees (dotted with pastel peaches & honey lemons!)
  const orchardCoords: [number, number, boolean][] = [
    [21.4, -4.4, true],
    [27.6, -5.2, false],
    [36.8, -1.6, true],
    [21.2, 10.6, false],
  ];
  const orchardLeafMat = new THREE.MeshStandardMaterial({ color: '#86AA68', roughness: 0.85 });
  const peachFruitMat = new THREE.MeshStandardMaterial({ color: '#F59E8E', roughness: 0.55 });
  const lemonFruitMat = new THREE.MeshStandardMaterial({ color: '#F4D46E', roughness: 0.55 });
  for (const [ox, oz, isPeach] of orchardCoords) {
    const tree = new THREE.Group();
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.22, 1.6, 8), cedarMat);
    tr.position.y = 0.8;
    const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.18, 1), orchardLeafMat);
    crown.position.y = 2.3;
    tree.add(tr, crown);
    const fMat = isPeach ? peachFruitMat : lemonFruitMat;
    for (let f = 0; f < 7; f++) {
      const a = (f / 7) * Math.PI * 2;
      const fr = new THREE.Mesh(new THREE.SphereGeometry(0.12, 7, 6), fMat);
      fr.position.set(Math.cos(a) * 0.92, 2.0 + (f % 3) * 0.32, Math.sin(a) * 0.92);
      tree.add(fr);
    }
    tree.position.set(ox, 0, oz);
    enableShadows(tree);
    eastGroup.add(tree);
  }

  // East Warm Flower-Basket Streetlamps
  const eastLampCoords: [number, number, boolean][] = [
    [24.5, 0.9, true],
    [29.8, 0.9, true],
    [35.2, 3.6, true],
    [27.5, -10.2, false],
  ];
  for (const [lx, lz, hasPt] of eastLampCoords) {
    const sl = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 2.25, 8), darkCedarMat);
    pole.position.y = 1.12;
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 8), zenLanternGlowMat);
    globe.position.y = 2.38;
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.2, 8), terracottaMat);
    hat.position.y = 2.6;
    sl.add(pole, globe, hat);
    sl.position.set(lx, 0, lz);
    enableShadows(sl);
    eastGroup.add(sl);

    if (hasPt) {
      const pt = new THREE.PointLight('#FFBE6A', 0, 13.5, 1.55);
      pt.position.set(lx, 2.4, lz);
      eastGroup.add(pt);
      outdoorNightLights.push(pt);
    }
  }

  group.add(eastGroup);

  return {
    group,
    spinBlades,
    steamPuffs,
    bobbingObjects,
  };
}
