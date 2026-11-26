import * as THREE from 'three';

export interface ProceduralTextures {
  roadStraight: THREE.CanvasTexture;
  roadIntersection: THREE.CanvasTexture;
  sidewalk: THREE.CanvasTexture;
  buildingFacades: THREE.CanvasTexture[];
  contactShadow: THREE.CanvasTexture;
  rampChevron: THREE.CanvasTexture;
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  // 1. Road Straight Texture
  const roadCanvas = document.createElement('canvas');
  roadCanvas.width = 256;
  roadCanvas.height = 256;
  const rCtx = roadCanvas.getContext('2d')!;
  rCtx.fillStyle = '#141724';
  rCtx.fillRect(0, 0, 256, 256);

  // Subtle asphalt grain
  for (let i = 0; i < 650; i++) {
    const gx = Math.random() * 256;
    const gy = Math.random() * 256;
    rCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.22)';
    rCtx.fillRect(gx, gy, 2, 2);
  }

  // Outer glowing cyber shoulder lines
  rCtx.fillStyle = '#06b6d4';
  rCtx.fillRect(10, 0, 4, 256);
  rCtx.fillRect(242, 0, 4, 256);

  // Double gold/pink center divider dashes
  rCtx.fillStyle = '#fbbf24';
  for (let y = 12; y < 256; y += 64) {
    rCtx.fillRect(122, y, 4, 34);
    rCtx.fillRect(130, y, 4, 34);
  }
  const roadStraight = finalizeTexture(roadCanvas, maxAnisotropy);

  // 2. Road Intersection Texture (crosswalks)
  const intCanvas = document.createElement('canvas');
  intCanvas.width = 256;
  intCanvas.height = 256;
  const iCtx = intCanvas.getContext('2d')!;
  iCtx.fillStyle = '#151929';
  iCtx.fillRect(0, 0, 256, 256);
  iCtx.fillStyle = 'rgba(248,250,252,0.75)';
  for (let i = 24; i < 232; i += 28) {
    iCtx.fillRect(i, 6, 14, 22);
    iCtx.fillRect(i, 228, 14, 22);
    iCtx.fillRect(6, i, 22, 14);
    iCtx.fillRect(228, i, 22, 14);
  }
  // Center neon intersection emblem
  iCtx.strokeStyle = 'rgba(236, 72, 153, 0.45)';
  iCtx.lineWidth = 4;
  iCtx.strokeRect(86, 86, 84, 84);
  const roadIntersection = finalizeTexture(intCanvas, maxAnisotropy);

  // 3. Sidewalk Plaza Tile
  const swCanvas = document.createElement('canvas');
  swCanvas.width = 256;
  swCanvas.height = 256;
  const sCtx = swCanvas.getContext('2d')!;
  sCtx.fillStyle = '#23283d';
  sCtx.fillRect(0, 0, 256, 256);
  sCtx.strokeStyle = '#313854';
  sCtx.lineWidth = 3;
  for (let g = 0; g <= 256; g += 64) {
    sCtx.beginPath();
    sCtx.moveTo(g, 0);
    sCtx.lineTo(g, 256);
    sCtx.stroke();
    sCtx.beginPath();
    sCtx.moveTo(0, g);
    sCtx.lineTo(256, g);
    sCtx.stroke();
  }
  sCtx.strokeStyle = 'rgba(6, 182, 212, 0.28)';
  sCtx.lineWidth = 2;
  sCtx.strokeRect(2, 2, 252, 252);
  const sidewalk = finalizeTexture(swCanvas, maxAnisotropy, 3, 3);

  // 4. Anime Neon LA Skyscraper Facades (4 vibrant palettes)
  const palettes = [
    { wall: '#141326', litA: '#00f5d4', litB: '#ff2a85', trim: '#06b6d4' },
    { wall: '#1b1129', litA: '#ff4ecd', litB: '#fde047', trim: '#f43f5e' },
    { wall: '#0f1b2e', litA: '#38bdf8', litB: '#a855f7', trim: '#22d3ee' },
    { wall: '#1f1624', litA: '#fb923c', litB: '#2dd4bf', trim: '#fbbf24' },
  ];

  const buildingFacades = palettes.map((pal) => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 512;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = pal.wall;
    ctx.fillRect(0, 0, 256, 512);

    // Vertical neon accent pillars
    ctx.fillStyle = pal.trim;
    ctx.fillRect(4, 0, 5, 512);
    ctx.fillRect(247, 0, 5, 512);

    // Window grid
    const cols = 6;
    const rows = 14;
    const padX = 18;
    const colW = (256 - padX * 2) / cols;
    const rowH = 512 / rows;

    for (let r = 0; r < rows; r++) {
      // Horizontal neon floor band every 4 floors
      if (r % 4 === 0) {
        ctx.fillStyle = r % 8 === 0 ? pal.litA : pal.litB;
        ctx.fillRect(10, r * rowH, 236, 4);
      }
      for (let col = 0; col < cols; col++) {
        const wx = padX + col * colW + 4;
        const wy = r * rowH + 8;
        const ww = colW - 8;
        const wh = rowH - 14;
        const roll = Math.sin(r * 13.7 + col * 7.3);
        if (roll > 0.25) {
          ctx.fillStyle = pal.litA;
        } else if (roll < -0.35) {
          ctx.fillStyle = pal.litB;
        } else {
          ctx.fillStyle = '#0b0c18';
        }
        ctx.fillRect(wx, wy, ww, wh);
      }
    }
    return finalizeTexture(c, maxAnisotropy);
  });

  // 5. Radial Contact Shadow
  const shCanvas = document.createElement('canvas');
  shCanvas.width = 128;
  shCanvas.height = 128;
  const shCtx = shCanvas.getContext('2d')!;
  const grad = shCtx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(3, 4, 12, 0.72)');
  grad.addColorStop(0.55, 'rgba(3, 4, 12, 0.35)');
  grad.addColorStop(1, 'rgba(3, 4, 12, 0)');
  shCtx.fillStyle = grad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shCanvas);
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  contactShadow.needsUpdate = true;

  // 6. Stunt Ramp Chevron Texture
  const rampCanvas = document.createElement('canvas');
  rampCanvas.width = 256;
  rampCanvas.height = 256;
  const rmCtx = rampCanvas.getContext('2d')!;
  rmCtx.fillStyle = '#18182b';
  rmCtx.fillRect(0, 0, 256, 256);
  rmCtx.strokeStyle = '#00f5d4';
  rmCtx.lineWidth = 14;
  for (let y = 40; y <= 220; y += 58) {
    rmCtx.beginPath();
    rmCtx.moveTo(30, y + 32);
    rmCtx.lineTo(128, y - 16);
    rmCtx.lineTo(226, y + 32);
    rmCtx.stroke();
  }
  rmCtx.fillStyle = '#ff2a85';
  rmCtx.fillRect(0, 0, 14, 256);
  rmCtx.fillRect(242, 0, 14, 256);
  const rampChevron = finalizeTexture(rampCanvas, maxAnisotropy);

  return {
    roadStraight,
    roadIntersection,
    sidewalk,
    buildingFacades,
    contactShadow,
    rampChevron,
  };
}
