import * as THREE from 'three';
import { ProceduralTextures } from './textures';
import { EditorPropKind, NpcRole, VehicleKind, VehicleSpec, WeaponId } from './types';

export const VEHICLE_SPECS: Record<VehicleKind, VehicleSpec> = {
  hypercar: {
    kind: 'hypercar',
    label: 'Agera RS Hypercar',
    category: 'car',
    maxSpeed: 54,
    accel: 40,
    reverseSpeed: 16,
    turnSpeed: 2.65,
    driftGrip: 3.2,
    normalGrip: 10.2,
    width: 2.15,
    length: 4.65,
    height: 1.18,
    mass: 1.05,
    primaryColor: 0xd91e2a,
    secondaryColor: 0x111827,
  },
  supra: {
    kind: 'supra',
    label: 'Supra MK4 GT',
    category: 'car',
    maxSpeed: 46,
    accel: 34,
    reverseSpeed: 15,
    turnSpeed: 2.75,
    driftGrip: 2.65,
    normalGrip: 9.2,
    width: 2.05,
    length: 4.52,
    height: 1.28,
    mass: 1.12,
    primaryColor: 0xc8232c,
    secondaryColor: 0x18181b,
  },
  sportbike: {
    kind: 'sportbike',
    label: '1000RR Superbike',
    category: 'bike',
    maxSpeed: 52,
    accel: 44,
    reverseSpeed: 9,
    turnSpeed: 3.15,
    driftGrip: 3.8,
    normalGrip: 11.0,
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
    maxSpeed: 45,
    accel: 33,
    reverseSpeed: 15,
    turnSpeed: 2.5,
    driftGrip: 3.1,
    normalGrip: 9.4,
    width: 2.22,
    length: 4.88,
    height: 1.76,
    mass: 1.65,
    primaryColor: 0x0b0f17,
    secondaryColor: 0xf8fafc,
  },
  muscle: {
    kind: 'muscle',
    label: 'Dominator V8',
    category: 'car',
    maxSpeed: 43,
    accel: 32,
    reverseSpeed: 14,
    turnSpeed: 2.45,
    driftGrip: 2.4,
    normalGrip: 8.5,
    width: 2.16,
    length: 4.78,
    height: 1.36,
    mass: 1.38,
    primaryColor: 0x27272a,
    secondaryColor: 0xd97706,
  },
  suv: {
    kind: 'suv',
    label: 'G-Wagon 4x4',
    category: 'car',
    maxSpeed: 38,
    accel: 27,
    reverseSpeed: 13,
    turnSpeed: 2.2,
    driftGrip: 3.5,
    normalGrip: 9.0,
    width: 2.26,
    length: 4.82,
    height: 1.92,
    mass: 1.85,
    primaryColor: 0x1e293b,
    secondaryColor: 0x94a3b8,
  },
};

export function createContactShadow(
  shadowTex: THREE.Texture,
  width: number,
  length: number,
  opacity = 0.62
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

export interface HumanCharacterRig {
  group: THREE.Group;
  pelvis: THREE.Object3D;
  torso: THREE.Object3D;
  head: THREE.Object3D;
  leftArm: THREE.Object3D;
  leftForearm: THREE.Object3D;
  rightArm: THREE.Object3D;
  rightForearm: THREE.Object3D;
  leftLeg: THREE.Object3D;
  leftShin: THREE.Object3D;
  rightLeg: THREE.Object3D;
  rightShin: THREE.Object3D;
  torsoMesh: THREE.Mesh;
  muzzlePoint: THREE.Object3D;
  weaponMeshes: Record<WeaponId, THREE.Group>;
}

const SKIN_TONES = [0xe8be9e, 0xd4a373, 0x8d5524, 0xc68642, 0xf1c27d, 0x6b4226];
const CIV_TOPS = [0x334155, 0x7f1d1d, 0x1e3a8a, 0x3f6212, 0x52525b, 0xd97706, 0xe2e8f0];
const GANG_TOPS = [0x991b1b, 0x18181b, 0x3730a3, 0x065f46];

function buildWeaponMeshes(): {
  meshes: Record<WeaponId, THREE.Group>;
  muzzlePoint: THREE.Object3D;
} {
  const gunSteel = new THREE.MeshStandardMaterial({
    color: 0x1e232a,
    roughness: 0.32,
    metalness: 0.85,
  });
  const darkPolymer = new THREE.MeshStandardMaterial({
    color: 0x111317,
    roughness: 0.65,
    metalness: 0.2,
  });
  const woodStock = new THREE.MeshStandardMaterial({
    color: 0x6b3e26,
    roughness: 0.6,
    metalness: 0.1,
  });
  const oliveTube = new THREE.MeshStandardMaterial({
    color: 0x3f4d36,
    roughness: 0.5,
    metalness: 0.45,
  });
  const lensMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    roughness: 0.1,
    metalness: 0.9,
  });

  // 1. Fists (empty hand)
  const fists = new THREE.Group();

  // 2. Combat 9mm Pistol (Glock style)
  const pistol = new THREE.Group();
  const pSlide = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.065, 0.24), gunSteel);
  pSlide.position.set(0, 0.04, 0.11);
  const pGrip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 0.07), darkPolymer);
  pGrip.position.set(0, -0.02, 0.03);
  pGrip.rotation.x = 0.22;
  const pBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.06, 8), gunSteel);
  pBarrel.rotation.x = Math.PI / 2;
  pBarrel.position.set(0, 0.045, 0.24);
  pistol.add(pSlide, pGrip, pBarrel);

  // 3. M4 Tactical Carbine
  const rifle = new THREE.Group();
  const rBody = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.09, 0.42), darkPolymer);
  rBody.position.set(0, 0.04, 0.16);
  const rHandguard = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.28, 10), gunSteel);
  rHandguard.rotation.x = Math.PI / 2;
  rHandguard.position.set(0, 0.05, 0.46);
  const rBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.24, 8), gunSteel);
  rBarrel.rotation.x = Math.PI / 2;
  rBarrel.position.set(0, 0.05, 0.66);
  const rMag = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.18, 0.075), gunSteel);
  rMag.position.set(0, -0.07, 0.24);
  rMag.rotation.x = -0.18;
  const rStock = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.11, 0.22), darkPolymer);
  rStock.position.set(0, 0.025, -0.12);
  const rOptic = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.1, 10), gunSteel);
  rOptic.rotation.x = Math.PI / 2;
  rOptic.position.set(0, 0.105, 0.18);
  rifle.add(rBody, rHandguard, rBarrel, rMag, rStock, rOptic);

  // 4. AWM Sniper Rifle (Long barrel + telescopic scope matching Image 3!)
  const sniper = new THREE.Group();
  const sChassis = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.085, 0.54), oliveTube);
  sChassis.position.set(0, 0.035, 0.18);
  const sBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.019, 0.58, 10), gunSteel);
  sBarrel.rotation.x = Math.PI / 2;
  sBarrel.position.set(0, 0.055, 0.68);
  const sBrake = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.032, 0.07), gunSteel);
  sBrake.position.set(0, 0.055, 0.98);
  const sStock = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.12, 0.28), oliveTube);
  sStock.position.set(0, 0.015, -0.18);
  // Telescopic Scope
  const sScopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.32, 12), gunSteel);
  sScopeTube.rotation.x = Math.PI / 2;
  sScopeTube.position.set(0, 0.12, 0.22);
  const sScopeFront = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.024, 0.08, 12), gunSteel);
  sScopeFront.rotation.x = Math.PI / 2;
  sScopeFront.position.set(0, 0.12, 0.39);
  const sLens = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.01, 12), lensMat);
  sLens.rotation.x = Math.PI / 2;
  sLens.position.set(0, 0.12, 0.43);
  sniper.add(sChassis, sBarrel, sBrake, sStock, sScopeTube, sScopeFront, sLens);

  // 5. Pump Shotgun
  const shotgun = new THREE.Group();
  const shReceiver = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.085, 0.34), gunSteel);
  shReceiver.position.set(0, 0.035, 0.14);
  const shBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.5, 10), gunSteel);
  shBarrel.rotation.x = Math.PI / 2;
  shBarrel.position.set(0, 0.058, 0.52);
  const shTube = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.44, 10), gunSteel);
  shTube.rotation.x = Math.PI / 2;
  shTube.position.set(0, 0.026, 0.49);
  const shPump = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.2, 10), woodStock);
  shPump.rotation.x = Math.PI / 2;
  shPump.position.set(0, 0.025, 0.46);
  const shStock = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.11, 0.28), woodStock);
  shStock.position.set(0, 0.0, -0.14);
  shStock.rotation.x = 0.14;
  shotgun.add(shReceiver, shBarrel, shTube, shPump, shStock);

  // 6. RPG-7 Launcher
  const rpg = new THREE.Group();
  const rpgTube = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.92, 12), oliveTube);
  rpgTube.rotation.x = Math.PI / 2;
  rpgTube.position.set(0, 0.06, 0.22);
  const rpgHeat = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.34, 12), woodStock);
  rpgHeat.rotation.x = Math.PI / 2;
  rpgHeat.position.set(0, 0.06, 0.05);
  const rpgWarhead = new THREE.Mesh(new THREE.ConeGeometry(0.078, 0.28, 12), oliveTube);
  rpgWarhead.rotation.x = Math.PI / 2;
  rpgWarhead.position.set(0, 0.06, 0.78);
  const rpgBell = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.042, 0.16, 12), gunSteel);
  rpgBell.rotation.x = Math.PI / 2;
  rpgBell.position.set(0, 0.06, -0.28);
  rpg.add(rpgTube, rpgHeat, rpgWarhead, rpgBell);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0.05, 0.72);

  const meshes: Record<WeaponId, THREE.Group> = {
    fists,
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

export function buildHumanCharacter(
  variant: 'player' | NpcRole,
  shadowTex: THREE.Texture,
  seed = 0
): HumanCharacterRig {
  const group = new THREE.Group();
  group.add(createContactShadow(shadowTex, 1.05, 1.05, 0.55));

  const skinColor =
    variant === 'player'
      ? 0xdcb493
      : SKIN_TONES[Math.abs(seed) % SKIN_TONES.length];

  const topColor =
    variant === 'player'
      ? 0x18191d // Matte black LAC hoodie (Images 3 & 4!)
      : variant === 'officer'
      ? 0x0f172a // LAPD dark navy uniform (Images 2 & 6!)
      : variant === 'swat'
      ? 0x111827
      : variant === 'gang'
      ? GANG_TOPS[Math.abs(seed) % GANG_TOPS.length]
      : CIV_TOPS[Math.abs(seed) % CIV_TOPS.length];

  const pantsColor =
    variant === 'player'
      ? 0x3b4048 // Charcoal-grey jeans (Images 3 & 4!)
      : variant === 'officer' || variant === 'swat'
      ? 0x0b1120
      : Math.abs(seed) % 2 === 0
      ? 0x1e293b
      : 0x3f3f46;

  const bootColor = variant === 'player' ? 0x2b1d16 : 0x111317;

  const skinMat = new THREE.MeshStandardMaterial({
    color: skinColor,
    roughness: 0.62,
    metalness: 0.02,
  });
  const topMat = new THREE.MeshStandardMaterial({
    color: topColor,
    roughness: 0.78,
    metalness: 0.06,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: pantsColor,
    roughness: 0.82,
    metalness: 0.04,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: bootColor,
    roughness: 0.55,
    metalness: 0.12,
  });
  const gloveMat = new THREE.MeshStandardMaterial({
    color: 0x16181d,
    roughness: 0.65,
    metalness: 0.1,
  });

  // Pelvis root (y = 0.90)
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.9, 0);
  group.add(pelvis);

  const pelvisMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.185, 0.175, 0.18, 14),
    pantsMat
  );
  pelvisMesh.scale.set(1.12, 1, 0.78);
  pelvisMesh.castShadow = true;
  pelvis.add(pelvisMesh);

  // Articulated Smooth Legs (Hip -> Thigh -> Knee -> Shin -> Boot)
  const makeLeg = (xOff: number) => {
    const hip = new THREE.Group();
    hip.position.set(xOff, -0.02, 0);

    const thigh = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.088, 0.28, 6, 12),
      pantsMat
    );
    thigh.position.y = -0.2;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.4, 0);

    const shin = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.074, 0.28, 6, 12),
      pantsMat
    );
    shin.position.y = -0.19;
    shin.castShadow = true;
    knee.add(shin);

    // Sculpted Boot with ankle + rounded toe cap
    const bootAnkle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.076, 0.082, 0.11, 12),
      bootMat
    );
    bootAnkle.position.set(0, -0.39, 0);
    knee.add(bootAnkle);

    const bootFoot = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.075, 0.13, 6, 12),
      bootMat
    );
    bootFoot.rotation.x = Math.PI / 2;
    bootFoot.scale.set(1.0, 1.0, 0.72);
    bootFoot.position.set(0, -0.43, 0.045);
    bootFoot.castShadow = true;
    knee.add(bootFoot);

    hip.add(knee);
    pelvis.add(hip);
    return { hip, knee };
  };

  const leftLegRig = makeLeg(-0.115);
  const rightLegRig = makeLeg(0.115);

  // Torso (child of pelvis, pivoted at waist y = 0.06)
  const torso = new THREE.Group();
  torso.position.set(0, 0.06, 0);
  pelvis.add(torso);

  // Athletic tapered human torso (smooth rounded chest & shoulders, NOT a box!)
  const torsoGeo = new THREE.CylinderGeometry(0.225, 0.18, 0.52, 16);
  torsoGeo.scale(1.12, 1, 0.74);
  const torsoMesh = new THREE.Mesh(torsoGeo, topMat);
  torsoMesh.position.set(0, 0.27, 0);
  torsoMesh.castShadow = true;
  torso.add(torsoMesh);

  // Rounded chest/shoulder cap
  const shoulderCap = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.135, 0.26, 8, 14),
    topMat
  );
  shoulderCap.rotation.z = Math.PI / 2;
  shoulderCap.scale.set(0.85, 1, 0.95);
  shoulderCap.position.set(0, 0.45, 0);
  shoulderCap.castShadow = true;
  torso.add(shoulderCap);

  // Player white undershirt hem peeking beneath black hoodie (exact detail from Image 4!)
  if (variant === 'player') {
    const hemMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.75 });
    const hem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.183, 0.182, 0.04, 16),
      hemMat
    );
    hem.scale.set(1.13, 1, 0.75);
    hem.position.set(0, 0.015, 0);
    torso.add(hem);
  }

  // LAPD Officer Duty Belt, Holster & Silver Chest Badge (Images 2 & 6!)
  if (variant === 'officer' || variant === 'swat') {
    const beltMat = new THREE.MeshStandardMaterial({ color: 0x090a0d, roughness: 0.4, metalness: 0.35 });
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.188, 0.188, 0.065, 16), beltMat);
    belt.scale.set(1.14, 1, 0.78);
    belt.position.set(0, 0.02, 0);
    torso.add(belt);

    const buckleMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.25, metalness: 0.85 });
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.02), buckleMat);
    buckle.position.set(0, 0.02, 0.15);
    torso.add(buckle);

    const badgeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.9 });
    const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.012, 10), badgeMat);
    badge.rotation.x = Math.PI / 2;
    badge.position.set(-0.085, 0.38, 0.158);
    torso.add(badge);

    if (variant === 'swat') {
      const vestMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65, metalness: 0.2 });
      const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.2, 0.36, 14), vestMat);
      vest.scale.set(1.14, 1, 0.8);
      vest.position.set(0, 0.28, 0);
      torso.add(vest);
    }
  }

  // Head & Neck (child of torso, pivoted at y = 0.54)
  const head = new THREE.Group();
  head.position.set(0, 0.54, 0);
  torso.add(head);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.1, 12), skinMat);
  neck.position.y = 0.04;
  head.add(neck);

  // Smooth oval human head
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.135, 18, 16), skinMat);
  skull.scale.set(0.92, 1.08, 0.98);
  skull.position.set(0, 0.175, 0.01);
  skull.castShadow = true;
  head.add(skull);

  // Subtle facial features (eyes & nose bridge so front/side camera looks realistic)
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x111827 });
  [-0.042, 0.042].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), eyeMat);
    eye.position.set(ex, 0.19, 0.13);
    head.add(eye);
  });

  if (variant === 'player') {
    // Iconic LAC grey sculpted hood / beanie wrapping over the head (exact match to Images 3 & 4!)
    const hoodMat = new THREE.MeshStandardMaterial({
      color: 0xb8bcc2,
      roughness: 0.82,
      metalness: 0.02,
    });
    const hoodDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.148, 18, 16, 0, Math.PI * 2, 0, Math.PI * 0.72),
      hoodMat
    );
    hoodDome.scale.set(0.96, 1.1, 1.05);
    hoodDome.rotation.x = -0.26;
    hoodDome.position.set(0, 0.182, -0.012);
    hoodDome.castShadow = true;
    head.add(hoodDome);

    // Dark hoodie cowl around neck
    const cowl = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.036, 10, 18), topMat);
    cowl.rotation.x = Math.PI / 2 + 0.15;
    cowl.position.set(0, 0.04, -0.01);
    head.add(cowl);
  } else if (variant === 'officer') {
    // LAPD Officer Haircut or Peaked Cap + Mustache (Images 2 & 6!)
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.8 });
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.139, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
      hairMat
    );
    hair.rotation.x = -0.15;
    hair.position.set(0, 0.188, -0.005);
    head.add(hair);

    if (seed % 2 === 0) {
      const capMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55 });
      const capCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.132, 0.075, 14), capMat);
      capCrown.position.set(0, 0.285, 0);
      const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.018, 12, 1, false, -0.9, 1.8), gloveMat);
      visor.position.set(0, 0.252, 0.055);
      visor.rotation.x = 0.18;
      head.add(capCrown, visor);
    }
  } else if (variant === 'swat') {
    const helmetMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.45, metalness: 0.35 });
    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.152, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
      helmetMat
    );
    helmet.position.set(0, 0.19, 0);
    head.add(helmet);
  } else {
    const hairColors = [0x18181b, 0x451a03, 0x78350f, 0x27272a, 0xd4d4d8];
    const hairMat = new THREE.MeshStandardMaterial({
      color: hairColors[Math.abs(seed) % hairColors.length],
      roughness: 0.78,
    });
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.141, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
      hairMat
    );
    hair.rotation.x = -0.2;
    hair.position.set(0, 0.185, -0.008);
    head.add(hair);
  }

  // Articulated Arms (Shoulder -> Upper Arm -> Elbow -> Forearm -> Hand)
  const handMat = variant === 'player' || variant === 'swat' ? gloveMat : skinMat;
  const sleeveMat = variant === 'officer' && seed % 3 === 0 ? skinMat : topMat;

  const makeArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.265, 0.45, 0);

    const upperArm = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.064, 0.22, 6, 12),
      topMat
    );
    upperArm.position.y = -0.15;
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.3, 0);

    const forearm = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.054, 0.21, 6, 12),
      sleeveMat
    );
    forearm.position.y = -0.14;
    forearm.castShadow = true;
    elbow.add(forearm);

    // Wrist cuff & sculpted gloved hand
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 10), handMat);
    hand.scale.set(0.85, 1.15, 0.95);
    hand.position.set(0, -0.28, 0.01);
    elbow.add(hand);

    shoulder.add(elbow);
    torso.add(shoulder);
    return { shoulder, elbow };
  };

  const leftArmRig = makeArm(-1);
  const rightArmRig = makeArm(1);

  // Attach weapon mount on right hand
  const weaponMount = new THREE.Group();
  weaponMount.position.set(0, -0.28, 0.02);
  weaponMount.rotation.x = Math.PI / 2;
  rightArmRig.elbow.add(weaponMount);

  const { meshes: weaponMeshes, muzzlePoint } = buildWeaponMeshes();
  Object.values(weaponMeshes).forEach((m) => weaponMount.add(m));
  weaponMount.add(muzzlePoint);

  // Configure default weapon visibility by role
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
    torso,
    head,
    leftArm: leftArmRig.shoulder,
    leftForearm: leftArmRig.elbow,
    rightArm: rightArmRig.shoulder,
    rightForearm: rightArmRig.elbow,
    leftLeg: leftLegRig.hip,
    leftShin: leftLegRig.knee,
    rightLeg: rightLegRig.hip,
    rightShin: rightLegRig.knee,
    torsoMesh,
    muzzlePoint,
    weaponMeshes,
  };
}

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

function buildAlloyWheel(
  radius: number,
  width: number,
  spokeStyle: 'sport' | 'police' | 'bike'
): THREE.Group {
  const spinGroup = new THREE.Group();

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x121417,
    roughness: 0.85,
    metalness: 0.08,
  });
  const alloyMat = new THREE.MeshStandardMaterial({
    color: spokeStyle === 'police' ? 0x1f2937 : 0xd4d8de,
    roughness: 0.22,
    metalness: 0.88,
  });
  const rotorMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.35,
    metalness: 0.8,
  });
  const caliperMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.3,
    metalness: 0.4,
  });

  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 24);
  tireGeo.rotateZ(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  spinGroup.add(tire);

  // Outer alloy lip + 5 spokes (exact look of Image 3 & Image 7 rims!)
  const rimR = radius * 0.72;
  const hubGeo = new THREE.CylinderGeometry(rimR * 0.28, rimR * 0.28, width + 0.025, 14);
  hubGeo.rotateZ(Math.PI / 2);
  spinGroup.add(new THREE.Mesh(hubGeo, alloyMat));

  const rotorGeo = new THREE.CylinderGeometry(rimR * 0.78, rimR * 0.78, width * 0.4, 16);
  rotorGeo.rotateZ(Math.PI / 2);
  spinGroup.add(new THREE.Mesh(rotorGeo, rotorMat));

  if (spokeStyle === 'sport') {
    const cal = new THREE.Mesh(new THREE.BoxGeometry(width * 0.55, rimR * 0.42, rimR * 0.28), caliperMat);
    cal.position.set(0, rimR * 0.42, -rimR * 0.35);
    spinGroup.add(cal);
  }

  const numSpokes = spokeStyle === 'police' ? 6 : 5;
  for (let s = 0; s < numSpokes; s++) {
    const ang = (s / numSpokes) * Math.PI * 2;
    const spoke = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.02, rimR * 1.82, spokeStyle === 'bike' ? 0.032 : 0.058),
      alloyMat
    );
    spoke.rotation.x = ang;
    spinGroup.add(spoke);
  }

  return spinGroup;
}

function buildSuperbikeModel(
  spec: VehicleSpec,
  textures: ProceduralTextures,
  primary: number
): BuiltVehicleRig {
  const group = new THREE.Group();
  group.add(createContactShadow(textures.contactShadow, 1.05, 2.45, 0.58));

  const bodyTiltGroup = new THREE.Group();
  group.add(bodyTiltGroup);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: primary,
    roughness: 0.14,
    metalness: 0.72,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x1e232a,
    roughness: 0.38,
    metalness: 0.78,
  });
  const goldForkMat = new THREE.MeshStandardMaterial({
    color: 0xd4a017,
    roughness: 0.22,
    metalness: 0.88,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    roughness: 0.06,
    metalness: 0.85,
    clearcoat: 1.0,
  });

  // Front & Rear Sportbike Wheels (radius 0.33)
  const wheels: THREE.Object3D[] = [];
  const frontSteer = new THREE.Group();
  frontSteer.position.set(0, 0.33, 0.76);
  const fWheel = buildAlloyWheel(0.33, 0.14, 'bike');
  frontSteer.add(fWheel);
  wheels.push(fWheel);

  // Gold Inverted Front Forks + Handlebars attached to frontSteer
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

  // Swingarm + Engine Block
  const swingarm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.62), darkMetal);
  swingarm.position.set(0, 0.38, -0.45);
  swingarm.rotation.x = 0.12;
  bodyTiltGroup.add(swingarm);

  const engine = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.18, 0.32, 12), darkMetal);
  engine.rotation.z = Math.PI / 2;
  engine.position.set(0, 0.48, 0.04);
  bodyTiltGroup.add(engine);

  // Chrome Exhaust Pipe
  const exhaust = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.032, 0.58, 12),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.2, metalness: 0.9 })
  );
  exhaust.rotation.x = Math.PI / 2 - 0.35;
  exhaust.position.set(0.16, 0.44, -0.48);
  bodyTiltGroup.add(exhaust);

  // Sculpted Aerodynamic Red Front Fairing, Fuel Tank & Upswept Tail (Image 8!)
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.52, 14), paintMat);
  nose.rotation.x = Math.PI / 2 + 0.18;
  nose.scale.set(0.95, 1, 0.85);
  nose.position.set(0, 0.74, 0.64);
  nose.castShadow = true;
  bodyTiltGroup.add(nose);

  const sideFairing = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.48, 8, 14), paintMat);
  sideFairing.rotation.x = Math.PI / 2 - 0.25;
  sideFairing.scale.set(1.05, 1, 1.15);
  sideFairing.position.set(0, 0.62, 0.28);
  sideFairing.castShadow = true;
  bodyTiltGroup.add(sideFairing);

  const windscreen = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), glassMat);
  windscreen.rotation.x = -0.65;
  windscreen.scale.set(0.92, 1.25, 1);
  windscreen.position.set(0, 0.88, 0.48);
  bodyTiltGroup.add(windscreen);

  const tank = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 12), paintMat);
  tank.scale.set(0.92, 0.85, 1.38);
  tank.position.set(0, 0.82, 0.06);
  tank.castShadow = true;
  bodyTiltGroup.add(tank);

  const seat = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.08, 0.36),
    new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.85 })
  );
  seat.position.set(0, 0.76, -0.28);
  seat.rotation.x = 0.12;
  bodyTiltGroup.add(seat);

  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.48, 12), paintMat);
  tail.rotation.x = -Math.PI / 2 + 0.28;
  tail.scale.set(1.05, 1, 0.65);
  tail.position.set(0, 0.86, -0.62);
  tail.castShadow = true;
  bodyTiltGroup.add(tail);

  // Twin Cat-Eye Xenon Headlights + Ground Beam
  const hlMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe0f2fe,
    emissiveIntensity: 2.2,
  });
  const headlightMeshes: THREE.Mesh[] = [];
  [-0.08, 0.08].forEach((hx) => {
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), hlMat);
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
      opacity: 0.55,
    })
  );
  group.add(beamMesh);

  const blMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 0.9,
  });
  const tailLight = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.05), blMat);
  tailLight.position.set(0, 0.91, -0.82);
  bodyTiltGroup.add(tailLight);

  //Flame
  const flameGeo = new THREE.ConeGeometry(0.08, 0.48, 8);
  flameGeo.rotateX(-Math.PI / 2);
  const exhaustFlameLeft = new THREE.Mesh(
    flameGeo,
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 })
  );
  exhaustFlameLeft.position.set(0.16, 0.52, -0.82);
  exhaustFlameLeft.visible = false;
  bodyTiltGroup.add(exhaustFlameLeft);

  // Built-in Leaning Superbike Rider in Black Jacket & Glossy White Helmet (Exact match to Image 8!)
  const bikeRiderGroup = new THREE.Group();
  const jacketMat = new THREE.MeshStandardMaterial({ color: 0x18191d, roughness: 0.55, metalness: 0.15 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x23272e, roughness: 0.75 });
  const helmetMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    roughness: 0.12,
    metalness: 0.25,
    clearcoat: 1.0,
  });

  // Rider torso leaning forward over fuel tank
  const rTorso = new THREE.Mesh(new THREE.CapsuleGeometry(0.155, 0.36, 8, 12), jacketMat);
  rTorso.position.set(0, 1.06, -0.14);
  rTorso.rotation.x = 0.72;
  rTorso.castShadow = true;
  bikeRiderGroup.add(rTorso);

  // Glossy White Full-Face MotoGP Helmet + Dark Visor
  const rHelmet = new THREE.Mesh(new THREE.SphereGeometry(0.148, 16, 14), helmetMat);
  rHelmet.scale.set(0.95, 1.05, 1.12);
  rHelmet.position.set(0, 1.32, 0.15);
  rHelmet.castShadow = true;
  bikeRiderGroup.add(rHelmet);

  const rVisor = new THREE.Mesh(
    new THREE.SphereGeometry(0.151, 12, 10, -0.85, 1.7, 0.35, 0.65),
    glassMat
  );
  rVisor.rotation.y = Math.PI * 0.5;
  rVisor.position.set(0, 1.32, 0.16);
  bikeRiderGroup.add(rVisor);

  // Arms reaching handlebars + tucked legs on footpegs
  [-0.17, 0.17].forEach((sx) => {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.36, 6, 10), jacketMat);
    arm.position.set(sx, 1.04, 0.2);
    arm.rotation.x = 1.05;
    arm.rotation.z = sx * -0.18;
    bikeRiderGroup.add(arm);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.28, 6, 10), pantsMat);
    thigh.position.set(sx * 0.95, 0.72, -0.14);
    thigh.rotation.x = 0.95;
    bikeRiderGroup.add(thigh);

    const calf = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.26, 6, 10), pantsMat);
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
  group.add(createContactShadow(textures.contactShadow, spec.width * 1.32, spec.length * 1.16, 0.65));

  const bodyTiltGroup = new THREE.Group();
  group.add(bodyTiltGroup);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: primary,
    roughness: 0.14,
    metalness: 0.74,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x16191f,
    roughness: 0.42,
    metalness: 0.45,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1320,
    roughness: 0.06,
    metalness: 0.88,
    clearcoat: 1.0,
  });

  const halfL = spec.length * 0.5;
  const isSuv = spec.kind === 'police' || spec.kind === 'suv';
  const isHyper = spec.kind === 'hypercar';
  const isSupra = spec.kind === 'supra';

  // Sculpted smooth side silhouette with generous multi-segment bevels for authentic automotive curves!
  const shape = new THREE.Shape();
  if (isHyper) {
    // Low-slung Koenigsegg Agera RS wedge + teardrop canopy (Image 7!)
    shape.moveTo(-halfL, 0.25);
    shape.lineTo(halfL, 0.23);
    shape.quadraticCurveTo(halfL + 0.06, 0.46, halfL * 0.64, 0.64);
    shape.quadraticCurveTo(halfL * 0.25, 1.15, -halfL * 0.05, 1.16);
    shape.quadraticCurveTo(-halfL * 0.52, 1.12, -halfL * 0.92, 0.78);
    shape.lineTo(-halfL, 0.66);
    shape.closePath();
  } else if (isSupra) {
    // Curvy JDM Supra MK4 GT coupe silhouette (Image 3!)
    shape.moveTo(-halfL, 0.27);
    shape.lineTo(halfL, 0.26);
    shape.quadraticCurveTo(halfL + 0.04, 0.56, halfL * 0.48, 0.68);
    shape.quadraticCurveTo(halfL * 0.18, 1.24, -halfL * 0.28, 1.23);
    shape.quadraticCurveTo(-halfL * 0.75, 0.86, -halfL, 0.78);
    shape.closePath();
  } else if (isSuv) {
    // Modern LAPD Explorer / G-Class SUV silhouette (Image 6!)
    shape.moveTo(-halfL, 0.34);
    shape.lineTo(halfL, 0.34);
    shape.lineTo(halfL, 0.86);
    shape.quadraticCurveTo(halfL * 0.88, 0.98, halfL * 0.44, 1.02);
    shape.lineTo(halfL * 0.18, 1.66);
    shape.lineTo(-halfL * 0.82, 1.66);
    shape.lineTo(-halfL * 0.98, 1.04);
    shape.lineTo(-halfL, 0.86);
    shape.closePath();
  } else {
    // American Fastback Muscle V8
    shape.moveTo(-halfL, 0.29);
    shape.lineTo(halfL, 0.28);
    shape.lineTo(halfL * 0.96, 0.74);
    shape.lineTo(halfL * 0.38, 0.8);
    shape.lineTo(halfL * 0.12, 1.28);
    shape.lineTo(-halfL * 0.36, 1.26);
    shape.lineTo(-halfL * 0.92, 0.84);
    shape.lineTo(-halfL, 0.76);
    shape.closePath();
  }

  const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
    depth: spec.width - 0.28,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.12,
    bevelSegments: 5,
  });
  extrudeGeo.center();
  extrudeGeo.rotateY(-Math.PI / 2);

  const chassis = new THREE.Mesh(extrudeGeo, paintMat);
  chassis.position.y = isSuv ? 0.98 : isHyper ? 0.68 : 0.76;
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  bodyTiltGroup.add(chassis);

  // Muscular Flared Fender Flares & Carbon Lower Splitter/Skirts
  const splitter = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width * 0.96, 0.07, spec.length * 0.98),
    carbonMat
  );
  splitter.position.y = isSuv ? 0.34 : 0.24;
  bodyTiltGroup.add(splitter);

  // Dark Curved Cabin Glass Greenhouse (Windshield, Side Windows, Rear Glass)
  const cabY = isSuv ? 1.34 : isHyper ? 0.94 : 1.02;
  const cabH = isSuv ? 0.52 : 0.42;
  const windshield = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width * 0.8, cabH * 0.95, 0.08),
    glassMat
  );
  windshield.position.set(0, cabY, halfL * (isHyper ? 0.28 : 0.32));
  windshield.rotation.x = isHyper ? -0.82 : isSuv ? -0.52 : -0.68;
  bodyTiltGroup.add(windshield);

  const sideWindows = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width - 0.06, cabH * 0.78, spec.length * (isSuv ? 0.52 : 0.38)),
    glassMat
  );
  sideWindows.position.set(0, cabY, isSuv ? -0.22 : -0.08);
  bodyTiltGroup.add(sideWindows);

  // Side Mirrors
  [-1, 1].forEach((s) => {
    const mir = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), paintMat);
    mir.scale.set(1.3, 0.75, 0.9);
    mir.position.set(s * (spec.width * 0.52), cabY - 0.14, halfL * 0.24);
    bodyTiltGroup.add(mir);
  });

  // Model-Specific Aero Details
  if (isHyper) {
    // Side Carbon Air Scoops + Koenigsegg Twin-Pylon Curved Rear Wing (Image 7!)
    [-1, 1].forEach((s) => {
      const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 0.95), carbonMat);
      scoop.position.set(s * (spec.width * 0.48), 0.56, -0.22);
      bodyTiltGroup.add(scoop);

      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.26, 0.28), carbonMat);
      pylon.position.set(s * 0.32, 0.95, -halfL + 0.32);
      pylon.rotation.x = 0.25;
      bodyTiltGroup.add(pylon);
    });
    const wing = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.92, 0.05, 0.34), carbonMat);
    wing.position.set(0, 1.08, -halfL + 0.22);
    wing.rotation.x = 0.08;
    wing.castShadow = true;
    bodyTiltGroup.add(wing);
  } else if (isSupra) {
    // Iconic Supra MK4 Tall Arched Hoop Spoiler (Exact match to Image 3!)
    const hoopMat = paintMat;
    const archBar = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.86, 0.055, 0.26), hoopMat);
    archBar.position.set(0, 1.12, -halfL + 0.22);
    archBar.castShadow = true;
    bodyTiltGroup.add(archBar);
    [-1, 1].forEach((s) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.24, 0.24), hoopMat);
      post.position.set(s * (spec.width * 0.4), 0.99, -halfL + 0.22);
      bodyTiltGroup.add(post);
    });
  } else if (spec.kind === 'muscle') {
    const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.12, 0.85), carbonMat);
    scoop.position.set(0, 0.86, halfL * 0.48);
    bodyTiltGroup.add(scoop);
  }

  // LAPD Police Interceptor Livery, Push-Bar & Blazing Red/Blue Lightbar (Exact match to Image 6!)
  let sirenMeshRed: THREE.Mesh | undefined;
  let sirenMeshBlue: THREE.Mesh | undefined;
  let sirenLight: THREE.PointLight | undefined;

  if (spec.kind === 'police') {
    const doorMat = new THREE.MeshStandardMaterial({
      map: textures.policeDoor,
      roughness: 0.25,
      metalness: 0.35,
    });
    [-1, 1].forEach((side) => {
      const doorPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 0.72), doorMat);
      doorPlane.position.set(side * (spec.width * 0.5 + 0.012), 0.82, 0.02);
      doorPlane.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      bodyTiltGroup.add(doorPlane);
    });

    // White Roof Panel (classic LAPD black-and-white contrast)
    const whiteRoof = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width * 0.76, 0.04, spec.length * 0.42),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25 })
    );
    whiteRoof.position.set(0, 1.68, -0.22);
    bodyTiltGroup.add(whiteRoof);

    // Front Steel Pit / Push Bumper
    const pushBar = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.48, 0.16), carbonMat);
    pushBar.position.set(0, 0.62, halfL + 0.08);
    bodyTiltGroup.add(pushBar);

    // Full-Width LAPD Roof LED Lightbar
    const barMount = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.06, 0.26), carbonMat);
    barMount.position.set(0, 1.73, -0.05);
    bodyTiltGroup.add(barMount);

    sirenMeshRed = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.1, 0.22),
      new THREE.MeshStandardMaterial({
        color: 0xff1e2d,
        emissive: 0xff1e2d,
        emissiveIntensity: 2.8,
      })
    );
    sirenMeshRed.position.set(-0.33, 1.79, -0.05);
    bodyTiltGroup.add(sirenMeshRed);

    sirenMeshBlue = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.1, 0.22),
      new THREE.MeshStandardMaterial({
        color: 0x1d7dfa,
        emissive: 0x1d7dfa,
        emissiveIntensity: 2.8,
      })
    );
    sirenMeshBlue.position.set(0.33, 1.79, -0.05);
    bodyTiltGroup.add(sirenMeshBlue);

    // Real Dynamic Red/Blue PointLight casting police strobe light onto streets & walls!
    sirenLight = new THREE.PointLight(0xff1e2d, 0, 26, 1.6);
    sirenLight.position.set(0, 2.2, 0);
    group.add(sirenLight);
  }

  // Xenon Headlights + Ground Volumetric Cones (Image 7!)
  const hlMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe0f2fe,
    emissiveIntensity: 2.4,
  });
  const headlightMeshes: THREE.Mesh[] = [];
  const hlY = isSuv ? 0.84 : isHyper ? 0.52 : 0.6;
  [-1, 1].forEach((side) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.13, 0.09), hlMat);
    hl.position.set(side * (spec.width * 0.34), hlY, halfL + 0.01);
    hl.rotation.y = side * -0.14;
    bodyTiltGroup.add(hl);
    headlightMeshes.push(hl);
  });

  const beamGeo = new THREE.PlaneGeometry(5.6, 16);
  beamGeo.rotateX(-Math.PI / 2);
  beamGeo.translate(0, 0.04, halfL + 8.2);
  const beamMesh = new THREE.Mesh(
    beamGeo,
    new THREE.MeshBasicMaterial({
      map: textures.headlightBeam,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.62,
    })
  );
  group.add(beamMesh);

  // LED Taillights / Brake Lights
  const brakeLights: THREE.Mesh[] = [];
  const tlY = isSuv ? 0.96 : 0.68;
  [-1, 1].forEach((side) => {
    const blMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0xef4444,
      emissiveIntensity: 0.85,
    });
    const bl = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.13, 0.08), blMat);
    bl.position.set(side * (spec.width * 0.33), tlY, -halfL - 0.01);
    bodyTiltGroup.add(bl);
    brakeLights.push(bl);
  });

  // Exhaust Backfire / Nitro Flames
  const flameGeo = new THREE.ConeGeometry(0.12, 0.65, 8);
  flameGeo.rotateX(-Math.PI / 2);
  const flameMat = new THREE.MeshBasicMaterial({ color: 0x60a5fa, transparent: true, opacity: 0.92 });
  const exhaustFlameLeft = new THREE.Mesh(flameGeo, flameMat);
  exhaustFlameLeft.position.set(-0.42, 0.34, -halfL - 0.3);
  exhaustFlameLeft.visible = false;
  bodyTiltGroup.add(exhaustFlameLeft);

  const exhaustFlameRight = new THREE.Mesh(flameGeo, flameMat);
  exhaustFlameRight.position.set(0.42, 0.34, -halfL - 0.3);
  exhaustFlameRight.visible = false;
  bodyTiltGroup.add(exhaustFlameRight);

  // 4 Sculpted Alloy Wheels with Brake Rotors & Red Calipers
  const wheels: THREE.Object3D[] = [];
  const wheelR = isSuv ? 0.42 : 0.37;
  const wheelW = isHyper ? 0.31 : 0.27;
  const spokeStyle = spec.kind === 'police' ? 'police' : 'sport';

  const makeWheel = (wx: number, wz: number) => {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(wx, wheelR, wz);
    const spinGroup = buildAlloyWheel(wheelR, wheelW, spokeStyle);
    steerPivot.add(spinGroup);
    group.add(steerPivot);
    wheels.push(spinGroup);
    return steerPivot;
  };

  const wheelX = spec.width * 0.47;
  const frontZ = spec.length * 0.32;
  const rearZ = -spec.length * 0.32;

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
    ? new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.45,
        transparent: true,
        opacity: 0.76,
        roughness: 0.25,
      })
    : null;

  if (kind === 'stunt_road') {
    // Exact replica of Image 1's elevated stunt road piece with 3D red-and-white striped curbs!
    const roadMat =
      previewMat ??
      new THREE.MeshStandardMaterial({
        map: textures.stuntRoad,
        roughness: 0.72,
        metalness: 0.1,
      });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.82, 14), roadMat);
    deck.position.y = 0.41;
    deck.castShadow = !isPreview;
    deck.receiveShadow = !isPreview;
    g.add(deck);

    // Raised 3D alternating Red & White Curbs on both edges (even visible in preview like Image 1!)
    const redMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.5 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.5 });
    const segCount = 7;
    const segLen = 14 / segCount;
    for (let i = 0; i < segCount; i++) {
      const mat = i % 2 === 0 ? redMat : whiteMat;
      const zPos = -7 + segLen * 0.5 + i * segLen;
      [-5.4, 5.4].forEach((xSide) => {
        const curb = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.92, segLen - 0.02), mat);
        curb.position.set(xSide, 0.46, zPos);
        curb.castShadow = !isPreview;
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

    const mat =
      previewMat ??
      new THREE.MeshStandardMaterial({
        map: textures.stuntRoad,
        roughness: 0.68,
        metalness: 0.12,
      });
    const sideMat =
      previewMat ??
      new THREE.MeshStandardMaterial({
        color: 0xb91c1c,
        roughness: 0.55,
      });
    const rampMesh = new THREE.Mesh(wedgeGeo, [mat, sideMat]);
    rampMesh.castShadow = !isPreview;
    rampMesh.receiveShadow = !isPreview;
    g.add(rampMesh);
  } else if (kind === 'container') {
    // Corrugated Shipping Container (Red / Blue / Green — Image 4!)
    const colors = [0x991b1b, 0x1e40af, 0x166534, 0xc2410c];
    const mat =
      previewMat ??
      new THREE.MeshStandardMaterial({
        color: colors[Math.abs(colorVariant) % colors.length],
        bumpMap: textures.containerRibs,
        bumpScale: 0.08,
        roughness: 0.62,
        metalness: 0.35,
      });
    const box = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.9, 7.2), mat);
    box.position.y = 1.45;
    box.castShadow = !isPreview;
    box.receiveShadow = !isPreview;
    g.add(box);
  } else if (kind === 'police_barrier') {
    // LAPD Yellow Crime Scene Tape Barrier (Images 2 & 5!)
    const postMat =
      previewMat ??
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.6 });
    [-2.5, 2.5].forEach((px) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.25, 10), postMat);
      post.position.set(px, 0.625, 0);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.08, 12), postMat);
      base.position.set(px, 0.04, 0);
      g.add(post, base);
    });
    const tapeMat =
      previewMat ??
      new THREE.MeshStandardMaterial({
        map: textures.policeTape,
        emissive: 0xfacc15,
        emissiveIntensity: 0.18,
        roughness: 0.4,
        side: THREE.DoubleSide,
      });
    const tape = new THREE.Mesh(new THREE.PlaneGeometry(5.0, 0.22), tapeMat);
    tape.position.set(0, 0.98, 0);
    g.add(tape);
  } else if (kind === 'barrel') {
    const mat =
      previewMat ??
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.45, metalness: 0.45 });
    const stripeMat =
      previewMat ??
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4, metalness: 0.2 });
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 1.32, 16), mat);
    cyl.position.y = 0.66;
    cyl.castShadow = !isPreview;
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.475, 0.475, 0.22, 16), stripeMat);
    ring.position.y = 0.68;
    g.add(cyl, ring);
  } else {
    // Highway Concrete Jersey Barrier
    const mat =
      previewMat ??
      new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.85, metalness: 0.05 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.36, 0.92), mat);
    base.position.y = 0.18;
    const top = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.74, 0.46), mat);
    top.position.y = 0.72;
    top.castShadow = !isPreview;
    g.add(base, top);
  }

  return g;
}

export function buildDestructibleProp(
  kind: 'crate' | 'barrel' | 'hydrant' | 'police_tape',
  textures: ProceduralTextures
): THREE.Group {
  if (kind === 'police_tape') {
    return buildEditorPropMesh('police_barrier', textures, false);
  }
  if (kind === 'barrel') {
    return buildEditorPropMesh('barrel', textures, false);
  }
  const g = new THREE.Group();
  if (kind === 'crate') {
    const wood = new THREE.MeshStandardMaterial({ color: 0x855e3b, roughness: 0.82, metalness: 0.05 });
    const frame = new THREE.MeshStandardMaterial({ color: 0x5c3d24, roughness: 0.85 });
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 1.2), wood);
    box.position.y = 0.6;
    box.castShadow = true;
    box.receiveShadow = true;
    const strap = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.14, 1.24), frame);
    strap.position.y = 0.6;
    g.add(box, strap);
  } else {
    // Realistic California Yellow/Red Fire Hydrant
    const hydMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.35, metalness: 0.55 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.78, 12), hydMat);
    body.position.y = 0.39;
    body.castShadow = true;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), hydMat);
    dome.position.y = 0.78;
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.46, 10), hydMat);
    nozzle.rotation.z = Math.PI / 2;
    nozzle.position.y = 0.56;
    g.add(body, dome, nozzle);
  }
  return g;
}

export function buildPickupMesh(kind: 'cash' | 'health' | 'ammo' | 'armor'): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'cash') {
    const cashMat = new THREE.MeshStandardMaterial({
      color: 0x16a34a,
      emissive: 0x15803d,
      emissiveIntensity: 0.45,
      roughness: 0.4,
    });
    const bundle = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.28, 0.42), cashMat);
    bundle.position.y = 0.55;
    const strap = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.3, 0.44),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.4 })
    );
    strap.position.y = 0.55;
    g.add(bundle, strap);
  } else if (kind === 'health') {
    const bagMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
    const crossMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0xb91c1c,
      emissiveIntensity: 0.5,
    });
    const caseMesh = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.48, 0.24), bagMat);
    caseMesh.position.y = 0.58;
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.3, 0.26), crossMat);
    c1.position.y = 0.58;
    const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.26), crossMat);
    c2.position.y = 0.58;
    g.add(caseMesh, c1, c2);
  } else if (kind === 'armor') {
    const vestMat = new THREE.MeshStandardMaterial({
      color: 0x1d4ed8,
      emissive: 0x1e40af,
      emissiveIntensity: 0.4,
      roughness: 0.45,
      metalness: 0.35,
    });
    const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.56, 12), vestMat);
    vest.scale.set(1.15, 1, 0.65);
    vest.position.y = 0.62;
    g.add(vest);
  } else {
    const boxMat = new THREE.MeshStandardMaterial({
      color: 0x3f4d36,
      roughness: 0.5,
      metalness: 0.45,
    });
    const stripeMat = new THREE.MeshStandardMaterial({
      color: 0xeab308,
      emissive: 0xca8a04,
      emissiveIntensity: 0.5,
    });
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.42, 0.36), boxMat);
    crate.position.y = 0.55;
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.67, 0.08, 0.38), stripeMat);
    band.position.y = 0.58;
    g.add(crate, band);
  }
  return g;
}
