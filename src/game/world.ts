import * as THREE from 'three';
import { ProceduralTextures } from './textures';
import { BuildingAABB, RampData } from './types';

export const ROAD_CENTERS = [-140, -84, -28, 28, 84, 140];
export const BLOCK_CENTERS = [-112, -56, 0, 56, 112];
export const ROAD_WIDTH = 16;
export const BLOCK_SIZE = 40;
export const WORLD_BOUND = 158;

export interface WorldBuildResult {
  buildings: BuildingAABB[];
  ramps: RampData[];
}

export function getDistrictAt(x: number, z: number): string {
  if (x < -80) return 'Venice Neon Beach';
  if (z < -80) return 'Vinewood Hills';
  if (x > 80 && z > 20) return 'Little Tokyo';
  if (Math.abs(x) < 60 && Math.abs(z) < 60) return 'Downtown Cyber Core';
  return 'Sunset Strip';
}

export function getRampHeightAt(ramps: RampData[], x: number, z: number): number {
  let maxH = 0;
  for (let i = 0; i < ramps.length; i++) {
    const r = ramps[i];
    const dx = x - r.x;
    const dz = z - r.z;
    const cos = Math.cos(-r.yaw);
    const sin = Math.sin(-r.yaw);
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;

    const halfW = r.width * 0.5;
    const halfL = r.length * 0.5;
    if (Math.abs(lx) <= halfW && Math.abs(lz) <= halfL) {
      // Ramp rises from lz = -halfL (y=0) to lz = +halfL (y=r.height)
      const t = (lz + halfL) / r.length;
      const h = THREE.MathUtils.clamp(t, 0, 1) * r.height;
      if (h > maxH) maxH = h;
    }
  }
  return maxH;
}

export function buildLosAngelesWorld(
  scene: THREE.Scene,
  textures: ProceduralTextures
): WorldBuildResult {
  const buildings: BuildingAABB[] = [];
  const ramps: RampData[] = [];

  // 1. Extended Ground Plane (no void)
  const groundGeo = new THREE.PlaneGeometry(1100, 1100);
  groundGeo.rotateX(-Math.PI / 2);
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0x111322,
    roughness: 0.92,
    metalness: 0.08,
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.position.y = 0;
  ground.receiveShadow = true;
  scene.add(ground);

  // 2. Venice Beach Sand & Neon Pacific Ocean (West side)
  const beachGeo = new THREE.PlaneGeometry(60, 520);
  beachGeo.rotateX(-Math.PI / 2);
  const beachMat = new THREE.MeshStandardMaterial({ color: 0x3b2d4a, roughness: 0.95 });
  const beach = new THREE.Mesh(beachGeo, beachMat);
  beach.position.set(-182, 0.02, 0);
  beach.receiveShadow = true;
  scene.add(beach);

  const oceanGeo = new THREE.PlaneGeometry(420, 1100);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanMat = new THREE.MeshStandardMaterial({
    color: 0x0b1f3a,
    emissive: 0x06284d,
    emissiveIntensity: 0.6,
    roughness: 0.15,
    metalness: 0.85,
  });
  const ocean = new THREE.Mesh(oceanGeo, oceanMat);
  ocean.position.set(-420, 0.01, 0);
  scene.add(ocean);

  // 3. Hollywood / Vinewood Hills Silhouette Ridges (North & East horizons)
  const hillMat = new THREE.MeshStandardMaterial({
    color: 0x19132d,
    roughness: 0.9,
    metalness: 0.1,
  });
  for (let i = 0; i < 14; i++) {
    const h = 22 + (i % 4) * 14;
    const hill = new THREE.Mesh(new THREE.ConeGeometry(46 + (i % 3) * 18, h, 7), hillMat);
    hill.position.set(-220 + i * 38, h * 0.45, -225 - (i % 2) * 24);
    scene.add(hill);
  }

  // Glowing "LA" / "NEON" Skyline Beacon Towers on the North Hills
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xff2a85,
    emissive: 0xff2a85,
    emissiveIntensity: 2.0,
  });
  [-24, -8, 8, 24].forEach((bx) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(3.2, 16, 2), beaconMat);
    pillar.position.set(bx, 22, -205);
    scene.add(pillar);
  });

  // 4. Instanced Road Network (Horizontal & Vertical Avenues + Intersections)
  const segGeo = new THREE.PlaneGeometry(ROAD_WIDTH, BLOCK_SIZE);
  segGeo.rotateX(-Math.PI / 2);
  const segMat = new THREE.MeshStandardMaterial({
    map: textures.roadStraight,
    roughness: 0.78,
    metalness: 0.12,
  });

  const roadInstances: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();

  // North-South road segments
  for (const rx of ROAD_CENTERS) {
    for (const bz of BLOCK_CENTERS) {
      dummy.position.set(rx, 0.025, bz);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      roadInstances.push(dummy.matrix.clone());
    }
  }
  // East-West road segments
  for (const rz of ROAD_CENTERS) {
    for (const bx of BLOCK_CENTERS) {
      dummy.position.set(bx, 0.025, rz);
      dummy.rotation.set(0, Math.PI / 2, 0);
      dummy.updateMatrix();
      roadInstances.push(dummy.matrix.clone());
    }
  }

  const roadInstanced = new THREE.InstancedMesh(segGeo, segMat, roadInstances.length);
  roadInstanced.receiveShadow = true;
  roadInstances.forEach((m, i) => roadInstanced.setMatrixAt(i, m));
  roadInstanced.instanceMatrix.needsUpdate = true;
  roadInstanced.computeBoundingSphere();
  scene.add(roadInstanced);

  // Intersections
  const intGeo = new THREE.PlaneGeometry(ROAD_WIDTH, ROAD_WIDTH);
  intGeo.rotateX(-Math.PI / 2);
  const intMat = new THREE.MeshStandardMaterial({
    map: textures.roadIntersection,
    roughness: 0.78,
    metalness: 0.12,
  });
  const intMesh = new THREE.InstancedMesh(intGeo, intMat, ROAD_CENTERS.length * ROAD_CENTERS.length);
  intMesh.receiveShadow = true;
  let intIdx = 0;
  for (const rx of ROAD_CENTERS) {
    for (const rz of ROAD_CENTERS) {
      dummy.position.set(rx, 0.03, rz);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      intMesh.setMatrixAt(intIdx++, dummy.matrix);
    }
  }
  intMesh.instanceMatrix.needsUpdate = true;
  intMesh.computeBoundingSphere();
  scene.add(intMesh);

  // 5. Raised Sidewalk City Blocks (5x5 = 25 blocks)
  const swGeo = new THREE.BoxGeometry(BLOCK_SIZE, 0.24, BLOCK_SIZE);
  const swMat = new THREE.MeshStandardMaterial({
    map: textures.sidewalk,
    roughness: 0.85,
    metalness: 0.08,
  });
  const swMesh = new THREE.InstancedMesh(swGeo, swMat, BLOCK_CENTERS.length * BLOCK_CENTERS.length);
  swMesh.receiveShadow = true;
  let swIdx = 0;
  for (const bx of BLOCK_CENTERS) {
    for (const bz of BLOCK_CENTERS) {
      dummy.position.set(bx, 0.12, bz);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      swMesh.setMatrixAt(swIdx++, dummy.matrix);
    }
  }
  swMesh.instanceMatrix.needsUpdate = true;
  swMesh.computeBoundingSphere();
  scene.add(swMesh);

  // 6. Stylized Anime LA Buildings inside each City Block
  // Center block (0, 0) is left mostly open as "Cyber Plaza" with smaller corner kiosks + stunt area!
  const buildingMaterials = textures.buildingFacades.map(
    (tex) =>
      new THREE.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.48,
        roughness: 0.45,
        metalness: 0.35,
      })
  );
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x111524, roughness: 0.75, metalness: 0.3 });
  const neonTrimColors = [0x00f5d4, 0xff2a85, 0xfbbf24, 0xa855f7];

  BLOCK_CENTERS.forEach((bx, ix) => {
    BLOCK_CENTERS.forEach((bz, iz) => {
      const isCenterPlaza = bx === 0 && bz === 0;
      const isSouthPlaza = bx === 0 && bz === 56;
      const district = getDistrictAt(bx, bz);

      if (isCenterPlaza) {
        // Open neon plaza with two sleek corner arcade towers
        const offsets = [
          { ox: -12, oz: -12, w: 11, d: 11, h: 16 },
          { ox: 12, oz: 12, w: 11, d: 11, h: 20 },
        ];
        offsets.forEach((o, k) => {
          createSkyscraper(
            scene,
            buildings,
            bx + o.ox,
            bz + o.oz,
            o.w,
            o.d,
            o.h,
            buildingMaterials[(ix + iz + k) % buildingMaterials.length],
            roofMat,
            neonTrimColors[(ix + k) % neonTrimColors.length],
            district
          );
        });
        return;
      }

      if (isSouthPlaza) {
        // Single central nightclub tower
        createSkyscraper(
          scene,
          buildings,
          bx,
          bz,
          18,
          18,
          24,
          buildingMaterials[1],
          roofMat,
          0xff2a85,
          district
        );
        return;
      }

      // 2 to 3 varied buildings per city block
      const seed = Math.abs(ix * 7 + iz * 13);
      const layout = seed % 3;
      if (layout === 0) {
        const h1 = 18 + ((seed * 5) % 26);
        const h2 = 12 + ((seed * 3) % 16);
        createSkyscraper(
          scene,
          buildings,
          bx - 8.5,
          bz,
          15,
          28,
          h1,
          buildingMaterials[seed % buildingMaterials.length],
          roofMat,
          neonTrimColors[seed % neonTrimColors.length],
          district
        );
        createSkyscraper(
          scene,
          buildings,
          bx + 9.5,
          bz - 4,
          13,
          20,
          h2,
          buildingMaterials[(seed + 1) % buildingMaterials.length],
          roofMat,
          neonTrimColors[(seed + 1) % neonTrimColors.length],
          district
        );
      } else if (layout === 1) {
        const h1 = 22 + ((seed * 7) % 30);
        createSkyscraper(
          scene,
          buildings,
          bx,
          bz - 7,
          28,
          16,
          h1,
          buildingMaterials[(seed + 2) % buildingMaterials.length],
          roofMat,
          neonTrimColors[(seed + 2) % neonTrimColors.length],
          district
        );
        createSkyscraper(
          scene,
          buildings,
          bx + 7,
          bz + 10,
          16,
          12,
          10 + (seed % 8),
          buildingMaterials[(seed + 3) % buildingMaterials.length],
          roofMat,
          neonTrimColors[(seed + 3) % neonTrimColors.length],
          district
        );
      } else {
        // Big signature downtown tower
        const h = 28 + ((seed * 11) % 28);
        createSkyscraper(
          scene,
          buildings,
          bx,
          bz,
          24,
          24,
          h,
          buildingMaterials[seed % buildingMaterials.length],
          roofMat,
          neonTrimColors[seed % neonTrimColors.length],
          district
        );
      }
    });
  });

  // 7. Instanced LA Palm Trees along Avenues
  const palmPositions: Array<{ x: number; z: number; scale: number; rot: number }> = [];
  BLOCK_CENTERS.forEach((bx) => {
    BLOCK_CENTERS.forEach((bz) => {
      const corners = [
        [bx - 18.2, bz - 18.2],
        [bx + 18.2, bz - 18.2],
        [bx - 18.2, bz + 18.2],
        [bx + 18.2, bz + 18.2],
      ];
      corners.forEach(([px, pz], idx) => {
        palmPositions.push({
          x: px,
          z: pz,
          scale: 0.88 + ((idx + Math.abs(bx + bz)) % 4) * 0.08,
          rot: (idx * 1.3 + bx) % (Math.PI * 2),
        });
      });
    });
  });

  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.34, 6.2, 7);
  trunkGeo.translate(0, 3.1, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5b3a29, roughness: 0.9 });
  const palmTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, palmPositions.length);
  palmTrunks.castShadow = true;

  // Stylized multi-frond palm crown merged into 1 geometry
  const crownGeo = new THREE.ConeGeometry(2.5, 1.3, 6);
  crownGeo.rotateX(Math.PI);
  crownGeo.translate(0, 6.3, 0);
  const crownMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x064e3b,
    emissiveIntensity: 0.35,
    roughness: 0.65,
    flatShading: true,
  });
  const palmCrowns = new THREE.InstancedMesh(crownGeo, crownMat, palmPositions.length);
  palmCrowns.castShadow = true;

  const frondTopGeo = new THREE.ConeGeometry(1.7, 1.1, 5);
  frondTopGeo.translate(0, 6.8, 0);
  const frondTopMat = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    emissive: 0x059669,
    emissiveIntensity: 0.25,
    roughness: 0.55,
    flatShading: true,
  });
  const palmTops = new THREE.InstancedMesh(frondTopGeo, frondTopMat, palmPositions.length);

  palmPositions.forEach((p, i) => {
    dummy.position.set(p.x, 0.24, p.z);
    dummy.rotation.set(0, p.rot, 0);
    dummy.scale.setScalar(p.scale);
    dummy.updateMatrix();
    palmTrunks.setMatrixAt(i, dummy.matrix);
    palmCrowns.setMatrixAt(i, dummy.matrix);
    palmTops.setMatrixAt(i, dummy.matrix);
  });
  [palmTrunks, palmCrowns, palmTops].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
    scene.add(m);
  });

  // 8. Neon Stunt Ramps around LA
  const rampDefs: RampData[] = [
    { x: 0, z: -8, yaw: Math.PI, width: 6.2, length: 11, height: 3.1 }, // Right ahead of spawn!
    { x: 28, z: -56, yaw: 0, width: 6.2, length: 11, height: 3.2 },
    { x: -28, z: 56, yaw: Math.PI, width: 6.2, length: 11, height: 3.2 },
    { x: 84, z: 0, yaw: -Math.PI / 2, width: 6.2, length: 11, height: 3.4 },
    { x: -84, z: 0, yaw: Math.PI / 2, width: 6.2, length: 11, height: 3.4 },
    { x: 0, z: 112, yaw: 0, width: 6.8, length: 12, height: 3.6 },
  ];

  const rampMat = new THREE.MeshStandardMaterial({
    map: textures.rampChevron,
    emissiveMap: textures.rampChevron,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.75,
    roughness: 0.35,
    metalness: 0.5,
  });
  const rampSideMat = new THREE.MeshStandardMaterial({
    color: 0xff2a85,
    emissive: 0xff2a85,
    emissiveIntensity: 1.1,
    roughness: 0.3,
  });

  rampDefs.forEach((r) => {
    ramps.push(r);
    const rampGroup = new THREE.Group();
    rampGroup.position.set(r.x, 0, r.z);
    rampGroup.rotation.y = r.yaw;

    // Wedge geometry rising from -length/2 (y=0) to +length/2 (y=height)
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

    const mesh = new THREE.Mesh(wedgeGeo, [rampMat, rampSideMat]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    rampGroup.add(mesh);

    // Top glowing launch rail
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(r.width + 0.15, 0.14, 0.25),
      new THREE.MeshBasicMaterial({ color: 0x00f5d4 })
    );
    rail.position.set(0, r.height, r.length * 0.5);
    rampGroup.add(rail);

    scene.add(rampGroup);
  });

  return { buildings, ramps };
}

function createSkyscraper(
  scene: THREE.Scene,
  buildings: BuildingAABB[],
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
  facadeMat: THREE.MeshStandardMaterial,
  roofMat: THREE.MeshStandardMaterial,
  trimColor: number,
  district: string
): void {
  const g = new THREE.Group();
  g.position.set(x, 0.24, z);

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), facadeMat);
  body.position.y = h * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Rooftop stepped crown + neon halo
  const crown = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 1.4, d * 0.72), roofMat);
  crown.position.y = h + 0.7;
  crown.castShadow = true;
  g.add(crown);

  const neonCrown = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.25, 0.38, d + 0.25),
    new THREE.MeshStandardMaterial({
      color: trimColor,
      emissive: trimColor,
      emissiveIntensity: 1.5,
    })
  );
  neonCrown.position.y = h - 0.15;
  g.add(neonCrown);

  // Spire on taller skyscrapers
  if (h >= 26) {
    const spire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.35, 6, 6),
      new THREE.MeshStandardMaterial({ color: trimColor, emissive: trimColor, emissiveIntensity: 1.6 })
    );
    spire.position.y = h + 4.4;
    g.add(spire);
  }

  scene.add(g);

  buildings.push({
    minX: x - w * 0.5,
    maxX: x + w * 0.5,
    minZ: z - d * 0.5,
    maxZ: z + d * 0.5,
    height: h + 0.24,
    district,
  });
}
