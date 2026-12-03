import * as THREE from 'three';

export interface PlayerRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headPivot?: THREE.Group;
  hairBackPivot?: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  outfitSlot: THREE.Group;
  hatSlot: THREE.Group;
  accessorySlot: THREE.Group;
  applyCosmetics: (equipped: {
    outfitId: string;
    hatId: string | null;
    accessoryId: string | null;
  }) => void;
}

// ---------------------------------------------------------------------------
// Procedural Storybook Textures (Silky Hair, Woven Fabric, Luminous Eyes, Blush)
// ---------------------------------------------------------------------------

let _silkyHairTex: THREE.CanvasTexture | null = null;
function getSilkyHairTexture(): THREE.CanvasTexture {
  if (_silkyHairTex) return _silkyHairTex;
  const w = 128;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Even warm silky hair base with subtle strand variation (no stark bright polar ring)
  const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
  baseGrad.addColorStop(0.0, '#E8DBD2');
  baseGrad.addColorStop(0.35, '#F5EAE2');
  baseGrad.addColorStop(0.65, '#EFE2D8');
  baseGrad.addColorStop(1.0, '#DFCFC4');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  let seed = 8821;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 140; i++) {
    const x = rand() * w;
    ctx.strokeStyle =
      rand() > 0.45 ? 'rgba(255,248,238,0.22)' : 'rgba(95,60,42,0.12)';
    ctx.lineWidth = 0.8 + rand() * 1.4;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + (rand() - 0.5) * 4, h);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  _silkyHairTex = tex;
  return tex;
}

let _linenFabricTex: THREE.CanvasTexture | null = null;
function getLinenFabricTexture(): THREE.CanvasTexture {
  if (_linenFabricTex) return _linenFabricTex;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FBF7F2';
  ctx.fillRect(0, 0, size, size);

  // Subtle pastel linen crosshatch + soft sakura-weave stipple
  ctx.strokeStyle = 'rgba(175,145,130,0.09)';
  ctx.lineWidth = 1;
  for (let i = 0; i < size; i += 6) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  _linenFabricTex = tex;
  return tex;
}

let _strawWeaveTex: THREE.CanvasTexture | null = null;
function getStrawWeaveTexture(): THREE.CanvasTexture {
  if (_strawWeaveTex) return _strawWeaveTex;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#F2D394';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 8) {
    ctx.fillStyle = y % 16 === 0 ? 'rgba(255,246,216,0.34)' : 'rgba(182,136,68,0.18)';
    ctx.fillRect(0, y, size, 4);
    for (let x = (y % 16) / 2; x < size; x += 14) {
      ctx.fillStyle = 'rgba(164,118,54,0.22)';
      ctx.fillRect(x, y, 2, 8);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  _strawWeaveTex = tex;
  return tex;
}

const _playerEyeCache = new Map<number, THREE.CanvasTexture>();
function getPlayerEyeTexture(side: -1 | 1): THREE.CanvasTexture {
  const cached = _playerEyeCache.get(side);
  if (cached) return cached;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  ctx.save();
  if (side < 0) {
    ctx.translate(size, 0);
    ctx.scale(-1, 1);
  }

  // Soft warm ivory sclera
  ctx.fillStyle = '#FFFDF9';
  ctx.beginPath();
  ctx.ellipse(122, 138, 86, 82, -0.04, 0, Math.PI * 2);
  ctx.fill();

  // Subtle soft lavender-warm upper sclera shadow under eyelashes
  const scleraShadow = ctx.createLinearGradient(122, 56, 122, 118);
  scleraShadow.addColorStop(0, 'rgba(128,98,95,0.26)');
  scleraShadow.addColorStop(1, 'rgba(128,98,95,0)');
  ctx.fillStyle = scleraShadow;
  ctx.beginPath();
  ctx.ellipse(122, 138, 86, 82, -0.04, 0, Math.PI * 2);
  ctx.fill();

  // Jewel chestnut-rose & honey-amber gradient iris!
  const irisGrad = ctx.createLinearGradient(120, 62, 120, 214);
  irisGrad.addColorStop(0.0, '#3C2320');
  irisGrad.addColorStop(0.42, '#6A3F3B');
  irisGrad.addColorStop(0.75, '#B66F6D');
  irisGrad.addColorStop(1.0, '#F5C49E');
  ctx.fillStyle = irisGrad;
  ctx.beginPath();
  ctx.ellipse(120, 140, 68, 76, 0, 0, Math.PI * 2);
  ctx.fill();

  // Soft golden-rose inner crescent glow at bottom of iris
  ctx.fillStyle = 'rgba(255,224,186,0.58)';
  ctx.beginPath();
  ctx.ellipse(120, 178, 44, 24, 0, 0, Math.PI * 2);
  ctx.fill();

  // Deep glossy velvet pupil
  ctx.fillStyle = '#2B1816';
  ctx.beginPath();
  ctx.ellipse(120, 132, 34, 40, 0, 0, Math.PI * 2);
  ctx.fill();

  // Rich dark-espresso arched upper eyelash with graceful upturned outer wing!
  ctx.strokeStyle = '#341E1A';
  ctx.lineWidth = 20;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(36, 118);
  ctx.quadraticCurveTo(116, 38, 198, 92);
  ctx.quadraticCurveTo(222, 102, 238, 78);
  ctx.stroke();

  // Second fine wispy outer lash flick
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(196, 104);
  ctx.quadraticCurveTo(216, 112, 232, 104);
  ctx.stroke();

  // Delicate double-eyelid crease line above lashes
  ctx.strokeStyle = 'rgba(130,86,74,0.52)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(56, 72);
  ctx.quadraticCurveTo(126, 26, 198, 60);
  ctx.stroke();

  // Subtle lower lash-line hint
  ctx.strokeStyle = 'rgba(92,58,52,0.45)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(74, 214);
  ctx.quadraticCurveTo(124, 224, 174, 206);
  ctx.stroke();

  // Luminous storybook starlight catchlights!
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.ellipse(88, 102, 23, 28, -0.22, 0, Math.PI * 2);
  ctx.fill();
  // Crisp smaller sparkle opposite corner
  ctx.beginPath();
  ctx.arc(154, 174, 12, 0, Math.PI * 2);
  ctx.fill();
  // Tiny star glint near upper right
  ctx.fillStyle = 'rgba(255,244,235,0.85)';
  ctx.beginPath();
  ctx.arc(154, 104, 7, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  _playerEyeCache.set(side, tex);
  return tex;
}

let _blushTex: THREE.CanvasTexture | null = null;
function getSoftBlushTexture(): THREE.CanvasTexture {
  if (_blushTex) return _blushTex;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 58);
  grad.addColorStop(0, 'rgba(244, 146, 162, 0.72)');
  grad.addColorStop(0.55, 'rgba(244, 152, 168, 0.38)');
  grad.addColorStop(1, 'rgba(244, 152, 168, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(64, 64, 58, 38, 0, 0, Math.PI * 2);
  ctx.fill();

  // Two dainty anime blush highlight strokes
  ctx.strokeStyle = 'rgba(255, 240, 242, 0.55)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (const ox of [-14, 6]) {
    ctx.beginPath();
    ctx.moveTo(64 + ox - 5, 72);
    ctx.lineTo(64 + ox + 5, 56);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  _blushTex = tex;
  return tex;
}

// ---------------------------------------------------------------------------
// Material & Geometry Helpers
// ---------------------------------------------------------------------------

function fabricMat(color: string | number, roughness = 0.78, doubleSide = false) {
  return new THREE.MeshStandardMaterial({
    color,
    map: getLinenFabricTexture(),
    roughness,
    metalness: 0.02,
    side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
  });
}

function hairMat(color: string | number, roughness = 0.56) {
  return new THREE.MeshStandardMaterial({
    color,
    map: getSilkyHairTexture(),
    roughness,
    metalness: 0.05,
  });
}

function matte(color: string | number, roughness = 0.78, metalness = 0.02) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function glossy(color: string | number, roughness = 0.2, metalness = 0.14) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function goldMat(color = '#F3CD74') {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.24,
    metalness: 0.76,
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

function createContactShadow(shadowMap: THREE.Texture, radius = 0.58): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(radius * 2, radius * 2),
    new THREE.MeshBasicMaterial({
      map: shadowMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.74,
    })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.025;
  mesh.renderOrder = 1;
  return mesh;
}

/**
 * Head-matched spherical cap for luminous hand-painted anime eyes (zero edge clipping!).
 */
function createPlayerEyeCap(
  side: -1 | 1,
  width = 0.145,
  height = 0.158,
  headRadius = 0.345
): THREE.Mesh {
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
  geo.translate(0, 0, -headRadius + 0.005);

  const mat = new THREE.MeshStandardMaterial({
    map: getPlayerEyeTexture(side),
    transparent: true,
    alphaTest: 0.08,
    roughness: 0.14,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  return new THREE.Mesh(geo, mat);
}

function createBlushCap(headRadius = 0.345): THREE.Mesh {
  const phiLength = 0.135 / headRadius;
  const thetaLength = 0.095 / headRadius;
  const geo = new THREE.SphereGeometry(
    headRadius,
    10,
    8,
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
  geo.translate(0, 0, -headRadius + 0.005);

  const mat = new THREE.MeshStandardMaterial({
    map: getSoftBlushTexture(),
    transparent: true,
    depthWrite: false,
    roughness: 0.85,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  return new THREE.Mesh(geo, mat);
}

/**
 * Heart-notched 5-petal sakura flower with cream 5-ray stamen for hair & hat ornaments.
 */
function buildSakuraOrnament(
  petalColor = '#F5AAB9',
  centerColor = '#FFF6E6',
  scale = 1
): THREE.Group {
  const g = new THREE.Group();
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(-0.04, 0.025, -0.058, 0.082, -0.022, 0.112);
  s.lineTo(0, 0.09);
  s.lineTo(0.022, 0.112);
  s.bezierCurveTo(0.058, 0.082, 0.04, 0.025, 0, 0);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.006);

  const pMat = fabricMat(petalColor, 0.65);
  for (let i = 0; i < 5; i++) {
    const p = new THREE.Mesh(geo, pMat);
    p.rotation.z = (i / 5) * Math.PI * 2;
    p.rotation.x = -0.14;
    g.add(p);
  }
  const c = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), matte(centerColor, 0.55));
  c.position.z = 0.014;
  g.add(c);
  g.scale.setScalar(scale);
  return g;
}

/**
 * Sculpted satin ribbon bow with fluttering beveled tails.
 */
function buildSatinBow(color: string, scale = 1, withTails = true): THREE.Group {
  const g = new THREE.Group();
  const mat = fabricMat(color, 0.56);

  const loopShape = new THREE.Shape();
  loopShape.moveTo(0, 0);
  loopShape.bezierCurveTo(0.05, 0.075, 0.14, 0.085, 0.15, 0.02);
  loopShape.bezierCurveTo(0.155, -0.045, 0.07, -0.07, 0, -0.015);
  loopShape.closePath();

  const loopGeo = new THREE.ExtrudeGeometry(loopShape, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.009,
    bevelSize: 0.007,
    bevelSegments: 2,
  });
  loopGeo.translate(0, 0, -0.011);

  const rightLoop = new THREE.Mesh(loopGeo, mat);
  rightLoop.rotation.y = -0.18;
  const leftLoop = new THREE.Mesh(loopGeo, mat);
  leftLoop.scale.x = -1;
  leftLoop.rotation.y = 0.18;

  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), mat);
  knot.scale.set(0.95, 1.08, 0.78);
  g.add(leftLoop, rightLoop, knot);

  if (withTails) {
    const tailShape = new THREE.Shape();
    tailShape.moveTo(-0.022, 0);
    tailShape.lineTo(-0.038, -0.19);
    tailShape.lineTo(-0.004, -0.16);
    tailShape.lineTo(0.03, -0.2);
    tailShape.lineTo(0.02, 0);
    tailShape.closePath();
    const tailGeo = new THREE.ExtrudeGeometry(tailShape, {
      depth: 0.012,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 1,
    });
    tailGeo.translate(0, 0, -0.006);

    const tL = new THREE.Mesh(tailGeo, mat);
    tL.position.set(-0.022, -0.01, -0.004);
    tL.rotation.z = -0.24;
    tL.rotation.x = 0.12;
    const tR = new THREE.Mesh(tailGeo, mat);
    tR.position.set(0.022, -0.01, -0.004);
    tR.rotation.z = 0.24;
    tR.rotation.x = 0.12;
    g.add(tL, tR);
  }

  g.scale.setScalar(scale);
  return g;
}

/**
 * Tapered silky curved hair lock (`ExtrudeGeometry` / beveled crescent blade) — far sleeker than sphere blobs!
 */
function buildHairLock(
  length: number,
  width: number,
  curveX: number,
  mat: THREE.Material,
  depth = 0.028
): THREE.Mesh {
  const s = new THREE.Shape();
  s.moveTo(-width * 0.5, 0);
  s.bezierCurveTo(
    -width * 0.55,
    -length * 0.42,
    curveX - width * 0.3,
    -length * 0.8,
    curveX,
    -length
  );
  s.bezierCurveTo(
    curveX + width * 0.28,
    -length * 0.72,
    width * 0.52,
    -length * 0.36,
    width * 0.5,
    0
  );
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.42,
    bevelSize: depth * 0.32,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -depth / 2);
  return new THREE.Mesh(geo, mat);
}

function buildLeafSmall(length: number, width: number, mat: THREE.Material): THREE.Mesh {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(-width * 0.65, length * 0.35, -width * 0.45, length * 0.75, 0, length);
  s.bezierCurveTo(width * 0.45, length * 0.75, width * 0.65, length * 0.35, 0, 0);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.01,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.003,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -0.005);
  return new THREE.Mesh(geo, mat);
}

// ---------------------------------------------------------------------------
// 5x Upgraded Storybook Nendoroid-Chibi Estate Keeper Protagonist
// ---------------------------------------------------------------------------
export function createPlayerModel(shadowMap: THREE.Texture): PlayerRig {
  const root = new THREE.Group();
  root.add(createContactShadow(shadowMap, 0.58));

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const skinMat = matte('#FFE5D4', 0.78);
  const warmHairMat = hairMat('#91614B', 0.62);
  const deepHairMat = hairMat('#764D3B', 0.66);
  const ribbonPinkMat = fabricMat('#EC8CA3', 0.56);
  const sockMat = fabricMat('#FFF9F3', 0.84);
  const sockTrimMat = fabricMat('#F2A8B9', 0.72);
  const shoeMat = glossy('#8E5540', 0.34, 0.08);
  const shoeSoleMat = matte('#5A3427', 0.75);
  const browMat = matte('#5E3E30', 0.72);
  const mouthMat = matte('#D47A82', 0.62);
  const pearlMat = glossy('#FFFBF2', 0.12, 0.18);

  // ---- 1. HIP-PIVOTED LEGS WITH LACE-TOP KNEE SOCKS & BUCKLED MARY JANE SHOES ----
  const buildLeg = (side: -1 | 1): THREE.Group => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.115, 0.44, 0);

    // Tapered thigh/upper calf (local y: 0 -> -0.22)
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.062, 0.2, 14), skinMat);
    thigh.position.y = -0.1;

    // Creamy-white knee sock (local y: -0.18 -> -0.36) with scalloped sakura top cuff
    const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.056, 0.21, 14), sockMat);
    sock.position.y = -0.275;
    const sockCuff = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.015, 8, 16), sockMat);
    sockCuff.rotation.x = Math.PI / 2;
    sockCuff.position.y = -0.175;
    const sockRibbon = new THREE.Mesh(new THREE.TorusGeometry(0.063, 0.008, 6, 16), sockTrimMat);
    sockRibbon.rotation.x = Math.PI / 2;
    sockRibbon.position.y = -0.194;

    // Glossy rounded Mary Jane leather shoe with sole, instep strap & tiny gold buckle!
    const shoeGroup = new THREE.Group();
    shoeGroup.position.set(0, -0.382, 0.028);

    const shoeBody = new THREE.Mesh(new THREE.SphereGeometry(0.092, 16, 12), shoeMat);
    shoeBody.scale.set(0.88, 0.64, 1.32);
    const shoeSole = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.082, 0.028, 14), shoeSoleMat);
    shoeSole.scale.set(0.95, 1, 1.34);
    shoeSole.position.y = -0.044;
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.013, 6, 14), shoeMat);
    strap.rotation.x = Math.PI / 2.25;
    strap.position.set(0, 0.025, -0.012);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.014), goldMat());
    buckle.position.set(side * 0.072, 0.024, -0.008);
    shoeGroup.add(shoeBody, shoeSole, strap, buckle);

    hip.add(thigh, sock, sockCuff, sockRibbon, shoeGroup);
    return hip;
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);
  bodyPivot.add(leftLeg, rightLeg);

  // ---- 2. OUTFIT SLOT (Torso, bodice, pleated dress, petticoat, waist bow) ----
  const outfitSlot = new THREE.Group();
  bodyPivot.add(outfitSlot);

  // ---- 3. SHOULDER-PIVOTED GRACEFUL ARMS & CUTE MITTEN HANDS ----
  const buildArm = (side: -1 | 1): THREE.Group => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.235, 0.905, 0.005);
    shoulder.rotation.z = -side * 0.22;

    // Slender tapered upper & forearm
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.22, 6, 12), skinMat);
    arm.position.y = -0.16;

    // Delicate cuff lace frill at wrist
    const wristLace = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.012, 6, 12), sockMat);
    wristLace.rotation.x = Math.PI / 2;
    wristLace.position.y = -0.24;

    // Cute soft rounded chibi hand + tiny thumb
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), skinMat);
    hand.scale.set(0.92, 1.05, 0.85);
    hand.position.set(0, -0.295, 0.008);
    const thumb = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), skinMat);
    thumb.position.set(-side * 0.04, -0.282, 0.032);

    shoulder.add(arm, wristLace, hand, thumb);
    return shoulder;
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  bodyPivot.add(leftArm, rightArm);

  // Delicate neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.078, 0.14, 14), skinMat);
  neck.position.set(0, 0.99, 0);
  bodyPivot.add(neck);

  // Accessory Slot (neck/shoulders ~0.95)
  const accessorySlot = new THREE.Group();
  accessorySlot.position.set(0, 0.955, 0);
  bodyPivot.add(accessorySlot);

  // ---- 4. HEAD PIVOT (Nendoroid-Chibi Sculpted Face + Silky Flowing Layered Hair) ----
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.03, 0);
  bodyPivot.add(headPivot);

  const headCenterY = 0.315;
  const headCenter = new THREE.Group();
  headCenter.position.set(0, headCenterY, 0);
  headPivot.add(headCenter);

  // Sculpted soft-cheek chibi head (`LatheGeometry`: fuller plush cheeks + gentle chin!)
  const headProfile = [
    new THREE.Vector2(0.0, -0.315),
    new THREE.Vector2(0.11, -0.3),
    new THREE.Vector2(0.24, -0.24),
    new THREE.Vector2(0.338, -0.12),
    new THREE.Vector2(0.352, 0.01),
    new THREE.Vector2(0.335, 0.14),
    new THREE.Vector2(0.275, 0.25),
    new THREE.Vector2(0.165, 0.318),
    new THREE.Vector2(0.0, 0.338),
  ];
  const headMesh = new THREE.Mesh(new THREE.LatheGeometry(headProfile, 28), skinMat);
  headMesh.scale.set(1.03, 1.0, 0.97);
  headCenter.add(headMesh);

  // Cute sculpted ears with dainty pearl-and-sakura stud earrings!
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), skinMat);
    ear.scale.set(0.58, 1.05, 0.72);
    ear.position.set(side * 0.352, -0.04, -0.01);
    const earring = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), pearlMat);
    earring.position.set(side * 0.362, -0.095, 0.005);
    const earringAccent = new THREE.Mesh(new THREE.SphereGeometry(0.013, 6, 6), ribbonPinkMat);
    earringAccent.position.set(side * 0.362, -0.115, 0.008);
    headCenter.add(ear, earring, earringAccent);
  }

  // ---- LUMINOUS STORYBOOK JEWEL EYES, SOFT BLUSH, BROWS & SWEET SMILE ----
  for (const side of [-1, 1] as const) {
    const eye = createPlayerEyeCap(side, 0.142, 0.156, 0.35);
    eye.position.set(side * 0.132, -0.038, 0.318);
    eye.rotation.y = side * 0.36;
    eye.rotation.x = 0.03;
    headCenter.add(eye);

    // Delicate arched eyebrow sitting gracefully above eye
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.0085, 0.056, 4, 8), browMat);
    brow.rotation.z = Math.PI / 2 - side * 0.16;
    brow.position.set(side * 0.132, 0.068, 0.318);
    brow.rotation.y = side * 0.28;
    headCenter.add(brow);

    // Soft watercolor peach-rose cheek blush
    const blush = createBlushCap(0.35);
    blush.position.set(side * 0.205, -0.105, 0.273);
    blush.rotation.y = side * 0.56;
    blush.rotation.x = 0.12;
    headCenter.add(blush);
  }

  // Dainty tiny nose + warm sweet smile seated flush on chin contour
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 8), matte('#F2C2AC', 0.78));
  nose.scale.set(1.05, 0.78, 0.75);
  nose.position.set(0, -0.078, 0.339);

  const smile = new THREE.Mesh(
    new THREE.TorusGeometry(0.032, 0.0085, 6, 14, Math.PI * 0.8),
    mouthMat
  );
  smile.rotation.z = Math.PI * 1.1;
  smile.position.set(0, -0.118, 0.334);
  headCenter.add(nose, smile);

  // ---- SILKY FLOWING LAYERED HAIR (Warm Honey-Chestnut + Half-Up Sakura Bow!) ----
  // Sleek full upper hair dome seamlessly covering the crown with zero scalp gap
  const hairCrown = new THREE.Mesh(
    new THREE.SphereGeometry(0.378, 28, 22, 0, Math.PI * 2, 0, Math.PI * 0.52),
    warmHairMat
  );
  hairCrown.scale.set(1.05, 1.01, 1.03);
  hairCrown.rotation.x = -0.18;
  hairCrown.position.set(0, 0.016, -0.014);
  headCenter.add(hairCrown);

  // Cute signature bouncy ahoge seated snugly into the crown hair
  const ahogeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.365, 0.01),
    new THREE.Vector3(0.03, 0.445, 0.03),
    new THREE.Vector3(0.1, 0.46, 0.0),
    new THREE.Vector3(0.135, 0.415, -0.02),
  ]);
  const ahoge = new THREE.Mesh(new THREE.TubeGeometry(ahogeCurve, 14, 0.015, 6, false), warmHairMat);
  headCenter.add(ahoge);

  // 7 forehead-hugging sculpted curved bangs flowing cleanly from crown to just above eyebrows!
  const bangArcSpecs: [number, number, number, number][] = [
    // [azimuthAngle, tipY, thickness, sweepAzimuth]
    [-0.78, 0.04, 0.062, -0.84],
    [-0.5, 0.09, 0.064, -0.54],
    [-0.24, 0.112, 0.058, -0.26],
    [0.01, 0.122, 0.054, 0.08],
    [0.25, 0.112, 0.058, 0.28],
    [0.5, 0.09, 0.064, 0.54],
    [0.78, 0.04, 0.062, 0.84],
  ];
  for (const [az, tipY, thick, endAz] of bangArcSpecs) {
    const rCrown = 0.358;
    const rMid = 0.378;
    const rTip = 0.368;
    const p0 = new THREE.Vector3(
      Math.sin(az * 0.6) * 0.18,
      0.32,
      Math.cos(az * 0.6) * 0.18
    );
    const p1 = new THREE.Vector3(
      Math.sin(az * 0.9) * rCrown * 0.78,
      0.24,
      Math.cos(az * 0.9) * rCrown * 0.78
    );
    const p2 = new THREE.Vector3(
      Math.sin(az) * rMid * 0.94,
      (0.24 + tipY) * 0.5,
      Math.cos(az) * rMid * 0.94
    );
    const p3 = new THREE.Vector3(
      Math.sin(endAz) * rTip * Math.sqrt(Math.max(0.2, 1 - (tipY / rTip) ** 2)),
      tipY,
      Math.cos(endAz) * rTip * Math.sqrt(Math.max(0.2, 1 - (tipY / rTip) ** 2))
    );
    const curve = new THREE.CatmullRomCurve3([p0, p1, p2, p3]);
    const geo = new THREE.TubeGeometry(curve, 12, thick, 8, false);
    const gp = geo.attributes.position;
    for (let i = 0; i < gp.count; i++) {
      const py = gp.getY(i);
      const t = THREE.MathUtils.clamp((0.32 - py) / (0.32 - tipY), 0, 1);
      const center = curve.getPoint(t);
      // Taper gracefully to a sleek anime point at tip while flattening slightly radial-wise
      const scale = t < 0.25 ? 0.85 + t * 0.6 : 1.0 - ((t - 0.25) / 0.75) * 0.82;
      gp.setXYZ(
        i,
        center.x + (gp.getX(i) - center.x) * scale,
        center.y + (gp.getY(i) - center.y) * (scale * 0.72),
        center.z + (gp.getZ(i) - center.z) * (scale * 0.7)
      );
    }
    geo.computeVertexNormals();
    headCenter.add(new THREE.Mesh(geo, warmHairMat));
  }

  // Graceful long cheek-framing side locks curving gently past the shoulders!
  for (const side of [-1, 1]) {
    const outerSideCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.34, 0.14, 0.09),
      new THREE.Vector3(side * 0.37, -0.06, 0.12),
      new THREE.Vector3(side * 0.33, -0.26, 0.13),
      new THREE.Vector3(side * 0.28, -0.4, 0.11),
    ]);
    const sideGeo = new THREE.TubeGeometry(outerSideCurve, 14, 0.056, 8, false);
    const sp = sideGeo.attributes.position;
    for (let i = 0; i < sp.count; i++) {
      const py = sp.getY(i);
      const t = THREE.MathUtils.clamp((0.14 - py) / 0.54, 0, 1);
      // Taper gracefully to a delicate wispy curl at the bottom!
      const center = outerSideCurve.getPoint(t);
      const scale = 1.0 - t * 0.72;
      sp.setXYZ(
        i,
        center.x + (sp.getX(i) - center.x) * scale,
        py,
        center.z + (sp.getZ(i) - center.z) * scale
      );
    }
    sideGeo.computeVertexNormals();
    headCenter.add(new THREE.Mesh(sideGeo, warmHairMat));

    // Soft braided half-up crown band sweeping around to the back bow!
    const braidCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.28, 0.12, 0.16),
      new THREE.Vector3(side * 0.37, 0.09, -0.04),
      new THREE.Vector3(side * 0.26, 0.08, -0.29),
      new THREE.Vector3(0, 0.08, -0.37),
    ]);
    const braid = new THREE.Mesh(new THREE.TubeGeometry(braidCurve, 14, 0.036, 8, false), deepHairMat);
    headCenter.add(braid);
  }

  // ---- FLOWING LAYERED BACK HAIR + HALF-UP BOW (hairBackPivot sways dynamically!) ----
  const hairBackPivot = new THREE.Group();
  hairBackPivot.position.set(0, 0.12, -0.14);
  headCenter.add(hairBackPivot);

  // Full sculpted wavy back hair mantle (layered curved ribbons fanning smoothly around back)
  const backCore = new THREE.Mesh(new THREE.SphereGeometry(0.36, 22, 16), warmHairMat);
  backCore.scale.set(1.06, 0.96, 0.82);
  backCore.position.set(0, -0.12, -0.02);
  hairBackPivot.add(backCore);

  // 9 flowing layered shoulder-length wavy hair ribbons fanning radially outward behind the back!
  for (let i = 0; i < 9; i++) {
    const frac = (i - 4) / 4; // -1 .. +1
    const angle = frac * 1.18;
    const len = 0.54 - Math.abs(frac) * 0.07;
    const wid = 0.145;
    const ribbon = buildHairLock(len, wid, frac * 0.045, i % 2 === 0 ? warmHairMat : deepHairMat, 0.042);
    ribbon.position.set(Math.sin(angle) * 0.275, -0.02, -Math.cos(angle) * 0.215 + 0.02);
    ribbon.rotation.y = -angle;
    ribbon.rotation.x = 0.16 + Math.abs(frac) * 0.04;
    hairBackPivot.add(ribbon);
  }

  // Iconic Half-Up Sakura-Pink Satin Bow + 5-Petal Sakura Hair Blossom at back of head!
  const backBow = buildSatinBow('#EC8CA3', 1.48, true);
  backBow.position.set(0, -0.03, -0.26);
  backBow.rotation.y = Math.PI;
  const backSakura = buildSakuraOrnament('#F8B8C8', '#FFF6E6', 1.15);
  backSakura.position.set(0.11, 0.03, -0.27);
  backSakura.rotation.y = Math.PI - 0.22;
  hairBackPivot.add(backBow, backSakura);

  // ---- HAT SLOT (Parented to headCenter so hats tilt naturally with head!) ----
  const hatSlot = new THREE.Group();
  hatSlot.position.set(0, 0.31, -0.02);
  headCenter.add(hatSlot);

  // ---- 5. COUTURE SWAPPABLE OUTFITS, HATS & ACCESSORIES ----
  const applyCosmetics = (equipped: {
    outfitId: string;
    hatId: string | null;
    accessoryId: string | null;
  }) => {
    // 1. OUTFIT
    clearGroup(outfitSlot);
    const outfitConfigs: Record<
      string,
      {
        main: string;
        mainDark: string;
        trim: string;
        accent: string;
        style: 'dress' | 'haori' | 'sailor' | 'forest';
      }
    > = {
      p_outfit_gardener: {
        main: '#F0A0B4',
        mainDark: '#DF859C',
        trim: '#FFF9F2',
        accent: '#D96B85',
        style: 'dress',
      },
      p_outfit_haori: {
        main: '#E4849A',
        mainDark: '#C8647C',
        trim: '#FDF1DD',
        accent: '#F0C770',
        style: 'haori',
      },
      p_outfit_sailor: {
        main: '#7FAAC6',
        mainDark: '#618EAE',
        trim: '#FFF9F2',
        accent: '#EA8B9E',
        style: 'sailor',
      },
      p_outfit_forest: {
        main: '#8FAE7F',
        mainDark: '#729263',
        trim: '#F6BCC9',
        accent: '#F2CE7E',
        style: 'forest',
      },
    };
    const cfg = outfitConfigs[equipped.outfitId] ?? outfitConfigs.p_outfit_gardener;
    const mainMat = fabricMat(cfg.main, 0.76);
    const mainDarkMat = fabricMat(cfg.mainDark, 0.78);
    const trimMat = fabricMat(cfg.trim, 0.8);
    const accentMat = fabricMat(cfg.accent, 0.62);

    // Sculpted tailored hourglass-chibi upper bodice (`LatheGeometry`, y = 0.68 -> 0.96)
    const bodiceProfile = [
      new THREE.Vector2(0.145, 0.68),
      new THREE.Vector2(0.175, 0.76),
      new THREE.Vector2(0.19, 0.86),
      new THREE.Vector2(0.16, 0.945),
      new THREE.Vector2(0.08, 0.965),
    ];
    const bodice = new THREE.Mesh(
      new THREE.LatheGeometry(bodiceProfile, 22),
      cfg.style === 'dress' ? trimMat : mainMat
    );
    outfitSlot.add(bodice);

    // Sculpted puffy blouse sleeves with dainty lace cuffs on shoulders
    for (const side of [-1, 1]) {
      const puff = new THREE.Mesh(
        new THREE.SphereGeometry(0.105, 14, 12),
        cfg.style === 'haori' ? mainMat : trimMat
      );
      puff.scale.set(0.95, 1.05, 0.96);
      puff.position.set(side * 0.225, 0.885, 0.005);
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.015, 6, 14), trimMat);
      cuff.rotation.x = Math.PI / 2;
      cuff.rotation.y = side * 0.22;
      cuff.position.set(side * 0.245, 0.8, 0.005);
      outfitSlot.add(puff, cuff);
    }

    // Lush pleated A-line bell skirt (`LatheGeometry` with subtle 14-fold radial pleats!)
    const skirtProfile = [
      new THREE.Vector2(0.39, 0.34),
      new THREE.Vector2(0.36, 0.44),
      new THREE.Vector2(0.285, 0.56),
      new THREE.Vector2(0.205, 0.67),
      new THREE.Vector2(0.155, 0.72),
    ];
    const skirtGeo = new THREE.LatheGeometry(skirtProfile, 42);
    const skPos = skirtGeo.attributes.position;
    for (let i = 0; i < skPos.count; i++) {
      const x = skPos.getX(i);
      const y = skPos.getY(i);
      const z = skPos.getZ(i);
      const r = Math.hypot(x, z);
      if (r > 0.16) {
        const ang = Math.atan2(z, x);
        const pleatStrength = THREE.MathUtils.clamp((0.7 - y) / 0.36, 0, 1) * 0.022;
        const wave = Math.sin(ang * 14) * pleatStrength;
        const scale = (r + wave) / r;
        skPos.setX(i, x * scale);
        skPos.setZ(i, z * scale);
      }
    }
    skirtGeo.computeVertexNormals();
    const skirt = new THREE.Mesh(skirtGeo, mainMat);
    outfitSlot.add(skirt);

    // Double-layered scalloped white lace petticoat peeking gracefully beneath the skirt hem!
    const petticoat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.405, 0.12, 24),
      trimMat
    );
    petticoat.position.y = 0.35;
    outfitSlot.add(petticoat);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const scallop = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), trimMat);
      scallop.scale.set(1.1, 0.72, 0.75);
      scallop.position.set(Math.cos(a) * 0.388, 0.305, Math.sin(a) * 0.388);
      outfitSlot.add(scallop);
    }

    // Tailored waist sash + sculpted front/back bow ribbons!
    const sash = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.03, 10, 24), accentMat);
    sash.rotation.x = Math.PI / 2;
    sash.position.y = 0.715;
    const backWaistBow = buildSatinBow(cfg.accent, 1.25, true);
    backWaistBow.position.set(0, 0.71, -0.2);
    backWaistBow.rotation.y = Math.PI;
    outfitSlot.add(sash, backWaistBow);

    // Outfit-specific couture tailoring details!
    if (cfg.style === 'dress') {
      // Jumper dress straps + gold buttons + scalloped lace pinafore apron + front collar bow!
      for (const side of [-1, 1]) {
        const strap = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.23, 0.025), mainMat);
        strap.position.set(side * 0.09, 0.83, 0.16);
        strap.rotation.x = -0.14;
        const btn = new THREE.Mesh(new THREE.SphereGeometry(0.017, 8, 8), goldMat());
        btn.position.set(side * 0.09, 0.76, 0.182);
        outfitSlot.add(strap, btn);
      }
      // Softly sloped Peter-Pan lace collar + dainty ruby-pink bow at neckline
      const collarMat = fabricMat('#FAF0E4', 0.88);
      for (const side of [-1, 1]) {
        const lapel = new THREE.Mesh(new THREE.SphereGeometry(0.084, 10, 8), collarMat);
        lapel.scale.set(1.05, 0.24, 0.92);
        lapel.position.set(side * 0.072, 0.928, 0.092);
        lapel.rotation.set(0.46, side * 0.35, -side * 0.26);
        outfitSlot.add(lapel);
      }
      const neckBow = buildSatinBow(cfg.accent, 0.72, true);
      neckBow.position.set(0, 0.905, 0.175);
      outfitSlot.add(neckBow);

      // Charming pinafore white apron with mini sakura blossom pocket!
      const apron = new THREE.Mesh(
        new THREE.CylinderGeometry(0.195, 0.355, 0.35, 18, 1, true, -0.58, 1.16),
        fabricMat(cfg.trim, 0.82, true)
      );
      apron.position.y = 0.53;
      const miniFlower = buildSakuraOrnament('#F3A0B4', '#FFF5DC', 0.56);
      miniFlower.position.set(0.11, 0.52, 0.285);
      miniFlower.rotation.y = 0.38;
      outfitSlot.add(apron, miniFlower);
    } else if (cfg.style === 'haori') {
      // Crisp folded kimono juban V-collar + wide graceful flowing haori sleeves + golden obi!
      for (const side of [-1, 1]) {
        const collar = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.2, 0.025), trimMat);
        collar.position.set(side * 0.042, 0.87, 0.165);
        collar.rotation.z = side * 0.36;
        outfitSlot.add(collar);

        // Wide draped kimono sleeves with cream lining cuff
        const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.32, 0.24), mainMat);
        sleeve.position.set(side * 0.295, 0.71, 0);
        sleeve.rotation.z = -side * 0.18;
        const sleeveTrim = new THREE.Mesh(new THREE.BoxGeometry(0.156, 0.045, 0.248), trimMat);
        sleeveTrim.position.set(side * 0.315, 0.56, 0);
        sleeveTrim.rotation.z = -side * 0.18;
        outfitSlot.add(sleeve, sleeveTrim);
      }
      // Wide golden brocade obi belt + sakura cord accent
      const obi = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.215, 0.12, 22), accentMat);
      obi.position.y = 0.725;
      const obijime = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.014, 8, 22), mainDarkMat);
      obijime.rotation.x = Math.PI / 2;
      obijime.position.y = 0.725;
      const obiGem = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), goldMat());
      obiGem.position.set(0, 0.725, 0.215);
      outfitSlot.add(obi, obijime, obiGem);
    } else if (cfg.style === 'sailor') {
      // Sculpted sailor flap collar with twin white stripe trim + fluttering pink neckerchief!
      const sailorCollar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.145, 0.285, 0.14, 20),
        mainDarkMat
      );
      sailorCollar.position.y = 0.905;
      const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.272, 0.012, 6, 22), trimMat);
      stripe.rotation.x = Math.PI / 2;
      stripe.position.y = 0.845;
      const scarfBow = buildSatinBow(cfg.accent, 0.92, true);
      scarfBow.position.set(0, 0.865, 0.195);
      // Twin crisp white sailor stripes along skirt hem
      const hemStripe = new THREE.Mesh(new THREE.TorusGeometry(0.375, 0.011, 6, 28), trimMat);
      hemStripe.rotation.x = Math.PI / 2;
      hemStripe.position.y = 0.39;
      outfitSlot.add(sailorCollar, stripe, scarfBow, hemStripe);
    } else if (cfg.style === 'forest') {
      // Layered scalloped sakura-petal fairy overskirt + golden botanical belt!
      const petalGeo = (() => {
        const s = new THREE.Shape();
        s.moveTo(-0.06, 0);
        s.bezierCurveTo(-0.1, -0.09, -0.08, -0.22, 0, -0.26);
        s.bezierCurveTo(0.08, -0.22, 0.1, -0.09, 0.06, 0);
        s.closePath();
        const g = new THREE.ExtrudeGeometry(s, {
          depth: 0.018,
          bevelEnabled: true,
          bevelThickness: 0.008,
          bevelSize: 0.006,
          bevelSegments: 2,
        });
        g.translate(0, 0, -0.009);
        return g;
      })();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const p = new THREE.Mesh(petalGeo, i % 2 === 0 ? trimMat : mainDarkMat);
        p.position.set(Math.sin(a) * 0.19, 0.71, Math.cos(a) * 0.19);
        p.rotation.y = a;
        p.rotation.x = -0.58;
        outfitSlot.add(p);
      }
      const centerBlossom = buildSakuraOrnament('#F6B8C8', '#FFF4D8', 0.82);
      centerBlossom.position.set(0, 0.72, 0.215);
      outfitSlot.add(centerBlossom);
    }
    enableShadows(outfitSlot);

    // 2. HAT (Mounted directly inside headCenter!)
    clearGroup(hatSlot);
    if (equipped.hatId === 'p_hat_straw') {
      const strawMat = new THREE.MeshStandardMaterial({
        color: '#F3D495',
        map: getStrawWeaveTexture(),
        roughness: 0.84,
      });
      // Gracefully curved sunhat brim + dome crown (`LatheGeometry`)
      const hatProfile = [
        new THREE.Vector2(0.0, 0.25),
        new THREE.Vector2(0.18, 0.24),
        new THREE.Vector2(0.285, 0.17),
        new THREE.Vector2(0.32, 0.05),
        new THREE.Vector2(0.45, 0.025),
        new THREE.Vector2(0.57, -0.025),
        new THREE.Vector2(0.585, -0.04),
      ];
      const hatMesh = new THREE.Mesh(
        new THREE.LatheGeometry(hatProfile, 28),
        strawMat
      );
      hatMesh.material.side = THREE.DoubleSide;
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.322, 0.032, 10, 26), ribbonPinkMat);
      band.rotation.x = Math.PI / 2;
      band.position.y = 0.055;
      const hatBow = buildSatinBow('#EC8CA3', 1.15, true);
      hatBow.position.set(0.29, 0.07, 0.14);
      hatBow.rotation.y = 1.1;
      const hatFlower = buildSakuraOrnament('#F8B8C8', '#FFF5DC', 1.05);
      hatFlower.position.set(0.31, 0.1, 0.15);
      hatFlower.rotation.set(-0.2, 1.05, 0);
      const leafMat = fabricMat('#8EAE7E', 0.76);
      const l1 = buildLeafSmall(0.14, 0.065, leafMat);
      l1.position.set(0.29, 0.09, 0.12);
      l1.rotation.set(0.2, 1.1, 0.6);
      hatSlot.add(hatMesh, band, hatBow, hatFlower, l1);
    } else if (equipped.hatId === 'p_hat_beret') {
      const beretMat = fabricMat('#C29ECE', 0.86);
      const beret = new THREE.Mesh(new THREE.SphereGeometry(0.39, 22, 16), beretMat);
      beret.scale.set(1.14, 0.44, 1.1);
      beret.position.set(0.06, 0.075, -0.01);
      beret.rotation.z = -0.2;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.035, 8, 22), fabricMat('#A67EB5', 0.84));
      rim.rotation.x = Math.PI / 2;
      rim.rotation.y = -0.18;
      rim.position.set(0.03, 0.0, -0.01);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.026, 0.09, 8), fabricMat('#916A9F', 0.8));
      stem.position.set(0.1, 0.25, -0.01);
      stem.rotation.z = -0.22;
      // Golden star brooch pinned on beret front
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.048), goldMat());
      star.scale.set(1, 1, 0.45);
      star.position.set(0.19, 0.09, 0.32);
      hatSlot.add(beret, rim, stem, star);
    } else if (equipped.hatId === 'p_hat_crown') {
      const vineMat = fabricMat('#84A374', 0.8);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.325, 0.036, 10, 24), vineMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.03;
      hatSlot.add(ring);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const fl = buildSakuraOrnament(
          i % 2 === 0 ? '#F6B0C2' : '#FFF4E8',
          '#FCE49C',
          0.95
        );
        fl.position.set(Math.cos(a) * 0.34, 0.06, Math.sin(a) * 0.34);
        fl.rotation.y = -a + Math.PI / 2;
        fl.rotation.x = -0.28;
        const leaf = buildLeafSmall(0.13, 0.055, vineMat);
        leaf.position.set(Math.cos(a + 0.3) * 0.33, 0.04, Math.sin(a + 0.3) * 0.33);
        leaf.rotation.y = -(a + 0.3) + Math.PI / 2;
        leaf.rotation.z = 0.4;
        hatSlot.add(fl, leaf);
      }
    }
    enableShadows(hatSlot);

    // 3. ACCESSORY
    clearGroup(accessorySlot);
    if (equipped.accessoryId === 'p_acc_scarf') {
      const scarfMat = fabricMat('#F1CA74', 0.86);
      const stripeMat = fabricMat('#C6744C', 0.8);
      const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.068, 12, 22), scarfMat);
      wrap.rotation.x = Math.PI / 2;
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.3, 0.044), scarfMat);
      tail.position.set(0.135, -0.155, 0.185);
      tail.rotation.z = 0.14;
      tail.rotation.x = -0.12;
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.048, 0.05), stripeMat);
      stripe.position.set(0.15, -0.245, 0.195);
      stripe.rotation.z = 0.14;
      // Cute scarf fringe tassels
      for (let t = -2; t <= 2; t++) {
        const fr = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.055, 6), scarfMat);
        fr.position.set(0.155 + t * 0.022, -0.32, 0.205);
        accessorySlot.add(fr);
      }
      accessorySlot.add(wrap, tail, stripe);
    } else if (equipped.accessoryId === 'p_acc_ribbon') {
      const capeMat = fabricMat('#F4ACB9', 0.74, true);
      const cape = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.42, 0.31, 22, 1, true, Math.PI * 0.18, Math.PI * 1.64),
        capeMat
      );
      cape.rotation.y = Math.PI;
      cape.position.y = -0.13;
      const laceTrim = new THREE.Mesh(
        new THREE.TorusGeometry(0.415, 0.02, 8, 24, Math.PI * 1.64),
        fabricMat('#FFF8F0', 0.82)
      );
      laceTrim.rotation.x = Math.PI / 2;
      laceTrim.rotation.z = Math.PI * 0.68;
      laceTrim.position.y = -0.28;
      const claspBow = buildSatinBow('#FFF6EE', 0.96, true);
      claspBow.position.set(0, -0.015, 0.21);
      const claspGem = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), goldMat());
      claspGem.position.set(0, -0.015, 0.232);
      accessorySlot.add(cape, laceTrim, claspBow, claspGem);
    }
    enableShadows(accessorySlot);
  };

  enableShadows(root);

  return {
    root,
    bodyPivot,
    headPivot,
    hairBackPivot,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    outfitSlot,
    hatSlot,
    accessorySlot,
    applyCosmetics,
  };
}
