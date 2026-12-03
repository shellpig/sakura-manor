import * as THREE from 'three';

export interface ProceduralTextures {
  grassMap: THREE.CanvasTexture;
  woodFloorMap: THREE.CanvasTexture;
  wallPlasterMap: THREE.CanvasTexture;
  cobbleMap: THREE.CanvasTexture;
  roofTileMap: THREE.CanvasTexture;
  limestoneMap: THREE.CanvasTexture;
  marbleFloorMap: THREE.CanvasTexture;
  basementStoneMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  petalSpriteMap: THREE.CanvasTexture;
  dispose(): void;
}

function createCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  const aniso = Math.max(1, Math.min(maxAnisotropy, 8));

  // 1. Rich Pastel Matcha-Sage Meadow Grass with clover tufts & sakura petals
  const [grassC, gCtx] = createCanvas(512);
  gCtx.fillStyle = '#89A472';
  gCtx.fillRect(0, 0, 512, 512);

  // Soft painterly moss & sunlit patches
  for (let i = 0; i < 75; i++) {
    const x = (i * 97 + 19) % 512;
    const y = (i * 173 + 31) % 512;
    const r = 28 + (i % 52);
    const grad = gCtx.createRadialGradient(x, y, 2, x, y, r);
    grad.addColorStop(
      0,
      i % 3 === 0 ? 'rgba(110, 138, 88, 0.34)' : 'rgba(165, 190, 136, 0.28)'
    );
    grad.addColorStop(1, 'rgba(137, 164, 114, 0)');
    gCtx.fillStyle = grad;
    gCtx.beginPath();
    gCtx.arc(x, y, r, 0, Math.PI * 2);
    gCtx.fill();
  }

  // Woodblock paper grain & tiny grass blades
  for (let i = 0; i < 750; i++) {
    const x = (i * 313 + 17) % 512;
    const y = (i * 197 + 43) % 512;
    gCtx.fillStyle =
      i % 3 === 0 ? 'rgba(90, 116, 70, 0.34)' : 'rgba(182, 204, 154, 0.28)';
    gCtx.fillRect(x, y, 3, 2);
  }

  // Little grass blade V-tufts for crisp ground scale readability
  gCtx.strokeStyle = 'rgba(79, 104, 62, 0.42)';
  gCtx.lineWidth = 2;
  for (let i = 0; i < 55; i++) {
    const x = (i * 127 + 41) % 490 + 10;
    const y = (i * 211 + 29) % 490 + 10;
    gCtx.beginPath();
    gCtx.moveTo(x - 4, y - 5);
    gCtx.lineTo(x, y);
    gCtx.lineTo(x + 4, y - 6);
    gCtx.stroke();
  }

  // Scattered tiny sakura petals on the ground
  for (let i = 0; i < 40; i++) {
    const x = (i * 149 + 23) % 512;
    const y = (i * 251 + 67) % 512;
    gCtx.save();
    gCtx.translate(x, y);
    gCtx.rotate((i * 1.1) % Math.PI);
    gCtx.fillStyle =
      i % 2 === 0 ? 'rgba(241, 164, 184, 0.85)' : 'rgba(255, 224, 232, 0.82)';
    gCtx.beginPath();
    gCtx.ellipse(0, 0, 4.8, 2.6, 0, 0, Math.PI * 2);
    gCtx.fill();
    gCtx.restore();
  }
  const grassMap = finalizeTexture(grassC, aniso, 14, 14);

  // 2. Warm Honey-Oak Cottage Wooden Floor Planks
  const [woodC, wCtx] = createCanvas(512);
  wCtx.fillStyle = '#C69E7B';
  wCtx.fillRect(0, 0, 512, 512);
  const plankCount = 8;
  const plankH = 512 / plankCount;
  for (let p = 0; p < plankCount; p++) {
    const y = p * plankH;
    const shade = p % 2 === 0 ? '#CAA380' : '#BC926E';
    wCtx.fillStyle = shade;
    wCtx.fillRect(0, y, 512, plankH - 2);

    // Subtle wood grain lines
    wCtx.strokeStyle = 'rgba(116, 78, 52, 0.24)';
    wCtx.lineWidth = 1.5;
    for (let g = 0; g < 6; g++) {
      wCtx.beginPath();
      const gy = y + 8 + g * 9;
      wCtx.moveTo(0, gy);
      wCtx.bezierCurveTo(
        170,
        gy + (g % 2 ? 3 : -3),
        340,
        gy + (g % 2 ? -2 : 2),
        512,
        gy
      );
      wCtx.stroke();
    }

    // Plank seam
    wCtx.fillStyle = 'rgba(98, 66, 44, 0.42)';
    wCtx.fillRect(0, y + plankH - 2, 512, 2);

    // Cross joint
    const jointX = ((p * 183 + 90) % 420) + 40;
    wCtx.fillRect(jointX, y, 2, plankH);
  }
  const woodFloorMap = finalizeTexture(woodC, aniso, 3, 3);

  // 3. Warm Cream-Peach Sakura Wall Plaster
  const [wallC, wlCtx] = createCanvas(256);
  wlCtx.fillStyle = '#EFE1D2';
  wlCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    const x = (i * 89) % 256;
    const y = (i * 151) % 256;
    wlCtx.fillStyle =
      i % 3 === 0 ? 'rgba(218, 165, 175, 0.18)' : 'rgba(176, 146, 124, 0.16)';
    wlCtx.fillRect(x, y, 4, 3);
  }
  const wallPlasterMap = finalizeTexture(wallC, aniso, 2, 2);

  // 4. Warm Biscuit-Rose Cobblestone Garden Path
  const [cobC, cCtx] = createCanvas(256);
  cCtx.fillStyle = '#A68E7E';
  cCtx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 4; r++) {
    for (let col = 0; col < 4; col++) {
      const cx = col * 64 + (r % 2 === 0 ? 18 : 34);
      const cy = r * 64 + 32;
      cCtx.fillStyle = (r + col) % 2 === 0 ? '#DFC9B6' : '#D9B9AE';
      cCtx.beginPath();
      cCtx.roundRect(cx - 24, cy - 22, 48, 44, 14);
      cCtx.fill();
      cCtx.strokeStyle = 'rgba(118, 92, 78, 0.45)';
      cCtx.lineWidth = 2.5;
      cCtx.stroke();
    }
  }
  const cobbleMap = finalizeTexture(cobC, aniso, 2, 2);

  // 5. Soft Radial Contact Shadow
  const [shC, sCtx] = createCanvas(128);
  const sGrad = sCtx.createRadialGradient(64, 64, 6, 64, 64, 58);
  sGrad.addColorStop(0, 'rgba(54, 42, 34, 0.58)');
  sGrad.addColorStop(0.55, 'rgba(54, 42, 34, 0.30)');
  sGrad.addColorStop(1, 'rgba(54, 42, 34, 0)');
  sCtx.fillStyle = sGrad;
  sCtx.fillRect(0, 0, 128, 128);
  const contactShadowMap = new THREE.CanvasTexture(shC);
  contactShadowMap.colorSpace = THREE.SRGBColorSpace;

  // 6. Soft Sakura Petal Particle Sprite
  const [ptC, pCtx] = createCanvas(64);
  pCtx.clearRect(0, 0, 64, 64);
  pCtx.save();
  pCtx.translate(32, 32);
  pCtx.fillStyle = '#F7BAC8';
  pCtx.beginPath();
  pCtx.moveTo(0, -22);
  pCtx.bezierCurveTo(18, -16, 20, 12, 0, 22);
  pCtx.bezierCurveTo(-20, 12, -18, -16, 0, -22);
  pCtx.fill();
  pCtx.fillStyle = '#FFE8EE';
  pCtx.beginPath();
  pCtx.ellipse(0, 2, 7, 10, 0, 0, Math.PI * 2);
  pCtx.fill();
  pCtx.restore();
  const petalSpriteMap = new THREE.CanvasTexture(ptC);
  petalSpriteMap.colorSpace = THREE.SRGBColorSpace;

  // 7. Scalloped French Rose-Berry Slate Roof Shingles
  const [rfC, rCtx] = createCanvas(256);
  rCtx.fillStyle = '#B8637A';
  rCtx.fillRect(0, 0, 256, 256);
  const shingleRows = 8;
  const shingleCols = 8;
  const rowH = 256 / shingleRows;
  const colW = 256 / shingleCols;
  const shingleShades = ['#CE768D', '#C56B83', '#D47F96', '#BC637B', '#CA728A'];
  for (let row = 0; row < shingleRows; row++) {
    const y = row * rowH;
    const xOff = (row % 2) * (colW * 0.5);
    for (let col = -1; col <= shingleCols; col++) {
      const x = col * colW + xOff;
      rCtx.fillStyle = shingleShades[(row * 3 + col + 8) % shingleShades.length];
      rCtx.beginPath();
      rCtx.moveTo(x, y);
      rCtx.lineTo(x + colW, y);
      rCtx.lineTo(x + colW, y + rowH * 0.62);
      rCtx.quadraticCurveTo(x + colW * 0.5, y + rowH * 1.12, x, y + rowH * 0.62);
      rCtx.closePath();
      rCtx.fill();
      // Subtle lower shadow edge & top highlight for dimensional tiles
      rCtx.strokeStyle = 'rgba(98, 42, 58, 0.36)';
      rCtx.lineWidth = 1.6;
      rCtx.stroke();
      rCtx.fillStyle = 'rgba(255, 232, 238, 0.16)';
      rCtx.fillRect(x + 3, y + 2, colW - 6, 3);
    }
  }
  const roofTileMap = finalizeTexture(rfC, aniso, 3, 2);

  // 8. Warm French Chateau Limestone Ashlar Masonry
  const [lmC, lCtx] = createCanvas(256);
  lCtx.fillStyle = '#F5EAE0';
  lCtx.fillRect(0, 0, 256, 256);
  const stoneRows = 8;
  const sRowH = 256 / stoneRows;
  for (let row = 0; row < stoneRows; row++) {
    const y = row * sRowH;
    const cols = 4;
    const sColW = 256 / cols;
    const xOff = (row % 2) * (sColW * 0.5);
    for (let col = -1; col <= cols; col++) {
      const x = col * sColW + xOff;
      const tint = (row + col) % 3 === 0 ? '#F7EDE3' : (row + col) % 3 === 1 ? '#F2E5D8' : '#EFE0D2';
      lCtx.fillStyle = tint;
      lCtx.fillRect(x + 1, y + 1, sColW - 2, sRowH - 2);
      lCtx.strokeStyle = 'rgba(166, 144, 128, 0.24)';
      lCtx.lineWidth = 1.2;
      lCtx.strokeRect(x + 0.5, y + 0.5, sColW - 1, sRowH - 1);
    }
  }
  const limestoneMap = finalizeTexture(lmC, aniso, 2, 2);

  // 9. Polished European Cream & Blush-Marble Checkerboard Floor (for Grand Hall)
  const [mbC, mCtx] = createCanvas(512);
  mCtx.fillStyle = '#F7EFE6';
  mCtx.fillRect(0, 0, 512, 512);
  const tileN = 4;
  const tileSz = 512 / tileN;
  for (let r = 0; r < tileN; r++) {
    for (let c = 0; c < tileN; c++) {
      const isAlt = (r + c) % 2 === 1;
      mCtx.fillStyle = isAlt ? '#EADCD5' : '#FAF3EC';
      mCtx.fillRect(c * tileSz, r * tileSz, tileSz, tileSz);
      // Soft diagonal marble veining
      mCtx.strokeStyle = isAlt
        ? 'rgba(182, 148, 138, 0.22)'
        : 'rgba(208, 184, 162, 0.24)';
      mCtx.lineWidth = 2;
      mCtx.beginPath();
      const ox = c * tileSz;
      const oy = r * tileSz;
      mCtx.moveTo(ox + 10, oy + tileSz * 0.25);
      mCtx.bezierCurveTo(
        ox + tileSz * 0.4,
        oy + tileSz * 0.45,
        ox + tileSz * 0.65,
        oy + tileSz * 0.2,
        ox + tileSz - 8,
        oy + tileSz * 0.78
      );
      mCtx.stroke();
      // Subtle inlaid gold-cream grout bevel
      mCtx.strokeStyle = 'rgba(196, 168, 134, 0.38)';
      mCtx.lineWidth = 2;
      mCtx.strokeRect(ox + 1, oy + 1, tileSz - 2, tileSz - 2);
    }
  }
  const marbleFloorMap = finalizeTexture(mbC, aniso, 3, 4);

  // 10. Mysterious Chateau Subterranean Slate & Ashlar Flagstone (for B1 Basement)
  const [bsC, bCtx] = createCanvas(512);
  bCtx.fillStyle = '#2B2B3C';
  bCtx.fillRect(0, 0, 512, 512);
  const bRows = 8;
  const bCols = 4;
  const bRowH = 512 / bRows;
  const bColW = 512 / bCols;
  const slateShades = ['#3B3B50', '#343448', '#434157', '#383A4E', '#2F3042'];
  for (let r = 0; r < bRows; r++) {
    const y = r * bRowH;
    const xOff = (r % 2) * (bColW * 0.5);
    for (let c = -1; c <= bCols; c++) {
      const x = c * bColW + xOff;
      bCtx.fillStyle = slateShades[(r * 3 + c + 12) % slateShades.length];
      bCtx.fillRect(x + 3, y + 3, bColW - 6, bRowH - 6);
      // Subtle stone grain & pale mineral fleck
      bCtx.fillStyle = 'rgba(176, 174, 214, 0.08)';
      bCtx.fillRect(x + 6, y + 5, bColW - 14, 4);
      bCtx.strokeStyle = 'rgba(18, 18, 28, 0.58)';
      bCtx.lineWidth = 2.5;
      bCtx.strokeRect(x + 2, y + 2, bColW - 4, bRowH - 4);
    }
  }
  const basementStoneMap = finalizeTexture(bsC, aniso, 4, 3);

  return {
    grassMap,
    woodFloorMap,
    wallPlasterMap,
    cobbleMap,
    roofTileMap,
    limestoneMap,
    marbleFloorMap,
    basementStoneMap,
    contactShadowMap,
    petalSpriteMap,
    dispose() {
      grassMap.dispose();
      woodFloorMap.dispose();
      wallPlasterMap.dispose();
      cobbleMap.dispose();
      roofTileMap.dispose();
      limestoneMap.dispose();
      marbleFloorMap.dispose();
      basementStoneMap.dispose();
      contactShadowMap.dispose();
      petalSpriteMap.dispose();
    },
  };
}
