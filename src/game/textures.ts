import * as THREE from 'three';

export interface BuildingFacadeSet {
  albedo: THREE.CanvasTexture;
  emissive: THREE.CanvasTexture;
  roughness: number;
  metalness: number;
}

export interface ProceduralTextures {
  roadStraight: THREE.CanvasTexture;
  roadBump: THREE.CanvasTexture;
  roadIntersection: THREE.CanvasTexture;
  sidewalk: THREE.CanvasTexture;
  sand: THREE.CanvasTexture;
  stuntRoad: THREE.CanvasTexture;
  waterBump: THREE.CanvasTexture;
  buildingFacades: BuildingFacadeSet[];
  containerRibs: THREE.CanvasTexture;
  policeDoor: THREE.CanvasTexture;
  policeTape: THREE.CanvasTexture;
  rooftopWood: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  headlightBeam: THREE.CanvasTexture;
}

function makeTex(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1,
  isLinearData = false
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isLinearData ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  // 1. Realistic 4-Lane LA Asphalt Road + Bump Map
  const roadCanvas = document.createElement('canvas');
  roadCanvas.width = 512;
  roadCanvas.height = 512;
  const rCtx = roadCanvas.getContext('2d')!;
  rCtx.fillStyle = '#31353b';
  rCtx.fillRect(0, 0, 512, 512);

  // Subtle darker wheel-path wear in 4 lanes
  const laneCenters = [82, 192, 320, 430];
  laneCenters.forEach((lx) => {
    const grad = rCtx.createLinearGradient(lx - 38, 0, lx + 38, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.5, 'rgba(15,17,20,0.26)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    rCtx.fillStyle = grad;
    rCtx.fillRect(lx - 38, 0, 76, 512);
  });

  // Asphalt aggregate speckle + bump canvas
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 256;
  bumpCanvas.height = 256;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 4200; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 29432.123) % 1;
    const px = Math.abs(x) * 512;
    const py = Math.abs(y) * 512;
    rCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.12)';
    rCtx.fillRect(px, py, 2, 2);

    bCtx.fillStyle = i % 2 === 0 ? '#9c9c9c' : '#646464';
    bCtx.fillRect((px * 0.5) % 256, (py * 0.5) % 256, 2, 2);
  }

  // Subtle asphalt tar crack lines
  rCtx.strokeStyle = 'rgba(18,20,24,0.45)';
  rCtx.lineWidth = 1.5;
  rCtx.beginPath();
  rCtx.moveTo(140, 0);
  rCtx.lineTo(146, 180);
  rCtx.lineTo(136, 360);
  rCtx.lineTo(143, 512);
  rCtx.stroke();

  // Crisp white shoulder lines
  rCtx.fillStyle = 'rgba(241, 245, 249, 0.85)';
  rCtx.fillRect(14, 0, 5, 512);
  rCtx.fillRect(493, 0, 5, 512);

  // White dashed lane dividers (4-lane boulevard)
  rCtx.fillStyle = 'rgba(241, 245, 249, 0.82)';
  for (let y = 18; y < 512; y += 84) {
    rCtx.fillRect(132, y, 5, 42);
    rCtx.fillRect(375, y, 5, 42);
  }

  // California Double-Yellow Center Line
  rCtx.fillStyle = '#e5a91a';
  rCtx.fillRect(249, 0, 5, 512);
  rCtx.fillRect(258, 0, 5, 512);

  const roadStraight = makeTex(roadCanvas, maxAnisotropy);
  const roadBump = makeTex(bumpCanvas, maxAnisotropy, 2, 2, true);

  // 2. Realistic LA Intersection with Wide White Zebra Crosswalks (like Image 8)
  const intCanvas = document.createElement('canvas');
  intCanvas.width = 512;
  intCanvas.height = 512;
  const iCtx = intCanvas.getContext('2d')!;
  iCtx.fillStyle = '#31353b';
  iCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) {
    const px = ((i * 73) % 511);
    const py = ((i * 137) % 511);
    iCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.1)';
    iCtx.fillRect(px, py, 2, 2);
  }

  // Stop bars & Zebra Crosswalk stripes on all 4 approaches
  iCtx.fillStyle = 'rgba(245, 247, 250, 0.88)';
  for (let s = 38; s <= 452; s += 38) {
    // North & South crosswalks
    iCtx.fillRect(s, 10, 20, 44);
    iCtx.fillRect(s, 458, 20, 44);
    // West & East crosswalks
    iCtx.fillRect(10, s, 44, 20);
    iCtx.fillRect(458, s, 44, 20);
  }
  // Stop limit lines
  iCtx.fillRect(256, 60, 236, 5);
  iCtx.fillRect(20, 447, 236, 5);
  iCtx.fillRect(60, 20, 5, 236);
  iCtx.fillRect(447, 256, 5, 236);

  // Center cast-iron manhole cover
  iCtx.fillStyle = '#23262b';
  iCtx.beginPath();
  iCtx.arc(256, 256, 14, 0, Math.PI * 2);
  iCtx.fill();
  iCtx.strokeStyle = '#474c56';
  iCtx.lineWidth = 2;
  iCtx.stroke();
  const roadIntersection = makeTex(intCanvas, maxAnisotropy);

  // 3. Realistic LA Concrete Sidewalk Slab
  const swCanvas = document.createElement('canvas');
  swCanvas.width = 256;
  swCanvas.height = 256;
  const sCtx = swCanvas.getContext('2d')!;
  sCtx.fillStyle = '#aba7a0';
  sCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) {
    const px = (i * 53) % 256;
    const py = (i * 97) % 256;
    sCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.07)';
    sCtx.fillRect(px, py, 2, 2);
  }
  sCtx.strokeStyle = 'rgba(72, 70, 66, 0.45)';
  sCtx.lineWidth = 2;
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
  const sidewalk = makeTex(swCanvas, maxAnisotropy, 4, 4);

  // 4. Golden California Desert / Beach Sand (Images 1 & 4)
  const sandCanvas = document.createElement('canvas');
  sandCanvas.width = 256;
  sandCanvas.height = 256;
  const sdCtx = sandCanvas.getContext('2d')!;
  sdCtx.fillStyle = '#d7be96';
  sdCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 4) {
    const wave = Math.sin(y * 0.12) * 8;
    sdCtx.fillStyle = y % 8 === 0 ? 'rgba(255,248,230,0.14)' : 'rgba(168,136,92,0.12)';
    sdCtx.fillRect(0, y + wave * 0.1, 256, 2);
  }
  for (let i = 0; i < 1800; i++) {
    sdCtx.fillStyle = i % 2 === 0 ? 'rgba(255,250,240,0.12)' : 'rgba(140,110,70,0.12)';
    sdCtx.fillRect((i * 67) % 256, (i * 113) % 256, 2, 2);
  }
  const sand = makeTex(sandCanvas, maxAnisotropy, 28, 28);

  // 5. Red-and-White Curbed Stunt Track Tarmac (Exact match to Images 1 & 4!)
  const stCanvas = document.createElement('canvas');
  stCanvas.width = 256;
  stCanvas.height = 256;
  const stCtx = stCanvas.getContext('2d')!;
  stCtx.fillStyle = '#383c42';
  stCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    stCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.12)';
    stCtx.fillRect((i * 41) % 256, (i * 89) % 256, 2, 2);
  }
  // Alternating Red & White FIA Racing Curbs on left & right edges
  const stripeH = 32;
  for (let y = 0; y < 256; y += stripeH) {
    const isRed = (y / stripeH) % 2 === 0;
    stCtx.fillStyle = isRed ? '#c81e1e' : '#f1f5f9';
    stCtx.fillRect(0, y, 28, stripeH);
    stCtx.fillRect(228, y, 28, stripeH);
  }
  // Crisp white inner track lines & dashed center line
  stCtx.fillStyle = '#f8fafc';
  stCtx.fillRect(30, 0, 4, 256);
  stCtx.fillRect(222, 0, 4, 256);
  for (let y = 16; y < 256; y += 64) {
    stCtx.fillRect(126, y, 4, 32);
  }
  const stuntRoad = makeTex(stCanvas, maxAnisotropy, 1, 1);

  // 6. Ocean Water Wave Bump Map
  const wCanvas = document.createElement('canvas');
  wCanvas.width = 256;
  wCanvas.height = 256;
  const wCtx = wCanvas.getContext('2d')!;
  wCtx.fillStyle = '#808080';
  wCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 3) {
    for (let x = 0; x < 256; x += 4) {
      const v =
        128 +
        Math.sin(x * 0.09 + y * 0.05) * 42 +
        Math.cos(x * 0.04 - y * 0.11) * 38;
      const c = Math.max(0, Math.min(255, Math.round(v)));
      wCtx.fillStyle = `rgb(${c},${c},${c})`;
      wCtx.fillRect(x, y, 4, 3);
    }
  }
  const waterBump = makeTex(wCanvas, maxAnisotropy, 24, 24, true);

  // 7. 8 Realistic Los Angeles Building Facade Styles (Daytime realistic architecture + Nighttime lit interior windows)
  const archStyles = [
    // 0: Modern Sky-Blue Curtain Wall Glass Skyscraper (Image 1 & 7)
    {
      wall: '#67869e',
      mullion: '#9db4c4',
      spandrel: '#3f596e',
      winDayA: '#243b4d',
      winDayB: '#4a708a',
      litWarm: '#fef08a',
      litCool: '#bae6fd',
      cols: 8,
      rows: 18,
      glassHeavy: true,
      roughness: 0.18,
      metalness: 0.72,
    },
    // 1: US Bank Tower White Granite & Silver-Blue Glass (Image 8 icon & Downtown LA)
    {
      wall: '#d8d5ce',
      mullion: '#c2beb4',
      spandrel: '#c9c4ba',
      winDayA: '#334c5e',
      winDayB: '#47657a',
      litWarm: '#fde68a',
      litCool: '#e0f2fe',
      cols: 8,
      rows: 20,
      glassHeavy: false,
      roughness: 0.42,
      metalness: 0.28,
    },
    // 2: Classic Downtown LA Beige/Tan Stone Mid-Rise (Image 1 & Image 8 background buildings)
    {
      wall: '#bcae99',
      mullion: '#9e8f79',
      spandrel: '#a89982',
      winDayA: '#262b33',
      winDayB: '#363d47',
      litWarm: '#fed7aa',
      litCool: '#fef3c7',
      cols: 6,
      rows: 12,
      glassHeavy: false,
      roughness: 0.74,
      metalness: 0.08,
    },
    // 3: Modern Emerald-Teal Glass Office Tower (Image 1 right tower!)
    {
      wall: '#4d7c7d',
      mullion: '#8fb3b4',
      spandrel: '#2f5456',
      winDayA: '#1d3b3e',
      winDayB: '#38686b',
      litWarm: '#fef9c3',
      litCool: '#a5f3fc',
      cols: 10,
      rows: 18,
      glassHeavy: true,
      roughness: 0.16,
      metalness: 0.76,
    },
    // 4: Dark Bronze / Charcoal Corporate High-Rise (Image 7 night tower)
    {
      wall: '#3c3a38',
      mullion: '#635f59',
      spandrel: '#292726',
      winDayA: '#181b20',
      winDayB: '#2b313a',
      litWarm: '#fde047',
      litCool: '#f8fafc',
      cols: 8,
      rows: 16,
      glassHeavy: true,
      roughness: 0.24,
      metalness: 0.62,
    },
    // 5: Warm Terracotta / Sunset Boulevard Commercial Block
    {
      wall: '#b88c74',
      mullion: '#966d57',
      spandrel: '#a37860',
      winDayA: '#292524',
      winDayB: '#3f3a37',
      litWarm: '#ffedd5',
      litCool: '#fde68a',
      cols: 5,
      rows: 10,
      glassHeavy: false,
      roughness: 0.78,
      metalness: 0.06,
    },
    // 6: Industrial Concrete Warehouse / Port Facade (Image 4!)
    {
      wall: '#8c9196',
      mullion: '#6b7075',
      spandrel: '#767b80',
      winDayA: '#23282e',
      winDayB: '#323942',
      litWarm: '#fef08a',
      litCool: '#cbd5e1',
      cols: 5,
      rows: 8,
      glassHeavy: false,
      roughness: 0.82,
      metalness: 0.14,
    },
    // 7: Sleek Steel & Cool Slate Residential Tower
    {
      wall: '#84929f',
      mullion: '#aebbc7',
      spandrel: '#647280',
      winDayA: '#253342',
      winDayB: '#394c60',
      litWarm: '#fef3c7',
      litCool: '#e0f2fe',
      cols: 7,
      rows: 15,
      glassHeavy: false,
      roughness: 0.35,
      metalness: 0.42,
    },
  ];

  const buildingFacades: BuildingFacadeSet[] = archStyles.map((st, idx) => {
    const alb = document.createElement('canvas');
    alb.width = 256;
    alb.height = 512;
    const ctx = alb.getContext('2d')!;

    const emi = document.createElement('canvas');
    emi.width = 256;
    emi.height = 512;
    const eCtx = emi.getContext('2d')!;
    eCtx.fillStyle = '#000000';
    eCtx.fillRect(0, 0, 256, 512);

    // Base architectural wall
    ctx.fillStyle = st.wall;
    ctx.fillRect(0, 0, 256, 512);

    // Subtle vertical architectural pilasters
    ctx.fillStyle = st.mullion;
    ctx.fillRect(0, 0, 8, 512);
    ctx.fillRect(248, 0, 8, 512);

    const padX = st.glassHeavy ? 8 : 14;
    const colW = (256 - padX * 2) / st.cols;
    const rowH = 512 / st.rows;

    for (let r = 0; r < st.rows; r++) {
      // Floor slab spandrel band
      ctx.fillStyle = st.spandrel;
      ctx.fillRect(padX, r * rowH, 256 - padX * 2, st.glassHeavy ? 4 : 7);

      for (let c = 0; c < st.cols; c++) {
        const wx = padX + c * colW + (st.glassHeavy ? 1.5 : 4);
        const wy = r * rowH + (st.glassHeavy ? 5 : 9);
        const ww = colW - (st.glassHeavy ? 3 : 8);
        const wh = rowH - (st.glassHeavy ? 6.5 : 13);

        const hash = Math.sin((r + 1) * 19.31 + (c + 1) * 11.73 + idx * 5.1);
        ctx.fillStyle = hash > 0 ? st.winDayA : st.winDayB;
        ctx.fillRect(wx, wy, ww, wh);

        // Subtle sky reflection gradient on glass panes
        if (st.glassHeavy) {
          ctx.fillStyle = 'rgba(220, 240, 255, 0.14)';
          ctx.fillRect(wx, wy, ww, wh * 0.35);
        }

        // Nighttime office window illumination (only ~38% of offices lit for realism!)
        if (hash > 0.32) {
          eCtx.fillStyle = hash > 0.68 ? st.litWarm : st.litCool;
          eCtx.fillRect(wx + 1, wy + 1, Math.max(2, ww - 2), Math.max(2, wh - 2));
        }
      }
    }

    return {
      albedo: makeTex(alb, maxAnisotropy),
      emissive: makeTex(emi, maxAnisotropy),
      roughness: st.roughness,
      metalness: st.metalness,
    };
  });

  // 8. Corrugated Shipping Container Ribs (Image 4!)
  const contCanvas = document.createElement('canvas');
  contCanvas.width = 256;
  contCanvas.height = 128;
  const cCtx = contCanvas.getContext('2d')!;
  cCtx.fillStyle = '#d4d4d8';
  cCtx.fillRect(0, 0, 256, 128);
  for (let x = 0; x < 256; x += 8) {
    cCtx.fillStyle = x % 16 === 0 ? '#ffffff' : '#9ca3af';
    cCtx.fillRect(x, 8, 4, 112);
  }
  cCtx.strokeStyle = '#52525b';
  cCtx.lineWidth = 5;
  cCtx.strokeRect(2, 2, 252, 124);
  const containerRibs = makeTex(contCanvas, maxAnisotropy, 1, 1);

  // 9. LAPD Police Cruiser White Door Decal (Exact match to Image 6!)
  const pdCanvas = document.createElement('canvas');
  pdCanvas.width = 256;
  pdCanvas.height = 128;
  const pdCtx = pdCanvas.getContext('2d')!;
  pdCtx.fillStyle = '#f8fafc';
  pdCtx.fillRect(0, 0, 256, 128);
  // LAPD Gold/Navy Shield Emblem
  pdCtx.fillStyle = '#1e3a8a';
  pdCtx.beginPath();
  pdCtx.ellipse(76, 52, 16, 21, 0, 0, Math.PI * 2);
  pdCtx.fill();
  pdCtx.strokeStyle = '#d97706';
  pdCtx.lineWidth = 3;
  pdCtx.stroke();
  // Bold "POLICE" lettering
  pdCtx.fillStyle = '#0f172a';
  pdCtx.font = '900 28px Arial, sans-serif';
  pdCtx.fillText('POLICE', 106, 58);
  pdCtx.font = 'italic 600 11px Arial, sans-serif';
  pdCtx.fillStyle = '#334155';
  pdCtx.fillText('to protect and to serve', 106, 76);
  pdCtx.font = '700 12px monospace';
  pdCtx.fillText('82460', 106, 95);
  const policeDoor = makeTex(pdCanvas, maxAnisotropy);

  // 10. Yellow LAPD Crime Scene Tape (Exact match to Image 5!)
  const ptCanvas = document.createElement('canvas');
  ptCanvas.width = 512;
  ptCanvas.height = 64;
  const ptCtx = ptCanvas.getContext('2d')!;
  ptCtx.fillStyle = '#facc15';
  ptCtx.fillRect(0, 0, 512, 64);
  ptCtx.fillStyle = '#111827';
  ptCtx.font = '900 22px Arial, sans-serif';
  ptCtx.fillText('POLICE LINE - DO NOT CROSS', 18, 30);
  ptCtx.font = '700 13px Arial, sans-serif';
  ptCtx.fillText('LOS ANGELES POLICE DEPARTMENT', 48, 50);
  const policeTape = makeTex(ptCanvas, maxAnisotropy, 2, 1);

  // 11. Weathered Rooftop Wood Planks / Pier Decking (Image 4 rooftop ledge!)
  const rwCanvas = document.createElement('canvas');
  rwCanvas.width = 256;
  rwCanvas.height = 256;
  const rwCtx = rwCanvas.getContext('2d')!;
  rwCtx.fillStyle = '#9b9689';
  rwCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 32) {
    rwCtx.fillStyle = x % 64 === 0 ? 'rgba(60,55,48,0.16)' : 'rgba(240,235,225,0.12)';
    rwCtx.fillRect(x, 0, 30, 256);
    rwCtx.fillStyle = 'rgba(35,32,28,0.45)';
    rwCtx.fillRect(x + 30, 0, 2, 256);
  }
  const rooftopWood = makeTex(rwCanvas, maxAnisotropy, 3, 3);

  // 12. Soft Contact Shadow
  const shCanvas = document.createElement('canvas');
  shCanvas.width = 128;
  shCanvas.height = 128;
  const shCtx = shCanvas.getContext('2d')!;
  const grad = shCtx.createRadialGradient(64, 64, 10, 64, 64, 60);
  grad.addColorStop(0, 'rgba(8, 10, 14, 0.65)');
  grad.addColorStop(0.6, 'rgba(8, 10, 14, 0.28)');
  grad.addColorStop(1, 'rgba(8, 10, 14, 0)');
  shCtx.fillStyle = grad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shCanvas);
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  contactShadow.needsUpdate = true;

  // 13. Volumetric Headlight Ground Beam Cone Texture (Image 7!)
  const hbCanvas = document.createElement('canvas');
  hbCanvas.width = 128;
  hbCanvas.height = 256;
  const hbCtx = hbCanvas.getContext('2d')!;
  const hbGrad = hbCtx.createLinearGradient(0, 0, 0, 256);
  hbGrad.addColorStop(0, 'rgba(224, 242, 254, 0.55)');
  hbGrad.addColorStop(0.45, 'rgba(224, 242, 254, 0.18)');
  hbGrad.addColorStop(1, 'rgba(224, 242, 254, 0)');
  hbCtx.fillStyle = hbGrad;
  hbCtx.beginPath();
  hbCtx.moveTo(52, 0);
  hbCtx.lineTo(76, 0);
  hbCtx.lineTo(126, 256);
  hbCtx.lineTo(2, 256);
  hbCtx.closePath();
  hbCtx.fill();
  const headlightBeam = new THREE.CanvasTexture(hbCanvas);
  headlightBeam.colorSpace = THREE.SRGBColorSpace;
  headlightBeam.needsUpdate = true;

  return {
    roadStraight,
    roadBump,
    roadIntersection,
    sidewalk,
    sand,
    stuntRoad,
    waterBump,
    buildingFacades,
    containerRibs,
    policeDoor,
    policeTape,
    rooftopWood,
    contactShadow,
    headlightBeam,
  };
}
