import * as THREE from 'three';
import { ProceduralTextures } from './textures';
import { BuildingAABB, PlacedBuilderProp, RampData, TimeOfDay, WalkableDeck } from './types';

export const ROAD_CENTERS = [-280, -210, -140, -70, 0, 70, 140, 210, 280];
export const BLOCK_CENTERS = [-245, -175, -105, -35, 35, 105, 175, 245];
export const ROAD_WIDTH = 20;
export const BLOCK_SIZE = 50;
export const WORLD_BOUND = 720;

export interface WorldBuildResult {
  buildings: BuildingAABB[];
  ramps: RampData[];
  decks: WalkableDeck[];
  buildingMaterials: THREE.MeshStandardMaterial[];
  streetLampBulbMat: THREE.MeshStandardMaterial;
  streetLampPoolMat: THREE.MeshBasicMaterial;
  usBankCrownMat: THREE.MeshStandardMaterial;
  oceanMat: THREE.MeshPhysicalMaterial;
}

export function getDistrictAt(x: number, z: number): string {
  if (x < -295) return 'Santa Monica Beach & Pier';
  if (x > 305) return 'Grand Stunt Desert';
  if (x > 165 && z > 120) return 'Harbor Container Port';
  if (z < -290) return 'Los Angeles Hills';
  if (Math.abs(x) < 120 && Math.abs(z) < 120) return 'Downtown Financial Core';
  if (z > 140) return 'South Central Boulevard';
  return 'Sunset & Ocean Avenue';
}

export function getSurfaceHeightAt(
  x: number,
  z: number,
  currentY: number,
  ramps: RampData[],
  decks: WalkableDeck[],
  buildings: BuildingAABB[],
  placedProps: PlacedBuilderProp[]
): number {
  // Base ground height: Ocean Ave / Downtown concrete vs sidewalk vs beach/desert
  let bestY = 0.02;

  if (x >= -290 && x <= 290 && z >= -290 && z <= 290) {
    const onBlockX = BLOCK_CENTERS.some((b) => Math.abs(x - b) <= BLOCK_SIZE * 0.5);
    const onBlockZ = BLOCK_CENTERS.some((b) => Math.abs(z - b) <= BLOCK_SIZE * 0.5);
    if (onBlockX && onBlockZ) {
      bestY = Math.max(bestY, 0.2);
    }
  } else if (x < -420) {
    // Ocean water level if off the pier
    bestY = -0.35;
  }

  // Static Ramps
  for (let i = 0; i < ramps.length; i++) {
    const r = ramps[i];
    const dx = x - r.x;
    const dz = z - r.z;
    const cos = Math.cos(-r.yaw);
    const sin = Math.sin(-r.yaw);
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;
    if (Math.abs(lx) <= r.width * 0.5 && Math.abs(lz) <= r.length * 0.5) {
      const t = THREE.MathUtils.clamp((lz + r.length * 0.5) / r.length, 0, 1);
      const h = r.yBase + t * r.height;
      if (currentY + 1.8 >= h && h > bestY) {
        bestY = h;
      }
    }
  }

  // Elevated Walkable Decks (Overpasses, Pier, Sky-Bridge Stunt Decks)
  for (let i = 0; i < decks.length; i++) {
    const d = decks[i];
    const dx = x - d.x;
    const dz = z - d.z;
    const cos = Math.cos(-d.yaw);
    const sin = Math.sin(-d.yaw);
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;
    if (Math.abs(lx) <= d.width * 0.5 && Math.abs(lz) <= d.length * 0.5) {
      if (currentY + 1.6 >= d.topY && d.topY > bestY) {
        bestY = d.topY;
      }
    }
  }

  // Walkable Building Rooftops (Warehouses, Containers, US Bank Helipad!)
  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    if (!b.walkableRoof) continue;
    if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ) {
      if (currentY + 1.5 >= b.height && b.height > bestY) {
        bestY = b.height;
      }
    }
  }

  // User-Placed Sandbox Builder Props (Stunt Roads, Ramps, Containers!)
  for (let i = 0; i < placedProps.length; i++) {
    const p = placedProps[i];
    if (p.destroyed) continue;
    const dx = x - p.x;
    const dz = z - p.z;
    const cos = Math.cos(-p.yaw);
    const sin = Math.sin(-p.yaw);
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;
    if (Math.abs(lx) <= p.width * 0.5 && Math.abs(lz) <= p.length * 0.5) {
      if (p.isRamp) {
        const t = THREE.MathUtils.clamp((lz + p.length * 0.5) / p.length, 0, 1);
        const h = p.y + t * p.height;
        if (currentY + 2.0 >= h && h > bestY) bestY = h;
      } else if (p.isWalkableSurface) {
        const top = p.y + p.height;
        if (currentY + 1.6 >= top && top > bestY) bestY = top;
      }
    }
  }

  return bestY;
}

export function applyWorldTimeOfDay(
  world: WorldBuildResult,
  tod: TimeOfDay
): void {
  const isNight = tod === 'night';
  const isSunset = tod === 'sunset';

  world.buildingMaterials.forEach((mat) => {
    mat.emissiveIntensity = isNight ? 0.92 : isSunset ? 0.28 : 0.0;
  });

  world.usBankCrownMat.emissiveIntensity = isNight ? 2.1 : isSunset ? 0.9 : 0.15;
  world.streetLampBulbMat.emissiveIntensity = isNight ? 3.2 : isSunset ? 1.6 : 0.0;
  world.streetLampPoolMat.opacity = isNight ? 0.42 : isSunset ? 0.16 : 0.0;
  world.oceanMat.color.setHex(isNight ? 0x081d34 : isSunset ? 0x164e63 : 0x0e5a8a);
}

export function buildLosAngelesWorld(
  scene: THREE.Scene,
  textures: ProceduralTextures
): WorldBuildResult {
  const buildings: BuildingAABB[] = [];
  const ramps: RampData[] = [];
  const decks: WalkableDeck[] = [];

  // 1. Expansive California Golden Desert & Beach Terrain Base (2,200m x 2,200m)
  const sandGeo = new THREE.PlaneGeometry(2200, 2200);
  sandGeo.rotateX(-Math.PI / 2);
  const sandMat = new THREE.MeshStandardMaterial({
    map: textures.sand,
    roughness: 0.92,
    metalness: 0.02,
  });
  const sandGround = new THREE.Mesh(sandGeo, sandMat);
  sandGround.position.y = -0.02;
  sandGround.receiveShadow = true;
  scene.add(sandGround);

  // Urban Asphalt Apron underneath Downtown LA Grid (-292..292)
  const cityBaseGeo = new THREE.PlaneGeometry(588, 588);
  cityBaseGeo.rotateX(-Math.PI / 2);
  const cityBase = new THREE.Mesh(
    cityBaseGeo,
    new THREE.MeshStandardMaterial({ color: 0x31353b, roughness: 0.85, metalness: 0.08 })
  );
  cityBase.position.y = 0.005;
  cityBase.receiveShadow = true;
  scene.add(cityBase);

  // 2. Shimmering Pacific Ocean (West Coast x < -420) + Santa Monica Wooden Pier
  const oceanGeo = new THREE.PlaneGeometry(900, 2200);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanMat = new THREE.MeshPhysicalMaterial({
    color: 0x0e5a8a,
    bumpMap: textures.waterBump,
    bumpScale: 0.35,
    roughness: 0.14,
    metalness: 0.55,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
  });
  const ocean = new THREE.Mesh(oceanGeo, oceanMat);
  ocean.position.set(-870, -0.25, 0);
  scene.add(ocean);

  // Santa Monica Wooden Pier (Driveable & Walkable!)
  const pierLen = 140;
  const pierW = 18;
  const pierX = -465;
  const pierZ = 0;
  const pierMat = new THREE.MeshStandardMaterial({
    map: textures.rooftopWood,
    roughness: 0.8,
  });
  const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(pierLen, 0.7, pierW), pierMat);
  pierDeck.position.set(pierX, 1.45, pierZ);
  pierDeck.castShadow = true;
  pierDeck.receiveShadow = true;
  scene.add(pierDeck);
  decks.push({
    x: pierX,
    z: pierZ,
    yaw: Math.PI / 2,
    width: pierW,
    length: pierLen,
    topY: 1.8,
    thickness: 0.7,
  });

  // Approach ramp onto Santa Monica Pier from beach
  const pierRamp: RampData = {
    x: -386,
    yBase: 0,
    z: 0,
    yaw: -Math.PI / 2,
    width: 18,
    length: 18,
    height: 1.8,
  };
  addStaticRampMesh(scene, ramps, pierRamp, pierMat, pierMat);

  // Pier Pilings + Iconic Ferris Wheel Silhouette at End of Pier
  const pilingMat = new THREE.MeshStandardMaterial({ color: 0x453222, roughness: 0.9 });
  for (let px = -525; px <= -405; px += 20) {
    [-7.5, 7.5].forEach((pz) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.38, 3.6, 8), pilingMat);
      post.position.set(px, 0.2, pz);
      scene.add(post);
    });
  }
  const wheelRing = new THREE.Mesh(
    new THREE.TorusGeometry(13, 0.45, 8, 28),
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.65,
      roughness: 0.35,
    })
  );
  wheelRing.position.set(-518, 17, 6);
  scene.add(wheelRing);

  // 3. Los Angeles / Vinewood Hills & Giant White Hillside Sign (North Horizon)
  const hillMat = new THREE.MeshStandardMaterial({
    color: 0x6c7356,
    roughness: 0.94,
    metalness: 0.02,
  });
  for (let i = 0; i < 18; i++) {
    const h = 42 + (i % 4) * 22;
    const r = 75 + (i % 3) * 28;
    const hill = new THREE.Mesh(new THREE.ConeGeometry(r, h, 9), hillMat);
    hill.scale.set(1.4, 1, 0.95);
    hill.position.set(-520 + i * 68, h * 0.42, -415 - (i % 3) * 35);
    scene.add(hill);
  }
  // Iconic White Hillside Letters Pillars ("L.A. HILLS")
  const signMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xf8fafc,
    emissiveIntensity: 0.25,
    roughness: 0.4,
  });
  [-48, -32, -16, 0, 16, 32, 48].forEach((sx, idx) => {
    const board = new THREE.Mesh(new THREE.BoxGeometry(8.5, 13, 1.4), signMat);
    board.position.set(sx, 48 + (idx % 2) * 1.5, -382);
    scene.add(board);
  });

  // 4. Instanced Realistic 4-Lane LA Boulevards & Zebra Crosswalk Intersections
  const dummy = new THREE.Object3D();

  const segGeo = new THREE.PlaneGeometry(ROAD_WIDTH, BLOCK_SIZE);
  segGeo.rotateX(-Math.PI / 2);
  const segMat = new THREE.MeshStandardMaterial({
    map: textures.roadStraight,
    bumpMap: textures.roadBump,
    bumpScale: 0.04,
    roughness: 0.76,
    metalness: 0.1,
  });

  const roadMatrices: THREE.Matrix4[] = [];
  for (const rx of ROAD_CENTERS) {
    for (const bz of BLOCK_CENTERS) {
      dummy.position.set(rx, 0.02, bz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      roadMatrices.push(dummy.matrix.clone());
    }
  }
  for (const rz of ROAD_CENTERS) {
    for (const bx of BLOCK_CENTERS) {
      dummy.position.set(bx, 0.02, rz);
      dummy.rotation.set(0, Math.PI / 2, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      roadMatrices.push(dummy.matrix.clone());
    }
  }
  const roadInst = new THREE.InstancedMesh(segGeo, segMat, roadMatrices.length);
  roadInst.receiveShadow = true;
  roadMatrices.forEach((m, i) => roadInst.setMatrixAt(i, m));
  roadInst.instanceMatrix.needsUpdate = true;
  roadInst.computeBoundingSphere();
  scene.add(roadInst);

  // Intersections with California Zebra Crosswalks
  const intGeo = new THREE.PlaneGeometry(ROAD_WIDTH, ROAD_WIDTH);
  intGeo.rotateX(-Math.PI / 2);
  const intMat = new THREE.MeshStandardMaterial({
    map: textures.roadIntersection,
    roughness: 0.78,
    metalness: 0.08,
  });
  const intInst = new THREE.InstancedMesh(intGeo, intMat, ROAD_CENTERS.length * ROAD_CENTERS.length);
  intInst.receiveShadow = true;
  let intIdx = 0;
  for (const rx of ROAD_CENTERS) {
    for (const rz of ROAD_CENTERS) {
      dummy.position.set(rx, 0.025, rz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      intInst.setMatrixAt(intIdx++, dummy.matrix);
    }
  }
  intInst.instanceMatrix.needsUpdate = true;
  intInst.computeBoundingSphere();
  scene.add(intInst);

  // Concrete Sidewalk City Blocks (8 x 8 = 64 blocks)
  const swGeo = new THREE.BoxGeometry(BLOCK_SIZE, 0.2, BLOCK_SIZE);
  const swMat = new THREE.MeshStandardMaterial({
    map: textures.sidewalk,
    roughness: 0.84,
    metalness: 0.05,
  });
  const swInst = new THREE.InstancedMesh(swGeo, swMat, BLOCK_CENTERS.length * BLOCK_CENTERS.length);
  swInst.receiveShadow = true;
  let swIdx = 0;
  for (const bx of BLOCK_CENTERS) {
    for (const bz of BLOCK_CENTERS) {
      dummy.position.set(bx, 0.1, bz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      swInst.setMatrixAt(swIdx++, dummy.matrix);
    }
  }
  swInst.instanceMatrix.needsUpdate = true;
  swInst.computeBoundingSphere();
  scene.add(swInst);

  // 5. Realistic Los Angeles Architecture + US Bank Tower + Industrial Container Port
  const buildingMaterials = textures.buildingFacades.map(
    (f) =>
      new THREE.MeshStandardMaterial({
        map: f.albedo,
        emissiveMap: f.emissive,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.0,
        roughness: f.roughness,
        metalness: f.metalness,
      })
  );
  const concreteRoofMat = new THREE.MeshStandardMaterial({
    color: 0x57595d,
    roughness: 0.85,
    metalness: 0.12,
  });
  const usBankCrownMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfde68a,
    emissiveIntensity: 0.2,
    roughness: 0.2,
    metalness: 0.5,
  });

  // Build Iconic US Bank Tower at Downtown Centerpiece (35, -35) — 118m tall!
  buildUsBankTower(scene, buildings, 35, -35, buildingMaterials[1], usBankCrownMat);

  // Populate Remaining City Blocks with Realistic LA Skyscrapers, Plazas, & Port Warehouses
  BLOCK_CENTERS.forEach((bx, ix) => {
    BLOCK_CENTERS.forEach((bz, iz) => {
      // Skip US Bank Tower block (already built) and leave (-35, 35) as Pershing Square Spawn Plaza!
      if (bx === 35 && bz === -35) return;
      if (bx === -35 && bz === 35) return;

      const district = getDistrictAt(bx, bz);
      const isPortDistrict = bx >= 175 && bz >= 175;
      const isCentralCore = Math.abs(bx) <= 110 && Math.abs(bz) <= 110;
      const isCoastal = bx <= -200;

      if (isPortDistrict) {
        // Industrial Warehouse with Walkable Wooden Ledge Roof + Stacked Shipping Containers (Image 4!)
        buildPortWarehouseBlock(scene, buildings, ramps, bx, bz, buildingMaterials[6], textures);
        return;
      }

      // LAPD Central Precinct Plaza at (-105, 35)
      if (bx === -105 && bz === 35) {
        createRealisticBuilding(
          scene,
          buildings,
          bx,
          bz - 8,
          34,
          24,
          22,
          buildingMaterials[7],
          concreteRoofMat,
          district
        );
        return;
      }

      const seed = Math.abs(ix * 11 + iz * 17 + 3);
      if (isCentralCore) {
        // Tall Financial District Glass & Stone Skyscrapers (Images 1 & 7!)
        const h1 = 44 + ((seed * 13) % 48);
        const h2 = 26 + ((seed * 7) % 28);
        const m1 = buildingMaterials[seed % 5];
        const m2 = buildingMaterials[(seed + 2) % 5];
        createRealisticBuilding(scene, buildings, bx - 10, bz - 6, 20, 28, h1, m1, concreteRoofMat, district);
        createRealisticBuilding(scene, buildings, bx + 12, bz + 8, 18, 22, h2, m2, concreteRoofMat, district);
      } else if (isCoastal) {
        // Ocean Ave Mid-Rise Hotels & Commercial Blocks (Image 8!)
        const h = 14 + ((seed * 5) % 18);
        const mat = buildingMaterials[seed % 2 === 0 ? 2 : 5];
        createRealisticBuilding(scene, buildings, bx, bz, 34, 28, h, mat, concreteRoofMat, district);
      } else {
        // Mixed LA Urban Blocks
        const h1 = 18 + ((seed * 9) % 28);
        const h2 = 12 + ((seed * 5) % 14);
        createRealisticBuilding(
          scene,
          buildings,
          bx - 9,
          bz,
          20,
          34,
          h1,
          buildingMaterials[(seed + 1) % buildingMaterials.length],
          concreteRoofMat,
          district
        );
        createRealisticBuilding(
          scene,
          buildings,
          bx + 12,
          bz + 6,
          16,
          22,
          h2,
          buildingMaterials[(seed + 3) % buildingMaterials.length],
          concreteRoofMat,
          district
        );
      }
    });
  });

  // 6. Elevated Concrete Freeway Viaduct / Overpass (like Image 7!) along z = -210
  const overpassMat = new THREE.MeshStandardMaterial({
    color: 0x6b7078,
    roughness: 0.82,
    metalness: 0.1,
  });
  const overpassRoadMat = new THREE.MeshStandardMaterial({
    map: textures.roadStraight,
    roughness: 0.75,
  });
  const viaductDeck = new THREE.Mesh(new THREE.BoxGeometry(220, 1.1, 14), overpassMat);
  viaductDeck.position.set(0, 7.45, -210);
  viaductDeck.castShadow = true;
  viaductDeck.receiveShadow = true;
  scene.add(viaductDeck);

  const viaductTop = new THREE.Mesh(new THREE.PlaneGeometry(13.2, 220), overpassRoadMat);
  viaductTop.rotation.x = -Math.PI / 2;
  viaductTop.rotation.z = Math.PI / 2;
  viaductTop.position.set(0, 8.02, -210);
  scene.add(viaductTop);

  decks.push({
    x: 0,
    z: -210,
    yaw: Math.PI / 2,
    width: 14,
    length: 220,
    topY: 8.0,
    thickness: 1.1,
  });
  for (let px = -95; px <= 95; px += 38) {
    [-4.5, 4.5].forEach((pz) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, 7.4, 12), overpassMat);
      col.position.set(px, 3.7, -210 + pz);
      col.castShadow = true;
      scene.add(col);
    });
  }
  // West & East On-Ramps onto the Elevated Freeway Overpass!
  addStaticRampMesh(
    scene,
    ramps,
    { x: -128, yBase: 0, z: -210, yaw: Math.PI / 2, width: 13.5, length: 36, height: 8.0 },
    overpassRoadMat,
    overpassMat
  );
  addStaticRampMesh(
    scene,
    ramps,
    { x: 128, yBase: 0, z: -210, yaw: -Math.PI / 2, width: 13.5, length: 36, height: 8.0 },
    overpassRoadMat,
    overpassMat
  );

  // 7. Grand Red-and-White Stunt Circuit & Floating Sky-Track in Golden Desert (Images 1 & 4!)
  buildGrandStuntCircuit(scene, ramps, decks, textures);

  // 8. Realistic Curved California Palm Trees (Ocean Ave, Downtown Plazas, Sunset Blvd)
  buildInstancedCaliforniaPalms(scene);

  // 9. Realistic Streetlamps along Boulevards (with Night/Sunset Glow Pools — Image 7!)
  const { streetLampBulbMat, streetLampPoolMat } = buildInstancedStreetLamps(scene, textures);

  // 10. Signature Stunt Launch Ramps inside Downtown LA
  const stuntMat = new THREE.MeshStandardMaterial({
    map: textures.stuntRoad,
    roughness: 0.68,
  });
  const stuntSideMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.55 });
  const cityRamps: RampData[] = [
    { x: 0, yBase: 0, z: -12, yaw: Math.PI, width: 7.5, length: 13, height: 3.4 },
    { x: -280, yBase: 0, z: -45, yaw: Math.PI, width: 8.0, length: 14, height: 3.6 },
    { x: 140, yBase: 0, z: 95, yaw: 0, width: 8.0, length: 14, height: 3.8 },
    { x: 280, yBase: 0, z: 0, yaw: Math.PI / 2, width: 9.5, length: 16, height: 4.5 },
  ];
  cityRamps.forEach((r) => addStaticRampMesh(scene, ramps, r, stuntMat, stuntSideMat));

  return {
    buildings,
    ramps,
    decks,
    buildingMaterials,
    streetLampBulbMat,
    streetLampPoolMat,
    usBankCrownMat,
    oceanMat,
  };
}

function buildUsBankTower(
  scene: THREE.Scene,
  buildings: BuildingAABB[],
  x: number,
  z: number,
  facadeMat: THREE.MeshStandardMaterial,
  crownMat: THREE.MeshStandardMaterial
): void {
  const g = new THREE.Group();
  g.position.set(x, 0.2, z);

  // Lower Stepped Base + Octagonal Main Shaft + Stepped Crown + Illuminated Glass Halo + Helipad!
  const base = new THREE.Mesh(new THREE.BoxGeometry(36, 34, 36), facadeMat);
  base.position.y = 17;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  const midShaft = new THREE.Mesh(new THREE.CylinderGeometry(17.5, 18.8, 56, 8), facadeMat);
  midShaft.rotation.y = Math.PI / 8;
  midShaft.position.y = 62;
  midShaft.castShadow = true;
  g.add(midShaft);

  const upperShaft = new THREE.Mesh(new THREE.CylinderGeometry(14.2, 16.2, 22, 8), facadeMat);
  upperShaft.rotation.y = Math.PI / 8;
  upperShaft.position.y = 101;
  upperShaft.castShadow = true;
  g.add(upperShaft);

  // Iconic US Bank Lit Glass Crown
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(11.8, 13.5, 6.2, 8), crownMat);
  crown.rotation.y = Math.PI / 8;
  crown.position.y = 115.1;
  g.add(crown);

  // Walkable Rooftop Helipad Pad at y = 118.2
  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(11.2, 11.6, 0.6, 16),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.75 })
  );
  pad.position.y = 118.3;
  g.add(pad);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(6.8, 7.5, 24),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 118.62;
  g.add(ring);

  scene.add(g);

  buildings.push({
    minX: x - 18,
    maxX: x + 18,
    minZ: z - 18,
    maxZ: z + 18,
    height: 118.8,
    district: 'Downtown Financial Core',
    walkableRoof: true,
  });
}

function buildPortWarehouseBlock(
  scene: THREE.Scene,
  buildings: BuildingAABB[],
  ramps: RampData[],
  bx: number,
  bz: number,
  warehouseMat: THREE.MeshStandardMaterial,
  textures: ProceduralTextures
): void {
  const whH = 15.5;
  const whW = 28;
  const whD = 22;
  const wx = bx - 4;
  const wz = bz;

  const g = new THREE.Group();
  g.position.set(wx, 0.2, wz);

  const body = new THREE.Mesh(new THREE.BoxGeometry(whW, whH, whD), warehouseMat);
  body.position.y = whH * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Wooden Plank Rooftop Deck (Exact match to Image 4 rooftop!)
  const roofDeck = new THREE.Mesh(
    new THREE.BoxGeometry(whW + 0.4, 0.35, whD + 0.4),
    new THREE.MeshStandardMaterial({ map: textures.rooftopWood, roughness: 0.82 })
  );
  roofDeck.position.y = whH + 0.17;
  roofDeck.receiveShadow = true;
  g.add(roofDeck);

  // Stacked Corrugated Red, Blue & Green Shipping Containers on Roof & Yard (Exact match to Image 4!)
  const containerColors = [0x8b1e1e, 0x1e3a8a, 0x14532d];
  containerColors.forEach((col, i) => {
    const cMat = new THREE.MeshStandardMaterial({
      color: col,
      bumpMap: textures.containerRibs,
      bumpScale: 0.08,
      roughness: 0.62,
      metalness: 0.3,
    });
    const cont = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.7, 6.8), cMat);
    cont.position.set(-7 + i * 3.1, whH + 0.35 + 1.35, -4);
    cont.castShadow = true;
    g.add(cont);
  });

  scene.add(g);

  buildings.push({
    minX: wx - whW * 0.5,
    maxX: wx + whW * 0.5,
    minZ: wz - whD * 0.5,
    maxZ: wz + whD * 0.5,
    height: whH + 0.55,
    district: 'Harbor Container Port',
    walkableRoof: true,
  });

  // Exterior Access Ramp up to the Warehouse Rooftop so players & bikes can ride right onto the roof!
  if (bx === 245 && bz === 175) {
    const roofRampMat = new THREE.MeshStandardMaterial({
      map: textures.rooftopWood,
      roughness: 0.78,
    });
    addStaticRampMesh(
      scene,
      ramps,
      {
        x: wx + whW * 0.5 + 4.2,
        yBase: 0.2,
        z: wz,
        yaw: 0,
        width: 5.8,
        length: 28,
        height: whH + 0.35,
      },
      roofRampMat,
      warehouseMat
    );
  }
}

function buildGrandStuntCircuit(
  scene: THREE.Scene,
  ramps: RampData[],
  decks: WalkableDeck[],
  textures: ProceduralTextures
): void {
  // 1. Looping Curved Red-and-White Stunt Race Circuit across the Golden Desert (Image 4 background!)
  const loopPoints = [
    new THREE.Vector3(345, 0.08, 160),
    new THREE.Vector3(355, 0.08, -110),
    new THREE.Vector3(440, 0.08, -210),
    new THREE.Vector3(585, 0.08, -180),
    new THREE.Vector3(635, 0.08, -20),
    new THREE.Vector3(605, 0.08, 175),
    new THREE.Vector3(465, 0.08, 225),
  ];
  const curve = new THREE.CatmullRomCurve3(loopPoints, true, 'catmullrom', 0.5);
  const divisions = 150;
  const trackHalfW = 9.0;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= divisions; i++) {
    const t = i / divisions;
    const pt = curve.getPointAt(t);
    const tan = curve.getTangentAt(t).normalize();
    const rightX = -tan.z;
    const rightZ = tan.x;

    positions.push(pt.x - rightX * trackHalfW, 0.07, pt.z - rightZ * trackHalfW);
    positions.push(pt.x + rightX * trackHalfW, 0.07, pt.z + rightZ * trackHalfW);

    const vCoord = i * 0.65;
    uvs.push(0, vCoord, 1, vCoord);

    if (i < divisions) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
  }

  const trackGeo = new THREE.BufferGeometry();
  trackGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  trackGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  trackGeo.setIndex(indices);
  trackGeo.computeVertexNormals();

  const trackTex = textures.stuntRoad.clone();
  trackTex.wrapS = THREE.RepeatWrapping;
  trackTex.wrapT = THREE.RepeatWrapping;
  trackTex.needsUpdate = true;

  const trackMesh = new THREE.Mesh(
    trackGeo,
    new THREE.MeshStandardMaterial({
      map: trackTex,
      roughness: 0.72,
      metalness: 0.08,
    })
  );
  trackMesh.receiveShadow = true;
  scene.add(trackMesh);

  // 2. Elevated Red-and-White Sky-Track Jump Bridge next to Port/Downtown (Exact match to Image 1 & Image 4!)
  const stuntMat = new THREE.MeshStandardMaterial({
    map: textures.stuntRoad,
    roughness: 0.68,
  });
  const redSide = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.55 });

  // Entry Launch Ramp climbing onto Elevated Sky-Track
  addStaticRampMesh(
    scene,
    ramps,
    { x: 312, yBase: 0, z: 120, yaw: Math.PI, width: 12, length: 28, height: 10.5 },
    stuntMat,
    redSide
  );

  // Elevated Sky-Bridge Stunt Decks with Jump Gap (just like Image 1!)
  const skyDeckSpecs = [
    { x: 312, z: 94, topY: 10.5, len: 24 },
    { x: 312, z: 56, topY: 10.5, len: 24 }, // 14m mid-air jump gap!
  ];
  skyDeckSpecs.forEach((sd) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(12, 0.9, sd.len), stuntMat);
    mesh.position.set(sd.x, sd.topY - 0.45, sd.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    decks.push({
      x: sd.x,
      z: sd.z,
      yaw: 0,
      width: 12,
      length: sd.len,
      topY: sd.topY,
      thickness: 0.9,
    });
  });

  // Mega Desert Jump Ramps along the Grand Stunt Circuit
  addStaticRampMesh(
    scene,
    ramps,
    { x: 350, yBase: 0, z: 20, yaw: Math.PI, width: 14, length: 20, height: 5.5 },
    stuntMat,
    redSide
  );
  addStaticRampMesh(
    scene,
    ramps,
    { x: 620, yBase: 0, z: 40, yaw: 0, width: 14, length: 20, height: 5.8 },
    stuntMat,
    redSide
  );
}

function addStaticRampMesh(
  scene: THREE.Scene,
  ramps: RampData[],
  r: RampData,
  topMat: THREE.Material,
  sideMat: THREE.Material
): void {
  ramps.push(r);
  const rampGroup = new THREE.Group();
  rampGroup.position.set(r.x, r.yBase, r.z);
  rampGroup.rotation.y = r.yaw;

  const wedgeShape = new THREE.Shape();
  wedgeShape.moveTo(-r.length * 0.5, 0);
  wedgeShape.lineTo(r.length * 0.5, 0);
  wedgeShape.lineTo(r.length * 0.5, r.height);
  wedgeShape.closePath();

  const wedgeGeo = new THREE.ExtrudeGeometry(wedgeShape, {
    depth: r.width,
    bevelEnabled: false,
  });
  wedgeGeo.translate(0, 0, -r.width * 0.5);
  wedgeGeo.rotateY(-Math.PI / 2);

  const mesh = new THREE.Mesh(wedgeGeo, [topMat, sideMat]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  rampGroup.add(mesh);
  scene.add(rampGroup);
}

function createRealisticBuilding(
  scene: THREE.Scene,
  buildings: BuildingAABB[],
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
  facadeMat: THREE.MeshStandardMaterial,
  roofMat: THREE.MeshStandardMaterial,
  district: string
): void {
  const g = new THREE.Group();
  g.position.set(x, 0.2, z);

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), facadeMat);
  body.position.y = h * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Realistic Architectural Parapet Rim & Rooftop HVAC Penthouse
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.65, d + 0.4), roofMat);
  parapet.position.y = h + 0.2;
  g.add(parapet);

  const hvac = new THREE.Mesh(new THREE.BoxGeometry(w * 0.38, 2.2, d * 0.38), roofMat);
  hvac.position.set(w * 0.12, h + 1.1, -d * 0.1);
  hvac.castShadow = true;
  g.add(hvac);

  scene.add(g);

  buildings.push({
    minX: x - w * 0.5,
    maxX: x + w * 0.5,
    minZ: z - d * 0.5,
    maxZ: z + d * 0.5,
    height: h + 0.5,
    district,
    walkableRoof: true,
  });
}

function buildInstancedCaliforniaPalms(scene: THREE.Scene): void {
  const palmSpots: Array<{ x: number; z: number; scale: number; rot: number }> = [];

  // Ocean Ave Coastal Promenade + Downtown Boulevards
  for (let z = -270; z <= 270; z += 26) {
    palmSpots.push({ x: -293, z, scale: 1.08, rot: z * 0.17 });
    palmSpots.push({ x: -267, z, scale: 0.98, rot: z * 0.23 + 1.2 });
  }
  BLOCK_CENTERS.forEach((bx) => {
    BLOCK_CENTERS.forEach((bz) => {
      if (bx > 150 && bz > 150) return; // fewer palms in industrial port
      const corners = [
        [bx - 22.8, bz - 22.8],
        [bx + 22.8, bz + 22.8],
      ];
      corners.forEach(([px, pz], idx) => {
        palmSpots.push({
          x: px,
          z: pz,
          scale: 0.9 + ((Math.abs(bx + bz) + idx) % 4) * 0.1,
          rot: (bx * 0.3 + bz * 0.7 + idx) % (Math.PI * 2),
        });
      });
    });
  });

  // Slightly curved realistic palm trunk
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.36, 8.8, 8);
  trunkGeo.translate(0, 4.4, 0);
  const posAttr = trunkGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const py = posAttr.getY(i);
    const bend = Math.pow(py / 8.8, 2) * 0.65;
    posAttr.setX(i, posAttr.getX(i) + bend);
  }
  trunkGeo.computeVertexNormals();

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6e503b, roughness: 0.92 });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, palmSpots.length);
  trunks.castShadow = true;

  // Lush Arching Multi-Blade Palm Canopy merged into a single instanced geometry!
  const frondMat = new THREE.MeshStandardMaterial({
    color: 0x2f6f3e,
    roughness: 0.68,
    side: THREE.DoubleSide,
  });

  const frondBlade = new THREE.PlaneGeometry(0.95, 3.6, 1, 4);
  frondBlade.translate(0, 1.8, 0);
  const fPos = frondBlade.attributes.position;
  for (let i = 0; i < fPos.count; i++) {
    const fy = fPos.getY(i);
    const t = fy / 3.6;
    fPos.setZ(i, -Math.pow(t, 2) * 1.15); // graceful downward arch!
    fPos.setX(i, fPos.getX(i) * (1 - Math.abs(t - 0.45) * 0.85)); // leaf taper!
  }
  frondBlade.rotateX(Math.PI * 0.38);

  // Merge 7 rotated fronds at crown (0.65, 8.75, 0)
  const mergedPositions: number[] = [];
  const mergedNormals: number[] = [];
  const mergedIndices: number[] = [];
  const numFronds = 7;
  const tempMat = new THREE.Matrix4();
  const tempVec = new THREE.Vector3();
  const baseIdx = frondBlade.getIndex()!;
  const basePos = frondBlade.attributes.position;
  frondBlade.computeVertexNormals();
  const baseNorm = frondBlade.attributes.normal;

  for (let f = 0; f < numFronds; f++) {
    const ang = (f / numFronds) * Math.PI * 2;
    tempMat.makeRotationY(ang);
    const vOffset = f * basePos.count;
    for (let v = 0; v < basePos.count; v++) {
      tempVec.fromBufferAttribute(basePos, v).applyMatrix4(tempMat);
      mergedPositions.push(tempVec.x + 0.65, tempVec.y + 8.7, tempVec.z);
      tempVec.fromBufferAttribute(baseNorm, v).transformDirection(tempMat);
      mergedNormals.push(tempVec.x, tempVec.y, tempVec.z);
    }
    for (let k = 0; k < baseIdx.count; k++) {
      mergedIndices.push(baseIdx.getX(k) + vOffset);
    }
  }
  const crownGeo = new THREE.BufferGeometry();
  crownGeo.setAttribute('position', new THREE.Float32BufferAttribute(mergedPositions, 3));
  crownGeo.setAttribute('normal', new THREE.Float32BufferAttribute(mergedNormals, 3));
  crownGeo.setIndex(mergedIndices);

  const crowns = new THREE.InstancedMesh(crownGeo, frondMat, palmSpots.length);
  crowns.castShadow = true;

  const dummy = new THREE.Object3D();
  palmSpots.forEach((p, i) => {
    dummy.position.set(p.x, p.x < -260 ? 0.02 : 0.2, p.z);
    dummy.rotation.set(0, p.rot, 0);
    dummy.scale.setScalar(p.scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    crowns.setMatrixAt(i, dummy.matrix);
  });
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  trunks.computeBoundingSphere();
  crowns.computeBoundingSphere();
  scene.add(trunks, crowns);
}

function buildInstancedStreetLamps(
  scene: THREE.Scene,
  textures: ProceduralTextures
): {
  streetLampBulbMat: THREE.MeshStandardMaterial;
  streetLampPoolMat: THREE.MeshBasicMaterial;
} {
  const lampSpots: Array<{ x: number; z: number; rot: number }> = [];
  for (const rx of [-210, -140, -70, 0, 70, 140, 210]) {
    for (const bz of BLOCK_CENTERS) {
      lampSpots.push({ x: rx - 10.6, z: bz, rot: 0 });
      lampSpots.push({ x: rx + 10.6, z: bz, rot: Math.PI });
    }
  }

  const poleMat = new THREE.MeshStandardMaterial({
    color: 0x3f4652,
    roughness: 0.45,
    metalness: 0.75,
  });
  const streetLampBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfbbf24,
    emissiveIntensity: 0.0,
  });
  const streetLampPoolMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    color: 0xfde68a,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    opacity: 0.0,
  });

  const poleGeo = new THREE.CylinderGeometry(0.09, 0.14, 7.6, 8);
  poleGeo.translate(0, 3.8, 0);
  const poles = new THREE.InstancedMesh(poleGeo, poleMat, lampSpots.length);

  const bulbGeo = new THREE.BoxGeometry(1.4, 0.16, 0.36);
  bulbGeo.translate(0.65, 7.55, 0);
  const bulbs = new THREE.InstancedMesh(bulbGeo, streetLampBulbMat, lampSpots.length);

  const poolGeo = new THREE.PlaneGeometry(11, 11);
  poolGeo.rotateX(-Math.PI / 2);
  poolGeo.translate(2.5, 0.04, 0);
  const pools = new THREE.InstancedMesh(poolGeo, streetLampPoolMat, lampSpots.length);

  const dummy = new THREE.Object3D();
  lampSpots.forEach((s, i) => {
    dummy.position.set(s.x, 0.2, s.z);
    dummy.rotation.set(0, s.rot, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poles.setMatrixAt(i, dummy.matrix);
    bulbs.setMatrixAt(i, dummy.matrix);
    pools.setMatrixAt(i, dummy.matrix);
  });
  [poles, bulbs, pools].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
    scene.add(m);
  });

  return { streetLampBulbMat, streetLampPoolMat };
}
