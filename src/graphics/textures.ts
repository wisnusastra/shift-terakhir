import * as THREE from 'three';

export interface RetroTexturePack {
  floorTile: THREE.CanvasTexture;
  ceilingGrid: THREE.CanvasTexture;
  wallPlaster: THREE.CanvasTexture;
  backroomWall: THREE.CanvasTexture;
  jayaMartSign: THREE.CanvasTexture;
  doorSticker: THREE.CanvasTexture;
  wetAsphalt: THREE.CanvasTexture;
  cardboard: THREE.CanvasTexture;
  lockerMetal: THREE.CanvasTexture;
  breakerPanel: THREE.CanvasTexture;
  counterWood: THREE.CanvasTexture;
  shelfBack: THREE.CanvasTexture;
  rainStreak: THREE.CanvasTexture;
  promoPoster1: THREE.CanvasTexture;
  promoPoster2: THREE.CanvasTexture;
  cctvWarningSign: THREE.CanvasTexture;
  welcomeMat: THREE.CanvasTexture;
  wetFloorSign: THREE.CanvasTexture;
  cigaretteShelf: THREE.CanvasTexture;
  faceCustomer: THREE.CanvasTexture;
  faceCustomer2: THREE.CanvasTexture;
  faceIntruder: THREE.CanvasTexture;
  jacketFabricDark: THREE.CanvasTexture;
  jacketFabricBlue: THREE.CanvasTexture;
  jacketFabricMaroon: THREE.CanvasTexture;
  kostFloorWood: THREE.CanvasTexture;
  kostWall: THREE.CanvasTexture;
  kostDoorWood: THREE.CanvasTexture;
  kostBedSheet: THREE.CanvasTexture;
  laptopScreen: THREE.CanvasTexture;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function toRetroTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  transparent = false
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearMipmapNearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (transparent) {
    tex.premultiplyAlpha = false;
  }
  tex.needsUpdate = true;
  return tex;
}

function addNoise(ctx: CanvasRenderingContext2D, w: number, h: number, strength: number): void {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * strength;
    d[i] = Math.max(0, Math.min(255, d[i] + n));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
  }
  ctx.putImageData(img, 0, 0);
}

export function createRetroTextures(): RetroTexturePack {
  // 1. Keramik minimarket 40x40cm pudar
  const [floorC, floorCtx] = makeCanvas(128, 128);
  floorCtx.fillStyle = '#bfc4bc';
  floorCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 2; y++) {
    for (let x = 0; x < 2; x++) {
      floorCtx.fillStyle = (x + y) % 2 === 0 ? '#c3c8bf' : '#b7bdb4';
      floorCtx.fillRect(x * 64 + 2, y * 64 + 2, 60, 60);
    }
  }
  floorCtx.strokeStyle = '#6f756e';
  floorCtx.lineWidth = 3;
  floorCtx.strokeRect(1, 1, 62, 62);
  floorCtx.strokeRect(65, 1, 62, 62);
  floorCtx.strokeRect(1, 65, 62, 62);
  floorCtx.strokeRect(65, 65, 62, 62);
  addNoise(floorCtx, 128, 128, 20);
  const floorTile = toRetroTexture(floorC, 9, 10);

  // 2. Plafon akustik kotak
  const [ceilC, ceilCtx] = makeCanvas(128, 128);
  ceilCtx.fillStyle = '#8b918c';
  ceilCtx.fillRect(0, 0, 128, 128);
  ceilCtx.fillStyle = '#aeb4ae';
  ceilCtx.fillRect(4, 4, 56, 56);
  ceilCtx.fillRect(68, 4, 56, 56);
  ceilCtx.fillRect(4, 68, 56, 56);
  ceilCtx.fillRect(68, 68, 56, 56);
  addNoise(ceilCtx, 128, 128, 22);
  const ceilingGrid = toRetroTexture(ceilC, 6, 7);

  // 3. Dinding toko krem dengan garis merah-kuning khas minimarket lokal
  const [wallC, wallCtx] = makeCanvas(128, 128);
  wallCtx.fillStyle = '#c8c4b4';
  wallCtx.fillRect(0, 0, 128, 128);
  // Plin bawah agak kotor
  wallCtx.fillStyle = '#6b675c';
  wallCtx.fillRect(0, 114, 128, 14);
  // Garis aksen minimarket di bagian atas
  wallCtx.fillStyle = '#a8292b';
  wallCtx.fillRect(0, 10, 128, 7);
  wallCtx.fillStyle = '#d19d2e';
  wallCtx.fillRect(0, 17, 128, 4);
  addNoise(wallCtx, 128, 128, 18);
  const wallPlaster = toRetroTexture(wallC, 4, 1);

  // 4. Dinding ruang gudang agak kusam & lembab
  const [backC, backCtx] = makeCanvas(128, 128);
  backCtx.fillStyle = '#8d8c80';
  backCtx.fillRect(0, 0, 128, 128);
  const grad = backCtx.createLinearGradient(0, 80, 0, 128);
  grad.addColorStop(0, 'rgba(35, 38, 32, 0)');
  grad.addColorStop(1, 'rgba(35, 38, 32, 0.55)');
  backCtx.fillStyle = grad;
  backCtx.fillRect(0, 80, 128, 48);
  addNoise(backCtx, 128, 128, 28);
  const backroomWall = toRetroTexture(backC, 3, 1);

  // 5. Papan Neon JAYA MART 24 JAM
  const [signC, signCtx] = makeCanvas(512, 128);
  signCtx.fillStyle = '#182b47';
  signCtx.fillRect(0, 0, 512, 128);
  signCtx.fillStyle = '#cc292b';
  signCtx.fillRect(0, 0, 512, 22);
  signCtx.fillStyle = '#e5b22c';
  signCtx.fillRect(0, 22, 512, 10);
  signCtx.fillStyle = '#cc292b';
  signCtx.fillRect(0, 110, 512, 18);
  signCtx.fillStyle = '#f8f8f0';
  signCtx.font = 'bold 54px monospace';
  signCtx.textAlign = 'center';
  signCtx.textBaseline = 'middle';
  signCtx.fillText('JAYA MART', 220, 72);
  signCtx.fillStyle = '#ffd54a';
  signCtx.font = 'bold 28px monospace';
  signCtx.fillText('24 JAM', 432, 72);
  addNoise(signCtx, 512, 128, 14);
  const jayaMartSign = toRetroTexture(signC, 1, 1);

  // 6. Stiker pintu kaca "BUKA 24 JAM / DORONG"
  const [stC, stCtx] = makeCanvas(128, 128);
  stCtx.fillStyle = '#1b3557';
  stCtx.fillRect(0, 0, 128, 128);
  stCtx.strokeStyle = '#f2c230';
  stCtx.lineWidth = 6;
  stCtx.strokeRect(4, 4, 120, 120);
  stCtx.fillStyle = '#ffffff';
  stCtx.font = 'bold 20px monospace';
  stCtx.textAlign = 'center';
  stCtx.fillText('BUKA', 64, 38);
  stCtx.fillStyle = '#ffd644';
  stCtx.font = 'bold 24px monospace';
  stCtx.fillText('24 JAM', 64, 68);
  stCtx.fillStyle = '#e85d5d';
  stCtx.font = 'bold 16px monospace';
  stCtx.fillText('DORONG', 64, 102);
  const doorSticker = toRetroTexture(stC, 1, 1);

  // 7. Aspal basah malam
  const [aspC, aspCtx] = makeCanvas(128, 128);
  aspCtx.fillStyle = '#1d2024';
  aspCtx.fillRect(0, 0, 128, 128);
  // Garis parkir samar
  aspCtx.fillStyle = '#5f5b44';
  aspCtx.fillRect(60, 0, 8, 128);
  addNoise(aspCtx, 128, 128, 30);
  const wetAsphalt = toRetroTexture(aspC, 5, 5);

  // 8. Kardus minuman
  const [cbC, cbCtx] = makeCanvas(128, 128);
  cbCtx.fillStyle = '#8b6843';
  cbCtx.fillRect(0, 0, 128, 128);
  cbCtx.fillStyle = '#6f5132';
  cbCtx.fillRect(0, 58, 128, 12);
  cbCtx.fillStyle = '#2d251d';
  cbCtx.font = 'bold 18px monospace';
  cbCtx.textAlign = 'center';
  cbCtx.fillText('AIR MINERAL', 64, 38);
  cbCtx.fillText('ISI 24', 64, 96);
  addNoise(cbCtx, 128, 128, 22);
  const cardboard = toRetroTexture(cbC, 1, 1);

  // 9. Loker besi gudang
  const [lkC, lkCtx] = makeCanvas(128, 256);
  lkCtx.fillStyle = '#4c575c';
  lkCtx.fillRect(0, 0, 128, 256);
  lkCtx.strokeStyle = '#262d30';
  lkCtx.lineWidth = 6;
  lkCtx.strokeRect(4, 4, 120, 248);
  // Ventilasi loker (celah untuk mengintip!)
  lkCtx.fillStyle = '#161b1d';
  for (let i = 0; i < 6; i++) {
    lkCtx.fillRect(24, 28 + i * 14, 80, 6);
  }
  lkCtx.fillStyle = '#8c999f';
  lkCtx.fillRect(98, 120, 10, 28);
  addNoise(lkCtx, 128, 256, 22);
  const lockerMetal = toRetroTexture(lkC, 1, 1);

  // 10. Panel listrik (MCB)
  const [brC, brCtx] = makeCanvas(128, 128);
  brCtx.fillStyle = '#5c615f';
  brCtx.fillRect(0, 0, 128, 128);
  brCtx.strokeStyle = '#2a2e2c';
  brCtx.lineWidth = 6;
  brCtx.strokeRect(4, 4, 120, 120);
  brCtx.fillStyle = '#d9b526';
  brCtx.beginPath();
  brCtx.moveTo(64, 24);
  brCtx.lineTo(94, 76);
  brCtx.lineTo(34, 76);
  brCtx.closePath();
  brCtx.fill();
  brCtx.fillStyle = '#111';
  brCtx.font = 'bold 28px monospace';
  brCtx.textAlign = 'center';
  brCtx.fillText('!', 64, 68);
  brCtx.fillStyle = '#d43c3c';
  brCtx.font = 'bold 14px monospace';
  brCtx.fillText('LISTRIK', 64, 104);
  addNoise(brCtx, 128, 128, 18);
  const breakerPanel = toRetroTexture(brC, 1, 1);

  // 11. Meja kasir
  const [ctC, ctCtx] = makeCanvas(128, 128);
  ctCtx.fillStyle = '#2d4558';
  ctCtx.fillRect(0, 0, 128, 128);
  ctCtx.fillStyle = '#b42f31';
  ctCtx.fillRect(0, 14, 128, 10);
  ctCtx.fillStyle = '#d8a530';
  ctCtx.fillRect(0, 24, 128, 5);
  addNoise(ctCtx, 128, 128, 16);
  const counterWood = toRetroTexture(ctC, 2, 1);

  // 12. Papan belakang rak gondola
  const [shC, shCtx] = makeCanvas(128, 128);
  shCtx.fillStyle = '#adb4ad';
  shCtx.fillRect(0, 0, 128, 128);
  shCtx.fillStyle = '#8b928b';
  for (let y = 16; y < 128; y += 28) {
    shCtx.fillRect(0, y, 128, 4);
  }
  addNoise(shCtx, 128, 128, 16);
  const shelfBack = toRetroTexture(shC, 2, 1);

  // 13. Garis tetesan hujan kaca
  const [rnC, rnCtx] = makeCanvas(128, 128);
  rnCtx.clearRect(0, 0, 128, 128);
  rnCtx.strokeStyle = 'rgba(185, 215, 235, 0.25)';
  rnCtx.lineWidth = 1.5;
  for (let i = 0; i < 42; i++) {
    const x = Math.random() * 128;
    const y = Math.random() * 128;
    const len = 10 + Math.random() * 24;
    rnCtx.beginPath();
    rnCtx.moveTo(x, y);
    rnCtx.lineTo(x - 1.5, y + len);
    rnCtx.stroke();
  }
  const rainStreak = toRetroTexture(rnC, 3, 2, true);

  // 14. Poster Promo Lokal 1 (Kopi & Mie Malam)
  const [p1C, p1Ctx] = makeCanvas(128, 192);
  p1Ctx.fillStyle = '#c4272a';
  p1Ctx.fillRect(0, 0, 128, 192);
  p1Ctx.fillStyle = '#f2c12e';
  p1Ctx.fillRect(8, 8, 112, 42);
  p1Ctx.fillStyle = '#1d1c1a';
  p1Ctx.font = 'bold 20px monospace';
  p1Ctx.textAlign = 'center';
  p1Ctx.fillText('PROMO!', 64, 36);
  p1Ctx.fillStyle = '#fff5df';
  p1Ctx.font = 'bold 16px monospace';
  p1Ctx.fillText('KOPI BOTOL', 64, 84);
  p1Ctx.fillText('+ MIE CUP', 64, 108);
  p1Ctx.fillStyle = '#ffdf4d';
  p1Ctx.font = 'bold 24px monospace';
  p1Ctx.fillText('Rp 12.000', 64, 152);
  addNoise(p1Ctx, 128, 192, 22);
  const promoPoster1 = toRetroTexture(p1C, 1, 1);

  // 15. Poster Promo Lokal 2 (Tebus Murah Air Mineral)
  const [p2C, p2Ctx] = makeCanvas(128, 192);
  p2Ctx.fillStyle = '#183f6b';
  p2Ctx.fillRect(0, 0, 128, 192);
  p2Ctx.fillStyle = '#e8f4fc';
  p2Ctx.fillRect(10, 12, 108, 36);
  p2Ctx.fillStyle = '#183f6b';
  p2Ctx.font = 'bold 14px monospace';
  p2Ctx.textAlign = 'center';
  p2Ctx.fillText('TEBUS MURAH', 64, 35);
  p2Ctx.fillStyle = '#8ad4ff';
  p2Ctx.fillRect(44, 62, 40, 68);
  p2Ctx.fillStyle = '#ffffff';
  p2Ctx.font = 'bold 16px monospace';
  p2Ctx.fillText('AIR DINGIN', 64, 154);
  p2Ctx.fillStyle = '#ffd644';
  p2Ctx.font = 'bold 18px monospace';
  p2Ctx.fillText('Rp 3.500', 64, 178);
  addNoise(p2Ctx, 128, 192, 22);
  const promoPoster2 = toRetroTexture(p2C, 1, 1);

  // 16. Papan Peringatan CCTV 24 Jam
  const [cwC, cwCtx] = makeCanvas(192, 96);
  cwCtx.fillStyle = '#e5be2b';
  cwCtx.fillRect(0, 0, 192, 96);
  cwCtx.strokeStyle = '#141617';
  cwCtx.lineWidth = 6;
  cwCtx.strokeRect(4, 4, 184, 88);
  cwCtx.fillStyle = '#141617';
  cwCtx.font = 'bold 18px monospace';
  cwCtx.textAlign = 'center';
  cwCtx.fillText('PERHATIAN!', 96, 30);
  cwCtx.font = 'bold 14px monospace';
  cwCtx.fillText('AREA INI DIAWASI', 96, 56);
  cwCtx.fillStyle = '#a81c1e';
  cwCtx.font = 'bold 16px monospace';
  cwCtx.fillText('CCTV 24 JAM', 96, 78);
  addNoise(cwCtx, 192, 96, 18);
  const cctvWarningSign = toRetroTexture(cwC, 1, 1);

  // 17. Keset Selamat Datang
  const [wmC, wmCtx] = makeCanvas(192, 96);
  wmCtx.fillStyle = '#362321';
  wmCtx.fillRect(0, 0, 192, 96);
  wmCtx.strokeStyle = '#99342d';
  wmCtx.lineWidth = 8;
  wmCtx.strokeRect(8, 8, 176, 80);
  wmCtx.fillStyle = '#d4c3b2';
  wmCtx.font = 'bold 17px monospace';
  wmCtx.textAlign = 'center';
  wmCtx.fillText('SELAMAT DATANG', 96, 54);
  addNoise(wmCtx, 192, 96, 34);
  const welcomeMat = toRetroTexture(wmC, 1, 1);

  // 18. Papan Kuning Hati-Hati Licin
  const [wfC, wfCtx] = makeCanvas(128, 192);
  wfCtx.fillStyle = '#e0b824';
  wfCtx.fillRect(0, 0, 128, 192);
  wfCtx.strokeStyle = '#171715';
  wfCtx.lineWidth = 5;
  wfCtx.beginPath();
  wfCtx.moveTo(64, 24);
  wfCtx.lineTo(104, 96);
  wfCtx.lineTo(24, 96);
  wfCtx.closePath();
  wfCtx.stroke();
  wfCtx.fillStyle = '#171715';
  wfCtx.font = 'bold 34px monospace';
  wfCtx.textAlign = 'center';
  wfCtx.fillText('!', 64, 84);
  wfCtx.font = 'bold 15px monospace';
  wfCtx.fillText('HATI-HATI', 64, 132);
  wfCtx.fillText('LANTAI LICIN', 64, 156);
  addNoise(wfCtx, 128, 192, 20);
  const wetFloorSign = toRetroTexture(wfC, 1, 1);

  // 19. Rak Belakang Kasir (Rokok & Obat)
  const [cgC, cgCtx] = makeCanvas(256, 128);
  cgCtx.fillStyle = '#24292e';
  cgCtx.fillRect(0, 0, 256, 128);
  const packCols = ['#b53232', '#265c91', '#d6b33a', '#d9d9d2', '#2f7a49', '#6e3434'];
  for (let row = 0; row < 4; row++) {
    cgCtx.fillStyle = '#474f54';
    cgCtx.fillRect(4, row * 30 + 24, 248, 4);
    for (let col = 0; col < 12; col++) {
      cgCtx.fillStyle = packCols[(row * 5 + col) % packCols.length];
      cgCtx.fillRect(8 + col * 20, row * 30 + 6, 15, 18);
    }
  }
  addNoise(cgCtx, 256, 128, 20);
  const cigaretteShelf = toRetroTexture(cgC, 1, 1);

  // 20. Wajah Retro Pixelated PS1 — Pelanggan Normal (Mas Hendra)
  const [fcC, fcCtx] = makeCanvas(64, 64);
  fcCtx.fillStyle = '#c59672';
  fcCtx.fillRect(0, 0, 64, 64);
  // Subtle facial shading
  fcCtx.fillStyle = 'rgba(72, 42, 24, 0.25)';
  fcCtx.fillRect(0, 44, 64, 20);
  fcCtx.fillRect(28, 28, 8, 14);
  // Eyebrows & warm eyes
  fcCtx.fillStyle = '#241a14';
  fcCtx.fillRect(14, 20, 12, 3);
  fcCtx.fillRect(38, 20, 12, 3);
  fcCtx.fillStyle = '#f0ebe4';
  fcCtx.fillRect(16, 26, 9, 5);
  fcCtx.fillRect(39, 26, 9, 5);
  fcCtx.fillStyle = '#151210';
  fcCtx.fillRect(19, 26, 4, 5);
  fcCtx.fillRect(42, 26, 4, 5);
  // Slight mustache & friendly mouth
  fcCtx.fillStyle = '#38251a';
  fcCtx.fillRect(22, 43, 20, 3);
  fcCtx.fillStyle = '#8f5242';
  fcCtx.fillRect(24, 48, 16, 3);
  addNoise(fcCtx, 64, 64, 18);
  const faceCustomer = toRetroTexture(fcC, 1, 1);

  // 21. Wajah Retro Pixelated PS1 — Penyusup (Unsettling Pale Shadowed Face)
  const [fiC, fiCtx] = makeCanvas(64, 64);
  fiCtx.fillStyle = '#99897d';
  fiCtx.fillRect(0, 0, 64, 64);
  // Deep shadow under cap brim & hollow cheeks (classic Fears to Fathom eerie low-poly look)
  const fGrad = fiCtx.createLinearGradient(0, 0, 0, 40);
  fGrad.addColorStop(0, 'rgba(8, 9, 11, 0.85)');
  fGrad.addColorStop(0.55, 'rgba(12, 14, 16, 0.55)');
  fGrad.addColorStop(1, 'rgba(12, 14, 16, 0.0)');
  fiCtx.fillStyle = fGrad;
  fiCtx.fillRect(0, 0, 64, 40);
  // Sunken dark eye sockets with tiny pale staring pupils
  fiCtx.fillStyle = '#0d0f11';
  fiCtx.fillRect(12, 23, 15, 10);
  fiCtx.fillRect(37, 23, 15, 10);
  fiCtx.fillStyle = '#d4ded8';
  fiCtx.fillRect(18, 27, 3, 2);
  fiCtx.fillRect(43, 27, 3, 2);
  // Nose shadow & flat grim mouth
  fiCtx.fillStyle = 'rgba(20, 18, 16, 0.45)';
  fiCtx.fillRect(29, 31, 6, 13);
  fiCtx.fillStyle = '#322926';
  fiCtx.fillRect(21, 49, 22, 3);
  addNoise(fiCtx, 64, 64, 28);
  const faceIntruder = toRetroTexture(fiC, 1, 1);

  // 22. Wajah Retro Pixelated PS1 — Pelanggan 2 (Mbak Sari)
  const [f2C, f2Ctx] = makeCanvas(64, 64);
  f2Ctx.fillStyle = '#cfa383';
  f2Ctx.fillRect(0, 0, 64, 64);
  f2Ctx.fillStyle = 'rgba(130, 72, 54, 0.18)';
  f2Ctx.fillRect(10, 34, 12, 7);
  f2Ctx.fillRect(42, 34, 12, 7);
  f2Ctx.fillStyle = '#241815';
  f2Ctx.fillRect(14, 21, 12, 2);
  f2Ctx.fillRect(38, 21, 12, 2);
  f2Ctx.fillStyle = '#f5f0eb';
  f2Ctx.fillRect(16, 26, 9, 5);
  f2Ctx.fillRect(39, 26, 9, 5);
  f2Ctx.fillStyle = '#1a1412';
  f2Ctx.fillRect(19, 26, 4, 5);
  f2Ctx.fillRect(42, 26, 4, 5);
  f2Ctx.fillStyle = '#9e5352';
  f2Ctx.fillRect(24, 46, 16, 4);
  addNoise(f2Ctx, 64, 64, 16);
  const faceCustomer2 = toRetroTexture(f2C, 1, 1);

  // 23. Tekstur Jaket PS1 (Lipatan Kain & Ritsleting)
  const makeJacketTex = (base: string, fold: string, accent: string) => {
    const [c, ctx] = makeCanvas(64, 64);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = fold;
    for (let i = 0; i < 6; i++) {
      ctx.fillRect(6 + i * 10, 8 + (i % 2) * 8, 3, 44);
    }
    ctx.fillStyle = accent;
    ctx.fillRect(30, 0, 4, 64);
    ctx.fillStyle = fold;
    ctx.fillRect(8, 42, 16, 12);
    ctx.fillRect(40, 42, 16, 12);
    addNoise(ctx, 64, 64, 22);
    return toRetroTexture(c, 1, 1);
  };
  const jacketFabricDark = makeJacketTex('#181d21', '#0e1114', '#2c333a');
  const jacketFabricBlue = makeJacketTex('#284b6e', '#1a344d', '#587899');
  const jacketFabricMaroon = makeJacketTex('#662b34', '#4a1d24', '#8f4c56');

  // 24. Tekstur Episode 2 — Kamar Kost 304
  const [kfC, kfCtx] = makeCanvas(128, 128);
  kfCtx.fillStyle = '#5c4634';
  kfCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 32) {
    kfCtx.fillStyle = y % 64 === 0 ? '#543f2f' : '#634c38';
    kfCtx.fillRect(0, y, 128, 30);
    kfCtx.fillStyle = '#33251b';
    kfCtx.fillRect(0, y + 30, 128, 2);
  }
  addNoise(kfCtx, 128, 128, 22);
  const kostFloorWood = toRetroTexture(kfC, 5, 5);

  const [kwC, kwCtx] = makeCanvas(128, 128);
  kwCtx.fillStyle = '#b4b0a2';
  kwCtx.fillRect(0, 0, 128, 128);
  kwCtx.fillStyle = '#7d7a6e';
  kwCtx.fillRect(0, 114, 128, 14);
  const kwGrad = kwCtx.createLinearGradient(0, 0, 0, 40);
  kwGrad.addColorStop(0, 'rgba(20, 22, 24, 0.25)');
  kwGrad.addColorStop(1, 'rgba(20, 22, 24, 0)');
  kwCtx.fillStyle = kwGrad;
  kwCtx.fillRect(0, 0, 128, 40);
  addNoise(kwCtx, 128, 128, 22);
  const kostWall = toRetroTexture(kwC, 3, 1);

  const [kdC, kdCtx] = makeCanvas(128, 256);
  kdCtx.fillStyle = '#4f3827';
  kdCtx.fillRect(0, 0, 128, 256);
  kdCtx.strokeStyle = '#2e1f15';
  kdCtx.lineWidth = 6;
  kdCtx.strokeRect(14, 18, 100, 95);
  kdCtx.strokeRect(14, 132, 100, 104);
  kdCtx.fillStyle = '#181a1c';
  kdCtx.beginPath();
  kdCtx.arc(64, 72, 6, 0, Math.PI * 2);
  kdCtx.fill();
  kdCtx.strokeStyle = '#9ea6ab';
  kdCtx.lineWidth = 2;
  kdCtx.stroke();
  addNoise(kdCtx, 128, 256, 20);
  const kostDoorWood = toRetroTexture(kdC, 1, 1);

  const [kbC, kbCtx] = makeCanvas(128, 128);
  kbCtx.fillStyle = '#2d4152';
  kbCtx.fillRect(0, 0, 128, 128);
  kbCtx.fillStyle = '#384f63';
  for (let i = 0; i < 128; i += 16) {
    kbCtx.fillRect(i, 0, 6, 128);
    kbCtx.fillRect(0, i, 128, 4);
  }
  addNoise(kbCtx, 128, 128, 18);
  const kostBedSheet = toRetroTexture(kbC, 2, 2);

  const [lpC, lpCtx] = makeCanvas(128, 80);
  lpCtx.fillStyle = '#121820';
  lpCtx.fillRect(0, 0, 128, 80);
  lpCtx.fillStyle = '#e5ece8';
  lpCtx.fillRect(10, 10, 108, 56);
  lpCtx.fillStyle = '#25323d';
  lpCtx.fillRect(16, 16, 62, 5);
  for (let i = 0; i < 6; i++) {
    lpCtx.fillStyle = '#53626e';
    lpCtx.fillRect(16, 26 + i * 6, 82 - (i % 3) * 14, 3);
  }
  const laptopScreen = toRetroTexture(lpC, 1, 1);

  return {
    floorTile,
    ceilingGrid,
    wallPlaster,
    backroomWall,
    jayaMartSign,
    doorSticker,
    wetAsphalt,
    cardboard,
    lockerMetal,
    breakerPanel,
    counterWood,
    shelfBack,
    rainStreak,
    promoPoster1,
    promoPoster2,
    cctvWarningSign,
    welcomeMat,
    wetFloorSign,
    cigaretteShelf,
    faceCustomer,
    faceCustomer2,
    faceIntruder,
    jacketFabricDark,
    jacketFabricBlue,
    jacketFabricMaroon,
    kostFloorWood,
    kostWall,
    kostDoorWood,
    kostBedSheet,
    laptopScreen
  };
}
