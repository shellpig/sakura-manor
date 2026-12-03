import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ITEMS } from '../catalog';
import { createFurnitureModel } from './furniture';

const THUMB_SIZE = 240;

const thumbnailCache = new Map<string, string>();
const listeners = new Set<() => void>();
const pendingIds = new Set<string>();
let flushScheduled = false;

export function isPlaceableFurniture(itemId: string): boolean {
  const cat = ITEMS[itemId]?.category;
  return cat === 'outdoor_facility' || cat === 'indoor_furniture';
}

export function getCachedFurnitureThumbnail(itemId: string): string | null {
  return thumbnailCache.get(itemId) ?? null;
}

function createSoftShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(92, 66, 56, 0.28)');
  grad.addColorStop(0.55, 'rgba(92, 66, 56, 0.12)');
  grad.addColorStop(1, 'rgba(92, 66, 56, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function disposeObjectTree(obj: THREE.Object3D) {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.geometry?.dispose();
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if (!m) continue;
        const std = m as THREE.MeshStandardMaterial;
        std.map?.dispose();
        m.dispose();
      }
    }
  });
}

function computeMeshBounds(root: THREE.Object3D): THREE.Box3 {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const meshBox = new THREE.Box3();
  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh && mesh.geometry) {
      mesh.geometry.computeBoundingBox();
      if (mesh.geometry.boundingBox) {
        meshBox.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld);
        box.union(meshBox);
      }
    }
  });
  return box;
}

/**
 * Renders a batch of uncached 3D furniture models in ONE temporary offscreen WebGL context,
 * caches static PNG data URLs, and immediately disposes the WebGL context to avoid GPU leaks.
 */
export function renderFurnitureThumbnails(itemIds: string[]): void {
  const toRender = itemIds.filter((id) => isPlaceableFurniture(id) && !thumbnailCache.has(id));
  if (toRender.length === 0) return;

  let renderer: THREE.WebGLRenderer | null = null;
  let envTex: THREE.Texture | null = null;
  let shadowTex: THREE.CanvasTexture | null = null;

  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
      powerPreference: 'low-power',
    });
    renderer.setSize(THUMB_SIZE, THUMB_SIZE, false);
    renderer.setPixelRatio(1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.42;
    pmrem.dispose();

    // Warm storybook studio 3-point lighting
    const hemi = new THREE.HemisphereLight('#FFF8F2', '#C9B1A2', 0.92);
    hemi.position.set(0, 10, 0);
    scene.add(hemi);

    const key = new THREE.DirectionalLight('#FFF6EA', 1.48);
    key.position.set(5.5, 9.5, 7.5);
    scene.add(key);

    const rim = new THREE.DirectionalLight('#F9CEDB', 0.58);
    rim.position.set(-6.5, 5.0, -4.5);
    scene.add(rim);

    shadowTex = createSoftShadowTexture();
    const shadowGeo = new THREE.PlaneGeometry(1, 1);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    });
    const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    scene.add(shadowPlane);

    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);

    const corners = Array.from({ length: 8 }, () => new THREE.Vector3());
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();

    for (const itemId of toRender) {
      const model = createFurnitureModel(itemId);

      // Calibrate embedded lights & night-glow accents so lanterns/fireplaces look cozy in catalog
      model.traverse((child) => {
        if ((child as THREE.Light).isLight) {
          const light = child as THREE.PointLight;
          light.intensity = light.userData?.flickerLight ? 1.15 : 0.45;
        }
        if ((child as THREE.Mesh).isMesh && child.userData?.nightGlow) {
          const mat = (child as THREE.Mesh).material;
          if (mat instanceof THREE.MeshStandardMaterial) {
            mat.emissiveIntensity = 0.95;
          }
        }
      });

      scene.add(model);

      const bounds = computeMeshBounds(model);
      if (bounds.isEmpty()) {
        scene.remove(model);
        disposeObjectTree(model);
        continue;
      }

      bounds.getSize(size);
      bounds.getCenter(center);

      // Position soft contact shadow right beneath model base
      const footprint = Math.max(size.x, size.z) * 1.15;
      shadowPlane.scale.set(footprint, footprint, 1);
      shadowPlane.position.set(center.x, bounds.min.y - 0.008, center.z);
      // Hide extra shadow disk under flat rugs so rug tassels stay crisp
      const isVeryFlat = size.y < Math.max(size.x, size.z) * 0.22;
      shadowPlane.visible = !isVeryFlat;

      // Choose an inviting 3/4 isometric studio angle facing the front (+Z) of furniture
      const camDir = isVeryFlat
        ? new THREE.Vector3(0.36, 0.98, 0.68).normalize()
        : new THREE.Vector3(0.62, 0.52, 0.88).normalize();

      const camDist = Math.max(size.length(), 2.0) * 3.2;
      camera.position.copy(center).addScaledVector(camDir, camDist);
      camera.lookAt(center);
      camera.updateMatrixWorld(true);

      // Project all 8 bounding-box corners into camera space for tight, unclipped framing
      const { min, max } = bounds;
      corners[0].set(min.x, min.y, min.z);
      corners[1].set(min.x, min.y, max.z);
      corners[2].set(min.x, max.y, min.z);
      corners[3].set(min.x, max.y, max.z);
      corners[4].set(max.x, min.y, min.z);
      corners[5].set(max.x, min.y, max.z);
      corners[6].set(max.x, max.y, min.z);
      corners[7].set(max.x, max.y, max.z);

      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const c of corners) {
        c.applyMatrix4(camera.matrixWorldInverse);
        if (c.x < minX) minX = c.x;
        if (c.x > maxX) maxX = c.x;
        if (c.y < minY) minY = c.y;
        if (c.y > maxY) maxY = c.y;
      }

      const spanX = Math.max(0.2, maxX - minX);
      const spanY = Math.max(0.2, maxY - minY);
      const halfExtent = Math.max(spanX, spanY) * 0.5 * 1.16;
      const midX = (minX + maxX) * 0.5;
      const midY = (minY + maxY) * 0.5;

      camera.left = midX - halfExtent;
      camera.right = midX + halfExtent;
      camera.top = midY + halfExtent;
      camera.bottom = midY - halfExtent;
      camera.near = 0.05;
      camera.far = camDist * 4;
      camera.updateProjectionMatrix();

      renderer.render(scene, camera);
      const dataUrl = renderer.domElement.toDataURL('image/png');
      thumbnailCache.set(itemId, dataUrl);

      scene.remove(model);
      disposeObjectTree(model);
    }

    shadowGeo.dispose();
    shadowMat.dispose();
  } catch {
    // Gracefully keep icon fallback if WebGL context is unavailable
  } finally {
    envTex?.dispose();
    shadowTex?.dispose();
    if (renderer) {
      const gl = renderer.getContext();
      renderer.dispose();
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  }
}

function scheduleFlush() {
  if (flushScheduled) return;
  flushScheduled = true;
  window.setTimeout(() => {
    flushScheduled = false;
    if (pendingIds.size === 0) return;
    const batch = Array.from(pendingIds);
    pendingIds.clear();
    renderFurnitureThumbnails(batch);
    for (const cb of listeners) {
      cb();
    }
  }, 16);
}

/**
 * React hook returning a cached static PNG snapshot of a 3D outdoor facility or indoor furniture item.
 * Batches concurrent requests across all visible cards into a single temporary WebGL snapshot pass.
 */
export function useFurnitureThumbnail(itemId: string): string | null {
  const placeable = isPlaceableFurniture(itemId);
  const [url, setUrl] = useState<string | null>(() =>
    placeable ? thumbnailCache.get(itemId) ?? null : null
  );

  useEffect(() => {
    if (!placeable) {
      setUrl(null);
      return;
    }
    const existing = thumbnailCache.get(itemId);
    if (existing) {
      setUrl(existing);
      return;
    }

    const onUpdate = () => {
      const ready = thumbnailCache.get(itemId);
      if (ready) {
        setUrl(ready);
      }
    };

    listeners.add(onUpdate);
    pendingIds.add(itemId);
    scheduleFlush();

    return () => {
      listeners.delete(onUpdate);
    };
  }, [itemId, placeable]);

  return url;
}
