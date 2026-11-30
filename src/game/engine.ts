import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { GameAudio } from './audio';
import {
  buildDestructibleProp,
  buildEditorPropMesh,
  buildHumanCharacter,
  buildPickupMesh,
  buildVehicleModel,
  EDITOR_PROP_SPECS,
  HumanCharacterRig,
  VEHICLE_SPECS,
} from './models';
import { ParticlePool } from './particles';
import { createProceduralTextures, ProceduralTextures } from './textures';
import {
  BuildingAABB,
  CameraViewMode,
  ChatMessage,
  DestructibleProp,
  EditorPropKind,
  FloatingPopup,
  GameMode,
  GraphicsQuality,
  HudSnapshot,
  NpcEntity,
  NpcRole,
  PickupEntity,
  PlacedBuilderProp,
  RadarBlip,
  RampData,
  SavedStats,
  StartPreset,
  TimeOfDay,
  VehicleEntity,
  VehicleKind,
  VirtualInput,
  WalkableDeck,
  WeaponId,
  WeaponSpec,
} from './types';
import {
  applyWorldTimeOfDay,
  buildLosAngelesWorld,
  getDistrictAt,
  getSurfaceHeightAt,
  ROAD_CENTERS,
  WORLD_BOUND,
  WorldBuildResult,
} from './world';

export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  fists: {
    id: 'fists',
    name: 'Unarmed Melee',
    shortLabel: 'FIST',
    fireInterval: 0.36,
    damage: 38,
    range: 2.9,
    spread: 0,
    pellets: 1,
    magSize: 1,
    defaultReserve: 0,
    reloadTime: 0,
    tracerColor: 0xffffff,
    isMelee: true,
    recoilKick: 0.04,
  },
  pistol: {
    id: 'pistol',
    name: 'Combat 9mm',
    shortLabel: '9MM',
    fireInterval: 0.21,
    damage: 34,
    range: 95,
    spread: 0.015,
    pellets: 1,
    magSize: 15,
    defaultReserve: 120,
    reloadTime: 1.05,
    tracerColor: 0xfef08a,
    recoilKick: 0.07,
  },
  rifle: {
    id: 'rifle',
    name: 'M4 Tactical Carbine',
    shortLabel: 'M4A1',
    fireInterval: 0.095,
    damage: 26,
    range: 135,
    spread: 0.026,
    pellets: 1,
    magSize: 30,
    defaultReserve: 210,
    reloadTime: 1.35,
    tracerColor: 0xfde047,
    recoilKick: 0.055,
  },
  sniper: {
    id: 'sniper',
    name: 'AWM Sniper Rifle',
    shortLabel: 'AWM',
    fireInterval: 0.92,
    damage: 180,
    range: 320,
    spread: 0.0015,
    pellets: 1,
    magSize: 8,
    defaultReserve: 55,
    reloadTime: 1.8,
    tracerColor: 0xffffff,
    hasScope: true,
    recoilKick: 0.24,
  },
  shotgun: {
    id: 'shotgun',
    name: 'Tactical Pump 12G',
    shortLabel: '12G',
    fireInterval: 0.68,
    damage: 22,
    range: 42,
    spread: 0.085,
    pellets: 7,
    magSize: 8,
    defaultReserve: 48,
    reloadTime: 1.55,
    tracerColor: 0xfed7aa,
    recoilKick: 0.2,
  },
  rpg: {
    id: 'rpg',
    name: 'RPG-7 Launcher',
    shortLabel: 'RPG',
    fireInterval: 1.2,
    damage: 220,
    range: 160,
    spread: 0.008,
    pellets: 1,
    magSize: 3,
    defaultReserve: 12,
    reloadTime: 2.1,
    tracerColor: 0xf97316,
    explosiveRadius: 9.5,
    recoilKick: 0.35,
  },
};

export const WEAPON_ORDER: WeaponId[] = ['fists', 'pistol', 'rifle', 'sniper', 'shotgun', 'rpg'];

const STORAGE_KEY = 'lac_openworld_stats_v2';

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _proj = new THREE.Vector3();

interface WorldPopup {
  id: number;
  text: string;
  color: string;
  wx: number;
  wy: number;
  wz: number;
  age: number;
  life: number;
}

export class SandboxEngine {
  private container: HTMLElement;
  private onHudUpdate: (hud: HudSnapshot) => void;
  public audio = new GameAudio();

  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sky: Sky;
  private starField: THREE.Points;
  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private fillLight: THREE.DirectionalLight;
  private textures: ProceduralTextures;
  private worldData: WorldBuildResult;
  private particles: ParticlePool;
  private isSoftwareGl: boolean;

  private buildings: BuildingAABB[] = [];
  private ramps: RampData[] = [];
  private decks: WalkableDeck[] = [];
  private vehicles: VehicleEntity[] = [];
  private npcs: NpcEntity[] = [];
  private props: DestructibleProp[] = [];
  private pickups: PickupEntity[] = [];
  private placedProps: PlacedBuilderProp[] = [];
  private popups: WorldPopup[] = [];

  private playerRig!: HumanCharacterRig;
  private customSpawn = { x: -16, y: 0.2, z: 32, camYaw: 0 };

  private player = {
    x: -16,
    y: 0.2,
    z: 32,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: Math.PI,
    walkPhase: 0,
    punchPhase: 0,
    health: 100,
    maxHealth: 100,
    armor: 50,
    cash: 2500,
    coyoteTimer: 0,
    jumpBuffer: 0,
    grounded: true,
    inVehicleId: null as number | null,
    weaponId: 'pistol' as WeaponId,
    ammo: {
      fists: 1,
      pistol: 15,
      rifle: 30,
      sniper: 8,
      shotgun: 8,
      rpg: 3,
    } as Record<WeaponId, number>,
    reserve: {
      fists: 0,
      pistol: 120,
      rifle: 210,
      sniper: 55,
      shotgun: 48,
      rpg: 12,
    } as Record<WeaponId, number>,
    reloading: false,
    reloadTimer: 0,
    fireCooldown: 0,
    recoilTimer: 0,
    adsActive: false,
    handsUp: false,
    hitFlash: 0,
    takedowns: 0,
    stuntsLanded: 0,
  };

  private mode: GameMode = 'title';
  private timeOfDay: TimeOfDay = 'day';
  private graphicsQuality: GraphicsQuality = 'ultra';
  private cameraView: CameraViewMode = 'third';
  private invincible = false;
  private moonGravity = false;
  private slowMo = false;

  // LAC Sandbox Map Builder State (Image 1!)
  private editorCamPos = new THREE.Vector3(-10, 14, 42);
  private editorPreviewGroup: THREE.Group | null = null;
  private editorState = {
    selectedKind: 'stunt_road' as EditorPropKind,
    selectedPlacedId: null as number | null,
    snapGrid: 1,
    rotationDeg: 0,
    elevationOffset: 0,
    targetX: 0,
    targetY: 4,
    targetZ: 0,
  };

  private chatMessages: ChatMessage[] = [
    {
      id: 1,
      sender: 'LAC SERVER',
      text: 'Welcome to Los Angeles Crimes! Use Phone or /help for vehicles & cheats.',
      color: '#38bdf8',
    },
  ];

  private savedStats: SavedStats = { highScore: 2500, bestWanted: 0, totalTakedowns: 0 };

  // Wanted / LAPD Pursuit System
  private heatPoints = 0;
  private wantedStars = 0;
  private timeSinceCrime = 10;
  private policeSpawnTimer = 0;
  private roadblockTimer = 0;

  // Camera
  private camYaw = Math.PI;
  private camPitch = 0.2;
  private camPos = new THREE.Vector3(-16, 5, 42);
  private camLook = new THREE.Vector3(-16, 1.6, 32);
  private shakeIntensity = 0;
  private hitstopTimer = 0;
  private hitMarkerTicks = 0;
  private bannerText: string | null = null;
  private bannerColor = '#f8fafc';
  private bannerTimer = 0;

  // Input
  private keys = new Set<string>();
  private mouseFiring = false;
  private mouseRightDown = false;
  private lastMouseX = 0;
  private lastMouseY = 0;
  private virtualInput: VirtualInput = {
    moveX: 0,
    moveY: 0,
    steerLeft: false,
    steerRight: false,
    throttle: false,
    brake: false,
    lookDeltaX: 0,
    lookDeltaY: 0,
    firing: false,
    sprinting: false,
    jumpOrDrift: false,
    enterExitPressed: false,
    cycleWeaponPressed: false,
    reloadPressed: false,
    toggleAdsPressed: false,
    toggleHeadlightsPressed: false,
  };
  private prevJumpKey = false;
  private prevEnterKey = false;
  private prevCycleKey = false;
  private prevReloadKey = false;
  private prevHeadlightKey = false;

  private clock = new THREE.Clock();
  private elapsedTime = 0;
  private hudEmitTimer = 0;
  private frameId = 0;
  private disposed = false;
  private nextEntityId = 1;
  private nextPopupId = 1;
  private nextChatId = 2;

  constructor(container: HTMLElement, onHudUpdate: (hud: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.loadStats();

    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    if (this.isSoftwareGl) {
      this.graphicsQuality = 'medium';
    }

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0xcbdceb, 0.00115);

    // Studio Reflections for Glossy Automotive Clearcoat & Skyscraper Glass
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(62, width / height, 0.2, 1150);

    // Physical Atmospheric Sky Dome + Night Starfield
    this.sky = new Sky();
    this.sky.scale.setScalar(2600);
    this.scene.add(this.sky);

    this.starField = this.buildStarField();
    this.scene.add(this.starField);

    // Realistic Outdoor Sun + Sky Hemisphere Lighting
    this.hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x6b665e, 1.05);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff7ed, 2.8);
    this.sunLight.position.set(85, 130, 65);
    this.sunLight.castShadow = !this.isSoftwareGl;
    const shadowRes = this.graphicsQuality === 'ultra' ? 2048 : 1024;
    this.sunLight.shadow.mapSize.set(shadowRes, shadowRes);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 280;
    const d = 72;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.fillLight = new THREE.DirectionalLight(0x93c5fd, 0.55);
    this.fillLight.position.set(-70, 50, -65);
    this.scene.add(this.fillLight);

    // Post-Processing Composer (Realistic HDR Bloom on Ultra)
    this.setupPostProcessing(width, height);

    // Build Textures & Massive Free-Roam Los Angeles World
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);
    this.worldData = buildLosAngelesWorld(this.scene, this.textures);
    this.buildings = this.worldData.buildings;
    this.ramps = this.worldData.ramps;
    this.decks = this.worldData.decks;

    this.particles = new ParticlePool(this.scene);

    // Player & World Population
    this.playerRig = buildHumanCharacter('player', this.textures.contactShadow, 0);
    this.scene.add(this.playerRig.group);

    this.spawnWorldEntities();
    this.rebuildEditorPreview();
    this.setTimeOfDay('day');
    this.resetPlayerState();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.emitHud();
    this.startLoop();
  }

  private buildStarField(): THREE.Points {
    const count = 900;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(0.15 + Math.random() * 0.85);
      const r = 980;
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.cos(phi);
      pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xf8fafc,
      size: 2.2,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.85,
    });
    const pts = new THREE.Points(geo, mat);
    pts.visible = false;
    return pts;
  }

  private setupPostProcessing(width: number, height: number): void {
    if (this.composer) {
      this.composer.dispose();
      this.composer = null;
      this.bloomPass = null;
    }
    if (this.isSoftwareGl || this.graphicsQuality !== 'ultra') {
      return;
    }

    const rt = new THREE.WebGLRenderTarget(width, height, {
      type: THREE.HalfFloatType,
      samples: 2,
    });
    const composer = new EffectComposer(this.renderer, rt);
    const renderPass = new RenderPass(this.scene, this.camera);
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.24,
      0.55,
      0.88
    );
    const outputPass = new OutputPass();

    composer.addPass(renderPass);
    composer.addPass(bloomPass);
    composer.addPass(outputPass);

    this.composer = composer;
    this.bloomPass = bloomPass;
  }

  public setTimeOfDay(tod: TimeOfDay): void {
    this.timeOfDay = tod;
    const uniforms = this.sky.material.uniforms;

    if (tod === 'day') {
      this.sky.visible = true;
      this.starField.visible = false;
      uniforms['turbidity'].value = 3.2;
      uniforms['rayleigh'].value = 1.35;
      uniforms['mieCoefficient'].value = 0.004;
      uniforms['mieDirectionalG'].value = 0.82;
      const sunDir = new THREE.Vector3().setFromSphericalCoords(
        1,
        THREE.MathUtils.degToRad(42),
        THREE.MathUtils.degToRad(145)
      );
      uniforms['sunPosition'].value.copy(sunDir);

      this.scene.background = new THREE.Color(0x8ec5fc);
      (this.scene.fog as THREE.FogExp2).color.setHex(0xc8dce8);
      (this.scene.fog as THREE.FogExp2).density = 0.00095;
      this.hemiLight.color.setHex(0xe0f2fe);
      this.hemiLight.groundColor.setHex(0x78716c);
      this.hemiLight.intensity = 1.15;
      this.sunLight.color.setHex(0xfffbeb);
      this.sunLight.intensity = 2.9;
      this.fillLight.intensity = 0.6;
      this.renderer.toneMappingExposure = 1.02;
      if (this.bloomPass) this.bloomPass.strength = 0.18;
    } else if (tod === 'sunset') {
      // Warm California Sunset (Exact atmosphere of Image 3!)
      this.sky.visible = true;
      this.starField.visible = false;
      uniforms['turbidity'].value = 8.5;
      uniforms['rayleigh'].value = 2.8;
      uniforms['mieCoefficient'].value = 0.009;
      uniforms['mieDirectionalG'].value = 0.88;
      const sunDir = new THREE.Vector3().setFromSphericalCoords(
        1,
        THREE.MathUtils.degToRad(84),
        THREE.MathUtils.degToRad(250)
      );
      uniforms['sunPosition'].value.copy(sunDir);

      this.scene.background = new THREE.Color(0xd98a5f);
      (this.scene.fog as THREE.FogExp2).color.setHex(0xc9825b);
      (this.scene.fog as THREE.FogExp2).density = 0.00125;
      this.hemiLight.color.setHex(0xfdba74);
      this.hemiLight.groundColor.setHex(0x3f2e2b);
      this.hemiLight.intensity = 0.95;
      this.sunLight.color.setHex(0xfb923c);
      this.sunLight.intensity = 2.35;
      this.fillLight.intensity = 0.45;
      this.renderer.toneMappingExposure = 1.08;
      if (this.bloomPass) this.bloomPass.strength = 0.28;
    } else {
      // Realistic Starry LA Night (Exact atmosphere of Images 6 & 7!)
      this.sky.visible = false;
      this.starField.visible = true;
      this.scene.background = new THREE.Color(0x0b101b);
      (this.scene.fog as THREE.FogExp2).color.setHex(0x0d1321);
      (this.scene.fog as THREE.FogExp2).density = 0.00145;
      this.hemiLight.color.setHex(0x3b5278);
      this.hemiLight.groundColor.setHex(0x11151c);
      this.hemiLight.intensity = 0.65;
      this.sunLight.color.setHex(0x93c5fd); // Cool moonlight shadows
      this.sunLight.intensity = 0.72;
      this.fillLight.intensity = 0.3;
      this.renderer.toneMappingExposure = 1.18;
      if (this.bloomPass) this.bloomPass.strength = 0.42;
    }

    applyWorldTimeOfDay(this.worldData, tod);

    // Auto-enable vehicle headlights in Sunset & Night!
    const shouldLight = tod !== 'day';
    this.vehicles.forEach((v) => {
      if (!v.occupiedByPlayer) {
        this.applyVehicleHeadlights(v, shouldLight);
      } else if (shouldLight && !v.headlightsOn) {
        this.applyVehicleHeadlights(v, true);
      }
    });

    this.emitHud();
  }

  public setGraphicsQuality(q: GraphicsQuality): void {
    this.graphicsQuality = this.isSoftwareGl ? 'medium' : q;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer.shadowMap.enabled = this.graphicsQuality !== 'medium' && !this.isSoftwareGl;
    this.renderer.setPixelRatio(
      this.graphicsQuality === 'medium' || this.isSoftwareGl
        ? 1
        : Math.min(window.devicePixelRatio, 2)
    );
    this.setupPostProcessing(w, h);
    this.setTimeOfDay(this.timeOfDay);
  }

  private applyVehicleHeadlights(v: VehicleEntity, on: boolean): void {
    v.headlightsOn = on;
    const nightBoost = this.timeOfDay === 'night' ? 1.0 : this.timeOfDay === 'sunset' ? 0.6 : 0.22;
    v.headlightMeshes.forEach((m) => {
      (m.material as THREE.MeshStandardMaterial).emissiveIntensity = on ? 2.8 : 0.25;
    });
    v.headlightBeams.forEach((b) => {
      b.visible = on && this.timeOfDay !== 'day';
      (b.material as THREE.MeshBasicMaterial).opacity = 0.58 * nightBoost;
    });
  }

  private loadStats(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SavedStats>;
        this.savedStats = {
          highScore: parsed.highScore ?? 2500,
          bestWanted: parsed.bestWanted ?? 0,
          totalTakedowns: parsed.totalTakedowns ?? 0,
        };
      }
    } catch {
      // ignore
    }
  }

  private saveStats(): void {
    if (this.player.cash > this.savedStats.highScore) {
      this.savedStats.highScore = this.player.cash;
    }
    if (this.wantedStars > this.savedStats.bestWanted) {
      this.savedStats.bestWanted = this.wantedStars;
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.savedStats));
    } catch {
      // ignore
    }
  }

  private spawnWorldEntities(): void {
    // 1. Iconic LAC Starter Fleet parked right around Pershing Square Spawn (-16, 32)!
    this.spawnVehicle('hypercar', -7, 21, Math.PI, 'parked', 0xd91e2a); // Red Agera RS (Image 7!)
    this.spawnVehicle('supra', -24, 21, Math.PI, 'parked', 0xc8232c); // Red Supra MK4 (Image 3!)
    this.spawnVehicle('sportbike', -15, 22, Math.PI, 'parked', 0xdc1f26); // Red 1000RR Superbike (Image 8!)
    this.spawnVehicle('police', -95, 58, Math.PI * 0.5, 'parked'); // Parked LAPD Cruiser near Precinct!
    this.spawnVehicle('police', -95, 52, Math.PI * 0.5, 'parked');

    // Additional signature vehicles parked at landmarks (Beach, Stunt Circuit, Port)
    const landmarkVehicles: Array<{
      kind: VehicleKind;
      x: number;
      z: number;
      yaw: number;
      col?: number;
    }> = [
      { kind: 'sportbike', x: -286, z: 12, yaw: 0, col: 0xdc1f26 }, // Ocean Ave Superbike (Image 8!)
      { kind: 'hypercar', x: 332, z: 148, yaw: Math.PI, col: 0xfacc15 }, // Stunt Circuit Hypercar
      { kind: 'supra', x: 342, z: 148, yaw: Math.PI, col: 0xef4444 },
      { kind: 'suv', x: 26, z: -6, yaw: -Math.PI * 0.5, col: 0x1e293b },
      { kind: 'muscle', x: -140, z: -60, yaw: 0, col: 0xd97706 },
      { kind: 'sportbike', x: 215, z: 175, yaw: -Math.PI * 0.5, col: 0x2563eb },
    ];
    landmarkVehicles.forEach((s) =>
      this.spawnVehicle(s.kind, s.x, s.z, s.yaw, 'parked', s.col)
    );

    // 2. Realistic Ambient Los Angeles Traffic Cruising Boulevards
    const trafficPalette = [
      0xd91e2a, 0xf8fafc, 0x1e293b, 0x334155, 0xd97706, 0x2563eb, 0x52525b, 0x991b1b,
    ];
    const trafficKinds: VehicleKind[] = [
      'supra',
      'suv',
      'muscle',
      'hypercar',
      'sportbike',
      'suv',
    ];
    for (let i = 0; i < 24; i++) {
      const onNS = i % 2 === 0;
      const roadCoord = ROAD_CENTERS[(i * 2 + 1) % ROAD_CENTERS.length];
      const posAlong = -240 + ((i * 53) % 480);
      const laneOff = i % 4 < 2 ? 4.6 : -4.6;
      const dir = laneOff > 0 ? 1 : -1;
      const x = onNS ? roadCoord + laneOff : posAlong;
      const z = onNS ? posAlong : roadCoord + laneOff;
      const yaw = onNS ? (dir > 0 ? 0 : Math.PI) : dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      const v = this.spawnVehicle(
        trafficKinds[i % trafficKinds.length],
        x,
        z,
        yaw,
        'traffic',
        trafficPalette[i % trafficPalette.length]
      );
      if (v.bikeRiderGroup) v.bikeRiderGroup.visible = true;
    }

    // 3. LAPD Precinct Crime-Scene Tape Barricades + Explosive Drums & Hydrants
    const propSpots: Array<{
      kind: 'crate' | 'barrel' | 'hydrant' | 'police_tape';
      x: number;
      z: number;
    }> = [
      { kind: 'police_tape', x: -105, z: 56 },
      { kind: 'police_tape', x: -98, z: 56 },
      { kind: 'hydrant', x: -2, z: 24 },
      { kind: 'hydrant', x: -26, z: 24 },
      { kind: 'barrel', x: 12, z: 8 },
      { kind: 'barrel', x: 13.5, z: 8.6 },
      { kind: 'crate', x: -38, z: 12 },
      { kind: 'barrel', x: 220, z: 162 },
      { kind: 'barrel', x: 222, z: 163 },
      { kind: 'crate', x: 224, z: 160 },
      { kind: 'barrel', x: 312, z: 76 },
      { kind: 'hydrant', x: -270, z: 18 },
      { kind: 'hydrant', x: 60, z: -60 },
    ];
    propSpots.forEach((p) => {
      const mesh = buildDestructibleProp(p.kind, this.textures);
      const baseY = p.x >= -290 && p.x <= 290 ? 0.2 : 0.02;
      mesh.position.set(p.x, baseY, p.z);
      this.scene.add(mesh);
      this.props.push({
        id: this.nextEntityId++,
        kind: p.kind,
        mesh,
        x: p.x,
        y: baseY,
        z: p.z,
        radius: p.kind === 'police_tape' ? 1.8 : 0.75,
        hp: p.kind === 'barrel' ? 25 : 45,
        destroyed: false,
        respawnTimer: 0,
      });
    });

    // 4. LAPD Patrol Officers, Street Gang Rivals & LA Sidewalk Civilians
    const officerSpots = [
      [-102, 53],
      [-108, 53],
      [60, 12],
      [-150, -12],
    ];
    officerSpots.forEach(([ox, oz], idx) => this.spawnNpc('officer', ox, oz, idx));

    const gangSpots = [
      [18, -18],
      [22, -22],
      [195, 165],
      [202, 170],
      [148, -135],
      [-165, 145],
      [85, 85],
    ];
    gangSpots.forEach(([gx, gz], idx) => this.spawnNpc('gang', gx, gz, idx + 10));

    // Strolling LA Pedestrians along sidewalks & Santa Monica promenade
    for (let i = 0; i < 18; i++) {
      const cx = -245 + ((i * 70) % 490);
      const cz = -205 + ((i * 85) % 420);
      this.spawnNpc('civilian', cx + 18, cz, i + 30);
    }

    // 5. Pickups (Cash Bundles, Medkits, Kevlar Vests, Ammo Crates)
    const pickupSpots: Array<{
      kind: 'cash' | 'health' | 'ammo' | 'armor';
      x: number;
      y?: number;
      z: number;
      value: number;
    }> = [
      { kind: 'cash', x: 0, z: -28, value: 1000 },
      { kind: 'ammo', x: -30, z: 28, value: 60 },
      { kind: 'armor', x: -36, z: 36, value: 50 },
      { kind: 'health', x: -12, z: 44, value: 50 },
      { kind: 'cash', x: 35, y: 118.9, z: -35, value: 5000 }, // US Bank Tower Rooftop Helipad Bonus!
      { kind: 'cash', x: 312, y: 10.6, z: 56, value: 2500 }, // Sky-Track Jump Bonus!
      { kind: 'ammo', x: 241, y: 16.2, z: 175, value: 60 }, // Port Warehouse Rooftop!
      { kind: 'cash', x: -500, y: 1.9, z: 0, value: 1500 }, // End of Santa Monica Pier!
    ];
    pickupSpots.forEach((pk) => {
      const mesh = buildPickupMesh(pk.kind);
      const py = pk.y ?? 0.22;
      mesh.position.set(pk.x, py, pk.z);
      this.scene.add(mesh);
      this.pickups.push({
        id: this.nextEntityId++,
        kind: pk.kind,
        mesh,
        x: pk.x,
        y: py,
        z: pk.z,
        value: pk.value,
        collected: false,
        respawnTimer: 0,
        phase: Math.random() * Math.PI * 2,
      });
    });
  }

  private spawnVehicle(
    kind: VehicleKind,
    x: number,
    z: number,
    yaw: number,
    aiRole: 'parked' | 'traffic' | 'police' | 'roadblock',
    customColor?: number
  ): VehicleEntity {
    const spec = VEHICLE_SPECS[kind];
    const rig = buildVehicleModel(spec, this.textures, customColor);
    rig.group.position.set(x, 0.03, z);
    rig.group.rotation.y = yaw;
    this.scene.add(rig.group);

    const v: VehicleEntity = {
      id: this.nextEntityId++,
      spec,
      group: rig.group,
      bodyTiltGroup: rig.bodyTiltGroup,
      wheels: rig.wheels,
      frontLeftPivot: rig.frontLeftPivot,
      frontRightPivot: rig.frontRightPivot,
      headlightMeshes: rig.headlightMeshes,
      headlightBeams: rig.headlightBeams,
      brakeLights: rig.brakeLights,
      sirenMeshRed: rig.sirenMeshRed,
      sirenMeshBlue: rig.sirenMeshBlue,
      sirenLight: rig.sirenLight,
      exhaustFlameLeft: rig.exhaustFlameLeft,
      exhaustFlameRight: rig.exhaustFlameRight,
      bikeRiderGroup: rig.bikeRiderGroup,
      x,
      y: 0.03,
      z,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw,
      pitch: 0,
      roll: 0,
      speed: 0,
      steerAngle: 0,
      wheelSpin: 0,
      hp: kind === 'suv' || kind === 'police' ? 240 : kind === 'sportbike' ? 110 : 170,
      maxHp: kind === 'suv' || kind === 'police' ? 240 : kind === 'sportbike' ? 110 : 170,
      drifting: false,
      boosting: false,
      headlightsOn: this.timeOfDay !== 'day',
      nitro: 100,
      occupiedByPlayer: false,
      aiRole,
      aiTimer: 0,
      aiLaneDir: 1,
      destroyed: false,
      hitFlash: 0,
      airTime: 0,
      wasAirborne: false,
    };

    this.applyVehicleHeadlights(v, this.timeOfDay !== 'day');
    this.vehicles.push(v);
    return v;
  }

  private spawnNpc(role: NpcRole, x: number, z: number, seed = 0): NpcEntity {
    const rig = buildHumanCharacter(role, this.textures.contactShadow, seed);
    rig.group.position.set(x, 0.2, z);
    this.scene.add(rig.group);

    const maxHp = role === 'swat' ? 130 : role === 'officer' ? 95 : role === 'gang' ? 75 : 50;
    const npc: NpcEntity = {
      id: this.nextEntityId++,
      role,
      group: rig.group,
      pelvis: rig.pelvis,
      torso: rig.torso,
      head: rig.head,
      leftArm: rig.leftArm,
      leftForearm: rig.leftForearm,
      rightArm: rig.rightArm,
      rightForearm: rig.rightForearm,
      leftLeg: rig.leftLeg,
      leftShin: rig.leftShin,
      rightLeg: rig.rightLeg,
      rightShin: rig.rightShin,
      torsoMesh: rig.torsoMesh,
      x,
      y: 0.2,
      z,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: Math.random() * Math.PI * 2,
      hp: maxHp,
      maxHp,
      attackCooldown: 0.8 + Math.random() * 1.1,
      windupTimer: 0,
      state: 'patrol',
      knockdownTimer: 0,
      patrolAngle: Math.random() * Math.PI * 2,
      walkPhase: Math.random() * 6,
      hitFlash: 0,
      respawnTimer: 0,
    };
    this.npcs.push(npc);
    return npc;
  }

  private resetPlayerState(): void {
    if (this.player.inVehicleId !== null) {
      const v = this.vehicles.find((c) => c.id === this.player.inVehicleId);
      if (v) {
        v.occupiedByPlayer = false;
        if (v.bikeRiderGroup) v.bikeRiderGroup.visible = false;
      }
    }
    this.player.inVehicleId = null;
    this.player.x = this.customSpawn.x;
    this.player.y = this.customSpawn.y;
    this.player.z = this.customSpawn.z;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.vz = 0;
    this.player.yaw = this.customSpawn.camYaw + Math.PI;
    this.player.health = 100;
    this.player.armor = 50;
    this.player.adsActive = false;
    this.player.handsUp = false;
    this.selectWeapon('pistol', true);
    this.refillAllAmmo();

    this.playerRig.group.visible = true;
    this.playerRig.group.position.set(this.player.x, this.player.y, this.player.z);

    this.heatPoints = 0;
    this.wantedStars = 0;
    this.timeSinceCrime = 10;
    this.camYaw = this.customSpawn.camYaw;
    this.camPitch = 0.16;
    this.bannerText = null;

    // Clean up pursuit police beyond initial fleet
    for (let i = this.vehicles.length - 1; i >= 0; i--) {
      const v = this.vehicles[i];
      if ((v.aiRole === 'police' || v.aiRole === 'roadblock') && i >= 35) {
        this.scene.remove(v.group);
        this.vehicles.splice(i, 1);
      } else if (v.destroyed) {
        v.destroyed = false;
        v.hp = v.maxHp;
        v.group.visible = true;
      }
    }
    for (let i = this.npcs.length - 1; i >= 0; i--) {
      const e = this.npcs[i];
      if ((e.role === 'officer' || e.role === 'swat') && i >= 30) {
        this.scene.remove(e.group);
        this.npcs.splice(i, 1);
      } else {
        e.state = 'patrol';
        e.hp = e.maxHp;
        e.pelvis.rotation.set(0, 0, 0);
        e.pelvis.position.set(0, 0.9, 0);
        e.group.visible = true;
      }
    }
  }

  public startGame(preset: StartPreset = 'freeroam'): void {
    this.audio.unlock();
    this.audio.playUiClick();
    this.resetPlayerState();

    if (preset === 'stunt') {
      // Teleport straight to Port Rooftop overlooking Stunt Track (Exact scene from Image 4!)
      this.teleportTo('port_roof');
      this.selectWeapon('fists', true);
      this.mode = 'playing';
      this.showBanner('ROOFTOP PARKOUR & GRAND STUNT CIRCUIT', '#facc15', 3.0);
    } else if (preset === 'pursuit') {
      this.setTimeOfDay('night');
      this.mode = 'playing';
      const car = this.spawnVehicleNearPlayer('hypercar', 0xd91e2a);
      this.enterVehicleEntity(car);
      this.setWantedLevel(4);
      this.showBanner('LAPD NIGHT PURSUIT — EVADE OR FIGHT!', '#ef4444', 3.2);
    } else if (preset === 'builder') {
      this.mode = 'playing';
      this.toggleEditorMode();
      this.showBanner('SANDBOX MAP BUILDER — PLACE RAMPS & SKY-TRACKS', '#38bdf8', 3.2);
    } else {
      this.mode = 'playing';
      this.showBanner('LOS ANGELES CRIMES — FREE ROAM', '#f8fafc', 2.8);
    }
    this.emitHud();
  }

  public togglePause(): void {
    this.audio.playUiClick();
    if (this.mode === 'playing' || this.mode === 'editor') {
      this.mode = 'paused';
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock();
      }
    } else if (this.mode === 'paused') {
      this.mode = 'playing';
      if (this.editorPreviewGroup) this.editorPreviewGroup.visible = false;
    }
    this.emitHud();
  }

  public restartGame(): void {
    this.audio.unlock();
    this.audio.playUiClick();
    this.resetPlayerState();
    this.mode = 'playing';
    if (this.editorPreviewGroup) this.editorPreviewGroup.visible = false;
    this.showBanner('RESPAWNED IN LOS ANGELES', '#f8fafc', 2.2);
    this.emitHud();
  }

  public toggleMute(): boolean {
    const m = this.audio.toggleMute();
    this.emitHud();
    return m;
  }

  public cycleCameraView(): void {
    this.audio.playUiClick();
    const order: CameraViewMode[] = ['third', 'close', 'first'];
    this.cameraView = order[(order.indexOf(this.cameraView) + 1) % order.length];
    const labels: Record<CameraViewMode, string> = {
      third: 'CAMERA: 3RD PERSON',
      close: 'CAMERA: ACTION CLOSE',
      first: 'CAMERA: FIRST PERSON / HOOD',
    };
    this.showBanner(labels[this.cameraView], '#e2e8f0', 1.4);
    this.emitHud();
  }

  public toggleHandsUp(): void {
    this.audio.playUiClick();
    this.player.handsUp = !this.player.handsUp;
    if (this.player.handsUp) {
      this.player.adsActive = false;
      this.showBanner('HANDS UP', '#f8fafc', 1.2);
    }
    this.emitHud();
  }

  public toggleInvincible(): void {
    this.audio.playUiClick();
    this.invincible = !this.invincible;
    this.showBanner(
      `INVINCIBLE: ${this.invincible ? 'ON' : 'OFF'}`,
      this.invincible ? '#22c55e' : '#f8fafc',
      1.6
    );
    this.emitHud();
  }

  public toggleMoonGravity(): void {
    this.audio.playUiClick();
    this.moonGravity = !this.moonGravity;
    this.showBanner(
      `MOON GRAVITY: ${this.moonGravity ? 'ON' : 'OFF'}`,
      '#38bdf8',
      1.6
    );
    this.emitHud();
  }

  public toggleSlowMo(): void {
    this.audio.playUiClick();
    this.slowMo = !this.slowMo;
    this.showBanner(`SLOW MOTION: ${this.slowMo ? 'ON' : 'OFF'}`, '#facc15', 1.6);
    this.emitHud();
  }

  public setWantedLevel(stars: number): void {
    this.audio.playUiClick();
    const clamped = THREE.MathUtils.clamp(Math.round(stars), 0, 5);
    const ptsMap = [0, 55, 135, 235, 345, 460];
    this.heatPoints = ptsMap[clamped];
    this.wantedStars = clamped;
    this.timeSinceCrime = 0;
    if (clamped === 0) {
      this.showBanner('WANTED HEAT CLEARED', '#22c55e', 1.8);
    } else {
      this.showBanner(`LAPD WANTED LEVEL ${'★'.repeat(clamped)}`, '#ef4444', 2.2);
    }
    this.emitHud();
  }

  public refillAllAmmo(): void {
    WEAPON_ORDER.forEach((w) => {
      this.player.ammo[w] = WEAPONS[w].magSize;
      this.player.reserve[w] = WEAPONS[w].defaultReserve;
    });
    this.player.reloading = false;
  }

  public equipWeaponAndRefill(w: WeaponId): void {
    this.refillAllAmmo();
    this.selectWeapon(w);
    this.player.health = this.player.maxHealth;
    this.player.armor = 100;
    this.showBanner(`EQUIPPED ${WEAPONS[w].name.toUpperCase()}`, '#facc15', 1.6);
  }

  public selectWeapon(w: WeaponId, silent = false): void {
    this.player.weaponId = w;
    this.player.reloading = false;
    if (!WEAPONS[w].hasScope) {
      // Keep over-shoulder ADS only if right mouse held, disable sniper scope
    }
    Object.entries(this.playerRig.weaponMeshes).forEach(([id, mesh]) => {
      mesh.visible = id === w;
    });
    if (!silent) {
      this.audio.playUiClick();
      this.emitHud();
    }
  }

  public spawnVehicleNearPlayer(kind: VehicleKind, customColor?: number): VehicleEntity {
    this.audio.playUiClick();
    const fwdX = -Math.sin(this.camYaw);
    const fwdZ = -Math.cos(this.camYaw);
    const sx = THREE.MathUtils.clamp(this.player.x + fwdX * 5.8, -WORLD_BOUND, WORLD_BOUND);
    const sz = THREE.MathUtils.clamp(this.player.z + fwdZ * 5.8, -WORLD_BOUND, WORLD_BOUND);
    const v = this.spawnVehicle(kind, sx, sz, this.camYaw + Math.PI, 'parked', customColor);
    v.y = Math.max(0.05, this.player.y);
    v.group.position.set(v.x, v.y, v.z);
    this.particles.spawnSmoke(sx, v.y + 0.3, sz, 0xf8fafc);
    this.showBanner(`SPAWNED ${v.spec.label.toUpperCase()}`, '#38bdf8', 2.0);
    this.emitHud();
    return v;
  }

  public teleportTo(
    dest: 'downtown' | 'usbank' | 'port_roof' | 'stunt_track' | 'beach' | 'spawn'
  ): void {
    this.audio.playUiClick();
    if (this.player.inVehicleId !== null) {
      this.handleEnterOrExitVehicle();
    }
    const coords: Record<
      typeof dest,
      { x: number; y: number; z: number; camYaw: number; label: string }
    > = {
      downtown: { x: -16, y: 0.2, z: 32, camYaw: 0, label: 'DOWNTOWN PERSHING PLAZA' },
      usbank: { x: 35, y: 119.0, z: -26, camYaw: Math.PI, label: 'US BANK TOWER HELIPAD (118M)' },
      port_roof: { x: 241, y: 16.2, z: 166, camYaw: -Math.PI * 0.5, label: 'PORT ROOFTOP DROP' },
      stunt_track: { x: 345, y: 0.2, z: 155, camYaw: 0, label: 'GRAND STUNT CIRCUIT' },
      beach: { x: -286, y: 0.2, z: 18, camYaw: Math.PI * 0.5, label: 'SANTA MONICA OCEAN AVE' },
      spawn: {
        x: this.customSpawn.x,
        y: this.customSpawn.y,
        z: this.customSpawn.z,
        camYaw: this.customSpawn.camYaw,
        label: 'CUSTOM SPAWN POINT',
      },
    };
    const c = coords[dest];
    this.player.x = c.x;
    this.player.y = c.y;
    this.player.z = c.z;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.vz = 0;
    this.camYaw = c.camYaw;
    this.player.yaw = c.camYaw + Math.PI;
    this.playerRig.group.position.set(c.x, c.y, c.z);
    this.playerRig.group.rotation.y = this.player.yaw;
    this.showBanner(c.label, '#38bdf8', 2.2);
    this.emitHud();
  }

  public runChatCommand(raw: string): void {
    const trimmed = raw.trim();
    if (!trimmed) return;

    this.chatMessages.push({
      id: this.nextChatId++,
      sender: 'YOU',
      text: trimmed,
      color: '#f8fafc',
    });

    const cmd = trimmed.toLowerCase();
    let reply: string | null = null;

    if (cmd === '/help' || cmd === 'help') {
      reply = 'Codes: /agera /supra /bike /police /sniper /rpg /day /sunset /night /god /moon /clear /5star';
    } else if (cmd.includes('agera') || cmd.includes('hyper') || cmd === '19991') {
      this.spawnVehicleNearPlayer('hypercar', 0xd91e2a);
      reply = 'Spawned Agera RS Hypercar!';
    } else if (cmd.includes('supra') || cmd === '19992') {
      this.spawnVehicleNearPlayer('supra', 0xc8232c);
      reply = 'Spawned Supra MK4 GT!';
    } else if (cmd.includes('bike') || cmd.includes('moto') || cmd === '19993') {
      this.spawnVehicleNearPlayer('sportbike', 0xdc1f26);
      reply = 'Spawned 1000RR Superbike!';
    } else if (cmd.includes('police') || cmd.includes('lapd')) {
      this.spawnVehicleNearPlayer('police');
      reply = 'Spawned LAPD Interceptor SUV!';
    } else if (cmd.includes('sniper')) {
      this.equipWeaponAndRefill('sniper');
      reply = 'Equipped AWM Sniper Rifle (Tap Crosshair to Scope)!';
    } else if (cmd.includes('rpg')) {
      this.equipWeaponAndRefill('rpg');
      reply = 'Equipped RPG-7 Launcher!';
    } else if (cmd === '/day') {
      this.setTimeOfDay('day');
      reply = 'Time set to Sunny LA Day.';
    } else if (cmd === '/sunset') {
      this.setTimeOfDay('sunset');
      reply = 'Time set to California Golden Sunset.';
    } else if (cmd === '/night') {
      this.setTimeOfDay('night');
      reply = 'Time set to Los Angeles Night.';
    } else if (cmd === '/god' || cmd === '1999') {
      this.toggleInvincible();
      reply = `Invincibility ${this.invincible ? 'ENABLED' : 'DISABLED'}.`;
    } else if (cmd === '/moon') {
      this.toggleMoonGravity();
      reply = `Moon Gravity ${this.moonGravity ? 'ENABLED' : 'DISABLED'}.`;
    } else if (cmd === '/clear') {
      this.setWantedLevel(0);
      reply = 'LAPD Wanted Level cleared.';
    } else if (cmd === '/5star') {
      this.setWantedLevel(5);
      reply = '5-STAR LAPD MANHUNT TRIGGERED!';
    }

    if (reply) {
      this.chatMessages.push({
        id: this.nextChatId++,
        sender: 'LAC SYSTEM',
        text: reply,
        color: '#4ade80',
      });
    }
    if (this.chatMessages.length > 14) {
      this.chatMessages.splice(0, this.chatMessages.length - 14);
    }
    this.emitHud();
  }

  // ================= LAC SANDBOX MAP BUILDER (IMAGE 1!) =================
  public toggleEditorMode(): void {
    this.audio.playUiClick();
    if (this.mode === 'editor') {
      this.mode = 'playing';
      if (this.editorPreviewGroup) this.editorPreviewGroup.visible = false;
      this.showBanner('PLAY MODE — DRIVE & TEST YOUR TRACK', '#22c55e', 2.0);
    } else if (this.mode === 'playing') {
      this.mode = 'editor';
      this.editorCamPos.set(this.player.x, this.player.y + 12, this.player.z + 18);
      this.editorState.elevationOffset = Math.max(0, Math.round(this.player.y));
      this.rebuildEditorPreview();
      if (this.editorPreviewGroup) this.editorPreviewGroup.visible = true;
      this.showBanner('MAP EDITOR — PLACE RAMPS & ELEVATED ROADS', '#38bdf8', 2.4);
    }
    this.emitHud();
  }

  private rebuildEditorPreview(): void {
    if (this.editorPreviewGroup) {
      this.scene.remove(this.editorPreviewGroup);
    }
    this.editorPreviewGroup = buildEditorPropMesh(
      this.editorState.selectedKind,
      this.textures,
      true
    );
    this.editorPreviewGroup.visible = this.mode === 'editor';
    this.scene.add(this.editorPreviewGroup);
  }

  public setEditorPropKind(kind: EditorPropKind): void {
    this.audio.playUiClick();
    this.editorState.selectedKind = kind;
    this.rebuildEditorPreview();
    this.emitHud();
  }

  public editorAdjustElevation(delta: number): void {
    this.audio.playUiClick();
    this.editorState.elevationOffset = THREE.MathUtils.clamp(
      this.editorState.elevationOffset + delta,
      0,
      140
    );
    this.emitHud();
  }

  public editorRotate(deltaDeg: number): void {
    this.audio.playUiClick();
    this.editorState.rotationDeg = (this.editorState.rotationDeg + deltaDeg + 360) % 360;
    this.emitHud();
  }

  public editorCycleSnapGrid(): void {
    this.audio.playUiClick();
    const cycle = [0, 1, 4];
    const next = cycle[(cycle.indexOf(this.editorState.snapGrid) + 1) % cycle.length];
    this.editorState.snapGrid = next;
    this.emitHud();
  }

  public editorSnapToNearest(): void {
    this.audio.playUiClick();
    if (this.placedProps.length > 0) {
      const last = this.placedProps[this.placedProps.length - 1];
      this.editorState.elevationOffset = last.y;
      this.editorState.rotationDeg = Math.round(THREE.MathUtils.radToDeg(last.yaw)) % 360;
    } else {
      this.editorState.elevationOffset = Math.round(this.editorState.elevationOffset);
    }
    this.emitHud();
  }

  public editorPlaceOrDuplicate(): void {
    this.audio.playPickup(false);
    const kind = this.editorState.selectedKind;
    const spec = EDITOR_PROP_SPECS[kind];
    const yaw = THREE.MathUtils.degToRad(this.editorState.rotationDeg);
    const mesh = buildEditorPropMesh(kind, this.textures, false, this.placedProps.length);
    mesh.position.set(
      this.editorState.targetX,
      this.editorState.targetY,
      this.editorState.targetZ
    );
    mesh.rotation.y = yaw;
    this.scene.add(mesh);

    const placed: PlacedBuilderProp = {
      id: this.nextEntityId++,
      kind,
      mesh,
      x: this.editorState.targetX,
      y: this.editorState.targetY,
      z: this.editorState.targetZ,
      yaw,
      width: spec.width,
      length: spec.length,
      height: spec.height,
      isRamp: spec.isRamp,
      isWalkableSurface: spec.isWalkableSurface,
      isDestructible: spec.isDestructible,
      hp: 40,
      destroyed: false,
    };
    this.placedProps.push(placed);
    this.editorState.selectedPlacedId = placed.id;
    this.emitHud();
  }

  public editorDeleteSelected(): void {
    this.audio.playUiClick();
    if (this.placedProps.length === 0) return;
    const idx =
      this.editorState.selectedPlacedId !== null
        ? this.placedProps.findIndex((p) => p.id === this.editorState.selectedPlacedId)
        : this.placedProps.length - 1;
    const removeIdx = idx >= 0 ? idx : this.placedProps.length - 1;
    const [removed] = this.placedProps.splice(removeIdx, 1);
    if (removed) {
      this.scene.remove(removed.mesh);
    }
    this.editorState.selectedPlacedId =
      this.placedProps.length > 0 ? this.placedProps[this.placedProps.length - 1].id : null;
    this.emitHud();
  }

  public editorDeselect(): void {
    this.audio.playUiClick();
    this.editorState.selectedPlacedId = null;
    this.emitHud();
  }

  public editorSetSpawnHere(): void {
    this.audio.playPickup(true);
    this.customSpawn = {
      x: this.editorState.targetX,
      y: this.editorState.targetY + 1.2,
      z: this.editorState.targetZ,
      camYaw: this.camYaw,
    };
    this.player.x = this.customSpawn.x;
    this.player.y = this.customSpawn.y;
    this.player.z = this.customSpawn.z;
    this.playerRig.group.position.set(this.player.x, this.player.y, this.player.z);
    this.showBanner('CUSTOM SPAWN POINT SET!', '#22c55e', 1.8);
    this.emitHud();
  }

  // ================= INPUT & LOOP =================
  public setVirtualInput(patch: Partial<VirtualInput>): void {
    Object.assign(this.virtualInput, patch);
  }

  public triggerVirtualAction(
    action: 'enterExit' | 'cycleWeapon' | 'reload' | 'toggleAds' | 'headlights'
  ): void {
    this.audio.unlock();
    if (action === 'enterExit') this.virtualInput.enterExitPressed = true;
    if (action === 'cycleWeapon') this.virtualInput.cycleWeaponPressed = true;
    if (action === 'reload') this.virtualInput.reloadPressed = true;
    if (action === 'toggleAds') this.virtualInput.toggleAdsPressed = true;
    if (action === 'headlights') this.virtualInput.toggleHeadlightsPressed = true;
  }

  public addLookDelta(dx: number, dy: number): void {
    const sens = this.isSniperScoped() ? 0.35 : 1.0;
    this.virtualInput.lookDeltaX += dx * sens;
    this.virtualInput.lookDeltaY += dy * sens;
  }

  private isSniperScoped(): boolean {
    return (
      this.mode === 'playing' &&
      this.player.inVehicleId === null &&
      this.player.weaponId === 'sniper' &&
      this.player.adsActive
    );
  }

  private showBanner(text: string, color: string, duration = 2.4): void {
    this.bannerText = text;
    this.bannerColor = color;
    this.bannerTimer = duration;
  }

  private addPopup(text: string, color: string, wx: number, wy: number, wz: number): void {
    this.popups.push({
      id: this.nextPopupId++,
      text,
      color,
      wx,
      wy,
      wz,
      age: 0,
      life: 0.95,
    });
    if (this.popups.length > 12) this.popups.shift();
  }

  private bindEvents(): void {
    const onResize = () => {
      if (this.disposed) return;
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      if (this.composer) {
        this.composer.setSize(w, h);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      // Ignore shortcuts while typing in chat input
      const activeTag = document.activeElement?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;

      if (e.code === 'Escape') {
        if (this.mode === 'playing' || this.mode === 'editor' || this.mode === 'paused') {
          this.togglePause();
        }
        return;
      }
      if ((e.code === 'Enter' || e.code === 'Space') && this.mode === 'title') {
        e.preventDefault();
        this.startGame('freeroam');
        return;
      }
      if ((e.code === 'Enter' || e.code === 'Space') && this.mode === 'gameover') {
        e.preventDefault();
        this.restartGame();
        return;
      }

      if (this.mode === 'playing') {
        if (e.code === 'Digit1') this.selectWeapon('fists');
        if (e.code === 'Digit2') this.selectWeapon('pistol');
        if (e.code === 'Digit3') this.selectWeapon('rifle');
        if (e.code === 'Digit4') this.selectWeapon('sniper');
        if (e.code === 'Digit5') this.selectWeapon('shotgun');
        if (e.code === 'Digit6') this.selectWeapon('rpg');
        if (e.code === 'KeyV') this.cycleCameraView();
        if (e.code === 'KeyB') this.toggleEditorMode();
      } else if (this.mode === 'editor') {
        if (e.code === 'KeyB') this.toggleEditorMode();
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          this.editorPlaceOrDuplicate();
        }
        if (e.code === 'Backspace' || e.code === 'Delete') {
          this.editorDeleteSelected();
        }
      }

      if (e.code === 'KeyM') this.toggleMute();
      this.keys.add(e.code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      this.keys.delete(e.code);
    };

    const onBlur = () => {
      this.keys.clear();
      this.mouseFiring = false;
      this.mouseRightDown = false;
    };

    const canvas = this.renderer.domElement;
    const onMouseDown = (e: MouseEvent) => {
      if (this.mode !== 'playing' && this.mode !== 'editor') return;
      this.audio.unlock();
      if (e.button === 0) {
        if (this.mode === 'playing') {
          this.mouseFiring = true;
          if (document.pointerLockElement !== canvas && !('ontouchstart' in window)) {
            try {
              const p = canvas.requestPointerLock() as unknown as Promise<void> | undefined;
              if (p && typeof p.catch === 'function') p.catch(() => {});
            } catch {
              // fallback
            }
          }
        }
      } else if (e.button === 2) {
        this.mouseRightDown = true;
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
        if (this.mode === 'playing' && this.player.inVehicleId === null) {
          this.player.adsActive = !this.player.adsActive;
          this.emitHud();
        }
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 0) this.mouseFiring = false;
      if (e.button === 2) this.mouseRightDown = false;
    };

    const onMouseMove = (e: MouseEvent) => {
      if (this.mode !== 'playing' && this.mode !== 'editor') return;
      const sens = this.isSniperScoped() ? 0.00095 : 0.0025;
      if (document.pointerLockElement === canvas) {
        this.camYaw -= e.movementX * sens;
        this.camPitch = THREE.MathUtils.clamp(
          this.camPitch + e.movementY * sens * 0.82,
          -0.55,
          0.95
        );
      } else if (this.mouseRightDown || this.mode === 'editor') {
        if (e.buttons === 0) return;
        const dx = e.clientX - this.lastMouseX;
        const dy = e.clientY - this.lastMouseY;
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
        if (Math.abs(dx) < 80 && Math.abs(dy) < 80) {
          this.camYaw -= dx * 0.004;
          this.camPitch = THREE.MathUtils.clamp(
            this.camPitch + dy * 0.0032,
            -0.55,
            0.95
          );
        }
      }
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    canvas.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('mousemove', onMouseMove);
    canvas.addEventListener('contextmenu', onContextMenu);

    this.cleanupListeners = () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      canvas.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('contextmenu', onContextMenu);
    };
  }

  private cleanupListeners: () => void = () => {};

  private startLoop(): void {
    const afterDraw = (cb: () => void) => {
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
          this.frameId = window.setTimeout(cb, 65);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (this.disposed) return;
      const rawDt = Math.min(this.clock.getDelta(), 0.05);
      const dt = this.slowMo && this.mode === 'playing' ? rawDt * 0.42 : rawDt;
      this.step(dt);

      if (this.composer) {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }

      if (this.isSoftwareGl) {
        afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(tick, 16);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private step(dt: number): void {
    this.elapsedTime += dt;
    // Animate ocean water waves
    this.textures.waterBump.offset.x = (this.elapsedTime * 0.03) % 1;
    this.textures.waterBump.offset.y = (this.elapsedTime * 0.02) % 1;

    if (this.mode === 'title') {
      this.updateVehicles(dt, false);
      this.particles.update(dt);
      const ang = this.elapsedTime * 0.11;
      const cx = -15 + Math.sin(ang) * 62;
      const cz = 18 + Math.cos(ang) * 62;
      this.camera.position.set(cx, 22 + Math.sin(ang * 1.5) * 4, cz);
      this.camera.lookAt(12, 24, -22); // Orbiting view framing US Bank Tower & Downtown LA!
      this.audio.updateContinuous({
        active: false,
        inVehicle: false,
        isBike: false,
        speedRatio: 0,
        boosting: false,
        drifting: false,
        wantedStars: 0,
        time: this.elapsedTime,
      });
      return;
    }

    if (this.mode === 'paused' || this.mode === 'gameover') {
      this.audio.updateContinuous({
        active: false,
        inVehicle: false,
        isBike: false,
        speedRatio: 0,
        boosting: false,
        drifting: false,
        wantedStars: 0,
        time: this.elapsedTime,
      });
      return;
    }

    // Consume touch drag look deltas
    if (this.virtualInput.lookDeltaX !== 0 || this.virtualInput.lookDeltaY !== 0) {
      this.camYaw -= this.virtualInput.lookDeltaX * 0.0048;
      this.camPitch = THREE.MathUtils.clamp(
        this.camPitch + this.virtualInput.lookDeltaY * 0.0038,
        -0.55,
        0.95
      );
      this.virtualInput.lookDeltaX = 0;
      this.virtualInput.lookDeltaY = 0;
    }

    // Sandbox Map Builder Free-Fly Step (Image 1!)
    if (this.mode === 'editor') {
      this.stepEditorMode(dt);
      this.hudEmitTimer += dt;
      if (this.hudEmitTimer >= 0.06) {
        this.hudEmitTimer = 0;
        this.emitHud();
      }
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.particles.update(dt * 0.25);
      this.updateCamera(dt);
      return;
    }

    // Edge-triggered actions
    const enterDown = this.keys.has('KeyE') || this.keys.has('KeyF');
    const enterJust = (enterDown && !this.prevEnterKey) || this.virtualInput.enterExitPressed;
    this.prevEnterKey = enterDown;
    this.virtualInput.enterExitPressed = false;

    const cycleDown = this.keys.has('KeyQ');
    const cycleJust = (cycleDown && !this.prevCycleKey) || this.virtualInput.cycleWeaponPressed;
    this.prevCycleKey = cycleDown;
    this.virtualInput.cycleWeaponPressed = false;

    const reloadDown = this.keys.has('KeyR');
    const reloadJust = (reloadDown && !this.prevReloadKey) || this.virtualInput.reloadPressed;
    this.prevReloadKey = reloadDown;
    this.virtualInput.reloadPressed = false;

    const hlDown = this.keys.has('KeyH');
    const hlJust = (hlDown && !this.prevHeadlightKey) || this.virtualInput.toggleHeadlightsPressed;
    this.prevHeadlightKey = hlDown;
    this.virtualInput.toggleHeadlightsPressed = false;

    if (this.virtualInput.toggleAdsPressed) {
      this.virtualInput.toggleAdsPressed = false;
      if (this.player.inVehicleId === null) {
        this.player.adsActive = !this.player.adsActive;
      }
    }

    if (cycleJust) {
      const idx = (WEAPON_ORDER.indexOf(this.player.weaponId) + 1) % WEAPON_ORDER.length;
      this.selectWeapon(WEAPON_ORDER[idx]);
    }
    if (reloadJust && !this.player.reloading) {
      this.startReload();
    }
    if (enterJust) {
      this.handleEnterOrExitVehicle();
    }
    if (hlJust && this.player.inVehicleId !== null) {
      const car = this.vehicles.find((v) => v.id === this.player.inVehicleId);
      if (car) {
        this.applyVehicleHeadlights(car, !car.headlightsOn);
        this.audio.playUiClick();
      }
    }

    if (this.player.inVehicleId !== null) {
      this.updatePlayerInVehicle(dt);
    } else {
      this.updatePlayerOnFoot(dt);
    }

    this.updateVehicles(dt, true);
    this.updateNpcs(dt);
    this.updatePropsAndPickups(dt);
    this.updateWantedSystem(dt);
    this.particles.update(dt);
    this.updateCamera(dt);

    if (this.hitMarkerTicks > 0) {
      this.hitMarkerTicks = Math.max(0, this.hitMarkerTicks - dt * 60);
    }
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerText = null;
    }
    for (let i = this.popups.length - 1; i >= 0; i--) {
      this.popups[i].age += dt;
      if (this.popups[i].age >= this.popups[i].life) this.popups.splice(i, 1);
    }

    const drivenCar =
      this.player.inVehicleId !== null
        ? this.vehicles.find((v) => v.id === this.player.inVehicleId)
        : undefined;
    this.audio.updateContinuous({
      active: true,
      inVehicle: Boolean(drivenCar),
      isBike: drivenCar ? drivenCar.spec.category === 'bike' : false,
      speedRatio: drivenCar ? Math.min(1, Math.abs(drivenCar.speed) / drivenCar.spec.maxSpeed) : 0,
      boosting: drivenCar ? drivenCar.boosting : false,
      drifting: drivenCar ? drivenCar.drifting : false,
      wantedStars: this.wantedStars,
      time: this.elapsedTime,
    });

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.05) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private stepEditorMode(dt: number): void {
    const axes = this.getMoveAxes();
    const flySpd = this.keys.has('ShiftLeft') ? 46 : 26;
    const fwdX = -Math.sin(this.camYaw);
    const fwdZ = -Math.cos(this.camYaw);
    const rightX = Math.cos(this.camYaw);
    const rightZ = -Math.sin(this.camYaw);

    this.editorCamPos.x += (fwdX * axes.y + rightX * axes.x) * flySpd * dt;
    this.editorCamPos.z += (fwdZ * axes.y + rightZ * axes.x) * flySpd * dt;
    if (this.keys.has('KeyE')) this.editorCamPos.y += 18 * dt;
    if (this.keys.has('KeyQ')) this.editorCamPos.y = Math.max(2, this.editorCamPos.y - 18 * dt);
    this.editorCamPos.x = THREE.MathUtils.clamp(this.editorCamPos.x, -WORLD_BOUND, WORLD_BOUND);
    this.editorCamPos.z = THREE.MathUtils.clamp(this.editorCamPos.z, -WORLD_BOUND, WORLD_BOUND);

    // Compute placement point 20m ahead of editor camera
    let tx = this.editorCamPos.x + fwdX * 20;
    let tz = this.editorCamPos.z + fwdZ * 20;
    const snap = this.editorState.snapGrid;
    if (snap > 0) {
      tx = Math.round(tx / snap) * snap;
      tz = Math.round(tz / snap) * snap;
    }
    const baseGround = getSurfaceHeightAt(
      tx,
      tz,
      this.editorCamPos.y,
      this.ramps,
      this.decks,
      this.buildings,
      []
    );
    const ty = Math.max(baseGround, this.editorState.elevationOffset);

    this.editorState.targetX = tx;
    this.editorState.targetY = ty;
    this.editorState.targetZ = tz;

    if (this.editorPreviewGroup) {
      this.editorPreviewGroup.position.set(tx, ty, tz);
      this.editorPreviewGroup.rotation.y = THREE.MathUtils.degToRad(this.editorState.rotationDeg);
    }

    this.camera.position.copy(this.editorCamPos);
    this.camera.lookAt(
      this.editorCamPos.x + fwdX * 16,
      this.editorCamPos.y - Math.sin(this.camPitch + 0.18) * 12,
      this.editorCamPos.z + fwdZ * 16
    );
    if (this.camera.fov !== 65) {
      this.camera.fov = 65;
      this.camera.updateProjectionMatrix();
    }
  }

  private getMoveAxes(): { x: number; y: number } {
    let x = this.virtualInput.moveX;
    let y = this.virtualInput.moveY;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft') || this.virtualInput.steerLeft) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight') || this.virtualInput.steerRight) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.virtualInput.throttle) y += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown') || this.virtualInput.brake) y -= 1;
    return {
      x: THREE.MathUtils.clamp(x, -1, 1),
      y: THREE.MathUtils.clamp(y, -1, 1),
    };
  }

  private startReload(): void {
    const spec = WEAPONS[this.player.weaponId];
    if (spec.isMelee) return;
    if (
      this.player.ammo[this.player.weaponId] < spec.magSize &&
      this.player.reserve[this.player.weaponId] > 0
    ) {
      this.player.reloading = true;
      this.player.reloadTimer = spec.reloadTime;
    }
  }

  private enterVehicleEntity(car: VehicleEntity): void {
    this.player.inVehicleId = car.id;
    this.player.adsActive = false;
    car.occupiedByPlayer = true;
    car.aiRole = 'parked';
    this.playerRig.group.visible = false;
    if (car.bikeRiderGroup) {
      car.bikeRiderGroup.visible = true; // Show leaning rider in white helmet on Superbike (Image 8!)
    }
    this.audio.playCarDoor();
    this.showBanner(car.spec.label.toUpperCase(), '#f8fafc', 1.5);
    if (car.spec.kind === 'police') {
      this.addHeat(35);
    }
    this.emitHud();
  }

  private handleEnterOrExitVehicle(): void {
    if (this.player.inVehicleId !== null) {
      const car = this.vehicles.find((v) => v.id === this.player.inVehicleId);
      if (car) {
        car.occupiedByPlayer = false;
        if (car.bikeRiderGroup) car.bikeRiderGroup.visible = false;
        const sideDist = car.spec.category === 'bike' ? 1.3 : 2.3;
        const sideX = Math.cos(car.yaw) * -sideDist;
        const sideZ = -Math.sin(car.yaw) * -sideDist;
        this.player.x = car.x + sideX;
        this.player.z = car.z + sideZ;
        this.player.y = Math.max(0.2, car.y);
        this.player.vx = car.vx * 0.2;
        this.player.vz = car.vz * 0.2;
        this.player.vy = 0;
        this.resolveBuildingCollision(this.player, 0.55, this.player.y);
      }
      this.player.inVehicleId = null;
      this.playerRig.group.visible = true;
      this.audio.playCarDoor();
      this.emitHud();
      return;
    }

    const nearest = this.findNearestVehicle(5.2);
    if (nearest) {
      this.enterVehicleEntity(nearest);
    }
  }

  private findNearestVehicle(maxDist: number): VehicleEntity | null {
    let best: VehicleEntity | null = null;
    let bestD = maxDist * maxDist;
    for (const v of this.vehicles) {
      if (v.destroyed) continue;
      const dx = v.x - this.player.x;
      const dz = v.z - this.player.z;
      const dy = Math.abs(v.y - this.player.y);
      if (dy > 3.5) continue;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD) {
        bestD = d2;
        best = v;
      }
    }
    return best;
  }

  private updatePlayerOnFoot(dt: number): void {
    const axes = this.getMoveAxes();
    const sprinting =
      (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.virtualInput.sprinting) &&
      !this.player.adsActive;
    const jumpDown = this.keys.has('Space') || this.virtualInput.jumpOrDrift;
    const jumpJust = jumpDown && !this.prevJumpKey;
    this.prevJumpKey = jumpDown;

    if (jumpJust) this.player.jumpBuffer = 0.14;
    else this.player.jumpBuffer = Math.max(0, this.player.jumpBuffer - dt);

    if (this.player.grounded) this.player.coyoteTimer = 0.12;
    else this.player.coyoteTimer = Math.max(0, this.player.coyoteTimer - dt);

    const fwdX = -Math.sin(this.camYaw);
    const fwdZ = -Math.cos(this.camYaw);
    const rightX = Math.cos(this.camYaw);
    const rightZ = -Math.sin(this.camYaw);

    let wishX = fwdX * axes.y + rightX * axes.x;
    let wishZ = fwdZ * axes.y + rightZ * axes.x;
    const wishLen = Math.hypot(wishX, wishZ);
    if (wishLen > 0.01) {
      wishX /= wishLen;
      wishZ /= wishLen;
    }

    const moveSpeed = this.player.adsActive ? 4.4 : sprinting ? 14.2 : 8.6;
    const accel = this.player.grounded ? 15 : 5.5;
    this.player.vx = THREE.MathUtils.damp(this.player.vx, wishX * moveSpeed, accel, dt);
    this.player.vz = THREE.MathUtils.damp(this.player.vz, wishZ * moveSpeed, accel, dt);

    if (this.player.jumpBuffer > 0 && this.player.coyoteTimer > 0) {
      this.player.vy = this.moonGravity ? 17.5 : 9.8;
      this.player.grounded = false;
      this.player.coyoteTimer = 0;
      this.player.jumpBuffer = 0;
      this.player.handsUp = false;
    }

    const grav = this.moonGravity ? 9.2 : 24.5;
    this.player.vy -= grav * dt;
    this.player.x += this.player.vx * dt;
    this.player.z += this.player.vz * dt;
    this.player.y += this.player.vy * dt;

    this.player.x = THREE.MathUtils.clamp(this.player.x, -WORLD_BOUND, WORLD_BOUND);
    this.player.z = THREE.MathUtils.clamp(this.player.z, -WORLD_BOUND, WORLD_BOUND);
    this.resolveBuildingCollision(this.player, 0.52, this.player.y);

    const groundY = getSurfaceHeightAt(
      this.player.x,
      this.player.z,
      this.player.y,
      this.ramps,
      this.decks,
      this.buildings,
      this.placedProps
    );

    if (this.player.y <= groundY) {
      // Fall damage if dropping from huge skyscraper unless invincible or moon gravity!
      if (!this.player.grounded && this.player.vy < -28 && !this.invincible && !this.moonGravity) {
        this.damagePlayer(Math.min(65, (Math.abs(this.player.vy) - 26) * 2.4));
      }
      this.player.y = groundY;
      this.player.vy = 0;
      this.player.grounded = true;
    } else {
      this.player.grounded = false;
    }

    // Reloading & Firing
    if (this.player.reloading) {
      this.player.reloadTimer -= dt;
      if (this.player.reloadTimer <= 0) {
        this.player.reloading = false;
        const spec = WEAPONS[this.player.weaponId];
        const needed = spec.magSize - this.player.ammo[this.player.weaponId];
        const take = Math.min(needed, this.player.reserve[this.player.weaponId]);
        this.player.ammo[this.player.weaponId] += take;
        this.player.reserve[this.player.weaponId] -= take;
      }
    }

    this.player.fireCooldown = Math.max(0, this.player.fireCooldown - dt);
    this.player.recoilTimer = Math.max(0, this.player.recoilTimer - dt * 6);
    this.player.punchPhase = Math.max(0, this.player.punchPhase - dt * 5);

    const firing = this.mouseFiring || this.virtualInput.firing;
    if (firing) {
      this.player.handsUp = false;
      this.player.yaw = this.camYaw + Math.PI;
      if (this.player.fireCooldown <= 0 && !this.player.reloading) {
        this.firePlayerWeapon();
      }
    } else if (this.player.adsActive) {
      this.player.yaw = this.camYaw + Math.PI;
    } else if (wishLen > 0.1) {
      const targetYaw = Math.atan2(wishX, wishZ);
      let diff = targetYaw - this.player.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.player.yaw += diff * Math.min(1, 13 * dt);
    }

    // Animate Articulated Realistic Human Skeleton!
    this.animatePlayerRig(dt, sprinting, firing);
  }

  private animatePlayerRig(dt: number, sprinting: boolean, firing: boolean): void {
    const horizSpd = Math.hypot(this.player.vx, this.player.vz);
    const airborne = !this.player.grounded && Math.abs(this.player.vy) > 1.8;
    const isMelee = this.player.weaponId === 'fists';
    const isTwoHand =
      this.player.weaponId === 'rifle' ||
      this.player.weaponId === 'sniper' ||
      this.player.weaponId === 'shotgun' ||
      this.player.weaponId === 'rpg';

    if (horizSpd > 0.45 && this.player.grounded) {
      this.player.walkPhase += dt * horizSpd * 1.45;
    } else {
      this.player.walkPhase = THREE.MathUtils.damp(this.player.walkPhase, 0, 8, dt);
    }

    const stride = Math.sin(this.player.walkPhase);
    const amp = Math.min(0.85, horizSpd * 0.065);

    if (airborne) {
      // Iconic LAC Rooftop Skyfall / Jump Arms-Up Pose (Exact match to Image 4!)
      this.playerRig.torso.rotation.x = THREE.MathUtils.damp(
        this.playerRig.torso.rotation.x,
        0.12,
        10,
        dt
      );
      this.playerRig.leftArm.rotation.set(-2.65, 0, 0.24);
      this.playerRig.leftForearm.rotation.set(-0.35, 0, 0);
      this.playerRig.rightArm.rotation.set(-2.65, 0, -0.24);
      this.playerRig.rightForearm.rotation.set(-0.35, 0, 0);

      this.playerRig.leftLeg.rotation.x = -0.22;
      this.playerRig.leftShin.rotation.x = 0.42;
      this.playerRig.rightLeg.rotation.x = 0.14;
      this.playerRig.rightShin.rotation.x = 0.35;
    } else {
      // Athletic forward sprint lean
      const targetLean = sprinting && horizSpd > 6 ? 0.18 : 0.02;
      this.playerRig.torso.rotation.x = THREE.MathUtils.damp(
        this.playerRig.torso.rotation.x,
        targetLean,
        10,
        dt
      );
      this.playerRig.pelvis.position.y = 0.9 + Math.abs(stride) * amp * 0.045;

      // Realistic Hip + Knee bend cycle
      this.playerRig.leftLeg.rotation.x = stride * amp;
      this.playerRig.leftShin.rotation.x = Math.max(0, -stride * amp * 1.15);
      this.playerRig.rightLeg.rotation.x = -stride * amp;
      this.playerRig.rightShin.rotation.x = Math.max(0, stride * amp * 1.15);

      if (this.player.handsUp) {
        this.playerRig.leftArm.rotation.set(-2.75, 0, 0.22);
        this.playerRig.leftForearm.rotation.set(-0.25, 0, 0);
        this.playerRig.rightArm.rotation.set(-2.75, 0, -0.22);
        this.playerRig.rightForearm.rotation.set(-0.25, 0, 0);
      } else if (isMelee && this.player.punchPhase > 0) {
        this.playerRig.rightArm.rotation.set(-1.55, 0, -0.1);
        this.playerRig.rightForearm.rotation.set(-0.2, 0, 0);
        this.playerRig.leftArm.rotation.set(-1.1, 0, 0.2);
        this.playerRig.leftForearm.rotation.set(-1.1, 0, 0);
      } else if ((firing || this.player.adsActive) && !isMelee) {
        const pitchAim = this.camPitch * 0.65 - this.player.recoilTimer * 0.22;
        this.playerRig.rightArm.rotation.set(-Math.PI * 0.48 + pitchAim, 0, 0);
        this.playerRig.rightForearm.rotation.set(-0.08, 0, 0);
        if (isTwoHand) {
          this.playerRig.leftArm.rotation.set(-Math.PI * 0.44 + pitchAim, 0.38, 0);
          this.playerRig.leftForearm.rotation.set(-0.45, 0, 0);
        } else {
          this.playerRig.leftArm.rotation.set(-stride * amp * 0.6, 0, 0.06);
          this.playerRig.leftForearm.rotation.set(-0.3, 0, 0);
        }
      } else {
        // Natural relaxed arm swing or carrying rifle at ready
        this.playerRig.leftArm.rotation.set(-stride * amp * 0.75, 0, 0.06);
        this.playerRig.leftForearm.rotation.set(-0.35 - Math.max(0, -stride * amp * 0.4), 0, 0);
        if (isTwoHand) {
          this.playerRig.rightArm.rotation.set(-0.55, -0.15, -0.06);
          this.playerRig.rightForearm.rotation.set(-0.65, 0, 0);
        } else {
          this.playerRig.rightArm.rotation.set(stride * amp * 0.75, 0, -0.06);
          this.playerRig.rightForearm.rotation.set(-0.35 - Math.max(0, stride * amp * 0.4), 0, 0);
        }
      }
    }

    // Hide character mesh when in First-Person or Sniper Scope so hood/gun doesn't block lens!
    this.playerRig.group.visible =
      this.cameraView !== 'first' && !this.isSniperScoped();
    this.playerRig.group.position.set(this.player.x, this.player.y, this.player.z);
    this.playerRig.group.rotation.y = this.player.yaw;

    if (this.player.hitFlash > 0) {
      this.player.hitFlash -= dt;
      (this.playerRig.torsoMesh.material as THREE.MeshStandardMaterial).emissive.setHex(
        this.player.hitFlash > 0 ? 0x991b1b : 0x000000
      );
    }
  }

  private firePlayerWeapon(): void {
    const spec = WEAPONS[this.player.weaponId];

    if (spec.isMelee) {
      this.player.fireCooldown = spec.fireInterval;
      this.player.punchPhase = 1.0;
      this.audio.playShoot('fists');
      const fwdX = -Math.sin(this.camYaw);
      const fwdZ = -Math.cos(this.camYaw);
      for (const npc of this.npcs) {
        if (npc.state === 'dead') continue;
        const dx = npc.x - (this.player.x + fwdX * 1.1);
        const dz = npc.z - (this.player.z + fwdZ * 1.1);
        if (Math.hypot(dx, dz) < 1.8 && Math.abs(npc.y - this.player.y) < 2.0) {
          this.damageNpc(npc, spec.damage, fwdX * 6, fwdZ * 6, true);
          this.hitMarkerTicks = 9;
          this.audio.playHitMarker();
          this.audio.playImpact(0.5);
        }
      }
      return;
    }

    if (this.player.ammo[this.player.weaponId] <= 0) {
      this.startReload();
      return;
    }

    this.player.ammo[this.player.weaponId]--;
    this.player.fireCooldown = spec.fireInterval;
    this.player.recoilTimer = 1.0;
    if (this.player.ammo[this.player.weaponId] === 0) {
      this.startReload();
    }

    this.audio.playShoot(spec.id);
    this.shakeIntensity = Math.max(this.shakeIntensity, spec.recoilKick);
    // Crisp sniper/gun recoil pitch kick
    this.camPitch = Math.max(-0.55, this.camPitch - spec.recoilKick * 0.08);

    // Muzzle position
    this.playerRig.group.updateMatrixWorld(true);
    this.playerRig.muzzlePoint.getWorldPosition(_v1);
    if (this.isSniperScoped() || this.cameraView === 'first') {
      _v1.copy(this.camera.position);
      _v1.y -= 0.12;
    } else {
      this.particles.spawnMuzzleFlash(_v1.x, _v1.y, _v1.z);
    }

    // Raycast from camera center for true crosshair accuracy!
    const camOrigin = this.camera.position;
    const camFwd = new THREE.Vector3();
    this.camera.getWorldDirection(camFwd);

    const spreadMult = this.player.adsActive ? 0.18 : 1.0;

    for (let pellet = 0; pellet < spec.pellets; pellet++) {
      const sp = spec.spread * spreadMult;
      _v2
        .set(
          camFwd.x + (Math.random() - 0.5) * sp,
          camFwd.y + (Math.random() - 0.5) * sp,
          camFwd.z + (Math.random() - 0.5) * sp
        )
        .normalize();

      let bestT = spec.range;
      let hitKind: 'none' | 'building' | 'npc' | 'prop' | 'placed' | 'vehicle' = 'none';
      let hitNpc: NpcEntity | null = null;
      let hitProp: DestructibleProp | null = null;
      let hitPlaced: PlacedBuilderProp | null = null;
      let hitVehicle: VehicleEntity | null = null;
      let isHeadshot = false;

      for (const b of this.buildings) {
        const t = this.rayIntersectAABB(
          camOrigin,
          _v2,
          b.minX,
          0,
          b.minZ,
          b.maxX,
          b.height,
          b.maxZ,
          bestT
        );
        if (t !== null && t < bestT) {
          bestT = t;
          hitKind = 'building';
        }
      }

      for (const npc of this.npcs) {
        if (npc.state === 'dead') continue;
        // Check headshot sphere first!
        const th = this.rayIntersectSphere(camOrigin, _v2, npc.x, npc.y + 1.62, npc.z, 0.28, bestT);
        if (th !== null && th < bestT) {
          bestT = th;
          hitKind = 'npc';
          hitNpc = npc;
          isHeadshot = true;
          continue;
        }
        const tb = this.rayIntersectSphere(camOrigin, _v2, npc.x, npc.y + 0.98, npc.z, 0.65, bestT);
        if (tb !== null && tb < bestT) {
          bestT = tb;
          hitKind = 'npc';
          hitNpc = npc;
          isHeadshot = false;
        }
      }

      for (const p of this.props) {
        if (p.destroyed) continue;
        const t = this.rayIntersectSphere(camOrigin, _v2, p.x, p.y + 0.65, p.z, p.radius + 0.25, bestT);
        if (t !== null && t < bestT) {
          bestT = t;
          hitKind = 'prop';
          hitProp = p;
        }
      }

      for (const pl of this.placedProps) {
        if (pl.destroyed || !pl.isDestructible) continue;
        const t = this.rayIntersectSphere(camOrigin, _v2, pl.x, pl.y + 0.7, pl.z, 1.1, bestT);
        if (t !== null && t < bestT) {
          bestT = t;
          hitKind = 'placed';
          hitPlaced = pl;
        }
      }

      for (const v of this.vehicles) {
        if (v.destroyed || v.occupiedByPlayer) continue;
        const t = this.rayIntersectSphere(camOrigin, _v2, v.x, v.y + 0.85, v.z, 1.9, bestT);
        if (t !== null && t < bestT) {
          bestT = t;
          hitKind = 'vehicle';
          hitVehicle = v;
        }
      }

      const endX = camOrigin.x + _v2.x * bestT;
      const endY = Math.max(0.08, camOrigin.y + _v2.y * bestT);
      const endZ = camOrigin.z + _v2.z * bestT;

      if (pellet === 0 || pellet % 2 === 0) {
        this.particles.spawnTracer(_v1.x, _v1.y, _v1.z, endX, endY, endZ, spec.tracerColor);
      }

      if (spec.explosiveRadius) {
        this.triggerExplosion(endX, endY, endZ, spec.explosiveRadius, spec.damage);
        continue;
      }

      if (hitKind === 'npc' && hitNpc) {
        const finalDmg = isHeadshot ? spec.damage * 2.2 : spec.damage;
        this.damageNpc(hitNpc, finalDmg, _v2.x * 4.5, _v2.z * 4.5, false, isHeadshot);
        this.hitMarkerTicks = 10;
        this.audio.playHitMarker();
        this.particles.spawnSparks(endX, endY, endZ, 0xdc2626, 6);
      } else if (hitKind === 'prop' && hitProp) {
        this.damageProp(hitProp, spec.damage);
        this.hitMarkerTicks = 8;
        this.audio.playHitMarker();
        this.particles.spawnSparks(endX, endY, endZ, 0xfbbf24, 6);
      } else if (hitKind === 'placed' && hitPlaced) {
        hitPlaced.hp -= spec.damage;
        if (hitPlaced.hp <= 0) {
          hitPlaced.destroyed = true;
          hitPlaced.mesh.visible = false;
          if (hitPlaced.kind === 'barrel') {
            this.triggerExplosion(hitPlaced.x, hitPlaced.y + 0.6, hitPlaced.z, 8.5, 160);
          }
        }
      } else if (hitKind === 'vehicle' && hitVehicle) {
        this.damageVehicle(hitVehicle, spec.damage);
        this.hitMarkerTicks = 8;
        this.audio.playHitMarker();
        this.particles.spawnSparks(endX, endY, endZ, 0xfef08a, 7);
      } else if (hitKind === 'building') {
        this.particles.spawnSparks(endX, endY, endZ, 0xd4d4d8, 4);
      }
    }
  }

  private updatePlayerInVehicle(dt: number): void {
    const car = this.vehicles.find((v) => v.id === this.player.inVehicleId);
    if (!car || car.destroyed) {
      this.player.inVehicleId = null;
      this.playerRig.group.visible = true;
      return;
    }

    const axes = this.getMoveAxes();
    const boostInput =
      this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.virtualInput.sprinting;
    const driftInput = this.keys.has('Space') || this.virtualInput.jumpOrDrift;

    this.player.fireCooldown = Math.max(0, this.player.fireCooldown - dt);
    if ((this.mouseFiring || this.virtualInput.firing) && this.player.fireCooldown <= 0) {
      this.fireDriveBy(car);
    }

    car.boosting = boostInput && car.nitro > 4 && axes.y > 0.05;
    if (car.boosting) {
      car.nitro = Math.max(0, car.nitro - 26 * dt);
    } else {
      car.nitro = Math.min(100, car.nitro + 14 * dt);
    }

    if (car.exhaustFlameLeft) {
      car.exhaustFlameLeft.visible = car.boosting;
      car.exhaustFlameLeft.scale.set(1, 1, 0.8 + Math.random() * 0.5);
    }
    if (car.exhaustFlameRight) {
      car.exhaustFlameRight.visible = car.boosting;
      car.exhaustFlameRight.scale.set(1, 1, 0.8 + Math.random() * 0.5);
    }

    const fwdX = Math.sin(car.yaw);
    const fwdZ = Math.cos(car.yaw);
    const rightX = Math.cos(car.yaw);
    const rightZ = -Math.sin(car.yaw);

    let fwdVel = car.vx * fwdX + car.vz * fwdZ;
    let latVel = car.vx * rightX + car.vz * rightZ;

    const topSpd = car.boosting ? car.spec.maxSpeed * 1.38 : car.spec.maxSpeed;
    const accelRate = car.boosting ? car.spec.accel * 1.65 : car.spec.accel;

    if (axes.y > 0.05) {
      fwdVel += axes.y * accelRate * dt;
    } else if (axes.y < -0.05) {
      if (fwdVel > 1.8) {
        fwdVel -= 42 * dt;
      } else {
        fwdVel += axes.y * accelRate * 0.55 * dt;
      }
    } else {
      fwdVel = THREE.MathUtils.damp(fwdVel, 0, 1.65, dt);
    }
    fwdVel = THREE.MathUtils.clamp(fwdVel, -car.spec.reverseSpeed, topSpd);

    car.drifting = driftInput && Math.abs(fwdVel) > 7;
    const steerInput = -axes.x;
    car.steerAngle = THREE.MathUtils.damp(car.steerAngle, steerInput * 0.46, 11, dt);

    const speedFactor = THREE.MathUtils.clamp(Math.abs(fwdVel) / 9, 0, 1);
    const dirSign = fwdVel >= -0.5 ? 1 : -1;
    const turnMult = car.drifting ? 1.38 : 1.0;
    car.yaw += steerInput * car.spec.turnSpeed * turnMult * speedFactor * dirSign * dt;

    const grip = car.drifting ? car.spec.driftGrip : car.spec.normalGrip;
    latVel = THREE.MathUtils.damp(latVel, 0, grip, dt);

    // Realistic Suspension Body Roll / Superbike Corner Lean + Wheelie!
    const isBike = car.spec.category === 'bike';
    const targetRoll = isBike
      ? -steerInput * speedFactor * 0.62 // Superbike leans dynamically into the turn (Image 8!)
      : steerInput * speedFactor * 0.065; // Car suspension body roll
    const targetPitch =
      isBike && car.boosting && fwdVel > 12
        ? -0.32 // Superbike wheelie!
        : axes.y < -0.1 && fwdVel > 4
        ? 0.045 // Nose dive under braking
        : axes.y > 0.1
        ? -0.025
        : 0;
    car.roll = THREE.MathUtils.damp(car.roll, targetRoll, 9, dt);
    car.pitch = THREE.MathUtils.damp(car.pitch, targetPitch, 8, dt);

    if (car.drifting && Math.abs(latVel) > 2.2) {
      const rx = car.x - fwdX * 1.5;
      const rz = car.z - fwdZ * 1.5;
      if (Math.random() < 0.7) {
        this.particles.spawnSmoke(rx + rightX * 0.7, car.y + 0.14, rz + rightZ * 0.7);
        if (!isBike) {
          this.particles.spawnSmoke(rx - rightX * 0.7, car.y + 0.14, rz - rightZ * 0.7);
        }
      }
    }

    const newFwdX = Math.sin(car.yaw);
    const newFwdZ = Math.cos(car.yaw);
    const newRightX = Math.cos(car.yaw);
    const newRightZ = -Math.sin(car.yaw);

    car.vx = newFwdX * fwdVel + newRightX * latVel;
    car.vz = newFwdZ * fwdVel + newRightZ * latVel;
    car.speed = fwdVel;

    car.brakeLights.forEach((bl) => {
      (bl.material as THREE.MeshStandardMaterial).emissiveIntensity =
        axes.y < -0.1 || car.drifting ? 3.2 : 0.75;
    });

    this.player.x = car.x;
    this.player.y = car.y;
    this.player.z = car.z;
    this.player.yaw = car.yaw;
  }

  private fireDriveBy(car: VehicleEntity): void {
    this.player.fireCooldown = 0.13;
    this.audio.playShoot('pistol');

    const ox = car.x;
    const oy = car.y + 1.25;
    const oz = car.z;
    const dirX = -Math.sin(this.camYaw);
    const dirZ = -Math.cos(this.camYaw);
    _v1.set(ox, oy, oz);
    _v2.set(dirX, -0.015, dirZ).normalize();

    let bestT = 70;
    let hitNpc: NpcEntity | null = null;
    let hitProp: DestructibleProp | null = null;
    let hitVehicle: VehicleEntity | null = null;

    for (const npc of this.npcs) {
      if (npc.state === 'dead') continue;
      const t = this.rayIntersectSphere(_v1, _v2, npc.x, npc.y + 1.0, npc.z, 0.95, bestT);
      if (t !== null && t < bestT) {
        bestT = t;
        hitNpc = npc;
      }
    }
    for (const p of this.props) {
      if (p.destroyed) continue;
      const t = this.rayIntersectSphere(_v1, _v2, p.x, p.y + 0.65, p.z, 0.9, bestT);
      if (t !== null && t < bestT) {
        bestT = t;
        hitProp = p;
        hitNpc = null;
      }
    }
    for (const v of this.vehicles) {
      if (v.destroyed || v.id === car.id) continue;
      const t = this.rayIntersectSphere(_v1, _v2, v.x, v.y + 0.85, v.z, 2.0, bestT);
      if (t !== null && t < bestT) {
        bestT = t;
        hitVehicle = v;
        hitNpc = null;
        hitProp = null;
      }
    }

    const ex = ox + _v2.x * bestT;
    const ey = oy + _v2.y * bestT;
    const ez = oz + _v2.z * bestT;
    this.particles.spawnTracer(ox, oy, oz, ex, ey, ez, 0xfef08a);

    if (hitNpc) {
      this.damageNpc(hitNpc, 28, _v2.x * 3, _v2.z * 3);
      this.hitMarkerTicks = 8;
      this.audio.playHitMarker();
    } else if (hitProp) {
      this.damageProp(hitProp, 30);
      this.hitMarkerTicks = 7;
    } else if (hitVehicle) {
      this.damageVehicle(hitVehicle, 24);
      this.hitMarkerTicks = 7;
    }
  }

  private updateVehicles(dt: number, activePlay: boolean): void {
    const grav = this.moonGravity ? 9.5 : 22;

    for (const v of this.vehicles) {
      if (v.destroyed) continue;

      if (!v.occupiedByPlayer) {
        this.updateVehicleAI(v, dt, activePlay);
        v.roll = THREE.MathUtils.damp(v.roll, 0, 6, dt);
        v.pitch = THREE.MathUtils.damp(v.pitch, 0, 6, dt);
      }

      v.x += v.vx * dt;
      v.z += v.vz * dt;
      v.vy -= grav * dt;
      v.y += v.vy * dt;

      if (v.x < -WORLD_BOUND || v.x > WORLD_BOUND) {
        v.x = THREE.MathUtils.clamp(v.x, -WORLD_BOUND, WORLD_BOUND);
        v.vx *= -0.4;
      }
      if (v.z < -WORLD_BOUND || v.z > WORLD_BOUND) {
        v.z = THREE.MathUtils.clamp(v.z, -WORLD_BOUND, WORLD_BOUND);
        v.vz *= -0.4;
      }

      const collidedBuilding = this.resolveBuildingCollision(
        v,
        v.spec.category === 'bike' ? 0.75 : 1.45,
        v.y
      );
      if (collidedBuilding && v.occupiedByPlayer && Math.hypot(v.vx, v.vz) > 11) {
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.24);
        this.audio.playImpact(0.65);
        this.particles.spawnSparks(v.x, v.y + 0.6, v.z, 0xfbbf24, 7);
        v.vx *= 0.42;
        v.vz *= 0.42;
      }

      const groundY = getSurfaceHeightAt(
        v.x,
        v.z,
        v.y,
        this.ramps,
        this.decks,
        this.buildings,
        this.placedProps
      );

      if (v.y <= groundY) {
        if (v.wasAirborne && v.airTime > 0.4 && v.occupiedByPlayer) {
          const bonus = Math.round(v.airTime * 450);
          this.player.cash += bonus;
          this.player.stuntsLanded++;
          this.saveStats();
          this.audio.playPickup(true);
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.2);
          this.showBanner(`INSANE STUNT BONUS! +$${bonus}`, '#facc15', 2.2);
          this.addPopup(`STUNT +$${bonus}`, '#facc15', v.x, v.y + 2.2, v.z);
        }
        // Launch off inclined stunt ramps!
        const prevGround = getSurfaceHeightAt(
          v.x - v.vx * 0.05,
          v.z - v.vz * 0.05,
          v.y,
          this.ramps,
          this.decks,
          this.buildings,
          this.placedProps
        );
        const slopeRise = groundY - prevGround;
        if (slopeRise > 0.08 && Math.abs(v.speed) > 13) {
          v.y = groundY;
          v.vy = Math.max(v.vy, Math.min(22, slopeRise * 12.5));
        } else {
          v.y = groundY;
          v.vy = 0;
        }
        v.airTime = 0;
        v.wasAirborne = false;
      } else {
        v.airTime += dt;
        if (v.airTime > 0.2) v.wasAirborne = true;
      }

      const spd = Math.hypot(v.vx, v.vz);
      v.wheelSpin += (v.speed >= 0 ? 1 : -1) * spd * dt * 2.5;
      v.wheels.forEach((w) => (w.rotation.x = v.wheelSpin));
      v.frontLeftPivot.rotation.y = v.steerAngle;
      v.frontRightPivot.rotation.y = v.steerAngle;

      // LAPD Police Red/Blue Strobe + Real Dynamic Street Illumination (Image 6!)
      if (v.sirenMeshRed && v.sirenMeshBlue) {
        const flash = Math.sin(this.elapsedTime * 17 + v.id) > 0;
        const sirenActive =
          (v.aiRole === 'police' || v.aiRole === 'roadblock' || v.occupiedByPlayer) &&
          (this.wantedStars > 0 || v.occupiedByPlayer);
        (v.sirenMeshRed.material as THREE.MeshStandardMaterial).emissiveIntensity =
          sirenActive && flash ? 4.2 : 0.35;
        (v.sirenMeshBlue.material as THREE.MeshStandardMaterial).emissiveIntensity =
          sirenActive && !flash ? 4.2 : 0.35;

        if (v.sirenLight) {
          const distToCam = Math.hypot(v.x - this.camera.position.x, v.z - this.camera.position.z);
          if (sirenActive && distToCam < 110) {
            v.sirenLight.color.setHex(flash ? 0xff1e2d : 0x1d7dfa);
            v.sirenLight.intensity = this.timeOfDay === 'night' ? 7.5 : 3.2;
          } else {
            v.sirenLight.intensity = 0;
          }
        }
      }

      const airPitch = v.wasAirborne ? -0.18 : v.pitch;
      v.group.position.set(v.x, v.y, v.z);
      v.group.rotation.y = v.yaw;
      v.bodyTiltGroup.rotation.x = THREE.MathUtils.damp(v.bodyTiltGroup.rotation.x, airPitch, 8, dt);
      v.bodyTiltGroup.rotation.z = v.roll;
    }

    // Vehicle-to-Vehicle Collisions & Ragdoll Pedestrian Impacts
    for (let i = 0; i < this.vehicles.length; i++) {
      const a = this.vehicles[i];
      if (a.destroyed) continue;
      for (let j = i + 1; j < this.vehicles.length; j++) {
        const b = this.vehicles[j];
        if (b.destroyed) continue;
        if (Math.abs(a.y - b.y) > 2.2) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const dist = Math.hypot(dx, dz);
        const minDist = (a.spec.width + b.spec.width) * 0.58;
        if (dist > 0.001 && dist < minDist) {
          const nx = dx / dist;
          const nz = dz / dist;
          const overlap = minDist - dist;
          a.x -= nx * overlap * 0.5;
          a.z -= nz * overlap * 0.5;
          b.x += nx * overlap * 0.5;
          b.z += nz * overlap * 0.5;

          const relSpd = Math.hypot(a.vx - b.vx, a.vz - b.vz);
          if (relSpd > 5.5) {
            const impulse = relSpd * 0.52;
            a.vx -= nx * impulse;
            a.vz -= nz * impulse;
            b.vx += nx * impulse;
            b.vz += nz * impulse;

            if (a.occupiedByPlayer || b.occupiedByPlayer) {
              this.audio.playImpact(Math.min(1, relSpd / 28));
              this.shakeIntensity = Math.max(this.shakeIntensity, Math.min(0.42, relSpd * 0.015));
              this.particles.spawnSparks((a.x + b.x) * 0.5, a.y + 0.8, (a.z + b.z) * 0.5, 0xfbbf24, 8);
              const other = a.occupiedByPlayer ? b : a;
              this.damageVehicle(other, relSpd * 1.6);
              if (other.spec.kind === 'police') this.addHeat(40);
              else this.addHeat(12);
            }
          }
        }
      }

      if (a.occupiedByPlayer && activePlay) {
        const carSpd = Math.hypot(a.vx, a.vz);
        if (carSpd > 5.5) {
          for (const npc of this.npcs) {
            if (npc.state === 'dead' || Math.abs(npc.y - a.y) > 2.0) continue;
            if (Math.hypot(npc.x - a.x, npc.z - a.z) < 2.1) {
              this.damageNpc(npc, carSpd * 4.5, a.vx * 0.85, a.vz * 0.85, true);
              this.shakeIntensity = Math.max(this.shakeIntensity, 0.16);
              this.audio.playImpact(0.55);
            }
          }
          for (const p of this.props) {
            if (p.destroyed) continue;
            if (Math.hypot(p.x - a.x, p.z - a.z) < 2.2) {
              this.damageProp(p, 100);
            }
          }
        }
      }
    }
  }

  private updateVehicleAI(v: VehicleEntity, dt: number, activePlay: boolean): void {
    if (v.aiRole === 'parked' || v.aiRole === 'roadblock') {
      v.vx = THREE.MathUtils.damp(v.vx, 0, 6, dt);
      v.vz = THREE.MathUtils.damp(v.vz, 0, 6, dt);
      v.speed = 0;
      return;
    }

    if (v.aiRole === 'police' && activePlay && this.wantedStars > 0) {
      const dx = this.player.x - v.x;
      const dz = this.player.z - v.z;
      const dist = Math.hypot(dx, dz);
      const targetYaw = Math.atan2(dx, dz);
      let diff = targetYaw - v.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      v.yaw += THREE.MathUtils.clamp(diff, -2.7 * dt, 2.7 * dt);

      const chaseSpd = dist > 14 ? 26 + this.wantedStars * 2.5 : 15;
      v.vx = THREE.MathUtils.damp(v.vx, Math.sin(v.yaw) * chaseSpd, 4.5, dt);
      v.vz = THREE.MathUtils.damp(v.vz, Math.cos(v.yaw) * chaseSpd, 4.5, dt);
      v.speed = Math.hypot(v.vx, v.vz);

      if (this.player.inVehicleId === null && dist < 2.3 && Math.abs(v.y - this.player.y) < 1.8) {
        this.damagePlayer(14);
        v.vx *= 0.25;
        v.vz *= 0.25;
      }
      return;
    }

    // Realistic LA Boulevard Traffic Cruising
    const spd = 13.5;
    v.vx = Math.sin(v.yaw) * spd;
    v.vz = Math.cos(v.yaw) * spd;
    v.speed = spd;

    v.aiTimer -= dt;
    if (Math.abs(v.x) > 282 || Math.abs(v.z) > 282) {
      v.yaw += Math.PI;
      v.x = THREE.MathUtils.clamp(v.x, -280, 280);
      v.z = THREE.MathUtils.clamp(v.z, -280, 280);
    } else if (v.aiTimer <= 0) {
      const nearRoadX = ROAD_CENTERS.some((r) => Math.abs(v.x - r) < 5);
      const nearRoadZ = ROAD_CENTERS.some((r) => Math.abs(v.z - r) < 5);
      if (nearRoadX && nearRoadZ) {
        const turn = Math.random();
        if (turn < 0.3) v.yaw += Math.PI / 2;
        else if (turn < 0.6) v.yaw -= Math.PI / 2;
        v.aiTimer = 2.6;
      }
    }
  }

  private updateNpcs(dt: number): void {
    for (const e of this.npcs) {
      if (e.state === 'dead') {
        e.respawnTimer -= dt;
        if (e.respawnTimer <= 0 && (e.role === 'gang' || e.role === 'civilian')) {
          e.state = 'patrol';
          e.hp = e.maxHp;
          e.pelvis.rotation.set(0, 0, 0);
          e.pelvis.position.set(0, 0.9, 0);
          e.group.visible = true;
        }
        continue;
      }

      // Ragdoll Knockdown Recovery!
      if (e.state === 'knockdown') {
        e.knockdownTimer -= dt;
        e.vx = THREE.MathUtils.damp(e.vx, 0, 5, dt);
        e.vz = THREE.MathUtils.damp(e.vz, 0, 5, dt);
        e.x += e.vx * dt;
        e.z += e.vz * dt;
        e.pelvis.position.y = 0.24;
        e.pelvis.rotation.x = -Math.PI * 0.46;
        e.group.position.set(e.x, e.y, e.z);
        if (e.knockdownTimer <= 0) {
          e.state = e.role === 'civilian' ? 'flee' : 'chase';
          e.pelvis.position.y = 0.9;
          e.pelvis.rotation.x = 0;
        }
        continue;
      }

      const dx = this.player.x - e.x;
      const dz = this.player.z - e.z;
      const dist = Math.hypot(dx, dz);

      const isPolice = e.role === 'officer' || e.role === 'swat';
      const hostile =
        (isPolice && this.wantedStars > 0) ||
        (e.role === 'gang' && (dist < 24 || e.hp < e.maxHp));

      if (e.role === 'civilian' && (this.wantedStars > 0 || e.hp < e.maxHp) && dist < 36) {
        // Civilians panic and sprint away with arms raised!
        e.state = 'flee';
        const fleeYaw = Math.atan2(-dx, -dz);
        e.yaw = fleeYaw;
        e.vx = Math.sin(fleeYaw) * 7.2;
        e.vz = Math.cos(fleeYaw) * 7.2;
      } else if (hostile && dist < 56) {
        const targetYaw = Math.atan2(dx, dz);
        e.yaw = targetYaw;

        // If player is surrendering with Hands Up at ★1 Wanted, officers hold fire & approach!
        if (isPolice && this.wantedStars === 1 && this.player.handsUp && this.player.inVehicleId === null) {
          e.vx = dist > 5 ? Math.sin(targetYaw) * 3.2 : 0;
          e.vz = dist > 5 ? Math.cos(targetYaw) * 3.2 : 0;
          e.state = 'chase';
        } else if (dist > 17) {
          e.state = 'chase';
          const moveSpd = e.role === 'swat' ? 7.4 : isPolice ? 6.8 : 5.6;
          e.vx = Math.sin(targetYaw) * moveSpd;
          e.vz = Math.cos(targetYaw) * moveSpd;
        } else {
          e.vx = THREE.MathUtils.damp(e.vx, 0, 8, dt);
          e.vz = THREE.MathUtils.damp(e.vz, 0, 8, dt);
          e.attackCooldown -= dt;
          if (e.state !== 'windup' && e.attackCooldown <= 0) {
            e.state = 'windup';
            e.windupTimer = 0.36;
          } else if (e.state === 'windup') {
            e.windupTimer -= dt;
            if (e.windupTimer <= 0) {
              e.state = 'chase';
              e.attackCooldown = e.role === 'swat' ? 0.75 : isPolice ? 1.1 : 1.4;
              this.fireNpcShot(e);
            }
          }
        }
      } else {
        e.state = 'patrol';
        e.patrolAngle += dt * 0.35;
        e.vx = Math.cos(e.patrolAngle) * 1.9;
        e.vz = Math.sin(e.patrolAngle) * 1.9;
        e.yaw = Math.atan2(e.vx, e.vz);
      }

      e.x += e.vx * dt;
      e.z += e.vz * dt;
      e.x = THREE.MathUtils.clamp(e.x, -WORLD_BOUND, WORLD_BOUND);
      e.z = THREE.MathUtils.clamp(e.z, -WORLD_BOUND, WORLD_BOUND);
      this.resolveBuildingCollision(e, 0.52, e.y);

      const spd = Math.hypot(e.vx, e.vz);
      e.walkPhase += dt * spd * 1.6;
      const swing = Math.sin(e.walkPhase) * Math.min(0.75, spd * 0.11);
      e.leftLeg.rotation.x = swing;
      e.leftShin.rotation.x = Math.max(0, -swing * 1.1);
      e.rightLeg.rotation.x = -swing;
      e.rightShin.rotation.x = Math.max(0, swing * 1.1);

      if (e.state === 'flee') {
        e.leftArm.rotation.x = -2.4 + swing * 0.4;
        e.rightArm.rotation.x = -2.4 - swing * 0.4;
      } else if (hostile) {
        e.rightArm.rotation.x = -Math.PI * 0.46;
        e.rightForearm.rotation.x = -0.08;
        e.leftArm.rotation.x = -swing * 0.5;
      } else {
        e.leftArm.rotation.x = -swing * 0.65;
        e.rightArm.rotation.x = swing * 0.65;
      }

      if (e.hitFlash > 0) {
        e.hitFlash -= dt;
        (e.torsoMesh.material as THREE.MeshStandardMaterial).emissive.setHex(0x991b1b);
      } else {
        (e.torsoMesh.material as THREE.MeshStandardMaterial).emissive.setHex(0x000000);
      }

      e.group.position.set(e.x, e.y, e.z);
      e.group.rotation.y = e.yaw;
    }
  }

  private fireNpcShot(e: NpcEntity): void {
    const ox = e.x;
    const oy = e.y + 1.32;
    const oz = e.z;
    const tx = this.player.x + (Math.random() - 0.5) * 1.7;
    const ty = this.player.y + 1.05;
    const tz = this.player.z + (Math.random() - 0.5) * 1.7;

    this.particles.spawnMuzzleFlash(ox, oy, oz);
    this.particles.spawnTracer(ox, oy, oz, tx, ty, tz, 0xfef08a);

    const dist = Math.hypot(tx - this.player.x, tz - this.player.z);
    if (dist < 1.35 && Math.abs(ty - (this.player.y + 1.0)) < 2.2) {
      if (this.player.inVehicleId !== null) {
        const car = this.vehicles.find((v) => v.id === this.player.inVehicleId);
        if (car) this.damageVehicle(car, 8);
        this.damagePlayer(3);
      } else {
        this.damagePlayer(e.role === 'swat' ? 12 : e.role === 'officer' ? 9 : 7);
      }
    }
  }

  private updatePropsAndPickups(dt: number): void {
    for (const p of this.props) {
      if (p.destroyed) {
        p.respawnTimer -= dt;
        if (p.respawnTimer <= 0) {
          p.destroyed = false;
          p.hp = p.kind === 'barrel' ? 25 : 45;
          p.mesh.visible = true;
        }
      }
    }

    for (const pk of this.pickups) {
      if (pk.collected) {
        pk.respawnTimer -= dt;
        if (pk.respawnTimer <= 0) {
          pk.collected = false;
          pk.mesh.visible = true;
        }
        continue;
      }

      pk.phase += dt * 2.5;
      pk.mesh.rotation.y = pk.phase;
      pk.mesh.position.y = pk.y + Math.sin(pk.phase * 1.4) * 0.14;

      const d = Math.hypot(pk.x - this.player.x, pk.z - this.player.z);
      if (
        d < (this.player.inVehicleId !== null ? 2.8 : 1.7) &&
        Math.abs(pk.y - this.player.y) < 2.4
      ) {
        pk.collected = true;
        pk.mesh.visible = false;
        pk.respawnTimer = 20;
        this.audio.playPickup(false);

        if (pk.kind === 'cash') {
          this.player.cash += pk.value;
          this.saveStats();
          this.addPopup(`+$${pk.value}`, '#22c55e', pk.x, pk.y + 1.4, pk.z);
        } else if (pk.kind === 'health') {
          this.player.health = Math.min(this.player.maxHealth, this.player.health + pk.value);
          this.addPopup(`+${pk.value} HP`, '#ef4444', pk.x, pk.y + 1.4, pk.z);
        } else if (pk.kind === 'armor') {
          this.player.armor = Math.min(100, this.player.armor + pk.value);
          this.addPopup(`+KEVLAR ARMOR`, '#3b82f6', pk.x, pk.y + 1.4, pk.z);
        } else {
          this.refillAllAmmo();
          this.addPopup(`FULL AMMO`, '#facc15', pk.x, pk.y + 1.4, pk.z);
        }
      }
    }
  }

  private damageNpc(
    e: NpcEntity,
    dmg: number,
    knockX: number,
    knockZ: number,
    causeKnockdown = false,
    isHeadshot = false
  ): void {
    e.hp -= dmg;
    e.hitFlash = 0.14;
    e.vx = knockX;
    e.vz = knockZ;
    e.x += knockX * 0.1;
    e.z += knockZ * 0.1;

    const heatGain = e.role === 'officer' || e.role === 'swat' ? 45 : 22;
    this.addHeat(heatGain);

    if (e.hp <= 0) {
      e.state = 'dead';
      // Realistic fallen ragdoll pose on the street briefly before despawn!
      e.pelvis.position.y = 0.18;
      e.pelvis.rotation.x = -Math.PI * 0.48;
      e.group.visible = false;
      e.respawnTimer = 24;
      this.player.takedowns++;
      this.savedStats.totalTakedowns++;
      const bounty = e.role === 'swat' ? 400 : e.role === 'officer' ? 300 : 150;
      this.player.cash += bounty;
      this.saveStats();
      this.hitstopTimer = 0.03;
      this.addPopup(
        isHeadshot ? `HEADSHOT +$${bounty}` : `+$${bounty}`,
        isHeadshot ? '#facc15' : '#22c55e',
        e.x,
        e.y + 1.8,
        e.z
      );
    } else if (causeKnockdown) {
      e.state = 'knockdown';
      e.knockdownTimer = 1.6;
    }
  }

  private damageProp(p: DestructibleProp, dmg: number): void {
    p.hp -= dmg;
    if (p.hp <= 0 && !p.destroyed) {
      p.destroyed = true;
      p.mesh.visible = false;
      p.respawnTimer = 25;

      if (p.kind === 'barrel') {
        this.triggerExplosion(p.x, p.y + 0.5, p.z, 8.2, 130);
      } else if (p.kind === 'hydrant') {
        // Hydrant water geyser spray!
        for (let i = 0; i < 16; i++) {
          this.particles.spawn(
            p.x,
            p.y + 0.6,
            p.z,
            (Math.random() - 0.5) * 3,
            7 + Math.random() * 6,
            (Math.random() - 0.5) * 3,
            0xe0f2fe,
            0.7,
            0.35,
            0.1,
            14
          );
        }
        this.audio.playImpact(0.45);
      } else {
        this.particles.spawnSparks(p.x, p.y + 0.6, p.z, 0xfbbf24, 10);
        this.audio.playImpact(0.45);
      }
    }
  }

  private damageVehicle(v: VehicleEntity, dmg: number): void {
    if (v.occupiedByPlayer && this.invincible) return;
    v.hp -= dmg;
    if (v.hp < v.maxHp * 0.35 && Math.random() < 0.4) {
      this.particles.spawnSmoke(v.x, v.y + 0.9, v.z, 0x3f3f46);
    }
    if (v.hp <= 0 && !v.destroyed) {
      v.destroyed = true;
      v.group.visible = false;
      if (v.sirenLight) v.sirenLight.intensity = 0;
      if (v.occupiedByPlayer) {
        this.player.inVehicleId = null;
        this.playerRig.group.visible = true;
        this.damagePlayer(35);
      }
      this.player.cash += 350;
      this.saveStats();
      this.triggerExplosion(v.x, v.y + 0.8, v.z, 8.8, 145);
      this.addPopup('VEHICLE WRECKED +$350', '#f97316', v.x, v.y + 2, v.z);
    }
  }

  private triggerExplosion(x: number, y: number, z: number, radius: number, maxDmg: number): void {
    this.audio.playExplosion();
    this.particles.spawnExplosion(x, y, z, 1.35);
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.58);
    this.hitstopTimer = 0.045;
    this.addHeat(50);

    for (const e of this.npcs) {
      if (e.state === 'dead') continue;
      const d = Math.hypot(e.x - x, e.z - z);
      if (d < radius) {
        const factor = 1 - d / radius;
        this.damageNpc(e, maxDmg * factor, (e.x - x) * 2.2, (e.z - z) * 2.2, true);
      }
    }
    for (const v of this.vehicles) {
      if (v.destroyed) continue;
      const d = Math.hypot(v.x - x, v.z - z);
      if (d < radius) {
        this.damageVehicle(v, maxDmg * 0.9 * (1 - d / radius));
      }
    }
    for (const p of this.props) {
      if (p.destroyed) continue;
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < radius) {
        this.damageProp(p, maxDmg);
      }
    }
  }

  private damagePlayer(amount: number): void {
    if (this.mode !== 'playing' || this.invincible) return;
    this.player.hitFlash = 0.16;
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.22);
    if (this.player.armor > 0) {
      const absorbed = Math.min(this.player.armor, amount * 0.68);
      this.player.armor -= absorbed;
      amount -= absorbed;
    }
    this.player.health = Math.max(0, this.player.health - amount);
    if (this.player.health <= 0) {
      this.mode = 'gameover';
      this.saveStats();
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock();
      }
      this.emitHud();
    }
  }

  private addHeat(amount: number): void {
    this.heatPoints = Math.min(500, this.heatPoints + amount);
    this.timeSinceCrime = 0;
    const prevStars = this.wantedStars;
    this.wantedStars = this.computeStars(this.heatPoints);
    if (this.wantedStars > prevStars) {
      this.showBanner(`LAPD WANTED ${'★'.repeat(this.wantedStars)}`, '#ef4444', 2.4);
      this.saveStats();
    }
  }

  private computeStars(pts: number): number {
    if (pts >= 430) return 5;
    if (pts >= 320) return 4;
    if (pts >= 200) return 3;
    if (pts >= 110) return 2;
    if (pts >= 45) return 1;
    return 0;
  }

  private updateWantedSystem(dt: number): void {
    this.timeSinceCrime += dt;
    if (this.wantedStars <= 0) return;

    let nearestPolice = 999;
    let activePoliceCars = 0;
    for (const v of this.vehicles) {
      if (!v.destroyed && v.aiRole === 'police') {
        activePoliceCars++;
        const d = Math.hypot(v.x - this.player.x, v.z - this.player.z);
        if (d < nearestPolice) nearestPolice = d;
      }
    }

    // Spawn pursuing LAPD Interceptors + Officers / SWAT
    this.policeSpawnTimer -= dt;
    if (activePoliceCars < Math.min(5, this.wantedStars + 1) && this.policeSpawnTimer <= 0) {
      this.policeSpawnTimer = 5.2;
      const angle = Math.random() * Math.PI * 2;
      const sx = THREE.MathUtils.clamp(this.player.x + Math.cos(angle) * 68, -280, 280);
      const sz = THREE.MathUtils.clamp(this.player.z + Math.sin(angle) * 68, -280, 280);
      this.spawnVehicle('police', sx, sz, angle + Math.PI, 'police');
      if (this.wantedStars >= 3) {
        this.spawnNpc('swat', sx + 2.4, sz + 2.4, this.nextEntityId);
      } else {
        this.spawnNpc('officer', sx + 2.2, sz + 2.2, this.nextEntityId);
      }
    }

    // Spawn LAPD Crime-Scene Roadblock ahead at ★3+ Wanted (Images 2, 5, 6!)
    this.roadblockTimer -= dt;
    if (this.wantedStars >= 3 && this.roadblockTimer <= 0) {
      this.roadblockTimer = 22;
      const fwdX = -Math.sin(this.camYaw);
      const fwdZ = -Math.cos(this.camYaw);
      const rbx = THREE.MathUtils.clamp(this.player.x + fwdX * 72, -270, 270);
      const rbz = THREE.MathUtils.clamp(this.player.z + fwdZ * 72, -270, 270);
      this.spawnVehicle('police', rbx - 2.6, rbz, this.camYaw + 1.35, 'roadblock');
      this.spawnNpc('swat', rbx + 2.6, rbz, this.nextEntityId);
    }

    const evading = this.timeSinceCrime > 5.0 && nearestPolice > 42;
    if (evading) {
      this.heatPoints = Math.max(0, this.heatPoints - 22 * dt);
      const nextStars = this.computeStars(this.heatPoints);
      if (nextStars === 0 && this.wantedStars > 0) {
        this.showBanner('LAPD PURSUIT EVADED', '#22c55e', 2.0);
      }
      this.wantedStars = nextStars;
    }
  }

  private updateCamera(dt: number): void {
    const inCar = this.player.inVehicleId !== null;
    const car = inCar ? this.vehicles.find((v) => v.id === this.player.inVehicleId) : undefined;
    const scoped = this.isSniperScoped();

    // Auto-align chase cam gently when driving
    if (
      car &&
      Math.abs(car.speed) > 2 &&
      !this.mouseRightDown &&
      document.pointerLockElement !== this.renderer.domElement
    ) {
      const targetYaw = car.yaw + Math.PI;
      let diff = targetYaw - this.camYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.camYaw += diff * Math.min(1, 2.8 * dt);
    }

    if (scoped || this.cameraView === 'first') {
      // First-Person / Sniper Scope / Hood Cam!
      const eyeH = car ? (car.spec.category === 'bike' ? 1.48 : 1.36) : 1.66;
      const fwdOff = car ? 0.35 : 0.12;
      const fwdX = -Math.sin(this.camYaw) * Math.cos(this.camPitch);
      const fwdY = -Math.sin(this.camPitch);
      const fwdZ = -Math.cos(this.camYaw) * Math.cos(this.camPitch);

      // Subtle breathing sway when scoped in with AWM Sniper!
      const swayX = scoped ? Math.sin(this.elapsedTime * 1.9) * 0.0022 : 0;
      const swayY = scoped ? Math.cos(this.elapsedTime * 2.5) * 0.0022 : 0;

      this.camera.position.set(
        this.player.x + fwdX * fwdOff,
        this.player.y + eyeH,
        this.player.z + fwdZ * fwdOff
      );
      this.camera.lookAt(
        this.camera.position.x + (fwdX + swayX) * 40,
        this.camera.position.y + (fwdY + swayY) * 40,
        this.camera.position.z + fwdZ * 40
      );
    } else {
      const closeMode = this.cameraView === 'close' || this.player.adsActive;
      const dist = car
        ? closeMode
          ? 6.4
          : car.spec.category === 'bike'
          ? 6.8
          : 8.8
        : closeMode
        ? 3.1
        : 5.0;
      const heightOff = car ? (closeMode ? 2.1 : 2.85) : closeMode ? 1.85 : 2.15;
      const shoulderRight = !car && closeMode ? 0.58 : 0;

      const rightX = Math.cos(this.camYaw);
      const rightZ = -Math.sin(this.camYaw);

      const targetCamX =
        this.player.x +
        rightX * shoulderRight +
        Math.sin(this.camYaw) * Math.cos(this.camPitch) * dist;
      const targetCamY = Math.max(
        0.75,
        this.player.y + heightOff + Math.sin(this.camPitch) * dist * 0.72
      );
      const targetCamZ =
        this.player.z +
        rightZ * shoulderRight +
        Math.cos(this.camYaw) * Math.cos(this.camPitch) * dist;

      this.camPos.x = THREE.MathUtils.damp(this.camPos.x, targetCamX, 15, dt);
      this.camPos.y = THREE.MathUtils.damp(this.camPos.y, targetCamY, 15, dt);
      this.camPos.z = THREE.MathUtils.damp(this.camPos.z, targetCamZ, 15, dt);

      const lookY = car ? 1.15 : 1.52;
      this.camLook.x = THREE.MathUtils.damp(
        this.camLook.x,
        this.player.x + rightX * shoulderRight * 0.7,
        18,
        dt
      );
      this.camLook.y = THREE.MathUtils.damp(
        this.camLook.y,
        this.player.y + lookY - Math.sin(this.camPitch) * 1.6,
        18,
        dt
      );
      this.camLook.z = THREE.MathUtils.damp(
        this.camLook.z,
        this.player.z + rightZ * shoulderRight * 0.7,
        18,
        dt
      );

      let sx = 0;
      let sy = 0;
      if (this.shakeIntensity > 0.002) {
        sx = (Math.random() - 0.5) * this.shakeIntensity;
        sy = (Math.random() - 0.5) * this.shakeIntensity;
        this.shakeIntensity = THREE.MathUtils.damp(this.shakeIntensity, 0, 12, dt);
      }

      this.camera.position.set(this.camPos.x + sx, this.camPos.y + sy, this.camPos.z);
      this.camera.lookAt(this.camLook.x, this.camLook.y, this.camLook.z);
    }

    // Smooth Optical Zoom FOV (18° Sniper Scope, 46° Over-Shoulder ADS, 76° Nitro Speed!)
    const targetFov = scoped
      ? 18
      : this.player.adsActive && !car
      ? 45
      : car && car.boosting
      ? 76
      : car
      ? 66
      : 61;
    if (Math.abs(this.camera.fov - targetFov) > 0.08) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 11, dt);
      this.camera.updateProjectionMatrix();
    }

    // Keep Directional Sun Shadow Frustum centered on player
    this.sunLight.position.set(this.player.x + 55, this.player.y + 92, this.player.z + 45);
    this.sunLight.target.position.set(this.player.x, this.player.y, this.player.z);
  }

  private resolveBuildingCollision(
    entity: { x: number; z: number },
    radius: number,
    entityY: number
  ): boolean {
    let hit = false;
    for (let i = 0; i < this.buildings.length; i++) {
      const b = this.buildings[i];
      // Allow standing/driving on walkable roofs if above building height!
      if (b.walkableRoof && entityY >= b.height - 0.55) continue;

      const cx = THREE.MathUtils.clamp(entity.x, b.minX, b.maxX);
      const cz = THREE.MathUtils.clamp(entity.z, b.minZ, b.maxZ);
      const dx = entity.x - cx;
      const dz = entity.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 < radius * radius) {
        hit = true;
        const d = Math.sqrt(d2);
        if (d > 0.0001) {
          entity.x = cx + (dx / d) * radius;
          entity.z = cz + (dz / d) * radius;
        } else {
          entity.x = b.minX - radius;
        }
      }
    }
    return hit;
  }

  private rayIntersectSphere(
    ro: THREE.Vector3,
    rd: THREE.Vector3,
    cx: number,
    cy: number,
    cz: number,
    r: number,
    maxDist: number
  ): number | null {
    const ocx = ro.x - cx;
    const ocy = ro.y - cy;
    const ocz = ro.z - cz;
    const b = ocx * rd.x + ocy * rd.y + ocz * rd.z;
    const c = ocx * ocx + ocy * ocy + ocz * ocz - r * r;
    const disc = b * b - c;
    if (disc < 0) return null;
    const t = -b - Math.sqrt(disc);
    if (t >= 0 && t <= maxDist) return t;
    return null;
  }

  private rayIntersectAABB(
    ro: THREE.Vector3,
    rd: THREE.Vector3,
    minX: number,
    minY: number,
    minZ: number,
    maxX: number,
    maxY: number,
    maxZ: number,
    maxDist: number
  ): number | null {
    let tmin = 0;
    let tmax = maxDist;
    const axes: Array<[number, number, number, number]> = [
      [ro.x, rd.x, minX, maxX],
      [ro.y, rd.y, minY, maxY],
      [ro.z, rd.z, minZ, maxZ],
    ];
    for (const [o, d, mn, mx] of axes) {
      if (Math.abs(d) < 1e-6) {
        if (o < mn || o > mx) return null;
      } else {
        let t1 = (mn - o) / d;
        let t2 = (mx - o) / d;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
        }
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) return null;
      }
    }
    return tmin;
  }

  private emitHud(): void {
    const car =
      this.player.inVehicleId !== null
        ? this.vehicles.find((v) => v.id === this.player.inVehicleId)
        : undefined;
    const nearCar = !car ? this.findNearestVehicle(5.2) : null;
    const weaponSpec = WEAPONS[this.player.weaponId];

    const radarRange = 115;
    const blips: RadarBlip[] = [];
    for (const v of this.vehicles) {
      if (v.destroyed || v.occupiedByPlayer) continue;
      const dx = (v.x - this.player.x) / radarRange;
      const dz = (v.z - this.player.z) / radarRange;
      if (dx * dx + dz * dz <= 1) {
        blips.push({
          dx,
          dz,
          kind: v.aiRole === 'police' || v.aiRole === 'roadblock' ? 'police' : 'car',
        });
      }
    }
    for (const e of this.npcs) {
      if (e.state === 'dead' || e.role === 'civilian') continue;
      const dx = (e.x - this.player.x) / radarRange;
      const dz = (e.z - this.player.z) / radarRange;
      if (dx * dx + dz * dz <= 1) {
        blips.push({
          dx,
          dz,
          kind: e.role === 'officer' || e.role === 'swat' ? 'police' : 'enemy',
        });
      }
    }
    for (const r of this.ramps) {
      const dx = (r.x - this.player.x) / radarRange;
      const dz = (r.z - this.player.z) / radarRange;
      if (dx * dx + dz * dz <= 1) {
        blips.push({ dx, dz, kind: 'ramp' });
      }
    }

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const screenPopups: FloatingPopup[] = [];
    for (const p of this.popups) {
      _proj.set(p.wx, p.wy + p.age * 1.4, p.wz).project(this.camera);
      if (_proj.z < 1) {
        screenPopups.push({
          id: p.id,
          text: p.text,
          color: p.color,
          screenX: (_proj.x * 0.5 + 0.5) * w,
          screenY: (-_proj.y * 0.5 + 0.5) * h,
        });
      }
    }

    const starThresholds = [0, 45, 110, 200, 320, 430, 500];
    const lo = starThresholds[this.wantedStars];
    const hi = starThresholds[this.wantedStars + 1];
    const heatProgress = THREE.MathUtils.clamp((this.heatPoints - lo) / Math.max(1, hi - lo), 0, 1);

    let nearestPolice = 999;
    for (const v of this.vehicles) {
      if (!v.destroyed && v.aiRole === 'police') {
        const d = Math.hypot(v.x - this.player.x, v.z - this.player.z);
        if (d < nearestPolice) nearestPolice = d;
      }
    }

    this.onHudUpdate({
      mode: this.mode,
      timeOfDay: this.timeOfDay,
      graphicsQuality: this.graphicsQuality,
      cameraView: this.cameraView,
      health: Math.ceil(this.player.health),
      maxHealth: this.player.maxHealth,
      armor: Math.ceil(this.player.armor),
      cash: this.player.cash,
      highScore: Math.max(this.savedStats.highScore, this.player.cash),
      wantedStars: this.wantedStars,
      heatProgress,
      evadingPolice: this.wantedStars > 0 && this.timeSinceCrime > 5.0 && nearestPolice > 42,
      weaponId: this.player.weaponId,
      weaponName: weaponSpec.name,
      ammo: this.player.ammo[this.player.weaponId],
      reserveAmmo: this.player.reserve[this.player.weaponId],
      magSize: weaponSpec.magSize,
      reloading: this.player.reloading,
      adsActive: this.player.adsActive,
      sniperScoped: this.isSniperScoped(),
      handsUp: this.player.handsUp,
      invincible: this.invincible,
      moonGravity: this.moonGravity,
      slowMo: this.slowMo,
      inVehicle: Boolean(car),
      vehicleKind: car ? car.spec.kind : null,
      vehicleName: car ? car.spec.label : '',
      isBike: car ? car.spec.category === 'bike' : false,
      headlightsOn: car ? car.headlightsOn : false,
      speedMph: car ? Math.round(Math.hypot(car.vx, car.vz) * 2.55) : 0,
      nitro: car ? Math.round(car.nitro) : 0,
      nearbyVehiclePrompt: nearCar ? nearCar.spec.label : null,
      hitMarkerTicks: this.hitMarkerTicks,
      bannerText: this.bannerText,
      bannerColor: this.bannerColor,
      takedowns: this.player.takedowns,
      stuntsLanded: this.player.stuntsLanded,
      district: getDistrictAt(this.player.x, this.player.z),
      playerYaw: this.camYaw,
      radarBlips: blips,
      popups: screenPopups,
      chatMessages: this.chatMessages,
      editor: {
        selectedKind: this.editorState.selectedKind,
        selectedPlacedId: this.editorState.selectedPlacedId,
        snapGrid: this.editorState.snapGrid,
        rotationDeg: this.editorState.rotationDeg,
        elevation: Math.round(this.editorState.targetY * 10) / 10,
        placedCount: this.placedProps.length,
      },
      muted: this.audio.isMuted(),
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.cleanupListeners();
    this.audio.updateContinuous({
      active: false,
      inVehicle: false,
      isBike: false,
      speedRatio: 0,
      boosting: false,
      drifting: false,
      wantedStars: 0,
      time: 0,
    });
    if (this.composer) this.composer.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
