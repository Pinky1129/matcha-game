import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export function createHinokiWoodTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const [c, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);

  // Warm Japanese Hinoki cypress tone with clear grain contrast
  ctx.fillStyle = '#CEAE82';
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 2) {
    const wave = Math.sin(y * 0.045) * 8 + Math.sin(y * 0.14) * 3;
    const tone = Math.sin(y * 0.08 + wave * 0.1) * 16;
    const r = Math.min(255, Math.max(0, 204 + tone));
    const g = Math.min(255, Math.max(0, 170 + tone * 0.85));
    const b = Math.min(255, Math.max(0, 128 + tone * 0.7));
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(0, y, 512, 2);

    const bv = Math.min(255, Math.max(0, 128 + tone * 2.2));
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(0, y, 512, 2);
  }

  // Subtle plank seams & fine grain fibers
  ctx.strokeStyle = 'rgba(130, 95, 58, 0.22)';
  ctx.lineWidth = 2;
  bctx.strokeStyle = 'rgba(40, 40, 40, 0.45)';
  bctx.lineWidth = 2;
  for (let p = 128; p < 512; p += 128) {
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(512, p);
    ctx.stroke();

    bctx.beginPath();
    bctx.moveTo(0, p);
    bctx.lineTo(512, p);
    bctx.stroke();
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bc);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

export function createBambooMatTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = '#C6B082';
  ctx.fillRect(0, 0, 512, 256);

  // Fine bamboo slats
  for (let y = 0; y < 256; y += 8) {
    const shade = (y % 16 === 0 ? 10 : -8) + (Math.random() * 8 - 4);
    ctx.fillStyle = `rgb(${198 + shade}, ${176 + shade}, ${126 + shade * 0.8})`;
    ctx.fillRect(0, y, 512, 6);
    ctx.fillStyle = 'rgba(85, 68, 40, 0.35)';
    ctx.fillRect(0, y + 6, 512, 2);
  }
  // Woven cotton binding threads
  ctx.fillStyle = '#3F4B3B';
  for (const x of [48, 256, 464]) {
    ctx.fillRect(x - 4, 0, 8, 256);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createLinenClothTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const [c, ctx] = makeCanvas(size, size);
  const [bc, bctx] = makeCanvas(size, size);
  const [rc, rctx] = makeCanvas(size, size);

  // Warm raw unbleached linen crevice ground
  ctx.fillStyle = '#8C7D64';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#181818';
  bctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#F2F2F2';
  rctx.fillRect(0, 0, size, size);

  // Bold tactile basket-weave (24px pitch so threads read distinctly at tabletop camera distance)
  const pitch = 24;
  const threadW = 15;
  for (let y = 0; y < size; y += pitch) {
    for (let x = 0; x < size; x += pitch) {
      const parity = ((x / pitch + y / pitch) | 0) % 2;
      const slub = Math.sin(x * 0.04 + y * 0.022) * 10 + (Math.random() * 14 - 7);

      if (parity === 0) {
        // Horizontal weft bundle crossing over warp
        const r = Math.min(242, Math.max(192, Math.round(226 + slub)));
        const g = Math.min(234, Math.max(182, Math.round(216 + slub * 0.92)));
        const b = Math.min(216, Math.max(162, Math.round(194 + slub * 0.84)));
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(x + 1, y + 3, pitch - 2, threadW);

        ctx.fillStyle = 'rgba(255, 250, 238, 0.36)';
        ctx.fillRect(x + 2, y + 7, pitch - 4, 3);
        ctx.fillStyle = '#756650';
        ctx.fillRect(x, y + 3 + threadW, pitch, pitch - threadW - 3);

        bctx.fillStyle = 'rgb(248, 248, 248)';
        bctx.fillRect(x + 1, y + 3, pitch - 2, threadW);
        bctx.fillStyle = 'rgb(16, 16, 16)';
        bctx.fillRect(x, y + 3 + threadW, pitch, pitch - threadW - 3);

        rctx.fillStyle = 'rgb(214, 214, 214)';
        rctx.fillRect(x + 1, y + 3, pitch - 2, threadW);
      } else {
        // Vertical warp bundle crossing over weft
        const r = Math.min(236, Math.max(184, Math.round(214 + slub)));
        const g = Math.min(228, Math.max(174, Math.round(204 + slub * 0.92)));
        const b = Math.min(208, Math.max(152, Math.round(182 + slub * 0.84)));
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(x + 3, y + 1, threadW, pitch - 2);

        ctx.fillStyle = 'rgba(255, 248, 232, 0.3)';
        ctx.fillRect(x + 7, y + 2, 3, pitch - 4);
        ctx.fillStyle = '#70614C';
        ctx.fillRect(x + 3 + threadW, y, pitch - threadW - 3, pitch);

        bctx.fillStyle = 'rgb(232, 232, 232)';
        bctx.fillRect(x + 3, y + 1, threadW, pitch - 2);
        bctx.fillStyle = 'rgb(14, 14, 14)';
        bctx.fillRect(x + 3 + threadW, y, pitch - threadW - 3, pitch);

        rctx.fillStyle = 'rgb(222, 222, 222)';
        rctx.fillRect(x + 3, y + 1, threadW, pitch - 2);
      }
    }
  }

  // Soft diagonally folded cloth crease bands across the fabric
  for (let i = 0; i < 3; i++) {
    const cx = (i / 3) * size + 64;
    const g = ctx.createLinearGradient(cx - 72, 0, cx + 72, size * 0.45);
    g.addColorStop(0, 'rgba(95, 80, 60, 0.0)');
    g.addColorStop(0.5, 'rgba(95, 80, 60, 0.24)');
    g.addColorStop(1, 'rgba(255, 248, 236, 0.12)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);

    const bg = bctx.createLinearGradient(cx - 72, 0, cx + 72, size * 0.45);
    bg.addColorStop(0, 'rgba(128,128,128,0)');
    bg.addColorStop(0.5, 'rgba(32,32,32,0.38)');
    bg.addColorStop(1, 'rgba(215,215,215,0.22)');
    bctx.fillStyle = bg;
    bctx.fillRect(0, 0, size, size);
  }

  // Organic flax slubs & natural hemp fibers
  for (let i = 0; i < 200; i++) {
    const sx = Math.random() * size;
    const sy = Math.random() * size;
    const horizontal = Math.random() > 0.5;
    const len = 14 + Math.random() * 28;
    ctx.fillStyle =
      Math.random() > 0.45 ? 'rgba(110, 95, 72, 0.48)' : 'rgba(250, 244, 230, 0.45)';
    ctx.fillRect(sx, sy, horizontal ? len : 4, horizontal ? 4 : len);
  }

  // Traditional Kyoto sage-indigo selvedge stripe & sashiko stitching along hem
  ctx.fillStyle = 'rgba(66, 94, 62, 0.72)';
  ctx.fillRect(0, 32, size, 14);
  ctx.fillRect(0, size - 46, size, 14);
  ctx.fillStyle = 'rgba(52, 78, 48, 0.88)';
  bctx.fillStyle = 'rgb(252, 252, 252)';
  for (let x = 14; x < size - 14; x += 26) {
    ctx.fillRect(x, 58, 15, 6);
    ctx.fillRect(x, size - 64, 15, 6);
    bctx.fillRect(x, 58, 15, 6);
    bctx.fillRect(x, size - 64, 15, 6);
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1.35, 1.0);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bc);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(1.35, 1.0);
  bumpMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(rc);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(1.35, 1.0);
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, bumpMap, roughnessMap };
}


export function createKintsugiGlazeTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const [c, ctx] = makeCanvas(512, 512);
  const [rc, rctx] = makeCanvas(512, 512);

  // Kuro-Raku black ceramic base with subtle mineral speckles
  ctx.fillStyle = '#1E1D1B';
  ctx.fillRect(0, 0, 512, 512);
  rctx.fillStyle = '#606060';
  rctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 900; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 1 + Math.random() * 2.5;
    const v = 22 + Math.floor(Math.random() * 26);
    ctx.fillStyle = `rgb(${v},${v},${v - 2})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Kintsugi golden lacquer fracture veins
  const drawGoldVein = (points: [number, number][], width: number) => {
    ctx.strokeStyle = '#E0B95B';
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    points.forEach(([x, y], idx) => {
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Metallic smooth roughness on gold veins
    rctx.strokeStyle = '#1C1C1C';
    rctx.lineWidth = width + 2;
    rctx.beginPath();
    points.forEach(([x, y], idx) => {
      if (idx === 0) rctx.moveTo(x, y);
      else rctx.lineTo(x, y);
    });
    rctx.stroke();
  };

  drawGoldVein(
    [
      [120, 40],
      [148, 128],
      [132, 210],
      [165, 310],
      [152, 420],
    ],
    4.5,
  );
  drawGoldVein(
    [
      [132, 210],
      [210, 245],
      [268, 228],
    ],
    2.5,
  );
  drawGoldVein(
    [
      [370, 55],
      [345, 165],
      [388, 260],
      [360, 385],
    ],
    4,
  );

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(rc);
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, roughnessMap };
}

export function createBrassMeshTexture(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  alphaMap: THREE.CanvasTexture;
} {
  const [c, ctx] = makeCanvas(256, 256);
  const [ac, actx] = makeCanvas(256, 256);

  ctx.fillStyle = '#B8923E';
  ctx.fillRect(0, 0, 256, 256);
  actx.fillStyle = '#000000';
  actx.fillRect(0, 0, 256, 256);

  const step = 8;
  for (let i = 0; i <= 256; i += step) {
    // Horizontal wire
    ctx.fillStyle = i % 16 === 0 ? '#DFBD69' : '#A98234';
    ctx.fillRect(0, i, 256, 2);
    actx.fillStyle = '#FFFFFF';
    actx.fillRect(0, i, 256, 2);

    // Vertical wire
    ctx.fillStyle = i % 16 === 0 ? '#E4C472' : '#9B752B';
    ctx.fillRect(i, 0, 2, 256);
    actx.fillRect(i, 0, 2, 256);
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(4, 4);
  map.anisotropy = maxAnisotropy;

  const alphaMap = new THREE.CanvasTexture(ac);
  alphaMap.wrapS = THREE.RepeatWrapping;
  alphaMap.wrapT = THREE.RepeatWrapping;
  alphaMap.repeat.set(4, 4);
  alphaMap.anisotropy = maxAnisotropy;

  return { map, alphaMap };
}

export function createMatchaPowderTextures(
  baseHex: string,
  maxAnisotropy: number,
): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const [c, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);

  const baseColor = new THREE.Color(baseHex);
  const lighter = baseColor.clone().offsetHSL(0.01, -0.04, 0.11);
  const darker = baseColor.clone().offsetHSL(-0.01, 0.04, -0.09);

  ctx.fillStyle = `#${baseColor.getHexString()}`;
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 512);

  // Soft powdery cloud base
  for (let i = 0; i < 160; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 12 + Math.random() * 28;
    ctx.fillStyle = Math.random() > 0.5 ? `#${lighter.getHexString()}` : `#${darker.getHexString()}`;
    ctx.globalAlpha = 0.14;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Fine granular powder specks for velvety matte look
  for (let i = 0; i < 5500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 0.7 + Math.random() * 1.9;
    const bright = Math.random();
    ctx.fillStyle =
      bright > 0.65
        ? `#${lighter.getHexString()}`
        : bright < 0.3
          ? `#${darker.getHexString()}`
          : `#${baseColor.getHexString()}`;
    ctx.globalAlpha = 0.55 + Math.random() * 0.4;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    const bv = Math.floor(70 + bright * 175);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(x, y, r * 1.6, r * 1.6);
  }
  ctx.globalAlpha = 1;

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bc);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

export function createPowderDustingAlphaMap(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, 256, 256);

  const grad = ctx.createRadialGradient(128, 128, 28, 128, 128, 118);
  grad.addColorStop(0.0, '#FFFFFF');
  grad.addColorStop(0.58, '#EFEFEF');
  grad.addColorStop(0.82, '#686868');
  grad.addColorStop(1.0, '#000000');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(128, 128, 120, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

export function createMatchaFoamTextures(
  _liquidHex: string,
  _foamHex: string,
  foamRatio: number,
  maxAnisotropy: number,
): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const [c, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);

  // Transparent background so deep emerald matcha liquid shows clearly beneath & between floating white foam!
  ctx.clearRect(0, 0, 512, 512);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 512);

  const coverage = Math.min(1, Math.max(0.12, foamRatio));

  // 1. Soft lacy floating white foam islands & crescent swirls (never full-disc opaque white)
  const puffCount = Math.floor(20 + coverage * 36);
  for (let i = 0; i < puffCount; i++) {
    // Arrange puffs along dual golden spirals + outer collar islands so rich green channels stay visible
    const spiralT = (i / puffCount) * Math.PI * 3.4;
    const baseDist = 18 + ((i * 37) % 155) * (0.55 + coverage * 0.42);
    const px = 256 + Math.cos(spiralT) * baseDist;
    const py = 256 + Math.sin(spiralT) * baseDist;
    const pr = (18 + Math.random() * 28) * (0.65 + coverage * 0.48);

    const g = ctx.createRadialGradient(px, py, pr * 0.12, px, py, pr);
    g.addColorStop(0, `rgba(255, 255, 255, ${0.65 + coverage * 0.25})`);
    g.addColorStop(0.55, `rgba(248, 252, 245, ${0.42 + coverage * 0.22})`);
    g.addColorStop(1, 'rgba(245, 250, 240, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();

    const bg = bctx.createRadialGradient(px, py, 2, px, py, pr);
    bg.addColorStop(0, 'rgba(215, 215, 215, 0.6)');
    bg.addColorStop(1, 'rgba(128, 128, 128, 0.0)');
    bctx.fillStyle = bg;
    bctx.beginPath();
    bctx.arc(px, py, pr, 0, Math.PI * 2);
    bctx.fill();
  }

  // 2. Delicate swirling white whisk trails arcing across the green matcha surface
  ctx.lineCap = 'round';
  const ribbonCount = Math.floor(14 + coverage * 16);
  for (let i = 0; i < ribbonCount; i++) {
    const startA = (i / ribbonCount) * Math.PI * 2 + (i % 3) * 0.4;
    const radius = 34 + (i % 6) * 29;
    const arcLen = 0.55 + coverage * 0.7;
    ctx.strokeStyle =
      i % 2 === 0
        ? `rgba(255, 255, 255, ${0.42 + coverage * 0.28})`
        : `rgba(244, 249, 240, ${0.32 + coverage * 0.24})`;
    ctx.lineWidth = 4 + coverage * 9;
    ctx.beginPath();
    ctx.arc(256, 256, radius, startA, startA + arcLen);
    ctx.stroke();
  }

  // 3. Crisp pearly-white micro-foam specks clustered along the floating froth
  const microCount = Math.floor(650 + coverage * 2100);
  for (let i = 0; i < microCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const dist = Math.pow(Math.random(), 0.72) * (150 + coverage * 72);
    const x = 256 + Math.cos(a) * dist;
    const y = 256 + Math.sin(a) * dist;
    const r = 0.7 + Math.random() * 1.9;
    ctx.fillStyle =
      Math.random() > 0.22
        ? `rgba(255, 255, 255, ${0.55 + coverage * 0.35})`
        : 'rgba(235, 244, 228, 0.45)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    bctx.fillStyle = 'rgb(205,205,205)';
    bctx.fillRect(x, y, r * 1.3, r * 1.3);
  }

  // 4. Lacy white froth bubbles along the foam-to-emerald boundary
  const bubbleCount = Math.floor(35 + coverage * 55);
  for (let i = 0; i < bubbleCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const dist = 36 + Math.random() * 185;
    const x = 256 + Math.cos(a) * dist;
    const y = 256 + Math.sin(a) * dist;
    const br = 2.0 + Math.random() * 4.8;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(x, y, br, 0, Math.PI * 2);
    ctx.stroke();

    bctx.strokeStyle = '#E6E6E6';
    bctx.lineWidth = 1.5;
    bctx.beginPath();
    bctx.arc(x, y, br, 0, Math.PI * 2);
    bctx.stroke();
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bc);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

export function createDrinkGradientTexture(
  baseHex: string,
  teaHex: string,
  pourRatio: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);

  const baseCol = new THREE.Color(baseHex);
  const teaCol = new THREE.Color(teaHex);
  const deepTeaCol = teaCol.clone().offsetHSL(0, 0.06, -0.05);
  const midBlend = baseCol.clone().lerp(teaCol, 0.48);
  const upperBlend = baseCol.clone().lerp(teaCol, 0.82);
  const cremaWhite = new THREE.Color('#FAFDF7');

  // Vertical multi-stop gradient (top of canvas = y=0 = top of drink; bottom = y=512 = bottom of drink)
  const p = Math.min(1, Math.max(0.18, pourRatio));
  const cremaBand = 0.032;
  const emeraldPeak = Math.min(0.48, 0.24 + p * 0.22);
  const midFade = Math.min(0.76, emeraldPeak + 0.28);
  const milkFade = Math.min(0.92, midFade + 0.16);

  const vGrad = ctx.createLinearGradient(0, 0, 0, 512);
  vGrad.addColorStop(0, `#${cremaWhite.getHexString()}`);
  vGrad.addColorStop(cremaBand, `#${teaCol.clone().lerp(cremaWhite, 0.42).getHexString()}`);
  vGrad.addColorStop(cremaBand + 0.04, `#${deepTeaCol.getHexString()}`);
  vGrad.addColorStop(emeraldPeak, `#${upperBlend.getHexString()}`);
  vGrad.addColorStop(midFade, `#${midBlend.getHexString()}`);
  vGrad.addColorStop(milkFade, `#${baseCol.clone().lerp(teaCol, 0.22).getHexString()}`);
  vGrad.addColorStop(1, `#${baseCol.getHexString()}`);

  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, 512, 512);

  // Soft feathered matcha diffusion clouds & swirling fluid tendrils at the transition boundary
  const transitionY = 512 * midFade;
  for (let i = 0; i < 18; i++) {
    const cx = ((i + 0.5) / 18) * 512;
    const cy = transitionY + Math.sin(i * 1.9) * 38;
    const r = 42 + (i % 3) * 20;
    const cloudGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
    cloudGrad.addColorStop(
      0,
      `rgba(${Math.round(teaCol.r * 255)}, ${Math.round(teaCol.g * 255)}, ${Math.round(teaCol.b * 255)}, 0.24)`,
    );
    cloudGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = cloudGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Seamless diagonal swirling matcha & milk flow tendrils so rotation/offset reads vividly as flowing liquid
  for (let i = 0; i < 7; i++) {
    const baseSx = (i / 7) * 512;
    const endY = Math.min(485, transitionY + 108);
    for (const shift of [0, -512, 512]) {
      const sx = baseSx + shift;
      if (sx < -160 || sx > 672) continue;
      const ribbonGrad = ctx.createLinearGradient(sx, 60, sx + 105, endY);
      ribbonGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
      ribbonGrad.addColorStop(
        0.42,
        `rgba(${Math.round(deepTeaCol.r * 255)}, ${Math.round(deepTeaCol.g * 255)}, ${Math.round(deepTeaCol.b * 255)}, 0.28)`,
      );
      ribbonGrad.addColorStop(0.75, 'rgba(255, 255, 255, 0.20)');
      ribbonGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.strokeStyle = ribbonGrad;
      ctx.lineWidth = 20 + (i % 3) * 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, 65);
      ctx.bezierCurveTo(
        sx + 62,
        135 + (i % 3) * 24,
        sx - 38,
        230 + (i % 2) * 28,
        sx + 84,
        endY,
      );
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createMatchaStreamTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 256);
  ctx.clearRect(0, 0, 128, 256);

  // Silky dense matcha ribbon body with soft luminous outer edges
  const baseGrad = ctx.createLinearGradient(0, 0, 128, 0);
  baseGrad.addColorStop(0.0, 'rgba(235, 248, 224, 0.72)');
  baseGrad.addColorStop(0.24, 'rgba(248, 255, 242, 0.94)');
  baseGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.98)');
  baseGrad.addColorStop(0.76, 'rgba(246, 255, 240, 0.94)');
  baseGrad.addColorStop(1.0, 'rgba(228, 244, 218, 0.70)');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, 128, 256);

  // Flowing longitudinal silk-foam streaks and crema highlights
  for (let i = 0; i < 22; i++) {
    const x = Math.random() * 124;
    const y = Math.random() * 256;
    const len = 36 + Math.random() * 76;
    const w = 2.2 + Math.random() * 3.8;
    const g = ctx.createLinearGradient(0, y, 0, y + len);
    const bright = i % 3 === 0 ? 'rgba(255, 255, 255, 0.85)' : 'rgba(182, 215, 160, 0.52)';
    g.addColorStop(0, 'rgba(255, 255, 255, 0)');
    g.addColorStop(0.45, bright);
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, len);
    if (y + len > 256) {
      ctx.fillRect(x, y - 256, w, len);
    }
  }

  // Fine elongated micro-foam bubbles streaming downward
  for (let i = 0; i < 28; i++) {
    const x = 14 + Math.random() * 100;
    const y = Math.random() * 256;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.68)';
    ctx.beginPath();
    ctx.ellipse(x, y, 1.5 + Math.random() * 1.4, 5 + Math.random() * 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createDrinkTopFoamTexture(
  teaHex: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const teaCol = new THREE.Color(teaHex);

  const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 128);
  grad.addColorStop(0, `#${teaCol.clone().lerp(new THREE.Color('#FFFFFF'), 0.52).getHexString()}`);
  grad.addColorStop(0.55, `#${teaCol.clone().lerp(new THREE.Color('#FFFFFF'), 0.36).getHexString()}`);
  grad.addColorStop(0.86, `#${teaCol.clone().lerp(new THREE.Color('#FFFFFF'), 0.18).getHexString()}`);
  grad.addColorStop(1, `#${teaCol.getHexString()}`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 650; i++) {
    const a = Math.random() * Math.PI * 2;
    const dist = Math.pow(Math.random(), 0.7) * 122;
    const x = 128 + Math.cos(a) * dist;
    const y = 128 + Math.sin(a) * dist;
    ctx.fillStyle = Math.random() > 0.3 ? 'rgba(255,255,255,0.6)' : 'rgba(205,220,195,0.28)';
    ctx.beginPath();
    ctx.arc(x, y, 0.7 + Math.random() * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createShojiTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  // Warm sunlit washi paper
  const grad = ctx.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, '#FBF7EC');
  grad.addColorStop(1, '#EFE7D4');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle paper fibers
  ctx.strokeStyle = 'rgba(205, 190, 165, 0.25)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 180; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (Math.random() - 0.5) * 30, y + (Math.random() - 0.5) * 16);
    ctx.stroke();
  }

  // Wooden lattice kumiko grid
  ctx.strokeStyle = '#9C7C58';
  ctx.lineWidth = 8;
  for (let x = 0; x <= 512; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  for (let y = 0; y <= 512; y += 85) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createBambooShadowTexture(): THREE.CanvasTexture {
  const W = 1536;
  const H = 640;
  const [c, ctx] = makeCanvas(W, H);
  ctx.clearRect(0, 0, W, H);

  // Deterministic PRNG so bamboo silhouette is richly organic & consistent
  let seed = 20261214;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const randRange = (min: number, max: number) => min + rand() * (max - min);

  const drawPointedLeaf = (
    x: number,
    y: number,
    angle: number,
    len: number,
    width: number,
    bend: number,
    alpha: number,
    blur: number,
  ) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.shadowColor = `rgba(24, 28, 22, ${alpha * 0.65})`;
    ctx.shadowBlur = blur;

    ctx.fillStyle = `rgba(28, 32, 26, ${alpha})`;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(len * 0.36, -width + bend * 0.22, len, bend);
    ctx.quadraticCurveTo(len * 0.44, width * 0.84 + bend * 0.46, 0, 0);
    ctx.closePath();
    ctx.fill();

    // Subtle slender midrib ink split on crisp foreground leaves
    if (alpha > 0.38 && len > 28) {
      ctx.shadowBlur = 0;
      ctx.strokeStyle = `rgba(245, 240, 224, ${alpha * 0.24})`;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(4, 0);
      ctx.quadraticCurveTo(len * 0.4, bend * 0.34, len * 0.86, bend * 0.85);
      ctx.stroke();
    }
    ctx.restore();
  };

  interface StalkNode {
    x: number;
    y: number;
    tangentAngle: number;
    t: number;
  }

  // Draws an organically bowed/curved bamboo stalk along a cubic Bezier spine
  const drawCurvedBambooStalk = (
    p0: [number, number],
    p1: [number, number],
    p2: [number, number],
    p3: [number, number],
    segments: number,
    baseWidth: number,
    topWidth: number,
    alpha: number,
    blur: number,
  ): StalkNode[] => {
    const evalBezier = (t: number): [number, number] => {
      const u = 1 - t;
      const x =
        u * u * u * p0[0] +
        3 * u * u * t * p1[0] +
        3 * u * t * t * p2[0] +
        t * t * t * p3[0];
      const y =
        u * u * u * p0[1] +
        3 * u * u * t * p1[1] +
        3 * u * t * t * p2[1] +
        t * t * t * p3[1];
      return [x, y];
    };

    // Real bamboo internodes are shorter at base & tip, longer in mid-culm
    const pts: { x: number; y: number; t: number }[] = [];
    for (let i = 0; i <= segments; i++) {
      const linear = i / segments;
      // Smooth S-easing slightly compressing ends
      const t = linear - Math.sin(linear * Math.PI * 2) * 0.035;
      const clampedT = Math.max(0, Math.min(1, t));
      const [bx, by] = evalBezier(clampedT);
      pts.push({ x: bx, y: by, t: clampedT });
    }

    const nodes: StalkNode[] = [];
    ctx.save();
    ctx.shadowColor = `rgba(24, 28, 22, ${alpha * 0.55})`;
    ctx.shadowBlur = blur;

    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const w0 = baseWidth * (1 - a.t) + topWidth * a.t;
      const w1 = baseWidth * (1 - b.t) + topWidth * b.t;
      const segAngle = Math.atan2(b.y - a.y, b.x - a.x);
      const nx = -Math.sin(segAngle);
      const ny = Math.cos(segAngle);

      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const segLen = Math.hypot(dx, dy);
      const trim = Math.min(2.2, segLen * 0.045) / Math.max(1, segLen);
      const sx0 = a.x + dx * trim;
      const sy0 = a.y + dy * trim;
      const sx1 = b.x - dx * trim;
      const sy1 = b.y - dy * trim;

      ctx.fillStyle = `rgba(32, 36, 30, ${alpha})`;
      ctx.beginPath();
      ctx.moveTo(sx0 + nx * w0 * 0.5, sy0 + ny * w0 * 0.5);
      ctx.lineTo(sx1 + nx * w1 * 0.5, sy1 + ny * w1 * 0.5);
      ctx.lineTo(sx1 - nx * w1 * 0.5, sy1 - ny * w1 * 0.5);
      ctx.lineTo(sx0 - nx * w0 * 0.5, sy0 - ny * w0 * 0.5);
      ctx.closePath();
      ctx.fill();

      if (i > 0) {
        // Delicate bamboo node collar (竹節)
        ctx.strokeStyle = `rgba(22, 26, 20, ${Math.min(0.88, alpha * 1.4)})`;
        ctx.lineWidth = Math.max(1.2, w0 * 0.2);
        ctx.beginPath();
        ctx.moveTo(a.x + nx * (w0 * 0.72), a.y + ny * (w0 * 0.72));
        ctx.quadraticCurveTo(a.x, a.y + 1.5, a.x - nx * (w0 * 0.72), a.y - ny * (w0 * 0.72));
        ctx.stroke();
        nodes.push({ x: a.x, y: a.y, tangentAngle: segAngle, t: a.t });
      }
    }
    ctx.restore();
    return nodes;
  };

  const drawOrganicLeafSpray = (
    originX: number,
    originY: number,
    side: -1 | 1,
    twigLen: number,
    twigUpAngle: number,
    leafCount: number,
    leafScale: number,
    alpha: number,
    blur: number,
  ) => {
    const endX = originX + Math.cos(twigUpAngle) * twigLen * side;
    const endY = originY + Math.sin(twigUpAngle) * twigLen;
    const ctrlX = originX + Math.cos(twigUpAngle) * twigLen * 0.45 * side;
    const ctrlY = originY + Math.sin(twigUpAngle) * twigLen * 0.25 - 8;

    ctx.save();
    ctx.shadowColor = `rgba(24, 28, 22, ${alpha * 0.5})`;
    ctx.shadowBlur = blur;
    ctx.strokeStyle = `rgba(28, 32, 26, ${alpha * 0.92})`;
    ctx.lineWidth = Math.max(1.5, alpha * 4.6 * leafScale);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(originX, originY);
    ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
    ctx.stroke();
    ctx.restore();

    for (let i = 0; i < leafCount; i++) {
      const u = leafCount === 1 ? 0.95 : 0.36 + (i / (leafCount - 1)) * 0.64;
      const omt = 1 - u;
      const lx = omt * omt * originX + 2 * omt * u * ctrlX + u * u * endX;
      const ly = omt * omt * originY + 2 * omt * u * ctrlY + u * u * endY;

      // Fan leaves from crisp upright (-0.72) to gracefully drooping (+1.05)
      const spread = -0.68 + (i / Math.max(1, leafCount - 1)) * 1.65 + randRange(-0.16, 0.16);
      const finalAngle = side === 1 ? spread : Math.PI - spread;
      const len = randRange(60, 102) * leafScale;
      const width = randRange(7.0, 10.2) * leafScale;
      const bend = randRange(7, 15) * leafScale * (side === 1 ? 1 : -1);
      drawPointedLeaf(lx, ly, finalAngle, len, width, bend, alpha, blur);
    }
  };

  interface StalkConfig {
    p0: [number, number];
    p1: [number, number];
    p2: [number, number];
    p3: [number, number];
    segments: number;
    baseW: number;
    topW: number;
    alpha: number;
    blur: number;
    leafScale: number;
    firstSide: -1 | 1;
    /** Interval of visible nodes that grow a leaf spray (e.g. 2 = every other node) */
    stepInterval: number;
    nodeOffset: number;
  }

  const stalks: StalkConfig[] = [
    // --- HERO TITLE VISTA GROVE (Center-Right): bold, airy 3-stalk curved sumi-e composition ---
    {
      p0: [876, H],
      p1: [860, H - 155],
      p2: [806, H - 320],
      p3: [738, 120],
      segments: 6,
      baseW: 15.0,
      topW: 7.4,
      alpha: 0.17,
      blur: 4.5,
      leafScale: 1.24,
      firstSide: -1,
      stepInterval: 2,
      nodeOffset: 0,
    },
    {
      p0: [778, H],
      p1: [760, H - 165],
      p2: [774, H - 335],
      p3: [854, 105],
      segments: 6,
      baseW: 16.2,
      topW: 7.8,
      alpha: 0.36,
      blur: 1.5,
      leafScale: 1.32,
      firstSide: -1,
      stepInterval: 2,
      nodeOffset: 1,
    },
    {
      p0: [834, H],
      p1: [860, H - 160],
      p2: [924, H - 315],
      p3: [1012, 130],
      segments: 6,
      baseW: 14.4,
      topW: 6.8,
      alpha: 0.56,
      blur: 0.45,
      leafScale: 1.36,
      firstSide: 1,
      stepInterval: 2,
      nodeOffset: 0,
    },

    // --- LEFT TEA BOWL FRAMING: graceful single leaning bamboo stalk ---
    {
      p0: [446, H],
      p1: [470, H - 160],
      p2: [534, H - 315],
      p3: [614, 150],
      segments: 6,
      baseW: 13.4,
      topW: 6.4,
      alpha: 0.36,
      blur: 1.3,
      leafScale: 1.22,
      firstSide: 1,
      stepInterval: 2,
      nodeOffset: 1,
    },

    // --- RIGHT KIRIKO GLASS FRAMING: graceful arching bamboo stalk ---
    {
      p0: [1258, H],
      p1: [1224, H - 155],
      p2: [1158, H - 315],
      p3: [1072, 130],
      segments: 6,
      baseW: 13.8,
      topW: 6.6,
      alpha: 0.38,
      blur: 1.2,
      leafScale: 1.25,
      firstSide: -1,
      stepInterval: 2,
      nodeOffset: 0,
    },
  ];

  for (const st of stalks) {
    const nodes = drawCurvedBambooStalk(
      st.p0,
      st.p1,
      st.p2,
      st.p3,
      st.segments,
      st.baseW,
      st.topW,
      st.alpha,
      st.blur,
    );

    nodes.forEach((node, idx) => {
      // Visible shoji window on the title view spans roughly y=315 (top) to y=545 (counter).
      // Keep bottommost nodes clear and place airy leaf sprays inside the visible panes.
      if (node.y > 495 || node.y < 305) return;
      if ((idx + st.nodeOffset) % st.stepInterval !== 0) return;

      const side: -1 | 1 = idx % 2 === 0 ? st.firstSide : (st.firstSide * -1) as -1 | 1;
      const twigLen = randRange(58, 86) * st.leafScale;
      const twigAngle = randRange(-0.52, -0.18);
      const leafCount = Math.round(randRange(2, 4));
      drawOrganicLeafSpray(
        node.x,
        node.y,
        side,
        twigLen,
        twigAngle,
        leafCount,
        st.leafScale,
        st.alpha,
        st.blur,
      );
    });
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 124);
  grad.addColorStop(0, 'rgba(38, 28, 18, 0.48)');
  grad.addColorStop(0.6, 'rgba(38, 28, 18, 0.16)');
  grad.addColorStop(1, 'rgba(38, 28, 18, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createParticleSoftTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(64, 64);
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.65)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBambooChasenTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const [c, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);

  // Vertical bamboo gradient: canvas y=0 is top (shaved pale inner culm under silk binding),
  // canvas y=512 is bottom (warm golden cured bamboo skin + darkened node band around y=297)
  const baseGrad = ctx.createLinearGradient(0, 0, 0, 512);
  baseGrad.addColorStop(0.0, '#EDE0BF'); // Shaved silky inner bamboo right under knot
  baseGrad.addColorStop(0.28, '#E7D6AE');
  baseGrad.addColorStop(0.33, '#C7A972'); // Crisp carved 皮剝ぎ shoulder transition
  baseGrad.addColorStop(0.54, '#D6BA82');
  baseGrad.addColorStop(0.58, '#A98750'); // Natural 竹節 node ring shadow
  baseGrad.addColorStop(0.62, '#D3B67D');
  baseGrad.addColorStop(0.95, '#C7A76E');
  baseGrad.addColorStop(1.0, '#B08F57');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, 512, 512);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 512);

  // Crisp carved step line at 皮剝ぎ boundary & node groove
  ctx.fillStyle = 'rgba(112, 82, 42, 0.35)';
  ctx.fillRect(0, 162, 512, 5);
  bctx.fillStyle = '#484848';
  bctx.fillRect(0, 162, 512, 6);
  bctx.fillStyle = '#B8B8B8';
  bctx.fillRect(0, 290, 512, 14); // raised node ridge

  // Fine vertical bamboo vascular fibers (維管束)
  for (let x = 0; x < 512; x += 2) {
    const fiberAlpha = 0.08 + Math.random() * 0.14;
    const warm = Math.random() > 0.45;
    ctx.strokeStyle = warm
      ? `rgba(145, 108, 56, ${fiberAlpha})`
      : `rgba(248, 238, 212, ${fiberAlpha * 0.85})`;
    ctx.lineWidth = 0.8 + Math.random() * 1.1;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + (Math.random() - 0.5) * 1.5, 512);
    ctx.stroke();

    const bv = warm ? 112 : 146;
    bctx.strokeStyle = `rgba(${bv}, ${bv}, ${bv}, 0.45)`;
    bctx.lineWidth = 1;
    bctx.beginPath();
    bctx.moveTo(x, 0);
    bctx.lineTo(x, 512);
    bctx.stroke();
  }

  // Subtle natural cured-bamboo mottling flecks on the lower bark zone
  for (let i = 0; i < 90; i++) {
    const x = Math.random() * 512;
    const y = 175 + Math.random() * 320;
    const rx = 2 + Math.random() * 4;
    const ry = 6 + Math.random() * 18;
    ctx.fillStyle = 'rgba(132, 98, 52, 0.14)';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bc);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

export function createSilkCordTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const [c, ctx] = makeCanvas(256, 128);
  const [bc, bctx] = makeCanvas(256, 128);

  ctx.fillStyle = '#1C1917';
  ctx.fillRect(0, 0, 256, 128);
  bctx.fillStyle = '#505050';
  bctx.fillRect(0, 0, 256, 128);

  // Diagonal braided silk strand pattern (かがり糸)
  for (let i = -128; i < 384; i += 12) {
    ctx.strokeStyle = '#2E2925';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 64, 128);
    ctx.stroke();

    bctx.strokeStyle = '#DCDCDC';
    bctx.lineWidth = 5;
    bctx.beginPath();
    bctx.moveTo(i, 0);
    bctx.lineTo(i + 64, 128);
    bctx.stroke();

    ctx.strokeStyle = '#12100E';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(i + 6, 0);
    ctx.lineTo(i + 70, 128);
    ctx.stroke();

    bctx.strokeStyle = '#242424';
    bctx.lineWidth = 2;
    bctx.beginPath();
    bctx.moveTo(i + 6, 0);
    bctx.lineTo(i + 70, 128);
    bctx.stroke();
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(8, 2);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bc);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(8, 2);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

export function createWaterStreamTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 256);
  ctx.clearRect(0, 0, 128, 256);

  // Clear translucent hot water core with subtle cool Fresnel edges so ceramic & shoji show through
  const baseGrad = ctx.createLinearGradient(0, 0, 128, 0);
  baseGrad.addColorStop(0.0, 'rgba(170, 218, 228, 0.52)');
  baseGrad.addColorStop(0.22, 'rgba(218, 244, 250, 0.24)');
  baseGrad.addColorStop(0.5, 'rgba(240, 252, 255, 0.18)');
  baseGrad.addColorStop(0.78, 'rgba(214, 242, 248, 0.28)');
  baseGrad.addColorStop(1.0, 'rgba(165, 214, 224, 0.54)');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, 128, 256);

  // Crisp glossy refraction ribbons & elongated velocity streaks
  for (let i = 0; i < 24; i++) {
    const x = Math.random() * 124;
    const y = Math.random() * 256;
    const len = 32 + Math.random() * 68;
    const w = 1.6 + Math.random() * 2.8;
    const g = ctx.createLinearGradient(0, y, 0, y + len);
    g.addColorStop(0, 'rgba(255, 255, 255, 0)');
    g.addColorStop(0.45, 'rgba(255, 255, 255, 0.92)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, len);
    if (y + len > 256) {
      ctx.fillRect(x, y - 256, w, len);
    }
  }

  // Tiny stretched air bubbles rushing down the stream
  for (let i = 0; i < 36; i++) {
    const x = 12 + Math.random() * 104;
    const y = Math.random() * 256;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.beginPath();
    ctx.ellipse(x, y, 1.2 + Math.random() * 1.1, 4 + Math.random() * 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createWaterRippleRingTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);
  const grad = ctx.createRadialGradient(128, 128, 68, 128, 128, 124);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 0)');
  grad.addColorStop(0.45, 'rgba(225, 248, 240, 0.14)');
  grad.addColorStop(0.72, 'rgba(255, 255, 255, 0.75)');
  grad.addColorStop(0.86, 'rgba(240, 252, 248, 0.42)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createVanillaIceCreamTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const [c, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);

  const grad = ctx.createRadialGradient(220, 175, 30, 256, 256, 290);
  grad.addColorStop(0, '#FFF7DF');
  grad.addColorStop(0.55, '#FAECC6');
  grad.addColorStop(1, '#EAD39C');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 512);

  // Soft curved ice-cream scoop folds & silky cream swirls
  ctx.lineCap = 'round';
  for (let i = 0; i < 24; i++) {
    const startA = (i / 24) * Math.PI * 2;
    const r = 45 + (i % 5) * 42;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 252, 242, 0.5)' : 'rgba(226, 198, 138, 0.25)';
    ctx.lineWidth = 6 + (i % 4) * 3;
    ctx.beginPath();
    ctx.arc(256, 256, r, startA, startA + 1.15);
    ctx.stroke();

    bctx.strokeStyle = i % 2 === 0 ? 'rgba(185, 185, 185, 0.4)' : 'rgba(95, 95, 95, 0.35)';
    bctx.lineWidth = 6 + (i % 4) * 3;
    bctx.beginPath();
    bctx.arc(256, 256, r, startA, startA + 1.15);
    bctx.stroke();
  }

  // Fine frosty ice-cream scoop texture + Madagascar vanilla bean specks
  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const isSpeck = i < 210;
    if (isSpeck) {
      ctx.fillStyle = 'rgba(58, 38, 22, 0.72)';
      ctx.beginPath();
      ctx.ellipse(x, y, 1.3 + Math.random() * 1.1, 0.8 + Math.random() * 0.8, Math.random() * 3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255, 253, 246, 0.35)' : 'rgba(232, 206, 152, 0.22)';
      ctx.fillRect(x, y, 2, 2);
    }
    const bv = Math.floor(110 + Math.random() * 75);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(x, y, 2.5, 2.5);
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bc);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

export function createCheeseFoamTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const [c, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);

  // Velvety warm salted-cheese cream gradient with clear silhouette against pale shoji screen
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#FFF8E6');
  grad.addColorStop(0.4, '#F5E4BE');
  grad.addColorStop(0.82, '#EAD29E');
  grad.addColorStop(1.0, 'rgba(226, 198, 146, 0.92)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 512);

  // Soft aerated whipped-foam puffs
  for (let i = 0; i < 120; i++) {
    const px = Math.random() * 512;
    const py = Math.random() * 512;
    const pr = 14 + Math.random() * 28;
    const pGrad = ctx.createRadialGradient(px, py, 2, px, py, pr);
    pGrad.addColorStop(0, 'rgba(255, 254, 250, 0.65)');
    pGrad.addColorStop(1, 'rgba(242, 226, 194, 0)');
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();

    const bpGrad = bctx.createRadialGradient(px, py, 2, px, py, pr);
    bpGrad.addColorStop(0, 'rgba(210, 210, 210, 0.55)');
    bpGrad.addColorStop(1, 'rgba(128, 128, 128, 0)');
    bctx.fillStyle = bpGrad;
    bctx.beginPath();
    bctx.arc(px, py, pr, 0, Math.PI * 2);
    bctx.fill();
  }

  // Dense fine micro-foam pores & pinprick bubbles so it reads immediately as whipped foam
  for (let i = 0; i < 3200; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 0.7 + Math.random() * 2.1;
    const light = Math.random() > 0.36;
    ctx.fillStyle = light ? 'rgba(255, 255, 255, 0.75)' : 'rgba(218, 198, 162, 0.42)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    const bv = light ? 210 : 75;
    bctx.fillStyle = `rgba(${bv},${bv},${bv},0.72)`;
    bctx.beginPath();
    bctx.arc(x, y, r * 1.25, 0, Math.PI * 2);
    bctx.fill();
  }

  // Distinct delicate foam bubble rings
  for (let i = 0; i < 140; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const br = 2.0 + Math.random() * 4.8;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(x, y, br, 0, Math.PI * 2);
    ctx.stroke();

    bctx.strokeStyle = 'rgba(235, 235, 235, 0.78)';
    bctx.lineWidth = 1.5;
    bctx.beginPath();
    bctx.arc(x, y, br, 0, Math.PI * 2);
    bctx.stroke();
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bc);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

export function createFruitPureeGradientTexture(
  variant: 'strawberry' | 'mango',
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.clearRect(0, 0, 512, 512);

  const isStraw = variant === 'strawberry';
  const deepHex = isStraw ? 'rgba(154, 24, 40, 0.96)' : 'rgba(218, 102, 8, 0.96)';
  const richHex = isStraw ? 'rgba(214, 62, 78, 0.86)' : 'rgba(245, 166, 26, 0.86)';
  const midHex = isStraw ? 'rgba(240, 128, 138, 0.48)' : 'rgba(255, 206, 86, 0.50)';
  const blushHex = isStraw ? 'rgba(249, 188, 194, 0.16)' : 'rgba(255, 234, 158, 0.18)';
  const fadeHex = isStraw ? 'rgba(255, 215, 220, 0.0)' : 'rgba(255, 246, 200, 0.0)';

  // Smooth continuous multi-stop bottom-to-top puree gradient
  const grad = ctx.createLinearGradient(0, 512, 0, 0);
  grad.addColorStop(0.0, deepHex);
  grad.addColorStop(0.24, richHex);
  grad.addColorStop(0.52, midHex);
  grad.addColorStop(0.76, blushHex);
  grad.addColorStop(0.95, fadeHex);
  grad.addColorStop(1.0, fadeHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Soft cloudy puree diffusion billows (smooth radial plumes, no sharp spikes)
  for (let i = 0; i < 28; i++) {
    const cx = (i / 28) * 512 + Math.sin(i * 2.1) * 14;
    const cy = 260 + Math.sin(i * 1.45) * 65 + (i % 3) * 28;
    const rx = 38 + (i % 4) * 16;
    const rGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
    rGrad.addColorStop(0, richHex);
    rGrad.addColorStop(0.55, midHex);
    rGrad.addColorStop(1, fadeHex);
    ctx.fillStyle = rGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, rx, 0, Math.PI * 2);
    ctx.fill();
  }

  // Gentle sinusoidal puree ribbon band across the middle transition
  ctx.beginPath();
  ctx.moveTo(0, 512);
  for (let x = 0; x <= 512; x += 8) {
    const t = (x / 512) * Math.PI * 2;
    const waveY = 235 + Math.sin(t * 3) * 24 + Math.cos(t * 5 + 1.1) * 14;
    ctx.lineTo(x, waveY);
  }
  ctx.lineTo(512, 512);
  ctx.closePath();
  const waveGrad = ctx.createLinearGradient(0, 512, 0, 195);
  waveGrad.addColorStop(0, deepHex);
  waveGrad.addColorStop(0.65, midHex);
  waveGrad.addColorStop(1, fadeHex);
  ctx.fillStyle = waveGrad;
  ctx.fill();

  // Strawberry seeds / mango pulp fibers concentrated smoothly in lower band
  for (let i = 0; i < 160; i++) {
    const x = Math.random() * 512;
    const y = 250 + Math.pow(Math.random(), 0.72) * 255;
    ctx.fillStyle = isStraw ? 'rgba(92, 18, 22, 0.5)' : 'rgba(255, 242, 180, 0.45)';
    ctx.beginPath();
    ctx.ellipse(x, y, isStraw ? 1.4 : 2.6, isStraw ? 2.1 : 1.2, Math.random() * 3, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createBobaSyrupTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  ctx.clearRect(0, 0, 512, 256);

  // Rich Okinawa brown-sugar tiger-stripe caramel glaze fading upward
  const grad = ctx.createLinearGradient(0, 256, 0, 0);
  grad.addColorStop(0.0, 'rgba(42, 18, 8, 0.92)');
  grad.addColorStop(0.38, 'rgba(84, 38, 14, 0.68)');
  grad.addColorStop(0.72, 'rgba(138, 72, 28, 0.26)');
  grad.addColorStop(1.0, 'rgba(165, 92, 38, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  for (let i = 0; i < 16; i++) {
    const x = (i / 16) * 512 + (Math.random() - 0.5) * 16;
    const topY = 24 + Math.random() * 90;
    const rGrad = ctx.createLinearGradient(0, 256, 0, topY);
    rGrad.addColorStop(0, 'rgba(34, 14, 6, 0.85)');
    rGrad.addColorStop(0.6, 'rgba(110, 52, 18, 0.42)');
    rGrad.addColorStop(1, 'rgba(140, 74, 28, 0.0)');
    ctx.fillStyle = rGrad;
    ctx.beginPath();
    ctx.moveTo(x - 16, 256);
    ctx.quadraticCurveTo(x - 4, (256 + topY) * 0.5, x, topY);
    ctx.quadraticCurveTo(x + 4, (256 + topY) * 0.5, x + 16, 256);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}


