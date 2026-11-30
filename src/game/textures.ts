import * as THREE from 'three';

export interface BuildingFacadeSet {
  albedo: THREE.CanvasTexture;
  emissive: THREE.CanvasTexture;
}

export interface ProceduralTextures {
  roadStraight: THREE.CanvasTexture;
  roadIntersection: THREE.CanvasTexture;
  sidewalk: THREE.CanvasTexture;
  sand: THREE.CanvasTexture;
  grass: THREE.CanvasTexture;
  stuntRoad: THREE.CanvasTexture;
  garageFloor: THREE.CanvasTexture;
  runwayAsphalt: THREE.CanvasTexture;
  redPlaid: THREE.CanvasTexture;
  waterWave: THREE.CanvasTexture;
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
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAnisotropy);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  // 1. Crisp High-Contrast 4-Lane LA Asphalt Road
  const roadCanvas = document.createElement('canvas');
  roadCanvas.width = 256;
  roadCanvas.height = 256;
  const rCtx = roadCanvas.getContext('2d')!;
  rCtx.fillStyle = '#25282e';
  rCtx.fillRect(0, 0, 256, 256);

  const laneCenters = [42, 96, 160, 214];
  laneCenters.forEach((lx) => {
    const grad = rCtx.createLinearGradient(lx - 20, 0, lx + 20, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.5, 'rgba(10,12,15,0.32)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    rCtx.fillStyle = grad;
    rCtx.fillRect(lx - 20, 0, 40, 256);
  });

  for (let i = 0; i < 1600; i++) {
    const px = (i * 73) % 256;
    const py = (i * 139) % 256;
    rCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.14)';
    rCtx.fillRect(px, py, 2, 2);
  }

  // Concrete gutter curbs + white shoulder lines
  rCtx.fillStyle = '#73767d';
  rCtx.fillRect(0, 0, 5, 256);
  rCtx.fillRect(251, 0, 5, 256);
  rCtx.fillStyle = '#e2e8f0';
  rCtx.fillRect(8, 0, 3, 256);
  rCtx.fillRect(245, 0, 3, 256);

  // Dashed lane lines
  for (let y = 10; y < 256; y += 44) {
    rCtx.fillRect(66, y, 3, 22);
    rCtx.fillRect(187, y, 3, 22);
  }

  // California Double-Yellow Center Line
  rCtx.fillStyle = '#eab308';
  rCtx.fillRect(124, 0, 3, 256);
  rCtx.fillRect(129, 0, 3, 256);
  const roadStraight = makeTex(roadCanvas, maxAnisotropy);

  // 2. LA Intersection with Zebra Crosswalks
  const intCanvas = document.createElement('canvas');
  intCanvas.width = 256;
  intCanvas.height = 256;
  const iCtx = intCanvas.getContext('2d')!;
  iCtx.fillStyle = '#25282e';
  iCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1200; i++) {
    iCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.12)';
    iCtx.fillRect((i * 59) % 256, (i * 107) % 256, 2, 2);
  }
  iCtx.fillStyle = '#e2e8f0';
  for (let s = 20; s <= 226; s += 20) {
    iCtx.fillRect(s, 6, 10, 22);
    iCtx.fillRect(s, 228, 10, 22);
    iCtx.fillRect(6, s, 22, 10);
    iCtx.fillRect(228, s, 22, 10);
  }
  iCtx.fillRect(128, 31, 118, 3);
  iCtx.fillRect(10, 222, 118, 3);
  iCtx.fillRect(31, 10, 3, 118);
  iCtx.fillRect(222, 128, 3, 118);
  const roadIntersection = makeTex(intCanvas, maxAnisotropy);

  // 3. LA Concrete Sidewalk
  const swCanvas = document.createElement('canvas');
  swCanvas.width = 128;
  swCanvas.height = 128;
  const sCtx = swCanvas.getContext('2d')!;
  sCtx.fillStyle = '#9ca0a6';
  sCtx.fillRect(0, 0, 128, 128);
  sCtx.strokeStyle = 'rgba(55, 58, 64, 0.48)';
  sCtx.lineWidth = 2;
  for (let g = 0; g <= 128; g += 32) {
    sCtx.beginPath();
    sCtx.moveTo(g, 0);
    sCtx.lineTo(g, 128);
    sCtx.stroke();
    sCtx.beginPath();
    sCtx.moveTo(0, g);
    sCtx.lineTo(128, g);
    sCtx.stroke();
  }
  const sidewalk = makeTex(swCanvas, maxAnisotropy, 6, 6);

  // 4. Golden California Sand
  const sandCanvas = document.createElement('canvas');
  sandCanvas.width = 128;
  sandCanvas.height = 128;
  const sdCtx = sandCanvas.getContext('2d')!;
  sdCtx.fillStyle = '#cbb082';
  sdCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 900; i++) {
    sdCtx.fillStyle = i % 2 === 0 ? 'rgba(255,248,230,0.12)' : 'rgba(120,92,54,0.14)';
    sdCtx.fillRect((i * 47) % 128, (i * 83) % 128, 2, 2);
  }
  const sand = makeTex(sandCanvas, maxAnisotropy, 64, 64);

  // 5. Park / Hills Olive-Green Grass
  const grCanvas = document.createElement('canvas');
  grCanvas.width = 128;
  grCanvas.height = 128;
  const grCtx = grCanvas.getContext('2d')!;
  grCtx.fillStyle = '#536b43';
  grCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 900; i++) {
    grCtx.fillStyle = i % 2 === 0 ? 'rgba(130,165,90,0.18)' : 'rgba(42,58,32,0.18)';
    grCtx.fillRect((i * 37) % 128, (i * 91) % 128, 2, 2);
  }
  const grass = makeTex(grCanvas, maxAnisotropy, 48, 48);

  // 6. Red-and-White FIA Stunt Track
  const stCanvas = document.createElement('canvas');
  stCanvas.width = 256;
  stCanvas.height = 256;
  const stCtx = stCanvas.getContext('2d')!;
  stCtx.fillStyle = '#2d3138';
  stCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    stCtx.fillStyle = (y / 32) % 2 === 0 ? '#dc2626' : '#f8fafc';
    stCtx.fillRect(0, y, 26, 32);
    stCtx.fillRect(230, y, 26, 32);
  }
  stCtx.fillStyle = '#f8fafc';
  stCtx.fillRect(28, 0, 4, 256);
  stCtx.fillRect(224, 0, 4, 256);
  for (let y = 16; y < 256; y += 64) stCtx.fillRect(126, y, 4, 32);
  const stuntRoad = makeTex(stCanvas, maxAnisotropy, 1, 1);

  // 7. Walk-In LAC Luxury Showroom Garage Tile Floor (Matching Screenshot 9!)
  const gfCanvas = document.createElement('canvas');
  gfCanvas.width = 256;
  gfCanvas.height = 256;
  const gfCtx = gfCanvas.getContext('2d')!;
  gfCtx.fillStyle = '#6c727c';
  gfCtx.fillRect(0, 0, 256, 256);
  for (let ty = 0; ty < 256; ty += 64) {
    for (let tx = 0; tx < 256; tx += 64) {
      gfCtx.fillStyle = ((tx + ty) / 64) % 2 === 0 ? '#747b86' : '#656b75';
      gfCtx.fillRect(tx + 2, ty + 2, 60, 60);
    }
  }
  gfCtx.fillStyle = 'rgba(250, 204, 21, 0.7)';
  gfCtx.fillRect(0, 4, 256, 4);
  const garageFloor = makeTex(gfCanvas, maxAnisotropy, 6, 5);

  // 8. LAX Runway Asphalt with Centerline & Piano-Key Markings
  const rwAsphalt = document.createElement('canvas');
  rwAsphalt.width = 256;
  rwAsphalt.height = 256;
  const raCtx = rwAsphalt.getContext('2d')!;
  raCtx.fillStyle = '#23262c';
  raCtx.fillRect(0, 0, 256, 256);
  raCtx.fillStyle = '#e2e8f0';
  raCtx.fillRect(8, 0, 5, 256);
  raCtx.fillRect(243, 0, 5, 256);
  for (let y = 16; y < 256; y += 64) {
    raCtx.fillRect(123, y, 10, 36);
  }
  const runwayAsphalt = makeTex(rwAsphalt, maxAnisotropy, 1, 18);

  // 9. Red & Black Flannel Plaid Accent (PewDiePie Photo 1!)
  const plCanvas = document.createElement('canvas');
  plCanvas.width = 128;
  plCanvas.height = 128;
  const plCtx = plCanvas.getContext('2d')!;
  plCtx.fillStyle = '#991b1b';
  plCtx.fillRect(0, 0, 128, 128);
  plCtx.fillStyle = '#111318';
  for (let p = 0; p < 128; p += 32) {
    plCtx.fillRect(p, 0, 14, 128);
  }
  plCtx.fillStyle = 'rgba(15, 17, 22, 0.68)';
  for (let p = 0; p < 128; p += 32) {
    plCtx.fillRect(0, p, 128, 14);
  }
  const redPlaid = makeTex(plCanvas, maxAnisotropy, 2, 2);

  // 10. Crisp Ocean Water Texture
  const wCanvas = document.createElement('canvas');
  wCanvas.width = 128;
  wCanvas.height = 128;
  const wCtx = wCanvas.getContext('2d')!;
  wCtx.fillStyle = '#0d4f7c';
  wCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 6) {
    wCtx.fillStyle = y % 12 === 0 ? 'rgba(125,211,252,0.16)' : 'rgba(7,34,59,0.22)';
    wCtx.fillRect(0, y, 128, 3);
  }
  const waterWave = makeTex(wCanvas, maxAnisotropy, 36, 36);

  // 11. 8 Architectural LA Facades with Baked Recess Shadows & Lintels (Zero Flat Washed-Out Look!)
  const archStyles = [
    // 0: Deep Steel-Blue Curtain-Wall Skyscraper
    {
      wall: '#3d5469',
      mullion: '#6d88a1',
      spandrel: '#243544',
      winDayA: '#132433',
      winDayB: '#1e3a52',
      litWarm: '#fde047',
      litCool: '#7dd3fc',
      cols: 8,
      rows: 16,
      glassHeavy: true,
    },
    // 1: US Bank Tower Limestone & Slate Glass
    {
      wall: '#c7c2b8',
      mullion: '#9c968b',
      spandrel: '#aba498',
      winDayA: '#1e2f3d',
      winDayB: '#2b4254',
      litWarm: '#fde68a',
      litCool: '#bae6fd',
      cols: 8,
      rows: 18,
      glassHeavy: false,
    },
    // 2: LA Classic Brick/Brownstone Apartment (Matching Screenshot 7!)
    {
      wall: '#8c6249',
      mullion: '#6e4934',
      spandrel: '#b5a38e',
      winDayA: '#1c1f24',
      winDayB: '#292e36',
      litWarm: '#fed7aa',
      litCool: '#fef08a',
      cols: 5,
      rows: 11,
      glassHeavy: false,
    },
    // 3: Modern Emerald-Cyan Cylindrical/Curved Glass Tower
    {
      wall: '#2d5c63',
      mullion: '#669aa1',
      spandrel: '#1a3b40',
      winDayA: '#10282c',
      winDayB: '#1d464d',
      litWarm: '#fef9c3',
      litCool: '#67e8f9',
      cols: 10,
      rows: 16,
      glassHeavy: true,
    },
    // 4: Dark Charcoal Corporate High-Rise
    {
      wall: '#2b2d33',
      mullion: '#4b4f59',
      spandrel: '#1b1d22',
      winDayA: '#101318',
      winDayB: '#1d2430',
      litWarm: '#facc15',
      litCool: '#e2e8f0',
      cols: 8,
      rows: 16,
      glassHeavy: true,
    },
    // 5: Warm Santa Monica Cream/Sandstone Hotel Facade
    {
      wall: '#c9b79c',
      mullion: '#9e8b70',
      spandrel: '#b09d82',
      winDayA: '#222b35',
      winDayB: '#32404f',
      litWarm: '#ffedd5',
      litCool: '#fde68a',
      cols: 6,
      rows: 10,
      glassHeavy: false,
    },
    // 6: Industrial Concrete Port & Warehouse Facade
    {
      wall: '#757b82',
      mullion: '#545961',
      spandrel: '#5f656d',
      winDayA: '#1b2026',
      winDayB: '#28303a',
      litWarm: '#fef08a',
      litCool: '#cbd5e1',
      cols: 5,
      rows: 8,
      glassHeavy: false,
    },
    // 7: LAPD Precinct & Civic Stone Facade
    {
      wall: '#6e7c8a',
      mullion: '#93a2b0',
      spandrel: '#4f5d6b',
      winDayA: '#182430',
      winDayB: '#25374a',
      litWarm: '#fef3c7',
      litCool: '#bae6fd',
      cols: 7,
      rows: 14,
      glassHeavy: false,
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

    ctx.fillStyle = st.wall;
    ctx.fillRect(0, 0, 256, 512);

    // Architectural corner pilasters
    ctx.fillStyle = st.mullion;
    ctx.fillRect(0, 0, 9, 512);
    ctx.fillRect(247, 0, 9, 512);

    const padX = st.glassHeavy ? 8 : 14;
    const colW = (256 - padX * 2) / st.cols;
    const rowH = 512 / st.rows;

    for (let r = 0; r < st.rows; r++) {
      // Floor cornice / spandrel ledge + drop shadow underneath
      ctx.fillStyle = st.spandrel;
      ctx.fillRect(0, r * rowH, 256, st.glassHeavy ? 5 : 8);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(0, r * rowH + (st.glassHeavy ? 5 : 8), 256, 3);

      for (let c = 0; c < st.cols; c++) {
        const wx = padX + c * colW + (st.glassHeavy ? 2 : 5);
        const wy = r * rowH + (st.glassHeavy ? 6 : 11);
        const ww = colW - (st.glassHeavy ? 4 : 10);
        const wh = rowH - (st.glassHeavy ? 8 : 16);

        // Baked recessed window frame shadow
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(wx - 1.5, wy - 1.5, ww + 3, wh + 3);

        const hash = Math.sin((r + 1) * 19.31 + (c + 1) * 11.73 + idx * 5.1);
        ctx.fillStyle = hash > 0 ? st.winDayA : st.winDayB;
        ctx.fillRect(wx, wy, ww, wh);

        // Crisp diagonal sky reflection band
        ctx.fillStyle = 'rgba(186, 230, 253, 0.16)';
        ctx.fillRect(wx + 1, wy + 1, ww - 2, wh * 0.34);

        if (hash > 0.34) {
          eCtx.fillStyle = hash > 0.68 ? st.litWarm : st.litCool;
          eCtx.fillRect(wx + 1, wy + 1, Math.max(2, ww - 2), Math.max(2, wh - 2));
        }
      }
    }

    return {
      albedo: makeTex(alb, maxAnisotropy),
      emissive: makeTex(emi, maxAnisotropy),
    };
  });

  // 12. Corrugated Shipping Container Ribs
  const contCanvas = document.createElement('canvas');
  contCanvas.width = 128;
  contCanvas.height = 64;
  const cCtx = contCanvas.getContext('2d')!;
  cCtx.fillStyle = '#d4d4d8';
  cCtx.fillRect(0, 0, 128, 64);
  for (let x = 0; x < 128; x += 8) {
    cCtx.fillStyle = x % 16 === 0 ? '#f4f4f5' : '#71717a';
    cCtx.fillRect(x, 4, 4, 56);
  }
  const containerRibs = makeTex(contCanvas, maxAnisotropy, 1, 1);

  // 13. LAPD Police Cruiser Door Decal
  const pdCanvas = document.createElement('canvas');
  pdCanvas.width = 256;
  pdCanvas.height = 128;
  const pdCtx = pdCanvas.getContext('2d')!;
  pdCtx.fillStyle = '#f8fafc';
  pdCtx.fillRect(0, 0, 256, 128);
  pdCtx.fillStyle = '#1e3a8a';
  pdCtx.beginPath();
  pdCtx.ellipse(72, 54, 15, 20, 0, 0, Math.PI * 2);
  pdCtx.fill();
  pdCtx.strokeStyle = '#d97706';
  pdCtx.lineWidth = 3;
  pdCtx.stroke();
  pdCtx.fillStyle = '#0f172a';
  pdCtx.font = '900 28px Arial, sans-serif';
  pdCtx.fillText('POLICE', 102, 58);
  pdCtx.font = '700 12px monospace';
  pdCtx.fillStyle = '#334155';
  pdCtx.fillText('LAPD 82460', 102, 82);
  const policeDoor = makeTex(pdCanvas, maxAnisotropy);

  // 14. Yellow LAPD Crime Scene Tape
  const ptCanvas = document.createElement('canvas');
  ptCanvas.width = 256;
  ptCanvas.height = 32;
  const ptCtx = ptCanvas.getContext('2d')!;
  ptCtx.fillStyle = '#facc15';
  ptCtx.fillRect(0, 0, 256, 32);
  ptCtx.fillStyle = '#111827';
  ptCtx.font = '900 13px Arial, sans-serif';
  ptCtx.fillText('POLICE LINE DO NOT CROSS', 14, 21);
  const policeTape = makeTex(ptCanvas, maxAnisotropy, 2, 1);

  // 15. Weathered Rooftop & Pier Wood Planks
  const rwCanvas = document.createElement('canvas');
  rwCanvas.width = 128;
  rwCanvas.height = 128;
  const rwCtx = rwCanvas.getContext('2d')!;
  rwCtx.fillStyle = '#7c6750';
  rwCtx.fillRect(0, 0, 128, 128);
  for (let x = 0; x < 128; x += 16) {
    rwCtx.fillStyle = x % 32 === 0 ? 'rgba(40,30,20,0.22)' : 'rgba(220,200,175,0.12)';
    rwCtx.fillRect(x, 0, 14, 128);
    rwCtx.fillStyle = 'rgba(25,20,15,0.5)';
    rwCtx.fillRect(x + 14, 0, 2, 128);
  }
  const rooftopWood = makeTex(rwCanvas, maxAnisotropy, 4, 4);

  // 16. Soft Contact Shadow
  const shCanvas = document.createElement('canvas');
  shCanvas.width = 64;
  shCanvas.height = 64;
  const shCtx = shCanvas.getContext('2d')!;
  const grad = shCtx.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(6, 8, 12, 0.62)');
  grad.addColorStop(0.6, 'rgba(6, 8, 12, 0.25)');
  grad.addColorStop(1, 'rgba(6, 8, 12, 0)');
  shCtx.fillStyle = grad;
  shCtx.fillRect(0, 0, 64, 64);
  const contactShadow = new THREE.CanvasTexture(shCanvas);
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  contactShadow.needsUpdate = true;

  // 17. Headlight Ground Beam Cone
  const hbCanvas = document.createElement('canvas');
  hbCanvas.width = 64;
  hbCanvas.height = 128;
  const hbCtx = hbCanvas.getContext('2d')!;
  const hbGrad = hbCtx.createLinearGradient(0, 0, 0, 128);
  hbGrad.addColorStop(0, 'rgba(224, 242, 254, 0.5)');
  hbGrad.addColorStop(0.5, 'rgba(224, 242, 254, 0.16)');
  hbGrad.addColorStop(1, 'rgba(224, 242, 254, 0)');
  hbCtx.fillStyle = hbGrad;
  hbCtx.beginPath();
  hbCtx.moveTo(26, 0);
  hbCtx.lineTo(38, 0);
  hbCtx.lineTo(63, 128);
  hbCtx.lineTo(1, 128);
  hbCtx.closePath();
  hbCtx.fill();
  const headlightBeam = new THREE.CanvasTexture(hbCanvas);
  headlightBeam.colorSpace = THREE.SRGBColorSpace;
  headlightBeam.needsUpdate = true;

  return {
    roadStraight,
    roadIntersection,
    sidewalk,
    sand,
    grass,
    stuntRoad,
    garageFloor,
    runwayAsphalt,
    redPlaid,
    waterWave,
    buildingFacades,
    containerRibs,
    policeDoor,
    policeTape,
    rooftopWood,
    contactShadow,
    headlightBeam,
  };
}
