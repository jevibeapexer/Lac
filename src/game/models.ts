import * as THREE from 'three';
import { ProceduralTextures } from './textures';
import { EditorPropKind, NpcRole, VehicleKind, VehicleSpec, WeaponId } from './types';

export const VEHICLE_SPECS: Record<VehicleKind, VehicleSpec> = {
  hypercar: {
    kind: 'hypercar',
    label: 'Agera RS Hypercar',
    category: 'car',
    maxSpeed: 58,
    accel: 42,
    reverseSpeed: 16,
    turnSpeed: 2.65,
    driftGrip: 3.2,
    normalGrip: 10.4,
    width: 2.16,
    length: 4.72,
    height: 1.16,
    mass: 1.05,
    primaryColor: 0x2563eb,
    secondaryColor: 0x111827,
  },
  supra: {
    kind: 'supra',
    label: 'Supra MK4 GT',
    category: 'car',
    maxSpeed: 49,
    accel: 36,
    reverseSpeed: 15,
    turnSpeed: 2.75,
    driftGrip: 2.65,
    normalGrip: 9.4,
    width: 2.04,
    length: 4.54,
    height: 1.27,
    mass: 1.12,
    primaryColor: 0xd91e2a,
    secondaryColor: 0x18181b,
  },
  sportbike: {
    kind: 'sportbike',
    label: '1000RR Superbike',
    category: 'bike',
    maxSpeed: 55,
    accel: 46,
    reverseSpeed: 9,
    turnSpeed: 3.2,
    driftGrip: 3.8,
    normalGrip: 11.2,
    width: 0.88,
    length: 2.25,
    height: 1.18,
    mass: 0.55,
    primaryColor: 0xdc1f26,
    secondaryColor: 0x18181b,
  },
  police: {
    kind: 'police',
    label: 'LAPD Interceptor SUV',
    category: 'car',
    maxSpeed: 47,
    accel: 35,
    reverseSpeed: 15,
    turnSpeed: 2.5,
    driftGrip: 3.1,
    normalGrip: 9.5,
    width: 2.2,
    length: 4.9,
    height: 1.74,
    mass: 1.65,
    primaryColor: 0x0d1118,
    secondaryColor: 0xf8fafc,
  },
  muscle: {
    kind: 'muscle',
    label: 'Dominator V8',
    category: 'car',
    maxSpeed: 46,
    accel: 34,
    reverseSpeed: 14,
    turnSpeed: 2.48,
    driftGrip: 2.4,
    normalGrip: 8.7,
    width: 2.14,
    length: 4.82,
    height: 1.34,
    mass: 1.38,
    primaryColor: 0x27272a,
    secondaryColor: 0xd97706,
  },
  suv: {
    kind: 'suv',
    label: 'G-Wagon 4x4',
    category: 'car',
    maxSpeed: 41,
    accel: 29,
    reverseSpeed: 13,
    turnSpeed: 2.25,
    driftGrip: 3.5,
    normalGrip: 9.2,
    width: 2.22,
    length: 4.8,
    height: 1.88,
    mass: 1.85,
    primaryColor: 0x1e293b,
    secondaryColor: 0x94a3b8,
  },
  van: {
    kind: 'van',
    label: 'LAC Executive Van',
    category: 'car',
    maxSpeed: 37,
    accel: 25,
    reverseSpeed: 12,
    turnSpeed: 2.1,
    driftGrip: 3.6,
    normalGrip: 8.9,
    width: 2.24,
    length: 5.15,
    height: 2.08,
    mass: 2.05,
    primaryColor: 0x4f6d9a,
    secondaryColor: 0x1e293b,
  },
};

export function createContactShadow(
  shadowTex: THREE.Texture,
  width: number,
  length: number,
  opacity = 0.58
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(width, length);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.025;
  return mesh;
}

// ============================================================================
// ORGANIC LOFTED ANATOMY BUILDER (ZERO BLOCKY BOXES, SMOOTH WELDED NORMALS!)
// ============================================================================
interface LoftRing {
  y: number;
  rx: number;
  rz: number;
  ox?: number;
  oz?: number;
}

function createLoftedSegmentGeometry(
  rings: LoftRing[],
  radialSegments = 14
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const rowCount = rings.length;
  const cols = radialSegments + 1;

  for (let r = 0; r < rowCount; r++) {
    const ring = rings[r];
    const v = r / Math.max(1, rowCount - 1);
    const ox = ring.ox ?? 0;
    const oz = ring.oz ?? 0;
    for (let c = 0; c <= radialSegments; c++) {
      const u = c / radialSegments;
      const theta = u * Math.PI * 2;
      // Subtle superellipse smoothing for natural organic muscle cross-section
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      positions.push(ox + sinT * ring.rx, ring.y, oz + cosT * ring.rz);
      uvs.push(u, v);
    }
  }

  for (let r = 0; r < rowCount - 1; r++) {
    for (let c = 0; c < radialSegments; c++) {
      const a = r * cols + c;
      const b = (r + 1) * cols + c;
      const d = (r + 1) * cols + (c + 1);
      const e = r * cols + (c + 1);
      indices.push(a, b, e);
      indices.push(b, d, e);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export interface HumanCharacterRig {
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
  muzzlePoint: THREE.Object3D;
  weaponMeshes: Record<WeaponId, THREE.Group>;
  phoneProp?: THREE.Group;
}

const SKIN_TONES = [0xe5b899, 0xd4a373, 0x8d5524, 0xc68642, 0xf1c27d, 0x6b4226];
const CIV_TOPS = [0x334155, 0x7f1d1d, 0x1e3a8a, 0x3f6212, 0x52525b, 0xb45309, 0xd4d4d8];
const GANG_TOPS = [0x991b1b, 0x18181b, 0x312e81, 0x065f46];

// Shared lightweight weapon materials (non-PBR Lambert & Phong for 60 FPS!)
let _weaponMats: {
  gunSteel: THREE.MeshPhongMaterial;
  darkPolymer: THREE.MeshLambertMaterial;
  woodStock: THREE.MeshLambertMaterial;
  oliveTube: THREE.MeshLambertMaterial;
  lensMat: THREE.MeshPhongMaterial;
  bladeSteel: THREE.MeshPhongMaterial;
  crimsonWrap: THREE.MeshLambertMaterial;
  goldGuard: THREE.MeshPhongMaterial;
} | null = null;

function getWeaponMats() {
  if (!_weaponMats) {
    _weaponMats = {
      gunSteel: new THREE.MeshPhongMaterial({ color: 0x222730, specular: 0x555555, shininess: 55 }),
      darkPolymer: new THREE.MeshLambertMaterial({ color: 0x13161b }),
      woodStock: new THREE.MeshLambertMaterial({ color: 0x6b3e26 }),
      oliveTube: new THREE.MeshLambertMaterial({ color: 0x3f4d36 }),
      lensMat: new THREE.MeshPhongMaterial({ color: 0x0ea5e9, specular: 0xbae6fd, shininess: 90 }),
      bladeSteel: new THREE.MeshPhongMaterial({ color: 0xe2e8f0, specular: 0xffffff, shininess: 95 }),
      crimsonWrap: new THREE.MeshLambertMaterial({ color: 0x991b1b }),
      goldGuard: new THREE.MeshPhongMaterial({ color: 0xd97706, specular: 0xfef08a, shininess: 70 }),
    };
  }
  return _weaponMats;
}

function buildWeaponMeshes(): {
  meshes: Record<WeaponId, THREE.Group>;
  muzzlePoint: THREE.Object3D;
} {
  const {
    gunSteel,
    darkPolymer,
    woodStock,
    oliveTube,
    lensMat,
    bladeSteel,
    crimsonWrap,
    goldGuard,
  } = getWeaponMats();

  // 1. Fists
  const fists = new THREE.Group();

  // 2. PewDiePie's Signature Crimson-Wrapped Katana (Exact match to Photo 2!)
  const katana = new THREE.Group();
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.019, 0.26, 10), crimsonWrap);
  handle.rotation.x = Math.PI / 2;
  handle.position.set(0, 0.01, -0.04);
  const pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.025, 10), goldGuard);
  pommel.rotation.x = Math.PI / 2;
  pommel.position.set(0, 0.01, -0.175);
  const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.012, 12), darkPolymer);
  tsuba.rotation.x = Math.PI / 2;
  tsuba.position.set(0, 0.01, 0.095);
  // Slightly curved samurai blade
  const bladeGeo = createLoftedSegmentGeometry(
    [
      { y: 0.0, rx: 0.004, rz: 0.018, oz: 0 },
      { y: 0.28, rx: 0.004, rz: 0.017, oz: 0.008 },
      { y: 0.58, rx: 0.0035, rz: 0.015, oz: 0.022 },
      { y: 0.82, rx: 0.002, rz: 0.011, oz: 0.038 },
      { y: 0.9, rx: 0.0005, rz: 0.001, oz: 0.045 },
    ],
    8
  );
  bladeGeo.rotateX(Math.PI / 2);
  const blade = new THREE.Mesh(bladeGeo, bladeSteel);
  blade.position.set(0, 0.01, 0.1);
  katana.add(handle, pommel, tsuba, blade);

  // 3. Combat 9mm Pistol
  const pistol = new THREE.Group();
  const pSlide = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.058, 0.22), gunSteel);
  pSlide.position.set(0, 0.04, 0.1);
  const pGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.026, 0.12, 8), darkPolymer);
  pGrip.position.set(0, -0.02, 0.03);
  pGrip.rotation.x = 0.22;
  const pBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.06, 8), gunSteel);
  pBarrel.rotation.x = Math.PI / 2;
  pBarrel.position.set(0, 0.045, 0.22);
  pistol.add(pSlide, pGrip, pBarrel);

  // 4. M4 Tactical Carbine
  const rifle = new THREE.Group();
  const rBody = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.085, 0.38), darkPolymer);
  rBody.position.set(0, 0.04, 0.15);
  const rHandguard = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.28, 10), gunSteel);
  rHandguard.rotation.x = Math.PI / 2;
  rHandguard.position.set(0, 0.05, 0.45);
  const rBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.24, 8), gunSteel);
  rBarrel.rotation.x = Math.PI / 2;
  rBarrel.position.set(0, 0.05, 0.65);
  const rMag = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.17, 0.07), gunSteel);
  rMag.position.set(0, -0.065, 0.22);
  rMag.rotation.x = -0.18;
  const rStock = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.036, 0.22, 8), darkPolymer);
  rStock.rotation.x = Math.PI / 2;
  rStock.position.set(0, 0.03, -0.12);
  const rOptic = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.1, 10), gunSteel);
  rOptic.rotation.x = Math.PI / 2;
  rOptic.position.set(0, 0.1, 0.17);
  rifle.add(rBody, rHandguard, rBarrel, rMag, rStock, rOptic);

  // 5. AWM Sniper Rifle
  const sniper = new THREE.Group();
  const sChassis = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.52), oliveTube);
  sChassis.position.set(0, 0.035, 0.18);
  const sBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.58, 10), gunSteel);
  sBarrel.rotation.x = Math.PI / 2;
  sBarrel.position.set(0, 0.055, 0.68);
  const sStock = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.11, 0.26), oliveTube);
  sStock.position.set(0, 0.015, -0.17);
  const sScopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.3, 12), gunSteel);
  sScopeTube.rotation.x = Math.PI / 2;
  sScopeTube.position.set(0, 0.115, 0.22);
  const sLens = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.012, 12), lensMat);
  sLens.rotation.x = Math.PI / 2;
  sLens.position.set(0, 0.115, 0.38);
  sniper.add(sChassis, sBarrel, sStock, sScopeTube, sLens);

  // 6. Pump Shotgun
  const shotgun = new THREE.Group();
  const shReceiver = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.32), gunSteel);
  shReceiver.position.set(0, 0.035, 0.14);
  const shBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.48, 10), gunSteel);
  shBarrel.rotation.x = Math.PI / 2;
  shBarrel.position.set(0, 0.056, 0.5);
  const shPump = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.2, 10), woodStock);
  shPump.rotation.x = Math.PI / 2;
  shPump.position.set(0, 0.025, 0.45);
  const shStock = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.042, 0.26, 8), woodStock);
  shStock.rotation.x = Math.PI / 2 + 0.14;
  shStock.position.set(0, 0.0, -0.13);
  shotgun.add(shReceiver, shBarrel, shPump, shStock);

  // 7. RPG-7 Launcher
  const rpg = new THREE.Group();
  const rpgTube = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.9, 12), oliveTube);
  rpgTube.rotation.x = Math.PI / 2;
  rpgTube.position.set(0, 0.06, 0.22);
  const rpgHeat = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.32, 12), woodStock);
  rpgHeat.rotation.x = Math.PI / 2;
  rpgHeat.position.set(0, 0.06, 0.05);
  const rpgWarhead = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.26, 12), oliveTube);
  rpgWarhead.rotation.x = Math.PI / 2;
  rpgWarhead.position.set(0, 0.06, 0.76);
  rpg.add(rpgTube, rpgHeat, rpgWarhead);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0.05, 0.72);

  const meshes: Record<WeaponId, THREE.Group> = {
    fists,
    katana,
    pistol,
    rifle,
    sniper,
    shotgun,
    rpg,
  };

  Object.entries(meshes).forEach(([k, g]) => {
    g.visible = k === 'pistol';
  });

  return { meshes, muzzlePoint };
}

// ============================================================================
// SCULPTED 3D PEWDIEPIE HEAD & MULTI-JOINT ORGANIC HUMAN CHARACTER
// ============================================================================
function buildPewDiePieHead(headGroup: THREE.Group, skinMat: THREE.Material): void {
  // 1. Contoured Anatomical Human Skull, Cheekbones & Jawline (Lofted — NOT a sphere!)
  const headGeo = createLoftedSegmentGeometry(
    [
      { y: 0.02, rx: 0.058, rz: 0.065, oz: 0.022 }, // Chin tip
      { y: 0.055, rx: 0.088, rz: 0.102, oz: 0.012 }, // Defined jawline
      { y: 0.11, rx: 0.106, rz: 0.118, oz: 0.008 }, // Cheekbones
      { y: 0.165, rx: 0.11, rz: 0.124, oz: 0.002 }, // Brow / temples
      { y: 0.225, rx: 0.106, rz: 0.122, oz: -0.004 }, // Forehead / cranium
      { y: 0.268, rx: 0.082, rz: 0.096, oz: -0.008 }, // Upper crown
      { y: 0.288, rx: 0.032, rz: 0.038, oz: -0.01 }, // Crown apex
    ],
    18
  );
  const skull = new THREE.Mesh(headGeo, skinMat);
  skull.castShadow = true;
  headGroup.add(skull);

  // 2. Sculpted Human Ears (Left & Right)
  [-1, 1].forEach((s) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), skinMat);
    ear.scale.set(0.45, 1.18, 0.75);
    ear.position.set(s * 0.11, 0.145, -0.005);
    headGroup.add(ear);
  });

  // 3. Sculpted Nose Bridge & Nose Tip
  const noseGeo = createLoftedSegmentGeometry(
    [
      { y: 0.115, rx: 0.016, rz: 0.022, oz: 0.128 },
      { y: 0.142, rx: 0.011, rz: 0.018, oz: 0.124 },
      { y: 0.172, rx: 0.009, rz: 0.012, oz: 0.116 },
    ],
    8
  );
  const nose = new THREE.Mesh(noseGeo, skinMat);
  headGroup.add(nose);

  // 4. Expressive Nordic Blue Eyes + Sclera + Pupils + Dirty-Blonde Eyebrows (Photo 4!)
  const scleraMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const irisMat = new THREE.MeshBasicMaterial({ color: 0x3b82f6 });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  const beardMat = new THREE.MeshLambertMaterial({ color: 0x6b4e34 }); // Natural ash-brown/dirty-blonde beard
  const hairBaseMat = new THREE.MeshLambertMaterial({ color: 0x735538 }); // Tapered undercut sides & nape
  const hairTopMat = new THREE.MeshLambertMaterial({ color: 0xad8858 }); // Swept-back golden-blonde top
  const hairHighlightMat = new THREE.MeshLambertMaterial({ color: 0xc5a16e }); // Sunlit blonde lock highlights

  [-1, 1].forEach((s) => {
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), scleraMat);
    sclera.scale.set(1.15, 0.78, 0.55);
    sclera.position.set(s * 0.038, 0.168, 0.114);
    headGroup.add(sclera);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.01, 8, 8), irisMat);
    iris.scale.set(1, 1, 0.45);
    iris.position.set(s * 0.038, 0.168, 0.121);
    headGroup.add(iris);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 6, 6), pupilMat);
    pupil.position.set(s * 0.038, 0.168, 0.125);
    headGroup.add(pupil);

    // Sculpted angled eyebrow
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.007, 0.028, 4, 6), beardMat);
    brow.rotation.z = Math.PI / 2 - s * 0.12;
    brow.position.set(s * 0.04, 0.188, 0.118);
    headGroup.add(brow);
  });

  // 5. Full Short-Trimmed 3D Beard, Jawline Contour, & Mustache (Exact Felix Kjellberg look!)
  const jawBeardGeo = createLoftedSegmentGeometry(
    [
      { y: 0.012, rx: 0.062, rz: 0.072, oz: 0.024 }, // Chin beard fullness
      { y: 0.052, rx: 0.094, rz: 0.106, oz: 0.014 }, // Full jawline wrap
      { y: 0.096, rx: 0.108, rz: 0.088, oz: -0.002 }, // Sideburns tapering up toward ears
    ],
    16
  );
  const jawBeard = new THREE.Mesh(jawBeardGeo, beardMat);
  headGroup.add(jawBeard);

  // Mustache & Soul Patch
  [-1, 1].forEach((s) => {
    const stache = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.026, 4, 8), beardMat);
    stache.rotation.z = Math.PI / 2 + s * 0.24;
    stache.position.set(s * 0.018, 0.098, 0.118);
    headGroup.add(stache);
  });
  const lipSkin = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.007, 0.024, 4, 6),
    new THREE.MeshLambertMaterial({ color: 0xc98b78 })
  );
  lipSkin.rotation.z = Math.PI / 2;
  lipSkin.position.set(0, 0.082, 0.116);
  headGroup.add(lipSkin);

  // 6. Signature Voluminous Side-Parted Swept-Back Blonde-Brown Hair!
  // Base undercut covering back & sides smoothly from nape (y=0.07) to crown (y=0.27)
  const undercutGeo = createLoftedSegmentGeometry(
    [
      { y: 0.068, rx: 0.078, rz: 0.082, oz: -0.042 }, // Nape taper
      { y: 0.125, rx: 0.108, rz: 0.108, oz: -0.025 }, // Mid back/sides
      { y: 0.185, rx: 0.115, rz: 0.122, oz: -0.012 }, // Temple undercut
      { y: 0.245, rx: 0.112, rz: 0.128, oz: -0.004 }, // Upper crown base
      { y: 0.285, rx: 0.088, rz: 0.105, oz: -0.005 },
    ],
    16
  );
  const undercut = new THREE.Mesh(undercutGeo, hairBaseMat);
  undercut.castShadow = true;
  headGroup.add(undercut);

  // Sculpted Multi-Strand Voluminous Top Hair Locks Swept Right & Back (Side-parted on left!)
  const lockSpecs = [
    { x: -0.055, y: 0.288, z: 0.032, rx: -0.35, ry: 0.22, rz: -0.38, r: 0.034, len: 0.15, hi: true },
    { x: -0.02, y: 0.304, z: 0.025, rx: -0.28, ry: 0.18, rz: -0.28, r: 0.038, len: 0.17, hi: true },
    { x: 0.022, y: 0.306, z: 0.018, rx: -0.25, ry: 0.12, rz: -0.22, r: 0.038, len: 0.17, hi: false },
    { x: 0.058, y: 0.292, z: 0.01, rx: -0.22, ry: 0.08, rz: -0.35, r: 0.034, len: 0.15, hi: true },
    // Front swept quiff wave over right forehead (exact Photo 1, 3, 4 silhouette!)
    { x: 0.025, y: 0.286, z: 0.068, rx: 0.42, ry: 0.38, rz: -0.52, r: 0.031, len: 0.12, hi: true },
    // Layered rear crown locks so 3rd-person back view looks rich & layered, NEVER spherical!
    { x: -0.042, y: 0.252, z: -0.068, rx: -0.78, ry: 0.1, rz: 0.12, r: 0.034, len: 0.13, hi: false },
    { x: 0.0, y: 0.258, z: -0.075, rx: -0.82, ry: 0.0, rz: -0.08, r: 0.036, len: 0.14, hi: true },
    { x: 0.044, y: 0.248, z: -0.066, rx: -0.78, ry: -0.1, rz: -0.15, r: 0.033, len: 0.13, hi: false },
  ];
  lockSpecs.forEach((lk) => {
    const lock = new THREE.Mesh(
      new THREE.CapsuleGeometry(lk.r, lk.len, 6, 10),
      lk.hi ? hairHighlightMat : hairTopMat
    );
    lock.position.set(lk.x, lk.y, lk.z);
    lock.rotation.set(lk.rx, lk.ry, lk.rz);
    lock.scale.set(1.12, 1.0, 0.68);
    lock.castShadow = true;
    headGroup.add(lock);
  });
}

export function buildHumanCharacter(
  variant: 'player' | NpcRole,
  shadowTex: THREE.Texture,
  seed = 0,
  redPlaidTex?: THREE.Texture
): HumanCharacterRig {
  const group = new THREE.Group();
  group.add(createContactShadow(shadowTex, 1.05, 1.05, 0.52));

  const isPlayer = variant === 'player';
  const skinColor = isPlayer
    ? 0xe8bfa2
    : SKIN_TONES[Math.abs(seed) % SKIN_TONES.length];

  const jacketColor = isPlayer
    ? 0x161920 // Tailored dark jacket (matches PewDiePie Photo 3 & LAC Garage Screenshot 9!)
    : variant === 'officer'
    ? 0x0f172a
    : variant === 'swat'
    ? 0x111827
    : variant === 'gang'
    ? GANG_TOPS[Math.abs(seed) % GANG_TOPS.length]
    : CIV_TOPS[Math.abs(seed) % CIV_TOPS.length];

  const pantsColor = isPlayer
    ? 0x1d212b
    : variant === 'officer' || variant === 'swat'
    ? 0x0b1120
    : Math.abs(seed) % 2 === 0
    ? 0x1e293b
    : 0x3f3f46;

  const skinMat = new THREE.MeshLambertMaterial({ color: skinColor });
  const topMat = new THREE.MeshLambertMaterial({ color: jacketColor });
  const innerTeeMat = new THREE.MeshLambertMaterial({ color: 0x0d0f13 });
  const pantsMat = new THREE.MeshLambertMaterial({ color: pantsColor });
  const shoeMat = new THREE.MeshLambertMaterial({ color: isPlayer ? 0x111318 : 0x18181b });
  const soleMat = new THREE.MeshLambertMaterial({ color: 0xe2e8f0 });

  // 1. PELVIS ROOT (y = 0.92) — Organic Contoured Glutes & Hip Sockets
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.92, 0);
  group.add(pelvis);

  const pelvisGeo = createLoftedSegmentGeometry(
    [
      { y: -0.09, rx: 0.145, rz: 0.105, oz: -0.008 },
      { y: -0.02, rx: 0.172, rz: 0.125, oz: -0.012 },
      { y: 0.05, rx: 0.162, rz: 0.115, oz: -0.004 },
      { y: 0.1, rx: 0.15, rz: 0.105, oz: 0 },
    ],
    14
  );
  const pelvisMesh = new THREE.Mesh(pelvisGeo, pantsMat);
  pelvisMesh.castShadow = true;
  pelvis.add(pelvisMesh);

  // Leather Belt & Silver Buckle
  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.156, 0.158, 0.042, 14),
    new THREE.MeshLambertMaterial({ color: 0x090b0f })
  );
  belt.scale.set(1.04, 1, 0.74);
  belt.position.set(0, 0.075, 0);
  pelvis.add(belt);

  // 2. ARTICULATED ORGANIC LEGS (Hip Ball -> Sculpted Thigh -> Knee Bridge -> Sculpted Calf -> Ankle -> Foot)
  const makeLeg = (xOff: number) => {
    const hip = new THREE.Group();
    hip.position.set(xOff, -0.03, 0);

    // Seamless Hip Ball-Socket Join
    const hipBall = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 10), pantsMat);
    hip.add(hipBall);

    // Lofted Anatomical Thigh (Quad/Hamstring curve tapering smoothly to knee)
    const thighGeo = createLoftedSegmentGeometry(
      [
        { y: -0.39, rx: 0.068, rz: 0.072, oz: 0.004 },
        { y: -0.24, rx: 0.085, rz: 0.09, oz: 0.008 },
        { y: -0.1, rx: 0.094, rz: 0.098, oz: 0.002 },
        { y: 0.0, rx: 0.086, rz: 0.088, oz: 0 },
      ],
      12
    );
    const thigh = new THREE.Mesh(thighGeo, pantsMat);
    thigh.castShadow = true;
    hip.add(thigh);

    // Knee Pivot + Seamless Patella Joint Sphere
    const knee = new THREE.Group();
    knee.position.set(0, -0.4, 0);
    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 10), pantsMat);
    kneeCap.scale.set(0.96, 1.05, 1.04);
    knee.add(kneeCap);

    // Lofted Anatomical Calf / Shin (Gastrocnemius curve tapering to slim ankle)
    const shinGeo = createLoftedSegmentGeometry(
      [
        { y: -0.39, rx: 0.048, rz: 0.052, oz: 0 },
        { y: -0.26, rx: 0.064, rz: 0.072, oz: -0.008 },
        { y: -0.13, rx: 0.074, rz: 0.082, oz: -0.012 },
        { y: 0.0, rx: 0.068, rz: 0.07, oz: 0 },
      ],
      12
    );
    const shin = new THREE.Mesh(shinGeo, pantsMat);
    shin.castShadow = true;
    knee.add(shin);

    // Articulated Ankle & Sculpted Sneaker / Tactical Boot
    const foot = new THREE.Group();
    foot.position.set(0, -0.4, 0);

    const ankleBall = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), shoeMat);
    foot.add(ankleBall);

    const shoeUpper = new THREE.Mesh(
      createLoftedSegmentGeometry(
        [
          { y: -0.065, rx: 0.058, rz: 0.125, oz: 0.045 },
          { y: -0.025, rx: 0.055, rz: 0.115, oz: 0.038 },
          { y: 0.015, rx: 0.048, rz: 0.068, oz: 0.005 },
        ],
        12
      ),
      shoeMat
    );
    shoeUpper.castShadow = true;
    foot.add(shoeUpper);

    if (isPlayer) {
      // Crisp white sneaker midsole (modern streetwear detail)
      const sole = new THREE.Mesh(
        createLoftedSegmentGeometry(
          [
            { y: -0.09, rx: 0.061, rz: 0.13, oz: 0.046 },
            { y: -0.064, rx: 0.06, rz: 0.128, oz: 0.046 },
          ],
          12
        ),
        soleMat
      );
      foot.add(sole);
    } else {
      const bootSole = new THREE.Mesh(
        createLoftedSegmentGeometry(
          [
            { y: -0.09, rx: 0.06, rz: 0.128, oz: 0.045 },
            { y: -0.064, rx: 0.059, rz: 0.126, oz: 0.045 },
          ],
          10
        ),
        shoeMat
      );
      foot.add(bootSole);
    }

    knee.add(foot);
    hip.add(knee);
    pelvis.add(hip);
    return { hip, knee, foot };
  };

  const leftLegRig = makeLeg(-0.105);
  const rightLegRig = makeLeg(0.105);

  // 3. ARTICULATED 2-STAGE SPINE (Lower Spine -> Upper Chest Torso with Seamless Overlap!)
  const lowerSpine = new THREE.Group();
  lowerSpine.position.set(0, 0.07, 0);
  pelvis.add(lowerSpine);

  const abdomenGeo = createLoftedSegmentGeometry(
    [
      { y: -0.04, rx: 0.148, rz: 0.102, oz: 0 },
      { y: 0.08, rx: 0.146, rz: 0.104, oz: 0.004 },
      { y: 0.19, rx: 0.162, rz: 0.114, oz: 0.006 },
    ],
    14
  );
  const abdomenMesh = new THREE.Mesh(abdomenGeo, isPlayer ? innerTeeMat : topMat);
  abdomenMesh.castShadow = true;
  lowerSpine.add(abdomenMesh);

  // Upper Chest / Shoulders (pivoted at mid-spine y = 0.16)
  const torso = new THREE.Group();
  torso.position.set(0, 0.16, 0);
  lowerSpine.add(torso);

  // Sculpted Athletic V-Tapered Human Upper Torso & Sloped Trapezius Shoulders
  const chestGeo = createLoftedSegmentGeometry(
    [
      { y: -0.05, rx: 0.158, rz: 0.11, oz: 0.004 },
      { y: 0.08, rx: 0.188, rz: 0.128, oz: 0.01 },
      { y: 0.21, rx: 0.218, rz: 0.136, oz: 0.008 }, // Broad pectorals & lats
      { y: 0.31, rx: 0.228, rz: 0.122, oz: -0.002 }, // Deltoid-shoulder span
      { y: 0.365, rx: 0.145, rz: 0.095, oz: -0.006 }, // Sloped trapezius into neck!
      { y: 0.39, rx: 0.078, rz: 0.074, oz: -0.004 },
    ],
    16
  );
  const torsoMesh = new THREE.Mesh(chestGeo, topMat);
  torsoMesh.castShadow = true;
  torso.add(torsoMesh);

  if (isPlayer) {
    // Open-Front Tailored Jacket / Red-Plaid Inner Trim & Black Crew-Neck Tee (PewDiePie Photo 1 & 3!)
    const teeFront = new THREE.Mesh(
      new THREE.CylinderGeometry(0.115, 0.105, 0.34, 10, 1, false, -0.55, 1.1),
      innerTeeMat
    );
    teeFront.scale.set(1.0, 1.0, 0.92);
    teeFront.position.set(0, 0.16, 0.032);
    torso.add(teeFront);

    // Subtle Red-and-Black Flannel Collar / Lapel Trim (Nod to Photo 1!)
    const lapelMat = redPlaidTex
      ? new THREE.MeshLambertMaterial({ map: redPlaidTex })
      : new THREE.MeshLambertMaterial({ color: 0x991b1b });
    [-1, 1].forEach((s) => {
      const lapel = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.24, 4, 8), lapelMat);
      lapel.position.set(s * 0.068, 0.2, 0.126);
      lapel.rotation.z = s * -0.14;
      lapel.rotation.x = -0.08;
      torso.add(lapel);
    });

    // Jacket Back Collar around nape
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.088, 0.022, 8, 14, Math.PI * 1.25),
      topMat
    );
    collar.rotation.x = Math.PI / 2 + 0.18;
    collar.rotation.z = Math.PI * 0.88;
    collar.position.set(0, 0.375, -0.005);
    torso.add(collar);
  } else if (variant === 'officer' || variant === 'swat') {
    const badge = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, 0.01, 8),
      new THREE.MeshPhongMaterial({ color: 0xfacc15, shininess: 70 })
    );
    badge.rotation.x = Math.PI / 2;
    badge.position.set(-0.08, 0.24, 0.132);
    torso.add(badge);
  }

  // 4. ARTICULATED NECK & SCULPTED HEAD
  const neck = new THREE.Group();
  neck.position.set(0, 0.365, -0.004);
  torso.add(neck);

  const neckGeo = createLoftedSegmentGeometry(
    [
      { y: -0.02, rx: 0.07, rz: 0.07, oz: 0 },
      { y: 0.045, rx: 0.058, rz: 0.06, oz: 0.004 },
      { y: 0.095, rx: 0.056, rz: 0.058, oz: 0.008 },
    ],
    12
  );
  const neckMesh = new THREE.Mesh(neckGeo, skinMat);
  neck.add(neckMesh);

  const head = new THREE.Group();
  head.position.set(0, 0.055, 0.006);
  neck.add(head);

  if (isPlayer) {
    buildPewDiePieHead(head, skinMat);
  } else {
    // Organic Contoured NPC Human Head + Hair / LAPD Cap / SWAT Helmet
    const npcHeadGeo = createLoftedSegmentGeometry(
      [
        { y: 0.02, rx: 0.058, rz: 0.065, oz: 0.02 },
        { y: 0.06, rx: 0.09, rz: 0.104, oz: 0.01 },
        { y: 0.14, rx: 0.108, rz: 0.12, oz: 0.002 },
        { y: 0.22, rx: 0.105, rz: 0.118, oz: -0.004 },
        { y: 0.275, rx: 0.068, rz: 0.078, oz: -0.008 },
      ],
      14
    );
    const skull = new THREE.Mesh(npcHeadGeo, skinMat);
    skull.castShadow = true;
    head.add(skull);

    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x111827 });
    [-0.038, 0.038].forEach((ex) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 6), eyeMat);
      eye.position.set(ex, 0.165, 0.115);
      head.add(eye);
    });

    if (variant === 'swat') {
      const helmet = new THREE.Mesh(
        new THREE.SphereGeometry(0.126, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
        new THREE.MeshLambertMaterial({ color: 0x111827 })
      );
      helmet.position.set(0, 0.175, 0);
      head.add(helmet);
    } else if (variant === 'officer' && seed % 2 === 0) {
      const capMat = new THREE.MeshLambertMaterial({ color: 0x0f172a });
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.122, 0.112, 0.065, 12), capMat);
      cap.position.set(0, 0.265, 0);
      const visor = new THREE.Mesh(
        new THREE.CylinderGeometry(0.115, 0.115, 0.015, 10, 1, false, -0.9, 1.8),
        new THREE.MeshLambertMaterial({ color: 0x090a0f })
      );
      visor.position.set(0, 0.235, 0.045);
      visor.rotation.x = 0.18;
      head.add(cap, visor);
    } else {
      const hairColors = [0x18181b, 0x451a03, 0x78350f, 0x27272a, 0xa16207];
      const hair = new THREE.Mesh(
        new THREE.SphereGeometry(0.118, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
        new THREE.MeshLambertMaterial({ color: hairColors[Math.abs(seed) % hairColors.length] })
      );
      hair.rotation.x = -0.22;
      hair.position.set(0, 0.175, -0.008);
      head.add(hair);
    }
  }

  // 5. ARTICULATED ORGANIC ARMS (Deltoid Ball -> Bicep -> Elbow Sphere -> Forearm -> Wrist -> Sculpted Hand!)
  const forearmMat =
    isPlayer || (variant === 'officer' && seed % 2 === 0) ? skinMat : topMat;

  const makeArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.228, 0.295, 0);

    // Seamless Rounded Deltoid Shoulder Cap
    const deltoid = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 10), topMat);
    deltoid.scale.set(0.95, 1.08, 0.98);
    shoulder.add(deltoid);

    // Upper Arm (Rolled-up sleeve at elbow for PewDiePie, just like Photo 1 & 2!)
    const upperArmGeo = createLoftedSegmentGeometry(
      [
        { y: -0.27, rx: 0.052, rz: 0.054, oz: 0 },
        { y: -0.14, rx: 0.062, rz: 0.065, oz: 0.004 },
        { y: 0.0, rx: 0.066, rz: 0.068, oz: 0 },
      ],
      12
    );
    const upperArm = new THREE.Mesh(upperArmGeo, topMat);
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    // Elbow Joint Pivot + Seamless Elbow Bridge Sphere
    const elbow = new THREE.Group();
    elbow.position.set(0, -0.275, 0);

    const elbowBall = new THREE.Mesh(new THREE.SphereGeometry(0.051, 10, 8), forearmMat);
    elbow.add(elbowBall);

    // Lofted Muscular Forearm tapering cleanly to wrist
    const forearmGeo = createLoftedSegmentGeometry(
      [
        { y: -0.25, rx: 0.036, rz: 0.04, oz: 0 },
        { y: -0.11, rx: 0.049, rz: 0.052, oz: 0.003 },
        { y: 0.0, rx: 0.05, rz: 0.052, oz: 0 },
      ],
      12
    );
    const forearm = new THREE.Mesh(forearmGeo, forearmMat);
    forearm.castShadow = true;
    elbow.add(forearm);

    // PewDiePie's Left Wristwatch + Subtle Forearm Tattoo Band (Photos 1 & 2!)
    if (isPlayer && side === -1) {
      const strap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.041, 0.04, 0.026, 12),
        new THREE.MeshLambertMaterial({ color: 0x291d14 })
      );
      strap.position.set(0, -0.225, 0);
      const dial = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.02, 0.012, 10),
        new THREE.MeshPhongMaterial({ color: 0xd4af37, shininess: 80 })
      );
      dial.rotation.x = Math.PI / 2;
      dial.position.set(0, -0.225, 0.038);
      elbow.add(strap, dial);
    }

    // Articulated Wrist & Sculpted Human Hand (Palm + Fingers + Thumb)
    const hand = new THREE.Group();
    hand.position.set(0, -0.255, 0);

    const wristBall = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), skinMat);
    hand.add(wristBall);

    const palm = new THREE.Mesh(
      createLoftedSegmentGeometry(
        [
          { y: -0.078, rx: 0.032, rz: 0.018, oz: 0.004 },
          { y: -0.038, rx: 0.038, rz: 0.022, oz: 0.004 },
          { y: 0.0, rx: 0.034, rz: 0.024, oz: 0 },
        ],
        10
      ),
      skinMat
    );
    hand.add(palm);

    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.032, 4, 6), skinMat);
    thumb.position.set(side * -0.032, -0.035, 0.018);
    thumb.rotation.z = side * 0.45;
    hand.add(thumb);

    elbow.add(hand);
    shoulder.add(elbow);
    torso.add(shoulder);
    return { shoulder, elbow, hand };
  };

  const leftArmRig = makeArm(-1);
  const rightArmRig = makeArm(1);

  // 6. Held 3D Lit Smartphone in Left Hand (Visible when Phone Modal opens — Screenshot 9!)
  let phoneProp: THREE.Group | undefined;
  if (isPlayer) {
    phoneProp = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.075, 0.145, 0.01),
      new THREE.MeshLambertMaterial({ color: 0x0f172a })
    );
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.066, 0.13),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    screen.position.z = 0.006;
    phoneProp.add(body, screen);
    phoneProp.position.set(0.02, -0.055, 0.045);
    phoneProp.rotation.set(-Math.PI * 0.35, -0.25, 0.15);
    phoneProp.visible = false;
    leftArmRig.hand.add(phoneProp);
  }

  // 7. Weapon Mount on Right Hand
  const weaponMount = new THREE.Group();
  weaponMount.position.set(0, -0.045, 0.02);
  weaponMount.rotation.x = Math.PI / 2;
  rightArmRig.hand.add(weaponMount);

  const { meshes: weaponMeshes, muzzlePoint } = buildWeaponMeshes();
  Object.values(weaponMeshes).forEach((m) => weaponMount.add(m));
  weaponMount.add(muzzlePoint);

  if (variant === 'civilian') {
    Object.values(weaponMeshes).forEach((m) => (m.visible = false));
  } else if (variant === 'officer') {
    Object.entries(weaponMeshes).forEach(([k, m]) => (m.visible = k === 'pistol'));
  } else if (variant === 'swat') {
    Object.entries(weaponMeshes).forEach(([k, m]) => (m.visible = k === 'rifle'));
  } else if (variant === 'gang') {
    const w = seed % 2 === 0 ? 'pistol' : 'shotgun';
    Object.entries(weaponMeshes).forEach(([k, m]) => (m.visible = k === w));
  }

  return {
    group,
    pelvis,
    lowerSpine,
    torso,
    neck,
    head,
    leftArm: leftArmRig.shoulder,
    leftForearm: leftArmRig.elbow,
    leftHand: leftArmRig.hand,
    rightArm: rightArmRig.shoulder,
    rightForearm: rightArmRig.elbow,
    rightHand: rightArmRig.hand,
    leftLeg: leftLegRig.hip,
    leftShin: leftLegRig.knee,
    leftFoot: leftLegRig.foot,
    rightLeg: rightLegRig.hip,
    rightShin: rightLegRig.knee,
    rightFoot: rightLegRig.foot,
    torsoMesh,
    muzzlePoint,
    weaponMeshes,
    phoneProp,
  };
}

// ============================================================================
// TRUE 3D SCULPTED AUTOMOTIVE BODY GENERATOR (ZERO FLAT BOX EXTRUSIONS!)
// ============================================================================
export interface BuiltVehicleRig {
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
}

interface CarSectionStation {
  zNorm: number; // -1 (rear bumper) to +1 (front nose)
  bottomY: number;
  beltY: number;
  roofY: number;
  lowerHalfW: number;
  fenderHalfW: number; // wider at wheel arches, pinched at doors!
  roofHalfW: number; // inward cabin tumblehome!
}

function createSculptedCarShellGeometry(
  spec: VehicleSpec,
  stations: CarSectionStation[]
): THREE.BufferGeometry {
  // Each longitudinal station builds a 12-point closed 3D loop around X-Y
  const halfL = spec.length * 0.5;
  const halfW = spec.width * 0.5;
  const ptsPerRing = 12;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let s = 0; s < stations.length; s++) {
    const st = stations[s];
    const z = st.zNorm * halfL;
    const lw = st.lowerHalfW * halfW;
    const fw = st.fenderHalfW * halfW;
    const rw = st.roofHalfW * halfW;
    const by = st.bottomY;
    const my = st.beltY;
    const ry = st.roofY;
    const midLowerY = by + (my - by) * 0.45;
    const shoulderY = my + (ry - my) * 0.22;

    // Symmetrical 12-point automotive cross-section (clockwise from bottom-center)
    const ring: Array<[number, number]> = [
      [0, by],
      [lw * 0.88, by + 0.02],
      [fw, midLowerY],
      [fw * 0.98, my],
      [rw * 1.08, shoulderY],
      [rw, ry - 0.02],
      [0, ry],
      [-rw, ry - 0.02],
      [-rw * 1.08, shoulderY],
      [-fw * 0.98, my],
      [-fw, midLowerY],
      [-lw * 0.88, by + 0.02],
    ];

    for (let p = 0; p < ptsPerRing; p++) {
      positions.push(ring[p][0], ring[p][1], z);
    }
  }

  for (let s = 0; s < stations.length - 1; s++) {
    for (let p = 0; p < ptsPerRing; p++) {
      const nextP = (p + 1) % ptsPerRing;
      const a = s * ptsPerRing + p;
      const b = (s + 1) * ptsPerRing + p;
      const c = (s + 1) * ptsPerRing + nextP;
      const d = s * ptsPerRing + nextP;
      indices.push(a, d, b);
      indices.push(d, c, b);
    }
  }

  // Cap rear (s = 0) and front (s = last)
  const rearCenterIdx = positions.length / 3;
  const st0 = stations[0];
  positions.push(0, (st0.bottomY + st0.roofY) * 0.5, st0.zNorm * halfL);
  for (let p = 0; p < ptsPerRing; p++) {
    const nextP = (p + 1) % ptsPerRing;
    indices.push(rearCenterIdx, nextP, p);
  }

  const frontCenterIdx = positions.length / 3;
  const stLast = stations[stations.length - 1];
  positions.push(0, (stLast.bottomY + stLast.roofY) * 0.5, stLast.zNorm * halfL);
  const lastBase = (stations.length - 1) * ptsPerRing;
  for (let p = 0; p < ptsPerRing; p++) {
    const nextP = (p + 1) % ptsPerRing;
    indices.push(frontCenterIdx, lastBase + p, lastBase + nextP);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildAlloyWheel(
  radius: number,
  width: number,
  spokeStyle: 'sport' | 'police' | 'bike'
): THREE.Group {
  const spinGroup = new THREE.Group();
  const tireMat = new THREE.MeshLambertMaterial({ color: 0x121418 });
  const alloyMat = new THREE.MeshPhongMaterial({
    color: spokeStyle === 'police' ? 0x27303d : 0xdde3ea,
    specular: 0x666666,
    shininess: 65,
  });
  const caliperMat = new THREE.MeshLambertMaterial({ color: 0xdc2626 });

  // Rounded-shoulder tire using Torus + Tread cylinder so wheels aren't sharp-edged cans!
  const treadGeo = new THREE.CylinderGeometry(radius, radius, width * 0.82, 20);
  treadGeo.rotateZ(Math.PI / 2);
  const tread = new THREE.Mesh(treadGeo, tireMat);
  tread.castShadow = true;
  spinGroup.add(tread);

  // Deep-dish outer alloy rim barrel + 5 spokes (exact Screenshot 7 Supra 5-spoke star wheels!)
  const rimR = radius * 0.72;
  const lipGeo = new THREE.TorusGeometry(rimR, 0.025, 8, 18);
  lipGeo.rotateY(Math.PI / 2);
  const outerLipL = new THREE.Mesh(lipGeo, alloyMat);
  outerLipL.position.x = -width * 0.4;
  const outerLipR = new THREE.Mesh(lipGeo, alloyMat);
  outerLipR.position.x = width * 0.4;
  spinGroup.add(outerLipL, outerLipR);

  const hubGeo = new THREE.CylinderGeometry(rimR * 0.25, rimR * 0.25, width * 0.84, 12);
  hubGeo.rotateZ(Math.PI / 2);
  spinGroup.add(new THREE.Mesh(hubGeo, alloyMat));

  if (spokeStyle === 'sport') {
    const cal = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.5, rimR * 0.38, rimR * 0.24),
      caliperMat
    );
    cal.position.set(0, rimR * 0.38, -rimR * 0.32);
    spinGroup.add(cal);
  }

  const numSpokes = spokeStyle === 'police' ? 6 : 5;
  for (let s = 0; s < numSpokes; s++) {
    const ang = (s / numSpokes) * Math.PI * 2;
    const spoke = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.78, rimR * 1.78, spokeStyle === 'bike' ? 0.032 : 0.068),
      alloyMat
    );
    spoke.rotation.x = ang;
    spinGroup.add(spoke);
  }

  return spinGroup;
}

function buildSuperbikeModel(
  _spec: VehicleSpec,
  textures: ProceduralTextures,
  primary: number
): BuiltVehicleRig {
  const group = new THREE.Group();
  group.add(createContactShadow(textures.contactShadow, 1.05, 2.45, 0.55));

  const bodyTiltGroup = new THREE.Group();
  group.add(bodyTiltGroup);

  const paintMat = new THREE.MeshPhongMaterial({
    color: primary,
    specular: 0x555555,
    shininess: 72,
  });
  const darkMetal = new THREE.MeshLambertMaterial({ color: 0x1b2028 });
  const goldForkMat = new THREE.MeshPhongMaterial({ color: 0xd9a01b, shininess: 65 });
  const glassMat = new THREE.MeshPhongMaterial({
    color: 0x0f172a,
    specular: 0x888888,
    shininess: 90,
    transparent: true,
    opacity: 0.78,
  });

  const wheels: THREE.Object3D[] = [];
  const frontSteer = new THREE.Group();
  frontSteer.position.set(0, 0.33, 0.76);
  const fWheel = buildAlloyWheel(0.33, 0.14, 'bike');
  frontSteer.add(fWheel);
  wheels.push(fWheel);

  [-0.09, 0.09].forEach((fx) => {
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.68, 10), goldForkMat);
    fork.position.set(fx, 0.28, -0.1);
    fork.rotation.x = -0.36;
    frontSteer.add(fork);
  });
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.58, 10), darkMetal);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 0.58, -0.2);
  frontSteer.add(bar);
  bodyTiltGroup.add(frontSteer);

  const rearPivot = new THREE.Group();
  rearPivot.position.set(0, 0.34, -0.74);
  const rWheel = buildAlloyWheel(0.34, 0.19, 'bike');
  rearPivot.add(rWheel);
  wheels.push(rWheel);
  bodyTiltGroup.add(rearPivot);

  const swingarm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.6), darkMetal);
  swingarm.position.set(0, 0.38, -0.45);
  swingarm.rotation.x = 0.12;
  bodyTiltGroup.add(swingarm);

  const engine = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.17, 0.32, 12), darkMetal);
  engine.rotation.z = Math.PI / 2;
  engine.position.set(0, 0.48, 0.04);
  bodyTiltGroup.add(engine);

  const exhaust = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.032, 0.56, 10),
    new THREE.MeshPhongMaterial({ color: 0xcbd5e1, shininess: 75 })
  );
  exhaust.rotation.x = Math.PI / 2 - 0.35;
  exhaust.position.set(0.16, 0.44, -0.48);
  bodyTiltGroup.add(exhaust);

  // Sculpted Aerodynamic Fairing, Tank & Upswept Tail
  const fairingGeo = createLoftedSegmentGeometry(
    [
      { y: -0.78, rx: 0.06, rz: 0.05, oz: 0.88 },
      { y: -0.35, rx: 0.15, rz: 0.12, oz: 0.78 },
      { y: 0.08, rx: 0.2, rz: 0.18, oz: 0.76 },
      { y: 0.46, rx: 0.21, rz: 0.22, oz: 0.68 },
      { y: 0.84, rx: 0.07, rz: 0.08, oz: 0.72 },
    ],
    14
  );
  fairingGeo.rotateX(Math.PI / 2);
  const fairing = new THREE.Mesh(fairingGeo, paintMat);
  fairing.position.set(0, 1.46, 0);
  fairing.castShadow = true;
  bodyTiltGroup.add(fairing);

  const windscreen = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
    glassMat
  );
  windscreen.rotation.x = -0.65;
  windscreen.scale.set(0.9, 1.25, 1);
  windscreen.position.set(0, 0.88, 0.48);
  bodyTiltGroup.add(windscreen);

  const hlMat = new THREE.MeshBasicMaterial({ color: 0xfefce8 });
  const headlightMeshes: THREE.Mesh[] = [];
  [-0.075, 0.075].forEach((hx) => {
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), hlMat);
    hl.scale.set(1.2, 0.65, 0.6);
    hl.position.set(hx, 0.73, 0.84);
    bodyTiltGroup.add(hl);
    headlightMeshes.push(hl);
  });

  const beamGeo = new THREE.PlaneGeometry(3.6, 13);
  beamGeo.rotateX(-Math.PI / 2);
  beamGeo.translate(0, 0.04, 7.4);
  const beamMesh = new THREE.Mesh(
    beamGeo,
    new THREE.MeshBasicMaterial({
      map: textures.headlightBeam,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.5,
    })
  );
  group.add(beamMesh);

  const tailLight = new THREE.Mesh(
    new THREE.BoxGeometry(0.13, 0.045, 0.045),
    new THREE.MeshBasicMaterial({ color: 0xef4444 })
  );
  tailLight.position.set(0, 0.88, -0.8);
  bodyTiltGroup.add(tailLight);

  const flameGeo = new THREE.ConeGeometry(0.08, 0.48, 8);
  flameGeo.rotateX(-Math.PI / 2);
  const exhaustFlameLeft = new THREE.Mesh(
    flameGeo,
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 })
  );
  exhaustFlameLeft.position.set(0.16, 0.52, -0.82);
  exhaustFlameLeft.visible = false;
  bodyTiltGroup.add(exhaustFlameLeft);

  // Leaning Superbike Rider (PewDiePie riding posture!)
  const bikeRiderGroup = new THREE.Group();
  const jacketMat = new THREE.MeshLambertMaterial({ color: 0x161920 });
  const pantsMat = new THREE.MeshLambertMaterial({ color: 0x1e222b });
  const helmetMat = new THREE.MeshPhongMaterial({ color: 0xf8fafc, shininess: 80 });

  const rTorso = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.34, 6, 12), jacketMat);
  rTorso.position.set(0, 1.06, -0.14);
  rTorso.rotation.x = 0.72;
  rTorso.castShadow = true;
  bikeRiderGroup.add(rTorso);

  const rHelmet = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 12), helmetMat);
  rHelmet.scale.set(0.95, 1.05, 1.12);
  rHelmet.position.set(0, 1.32, 0.15);
  bikeRiderGroup.add(rHelmet);

  [-0.16, 0.16].forEach((sx) => {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.34, 6, 8), jacketMat);
    arm.position.set(sx, 1.04, 0.2);
    arm.rotation.x = 1.05;
    arm.rotation.z = sx * -0.18;
    bikeRiderGroup.add(arm);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.27, 6, 8), pantsMat);
    thigh.position.set(sx * 0.95, 0.72, -0.14);
    thigh.rotation.x = 0.95;
    bikeRiderGroup.add(thigh);

    const calf = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.25, 6, 8), pantsMat);
    calf.position.set(sx * 0.95, 0.52, -0.22);
    calf.rotation.x = -0.65;
    bikeRiderGroup.add(calf);
  });

  bikeRiderGroup.visible = false;
  bodyTiltGroup.add(bikeRiderGroup);

  return {
    group,
    bodyTiltGroup,
    wheels,
    frontLeftPivot: frontSteer,
    frontRightPivot: frontSteer,
    headlightMeshes,
    headlightBeams: [beamMesh],
    brakeLights: [tailLight],
    exhaustFlameLeft,
    bikeRiderGroup,
  };
}

export function buildVehicleModel(
  spec: VehicleSpec,
  textures: ProceduralTextures,
  customPrimaryColor?: number
): BuiltVehicleRig {
  const primary = customPrimaryColor ?? spec.primaryColor;

  if (spec.kind === 'sportbike') {
    return buildSuperbikeModel(spec, textures, primary);
  }

  const group = new THREE.Group();
  group.add(createContactShadow(textures.contactShadow, spec.width * 1.28, spec.length * 1.14, 0.6));

  const bodyTiltGroup = new THREE.Group();
  group.add(bodyTiltGroup);

  // Clean Non-PBR Glossy Automotive Phong Paint (Zero washed-out envMap glare!)
  const paintMat = new THREE.MeshPhongMaterial({
    color: primary,
    specular: 0x4a4f59,
    shininess: 72,
  });
  const trimMat = new THREE.MeshLambertMaterial({ color: 0x15181f });
  const glassMat = new THREE.MeshPhongMaterial({
    color: 0x0d1726,
    specular: 0x7dd3fc,
    shininess: 92,
    transparent: true,
    opacity: 0.76,
  });

  const halfL = spec.length * 0.5;
  const isHyper = spec.kind === 'hypercar';
  const isSupra = spec.kind === 'supra';
  const isSuv = spec.kind === 'police' || spec.kind === 'suv';
  const isVan = spec.kind === 'van';

  // 1. Sculpted 3D Multi-Station Lofted Car Body (Curved nose, flared fenders, pinched waist, inward cabin tumblehome!)
  let stations: CarSectionStation[];
  if (isHyper) {
    stations = [
      { zNorm: -1.0, bottomY: 0.28, beltY: 0.64, roofY: 0.72, lowerHalfW: 0.84, fenderHalfW: 0.9, roofHalfW: 0.74 },
      { zNorm: -0.82, bottomY: 0.24, beltY: 0.72, roofY: 0.82, lowerHalfW: 0.92, fenderHalfW: 1.02, roofHalfW: 0.78 },
      { zNorm: -0.45, bottomY: 0.22, beltY: 0.74, roofY: 1.06, lowerHalfW: 0.9, fenderHalfW: 0.98, roofHalfW: 0.66 },
      { zNorm: -0.05, bottomY: 0.21, beltY: 0.7, roofY: 1.15, lowerHalfW: 0.86, fenderHalfW: 0.91, roofHalfW: 0.62 },
      { zNorm: 0.32, bottomY: 0.21, beltY: 0.68, roofY: 0.96, lowerHalfW: 0.9, fenderHalfW: 1.01, roofHalfW: 0.68 },
      { zNorm: 0.68, bottomY: 0.22, beltY: 0.58, roofY: 0.63, lowerHalfW: 0.92, fenderHalfW: 0.98, roofHalfW: 0.8 },
      { zNorm: 0.94, bottomY: 0.23, beltY: 0.44, roofY: 0.48, lowerHalfW: 0.84, fenderHalfW: 0.88, roofHalfW: 0.72 },
      { zNorm: 1.0, bottomY: 0.25, beltY: 0.36, roofY: 0.4, lowerHalfW: 0.7, fenderHalfW: 0.74, roofHalfW: 0.62 },
    ];
  } else if (isSupra) {
    // Curvy JDM Supra MK4 GT 3D Body (Wide rear haunches, sloped hood, rounded cabin — NO brick walls!)
    stations = [
      { zNorm: -1.0, bottomY: 0.3, beltY: 0.74, roofY: 0.84, lowerHalfW: 0.84, fenderHalfW: 0.9, roofHalfW: 0.76 },
      { zNorm: -0.78, bottomY: 0.26, beltY: 0.8, roofY: 0.9, lowerHalfW: 0.92, fenderHalfW: 1.02, roofHalfW: 0.78 },
      { zNorm: -0.42, bottomY: 0.25, beltY: 0.8, roofY: 1.18, lowerHalfW: 0.9, fenderHalfW: 0.97, roofHalfW: 0.68 },
      { zNorm: -0.06, bottomY: 0.25, beltY: 0.78, roofY: 1.25, lowerHalfW: 0.88, fenderHalfW: 0.93, roofHalfW: 0.67 },
      { zNorm: 0.26, bottomY: 0.25, beltY: 0.76, roofY: 0.84, lowerHalfW: 0.9, fenderHalfW: 0.98, roofHalfW: 0.78 },
      { zNorm: 0.65, bottomY: 0.25, beltY: 0.68, roofY: 0.74, lowerHalfW: 0.9, fenderHalfW: 0.99, roofHalfW: 0.8 },
      { zNorm: 0.92, bottomY: 0.26, beltY: 0.54, roofY: 0.6, lowerHalfW: 0.82, fenderHalfW: 0.88, roofHalfW: 0.74 },
      { zNorm: 1.0, bottomY: 0.28, beltY: 0.44, roofY: 0.48, lowerHalfW: 0.7, fenderHalfW: 0.75, roofHalfW: 0.64 },
    ];
  } else if (isVan) {
    // Sleek LAC Showroom Executive Van (Screenshot 9!)
    stations = [
      { zNorm: -1.0, bottomY: 0.34, beltY: 1.12, roofY: 1.98, lowerHalfW: 0.9, fenderHalfW: 0.95, roofHalfW: 0.82 },
      { zNorm: -0.65, bottomY: 0.32, beltY: 1.14, roofY: 2.04, lowerHalfW: 0.94, fenderHalfW: 1.0, roofHalfW: 0.85 },
      { zNorm: 0.28, bottomY: 0.32, beltY: 1.12, roofY: 2.02, lowerHalfW: 0.94, fenderHalfW: 1.0, roofHalfW: 0.85 },
      { zNorm: 0.68, bottomY: 0.32, beltY: 1.02, roofY: 1.22, lowerHalfW: 0.92, fenderHalfW: 0.98, roofHalfW: 0.84 },
      { zNorm: 0.95, bottomY: 0.33, beltY: 0.84, roofY: 0.96, lowerHalfW: 0.84, fenderHalfW: 0.9, roofHalfW: 0.78 },
      { zNorm: 1.0, bottomY: 0.35, beltY: 0.7, roofY: 0.8, lowerHalfW: 0.74, fenderHalfW: 0.8, roofHalfW: 0.7 },
    ];
  } else if (isSuv) {
    // Sculpted Ford Explorer LAPD Interceptor / G-Wagon SUV
    stations = [
      { zNorm: -1.0, bottomY: 0.36, beltY: 1.04, roofY: 1.62, lowerHalfW: 0.88, fenderHalfW: 0.94, roofHalfW: 0.78 },
      { zNorm: -0.72, bottomY: 0.34, beltY: 1.06, roofY: 1.7, lowerHalfW: 0.94, fenderHalfW: 1.02, roofHalfW: 0.81 },
      { zNorm: 0.16, bottomY: 0.34, beltY: 1.04, roofY: 1.7, lowerHalfW: 0.92, fenderHalfW: 0.98, roofHalfW: 0.8 },
      { zNorm: 0.44, bottomY: 0.34, beltY: 1.0, roofY: 1.08, lowerHalfW: 0.94, fenderHalfW: 1.01, roofHalfW: 0.84 },
      { zNorm: 0.86, bottomY: 0.34, beltY: 0.92, roofY: 0.98, lowerHalfW: 0.9, fenderHalfW: 0.96, roofHalfW: 0.82 },
      { zNorm: 1.0, bottomY: 0.36, beltY: 0.78, roofY: 0.86, lowerHalfW: 0.78, fenderHalfW: 0.84, roofHalfW: 0.74 },
    ];
  } else {
    // Sculpted Fastback American V8 Muscle Car
    stations = [
      { zNorm: -1.0, bottomY: 0.3, beltY: 0.82, roofY: 0.88, lowerHalfW: 0.88, fenderHalfW: 0.94, roofHalfW: 0.82 },
      { zNorm: -0.7, bottomY: 0.28, beltY: 0.86, roofY: 0.98, lowerHalfW: 0.94, fenderHalfW: 1.02, roofHalfW: 0.78 },
      { zNorm: -0.28, bottomY: 0.27, beltY: 0.84, roofY: 1.3, lowerHalfW: 0.9, fenderHalfW: 0.96, roofHalfW: 0.7 },
      { zNorm: 0.15, bottomY: 0.27, beltY: 0.82, roofY: 1.31, lowerHalfW: 0.9, fenderHalfW: 0.95, roofHalfW: 0.7 },
      { zNorm: 0.38, bottomY: 0.27, beltY: 0.82, roofY: 0.88, lowerHalfW: 0.92, fenderHalfW: 1.0, roofHalfW: 0.84 },
      { zNorm: 0.9, bottomY: 0.28, beltY: 0.76, roofY: 0.82, lowerHalfW: 0.9, fenderHalfW: 0.96, roofHalfW: 0.82 },
      { zNorm: 1.0, bottomY: 0.3, beltY: 0.64, roofY: 0.72, lowerHalfW: 0.82, fenderHalfW: 0.88, roofHalfW: 0.78 },
    ];
  }

  const bodyGeo = createSculptedCarShellGeometry(spec, stations);
  const bodyMesh = new THREE.Mesh(bodyGeo, paintMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  bodyTiltGroup.add(bodyMesh);

  // 2. Dark Front Grille Intake, Lower Splitter & Rear Diffuser
  const frontGrille = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width * 0.62, isSuv || isVan ? 0.34 : 0.18, 0.08),
    trimMat
  );
  frontGrille.position.set(0, isSuv || isVan ? 0.62 : 0.36, halfL - 0.02);
  bodyTiltGroup.add(frontGrille);

  const rearDiffuser = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width * 0.76, 0.16, 0.1),
    trimMat
  );
  rearDiffuser.position.set(0, 0.34, -halfL + 0.02);
  bodyTiltGroup.add(rearDiffuser);

  // 3. Tinted Wraparound Glass Windows + Visible Interior Seats & Steering Wheel!
  const cabTop = isVan ? 1.88 : isSuv ? 1.56 : isHyper ? 1.06 : 1.16;
  const cabBot = isVan ? 1.15 : isSuv ? 1.04 : 0.76;
  const cabMidY = (cabTop + cabBot) * 0.5;
  const cabH = cabTop - cabBot;

  // Sloped Windshield
  const ws = new THREE.Mesh(
    new THREE.PlaneGeometry(spec.width * 0.68, cabH * 1.25),
    glassMat
  );
  ws.position.set(0, cabMidY, halfL * (isVan ? 0.48 : isSuv ? 0.3 : 0.18));
  ws.rotation.x = isVan ? -0.58 : isSuv ? -0.68 : -0.92;
  bodyTiltGroup.add(ws);

  // Rear Window
  const rw = new THREE.Mesh(
    new THREE.PlaneGeometry(spec.width * 0.66, cabH * 1.15),
    glassMat
  );
  rw.position.set(0, cabMidY, -halfL * (isVan ? 0.92 : isSuv ? 0.8 : 0.52));
  rw.rotation.y = Math.PI;
  rw.rotation.x = isVan ? -0.25 : isSuv ? -0.45 : -0.98;
  bodyTiltGroup.add(rw);

  // Left & Right Tumblehome Side Windows
  [-1, 1].forEach((s) => {
    const sw = new THREE.Mesh(
      new THREE.PlaneGeometry(spec.length * (isVan || isSuv ? 0.52 : 0.36), cabH * 0.88),
      glassMat
    );
    sw.position.set(s * (spec.width * 0.39), cabMidY, isVan || isSuv ? -0.2 : -0.1);
    sw.rotation.y = s * (Math.PI * 0.5);
    sw.rotation.x = 0;
    sw.rotation.z = s * -0.24;
    bodyTiltGroup.add(sw);

    // Sculpted Aerodynamic Wing Mirrors
    const mirror = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 8), paintMat);
    mirror.scale.set(1.35, 0.7, 0.85);
    mirror.position.set(s * (spec.width * 0.49), cabBot + 0.06, halfL * 0.24);
    bodyTiltGroup.add(mirror);
  });

  // Interior Bucket Seats (visible subtly through clear tinted windows!)
  [-0.36, 0.36].forEach((sx) => {
    const seatBack = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.46, 0.1),
      trimMat
    );
    seatBack.position.set(sx, cabBot + 0.08, -0.14);
    seatBack.rotation.x = -0.18;
    bodyTiltGroup.add(seatBack);
  });

  // 4. Sculpted Curved Spoilers & Model Details (NO blocky planks!)
  if (isSupra) {
    // Iconic Curved Supra MK4 Arched Wing
    const wingCurveGeo = createLoftedSegmentGeometry(
      [
        { y: -0.82, rx: 0.028, rz: 0.12, ox: -0.18, oz: 0 },
        { y: -0.55, rx: 0.025, rz: 0.13, ox: 0.02, oz: 0 },
        { y: 0.0, rx: 0.024, rz: 0.14, ox: 0.05, oz: -0.02 },
        { y: 0.55, rx: 0.025, rz: 0.13, ox: 0.02, oz: 0 },
        { y: 0.82, rx: 0.028, rz: 0.12, ox: -0.18, oz: 0 },
      ],
      10
    );
    wingCurveGeo.rotateZ(Math.PI / 2);
    const hoopWing = new THREE.Mesh(wingCurveGeo, paintMat);
    hoopWing.position.set(0, 1.0, -halfL + 0.24);
    hoopWing.castShadow = true;
    bodyTiltGroup.add(hoopWing);
  } else if (isHyper) {
    // Curved Carbon GT Wing + Center Shark Fin
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.2, 0.58), trimMat);
    fin.position.set(0, 0.98, -halfL * 0.58);
    bodyTiltGroup.add(fin);

    const gtWing = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.88, 0.035, 0.26), trimMat);
    gtWing.position.set(0, 0.98, -halfL + 0.2);
    gtWing.rotation.x = 0.1;
    bodyTiltGroup.add(gtWing);
    [-0.28, 0.28].forEach((px) => {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.2), trimMat);
      pylon.position.set(px, 0.86, -halfL + 0.24);
      pylon.rotation.x = 0.25;
      bodyTiltGroup.add(pylon);
    });
  }

  // 5. LAPD Interceptor Livery, Push-Bar & Strobe Lightbar
  let sirenMeshRed: THREE.Mesh | undefined;
  let sirenMeshBlue: THREE.Mesh | undefined;
  let sirenLight: THREE.PointLight | undefined;

  if (spec.kind === 'police') {
    const doorMat = new THREE.MeshLambertMaterial({ map: textures.policeDoor });
    [-1, 1].forEach((side) => {
      const doorPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.72, 0.68), doorMat);
      doorPlane.position.set(side * (spec.width * 0.49), 0.76, 0.02);
      doorPlane.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      bodyTiltGroup.add(doorPlane);
    });

    const pushBar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.44, 0.14), trimMat);
    pushBar.position.set(0, 0.6, halfL + 0.06);
    bodyTiltGroup.add(pushBar);

    sirenMeshRed = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 0.09, 0.2),
      new THREE.MeshBasicMaterial({ color: 0xff1e2d })
    );
    sirenMeshRed.position.set(-0.31, 1.76, -0.05);
    bodyTiltGroup.add(sirenMeshRed);

    sirenMeshBlue = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 0.09, 0.2),
      new THREE.MeshBasicMaterial({ color: 0x1d7dfa })
    );
    sirenMeshBlue.position.set(0.31, 1.76, -0.05);
    bodyTiltGroup.add(sirenMeshBlue);

    sirenLight = new THREE.PointLight(0xff1e2d, 0, 22, 1.6);
    sirenLight.position.set(0, 2.15, 0);
    group.add(sirenLight);
  }

  // 6. Dual-Projector Headlights (Exact Screenshot 7 Supra dark housing + dual projectors!) & 4-Ring Taillights
  const headlightMeshes: THREE.Mesh[] = [];
  const hlY = isVan || isSuv ? 0.78 : isHyper ? 0.42 : 0.5;
  [-1, 1].forEach((side) => {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.13, 0.08), trimMat);
    housing.position.set(side * (spec.width * 0.31), hlY, halfL - 0.05);
    housing.rotation.y = side * -0.2;
    bodyTiltGroup.add(housing);

    const hlMat = new THREE.MeshBasicMaterial({ color: 0xfefce8 });
    [-0.08, 0.08].forEach((ox) => {
      const lens = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), hlMat);
      lens.scale.set(1, 0.85, 0.5);
      lens.position.set(side * (spec.width * 0.31) + ox, hlY, halfL - 0.01);
      bodyTiltGroup.add(lens);
      headlightMeshes.push(lens);
    });
  });

  const beamGeo = new THREE.PlaneGeometry(5.4, 15);
  beamGeo.rotateX(-Math.PI / 2);
  beamGeo.translate(0, 0.04, halfL + 7.8);
  const beamMesh = new THREE.Mesh(
    beamGeo,
    new THREE.MeshBasicMaterial({
      map: textures.headlightBeam,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.5,
    })
  );
  group.add(beamMesh);

  const brakeLights: THREE.Mesh[] = [];
  const tlY = isVan || isSuv ? 0.92 : 0.66;
  const rearPanel = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width * 0.78, 0.15, 0.06),
    trimMat
  );
  rearPanel.position.set(0, tlY, -halfL + 0.02);
  bodyTiltGroup.add(rearPanel);

  [-1, 1].forEach((side) => {
    const blMat = new THREE.MeshBasicMaterial({ color: 0xdc2626 });
    [-0.08, 0.08].forEach((ox) => {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 10), blMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(side * (spec.width * 0.28) + ox, tlY, -halfL - 0.01);
      bodyTiltGroup.add(ring);
      brakeLights.push(ring);
    });
  });

  // Chrome Exhaust Tips + Nitro Flames
  const chromeMat = new THREE.MeshPhongMaterial({ color: 0xe2e8f0, shininess: 85 });
  [-0.44, 0.44].forEach((ex) => {
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.16, 10), chromeMat);
    tip.rotation.x = Math.PI / 2;
    tip.position.set(ex, 0.32, -halfL - 0.03);
    bodyTiltGroup.add(tip);
  });

  const flameGeo = new THREE.ConeGeometry(0.11, 0.62, 8);
  flameGeo.rotateX(-Math.PI / 2);
  const flameMat = new THREE.MeshBasicMaterial({ color: 0x60a5fa, transparent: true, opacity: 0.9 });
  const exhaustFlameLeft = new THREE.Mesh(flameGeo, flameMat);
  exhaustFlameLeft.position.set(-0.44, 0.32, -halfL - 0.34);
  exhaustFlameLeft.visible = false;
  bodyTiltGroup.add(exhaustFlameLeft);

  const exhaustFlameRight = new THREE.Mesh(flameGeo, flameMat);
  exhaustFlameRight.position.set(0.44, 0.32, -halfL - 0.34);
  exhaustFlameRight.visible = false;
  bodyTiltGroup.add(exhaustFlameRight);

  // 7. 4 Deep-Dish 5-Spoke Alloy Wheels Recessed Inside Dark Wheel Wells!
  const wheels: THREE.Object3D[] = [];
  const wheelR = isVan || isSuv ? 0.42 : 0.37;
  const wheelW = isHyper ? 0.3 : 0.26;
  const spokeStyle = spec.kind === 'police' ? 'police' : 'sport';
  const wellMat = new THREE.MeshBasicMaterial({ color: 0x090b0f });

  const makeWheel = (wx: number, wz: number) => {
    // Recessed dark wheel-well liner attached to bodyTiltGroup
    const well = new THREE.Mesh(
      new THREE.CylinderGeometry(wheelR * 1.12, wheelR * 1.12, wheelW * 1.15, 14, 1, false, 0, Math.PI),
      wellMat
    );
    well.rotation.z = Math.PI / 2;
    well.rotation.x = Math.PI / 2;
    well.position.set(wx * 0.94, wheelR + 0.02, wz);
    bodyTiltGroup.add(well);

    const steerPivot = new THREE.Group();
    steerPivot.position.set(wx, wheelR, wz);
    const spinGroup = buildAlloyWheel(wheelR, wheelW, spokeStyle);
    steerPivot.add(spinGroup);
    group.add(steerPivot);
    wheels.push(spinGroup);
    return steerPivot;
  };

  const wheelX = spec.width * 0.455;
  const frontZ = spec.length * 0.315;
  const rearZ = -spec.length * 0.315;

  const frontLeftPivot = makeWheel(-wheelX, frontZ);
  const frontRightPivot = makeWheel(wheelX, frontZ);
  makeWheel(-wheelX, rearZ);
  makeWheel(wheelX, rearZ);

  return {
    group,
    bodyTiltGroup,
    wheels,
    frontLeftPivot,
    frontRightPivot,
    headlightMeshes,
    headlightBeams: [beamMesh],
    brakeLights,
    sirenMeshRed,
    sirenMeshBlue,
    sirenLight,
    exhaustFlameLeft,
    exhaustFlameRight,
  };
}

// ============================================================================
// SANDBOX MAP BUILDER PROPS & WORLD PICKUPS (FAST LAMBERT NON-PBR MATERIALS)
// ============================================================================
export const EDITOR_PROP_SPECS: Record<
  EditorPropKind,
  {
    label: string;
    width: number;
    length: number;
    height: number;
    isRamp: boolean;
    isWalkableSurface: boolean;
    isDestructible: boolean;
  }
> = {
  stunt_road: {
    label: 'Stunt Road Deck',
    width: 12,
    length: 14,
    height: 0.9,
    isRamp: false,
    isWalkableSurface: true,
    isDestructible: false,
  },
  stunt_ramp: {
    label: 'Stunt Launch Ramp',
    width: 11,
    length: 14,
    height: 4.2,
    isRamp: true,
    isWalkableSurface: false,
    isDestructible: false,
  },
  container: {
    label: 'Cargo Container',
    width: 2.8,
    length: 7.2,
    height: 2.9,
    isRamp: false,
    isWalkableSurface: true,
    isDestructible: false,
  },
  police_barrier: {
    label: 'LAPD Crime Tape',
    width: 5.4,
    length: 0.8,
    height: 1.25,
    isRamp: false,
    isWalkableSurface: false,
    isDestructible: true,
  },
  barrel: {
    label: 'Explosive Drum',
    width: 1.0,
    length: 1.0,
    height: 1.35,
    isRamp: false,
    isWalkableSurface: false,
    isDestructible: true,
  },
  jersey_barrier: {
    label: 'Concrete Divider',
    width: 4.6,
    length: 0.95,
    height: 1.1,
    isRamp: false,
    isWalkableSurface: false,
    isDestructible: false,
  },
};

export function buildEditorPropMesh(
  kind: EditorPropKind,
  textures: ProceduralTextures,
  isPreview = false,
  colorVariant = 0
): THREE.Group {
  const g = new THREE.Group();
  const previewMat = isPreview
    ? new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.68,
      })
    : null;

  if (kind === 'stunt_road') {
    const roadMat = previewMat ?? new THREE.MeshLambertMaterial({ map: textures.stuntRoad });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.82, 14), roadMat);
    deck.position.y = 0.41;
    g.add(deck);

    const redMat = new THREE.MeshLambertMaterial({ color: 0xb91c1c });
    const whiteMat = new THREE.MeshLambertMaterial({ color: 0xf1f5f9 });
    const segCount = 7;
    const segLen = 14 / segCount;
    for (let i = 0; i < segCount; i++) {
      const mat = i % 2 === 0 ? redMat : whiteMat;
      const zPos = -7 + segLen * 0.5 + i * segLen;
      [-5.4, 5.4].forEach((xSide) => {
        const curb = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.92, segLen - 0.02), mat);
        curb.position.set(xSide, 0.46, zPos);
        g.add(curb);
      });
    }
  } else if (kind === 'stunt_ramp') {
    const spec = EDITOR_PROP_SPECS.stunt_ramp;
    const wedgeShape = new THREE.Shape();
    wedgeShape.moveTo(-spec.length * 0.5, 0);
    wedgeShape.lineTo(spec.length * 0.5, 0);
    wedgeShape.lineTo(spec.length * 0.5, spec.height);
    wedgeShape.closePath();

    const wedgeGeo = new THREE.ExtrudeGeometry(wedgeShape, {
      depth: spec.width,
      bevelEnabled: false,
    });
    wedgeGeo.translate(0, 0, -spec.width * 0.5);
    wedgeGeo.rotateY(-Math.PI / 2);

    const mat = previewMat ?? new THREE.MeshLambertMaterial({ map: textures.stuntRoad });
    const sideMat = previewMat ?? new THREE.MeshLambertMaterial({ color: 0xb91c1c });
    g.add(new THREE.Mesh(wedgeGeo, [mat, sideMat]));
  } else if (kind === 'container') {
    const colors = [0x991b1b, 0x1e40af, 0x166534, 0xc2410c];
    const mat =
      previewMat ??
      new THREE.MeshLambertMaterial({
        color: colors[Math.abs(colorVariant) % colors.length],
        map: textures.containerRibs,
      });
    const box = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.9, 7.2), mat);
    box.position.y = 1.45;
    g.add(box);
  } else if (kind === 'police_barrier') {
    const postMat = previewMat ?? new THREE.MeshLambertMaterial({ color: 0x334155 });
    [-2.5, 2.5].forEach((px) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.25, 8), postMat);
      post.position.set(px, 0.625, 0);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.08, 10), postMat);
      base.position.set(px, 0.04, 0);
      g.add(post, base);
    });
    const tapeMat =
      previewMat ??
      new THREE.MeshBasicMaterial({ map: textures.policeTape, side: THREE.DoubleSide });
    const tape = new THREE.Mesh(new THREE.PlaneGeometry(5.0, 0.22), tapeMat);
    tape.position.set(0, 0.98, 0);
    g.add(tape);
  } else if (kind === 'barrel') {
    const mat = previewMat ?? new THREE.MeshLambertMaterial({ color: 0xb91c1c });
    const stripeMat = previewMat ?? new THREE.MeshLambertMaterial({ color: 0xfacc15 });
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 1.32, 12), mat);
    cyl.position.y = 0.66;
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.475, 0.475, 0.22, 12), stripeMat);
    ring.position.y = 0.68;
    g.add(cyl, ring);
  } else {
    const mat = previewMat ?? new THREE.MeshLambertMaterial({ color: 0x9ca3af });
    const base = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.36, 0.92), mat);
    base.position.y = 0.18;
    const top = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.74, 0.46), mat);
    top.position.y = 0.72;
    g.add(base, top);
  }

  return g;
}

export function buildDestructibleProp(
  kind: 'crate' | 'barrel' | 'hydrant' | 'police_tape',
  textures: ProceduralTextures
): THREE.Group {
  if (kind === 'police_tape') return buildEditorPropMesh('police_barrier', textures, false);
  if (kind === 'barrel') return buildEditorPropMesh('barrel', textures, false);

  const g = new THREE.Group();
  if (kind === 'crate') {
    const wood = new THREE.MeshLambertMaterial({ color: 0x855e3b });
    const frame = new THREE.MeshLambertMaterial({ color: 0x5c3d24 });
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 1.2), wood);
    box.position.y = 0.6;
    const strap = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.14, 1.24), frame);
    strap.position.y = 0.6;
    g.add(box, strap);
  } else {
    const hydMat = new THREE.MeshLambertMaterial({ color: 0xeab308 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.78, 10), hydMat);
    body.position.y = 0.39;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), hydMat);
    dome.position.y = 0.78;
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.46, 8), hydMat);
    nozzle.rotation.z = Math.PI / 2;
    nozzle.position.y = 0.56;
    g.add(body, dome, nozzle);
  }
  return g;
}

export function buildPickupMesh(kind: 'cash' | 'health' | 'ammo' | 'armor'): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'cash') {
    const bundle = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.28, 0.42),
      new THREE.MeshLambertMaterial({ color: 0x16a34a })
    );
    bundle.position.y = 0.55;
    const strap = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.3, 0.44),
      new THREE.MeshLambertMaterial({ color: 0xfef08a })
    );
    strap.position.y = 0.55;
    g.add(bundle, strap);
  } else if (kind === 'health') {
    const caseMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.48, 0.24),
      new THREE.MeshLambertMaterial({ color: 0xf8fafc })
    );
    caseMesh.position.y = 0.58;
    const crossMat = new THREE.MeshBasicMaterial({ color: 0xdc2626 });
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.3, 0.26), crossMat);
    c1.position.y = 0.58;
    const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.26), crossMat);
    c2.position.y = 0.58;
    g.add(caseMesh, c1, c2);
  } else if (kind === 'armor') {
    const vest = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.28, 0.56, 12),
      new THREE.MeshLambertMaterial({ color: 0x2563eb })
    );
    vest.scale.set(1.15, 1, 0.65);
    vest.position.y = 0.62;
    g.add(vest);
  } else {
    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.42, 0.36),
      new THREE.MeshLambertMaterial({ color: 0x3f4d36 })
    );
    crate.position.y = 0.55;
    const band = new THREE.Mesh(
      new THREE.BoxGeometry(0.67, 0.08, 0.38),
      new THREE.MeshBasicMaterial({ color: 0xeab308 })
    );
    band.position.y = 0.58;
    g.add(crate, band);
  }
  return g;
}
