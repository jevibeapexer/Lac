import * as THREE from 'three';

export type GameMode = 'title' | 'playing' | 'editor' | 'paused' | 'gameover';

export type TimeOfDay = 'day' | 'sunset' | 'night';

export type GraphicsQuality = 'ultra' | 'high' | 'medium';

export type CameraViewMode = 'third' | 'close' | 'first';

export type StartPreset = 'freeroam' | 'stunt' | 'pursuit' | 'builder';

export type WeaponId =
  | 'fists'
  | 'katana'
  | 'pistol'
  | 'rifle'
  | 'sniper'
  | 'shotgun'
  | 'rpg';

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  shortLabel: string;
  fireInterval: number;
  damage: number;
  range: number;
  spread: number;
  pellets: number;
  magSize: number;
  defaultReserve: number;
  reloadTime: number;
  tracerColor: number;
  hasScope?: boolean;
  explosiveRadius?: number;
  isMelee?: boolean;
  recoilKick: number;
}

export type VehicleKind =
  | 'hypercar'
  | 'supra'
  | 'sportbike'
  | 'police'
  | 'muscle'
  | 'suv'
  | 'van';

export interface VehicleSpec {
  kind: VehicleKind;
  label: string;
  category: 'car' | 'bike';
  maxSpeed: number;
  accel: number;
  reverseSpeed: number;
  turnSpeed: number;
  driftGrip: number;
  normalGrip: number;
  width: number;
  length: number;
  height: number;
  mass: number;
  primaryColor: number;
  secondaryColor: number;
}

export interface VehicleEntity {
  id: number;
  spec: VehicleSpec;
  group: THREE.Group;
  bodyTiltGroup: THREE.Group;
  wheels: THREE.Object3D[];
  frontLeftPivot: THREE.Object3D;
  frontRightPivot: THREE.Object3D;
  headlightMeshes: THREE.Mesh[];
  headlightBeams: THREE.Mesh[];
  brakeLights: THREE.Mesh[];
  sirenMeshRed?: THREE.Mesh;
  sirenMeshBlue?: THREE.Mesh;
  sirenLight?: THREE.PointLight;
  exhaustFlameLeft?: THREE.Mesh;
  exhaustFlameRight?: THREE.Mesh;
  bikeRiderGroup?: THREE.Group;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  pitch: number;
  roll: number;
  speed: number;
  steerAngle: number;
  wheelSpin: number;
  hp: number;
  maxHp: number;
  drifting: boolean;
  boosting: boolean;
  headlightsOn: boolean;
  nitro: number;
  occupiedByPlayer: boolean;
  aiRole: 'parked' | 'traffic' | 'police' | 'roadblock';
  aiTimer: number;
  aiLaneDir: number;
  destroyed: boolean;
  hitFlash: number;
  airTime: number;
  wasAirborne: boolean;
}

export type NpcRole = 'officer' | 'swat' | 'gang' | 'civilian';

export interface NpcEntity {
  id: number;
  role: NpcRole;
  nameTag?: string;
  group: THREE.Group;
  pelvis: THREE.Object3D;
  lowerSpine: THREE.Object3D;
  torso: THREE.Object3D;
  neck: THREE.Object3D;
  head: THREE.Object3D;
  leftArm: THREE.Object3D;
  leftForearm: THREE.Object3D;
  leftHand: THREE.Object3D;
  rightArm: THREE.Object3D;
  rightForearm: THREE.Object3D;
  rightHand: THREE.Object3D;
  leftLeg: THREE.Object3D;
  leftShin: THREE.Object3D;
  leftFoot: THREE.Object3D;
  rightLeg: THREE.Object3D;
  rightShin: THREE.Object3D;
  rightFoot: THREE.Object3D;
  torsoMesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  ragdollSpinX: number;
  ragdollSpinZ: number;
  hp: number;
  maxHp: number;
  attackCooldown: number;
  windupTimer: number;
  state: 'patrol' | 'flee' | 'chase' | 'windup' | 'knockdown' | 'dead';
  knockdownTimer: number;
  patrolAngle: number;
  walkPhase: number;
  hitFlash: number;
  respawnTimer: number;
}

export type EditorPropKind =
  | 'stunt_road'
  | 'stunt_ramp'
  | 'container'
  | 'police_barrier'
  | 'barrel'
  | 'jersey_barrier';

export interface PlacedBuilderProp {
  id: number;
  kind: EditorPropKind;
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  yaw: number;
  width: number;
  length: number;
  height: number;
  isRamp: boolean;
  isWalkableSurface: boolean;
  isDestructible: boolean;
  hp: number;
  destroyed: boolean;
}

export interface DestructibleProp {
  id: number;
  kind: 'crate' | 'barrel' | 'hydrant' | 'police_tape';
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  radius: number;
  hp: number;
  destroyed: boolean;
  respawnTimer: number;
}

export interface RampData {
  x: number;
  yBase: number;
  z: number;
  yaw: number;
  width: number;
  length: number;
  height: number;
}

export interface WalkableDeck {
  x: number;
  z: number;
  yaw: number;
  width: number;
  length: number;
  topY: number;
  thickness: number;
}

export interface PickupEntity {
  id: number;
  kind: 'cash' | 'health' | 'ammo' | 'armor';
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  value: number;
  collected: boolean;
  respawnTimer: number;
  phase: number;
}

export interface BuildingAABB {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY?: number;
  height: number;
  district: string;
  walkableRoof?: boolean;
}

export interface RadarBlip {
  dx: number;
  dz: number;
  kind: 'police' | 'enemy' | 'car' | 'ramp' | 'pickup';
}

export interface FloatingPopup {
  id: number;
  text: string;
  color: string;
  screenX: number;
  screenY: number;
}

export interface ChatMessage {
  id: number;
  sender: string;
  text: string;
  color: string;
}

export interface EditorHudState {
  selectedKind: EditorPropKind;
  selectedPlacedId: number | null;
  snapGrid: number;
  rotationDeg: number;
  elevation: number;
  placedCount: number;
}

export interface HudSnapshot {
  mode: GameMode;
  timeOfDay: TimeOfDay;
  graphicsQuality: GraphicsQuality;
  cameraView: CameraViewMode;
  health: number;
  maxHealth: number;
  armor: number;
  cash: number;
  highScore: number;
  wantedStars: number;
  heatProgress: number;
  evadingPolice: boolean;
  weaponId: WeaponId;
  weaponName: string;
  ammo: number;
  reserveAmmo: number;
  magSize: number;
  reloading: boolean;
  adsActive: boolean;
  sniperScoped: boolean;
  handsUp: boolean;
  invincible: boolean;
  moonGravity: boolean;
  slowMo: boolean;
  inVehicle: boolean;
  vehicleKind: VehicleKind | null;
  vehicleName: string;
  isBike: boolean;
  headlightsOn: boolean;
  speedMph: number;
  nitro: number;
  nearbyVehiclePrompt: string | null;
  hitMarkerTicks: number;
  bannerText: string | null;
  bannerColor: string;
  takedowns: number;
  stuntsLanded: number;
  district: string;
  playerYaw: number;
  radarBlips: RadarBlip[];
  popups: FloatingPopup[];
  chatMessages: ChatMessage[];
  editor: EditorHudState;
  muted: boolean;
}

export interface VirtualInput {
  moveX: number;
  moveY: number;
  steerLeft: boolean;
  steerRight: boolean;
  throttle: boolean;
  brake: boolean;
  lookDeltaX: number;
  lookDeltaY: number;
  firing: boolean;
  sprinting: boolean;
  jumpOrDrift: boolean;
  enterExitPressed: boolean;
  cycleWeaponPressed: boolean;
  reloadPressed: boolean;
  toggleAdsPressed: boolean;
  toggleHeadlightsPressed: boolean;
}

export interface SavedStats {
  highScore: number;
  bestWanted: number;
  totalTakedowns: number;
}
