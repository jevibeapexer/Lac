import * as THREE from 'three';
import { VehicleKind, VehicleSpec } from './types';

export const VEHICLE_SPECS: Record<VehicleKind, VehicleSpec> = {
  sports: {
    kind: 'sports',
    label: 'Kitsune GT-R',
    maxSpeed: 38,
    accel: 32,
    reverseSpeed: 14,
    turnSpeed: 2.65,
    driftGrip: 3.1,
    normalGrip: 9.2,
    width: 2.15,
    length: 4.5,
    height: 1.35,
    mass: 1.0,
    primaryColor: 0xff2a85,
    accentColor: 0x00f5d4,
  },
  muscle: {
    kind: 'muscle',
    label: 'Solaris V8',
    maxSpeed: 35,
    accel: 29,
    reverseSpeed: 13,
    turnSpeed: 2.4,
    driftGrip: 2.6,
    normalGrip: 8.2,
    width: 2.25,
    length: 4.7,
    height: 1.45,
    mass: 1.25,
    primaryColor: 0xfbbf24,
    accentColor: 0xa855f7,
  },
  suv: {
    kind: 'suv',
    label: 'Obsidian Titan',
    maxSpeed: 30,
    accel: 23,
    reverseSpeed: 12,
    turnSpeed: 2.1,
    driftGrip: 3.4,
    normalGrip: 8.8,
    width: 2.4,
    length: 4.9,
    height: 1.85,
    mass: 1.75,
    primaryColor: 0x1e293b,
    accentColor: 0x38bdf8,
  },
  police: {
    kind: 'police',
    label: 'LAPD Interceptor',
    maxSpeed: 36,
    accel: 31,
    reverseSpeed: 14,
    turnSpeed: 2.55,
    driftGrip: 3.0,
    normalGrip: 9.0,
    width: 2.2,
    length: 4.65,
    height: 1.5,
    mass: 1.35,
    primaryColor: 0x0f172a,
    accentColor: 0xf8fafc,
  },
};

export function createContactShadow(
  shadowTex: THREE.Texture,
  width: number,
  length: number
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(width, length);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.65,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.03;
  return mesh;
}

export interface CharacterRig {
  group: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  scarf: THREE.Object3D;
  bodyMesh: THREE.Mesh;
  muzzlePoint: THREE.Object3D;
}

export function buildCharacterModel(
  variant: 'player' | 'thug' | 'officer',
  shadowTex: THREE.Texture
): CharacterRig {
  const group = new THREE.Group();

  const palette =
    variant === 'player'
      ? { jacket: 0x0ea5e9, pants: 0x1e1b4b, accent: 0x00f5d4, visor: 0x00f5d4, hair: 0xf43f5e, skin: 0xfde2d2 }
      : variant === 'thug'
      ? { jacket: 0xbe123c, pants: 0x18181b, accent: 0xff2a85, visor: 0xff4ecd, hair: 0x312e81, skin: 0xf3cfb6 }
      : { jacket: 0x1e3a8a, pants: 0x0f172a, accent: 0x38bdf8, visor: 0x60a5fa, hair: 0x0f172a, skin: 0xf5d5be };

  const jacketMat = new THREE.MeshStandardMaterial({
    color: palette.jacket,
    roughness: 0.45,
    metalness: 0.15,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: palette.pants,
    roughness: 0.8,
    metalness: 0.05,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: palette.accent,
    emissive: palette.accent,
    emissiveIntensity: 1.2,
    roughness: 0.25,
    metalness: 0.6,
  });
  const skinMat = new THREE.MeshStandardMaterial({ color: palette.skin, roughness: 0.65, metalness: 0.0 });
  const hairMat = new THREE.MeshStandardMaterial({ color: palette.hair, roughness: 0.4, metalness: 0.2 });

  // Contact shadow at ground y=0
  group.add(createContactShadow(shadowTex, 1.15, 1.15));

  // Legs (pivoted at hip y = 0.72)
  const makeLeg = (xOff: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(xOff, 0.72, 0);
    const legMesh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.56, 0.24), pantsMat);
    legMesh.position.y = -0.28;
    legMesh.castShadow = true;
    pivot.add(legMesh);

    const shoe = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.16, 0.34),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5, metalness: 0.1 })
    );
    shoe.position.set(0, -0.62, 0.04);
    shoe.castShadow = true;
    pivot.add(shoe);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.05, 0.35), accentMat);
    sole.position.set(0, -0.695, 0.04);
    pivot.add(sole);

    group.add(pivot);
    return pivot;
  };

  const leftLeg = makeLeg(-0.16);
  const rightLeg = makeLeg(0.16);

  // Torso jacket (bottom-center around y=0.72..1.38)
  const bodyMesh = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.68, 0.36), jacketMat);
  bodyMesh.position.set(0, 1.06, 0);
  bodyMesh.castShadow = true;
  group.add(bodyMesh);

  // Neon jacket stripe on back/chest
  const trim = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.09, 0.38), accentMat);
  trim.position.set(0, 1.24, 0);
  group.add(trim);

  // Anime cyber scarf / collar
  const scarf = new THREE.Group();
  scarf.position.set(0, 1.38, -0.14);
  const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.55), accentMat);
  scarfTail.position.set(0, -0.04, -0.24);
  scarfTail.rotation.x = 0.25;
  scarf.add(scarfTail);
  group.add(scarf);

  // Head + Spiky Anime Hair + Glowing Visor
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), skinMat);
  head.position.set(0, 1.62, 0);
  head.castShadow = true;
  group.add(head);

  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(0.44, 0.12, 0.12),
    new THREE.MeshStandardMaterial({
      color: palette.visor,
      emissive: palette.visor,
      emissiveIntensity: 1.5,
      roughness: 0.1,
      metalness: 0.8,
    })
  );
  visor.position.set(0, 1.64, 0.19);
  group.add(visor);

  // Anime hair crown + spikes
  const hairBase = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.46), hairMat);
  hairBase.position.set(0, 1.84, -0.02);
  group.add(hairBase);
  const spike1 = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.28, 4), hairMat);
  spike1.position.set(-0.1, 1.97, 0.06);
  spike1.rotation.z = 0.35;
  spike1.rotation.x = 0.25;
  group.add(spike1);
  const spike2 = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.32, 4), hairMat);
  spike2.position.set(0.1, 1.98, 0.02);
  spike2.rotation.z = -0.35;
  spike2.rotation.x = -0.15;
  group.add(spike2);

  // Arms
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.4, 1.32, 0);
  const lArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.54, 0.18), jacketMat);
  lArmMesh.position.y = -0.24;
  lArmMesh.castShadow = true;
  leftArm.add(lArmMesh);
  group.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.4, 1.32, 0);
  const rArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.54, 0.18), jacketMat);
  rArmMesh.position.y = -0.24;
  rArmMesh.castShadow = true;
  rightArm.add(rArmMesh);

  // Cyber Weapon attached to right arm
  const gunBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.14, 0.44),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.85 })
  );
  gunBody.position.set(0, -0.46, 0.24);
  rightArm.add(gunBody);

  const gunNeon = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.04, 0.36), accentMat);
  gunNeon.position.set(0, -0.41, 0.26);
  rightArm.add(gunNeon);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, -0.44, 0.52);
  rightArm.add(muzzlePoint);

  group.add(rightArm);

  return {
    group,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    scarf,
    bodyMesh,
    muzzlePoint,
  };
}

export interface VehicleRig {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  frontLeftPivot: THREE.Object3D;
  frontRightPivot: THREE.Object3D;
  brakeLights: THREE.Mesh[];
  sirenMeshRed?: THREE.Mesh;
  sirenMeshBlue?: THREE.Mesh;
  turboFlameLeft?: THREE.Mesh;
  turboFlameRight?: THREE.Mesh;
}

export function buildVehicleModel(
  spec: VehicleSpec,
  shadowTex: THREE.Texture,
  customPrimaryColor?: number
): VehicleRig {
  const group = new THREE.Group();
  const primary = customPrimaryColor ?? spec.primaryColor;

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: primary,
    roughness: 0.22,
    metalness: 0.65,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.7,
    metalness: 0.2,
  });

  const neonMat = new THREE.MeshStandardMaterial({
    color: spec.accentColor,
    emissive: spec.accentColor,
    emissiveIntensity: 1.4,
    roughness: 0.2,
    metalness: 0.5,
  });

  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.08,
    metalness: 0.9,
  });

  // Ground contact shadow
  group.add(createContactShadow(shadowTex, spec.width * 1.35, spec.length * 1.18));

  // Beveled extruded side profile for authentic stylized anime car silhouette
  const halfLen = spec.length * 0.5;
  const bodyH = spec.kind === 'suv' ? 0.72 : 0.56;
  const hoodH = spec.kind === 'suv' ? 0.62 : 0.44;
  const cabinH = spec.kind === 'suv' ? 0.62 : 0.48;

  const shape = new THREE.Shape();
  shape.moveTo(-halfLen, 0.28);
  shape.lineTo(halfLen, 0.28);
  shape.lineTo(halfLen, 0.28 + hoodH * 0.75);
  shape.lineTo(halfLen * 0.48, 0.28 + hoodH);
  shape.lineTo(halfLen * 0.18, 0.28 + bodyH + cabinH);
  shape.lineTo(-halfLen * 0.46, 0.28 + bodyH + cabinH);
  shape.lineTo(-halfLen * 0.82, 0.28 + bodyH);
  shape.lineTo(-halfLen, 0.28 + bodyH * 0.88);
  shape.closePath();

  const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
    depth: spec.width - 0.2,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  // Extrude is along Z in local shape space (X=length, Y=height). Rotate so +Z is forward!
  extrudeGeo.center();
  extrudeGeo.rotateY(-Math.PI / 2);

  const chassis = new THREE.Mesh(extrudeGeo, paintMat);
  chassis.position.y = spec.kind === 'suv' ? 0.94 : 0.74;
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  group.add(chassis);

  // Lower neon underglow skirt rails
  const railGeo = new THREE.BoxGeometry(spec.width + 0.04, 0.08, spec.length * 0.84);
  const rail = new THREE.Mesh(railGeo, neonMat);
  rail.position.y = 0.24;
  group.add(rail);

  // Dark Windshield + Rear Glass
  const winWidth = spec.width * 0.78;
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(winWidth, cabinH * 0.78, 0.12), glassMat);
  windshield.position.set(0, 0.28 + bodyH + cabinH * 0.42, halfLen * 0.34);
  windshield.rotation.x = -0.62;
  group.add(windshield);

  const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(spec.width - 0.05, cabinH * 0.62, spec.length * 0.42), glassMat);
  sideGlass.position.set(0, 0.28 + bodyH + cabinH * 0.42, -0.15);
  group.add(sideGlass);

  // Sports Spoiler / Roof Rack
  if (spec.kind === 'sports') {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.92, 0.07, 0.36), trimMat);
    wing.position.set(0, 1.15, -halfLen + 0.22);
    wing.castShadow = true;
    group.add(wing);

    const wingTip = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.94, 0.04, 0.06), neonMat);
    wingTip.position.set(0, 1.18, -halfLen + 0.06);
    group.add(wingTip);
  }

  // Police Lightbar & Door Decals
  let sirenMeshRed: THREE.Mesh | undefined;
  let sirenMeshBlue: THREE.Mesh | undefined;
  if (spec.kind === 'police') {
    const whiteDoor = new THREE.Mesh(new THREE.BoxGeometry(spec.width + 0.03, 0.42, spec.length * 0.42), neonMat);
    whiteDoor.position.set(0, 0.62, 0.05);
    group.add(whiteDoor);

    const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.1, 0.26), trimMat);
    barBase.position.set(0, 0.28 + bodyH + cabinH + 0.16, -0.1);
    group.add(barBase);

    sirenMeshRed = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.13, 0.24),
      new THREE.MeshStandardMaterial({ color: 0xff1e42, emissive: 0xff1e42, emissiveIntensity: 2.2 })
    );
    sirenMeshRed.position.set(-0.28, 0.28 + bodyH + cabinH + 0.22, -0.1);
    group.add(sirenMeshRed);

    sirenMeshBlue = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.13, 0.24),
      new THREE.MeshStandardMaterial({ color: 0x00d4ff, emissive: 0x00d4ff, emissiveIntensity: 2.2 })
    );
    sirenMeshBlue.position.set(0.28, 0.28 + bodyH + cabinH + 0.22, -0.1);
    group.add(sirenMeshBlue);
  }

  // Headlights
  const hlMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xe0f2fe, emissiveIntensity: 2.0 });
  [-1, 1].forEach((side) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.08), hlMat);
    hl.position.set(side * (spec.width * 0.34), 0.56, halfLen + 0.01);
    group.add(hl);
  });

  // Brake Lights
  const brakeLights: THREE.Mesh[] = [];
  [-1, 1].forEach((side) => {
    const blMat = new THREE.MeshStandardMaterial({ color: 0xff1e42, emissive: 0xff1e42, emissiveIntensity: 0.7 });
    const bl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.08), blMat);
    bl.position.set(side * (spec.width * 0.33), 0.64, -halfLen - 0.01);
    group.add(bl);
    brakeLights.push(bl);
  });

  // Turbo Nitro Exhaust Flames
  const flameGeo = new THREE.ConeGeometry(0.14, 0.7, 6);
  flameGeo.rotateX(-Math.PI / 2);
  const flameMat = new THREE.MeshBasicMaterial({ color: 0x00f5d4, transparent: true, opacity: 0.9 });
  const turboFlameLeft = new THREE.Mesh(flameGeo, flameMat);
  turboFlameLeft.position.set(-0.48, 0.36, -halfLen - 0.34);
  turboFlameLeft.visible = false;
  group.add(turboFlameLeft);

  const turboFlameRight = new THREE.Mesh(flameGeo, flameMat);
  turboFlameRight.position.set(0.48, 0.36, -halfLen - 0.34);
  turboFlameRight.visible = false;
  group.add(turboFlameRight);

  // 4 Wheels (radius 0.38)
  const wheels: THREE.Object3D[] = [];
  const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.28, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.3, 10);
  rimGeo.rotateZ(Math.PI / 2);
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x0b0f19, roughness: 0.88, metalness: 0.05 });

  const makeWheel = (wx: number, wz: number) => {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(wx, 0.38, wz);
    const spinGroup = new THREE.Group();
    const tire = new THREE.Mesh(wheelGeo, tireMat);
    tire.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, neonMat);
    spinGroup.add(tire, rim);
    steerPivot.add(spinGroup);
    group.add(steerPivot);
    wheels.push(spinGroup);
    return steerPivot;
  };

  const wheelX = spec.width * 0.48;
  const frontZ = spec.length * 0.32;
  const rearZ = -spec.length * 0.32;

  const frontLeftPivot = makeWheel(-wheelX, frontZ);
  const frontRightPivot = makeWheel(wheelX, frontZ);
  makeWheel(-wheelX, rearZ);
  makeWheel(wheelX, rearZ);

  return {
    group,
    wheels,
    frontLeftPivot,
    frontRightPivot,
    brakeLights,
    sirenMeshRed,
    sirenMeshBlue,
    turboFlameLeft,
    turboFlameRight,
  };
}

export function buildDestructibleProp(kind: 'crate' | 'barrel' | 'hydrant'): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'crate') {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(1.25, 1.25, 1.25),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7, metalness: 0.2 })
    );
    box.position.y = 0.625;
    box.castShadow = true;
    box.receiveShadow = true;
    const band = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 0.16, 1.3),
      new THREE.MeshStandardMaterial({ color: 0x00f5d4, emissive: 0x00f5d4, emissiveIntensity: 0.8 })
    );
    band.position.y = 0.625;
    g.add(box, band);
  } else if (kind === 'barrel') {
    const cyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.48, 0.48, 1.32, 12),
      new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.45, metalness: 0.4 })
    );
    cyl.position.y = 0.66;
    cyl.castShadow = true;
    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(0.51, 0.51, 0.2, 12),
      new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xf97316, emissiveIntensity: 1.4 })
    );
    ring.position.y = 0.72;
    g.add(cyl, ring);
  } else {
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.28, 0.9, 10),
      new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.35, metalness: 0.6 })
    );
    base.position.y = 0.45;
    base.castShadow = true;
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0x00f5d4, emissive: 0x00f5d4, emissiveIntensity: 0.8 })
    );
    cap.position.y = 0.92;
    g.add(base, cap);
  }
  return g;
}

export function buildPickupMesh(kind: 'cash' | 'health' | 'ammo'): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'cash') {
    const mat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x10b981,
      emissiveIntensity: 1.3,
      roughness: 0.2,
      metalness: 0.4,
    });
    const stack = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.42, 0.45), mat);
    stack.position.y = 0.6;
    const band = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.46, 0.48),
      new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xfbbf24, emissiveIntensity: 1.1 })
    );
    band.position.y = 0.6;
    g.add(stack, band);
  } else if (kind === 'health') {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xff2a85,
      emissive: 0xff2a85,
      emissiveIntensity: 1.3,
      roughness: 0.25,
    });
    const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.76, 0.24), mat);
    vBar.position.y = 0.65;
    const hBar = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.26, 0.24), mat);
    hBar.position.y = 0.65;
    g.add(vBar, hBar);
  } else {
    const mat = new THREE.MeshStandardMaterial({
      color: 0x00f5d4,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.4,
      roughness: 0.25,
      metalness: 0.6,
    });
    const cell = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), mat);
    cell.position.y = 0.65;
    g.add(cell);
  }
  return g;
}
