import * as THREE from 'three';

export type GameMode = 'title' | 'playing' | 'paused' | 'gameover';

export type WeaponId = 'pistol' | 'smg' | 'plasma';

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  shortLabel: string;
  fireInterval: number;
  damage: number;
  range: number;
  spread: number;
  projectileSpeed: number;
  magSize: number;
  reloadTime: number;
  color: number;
  explosiveRadius?: number;
}

export type VehicleKind = 'sports' | 'muscle' | 'suv' | 'police';

export interface VehicleSpec {
  kind: VehicleKind;
  label: string;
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
  accentColor: number;
}

export interface VehicleEntity {
  id: number;
  spec: VehicleSpec;
  group: THREE.Group;
  wheels: THREE.Object3D[];
  frontLeftPivot: THREE.Object3D;
  frontRightPivot: THREE.Object3D;
  brakeLights: THREE.Mesh[];
  sirenMeshRed?: THREE.Mesh;
  sirenMeshBlue?: THREE.Mesh;
  turboFlameLeft?: THREE.Mesh;
  turboFlameRight?: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  speed: number;
  steerAngle: number;
  wheelSpin: number;
  hp: number;
  maxHp: number;
  drifting: boolean;
  boosting: boolean;
  nitro: number; // 0..100
  occupiedByPlayer: boolean;
  aiRole: 'parked' | 'traffic' | 'police';
  aiTimer: number;
  aiTargetX: number;
  aiTargetZ: number;
  aiLaneDir: number;
  destroyed: boolean;
  explodeTimer: number;
  hitFlash: number;
  airTime: number;
  wasAirborne: boolean;
}

export interface EnemyEntity {
  id: number;
  role: 'thug' | 'officer';
  group: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  rightArm: THREE.Object3D;
  bodyMesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  hp: number;
  maxHp: number;
  attackCooldown: number;
  windupTimer: number;
  state: 'patrol' | 'chase' | 'windup' | 'dead';
  patrolAngle: number;
  hitFlash: number;
  respawnTimer: number;
}

export interface DestructibleProp {
  id: number;
  kind: 'crate' | 'barrel' | 'hydrant';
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
  z: number;
  yaw: number;
  width: number;
  length: number;
  height: number;
}

export interface PickupEntity {
  id: number;
  kind: 'cash' | 'health' | 'ammo';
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
  height: number;
  district: string;
}

export interface RadarBlip {
  dx: number; // normalized -1..1 relative to radar range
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

export interface HudSnapshot {
  mode: GameMode;
  health: number;
  maxHealth: number;
  armor: number;
  cash: number;
  highScore: number;
  wantedStars: number; // 0..5
  heatProgress: number; // 0..1 progress to next star or cooldown decay
  evadingPolice: boolean;
  weaponId: WeaponId;
  weaponName: string;
  ammo: number;
  magSize: number;
  reloading: boolean;
  inVehicle: boolean;
  vehicleName: string;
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
  muted: boolean;
}

export interface VirtualInput {
  moveX: number; // -1..1
  moveY: number; // -1..1 (forward is +1)
  lookDeltaX: number;
  lookDeltaY: number;
  firing: boolean;
  sprinting: boolean; // boost in car, sprint on foot
  jumpOrDrift: boolean; // space: jump on foot, handbrake/drift in car
  enterExitPressed: boolean;
  cycleWeaponPressed: boolean;
  reloadPressed: boolean;
}

export interface SavedStats {
  highScore: number;
  bestWanted: number;
  totalTakedowns: number;
}
