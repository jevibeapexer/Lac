import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GameAudio } from './audio';
import {
  buildCharacterModel,
  buildDestructibleProp,
  buildPickupMesh,
  buildVehicleModel,
  CharacterRig,
  VEHICLE_SPECS,
} from './models';
import { ParticlePool } from './particles';
import { createProceduralTextures, ProceduralTextures } from './textures';
import {
  BuildingAABB,
  DestructibleProp,
  EnemyEntity,
  FloatingPopup,
  GameMode,
  HudSnapshot,
  PickupEntity,
  RadarBlip,
  RampData,
  SavedStats,
  VehicleEntity,
  VehicleKind,
  VirtualInput,
  WeaponId,
  WeaponSpec,
} from './types';
import {
  BLOCK_CENTERS,
  buildLosAngelesWorld,
  getDistrictAt,
  getRampHeightAt,
  ROAD_CENTERS,
  WORLD_BOUND,
} from './world';

export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  pistol: {
    id: 'pistol',
    name: 'Neon 9mm',
    shortLabel: '9MM',
    fireInterval: 0.24,
    damage: 34,
    range: 75,
    spread: 0.018,
    projectileSpeed: 120,
    magSize: 12,
    reloadTime: 1.0,
    color: 0x00f5d4,
  },
  smg: {
    id: 'smg',
    name: 'Cyber SMG',
    shortLabel: 'SMG',
    fireInterval: 0.09,
    damage: 19,
    range: 65,
    spread: 0.055,
    projectileSpeed: 110,
    magSize: 32,
    reloadTime: 1.25,
    color: 0xff2a85,
  },
  plasma: {
    id: 'plasma',
    name: 'Nova Launcher',
    shortLabel: 'NOVA',
    fireInterval: 0.68,
    damage: 95,
    range: 85,
    spread: 0.01,
    projectileSpeed: 68,
    magSize: 5,
    reloadTime: 1.65,
    color: 0xfbbf24,
    explosiveRadius: 6.5,
  },
};

const WEAPON_ORDER: WeaponId[] = ['pistol', 'smg', 'plasma'];

const STORAGE_KEY = 'neon_syndicate_la_stats_v1';

// Pre-allocated math helpers (Zero GC in render loop)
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
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private keyLight: THREE.DirectionalLight;
  private textures: ProceduralTextures;
  private particles: ParticlePool;
  private isSoftwareGl: boolean;

  private buildings: BuildingAABB[] = [];
  private ramps: RampData[] = [];
  private vehicles: VehicleEntity[] = [];
  private enemies: EnemyEntity[] = [];
  private props: DestructibleProp[] = [];
  private pickups: PickupEntity[] = [];
  private popups: WorldPopup[] = [];

  private playerRig!: CharacterRig;
  private player = {
    x: 0,
    y: 0.24,
    z: 28,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: Math.PI,
    walkPhase: 0,
    health: 100,
    maxHealth: 100,
    armor: 50,
    cash: 0,
    coyoteTimer: 0,
    jumpBuffer: 0,
    grounded: true,
    inVehicleId: null as number | null,
    weaponId: 'pistol' as WeaponId,
    ammo: { pistol: 12, smg: 32, plasma: 5 } as Record<WeaponId, number>,
    reloading: false,
    reloadTimer: 0,
    fireCooldown: 0,
    hitFlash: 0,
    takedowns: 0,
    stuntsLanded: 0,
  };

  private mode: GameMode = 'title';
  private savedStats: SavedStats = { highScore: 0, bestWanted: 0, totalTakedowns: 0 };

  // Wanted / Heat system
  private heatPoints = 0; // 0..500
  private wantedStars = 0; // 0..5
  private timeSinceCrime = 10;
  private policeSpawnTimer = 0;

  // Camera & Juice
  private camYaw = Math.PI;
  private camPitch = 0.26;
  private camPos = new THREE.Vector3(0, 6, 40);
  private camLook = new THREE.Vector3(0, 1.5, 28);
  private shakeIntensity = 0;
  private hitstopTimer = 0;
  private hitMarkerTicks = 0;
  private bannerText: string | null = null;
  private bannerColor = '#00f5d4';
  private bannerTimer = 0;

  // Input state
  private keys = new Set<string>();
  private mouseFiring = false;
  private mouseRightLooking = false;
  private lastMouseX = 0;
  private lastMouseY = 0;
  private virtualInput: VirtualInput = {
    moveX: 0,
    moveY: 0,
    lookDeltaX: 0,
    lookDeltaY: 0,
    firing: false,
    sprinting: false,
    jumpOrDrift: false,
    enterExitPressed: false,
    cycleWeaponPressed: false,
    reloadPressed: false,
  };
  private prevJumpKey = false;
  private prevEnterKey = false;
  private prevCycleKey = false;
  private prevReloadKey = false;

  // Loop state
  private clock = new THREE.Clock();
  private elapsedTime = 0;
  private hudEmitTimer = 0;
  private frameId = 0;
  private disposed = false;
  private nextEntityId = 1;
  private nextPopupId = 1;

  constructor(container: HTMLElement, onHudUpdate: (hud: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.loadStats();

    // Detect software WebGL
    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    // Scene & Twilight Neon-Sunset Atmosphere
    this.scene = new THREE.Scene();
    const skyColor = new THREE.Color(0x160f29);
    this.scene.background = skyColor;
    this.scene.fog = new THREE.FogExp2(0x160f29, 0.0052);

    // Studio Environment Reflection (mandatory for metallic clearcoat car paint)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Camera
    this.camera = new THREE.PerspectiveCamera(64, width / height, 0.2, 420);

    // 3-Point Warm/Cool Sunset Lighting
    const hemi = new THREE.HemisphereLight(0x7c3aed, 0x0f172a, 0.85);
    this.scene.add(hemi);

    this.keyLight = new THREE.DirectionalLight(0xffb88c, 2.2);
    this.keyLight.position.set(45, 72, 35);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 5;
    this.keyLight.shadow.camera.far = 160;
    const d = 48;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    const rimLight = new THREE.DirectionalLight(0x00f5d4, 0.7);
    rimLight.position.set(-40, 28, -50);
    this.scene.add(rimLight);

    // Textures & World
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);
    const worldRes = buildLosAngelesWorld(this.scene, this.textures);
    this.buildings = worldRes.buildings;
    this.ramps = worldRes.ramps;

    this.particles = new ParticlePool(this.scene);

    // Player & Initial Entities
    this.playerRig = buildCharacterModel('player', this.textures.contactShadow);
    this.scene.add(this.playerRig.group);
    this.spawnWorldEntities();
    this.resetPlayerState();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.emitHud();
    this.startLoop();
  }

  private loadStats(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SavedStats>;
        this.savedStats = {
          highScore: parsed.highScore ?? 0,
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
    // 1. Starter parked flashy cars right near spawn (0, 0, 28)
    this.spawnVehicle('sports', 6.5, 19, Math.PI, 'parked', 0xff2a85);
    this.spawnVehicle('muscle', -6.5, 16, Math.PI, 'parked', 0xfbbf24);
    this.spawnVehicle('suv', 24, 34, Math.PI * 0.5, 'parked', 0x38bdf8);

    // Additional parked cars around city blocks
    const parkedSpots: Array<{ kind: VehicleKind; x: number; z: number; yaw: number }> = [
      { kind: 'sports', x: -34, z: -20, yaw: 0 },
      { kind: 'muscle', x: 34, z: -50, yaw: Math.PI },
      { kind: 'suv', x: -80, z: 22, yaw: Math.PI / 2 },
      { kind: 'sports', x: 80, z: 48, yaw: -Math.PI / 2 },
      { kind: 'police', x: 34, z: 22, yaw: Math.PI },
    ];
    parkedSpots.forEach((s) => this.spawnVehicle(s.kind, s.x, s.z, s.yaw, 'parked'));

    // 2. Ambient Traffic Cars cruising LA avenues
    const trafficColors = [0xec4899, 0x06b6d4, 0xfbbf24, 0xa855f7, 0x10b981, 0xf43f5e];
    const kinds: VehicleKind[] = ['sports', 'muscle', 'suv'];
    for (let i = 0; i < 12; i++) {
      const onNS = i % 2 === 0;
      const roadCoord = ROAD_CENTERS[(i * 2) % ROAD_CENTERS.length];
      const posAlong = -110 + ((i * 37) % 220);
      const laneOff = i % 4 < 2 ? 3.5 : -3.5;
      const dir = laneOff > 0 ? 1 : -1;
      const x = onNS ? roadCoord + laneOff : posAlong;
      const z = onNS ? posAlong : roadCoord + laneOff;
      const yaw = onNS ? (dir > 0 ? 0 : Math.PI) : dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      this.spawnVehicle(
        kinds[i % kinds.length],
        x,
        z,
        yaw,
        'traffic',
        trafficColors[i % trafficColors.length]
      );
    }

    // 3. Destructible Crates & Explosive Barrels
    const propSpots: Array<{ kind: 'crate' | 'barrel' | 'hydrant'; x: number; z: number }> = [
      { kind: 'barrel', x: 11, z: 4 },
      { kind: 'barrel', x: 12.6, z: 4.5 },
      { kind: 'crate', x: -11, z: 6 },
      { kind: 'crate', x: -12.5, z: 7.5 },
      { kind: 'barrel', x: -12, z: -12 },
      { kind: 'hydrant', x: 8.5, z: 24 },
      { kind: 'hydrant', x: -8.5, z: 24 },
      { kind: 'barrel', x: 24, z: -20 },
      { kind: 'crate', x: 25.5, z: -20 },
      { kind: 'barrel', x: -24, z: 42 },
      { kind: 'crate', x: 48, z: 10 },
      { kind: 'barrel', x: 50, z: 11 },
      { kind: 'barrel', x: -50, z: -48 },
      { kind: 'crate', x: -52, z: -48 },
      { kind: 'barrel', x: 84, z: -14 },
      { kind: 'barrel', x: -84, z: 14 },
    ];
    propSpots.forEach((p) => {
      const mesh = buildDestructibleProp(p.kind);
      mesh.position.set(p.x, 0.24, p.z);
      this.scene.add(mesh);
      this.props.push({
        id: this.nextEntityId++,
        kind: p.kind,
        mesh,
        x: p.x,
        y: 0.24,
        z: p.z,
        radius: p.kind === 'crate' ? 0.85 : 0.6,
        hp: p.kind === 'barrel' ? 25 : 40,
        destroyed: false,
        respawnTimer: 0,
      });
    });

    // 4. Rival Syndicate Thugs in plazas
    const thugSpots = [
      [15, 0],
      [19, -5],
      [-16, -2],
      [42, 42],
      [-42, 42],
      [42, -42],
      [-42, -42],
      [98, 12],
      [-98, -14],
      [0, 72],
    ];
    thugSpots.forEach(([tx, tz]) => {
      this.spawnEnemy('thug', tx, tz);
    });

    // 5. Collectible Holographic Cash, Medkits & Ammo
    const pickupSpots: Array<{ kind: 'cash' | 'health' | 'ammo'; x: number; z: number; value: number }> = [
      { kind: 'cash', x: 0, z: 6, value: 250 },
      { kind: 'ammo', x: -9, z: 20, value: 30 },
      { kind: 'cash', x: 0, z: -22, value: 500 }, // Right past the first stunt ramp!
      { kind: 'health', x: 16, z: 16, value: 45 },
      { kind: 'cash', x: 56, z: 0, value: 400 },
      { kind: 'cash', x: -56, z: 0, value: 400 },
      { kind: 'health', x: 0, z: -56, value: 50 },
      { kind: 'ammo', x: 28, z: 56, value: 35 },
      { kind: 'cash', x: -84, z: -56, value: 600 },
      { kind: 'cash', x: 84, z: 56, value: 600 },
    ];
    pickupSpots.forEach((pk) => {
      const mesh = buildPickupMesh(pk.kind);
      mesh.position.set(pk.x, 0.24, pk.z);
      this.scene.add(mesh);
      this.pickups.push({
        id: this.nextEntityId++,
        kind: pk.kind,
        mesh,
        x: pk.x,
        y: 0.24,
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
    aiRole: 'parked' | 'traffic' | 'police',
    customColor?: number
  ): VehicleEntity {
    const spec = VEHICLE_SPECS[kind];
    const rig = buildVehicleModel(spec, this.textures.contactShadow, customColor);
    rig.group.position.set(x, 0.03, z);
    rig.group.rotation.y = yaw;
    this.scene.add(rig.group);

    const v: VehicleEntity = {
      id: this.nextEntityId++,
      spec,
      group: rig.group,
      wheels: rig.wheels,
      frontLeftPivot: rig.frontLeftPivot,
      frontRightPivot: rig.frontRightPivot,
      brakeLights: rig.brakeLights,
      sirenMeshRed: rig.sirenMeshRed,
      sirenMeshBlue: rig.sirenMeshBlue,
      turboFlameLeft: rig.turboFlameLeft,
      turboFlameRight: rig.turboFlameRight,
      x,
      y: 0.03,
      z,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw,
      speed: 0,
      steerAngle: 0,
      wheelSpin: 0,
      hp: kind === 'suv' ? 220 : kind === 'police' ? 180 : 140,
      maxHp: kind === 'suv' ? 220 : kind === 'police' ? 180 : 140,
      drifting: false,
      boosting: false,
      nitro: 100,
      occupiedByPlayer: false,
      aiRole,
      aiTimer: 0,
      aiTargetX: x,
      aiTargetZ: z,
      aiLaneDir: 1,
      destroyed: false,
      explodeTimer: 0,
      hitFlash: 0,
      airTime: 0,
      wasAirborne: false,
    };
    this.vehicles.push(v);
    return v;
  }

  private spawnEnemy(role: 'thug' | 'officer', x: number, z: number): EnemyEntity {
    const rig = buildCharacterModel(role, this.textures.contactShadow);
    rig.group.position.set(x, 0.24, z);
    this.scene.add(rig.group);
    const e: EnemyEntity = {
      id: this.nextEntityId++,
      role,
      group: rig.group,
      leftLeg: rig.leftLeg,
      rightLeg: rig.rightLeg,
      rightArm: rig.rightArm,
      bodyMesh: rig.bodyMesh,
      x,
      y: 0.24,
      z,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: Math.random() * Math.PI * 2,
      hp: role === 'officer' ? 90 : 65,
      maxHp: role === 'officer' ? 90 : 65,
      attackCooldown: 0.8 + Math.random() * 1.2,
      windupTimer: 0,
      state: 'patrol',
      patrolAngle: Math.random() * Math.PI * 2,
      hitFlash: 0,
      respawnTimer: 0,
    };
    this.enemies.push(e);
    return e;
  }

  private resetPlayerState(): void {
    // Exit any current vehicle cleanly
    if (this.player.inVehicleId !== null) {
      const v = this.vehicles.find((c) => c.id === this.player.inVehicleId);
      if (v) v.occupiedByPlayer = false;
    }
    this.player.inVehicleId = null;
    this.player.x = 0;
    this.player.y = 0.24;
    this.player.z = 28;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.vz = 0;
    this.player.yaw = Math.PI;
    this.player.health = 100;
    this.player.armor = 50;
    this.player.cash = 0;
    this.player.weaponId = 'pistol';
    this.player.ammo = { pistol: 12, smg: 32, plasma: 5 };
    this.player.reloading = false;
    this.player.reloadTimer = 0;
    this.player.takedowns = 0;
    this.player.stuntsLanded = 0;
    this.playerRig.group.visible = true;
    this.playerRig.group.position.set(this.player.x, this.player.y, this.player.z);

    this.heatPoints = 0;
    this.wantedStars = 0;
    this.timeSinceCrime = 10;
    this.camYaw = Math.PI;
    this.camPitch = 0.26;
    this.bannerText = null;

    // Remove spawned police cruisers beyond initial ones & reset enemy health
    for (let i = this.vehicles.length - 1; i >= 0; i--) {
      const v = this.vehicles[i];
      if (v.aiRole === 'police' && i >= 8) {
        this.scene.remove(v.group);
        this.vehicles.splice(i, 1);
      } else if (v.destroyed) {
        v.destroyed = false;
        v.hp = v.maxHp;
        v.group.visible = true;
      }
    }
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.role === 'officer') {
        this.scene.remove(e.group);
        this.enemies.splice(i, 1);
      } else {
        e.state = 'patrol';
        e.hp = e.maxHp;
        e.group.visible = true;
      }
    }
  }

  public startGame(): void {
    this.audio.unlock();
    this.audio.playUiClick();
    this.resetPlayerState();
    this.mode = 'playing';
    this.showBanner('WELCOME TO NEON LA — JACK A RIDE OR CAUSE MAYHEM', '#00f5d4', 3.0);
    this.emitHud();
  }

  public togglePause(): void {
    this.audio.playUiClick();
    if (this.mode === 'playing') {
      this.mode = 'paused';
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock();
      }
    } else if (this.mode === 'paused') {
      this.mode = 'playing';
    }
    this.emitHud();
  }

  public restartGame(): void {
    this.audio.unlock();
    this.audio.playUiClick();
    this.resetPlayerState();
    this.mode = 'playing';
    this.showBanner('BACK ON THE STREETS', '#ff2a85', 2.2);
    this.emitHud();
  }

  public toggleMute(): boolean {
    const m = this.audio.toggleMute();
    this.emitHud();
    return m;
  }

  public selectWeapon(w: WeaponId): void {
    if (this.player.weaponId === w) return;
    this.player.weaponId = w;
    this.player.reloading = false;
    this.audio.playUiClick();
    this.emitHud();
  }

  public setVirtualInput(patch: Partial<VirtualInput>): void {
    Object.assign(this.virtualInput, patch);
  }

  public triggerVirtualAction(action: 'enterExit' | 'cycleWeapon' | 'reload'): void {
    this.audio.unlock();
    if (action === 'enterExit') this.virtualInput.enterExitPressed = true;
    if (action === 'cycleWeapon') this.virtualInput.cycleWeaponPressed = true;
    if (action === 'reload') this.virtualInput.reloadPressed = true;
  }

  public addLookDelta(dx: number, dy: number): void {
    this.virtualInput.lookDeltaX += dx;
    this.virtualInput.lookDeltaY += dy;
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
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        if (this.mode === 'playing' || this.mode === 'paused') {
          this.togglePause();
        }
        return;
      }
      if ((e.code === 'Enter' || e.code === 'Space') && this.mode === 'title') {
        e.preventDefault();
        this.startGame();
        return;
      }
      if ((e.code === 'Enter' || e.code === 'Space') && this.mode === 'gameover') {
        e.preventDefault();
        this.restartGame();
        return;
      }
      if (e.code === 'Digit1') this.selectWeapon('pistol');
      if (e.code === 'Digit2') this.selectWeapon('smg');
      if (e.code === 'Digit3') this.selectWeapon('plasma');
      if (e.code === 'KeyM') this.toggleMute();

      this.keys.add(e.code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      this.keys.delete(e.code);
    };

    const onBlur = () => {
      this.keys.clear();
      this.mouseFiring = false;
      this.mouseRightLooking = false;
    };

    const canvas = this.renderer.domElement;
    const onMouseDown = (e: MouseEvent) => {
      if (this.mode !== 'playing') return;
      this.audio.unlock();
      if (e.button === 0) {
        this.mouseFiring = true;
        // Request pointer lock seamlessly when clicking playfield on desktop
        if (document.pointerLockElement !== canvas && !('ontouchstart' in window)) {
          try {
            const p = canvas.requestPointerLock() as unknown as Promise<void> | undefined;
            if (p && typeof p.catch === 'function') p.catch(() => {});
          } catch {
            // fallback works without pointer lock
          }
        }
      } else if (e.button === 2) {
        this.mouseRightLooking = true;
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 0) this.mouseFiring = false;
      if (e.button === 2) this.mouseRightLooking = false;
    };

    const onMouseMove = (e: MouseEvent) => {
      if (this.mode !== 'playing') return;
      if (document.pointerLockElement === canvas) {
        this.camYaw -= e.movementX * 0.0026;
        this.camPitch = THREE.MathUtils.clamp(this.camPitch + e.movementY * 0.002, -0.18, 0.85);
      } else if (this.mouseRightLooking) {
        const dx = e.clientX - this.lastMouseX;
        const dy = e.clientY - this.lastMouseY;
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
        this.camYaw -= dx * 0.0045;
        this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0035, -0.18, 0.85);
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
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (this.disposed) return;
      const rawDt = this.clock.getDelta();
      const dt = Math.min(rawDt, 0.05);
      this.step(dt);
      this.renderer.render(this.scene, this.camera);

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

    if (this.mode === 'title') {
      // Live atmospheric camera pan over Neon LA with cruising traffic
      this.updateVehicles(dt, false);
      this.particles.update(dt);
      const ang = this.elapsedTime * 0.14;
      const cx = Math.sin(ang) * 44;
      const cz = Math.cos(ang) * 44;
      this.camera.position.set(cx, 19 + Math.sin(ang * 2) * 3, cz);
      this.camera.lookAt(0, 6, -12);
      this.audio.updateContinuous({
        active: false,
        inVehicle: false,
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
        speedRatio: 0,
        boosting: false,
        drifting: false,
        wantedStars: 0,
        time: this.elapsedTime,
      });
      return;
    }

    // Hitstop micro-freeze for juicy heavy impact punch
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.particles.update(dt * 0.25);
      this.updateCamera(dt);
      return;
    }

    // Consume look deltas from touch drag
    if (this.virtualInput.lookDeltaX !== 0 || this.virtualInput.lookDeltaY !== 0) {
      this.camYaw -= this.virtualInput.lookDeltaX * 0.0052;
      this.camPitch = THREE.MathUtils.clamp(
        this.camPitch + this.virtualInput.lookDeltaY * 0.004,
        -0.18,
        0.85
      );
      this.virtualInput.lookDeltaX = 0;
      this.virtualInput.lookDeltaY = 0;
    }

    // Keyboard camera yaw assist (ArrowLeft / ArrowRight when on foot, or Q/E? No, Q cycles weapon, E enters car)
    if (this.player.inVehicleId === null) {
      if (this.keys.has('ArrowLeft')) this.camYaw += 2.2 * dt;
      if (this.keys.has('ArrowRight')) this.camYaw -= 2.2 * dt;
    }

    // Edge-triggered actions
    const enterDown = this.keys.has('KeyE') || this.keys.has('KeyF');
    const enterJustPressed = (enterDown && !this.prevEnterKey) || this.virtualInput.enterExitPressed;
    this.prevEnterKey = enterDown;
    this.virtualInput.enterExitPressed = false;

    const cycleDown = this.keys.has('KeyQ');
    const cycleJustPressed = (cycleDown && !this.prevCycleKey) || this.virtualInput.cycleWeaponPressed;
    this.prevCycleKey = cycleDown;
    this.virtualInput.cycleWeaponPressed = false;

    const reloadDown = this.keys.has('KeyR');
    const reloadJustPressed = (reloadDown && !this.prevReloadKey) || this.virtualInput.reloadPressed;
    this.prevReloadKey = reloadDown;
    this.virtualInput.reloadPressed = false;

    if (cycleJustPressed) {
      const idx = (WEAPON_ORDER.indexOf(this.player.weaponId) + 1) % WEAPON_ORDER.length;
      this.selectWeapon(WEAPON_ORDER[idx]);
    }
    if (reloadJustPressed && !this.player.reloading) {
      const spec = WEAPONS[this.player.weaponId];
      if (this.player.ammo[this.player.weaponId] < spec.magSize) {
        this.player.reloading = true;
        this.player.reloadTimer = spec.reloadTime;
      }
    }
    if (enterJustPressed) {
      this.handleEnterOrExitVehicle();
    }

    // Update Player (On-Foot vs In-Vehicle)
    if (this.player.inVehicleId !== null) {
      this.updatePlayerInVehicle(dt);
    } else {
      this.updatePlayerOnFoot(dt);
    }

    this.updateVehicles(dt, true);
    this.updateEnemies(dt);
    this.updatePropsAndPickups(dt);
    this.updateWantedSystem(dt);
    this.particles.update(dt);
    this.updateCamera(dt);

    // Timers
    if (this.hitMarkerTicks > 0) this.hitMarkerTicks = Math.max(0, this.hitMarkerTicks - dt * 60);
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerText = null;
    }
    for (let i = this.popups.length - 1; i >= 0; i--) {
      this.popups[i].age += dt;
      if (this.popups[i].age >= this.popups[i].life) this.popups.splice(i, 1);
    }

    // Update Continuous Web Audio
    const drivenCar =
      this.player.inVehicleId !== null
        ? this.vehicles.find((v) => v.id === this.player.inVehicleId)
        : undefined;
    this.audio.updateContinuous({
      active: true,
      inVehicle: Boolean(drivenCar),
      speedRatio: drivenCar ? Math.min(1, Math.abs(drivenCar.speed) / drivenCar.spec.maxSpeed) : 0,
      boosting: drivenCar ? drivenCar.boosting : false,
      drifting: drivenCar ? drivenCar.drifting : false,
      wantedStars: this.wantedStars,
      time: this.elapsedTime,
    });

    // Throttled HUD snapshot emission (~20Hz)
    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.05) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private getMoveAxes(): { x: number; y: number } {
    let x = this.virtualInput.moveX;
    let y = this.virtualInput.moveY;
    if (this.keys.has('KeyA') || (this.player.inVehicleId !== null && this.keys.has('ArrowLeft'))) x -= 1;
    if (this.keys.has('KeyD') || (this.player.inVehicleId !== null && this.keys.has('ArrowRight'))) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y -= 1;
    return {
      x: THREE.MathUtils.clamp(x, -1, 1),
      y: THREE.MathUtils.clamp(y, -1, 1),
    };
  }

  private handleEnterOrExitVehicle(): void {
    if (this.player.inVehicleId !== null) {
      // Exit vehicle
      const car = this.vehicles.find((v) => v.id === this.player.inVehicleId);
      if (car) {
        car.occupiedByPlayer = false;
        const sideX = Math.cos(car.yaw) * -2.2;
        const sideZ = -Math.sin(car.yaw) * -2.2;
        this.player.x = car.x + sideX;
        this.player.z = car.z + sideZ;
        this.player.y = Math.max(0.24, car.y);
        this.player.vx = car.vx * 0.25;
        this.player.vz = car.vz * 0.25;
        this.player.vy = 0;
        this.resolveBuildingCollision(this.player, 0.55);
      }
      this.player.inVehicleId = null;
      this.playerRig.group.visible = true;
      this.audio.playCarDoor();
      this.emitHud();
      return;
    }

    // Enter nearest vehicle
    const nearest = this.findNearestVehicle(4.8);
    if (nearest) {
      this.player.inVehicleId = nearest.id;
      nearest.occupiedByPlayer = true;
      nearest.aiRole = 'parked'; // player owns control now
      this.playerRig.group.visible = false;
      this.audio.playCarDoor();
      this.showBanner(`${nearest.spec.label.toUpperCase()}`, '#00f5d4', 1.5);
      if (nearest.spec.kind === 'police') {
        this.addHeat(25);
      }
      this.emitHud();
    }
  }

  private findNearestVehicle(maxDist: number): VehicleEntity | null {
    let best: VehicleEntity | null = null;
    let bestD = maxDist * maxDist;
    for (const v of this.vehicles) {
      if (v.destroyed) continue;
      const dx = v.x - this.player.x;
      const dz = v.z - this.player.z;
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
    const sprinting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.virtualInput.sprinting;
    const jumpDown = this.keys.has('Space') || this.virtualInput.jumpOrDrift;
    const jumpJust = jumpDown && !this.prevJumpKey;
    this.prevJumpKey = jumpDown;

    if (jumpJust) this.player.jumpBuffer = 0.14;
    else this.player.jumpBuffer = Math.max(0, this.player.jumpBuffer - dt);

    if (this.player.grounded) this.player.coyoteTimer = 0.12;
    else this.player.coyoteTimer = Math.max(0, this.player.coyoteTimer - dt);

    // Camera-relative movement direction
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

    const moveSpeed = sprinting ? 14.5 : 9.2;
    const targetVx = wishX * moveSpeed;
    const targetVz = wishZ * moveSpeed;
    const accel = this.player.grounded ? 14 : 6;
    this.player.vx = THREE.MathUtils.damp(this.player.vx, targetVx, accel, dt);
    this.player.vz = THREE.MathUtils.damp(this.player.vz, targetVz, accel, dt);

    // Jump with coyote time + input buffering
    if (this.player.jumpBuffer > 0 && this.player.coyoteTimer > 0) {
      this.player.vy = 9.4;
      this.player.grounded = false;
      this.player.coyoteTimer = 0;
      this.player.jumpBuffer = 0;
      this.particles.spawnSparks(this.player.x, this.player.y + 0.1, this.player.z, 0x00f5d4, 5);
    }

    this.player.vy -= 24 * dt;
    this.player.x += this.player.vx * dt;
    this.player.z += this.player.vz * dt;
    this.player.y += this.player.vy * dt;

    // World bounds & building collisions
    this.player.x = THREE.MathUtils.clamp(this.player.x, -WORLD_BOUND, WORLD_BOUND);
    this.player.z = THREE.MathUtils.clamp(this.player.z, -WORLD_BOUND, WORLD_BOUND);
    this.resolveBuildingCollision(this.player, 0.55);

    const rampH = getRampHeightAt(this.ramps, this.player.x, this.player.z);
    const onSidewalk =
      BLOCK_CENTERS.some((b) => Math.abs(this.player.x - b) <= 20) &&
      BLOCK_CENTERS.some((b) => Math.abs(this.player.z - b) <= 20);
    const groundY = Math.max(onSidewalk ? 0.24 : 0.03, rampH);

    if (this.player.y <= groundY) {
      this.player.y = groundY;
      this.player.vy = 0;
      this.player.grounded = true;
    } else {
      this.player.grounded = false;
    }

    // Firing / Aiming
    const firing = this.mouseFiring || this.virtualInput.firing;
    if (this.player.reloading) {
      this.player.reloadTimer -= dt;
      if (this.player.reloadTimer <= 0) {
        this.player.reloading = false;
        this.player.ammo[this.player.weaponId] = WEAPONS[this.player.weaponId].magSize;
      }
    }
    this.player.fireCooldown = Math.max(0, this.player.fireCooldown - dt);

    if (firing) {
      // Aim character along camera forward
      this.player.yaw = this.camYaw + Math.PI;
      if (this.player.fireCooldown <= 0 && !this.player.reloading) {
        this.firePlayerWeapon();
      }
    } else if (wishLen > 0.1) {
      const targetYaw = Math.atan2(wishX, wishZ);
      let diff = targetYaw - this.player.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.player.yaw += diff * Math.min(1, 12 * dt);
    }

    // Animate Anime Runner Rig
    const horizSpd = Math.hypot(this.player.vx, this.player.vz);
    if (horizSpd > 0.6 && this.player.grounded) {
      this.player.walkPhase += dt * horizSpd * 1.45;
    } else {
      this.player.walkPhase = THREE.MathUtils.damp(this.player.walkPhase, 0, 8, dt);
    }
    const swing = Math.sin(this.player.walkPhase) * Math.min(0.75, horizSpd * 0.06);
    this.playerRig.leftLeg.rotation.x = swing;
    this.playerRig.rightLeg.rotation.x = -swing;
    this.playerRig.leftArm.rotation.x = -swing * 0.8;
    this.playerRig.rightArm.rotation.x = firing ? -Math.PI * 0.48 : swing * 0.5;
    this.playerRig.scarf.rotation.x = 0.15 + Math.min(0.7, horizSpd * 0.045) + Math.sin(this.elapsedTime * 8) * 0.08;

    this.playerRig.group.position.set(this.player.x, this.player.y, this.player.z);
    this.playerRig.group.rotation.y = this.player.yaw;

    if (this.player.hitFlash > 0) {
      this.player.hitFlash -= dt;
      (this.playerRig.bodyMesh.material as THREE.MeshStandardMaterial).emissive.setHex(
        this.player.hitFlash > 0 ? 0xff1e42 : 0x000000
      );
    }
  }

  private firePlayerWeapon(): void {
    const spec = WEAPONS[this.player.weaponId];
    if (this.player.ammo[this.player.weaponId] <= 0) {
      this.player.reloading = true;
      this.player.reloadTimer = spec.reloadTime;
      return;
    }

    this.player.ammo[this.player.weaponId]--;
    this.player.fireCooldown = spec.fireInterval;
    if (this.player.ammo[this.player.weaponId] === 0) {
      this.player.reloading = true;
      this.player.reloadTimer = spec.reloadTime;
    }

    this.audio.playShoot(spec.id);
    this.shakeIntensity = Math.max(this.shakeIntensity, spec.id === 'plasma' ? 0.28 : 0.08);

    // Compute world muzzle & camera-forward aim ray
    this.playerRig.group.updateMatrixWorld(true);
    this.playerRig.muzzlePoint.getWorldPosition(_v1);

    const dirX = -Math.sin(this.camYaw) * Math.cos(this.camPitch * 0.45) + (Math.random() - 0.5) * spec.spread;
    const dirY = -Math.sin(this.camPitch * 0.35) + (Math.random() - 0.5) * spec.spread * 0.5;
    const dirZ = -Math.cos(this.camYaw) * Math.cos(this.camPitch * 0.45) + (Math.random() - 0.5) * spec.spread;
    _v2.set(dirX, dirY, dirZ).normalize();

    this.particles.spawnSparks(_v1.x, _v1.y, _v1.z, spec.color, 4);

    // Swept ray test against Enemies, Destructible Props, Vehicles, and Buildings
    let bestT = spec.range;
    let hitKind: 'none' | 'building' | 'enemy' | 'prop' | 'vehicle' = 'none';
    let hitEnemy: EnemyEntity | null = null;
    let hitProp: DestructibleProp | null = null;
    let hitVehicle: VehicleEntity | null = null;

    // 1. Buildings
    for (const b of this.buildings) {
      const t = this.rayIntersectAABB(_v1, _v2, b.minX, 0, b.minZ, b.maxX, b.height, b.maxZ, bestT);
      if (t !== null && t < bestT) {
        bestT = t;
        hitKind = 'building';
      }
    }

    // 2. Enemies (generous capsule hit sphere for great game feel)
    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      const t = this.rayIntersectSphere(_v1, _v2, e.x, e.y + 1.0, e.z, 0.85, bestT);
      if (t !== null && t < bestT) {
        bestT = t;
        hitKind = 'enemy';
        hitEnemy = e;
      }
    }

    // 3. Props
    for (const p of this.props) {
      if (p.destroyed) continue;
      const t = this.rayIntersectSphere(_v1, _v2, p.x, p.y + 0.65, p.z, p.radius + 0.35, bestT);
      if (t !== null && t < bestT) {
        bestT = t;
        hitKind = 'prop';
        hitProp = p;
      }
    }

    // 4. Vehicles
    for (const v of this.vehicles) {
      if (v.destroyed || v.occupiedByPlayer) continue;
      const t = this.rayIntersectSphere(_v1, _v2, v.x, v.y + 0.85, v.z, 2.0, bestT);
      if (t !== null && t < bestT) {
        bestT = t;
        hitKind = 'vehicle';
        hitVehicle = v;
      }
    }

    const endX = _v1.x + _v2.x * bestT;
    const endY = Math.max(0.1, _v1.y + _v2.y * bestT);
    const endZ = _v1.z + _v2.z * bestT;

    this.particles.spawnTracer(_v1.x, _v1.y, _v1.z, endX, endY, endZ, spec.color);

    if (spec.explosiveRadius && hitKind !== 'none') {
      this.triggerExplosion(endX, endY, endZ, spec.explosiveRadius, spec.damage);
      return;
    }

    if (hitKind === 'enemy' && hitEnemy) {
      this.damageEnemy(hitEnemy, spec.damage, _v2.x * 4, _v2.z * 4);
      this.hitMarkerTicks = 10;
      this.audio.playHitMarker();
      this.particles.spawnSparks(endX, endY, endZ, 0xff2a85, 8);
    } else if (hitKind === 'prop' && hitProp) {
      this.damageProp(hitProp, spec.damage);
      this.hitMarkerTicks = 8;
      this.audio.playHitMarker();
      this.particles.spawnSparks(endX, endY, endZ, 0xfde047, 7);
    } else if (hitKind === 'vehicle' && hitVehicle) {
      this.damageVehicle(hitVehicle, spec.damage);
      this.hitMarkerTicks = 8;
      this.audio.playHitMarker();
      this.particles.spawnSparks(endX, endY, endZ, 0x38bdf8, 8);
    } else if (hitKind === 'building') {
      this.particles.spawnSparks(endX, endY, endZ, spec.color, 5);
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
    const boostInput = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.virtualInput.sprinting;
    const driftInput = this.keys.has('Space') || this.virtualInput.jumpOrDrift;

    // Can also shoot drive-by from car on left click / fire button!
    this.player.fireCooldown = Math.max(0, this.player.fireCooldown - dt);
    if ((this.mouseFiring || this.virtualInput.firing) && this.player.fireCooldown <= 0) {
      this.fireDriveBy(car);
    }

    // Nitro Boost
    car.boosting = boostInput && car.nitro > 4 && axes.y > 0.1;
    if (car.boosting) {
      car.nitro = Math.max(0, car.nitro - 28 * dt);
    } else {
      car.nitro = Math.min(100, car.nitro + 12 * dt);
    }

    if (car.turboFlameLeft && car.turboFlameRight) {
      car.turboFlameLeft.visible = car.boosting;
      car.turboFlameRight.visible = car.boosting;
      const flicker = 0.8 + Math.random() * 0.5;
      car.turboFlameLeft.scale.set(1, 1, flicker);
      car.turboFlameRight.scale.set(1, 1, flicker);
    }

    // Arcade GTA Physics: forward + lateral slip
    const fwdX = Math.sin(car.yaw);
    const fwdZ = Math.cos(car.yaw);
    const rightX = Math.cos(car.yaw);
    const rightZ = -Math.sin(car.yaw);

    let fwdVel = car.vx * fwdX + car.vz * fwdZ;
    let latVel = car.vx * rightX + car.vz * rightZ;

    const topSpd = car.boosting ? car.spec.maxSpeed * 1.42 : car.spec.maxSpeed;
    const accelRate = car.boosting ? car.spec.accel * 1.75 : car.spec.accel;

    if (axes.y > 0.05) {
      fwdVel += axes.y * accelRate * dt;
    } else if (axes.y < -0.05) {
      if (fwdVel > 1.5) {
        fwdVel -= 38 * dt; // braking
      } else {
        fwdVel += axes.y * accelRate * 0.55 * dt; // reverse
      }
    } else {
      // Rolling drag
      fwdVel = THREE.MathUtils.damp(fwdVel, 0, 1.8, dt);
    }
    fwdVel = THREE.MathUtils.clamp(fwdVel, -car.spec.reverseSpeed, topSpd);

    // Steering & Drift
    car.drifting = driftInput && Math.abs(fwdVel) > 6;
    const steerInput = -axes.x;
    car.steerAngle = THREE.MathUtils.damp(car.steerAngle, steerInput * 0.45, 10, dt);

    const speedFactor = THREE.MathUtils.clamp(Math.abs(fwdVel) / 10, 0, 1);
    const dirSign = fwdVel >= -0.5 ? 1 : -1;
    const turnMult = car.drifting ? 1.42 : 1.0;
    car.yaw += steerInput * car.spec.turnSpeed * turnMult * speedFactor * dirSign * dt;

    // Lateral grip (lower when drifting -> juicy powerslide!)
    const grip = car.drifting ? car.spec.driftGrip : car.spec.normalGrip;
    latVel = THREE.MathUtils.damp(latVel, 0, grip, dt);

    if (car.drifting && Math.abs(latVel) > 2.2) {
      const rx = car.x - fwdX * 1.5;
      const rz = car.z - fwdZ * 1.5;
      if (Math.random() < 0.65) {
        this.particles.spawnSmoke(rx + rightX * 0.9, car.y + 0.15, rz + rightZ * 0.9);
        this.particles.spawnSmoke(rx - rightX * 0.9, car.y + 0.15, rz - rightZ * 0.9);
      }
    }

    const newFwdX = Math.sin(car.yaw);
    const newFwdZ = Math.cos(car.yaw);
    const newRightX = Math.cos(car.yaw);
    const newRightZ = -Math.sin(car.yaw);

    car.vx = newFwdX * fwdVel + newRightX * latVel;
    car.vz = newFwdZ * fwdVel + newRightZ * latVel;
    car.speed = fwdVel;

    // Brake light glow
    car.brakeLights.forEach((bl) => {
      (bl.material as THREE.MeshStandardMaterial).emissiveIntensity =
        axes.y < -0.1 || car.drifting ? 2.8 : 0.65;
    });

    // Keep player synced to car position
    this.player.x = car.x;
    this.player.y = car.y;
    this.player.z = car.z;
    this.player.yaw = car.yaw;
  }

  private fireDriveBy(car: VehicleEntity): void {
    const spec = WEAPONS.smg;
    this.player.fireCooldown = 0.14;
    this.audio.playShoot('smg');

    const ox = car.x;
    const oy = car.y + 1.35;
    const oz = car.z;
    const dirX = -Math.sin(this.camYaw);
    const dirZ = -Math.cos(this.camYaw);
    _v1.set(ox, oy, oz);
    _v2.set(dirX, -0.02, dirZ).normalize();

    let bestT = 55;
    let hitEnemy: EnemyEntity | null = null;
    let hitProp: DestructibleProp | null = null;

    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      const t = this.rayIntersectSphere(_v1, _v2, e.x, e.y + 1.0, e.z, 1.0, bestT);
      if (t !== null && t < bestT) {
        bestT = t;
        hitEnemy = e;
      }
    }
    for (const p of this.props) {
      if (p.destroyed) continue;
      const t = this.rayIntersectSphere(_v1, _v2, p.x, p.y + 0.65, p.z, 0.9, bestT);
      if (t !== null && t < bestT) {
        bestT = t;
        hitProp = p;
        hitEnemy = null;
      }
    }

    const ex = ox + _v2.x * bestT;
    const ey = oy + _v2.y * bestT;
    const ez = oz + _v2.z * bestT;
    this.particles.spawnTracer(ox, oy, oz, ex, ey, ez, spec.color);

    if (hitEnemy) {
      this.damageEnemy(hitEnemy, 24, _v2.x * 3, _v2.z * 3);
      this.hitMarkerTicks = 8;
      this.audio.playHitMarker();
    } else if (hitProp) {
      this.damageProp(hitProp, 24);
      this.hitMarkerTicks = 7;
    }
  }

  private updateVehicles(dt: number, activePlay: boolean): void {
    for (const v of this.vehicles) {
      if (v.destroyed) continue;

      if (!v.occupiedByPlayer) {
        this.updateVehicleAI(v, dt, activePlay);
      }

      // Integrate position
      v.x += v.vx * dt;
      v.z += v.vz * dt;
      v.vy -= 22 * dt;
      v.y += v.vy * dt;

      // World boundaries
      if (v.x < -WORLD_BOUND || v.x > WORLD_BOUND) {
        v.x = THREE.MathUtils.clamp(v.x, -WORLD_BOUND, WORLD_BOUND);
        v.vx *= -0.4;
      }
      if (v.z < -WORLD_BOUND || v.z > WORLD_BOUND) {
        v.z = THREE.MathUtils.clamp(v.z, -WORLD_BOUND, WORLD_BOUND);
        v.vz *= -0.4;
      }

      // Building collisions
      const collidedBuilding = this.resolveBuildingCollision(v, 1.45);
      if (collidedBuilding && v.occupiedByPlayer && Math.hypot(v.vx, v.vz) > 10) {
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.25);
        this.audio.playImpact(0.6);
        this.particles.spawnSparks(v.x, v.y + 0.6, v.z, 0xfbbf24, 6);
        v.vx *= 0.45;
        v.vz *= 0.45;
      }

      // Ground & Stunt Ramp elevation
      const rampH = getRampHeightAt(this.ramps, v.x, v.z);
      const groundY = Math.max(0.03, rampH);

      if (v.y <= groundY) {
        if (v.wasAirborne && v.airTime > 0.35 && v.occupiedByPlayer) {
          const bonus = Math.round(v.airTime * 350);
          this.player.cash += bonus;
          this.player.stuntsLanded++;
          this.saveStats();
          this.audio.playPickup(true);
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.22);
          this.showBanner(`STUNT AIR! +$${bonus}`, '#fbbf24', 2.0);
          this.addPopup(`STUNT +$${bonus}`, '#fbbf24', v.x, v.y + 2.2, v.z);
        }
        if (rampH > 0.25 && v.speed > 14) {
          // Give gentle upward launch assist along ramp slope
          v.vy = Math.max(v.vy, v.speed * 0.28);
        } else {
          v.y = groundY;
          v.vy = 0;
        }
        v.airTime = 0;
        v.wasAirborne = false;
      } else {
        v.airTime += dt;
        if (v.airTime > 0.18) v.wasAirborne = true;
      }

      // Wheels spin & front steering
      const spd = Math.hypot(v.vx, v.vz);
      v.wheelSpin += (v.speed >= 0 ? 1 : -1) * spd * dt * 2.4;
      v.wheels.forEach((w) => (w.rotation.x = v.wheelSpin));
      v.frontLeftPivot.rotation.y = v.steerAngle;
      v.frontRightPivot.rotation.y = v.steerAngle;

      // Police siren strobe
      if (v.sirenMeshRed && v.sirenMeshBlue) {
        const flash = Math.sin(this.elapsedTime * 16) > 0;
        const sirenActive = v.aiRole === 'police' && this.wantedStars > 0;
        (v.sirenMeshRed.material as THREE.MeshStandardMaterial).emissiveIntensity =
          sirenActive && flash ? 3.5 : 0.4;
        (v.sirenMeshBlue.material as THREE.MeshStandardMaterial).emissiveIntensity =
          sirenActive && !flash ? 3.5 : 0.4;
      }

      // Pitch/tilt slightly when airborne or accelerating
      const targetPitch = v.wasAirborne ? -0.18 : 0;
      v.group.position.set(v.x, v.y, v.z);
      v.group.rotation.y = v.yaw;
      v.group.rotation.x = THREE.MathUtils.damp(v.group.rotation.x, targetPitch, 6, dt);
    }

    // Vehicle-to-vehicle collisions
    for (let i = 0; i < this.vehicles.length; i++) {
      const a = this.vehicles[i];
      if (a.destroyed) continue;
      for (let j = i + 1; j < this.vehicles.length; j++) {
        const b = this.vehicles[j];
        if (b.destroyed) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const dist = Math.hypot(dx, dz);
        const minDist = 2.6;
        if (dist > 0.001 && dist < minDist) {
          const nx = dx / dist;
          const nz = dz / dist;
          const overlap = minDist - dist;
          a.x -= nx * overlap * 0.5;
          a.z -= nz * overlap * 0.5;
          b.x += nx * overlap * 0.5;
          b.z += nz * overlap * 0.5;

          const relSpd = Math.hypot(a.vx - b.vx, a.vz - b.vz);
          if (relSpd > 6) {
            const impulse = relSpd * 0.55;
            a.vx -= nx * impulse;
            a.vz -= nz * impulse;
            b.vx += nx * impulse;
            b.vz += nz * impulse;

            if (a.occupiedByPlayer || b.occupiedByPlayer) {
              this.audio.playImpact(Math.min(1, relSpd / 28));
              this.shakeIntensity = Math.max(this.shakeIntensity, Math.min(0.4, relSpd * 0.015));
              this.particles.spawnSparks((a.x + b.x) * 0.5, 0.8, (a.z + b.z) * 0.5, 0xfbbf24, 8);
              const other = a.occupiedByPlayer ? b : a;
              this.damageVehicle(other, relSpd * 1.8);
              if (other.spec.kind === 'police') this.addHeat(35);
              else this.addHeat(15);
            }
          }
        }
      }

      // Player vehicle ramming enemies & destructibles
      if (a.occupiedByPlayer && activePlay) {
        const carSpd = Math.hypot(a.vx, a.vz);
        if (carSpd > 5) {
          for (const e of this.enemies) {
            if (e.state === 'dead') continue;
            if (Math.hypot(e.x - a.x, e.z - a.z) < 2.2) {
              this.damageEnemy(e, 120, a.vx * 0.7, a.vz * 0.7);
              this.shakeIntensity = Math.max(this.shakeIntensity, 0.16);
              this.audio.playImpact(0.5);
            }
          }
          for (const p of this.props) {
            if (p.destroyed) continue;
            if (Math.hypot(p.x - a.x, p.z - a.z) < 2.1) {
              this.damageProp(p, 100);
            }
          }
        }
      }
    }
  }

  private updateVehicleAI(v: VehicleEntity, dt: number, activePlay: boolean): void {
    if (v.aiRole === 'parked') {
      v.vx = THREE.MathUtils.damp(v.vx, 0, 5, dt);
      v.vz = THREE.MathUtils.damp(v.vz, 0, 5, dt);
      return;
    }

    if (v.aiRole === 'police' && activePlay && this.wantedStars > 0) {
      // Chase player!
      const dx = this.player.x - v.x;
      const dz = this.player.z - v.z;
      const dist = Math.hypot(dx, dz);
      const targetYaw = Math.atan2(dx, dz);
      let diff = targetYaw - v.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      v.yaw += THREE.MathUtils.clamp(diff, -2.5 * dt, 2.5 * dt);

      const chaseSpd = dist > 12 ? 22 + this.wantedStars * 2 : 14;
      v.vx = THREE.MathUtils.damp(v.vx, Math.sin(v.yaw) * chaseSpd, 4, dt);
      v.vz = THREE.MathUtils.damp(v.vz, Math.cos(v.yaw) * chaseSpd, 4, dt);
      v.speed = Math.hypot(v.vx, v.vz);

      // Ram player on foot if close
      if (this.player.inVehicleId === null && dist < 2.3) {
        this.damagePlayer(12);
        v.vx *= 0.3;
        v.vz *= 0.3;
      }
      return;
    }

    // Traffic cruising along road grid
    const spd = 11.5;
    v.vx = Math.sin(v.yaw) * spd;
    v.vz = Math.cos(v.yaw) * spd;
    v.speed = spd;

    // Turn at boundaries or randomly at intersections
    v.aiTimer -= dt;
    if (Math.abs(v.x) > 142 || Math.abs(v.z) > 142) {
      v.yaw += Math.PI;
      v.x = THREE.MathUtils.clamp(v.x, -140, 140);
      v.z = THREE.MathUtils.clamp(v.z, -140, 140);
    } else if (v.aiTimer <= 0) {
      const nearRoadX = ROAD_CENTERS.some((r) => Math.abs(v.x - r) < 4.5);
      const nearRoadZ = ROAD_CENTERS.some((r) => Math.abs(v.z - r) < 4.5);
      if (nearRoadX && nearRoadZ) {
        const turn = Math.random();
        if (turn < 0.35) v.yaw += Math.PI / 2;
        else if (turn < 0.7) v.yaw -= Math.PI / 2;
        v.aiTimer = 2.2;
      }
    }
  }

  private updateEnemies(dt: number): void {
    for (const e of this.enemies) {
      if (e.state === 'dead') {
        e.respawnTimer -= dt;
        if (e.respawnTimer <= 0 && e.role === 'thug') {
          e.state = 'patrol';
          e.hp = e.maxHp;
          e.group.visible = true;
        }
        continue;
      }

      const dx = this.player.x - e.x;
      const dz = this.player.z - e.z;
      const dist = Math.hypot(dx, dz);

      const hostile =
        (e.role === 'officer' && this.wantedStars > 0) ||
        (e.role === 'thug' && (dist < 22 || e.hp < e.maxHp));

      if (hostile && dist < 44) {
        const targetYaw = Math.atan2(dx, dz);
        e.yaw = targetYaw;

        if (dist > 14) {
          e.state = 'chase';
          const moveSpd = e.role === 'officer' ? 6.8 : 5.4;
          e.vx = Math.sin(targetYaw) * moveSpd;
          e.vz = Math.cos(targetYaw) * moveSpd;
        } else {
          e.vx = THREE.MathUtils.damp(e.vx, 0, 8, dt);
          e.vz = THREE.MathUtils.damp(e.vz, 0, 8, dt);
          e.attackCooldown -= dt;
          if (e.state !== 'windup' && e.attackCooldown <= 0) {
            e.state = 'windup';
            e.windupTimer = 0.42; // clear windup telegraph!
          } else if (e.state === 'windup') {
            e.windupTimer -= dt;
            if (e.windupTimer <= 0) {
              e.state = 'chase';
              e.attackCooldown = e.role === 'officer' ? 1.15 : 1.5;
              this.fireEnemyShot(e);
            }
          }
        }
      } else {
        e.state = 'patrol';
        e.patrolAngle += dt * 0.45;
        e.vx = Math.cos(e.patrolAngle) * 1.8;
        e.vz = Math.sin(e.patrolAngle) * 1.8;
        e.yaw = Math.atan2(e.vx, e.vz);
      }

      e.x += e.vx * dt;
      e.z += e.vz * dt;
      e.x = THREE.MathUtils.clamp(e.x, -WORLD_BOUND, WORLD_BOUND);
      e.z = THREE.MathUtils.clamp(e.z, -WORLD_BOUND, WORLD_BOUND);
      this.resolveBuildingCollision(e, 0.55);

      const spd = Math.hypot(e.vx, e.vz);
      const swing = Math.sin(this.elapsedTime * 8 + e.id) * Math.min(0.65, spd * 0.12);
      e.leftLeg.rotation.x = swing;
      e.rightLeg.rotation.x = -swing;
      e.rightArm.rotation.x = e.state === 'windup' || hostile ? -Math.PI * 0.45 : swing * 0.5;

      // Windup glow telegraph
      if (e.hitFlash > 0) {
        e.hitFlash -= dt;
        (e.bodyMesh.material as THREE.MeshStandardMaterial).emissive.setHex(0xffffff);
      } else if (e.state === 'windup') {
        (e.bodyMesh.material as THREE.MeshStandardMaterial).emissive.setHex(0xfde047);
      } else {
        (e.bodyMesh.material as THREE.MeshStandardMaterial).emissive.setHex(0x000000);
      }

      e.group.position.set(e.x, e.y, e.z);
      e.group.rotation.y = e.yaw;
    }
  }

  private fireEnemyShot(e: EnemyEntity): void {
    const ox = e.x;
    const oy = e.y + 1.2;
    const oz = e.z;
    const tx = this.player.x + (Math.random() - 0.5) * 1.6;
    const ty = this.player.y + 1.0;
    const tz = this.player.z + (Math.random() - 0.5) * 1.6;

    this.particles.spawnTracer(ox, oy, oz, tx, ty, tz, 0xff2a85);
    this.particles.spawnSparks(ox, oy, oz, 0xfde047, 3);

    const dist = Math.hypot(tx - this.player.x, tz - this.player.z);
    if (dist < 1.35) {
      if (this.player.inVehicleId !== null) {
        const car = this.vehicles.find((v) => v.id === this.player.inVehicleId);
        if (car) this.damageVehicle(car, 7);
        this.damagePlayer(3);
      } else {
        this.damagePlayer(e.role === 'officer' ? 10 : 7);
      }
    }
  }

  private updatePropsAndPickups(dt: number): void {
    for (const p of this.props) {
      if (p.destroyed) {
        p.respawnTimer -= dt;
        if (p.respawnTimer <= 0) {
          p.destroyed = false;
          p.hp = p.kind === 'barrel' ? 25 : 40;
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

      pk.phase += dt * 2.8;
      pk.mesh.rotation.y = pk.phase;
      pk.mesh.position.y = pk.y + Math.sin(pk.phase * 1.4) * 0.16;

      const d = Math.hypot(pk.x - this.player.x, pk.z - this.player.z);
      if (d < (this.player.inVehicleId !== null ? 2.6 : 1.6)) {
        pk.collected = true;
        pk.mesh.visible = false;
        pk.respawnTimer = 18;
        this.audio.playPickup(false);

        if (pk.kind === 'cash') {
          this.player.cash += pk.value;
          this.saveStats();
          this.addPopup(`+$${pk.value}`, '#22c55e', pk.x, pk.y + 1.4, pk.z);
        } else if (pk.kind === 'health') {
          this.player.health = Math.min(this.player.maxHealth, this.player.health + pk.value);
          this.addPopup(`+${pk.value} HP`, '#ff2a85', pk.x, pk.y + 1.4, pk.z);
        } else {
          this.player.ammo.smg = WEAPONS.smg.magSize;
          this.player.ammo.plasma = WEAPONS.plasma.magSize;
          this.player.reloading = false;
          this.addPopup(`AMMO REFILLED`, '#00f5d4', pk.x, pk.y + 1.4, pk.z);
        }
      }
    }
  }

  private damageEnemy(e: EnemyEntity, dmg: number, knockX: number, knockZ: number): void {
    e.hp -= dmg;
    e.hitFlash = 0.12;
    e.x += knockX * 0.12;
    e.z += knockZ * 0.12;

    this.addHeat(e.role === 'officer' ? 40 : 25);

    if (e.hp <= 0) {
      e.state = 'dead';
      e.group.visible = false;
      e.respawnTimer = 22;
      this.player.takedowns++;
      this.savedStats.totalTakedowns++;
      const bounty = e.role === 'officer' ? 250 : 150;
      this.player.cash += bounty;
      this.saveStats();
      this.hitstopTimer = 0.04;
      this.particles.spawnSparks(e.x, e.y + 1, e.z, 0xff2a85, 14);
      this.addPopup(`+$${bounty}`, '#00f5d4', e.x, e.y + 1.8, e.z);
    }
  }

  private damageProp(p: DestructibleProp, dmg: number): void {
    p.hp -= dmg;
    if (p.hp <= 0 && !p.destroyed) {
      p.destroyed = true;
      p.mesh.visible = false;
      p.respawnTimer = 25;

      if (p.kind === 'barrel') {
        this.triggerExplosion(p.x, p.y + 0.5, p.z, 7.2, 110);
      } else {
        this.player.cash += 50;
        this.saveStats();
        this.particles.spawnSparks(p.x, p.y + 0.6, p.z, 0x00f5d4, 12);
        this.audio.playImpact(0.45);
        this.addPopup('+$50', '#fbbf24', p.x, p.y + 1.3, p.z);
      }
    }
  }

  private damageVehicle(v: VehicleEntity, dmg: number): void {
    v.hp -= dmg;
    if (v.hp <= 0 && !v.destroyed) {
      v.destroyed = true;
      v.group.visible = false;
      if (v.occupiedByPlayer) {
        this.player.inVehicleId = null;
        this.playerRig.group.visible = true;
        this.damagePlayer(35);
      }
      this.player.cash += 300;
      this.saveStats();
      this.triggerExplosion(v.x, v.y + 0.8, v.z, 8.0, 120);
      this.addPopup('WRECKED +$300', '#ff2a85', v.x, v.y + 2, v.z);
    }
  }

  private triggerExplosion(x: number, y: number, z: number, radius: number, maxDmg: number): void {
    this.audio.playExplosion();
    this.particles.spawnExplosion(x, y, z, 1.25);
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.55);
    this.hitstopTimer = 0.055;
    this.addHeat(45);

    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      const d = Math.hypot(e.x - x, e.z - z);
      if (d < radius) {
        const factor = 1 - d / radius;
        this.damageEnemy(e, maxDmg * factor, (e.x - x) * 1.5, (e.z - z) * 1.5);
      }
    }
    for (const v of this.vehicles) {
      if (v.destroyed) continue;
      const d = Math.hypot(v.x - x, v.z - z);
      if (d < radius) {
        this.damageVehicle(v, maxDmg * 0.85 * (1 - d / radius));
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
    if (this.mode !== 'playing') return;
    this.player.hitFlash = 0.16;
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.24);
    if (this.player.armor > 0) {
      const absorbed = Math.min(this.player.armor, amount * 0.65);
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
      this.showBanner(`WANTED LEVEL ${'★'.repeat(this.wantedStars)}`, '#ff2a85', 2.4);
      this.saveStats();
    }
  }

  private computeStars(pts: number): number {
    if (pts >= 430) return 5;
    if (pts >= 320) return 4;
    if (pts >= 200) return 3;
    if (pts >= 110) return 2;
    if (pts >= 40) return 1;
    return 0;
  }

  private updateWantedSystem(dt: number): void {
    this.timeSinceCrime += dt;
    if (this.wantedStars <= 0) return;

    // Check if any active police unit is close
    let nearestPolice = 999;
    let activePoliceCars = 0;
    for (const v of this.vehicles) {
      if (!v.destroyed && v.aiRole === 'police') {
        activePoliceCars++;
        const d = Math.hypot(v.x - this.player.x, v.z - this.player.z);
        if (d < nearestPolice) nearestPolice = d;
      }
    }

    // Spawn pursuing police cruisers up to wantedStars cap
    this.policeSpawnTimer -= dt;
    if (activePoliceCars < Math.min(4, this.wantedStars + 1) && this.policeSpawnTimer <= 0) {
      this.policeSpawnTimer = 5.5;
      const angle = Math.random() * Math.PI * 2;
      const sx = THREE.MathUtils.clamp(this.player.x + Math.cos(angle) * 58, -140, 140);
      const sz = THREE.MathUtils.clamp(this.player.z + Math.sin(angle) * 58, -140, 140);
      this.spawnVehicle('police', sx, sz, angle + Math.PI, 'police');
      if (this.wantedStars >= 2) {
        this.spawnEnemy('officer', sx + 2, sz + 2);
      }
    }

    // Cooldown heat when out of police radius & no recent crimes
    const evading = this.timeSinceCrime > 4.2 && nearestPolice > 32;
    if (evading) {
      this.heatPoints = Math.max(0, this.heatPoints - 24 * dt);
      const nextStars = this.computeStars(this.heatPoints);
      if (nextStars === 0 && this.wantedStars > 0) {
        this.showBanner('HEAT EVADED — CLEAR', '#00f5d4', 2.0);
      }
      this.wantedStars = nextStars;
    }
  }

  private updateCamera(dt: number): void {
    const inCar = this.player.inVehicleId !== null;
    const car = inCar ? this.vehicles.find((v) => v.id === this.player.inVehicleId) : undefined;

    // Gentle auto-chase alignment while driving if not actively looking with mouse
    if (car && !this.mouseRightLooking && document.pointerLockElement !== this.renderer.domElement) {
      const targetYaw = car.yaw + Math.PI;
      let diff = targetYaw - this.camYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.camYaw += diff * Math.min(1, 2.6 * dt);
    }

    const dist = car ? 9.6 : 5.4;
    const heightOff = car ? 3.5 : 2.35;
    const lookUp = car ? 1.35 : 1.55;

    const targetCamX = this.player.x + Math.sin(this.camYaw) * Math.cos(this.camPitch) * dist;
    const targetCamY = Math.max(1.2, this.player.y + heightOff + Math.sin(this.camPitch) * dist * 0.65);
    const targetCamZ = this.player.z + Math.cos(this.camYaw) * Math.cos(this.camPitch) * dist;

    this.camPos.x = THREE.MathUtils.damp(this.camPos.x, targetCamX, 12, dt);
    this.camPos.y = THREE.MathUtils.damp(this.camPos.y, targetCamY, 12, dt);
    this.camPos.z = THREE.MathUtils.damp(this.camPos.z, targetCamZ, 12, dt);

    this.camLook.x = THREE.MathUtils.damp(this.camLook.x, this.player.x, 16, dt);
    this.camLook.y = THREE.MathUtils.damp(this.camLook.y, this.player.y + lookUp, 16, dt);
    this.camLook.z = THREE.MathUtils.damp(this.camLook.z, this.player.z, 16, dt);

    // Camera Shake decay
    let sx = 0;
    let sy = 0;
    if (this.shakeIntensity > 0.002) {
      sx = (Math.random() - 0.5) * this.shakeIntensity;
      sy = (Math.random() - 0.5) * this.shakeIntensity;
      this.shakeIntensity = THREE.MathUtils.damp(this.shakeIntensity, 0, 12, dt);
    }

    this.camera.position.set(this.camPos.x + sx, this.camPos.y + sy, this.camPos.z);
    this.camera.lookAt(this.camLook.x, this.camLook.y, this.camLook.z);

    // Dynamic FOV punch when sprinting or boosting
    const targetFov = car && car.boosting ? 78 : car ? 68 : 63;
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
      this.camera.updateProjectionMatrix();
    }

    // Keep directional shadow frustum centered near player for razor-sharp shadows across all LA
    this.keyLight.position.set(this.player.x + 38, 68, this.player.z + 32);
    this.keyLight.target.position.set(this.player.x, 0, this.player.z);
  }

  private resolveBuildingCollision(entity: { x: number; z: number }, radius: number): boolean {
    let hit = false;
    for (let i = 0; i < this.buildings.length; i++) {
      const b = this.buildings[i];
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
    const nearCar = !car ? this.findNearestVehicle(4.8) : null;
    const weaponSpec = WEAPONS[this.player.weaponId];

    // Radar Blips within 85m
    const radarRange = 85;
    const blips: RadarBlip[] = [];
    for (const v of this.vehicles) {
      if (v.destroyed || v.occupiedByPlayer) continue;
      const dx = (v.x - this.player.x) / radarRange;
      const dz = (v.z - this.player.z) / radarRange;
      if (dx * dx + dz * dz <= 1) {
        blips.push({ dx, dz, kind: v.aiRole === 'police' ? 'police' : 'car' });
      }
    }
    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      const dx = (e.x - this.player.x) / radarRange;
      const dz = (e.z - this.player.z) / radarRange;
      if (dx * dx + dz * dz <= 1) {
        blips.push({ dx, dz, kind: e.role === 'officer' ? 'police' : 'enemy' });
      }
    }
    for (const r of this.ramps) {
      const dx = (r.x - this.player.x) / radarRange;
      const dz = (r.z - this.player.z) / radarRange;
      if (dx * dx + dz * dz <= 1) {
        blips.push({ dx, dz, kind: 'ramp' });
      }
    }

    // Project floating popups to screen coords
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

    // Heat progress bar
    const starThresholds = [0, 40, 110, 200, 320, 430, 500];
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
      health: Math.ceil(this.player.health),
      maxHealth: this.player.maxHealth,
      armor: Math.ceil(this.player.armor),
      cash: this.player.cash,
      highScore: Math.max(this.savedStats.highScore, this.player.cash),
      wantedStars: this.wantedStars,
      heatProgress,
      evadingPolice: this.wantedStars > 0 && this.timeSinceCrime > 4.2 && nearestPolice > 32,
      weaponId: this.player.weaponId,
      weaponName: weaponSpec.name,
      ammo: this.player.ammo[this.player.weaponId],
      magSize: weaponSpec.magSize,
      reloading: this.player.reloading,
      inVehicle: Boolean(car),
      vehicleName: car ? car.spec.label : '',
      speedMph: car ? Math.round(Math.hypot(car.vx, car.vz) * 2.6) : 0,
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
      speedRatio: 0,
      boosting: false,
      drifting: false,
      wantedStars: 0,
      time: 0,
    });
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
