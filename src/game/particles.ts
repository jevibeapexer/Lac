import * as THREE from 'three';

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  sizeStart: number;
  sizeEnd: number;
  gravity: number;
  color: THREE.Color;
}

interface TracerSlot {
  active: boolean;
  mesh: THREE.Mesh;
  age: number;
  life: number;
}

const MAX_PARTICLES = 360;
const MAX_TRACERS = 36;

export class ParticlePool {
  private instanced: THREE.InstancedMesh;
  private slots: ParticleSlot[] = [];
  private tracers: TracerSlot[] = [];
  private cursor = 0;
  private tracerCursor = 0;
  private dummy = new THREE.Object3D();
  private zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);

  constructor(scene: THREE.Scene) {
    const geo = new THREE.IcosahedronGeometry(0.5, 0);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
    });
    this.instanced = new THREE.InstancedMesh(geo, mat, MAX_PARTICLES);
    this.instanced.frustumCulled = false;

    const c = new THREE.Color(0xffffff);
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.slots.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        life: 1,
        sizeStart: 0.2,
        sizeEnd: 0,
        gravity: 0,
        color: new THREE.Color(0xffffff),
      });
      this.instanced.setMatrixAt(i, this.zeroMatrix);
      this.instanced.setColorAt(i, c);
    }
    this.instanced.instanceMatrix.needsUpdate = true;
    if (this.instanced.instanceColor) this.instanced.instanceColor.needsUpdate = true;
    scene.add(this.instanced);

    // Pooled bullet tracer streaks
    const tracerGeo = new THREE.BoxGeometry(0.08, 0.08, 1);
    for (let i = 0; i < MAX_TRACERS; i++) {
      const tMat = new THREE.MeshBasicMaterial({ color: 0x00f5d4 });
      const mesh = new THREE.Mesh(tracerGeo, tMat);
      mesh.visible = false;
      scene.add(mesh);
      this.tracers.push({ active: false, mesh, age: 0, life: 0.12 });
    }
  }

  public spawn(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    colorHex: number,
    life = 0.45,
    sizeStart = 0.35,
    sizeEnd = 0.02,
    gravity = 9.8
  ): void {
    const idx = this.cursor;
    this.cursor = (this.cursor + 1) % MAX_PARTICLES;
    const s = this.slots[idx];
    s.active = true;
    s.x = x;
    s.y = y;
    s.z = z;
    s.vx = vx;
    s.vy = vy;
    s.vz = vz;
    s.age = 0;
    s.life = life;
    s.sizeStart = sizeStart;
    s.sizeEnd = sizeEnd;
    s.gravity = gravity;
    s.color.setHex(colorHex);
    this.instanced.setColorAt(idx, s.color);
    if (this.instanced.instanceColor) this.instanced.instanceColor.needsUpdate = true;
  }

  public spawnExplosion(x: number, y: number, z: number, scale = 1): void {
    const colors = [0xff2a85, 0xf97316, 0xfde047, 0x00f5d4];
    const count = Math.floor(26 * scale);
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (4 + Math.random() * 14) * scale;
      const vy = (4 + Math.random() * 12) * scale;
      const col = colors[i % colors.length];
      this.spawn(
        x + (Math.random() - 0.5) * 0.8,
        y + 0.5,
        z + (Math.random() - 0.5) * 0.8,
        Math.cos(ang) * spd,
        vy,
        Math.sin(ang) * spd,
        col,
        0.4 + Math.random() * 0.45,
        0.85 * scale,
        0.05,
        14
      );
    }
    // Dark smoke puffs
    for (let i = 0; i < 10; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 2 + Math.random() * 4;
      this.spawn(
        x,
        y + 0.8,
        z,
        Math.cos(ang) * spd,
        3 + Math.random() * 4,
        Math.sin(ang) * spd,
        0x334155,
        0.75 + Math.random() * 0.4,
        0.95 * scale,
        1.4 * scale,
        -1.5
      );
    }
  }

  public spawnSparks(x: number, y: number, z: number, colorHex = 0xfde047, count = 8): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 3 + Math.random() * 8;
      this.spawn(
        x,
        y,
        z,
        Math.cos(ang) * spd,
        2 + Math.random() * 5,
        Math.sin(ang) * spd,
        colorHex,
        0.25 + Math.random() * 0.2,
        0.24,
        0.02,
        16
      );
    }
  }

  public spawnSmoke(x: number, y: number, z: number, colorHex = 0xcbd5e1): void {
    this.spawn(
      x + (Math.random() - 0.5) * 0.3,
      y,
      z + (Math.random() - 0.5) * 0.3,
      (Math.random() - 0.5) * 1.4,
      1.2 + Math.random() * 1.4,
      (Math.random() - 0.5) * 1.4,
      colorHex,
      0.42,
      0.34,
      0.72,
      -1.2
    );
  }

  public spawnTracer(
    fromX: number,
    fromY: number,
    fromZ: number,
    toX: number,
    toY: number,
    toZ: number,
    colorHex: number
  ): void {
    const t = this.tracers[this.tracerCursor];
    this.tracerCursor = (this.tracerCursor + 1) % MAX_TRACERS;
    const dx = toX - fromX;
    const dy = toY - fromY;
    const dz = toZ - fromZ;
    const len = Math.max(0.2, Math.hypot(dx, dy, dz));

    t.active = true;
    t.age = 0;
    t.life = 0.09;
    t.mesh.visible = true;
    (t.mesh.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
    t.mesh.position.set((fromX + toX) * 0.5, (fromY + toY) * 0.5, (fromZ + toZ) * 0.5);
    t.mesh.lookAt(toX, toY, toZ);
    t.mesh.scale.set(1, 1, len);
  }

  public update(dt: number): void {
    let anyChanged = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const s = this.slots[i];
      if (!s.active) continue;
      anyChanged = true;
      s.age += dt;
      if (s.age >= s.life) {
        s.active = false;
        this.instanced.setMatrixAt(i, this.zeroMatrix);
        continue;
      }
      s.vy -= s.gravity * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      if (s.y < 0.1) {
        s.y = 0.1;
        s.vy *= -0.35;
      }
      const p = s.age / s.life;
      const sz = THREE.MathUtils.lerp(s.sizeStart, s.sizeEnd, p);
      this.dummy.position.set(s.x, s.y, s.z);
      this.dummy.rotation.set(s.age * 4, s.age * 3, 0);
      this.dummy.scale.setScalar(sz);
      this.dummy.updateMatrix();
      this.instanced.setMatrixAt(i, this.dummy.matrix);
    }
    if (anyChanged) {
      this.instanced.instanceMatrix.needsUpdate = true;
    }

    for (let i = 0; i < MAX_TRACERS; i++) {
      const t = this.tracers[i];
      if (!t.active) continue;
      t.age += dt;
      if (t.age >= t.life) {
        t.active = false;
        t.mesh.visible = false;
      }
    }
  }
}
