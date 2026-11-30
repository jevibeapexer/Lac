import * as THREE from 'three';
import { ProceduralTextures } from './textures';
import { BuildingAABB, PlacedBuilderProp, RampData, TimeOfDay, WalkableDeck } from './types';

// 15 x 15 Major Urban Boulevards (-980m to +980m = ~2km x 2km dense city core)
// inside a 5,000m x 5,000m (25 sq km) seamless open world!
export const ROAD_STEP = 140;
export const ROAD_CENTERS = [
  -980, -840, -700, -560, -420, -280, -140, 0, 140, 280, 420, 560, 700, 840, 980,
];
export const BLOCK_CENTERS = [
  -910, -770, -630, -490, -350, -210, -70, 70, 210, 350, 490, 630, 770, 910,
];
export const ROAD_WIDTH = 24;
export const BLOCK_SIZE = 116;
export const WORLD_BOUND = 2480;

// O(1) Spatial Hash Grid for ultra-fast collision & raycast queries across 25 sq km!
export class SpatialBuildingGrid {
  private cellSize = 140;
  private buckets = new Map<number, BuildingAABB[]>();
  private resultBuf: BuildingAABB[] = [];
  private seenStamp = new Int32Array(4096);
  private currentStamp = 1;
  public all: BuildingAABB[] = [];

  private key(cx: number, cz: number): number {
    return ((cx + 512) << 12) | ((cz + 512) & 0xfff);
  }

  public insert(b: BuildingAABB): number {
    const idx = this.all.length;
    this.all.push(b);
    if (idx >= this.seenStamp.length) {
      const next = new Int32Array(this.seenStamp.length * 2);
      next.set(this.seenStamp);
      this.seenStamp = next;
    }
    const minCX = Math.floor(b.minX / this.cellSize);
    const maxCX = Math.floor(b.maxX / this.cellSize);
    const minCZ = Math.floor(b.minZ / this.cellSize);
    const maxCZ = Math.floor(b.maxZ / this.cellSize);
    for (let cx = minCX; cx <= maxCX; cx++) {
      for (let cz = minCZ; cz <= maxCZ; cz++) {
        const k = this.key(cx, cz);
        let arr = this.buckets.get(k);
        if (!arr) {
          arr = [];
          this.buckets.set(k, arr);
        }
        arr.push(b);
      }
    }
    return idx;
  }

  public queryNear(x: number, z: number, radius: number): BuildingAABB[] {
    this.resultBuf.length = 0;
    this.currentStamp = (this.currentStamp + 1) & 0x7fffffff || 1;
    const minCX = Math.floor((x - radius) / this.cellSize);
    const maxCX = Math.floor((x + radius) / this.cellSize);
    const minCZ = Math.floor((z - radius) / this.cellSize);
    const maxCZ = Math.floor((z + radius) / this.cellSize);
    for (let cx = minCX; cx <= maxCX; cx++) {
      for (let cz = minCZ; cz <= maxCZ; cz++) {
        const arr = this.buckets.get(this.key(cx, cz));
        if (!arr) continue;
        for (let i = 0; i < arr.length; i++) {
          this.resultBuf.push(arr[i]);
        }
      }
    }
    return this.resultBuf;
  }
}

export interface WorldBuildResult {
  buildings: BuildingAABB[];
  spatialGrid: SpatialBuildingGrid;
  ramps: RampData[];
  decks: WalkableDeck[];
  buildingMaterials: THREE.MeshLambertMaterial[];
  streetLampBulbMat: THREE.MeshBasicMaterial;
  streetLampPoolMat: THREE.MeshBasicMaterial;
  usBankCrownMat: THREE.MeshBasicMaterial;
  oceanMat: THREE.MeshPhongMaterial;
}

export function getDistrictAt(x: number, z: number): string {
  if (x < -1050) return 'Santa Monica Beach & Pier';
  if (x > 1050 && z < 380) return 'LAX Runway & Mojave Stunt Autodrome';
  if (x > 520 && z > 480) return 'San Pedro Harbor Container Port';
  if (z < -1020) return 'Vinewood Hills & Observatory';
  if (Math.abs(x + 52) < 28 && Math.abs(z - 52) < 24) return 'LAC Luxury Showroom Garage';
  if (Math.abs(x) < 280 && Math.abs(z) < 280) return 'Downtown Financial Core';
  if (z > 320) return 'South Central Brownstone District';
  if (x < -420) return 'Sunset & Ocean Boulevard';
  return 'Mid-Wilshire Los Angeles';
}

export function getSurfaceHeightAt(
  x: number,
  z: number,
  currentY: number,
  ramps: RampData[],
  decks: WalkableDeck[],
  spatialGrid: SpatialBuildingGrid,
  placedProps: PlacedBuilderProp[]
): number {
  let bestY = 0.02;

  // Urban sidewalk elevation (0.18m curb) when inside a city block, except inside Walk-In Garage!
  if (x >= -992 && x <= 992 && z >= -992 && z <= 992) {
    const inGarageArea = x >= -82 && x <= -18 && z >= 22 && z <= 82;
    if (inGarageArea) {
      bestY = 0.06;
    } else {
      const remX = Math.abs(((x % ROAD_STEP) + ROAD_STEP) % ROAD_STEP);
      const remZ = Math.abs(((z % ROAD_STEP) + ROAD_STEP) % ROAD_STEP);
      const distRoadX = Math.min(remX, ROAD_STEP - remX);
      const distRoadZ = Math.min(remZ, ROAD_STEP - remZ);
      if (distRoadX > ROAD_WIDTH * 0.5 && distRoadZ > ROAD_WIDTH * 0.5) {
        bestY = 0.18;
      }
    }
  } else if (x < -1620) {
    bestY = -0.35; // Pacific Ocean water level
  }

  // Static Ramps
  for (let i = 0; i < ramps.length; i++) {
    const r = ramps[i];
    if (Math.abs(x - r.x) > r.length + r.width || Math.abs(z - r.z) > r.length + r.width) continue;
    const dx = x - r.x;
    const dz = z - r.z;
    const cos = Math.cos(-r.yaw);
    const sin = Math.sin(-r.yaw);
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;
    if (Math.abs(lx) <= r.width * 0.5 && Math.abs(lz) <= r.length * 0.5) {
      const t = THREE.MathUtils.clamp((lz + r.length * 0.5) / r.length, 0, 1);
      const h = r.yBase + t * r.height;
      if (currentY + 2.0 >= h && h > bestY) {
        bestY = h;
      }
    }
  }

  // Elevated Walkable Decks (Freeway Viaduct, Multi-Level Parking Decks, Pier, Sky-Bridges)
  for (let i = 0; i < decks.length; i++) {
    const d = decks[i];
    if (Math.abs(x - d.x) > d.length + d.width || Math.abs(z - d.z) > d.length + d.width) continue;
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

  // Walkable Building Rooftops (O(1) spatial grid lookup!)
  const nearby = spatialGrid.queryNear(x, z, 2);
  for (let i = 0; i < nearby.length; i++) {
    const b = nearby[i];
    if (!b.walkableRoof) continue;
    if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ) {
      if (currentY + 1.5 >= b.height && b.height > bestY) {
        bestY = b.height;
      }
    }
  }

  // User-Placed Sandbox Map Builder Props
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

export function applyWorldTimeOfDay(world: WorldBuildResult, tod: TimeOfDay): void {
  const isNight = tod === 'night';
  const isSunset = tod === 'sunset';

  world.buildingMaterials.forEach((mat) => {
    mat.emissiveIntensity = isNight ? 0.85 : isSunset ? 0.25 : 0.0;
  });

  world.usBankCrownMat.color.setHex(isNight ? 0xfef08a : isSunset ? 0xfde68a : 0xe2e8f0);
  world.streetLampBulbMat.color.setHex(isNight ? 0xfef08a : isSunset ? 0xfde68a : 0x94a3b8);
  world.streetLampPoolMat.opacity = isNight ? 0.36 : isSunset ? 0.14 : 0.0;
  world.oceanMat.color.setHex(isNight ? 0x071d36 : isSunset ? 0x134e6f : 0x0c598c);
}

// ============================================================================
// MASSIVE 5,000m x 5,000m NON-BLOCKY LOS ANGELES BUILDER (BATCHED INSTANCED!)
// ============================================================================
export function buildLosAngelesWorld(
  scene: THREE.Scene,
  textures: ProceduralTextures
): WorldBuildResult {
  const spatialGrid = new SpatialBuildingGrid();
  const ramps: RampData[] = [];
  const decks: WalkableDeck[] = [];

  const registerBuilding = (b: BuildingAABB) => {
    spatialGrid.insert(b);
  };

  // 1. Colossal 5,600m x 5,600m California Terrain Base + Pacific Ocean + Vinewood Grasslands
  const sandGeo = new THREE.PlaneGeometry(5800, 5800);
  sandGeo.rotateX(-Math.PI / 2);
  const sandGround = new THREE.Mesh(
    sandGeo,
    new THREE.MeshLambertMaterial({ map: textures.sand })
  );
  sandGround.position.y = -0.04;
  scene.add(sandGround);

  // North Vinewood Hills Grass Apron
  const northGrass = new THREE.Mesh(
    new THREE.PlaneGeometry(4200, 1800),
    new THREE.MeshLambertMaterial({ map: textures.grass })
  );
  northGrass.rotation.x = -Math.PI / 2;
  northGrass.position.set(0, -0.02, -1900);
  scene.add(northGrass);

  // Urban Asphalt Base under the 2km x 2km Metropolis Grid (-995..995)
  const cityBase = new THREE.Mesh(
    new THREE.PlaneGeometry(1996, 1996),
    new THREE.MeshLambertMaterial({ color: 0x25282e })
  );
  cityBase.rotation.x = -Math.PI / 2;
  cityBase.position.y = 0.005;
  cityBase.receiveShadow = true;
  scene.add(cityBase);

  // 2. Shimmering Pacific Ocean (West Coast x < -1620) & Long Santa Monica Pier
  const oceanMat = new THREE.MeshPhongMaterial({
    color: 0x0c598c,
    map: textures.waterWave,
    specular: 0x38bdf8,
    shininess: 65,
  });
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(1800, 5800), oceanMat);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.set(-2520, -0.28, 0);
  scene.add(ocean);

  buildSantaMonicaCoastAndPier(scene, ramps, decks, textures);

  // 3. Walk-In 6-Bay LAC Luxury Showroom Garage HQ at (-52, 52) — Exact Match to Screenshot 9!
  buildWalkInShowroomGarage(scene, registerBuilding, decks, textures);

  // 4. Batched 4-Lane LA Boulevards, Intersections, Sidewalks & Cross-Country Highways
  buildMetropolisRoadNetwork(scene, textures);

  // 5. Non-Blocky Multi-Tiered Architectural City (Cylindrical Towers, Stepped Setbacks, Cornices, Balconies!)
  const buildingMaterials = textures.buildingFacades.map(
    (f) =>
      new THREE.MeshLambertMaterial({
        map: f.albedo,
        emissiveMap: f.emissive,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.0,
      })
  );
  const usBankCrownMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });

  // Signature Landmarks
  buildUsBankTower(scene, registerBuilding, 70, -70, buildingMaterials[1], usBankCrownMat);
  buildBonaventureCylinderComplex(scene, registerBuilding, -70, -70, buildingMaterials[3]);
  buildMultiLevelParkingGarage(scene, ramps, decks, -70, 210, textures);

  // Populate all 196 Urban Superblocks with Batched Multi-Tier Non-Blocky Architecture!
  buildBatchedCityArchitecture(
    scene,
    registerBuilding,
    ramps,
    buildingMaterials,
    textures
  );

  // 6. 1.9 km Elevated Cross-City Freeway Viaduct & Arched Pylons (z = -350)
  buildElevatedFreewayViaduct(scene, ramps, decks, textures);

  // 7. Vinewood Hills, Mountain Range & Domed Griffith Observatory (North z < -1050)
  buildVinewoodHillsAndObservatory(scene, registerBuilding, ramps, decks, textures);

  // 8. LAX Dual-Runway International Airport & Mojave Grand Stunt Autodrome (East x > 1050)
  buildLaxAirportAndStuntAutodrome(scene, registerBuilding, ramps, decks, textures);

  // 9. Batched Cantilevered LA Traffic Signal Gantries, Leafy Street Trees, Palms & Streetlamps
  buildInstancedVegetation(scene);
  const { streetLampBulbMat, streetLampPoolMat } = buildStreetFurnitureAndSignals(
    scene,
    textures
  );

  return {
    buildings: spatialGrid.all,
    spatialGrid,
    ramps,
    decks,
    buildingMaterials,
    streetLampBulbMat,
    streetLampPoolMat,
    usBankCrownMat,
    oceanMat,
  };
}

// ============================================================================
// WALK-IN 6-BAY LAC LUXURY SHOWROOM GARAGE (SCREENSHOT 9!)
// ============================================================================
function buildWalkInShowroomGarage(
  scene: THREE.Scene,
  registerBuilding: (b: BuildingAABB) => void,
  decks: WalkableDeck[],
  textures: ProceduralTextures
): void {
  const gx = -52;
  const gz = 52;
  const gw = 38;
  const gd = 30;
  const gh = 6.4;

  const g = new THREE.Group();
  g.position.set(gx, 0, gz);

  const wallMat = new THREE.MeshLambertMaterial({ color: 0xcbd5e1 });
  const exteriorMat = new THREE.MeshLambertMaterial({ color: 0x334155 });
  const pillarMat = new THREE.MeshLambertMaterial({ color: 0x475569 });
  const boardMat = new THREE.MeshLambertMaterial({ color: 0x0f172a });
  const lightPanelMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });

  // Polished tiled concrete showroom floor + smooth driveway apron to x=0 and z=0 boulevards!
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(gw + 28, gd + 28),
    new THREE.MeshLambertMaterial({ map: textures.garageFloor })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(10, 0.055, -10);
  floor.receiveShadow = true;
  g.add(floor);

  // Roof slab (also walkable from outside!)
  const roof = new THREE.Mesh(new THREE.BoxGeometry(gw + 1.2, 0.7, gd + 1.2), exteriorMat);
  roof.position.set(0, gh + 0.35, 0);
  g.add(roof);
  decks.push({
    x: gx,
    z: gz,
    yaw: 0,
    width: gw + 1.2,
    length: gd + 1.2,
    topY: gh + 0.7,
    thickness: 0.7,
  });

  // Glowing Rectangular Ceiling Light Panels inside Garage (Exact Screenshot 9 ceiling!)
  for (let lx = -12; lx <= 12; lx += 8) {
    for (let lz = -9; lz <= 9; lz += 9) {
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 2.2), lightPanelMat);
      panel.rotation.x = Math.PI / 2;
      panel.position.set(lx, gh - 0.04, lz);
      g.add(panel);
    }
  }

  // Solid West Back Wall (x = gx - gw/2) + Spec Display Boards on wall!
  const westWall = new THREE.Mesh(new THREE.BoxGeometry(0.8, gh, gd), wallMat);
  westWall.position.set(-gw * 0.5, gh * 0.5, 0);
  g.add(westWall);
  registerBuilding({
    minX: gx - gw * 0.5 - 0.5,
    maxX: gx - gw * 0.5 + 0.5,
    minZ: gz - gd * 0.5,
    maxZ: gz + gd * 0.5,
    height: gh,
    district: 'LAC Luxury Showroom Garage',
  });

  // Solid South Wall (z = gz + gd/2)
  const southWall = new THREE.Mesh(new THREE.BoxGeometry(gw, gh, 0.8), wallMat);
  southWall.position.set(0, gh * 0.5, gd * 0.5);
  g.add(southWall);
  registerBuilding({
    minX: gx - gw * 0.5,
    maxX: gx + gw * 0.5,
    minZ: gz + gd * 0.5 - 0.5,
    maxZ: gz + gd * 0.5 + 0.5,
    height: gh,
    district: 'LAC Luxury Showroom Garage',
  });

  // North Wall with wide-open Roll-Up Door Header (drive straight out to z = 0 Sunset Blvd!)
  const northHeader = new THREE.Mesh(new THREE.BoxGeometry(gw, 1.4, 0.8), exteriorMat);
  northHeader.position.set(0, gh - 0.7, -gd * 0.5);
  g.add(northHeader);

  // East Front Header facing Central Blvd (x = 0) — Huge 34m open showroom portal!
  const eastHeader = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.4, gd), exteriorMat);
  eastHeader.position.set(gw * 0.5, gh - 0.7, 0);
  g.add(eastHeader);

  // Corner Structural Columns
  [
    [gw * 0.5, -gd * 0.5],
    [gw * 0.5, gd * 0.5],
    [-gw * 0.5, -gd * 0.5],
  ].forEach(([cx, cz]) => {
    const col = new THREE.Mesh(new THREE.BoxGeometry(1.1, gh, 1.1), pillarMat);
    col.position.set(cx, gh * 0.5, cz);
    g.add(col);
  });

  // Black Vehicle Spec Boards on West & South Interior Walls (Screenshot 9 detail!)
  [-9, 0, 9].forEach((bz) => {
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.4, 3.6), boardMat);
    board.position.set(-gw * 0.5 + 0.46, 3.6, bz);
    g.add(board);
  });

  scene.add(g);
}

// ============================================================================
// METROPOLIS ROAD NETWORK & ARTERIAL HIGHWAYS
// ============================================================================
function buildMetropolisRoadNetwork(
  scene: THREE.Scene,
  textures: ProceduralTextures
): void {
  const dummy = new THREE.Object3D();

  // 1. 4-Lane Boulevard Segments across 15 x 15 Grid (420 instanced segments = 1 draw call!)
  const segGeo = new THREE.PlaneGeometry(ROAD_WIDTH, BLOCK_SIZE);
  segGeo.rotateX(-Math.PI / 2);
  const segMat = new THREE.MeshLambertMaterial({ map: textures.roadStraight });

  const roadMats: THREE.Matrix4[] = [];
  for (const rx of ROAD_CENTERS) {
    for (const bz of BLOCK_CENTERS) {
      dummy.position.set(rx, 0.02, bz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      roadMats.push(dummy.matrix.clone());
    }
  }
  for (const rz of ROAD_CENTERS) {
    for (const bx of BLOCK_CENTERS) {
      dummy.position.set(bx, 0.02, rz);
      dummy.rotation.set(0, Math.PI / 2, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      roadMats.push(dummy.matrix.clone());
    }
  }

  // Add Long Cross-Country Arterial Highways (Coast Hwy, LAX Hwy, Vinewood Hwy, Port Hwy)
  for (let hx = -1560; hx <= -1040; hx += BLOCK_SIZE) {
    dummy.position.set(hx, 0.025, 0);
    dummy.rotation.set(0, Math.PI / 2, 0);
    dummy.updateMatrix();
    roadMats.push(dummy.matrix.clone());
  }
  for (let hx = 1040; hx <= 2200; hx += BLOCK_SIZE) {
    dummy.position.set(hx, 0.025, 0);
    dummy.rotation.set(0, Math.PI / 2, 0);
    dummy.updateMatrix();
    roadMats.push(dummy.matrix.clone());
  }
  for (let hz = -2050; hz <= -1040; hz += BLOCK_SIZE) {
    dummy.position.set(0, 0.025, hz);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    roadMats.push(dummy.matrix.clone());
  }

  const roadInst = new THREE.InstancedMesh(segGeo, segMat, roadMats.length);
  roadInst.receiveShadow = true;
  roadMats.forEach((m, i) => roadInst.setMatrixAt(i, m));
  roadInst.instanceMatrix.needsUpdate = true;
  roadInst.computeBoundingSphere();
  scene.add(roadInst);

  // 2. Zebra Crosswalk Intersections (225 intersections = 1 draw call!)
  const intGeo = new THREE.PlaneGeometry(ROAD_WIDTH, ROAD_WIDTH);
  intGeo.rotateX(-Math.PI / 2);
  const intInst = new THREE.InstancedMesh(
    intGeo,
    new THREE.MeshLambertMaterial({ map: textures.roadIntersection }),
    ROAD_CENTERS.length * ROAD_CENTERS.length
  );
  let idx = 0;
  for (const rx of ROAD_CENTERS) {
    for (const rz of ROAD_CENTERS) {
      dummy.position.set(rx, 0.026, rz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      intInst.setMatrixAt(idx++, dummy.matrix);
    }
  }
  intInst.instanceMatrix.needsUpdate = true;
  intInst.computeBoundingSphere();
  scene.add(intInst);

  // 3. Concrete Sidewalk Superblocks (195 blocks = 1 draw call!)
  const swGeo = new THREE.BoxGeometry(BLOCK_SIZE, 0.18, BLOCK_SIZE);
  const swInst = new THREE.InstancedMesh(
    swGeo,
    new THREE.MeshLambertMaterial({ map: textures.sidewalk }),
    BLOCK_CENTERS.length * BLOCK_CENTERS.length
  );
  swInst.receiveShadow = true;
  let swIdx = 0;
  for (const bx of BLOCK_CENTERS) {
    for (const bz of BLOCK_CENTERS) {
      // Skip garage block (-70, 70) so driveway is flush!
      if (bx === -70 && bz === 70) {
        dummy.position.set(0, -10, 0);
        dummy.scale.setScalar(0.001);
      } else {
        dummy.position.set(bx, 0.09, bz);
        dummy.scale.set(1, 1, 1);
      }
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      swInst.setMatrixAt(swIdx++, dummy.matrix);
    }
  }
  swInst.instanceMatrix.needsUpdate = true;
  swInst.computeBoundingSphere();
  scene.add(swInst);
}

// ============================================================================
// NON-BLOCKY MULTI-TIER ARCHITECTURAL CITY (STEPPED, CYLINDRICAL, OCTAGONAL!)
// ============================================================================
function buildBatchedCityArchitecture(
  scene: THREE.Scene,
  registerBuilding: (b: BuildingAABB) => void,
  ramps: RampData[],
  buildingMaterials: THREE.MeshLambertMaterial[],
  textures: ProceduralTextures
): void {
  // Collect instance transforms per architectural geometry & style so 1,200+ sculpted building tiers
  // draw in <20 GPU calls!
  const boxStyleBuckets: THREE.Matrix4[][] = buildingMaterials.map(() => []);
  const cylStyleBuckets: THREE.Matrix4[][] = [0, 3].map(() => []);
  const octStyleBuckets: THREE.Matrix4[][] = [1, 4].map(() => []);
  const corniceMatrices: THREE.Matrix4[] = [];
  const canopyMatrices: THREE.Matrix4[] = [];
  const balconyMatrices: THREE.Matrix4[] = [];
  const spireMatrices: THREE.Matrix4[] = [];
  const containerBuckets: THREE.Matrix4[][] = [[], [], [], []];

  const dummy = new THREE.Object3D();
  const pushMat = (
    arr: THREE.Matrix4[],
    px: number,
    py: number,
    pz: number,
    sx: number,
    sy: number,
    sz: number,
    ry = 0
  ) => {
    dummy.position.set(px, py, pz);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    arr.push(dummy.matrix.clone());
  };

  BLOCK_CENTERS.forEach((bx, ix) => {
    BLOCK_CENTERS.forEach((bz, iz) => {
      // Skip reserved landmark blocks:
      // (-70, 70) = Walk-In Garage HQ, (70, -70) = US Bank Tower,
      // (-70, -70) = Bonaventure Cylinders, (-70, 210) = 4-Story Parking Structure
      if (
        (bx === -70 && bz === 70) ||
        (bx === 70 && bz === -70) ||
        (bx === -70 && bz === -70) ||
        (bx === -70 && bz === 210)
      ) {
        return;
      }

      // Leave (-210, 70) & (70, 70) partially open as Pershing Park & LAPD Civic Plaza
      const district = getDistrictAt(bx, bz);
      const distCenter = Math.hypot(bx, bz);
      const isPort = bx >= 490 && bz >= 490;

      if (isPort) {
        // San Pedro Harbor Container Yards & Walkable Rooftop Warehouses!
        const whW = 46;
        const whD = 34;
        const whH = 16;
        const wx = bx - 16;
        const wz = bz;
        pushMat(boxStyleBuckets[6], wx, 0.18 + whH * 0.5, wz, whW, whH, whD);
        pushMat(corniceMatrices, wx, 0.18 + whH + 0.35, wz, whW + 1.2, 0.7, whD + 1.2);
        registerBuilding({
          minX: wx - whW * 0.5,
          maxX: wx + whW * 0.5,
          minZ: wz - whD * 0.5,
          maxZ: wz + whD * 0.5,
          height: whH + 0.85,
          district,
          walkableRoof: true,
        });

        // Stacked Shipping Containers in Yard
        for (let c = 0; c < 6; c++) {
          const cx = bx + 24 + (c % 2) * 8;
          const cz = bz - 28 + Math.floor(c / 2) * 22;
          const stack = 1 + ((ix + iz + c) % 3);
          for (let s = 0; s < stack; s++) {
            pushMat(
              containerBuckets[(c + s) % 4],
              cx,
              0.18 + 1.45 + s * 2.9,
              cz,
              2.8,
              2.9,
              7.4,
              (c % 2) * 0.04
            );
          }
          registerBuilding({
            minX: cx - 1.5,
            maxX: cx + 1.5,
            minZ: cz - 3.8,
            maxZ: cz + 3.8,
            height: 0.18 + stack * 2.9,
            district,
            walkableRoof: true,
          });
        }

        // Exterior Rooftop Access Ramp on key warehouse block (490, 490)
        if (bx === 490 && bz === 490) {
          const woodMat = new THREE.MeshLambertMaterial({ map: textures.rooftopWood });
          addStaticRampMesh(
            scene,
            ramps,
            {
              x: wx + whW * 0.5 + 4.5,
              yBase: 0.18,
              z: wz,
              yaw: 0,
              width: 6.5,
              length: 34,
              height: whH + 0.7,
            },
            woodMat,
            woodMat
          );
        }
        return;
      }

      // Subdivide each 116m x 116m superblock into 2–3 architectural complexes with courtyards & alleys!
      const subPlots = [
        { ox: -27, oz: -26, maxW: 40, maxD: 42, seed: ix * 31 + iz * 17 + 5 },
        { ox: 27, oz: -24, maxW: 38, maxD: 40, seed: ix * 19 + iz * 29 + 11 },
        { ox: 0, oz: 28, maxW: 76, maxD: 34, seed: ix * 23 + iz * 41 + 19 },
      ];

      subPlots.forEach((sp, sIdx) => {
        // Leave lush open plazas in select downtown blocks
        if ((sp.seed + sIdx) % 9 === 0 && distCenter > 220) return;

        const px = bx + sp.ox;
        const pz = bz + sp.oz;
        // Skip buildings overlapping the z = -350 Elevated Freeway corridor!
        if (Math.abs(pz - -350) < 26) return;

        const archType = Math.abs(sp.seed) % 5;
        const isDowntown = distCenter < 430;
        const baseH = isDowntown
          ? 42 + (Math.abs(sp.seed * 13) % 78)
          : distCenter < 760
          ? 20 + (Math.abs(sp.seed * 11) % 34)
          : 12 + (Math.abs(sp.seed * 7) % 18);

        const w = sp.maxW * (0.78 + ((sp.seed & 3) * 0.05));
        const d = sp.maxD * (0.78 + (((sp.seed >> 2) & 3) * 0.05));

        if (archType === 0 && isDowntown) {
          // TYPE A: Smooth Cylindrical Curved Curtain-Wall Skyscraper on Sculpted Podium!
          const podiumH = 8.5;
          const radius = Math.min(w, d) * 0.44;
          pushMat(boxStyleBuckets[4], px, 0.18 + podiumH * 0.5, pz, w, podiumH, d);
          pushMat(corniceMatrices, px, 0.18 + podiumH + 0.35, pz, w + 1.4, 0.7, d + 1.4);
          pushMat(
            cylStyleBuckets[sp.seed % 2],
            px,
            0.18 + podiumH + (baseH - podiumH) * 0.5,
            pz,
            radius,
            baseH - podiumH,
            radius
          );
          // Rooftop Helipad Crown & Spire
          pushMat(spireMatrices, px, 0.18 + baseH + 7, pz, 0.45, 14, 0.45);
          registerBuilding({
            minX: px - w * 0.5,
            maxX: px + w * 0.5,
            minZ: pz - d * 0.5,
            maxZ: pz + d * 0.5,
            height: baseH + 0.5,
            district,
            walkableRoof: true,
          });
        } else if (archType === 1 && distCenter < 680) {
          // TYPE B: Chamfered Octagonal Tapered Art-Deco Skyscraper (3-Tier Setbacks + Spire!)
          const h1 = baseH * 0.22;
          const h2 = baseH * 0.52;
          const h3 = baseH * 0.26;
          const r2 = Math.min(w, d) * 0.46;
          const r3 = r2 * 0.76;
          pushMat(boxStyleBuckets[1], px, 0.18 + h1 * 0.5, pz, w, h1, d);
          pushMat(corniceMatrices, px, 0.18 + h1, pz, w + 1.4, 0.75, d + 1.4);
          pushMat(octStyleBuckets[sp.seed % 2], px, 0.18 + h1 + h2 * 0.5, pz, r2, h2, r2, Math.PI / 8);
          pushMat(
            octStyleBuckets[sp.seed % 2],
            px,
            0.18 + h1 + h2 + h3 * 0.5,
            pz,
            r3,
            h3,
            r3,
            Math.PI / 8
          );
          pushMat(spireMatrices, px, 0.18 + baseH + 6, pz, 0.4, 12, 0.4);
          registerBuilding({
            minX: px - w * 0.5,
            maxX: px + w * 0.5,
            minZ: pz - d * 0.5,
            maxZ: pz + d * 0.5,
            height: baseH + 0.5,
            district,
            walkableRoof: true,
          });
        } else if (archType === 2) {
          // TYPE C: LA Brick Brownstone / Mid-Rise with Cornices, Entrance Canopy & 3D Balconies (Screenshot 7!)
          const styleIdx = bz > 200 ? 2 : 5;
          const podiumH = 5.2;
          const upperH = Math.max(10, baseH - podiumH);
          pushMat(boxStyleBuckets[4], px, 0.18 + podiumH * 0.5, pz, w, podiumH, d);
          pushMat(canopyMatrices, px, 4.1, pz + d * 0.5 + 1.1, w * 0.45, 0.45, 2.4);
          pushMat(corniceMatrices, px, 0.18 + podiumH + 0.3, pz, w + 1.1, 0.65, d + 1.1);
          pushMat(
            boxStyleBuckets[styleIdx],
            px,
            0.18 + podiumH + upperH * 0.5,
            pz,
            w * 0.94,
            upperH,
            d * 0.94
          );
          // Heavy Classical Roof Cornice Ledge
          pushMat(corniceMatrices, px, 0.18 + baseH + 0.4, pz, w + 1.5, 0.9, d + 1.5);

          // Projecting 3D Apartment Balconies on front & back!
          for (let by = 9; by < baseH - 3; by += 5.5) {
            pushMat(balconyMatrices, px - w * 0.22, by, pz + d * 0.49, 4.2, 0.95, 1.6);
            pushMat(balconyMatrices, px + w * 0.22, by, pz + d * 0.49, 4.2, 0.95, 1.6);
          }

          registerBuilding({
            minX: px - w * 0.5,
            maxX: px + w * 0.5,
            minZ: pz - d * 0.5,
            maxZ: pz + d * 0.5,
            height: baseH + 0.85,
            district,
            walkableRoof: true,
          });
        } else {
          // TYPE D: Multi-Tier Stepped Modernist Setback Complex + Penthouse!
          const stIdx = sp.seed % buildingMaterials.length;
          const tier1H = baseH * 0.48;
          const tier2H = baseH * 0.34;
          const tier3H = baseH * 0.18;
          pushMat(boxStyleBuckets[stIdx], px, 0.18 + tier1H * 0.5, pz, w, tier1H, d);
          pushMat(corniceMatrices, px, 0.18 + tier1H, pz, w + 1.1, 0.65, d + 1.1);
          pushMat(
            boxStyleBuckets[(stIdx + 1) % buildingMaterials.length],
            px - w * 0.08,
            0.18 + tier1H + tier2H * 0.5,
            pz + d * 0.06,
            w * 0.78,
            tier2H,
            d * 0.78
          );
          pushMat(
            corniceMatrices,
            px - w * 0.08,
            0.18 + tier1H + tier2H,
            pz + d * 0.06,
            w * 0.8 + 0.8,
            0.55,
            d * 0.8 + 0.8
          );
          pushMat(
            boxStyleBuckets[stIdx],
            px - w * 0.12,
            0.18 + tier1H + tier2H + tier3H * 0.5,
            pz + d * 0.08,
            w * 0.52,
            tier3H,
            d * 0.52
          );
          registerBuilding({
            minX: px - w * 0.5,
            maxX: px + w * 0.5,
            minZ: pz - d * 0.5,
            maxZ: pz + d * 0.5,
            height: tier1H + 0.5,
            district,
            walkableRoof: true,
          });
        }
      });
    });
  });

  // Flush all architectural batches as single GPU InstancedMeshes!
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  boxStyleBuckets.forEach((mats, styleIdx) => {
    if (mats.length === 0) return;
    const inst = new THREE.InstancedMesh(unitBox, buildingMaterials[styleIdx], mats.length);
    inst.castShadow = true;
    inst.receiveShadow = true;
    mats.forEach((m, i) => inst.setMatrixAt(i, m));
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    scene.add(inst);
  });

  const unitCyl = new THREE.CylinderGeometry(1, 1, 1, 20);
  [0, 3].forEach((matIdx, bIdx) => {
    const mats = cylStyleBuckets[bIdx];
    if (mats.length === 0) return;
    const inst = new THREE.InstancedMesh(unitCyl, buildingMaterials[matIdx], mats.length);
    inst.castShadow = true;
    mats.forEach((m, i) => inst.setMatrixAt(i, m));
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    scene.add(inst);
  });

  const unitOct = new THREE.CylinderGeometry(0.92, 1.0, 1, 8);
  [1, 4].forEach((matIdx, bIdx) => {
    const mats = octStyleBuckets[bIdx];
    if (mats.length === 0) return;
    const inst = new THREE.InstancedMesh(unitOct, buildingMaterials[matIdx], mats.length);
    inst.castShadow = true;
    mats.forEach((m, i) => inst.setMatrixAt(i, m));
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    scene.add(inst);
  });

  const addBatch = (geo: THREE.BufferGeometry, mat: THREE.Material, mats: THREE.Matrix4[]) => {
    if (mats.length === 0) return;
    const inst = new THREE.InstancedMesh(geo, mat, mats.length);
    mats.forEach((m, i) => inst.setMatrixAt(i, m));
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    scene.add(inst);
  };

  addBatch(unitBox, new THREE.MeshLambertMaterial({ color: 0x8f887d }), corniceMatrices);
  addBatch(unitBox, new THREE.MeshLambertMaterial({ color: 0x991b1b }), canopyMatrices);
  addBatch(unitBox, new THREE.MeshLambertMaterial({ color: 0x3f444e }), balconyMatrices);
  addBatch(
    new THREE.CylinderGeometry(0.25, 1, 1, 8),
    new THREE.MeshLambertMaterial({ color: 0xcbd5e1 }),
    spireMatrices
  );

  const contColors = [0x991b1b, 0x1e3a8a, 0x166534, 0xd97706];
  containerBuckets.forEach((mats, cIdx) => {
    addBatch(
      unitBox,
      new THREE.MeshLambertMaterial({ color: contColors[cIdx], map: textures.containerRibs }),
      mats
    );
  });
}

// ============================================================================
// SIGNATURE LA LANDMARKS: US BANK TOWER, BONAVENTURE, PARKING STRUCTURE, VIADUCT
// ============================================================================
function buildUsBankTower(
  scene: THREE.Scene,
  registerBuilding: (b: BuildingAABB) => void,
  x: number,
  z: number,
  facadeMat: THREE.MeshLambertMaterial,
  crownMat: THREE.MeshBasicMaterial
): void {
  const g = new THREE.Group();
  g.position.set(x, 0.18, z);

  const stoneMat = new THREE.MeshLambertMaterial({ color: 0xbab3a6 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(52, 28, 52), facadeMat);
  base.position.y = 14;
  base.castShadow = true;
  g.add(base);

  const ledge = new THREE.Mesh(new THREE.BoxGeometry(54, 1.2, 54), stoneMat);
  ledge.position.y = 28.5;
  g.add(ledge);

  const midShaft = new THREE.Mesh(new THREE.CylinderGeometry(23, 25.5, 82, 8), facadeMat);
  midShaft.rotation.y = Math.PI / 8;
  midShaft.position.y = 70;
  midShaft.castShadow = true;
  g.add(midShaft);

  const upperShaft = new THREE.Mesh(new THREE.CylinderGeometry(18.5, 21.5, 38, 8), facadeMat);
  upperShaft.rotation.y = Math.PI / 8;
  upperShaft.position.y = 130;
  upperShaft.castShadow = true;
  g.add(upperShaft);

  const crown = new THREE.Mesh(new THREE.CylinderGeometry(15, 17.5, 8, 8), crownMat);
  crown.rotation.y = Math.PI / 8;
  crown.position.y = 153;
  g.add(crown);

  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(14.2, 14.8, 0.8, 18),
    new THREE.MeshLambertMaterial({ color: 0x334155 })
  );
  pad.position.y = 157.4;
  g.add(pad);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(8.5, 9.6, 24),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 157.85;
  g.add(ring);

  scene.add(g);
  registerBuilding({
    minX: x - 26,
    maxX: x + 26,
    minZ: z - 26,
    maxZ: z + 26,
    height: 158.0,
    district: 'Downtown Financial Core',
    walkableRoof: true,
  });
}

function buildBonaventureCylinderComplex(
  scene: THREE.Scene,
  registerBuilding: (b: BuildingAABB) => void,
  x: number,
  z: number,
  glassMat: THREE.MeshLambertMaterial
): void {
  const g = new THREE.Group();
  g.position.set(x, 0.18, z);
  const podium = new THREE.Mesh(
    new THREE.BoxGeometry(74, 11, 74),
    new THREE.MeshLambertMaterial({ color: 0x475569 })
  );
  podium.position.y = 5.5;
  g.add(podium);

  // Center tall cylinder + 4 corner glass cylinders (iconic LA Westin Bonaventure!)
  const centerCyl = new THREE.Mesh(new THREE.CylinderGeometry(15, 15, 108, 22), glassMat);
  centerCyl.position.y = 65;
  centerCyl.castShadow = true;
  g.add(centerCyl);

  [
    [-21, -21],
    [21, -21],
    [-21, 21],
    [21, 21],
  ].forEach(([ox, oz]) => {
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(11, 11, 86, 18), glassMat);
    cyl.position.set(ox, 54, oz);
    cyl.castShadow = true;
    g.add(cyl);
  });

  scene.add(g);
  registerBuilding({
    minX: x - 37,
    maxX: x + 37,
    minZ: z - 37,
    maxZ: z + 37,
    height: 119,
    district: 'Downtown Financial Core',
    walkableRoof: true,
  });
}

function buildMultiLevelParkingGarage(
  scene: THREE.Scene,
  ramps: RampData[],
  decks: WalkableDeck[],
  bx: number,
  bz: number,
  textures: ProceduralTextures
): void {
  const concMat = new THREE.MeshLambertMaterial({ color: 0x7c828d });
  const deckRoadMat = new THREE.MeshLambertMaterial({ map: textures.garageFloor });
  const w = 52;
  const len = 72;

  for (let lvl = 1; lvl <= 3; lvl++) {
    const topY = lvl * 5.0;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.7, len), deckRoadMat);
    slab.position.set(bx - 12, topY - 0.35, bz);
    scene.add(slab);
    decks.push({
      x: bx - 12,
      z: bz,
      yaw: 0,
      width: w,
      length: len,
      topY,
      thickness: 0.7,
    });

    // Concrete columns
    [-w * 0.45, w * 0.45].forEach((cx) => {
      for (let cz = -len * 0.42; cz <= len * 0.42; cz += 20) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.65, 5.0, 10), concMat);
        col.position.set(bx - 12 + cx, topY - 2.5, bz + cz);
        scene.add(col);
      }
    });

    // Exterior Inclined Ramp climbing from level (lvl-1) to level (lvl)
    addStaticRampMesh(
      scene,
      ramps,
      {
        x: bx + 22,
        yBase: (lvl - 1) * 5.0 + (lvl === 1 ? 0.18 : 0),
        z: bz + (lvl % 2 === 1 ? -8 : 8),
        yaw: lvl % 2 === 1 ? 0 : Math.PI,
        width: 11,
        length: 34,
        height: lvl === 1 ? 4.82 : 5.0,
      },
      deckRoadMat,
      concMat
    );
  }

  // Rooftop Stunt Launch Ramp at y = 15m launching out toward Downtown!
  addStaticRampMesh(
    scene,
    ramps,
    {
      x: bx - 12,
      yBase: 15.0,
      z: bz - 26,
      yaw: Math.PI,
      width: 12,
      length: 16,
      height: 4.2,
    },
    new THREE.MeshLambertMaterial({ map: textures.stuntRoad }),
    new THREE.MeshLambertMaterial({ color: 0xb91c1c })
  );
}

function buildElevatedFreewayViaduct(
  scene: THREE.Scene,
  ramps: RampData[],
  decks: WalkableDeck[],
  textures: ProceduralTextures
): void {
  const concMat = new THREE.MeshLambertMaterial({ color: 0x737982 });
  const roadMat = new THREE.MeshLambertMaterial({ map: textures.roadStraight });
  const fwyZ = -350;
  const fwyLen = 1760;
  const fwyY = 9.5;

  const deck = new THREE.Mesh(new THREE.BoxGeometry(fwyLen, 1.2, 20), concMat);
  deck.position.set(0, fwyY - 0.6, fwyZ);
  scene.add(deck);

  const asphalt = new THREE.Mesh(new THREE.PlaneGeometry(18.5, fwyLen), roadMat);
  asphalt.rotation.x = -Math.PI / 2;
  asphalt.rotation.z = Math.PI / 2;
  asphalt.position.set(0, fwyY + 0.03, fwyZ);
  scene.add(asphalt);

  // Guardrails
  [-9.6, 9.6].forEach((gz) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(fwyLen, 0.85, 0.55), concMat);
    rail.position.set(0, fwyY + 0.42, fwyZ + gz);
    scene.add(rail);
  });

  decks.push({
    x: 0,
    z: fwyZ,
    yaw: Math.PI / 2,
    width: 20,
    length: fwyLen,
    topY: fwyY,
    thickness: 1.2,
  });

  // Batched Y-Shaped Concrete Bridge Piers along the 1.76 km Viaduct
  const pierCount = 34;
  const pierInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(1.1, 1.35, fwyY - 0.8, 10),
    concMat,
    pierCount
  );
  const dummy = new THREE.Object3D();
  for (let i = 0; i < pierCount; i++) {
    const px = -840 + i * 51;
    dummy.position.set(px, (fwyY - 0.8) * 0.5, fwyZ);
    dummy.updateMatrix();
    pierInst.setMatrixAt(i, dummy.matrix);
  }
  pierInst.instanceMatrix.needsUpdate = true;
  pierInst.computeBoundingSphere();
  scene.add(pierInst);

  // West & East Freeway On/Off Ramps
  addStaticRampMesh(
    scene,
    ramps,
    { x: -912, yBase: 0, z: fwyZ, yaw: Math.PI / 2, width: 18, length: 64, height: fwyY },
    roadMat,
    concMat
  );
  addStaticRampMesh(
    scene,
    ramps,
    { x: 912, yBase: 0, z: fwyZ, yaw: -Math.PI / 2, width: 18, length: 64, height: fwyY },
    roadMat,
    concMat
  );
}

// ============================================================================
// SANTA MONICA COAST, VINEWOOD HILLS, LAX DUAL RUNWAYS & GRAND STUNT AUTODROME
// ============================================================================
function buildSantaMonicaCoastAndPier(
  scene: THREE.Scene,
  ramps: RampData[],
  decks: WalkableDeck[],
  textures: ProceduralTextures
): void {
  const pierMat = new THREE.MeshLambertMaterial({ map: textures.rooftopWood });
  const pierLen = 280;
  const pierW = 24;
  const pierX = -1740;

  const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(pierLen, 0.9, pierW), pierMat);
  pierDeck.position.set(pierX, 2.05, 0);
  scene.add(pierDeck);
  decks.push({
    x: pierX,
    z: 0,
    yaw: Math.PI / 2,
    width: pierW,
    length: pierLen,
    topY: 2.5,
    thickness: 0.9,
  });

  addStaticRampMesh(
    scene,
    ramps,
    { x: -1586, yBase: 0, z: 0, yaw: -Math.PI / 2, width: pierW, length: 28, height: 2.5 },
    pierMat,
    pierMat
  );

  const wheel = new THREE.Mesh(
    new THREE.TorusGeometry(22, 0.7, 8, 28),
    new THREE.MeshBasicMaterial({ color: 0xfacc15 })
  );
  wheel.position.set(-1845, 26, 8);
  scene.add(wheel);
}

function buildVinewoodHillsAndObservatory(
  scene: THREE.Scene,
  registerBuilding: (b: BuildingAABB) => void,
  ramps: RampData[],
  decks: WalkableDeck[],
  textures: ProceduralTextures
): void {
  const hillMat = new THREE.MeshLambertMaterial({ color: 0x5c6e46 });
  for (let i = 0; i < 28; i++) {
    const h = 85 + (i % 5) * 42;
    const r = 165 + (i % 4) * 55;
    const hill = new THREE.Mesh(new THREE.ConeGeometry(r, h, 12), hillMat);
    hill.scale.set(1.5, 1, 1.05);
    hill.position.set(-1950 + i * 145, h * 0.44, -1480 - (i % 3) * 140);
    scene.add(hill);
  }

  // Giant White "LOS ANGELES" Hillside Sign Boards
  const signMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  for (let i = -4; i <= 4; i++) {
    const board = new THREE.Mesh(new THREE.BoxGeometry(16, 24, 2.2), signMat);
    board.position.set(i * 26, 98 + (Math.abs(i) % 2) * 3, -1350);
    scene.add(board);
  }

  // Domed Griffith-Style Observatory Terrace at (0, -1180)
  const obsStone = new THREE.MeshLambertMaterial({ color: 0xd6d3cd });
  const domeMat = new THREE.MeshPhongMaterial({ color: 0xb45309, shininess: 65 });
  const obsX = 0;
  const obsZ = -1180;

  const terrace = new THREE.Mesh(new THREE.BoxGeometry(92, 6, 56), obsStone);
  terrace.position.set(obsX, 3, obsZ);
  scene.add(terrace);
  decks.push({ x: obsX, z: obsZ, yaw: 0, width: 92, length: 56, topY: 6.0, thickness: 6 });

  addStaticRampMesh(
    scene,
    ramps,
    { x: obsX, yBase: 0, z: obsZ + 44, yaw: Math.PI, width: 22, length: 32, height: 6.0 },
    new THREE.MeshLambertMaterial({ map: textures.roadStraight }),
    obsStone
  );

  const mainHall = new THREE.Mesh(new THREE.BoxGeometry(48, 12, 24), obsStone);
  mainHall.position.set(obsX, 12, obsZ - 6);
  scene.add(mainHall);
  const mainDome = new THREE.Mesh(
    new THREE.SphereGeometry(11, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
    domeMat
  );
  mainDome.position.set(obsX, 18, obsZ - 6);
  scene.add(mainDome);

  registerBuilding({
    minX: obsX - 24,
    maxX: obsX + 24,
    minZ: obsZ - 18,
    maxZ: obsZ + 6,
    height: 22,
    district: 'Vinewood Hills & Observatory',
  });
}

function buildLaxAirportAndStuntAutodrome(
  scene: THREE.Scene,
  registerBuilding: (b: BuildingAABB) => void,
  ramps: RampData[],
  decks: WalkableDeck[],
  textures: ProceduralTextures
): void {
  // 1. Massive 1,650m x 46m LAX Jet Runway for 220+ MPH Hypercar Top-Speed Runs!
  const runwayMat = new THREE.MeshLambertMaterial({ map: textures.runwayAsphalt });
  const runway1 = new THREE.Mesh(new THREE.PlaneGeometry(48, 1650), runwayMat);
  runway1.rotation.x = -Math.PI / 2;
  runway1.rotation.z = Math.PI / 2;
  runway1.position.set(1780, 0.04, -180);
  scene.add(runway1);

  //LAX Control Tower at (1420, -290)
  const towerMat = new THREE.MeshLambertMaterial({ color: 0xcbd5e1 });
  const glassMat = new THREE.MeshPhongMaterial({ color: 0x0ea5e9, shininess: 85 });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 8.5, 68, 14), towerMat);
  shaft.position.set(1420, 34, -290);
  scene.add(shaft);
  const cab = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 8.5, 9, 14), glassMat);
  cab.position.set(1420, 72, -290);
  scene.add(cab);
  registerBuilding({
    minX: 1411,
    maxX: 1429,
    minZ: -299,
    maxZ: -281,
    height: 78,
    district: 'LAX Runway & Mojave Stunt Autodrome',
  });

  // 2. Sweeping 2.4 km Red-and-White FIA Grand Stunt Circuit
  const loopPoints = [
    new THREE.Vector3(1140, 0.08, 220),
    new THREE.Vector3(1160, 0.08, -80),
    new THREE.Vector3(1380, 0.08, -420),
    new THREE.Vector3(1920, 0.08, -440),
    new THREE.Vector3(2220, 0.08, -120),
    new THREE.Vector3(2160, 0.08, 260),
    new THREE.Vector3(1620, 0.08, 340),
  ];
  const curve = new THREE.CatmullRomCurve3(loopPoints, true, 'catmullrom', 0.5);
  const divisions = 180;
  const trackHalfW = 11.5;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= divisions; i++) {
    const t = i / divisions;
    const pt = curve.getPointAt(t);
    const tan = curve.getTangentAt(t).normalize();
    const rx = -tan.z;
    const rz = tan.x;
    positions.push(pt.x - rx * trackHalfW, 0.07, pt.z - rz * trackHalfW);
    positions.push(pt.x + rx * trackHalfW, 0.07, pt.z + rz * trackHalfW);
    const vCoord = i * 0.85;
    uvs.push(0, vCoord, 1, vCoord);
    if (i < divisions) {
      const a = i * 2;
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const trackGeo = new THREE.BufferGeometry();
  trackGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  trackGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  trackGeo.setIndex(indices);
  trackGeo.computeVertexNormals();

  scene.add(
    new THREE.Mesh(trackGeo, new THREE.MeshLambertMaterial({ map: textures.stuntRoad }))
  );

  // Mega Stunt Launch Ramps & Elevated Sky-Track
  const stuntMat = new THREE.MeshLambertMaterial({ map: textures.stuntRoad });
  const redSide = new THREE.MeshLambertMaterial({ color: 0xb91c1c });

  addStaticRampMesh(
    scene,
    ramps,
    { x: 1100, yBase: 0, z: 130, yaw: Math.PI, width: 14, length: 34, height: 12.0 },
    stuntMat,
    redSide
  );
  [92, 48].forEach((sz) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(14, 1.0, 28), stuntMat);
    mesh.position.set(1100, 11.5, sz);
    scene.add(mesh);
    decks.push({ x: 1100, z: sz, yaw: 0, width: 14, length: 28, topY: 12.0, thickness: 1.0 });
  });

  // Runway Mega Jump Ramps + City Stunt Ramps
  const allRamps: RampData[] = [
    { x: 1520, yBase: 0, z: -180, yaw: Math.PI / 2, width: 18, length: 28, height: 6.5 },
    { x: 2050, yBase: 0, z: -180, yaw: -Math.PI / 2, width: 18, length: 28, height: 6.5 },
    { x: 0, yBase: 0, z: -24, yaw: Math.PI, width: 8.5, length: 15, height: 3.6 },
    { x: -280, yBase: 0, z: -55, yaw: Math.PI, width: 8.5, length: 15, height: 3.8 },
    { x: 280, yBase: 0, z: 95, yaw: 0, width: 8.5, length: 15, height: 3.8 },
  ];
  allRamps.forEach((r) => addStaticRampMesh(scene, ramps, r, stuntMat, redSide));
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
  rampGroup.add(mesh);
  scene.add(rampGroup);
}

// ============================================================================
// BATCHED CALIFORNIA PALMS, LEAFY LA STREET TREES & CANTILEVERED TRAFFIC LIGHTS
// ============================================================================
function buildInstancedVegetation(scene: THREE.Scene): void {
  const palmSpots: Array<{ x: number; z: number; scale: number; rot: number }> = [];
  const treeSpots: Array<{ x: number; z: number; scale: number }> = [];

  for (let z = -950; z <= 950; z += 46) {
    palmSpots.push({ x: -996, z, scale: 1.12, rot: z * 0.17 });
    palmSpots.push({ x: 15, z, scale: 1.0, rot: z * 0.21 + 1.1 });
  }
  for (let x = -1580; x <= -1000; x += 42) {
    palmSpots.push({ x, z: -16, scale: 1.15, rot: x * 0.13 });
    palmSpots.push({ x, z: 16, scale: 1.08, rot: x * 0.19 + 2.0 });
  }

  BLOCK_CENTERS.forEach((bx, ix) => {
    BLOCK_CENTERS.forEach((bz, iz) => {
      if (bx >= 490 && bz >= 490) return;
      if ((ix + iz) % 2 === 0) {
        palmSpots.push({
          x: bx - 52,
          z: bz - 52,
          scale: 0.95 + ((ix + iz) % 3) * 0.12,
          rot: ix + iz,
        });
        treeSpots.push({ x: bx + 52, z: bz + 52, scale: 0.95 + (ix % 3) * 0.15 });
      } else {
        treeSpots.push({ x: bx - 52, z: bz + 52, scale: 1.0 + (iz % 3) * 0.14 });
      }
    });
  });

  // 1. Curved California Palm Trunks & Multi-Blade Frond Crowns
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.36, 9.4, 7);
  trunkGeo.translate(0, 4.7, 0);
  const posAttr = trunkGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const py = posAttr.getY(i);
    posAttr.setX(i, posAttr.getX(i) + Math.pow(py / 9.4, 2) * 0.72);
  }
  trunkGeo.computeVertexNormals();

  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x6b4e38 });
  const palmTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, palmSpots.length);

  const frondBlade = new THREE.PlaneGeometry(0.98, 3.8, 1, 4);
  frondBlade.translate(0, 1.9, 0);
  const fPos = frondBlade.attributes.position;
  for (let i = 0; i < fPos.count; i++) {
    const fy = fPos.getY(i);
    const t = fy / 3.8;
    fPos.setZ(i, -Math.pow(t, 2) * 1.2);
    fPos.setX(i, fPos.getX(i) * (1 - Math.abs(t - 0.45) * 0.85));
  }
  frondBlade.rotateX(Math.PI * 0.38);
  frondBlade.computeVertexNormals();

  const mergedPos: number[] = [];
  const mergedNorm: number[] = [];
  const mergedIdx: number[] = [];
  const baseIdx = frondBlade.getIndex()!;
  const basePos = frondBlade.attributes.position;
  const baseNorm = frondBlade.attributes.normal;
  const tempMat = new THREE.Matrix4();
  const tempVec = new THREE.Vector3();

  for (let f = 0; f < 7; f++) {
    tempMat.makeRotationY((f / 7) * Math.PI * 2);
    const vOff = f * basePos.count;
    for (let v = 0; v < basePos.count; v++) {
      tempVec.fromBufferAttribute(basePos, v).applyMatrix4(tempMat);
      mergedPos.push(tempVec.x + 0.72, tempVec.y + 9.3, tempVec.z);
      tempVec.fromBufferAttribute(baseNorm, v).transformDirection(tempMat);
      mergedNorm.push(tempVec.x, tempVec.y, tempVec.z);
    }
    for (let k = 0; k < baseIdx.count; k++) mergedIdx.push(baseIdx.getX(k) + vOff);
  }
  const crownGeo = new THREE.BufferGeometry();
  crownGeo.setAttribute('position', new THREE.Float32BufferAttribute(mergedPos, 3));
  crownGeo.setAttribute('normal', new THREE.Float32BufferAttribute(mergedNorm, 3));
  crownGeo.setIndex(mergedIdx);

  const palmCrowns = new THREE.InstancedMesh(
    crownGeo,
    new THREE.MeshLambertMaterial({ color: 0x2d6a3e, side: THREE.DoubleSide }),
    palmSpots.length
  );

  const dummy = new THREE.Object3D();
  palmSpots.forEach((p, i) => {
    dummy.position.set(p.x, p.x < -1000 ? 0.02 : 0.18, p.z);
    dummy.rotation.set(0, p.rot, 0);
    dummy.scale.setScalar(p.scale);
    dummy.updateMatrix();
    palmTrunks.setMatrixAt(i, dummy.matrix);
    palmCrowns.setMatrixAt(i, dummy.matrix);
  });
  palmTrunks.instanceMatrix.needsUpdate = true;
  palmCrowns.instanceMatrix.needsUpdate = true;
  palmTrunks.computeBoundingSphere();
  palmCrowns.computeBoundingSphere();
  scene.add(palmTrunks, palmCrowns);

  // 2. Leafy LA Boulevard Shade Trees (Screenshot 8!)
  const oakTrunkGeo = new THREE.CylinderGeometry(0.22, 0.34, 4.4, 7);
  oakTrunkGeo.translate(0, 2.2, 0);
  const oakCanopyGeo = new THREE.DodecahedronGeometry(2.8, 1);
  oakCanopyGeo.scale(1.15, 0.88, 1.15);
  oakCanopyGeo.translate(0, 5.4, 0);

  const oakTrunks = new THREE.InstancedMesh(oakTrunkGeo, trunkMat, treeSpots.length);
  const oakCanopies = new THREE.InstancedMesh(
    oakCanopyGeo,
    new THREE.MeshLambertMaterial({ color: 0x366938 }),
    treeSpots.length
  );
  treeSpots.forEach((t, i) => {
    dummy.position.set(t.x, 0.18, t.z);
    dummy.rotation.set(0, i * 1.1, 0);
    dummy.scale.setScalar(t.scale);
    dummy.updateMatrix();
    oakTrunks.setMatrixAt(i, dummy.matrix);
    oakCanopies.setMatrixAt(i, dummy.matrix);
  });
  oakTrunks.instanceMatrix.needsUpdate = true;
  oakCanopies.instanceMatrix.needsUpdate = true;
  oakTrunks.computeBoundingSphere();
  oakCanopies.computeBoundingSphere();
  scene.add(oakTrunks, oakCanopies);
}

function buildStreetFurnitureAndSignals(
  scene: THREE.Scene,
  textures: ProceduralTextures
): {
  streetLampBulbMat: THREE.MeshBasicMaterial;
  streetLampPoolMat: THREE.MeshBasicMaterial;
} {
  // 1. Cantilevered LA Traffic Signal Mast-Arms with Green Street-Name Signs (Screenshot 8!)
  const signalSpots: Array<{ x: number; z: number; rot: number }> = [];
  for (const rx of [-560, -420, -280, -140, 0, 140, 280, 420, 560]) {
    for (const rz of [-560, -420, -280, -140, 0, 140, 280, 420, 560]) {
      signalSpots.push({ x: rx + 13.2, z: rz + 13.2, rot: Math.PI });
      signalSpots.push({ x: rx - 13.2, z: rz - 13.2, rot: 0 });
    }
  }

  const poleMat = new THREE.MeshLambertMaterial({ color: 0x475569 });
  const signGreenMat = new THREE.MeshLambertMaterial({ color: 0x166534 });
  const greenLampMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });

  const mastVerticalGeo = new THREE.CylinderGeometry(0.14, 0.19, 6.8, 8);
  mastVerticalGeo.translate(0, 3.4, 0);
  const mastArmGeo = new THREE.CylinderGeometry(0.09, 0.13, 8.2, 8);
  mastArmGeo.rotateZ(Math.PI / 2);
  mastArmGeo.translate(4.1, 6.5, 0);
  const streetSignGeo = new THREE.BoxGeometry(2.6, 0.52, 0.08);
  streetSignGeo.translate(3.6, 6.55, 0.12);
  const signalLightGeo = new THREE.SphereGeometry(0.22, 6, 6);
  signalLightGeo.translate(6.8, 6.1, 0);

  const vInst = new THREE.InstancedMesh(mastVerticalGeo, poleMat, signalSpots.length);
  const aInst = new THREE.InstancedMesh(mastArmGeo, poleMat, signalSpots.length);
  const sInst = new THREE.InstancedMesh(streetSignGeo, signGreenMat, signalSpots.length);
  const lInst = new THREE.InstancedMesh(signalLightGeo, greenLampMat, signalSpots.length);

  const dummy = new THREE.Object3D();
  signalSpots.forEach((sp, i) => {
    dummy.position.set(sp.x, 0.18, sp.z);
    dummy.rotation.set(0, sp.rot, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    vInst.setMatrixAt(i, dummy.matrix);
    aInst.setMatrixAt(i, dummy.matrix);
    sInst.setMatrixAt(i, dummy.matrix);
    lInst.setMatrixAt(i, dummy.matrix);
  });
  [vInst, aInst, sInst, lInst].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
    scene.add(m);
  });

  // 2. Boulevard Streetlamps with Night Light Pools
  const lampSpots: Array<{ x: number; z: number; rot: number }> = [];
  for (const rx of [-700, -560, -420, -280, -140, 0, 140, 280, 420, 560, 700]) {
    for (const bz of BLOCK_CENTERS) {
      lampSpots.push({ x: rx - 12.8, z: bz, rot: 0 });
      lampSpots.push({ x: rx + 12.8, z: bz, rot: Math.PI });
    }
  }

  const streetLampBulbMat = new THREE.MeshBasicMaterial({ color: 0x94a3b8 });
  const streetLampPoolMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    color: 0xfde68a,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    opacity: 0.0,
  });

  const lPoleGeo = new THREE.CylinderGeometry(0.09, 0.14, 7.8, 7);
  lPoleGeo.translate(0, 3.9, 0);
  const lBulbGeo = new THREE.BoxGeometry(1.5, 0.15, 0.34);
  lBulbGeo.translate(0.7, 7.75, 0);
  const lPoolGeo = new THREE.PlaneGeometry(12, 12);
  lPoolGeo.rotateX(-Math.PI / 2);
  lPoolGeo.translate(2.8, 0.04, 0);

  const lPoles = new THREE.InstancedMesh(lPoleGeo, poleMat, lampSpots.length);
  const lBulbs = new THREE.InstancedMesh(lBulbGeo, streetLampBulbMat, lampSpots.length);
  const lPools = new THREE.InstancedMesh(lPoolGeo, streetLampPoolMat, lampSpots.length);

  lampSpots.forEach((s, i) => {
    dummy.position.set(s.x, 0.18, s.z);
    dummy.rotation.set(0, s.rot, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    lPoles.setMatrixAt(i, dummy.matrix);
    lBulbs.setMatrixAt(i, dummy.matrix);
    lPools.setMatrixAt(i, dummy.matrix);
  });
  [lPoles, lBulbs, lPools].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
    scene.add(m);
  });

  return { streetLampBulbMat, streetLampPoolMat };
}
