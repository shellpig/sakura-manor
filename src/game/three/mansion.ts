import * as THREE from 'three';
import { buildSakuraBlossom } from './furniture';
import type { ProceduralTextures } from './textures';

export interface MansionResult {
  group: THREE.Group;
  doorHitbox: THREE.Mesh;
}

/**
 * Builds a flagship, collector-grade 2-story European pastel chateau / grand manor mansion:
 * - Sky-reflecting multi-pane glass windows in daytime that transition smoothly to warm candlelit gold at sunset/night
 * - Scalloped rose-slate French pitched & mansard roofs with dentil eaves, dormer gables & wrought-iron cresting
 * - Multi-room ground floor (Left Glass Conservatory Tea Room, Left Parlor Wing, Central Grand Portico, Right Dining Wing, Right Curved-Cupola Turret)
 * - Turned classical columns & balusters (LatheGeometry), carved pediments, climbing sakura rose vines & topiary urns
 */
export function buildEuropeanMansion(
  textures: ProceduralTextures,
  nightGlowMaterials: THREE.MeshStandardMaterial[],
  dayNightWindows: THREE.MeshStandardMaterial[],
  outdoorNightLights: THREE.PointLight[]
): MansionResult {
  const mansion = new THREE.Group();

  // --- Refined Storybook Chateau Material Palette ---
  const wallMat = new THREE.MeshStandardMaterial({
    map: textures.limestoneMap,
    color: '#FAF0E6',
    roughness: 0.82,
  });
  const wingWallMat = new THREE.MeshStandardMaterial({
    map: textures.limestoneMap,
    color: '#F6E8DC',
    roughness: 0.84,
  });
  const stonePlinthMat = new THREE.MeshStandardMaterial({
    color: '#DFD2C4',
    roughness: 0.86,
  });
  const quoinMat = new THREE.MeshStandardMaterial({
    color: '#EAE0D5',
    roughness: 0.8,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: '#FFF9F4',
    roughness: 0.62,
  });
  const warmBlushPanelMat = new THREE.MeshStandardMaterial({
    color: '#F3D8DE',
    roughness: 0.78,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    map: textures.roofTileMap,
    color: '#FFFFFF',
    roughness: 0.64,
    metalness: 0.04,
  });
  const roofRidgeMat = new THREE.MeshStandardMaterial({
    color: '#9F4E65',
    roughness: 0.56,
    metalness: 0.14,
  });
  const shutterMat = new THREE.MeshStandardMaterial({
    color: '#7E9D7B',
    roughness: 0.76,
  });
  const shutterDeepMat = new THREE.MeshStandardMaterial({
    color: '#678464',
    roughness: 0.8,
  });
  const woodDoorMat = new THREE.MeshStandardMaterial({
    color: '#7C5037',
    roughness: 0.58,
  });
  const woodCarveMat = new THREE.MeshStandardMaterial({
    color: '#956547',
    roughness: 0.64,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: '#4B3E3F',
    roughness: 0.42,
    metalness: 0.58,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#EDC476',
    roughness: 0.24,
    metalness: 0.78,
  });
  const brickMat = new THREE.MeshStandardMaterial({
    color: '#D29283',
    roughness: 0.82,
  });
  const foliageMat = new THREE.MeshStandardMaterial({
    color: '#789A6A',
    roughness: 0.8,
  });
  const foliageLightMat = new THREE.MeshStandardMaterial({
    color: '#92B280',
    roughness: 0.8,
  });
  const curtainMat = new THREE.MeshStandardMaterial({
    color: '#F7D4DD',
    roughness: 0.86,
  });
  const interiorDarkMat = new THREE.MeshStandardMaterial({
    color: '#3A4656',
    roughness: 0.9,
  });

  // Dynamic Day/Night Window Glass:
  // Daytime -> crisp reflective cerulean-slate glass (#6893B5, metalness 0.42, roughness 0.1)
  // Sunset/Night -> EstateEngine smoothly transitions to warm glowing candlelit gold!
  const windowGlassMat = new THREE.MeshStandardMaterial({
    color: '#6893B5',
    emissive: '#FFB34D',
    emissiveIntensity: 0.0,
    roughness: 0.1,
    metalness: 0.42,
  });
  dayNightWindows.push(windowGlassMat);

  // Conservatory semi-transparent tinted sky glass (lets indoor greenery shine through!)
  const conservatoryGlassMat = new THREE.MeshStandardMaterial({
    color: '#A7D3E8',
    emissive: '#FFBE66',
    emissiveIntensity: 0.0,
    roughness: 0.08,
    metalness: 0.3,
    transparent: true,
    opacity: 0.64,
  });
  dayNightWindows.push(conservatoryGlassMat);

  // Carriage lanterns & estate clock dial (warm ivory in day, golden glow at dusk/night)
  const lampGlassMat = new THREE.MeshStandardMaterial({
    color: '#FFF4DA',
    emissive: '#FFBC54',
    emissiveIntensity: 0.25,
    roughness: 0.18,
  });
  nightGlowMaterials.push(lampGlassMat);

  // Shared turned LatheGeometry profiles for commercial-grade classical woodwork & stonework
  const columnShaftGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.16, 0.0),
      new THREE.Vector2(0.16, 0.14),
      new THREE.Vector2(0.135, 0.22),
      new THREE.Vector2(0.125, 0.34),
      new THREE.Vector2(0.118, 1.3),
      new THREE.Vector2(0.105, 2.38),
      new THREE.Vector2(0.145, 2.48),
      new THREE.Vector2(0.165, 2.62),
      new THREE.Vector2(0.0, 2.62),
    ],
    14
  );

  const balusterGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.055, 0.0),
      new THREE.Vector2(0.055, 0.08),
      new THREE.Vector2(0.032, 0.16),
      new THREE.Vector2(0.058, 0.32),
      new THREE.Vector2(0.048, 0.46),
      new THREE.Vector2(0.032, 0.56),
      new THREE.Vector2(0.052, 0.62),
      new THREE.Vector2(0.0, 0.62),
    ],
    10
  );

  const urnGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.14, 0.0),
      new THREE.Vector2(0.13, 0.08),
      new THREE.Vector2(0.07, 0.18),
      new THREE.Vector2(0.17, 0.34),
      new THREE.Vector2(0.19, 0.46),
      new THREE.Vector2(0.16, 0.5),
      new THREE.Vector2(0.12, 0.46),
    ],
    14
  );

  // Helper: Recessed European Arched Multi-Pane Window with Real Depth, Sky-Blue Glass,
  // Interior Drapes, Louvered Shutters, Pediment Cap & Blooming Sakura Flower Box
  const buildEuropeanWindow = (
    width: number,
    height: number,
    opts: {
      shutters?: boolean;
      flowerBox?: boolean;
      pediment?: boolean;
      julietRail?: boolean;
    } = {}
  ): THREE.Group => {
    const wg = new THREE.Group();
    const rectH = height * 0.72;
    const archR = width * 0.5;

    // 1. Recessed dark interior backing (creates crisp shadow reveal!)
    const backing = new THREE.Mesh(
      new THREE.BoxGeometry(width - 0.02, rectH, 0.06),
      interiorDarkMat
    );
    backing.position.set(0, rectH * 0.5, -0.02);
    wg.add(backing);

    // 2. Sculpted outer limestone architrave molding (surrounds recess)
    for (const side of [-1, 1]) {
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.11, rectH + 0.06, 0.16), trimMat);
      jamb.position.set(side * (width * 0.5 + 0.045), rectH * 0.5, 0.04);
      wg.add(jamb);
    }
    const archTrim = new THREE.Mesh(
      new THREE.TorusGeometry(archR + 0.045, 0.058, 8, 18, Math.PI),
      trimMat
    );
    archTrim.position.set(0, rectH, 0.05);
    wg.add(archTrim);

    // Carved trapezoidal keystone at arch crown
    const keystone = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.2, 0.18), trimMat);
    keystone.position.set(0, rectH + archR + 0.06, 0.06);
    wg.add(keystone);

    // 3. Reflective sky-blue / evening-amber glass pane
    const paneRect = new THREE.Mesh(
      new THREE.BoxGeometry(width - 0.04, rectH, 0.04),
      windowGlassMat
    );
    paneRect.position.set(0, rectH * 0.5, 0.02);
    const paneArch = new THREE.Mesh(
      new THREE.CylinderGeometry(archR - 0.02, archR - 0.02, 0.04, 16, 1, false, 0, Math.PI),
      windowGlassMat
    );
    paneArch.rotation.z = Math.PI / 2;
    paneArch.rotation.y = Math.PI / 2;
    paneArch.position.set(0, rectH, 0.02);
    wg.add(paneRect, paneArch);

    // Subtle soft blush curtain swags tucked inside upper corners
    for (const side of [-1, 1]) {
      const drape = new THREE.Mesh(new THREE.BoxGeometry(width * 0.17, rectH * 0.74, 0.05), curtainMat);
      drape.position.set(side * (width * 0.34), rectH * 0.58, 0.028);
      drape.rotation.z = side * 0.08;
      wg.add(drape);
    }

    // 4. Crisp Georgian white lattice mullions (2×3 panes + radial fan bars in arch)
    const vCenter = new THREE.Mesh(new THREE.BoxGeometry(0.036, rectH + archR - 0.04, 0.06), trimMat);
    vCenter.position.set(0, (rectH + archR) * 0.5, 0.05);
    const hTransom = new THREE.Mesh(new THREE.BoxGeometry(width - 0.02, 0.046, 0.065), trimMat);
    hTransom.position.set(0, rectH, 0.052);
    const hMid1 = new THREE.Mesh(new THREE.BoxGeometry(width - 0.02, 0.032, 0.058), trimMat);
    hMid1.position.set(0, rectH * 0.35, 0.05);
    const hMid2 = hMid1.clone();
    hMid2.position.y = rectH * 0.68;
    wg.add(vCenter, hTransom, hMid1, hMid2);

    // Diagonal sun-ray bars inside the semicircular arch
    for (const ang of [-Math.PI / 4, Math.PI / 4]) {
      const ray = new THREE.Mesh(new THREE.BoxGeometry(0.026, archR - 0.04, 0.055), trimMat);
      ray.position.set(Math.sin(ang) * archR * 0.48, rectH + Math.cos(ang) * archR * 0.48, 0.05);
      ray.rotation.z = -ang;
      wg.add(ray);
    }

    // 5. Moulded limestone window sill with twin carved corbel brackets
    const sill = new THREE.Mesh(new THREE.BoxGeometry(width + 0.28, 0.09, 0.24), trimMat);
    sill.position.set(0, -0.04, 0.07);
    wg.add(sill);
    for (const side of [-1, 1]) {
      const corbel = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.16), quoinMat);
      corbel.position.set(side * (width * 0.36), -0.14, 0.06);
      wg.add(corbel);
    }

    // 6. Optional louvered pastel-sage European wooden shutters
    if (opts.shutters) {
      for (const side of [-1, 1]) {
        const sx = side * (width * 0.5 + 0.23);
        const shutFrame = new THREE.Mesh(new THREE.BoxGeometry(0.26, rectH + 0.08, 0.06), shutterMat);
        shutFrame.position.set(sx, rectH * 0.5, 0.06);
        wg.add(shutFrame);
        // Slatted louver bars for crisp surface detail
        for (let l = 0; l < 5; l++) {
          const slat = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.075), shutterDeepMat);
          slat.position.set(sx, 0.16 + l * (rectH * 0.18), 0.062);
          wg.add(slat);
        }
      }
    }

    // 7. Optional classical triangular window pediment hood
    if (opts.pediment) {
      const pShape = new THREE.Shape();
      const pw = width * 0.64;
      pShape.moveTo(-pw, 0);
      pShape.lineTo(0, 0.26);
      pShape.lineTo(pw, 0);
      pShape.closePath();
      const pGeo = new THREE.ExtrudeGeometry(pShape, {
        depth: 0.16,
        bevelEnabled: true,
        bevelThickness: 0.02,
        bevelSize: 0.02,
        bevelSegments: 1,
      });
      const ped = new THREE.Mesh(pGeo, trimMat);
      ped.position.set(0, rectH + archR + 0.14, 0.0);
      wg.add(ped);
    }

    // 8. Optional wrought-iron Juliet balcony grille (classic Parisian/European 2F touch!)
    if (opts.julietRail) {
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(width + 0.12, 0.036, 0.04), ironMat);
      topBar.position.set(0, 0.4, 0.14);
      const botBar = topBar.clone();
      botBar.position.y = 0.06;
      wg.add(topBar, botBar);
      for (let b = -3; b <= 3; b++) {
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.34, 6), ironMat);
        rod.position.set(b * (width * 0.14), 0.23, 0.14);
        wg.add(rod);
      }
      const scrollRing = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.016, 6, 12), goldMat);
      scrollRing.position.set(0, 0.23, 0.145);
      wg.add(scrollRing);
    }

    // 9. Optional overflowing sakura & sage window flower box
    if (opts.flowerBox) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(width + 0.16, 0.22, 0.28), woodCarveMat);
      box.position.set(0, -0.17, 0.15);
      const boxLip = new THREE.Mesh(new THREE.BoxGeometry(width + 0.22, 0.05, 0.32), woodDoorMat);
      boxLip.position.set(0, -0.06, 0.15);
      wg.add(box, boxLip);
      for (let i = -2; i <= 2; i++) {
        const bx = i * (width * 0.21);
        const leaf = new THREE.Mesh(
          new THREE.SphereGeometry(0.11, 8, 6),
          i % 2 === 0 ? foliageMat : foliageLightMat
        );
        leaf.scale.set(1.2, 0.72, 1.0);
        leaf.position.set(bx, 0.01, 0.17 + (Math.abs(i) % 2) * 0.03);
        wg.add(leaf);
        const bl = buildSakuraBlossom(
          i % 2 === 0 ? '#F5A5BA' : '#FFF1DC',
          '#F2CD72',
          0.95
        );
        bl.position.set(bx, 0.09 + (Math.abs(i) % 2) * 0.02, 0.22);
        bl.rotation.x = 0.55;
        wg.add(bl);
      }
    }

    return wg;
  };

  // Helper: Pitched European Beveled Gable Roof (clean geometry, never stretched cylinders!)
  const buildPitchedRoof = (
    width: number,
    height: number,
    depth: number,
    mat: THREE.Material
  ): THREE.Group => {
    const rg = new THREE.Group();
    // Main hipped/trapezoidal French slate body using ExtrudeGeometry along X
    const halfD = depth * 0.5;
    const ridgeHalfD = depth * 0.16;
    const profile = new THREE.Shape();
    profile.moveTo(-halfD, 0);
    profile.lineTo(-ridgeHalfD, height);
    profile.lineTo(ridgeHalfD, height);
    profile.lineTo(halfD, 0);
    profile.closePath();

    const geo = new THREE.ExtrudeGeometry(profile, {
      depth: width,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.08,
      bevelSegments: 2,
    });
    // Orient profile so extrusion runs along X and slope faces +Z/-Z
    geo.rotateY(Math.PI / 2);
    geo.translate(-width * 0.5, 0, 0);

    // Fix UVs so scalloped roof shingles tile cleanly & evenly across slopes
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, pos.getX(i) * 0.32, pos.getY(i) * 0.45 + pos.getZ(i) * 0.15);
    }
    uv.needsUpdate = true;

    const mainMesh = new THREE.Mesh(geo, mat);
    rg.add(mainMesh);

    // Crisp slate ridge cap & rose-gold decorative ironwork cresting
    const ridgeCap = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.16, 0.14, ridgeHalfD * 2 + 0.18),
      roofRidgeMat
    );
    ridgeCap.position.y = height + 0.05;
    rg.add(ridgeCap);

    // Standing-seam copper-rose ribs across the front slope for rich architectural detail
    const ribCount = Math.max(3, Math.floor(width / 1.3));
    const slopeLen = Math.hypot(halfD - ridgeHalfD, height);
    const slopeAng = Math.atan2(halfD - ridgeHalfD, height);
    for (let i = 0; i <= ribCount; i++) {
      const rx = -width * 0.48 + (i / ribCount) * (width * 0.96);
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.055, slopeLen, 0.05), roofRidgeMat);
      rib.position.set(rx, height * 0.5, (halfD + ridgeHalfD) * 0.5 + 0.02);
      rib.rotation.x = -slopeAng;
      rg.add(rib);
    }

    return rg;
  };

  // Helper: Sculpted French Topiary Urn
  const buildTopiaryUrn = (): THREE.Group => {
    const tg = new THREE.Group();
    const ped = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.46), stonePlinthMat);
    ped.position.y = 0.12;
    const urn = new THREE.Mesh(urnGeo, trimMat);
    urn.position.y = 0.24;
    const lowerBall = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), foliageMat);
    lowerBall.position.y = 0.92;
    const upperBall = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), foliageLightMat);
    upperBall.position.y = 1.28;
    const topBlossom = buildSakuraBlossom('#F5A8BC', '#F4D47A', 1.1);
    topBlossom.position.y = 1.48;
    tg.add(ped, urn, lowerBall, upperBall, topBlossom);
    return tg;
  };

  // =========================================================================
  // 1. RUSTICATED LIMESTONE FOUNDATION PLINTH & GARDEN TERRACE
  // =========================================================================
  const wingPlinth = new THREE.Mesh(new THREE.BoxGeometry(13.8, 0.44, 4.75), stonePlinthMat);
  wingPlinth.position.set(0, 0.22, 0);
  const centerPlinth = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.48, 5.5), stonePlinthMat);
  centerPlinth.position.set(0, 0.24, 0.26);
  // Crisp stone water-table bevel cap atop plinth
  const plinthCap = new THREE.Mesh(new THREE.BoxGeometry(14.0, 0.08, 4.92), trimMat);
  plinthCap.position.set(0, 0.45, 0);
  mansion.add(wingPlinth, centerPlinth, plinthCap);

  // =========================================================================
  // 2. GROUND FLOOR (1F) — Multi-Room Symmetrical Wings + Central Grand Pavilion
  // =========================================================================
  // Main left & right wing masses (each wing visibly divided into 3 distinct room bays)
  const wings1F = new THREE.Mesh(new THREE.BoxGeometry(13.4, 2.75, 4.35), wingWallMat);
  wings1F.position.set(0, 1.82, 0);
  mansion.add(wings1F);

  // Gently projecting end-room pavilions (creates stepped European palace facade rhythm!)
  for (const side of [-1, 1]) {
    const endRoom = new THREE.Mesh(new THREE.BoxGeometry(2.15, 2.78, 4.62), wallMat);
    endRoom.position.set(side * 5.75, 1.84, 0.14);
    mansion.add(endRoom);
  }

  // Projecting Central Grand Foyer Pavilion
  const center1F = new THREE.Mesh(new THREE.BoxGeometry(4.5, 2.9, 4.9), wallMat);
  center1F.position.set(0, 1.9, 0.24);
  mansion.add(center1F);

  // Subtle pastel-blush architectural wainscoting panels beneath each room bay
  for (const wx of [-5.75, -4.18, -2.92, 2.92, 4.18, 5.75]) {
    const panelZ = Math.abs(wx) > 5.0 ? 2.46 : 2.19;
    const panel = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.56, 0.05), warmBlushPanelMat);
    panel.position.set(wx, 0.78, panelZ);
    mansion.add(panel);
  }

  // Classical pilasters & limestone corner quoins clearly delineating every ground-floor room
  const pilasterSpecs: [number, number][] = [
    [-6.78, 2.46],
    [-4.72, 2.46],
    [-3.55, 2.2],
    [-2.26, 2.68],
    [2.26, 2.68],
    [3.55, 2.2],
    [4.72, 2.46],
    [6.78, 2.46],
  ];
  for (const [px, pz] of pilasterSpecs) {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.72, 0.14), trimMat);
    pil.position.set(px, 1.82, pz);
    const pCap = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.2), trimMat);
    pCap.position.set(px, 3.12, pz);
    mansion.add(pil, pCap);
    // Alternating corner quoins on outer pavilion corners
    if (Math.abs(px) > 6.5 || Math.abs(px) < 2.3) {
      for (let q = 0; q < 5; q++) {
        const quoin = new THREE.Mesh(
          new THREE.BoxGeometry(q % 2 === 0 ? 0.34 : 0.24, 0.32, 0.2),
          quoinMat
        );
        quoin.position.set(px, 0.74 + q * 0.52, pz - 0.02);
        mansion.add(quoin);
      }
    }
  }

  // 6 Distinct Ground-Floor Room Windows (3 Left Rooms + 3 Right Rooms — all recessed sky-blue glass!)
  const room1FWindows: [number, number][] = [
    [-5.75, 2.46],
    [-4.14, 2.19],
    [-2.94, 2.19],
    [2.94, 2.19],
    [4.14, 2.19],
    [5.75, 2.46],
  ];
  for (const [wx, wz] of room1FWindows) {
    const win = buildEuropeanWindow(0.84, 1.54, {
      shutters: Math.abs(wx) > 5.0 || Math.abs(wx) < 3.2,
      flowerBox: true,
    });
    win.position.set(wx, 1.06, wz);
    mansion.add(win);
  }

  // Side room windows on West & East wing flanks
  for (const side of [-1, 1]) {
    const sWin1 = buildEuropeanWindow(0.76, 1.44, { flowerBox: true });
    sWin1.rotation.y = side * (Math.PI / 2);
    sWin1.position.set(side * 6.84, 1.06, 0.85);
    const sWin2 = buildEuropeanWindow(0.76, 1.44, { shutters: false });
    sWin2.rotation.y = side * (Math.PI / 2);
    sWin2.position.set(side * 6.84, 1.06, -0.88);
    mansion.add(sWin1, sWin2);
  }

  // =========================================================================
  // 3. LEFT WING: WROUGHT-IRON & GLASS VICTORIAN CONSERVATORY / TEA ROOM
  // =========================================================================
  const consX = -7.35;
  const consZ = 0.25;
  const consBase = new THREE.Mesh(
    new THREE.CylinderGeometry(1.18, 1.26, 0.72, 8),
    stonePlinthMat
  );
  consBase.position.set(consX, 0.36, consZ);
  const consBaseTrim = new THREE.Mesh(
    new THREE.CylinderGeometry(1.24, 1.24, 0.1, 8),
    trimMat
  );
  consBaseTrim.position.set(consX, 0.75, consZ);
  // Translucent sky-glass conservatory walls
  const consGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 1.1, 1.98, 8),
    conservatoryGlassMat
  );
  consGlass.position.set(consX, 1.78, consZ);
  // Lush miniature indoor sakura tree & potted ferns visible inside the glass conservatory!
  const insidePot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.2, 0.36, 10), brickMat);
  insidePot.position.set(consX - 0.1, 0.96, consZ + 0.1);
  const insideTree = new THREE.Mesh(new THREE.SphereGeometry(0.54, 10, 8), foliageMat);
  insideTree.position.set(consX - 0.1, 1.56, consZ + 0.1);
  const insideBl = buildSakuraBlossom('#F7B0C2', '#FFF0CF', 1.45);
  insideBl.position.set(consX - 0.25, 1.95, consZ + 0.35);
  // Cream wrought-iron conservatory vertical mullions & arched dome ribs
  const consDome = new THREE.Mesh(
    new THREE.SphereGeometry(1.12, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
    conservatoryGlassMat
  );
  consDome.scale.set(1, 0.85, 1);
  consDome.position.set(consX, 2.76, consZ);
  const consEave = new THREE.Mesh(new THREE.TorusGeometry(1.14, 0.065, 8, 16), trimMat);
  consEave.rotation.x = Math.PI / 2;
  consEave.position.set(consX, 2.78, consZ);
  const consFinial = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42, 8), goldMat);
  consFinial.position.set(consX, 3.88, consZ);
  mansion.add(
    consBase,
    consBaseTrim,
    consGlass,
    insidePot,
    insideTree,
    insideBl,
    consDome,
    consEave,
    consFinial
  );
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const ribPost = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 2.04, 6), trimMat);
    ribPost.position.set(consX + Math.cos(a) * 1.11, 1.78, consZ + Math.sin(a) * 1.11);
    const domeRib = new THREE.Mesh(
      new THREE.TorusGeometry(1.13, 0.025, 6, 12, Math.PI * 0.5),
      trimMat
    );
    domeRib.position.set(consX, 2.76, consZ);
    domeRib.rotation.y = a;
    mansion.add(ribPost, domeRib);
  }

  // =========================================================================
  // 4. GRAND EUROPEAN COLUMNED PORTICO, MARBLE STEPS & ARCHED DOUBLE DOORS
  // =========================================================================
  // Sweeping stepped marble entrance staircase
  for (let s = 0; s < 4; s++) {
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(3.0 + s * 0.44, 0.12, 0.36),
      trimMat
    );
    step.position.set(0, 0.42 - s * 0.11, 2.95 + s * 0.28);
    mansion.add(step);
  }

  // Pair of sculpted French Topiary Urns flanking the grand marble steps
  for (const side of [-1, 1]) {
    const topiary = buildTopiaryUrn();
    topiary.position.set(side * 2.18, 0, 3.65);
    mansion.add(topiary);
  }

  // Portico stone landing
  const porticoDeck = new THREE.Mesh(new THREE.BoxGeometry(3.65, 0.46, 1.38), stonePlinthMat);
  porticoDeck.position.set(0, 0.23, 2.66);
  const porticoTrim = new THREE.Mesh(new THREE.BoxGeometry(3.78, 0.09, 1.48), trimMat);
  porticoTrim.position.set(0, 0.48, 2.66);
  mansion.add(porticoDeck, porticoTrim);

  // Recessed Grand Arched Double Mahogany & Glass French Entry Doors
  const doorBack = new THREE.Mesh(new THREE.BoxGeometry(1.92, 2.48, 0.14), interiorDarkMat);
  doorBack.position.set(0, 1.66, 2.66);
  const doorArchRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.98, 0.09, 8, 20, Math.PI),
    trimMat
  );
  doorArchRing.position.set(0, 2.24, 2.74);
  for (const side of [-1, 1]) {
    const dJamb = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.84, 0.22), trimMat);
    dJamb.position.set(side * 0.98, 1.38, 2.72);
    mansion.add(dJamb);
  }
  const doorKey = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.24), trimMat);
  doorKey.position.set(0, 3.24, 2.76);
  mansion.add(doorBack, doorArchRing, doorKey);

  // Fanlight transom glass with golden sunburst spokes
  const fanGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.88, 0.88, 0.08, 18, 1, false, 0, Math.PI),
    windowGlassMat
  );
  fanGlass.rotation.z = Math.PI / 2;
  fanGlass.rotation.y = Math.PI / 2;
  fanGlass.position.set(0, 2.24, 2.72);
  mansion.add(fanGlass);
  for (let i = -2; i <= 2; i++) {
    const ang = i * (Math.PI / 6);
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.86, 0.06), goldMat);
    spoke.position.set(Math.sin(ang) * 0.43, 2.24 + Math.cos(ang) * 0.43, 2.76);
    spoke.rotation.z = -ang;
    mansion.add(spoke);
  }

  // Carved double walnut-wood doors with inset sky-glass panels & brass ring knockers
  for (const side of [-1, 1]) {
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.82, 0.14), woodDoorMat);
    leaf.position.set(side * 0.44, 1.36, 2.72);
    const lowerPanel = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.56, 0.17), woodCarveMat);
    lowerPanel.position.set(side * 0.44, 0.88, 2.73);
    const upperGlass = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.82, 0.16), windowGlassMat);
    upperGlass.position.set(side * 0.44, 1.66, 2.73);
    const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.82, 0.19), trimMat);
    mullionV.position.set(side * 0.44, 1.66, 2.74);
    const mullionH = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.03, 0.19), trimMat);
    mullionH.position.set(side * 0.44, 1.66, 2.74);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.018, 6, 12), goldMat);
    handle.position.set(side * 0.12, 1.24, 2.82);
    mansion.add(leaf, lowerPanel, upperGlass, mullionV, mullionH, handle);
  }

  // Four Turned Neoclassical Columns (LatheGeometry) supporting the 2F Stone Balcony
  for (const cx of [-1.55, -1.04, 1.04, 1.55]) {
    const colBase = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.36), trimMat);
    colBase.position.set(cx, 0.58, 3.12);
    const colShaft = new THREE.Mesh(columnShaftGeo, trimMat);
    colShaft.position.set(cx, 0.64, 3.12);
    mansion.add(colBase, colShaft);
  }

  // Ornate Wrought-Iron & Gold Hanging Carriage Lanterns flanking the grand door
  for (const sx of [-1.92, 1.92]) {
    const scrollArm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.32), ironMat);
    scrollArm.position.set(sx, 2.28, 2.82);
    const cageGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.09, 0.28, 6), lampGlassMat);
    cageGlass.position.set(sx, 2.08, 2.94);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.16, 6), ironMat);
    cap.position.set(sx, 2.28, 2.94);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6), goldMat);
    tip.position.set(sx, 2.38, 2.94);
    mansion.add(scrollArm, cageGlass, cap, tip);
  }

  // =========================================================================
  // 5. BELT CORNICE MOLDING + SECOND FLOOR (2F) SUITES & GRAND BALCONY
  // =========================================================================
  // Layered belt-course cornice cleanly dividing 1F and 2F
  const beltLower = new THREE.Mesh(new THREE.BoxGeometry(13.8, 0.14, 4.78), quoinMat);
  beltLower.position.set(0, 3.22, 0.06);
  const beltUpper = new THREE.Mesh(new THREE.BoxGeometry(14.08, 0.16, 4.96), trimMat);
  beltUpper.position.set(0, 3.34, 0.06);
  const porticoCornice = new THREE.Mesh(new THREE.BoxGeometry(4.85, 0.24, 6.1), trimMat);
  porticoCornice.position.set(0, 3.32, 0.72);
  mansion.add(beltLower, beltUpper, porticoCornice);

  // 2F Wing Masses + Projecting End Pavilions + Central Upper Pavilion
  const wings2F = new THREE.Mesh(new THREE.BoxGeometry(13.1, 2.48, 4.05), wallMat);
  wings2F.position.set(0, 4.62, -0.04);
  const center2F = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.75, 4.58), wallMat);
  center2F.position.set(0, 4.76, 0.16);
  mansion.add(wings2F, center2F);
  for (const side of [-1, 1]) {
    const end2F = new THREE.Mesh(new THREE.BoxGeometry(2.12, 2.52, 4.35), wallMat);
    end2F.position.set(side * 5.75, 4.64, 0.08);
    mansion.add(end2F);
  }

  // Upper Roof Eaves Cornice + Crisp Dentil Blocks beneath eaves!
  const eavesWing = new THREE.Mesh(new THREE.BoxGeometry(13.75, 0.22, 4.65), trimMat);
  eavesWing.position.set(0, 5.92, 0.02);
  const eavesCenter = new THREE.Mesh(new THREE.BoxGeometry(4.92, 0.24, 5.05), trimMat);
  eavesCenter.position.set(0, 6.18, 0.18);
  mansion.add(eavesWing, eavesCenter);
  for (let d = -12; d <= 12; d++) {
    if (Math.abs(d) <= 4) continue;
    const dentil = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.14), quoinMat);
    dentil.position.set(d * 0.52, 5.77, 2.24);
    mansion.add(dentil);
  }

  // 2F Grand Stone Balustrade Balcony over the Portico (with turned Lathe balusters!)
  const balFrontRail = new THREE.Mesh(new THREE.BoxGeometry(3.68, 0.1, 0.16), trimMat);
  balFrontRail.position.set(0, 4.08, 3.55);
  mansion.add(balFrontRail);
  for (let b = -6; b <= 6; b++) {
    const bal = new THREE.Mesh(balusterGeo, trimMat);
    bal.position.set(b * 0.27, 3.44, 3.55);
    mansion.add(bal);
  }
  for (const side of [-1, 1]) {
    const sideRail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 1.12), trimMat);
    sideRail.position.set(side * 1.78, 4.08, 3.02);
    const cornerPier = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.72, 0.28), trimMat);
    cornerPier.position.set(side * 1.78, 3.78, 3.55);
    const balUrn = new THREE.Mesh(urnGeo, trimMat);
    balUrn.scale.setScalar(0.75);
    balUrn.position.set(side * 1.78, 4.14, 3.55);
    const urnBush = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), foliageLightMat);
    urnBush.position.set(side * 1.78, 4.56, 3.55);
    const urnBl = buildSakuraBlossom('#F5A6BA', '#F5D67D', 1.15);
    urnBl.position.set(side * 1.78, 4.72, 3.55);
    mansion.add(sideRail, cornerPier, balUrn, urnBush, urnBl);
  }

  // 2F Central Grand Balcony French Double-Door Window + Paired Flanking Pilasters
  const center2FWin = buildEuropeanWindow(1.56, 2.02, { pediment: true });
  center2FWin.position.set(0, 3.56, 2.46);
  mansion.add(center2FWin);
  for (const side of [-1, 1]) {
    const pil2F = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.68, 0.18), trimMat);
    pil2F.position.set(side * 1.98, 4.76, 2.45);
    mansion.add(pil2F);
  }

  // 6 Second-Floor Suite Windows (with classical pediments & Juliet wrought-iron grilles!)
  const room2FWindows: [number, number][] = [
    [-5.75, 2.26],
    [-4.14, 2.0],
    [-2.94, 2.0],
    [2.94, 2.0],
    [4.14, 2.0],
    [5.75, 2.26],
  ];
  for (const [wx, wz] of room2FWindows) {
    const upWin = buildEuropeanWindow(0.8, 1.44, {
      shutters: Math.abs(wx) > 5.0,
      pediment: Math.abs(wx) > 5.0,
      julietRail: true,
    });
    upWin.position.set(wx, 3.84, wz);
    mansion.add(upWin);
  }

  // 2F Side suite windows
  for (const side of [-1, 1]) {
    const side2F = buildEuropeanWindow(0.76, 1.36, { julietRail: true });
    side2F.rotation.y = side * (Math.PI / 2);
    side2F.position.set(side * 6.82, 3.84, 0.1);
    mansion.add(side2F);
  }

  // =========================================================================
  // 6. SCALLOPED FRENCH MANSARD ROOFS, GABLES, DORMERS, CLOCK & OGEE TURRET
  // =========================================================================
  // Main Left & Right Wing Scalloped Slate Mansard Roof
  const wingRoof = buildPitchedRoof(13.8, 1.92, 4.85, roofMat);
  wingRoof.position.set(0, 6.02, 0.02);
  mansion.add(wingRoof);

  // Projecting Left & Right Pavilion Gable Dormer Fronts (breaks roofline into a royal chateau!)
  for (const side of [-1, 1]) {
    const gx = side * 5.75;
    const gShape = new THREE.Shape();
    gShape.moveTo(-1.18, 0);
    gShape.lineTo(0, 1.15);
    gShape.lineTo(1.18, 0);
    gShape.closePath();
    const gGeo = new THREE.ExtrudeGeometry(gShape, {
      depth: 0.95,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 2,
    });
    const gableWall = new THREE.Mesh(gGeo, wallMat);
    gableWall.position.set(gx, 6.02, 1.48);
    // Pitched roof eaves cap over the end-pavilion gable
    const capLen = 1.65;
    for (const rSide of [-1, 1]) {
      const barge = new THREE.Mesh(new THREE.BoxGeometry(capLen, 0.12, 1.18), roofRidgeMat);
      barge.position.set(gx + rSide * 0.62, 6.62, 1.98);
      barge.rotation.z = -rSide * 0.78;
      mansion.add(barge);
    }
    // Round oculus attic window inside each end-pavilion gable
    const oculusRim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.055, 8, 18), trimMat);
    oculusRim.position.set(gx, 6.45, 2.48);
    const oculusGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.06, 16), windowGlassMat);
    oculusGlass.rotation.x = Math.PI / 2;
    oculusGlass.position.set(gx, 6.45, 2.45);
    const oculusCross1 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.032, 0.08), trimMat);
    oculusCross1.position.set(gx, 6.45, 2.48);
    const oculusCross2 = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.5, 0.08), trimMat);
    oculusCross2.position.set(gx, 6.45, 2.48);
    const gFinial = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.36, 6), goldMat);
    gFinial.position.set(gx, 7.42, 2.46);
    mansion.add(gableWall, oculusRim, oculusGlass, oculusCross1, oculusCross2, gFinial);
  }

  // Grand Elevated Central Chateau Pavilion Crown Roof
  const centerRoof = buildPitchedRoof(4.95, 2.45, 5.25, roofMat);
  centerRoof.position.set(0, 6.28, 0.18);
  mansion.add(centerRoof);

  // Ornate Wrought-Iron & Rose-Gold Chateau Ridge Cresting atop the Central Crown
  const crestBar = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.05, 0.05), ironMat);
  crestBar.position.set(0, 9.05, 0.18);
  mansion.add(crestBar);
  for (let i = -5; i <= 5; i++) {
    const fx = i * 0.42;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.42, 6), ironMat);
    post.position.set(fx, 8.95, 0.18);
    const tip = new THREE.Mesh(
      new THREE.ConeGeometry(i === 0 ? 0.09 : 0.048, i === 0 ? 0.45 : 0.22, 6),
      goldMat
    );
    tip.position.set(fx, i === 0 ? 9.32 : 9.22, 0.18);
    mansion.add(post, tip);
  }

  // Ornate Central Pediment Dormer with Golden Estate Clock & Real Clock Hands!
  const pedShape = new THREE.Shape();
  pedShape.moveTo(-1.75, 0);
  pedShape.lineTo(0, 1.32);
  pedShape.lineTo(1.75, 0);
  pedShape.closePath();
  const pedGeo = new THREE.ExtrudeGeometry(pedShape, {
    depth: 0.42,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  const pediment = new THREE.Mesh(pedGeo, trimMat);
  pediment.position.set(0, 6.26, 2.34);
  const clockRim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.065, 8, 22), goldMat);
  clockRim.position.set(0, 6.78, 2.82);
  const clockFace = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.08, 22), lampGlassMat);
  clockFace.rotation.x = Math.PI / 2;
  clockFace.position.set(0, 6.78, 2.8);
  // Real clock hands showing 10:10!
  const hourHand = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.22, 0.04), ironMat);
  hourHand.position.set(-0.07, 6.84, 2.86);
  hourHand.rotation.z = 0.85;
  const minHand = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.3, 0.04), ironMat);
  minHand.position.set(0.09, 6.86, 2.865);
  minHand.rotation.z = -0.68;
  const clockCenter = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), goldMat);
  clockCenter.position.set(0, 6.78, 2.88);
  mansion.add(pediment, clockRim, clockFace, hourHand, minHand, clockCenter);

  // Inner Wing Sculpted Attic Dormer Windows (with arched sky-blue panes & stone scroll brackets)
  for (const dx of [-3.54, 3.54]) {
    const dormBody = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.94, 0.92), trimMat);
    dormBody.position.set(dx, 6.62, 1.56);
    const dormWin = buildEuropeanWindow(0.56, 0.72, {});
    dormWin.position.set(dx, 6.3, 2.02);
    const dormRoof = buildPitchedRoof(1.06, 0.56, 1.18, roofMat);
    dormRoof.position.set(dx, 7.06, 1.56);
    mansion.add(dormBody, dormWin, dormRoof);
  }

  // =========================================================================
  // 7. RIGHT CORNER: 2-STORY CHATEAU TURRET WITH CURVED OGEE BELL CUPOLA!
  // =========================================================================
  const turretX = 7.12;
  const turretZ = 1.48;
  const turretPlinth = new THREE.Mesh(
    new THREE.CylinderGeometry(1.18, 1.28, 0.5, 16),
    stonePlinthMat
  );
  turretPlinth.position.set(turretX, 0.25, turretZ);
  const turretShaft = new THREE.Mesh(new THREE.CylinderGeometry(1.08, 1.12, 5.5, 16), wallMat);
  turretShaft.position.set(turretX, 3.24, turretZ);
  const turretBelt = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.085, 8, 20), trimMat);
  turretBelt.rotation.x = Math.PI / 2;
  turretBelt.position.set(turretX, 3.32, turretZ);
  const turretEave = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.11, 8, 20), trimMat);
  turretEave.rotation.x = Math.PI / 2;
  turretEave.position.set(turretX, 5.96, turretZ);

  // Graceful fairy-tale French Chateau Ogee Bell-Curve Cupola Spire (LatheGeometry!)
  const cupolaGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(1.42, 0.0),
      new THREE.Vector2(1.22, 0.45),
      new THREE.Vector2(0.88, 1.15),
      new THREE.Vector2(0.54, 1.85),
      new THREE.Vector2(0.24, 2.55),
      new THREE.Vector2(0.06, 3.1),
      new THREE.Vector2(0.0, 3.22),
    ],
    16
  );
  const turretCupola = new THREE.Mesh(cupolaGeo, roofMat);
  turretCupola.position.set(turretX, 5.98, turretZ);
  const turretOrb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), goldMat);
  turretOrb.position.set(turretX, 9.26, turretZ);
  const turretSpireTip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.42, 8), goldMat);
  turretSpireTip.position.set(turretX, 9.54, turretZ);
  mansion.add(
    turretPlinth,
    turretShaft,
    turretBelt,
    turretEave,
    turretCupola,
    turretOrb,
    turretSpireTip
  );

  // Arched sky-glass turret windows on both Floor 1 and Floor 2
  for (const ty of [1.22, 3.92]) {
    for (const ta of [0.28, 1.18]) {
      const tw = buildEuropeanWindow(0.48, 0.96, { julietRail: ty > 3.0 });
      tw.position.set(turretX + Math.sin(ta) * 1.07, ty, turretZ + Math.cos(ta) * 1.07);
      tw.rotation.y = ta;
      mansion.add(tw);
    }
  }

  // Twin Symmetrical Limestone-Capped Brick Chimneys
  for (const chx of [-4.55, 4.55]) {
    const chim = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.85, 0.76), brickMat);
    chim.position.set(chx, 8.25, -0.85);
    const chimCornice = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.16, 0.96), trimMat);
    chimCornice.position.set(chx, 9.2, -0.85);
    for (const potOff of [-0.19, 0.19]) {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.38, 10), trimMat);
      pot.position.set(chx + potOff, 9.44, -0.85);
      mansion.add(pot);
    }
    mansion.add(chim, chimCornice);
  }

  // =========================================================================
  // 8. CLIMBING SAKURA ROSE VINES & LUSH GARDEN FOUNDATION SHRUBS
  // =========================================================================
  // Delicate climbing sakura vine garlands trailing across portico cornice & columns
  const vineClusters: [number, number, number, number][] = [
    [-1.62, 1.4, 3.22, 1.0],
    [-1.56, 2.35, 3.22, 1.1],
    [-1.35, 3.25, 3.45, 1.15],
    [-0.7, 3.36, 3.62, 1.05],
    [0.7, 3.36, 3.62, 1.05],
    [1.35, 3.25, 3.45, 1.15],
    [1.56, 2.35, 3.22, 1.1],
    [1.62, 1.4, 3.22, 1.0],
    // Cascading beside left glass conservatory & right turret
    [-6.65, 2.9, 2.52, 1.15],
    [-6.25, 3.28, 2.52, 1.0],
    [6.55, 2.85, 2.48, 1.1],
    [6.95, 3.3, 2.58, 1.05],
  ];
  vineClusters.forEach(([vx, vy, vz, sc], idx) => {
    const lf = new THREE.Mesh(
      new THREE.SphereGeometry(0.18 * sc, 8, 6),
      idx % 2 === 0 ? foliageMat : foliageLightMat
    );
    lf.scale.set(1.25, 0.85, 0.75);
    lf.position.set(vx, vy, vz);
    const bl = buildSakuraBlossom(
      idx % 3 === 0 ? '#FFF0DA' : '#F4A0B6',
      '#F4D278',
      1.15 * sc
    );
    bl.position.set(vx + (idx % 2 === 0 ? 0.06 : -0.06), vy + 0.04, vz + 0.14);
    bl.rotation.x = Math.PI / 2.2;
    mansion.add(lf, bl);
  });

  // Soft flowering hydrangea/sakura shrubs hugging the mansion limestone base
  const baseShrubs: [number, number, number][] = [
    [-5.1, 0.34, 2.68],
    [-3.55, 0.32, 2.48],
    [3.55, 0.32, 2.48],
    [5.1, 0.34, 2.68],
    [-7.8, 0.36, 1.35],
    [7.85, 0.36, 2.35],
  ];
  baseShrubs.forEach(([bx, by, bz], idx) => {
    const bush = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 10, 8),
      idx % 2 === 0 ? foliageMat : foliageLightMat
    );
    bush.scale.set(1.3, 0.78, 0.95);
    bush.position.set(bx, by, bz);
    const fl1 = buildSakuraBlossom('#F5A7BC', '#F5D57C', 1.25);
    fl1.position.set(bx - 0.15, by + 0.28, bz + 0.18);
    const fl2 = buildSakuraBlossom('#FFF2DD', '#F5D57C', 1.05);
    fl2.position.set(bx + 0.18, by + 0.24, bz + 0.2);
    mansion.add(bush, fl1, fl2);
  });

  // =========================================================================
  // 9. CLICKABLE PORTAL HITBOX + WARM EVENING FACADE NIGHT LIGHTS
  // =========================================================================
  const doorHitbox = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 3.0, 2.6),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  doorHitbox.position.set(0, 1.5, 3.1);
  doorHitbox.userData = { interactKind: 'portal', targetMap: 'indoor', targetSpawn: { x: 0, z: 6.2 } };
  mansion.add(doorHitbox);

  const porticoLight = new THREE.PointLight('#FFC16D', 0, 19, 1.45);
  porticoLight.position.set(0, 2.75, 3.85);
  const leftWingLight = new THREE.PointLight('#FFB966', 0, 14, 1.5);
  leftWingLight.position.set(-4.8, 2.35, 3.25);
  const rightWingLight = new THREE.PointLight('#FFB966', 0, 14, 1.5);
  rightWingLight.position.set(4.8, 2.35, 3.25);
  mansion.add(porticoLight, leftWingLight, rightWingLight);
  outdoorNightLights.push(porticoLight, leftWingLight, rightWingLight);

  return { group: mansion, doorHitbox };
}
