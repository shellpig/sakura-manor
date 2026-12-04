import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ANIMAL_ORDER, ANIMALS, ITEMS } from '../catalog';
import type {
  AnimalId,
  EstateSaveState,
  MapId,
  NearbyInteractable,
  PlacedItem,
  ProjectedBubble,
  TimeOfDay,
} from '../types';
import {
  buildEnvironments,
  clampOutdoorPosition,
  isOutdoorBuildCellValid,
  type EnvironmentHandles,
} from './environments';
import {
  clampIndoorPosition,
  getIndoorRoomName,
  getRandomIndoorWanderPoint,
  isIndoorBuildCellValid,
  setHiddenPresetIds,
} from './manorInterior';
import {
  createAnimalModel,
  createFurnitureModel,
  createPlayerModel,
  type AnimalRig,
  type PlayerRig,
} from './models';
import { createProceduralTextures, type ProceduralTextures } from './textures';

export interface BuildModeConfig {
  active: boolean;
  mode: 'place' | 'rotate' | 'remove';
  selectedItemId: string | null;
  rotation: number; // 0..3
}

export interface EngineCallbacks {
  onAnimalClick: (animalId: AnimalId) => void;
  onPortalClick: (targetMap: MapId, targetSpawn?: { x: number; z: number }) => void;
  onWorkbenchClick: () => void;
  onPlaceItem: (itemId: string, gridX: number, gridZ: number, rotation: number) => void;
  onRotatePlacedItem: (instanceId: string) => void;
  onRotatePreview: () => void;
  onRemovePlacedItem: (instanceId: string) => void;
  onRemovePresetItem: (presetId: string) => void;
  onHudUpdate: (
    bubbles: ProjectedBubble[],
    nearby: NearbyInteractable | null,
    roomName: string
  ) => void;
  onPlayerPosChange: (mapId: MapId, x: number, z: number) => void;
  onContextLost?: (lost: boolean) => void;
}

const GRID_STEP = 1.5;

interface LightingPreset {
  bg: string;
  keyColor: string;
  keyIntensity: number;
  keyOffset: [number, number, number];
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  rimColor: string;
  rimIntensity: number;
  envIntensity: number;
  exposure: number;
  glowIntensity: number;
  windowColor: string;
  windowEmissiveIntensity: number;
  nightLightIntensity: number;
  playerAuraIntensity: number;
}

const LIGHTING_PRESETS: Record<TimeOfDay, LightingPreset> = {
  morning: {
    bg: '#E8D6D5',
    keyColor: '#FFE8D8',
    keyIntensity: 1.08,
    keyOffset: [14, 21, 12],
    hemiSky: '#F7D8E2',
    hemiGround: '#5F7350',
    hemiIntensity: 0.52,
    rimColor: '#F0B6C6',
    rimIntensity: 0.28,
    envIntensity: 0.28,
    exposure: 0.95,
    glowIntensity: 0.12,
    windowColor: '#7DA8C9',
    windowEmissiveIntensity: 0.0,
    nightLightIntensity: 0.0,
    playerAuraIntensity: 0.0,
  },
  noon: {
    // Blazing golden-yellow midday sunshine under a vivid clear blue sky
    bg: '#6CC0F5',
    keyColor: '#FFE173',
    keyIntensity: 1.82,
    keyOffset: [9, 28, 9],
    hemiSky: '#78C6FF',
    hemiGround: '#A5B85A',
    hemiIntensity: 0.68,
    rimColor: '#FFE784',
    rimIntensity: 0.48,
    envIntensity: 0.36,
    exposure: 1.08,
    glowIntensity: 0.0,
    windowColor: '#4A9EE0',
    windowEmissiveIntensity: 0.0,
    nightLightIntensity: 0.0,
    playerAuraIntensity: 0.0,
  },
  sunset: {
    // Rich golden-amber & coral-violet twilight dusk
    bg: '#D47B63',
    keyColor: '#FF8440',
    keyIntensity: 1.35,
    keyOffset: [22, 10, 14],
    hemiSky: '#E68A74',
    hemiGround: '#4A3A56',
    hemiIntensity: 0.44,
    rimColor: '#FFAA62',
    rimIntensity: 0.68,
    envIntensity: 0.2,
    exposure: 0.94,
    glowIntensity: 1.15,
    windowColor: '#FFD685',
    windowEmissiveIntensity: 1.15,
    nightLightIntensity: 1.4,
    playerAuraIntensity: 0.35,
  },
  night: {
    // Deep dark starry midnight illuminated by warm glowing lamps
    bg: '#111528',
    keyColor: '#7A96DC',
    keyIntensity: 0.24,
    keyOffset: [-12, 20, -10],
    hemiSky: '#232B52',
    hemiGround: '#0F1220',
    hemiIntensity: 0.22,
    rimColor: '#8CA4E6',
    rimIntensity: 0.24,
    envIntensity: 0.06,
    exposure: 0.88,
    glowIntensity: 2.35,
    windowColor: '#FFE29C',
    windowEmissiveIntensity: 2.0,
    nightLightIntensity: 4.2,
    playerAuraIntensity: 1.35,
  },
};

const INDOOR_BG_DAY = '#D9CCC0';
const INDOOR_BG_SUNSET = '#A88276';
const INDOOR_BG_NIGHT = '#0D0F1C';
const BASEMENT_BG = '#0B0B16';

// Pre-allocated math helpers outside animation loop (zero GC churn)
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _vec3C = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _colorA = new THREE.Color();
const _colorB = new THREE.Color();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

interface HeartParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface AnimalAgent {
  rig: AnimalRig;
  x: number;
  z: number;
  rotY: number;
  targetX: number;
  targetZ: number;
  waitTimer: number;
  hopPhase: number;
}

export class EstateEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private environmentTarget: THREE.WebGLRenderTarget | null = null;
  private camera: THREE.OrthographicCamera;
  private textures: ProceduralTextures;
  private env: EnvironmentHandles;

  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private playerLanternLight: THREE.PointLight;
  private curKeyOffset = new THREE.Vector3(14, 21, 12);
  private placedGlowMaterials = new Set<THREE.MeshStandardMaterial>();
  private placedPointLights = new Set<THREE.PointLight>();
  private spinBlades = new Set<THREE.Object3D>();
  private flickerLights = new Set<THREE.PointLight>();

  private playerRig: PlayerRig;
  private playerPos = new THREE.Vector3(0, 0, -4.2);
  private playerRotY = 0;
  private walkTarget: THREE.Vector3 | null = null;
  private walkMarker: THREE.Mesh;
  private walkCycle = 0;

  private animalAgents: Record<AnimalId, AnimalAgent>;
  private placedGroupsByMap: Record<MapId, THREE.Group> = {
    outdoor: new THREE.Group(),
    indoor: new THREE.Group(),
    indoor_2f: new THREE.Group(),
    indoor_b1: new THREE.Group(),
  };
  private placedMeshes = new Map<string, { group: THREE.Group; data: PlacedItem }>();

  private buildGridsByMap: Record<MapId, THREE.GridHelper>;
  private ghostGroup: THREE.Group | null = null;
  private ghostItemId: string | null = null;
  private ghostGridX = 0;
  private ghostGridZ = 0;
  private ghostValid = false;

  private heartParticles: HeartParticle[] = [];
  private heartGeo = new THREE.SphereGeometry(0.11, 8, 8);

  private activeMap: MapId = 'outdoor';
  private timeOfDay: TimeOfDay = 'morning';
  private buildConfig: BuildModeConfig = {
    active: false,
    mode: 'place',
    selectedItemId: null,
    rotation: 0,
  };
  private latestState: EstateSaveState;

  private moveKeys = new Set<'up' | 'down' | 'left' | 'right'>();
  private joystickVec = new THREE.Vector2(0, 0);
  private frustumSize = 14.5;
  private targetFrustumSize = 14.5;
  private focusTargetId: 'player' | AnimalId | null = null;
  private cameraTarget = new THREE.Vector3(0, 0.7, -4.2);

  private raycaster = new THREE.Raycaster();
  private pointerNDC = new THREE.Vector2();
  private pointerDownPos = new THREE.Vector2();
  private lastHoverCheck = 0;

  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;
  private lastPosSave = 0;
  private nearbyCache: NearbyInteractable | null = null;
  private bubbleDomMap: Map<string, HTMLElement> | null = null;
  private lastBubbleMetaSig = '';
  private lastNearbySig = '';
  private lastRoomName = '';
  private lastPlayerCosmeticKey = '';
  private lastAnimalCosmeticKeys: Partial<Record<AnimalId, string>> = {};

  constructor(
    container: HTMLElement,
    initialState: EstateSaveState,
    callbacks: EngineCallbacks
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.latestState = initialState;
    this.activeMap = initialState.activeMap;
    this.timeOfDay = initialState.timeOfDay;

    // Detect software WebGL strictly via GPU renderer string
    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.94;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.tabIndex = 0;
    this.renderer.domElement.style.outline = 'none';
    container.appendChild(this.renderer.domElement);

    // Scene & Calibrated Environment IBL
    this.scene = new THREE.Scene();
    const initBg = new THREE.Color(LIGHTING_PRESETS[this.timeOfDay].bg);
    this.scene.background = initBg.clone();
    // Linear fog starting past the expanded 4x garden so foreground stays crisp
    this.scene.fog = new THREE.Fog(initBg.getHex(), 56, 108);

    this.rebuildEnvironment();
    this.scene.environmentIntensity = 0.28;

    // 45-degree Orthographic Camera
    const aspect =
      (container.clientWidth || window.innerWidth) /
      Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.OrthographicCamera(
      (-this.frustumSize * aspect) / 2,
      (this.frustumSize * aspect) / 2,
      this.frustumSize / 2,
      -this.frustumSize / 2,
      0.1,
      140
    );

    // 3-Point Pastel Lighting Rig
    const p = LIGHTING_PRESETS[this.timeOfDay];
    this.hemiLight = new THREE.HemisphereLight(p.hemiSky, p.hemiGround, p.hemiIntensity);
    this.hemiLight.position.set(0, 30, 0);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(p.keyColor, p.keyIntensity);
    this.keyLight.position.set(14, 22, 12);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.width = 1024;
    this.keyLight.shadow.mapSize.height = 1024;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 60;
    const d = 16;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    this.rimLight = new THREE.DirectionalLight(p.rimColor, p.rimIntensity);
    this.rimLight.position.set(-14, 10, -12);
    this.scene.add(this.rimLight);

    // Soft warm lantern aura following the player at dusk & starry night
    this.playerLanternLight = new THREE.PointLight('#FFC97A', p.playerAuraIntensity, 11.5, 1.35);
    this.playerLanternLight.position.set(0.85, 3.35, -3.25);
    this.scene.add(this.playerLanternLight);
    this.curKeyOffset.set(...p.keyOffset);

    // Textures & Dual Environments
    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.env = buildEnvironments(this.textures);
    const isDayStart = this.timeOfDay === 'morning' || this.timeOfDay === 'noon';
    for (const mat of this.env.dayNightWindows) {
      mat.color.set(p.windowColor);
      mat.emissiveIntensity = mat.transparent
        ? p.windowEmissiveIntensity * 0.55
        : p.windowEmissiveIntensity;
      mat.metalness = isDayStart ? (mat.transparent ? 0.3 : 0.44) : 0.08;
    }
    for (const mat of this.env.nightGlowMaterials) {
      mat.emissiveIntensity = p.glowIntensity;
    }
    this.env.outdoorGroup.add(this.placedGroupsByMap.outdoor);
    this.env.indoor1fGroup.add(this.placedGroupsByMap.indoor);
    this.env.indoor2fGroup.add(this.placedGroupsByMap.indoor_2f);
    this.env.indoorB1Group.add(this.placedGroupsByMap.indoor_b1);
    this.scene.add(
      this.env.outdoorGroup,
      this.env.indoor1fGroup,
      this.env.indoor2fGroup,
      this.env.indoorB1Group
    );

    // Build grids per map (ODD divisions at x=0,z=0 so cell borders sit at ±0.75, ±2.25...
    // and every placed item at (gx * 1.5, gz * 1.5) sits dead-center inside its grid square!)
    const buildGridOutdoor = new THREE.GridHelper(53 * GRID_STEP, 53, 0xe08294, 0xf2c6d0);
    buildGridOutdoor.position.set(0, 0.06, 0);
    buildGridOutdoor.visible = false;
    this.env.outdoorGroup.add(buildGridOutdoor);

    const buildGrid1f = new THREE.GridHelper(19 * GRID_STEP, 19, 0xe08294, 0xdec4b0);
    buildGrid1f.position.set(0, 0.06, 0);
    buildGrid1f.visible = false;
    this.env.indoor1fGroup.add(buildGrid1f);

    const buildGrid2f = new THREE.GridHelper(28.5, 19, 0xe08294, 0xdec4b0);
    buildGrid2f.position.set(0, 0.06, 0);
    buildGrid2f.visible = false;
    this.env.indoor2fGroup.add(buildGrid2f);

    const buildGridB1 = new THREE.GridHelper(25.5, 17, 0x9b85ff, 0x625d88);
    buildGridB1.position.set(0, 0.06, 0);
    buildGridB1.visible = false;
    this.env.indoorB1Group.add(buildGridB1);

    this.buildGridsByMap = {
      outdoor: buildGridOutdoor,
      indoor: buildGrid1f,
      indoor_2f: buildGrid2f,
      indoor_b1: buildGridB1,
    };

    // Click-to-walk ground marker
    this.walkMarker = new THREE.Mesh(
      new THREE.RingGeometry(0.22, 0.36, 20),
      new THREE.MeshBasicMaterial({
        color: '#E08294',
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
      })
    );
    this.walkMarker.rotation.x = -Math.PI / 2;
    this.walkMarker.position.y = 0.06;
    this.walkMarker.visible = false;
    this.scene.add(this.walkMarker);

    // Chibi Player Rig
    this.playerRig = createPlayerModel(this.textures.contactShadowMap);
    const startPos = initialState.player.posByMap[this.activeMap] ?? { x: 0, z: -4.2 };
    const safeStart = this.clampPosition(startPos.x, startPos.z);
    this.playerPos.set(safeStart.x, 0, safeStart.z);
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.applyCosmetics(initialState.player.equipped);
    this.lastPlayerCosmeticKey = JSON.stringify(initialState.player.equipped);
    this.scene.add(this.playerRig.root);

    // 6 Composite Animal Agents
    const spawnCoords: Record<AnimalId, [number, number]> = {
      remi: [-2.8, -5.2],
      zilan: [4.2, -2.5],
      xixi: [5.5, 4.0],
      senyu: [-2.1, -1.2],
      xingyu: [3.4, -1.8],
      taorong: [-4.6, 3.6],
    };

    const agents = {} as Record<AnimalId, AnimalAgent>;
    for (const id of ANIMAL_ORDER) {
      const rig = createAnimalModel(id, this.textures.contactShadowMap);
      const [sx, sz] = spawnCoords[id];
      rig.root.position.set(sx, 0, sz);
      rig.applyCosmetics(initialState.animals[id].equipped);
      this.lastAnimalCosmeticKeys[id] = JSON.stringify(initialState.animals[id].equipped);
      this.scene.add(rig.root);
      agents[id] = {
        rig,
        x: sx,
        z: sz,
        rotY: 0,
        targetX: sx,
        targetZ: sz,
        waitTimer: 1.5 + Math.random() * 2.5,
        hopPhase: Math.random() * Math.PI * 2,
      };
    }
    this.animalAgents = agents;

    // Sync initial state (maps, placed items, visibility)
    this.syncState(initialState);

    // Initial camera placement
    this.cameraTarget.set(this.playerPos.x, 0.7, this.playerPos.z);
    this.updateCameraTransform();

    // Bind events
    this.bindEvents();

    // Pre-warm shaders on GPU
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.clock.start();
    this.tick();
  }

  public setBubbleDomMap(map: Map<string, HTMLElement>) {
    this.bubbleDomMap = map;
  }

  public syncState(state: EstateSaveState) {
    const mapChanged = this.activeMap !== state.activeMap;
    this.latestState = state;
    this.activeMap = state.activeMap;
    this.timeOfDay = state.timeOfDay;

    this.env.outdoorGroup.visible = this.activeMap === 'outdoor';
    this.env.indoor1fGroup.visible = this.activeMap === 'indoor';
    this.env.indoor2fGroup.visible = this.activeMap === 'indoor_2f';
    this.env.indoorB1Group.visible = this.activeMap === 'indoor_b1';

    // Sync removable preset interior furniture visibility & dynamic obstacles
    const hiddenPresetIds = state.hiddenPresetIds ?? [];
    setHiddenPresetIds(hiddenPresetIds);
    const hiddenPresetSet = new Set(hiddenPresetIds);
    for (const [presetId, obj] of this.env.presetObjects.entries()) {
      obj.visible = !hiddenPresetSet.has(presetId);
    }

    if (mapChanged) {
      const defaultSpawn: Record<MapId, { x: number; z: number }> = {
        outdoor: { x: 0, z: -4.2 },
        indoor: { x: 0, z: 6.2 },
        indoor_2f: { x: -3.75, z: 1.0 },
        indoor_b1: { x: -9.6, z: -2.2 },
      };
      const spawn = state.player.posByMap[this.activeMap] ?? defaultSpawn[this.activeMap];
      const clamped = this.clampPosition(spawn.x, spawn.z);
      this.playerPos.set(clamped.x, 0, clamped.z);
      this.playerRig.root.position.copy(this.playerPos);
      this.walkTarget = null;
      this.walkMarker.visible = false;
      this.cameraTarget.set(this.playerPos.x, 0.7, this.playerPos.z);
      this.lastBubbleMetaSig = '';
      this.lastRoomName = '';
      // Sync build grids visibility if map changed while build mode was active
      for (const m of ['outdoor', 'indoor', 'indoor_2f', 'indoor_b1'] as MapId[]) {
        this.buildGridsByMap[m].visible = this.buildConfig.active && this.activeMap === m;
      }
    }

    // Update player cosmetics only when equipped items change
    const playerCosKey = JSON.stringify(state.player.equipped);
    if (playerCosKey !== this.lastPlayerCosmeticKey) {
      this.lastPlayerCosmeticKey = playerCosKey;
      this.playerRig.applyCosmetics(state.player.equipped);
    }

    // Update animals visibility & cosmetics
    for (const id of ANIMAL_ORDER) {
      const aState = state.animals[id];
      const agent = this.animalAgents[id];
      const visibleInMap = aState.unlocked && aState.currentMap === this.activeMap;
      agent.rig.root.visible = visibleInMap && aState.activity !== 'foraging';
      const animalCosKey = JSON.stringify(aState.equipped);
      if (animalCosKey !== this.lastAnimalCosmeticKeys[id]) {
        this.lastAnimalCosmeticKeys[id] = animalCosKey;
        agent.rig.applyCosmetics(aState.equipped);
      }
      // Keep animal within map bounds if they switched maps
      if (visibleInMap) {
        if (this.activeMap === 'outdoor') {
          const clampedA = clampOutdoorPosition(agent.x, agent.z);
          if (Math.hypot(clampedA.x - agent.x, clampedA.z - agent.z) > 0.05) {
            agent.x = clampedA.x;
            agent.z = clampedA.z;
            agent.targetX = agent.x;
            agent.targetZ = agent.z;
            agent.rig.root.position.set(agent.x, 0, agent.z);
          }
        } else {
          const clampedA = clampIndoorPosition(this.activeMap, agent.x, agent.z);
          if (Math.hypot(clampedA.x - agent.x, clampedA.z - agent.z) > 0.05) {
            agent.x = clampedA.x;
            agent.z = clampedA.z;
            agent.targetX = agent.x;
            agent.targetZ = agent.z;
            agent.rig.root.position.set(agent.x, 0, agent.z);
          }
        }
      }
    }

    // Sync placed items cleanly (add new, remove deleted)
    const wantedIds = new Set(state.placedItems.map((p) => p.instanceId));
    for (const [instId, entry] of this.placedMeshes.entries()) {
      if (!wantedIds.has(instId)) {
        entry.group.traverse((child) => {
          if ((child as THREE.PointLight).isPointLight) {
            this.placedPointLights.delete(child as THREE.PointLight);
            this.flickerLights.delete(child as THREE.PointLight);
          }
          if (child.userData?.spinBlade || child.userData?.spinAxis === 'y') {
            this.spinBlades.delete(child);
          }
          if ((child as THREE.Mesh).isMesh && child.userData?.nightGlow) {
            const mat = (child as THREE.Mesh).material;
            if (mat instanceof THREE.MeshStandardMaterial) {
              this.placedGlowMaterials.delete(mat);
            }
          }
        });
        entry.group.parent?.remove(entry.group);
        this.disposeObject(entry.group);
        this.placedMeshes.delete(instId);
      }
    }
    for (const item of state.placedItems) {
      const existing = this.placedMeshes.get(item.instanceId);
      if (existing) {
        if (existing.data.rotation !== item.rotation) {
          existing.group.rotation.y = (item.rotation * Math.PI) / 2;
          existing.data = item;
        }
        continue;
      }
      {
        const meshGroup = createFurnitureModel(item.itemId);
        meshGroup.position.set(item.gridX * GRID_STEP, 0, item.gridZ * GRID_STEP);
        meshGroup.rotation.y = (item.rotation * Math.PI) / 2;
        meshGroup.userData = {
          placedInstanceId: item.instanceId,
          itemId: item.itemId,
          mapId: item.mapId,
        };
        meshGroup.traverse((child) => {
          child.userData.placedInstanceId = item.instanceId;
          if ((child as THREE.PointLight).isPointLight && child.userData?.nightPointLight) {
            this.placedPointLights.add(child as THREE.PointLight);
            if (child.userData?.flickerLight) {
              this.flickerLights.add(child as THREE.PointLight);
            }
          }
          if (child.userData?.spinBlade || child.userData?.spinAxis === 'y') {
            this.spinBlades.add(child);
          }
          if ((child as THREE.Mesh).isMesh && child.userData?.nightGlow) {
            const mat = (child as THREE.Mesh).material;
            if (mat instanceof THREE.MeshStandardMaterial) {
              this.placedGlowMaterials.add(mat);
            }
          }
        });
        const targetGroup = this.placedGroupsByMap[item.mapId] ?? this.placedGroupsByMap.indoor;
        targetGroup.add(meshGroup);
        this.placedMeshes.set(item.instanceId, { group: meshGroup, data: item });
      }
    }
  }

  public setBuildConfig(config: BuildModeConfig) {
    const wasActive = this.buildConfig.active;
    this.buildConfig = config;
    for (const m of ['outdoor', 'indoor', 'indoor_2f', 'indoor_b1'] as MapId[]) {
      this.buildGridsByMap[m].visible = config.active && this.activeMap === m;
    }
    if (wasActive && !config.active) {
      this.lastBubbleMetaSig = '';
    }
    if (!config.active || config.mode !== 'place' || !config.selectedItemId) {
      this.clearGhost();
    } else {
      this.ensureGhost(config.selectedItemId);
      if (this.ghostGroup) {
        this.ghostGroup.rotation.y = (config.rotation * Math.PI) / 2;
      }
    }
  }

  public setJoystickVector(x: number, y: number) {
    this.joystickVec.set(x, y);
    if (Math.hypot(x, y) > 0.1) {
      this.walkTarget = null;
      this.walkMarker.visible = false;
    }
  }

  public setCameraFocus(target: 'player' | AnimalId | null, zoomFrustum?: number) {
    this.focusTargetId = target;
    if (typeof zoomFrustum === 'number') {
      this.targetFrustumSize = zoomFrustum;
    } else {
      this.targetFrustumSize = 14.5;
    }
  }

  public triggerHeartBurst(animalId: AnimalId) {
    const agent = this.animalAgents[animalId];
    if (!agent || !agent.rig.root.visible) return;
    const colors = ['#E88296', '#F4B0C0', '#F5D482'];
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(
        this.heartGeo,
        new THREE.MeshBasicMaterial({
          color: colors[i % colors.length],
          transparent: true,
          opacity: 0.95,
        })
      );
      m.position.set(
        agent.x + (Math.random() - 0.5) * 0.5,
        1.15 + Math.random() * 0.25,
        agent.z + (Math.random() - 0.5) * 0.5
      );
      this.scene.add(m);
      this.heartParticles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 0.8,
        vy: 1.2 + Math.random() * 0.8,
        vz: (Math.random() - 0.5) * 0.8,
        life: 0,
        maxLife: 1.0 + Math.random() * 0.45,
      });
    }
  }

  public triggerNearbyInteract() {
    if (!this.nearbyCache) return;
    if (this.nearbyCache.kind === 'animal' && this.nearbyCache.animalId) {
      this.callbacks.onAnimalClick(this.nearbyCache.animalId);
    } else if (this.nearbyCache.kind === 'portal' && this.nearbyCache.targetMap) {
      this.callbacks.onPortalClick(this.nearbyCache.targetMap, this.nearbyCache.targetSpawn);
    } else if (this.nearbyCache.kind === 'workbench') {
      this.callbacks.onWorkbenchClick();
    }
  }

  private ensureGhost(itemId: string) {
    if (this.ghostItemId === itemId && this.ghostGroup) return;
    this.clearGhost();
    const g = createFurnitureModel(itemId);
    g.traverse((o) => {
      if ((o as THREE.Light).isLight) {
        (o as THREE.Light).intensity = 0;
        o.visible = false;
      } else if ((o as THREE.Mesh).isMesh) {
        const mesh = o as THREE.Mesh;
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        mesh.material = new THREE.MeshStandardMaterial({
          color: '#86A377',
          transparent: true,
          opacity: 0.56,
          roughness: 0.5,
        });
      }
    });
    // Crisp 1.44x1.44 ground cell footprint tile so exact grid snap is unmistakable
    const cellTile = new THREE.Mesh(
      new THREE.PlaneGeometry(GRID_STEP - 0.06, GRID_STEP - 0.06),
      new THREE.MeshStandardMaterial({
        color: '#86A377',
        transparent: true,
        opacity: 0.28,
        roughness: 0.9,
        depthWrite: false,
      })
    );
    cellTile.rotation.x = -Math.PI / 2;
    cellTile.position.y = 0.025;
    g.add(cellTile);

    g.visible = false;
    this.scene.add(g);
    this.ghostGroup = g;
    this.ghostItemId = itemId;
  }

  private clearGhost() {
    if (this.ghostGroup) {
      this.scene.remove(this.ghostGroup);
      this.disposeObject(this.ghostGroup);
      this.ghostGroup = null;
      this.ghostItemId = null;
    }
  }

  private isGridCellValid(gx: number, gz: number): boolean {
    if (this.activeMap === 'outdoor') {
      if (!isOutdoorBuildCellValid(gx, gz, GRID_STEP)) return false;
    } else {
      if (!isIndoorBuildCellValid(this.activeMap, gx, gz, GRID_STEP)) return false;
    }
    for (const placed of this.latestState.placedItems) {
      if (placed.mapId !== this.activeMap) continue;
      if (placed.gridX === gx && placed.gridZ === gz) return false;
    }
    return true;
  }

  private bindEvents() {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onWindowBlur);
    document.addEventListener('keydown', this.onKeyDown, true);
    document.addEventListener('keyup', this.onKeyUp, true);
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('contextmenu', this.onContextMenu);
    dom.addEventListener('wheel', this.onWheel, { passive: false });
    dom.addEventListener('webglcontextlost', this.onContextLost, false);
    dom.addEventListener('webglcontextrestored', this.onContextRestored, false);
  }

  private onWindowBlur = () => {
    this.moveKeys.clear();
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
    this.environmentTarget?.dispose();
    this.environmentTarget = null;
    this.scene.environment = null;
    this.callbacks.onContextLost?.(true);
  };

  private onContextRestored = () => {
    this.rebuildEnvironment();
    this.callbacks.onContextLost?.(false);
  };

  private rebuildEnvironment() {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const room = new RoomEnvironment();
    try {
      this.environmentTarget = pmrem.fromScene(room, 0.04);
      this.scene.environment = this.environmentTarget.texture;
    } finally {
      room.dispose();
      pmrem.dispose();
    }
  }

  private onResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.renderer.setSize(w, h);
    this.updateCameraFrustum();
  };

  private updateCameraFrustum() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    const aspect = w / h;
    this.camera.left = (-this.frustumSize * aspect) / 2;
    this.camera.right = (this.frustumSize * aspect) / 2;
    this.camera.top = this.frustumSize / 2;
    this.camera.bottom = -this.frustumSize / 2;
    this.camera.updateProjectionMatrix();
  }

  private resolveMoveDir(e: KeyboardEvent): 'up' | 'down' | 'left' | 'right' | null {
    switch (e.code) {
      case 'KeyW':
      case 'ArrowUp':
        return 'up';
      case 'KeyS':
      case 'ArrowDown':
        return 'down';
      case 'KeyA':
      case 'ArrowLeft':
        return 'left';
      case 'KeyD':
      case 'ArrowRight':
        return 'right';
    }
    const k = e.key.toLowerCase();
    if (k === 'w') return 'up';
    if (k === 's') return 'down';
    if (k === 'a') return 'left';
    if (k === 'd') return 'right';
    return null;
  }

  private onKeyDown = (e: KeyboardEvent) => {
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') {
      return;
    }
    const dir = this.resolveMoveDir(e);
    if (dir) {
      this.moveKeys.add(dir);
      this.walkTarget = null;
      this.walkMarker.visible = false;
      if (e.code.startsWith('Arrow')) {
        e.preventDefault();
      }
      return;
    }
    if (this.buildConfig.active && (e.code === 'KeyR' || e.key.toLowerCase() === 'r')) {
      e.preventDefault();
      this.handleQuickRotateAtCursor();
      return;
    }
    if (e.code === 'KeyE' || e.code === 'Space') {
      if (!this.buildConfig.active) {
        this.triggerNearbyInteract();
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    const dir = this.resolveMoveDir(e);
    if (dir) {
      this.moveKeys.delete(dir);
    }
  };

  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    this.targetFrustumSize = THREE.MathUtils.clamp(
      this.targetFrustumSize + e.deltaY * 0.008,
      7.5,
      24
    );
  };

  private updateNDCFromClient(clientX: number, clientY: number) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  }

  private updateNDC(e: PointerEvent) {
    this.updateNDCFromClient(e.clientX, e.clientY);
  }

  private raycastPlacedInstanceId(): string | null {
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
    const group = this.placedGroupsByMap[this.activeMap];
    const hits = this.raycaster.intersectObjects(group.children, true);
    if (hits.length > 0) {
      const instId = hits[0].object.userData?.placedInstanceId;
      if (typeof instId === 'string' && instId) return instId;
    }
    return null;
  }

  private raycastPresetId(): string | null {
    const presets = this.env.presetObjectsByMap[this.activeMap];
    if (!presets || presets.length === 0) return null;
    const visiblePresets = presets.filter((p) => p.visible);
    if (visiblePresets.length === 0) return null;
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
    const hits = this.raycaster.intersectObjects(visiblePresets, true);
    for (const hit of hits) {
      let cur: THREE.Object3D | null = hit.object;
      while (cur) {
        if (typeof cur.userData?.presetId === 'string' && cur.userData.presetId) {
          return cur.userData.presetId;
        }
        cur = cur.parent;
      }
    }
    return null;
  }

  private handleQuickRotateAtCursor() {
    if (!this.buildConfig.active) return;
    if (this.buildConfig.mode === 'place' && this.buildConfig.selectedItemId) {
      const nextRot = (this.buildConfig.rotation + 1) % 4;
      this.buildConfig = { ...this.buildConfig, rotation: nextRot };
      if (this.ghostGroup) {
        this.ghostGroup.rotation.y = (nextRot * Math.PI) / 2;
      }
      this.callbacks.onRotatePreview();
      return;
    }
    const instId = this.raycastPlacedInstanceId();
    if (instId) {
      this.callbacks.onRotatePlacedItem(instId);
    }
  }

  private onContextMenu = (e: MouseEvent) => {
    if (!this.buildConfig.active) return;
    e.preventDefault();
    this.updateNDCFromClient(e.clientX, e.clientY);
    this.handleQuickRotateAtCursor();
  };

  private onPointerDown = (e: PointerEvent) => {
    // Keep keyboard focus reliably on the WebGL canvas after clicking ground
    this.renderer.domElement.focus({ preventScroll: true });
    this.pointerDownPos.set(e.clientX, e.clientY);
    this.updateNDC(e);
  };

  private onPointerMove = (e: PointerEvent) => {
    const now = performance.now();
    if (now - this.lastHoverCheck < 45) return;
    this.lastHoverCheck = now;
    this.updateNDC(e);

    if (this.buildConfig.active) {
      if (this.buildConfig.mode === 'place' && this.ghostGroup) {
        this.raycaster.setFromCamera(this.pointerNDC, this.camera);
        if (this.raycaster.ray.intersectPlane(_groundPlane, _vec3A)) {
          const gx = Math.round(_vec3A.x / GRID_STEP);
          const gz = Math.round(_vec3A.z / GRID_STEP);
          this.ghostGridX = gx;
          this.ghostGridZ = gz;
          this.ghostValid = this.isGridCellValid(gx, gz);
          this.ghostGroup.position.set(gx * GRID_STEP, 0.04, gz * GRID_STEP);
          this.ghostGroup.rotation.y = (this.buildConfig.rotation * Math.PI) / 2;
          this.ghostGroup.visible = true;
          const tint = this.ghostValid ? '#7FB676' : '#E06C7C';
          this.ghostGroup.traverse((o) => {
            if ((o as THREE.Mesh).isMesh) {
              ((o as THREE.Mesh).material as THREE.MeshStandardMaterial).color.set(tint);
            }
          });
        }
        this.renderer.domElement.style.cursor = this.ghostValid ? 'pointer' : 'not-allowed';
        return;
      }
      const hoveredPlaced = this.raycastPlacedInstanceId();
      const hoveredPreset =
        this.buildConfig.mode === 'remove' ? this.raycastPresetId() : null;
      this.renderer.domElement.style.cursor =
        hoveredPlaced || hoveredPreset ? 'pointer' : 'default';
      return;
    }

    // Subtle pointer cursor feedback over animals / doors / workbenches
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
    const targets = this.getActiveClickables();
    const hits = this.raycaster.intersectObjects(targets, false);
    this.renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'default';
  };

  private onPointerUp = (e: PointerEvent) => {
    if (e.button !== 0) return;
    const dist = Math.hypot(
      e.clientX - this.pointerDownPos.x,
      e.clientY - this.pointerDownPos.y
    );
    if (dist > 14) return;
    this.updateNDC(e);
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);

    // 1. Build mode placement / rotation / removal
    if (this.buildConfig.active) {
      if (this.buildConfig.mode === 'remove') {
        const instId = this.raycastPlacedInstanceId();
        if (instId) {
          this.callbacks.onRemovePlacedItem(instId);
          return;
        }
        const presetId = this.raycastPresetId();
        if (presetId) {
          this.callbacks.onRemovePresetItem(presetId);
        }
        return;
      }

      if (this.buildConfig.mode === 'rotate') {
        const instId = this.raycastPlacedInstanceId();
        if (instId) {
          this.callbacks.onRotatePlacedItem(instId);
        }
        return;
      }

      if (this.buildConfig.selectedItemId) {
        if (this.raycaster.ray.intersectPlane(_groundPlane, _vec3A)) {
          const gx = Math.round(_vec3A.x / GRID_STEP);
          const gz = Math.round(_vec3A.z / GRID_STEP);
          if (this.isGridCellValid(gx, gz)) {
            this.callbacks.onPlaceItem(
              this.buildConfig.selectedItemId,
              gx,
              gz,
              this.buildConfig.rotation
            );
          }
        }
      } else {
        // When no new item is selected in place mode, clicking any placed item directly rotates it 90°!
        const instId = this.raycastPlacedInstanceId();
        if (instId) {
          this.callbacks.onRotatePlacedItem(instId);
        }
      }
      return;
    }

    // 2. Click on interactable (Animal / Door / Staircase Portal / Workbench)
    const clickables = this.getActiveClickables();
    const hits = this.raycaster.intersectObjects(clickables, false);
    if (hits.length > 0) {
      const data = hits[0].object.userData;
      if (data.interactKind === 'animal' && data.animalId) {
        this.callbacks.onAnimalClick(data.animalId);
        return;
      }
      if (data.interactKind === 'portal' && data.targetMap) {
        this.callbacks.onPortalClick(data.targetMap, data.targetSpawn);
        return;
      }
      if (data.interactKind === 'workbench') {
        this.callbacks.onWorkbenchClick();
        return;
      }
    }

    // 3. Click on ground to walk smoothly (if not actively holding WASD)
    if (this.moveKeys.size === 0 && this.raycaster.ray.intersectPlane(_groundPlane, _vec3A)) {
      const clamped = this.clampPosition(_vec3A.x, _vec3A.z);
      this.walkTarget = new THREE.Vector3(clamped.x, 0, clamped.z);
      this.walkMarker.position.set(clamped.x, 0.06, clamped.z);
      this.walkMarker.visible = true;
    }
  };

  private getActiveClickables(): THREE.Object3D[] {
    const list: THREE.Object3D[] = [...(this.env.interactablesByMap[this.activeMap] ?? [])];
    for (const id of ANIMAL_ORDER) {
      const agent = this.animalAgents[id];
      if (agent.rig.root.visible) {
        list.push(agent.rig.hitbox);
      }
    }
    return list;
  }

  private clampPosition(
    x: number,
    z: number,
    prevX?: number,
    prevZ?: number
  ): { x: number; z: number } {
    if (this.activeMap === 'outdoor') {
      return clampOutdoorPosition(x, z);
    }
    return clampIndoorPosition(this.activeMap, x, z, prevX, prevZ);
  }

  private updateCameraTransform() {
    this.camera.position.set(
      this.cameraTarget.x + 16,
      this.cameraTarget.y + 16.5,
      this.cameraTarget.z + 16
    );
    this.camera.lookAt(this.cameraTarget);
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed) return;
    const dt = Math.min(this.clock.getDelta(), 0.08);
    const elapsed = this.clock.elapsedTime;

    this.updateLighting(dt, elapsed);
    this.updatePlayer(dt, elapsed);
    this.updateAnimals(dt, elapsed);
    this.updateParticles(dt, elapsed);
    this.updateCamera(dt);

    // Ensure camera matrix is up-to-date before 60fps direct-DOM bubble projection
    this.camera.updateMatrixWorld();
    this.updateHudAndBubbles();

    const now = performance.now();
    if (now - this.lastPosSave > 1500) {
      this.lastPosSave = now;
      this.callbacks.onPlayerPosChange(this.activeMap, this.playerPos.x, this.playerPos.z);
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private updateLighting(dt: number, elapsed: number) {
    const preset = LIGHTING_PRESETS[this.timeOfDay];
    const alpha = 1 - Math.exp(-3.2 * dt);
    const isB1 = this.activeMap === 'indoor_b1';
    const isIndoor = this.activeMap !== 'outdoor';

    const indoorBg =
      this.timeOfDay === 'night'
        ? INDOOR_BG_NIGHT
        : this.timeOfDay === 'sunset'
          ? INDOOR_BG_SUNSET
          : INDOOR_BG_DAY;
    const targetBgHex = isB1 ? BASEMENT_BG : isIndoor ? indoorBg : preset.bg;
    _colorA.set(targetBgHex);
    (this.scene.background as THREE.Color).lerp(_colorA, alpha);
    if (this.scene.fog && this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.copy(this.scene.background as THREE.Color);
      this.scene.fog.near = isIndoor ? 62 : 56;
      this.scene.fog.far = isIndoor ? 116 : 108;
    }

    // Smoothly adapt IBL & exposure per floor and time of day
    const isIndoorNight = isIndoor && !isB1 && this.timeOfDay === 'night';
    const targetEnv = isB1
      ? 0.14
      : isIndoor
        ? this.timeOfDay === 'night'
          ? 0.03
          : this.timeOfDay === 'sunset'
            ? 0.16
            : 0.28
        : preset.envIntensity;
    this.scene.environmentIntensity = THREE.MathUtils.lerp(
      this.scene.environmentIntensity,
      targetEnv,
      alpha
    );
    this.renderer.toneMappingExposure = THREE.MathUtils.lerp(
      this.renderer.toneMappingExposure,
      isB1 ? 1.0 : isIndoorNight ? 0.94 : preset.exposure,
      alpha
    );

    _vec3A.set(...preset.keyOffset);
    this.curKeyOffset.lerp(_vec3A, alpha);

    _colorB.set(isB1 ? '#8C9AD8' : isIndoorNight ? '#5C76C8' : preset.keyColor);
    this.keyLight.color.lerp(_colorB, alpha);
    const targetKeyInt = isB1
      ? 0.34
      : isIndoor
        ? this.timeOfDay === 'night'
          ? 0.1
          : this.timeOfDay === 'sunset'
            ? 0.68
            : Math.max(0.95, preset.keyIntensity * 0.85)
        : preset.keyIntensity;
    this.keyLight.intensity = THREE.MathUtils.lerp(this.keyLight.intensity, targetKeyInt, alpha);

    _colorB.set(isB1 ? '#5A63A4' : isIndoorNight ? '#1C244A' : preset.hemiSky);
    this.hemiLight.color.lerp(_colorB, alpha);
    _colorB.set(isB1 ? '#2A2644' : isIndoorNight ? '#0A0B14' : preset.hemiGround);
    this.hemiLight.groundColor.lerp(_colorB, alpha);
    const targetHemiInt = isB1
      ? 0.36
      : isIndoor
        ? this.timeOfDay === 'night'
          ? 0.1
          : this.timeOfDay === 'sunset'
            ? 0.34
            : 0.56
        : preset.hemiIntensity;
    this.hemiLight.intensity = THREE.MathUtils.lerp(this.hemiLight.intensity, targetHemiInt, alpha);

    _colorB.set(isB1 ? '#8C80E8' : preset.rimColor);
    this.rimLight.color.lerp(_colorB, alpha);
    this.rimLight.intensity = THREE.MathUtils.lerp(
      this.rimLight.intensity,
      isB1 ? 0.26 : isIndoorNight ? 0.08 : preset.rimIntensity,
      alpha
    );

    // Emissive lamp globes, clocks, placed stone lanterns & fireplaces
    for (const mat of this.env.nightGlowMaterials) {
      const targetGlow = isIndoor
        ? this.timeOfDay === 'night'
          ? 2.85
          : this.timeOfDay === 'sunset'
            ? 1.5
            : 0.25
        : preset.glowIntensity;
      mat.emissiveIntensity = THREE.MathUtils.lerp(mat.emissiveIntensity, targetGlow, alpha);
    }

    // Soft golden additive bloom halos around indoor lamps during dusk & night
    const targetHaloOpacity = isB1
      ? 0.26
      : this.timeOfDay === 'night'
        ? 0.32
        : this.timeOfDay === 'sunset'
          ? 0.16
          : 0.0;
    for (const haloMat of this.env.lampHaloMaterials) {
      haloMat.opacity = THREE.MathUtils.lerp(haloMat.opacity, targetHaloOpacity, alpha);
    }

    // Exterior mansion windows: reflective sky-blue by day, warm glowing amber at night
    const isDayWindow = this.timeOfDay === 'morning' || this.timeOfDay === 'noon';
    _colorB.set(preset.windowColor);
    for (const mat of this.env.dayNightWindows) {
      mat.color.lerp(_colorB, alpha);
      const targetWinEmissive = mat.transparent
        ? preset.windowEmissiveIntensity * 0.55
        : preset.windowEmissiveIntensity;
      mat.emissiveIntensity = THREE.MathUtils.lerp(
        mat.emissiveIntensity,
        targetWinEmissive,
        alpha
      );
      const targetMetalness = isDayWindow ? (mat.transparent ? 0.3 : 0.44) : 0.08;
      mat.metalness = THREE.MathUtils.lerp(mat.metalness, targetMetalness, alpha);
    }

    // Interior windows look OUTSIDE: sunlit vivid blue sky at noon, soft sky at morning, coral sunset, starry night
    const inWinColor =
      this.timeOfDay === 'night'
        ? '#141D3D'
        : this.timeOfDay === 'sunset'
          ? '#DF8462'
          : this.timeOfDay === 'noon'
            ? '#58B8F8'
            : '#93C8EC';
    const inWinEmissive =
      this.timeOfDay === 'night'
        ? '#1E2E64'
        : this.timeOfDay === 'sunset'
          ? '#D86C4A'
          : this.timeOfDay === 'noon'
            ? '#66C4FF'
            : '#7AB8E8';
    const inWinEmissiveInt =
      this.timeOfDay === 'night'
        ? 0.28
        : this.timeOfDay === 'sunset'
          ? 0.48
          : this.timeOfDay === 'noon'
            ? 0.62
            : 0.35;
    _colorB.set(inWinColor);
    _colorA.set(inWinEmissive);
    for (const mat of this.env.interiorWindowMaterials) {
      mat.color.lerp(_colorB, alpha);
      mat.emissive.lerp(_colorA, alpha);
      mat.emissiveIntensity = THREE.MathUtils.lerp(mat.emissiveIntensity, inWinEmissiveInt, alpha);
    }

    for (const mat of this.placedGlowMaterials) {
      mat.emissiveIntensity = THREE.MathUtils.lerp(
        mat.emissiveIntensity,
        isIndoor && this.timeOfDay === 'night' ? 2.6 : Math.max(0.25, preset.glowIntensity),
        alpha
      );
    }

    // Real warm PointLights per active map
    const outLightTarget = this.activeMap === 'outdoor' ? preset.nightLightIntensity : 0;
    for (const pt of this.env.outdoorNightLights) {
      pt.intensity = THREE.MathUtils.lerp(pt.intensity, outLightTarget, alpha);
    }
    // Strong focused golden pools at night, gentle warm accent at dusk, subtle fill by day
    const floorDayNightTarget =
      this.timeOfDay === 'night' ? 7.2 : this.timeOfDay === 'sunset' ? 2.6 : 0.35;
    const f1Target = this.activeMap === 'indoor' ? floorDayNightTarget : 0;
    for (const pt of this.env.lights1f) {
      const scale = typeof pt.userData.lightScale === 'number' ? pt.userData.lightScale : 1;
      pt.intensity = THREE.MathUtils.lerp(pt.intensity, f1Target * scale, alpha);
    }
    const f2Target = this.activeMap === 'indoor_2f' ? floorDayNightTarget : 0;
    for (const pt of this.env.lights2f) {
      const scale = typeof pt.userData.lightScale === 'number' ? pt.userData.lightScale : 1;
      pt.intensity = THREE.MathUtils.lerp(pt.intensity, f2Target * scale, alpha);
    }

    // Flickering flames for 1F Parlor hearth & B1 subterranean torches + arcane crystal glow
    const flicker = 0.9 + Math.sin(elapsed * 8.5) * 0.06 + Math.sin(elapsed * 13.7) * 0.04;
    for (let i = 0; i < this.env.lightsB1.length; i++) {
      const pt = this.env.lightsB1[i];
      const scale = typeof pt.userData.lightScale === 'number' ? pt.userData.lightScale : 1;
      const isFlicker = this.env.flickerLights.includes(pt);
      const baseInt = (isFlicker ? 5.6 * flicker : 5.2) * scale;
      pt.intensity = THREE.MathUtils.lerp(pt.intensity, isB1 ? baseInt : 0, alpha);
    }
    const hearthTarget =
      this.activeMap === 'indoor'
        ? (this.timeOfDay === 'night' ? 7.0 : this.timeOfDay === 'sunset' ? 3.2 : 0.8) * flicker
        : 0;
    for (const fPt of this.env.flickerLights) {
      if (!this.env.lightsB1.includes(fPt)) {
        fPt.intensity = THREE.MathUtils.lerp(fPt.intensity, hearthTarget, alpha);
      }
    }
    for (const pt of this.placedPointLights) {
      let targetPlacedInt = isB1
        ? 4.2
        : isIndoor && this.timeOfDay === 'night'
          ? 6.0
          : preset.nightLightIntensity * 0.85;
      if (this.flickerLights.has(pt)) {
        targetPlacedInt = Math.max(0.85, targetPlacedInt) * flicker;
      }
      pt.intensity = THREE.MathUtils.lerp(pt.intensity, targetPlacedInt, alpha);
    }

    // Gentle warm personal lantern aura positioned well above & slightly camera-ward of player
    // so it bathes the character and surroundings evenly without hotspotting the neck or clipping the head
    this.playerLanternLight.position.set(
      this.playerPos.x + 0.85,
      3.35,
      this.playerPos.z + 0.95
    );
    const auraTarget = isB1
      ? 1.85
      : this.activeMap === 'outdoor'
        ? preset.playerAuraIntensity * 1.15
        : preset.playerAuraIntensity * 0.16;
    this.playerLanternLight.intensity = THREE.MathUtils.lerp(
      this.playerLanternLight.intensity,
      auraTarget,
      alpha
    );
  }

  private updatePlayer(dt: number, elapsed: number) {
    // Compute screen-aligned isometric movement from WASD + Virtual Joystick
    let sx = this.joystickVec.x;
    let sy = this.joystickVec.y; // +1 = screen down, -1 = screen up

    if (this.moveKeys.has('up')) sy -= 1;
    if (this.moveKeys.has('down')) sy += 1;
    if (this.moveKeys.has('left')) sx -= 1;
    if (this.moveKeys.has('right')) sx += 1;

    let moving = false;
    const speed = this.activeMap === 'outdoor' ? 5.6 : 4.6;

    if (Math.hypot(sx, sy) > 0.08) {
      // Manual keyboard/joystick movement always overrides & cancels click-to-walk
      if (this.walkTarget) {
        this.walkTarget = null;
        this.walkMarker.visible = false;
      }
      // Camera looks along (-1, -1) in XZ, so:
      // Screen-Up (-sy) -> (-1, -1) ; Screen-Right (+sx) -> (+1, -1)
      const wx = sx + sy;
      const wz = sy - sx;
      const len = Math.hypot(wx, wz) || 1;
      const vx = (wx / len) * speed * dt;
      const vz = (wz / len) * speed * dt;
      const next = this.clampPosition(
        this.playerPos.x + vx,
        this.playerPos.z + vz,
        this.playerPos.x,
        this.playerPos.z
      );
      this.playerPos.set(next.x, 0, next.z);
      const targetRot = Math.atan2(wx, wz);
      this.playerRotY = this.lerpAngle(this.playerRotY, targetRot, 1 - Math.exp(-12 * dt));
      moving = true;
    } else if (this.walkTarget) {
      const dx = this.walkTarget.x - this.playerPos.x;
      const dz = this.walkTarget.z - this.playerPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.14) {
        this.walkTarget = null;
        this.walkMarker.visible = false;
      } else {
        const step = Math.min(dist, speed * dt);
        const next = this.clampPosition(
          this.playerPos.x + (dx / dist) * step,
          this.playerPos.z + (dz / dist) * step,
          this.playerPos.x,
          this.playerPos.z
        );
        const moved = Math.hypot(next.x - this.playerPos.x, next.z - this.playerPos.z);
        this.playerPos.set(next.x, 0, next.z);
        if (moved < 0.005) {
          this.walkTarget = null;
          this.walkMarker.visible = false;
        } else {
          const targetRot = Math.atan2(dx, dz);
          this.playerRotY = this.lerpAngle(this.playerRotY, targetRot, 1 - Math.exp(-12 * dt));
          moving = true;
        }
      }
    }

    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.playerRotY;

    if (moving) {
      this.walkCycle += dt * 11.5;
      const swing = Math.sin(this.walkCycle);
      this.playerRig.bodyPivot.position.y = Math.abs(swing) * 0.11;
      this.playerRig.leftLeg.rotation.x = swing * 0.55;
      this.playerRig.rightLeg.rotation.x = -swing * 0.55;
      this.playerRig.leftArm.rotation.x = -swing * 0.45;
      this.playerRig.rightArm.rotation.x = swing * 0.45;
      if (this.playerRig.headPivot) {
        this.playerRig.headPivot.rotation.z = swing * 0.045;
        this.playerRig.headPivot.rotation.x = 0.04 + Math.abs(swing) * 0.025;
      }
      if (this.playerRig.hairBackPivot) {
        this.playerRig.hairBackPivot.rotation.x = 0.16 + Math.abs(swing) * 0.09;
        this.playerRig.hairBackPivot.rotation.z = -swing * 0.065;
      }
    } else {
      const damp = 1 - Math.exp(-10 * dt);
      this.playerRig.bodyPivot.position.y = Math.sin(elapsed * 2.5) * 0.025;
      this.playerRig.leftLeg.rotation.x = THREE.MathUtils.lerp(this.playerRig.leftLeg.rotation.x, 0, damp);
      this.playerRig.rightLeg.rotation.x = THREE.MathUtils.lerp(this.playerRig.rightLeg.rotation.x, 0, damp);
      this.playerRig.leftArm.rotation.x = THREE.MathUtils.lerp(this.playerRig.leftArm.rotation.x, 0, damp);
      this.playerRig.rightArm.rotation.x = THREE.MathUtils.lerp(this.playerRig.rightArm.rotation.x, 0, damp);
      if (this.playerRig.headPivot) {
        this.playerRig.headPivot.rotation.z = THREE.MathUtils.lerp(
          this.playerRig.headPivot.rotation.z,
          Math.sin(elapsed * 1.4) * 0.035,
          damp
        );
        this.playerRig.headPivot.rotation.x = THREE.MathUtils.lerp(
          this.playerRig.headPivot.rotation.x,
          Math.sin(elapsed * 2.1) * 0.02,
          damp
        );
      }
      if (this.playerRig.hairBackPivot) {
        this.playerRig.hairBackPivot.rotation.x = THREE.MathUtils.lerp(
          this.playerRig.hairBackPivot.rotation.x,
          0.03 + Math.sin(elapsed * 1.9) * 0.025,
          damp
        );
        this.playerRig.hairBackPivot.rotation.z = THREE.MathUtils.lerp(
          this.playerRig.hairBackPivot.rotation.z,
          Math.sin(elapsed * 1.5) * 0.03,
          damp
        );
      }
    }

    // Subtle pulse scale on walk marker & portal rings
    if (this.walkMarker.visible) {
      const s = 0.85 + Math.sin(elapsed * 6) * 0.14;
      this.walkMarker.scale.set(s, s, 1);
    }
    for (const ring of this.env.portalRings) {
      const s = 0.94 + Math.sin(elapsed * 2.8) * 0.06;
      ring.scale.set(s, s, 1);
    }
  }

  private updateAnimals(dt: number, elapsed: number) {
    for (const id of ANIMAL_ORDER) {
      const agent = this.animalAgents[id];
      const aState = this.latestState.animals[id];
      if (!agent.rig.root.visible || !aState.unlocked) continue;

      const dx = agent.targetX - agent.x;
      const dz = agent.targetZ - agent.z;
      const dist = Math.hypot(dx, dz);

      if (dist > 0.18) {
        const spd = 1.55;
        const step = Math.min(dist, spd * dt);
        const rawX = agent.x + (dx / dist) * step;
        const rawZ = agent.z + (dz / dist) * step;
        if (this.activeMap === 'outdoor') {
          const clamped = clampOutdoorPosition(rawX, rawZ);
          agent.x = clamped.x;
          agent.z = clamped.z;
        } else {
          const clamped = clampIndoorPosition(this.activeMap, rawX, rawZ, agent.x, agent.z);
          agent.x = clamped.x;
          agent.z = clamped.z;
        }
        agent.rotY = this.lerpAngle(agent.rotY, Math.atan2(dx, dz), 1 - Math.exp(-8 * dt));
        agent.hopPhase += dt * 9.5;
        agent.rig.bodyPivot.position.y = Math.abs(Math.sin(agent.hopPhase)) * 0.14;
      } else {
        agent.rig.bodyPivot.position.y = Math.sin(elapsed * 2.8 + agent.hopPhase) * 0.03;
        agent.waitTimer -= dt;
        if (agent.waitTimer <= 0) {
          agent.waitTimer = 2.5 + Math.random() * 4.0;
          if (this.activeMap === 'outdoor') {
            const rawTx = (Math.random() - 0.5) * 70;
            const rawTz = -12.0 + Math.random() * 25;
            const safe = clampOutdoorPosition(rawTx, rawTz);
            agent.targetX = safe.x;
            agent.targetZ = safe.z;
          } else {
            const safe = getRandomIndoorWanderPoint(this.activeMap);
            agent.targetX = safe.x;
            agent.targetZ = safe.z;
          }
        }
      }

      agent.rig.root.position.set(agent.x, 0, agent.z);
      agent.rig.root.rotation.y = agent.rotY;
      agent.rig.tailPivot.rotation.y = Math.sin(elapsed * 4.2 + agent.hopPhase) * 0.24;
      if (agent.rig.headPivot) {
        const tiltAmp = id === 'xingyu' ? 0.11 : 0.055;
        const tiltSpd = id === 'xingyu' ? 1.35 : 1.9;
        agent.rig.headPivot.rotation.z = Math.sin(elapsed * tiltSpd + agent.hopPhase) * tiltAmp;
        agent.rig.headPivot.rotation.x = Math.sin(elapsed * 2.4 + agent.hopPhase * 0.7) * 0.035;
      }
      if (agent.rig.earPivots && agent.rig.earPivots.length === 2) {
        if (id === 'taorong') {
          // Gentle floppy lop-ear sway + bouncy lift while hopping!
          const hopBounce = dist > 0.18 ? Math.abs(Math.sin(agent.hopPhase)) * 0.16 : 0;
          const sway = Math.sin(elapsed * 2.6 + agent.hopPhase) * 0.06;
          agent.rig.earPivots[0].rotation.z = -(hopBounce + sway);
          agent.rig.earPivots[1].rotation.z = hopBounce - sway;
          agent.rig.earPivots[0].rotation.x = 0.04 + sway * 0.5;
          agent.rig.earPivots[1].rotation.x = 0.04 - sway * 0.5;
        } else {
          const earFlutter = Math.sin(elapsed * 3.1 + agent.hopPhase) * 0.045;
          agent.rig.earPivots[0].rotation.x = 0.06 + earFlutter;
          agent.rig.earPivots[1].rotation.x = 0.06 - earFlutter;
        }
      }
      if (agent.rig.wingPivots && agent.rig.wingPivots.length === 2) {
        const flap =
          dist > 0.18
            ? 0.1 + Math.abs(Math.sin(agent.hopPhase)) * 0.22
            : 0.03 + Math.sin(elapsed * 2.2 + agent.hopPhase) * 0.035;
        agent.rig.wingPivots[0].rotation.z = -flap;
        agent.rig.wingPivots[1].rotation.z = flap;
      }
    }
  }

  private updateParticles(dt: number, elapsed: number) {
    // Falling sakura petals + West Onsen steam + East Windmill sails & moored rowboat
    if (this.activeMap === 'outdoor') {
      for (let i = 0; i < this.env.petalStates.length; i++) {
        const p = this.env.petalStates[i];
        p.x += (p.vx + Math.sin(elapsed + i) * 0.2) * dt;
        p.y += p.vy * dt;
        p.z += (p.vz + Math.cos(elapsed * 0.8 + i) * 0.15) * dt;
        p.rot += p.spin * dt;
        if (p.y < 0.05) {
          p.y = 8.5 + Math.random() * 3.0;
          p.x = (Math.random() - 0.5) * 86;
          p.z = (Math.random() - 0.5) * 42;
        }
        _dummy.position.set(p.x, p.y, p.z);
        _dummy.rotation.set(p.rot * 0.6, p.rot, p.rot * 0.4);
        _dummy.scale.setScalar(p.scale);
        _dummy.updateMatrix();
        this.env.petalMesh.setMatrixAt(i, _dummy.matrix);
      }
      this.env.petalMesh.instanceMatrix.needsUpdate = true;

      // Rotate East Storybook Windmill sails smoothly
      for (const blade of this.env.outdoorSpinBlades) {
        blade.rotation.z -= dt * 0.85;
      }

      // Gently rising & fading warm steam puffs over the West Hinoki Rock Onsen
      for (const sp of this.env.steamPuffs) {
        const t = (elapsed * sp.speed + sp.phase) % 1;
        sp.mesh.position.set(
          sp.baseX + Math.sin(elapsed * 0.9 + sp.phase * 6.28) * 0.24 * t,
          sp.baseY + t * sp.maxRise,
          sp.baseZ + Math.cos(elapsed * 0.75 + sp.phase * 6.28) * 0.2 * t
        );
        const sc = 0.55 + t * 1.15;
        sp.mesh.scale.set(sc, sc * 0.85, sc);
        const fade = Math.sin(t * Math.PI);
        (sp.mesh.material as THREE.MeshBasicMaterial).opacity = fade * 0.34;
      }

      // Gentle wave bobbing for the East Lakeside Moored Rowboat
      for (const bo of this.env.bobbingObjects) {
        bo.obj.position.y = bo.baseY + Math.sin(elapsed * 1.65 + bo.phase) * bo.amp;
        bo.obj.rotation.z = Math.sin(elapsed * 1.25 + bo.phase) * bo.rollAmp;
        bo.obj.rotation.x = Math.cos(elapsed * 1.1 + bo.phase * 1.3) * bo.rollAmp * 0.6;
      }
    }

    // Rotate B1 Celestial Starlight Orrery rings & 1F Parlor spinning vinyl record platter smoothly
    if (this.activeMap === 'indoor_b1' || this.activeMap === 'indoor') {
      for (const ring of this.env.orreryRings) {
        const spd = (ring.userData?.orrerySpeed as number) ?? 0.6;
        if (ring.userData?.spinAxis === 'y') {
          if (this.activeMap === 'indoor') {
            ring.rotation.y -= dt * spd;
          }
        } else if (this.activeMap === 'indoor_b1') {
          ring.rotation.y += dt * spd;
          ring.rotation.x += dt * spd * 0.35;
        }
      }
    }

    // Subtle windmill blade & vinyl platter rotation on placed items
    for (const blade of this.spinBlades) {
      if (blade.userData?.spinAxis === 'y') {
        blade.rotation.y +=
          dt * (typeof blade.userData?.orrerySpeed === 'number' ? blade.userData.orrerySpeed : 1.65);
      } else {
        blade.rotation.z -= dt * 1.15;
      }
    }

    // Rising gift / friendship heart particles
    for (let i = this.heartParticles.length - 1; i >= 0; i--) {
      const hp = this.heartParticles[i];
      hp.life += dt;
      if (hp.life >= hp.maxLife) {
        this.scene.remove(hp.mesh);
        (hp.mesh.material as THREE.Material).dispose();
        this.heartParticles.splice(i, 1);
      } else {
        hp.mesh.position.x += hp.vx * dt;
        hp.mesh.position.y += hp.vy * dt;
        hp.mesh.position.z += hp.vz * dt;
        const t = 1 - hp.life / hp.maxLife;
        hp.mesh.scale.setScalar(0.6 + t * 0.7);
        (hp.mesh.material as THREE.MeshBasicMaterial).opacity = t;
      }
    }
  }

  private updateCamera(dt: number) {
    let desiredX = this.playerPos.x;
    let desiredY = 0.7;
    let desiredZ = this.playerPos.z;

    if (this.focusTargetId && this.focusTargetId !== 'player') {
      const agent = this.animalAgents[this.focusTargetId];
      if (agent && agent.rig.root.visible) {
        desiredX = agent.x;
        desiredY = 0.65;
        desiredZ = agent.z;
      }
    }

    this.cameraTarget.x = THREE.MathUtils.damp(this.cameraTarget.x, desiredX, 6.5, dt);
    this.cameraTarget.y = THREE.MathUtils.damp(this.cameraTarget.y, desiredY, 6.5, dt);
    this.cameraTarget.z = THREE.MathUtils.damp(this.cameraTarget.z, desiredZ, 6.5, dt);

    if (Math.abs(this.frustumSize - this.targetFrustumSize) > 0.01) {
      this.frustumSize = THREE.MathUtils.damp(
        this.frustumSize,
        this.targetFrustumSize,
        7.0,
        dt
      );
      this.updateCameraFrustum();
    }

    this.updateCameraTransform();

    // Track directional shadow frustum with camera & dynamic sun angle so shadows stay sharp across the 4x estate
    this.keyLight.position.set(
      this.cameraTarget.x + this.curKeyOffset.x,
      this.curKeyOffset.y,
      this.cameraTarget.z + this.curKeyOffset.z
    );
    this.keyLight.target.position.set(this.cameraTarget.x, 0, this.cameraTarget.z);
    this.keyLight.target.updateMatrixWorld();
  }

  private projectWorld(pos: THREE.Vector3): { x: number; y: number; visible: boolean } {
    _vec3B.copy(pos).project(this.camera);
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const x = ((_vec3B.x + 1) / 2) * w;
    const y = ((-_vec3B.y + 1) / 2) * h;
    const visible = _vec3B.z < 1 && x > -80 && x < w + 80 && y > -60 && y < h + 60;
    return { x, y, visible };
  }

  private updateHudAndBubbles() {
    const bubbles: ProjectedBubble[] = [];
    let bestNearby: NearbyInteractable | null = null;
    let bestDist = 2.9;

    // 1. Animals on current map
    for (const id of ANIMAL_ORDER) {
      const aState = this.latestState.animals[id];
      const def = ANIMALS[id];
      const agent = this.animalAgents[id];
      if (!aState.unlocked || aState.currentMap !== this.activeMap) continue;

      const lootCount = Object.values(aState.readyLoot).reduce((s, n) => s + n, 0);
      const hasUnreadStory = def.storyChapters.some(
        (ch) => aState.friendshipLevel >= ch.requiredLevel && !aState.readStoryIds.includes(ch.id)
      );

      if (aState.activity === 'foraging') {
        if (this.activeMap === 'outdoor') {
          _vec3C.set(-7.0 + ANIMAL_ORDER.indexOf(id) * 2.8, 1.35, 13.5);
          const proj = this.projectWorld(_vec3C);
          bubbles.push({
            id: `animal_${id}`,
            kind: 'animal',
            animalId: id,
            label: `${def.name} 外出採集中`,
            subLabel: `${Math.ceil(aState.activityTimerSec)}s`,
            isForaging: true,
            screenX: proj.x,
            screenY: proj.y,
            visible: proj.visible,
          });
        }
        continue;
      }

      _vec3C.set(agent.x, 1.85, agent.z);
      const proj = this.projectWorld(_vec3C);
      bubbles.push({
        id: `animal_${id}`,
        kind: 'animal',
        animalId: id,
        label: def.name,
        subLabel:
          lootCount > 0 ? `帶回 ${lootCount} 件素材` : hasUnreadStory ? '新劇情' : undefined,
        hasLoot: lootCount > 0,
        hasStory: hasUnreadStory,
        screenX: proj.x,
        screenY: proj.y,
        visible: proj.visible,
      });

      const dist = Math.hypot(agent.x - this.playerPos.x, agent.z - this.playerPos.z);
      if (dist < bestDist) {
        bestDist = dist;
        bestNearby = {
          kind: 'animal',
          id: `animal_${id}`,
          animalId: id,
          label: def.name,
          actionLabel: lootCount > 0 ? `收取 ${def.name} 素材` : `與 ${def.name} 對話`,
          hasLoot: lootCount > 0,
        };
      }
    }

    // 2. Portals on current map (Doors + Staircases across 1F / 2F / B1)
    const mapPortals = this.env.portalsByMap[this.activeMap] ?? [];
    for (const portal of mapPortals) {
      _vec3C.set(portal.pos.x, 1.55, portal.pos.z);
      const portalProj = this.projectWorld(_vec3C);
      bubbles.push({
        id: portal.id,
        kind: 'portal',
        targetMap: portal.targetMap,
        targetSpawn: portal.targetSpawn,
        label: portal.label,
        screenX: portalProj.x,
        screenY: portalProj.y,
        visible: portalProj.visible,
      });
      const portalDist = Math.hypot(
        portal.pos.x - this.playerPos.x,
        portal.pos.z - this.playerPos.z
      );
      if (portalDist < bestDist) {
        bestDist = portalDist;
        bestNearby = {
          kind: 'portal',
          id: portal.id,
          targetMap: portal.targetMap,
          targetSpawn: portal.targetSpawn,
          label: portal.shortTitle,
          actionLabel: portal.actionLabel,
        };
      }
    }

    // 3. Workbench (present on outdoor & 1F Grand Hall)
    const wbPos = this.env.workbenchesByMap[this.activeMap];
    if (wbPos) {
      _vec3C.set(wbPos.x, 1.45, wbPos.z);
      const wbProj = this.projectWorld(_vec3C);
      bubbles.push({
        id: 'workbench',
        kind: 'workbench',
        label: '手工工作台',
        screenX: wbProj.x,
        screenY: wbProj.y,
        visible: wbProj.visible,
      });
      const wbDist = Math.hypot(wbPos.x - this.playerPos.x, wbPos.z - this.playerPos.z);
      if (wbDist < bestDist) {
        bestDist = wbDist;
        bestNearby = {
          kind: 'workbench',
          id: 'workbench',
          label: '手工工作台',
          actionLabel: '開啟工作台',
        };
      }
    }

    // Apply GPU-composited transforms directly to DOM every single frame (zero React jitter)
    if (this.bubbleDomMap) {
      for (const b of bubbles) {
        const el = this.bubbleDomMap.get(b.id);
        if (el) {
          el.style.transform = `translate3d(${b.screenX.toFixed(1)}px, ${b.screenY.toFixed(1)}px, 0) translate(-50%, -100%)`;
          el.style.visibility = b.visible ? 'visible' : 'hidden';
        }
      }
    }

    // Only trigger React state updates when bubble metadata, nearby target, or room name changes
    const roomName =
      this.activeMap === 'outdoor'
        ? this.playerPos.x < -18
          ? '西側・幽篁溫泉竹林'
          : this.playerPos.x > 18
            ? '東側・薰衣草風車花田'
            : '戶外庭園'
        : getIndoorRoomName(this.activeMap, this.playerPos.x, this.playerPos.z);
    const metaSig = bubbles
      .map(
        (b) =>
          `${b.id}|${b.label}|${b.subLabel ?? ''}|${b.hasLoot ? 1 : 0}|${b.hasStory ? 1 : 0}|${b.isForaging ? 1 : 0}`
      )
      .join(';');
    const nearbySig = bestNearby
      ? `${bestNearby.kind}|${bestNearby.id}|${bestNearby.actionLabel}|${bestNearby.hasLoot ? 1 : 0}`
      : '';

    this.nearbyCache = bestNearby;
    if (
      metaSig !== this.lastBubbleMetaSig ||
      nearbySig !== this.lastNearbySig ||
      roomName !== this.lastRoomName
    ) {
      this.lastBubbleMetaSig = metaSig;
      this.lastNearbySig = nearbySig;
      this.lastRoomName = roomName;
      this.callbacks.onHudUpdate(bubbles, bestNearby, roomName);
    }
  }

  private lerpAngle(a: number, b: number, t: number): number {
    let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * t;
  }

  private disposeObject(obj: THREE.Object3D) {
    obj.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const m = child as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
        else m.material?.dispose();
      }
    });
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('visibilitychange', this.onWindowBlur);
    document.removeEventListener('keydown', this.onKeyDown, true);
    document.removeEventListener('keyup', this.onKeyUp, true);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('pointermove', this.onPointerMove);
    dom.removeEventListener('pointerup', this.onPointerUp);
    dom.removeEventListener('contextmenu', this.onContextMenu);
    dom.removeEventListener('wheel', this.onWheel);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    dom.removeEventListener('webglcontextrestored', this.onContextRestored);

    this.clearGhost();
    this.textures.dispose();
    this.heartGeo.dispose();
    this.environmentTarget?.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}

export function getPlaceableLabel(itemId: string): string {
  return ITEMS[itemId]?.name ?? itemId;
}
