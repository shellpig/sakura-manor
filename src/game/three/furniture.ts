import * as THREE from 'three';

function matte(color: string | number, roughness = 0.82, metalness = 0.02) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function glossy(color: string | number, roughness = 0.18, metalness = 0.12) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function metal(color = '#E8BE68', roughness = 0.26, metalness = 0.78) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function glassMat(color = '#EAF5FA', opacity = 0.34) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.08,
    metalness: 0.1,
    transparent: true,
    opacity,
  });
}

function glowMat(color = '#FFE6A8', emissive = '#FFBA52', intensity = 0.85) {
  return new THREE.MeshStandardMaterial({
    color,
    emissive,
    emissiveIntensity: intensity,
    roughness: 0.28,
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

export function buildSakuraBlossom(
  color = '#F3A9BA',
  center = '#FFF2D6',
  scale = 1
): THREE.Group {
  const g = new THREE.Group();
  const petalMat = matte(color, 0.65);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.065 * scale, 10, 8), petalMat);
    p.scale.set(1.12, 0.44, 0.88);
    p.position.set(Math.cos(a) * 0.065 * scale, 0, Math.sin(a) * 0.065 * scale);
    g.add(p);
  }
  const c = new THREE.Mesh(
    new THREE.SphereGeometry(0.04 * scale, 8, 8),
    matte(center, 0.55)
  );
  c.position.y = 0.016 * scale;
  g.add(c);
  return g;
}

function addPorcelainTeaSet(
  parent: THREE.Group,
  y: number,
  pinkMat: THREE.Material,
  creamMat: THREE.Material,
  gold: THREE.Material
) {
  // Lace doily under tea set
  const doily = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.012, 20), creamMat);
  doily.position.y = y + 0.006;
  parent.add(doily);

  // Teapot with belly, lid knob, curved spout & handle
  const potGroup = new THREE.Group();
  const potBody = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 12), pinkMat);
  potBody.scale.set(1.05, 0.88, 1.05);
  potBody.position.y = 0.11;
  const potBand = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.012, 6, 16), gold);
  potBand.rotation.x = Math.PI / 2;
  potBand.position.y = 0.12;
  const potLid = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.03, 12), creamMat);
  potLid.position.y = 0.2;
  const potKnob = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), gold);
  potKnob.position.y = 0.23;
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.032, 0.12, 8), pinkMat);
  spout.position.set(0.11, 0.13, 0);
  spout.rotation.z = -0.78;
  const handle = new THREE.Mesh(
    new THREE.TorusGeometry(0.065, 0.014, 6, 12, Math.PI * 1.25),
    gold
  );
  handle.position.set(-0.1, 0.12, 0);
  handle.rotation.z = Math.PI * 0.4;
  potGroup.add(potBody, potBand, potLid, potKnob, spout, handle);
  potGroup.position.set(-0.16, y, -0.05);
  parent.add(potGroup);

  // Two porcelain teacups on saucers
  for (const [cx, cz] of [
    [0.18, 0.1],
    [0.05, 0.22],
  ]) {
    const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.06, 0.016, 14), creamMat);
    saucer.position.set(cx, y + 0.012, cz);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.04, 0.068, 12), pinkMat);
    cup.position.set(cx, y + 0.05, cz);
    const teaTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.048, 0.008, 10),
      glossy('#E69B78', 0.15)
    );
    teaTop.position.set(cx, y + 0.078, cz);
    parent.add(saucer, cup, teaTop);
  }

  // Mini dessert plate with stacked golden honey pancakes + berry
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.016, 14), creamMat);
  plate.position.set(0.15, y + 0.012, -0.14);
  const cakeMat = matte('#ECC178', 0.78);
  const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.08, 0.026, 14), cakeMat);
  p1.position.set(0.15, y + 0.032, -0.14);
  const p2 = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.075, 0.026, 14), cakeMat);
  p2.position.set(0.15, y + 0.056, -0.14);
  const creamDot = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), creamMat);
  creamDot.position.set(0.15, y + 0.078, -0.14);
  const berry = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), glossy('#D85F78', 0.2));
  berry.position.set(0.16, y + 0.098, -0.13);
  parent.add(plate, p1, p2, creamDot, berry);
}

/**
 * Commercial-grade procedural 3D furniture & outdoor facilities (20 handcrafted models)
 * with bottom-center pivots, layered joinery, botanicals, porcelain details, and dynamic night lights.
 */
const presetFurnitureTemplates = new Map<string, THREE.Object3D>();

export function registerPresetFurnitureTemplate(itemId: string, source: THREE.Object3D): void {
  if (presetFurnitureTemplates.has(itemId)) return;
  const clone = source.clone(true);
  clone.position.set(0, 0, 0);
  clone.rotation.set(0, 0, 0);
  clone.visible = true;
  clone.traverse((child) => {
    if (child.userData) {
      delete child.userData.presetId;
    }
  });
  presetFurnitureTemplates.set(itemId, clone);
}

function clonePresetFurnitureTemplate(template: THREE.Object3D): THREE.Group {
  const outer = new THREE.Group();
  const inner = template.clone(true);
  inner.position.set(0, 0, 0);
  inner.rotation.set(0, 0, 0);
  inner.visible = true;
  inner.traverse((child) => {
    if (child.userData) {
      delete child.userData.presetId;
    }
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh) {
      if (mesh.geometry) mesh.geometry = mesh.geometry.clone();
      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map((m) => m.clone());
      } else if (mesh.material) {
        mesh.material = mesh.material.clone();
      }
    }
  });
  inner.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const meshBox = new THREE.Box3();
  inner.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh && mesh.geometry) {
      mesh.geometry.computeBoundingBox();
      if (mesh.geometry.boundingBox) {
        meshBox.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld);
        box.union(meshBox);
      }
    }
  });
  if (!box.isEmpty()) {
    const center = box.getCenter(new THREE.Vector3());
    inner.position.set(-center.x, -box.min.y, -center.z);
  }
  outer.add(inner);
  enableShadows(outer);
  return outer;
}

export function createFurnitureModel(itemId: string): THREE.Group {
  const presetTemplate = presetFurnitureTemplates.get(itemId);
  if (presetTemplate) {
    return clonePresetFurnitureTemplate(presetTemplate);
  }

  const group = new THREE.Group();

  // Shared artisan pastel material palette
  const wood = matte('#C99A72', 0.76);
  const darkWood = matte('#8F6547', 0.74);
  const honeyWood = matte('#D9AE84', 0.72);
  const cream = matte('#FFF6EE', 0.8);
  const warmCream = matte('#F5E8D8', 0.84);
  const pink = matte('#F0A6B8', 0.76);
  const softPink = matte('#F7CAD5', 0.8);
  const deepPink = matte('#D9788F', 0.7);
  const lavender = matte('#C6A8D1', 0.8);
  const butter = matte('#F4D588', 0.78);
  const sage = matte('#89A87B', 0.82);
  const deepSage = matte('#68875B', 0.84);
  const stone = matte('#BDB6AC', 0.88);
  const lightStone = matte('#DCD6CC', 0.84);
  const marble = glossy('#F6EFE8', 0.34, 0.04);
  const wroughtIron = metal('#5E534F', 0.42, 0.62);
  const brass = metal('#E8C06A', 0.24, 0.8);
  const roseGold = metal('#E3A69E', 0.24, 0.75);
  const warmGlow = glowMat('#FFE9B0', '#FFBA52', 0.8);

  switch (itemId) {
    // =========================================================================
    // OUTDOOR FACILITIES (10 Models: 6 Overhauled + 4 Brand New)
    // =========================================================================

    case 'sakura_flowerbed': {
      // Beveled timber planter box with corner posts, brass brackets, mounded soil & lush blooms
      const baseFrame = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.28, 1.48), wood);
      baseFrame.position.y = 0.14;
      const topRim = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.08, 1.58), honeyWood);
      topRim.position.y = 0.3;
      const soil = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.24, 1.32), matte('#7A5C48', 0.94));
      soil.position.y = 0.19;
      group.add(baseFrame, topRim, soil);

      // 4 carved corner posts + brass corner caps
      for (const [cx, cz] of [
        [-0.72, -0.72],
        [0.72, -0.72],
        [-0.72, 0.72],
        [0.72, 0.72],
      ]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.42, 0.16), darkWood);
        post.position.set(cx, 0.21, cz);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), brass);
        cap.position.set(cx, 0.44, cz);
        group.add(post, cap);
      }

      // Layered multi-tone botanical bushes & 7 sculpted flower clusters
      const flowers: [number, number, number, string][] = [
        [-0.38, -0.34, 0.46, '#F4A3B7'],
        [0.36, -0.3, 0.48, '#FFF2DD'],
        [0.0, -0.04, 0.56, '#ED8DA5'],
        [-0.34, 0.32, 0.45, '#F6C8D4'],
        [0.34, 0.32, 0.47, '#F5D589'],
        [-0.02, 0.38, 0.42, '#F4A3B7'],
        [0.02, -0.4, 0.42, '#D8B6E2'],
      ];
      flowers.forEach(([fx, fz, fy, col], idx) => {
        const bush = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.24, 1),
          idx % 2 === 0 ? sage : deepSage
        );
        bush.scale.set(1.15, 0.68, 1.15);
        bush.position.set(fx, 0.36, fz);
        const bl = buildSakuraBlossom(col, '#FFF3D2', idx === 2 ? 1.55 : 1.28);
        bl.position.set(fx, fy + 0.08, fz);
        bl.rotation.set((idx % 3 - 1) * 0.15, idx * 0.7, (idx % 2 - 0.5) * 0.18);
        group.add(bush, bl);
      });

      // Tiny garden marker stake
      const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.42, 6), darkWood);
      stake.position.set(0.54, 0.42, 0.54);
      const sign = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.03), cream);
      sign.position.set(0.54, 0.58, 0.54);
      sign.rotation.set(-0.2, -0.5, 0.08);
      group.add(stake, sign);
      break;
    }

    case 'starlight_pond': {
      // Deep stepped translucent pond bed + glowing star pebbles + curved bamboo spout + lotus blooms
      const bed = new THREE.Mesh(
        new THREE.CylinderGeometry(1.24, 1.3, 0.08, 28),
        matte('#4A7996', 0.85)
      );
      bed.position.y = 0.04;
      const water = new THREE.Mesh(
        new THREE.CylinderGeometry(1.26, 1.28, 0.1, 28),
        new THREE.MeshStandardMaterial({
          color: '#7CC0DA',
          roughness: 0.1,
          metalness: 0.18,
          transparent: true,
          opacity: 0.78,
        })
      );
      water.position.y = 0.11;
      const ripple1 = new THREE.Mesh(
        new THREE.RingGeometry(0.32, 0.36, 24),
        new THREE.MeshBasicMaterial({
          color: '#EAF8FF',
          transparent: true,
          opacity: 0.48,
          side: THREE.DoubleSide,
        })
      );
      ripple1.rotation.x = -Math.PI / 2;
      ripple1.position.set(-0.28, 0.168, -0.18);
      group.add(bed, water, ripple1);

      // Glowing star pebbles resting on the pond floor
      for (const [sx, sz] of [
        [-0.5, 0.1],
        [0.2, 0.45],
        [0.45, -0.2],
        [-0.1, -0.55],
      ]) {
        const starPebble = new THREE.Mesh(new THREE.OctahedronGeometry(0.055), warmGlow);
        starPebble.scale.set(1, 0.45, 1);
        starPebble.position.set(sx, 0.09, sz);
        starPebble.userData.nightGlow = true;
        group.add(starPebble);
      }

      // 16 organically varied smooth river boulders & mossy stones around perimeter
      const rockTones = ['#C8D5DC', '#B0C2CC', '#D5D0C8', '#8FA887'];
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const r = 1.24 + (i % 3) * 0.06;
        const sz = 0.21 + (i % 4) * 0.04;
        const rock = new THREE.Mesh(
          new THREE.DodecahedronGeometry(sz, 1),
          matte(rockTones[i % rockTones.length], 0.82)
        );
        rock.scale.set(1.18, 0.62 + (i % 2) * 0.15, 0.92);
        rock.position.set(Math.cos(a) * r, 0.13 + (i % 2) * 0.03, Math.sin(a) * r);
        rock.rotation.y = i * 0.9;
        group.add(rock);
      }

      // Miniature curved bamboo water spout (shishi-odoshi) pouring sparkling water stream
      const bambooMat = matte('#89A86C', 0.68);
      const bPost = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.65, 10), bambooMat);
      bPost.position.set(-0.92, 0.38, -0.82);
      const bSpout = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.052, 0.68, 10), bambooMat);
      bSpout.position.set(-0.68, 0.6, -0.62);
      bSpout.rotation.set(0.38, -0.78, -1.25);
      const streamArc = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.038, 0.44, 8),
        glassMat('#D8F4FF', 0.62)
      );
      streamArc.position.set(-0.42, 0.36, -0.4);
      streamArc.rotation.set(0.22, 0, -0.2);
      group.add(bPost, bSpout, streamArc);

      // Notched lily pads & layered lotus/sakura blossoms
      for (const [lx, lz, sc] of [
        [-0.36, 0.36, 1.0],
        [0.48, -0.24, 0.9],
        [0.12, 0.1, 0.72],
      ]) {
        const pad = new THREE.Mesh(
          new THREE.CylinderGeometry(0.25 * sc, 0.25 * sc, 0.025, 16, 1, false, 0.25, Math.PI * 1.85),
          deepSage
        );
        pad.position.set(lx, 0.172, lz);
        pad.rotation.y = lx * 3;
        group.add(pad);
        if (sc >= 0.9) {
          const lotus = buildSakuraBlossom('#F6B2C3', '#F8DF8E', 1.25 * sc);
          lotus.position.set(lx, 0.21, lz);
          group.add(lotus);
        }
      }

      const pondGlow = new THREE.PointLight('#9AD8F0', 0, 7, 1.8);
      pondGlow.position.set(0, 0.65, 0);
      pondGlow.userData.nightPointLight = true;
      group.add(pondGlow);
      break;
    }

    case 'sakura_gazebo': {
      // Raised octagonal wooden deck + entry steps + lattice balustrades + double-tiered curved tea roof
      const deckBase = new THREE.Mesh(new THREE.CylinderGeometry(1.52, 1.62, 0.22, 8), darkWood);
      deckBase.position.y = 0.11;
      const deckFloor = new THREE.Mesh(new THREE.CylinderGeometry(1.44, 1.44, 0.06, 8), honeyWood);
      deckFloor.position.y = 0.24;
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.12, 0.38), wood);
      step.position.set(0, 0.06, 1.56);
      group.add(deckBase, deckFloor, step);

      // 4 turned pillars with stone bases + decorative rails on 3 sides
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        const px = Math.cos(a) * 1.14;
        const pz = Math.sin(a) * 1.14;
        const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.18, 8), lightStone);
        plinth.position.set(px, 0.32, pz);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 1.82, 12), darkWood);
        post.position.set(px, 1.28, pz);
        const collar = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.025, 6, 12), brass);
        collar.rotation.x = Math.PI / 2;
        collar.position.set(px, 2.08, pz);
        group.add(plinth, post, collar);
      }

      // Carved balustrades on West, North, East (South stays open for steps!)
      for (const [rx, rz, rotY] of [
        [0, -1.14, 0],
        [-1.14, 0, Math.PI / 2],
        [1.14, 0, Math.PI / 2],
      ]) {
        const topRail = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.07, 0.08), darkWood);
        topRail.position.set(rx, 0.82, rz);
        topRail.rotation.y = rotY;
        const botRail = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.06, 0.07), wood);
        botRail.position.set(rx, 0.38, rz);
        botRail.rotation.y = rotY;
        group.add(topRail, botRail);
        for (let b = -2; b <= 2; b++) {
          const baluster = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.44, 6), cream);
          if (rotY === 0) baluster.position.set(rx + b * 0.28, 0.6, rz);
          else baluster.position.set(rx, 0.6, rz + b * 0.28);
          group.add(baluster);
        }
      }

      // Sweeping curved double-tiered Japanese tea-house roof via LatheGeometry
      const roofCurve = [
        new THREE.Vector2(1.98, 0.0),
        new THREE.Vector2(1.75, 0.16),
        new THREE.Vector2(1.32, 0.44),
        new THREE.Vector2(0.72, 0.78),
        new THREE.Vector2(0.12, 1.05),
      ];
      const mainRoof = new THREE.Mesh(new THREE.LatheGeometry(roofCurve, 8), pink);
      mainRoof.position.y = 2.06;
      mainRoof.rotation.y = Math.PI / 8;
      const eaveTrim = new THREE.Mesh(new THREE.TorusGeometry(1.88, 0.045, 8, 8), cream);
      eaveTrim.rotation.x = Math.PI / 2;
      eaveTrim.rotation.z = Math.PI / 8;
      eaveTrim.position.y = 2.07;

      const upperCap = new THREE.Mesh(new THREE.ConeGeometry(0.68, 0.42, 8), deepPink);
      upperCap.position.y = 3.1;
      upperCap.rotation.y = Math.PI / 8;
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), brass);
      finial.position.y = 3.36;
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.22, 8), brass);
      spire.position.y = 3.54;
      group.add(mainRoof, eaveTrim, upperCap, finial, spire);

      // Interior miniature low tea table & pastel seat cushions
      const innerTable = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.44, 0.07, 16), wood);
      innerTable.position.y = 0.64;
      const innerLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 0.36, 10), darkWood);
      innerLeg.position.y = 0.44;
      group.add(innerTable, innerLeg);
      for (const [cx, cz, col] of [
        [-0.64, 0.1, softPink],
        [0.64, 0.1, lavender],
      ] as [number, number, THREE.Material][]) {
        const cush = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.09, 14), col);
        cush.position.set(cx, 0.31, cz);
        group.add(cush);
      }

      // Hanging hexagonal paper lantern + real warm PointLight
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.45, 6), darkWood);
      cord.position.y = 2.15;
      const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.15, 0.32, 6), warmGlow);
      lantern.position.y = 1.82;
      lantern.userData.nightGlow = true;
      const lTop = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.06, 6), darkWood);
      lTop.position.y = 2.0;
      const lBot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.11, 0.05, 6), darkWood);
      lBot.position.y = 1.64;
      const gazeboLight = new THREE.PointLight('#FFBC66', 0, 12, 1.55);
      gazeboLight.position.set(0, 1.8, 0);
      gazeboLight.userData.nightPointLight = true;
      group.add(cord, lantern, lTop, lBot, gazeboLight);
      break;
    }

    case 'wood_trellis': {
      // Arched storybook lattice garden arbor with stone planter bases, trailing vines & fairy bulbs
      for (const side of [-1, 1]) {
        const planter = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.32, 0.56), lightStone);
        planter.position.set(side * 0.66, 0.16, 0);
        const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 1), sage);
        bush.position.set(side * 0.66, 0.36, 0);
        group.add(planter, bush);

        // Twin vertical posts + horizontal lattice bars on each side
        for (const pz of [-0.18, 0.18]) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.085, 1.55, 0.085), wood);
          post.position.set(side * 0.66, 0.96, pz);
          group.add(post);
        }
        for (let r = 0; r < 4; r++) {
          const rung = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.42), honeyWood);
          rung.position.set(side * 0.66, 0.54 + r * 0.32, 0);
          group.add(rung);
        }
      }

      // True curved wooden arch overhead using 7 smooth segments
      for (let i = 0; i <= 6; i++) {
        const a = (i / 6) * Math.PI;
        const ax = Math.cos(a) * 0.68;
        const ay = 1.7 + Math.sin(a) * 0.52;
        const beam = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.48), darkWood);
        beam.position.set(ax, ay, 0);
        beam.rotation.z = a - Math.PI / 2;
        group.add(beam);

        // Cascading foliage & sakura blossoms hugging the arch
        const leaf = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.16, 1),
          i % 2 === 0 ? sage : deepSage
        );
        leaf.position.set(ax * 1.05, ay + 0.08, (i % 2 === 0 ? 1 : -1) * 0.16);
        const fl = buildSakuraBlossom(i % 2 === 0 ? '#F4A6BA' : '#FFF1DC', '#F5D582', 1.25);
        fl.position.set(ax * 1.06, ay + 0.12, 0.24);
        fl.rotation.x = Math.PI / 2;
        group.add(leaf, fl);
      }

      // Twin hanging glowing fairy bulbs under the arch shoulders
      for (const side of [-1, 1]) {
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), warmGlow);
        bulb.position.set(side * 0.48, 1.76, 0);
        bulb.userData.nightGlow = true;
        group.add(bulb);
      }
      const archLight = new THREE.PointLight('#FFC270', 0, 8.5, 1.6);
      archLight.position.set(0, 1.85, 0);
      archLight.userData.nightPointLight = true;
      group.add(archLight);
      break;
    }

    case 'stone_lantern': {
      // Traditional sculpted Japanese Kasuga Torō with Lathe lotus base, 4-pillar firebox & curved pagoda cap
      const basePts = [
        new THREE.Vector2(0.42, 0.0),
        new THREE.Vector2(0.38, 0.14),
        new THREE.Vector2(0.26, 0.24),
        new THREE.Vector2(0.16, 0.34),
      ];
      const base = new THREE.Mesh(new THREE.LatheGeometry(basePts, 6), stone);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.145, 0.54, 6), lightStone);
      shaft.position.y = 0.6;
      const chudai = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.2, 0.14, 6), stone);
      chudai.position.y = 0.92;
      group.add(base, shaft, chudai);

      // Hollow firebox: glowing warm amber core framed by 4 delicate stone corner pillars
      const glowCore = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.34, 6), warmGlow);
      glowCore.position.y = 1.15;
      glowCore.userData.nightGlow = true;
      group.add(glowCore);

      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.36, 0.055), stone);
        p.position.set(Math.cos(a) * 0.21, 1.16, Math.sin(a) * 0.21);
        group.add(p);
      }

      // Curved hexagonal kasa roof + lotus jewel hoju finial
      const capPts = [
        new THREE.Vector2(0.52, 0.0),
        new THREE.Vector2(0.42, 0.08),
        new THREE.Vector2(0.25, 0.22),
        new THREE.Vector2(0.08, 0.34),
      ];
      const roof = new THREE.Mesh(new THREE.LatheGeometry(capPts, 6), stone);
      roof.position.y = 1.32;
      const hoju = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), lightStone);
      hoju.scale.set(1, 1.3, 1);
      hoju.position.y = 1.72;
      const mossAccent = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), sage);
      mossAccent.scale.set(1.2, 0.45, 0.9);
      mossAccent.position.set(0.26, 0.14, 0.16);
      group.add(roof, hoju, mossAccent);

      const lampLight = new THREE.PointLight('#FFBD66', 0, 11, 1.55);
      lampLight.position.set(0, 1.2, 0);
      lampLight.userData.nightPointLight = true;
      group.add(lampLight);
      break;
    }

    case 'pastel_bench': {
      // Slatted garden bench with ornate scrolled bronze legs/armrests, plush seat cushion & 2 throw pillows
      for (const sx of [-0.62, 0.62]) {
        const frontLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.028, 0.46, 8), wroughtIron);
        frontLeg.position.set(sx, 0.23, 0.22);
        const backLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.028, 0.86, 8), wroughtIron);
        backLeg.position.set(sx, 0.43, -0.22);
        backLeg.rotation.x = -0.1;
        const armBar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.5), wroughtIron);
        armBar.position.set(sx, 0.62, 0.0);
        const armScroll = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.022, 6, 12), wroughtIron);
        armScroll.rotation.y = Math.PI / 2;
        armScroll.position.set(sx, 0.56, 0.24);
        group.add(frontLeg, backLeg, armBar, armScroll);
      }

      // 3 slatted seat boards + 3 curved pastel backrest slats
      for (let i = 0; i < 3; i++) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.055, 0.14), honeyWood);
        slat.position.set(0, 0.44, -0.15 + i * 0.16);
        group.add(slat);
      }
      for (let i = 0; i < 3; i++) {
        const bSlat = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.1, 0.05), i === 1 ? pink : cream);
        bSlat.position.set(0, 0.6 + i * 0.13, -0.23 - i * 0.015);
        bSlat.rotation.x = -0.14;
        group.add(bSlat);
      }

      // Quilted seat pad + 2 cozy pillows
      const pad = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.08, 0.44), softPink);
      pad.position.set(0, 0.5, 0.01);
      const pillowL = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), cream);
      pillowL.scale.set(1.1, 0.9, 0.5);
      pillowL.position.set(-0.38, 0.65, -0.1);
      pillowL.rotation.z = 0.15;
      const pillowR = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), lavender);
      pillowR.scale.set(1.05, 0.9, 0.5);
      pillowR.position.set(0.4, 0.64, -0.1);
      pillowR.rotation.z = -0.16;
      group.add(pad, pillowL, pillowR);
      break;
    }

    // --- 4 NEW COMMERCIAL-GRADE OUTDOOR FACILITIES ---

    case 'sakura_fountain': {
      // Octagonal scalloped marble basin + 2-tier Lathe fountain + translucent water arcs + sakura crown
      const outerPool = new THREE.Mesh(new THREE.CylinderGeometry(1.32, 1.38, 0.36, 8), marble);
      outerPool.position.y = 0.18;
      const poolLip = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.075, 10, 8), cream);
      poolLip.rotation.x = Math.PI / 2;
      poolLip.rotation.z = Math.PI / 8;
      poolLip.position.y = 0.37;
      const poolWater = new THREE.Mesh(
        new THREE.CylinderGeometry(1.22, 1.22, 0.06, 24),
        new THREE.MeshStandardMaterial({
          color: '#7CC6DF',
          roughness: 0.08,
          metalness: 0.2,
          transparent: true,
          opacity: 0.8,
        })
      );
      poolWater.position.y = 0.31;
      group.add(outerPool, poolLip, poolWater);

      // Sculpted 2-tier pedestal via LatheGeometry
      const tierPts = [
        new THREE.Vector2(0.42, 0.0),
        new THREE.Vector2(0.24, 0.22),
        new THREE.Vector2(0.2, 0.62),
        new THREE.Vector2(0.76, 0.78),
        new THREE.Vector2(0.72, 0.9),
        new THREE.Vector2(0.18, 0.92),
        new THREE.Vector2(0.14, 1.36),
        new THREE.Vector2(0.44, 1.52),
        new THREE.Vector2(0.4, 1.62),
        new THREE.Vector2(0.1, 1.64),
      ];
      const pedestal = new THREE.Mesh(new THREE.LatheGeometry(tierPts, 18), marble);
      pedestal.position.y = 0.3;
      const bowlWater1 = new THREE.Mesh(
        new THREE.CylinderGeometry(0.68, 0.68, 0.04, 18),
        glassMat('#8CD4EC', 0.78)
      );
      bowlWater1.position.y = 1.15;
      const bowlWater2 = new THREE.Mesh(
        new THREE.CylinderGeometry(0.38, 0.38, 0.04, 16),
        glassMat('#9CE0F4', 0.8)
      );
      bowlWater2.position.y = 1.88;
      group.add(pedestal, bowlWater1, bowlWater2);

      // Crown blooming sakura + gold orb finial
      const crownFlower = buildSakuraBlossom('#F29EB3', '#F7DC8C', 2.0);
      crownFlower.position.y = 2.04;
      const waterPlume = new THREE.Mesh(
        new THREE.ConeGeometry(0.16, 0.38, 12),
        glassMat('#DCF7FF', 0.58)
      );
      waterPlume.position.y = 2.26;
      group.add(crownFlower, waterPlume);

      // 4 graceful sparkling water arcs falling from upper tier to basin
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        const arc = new THREE.Mesh(
          new THREE.TorusGeometry(0.46, 0.025, 6, 14, Math.PI * 0.68),
          glassMat('#D5F4FF', 0.65)
        );
        arc.position.set(Math.cos(a) * 0.52, 1.32, Math.sin(a) * 0.52);
        arc.rotation.y = -a;
        arc.rotation.z = -0.35;
        group.add(arc);

        // Decorative sakura blossoms tucked on basin rim
        const rimBl = buildSakuraBlossom(i % 2 === 0 ? '#F4A6BA' : '#FFF0DC', '#F5D688', 1.25);
        rimBl.position.set(Math.cos(a + 0.4) * 1.26, 0.45, Math.sin(a + 0.4) * 1.26);
        group.add(rimBl);
      }

      // Soft warm underwater shimmer light at night
      const fLight = new THREE.PointLight('#9ADBF5', 0, 10, 1.6);
      fLight.position.set(0, 1.35, 0);
      fLight.userData.nightPointLight = true;
      group.add(fLight);
      break;
    }

    case 'cloud_swing': {
      // Storybook A-frame timber pergola swing draped with sakura vines, cushioned seat & glowing fairy lamps
      for (const side of [-1, 1]) {
        const legF = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, 2.24, 10), wood);
        legF.position.set(side * 1.05, 1.08, 0.36);
        legF.rotation.x = -0.17;
        const legB = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, 2.24, 10), wood);
        legB.position.set(side * 1.05, 1.08, -0.36);
        legB.rotation.x = 0.17;
        const brace = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 0.72), darkWood);
        brace.position.set(side * 1.05, 0.75, 0);
        group.add(legF, legB, brace);

        // Mini hanging glowing lantern at top corners
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), warmGlow);
        bulb.position.set(side * 1.24, 2.02, 0);
        bulb.userData.nightGlow = true;
        group.add(bulb);
      }

      // Carved top pergola header + vine garland + sakura blooms
      const topBeam = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.14, 0.16), darkWood);
      topBeam.position.set(0, 2.16, 0);
      group.add(topBeam);
      for (let i = -3; i <= 3; i++) {
        const leaf = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.16, 1),
          i % 2 === 0 ? sage : deepSage
        );
        leaf.position.set(i * 0.35, 2.25 + (Math.abs(i) % 2) * 0.04, (i % 2) * 0.08);
        const fl = buildSakuraBlossom(i % 2 === 0 ? '#F4A6BA' : '#FFF2DE', '#F6D788', 1.2);
        fl.position.set(i * 0.35, 2.28, 0.14);
        fl.rotation.x = Math.PI / 2;
        group.add(leaf, fl);
      }

      // Brass hanging ropes + cushioned scalloped swing bench
      for (const rx of [-0.62, 0.62]) {
        const ropeF = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1.56, 6), brass);
        ropeF.position.set(rx, 1.38, 0.16);
        ropeF.rotation.x = 0.08;
        const ropeB = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1.56, 6), brass);
        ropeB.position.set(rx, 1.38, -0.16);
        ropeB.rotation.x = -0.08;
        group.add(ropeF, ropeB);
      }

      const seatBase = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.09, 0.56), honeyWood);
      seatBase.position.set(0, 0.6, 0);
      const seatBack = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.4, 0.08), pink);
      seatBack.position.set(0, 0.84, -0.25);
      seatBack.rotation.x = -0.14;
      const cushion = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.1, 0.46), cream);
      cushion.position.set(0, 0.68, 0.02);
      const pillow = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), softPink);
      pillow.scale.set(1.2, 0.85, 0.52);
      pillow.position.set(-0.32, 0.84, -0.1);
      group.add(seatBase, seatBack, cushion, pillow);

      const swingLight = new THREE.PointLight('#FFC270', 0, 9.5, 1.6);
      swingLight.position.set(0, 2.0, 0.2);
      swingLight.userData.nightPointLight = true;
      group.add(swingLight);
      break;
    }

    case 'windmill_well': {
      // Hand-laid circular stone wishing well + dark reflective water + pitched pink roof + spinning 4-blade windmill!
      const wellCore = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.78, 0.68, 16), stone);
      wellCore.position.y = 0.34;
      const wellWater = new THREE.Mesh(
        new THREE.CylinderGeometry(0.62, 0.62, 0.05, 16),
        glossy('#4F88A8', 0.12, 0.2)
      );
      wellWater.position.y = 0.58;
      group.add(wellCore, wellWater);

      // Ring of staggered hand-laid pastel stones around well curb
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const brick = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.16, 0.24),
          i % 2 === 0 ? lightStone : stone
        );
        brick.position.set(Math.cos(a) * 0.72, 0.72, Math.sin(a) * 0.72);
        brick.rotation.y = -a;
        group.add(brick);
      }

      // Twin support posts + crank spindle + hanging wooden bucket
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.32, 0.11), darkWood);
        post.position.set(side * 0.68, 1.32, 0);
        group.add(post);
      }
      const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.48, 8), honeyWood);
      spindle.rotation.z = Math.PI / 2;
      spindle.position.set(0, 1.42, 0);
      const bucketRope = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.45, 6), warmCream);
      bucketRope.position.set(0, 1.18, 0);
      const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.24, 12), wood);
      bucket.position.set(0, 0.94, 0);
      const bucketBand = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.016, 6, 14), wroughtIron);
      bucketBand.rotation.x = Math.PI / 2;
      bucketBand.position.set(0, 0.98, 0);
      group.add(spindle, bucketRope, bucket, bucketBand);

      // Pitched sakura-shingle gabled roof over well
      const rShape = new THREE.Shape();
      rShape.moveTo(-1.05, 0);
      rShape.lineTo(0, 0.78);
      rShape.lineTo(1.05, 0);
      rShape.closePath();
      const rGeo = new THREE.ExtrudeGeometry(rShape, {
        depth: 1.56,
        bevelEnabled: true,
        bevelThickness: 0.04,
        bevelSize: 0.04,
        bevelSegments: 2,
      });
      rGeo.translate(0, 0, -0.78);
      const roof = new THREE.Mesh(rGeo, pink);
      roof.position.y = 1.92;
      roof.rotation.y = Math.PI / 2;
      const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.7, 8), cream);
      ridge.rotation.z = Math.PI / 2;
      ridge.position.y = 2.72;
      group.add(roof, ridge);

      // Charming rotating 4-blade cream-cloth miniature windmill on the front gable!
      const millPivot = new THREE.Group();
      millPivot.position.set(0, 2.28, 0.88);
      millPivot.userData.spinBlade = true;
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.14, 10), brass);
      hub.rotation.x = Math.PI / 2;
      millPivot.add(hub);
      for (let i = 0; i < 4; i++) {
        const bladeGroup = new THREE.Group();
        const spar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.72, 0.03), darkWood);
        spar.position.y = 0.36;
        const sail = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.56, 0.015), cream);
        sail.position.set(0.11, 0.42, 0.01);
        const sailTrim = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.05, 0.02), deepPink);
        sailTrim.position.set(0.11, 0.66, 0.012);
        bladeGroup.add(spar, sail, sailTrim);
        bladeGroup.rotation.z = (i * Math.PI) / 2 + 0.4;
        millPivot.add(bladeGroup);
      }
      group.add(millPivot);
      break;
    }

    case 'tea_parasol_set': {
      // Striped pastel pink & cream scalloped garden parasol + lace bistro table + tea set + 2 cushioned chairs
      const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.64, 0.07, 22), cream);
      tableTop.position.y = 0.72;
      const clothSkirt = new THREE.Mesh(
        new THREE.CylinderGeometry(0.67, 0.74, 0.18, 22, 1, true),
        new THREE.MeshStandardMaterial({ color: '#FFF6EE', roughness: 0.82, side: THREE.DoubleSide })
      );
      clothSkirt.position.y = 0.62;
      const tablePole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, 0.7, 12), wroughtIron);
      tablePole.position.y = 0.36;
      const tableFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, 0.08, 12), wroughtIron);
      tableFoot.position.y = 0.04;
      group.add(tableTop, clothSkirt, tablePole, tableFoot);

      // Miniature porcelain teapot, teacups & honey pancakes right on the café table
      addPorcelainTeaSet(group, 0.755, pink, cream, brass);

      // Tall parasol shaft + 12-panel alternating pink & cream scalloped canopy
      const parasolGroup = new THREE.Group();
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 2.25, 10), honeyWood);
      shaft.position.y = 1.15;
      parasolGroup.add(shaft);
      for (let i = 0; i < 12; i++) {
        const a0 = (i / 12) * Math.PI * 2;
        const wedge = new THREE.Mesh(
          new THREE.ConeGeometry(1.38, 0.52, 12, 1, false, a0, Math.PI / 6 + 0.01),
          i % 2 === 0 ? pink : cream
        );
        wedge.position.y = 2.38;
        parasolGroup.add(wedge);

        // Scalloped hanging valance lobe
        const lobe = new THREE.Mesh(
          new THREE.SphereGeometry(0.18, 8, 6),
          i % 2 === 0 ? pink : cream
        );
        lobe.scale.set(1.0, 0.75, 0.4);
        const midA = a0 + Math.PI / 12;
        lobe.position.set(Math.cos(midA) * 1.32, 2.1, Math.sin(midA) * 1.32);
        lobe.rotation.y = -midA + Math.PI / 2;
        parasolGroup.add(lobe);
      }
      const pFinial = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), brass);
      pFinial.position.y = 2.66;
      parasolGroup.add(pFinial);
      parasolGroup.rotation.z = 0.06;
      group.add(parasolGroup);

      // Two charming wrought-iron & cushioned pastel bistro chairs flanking the table
      for (const side of [-1, 1]) {
        const chair = new THREE.Group();
        const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.07, 16), softPink);
        seat.position.y = 0.45;
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.02, 6, 16), wroughtIron);
        rim.rotation.x = Math.PI / 2;
        rim.position.y = 0.43;
        chair.add(seat, rim);
        for (const [lx, lz] of [
          [-0.18, -0.18],
          [0.18, -0.18],
          [-0.18, 0.18],
          [0.18, 0.18],
        ]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.44, 6), wroughtIron);
          leg.position.set(lx, 0.22, lz);
          chair.add(leg);
        }
        // Curved heart-like bistro backrest
        const backRing = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.022, 6, 16), wroughtIron);
        backRing.position.set(0, 0.74, -0.24);
        const backBl = buildSakuraBlossom('#F3A6B9', '#FFF2D6', 0.95);
        backBl.position.set(0, 0.74, -0.24);
        backBl.rotation.x = Math.PI / 2;
        chair.add(backRing, backBl);

        chair.position.set(side * 0.98, 0, 0.1);
        chair.rotation.y = side * -Math.PI * 0.48;
        group.add(chair);
      }

      // Warm under-parasol string glow at night
      const cafeLight = new THREE.PointLight('#FFC67A', 0, 9.5, 1.6);
      cafeLight.position.set(0, 2.02, 0);
      cafeLight.userData.nightPointLight = true;
      group.add(cafeLight);
      break;
    }

    // =========================================================================
    // INDOOR FURNITURE (10 Models: 6 Overhauled + 4 Brand New)
    // =========================================================================

    case 'sakura_sofa': {
      // Plush scalloped Chesterfield loveseat + rolled arms + multi-cushion piping + folded knit throw
      const frame = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.22, 0.94), deepPink);
      frame.position.y = 0.22;
      group.add(frame);

      // 4 turned oak legs with brass ferrules
      for (const [lx, lz] of [
        [-0.92, -0.36],
        [0.92, -0.36],
        [-0.92, 0.36],
        [0.92, 0.36],
      ]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.036, 0.16, 10), darkWood);
        leg.position.set(lx, 0.08, lz);
        const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.036, 0.05, 8), brass);
        ferrule.position.set(lx, 0.025, lz);
        group.add(leg, ferrule);
      }

      // Twin plump rounded seat cushions
      for (const sx of [-0.46, 0.46]) {
        const seatCush = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.22, 0.76), pink);
        seatCush.position.set(sx, 0.42, 0.05);
        const topRound = new THREE.Mesh(new THREE.CapsuleGeometry(0.35, 0.16, 6, 12), pink);
        topRound.rotation.z = Math.PI / 2;
        topRound.scale.set(1, 0.36, 1.05);
        topRound.position.set(sx, 0.5, 0.05);
        group.add(seatCush, topRound);
      }

      // Scalloped 3-lobe petal backrest
      for (const [bx, bh] of [
        [-0.6, 0.84],
        [0, 0.92],
        [0.6, 0.84],
      ]) {
        const backLobe = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.68, 16), pink);
        backLobe.scale.set(1.0, 1.0, 0.42);
        backLobe.position.set(bx, bh - 0.16, -0.34);
        const topDome = new THREE.Mesh(new THREE.SphereGeometry(0.35, 14, 10), pink);
        topDome.scale.set(1.0, 0.55, 0.42);
        topDome.position.set(bx, bh + 0.16, -0.34);
        group.add(backLobe, topDome);
      }

      // Rolled padded armrests
      for (const side of [-1, 1]) {
        const armBase = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.42, 0.88), deepPink);
        armBase.position.set(side * 0.98, 0.46, 0);
        const armRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.9, 14), deepPink);
        armRoll.rotation.x = Math.PI / 2;
        armRoll.position.set(side * 0.98, 0.68, 0);
        group.add(armBase, armRoll);
      }

      // Folded knitted cream throw blanket draped over right armrest
      const throwBlanket = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.44), cream);
      throwBlanket.position.set(1.0, 0.58, 0.12);
      throwBlanket.rotation.z = -0.06;
      const throwStripe = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.05, 0.45), butter);
      throwStripe.position.set(1.0, 0.46, 0.12);
      group.add(throwBlanket, throwStripe);

      // 3 layered plush throw pillows (cream, lavender, butter-yellow)
      const pillows: [number, number, number, THREE.Material, number][] = [
        [-0.64, 0.68, -0.14, cream, 0.18],
        [0.0, 0.67, -0.16, butter, 0.02],
        [0.62, 0.68, -0.14, lavender, -0.18],
      ];
      for (const [px, py, pz, mat, rz] of pillows) {
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), mat);
        p.scale.set(1.12, 0.92, 0.48);
        p.position.set(px, py, pz);
        p.rotation.z = rz;
        group.add(p);
      }
      break;
    }

    case 'oak_tea_table': {
      // Fluted carved round oak coffee table + lower woven shelf + 4 tapered legs + full porcelain tea set!
      const topMain = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.66, 0.075, 24), honeyWood);
      topMain.position.y = 0.52;
      const topRim = new THREE.Mesh(new THREE.TorusGeometry(0.67, 0.028, 8, 24), darkWood);
      topRim.rotation.x = Math.PI / 2;
      topRim.position.y = 0.52;
      const lowerShelf = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.04, 20), warmCream);
      lowerShelf.position.y = 0.2;
      group.add(topMain, topRim, lowerShelf);

      // 4 gracefully angled tapered legs with brass tips
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.03, 0.52, 10), wood);
        leg.position.set(Math.cos(a) * 0.44, 0.26, Math.sin(a) * 0.44);
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 0.06, 8), brass);
        foot.position.set(Math.cos(a) * 0.44, 0.03, Math.sin(a) * 0.44);
        group.add(leg, foot);
      }

      // Full sculpted porcelain sakura tea service + stacked pancakes on top!
      addPorcelainTeaSet(group, 0.558, pink, cream, brass);
      break;
    }

    case 'botanical_bookshelf': {
      // Heirloom crown-molded oak bookcase + base cupboard with brass pulls + rich books, vase & trailing ivy
      const backPanel = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.76, 0.06), darkWood);
      backPanel.position.set(0, 0.9, -0.2);
      const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.78, 0.46), wood);
      sideL.position.set(-0.56, 0.9, 0);
      const sideR = sideL.clone();
      sideR.position.x = 0.56;
      const crown = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.11, 0.54), darkWood);
      crown.position.set(0, 1.82, 0.01);
      const archPediment = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.46, 0.14, 16), wood);
      archPediment.scale.set(1.2, 1.0, 0.35);
      archPediment.position.set(0, 1.94, 0.02);
      group.add(backPanel, sideL, sideR, crown, archPediment);

      // Lower cupboard doors with twin brass knobs
      const cupboard = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.46, 0.42), honeyWood);
      cupboard.position.set(0, 0.26, 0.0);
      for (const kx of [-0.14, 0.14]) {
        const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.04), warmCream);
        doorPanel.position.set(kx * 2, 0.26, 0.21);
        const knob = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), brass);
        knob.position.set(kx * 0.75, 0.27, 0.24);
        group.add(doorPanel, knob);
      }
      group.add(cupboard);

      // 3 wooden shelves filled with varied pastel books, leaning book & mini porcelain bud vase
      const bookColors = ['#E88DA2', '#8AA97D', '#84AEC7', '#ECC371', '#B895C2', '#E2A38C'];
      for (let s = 0; s < 3; s++) {
        const sy = 0.54 + s * 0.42;
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.05, 0.42), wood);
        shelf.position.set(0, sy, 0);
        group.add(shelf);

        const count = s === 2 ? 4 : 6;
        for (let b = 0; b < count; b++) {
          const bh = 0.24 + ((b * 3 + s) % 3) * 0.04;
          const bw = 0.11 + (b % 2) * 0.025;
          const bk = new THREE.Mesh(
            new THREE.BoxGeometry(bw, bh, 0.28),
            matte(bookColors[(b + s * 2) % bookColors.length], 0.72)
          );
          bk.position.set(-0.41 + b * 0.155, sy + 0.025 + bh / 2, 0.02);
          if (s === 1 && b === 5) {
            bk.rotation.z = 0.24;
            bk.position.x += 0.04;
          }
          group.add(bk);
        }
      }

      // Porcelain bud vase + sakura sprig on top shelf
      const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.08, 0.18, 12), softPink);
      vase.position.set(0.32, 1.49, 0.04);
      const sprig = buildSakuraBlossom('#F3A2B6', '#FFF2D6', 0.9);
      sprig.position.set(0.32, 1.62, 0.06);
      group.add(vase, sprig);

      // Trailing potted ivy draped playfully over the top-left crown corner!
      const topPot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.14, 10), cream);
      topPot.position.set(-0.42, 1.94, 0.05);
      for (let v = 0; v < 4; v++) {
        const vineLeaf = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), v % 2 === 0 ? sage : deepSage);
        vineLeaf.position.set(-0.48 - v * 0.04, 1.98 - v * 0.14, 0.12 + (v % 2) * 0.04);
        group.add(vineLeaf);
      }
      group.add(topPot);
      break;
    }

    case 'cozy_fireplace': {
      // Sculpted brick & plaster cottage hearth + mantel clock, portrait, candlesticks + glowing fire & logs
      const hearthSlab = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.12, 0.96), lightStone);
      hearthSlab.position.y = 0.06;
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.88, 1.24, 0.72), matte('#E5C5B4', 0.86));
      body.position.set(0, 0.72, -0.04);
      const mantel = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.14, 0.88), cream);
      mantel.position.set(0, 1.4, -0.02);
      const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.92, 0.58), matte('#EAD3C5', 0.88));
      chimney.position.set(0, 1.92, -0.08);
      group.add(hearthSlab, body, mantel, chimney);

      // Individual staggered decorative terracotta/cream bricks framing the sides
      for (const side of [-1, 1]) {
        for (let r = 0; r < 5; r++) {
          const brick = new THREE.Mesh(
            new THREE.BoxGeometry(0.28, 0.16, 0.12),
            r % 2 === 0 ? matte('#D69984', 0.85) : warmCream
          );
          brick.position.set(side * 0.74, 0.24 + r * 0.22, 0.3);
          group.add(brick);
        }
      }

      // Dark hearth firebox + wrought-iron grate + crossed logs + layered flickering flames
      const firebox = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.76, 0.44), matte('#3A2925', 0.94));
      firebox.position.set(0, 0.48, 0.16);
      const log1 = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.07, 0.56, 8), darkWood);
      log1.rotation.set(0, 0.35, Math.PI / 2);
      log1.position.set(0, 0.22, 0.26);
      const log2 = log1.clone();
      log2.rotation.y = -0.35;
      log2.position.y = 0.27;
      const flameOuter = new THREE.Mesh(
        new THREE.ConeGeometry(0.22, 0.46, 10),
        glowMat('#FFAE48', '#FF7822', 1.35)
      );
      flameOuter.position.set(0, 0.42, 0.26);
      flameOuter.userData.nightGlow = true;
      const flameInner = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.3, 8), warmGlow);
      flameInner.position.set(0.02, 0.36, 0.29);
      flameInner.userData.nightGlow = true;
      group.add(firebox, log1, log2, flameOuter, flameInner);

      // Mantel decorations: pastel vintage clock + twin brass candlesticks with glowing flames + garland
      const clock = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.12, 16), softPink);
      clock.rotation.x = Math.PI / 2;
      clock.position.set(0, 1.63, 0.08);
      const clockFace = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.13, 14), cream);
      clockFace.rotation.x = Math.PI / 2;
      clockFace.position.set(0, 1.63, 0.085);
      group.add(clock, clockFace);

      for (const side of [-1, 1]) {
        const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.075, 0.12, 10), brass);
        holder.position.set(side * 0.76, 1.53, 0.12);
        const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.18, 8), cream);
        candle.position.set(side * 0.76, 1.68, 0.12);
        const cFlame = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), warmGlow);
        cFlame.scale.set(0.8, 1.45, 0.8);
        cFlame.position.set(side * 0.76, 1.81, 0.12);
        cFlame.userData.nightGlow = true;
        group.add(holder, candle, cFlame);
      }

      const fireLight = new THREE.PointLight('#FF9D4A', 0, 10.5, 1.5);
      fireLight.position.set(0, 0.62, 0.65);
      fireLight.userData.nightPointLight = true;
      fireLight.userData.flickerLight = true;
      group.add(fireLight);
      break;
    }

    case 'woven_sakura_rug': {
      // Sculpted 5-petal braided sakura blossom rug with cream inner medallion & delicate edge tassels
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const lobe = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.86, 0.042, 20), softPink);
        lobe.position.set(Math.cos(a) * 0.62, 0.024, Math.sin(a) * 0.62);
        const innerLobe = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.64, 0.046, 18), pink);
        innerLobe.position.set(Math.cos(a) * 0.44, 0.026, Math.sin(a) * 0.44);
        group.add(lobe, innerLobe);
      }
      const centerCream = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.78, 0.05, 24), cream);
      centerCream.position.y = 0.029;
      const stitchRing = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.022, 6, 28), deepPink);
      stitchRing.rotation.x = Math.PI / 2;
      stitchRing.position.y = 0.056;
      const centerEmblem = buildSakuraBlossom('#E48197', '#F6D887', 2.4);
      centerEmblem.position.y = 0.062;
      group.add(centerCream, stitchRing, centerEmblem);
      break;
    }

    case 'window_planter': {
      // Mid-century 3-legged wooden plant stand + ribbed glazed ceramic pot + lush blooming sakura treelet
      const potPts = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.24, 0.0),
        new THREE.Vector2(0.32, 0.22),
        new THREE.Vector2(0.34, 0.42),
        new THREE.Vector2(0.3, 0.48),
        new THREE.Vector2(0.33, 0.52),
      ];
      const pot = new THREE.Mesh(new THREE.LatheGeometry(potPts, 18), cream);
      pot.position.y = 0.2;
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.328, 0.026, 8, 20), pink);
      band.rotation.x = Math.PI / 2;
      band.position.y = 0.48;
      const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.04, 14), matte('#7D604B', 0.92));
      soil.position.y = 0.68;
      group.add(pot, band, soil);

      // 3-legged wooden plant stand
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.024, 0.56, 8), wood);
        leg.position.set(Math.cos(a) * 0.34, 0.28, Math.sin(a) * 0.34);
        group.add(leg);
      }

      // Woody curving stems + lush multi-cluster foliage & sakura blossoms
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.065, 0.52, 8), darkWood);
      trunk.position.y = 0.92;
      group.add(trunk);
      const clusters: [number, number, number, number][] = [
        [0, 1.24, 0, 0.32],
        [-0.22, 1.12, 0.14, 0.24],
        [0.24, 1.14, -0.1, 0.25],
        [0.06, 1.18, -0.22, 0.22],
      ];
      clusters.forEach(([fx, fy, fz, fr], idx) => {
        const bush = new THREE.Mesh(
          new THREE.DodecahedronGeometry(fr, 1),
          idx % 2 === 0 ? sage : deepSage
        );
        bush.position.set(fx, fy, fz);
        const fl = buildSakuraBlossom(idx % 2 === 0 ? '#F5A6B9' : '#FFF1D6', '#F5D684', 1.35);
        fl.position.set(fx * 1.1, fy + fr * 0.72, fz * 1.1 + 0.06);
        group.add(bush, fl);
      });
      break;
    }

    // --- 4 NEW COMMERCIAL-GRADE INDOOR FURNITURE PIECES ---

    case 'canopy_bed': {
      // Four-poster carved honey-oak princess canopy bed + quilted sakura duvet + sheer draped curtains + star lights
      const bedBase = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.26, 2.26), honeyWood);
      bedBase.position.y = 0.26;
      const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.26, 2.12), cream);
      mattress.position.y = 0.52;
      const duvet = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.22, 1.48), pink);
      duvet.position.set(0, 0.58, 0.34);
      const duvetFold = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.09, 0.28), softPink);
      duvetFold.position.set(0, 0.69, -0.28);
      group.add(bedBase, mattress, duvet, duvetFold);

      // Arched carved headboard with sakura emblem
      const hb = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.92, 0.12), wood);
      hb.position.set(0, 0.86, -1.08);
      const hbArch = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.78, 0.12, 18), wood);
      hbArch.rotation.x = Math.PI / 2;
      hbArch.scale.set(1.2, 1, 0.45);
      hbArch.position.set(0, 1.34, -1.08);
      const hbBl = buildSakuraBlossom('#F5ACC0', '#F8DF8E', 1.5);
      hbBl.position.set(0, 1.32, -0.99);
      hbBl.rotation.x = Math.PI / 2;
      group.add(hb, hbArch, hbBl);

      // 2 plump pillows + lavender heart bolster
      for (const px of [-0.46, 0.46]) {
        const pil = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), cream);
        pil.scale.set(1.15, 0.42, 0.78);
        pil.position.set(px, 0.72, -0.76);
        group.add(pil);
      }
      const bolster = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.36, 6, 10), lavender);
      bolster.rotation.z = Math.PI / 2;
      bolster.position.set(0, 0.73, -0.48);
      group.add(bolster);

      // 4 tall turned canopy posts + top frame rails + airy sheer blush curtains tied with ribbons
      const sheerMat = new THREE.MeshStandardMaterial({
        color: '#FFF2F5',
        roughness: 0.75,
        transparent: true,
        opacity: 0.64,
        side: THREE.DoubleSide,
      });
      for (const [px, pz] of [
        [-0.92, -1.1],
        [0.92, -1.1],
        [-0.92, 1.1],
        [0.92, 1.1],
      ]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 2.28, 10), darkWood);
        post.position.set(px, 1.14, pz);
        const finial = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), brass);
        finial.position.set(px, 2.34, pz);
        // Draped gathered sheer curtain hugging each post
        const drape = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 1.92, 12, 1, true), sheerMat);
        drape.position.set(px * 0.94, 1.24, pz * 0.94);
        const tie = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.025, 6, 14), deepPink);
        tie.rotation.x = Math.PI / 2;
        tie.position.set(px * 0.94, 1.02, pz * 0.94);
        group.add(post, finial, drape, tie);
      }

      // Canopy top frame + sheer valance + tiny glowing fairy stars
      for (const rz of [-1.1, 1.1]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.08, 0.08), darkWood);
        rail.position.set(0, 2.24, rz);
        group.add(rail);
      }
      for (const rx of [-0.92, 0.92]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 2.28), darkWood);
        rail.position.set(rx, 2.24, 0);
        group.add(rail);
      }
      for (let i = -2; i <= 2; i++) {
        const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.045), warmGlow);
        star.position.set(i * 0.36, 2.15, 1.1);
        star.userData.nightGlow = true;
        group.add(star);
      }
      const bedGlow = new THREE.PointLight('#FFCE88', 0, 7.5, 1.7);
      bedGlow.position.set(0, 2.05, 0.2);
      bedGlow.userData.nightPointLight = true;
      group.add(bedGlow);
      break;
    }

    case 'pastel_piano': {
      // Ivory-cream & rose-gold carved upright piano + full black/white keybed + sheet music + candelabra + velvet bench
      const cabinet = new THREE.Mesh(new THREE.BoxGeometry(1.76, 1.38, 0.56), cream);
      cabinet.position.set(0, 0.72, -0.18);
      const topLid = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.08, 0.64), softPink);
      topLid.position.set(0, 1.44, -0.18);
      const frontPanel = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.42, 0.04), warmCream);
      frontPanel.position.set(0, 1.12, 0.11);
      const roseTrim = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.04, 0.05), roseGold);
      roseTrim.position.set(0, 1.34, 0.11);
      group.add(cabinet, topLid, frontPanel, roseTrim);

      // Console legs + keybed shelf + crisp white keys & black sharp-key groups!
      const keyShelf = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.12, 0.38), cream);
      keyShelf.position.set(0, 0.72, 0.22);
      const whiteKeys = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.05, 0.24), glossy('#FFFFFF', 0.14));
      whiteKeys.position.set(0, 0.8, 0.24);
      group.add(keyShelf, whiteKeys);

      const blackMat = glossy('#2B2322', 0.16);
      for (let k = 0; k < 18; k++) {
        if (k % 7 === 2 || k % 7 === 6) continue; // Authentic piano octave grouping!
        const bk = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.045, 0.14), blackMat);
        bk.position.set(-0.68 + k * 0.08, 0.835, 0.19);
        group.add(bk);
      }

      // Console side legs + 3 tiny brass pedals
      for (const lx of [-0.78, 0.78]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.036, 0.7, 10), cream);
        leg.position.set(lx, 0.35, 0.34);
        group.add(leg);
      }
      for (const px of [-0.14, 0, 0.14]) {
        const pedal = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.14), brass);
        pedal.position.set(px, 0.08, 0.16);
        group.add(pedal);
      }

      // Sheet music pages resting on music desk
      const pageL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.3, 0.015), glossy('#FFFDF8', 0.6));
      pageL.position.set(-0.14, 1.02, 0.14);
      pageL.rotation.set(-0.22, 0.08, 0);
      const pageR = pageL.clone();
      pageR.position.x = 0.14;
      pageR.rotation.y = -0.08;
      group.add(pageL, pageR);

      // Rose-gold mini lamp on top of piano (glows warmly at night)
      const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.06, 12), roseGold);
      lampBase.position.set(0.58, 1.51, -0.14);
      const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.24, 8), roseGold);
      lampStem.position.set(0.58, 1.65, -0.14);
      const lampShade = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.16, 14), warmGlow);
      lampShade.position.set(0.58, 1.8, -0.14);
      lampShade.userData.nightGlow = true;
      const pianoLight = new THREE.PointLight('#FFC978', 0, 8, 1.6);
      pianoLight.position.set(0.58, 1.72, -0.04);
      pianoLight.userData.nightPointLight = true;
      group.add(lampBase, lampStem, lampShade, pianoLight);

      // Matching tufted rose-pink velvet piano bench in front
      const benchTop = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.12, 0.38), pink);
      benchTop.position.set(0, 0.5, 0.72);
      const benchFrame = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.08, 0.34), cream);
      benchFrame.position.set(0, 0.42, 0.72);
      group.add(benchTop, benchFrame);
      for (const [bx, bz] of [
        [-0.34, 0.58],
        [0.34, 0.58],
        [-0.34, 0.86],
        [0.34, 0.86],
      ]) {
        const bLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.022, 0.4, 8), cream);
        bLeg.position.set(bx, 0.2, bz);
        group.add(bLeg);
      }
      break;
    }

    case 'vintage_gramophone': {
      // Ornate carved oak side cabinet + vinyl record turntable + flared Lathe brass morning-glory horn!
      const cab = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.68, 0.74), wood);
      cab.position.y = 0.52;
      const cabTop = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.07, 0.82), darkWood);
      cabTop.position.y = 0.88;
      const drawer = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.24, 0.05), honeyWood);
      drawer.position.set(0, 0.62, 0.37);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), brass);
      knob.position.set(0, 0.62, 0.42);
      group.add(cab, cabTop, drawer, knob);

      for (const [lx, lz] of [
        [-0.36, -0.3],
        [0.36, -0.3],
        [-0.36, 0.3],
        [0.36, 0.3],
      ]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.028, 0.2, 8), darkWood);
        leg.position.set(lx, 0.1, lz);
        group.add(leg);
      }

      // Gramophone mahogany plinth + glossy black vinyl disc with pink label + brass crank
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 0.56), darkWood);
      plinth.position.y = 1.0;
      const platter = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.024, 24), glossy('#262020', 0.12, 0.2));
      platter.position.y = 1.1;
      const label = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.028, 16), pink);
      label.position.y = 1.104;
      const crank = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.16, 6), brass);
      crank.rotation.z = Math.PI / 2;
      crank.position.set(0.35, 1.0, 0);
      group.add(plinth, platter, label, crank);

      // Flared brass morning-glory acoustic horn via LatheGeometry!
      const hornPts = [
        new THREE.Vector2(0.028, 0.0),
        new THREE.Vector2(0.042, 0.16),
        new THREE.Vector2(0.075, 0.32),
        new THREE.Vector2(0.15, 0.46),
        new THREE.Vector2(0.28, 0.56),
        new THREE.Vector2(0.35, 0.6),
      ];
      const horn = new THREE.Mesh(
        new THREE.LatheGeometry(hornPts, 18),
        new THREE.MeshStandardMaterial({
          color: '#EBC26E',
          roughness: 0.22,
          metalness: 0.82,
          side: THREE.DoubleSide,
        })
      );
      horn.position.set(-0.08, 1.24, -0.14);
      horn.rotation.set(0.72, 0.25, -0.12);
      const toneArm = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.032, 0.28, 8), roseGold);
      toneArm.position.set(-0.1, 1.16, -0.14);
      toneArm.rotation.x = 0.3;
      const charmBl = buildSakuraBlossom('#F4A6BA', '#FFF3D8', 0.85);
      charmBl.position.set(0.18, 1.09, 0.2);
      group.add(horn, toneArm, charmBl);
      break;
    }

    case 'sakura_display_cabinet':
    default: {
      // Boutique patisserie glass showcase with warm interior light, 3 wooden shelves, cakes, macarons & scalloped awning!
      const lowerBase = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.56, 0.78), cream);
      lowerBase.position.y = 0.28;
      const counterTop = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.07, 0.84), honeyWood);
      counterTop.position.y = 0.59;
      const trimPanel = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.38, 0.04), softPink);
      trimPanel.position.set(0, 0.28, 0.39);
      group.add(lowerBase, counterTop, trimPanel);

      // Corner showcase wooden pillars + translucent curved/flat glass front & sides
      for (const [cx, cz] of [
        [-0.84, -0.38],
        [0.84, -0.38],
        [-0.84, 0.38],
        [0.84, 0.38],
      ]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.06, 0.07), cream);
        post.position.set(cx, 1.14, cz);
        group.add(post);
      }
      const glassFront = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.98, 0.03), glassMat('#F0F9FF', 0.26));
      glassFront.position.set(0, 1.14, 0.38);
      const glassTop = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.04, 0.8), glassMat('#F0F9FF', 0.3));
      glassTop.position.set(0, 1.66, 0);
      group.add(glassFront, glassTop);

      // Two interior glass/wood shelves loaded with miniature patisserie treats!
      for (const sy of [0.94, 1.3]) {
        const sh = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.035, 0.64), honeyWood);
        sh.position.set(0, sy, -0.02);
        group.add(sh);
      }

      // Shelf 1: Layered strawberry sakura shortcake + golden honey pancake stack + glass cloche
      const cakeBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.16, 16), cream);
      cakeBase.position.set(-0.48, 1.04, 0.04);
      const cakeIcing = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.185, 0.04, 16), pink);
      cakeIcing.position.set(-0.48, 1.12, 0.04);
      const cakeBerry = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), glossy('#DC5D78', 0.2));
      cakeBerry.position.set(-0.48, 1.17, 0.04);
      const cloche = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
        glassMat('#FFFFFF', 0.32)
      );
      cloche.position.set(-0.48, 0.96, 0.04);
      group.add(cakeBase, cakeIcing, cakeBerry, cloche);

      // Pastel macarons tower on center
      const macCols = [pink, butter, lavender, softPink];
      macCols.forEach((mc, i) => {
        const mac = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 14), mc);
        mac.position.set(0.06 + (i % 2) * 0.14 - 0.06, 0.99 + Math.floor(i / 2) * 0.06, 0.04);
        group.add(mac);
      });

      // Sakura tea jars on upper shelf
      const jarCols = [pink, lavender, butter, sage];
      jarCols.forEach((jc, idx) => {
        const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.09, 0.18, 12), jc);
        jar.position.set(-0.52 + idx * 0.34, 1.41, 0.02);
        const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.092, 0.04, 12), brass);
        lid.position.set(-0.52 + idx * 0.34, 1.52, 0.02);
        group.add(jar, lid);
      });

      // Scalloped boutique pink & cream café awning strip across the top front!
      for (let i = 0; i < 6; i++) {
        const aw = new THREE.Mesh(
          new THREE.BoxGeometry(0.29, 0.16, 0.24),
          i % 2 === 0 ? pink : cream
        );
        aw.position.set(-0.725 + i * 0.29, 1.72, 0.38);
        aw.rotation.x = 0.35;
        group.add(aw);
      }

      // Warm boutique vitrine showcase light strip inside
      const strip = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.03, 0.04), warmGlow);
      strip.position.set(0, 1.61, 0.24);
      strip.userData.nightGlow = true;
      const caseLight = new THREE.PointLight('#FFD28A', 0, 8.5, 1.6);
      caseLight.position.set(0, 1.35, 0.25);
      caseLight.userData.nightPointLight = true;
      group.add(strip, caseLight);
      break;
    }
  }

  enableShadows(group);
  return group;
}
