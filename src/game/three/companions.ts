import * as THREE from 'three';
import type { AnimalId } from '../types';

export interface AnimalRig {
  id: AnimalId;
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headPivot?: THREE.Group;
  tailPivot: THREE.Group;
  earPivots?: THREE.Group[];
  wingPivots?: THREE.Group[];
  hatSlot: THREE.Group;
  accessorySlot: THREE.Group;
  outfitSlot: THREE.Group;
  hitbox: THREE.Mesh;
  applyCosmetics: (equipped: {
    outfitId: string | null;
    hatId: string | null;
    accessoryId: string | null;
  }) => void;
}

// ---------------------------------------------------------------------------
// Shared procedural textures & storybook woodblock material helpers
// ---------------------------------------------------------------------------

let _washiGrainTex: THREE.CanvasTexture | null = null;
function getWashiGrainTexture(): THREE.CanvasTexture {
  if (_washiGrainTex) return _washiGrainTex;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#F7F4EE';
  ctx.fillRect(0, 0, size, size);

  // Subtle pastel woodblock stipple & fine paper fibers
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 1600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.6 + rand() * 1.4;
    const bright = rand() > 0.45;
    ctx.fillStyle = bright ? 'rgba(255,252,245,0.22)' : 'rgba(130,115,100,0.08)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 90; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 4 + rand() * 9;
    const ang = rand() * Math.PI;
    ctx.strokeStyle = 'rgba(255,250,240,0.14)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.5, 2.5);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  _washiGrainTex = tex;
  return tex;
}

function woodblockMat(
  color: string | number,
  roughness = 0.84,
  metalness = 0.02,
  doubleSide = false
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    map: getWashiGrainTexture(),
    roughness,
    metalness,
    side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
  });
}

function matte(color: string | number, roughness = 0.82, metalness = 0.02) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function glossy(color: string | number, roughness = 0.14, metalness = 0.08) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function goldMat(color = '#F1C96D') {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.24,
    metalness: 0.72,
  });
}

function enableShadows(group: THREE.Object3D) {
  group.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
}

function clearGroup(group: THREE.Group) {
  while (group.children.length > 0) {
    const child = group.children[0];
    group.remove(child);
    child.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
        else m.material?.dispose();
      }
    });
  }
}

function createContactShadow(shadowMap: THREE.Texture, radius = 0.62): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(radius * 2, radius * 2),
    new THREE.MeshBasicMaterial({
      map: shadowMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.76,
    })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.025;
  mesh.renderOrder = 1;
  return mesh;
}

// ---------------------------------------------------------------------------
// Procedural Storybook Decal Textures (Cheek Swirls & Signature Eyes)
// ---------------------------------------------------------------------------

const _swirlTexCache = new Map<string, THREE.CanvasTexture>();
function getSwirlCheekTexture(bgHex: string, swirlHex: string): THREE.CanvasTexture {
  const key = `${bgHex}_${swirlHex}`;
  const cached = _swirlTexCache.get(key);
  if (cached) return cached;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);
  const cx = size / 2;
  const cy = size / 2;
  const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, size * 0.48);
  grad.addColorStop(0, bgHex);
  grad.addColorStop(0.84, bgHex);
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.48, 0, Math.PI * 2);
  ctx.fill();

  // Delicate Japanese woodblock spiral swirl
  ctx.strokeStyle = swirlHex;
  ctx.lineWidth = 4.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  const turns = 2.15;
  const steps = 64;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ang = t * Math.PI * 2 * turns + 0.5;
    const r = 3 + t * 34;
    const x = cx + Math.cos(ang) * r;
    const y = cy + Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  _swirlTexCache.set(key, tex);
  return tex;
}

type EyeStyle = 'remi' | 'zilan' | 'xixi' | 'senyu' | 'xingyu' | 'taorong';
const _eyeTexCache = new Map<string, THREE.CanvasTexture>();
function getIllustratedEyeTexture(style: EyeStyle, side: -1 | 1): THREE.CanvasTexture {
  const key = `${style}_${side}`;
  const cached = _eyeTexCache.get(key);
  if (cached) return cached;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  // Mirror horizontally for right/left symmetry where lashes sweep outward
  ctx.save();
  if (side < 0) {
    ctx.translate(size, 0);
    ctx.scale(-1, 1);
  }

  if (style === 'remi') {
    // Plump joyful charcoal-espresso oval with warm honey lower iris + bright dual highlight
    ctx.fillStyle = '#2C211C';
    ctx.beginPath();
    ctx.ellipse(128, 130, 74, 92, -0.06, 0, Math.PI * 2);
    ctx.fill();

    const irisGrad = ctx.createRadialGradient(128, 166, 8, 128, 160, 56);
    irisGrad.addColorStop(0, '#785038');
    irisGrad.addColorStop(1, 'rgba(44,33,28,0)');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.ellipse(128, 162, 52, 42, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(104, 92, 24, 30, -0.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(154, 164, 10, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'zilan') {
    // Cheerful fox eye: glossy espresso-plum oval + warm violet sheen + dainty corner lash
    ctx.strokeStyle = '#382622';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(176, 86);
    ctx.quadraticCurveTo(206, 76, 224, 62);
    ctx.stroke();

    ctx.fillStyle = '#362420';
    ctx.beginPath();
    ctx.ellipse(124, 132, 72, 88, -0.08, 0, Math.PI * 2);
    ctx.fill();

    const irisGrad = ctx.createRadialGradient(124, 168, 6, 124, 162, 54);
    irisGrad.addColorStop(0, '#9B6B9B');
    irisGrad.addColorStop(1, 'rgba(54,36,32,0)');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.ellipse(124, 164, 52, 40, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFDF9';
    ctx.beginPath();
    ctx.ellipse(98, 94, 24, 31, -0.18, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(150, 166, 9, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'xixi') {
    // Dreamy starry seal eye: soft winged chestnut lashes + warm rosy-brown iris + sakura-star sparkle!
    // Soft white sclera corners
    ctx.fillStyle = '#FFFBF5';
    ctx.beginPath();
    ctx.ellipse(124, 134, 88, 72, -0.05, 0, Math.PI * 2);
    ctx.fill();

    // Chestnut-cocoa iris
    const irisGrad = ctx.createLinearGradient(124, 72, 124, 200);
    irisGrad.addColorStop(0, '#4E3530');
    irisGrad.addColorStop(0.55, '#785249');
    irisGrad.addColorStop(1, '#D39A94');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.ellipse(122, 136, 70, 68, 0, 0, Math.PI * 2);
    ctx.fill();

    // Deep pupil
    ctx.fillStyle = '#3D2622';
    ctx.beginPath();
    ctx.ellipse(122, 132, 34, 38, 0, 0, Math.PI * 2);
    ctx.fill();

    // Curved winged upper eyelash
    ctx.strokeStyle = '#4B322C';
    ctx.lineWidth = 17;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(42, 118);
    ctx.quadraticCurveTo(116, 46, 198, 92);
    ctx.quadraticCurveTo(222, 102, 238, 80);
    ctx.stroke();

    // Secondary delicate lash flick
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(198, 104);
    ctx.lineTo(228, 104);
    ctx.stroke();

    // Iconic 4-petal white sakura-star catchlight!
    ctx.fillStyle = '#FFFFFF';
    const sx = 96;
    const sy = 112;
    for (let k = 0; k < 4; k++) {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate((k * Math.PI) / 2 + Math.PI / 4);
      ctx.beginPath();
      ctx.ellipse(0, -14, 9, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(154, 162, 12, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'senyu') {
    // Senyu: Elegant serene almond-shaped deer spirit eye with long graceful winged lashes!
    ctx.fillStyle = '#FFFDF7';
    ctx.beginPath();
    ctx.moveTo(32, 142);
    ctx.quadraticCurveTo(118, 66, 214, 116);
    ctx.quadraticCurveTo(148, 196, 32, 142);
    ctx.closePath();
    ctx.fill();

    // Soft cocoa-olive almond iris
    const irisGrad = ctx.createLinearGradient(118, 86, 118, 178);
    irisGrad.addColorStop(0, '#46352C');
    irisGrad.addColorStop(0.6, '#6E5546');
    irisGrad.addColorStop(1, '#A6886E');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.ellipse(120, 134, 54, 48, -0.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#33241D';
    ctx.beginPath();
    ctx.ellipse(120, 132, 24, 24, 0, 0, Math.PI * 2);
    ctx.fill();

    // Crisp highlight
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(98, 114, 16, 12, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(146, 152, 7, 0, Math.PI * 2);
    ctx.fill();

    // Sleek sweeping dark upper lash wing
    ctx.strokeStyle = '#3E2E26';
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(28, 142);
    ctx.quadraticCurveTo(112, 62, 206, 110);
    ctx.quadraticCurveTo(226, 118, 244, 96);
    ctx.stroke();

    // Subtle delicate lower liner
    ctx.lineWidth = 7;
    ctx.strokeStyle = 'rgba(72,54,44,0.55)';
    ctx.beginPath();
    ctx.moveTo(64, 162);
    ctx.quadraticCurveTo(132, 180, 188, 144);
    ctx.stroke();
  } else if (style === 'xingyu') {
    // Xingyu: Luminous owl eye — creamy sclera rim, deep espresso-amber iris, golden lower crescent glow & gentle lash flick
    ctx.fillStyle = '#FFF9EC';
    ctx.beginPath();
    ctx.ellipse(126, 134, 88, 80, -0.05, 0, Math.PI * 2);
    ctx.fill();

    const irisGrad = ctx.createLinearGradient(124, 62, 124, 206);
    irisGrad.addColorStop(0, '#3C2A21');
    irisGrad.addColorStop(0.58, '#6B4D35');
    irisGrad.addColorStop(1, '#CFA668');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.ellipse(124, 134, 72, 74, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#2F1F18';
    ctx.beginPath();
    ctx.ellipse(124, 126, 36, 38, 0, 0, Math.PI * 2);
    ctx.fill();

    // Crisp upper owl lash arc with dainty outer flick
    ctx.strokeStyle = '#3F2D25';
    ctx.lineWidth = 15;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(46, 114);
    ctx.quadraticCurveTo(122, 46, 200, 94);
    ctx.quadraticCurveTo(222, 102, 236, 84);
    ctx.stroke();

    // Bright starlight catchlights
    ctx.fillStyle = '#FFFDF9';
    ctx.beginPath();
    ctx.ellipse(98, 102, 22, 25, -0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(154, 162, 10, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Taorong: Sweet glossy bunny eye — warm cocoa oval with soft caramel sheen, dainty outer lash & twin catchlights
    ctx.fillStyle = '#3B2820';
    ctx.beginPath();
    ctx.ellipse(124, 134, 76, 86, -0.05, 0, Math.PI * 2);
    ctx.fill();

    const irisGrad = ctx.createRadialGradient(124, 170, 8, 124, 164, 58);
    irisGrad.addColorStop(0, '#A57452');
    irisGrad.addColorStop(1, 'rgba(59,40,32,0)');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.ellipse(124, 166, 56, 44, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cute tiny upturned outer bunny eyelash
    ctx.strokeStyle = '#3E2B23';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(182, 86);
    ctx.quadraticCurveTo(208, 78, 224, 62);
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(98, 98, 23, 27, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(150, 164, 10, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  _eyeTexCache.set(key, tex);
  return tex;
}

/**
 * Builds a subtly curved spherical eye disc using the companion's bespoke storybook eye texture.
 * Looks richly 3D and illustrated from every angle without flat-plane clipping.
 */
function createIllustratedEyeMesh(
  style: EyeStyle,
  side: -1 | 1,
  width: number,
  height: number,
  headRadius = 0.33
): THREE.Mesh {
  // Match curvature radius to the head sphere so center AND winged lashes hug the face with zero clipping!
  const phiLength = Math.min(Math.PI * 0.48, width / headRadius);
  const thetaLength = Math.min(Math.PI * 0.48, height / headRadius);
  const geo = new THREE.SphereGeometry(
    headRadius,
    14,
    12,
    Math.PI * 0.5 - phiLength * 0.5,
    phiLength,
    Math.PI * 0.5 - thetaLength * 0.5,
    thetaLength
  );
  // Remap UVs cleanly across [0..1] in X/Y and shift origin to front apex
  const uv = geo.attributes.uv;
  const pos = geo.attributes.position;
  let minX = Infinity,
    maxX = -Infinity,
    minY = Infinity,
    maxY = -Infinity;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const spanX = Math.max(1e-4, maxX - minX);
  const spanY = Math.max(1e-4, maxY - minY);
  for (let i = 0; i < pos.count; i++) {
    const u = (pos.getX(i) - minX) / spanX;
    const v = (pos.getY(i) - minY) / spanY;
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
  geo.translate(0, 0, -headRadius + 0.005);

  const mat = new THREE.MeshStandardMaterial({
    map: getIllustratedEyeTexture(style, side),
    transparent: true,
    alphaTest: 0.08,
    roughness: 0.16,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  return new THREE.Mesh(geo, mat);
}

function createSwirlCheekMesh(
  bgHex: string,
  swirlHex: string,
  diameter: number,
  aspectX = 1,
  aspectY = 1,
  headRadius = 0.34
): THREE.Mesh {
  const phiLength = Math.min(Math.PI * 0.52, (diameter * aspectX) / headRadius);
  const thetaLength = Math.min(Math.PI * 0.52, (diameter * aspectY) / headRadius);
  const geo = new THREE.SphereGeometry(
    headRadius,
    14,
    12,
    Math.PI * 0.5 - phiLength * 0.5,
    phiLength,
    Math.PI * 0.5 - thetaLength * 0.5,
    thetaLength
  );
  const uv = geo.attributes.uv;
  const pos = geo.attributes.position;
  let minX = Infinity,
    maxX = -Infinity,
    minY = Infinity,
    maxY = -Infinity;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const spanX = Math.max(1e-4, maxX - minX);
  const spanY = Math.max(1e-4, maxY - minY);
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, (pos.getX(i) - minX) / spanX, (pos.getY(i) - minY) / spanY);
  }
  uv.needsUpdate = true;
  geo.translate(0, 0, -headRadius + 0.006);

  const mat = new THREE.MeshStandardMaterial({
    map: getSwirlCheekTexture(bgHex, swirlHex),
    transparent: true,
    alphaTest: 0.06,
    roughness: 0.85,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  return new THREE.Mesh(geo, mat);
}

// ---------------------------------------------------------------------------
// Shared Botanical & Sculptural Ornament Helpers
// ---------------------------------------------------------------------------

/**
 * Heart-notched 5-petal sakura blossom with crisp cream 5-ray star stamen
 * (faithful to Xixi's & Senyu's exact woodblock sakura flowers!).
 */
function buildDetailedSakura(
  petalColor = '#F2A9B6',
  centerColor = '#FFF5E4',
  scale = 1
): THREE.Group {
  const g = new THREE.Group();
  const petalShape = new THREE.Shape();
  petalShape.moveTo(0, 0);
  petalShape.bezierCurveTo(-0.045, 0.03, -0.065, 0.095, -0.025, 0.128);
  petalShape.lineTo(0, 0.104); // signature sakura petal notch!
  petalShape.lineTo(0.025, 0.128);
  petalShape.bezierCurveTo(0.065, 0.095, 0.045, 0.03, 0, 0);

  const petalGeo = new THREE.ExtrudeGeometry(petalShape, {
    depth: 0.016,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.005,
    bevelSegments: 2,
  });
  petalGeo.translate(0, 0, -0.008);

  const pMat = woodblockMat(petalColor, 0.68);
  for (let i = 0; i < 5; i++) {
    const p = new THREE.Mesh(petalGeo, pMat);
    const a = (i / 5) * Math.PI * 2;
    p.rotation.z = a;
    p.rotation.x = -0.14; // gently cupped forward
    g.add(p);
  }

  // Crisp 5-ray cream star stamen in center
  const rayMat = matte(centerColor, 0.55);
  const rayGeo = new THREE.CapsuleGeometry(0.007, 0.036, 4, 6);
  for (let i = 0; i < 5; i++) {
    const r = new THREE.Mesh(rayGeo, rayMat);
    const a = (i / 5) * Math.PI * 2;
    r.position.set(Math.sin(-a) * 0.018, Math.cos(a) * 0.018, 0.018);
    r.rotation.z = a;
    g.add(r);
  }
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), rayMat);
  core.position.z = 0.018;
  g.add(core);

  g.scale.setScalar(scale);
  return g;
}

/**
 * Cute 4-petal pastel woodblock blossom (for Zilan's hips & Senyu's back mantle).
 */
function buildFourPetalBlossom(color: string, centerColor = '#FAF2E2', scale = 1): THREE.Group {
  const g = new THREE.Group();
  const mat = woodblockMat(color, 0.72);
  const pGeo = new THREE.SphereGeometry(0.038, 10, 8);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const p = new THREE.Mesh(pGeo, mat);
    p.scale.set(1.15, 0.85, 0.35);
    p.position.set(Math.cos(a) * 0.038, Math.sin(a) * 0.038, 0);
    p.rotation.z = a;
    g.add(p);
  }
  const c = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), matte(centerColor, 0.6));
  c.position.z = 0.01;
  g.add(c);
  g.scale.setScalar(scale);
  return g;
}

/**
 * Sculpted pointed leaf blade (`ExtrudeGeometry` with soft bevel).
 */
function buildLeafMesh(
  length: number,
  width: number,
  mat: THREE.Material,
  depth = 0.016
): THREE.Mesh {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(-width * 0.65, length * 0.32, -width * 0.5, length * 0.75, 0, length);
  s.bezierCurveTo(width * 0.5, length * 0.75, width * 0.65, length * 0.32, 0, 0);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.35,
    bevelSize: depth * 0.3,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -depth / 2);
  return new THREE.Mesh(geo, mat);
}

// ---------------------------------------------------------------------------
// 1. REMI — Butter-Yellow Electric Mouse (faithful to 111_79ddab9f.png)
// ---------------------------------------------------------------------------
function buildRemi(
  bodyPivot: THREE.Group,
  headPivot: THREE.Group,
  tailPivot: THREE.Group,
  earPivots: THREE.Group[],
  hatSlot: THREE.Group,
  accessorySlot: THREE.Group,
  outfitSlot: THREE.Group
) {
  const yellowMat = woodblockMat('#F6D77E', 0.82);
  const creamBellyMat = woodblockMat('#FCF2D4', 0.86);
  const charcoalMat = woodblockMat('#2F241D', 0.74);
  const mouthDarkMat = matte('#442A23', 0.7);
  const tongueMat = matte('#E89A8C', 0.68);

  // Sculpted plump pear-teardrop plush body (LatheGeometry, y = 0.04 -> 0.84)
  const bodyProfile = [
    new THREE.Vector2(0.0, 0.05),
    new THREE.Vector2(0.22, 0.06),
    new THREE.Vector2(0.35, 0.14),
    new THREE.Vector2(0.41, 0.27),
    new THREE.Vector2(0.395, 0.42),
    new THREE.Vector2(0.34, 0.58),
    new THREE.Vector2(0.275, 0.72),
    new THREE.Vector2(0.22, 0.82),
  ];
  const torso = new THREE.Mesh(new THREE.LatheGeometry(bodyProfile, 24), yellowMat);
  torso.scale.set(1.03, 1.0, 0.94);
  bodyPivot.add(torso);

  // Seamless warm cream-ivory tummy & chest front blending cleanly up to chin
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.33, 20, 16), creamBellyMat);
  belly.scale.set(0.92, 1.08, 0.66);
  belly.position.set(0, 0.42, 0.17);
  bodyPivot.add(belly);

  // Two iconic curved charcoal-espresso back stripes
  for (const [sy, sz, r] of [
    [0.54, -0.255, 0.25],
    [0.34, -0.305, 0.29],
  ]) {
    const stripe = new THREE.Mesh(
      new THREE.TorusGeometry(r, 0.036, 8, 18, Math.PI * 0.62),
      charcoalMat
    );
    stripe.rotation.x = Math.PI / 2;
    stripe.rotation.z = Math.PI * 0.19;
    stripe.position.set(0, sy, sz + r * 0.62);
    stripe.scale.set(1, 0.95, 1.15);
    bodyPivot.add(stripe);
  }

  // Plump rounded feet angled slightly outward with 3 delicate espresso toe lines!
  for (const side of [-1, 1]) {
    const footGroup = new THREE.Group();
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.125, 16, 12), yellowMat);
    foot.scale.set(0.9, 0.68, 1.42);
    footGroup.add(foot);

    for (const tx of [-0.036, 0, 0.036]) {
      const toe = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.055, 4, 6), charcoalMat);
      toe.rotation.x = Math.PI / 2.4;
      toe.position.set(tx, 0.025, 0.148);
      footGroup.add(toe);
    }

    footGroup.position.set(side * 0.22, 0.085, 0.17);
    footGroup.rotation.y = -side * 0.34;
    footGroup.rotation.x = -0.1;
    bodyPivot.add(footGroup);
  }

  // Tucked chunky little front arms resting softly over cream tummy with cute paw fingers
  for (const side of [-1, 1]) {
    const armGroup = new THREE.Group();
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.16, 8, 14), yellowMat);
    arm.scale.set(1.0, 1.0, 0.85);
    armGroup.add(arm);

    for (const fx of [-0.024, 0, 0.024]) {
      const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.007, 0.028, 4, 6), charcoalMat);
      finger.position.set(fx, -0.125, 0.055);
      finger.rotation.x = 0.25;
      armGroup.add(finger);
    }

    armGroup.position.set(side * 0.225, 0.44, 0.265);
    armGroup.rotation.set(0.28, -side * 0.22, side * 0.34);
    bodyPivot.add(armGroup);
  }

  // ---- HEAD PIVOT (y = 0.94) ----
  headPivot.position.set(0, 0.94, 0.03);
  bodyPivot.add(headPivot);

  // Chubby plush cheeks-wide head (sculpted soft bean/apple profile)
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.365, 26, 22), yellowMat);
  head.scale.set(1.13, 0.96, 0.98);
  headPivot.add(head);

  // Soft cream muzzle/chin highlight blending gently into the lower face
  const chinGlow = new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 14), creamBellyMat);
  chinGlow.scale.set(1.15, 0.72, 0.65);
  chinGlow.position.set(0, -0.145, 0.2);
  headPivot.add(chinGlow);

  // 5 playful messy-cute forehead fur tufts sweeping slightly right (111_79ddab9f.png!)
  const tuftSpecs: [number, number, number, number, number, number][] = [
    [-0.14, 0.305, 0.14, 0.042, 0.11, 0.55],
    [-0.06, 0.338, 0.13, 0.046, 0.13, 0.28],
    [0.02, 0.352, 0.12, 0.052, 0.145, -0.04],
    [0.095, 0.332, 0.11, 0.044, 0.125, -0.34],
    [0.165, 0.295, 0.08, 0.036, 0.1, -0.62],
  ];
  for (const [tx, ty, tz, r, h, rz] of tuftSpecs) {
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(r, h, 10), yellowMat);
    tuft.scale.set(1, 1, 0.7);
    tuft.position.set(tx, ty, tz);
    tuft.rotation.set(0.24, 0, rz);
    headPivot.add(tuft);
  }

  // Fluffy lower cheek fur spikes flaring outward on both sides!
  for (const side of [-1, 1]) {
    for (let k = 0; k < 2; k++) {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.13, 8), yellowMat);
      sp.scale.set(1, 1, 0.6);
      sp.position.set(side * (0.37 + k * 0.015), -0.12 - k * 0.075, 0.04 - k * 0.03);
      sp.rotation.z = -side * (1.35 + k * 0.22);
      headPivot.add(sp);
    }
  }

  // Iconic wide leaf-shaped arched ears with crisp slanted dark-espresso tips!
  const earShape = new THREE.Shape();
  earShape.moveTo(-0.075, 0);
  earShape.bezierCurveTo(-0.13, 0.14, -0.135, 0.34, -0.078, 0.47);
  earShape.bezierCurveTo(-0.04, 0.55, -0.01, 0.61, 0.0, 0.64);
  earShape.bezierCurveTo(0.035, 0.56, 0.085, 0.44, 0.11, 0.32);
  earShape.bezierCurveTo(0.13, 0.2, 0.11, 0.08, 0.075, 0);
  earShape.closePath();

  const earGeo = new THREE.ExtrudeGeometry(earShape, {
    depth: 0.055,
    bevelEnabled: true,
    bevelThickness: 0.028,
    bevelSize: 0.022,
    bevelSegments: 3,
  });
  earGeo.translate(0, 0, -0.0275);

  // Slanted charcoal tip cap wrapping seamlessly around the top ~36% of each ear
  const tipShape = new THREE.Shape();
  tipShape.moveTo(-0.095, 0.42);
  tipShape.bezierCurveTo(-0.06, 0.54, -0.018, 0.61, 0.0, 0.65);
  tipShape.bezierCurveTo(0.04, 0.57, 0.088, 0.45, 0.112, 0.34);
  tipShape.quadraticCurveTo(0.01, 0.39, -0.095, 0.42);
  tipShape.closePath();

  const tipGeo = new THREE.ExtrudeGeometry(tipShape, {
    depth: 0.062,
    bevelEnabled: true,
    bevelThickness: 0.029,
    bevelSize: 0.023,
    bevelSegments: 3,
  });
  tipGeo.translate(0, 0, -0.031);

  for (const side of [-1, 1]) {
    const eg = new THREE.Group();
    const base = new THREE.Mesh(earGeo, yellowMat);
    const tip = new THREE.Mesh(tipGeo, charcoalMat);
    eg.add(base, tip);
    if (side < 0) eg.scale.x = -1;
    eg.position.set(side * 0.23, 0.22, -0.01);
    eg.rotation.z = -side * 0.44;
    eg.rotation.x = 0.06;
    headPivot.add(eg);
    earPivots.push(eg);
  }

  // Illustrated storybook eyes seated flush on the curved face!
  for (const side of [-1, 1] as const) {
    const eye = createIllustratedEyeMesh('remi', side, 0.135, 0.155, 0.37);
    eye.position.set(side * 0.148, 0.048, 0.336);
    eye.rotation.y = side * 0.36;
    eye.rotation.x = -0.05;
    headPivot.add(eye);
  }

  // Tiny crisp triangular charcoal nose
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), charcoalMat);
  nose.scale.set(1.25, 0.72, 0.7);
  nose.position.set(0, -0.005, 0.366);
  headPivot.add(nose);

  // Joyful laughing open mouth with curved `^` upper lip & coral tongue!
  const mouthCavity = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 12), mouthDarkMat);
  mouthCavity.scale.set(1.02, 1.24, 0.34);
  mouthCavity.position.set(0, -0.082, 0.35);
  const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 10), tongueMat);
  tongue.scale.set(1.0, 0.92, 0.4);
  tongue.position.set(0, -0.105, 0.357);
  // Crisp cute cat-smile lip arches
  for (const side of [-1, 1]) {
    const lip = new THREE.Mesh(
      new THREE.TorusGeometry(0.036, 0.0085, 6, 12, Math.PI * 0.72),
      charcoalMat
    );
    lip.position.set(side * 0.032, -0.035, 0.361);
    lip.rotation.z = side > 0 ? Math.PI * 1.15 : Math.PI * 1.13;
    headPivot.add(lip);
  }
  headPivot.add(mouthCavity, tongue);

  // Signature russet-terracotta spiral-swirl cheeks curved flush onto face!
  for (const side of [-1, 1]) {
    const cheek = createSwirlCheekMesh('#BA5B3E', '#FBF1D4', 0.19, 1.04, 0.94, 0.37);
    cheek.position.set(side * 0.258, -0.066, 0.278);
    cheek.rotation.y = side * 0.66;
    cheek.rotation.x = 0.1;
    headPivot.add(cheek);
  }

  // ---- SCULPTED ZIGZAG LIGHTNING TAIL (tailPivot) ----
  tailPivot.position.set(0, 0.24, -0.34);
  const tailShape = new THREE.Shape();
  tailShape.moveTo(0.0, 0.0);
  tailShape.lineTo(0.2, 0.06);
  tailShape.lineTo(0.14, 0.24);
  tailShape.lineTo(0.36, 0.31);
  tailShape.lineTo(0.26, 0.51);
  tailShape.lineTo(0.66, 0.78);
  tailShape.lineTo(0.42, 0.96);
  tailShape.lineTo(0.07, 0.58);
  tailShape.lineTo(0.17, 0.4);
  tailShape.lineTo(-0.04, 0.32);
  tailShape.lineTo(0.05, 0.16);
  tailShape.lineTo(-0.04, 0.07);
  tailShape.closePath();

  const tailGeo = new THREE.ExtrudeGeometry(tailShape, {
    depth: 0.062,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.018,
    bevelSegments: 2,
  });
  tailGeo.translate(0, 0, -0.031);
  const tailMain = new THREE.Mesh(tailGeo, yellowMat);
  tailMain.rotation.y = Math.PI / 2;

  // Espresso-charcoal root segment
  const baseShape = new THREE.Shape();
  baseShape.moveTo(-0.045, 0.07);
  baseShape.lineTo(0.0, -0.005);
  baseShape.lineTo(0.205, 0.058);
  baseShape.lineTo(0.16, 0.195);
  baseShape.lineTo(0.03, 0.17);
  baseShape.closePath();
  const baseGeo = new THREE.ExtrudeGeometry(baseShape, {
    depth: 0.068,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.016,
    bevelSegments: 2,
  });
  baseGeo.translate(0, 0, -0.034);
  const tailBase = new THREE.Mesh(baseGeo, charcoalMat);
  tailBase.rotation.y = Math.PI / 2;

  // Crisp pointed charcoal-espresso lightning tip!
  const tipTailShape = new THREE.Shape();
  tipTailShape.moveTo(0.41, 0.61);
  tipTailShape.lineTo(0.67, 0.78);
  tipTailShape.lineTo(0.42, 0.97);
  tipTailShape.lineTo(0.27, 0.8);
  tipTailShape.closePath();
  const tipTailGeo = new THREE.ExtrudeGeometry(tipTailShape, {
    depth: 0.068,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.016,
    bevelSegments: 2,
  });
  tipTailGeo.translate(0, 0, -0.034);
  const tailTip = new THREE.Mesh(tipTailGeo, charcoalMat);
  tailTip.rotation.y = Math.PI / 2;

  tailPivot.add(tailMain, tailBase, tailTip);
  bodyPivot.add(tailPivot);

  // Cosmetic slots (hatSlot is local to headPivot)
  hatSlot.position.set(0, 0.35, 0.0);
  accessorySlot.position.set(0, 0.66, 0.33);
  outfitSlot.position.set(0, 0.5, 0);
}

// ---------------------------------------------------------------------------
// 2. ZILAN — Lavender Cloud-Tail Fox (faithful to 222_754cac25.png)
// ---------------------------------------------------------------------------
function buildZilan(
  bodyPivot: THREE.Group,
  headPivot: THREE.Group,
  tailPivot: THREE.Group,
  earPivots: THREE.Group[],
  hatSlot: THREE.Group,
  accessorySlot: THREE.Group,
  outfitSlot: THREE.Group
) {
  const lavMat = woodblockMat('#C59FCE', 0.84);
  const deepLavMat = woodblockMat('#9A72A6', 0.82);
  const creamMat = woodblockMat('#FAF3E5', 0.86);
  const tealMat = woodblockMat('#7DA3A0', 0.78);
  const blushPetalMat = woodblockMat('#B57DB5', 0.8);
  const darkMat = matte('#3A2924', 0.7);
  const tongueMat = matte('#E89EA1', 0.68);

  // Graceful seated-agile fox torso (LatheGeometry)
  const torsoProfile = [
    new THREE.Vector2(0.0, 0.08),
    new THREE.Vector2(0.24, 0.1),
    new THREE.Vector2(0.32, 0.22),
    new THREE.Vector2(0.31, 0.38),
    new THREE.Vector2(0.26, 0.54),
    new THREE.Vector2(0.2, 0.68),
    new THREE.Vector2(0.15, 0.76),
  ];
  const torso = new THREE.Mesh(new THREE.LatheGeometry(torsoProfile, 22), lavMat);
  torso.scale.set(0.94, 1.0, 1.12);
  torso.position.set(0, 0.04, -0.02);
  bodyPivot.add(torso);

  // Sculpted rounded fox haunches + iconic pale-gold 4-petal blossoms on each hip!
  for (const side of [-1, 1]) {
    const haunch = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 14), lavMat);
    haunch.scale.set(0.84, 1.02, 1.12);
    haunch.position.set(side * 0.16, 0.26, -0.08);
    bodyPivot.add(haunch);

    const b1 = buildFourPetalBlossom('#F5DC98', '#FCF4DC', 0.92);
    b1.position.set(side * 0.325, 0.37, -0.04);
    b1.rotation.y = side * (Math.PI / 2 - 0.12);
    const b2 = buildFourPetalBlossom('#F5DC98', '#FCF4DC', 0.82);
    b2.position.set(side * 0.315, 0.26, -0.14);
    b2.rotation.y = side * (Math.PI / 2 + 0.15);
    bodyPivot.add(b1, b2);
  }

  // Front legs & rear tucked paws with ivory-cream socks and tiny toe marks
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.056, 0.34, 12), lavMat);
    leg.position.set(side * 0.125, 0.26, 0.19);
    leg.rotation.x = 0.08;
    const sock = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.08, 6, 10), creamMat);
    sock.position.set(side * 0.125, 0.085, 0.205);
    const pawPad = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), creamMat);
    pawPad.scale.set(1.0, 0.65, 1.25);
    pawPad.position.set(side * 0.125, 0.05, 0.235);
    bodyPivot.add(leg, sock, pawPad);

    // Rear tucked cream paw
    const backPaw = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), creamMat);
    backPaw.scale.set(0.95, 0.62, 1.38);
    backPaw.position.set(side * 0.19, 0.065, 0.03);
    backPaw.rotation.y = -side * 0.25;
    bodyPivot.add(backPaw);
  }

  // Dramatic jagged 7-tuft ivory-cream fluffy chest mane (iconic to 222_754cac25.png!)
  const maneGroup = new THREE.Group();
  maneGroup.position.set(0, 0.62, 0.16);
  const maneCore = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), creamMat);
  maneCore.scale.set(1.18, 0.85, 0.72);
  maneGroup.add(maneCore);

  const tuftAngles = [-0.85, -0.52, -0.24, 0, 0.24, 0.52, 0.85];
  for (let i = 0; i < tuftAngles.length; i++) {
    const a = tuftAngles[i];
    const centerBoost = 1 - Math.abs(a) * 0.45;
    const lock = buildLeafMesh(0.27 * centerBoost, 0.115, creamMat, 0.036);
    lock.position.set(Math.sin(a) * 0.15, -0.02, Math.cos(a) * 0.11);
    lock.rotation.set(Math.PI + 0.28, a * 0.7, a * 0.52);
    maneGroup.add(lock);
  }
  bodyPivot.add(maneGroup);

  // Two cute sage-teal back sprout leaves peeking up behind shoulders!
  const backLeaf1 = buildLeafMesh(0.2, 0.085, tealMat, 0.018);
  backLeaf1.position.set(-0.04, 0.57, -0.2);
  backLeaf1.rotation.set(-0.65, 0.15, 0.22);
  const backLeaf2 = buildLeafMesh(0.17, 0.075, tealMat, 0.018);
  backLeaf2.position.set(0.05, 0.53, -0.22);
  backLeaf2.rotation.set(-0.9, -0.15, -0.28);
  bodyPivot.add(backLeaf1, backLeaf2);

  // ---- HEAD PIVOT (y = 0.95) ----
  headPivot.position.set(0, 0.95, 0.1);
  bodyPivot.add(headPivot);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 20), lavMat);
  head.scale.set(1.06, 0.94, 0.98);
  headPivot.add(head);

  // Smooth creamy-ivory lower face / muzzle wrapping under eyes & cheeks
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.26, 20, 16), creamMat);
  muzzle.scale.set(1.06, 0.8, 0.88);
  muzzle.position.set(0, -0.09, 0.115);
  headPivot.add(muzzle);

  // Cute tiny ivory diamond forehead blaze between eyes
  const blaze = buildLeafMesh(0.095, 0.048, creamMat, 0.014);
  blaze.position.set(0, 0.15, 0.295);
  blaze.rotation.set(-0.48, 0, 0);
  headPivot.add(blaze);

  // Forehead botanical crest: 2 sage-teal sprout leaves flanking 1 taller lavender petal-leaf!
  const crestCenter = buildLeafMesh(0.26, 0.1, lavMat, 0.022);
  crestCenter.position.set(0.01, 0.27, 0.08);
  crestCenter.rotation.set(-0.22, 0, -0.18);
  const crestTealL = buildLeafMesh(0.19, 0.078, tealMat, 0.02);
  crestTealL.position.set(-0.04, 0.26, 0.14);
  crestTealL.rotation.set(0.12, 0.2, 0.42);
  const crestTealR = buildLeafMesh(0.16, 0.068, tealMat, 0.02);
  crestTealR.position.set(0.05, 0.25, 0.15);
  crestTealR.rotation.set(0.16, -0.2, -0.58);
  headPivot.add(crestCenter, crestTealL, crestTealR);

  // SIGNATURE HUGE FEATHERED / NOTCHED FOX EARS! (ExtrudeGeometry with 3 outer feather notches)
  const foxEarShape = new THREE.Shape();
  foxEarShape.moveTo(-0.09, 0);
  foxEarShape.bezierCurveTo(-0.18, 0.14, -0.21, 0.34, -0.18, 0.5);
  foxEarShape.lineTo(-0.12, 0.46); // outer feather notch 1
  foxEarShape.bezierCurveTo(-0.11, 0.58, -0.05, 0.68, 0.02, 0.77); // tall graceful tip
  foxEarShape.bezierCurveTo(0.12, 0.62, 0.16, 0.48, 0.16, 0.4);
  foxEarShape.lineTo(0.21, 0.44); // outer feather notch 2
  foxEarShape.bezierCurveTo(0.22, 0.28, 0.18, 0.12, 0.09, 0);
  foxEarShape.closePath();

  const foxEarGeo = new THREE.ExtrudeGeometry(foxEarShape, {
    depth: 0.042,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.014,
    bevelSegments: 2,
  });
  foxEarGeo.translate(0, 0, -0.021);

  // Cream inner ear recess
  const innerEarShape = new THREE.Shape();
  innerEarShape.moveTo(-0.05, 0.05);
  innerEarShape.bezierCurveTo(-0.11, 0.18, -0.11, 0.38, 0.01, 0.58);
  innerEarShape.bezierCurveTo(0.11, 0.4, 0.11, 0.2, 0.05, 0.05);
  innerEarShape.closePath();

  const innerEarGeo = new THREE.ExtrudeGeometry(innerEarShape, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  innerEarGeo.translate(0, 0, -0.011);

  for (const side of [-1, 1]) {
    const eg = new THREE.Group();
    const outer = new THREE.Mesh(foxEarGeo, lavMat);
    const inner = new THREE.Mesh(innerEarGeo, creamMat);
    inner.position.set(0, 0.02, 0.022);
    // Cute inner lavender petal tuft nestled at base of ear (222_754cac25.png!)
    const baseTuft = buildLeafMesh(0.25, 0.11, deepLavMat, 0.02);
    baseTuft.position.set(0, 0.01, 0.036);
    baseTuft.rotation.z = -0.08;
    eg.add(outer, inner, baseTuft);

    if (side < 0) eg.scale.x = -1;
    eg.position.set(side * 0.21, 0.19, -0.02);
    eg.rotation.z = -side * 0.56;
    eg.rotation.y = side * 0.22;
    eg.rotation.x = 0.06;
    headPivot.add(eg);
    earPivots.push(eg);
  }

  // Illustrated storybook fox eyes seated flush on head!
  for (const side of [-1, 1] as const) {
    const eye = createIllustratedEyeMesh('zilan', side, 0.125, 0.142, 0.33);
    eye.position.set(side * 0.132, 0.042, 0.294);
    eye.rotation.y = side * 0.38;
    eye.rotation.x = -0.04;
    headPivot.add(eye);
  }

  // Tiny dark nose + joyful wide-open smiling mouth + coral-pink tongue!
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), darkMat);
  nose.scale.set(1.25, 0.78, 0.72);
  nose.position.set(0, -0.008, 0.348);

  const mouthBack = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), darkMat);
  mouthBack.scale.set(0.95, 1.18, 0.35);
  mouthBack.position.set(0, -0.075, 0.338);
  const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), tongueMat);
  tongue.scale.set(0.95, 0.9, 0.42);
  tongue.position.set(0, -0.094, 0.346);
  headPivot.add(nose, mouthBack, tongue);

  // Scalloped 2-lobed plum-lavender petal cheek blushes!
  for (const side of [-1, 1]) {
    const cg = new THREE.Group();
    const p1 = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), blushPetalMat);
    p1.scale.set(1.2, 0.72, 0.28);
    p1.position.set(0, 0.018, 0);
    p1.rotation.z = side * 0.22;
    const p2 = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), blushPetalMat);
    p2.scale.set(1.15, 0.65, 0.28);
    p2.position.set(side * 0.015, -0.022, 0.002);
    p2.rotation.z = -side * 0.25;
    cg.add(p1, p2);
    cg.position.set(side * 0.225, -0.06, 0.248);
    cg.rotation.y = side * 0.56;
    headPivot.add(cg);
  }

  // ---- SIGNATURE JAPANESE CLOUD-WAVE (瑞雲) FOX TAIL (tailPivot) ----
  tailPivot.position.set(0, 0.28, -0.28);

  // Plump layered cloud-scroll tail using sculpted curves + volumetric puffs
  const createWaveScroll = (scale: number, mat: THREE.Material, depth = 0.14) => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.bezierCurveTo(0.18, -0.04, 0.36, 0.06, 0.42, 0.24);
    s.bezierCurveTo(0.46, 0.38, 0.34, 0.52, 0.18, 0.5);
    s.bezierCurveTo(0.06, 0.48, 0.02, 0.36, 0.1, 0.28);
    s.bezierCurveTo(0.16, 0.22, 0.26, 0.26, 0.24, 0.34);
    s.bezierCurveTo(0.22, 0.39, 0.16, 0.4, 0.14, 0.35);
    s.bezierCurveTo(0.06, 0.42, -0.08, 0.32, -0.06, 0.14);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, {
      depth,
      bevelEnabled: true,
      bevelThickness: depth * 0.38,
      bevelSize: depth * 0.3,
      bevelSegments: 3,
    });
    g.translate(0, 0, -depth / 2);
    const m = new THREE.Mesh(g, mat);
    m.scale.setScalar(scale);
    return m;
  };

  // Core deep-plum lower base curl
  const tailBasePuff = new THREE.Mesh(new THREE.SphereGeometry(0.23, 16, 14), deepLavMat);
  tailBasePuff.scale.set(0.95, 0.92, 1.12);
  tailBasePuff.position.set(0, 0.08, -0.14);

  // Large billowing ivory-cream central cloud volume
  const creamCloud = new THREE.Mesh(new THREE.SphereGeometry(0.27, 18, 16), creamMat);
  creamCloud.scale.set(0.95, 1.05, 1.15);
  creamCloud.position.set(0, 0.32, -0.28);

  // Flanking soft lavender cloud lobes
  const lavLobeL = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 14), lavMat);
  lavLobeL.position.set(-0.11, 0.24, -0.22);
  const lavLobeR = new THREE.Mesh(new THREE.SphereGeometry(0.21, 16, 14), lavMat);
  lavLobeR.position.set(0.11, 0.2, -0.25);

  // Sweeping upper sage-teal cresting wave-curl!
  const topTealWave = createWaveScroll(0.95, tealMat, 0.12);
  topTealWave.rotation.y = Math.PI / 2;
  topTealWave.rotation.x = -0.25;
  topTealWave.position.set(0, 0.36, -0.16);

  // Lower swirling cream-and-teal ribbon curl at tail tip!
  const lowerCreamCurl = createWaveScroll(0.85, creamMat, 0.12);
  lowerCreamCurl.rotation.y = Math.PI / 2 + 0.18;
  lowerCreamCurl.rotation.x = 0.55;
  lowerCreamCurl.position.set(0.06, 0.04, -0.24);

  const lowerTealCurl = createWaveScroll(0.68, tealMat, 0.11);
  lowerTealCurl.rotation.y = Math.PI / 2 - 0.15;
  lowerTealCurl.rotation.x = 0.85;
  lowerTealCurl.position.set(-0.05, 0.08, -0.34);

  tailPivot.add(
    tailBasePuff,
    creamCloud,
    lavLobeL,
    lavLobeR,
    topTealWave,
    lowerCreamCurl,
    lowerTealCurl
  );
  bodyPivot.add(tailPivot);

  hatSlot.position.set(0, 0.33, -0.01);
  accessorySlot.position.set(0, 0.68, 0.3);
  outfitSlot.position.set(0, 0.52, -0.02);
}

// ---------------------------------------------------------------------------
// 3. XIXI — Pastel-Blue Sakura Seal (faithful to 333_fd09adc4.png)
// ---------------------------------------------------------------------------
function buildXixi(
  bodyPivot: THREE.Group,
  headPivot: THREE.Group,
  tailPivot: THREE.Group,
  earPivots: THREE.Group[],
  hatSlot: THREE.Group,
  accessorySlot: THREE.Group,
  outfitSlot: THREE.Group
) {
  const skyBlueMat = woodblockMat('#9BC1D7', 0.74);
  const slateBlueMat = woodblockMat('#6A92B0', 0.7);
  const creamMat = woodblockMat('#FCF4E7', 0.84);
  const sakuraPinkMat = woodblockMat('#EEB2BC', 0.72);
  const darkInkMat = matte('#45312C', 0.68);
  const tongueMat = matte('#EE9FA8', 0.66);

  // Plump curving seal-mermaid torso (upright rounded chest tapering seamlessly backward)
  const torsoProfile = [
    new THREE.Vector2(0.0, 0.04),
    new THREE.Vector2(0.28, 0.06),
    new THREE.Vector2(0.36, 0.18),
    new THREE.Vector2(0.35, 0.36),
    new THREE.Vector2(0.29, 0.54),
    new THREE.Vector2(0.21, 0.68),
    new THREE.Vector2(0.15, 0.78),
  ];
  const torso = new THREE.Mesh(new THREE.LatheGeometry(torsoProfile, 24), skyBlueMat);
  torso.scale.set(0.96, 1.0, 1.15);
  bodyPivot.add(torso);

  // Soft curved lower hip tapering cleanly into the upward tail-peduncle
  const hindBody = new THREE.Mesh(new THREE.SphereGeometry(0.3, 18, 14), skyBlueMat);
  hindBody.scale.set(0.88, 0.76, 1.28);
  hindBody.position.set(0, 0.25, -0.26);
  hindBody.rotation.x = 0.25;
  bodyPivot.add(hindBody);

  // Plump ivory-cream chest & belly extending smoothly up the neck
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.28, 18, 14), creamMat);
  belly.scale.set(0.92, 1.08, 0.74);
  belly.position.set(0, 0.36, 0.195);
  const throat = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.195, 0.28, 16), creamMat);
  throat.position.set(0, 0.7, 0.115);
  bodyPivot.add(belly, throat);

  // Iconic slate-blue + ivory-cream Japanese ocean-wave scroll relief along both flanks!
  const waveCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.36, 0.04),
    new THREE.Vector3(0.04, 0.26, -0.08),
    new THREE.Vector3(0.06, 0.34, -0.22),
    new THREE.Vector3(0.04, 0.24, -0.35),
    new THREE.Vector3(0.01, 0.3, -0.44),
  ]);
  const waveBlueGeo = new THREE.TubeGeometry(waveCurve, 20, 0.056, 8, false);
  const waveCreamGeo = new THREE.TubeGeometry(waveCurve, 20, 0.036, 8, false);
  for (const side of [-1, 1]) {
    const wb = new THREE.Mesh(waveBlueGeo, slateBlueMat);
    wb.position.set(side * 0.25, 0.02, 0);
    if (side < 0) wb.scale.x = -1;
    const wc = new THREE.Mesh(waveCreamGeo, creamMat);
    wc.position.set(side * 0.275, -0.025, 0.01);
    if (side < 0) wc.scale.x = -1;
    bodyPivot.add(wb, wc);
  }

  // Broad graceful sculpted flippers with wavy scalloped slate-blue tips!
  const flipperShape = new THREE.Shape();
  flipperShape.moveTo(0, 0.08);
  flipperShape.bezierCurveTo(0.14, 0.1, 0.28, 0.04, 0.34, -0.07);
  flipperShape.bezierCurveTo(0.24, -0.13, 0.08, -0.1, 0, -0.05);
  flipperShape.closePath();

  const flipperGeo = new THREE.ExtrudeGeometry(flipperShape, {
    depth: 0.046,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.016,
    bevelSegments: 2,
  });
  flipperGeo.translate(0, 0, -0.023);

  const flipTipShape = new THREE.Shape();
  flipTipShape.moveTo(0.18, 0.045);
  flipTipShape.bezierCurveTo(0.26, 0.02, 0.32, -0.02, 0.355, -0.075);
  flipTipShape.bezierCurveTo(0.27, -0.13, 0.18, -0.11, 0.14, -0.085);
  flipTipShape.quadraticCurveTo(0.2, -0.03, 0.18, 0.045);
  flipTipShape.closePath();

  const flipTipGeo = new THREE.ExtrudeGeometry(flipTipShape, {
    depth: 0.052,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.016,
    bevelSegments: 2,
  });
  flipTipGeo.translate(0, 0, -0.026);

  // Front flippers
  for (const side of [-1, 1]) {
    const fg = new THREE.Group();
    fg.add(new THREE.Mesh(flipperGeo, skyBlueMat), new THREE.Mesh(flipTipGeo, slateBlueMat));
    if (side < 0) fg.scale.x = -1;
    fg.position.set(side * 0.22, 0.16, 0.16);
    fg.rotation.y = -side * 0.58;
    fg.rotation.z = -side * 0.24;
    fg.rotation.x = 0.25;
    bodyPivot.add(fg);

    // Smaller graceful rear side flippers
    const rfg = new THREE.Group();
    rfg.add(new THREE.Mesh(flipperGeo, skyBlueMat), new THREE.Mesh(flipTipGeo, slateBlueMat));
    rfg.scale.set(side * 0.72, 0.72, 0.72);
    rfg.position.set(side * 0.22, 0.11, -0.34);
    rfg.rotation.y = -side * 1.15;
    rfg.rotation.z = -side * 0.1;
    bodyPivot.add(rfg);
  }

  // DOUBLE-LAYERED SCALLOPED SAKURA-PINK & CREAM PETAL COLLAR (iconic to 333_fd09adc4.png!)
  const collarPetalGeo = (() => {
    const s = new THREE.Shape();
    s.moveTo(-0.06, 0);
    s.bezierCurveTo(-0.1, 0.08, -0.08, 0.19, 0, 0.22);
    s.bezierCurveTo(0.08, 0.19, 0.1, 0.08, 0.06, 0);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, {
      depth: 0.022,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.008,
      bevelSegments: 2,
    });
    g.translate(0, 0, -0.011);
    return g;
  })();

  const collarGroup = new THREE.Group();
  collarGroup.position.set(0, 0.65, 0.08);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const petal = new THREE.Mesh(collarPetalGeo, sakuraPinkMat);
    petal.position.set(Math.sin(a) * 0.14, 0, Math.cos(a) * 0.14);
    petal.rotation.y = a;
    petal.rotation.x = 1.15; // drapes softly outward & down like a lotus collar
    collarGroup.add(petal);
  }
  // Upper scalloped ivory-cream throat ruffle overlapping the pink collar
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.26;
    const lobe = new THREE.Mesh(collarPetalGeo, creamMat);
    lobe.scale.set(0.68, 0.62, 0.8);
    lobe.position.set(Math.sin(a) * 0.125, 0.032, Math.cos(a) * 0.125);
    lobe.rotation.y = a;
    lobe.rotation.x = 1.05;
    collarGroup.add(lobe);
  }
  bodyPivot.add(collarGroup);

  // ---- HEAD PIVOT (y = 0.96) ----
  headPivot.position.set(0, 0.96, 0.1);
  bodyPivot.add(headPivot);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 20), skyBlueMat);
  head.scale.set(1.04, 0.95, 0.98);
  headPivot.add(head);

  // Heart-shaped creamy-ivory face mask with subtle blue widow's peak between eyes!
  const faceL = new THREE.Mesh(new THREE.SphereGeometry(0.215, 16, 14), creamMat);
  faceL.scale.set(0.95, 0.92, 0.72);
  faceL.position.set(-0.075, -0.055, 0.165);
  const faceR = faceL.clone();
  faceR.position.x = 0.075;
  const faceChin = new THREE.Mesh(new THREE.SphereGeometry(0.21, 16, 14), creamMat);
  faceChin.scale.set(1.05, 0.78, 0.78);
  faceChin.position.set(0, -0.1, 0.165);
  headPivot.add(faceL, faceR, faceChin);

  // Long graceful drooping seal-bunny ears with curled cream tips!
  const droopEarShape = new THREE.Shape();
  droopEarShape.moveTo(-0.055, 0.02);
  droopEarShape.bezierCurveTo(-0.11, -0.12, -0.12, -0.34, -0.04, -0.46);
  droopEarShape.bezierCurveTo(0.04, -0.5, 0.12, -0.42, 0.12, -0.28);
  droopEarShape.bezierCurveTo(0.11, -0.14, 0.08, -0.02, 0.055, 0.02);
  droopEarShape.closePath();

  const droopEarGeo = new THREE.ExtrudeGeometry(droopEarShape, {
    depth: 0.045,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.016,
    bevelSegments: 2,
  });
  droopEarGeo.translate(0, 0, -0.0225);

  const earCreamTipShape = new THREE.Shape();
  earCreamTipShape.moveTo(-0.095, -0.33);
  earCreamTipShape.bezierCurveTo(-0.08, -0.43, -0.04, -0.48, 0.02, -0.48);
  earCreamTipShape.bezierCurveTo(0.08, -0.46, 0.12, -0.39, 0.118, -0.31);
  earCreamTipShape.quadraticCurveTo(0.02, -0.38, -0.095, -0.33);
  earCreamTipShape.closePath();

  const earCreamTipGeo = new THREE.ExtrudeGeometry(earCreamTipShape, {
    depth: 0.052,
    bevelEnabled: true,
    bevelThickness: 0.019,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
  earCreamTipGeo.translate(0, 0, -0.026);

  for (const side of [-1, 1]) {
    const eg = new THREE.Group();
    const bodyEar = new THREE.Mesh(droopEarGeo, skyBlueMat);
    const tipEar = new THREE.Mesh(earCreamTipGeo, creamMat);
    eg.add(bodyEar, tipEar);
    if (side < 0) eg.scale.x = -1;
    eg.position.set(side * 0.25, 0.09, 0.0);
    eg.rotation.z = side * 0.62;
    eg.rotation.y = -side * 0.24;
    headPivot.add(eg);
    earPivots.push(eg);
  }

  // Signature Sakura Blossom + 3 Berry-Tipped Twigs Headpiece! (333_fd09adc4.png)
  const headpiece = new THREE.Group();
  const blossom = buildDetailedSakura('#F1A6B5', '#FFF6E8', 1.48);
  headpiece.add(blossom);

  const twigSpecs: [number, number, number][] = [
    [-0.08, 0.21, 0.34],
    [0.06, 0.23, -0.22],
    [0.14, 0.15, -0.78],
  ];
  for (const [bx, by, rz] of twigSpecs) {
    const twig = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.19, 6), darkInkMat);
    twig.position.set(bx * 0.6, by * 0.6, -0.02);
    twig.rotation.z = rz;
    const berry = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), sakuraPinkMat);
    berry.position.set(bx, by, -0.02);
    headpiece.add(twig, berry);
  }
  headpiece.position.set(0.18, 0.24, 0.14);
  headpiece.rotation.set(-0.36, 0.42, -0.25);
  headPivot.add(headpiece);

  // Dreamy starry sakura-sparkle seal eyes seated flush on face!
  for (const side of [-1, 1] as const) {
    const eye = createIllustratedEyeMesh('xixi', side, 0.155, 0.132, 0.33);
    eye.position.set(side * 0.128, 0.025, 0.308);
    eye.rotation.y = side * 0.36;
    headPivot.add(eye);
  }

  // Cute tiny dark button nose + `ω` seal smile + tiny rosy tongue!
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), darkInkMat);
  nose.scale.set(1.25, 0.78, 0.7);
  nose.position.set(0, -0.028, 0.332);
  for (const side of [-1, 1]) {
    const wArc = new THREE.Mesh(
      new THREE.TorusGeometry(0.028, 0.0075, 6, 12, Math.PI * 0.9),
      darkInkMat
    );
    wArc.position.set(side * 0.028, -0.056, 0.326);
    wArc.rotation.z = Math.PI * 1.05;
    headPivot.add(wArc);
  }
  const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), tongueMat);
  tongue.scale.set(1.0, 0.95, 0.45);
  tongue.position.set(0, -0.095, 0.322);
  headPivot.add(nose, tongue);

  // 3 radiating sakura-pink petal cheek marks + 3 delicate slender whiskers on each side!
  for (const side of [-1, 1]) {
    const blushGroup = new THREE.Group();
    const markAngles = [-0.45, 0, 0.45];
    for (let k = 0; k < 3; k++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), sakuraPinkMat);
      m.scale.set(1.5, 0.52, 0.25);
      m.position.set(Math.cos(markAngles[k]) * 0.02, Math.sin(markAngles[k]) * 0.036, 0);
      m.rotation.z = side * markAngles[k] * 0.8;
      blushGroup.add(m);
    }
    blushGroup.position.set(side * 0.195, -0.068, 0.294);
    blushGroup.rotation.y = side * 0.48;
    headPivot.add(blushGroup);

    // 3 slender dark whiskers fanning outward gracefully!
    for (let w = 0; w < 3; w++) {
      const whisker = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.0055, 0.16, 4, 6),
        darkInkMat
      );
      whisker.position.set(side * 0.265, -0.025 - w * 0.028, 0.22);
      whisker.rotation.z = Math.PI / 2 - side * (0.14 - w * 0.15);
      whisker.rotation.y = -side * 0.28;
      headPivot.add(whisker);
    }
  }

  // ---- SIGNATURE TWIN-FLUKE OCEAN WAVE TAIL WITH POLKA DOTS (tailPivot) ----
  tailPivot.position.set(0, 0.26, -0.44);

  // Sweeping curved tail peduncle (`TubeGeometry` with tapered silhouette)
  const pedCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.0, 0.05),
    new THREE.Vector3(0, 0.12, -0.14),
    new THREE.Vector3(0, 0.34, -0.26),
    new THREE.Vector3(0, 0.56, -0.3),
  ]);
  const pedGeo = new THREE.TubeGeometry(pedCurve, 16, 0.115, 12, false);
  // Gently taper the tail stem toward the fluke base
  const pPos = pedGeo.attributes.position;
  for (let i = 0; i < pPos.count; i++) {
    const py = pPos.getY(i);
    const t = THREE.MathUtils.clamp(py / 0.56, 0, 1);
    const shrink = 1.0 - t * 0.48;
    pPos.setX(i, pPos.getX(i) * shrink);
  }
  pedGeo.computeVertexNormals();
  const pedMesh = new THREE.Mesh(pedGeo, skyBlueMat);
  tailPivot.add(pedMesh);

  // Cute creamy-ivory polka dots along both sides of the tail stem!
  for (const side of [-1, 1]) {
    for (const [dy, dz, r] of [
      [0.14, -0.12, 0.036],
      [0.26, -0.21, 0.032],
      [0.37, -0.25, 0.024],
    ]) {
      const dot = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 8), creamMat);
      dot.scale.set(0.4, 1, 1);
      dot.position.set(side * (0.105 - dy * 0.1), dy, dz);
      tailPivot.add(dot);
    }
  }

  // Sculpted Heart-Shaped Twin Ocean Fluke (3-tone: sky-blue + cream scallop + slate-blue tips!)
  const makeFlukeHalf = (mat: THREE.Material, scaleX = 1, scaleY = 1, depth = 0.044) => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.bezierCurveTo(0.14, 0.06, 0.28, 0.18, 0.32, 0.36);
    s.bezierCurveTo(0.34, 0.48, 0.22, 0.54, 0.12, 0.44);
    s.bezierCurveTo(0.05, 0.36, 0.02, 0.22, 0, 0.1);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, {
      depth,
      bevelEnabled: true,
      bevelThickness: depth * 0.4,
      bevelSize: depth * 0.35,
      bevelSegments: 2,
    });
    g.translate(0, 0, -depth / 2);
    const m = new THREE.Mesh(g, mat);
    m.scale.set(scaleX, scaleY, 1);
    return m;
  };

  const flukeGroup = new THREE.Group();
  flukeGroup.position.set(0, 0.52, -0.3);
  flukeGroup.rotation.x = -0.32;
  for (const side of [-1, 1]) {
    const outerSlate = makeFlukeHalf(slateBlueMat, side * 1.04, 1.04, 0.042);
    const midCream = makeFlukeHalf(creamMat, side * 0.8, 0.72, 0.048);
    midCream.position.set(0, -0.02, 0);
    const baseSky = makeFlukeHalf(skyBlueMat, side * 0.56, 0.46, 0.052);
    baseSky.position.set(0, -0.03, 0);
    flukeGroup.add(outerSlate, midCream, baseSky);
  }
  tailPivot.add(flukeGroup);
  bodyPivot.add(tailPivot);

  hatSlot.position.set(0, 0.32, 0.0);
  accessorySlot.position.set(0, 0.67, 0.29);
  outfitSlot.position.set(0, 0.48, 0);
}

// ---------------------------------------------------------------------------
// 4. SENYU — Sage-Green Botanical Woodland Fawn (faithful to 444_3e15045f.png)
// ---------------------------------------------------------------------------
function buildSenyu(
  bodyPivot: THREE.Group,
  headPivot: THREE.Group,
  tailPivot: THREE.Group,
  earPivots: THREE.Group[],
  hatSlot: THREE.Group,
  accessorySlot: THREE.Group,
  outfitSlot: THREE.Group
) {
  const sageMat = woodblockMat('#A3B888', 0.84);
  const oliveMat = woodblockMat('#809865', 0.82);
  const creamMat = woodblockMat('#FAF2E2', 0.86);
  const sakuraPinkMat = woodblockMat('#EEAAB4', 0.76);
  const butterGoldMat = woodblockMat('#F3CE80', 0.78);
  const hoofMat = matte('#7A5D4C', 0.52);
  const darkInkMat = matte('#45332A', 0.68);

  // Graceful slender woodland fawn body (`LatheGeometry` oriented horizontally along Z)
  const bodyProfile = [
    new THREE.Vector2(0.0, -0.44),
    new THREE.Vector2(0.18, -0.4),
    new THREE.Vector2(0.27, -0.26),
    new THREE.Vector2(0.285, -0.04),
    new THREE.Vector2(0.265, 0.18),
    new THREE.Vector2(0.22, 0.34),
    new THREE.Vector2(0.0, 0.42),
  ];
  const bodyGeo = new THREE.LatheGeometry(bodyProfile, 22);
  bodyGeo.rotateX(Math.PI / 2);
  const torso = new THREE.Mesh(bodyGeo, sageMat);
  torso.scale.set(0.95, 0.94, 1.06);
  torso.position.set(0, 0.58, -0.03);
  bodyPivot.add(torso);

  // Soft ivory-cream chest & underbelly
  const underbelly = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), creamMat);
  underbelly.scale.set(0.84, 0.65, 1.32);
  underbelly.position.set(0, 0.48, 0.02);
  bodyPivot.add(underbelly);

  // BOTANICAL LEAF & BLOSSOM MANTLE draped over Senyu's back & flanks! (444_3e15045f.png!)
  const saddle = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
    oliveMat
  );
  saddle.scale.set(0.98, 0.88, 1.24);
  saddle.position.set(0, 0.61, -0.07);
  bodyPivot.add(saddle);

  for (const side of [-1, 1]) {
    // Scalloped sakura-pink & golden-yellow flank leaves
    const pinkUnder = buildLeafMesh(0.22, 0.13, sakuraPinkMat, 0.02);
    pinkUnder.position.set(side * 0.255, 0.62, -0.06);
    pinkUnder.rotation.set(Math.PI + 0.15, side * (Math.PI / 2), side * 0.22);
    bodyPivot.add(pinkUnder);

    const goldLeaf1 = buildLeafMesh(0.22, 0.095, butterGoldMat, 0.018);
    goldLeaf1.position.set(side * 0.275, 0.65, 0.08);
    goldLeaf1.rotation.set(Math.PI + 0.22, side * (Math.PI / 2 - 0.15), side * 0.18);
    bodyPivot.add(goldLeaf1);

    const goldLeaf2 = buildLeafMesh(0.19, 0.085, butterGoldMat, 0.018);
    goldLeaf2.position.set(side * 0.26, 0.64, -0.2);
    goldLeaf2.rotation.set(Math.PI + 0.55, side * (Math.PI / 2 + 0.2), side * 0.22);
    bodyPivot.add(goldLeaf2);

    // Painted pastel 4-petal blossoms in pink & buttercup gold on each flank!
    const fPink = buildFourPetalBlossom('#F3B4BE', '#FAF2E2', 1.05);
    fPink.position.set(side * 0.285, 0.61, -0.02);
    fPink.rotation.y = side * (Math.PI / 2);
    const fGold = buildFourPetalBlossom('#F5D282', '#FAF2E2', 0.98);
    fGold.position.set(side * 0.265, 0.68, -0.16);
    fGold.rotation.y = side * (Math.PI / 2 + 0.18);
    fGold.rotation.x = -0.22;
    bodyPivot.add(fPink, fGold);
  }

  // 4 GRACEFUL SLENDER FAWN LEGS with sage fur cuffs, cream shins, SAKURA-PINK ANKLE BANDS & cocoa hooves!
  const legPositions: [number, number, number][] = [
    [-0.135, 0.22, 0.06],
    [0.135, 0.22, -0.06],
    [-0.145, -0.24, -0.04],
    [0.145, -0.24, 0.04],
  ];
  for (const [lx, lz, tilt] of legPositions) {
    const legGroup = new THREE.Group();
    legGroup.position.set(lx, 0, lz);

    // Sculpted cocoa hoof grounded flush at y = 0
    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.056, 0.09, 12), hoofMat);
    hoof.position.y = 0.045;
    // Iconic sakura-pink ankle cuff band!
    const pinkAnkle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.046, 0.043, 0.095, 12),
      sakuraPinkMat
    );
    pinkAnkle.position.y = 0.13;
    // Ivory-cream slender lower shin
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.046, 0.17, 12), creamMat);
    shin.position.y = 0.255;
    // Matcha-sage upper thigh with fluffy scalloped hem cuff
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.072, 0.21, 12), sageMat);
    thigh.position.y = 0.42;
    const furCuff = new THREE.Mesh(new THREE.ConeGeometry(0.092, 0.09, 8), sageMat);
    furCuff.rotation.x = Math.PI;
    furCuff.position.y = 0.31;

    legGroup.add(hoof, pinkAnkle, shin, thigh, furCuff);
    legGroup.rotation.z = tilt * 0.35;
    bodyPivot.add(legGroup);
  }

  // Graceful slender deer neck + wavy sage nape fur + DOUBLE RUFFLED COLLAR (pink over billowing cream!)
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.165, 0.36, 16), creamMat);
  neck.position.set(0, 0.86, 0.22);
  neck.rotation.x = 0.14;
  bodyPivot.add(neck);

  // Flowing wavy sage-green nape fur cascading behind the neck
  for (let i = 0; i < 3; i++) {
    const nape = buildLeafMesh(0.24 - i * 0.02, 0.14, sageMat, 0.036);
    nape.position.set((i - 1) * 0.06, 0.96, 0.12);
    nape.rotation.set(Math.PI - 0.32, (i - 1) * 0.35, (i - 1) * 0.22);
    bodyPivot.add(nape);
  }

  // Lower billowing scalloped ivory-cream cloud cape collar + upper sakura-pink petal collar!
  const rufflePetalGeo = (() => {
    const s = new THREE.Shape();
    s.moveTo(-0.062, 0);
    s.bezierCurveTo(-0.1, 0.09, -0.075, 0.21, 0, 0.24);
    s.bezierCurveTo(0.075, 0.21, 0.1, 0.09, 0.062, 0);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, {
      depth: 0.028,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.01,
      bevelSegments: 2,
    });
    g.translate(0, 0, -0.014);
    return g;
  })();

  const collarCenter = new THREE.Group();
  collarCenter.position.set(0, 0.77, 0.23);
  // Lower cream cloud-petal ruff (8 big fluffy petals)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const isFront = Math.cos(a) > 0;
    const p = new THREE.Mesh(rufflePetalGeo, creamMat);
    p.scale.set(1.05, isFront ? 1.25 : 0.92, 1.0);
    p.position.set(Math.sin(a) * 0.135, -0.02, Math.cos(a) * 0.135);
    p.rotation.y = a;
    p.rotation.x = 1.18;
    collarCenter.add(p);
  }
  // Upper delicate sakura-pink petal collar sitting gracefully above the cream cape!
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.2;
    const p = new THREE.Mesh(rufflePetalGeo, sakuraPinkMat);
    p.scale.set(0.76, 0.72, 0.9);
    p.position.set(Math.sin(a) * 0.125, 0.035, Math.cos(a) * 0.125);
    p.rotation.y = a;
    p.rotation.x = 1.02;
    collarCenter.add(p);
  }
  bodyPivot.add(collarCenter);

  // ---- HEAD PIVOT (y = 1.1) ----
  headPivot.position.set(0, 1.1, 0.26);
  bodyPivot.add(headPivot);

  // Delicate noble fawn head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.265, 24, 20), creamMat);
  head.scale.set(0.98, 0.92, 1.12);
  headPivot.add(head);

  // Soft slightly tapered dainty deer muzzle
  const snout = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 14), creamMat);
  snout.scale.set(0.95, 0.76, 1.08);
  snout.position.set(0, -0.068, 0.215);
  headPivot.add(snout);

  // Matcha-sage sculpted crown cap with curved V-dip on forehead
  const crownCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.278, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.44),
    sageMat
  );
  crownCap.scale.set(0.99, 0.94, 1.13);
  crownCap.rotation.x = -0.18;
  crownCap.position.set(0, 0.035, -0.02);
  const vDip = buildLeafMesh(0.11, 0.08, sageMat, 0.024);
  vDip.position.set(0, 0.13, 0.25);
  vDip.rotation.set(Math.PI - 0.52, 0, 0);
  headPivot.add(crownCap, vDip);

  // Tall graceful botanical leaf-ears with ivory inner hollow & 3-petal pink inner base tuft!
  const deerEarShape = new THREE.Shape();
  deerEarShape.moveTo(-0.055, 0);
  deerEarShape.bezierCurveTo(-0.12, 0.15, -0.115, 0.34, 0, 0.5);
  deerEarShape.bezierCurveTo(0.115, 0.34, 0.12, 0.15, 0.055, 0);
  deerEarShape.closePath();

  const deerEarGeo = new THREE.ExtrudeGeometry(deerEarShape, {
    depth: 0.036,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  deerEarGeo.translate(0, 0, -0.018);

  const deerInnerGeo = new THREE.ExtrudeGeometry(deerEarShape, {
    depth: 0.018,
    bevelEnabled: true,
    bevelThickness: 0.007,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  deerInnerGeo.scale(0.64, 0.72, 1);
  deerInnerGeo.translate(0, 0.035, 0.014);

  for (const side of [-1, 1]) {
    const eg = new THREE.Group();
    const outer = new THREE.Mesh(deerEarGeo, sageMat);
    const inner = new THREE.Mesh(deerInnerGeo, creamMat);
    // Cute tiny 3-petal sakura-pink tuft at the base of the ear!
    for (const ang of [-0.42, 0, 0.42]) {
      const tuft = buildLeafMesh(0.11, 0.045, sakuraPinkMat, 0.014);
      tuft.position.set(0, 0.01, 0.028);
      tuft.rotation.z = ang;
      eg.add(tuft);
    }
    eg.add(outer, inner);
    eg.position.set(side * 0.165, 0.18, -0.03);
    eg.rotation.z = -side * 0.46;
    eg.rotation.y = side * 0.25;
    headPivot.add(eg);
    earPivots.push(eg);
  }

  // ICONIC SAKURA BLOSSOM & 6-LEAF BOTANICAL CROWN HEADPIECE! (444_3e15045f.png!)
  const flowerCrown = new THREE.Group();
  const mainSakura = buildDetailedSakura('#F2A6B5', '#FFF7EA', 1.65);
  flowerCrown.add(mainSakura);

  const leafFanSpecs: [number, number, number, boolean][] = [
    [0.0, 0.22, 0.02, false],
    [-0.1, 0.2, 0.48, true],
    [0.11, 0.19, -0.52, true],
    [-0.17, 0.1, 1.05, false],
    [0.18, 0.06, -1.18, false],
    [0.08, -0.14, -2.55, true],
  ];
  for (const [lx, ly, rz, dark] of leafFanSpecs) {
    const lf = buildLeafMesh(0.21, 0.092, dark ? oliveMat : sageMat, 0.016);
    lf.position.set(lx * 0.35, ly * 0.35, -0.024);
    lf.rotation.z = rz;
    flowerCrown.add(lf);
  }
  flowerCrown.position.set(0.16, 0.21, 0.08);
  flowerCrown.rotation.set(-0.34, 0.48, -0.22);
  headPivot.add(flowerCrown);

  // Serene almond-shaped woodland spirit eyes seated flush on head!
  for (const side of [-1, 1] as const) {
    const eye = createIllustratedEyeMesh('senyu', side, 0.148, 0.106, 0.29);
    eye.position.set(side * 0.114, 0.02, 0.276);
    eye.rotation.y = side * 0.42;
    headPivot.add(eye);
  }

  // Tiny cocoa button nose + serene gentle woodland smile on dainty deer snout
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), darkInkMat);
  nose.scale.set(1.2, 0.72, 0.75);
  nose.position.set(0, -0.048, 0.371);
  const smile = new THREE.Mesh(
    new THREE.TorusGeometry(0.03, 0.007, 6, 12, Math.PI * 0.78),
    darkInkMat
  );
  smile.position.set(0, -0.088, 0.366);
  smile.rotation.z = Math.PI * 1.11;
  headPivot.add(nose, smile);

  // Iconic sakura-pink spiral-swirl cheeks curved flush onto face!
  for (const side of [-1, 1]) {
    const cheek = createSwirlCheekMesh('#EEA4AE', '#FAF2E2', 0.142, 1.06, 0.92, 0.29);
    cheek.position.set(side * 0.178, -0.055, 0.218);
    cheek.rotation.y = side * 0.72;
    headPivot.add(cheek);
  }

  // ---- SIGNATURE 360° VOLUMETRIC BLOSSOM-CLOUD TAIL WITH CALYX LEAVES (tailPivot) ----
  tailPivot.position.set(0, 0.64, -0.42);

  // Lush 4-lobe sakura-pink outer flower-cloud puffs (reads plush from every angle!)
  const pinkLobes: [number, number, number, number][] = [
    [0.0, 0.26, -0.14, 0.18],
    [-0.14, 0.14, -0.16, 0.155],
    [0.14, 0.14, -0.16, 0.155],
    [0.0, 0.08, -0.22, 0.17],
  ];
  for (const [px, py, pz, r] of pinkLobes) {
    const lobe = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 12), sakuraPinkMat);
    lobe.position.set(px, py, pz);
    tailPivot.add(lobe);
  }

  // Soft ivory-cream inner cloud puffs nested gracefully inside the pink blossom halo
  const creamLobes: [number, number, number, number][] = [
    [0.0, 0.2, -0.12, 0.13],
    [-0.08, 0.12, -0.11, 0.11],
    [0.08, 0.12, -0.11, 0.11],
  ];
  for (const [cx, cy, cz, r] of creamLobes) {
    const lobe = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), creamMat);
    lobe.position.set(cx, cy, cz);
    tailPivot.add(lobe);
  }

  // 3 pointed sage-green calyx leaves hugging the tail base!
  for (const [rx, ry, rz] of [
    [-0.52, 0.25, 0.5],
    [-0.25, 0, 0],
    [-0.52, -0.25, -0.5],
  ]) {
    const calyx = buildLeafMesh(0.24, 0.11, sageMat, 0.024);
    calyx.position.set(0, 0.02, -0.02);
    calyx.rotation.set(rx, ry, rz);
    tailPivot.add(calyx);
  }

  bodyPivot.add(tailPivot);

  hatSlot.position.set(0, 0.26, -0.01);
  accessorySlot.position.set(0, 0.8, 0.38);
  outfitSlot.position.set(0, 0.62, -0.03);
}

// ---------------------------------------------------------------------------
// 5. XINGYU (星羽) — Dusty Periwinkle-Indigo Starlight Owl (B1 Astrologer)
// ---------------------------------------------------------------------------
function buildXingyu(
  bodyPivot: THREE.Group,
  headPivot: THREE.Group,
  tailPivot: THREE.Group,
  earPivots: THREE.Group[],
  wingPivots: THREE.Group[],
  hatSlot: THREE.Group,
  accessorySlot: THREE.Group,
  outfitSlot: THREE.Group
) {
  const indigoMat = woodblockMat('#838BA9', 0.84);
  const indigoLightMat = woodblockMat('#9BA4C2', 0.84);
  const indigoDeepMat = woodblockMat('#6E7796', 0.86);
  const creamFaceMat = woodblockMat('#F8F0E2', 0.82);
  const sageGoldMat = woodblockMat('#B6B786', 0.82);
  const moonGoldMat = woodblockMat('#E2C783', 0.58, 0.28);
  const beakMat = woodblockMat('#A88B77', 0.72);
  const talonMat = woodblockMat('#D8BFA5', 0.8);
  const inkMat = matte('#4A3A33', 0.72);

  // 1. Plump sculpted owl body via LatheGeometry
  const torsoPts = [
    new THREE.Vector2(0.0, 0.06),
    new THREE.Vector2(0.24, 0.08),
    new THREE.Vector2(0.39, 0.21),
    new THREE.Vector2(0.45, 0.42),
    new THREE.Vector2(0.41, 0.64),
    new THREE.Vector2(0.33, 0.78),
    new THREE.Vector2(0.0, 0.84),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 24);
  const torso = new THREE.Mesh(torsoGeo, indigoMat);
  torso.scale.set(1.02, 1.0, 0.96);
  bodyPivot.add(torso);

  // Soft frosted chest fluff scallops (matching woodblock chest feather tufts!)
  const chestFluffGroup = new THREE.Group();
  const fluffOffsets: [number, number, number, number, number][] = [
    [0.0, 0.52, 0.41, 0.16, 0],
    [-0.14, 0.56, 0.38, 0.13, 0.25],
    [0.14, 0.56, 0.38, 0.13, -0.25],
    [-0.08, 0.43, 0.43, 0.11, 0.15],
    [0.08, 0.43, 0.43, 0.11, -0.15],
  ];
  for (const [fx, fy, fz, fr, rz] of fluffOffsets) {
    const tuft = new THREE.Mesh(new THREE.SphereGeometry(fr, 12, 10), indigoLightMat);
    tuft.position.set(fx, fy, fz);
    tuft.scale.set(1.05, 1.25, 0.55);
    tuft.rotation.z = rz;
    chestFluffGroup.add(tuft);
  }
  bodyPivot.add(chestFluffGroup);

  // 2. Cute resting owl talons (3 little cream toes on each side)
  for (const side of [-1, 1] as const) {
    const footGroup = new THREE.Group();
    footGroup.position.set(side * 0.15, 0.045, 0.12);
    for (let t = -1; t <= 1; t++) {
      const toe = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.075, 5, 8), talonMat);
      toe.rotation.x = Math.PI / 2 - 0.1;
      toe.rotation.z = -t * 0.24;
      toe.position.set(t * 0.042, 0, 0.03);
      footGroup.add(toe);
    }
    bodyPivot.add(footGroup);
  }

  // 3. Folded star-sakura speckled wings (left & right wingPivots!)
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0.28);
  wingShape.bezierCurveTo(0.18, 0.26, 0.28, 0.05, 0.24, -0.22);
  wingShape.bezierCurveTo(0.16, -0.34, 0.02, -0.35, -0.08, -0.28);
  wingShape.bezierCurveTo(-0.14, -0.1, -0.12, 0.18, 0, 0.28);
  const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
    depth: 0.09,
    bevelEnabled: true,
    bevelThickness: 0.032,
    bevelSize: 0.026,
    bevelSegments: 3,
  });
  wingGeo.center();

  const wingTipShape = new THREE.Shape();
  wingTipShape.moveTo(-0.08, 0.04);
  wingTipShape.quadraticCurveTo(0.04, 0.08, 0.14, -0.02);
  wingTipShape.quadraticCurveTo(0.08, -0.12, -0.05, -0.09);
  wingTipShape.closePath();
  const wingTipGeo = new THREE.ExtrudeGeometry(wingTipShape, {
    depth: 0.05,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  wingTipGeo.center();

  for (const side of [-1, 1] as const) {
    const wp = new THREE.Group();
    wp.position.set(side * 0.37, 0.48, -0.02);

    const wingMesh = new THREE.Mesh(wingGeo, indigoDeepMat);
    wingMesh.position.set(side * 0.04, -0.08, -0.02);
    wingMesh.rotation.y = side * (Math.PI / 2 - 0.28);
    wingMesh.rotation.z = side * 0.14;
    wp.add(wingMesh);

    // Sage-gold tipped lower primary feathers
    const tipMesh = new THREE.Mesh(wingTipGeo, sageGoldMat);
    tipMesh.position.set(side * 0.06, -0.32, -0.11);
    tipMesh.rotation.y = side * (Math.PI / 2 - 0.25);
    tipMesh.rotation.z = side * 0.22;
    wp.add(tipMesh);

    // Iconic cream 5-petal star blossoms dappled on the wing!
    const starPositions: [number, number, number, number][] = [
      [0.105, 0.02, 0.04, 0.44],
      [0.108, -0.08, -0.05, 0.38],
      [0.095, -0.17, 0.02, 0.32],
    ];
    for (const [ox, oy, oz, sc] of starPositions) {
      const starFl = buildDetailedSakura('#FAF1DF', '#E5C67D', sc);
      starFl.position.set(side * ox, oy, oz);
      starFl.rotation.y = side * (Math.PI / 2 - 0.18);
      wp.add(starFl);
    }

    bodyPivot.add(wp);
    wingPivots.push(wp);
  }

  // 4. Fanned Owl Tail Feathers (tailPivot)
  tailPivot.position.set(0, 0.22, -0.37);
  const featherShape = new THREE.Shape();
  featherShape.moveTo(0, 0);
  featherShape.bezierCurveTo(-0.06, -0.04, -0.07, -0.18, 0, -0.26);
  featherShape.bezierCurveTo(0.07, -0.18, 0.06, -0.04, 0, 0);
  const featherGeo = new THREE.ExtrudeGeometry(featherShape, {
    depth: 0.026,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.008,
    bevelSegments: 2,
  });

  for (let i = -1; i <= 1; i++) {
    const fMat = i === 0 ? sageGoldMat : indigoDeepMat;
    const f = new THREE.Mesh(featherGeo, fMat);
    f.rotation.x = 0.88;
    f.rotation.z = i * 0.36;
    f.position.set(i * 0.06, 0.02, -0.02);
    tailPivot.add(f);
  }
  bodyPivot.add(tailPivot);

  // 5. Sculpted Owl Head (headPivot)
  headPivot.position.set(0, 0.85, 0.04);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 26, 20), indigoMat);
  head.scale.set(1.08, 0.94, 0.98);
  headPivot.add(head);

  // Iconic warm cream-ivory heart-shaped facial disc!
  const heartShape = new THREE.Shape();
  heartShape.moveTo(0, 0.13);
  heartShape.bezierCurveTo(-0.08, 0.25, -0.29, 0.24, -0.31, 0.04);
  heartShape.bezierCurveTo(-0.32, -0.13, -0.15, -0.25, 0, -0.28);
  heartShape.bezierCurveTo(0.15, -0.25, 0.32, -0.13, 0.31, 0.04);
  heartShape.bezierCurveTo(0.29, 0.24, 0.08, 0.25, 0, 0.13);
  const heartGeo = new THREE.ExtrudeGeometry(heartShape, {
    depth: 0.075,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.036,
    bevelSegments: 4,
  });
  const heartDisc = new THREE.Mesh(heartGeo, creamFaceMat);
  heartDisc.position.set(0, -0.015, 0.265);
  headPivot.add(heartDisc);

  // Muted antique gold crescent moon emblem in the forehead V-dip!
  const moonShape = new THREE.Shape();
  moonShape.absarc(0, 0, 0.068, 0.35, Math.PI * 2 - 0.35, false);
  moonShape.absarc(0.024, 0.018, 0.052, Math.PI * 2 - 0.55, 0.55, true);
  const moonGeo = new THREE.ExtrudeGeometry(moonShape, {
    depth: 0.016,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  moonGeo.center();
  const moonMesh = new THREE.Mesh(moonGeo, moonGoldMat);
  moonMesh.position.set(0, 0.215, 0.328);
  moonMesh.rotation.z = -Math.PI * 0.42;
  moonMesh.rotation.x = -0.32;
  headPivot.add(moonMesh);

  // Large luminous owl eyes hugging the cream facial disc
  for (const side of [-1, 1] as const) {
    const eye = createIllustratedEyeMesh('xingyu', side, 0.142, 0.132, 0.36);
    eye.position.set(side * 0.14, 0.025, 0.382);
    eye.rotation.y = side * 0.18;
    eye.rotation.x = -0.02;
    headPivot.add(eye);

    // Apricot-rose spiral blush cheeks inside the heart disc
    const cheek = createSwirlCheekMesh('#E59F89', '#FFF8EE', 0.125, 1.02, 0.96, 0.36);
    cheek.position.set(side * 0.22, -0.088, 0.356);
    cheek.rotation.y = side * 0.34;
    cheek.rotation.x = 0.06;
    headPivot.add(cheek);
  }

  // Cute sculpted little hooked owl beak + gentle smile curve
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.044, 0.095, 8), beakMat);
  beak.rotation.x = Math.PI * 0.84;
  beak.position.set(0, -0.058, 0.398);
  headPivot.add(beak);

  const smileCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.058, -0.068, 0.388),
    new THREE.Vector3(-0.024, -0.082, 0.395),
    new THREE.Vector3(0, -0.068, 0.398),
    new THREE.Vector3(0.024, -0.082, 0.395),
    new THREE.Vector3(0.058, -0.068, 0.388),
  ]);
  const smileMesh = new THREE.Mesh(new THREE.TubeGeometry(smileCurve, 14, 0.006, 6, false), inkMat);
  headPivot.add(smileMesh);

  // Iconic dual-feather ear tufts (indigo base + sage-gold tips!)
  const tuftShape = new THREE.Shape();
  tuftShape.moveTo(0, 0);
  tuftShape.bezierCurveTo(-0.075, 0.06, -0.095, 0.18, -0.02, 0.29);
  tuftShape.bezierCurveTo(0.055, 0.2, 0.075, 0.08, 0.04, 0);
  tuftShape.closePath();
  const tuftGeo = new THREE.ExtrudeGeometry(tuftShape, {
    depth: 0.042,
    bevelEnabled: true,
    bevelThickness: 0.016,
    bevelSize: 0.014,
    bevelSegments: 2,
  });
  tuftGeo.translate(0, 0, -0.021);

  for (const side of [-1, 1] as const) {
    const ep = new THREE.Group();
    ep.position.set(side * 0.24, 0.23, 0.04);

    const basePlume = new THREE.Mesh(tuftGeo, indigoMat);
    basePlume.scale.set(0.86, 0.72, 0.9);
    basePlume.rotation.z = -side * 0.56;
    basePlume.rotation.y = side * 0.16;
    ep.add(basePlume);

    const tipPlume = new THREE.Mesh(tuftGeo, sageGoldMat);
    tipPlume.scale.set(0.76, 0.88, 0.78);
    tipPlume.position.set(side * 0.065, 0.085, 0.008);
    tipPlume.rotation.z = -side * 0.42;
    tipPlume.rotation.y = side * 0.12;
    ep.add(tipPlume);

    headPivot.add(ep);
    earPivots.push(ep);
  }

  bodyPivot.add(headPivot);

  hatSlot.position.set(0, 0.33, 0.01);
  accessorySlot.position.set(0, 0.58, 0.41);
  outfitSlot.position.set(0, 0.45, -0.01);
}

// ---------------------------------------------------------------------------
// 6. TAORONG (桃茸) — Blush-White Lop Rabbit (Courtyard Floral Tea Gardener)
// ---------------------------------------------------------------------------
function buildTaorong(
  bodyPivot: THREE.Group,
  headPivot: THREE.Group,
  tailPivot: THREE.Group,
  earPivots: THREE.Group[],
  hatSlot: THREE.Group,
  accessorySlot: THREE.Group,
  outfitSlot: THREE.Group
) {
  const creamMat = woodblockMat('#FAF2E8', 0.84);
  const ruffCreamMat = woodblockMat('#F2E4D4', 0.85);
  const peachTipMat = woodblockMat('#F0B8A8', 0.82);
  const sageMat = woodblockMat('#9AB48D', 0.82);
  const sageLeafMat = woodblockMat('#85A375', 0.8);
  const inkMat = matte('#533E36', 0.72);

  // 1. Plump sitting bunny body via LatheGeometry
  const torsoPts = [
    new THREE.Vector2(0.0, 0.05),
    new THREE.Vector2(0.27, 0.06),
    new THREE.Vector2(0.39, 0.18),
    new THREE.Vector2(0.41, 0.35),
    new THREE.Vector2(0.33, 0.54),
    new THREE.Vector2(0.25, 0.66),
    new THREE.Vector2(0.0, 0.71),
  ];
  const torso = new THREE.Mesh(new THREE.LatheGeometry(torsoPts, 24), creamMat);
  torso.scale.set(0.98, 1.0, 1.08);
  bodyPivot.add(torso);

  // Cute sitting front paws & plump hind paws
  for (const side of [-1, 1] as const) {
    const frontPaw = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.18, 6, 10), creamMat);
    frontPaw.position.set(side * 0.135, 0.21, 0.28);
    frontPaw.rotation.x = 0.22;
    frontPaw.rotation.z = -side * 0.08;
    bodyPivot.add(frontPaw);

    const hindFoot = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), creamMat);
    hindFoot.scale.set(0.86, 0.58, 1.42);
    hindFoot.position.set(side * 0.23, 0.075, 0.12);
    hindFoot.rotation.y = side * 0.28;
    bodyPivot.add(hindFoot);
  }

  // Pastel sakura blossom motif on right flank (exact portrait match!)
  const hipBlossom = buildDetailedSakura('#F2B2BE', '#F6D789', 0.62);
  hipBlossom.position.set(0.37, 0.29, -0.04);
  hipBlossom.rotation.y = Math.PI / 2 - 0.15;
  bodyPivot.add(hipBlossom);

  // 2. Fluffy scalloped chest ruff collar + sage tea-leaf bow
  const ruffGroup = new THREE.Group();
  ruffGroup.position.set(0, 0.58, 0.04);
  for (let i = 0; i < 9; i++) {
    const ang = (i / 9) * Math.PI * 2;
    const isFront = Math.cos(ang) > -0.15;
    const puff = new THREE.Mesh(
      new THREE.SphereGeometry(isFront ? 0.115 : 0.095, 12, 10),
      i % 2 === 0 ? creamMat : ruffCreamMat
    );
    puff.scale.set(1.0, 1.25, 0.82);
    puff.position.set(Math.sin(ang) * 0.235, isFront ? -0.04 : 0.0, Math.cos(ang) * 0.235);
    ruffGroup.add(puff);
  }
  // Extra fluffy center bib puff
  const bibPuff = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 12), creamMat);
  bibPuff.scale.set(1.1, 1.15, 0.65);
  bibPuff.position.set(0, -0.08, 0.245);
  ruffGroup.add(bibPuff);

  // Dainty sage-green ribbon bow right under the chin!
  const bowGroup = new THREE.Group();
  bowGroup.position.set(0, 0.03, 0.305);
  for (const side of [-1, 1] as const) {
    const loop = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.07, 5, 8), sageMat);
    loop.rotation.z = Math.PI / 2 - side * 0.28;
    loop.position.set(side * 0.06, 0.008, 0);
    bowGroup.add(loop);

    const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.08, 5, 8), sageMat);
    tail.rotation.z = side * 0.38;
    tail.position.set(side * 0.042, -0.06, 0.005);
    bowGroup.add(tail);
  }
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), sageLeafMat);
  bowGroup.add(knot);
  ruffGroup.add(bowGroup);
  bodyPivot.add(ruffGroup);

  // 3. Fluffy cloud-like cream-and-blush bunny tail (tailPivot)
  tailPivot.position.set(0, 0.24, -0.4);
  const tailPuffs: [number, number, number, number, THREE.Material][] = [
    [0, 0.04, -0.06, 0.145, creamMat],
    [-0.08, 0.07, -0.08, 0.11, creamMat],
    [0.08, 0.07, -0.08, 0.11, creamMat],
    [0, -0.05, -0.1, 0.125, peachTipMat],
    [-0.07, -0.03, -0.11, 0.095, peachTipMat],
    [0.07, -0.03, -0.11, 0.095, peachTipMat],
  ];
  for (const [tx, ty, tz, tr, tMat] of tailPuffs) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(tr, 12, 10), tMat);
    puff.position.set(tx, ty, tz);
    tailPivot.add(puff);
  }
  bodyPivot.add(tailPivot);

  // 4. Sculpted chubby bunny head (headPivot)
  headPivot.position.set(0, 0.85, 0.05);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 26, 20), creamMat);
  head.scale.set(1.05, 0.96, 1.02);
  headPivot.add(head);

  // Little crown fur tuft
  for (const [cx, cy, rz] of [
    [-0.04, 0.32, 0.25],
    [0.02, 0.335, -0.15],
  ]) {
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.08, 7), creamMat);
    tuft.position.set(cx, cy, 0.04);
    tuft.rotation.z = rz;
    headPivot.add(tuft);
  }

  // Sweet expressive bunny eyes & warm apricot spiral cheeks
  for (const side of [-1, 1] as const) {
    const eye = createIllustratedEyeMesh('taorong', side, 0.135, 0.132, 0.35);
    eye.position.set(side * 0.145, 0.02, 0.338);
    eye.rotation.y = side * 0.28;
    eye.rotation.x = -0.02;
    headPivot.add(eye);

    const cheek = createSwirlCheekMesh('#EFA993', '#FFF9F2', 0.132, 1.04, 0.95, 0.35);
    cheek.position.set(side * 0.215, -0.08, 0.305);
    cheek.rotation.y = side * 0.44;
    cheek.rotation.x = 0.06;
    headPivot.add(cheek);
  }

  // Soft peach-pink nose patch + tiny cocoa Y-nose & ω bunny smile
  const noseBlush = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), peachTipMat);
  noseBlush.scale.set(1.22, 0.82, 0.45);
  noseBlush.position.set(0, -0.015, 0.345);
  headPivot.add(noseBlush);

  const noseTip = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.028, 6), inkMat);
  noseTip.rotation.x = Math.PI;
  noseTip.position.set(0, -0.03, 0.362);
  headPivot.add(noseTip);

  const mouthCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.068, -0.072, 0.342),
    new THREE.Vector3(-0.032, -0.094, 0.352),
    new THREE.Vector3(0, -0.068, 0.356),
    new THREE.Vector3(0.032, -0.094, 0.352),
    new THREE.Vector3(0.068, -0.072, 0.342),
  ]);
  const mouthMesh = new THREE.Mesh(
    new THREE.TubeGeometry(mouthCurve, 16, 0.0065, 6, false),
    inkMat
  );
  headPivot.add(mouthMesh);

  // 5. Long silky drooping lop ears with sakura-peach dipped tips (earPivots!)
  const lopUpperShape = new THREE.Shape();
  lopUpperShape.moveTo(0, 0);
  lopUpperShape.bezierCurveTo(-0.07, -0.04, -0.115, -0.22, -0.11, -0.38);
  lopUpperShape.bezierCurveTo(-0.05, -0.42, 0.05, -0.42, 0.11, -0.38);
  lopUpperShape.bezierCurveTo(0.115, -0.22, 0.07, -0.04, 0, 0);
  const lopUpperGeo = new THREE.ExtrudeGeometry(lopUpperShape, {
    depth: 0.052,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.018,
    bevelSegments: 3,
  });
  lopUpperGeo.translate(0, 0, -0.026);

  const lopTipShape = new THREE.Shape();
  lopTipShape.moveTo(-0.105, -0.32);
  lopTipShape.bezierCurveTo(-0.13, -0.48, -0.085, -0.64, 0, -0.66);
  lopTipShape.bezierCurveTo(0.085, -0.64, 0.13, -0.48, 0.105, -0.32);
  lopTipShape.quadraticCurveTo(0, -0.37, -0.105, -0.32);
  const lopTipGeo = new THREE.ExtrudeGeometry(lopTipShape, {
    depth: 0.054,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.018,
    bevelSegments: 3,
  });
  lopTipGeo.translate(0, 0, -0.027);

  for (const side of [-1, 1] as const) {
    const ep = new THREE.Group();
    ep.position.set(side * 0.285, 0.175, 0.01);

    const earContainer = new THREE.Group();
    earContainer.rotation.z = side * 0.34;
    earContainer.rotation.y = side * 0.14;
    earContainer.rotation.x = 0.08;

    const upperMesh = new THREE.Mesh(lopUpperGeo, creamMat);
    const tipMesh = new THREE.Mesh(lopTipGeo, peachTipMat);
    earContainer.add(upperMesh, tipMesh);

    ep.add(earContainer);
    headPivot.add(ep);
    earPivots.push(ep);
  }

  // 6. Signature 5-petal sakura tea blossom + twin sage leaves tucked by her right ear!
  const earFlowerGroup = new THREE.Group();
  earFlowerGroup.position.set(-0.22, 0.245, 0.18);
  earFlowerGroup.rotation.set(-0.18, -0.42, 0.24);
  const teaBlossom = buildDetailedSakura('#F3ABB9', '#FFF6EA', 1.18);
  earFlowerGroup.add(teaBlossom);

  const leaf1 = buildLeafMesh(0.22, 0.105, sageLeafMat, 0.02);
  leaf1.position.set(-0.08, 0.06, -0.03);
  leaf1.rotation.set(-0.1, 0.1, 0.72);
  const leaf2 = buildLeafMesh(0.19, 0.095, sageMat, 0.02);
  leaf2.position.set(-0.11, -0.02, -0.035);
  leaf2.rotation.set(-0.08, 0.15, 1.32);
  earFlowerGroup.add(leaf1, leaf2);
  headPivot.add(earFlowerGroup);

  bodyPivot.add(headPivot);

  hatSlot.position.set(0.03, 0.345, 0.01);
  accessorySlot.position.set(0, 0.56, 0.36);
  outfitSlot.position.set(0, 0.39, 0.01);
}

// ---------------------------------------------------------------------------
// Public Factory: createAnimalModel
// ---------------------------------------------------------------------------
export function createAnimalModel(id: AnimalId, shadowMap: THREE.Texture): AnimalRig {
  const root = new THREE.Group();
  root.add(createContactShadow(shadowMap, 0.62));

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const headPivot = new THREE.Group();
  const tailPivot = new THREE.Group();
  const earPivots: THREE.Group[] = [];
  const wingPivots: THREE.Group[] = [];
  const hatSlot = new THREE.Group();
  const accessorySlot = new THREE.Group();
  const outfitSlot = new THREE.Group();

  if (id === 'remi') {
    buildRemi(bodyPivot, headPivot, tailPivot, earPivots, hatSlot, accessorySlot, outfitSlot);
  } else if (id === 'zilan') {
    buildZilan(bodyPivot, headPivot, tailPivot, earPivots, hatSlot, accessorySlot, outfitSlot);
  } else if (id === 'xixi') {
    buildXixi(bodyPivot, headPivot, tailPivot, earPivots, hatSlot, accessorySlot, outfitSlot);
  } else if (id === 'senyu') {
    buildSenyu(bodyPivot, headPivot, tailPivot, earPivots, hatSlot, accessorySlot, outfitSlot);
  } else if (id === 'xingyu') {
    buildXingyu(
      bodyPivot,
      headPivot,
      tailPivot,
      earPivots,
      wingPivots,
      hatSlot,
      accessorySlot,
      outfitSlot
    );
  } else {
    buildTaorong(bodyPivot, headPivot, tailPivot, earPivots, hatSlot, accessorySlot, outfitSlot);
  }

  // Parent hatSlot onto headPivot so hats & hairpins tilt seamlessly with the head!
  headPivot.add(hatSlot);
  bodyPivot.add(accessorySlot, outfitSlot);

  // Invisible simplified raycast hitbox for snappy clicking & touch selection
  const hitbox = new THREE.Mesh(
    new THREE.CylinderGeometry(0.62, 0.62, 1.62, 10),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitbox.position.y = 0.81;
  hitbox.userData = { interactKind: 'animal', animalId: id };
  root.add(hitbox);

  const applyCosmetics = (equipped: {
    outfitId: string | null;
    hatId: string | null;
    accessoryId: string | null;
  }) => {
    // 1. Animal Hat
    clearGroup(hatSlot);
    if (equipped.hatId === 'a_hat_mini_straw') {
      const brim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.34, 0.04, 18),
        woodblockMat('#ECC882', 0.85)
      );
      const top = new THREE.Mesh(
        new THREE.CylinderGeometry(0.17, 0.21, 0.15, 16),
        woodblockMat('#ECC882', 0.85)
      );
      top.position.y = 0.08;
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(0.195, 0.025, 8, 18),
        matte('#E08294', 0.55)
      );
      band.rotation.x = Math.PI / 2;
      band.position.y = 0.03;
      hatSlot.add(brim, top, band);
    } else if (equipped.hatId === 'a_hat_sakura_pin') {
      const bl = buildDetailedSakura('#F5A2B6', '#FFF3D6', 1.55);
      bl.position.set(-0.14, 0.04, 0.1);
      bl.rotation.set(-0.28, -0.35, 0.22);
      hatSlot.add(bl);
    } else if (equipped.hatId === 'a_hat_tiny_crown') {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.14, 8), goldMat());
      base.position.y = 0.07;
      hatSlot.add(base);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.1, 6), goldMat());
        tip.position.set(Math.cos(a) * 0.12, 0.17, Math.sin(a) * 0.12);
        const gem = new THREE.Mesh(
          new THREE.SphereGeometry(0.026, 8, 8),
          glossy('#F295AA', 0.14)
        );
        gem.position.set(Math.cos(a) * 0.135, 0.08, Math.sin(a) * 0.135);
        hatSlot.add(tip, gem);
      }
    } else if (equipped.hatId === 'a_hat_astro_cap') {
      // Starlight astrologer's pointed felt hat with gold crescent & dangling star charm
      const brim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.31, 0.036, 18),
        woodblockMat('#7C8DB5', 0.8)
      );
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(0.185, 0.36, 16),
        woodblockMat('#7C8DB5', 0.8)
      );
      cone.position.set(0, 0.18, -0.02);
      cone.rotation.x = -0.16;
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(0.182, 0.022, 8, 18),
        goldMat('#ECCD7A')
      );
      band.rotation.x = Math.PI / 2;
      band.position.y = 0.032;
      const tipStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.048), goldMat('#F7DF92'));
      tipStar.position.set(0, 0.34, -0.065);
      hatSlot.add(brim, cone, band, tipStar);
    }
    enableShadows(hatSlot);

    // 2. Animal Accessory
    clearGroup(accessorySlot);
    if (equipped.accessoryId === 'a_acc_star_bow') {
      const leftBow = new THREE.Mesh(
        new THREE.ConeGeometry(0.09, 0.16, 10),
        woodblockMat('#E88FA1', 0.62)
      );
      leftBow.rotation.z = -Math.PI / 2;
      leftBow.position.set(-0.08, 0, 0);
      const rightBow = leftBow.clone();
      rightBow.rotation.z = Math.PI / 2;
      rightBow.position.set(0.08, 0, 0);
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.055), goldMat('#F5D782'));
      star.position.z = 0.03;
      accessorySlot.add(leftBow, rightBow, star);
    } else if (equipped.accessoryId === 'a_acc_cloud_scarf') {
      const scarf = new THREE.Mesh(
        new THREE.TorusGeometry(0.24, 0.065, 10, 18),
        woodblockMat('#C9A8D2', 0.88)
      );
      scarf.rotation.x = Math.PI / 2;
      scarf.position.set(0, 0.02, -0.2);
      const end = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.055, 0.16, 6, 8),
        woodblockMat('#FFF5EC', 0.85)
      );
      end.position.set(0.12, -0.1, 0.04);
      end.rotation.z = 0.2;
      accessorySlot.add(scarf, end);
    } else if (equipped.accessoryId === 'a_acc_tea_ribbon') {
      // Sage-green & sakura-pink double tea ribbon with miniature sakura tea blossom
      for (const side of [-1, 1] as const) {
        const sageLoop = new THREE.Mesh(
          new THREE.ConeGeometry(0.085, 0.155, 10),
          woodblockMat('#9AB58D', 0.72)
        );
        sageLoop.rotation.z = side * (Math.PI / 2);
        sageLoop.position.set(side * 0.085, 0.005, 0);
        const pinkTail = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.024, 0.11, 5, 8),
          woodblockMat('#F2B2C2', 0.72)
        );
        pinkTail.rotation.z = side * 0.34;
        pinkTail.position.set(side * 0.05, -0.085, 0.01);
        accessorySlot.add(sageLoop, pinkTail);
      }
      const centerFl = buildDetailedSakura('#F4B0C0', '#FFF6E8', 0.62);
      centerFl.position.set(0, 0.005, 0.032);
      accessorySlot.add(centerFl);
    }
    enableShadows(accessorySlot);

    // 3. Animal Outfit
    clearGroup(outfitSlot);
    if (equipped.outfitId === 'a_outfit_cape') {
      const cape = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.44, 0.34, 16, 1, true, Math.PI * 0.25, Math.PI * 1.5),
        woodblockMat('#F1AFBE', 0.78, 0.02, true)
      );
      cape.rotation.y = Math.PI;
      cape.position.y = 0.04;
      const clasp = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), goldMat());
      clasp.position.set(0, 0.17, 0.26);
      outfitSlot.add(cape, clasp);
    } else if (equipped.outfitId === 'a_outfit_vest') {
      const vest = new THREE.Mesh(
        new THREE.CylinderGeometry(0.34, 0.38, 0.32, 16, 1, true),
        woodblockMat('#93AF83', 0.82, 0.02, true)
      );
      vest.position.y = -0.02;
      const btn1 = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), goldMat('#EFC972'));
      btn1.position.set(0, 0.05, 0.36);
      const btn2 = btn1.clone();
      btn2.position.y = -0.06;
      outfitSlot.add(vest, btn1, btn2);
    }
    enableShadows(outfitSlot);
  };

  enableShadows(root);

  return {
    id,
    root,
    bodyPivot,
    headPivot,
    tailPivot,
    earPivots,
    wingPivots: wingPivots.length > 0 ? wingPivots : undefined,
    hatSlot,
    accessorySlot,
    outfitSlot,
    hitbox,
    applyCosmetics,
  };
}
