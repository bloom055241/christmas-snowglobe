import * as THREE from 'three';

export interface DerivedPBRSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.DataTexture;
  roughnessMap: THREE.DataTexture;
  dispose: () => void;
}

// Fast deterministic hash & smooth 2D value noise for organic procedural PBR textures
function hash2(x: number, y: number, seed = 0): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function smoothNoise(x: number, y: number, seed = 0): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);

  const a = hash2(ix, iy, seed);
  const b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed);
  const d = hash2(ix + 1, iy + 1, seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x: number, y: number, octaves = 4, seed = 0): number {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i += 1) {
    val += amp * smoothNoise(x * freq, y * freq, seed + i * 19);
    freq *= 2.02;
    amp *= 0.5;
  }
  return val;
}

/**
 * Derives crisp tangent-space Sobel normalMap + roughnessMap directly from a Canvas height/albedo buffer.
 */
function deriveMapsFromCanvas(
  canvas: HTMLCanvasElement,
  options: {
    repeatX?: number;
    repeatY?: number;
    wrap?: boolean;
    normalStrength?: number;
    roughMin?: number;
    roughMax?: number;
    heightCanvas?: HTMLCanvasElement;
  } = {},
): DerivedPBRSet {
  const {
    repeatX = 1,
    repeatY = 1,
    wrap = true,
    normalStrength = 2.6,
    roughMin = 0.45,
    roughMax = 0.92,
    heightCanvas,
  } = options;

  const wrapMode = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  const srcCanvas = heightCanvas ?? canvas;
  const w = srcCanvas.width;
  const h = srcCanvas.height;
  const ctx = srcCanvas.getContext('2d', { willReadFrequently: true })!;
  const pixels = ctx.getImageData(0, 0, w, h).data;

  // Downsample normal/roughness generation (256 on mobile, 512 on desktop) for snappy boot & lean mobile VRAM
  const isMobileViewport = typeof window !== 'undefined' && window.innerWidth < 720;
  const maxDerivedDim = isMobileViewport ? 256 : 512;
  const nw = Math.min(maxDerivedDim, w);
  const nh = Math.min(maxDerivedDim, h);
  const stepX = w / nw;
  const stepY = h / nh;

  const lum = new Float32Array(nw * nh);
  for (let y = 0; y < nh; y += 1) {
    const sy = Math.min(h - 1, Math.floor(y * stepY));
    for (let x = 0; x < nw; x += 1) {
      const sx = Math.min(w - 1, Math.floor(x * stepX));
      const idx = (sy * w + sx) * 4;
      lum[y * nw + x] = (pixels[idx] * 0.299 + pixels[idx + 1] * 0.587 + pixels[idx + 2] * 0.114) / 255;
    }
  }

  const nData = new Uint8Array(nw * nh * 4);
  const rData = new Uint8Array(nw * nh * 4);

  const sample = (x: number, y: number): number => {
    const sx = wrap ? ((x % nw) + nw) % nw : Math.max(0, Math.min(nw - 1, x));
    const sy = wrap ? ((y % nh) + nh) % nh : Math.max(0, Math.min(nh - 1, y));
    return lum[sy * nw + sx];
  };

  for (let y = 0; y < nh; y += 1) {
    for (let x = 0; x < nw; x += 1) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const c = sample(x, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dX = tr + 2 * r + br - (tl + 2 * l + bl);
      const dY = bl + 2 * b + br - (tl + 2 * t + tr);

      let nx = -dX * normalStrength;
      let ny = -dY * normalStrength;
      let nz = 1.0;
      const invLen = 1.0 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const outIdx = (y * nw + x) * 4;
      nData[outIdx] = Math.round((nx * 0.5 + 0.5) * 255);
      nData[outIdx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      nData[outIdx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      nData[outIdx + 3] = 255;

      const rough = roughMax - c * (roughMax - roughMin);
      const rByte = Math.max(0, Math.min(255, Math.round(rough * 255)));
      rData[outIdx] = rByte;
      rData[outIdx + 1] = rByte;
      rData[outIdx + 2] = rByte;
      rData[outIdx + 3] = 255;
    }
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = wrapMode;
  map.wrapT = wrapMode;
  map.repeat.set(repeatX, repeatY);
  map.anisotropy = 8;

  const normalMap = new THREE.DataTexture(nData, nw, nh, THREE.RGBAFormat);
  normalMap.wrapS = wrapMode;
  normalMap.wrapT = wrapMode;
  normalMap.repeat.set(repeatX, repeatY);
  normalMap.generateMipmaps = true;
  normalMap.minFilter = THREE.LinearMipmapLinearFilter;
  normalMap.magFilter = THREE.LinearFilter;
  normalMap.anisotropy = 8;
  normalMap.needsUpdate = true;

  const roughnessMap = new THREE.DataTexture(rData, nw, nh, THREE.RGBAFormat);
  roughnessMap.wrapS = wrapMode;
  roughnessMap.wrapT = wrapMode;
  roughnessMap.repeat.set(repeatX, repeatY);
  roughnessMap.generateMipmaps = true;
  roughnessMap.minFilter = THREE.LinearMipmapLinearFilter;
  roughnessMap.magFilter = THREE.LinearFilter;
  roughnessMap.anisotropy = 8;
  roughnessMap.needsUpdate = true;

  return {
    map,
    normalMap,
    roughnessMap,
    dispose() {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * 1. Rich Nordic Honey-Cedar & Aged Walnut Timber Planks PBR Set (1024x1024)
 * Real cathedral wood-grain rings, knots, plank bevel shadows & Sobel normal/roughness relief!
 */
export function createNordicTimberPBR(
  palette: 'wall' | 'floor',
  repeatX = 3,
  repeatY = 2.6,
): DerivedPBRSet {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hctx = heightCanvas.getContext('2d')!;
  const himg = hctx.createImageData(size, size);

  const planks = palette === 'wall' ? 8 : 6;
  const plankH = size / planks;

  // Warm honey-cedar chalet walls vs rich oiled smoked-walnut flooring
  const baseR = palette === 'wall' ? 116 : 94;
  const baseG = palette === 'wall' ? 76 : 59;
  const baseB = palette === 'wall' ? 48 : 37;

  for (let y = 0; y < size; y += 1) {
    const pIdx = Math.floor(y / plankH);
    const localY = (y % plankH) / plankH;
    const plankShift = hash2(pIdx, 7, palette === 'wall' ? 1 : 9) * 40;
    const plankTone = 0.84 + hash2(pIdx, 13, 3) * 0.3;

    // Beveled groove along plank edges
    const edgeDist = Math.min(localY, 1 - localY);
    const groove = THREE.MathUtils.smoothstep(edgeDist, 0.0, 0.065);

    for (let x = 0; x < size; x += 1) {
      // Staggered vertical plank butt-joint
      const jointX = (hash2(pIdx, 31, 5) * 0.7 + 0.15) * size;
      const dxJoint = Math.abs(x - jointX);
      const buttGroove = palette === 'floor' ? THREE.MathUtils.smoothstep(dxJoint, 0, 2.5) : 1;

      const u = (x + plankShift * 12) / size;
      const v = y / size;

      // Flowing cathedral timber wood-ring fibers + subtle organic knots
      const warp = fbm(u * 3.5, v * 10.0, 3, pIdx * 5) * 2.2;
      const rings = Math.sin((localY * 14.0 + warp * 2.8) * Math.PI);
      const grain = 0.5 + 0.5 * rings;
      const fineFiber = fbm(u * 48.0, v * 12.0, 2, 17);

      const seam = groove * buttGroove;
      const tone = plankTone * (0.76 + grain * 0.22 + (fineFiber - 0.5) * 0.14) * (0.38 + 0.62 * seam);

      const idx = (y * size + x) * 4;
      img.data[idx] = Math.min(255, Math.max(0, Math.round(baseR * tone)));
      img.data[idx + 1] = Math.min(255, Math.max(0, Math.round(baseG * tone)));
      img.data[idx + 2] = Math.min(255, Math.max(0, Math.round(baseB * tone)));
      img.data[idx + 3] = 255;

      const hVal = Math.min(255, Math.max(0, Math.round((0.12 + seam * (0.58 + grain * 0.22 + fineFiber * 0.08)) * 255)));
      himg.data[idx] = hVal;
      himg.data[idx + 1] = hVal;
      himg.data[idx + 2] = hVal;
      himg.data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  hctx.putImageData(himg, 0, 0);

  return deriveMapsFromCanvas(canvas, {
    repeatX,
    repeatY,
    wrap: true,
    normalStrength: palette === 'wall' ? 1.45 : 1.15,
    roughMin: palette === 'floor' ? 0.54 : 0.68,
    roughMax: palette === 'floor' ? 0.86 : 0.94,
    heightCanvas,
  });
}

/**
 * 2. Stacked Alpine Mountain Fieldstone & River-Slate Masonry PBR Set
 * Organic staggered dressed stones with mineral speckles, warm earthy variation & deep mortar normals!
 */
export function createAlpineFieldstonePBR(repeatX = 1.6, repeatY = 2.6): DerivedPBRSet {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hctx = heightCanvas.getContext('2d')!;

  // Dark recessed mortar bed
  ctx.fillStyle = '#241f1b';
  ctx.fillRect(0, 0, size, size);
  hctx.fillStyle = '#181818';
  hctx.fillRect(0, 0, size, size);

  const stonePalette: Array<[number, number, number]> = [
    [122, 114, 105], // warm alpine slate
    [138, 124, 106], // sandstone ochre
    [104, 100, 96],  // river charcoal
    [146, 136, 122], // dressed limestone
    [116, 112, 102], // mossy granite
    [130, 116, 104], // warm taupe quartz
  ];

  const rows = 10;
  let yCursor = 0;
  for (let r = 0; r < rows; r += 1) {
    const rowH = r === rows - 1 ? size - yCursor : Math.round((size / rows) * (0.82 + hash2(r, 3, 21) * 0.36));
    let xCursor = -Math.round(hash2(r, 11, 7) * 56);
    let col = 0;
    while (xCursor < size + 20) {
      const stoneW = Math.round(74 + hash2(r, col, 41) * 76);
      const pal = stonePalette[Math.floor(hash2(r, col, 99) * stonePalette.length)];
      const shade = 0.86 + hash2(r, col, 55) * 0.28;

      const x0 = xCursor + 3;
      const y0 = yCursor + 3;
      const sw = stoneW - 6;
      const sh = rowH - 6;

      if (sw > 14 && sh > 12) {
        // Draw slightly hand-chiseled beveled irregular stone polygon
        const drawChiseled = (targetCtx: CanvasRenderingContext2D, inset: number, fill: string | CanvasGradient) => {
          const j = (k: number) => (hash2(r * 17 + col, k, 13) - 0.5) * 3.5;
          targetCtx.beginPath();
          targetCtx.moveTo(x0 + inset + 5 + j(1), y0 + inset + j(2));
          targetCtx.lineTo(x0 + sw - inset - 5 + j(3), y0 + inset + j(4));
          targetCtx.lineTo(x0 + sw - inset + j(5), y0 + inset + 5 + j(6));
          targetCtx.lineTo(x0 + sw - inset + j(7), y0 + sh - inset - 5 + j(8));
          targetCtx.lineTo(x0 + sw - inset - 5 + j(9), y0 + sh - inset + j(10));
          targetCtx.lineTo(x0 + inset + 5 + j(11), y0 + sh - inset + j(12));
          targetCtx.lineTo(x0 + inset + j(13), y0 + sh - inset - 5 + j(14));
          targetCtx.lineTo(x0 + inset + j(15), y0 + inset + 5 + j(16));
          targetCtx.closePath();
          targetCtx.fillStyle = fill;
          targetCtx.fill();
        };

        const gCol = ctx.createLinearGradient(x0, y0, x0 + sw * 0.6, y0 + sh);
        gCol.addColorStop(0, `rgb(${Math.round(pal[0] * shade * 1.12)}, ${Math.round(pal[1] * shade * 1.12)}, ${Math.round(pal[2] * shade * 1.1)})`);
        gCol.addColorStop(0.55, `rgb(${Math.round(pal[0] * shade)}, ${Math.round(pal[1] * shade)}, ${Math.round(pal[2] * shade)})`);
        gCol.addColorStop(1, `rgb(${Math.round(pal[0] * shade * 0.78)}, ${Math.round(pal[1] * shade * 0.76)}, ${Math.round(pal[2] * shade * 0.75)})`);
        drawChiseled(ctx, 0, gCol);

        // Height bevel: mortar dark -> bevel mid -> stone face high
        drawChiseled(hctx, 0, '#787878');
        drawChiseled(hctx, 3, '#c8c8c8');
        const faceH = Math.round(190 + hash2(r, col, 77) * 55);
        drawChiseled(hctx, 6, `rgb(${faceH},${faceH},${faceH})`);
      }

      xCursor += stoneW;
      col += 1;
    }
    yCursor += rowH;
    if (yCursor >= size) break;
  }

  // Overlay crisp mineral rock speckle & micro-pitting onto both albedo and height
  const img = ctx.getImageData(0, 0, size, size);
  const himg = hctx.getImageData(0, 0, size, size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const idx = (y * size + x) * 4;
      const n = (fbm(x * 0.08, y * 0.08, 3, 71) - 0.5) * 34;
      const micro = (hash2(x, y, 29) - 0.5) * 18;
      img.data[idx] = Math.min(255, Math.max(0, img.data[idx] + n + micro));
      img.data[idx + 1] = Math.min(255, Math.max(0, img.data[idx + 1] + n + micro));
      img.data[idx + 2] = Math.min(255, Math.max(0, img.data[idx + 2] + n + micro));
      himg.data[idx] = Math.min(255, Math.max(0, himg.data[idx] + n * 0.9));
      himg.data[idx + 1] = himg.data[idx];
      himg.data[idx + 2] = himg.data[idx];
    }
  }
  ctx.putImageData(img, 0, 0);
  hctx.putImageData(himg, 0, 0);

  return deriveMapsFromCanvas(canvas, {
    repeatX,
    repeatY,
    wrap: true,
    normalStrength: 4.2,
    roughMin: 0.66,
    roughMax: 0.96,
    heightCanvas,
  });
}

/**
 * 3. Museum-Grade Woven Nordic / Oriental Wool Hearth Rug PBR Set (1024x768)
 */
export function createHeirloomRugPBR(): DerivedPBRSet {
  const w = 1024;
  const h = 768;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Rich aged mulberry-crimson woven field
  const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.5, 40, w * 0.5, h * 0.5, w * 0.62);
  bgGrad.addColorStop(0, '#782230');
  bgGrad.addColorStop(0.65, '#5f1924');
  bgGrad.addColorStop(1, '#44111a');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // Multi-tiered heirloom woven borders (ivory, deep midnight navy, antique gold, forest pine)
  const drawBorder = (pad: number, lineW: number, color: string) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = lineW;
    ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
  };
  drawBorder(18, 22, '#1c2a3a');
  drawBorder(36, 6, '#dfbe78');
  drawBorder(56, 32, '#14382d');
  drawBorder(78, 5, '#e8d5ad');
  drawBorder(94, 14, '#7d202e');
  drawBorder(108, 4, '#d9b56c');

  // Repeating woven botanical border motifs along the pine band
  ctx.fillStyle = '#e5c686';
  for (let x = 70; x <= w - 70; x += 42) {
    for (const y of [56, h - 56]) {
      ctx.beginPath();
      ctx.moveTo(x, y - 9);
      ctx.lineTo(x + 10, y);
      ctx.lineTo(x, y + 9);
      ctx.lineTo(x - 10, y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#a3283c';
      ctx.beginPath();
      ctx.arc(x, y, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e5c686';
    }
  }
  for (let y = 94; y <= h - 94; y += 42) {
    for (const x of [56, w - 56]) {
      ctx.beginPath();
      ctx.moveTo(x, y - 9);
      ctx.lineTo(x + 10, y);
      ctx.lineTo(x, y + 9);
      ctx.lineTo(x - 10, y);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Ornate central layered Nordic-Persian medallion
  const cx = w * 0.5;
  const cy = h * 0.5;
  const drawStarMedallion = (rx: number, ry: number, pts: number, fill: string, stroke: string) => {
    ctx.beginPath();
    for (let i = 0; i < pts * 2; i += 1) {
      const a = (i * Math.PI) / pts;
      const scale = i % 2 === 0 ? 1 : 0.72;
      const px = cx + Math.cos(a) * rx * scale;
      const py = cy + Math.sin(a) * ry * scale;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 3.5;
    ctx.stroke();
  };

  drawStarMedallion(245, 165, 12, '#17293b', '#dfc07c');
  drawStarMedallion(185, 124, 12, '#e6d8bd', '#8b2434');
  drawStarMedallion(126, 84, 8, '#173b30', '#dfc07c');
  drawStarMedallion(68, 46, 8, '#872233', '#f2ddb0');

  // Delicate gold filigree field lattice & corner spandrels
  ctx.strokeStyle = 'rgba(232, 202, 138, 0.28)';
  ctx.lineWidth = 2;
  for (let x = 148; x <= w - 148; x += 66) {
    for (let y = 142; y <= h - 142; y += 60) {
      const d = Math.hypot((x - cx) / 250, (y - cy) / 170);
      if (d < 1.04) continue;
      ctx.beginPath();
      ctx.moveTo(x, y - 16);
      ctx.lineTo(x + 16, y);
      ctx.lineTo(x, y + 16);
      ctx.lineTo(x - 16, y);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = 'rgba(240, 216, 164, 0.45)';
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Fine wool warp-and-weft textile grain so carpet looks woven, never painted plastic!
  const img = ctx.getImageData(0, 0, w, h);
  for (let y = 0; y < h; y += 1) {
    const weft = (y % 3 === 0 ? 1 : -1) * 7;
    for (let x = 0; x < w; x += 1) {
      const warp = (x % 3 === 0 ? 1 : -1) * 6;
      const knot = (hash2(x, y, 5) - 0.5) * 16 + weft + warp;
      const idx = (y * w + x) * 4;
      img.data[idx] = Math.min(255, Math.max(0, img.data[idx] + knot));
      img.data[idx + 1] = Math.min(255, Math.max(0, img.data[idx + 1] + knot));
      img.data[idx + 2] = Math.min(255, Math.max(0, img.data[idx + 2] + knot));
    }
  }
  ctx.putImageData(img, 0, 0);

  return deriveMapsFromCanvas(canvas, {
    repeatX: 1,
    repeatY: 1,
    wrap: false,
    normalStrength: 1.8,
    roughMin: 0.82,
    roughMax: 0.98,
  });
}

/**
 * 4. Original Painterly Oil Canvas: Nordic Snowy Fjord & Aurora Lodge (768x512)
 */
export function createNordicAuroraPaintingPBR(): DerivedPBRSet {
  const w = 768;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Deep twilight Nordic indigo-teal sky
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.68);
  sky.addColorStop(0, '#091524');
  sky.addColorStop(0.45, '#12293d');
  sky.addColorStop(0.85, '#1f4552');
  sky.addColorStop(1, '#395559');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Sweeping painterly Northern Lights aurora ribbons
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let band = 0; band < 3; band += 1) {
    const grad = ctx.createLinearGradient(w * (0.1 + band * 0.2), h * 0.08, w * (0.7 + band * 0.1), h * 0.45);
    grad.addColorStop(0, 'rgba(72, 232, 185, 0)');
    grad.addColorStop(0.35, band === 1 ? 'rgba(98, 245, 210, 0.55)' : 'rgba(68, 204, 178, 0.45)');
    grad.addColorStop(0.7, 'rgba(128, 152, 236, 0.35)');
    grad.addColorStop(1, 'rgba(40, 80, 140, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, h * (0.34 - band * 0.05));
    ctx.bezierCurveTo(w * 0.28, h * (0.06 + band * 0.04), w * 0.58, h * (0.42 - band * 0.06), w, h * (0.14 + band * 0.05));
    ctx.lineTo(w, h * (0.44 + band * 0.03));
    ctx.bezierCurveTo(w * 0.6, h * 0.52, w * 0.3, h * 0.28, 0, h * 0.48);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Warm rose-gold twilight horizon kiss
  const horizon = ctx.createRadialGradient(w * 0.52, h * 0.58, 10, w * 0.52, h * 0.58, w * 0.44);
  horizon.addColorStop(0, 'rgba(248, 198, 134, 0.45)');
  horizon.addColorStop(0.5, 'rgba(202, 148, 114, 0.16)');
  horizon.addColorStop(1, 'rgba(30, 50, 70, 0)');
  ctx.fillStyle = horizon;
  ctx.fillRect(0, h * 0.25, w, h * 0.5);

  // Stars
  ctx.fillStyle = '#fff9e6';
  for (let i = 0; i < 65; i += 1) {
    const sx = hash2(i, 1, 12) * w;
    const sy = hash2(i, 2, 12) * h * 0.46;
    ctx.globalAlpha = 0.4 + hash2(i, 3, 12) * 0.6;
    ctx.beginPath();
    ctx.arc(sx, sy, 0.8 + hash2(i, 4, 12) * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Distant snow-capped Alpine fjord mountain peaks
  const drawMountainRange = (peaks: Array<[number, number]>, darkCol: string, snowCol: string) => {
    ctx.beginPath();
    ctx.moveTo(0, h * 0.72);
    for (const [px, py] of peaks) ctx.lineTo(px * w, py * h);
    ctx.lineTo(w, h * 0.72);
    ctx.closePath();
    ctx.fillStyle = darkCol;
    ctx.fill();

    // Sunlit/moonlit snow ridge highlights
    ctx.fillStyle = snowCol;
    for (let i = 1; i < peaks.length - 1; i += 1) {
      const [px, py] = peaks[i];
      if (py < peaks[i - 1][1] && py < peaks[i + 1][1]) {
        ctx.beginPath();
        ctx.moveTo(px * w, py * h);
        ctx.lineTo((px + 0.08) * w, (py + 0.11) * h);
        ctx.lineTo((px + 0.01) * w, (py + 0.085) * h);
        ctx.lineTo((px - 0.045) * w, (py + 0.095) * h);
        ctx.closePath();
        ctx.fill();
      }
    }
  };

  drawMountainRange(
    [[0, 0.58], [0.14, 0.36], [0.27, 0.50], [0.42, 0.32], [0.56, 0.49], [0.72, 0.30], [0.87, 0.46], [1, 0.39]],
    '#1f3246',
    'rgba(225, 236, 246, 0.75)',
  );

  // Frozen reflective fjord river reflecting the aurora & warm cabin glow
  const river = ctx.createLinearGradient(0, h * 0.64, 0, h);
  river.addColorStop(0, '#2a4a5a');
  river.addColorStop(0.5, '#1b3545');
  river.addColorStop(1, '#122230');
  ctx.fillStyle = river;
  ctx.fillRect(0, h * 0.64, w, h * 0.36);

  // Snow banks framing the winding river
  ctx.fillStyle = '#dde5ee';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.64);
  ctx.quadraticCurveTo(w * 0.28, h * 0.67, w * 0.42, h * 0.80);
  ctx.quadraticCurveTo(w * 0.25, h * 0.90, 0, h);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(w, h * 0.63);
  ctx.quadraticCurveTo(w * 0.72, h * 0.69, w * 0.56, h * 0.82);
  ctx.quadraticCurveTo(w * 0.78, h * 0.92, w, h);
  ctx.closePath();
  ctx.fill();

  // Warm golden lantern-lit Nordic timber cabin by the river
  ctx.fillStyle = '#2d1c14';
  ctx.fillRect(w * 0.64, h * 0.62, 58, 36);
  ctx.beginPath();
  ctx.moveTo(w * 0.64 - 8, h * 0.62);
  ctx.lineTo(w * 0.64 + 29, h * 0.55);
  ctx.lineTo(w * 0.64 + 66, h * 0.62);
  ctx.closePath();
  ctx.fillStyle = '#eef4fa';
  ctx.fill();
  ctx.fillStyle = '#ffcf76';
  ctx.fillRect(w * 0.64 + 12, h * 0.62 + 12, 13, 14);
  ctx.fillRect(w * 0.64 + 34, h * 0.62 + 12, 13, 14);

  // Warm cabin reflection shimmering in the frozen fjord
  const refGrad = ctx.createRadialGradient(w * 0.67, h * 0.78, 2, w * 0.67, h * 0.78, 48);
  refGrad.addColorStop(0, 'rgba(255, 200, 110, 0.55)');
  refGrad.addColorStop(1, 'rgba(255, 180, 90, 0)');
  ctx.fillStyle = refGrad;
  ctx.fillRect(w * 0.56, h * 0.68, 160, 120);

  // Foreground layered spruce pine silhouettes
  const drawSpruce = (px: number, py: number, scale: number) => {
    for (let k = 0; k < 4; k += 1) {
      const bw = (22 - k * 4.5) * scale;
      const bh = 24 * scale;
      const y = py - k * 14 * scale;
      ctx.fillStyle = '#0f2422';
      ctx.beginPath();
      ctx.moveTo(px, y - bh);
      ctx.lineTo(px - bw, y);
      ctx.lineTo(px + bw, y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(220, 234, 245, 0.65)';
      ctx.beginPath();
      ctx.moveTo(px, y - bh);
      ctx.lineTo(px + bw * 0.45, y - bh * 0.42);
      ctx.lineTo(px - bw * 0.35, y - bh * 0.52);
      ctx.closePath();
      ctx.fill();
    }
  };
  drawSpruce(w * 0.08, h * 0.84, 1.5);
  drawSpruce(w * 0.16, h * 0.80, 1.15);
  drawSpruce(w * 0.23, h * 0.76, 0.82);
  drawSpruce(w * 0.85, h * 0.86, 1.55);
  drawSpruce(w * 0.93, h * 0.88, 1.3);

  // Subtle woven linen canvas & oil-brushstroke texture
  const img = ctx.getImageData(0, 0, w, h);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const idx = (y * w + x) * 4;
      const linen = ((x % 4 === 0 ? 3 : -2) + (y % 4 === 0 ? 3 : -2)) + (hash2(x, y, 8) - 0.5) * 9;
      img.data[idx] = Math.min(255, Math.max(0, img.data[idx] + linen));
      img.data[idx + 1] = Math.min(255, Math.max(0, img.data[idx + 1] + linen));
      img.data[idx + 2] = Math.min(255, Math.max(0, img.data[idx + 2] + linen));
    }
  }
  ctx.putImageData(img, 0, 0);

  return deriveMapsFromCanvas(canvas, {
    repeatX: 1,
    repeatY: 1,
    wrap: false,
    normalStrength: 1.25,
    roughMin: 0.42,
    roughMax: 0.72,
  });
}

/**
 * 5. Soft Tactile Fabric / Knitted Wool Normal + Roughness PBR Set (256x256)
 * Makes sofas, velvet cushions, cable-knit stockings & throws catch real fiber sheen!
 */
export function createWovenFabricPBR(
  hexColor: string,
  style: 'velvet' | 'knit' | 'boucle',
  repeat = 4,
): DerivedPBRSet {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const hex = hexColor.replace('#', '');
  const br = parseInt(hex.slice(0, 2), 16);
  const bg = parseInt(hex.slice(2, 4), 16);
  const bb = parseInt(hex.slice(4, 6), 16);

  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let mod = 0;
      if (style === 'knit') {
        // V-shaped knitted wool stitch pattern
        const col = x % 16;
        const vShift = Math.abs(col - 8);
        const stitch = Math.sin(((y + vShift * 1.4) / 10) * Math.PI * 2);
        const rib = Math.cos((col / 16) * Math.PI * 2);
        mod = stitch * 16 + rib * 12 + (hash2(x, y, 4) - 0.5) * 10;
      } else if (style === 'boucle') {
        mod = (fbm(x * 0.24, y * 0.24, 3, 19) - 0.5) * 34 + (hash2(x, y, 11) - 0.5) * 14;
      } else {
        // Subtle crushed velvet sheen variation
        mod = (fbm(x * 0.07, y * 0.07, 3, 2) - 0.5) * 26 + (hash2(x, y, 7) - 0.5) * 7;
      }
      const idx = (y * size + x) * 4;
      img.data[idx] = Math.min(255, Math.max(0, Math.round(br + mod)));
      img.data[idx + 1] = Math.min(255, Math.max(0, Math.round(bg + mod)));
      img.data[idx + 2] = Math.min(255, Math.max(0, Math.round(bb + mod)));
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  return deriveMapsFromCanvas(canvas, {
    repeatX: repeat,
    repeatY: repeat,
    wrap: true,
    normalStrength: style === 'knit' ? 3.0 : style === 'boucle' ? 2.4 : 1.1,
    roughMin: style === 'velvet' ? 0.62 : 0.78,
    roughMax: 0.96,
  });
}

/**
 * Generates a rich warm candlelit-lodge studio PMREM HDRI environment texture for indoors!
 * Gives every brass horn, crystal prism, piano lid, glass ornament & carved timber authentic
 * warm amber-vs-cool-aurora reflections instead of flat dark shadows.
 */
export function createInteriorWarmEnvMap(renderer: THREE.WebGLRenderer): {
  envMap: THREE.Texture;
  dispose: () => void;
} {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#201510');

  // Warm overhead chandelier light box
  const overhead = new THREE.Mesh(
    new THREE.SphereGeometry(2.8, 16, 12),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(4.2, 2.9, 1.55) }),
  );
  overhead.position.set(0, 8.5, 0);
  envScene.add(overhead);

  // Roaring golden-orange fireplace bounce on north side
  const hearthCard = new THREE.Mesh(
    new THREE.PlaneGeometry(6.0, 4.4),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(5.0, 2.45, 0.85), side: THREE.DoubleSide }),
  );
  hearthCard.position.set(0, 1.8, -7.2);
  envScene.add(hearthCard);

  // Cool teal-emerald Aurora conservatory window bounce on north-east side
  const auroraCard = new THREE.Mesh(
    new THREE.PlaneGeometry(5.5, 6.0),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.95, 2.55, 2.5), side: THREE.DoubleSide }),
  );
  auroraCard.position.set(6.2, 3.4, -4.8);
  auroraCard.lookAt(0, 2, 0);
  envScene.add(auroraCard);

  // Warm brass wall sconce fills on west & east flanks
  const westWarm = new THREE.Mesh(
    new THREE.SphereGeometry(1.6, 12, 8),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(3.0, 2.0, 1.05) }),
  );
  westWarm.position.set(-7.5, 3.2, 1.2);
  envScene.add(westWarm);

  const southFill = new THREE.Mesh(
    new THREE.PlaneGeometry(6.5, 3.8),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.75, 1.2, 0.72), side: THREE.DoubleSide }),
  );
  southFill.position.set(0, 2.5, 7.5);
  southFill.lookAt(0, 2, 0);
  envScene.add(southFill);

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();

  envScene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      (obj.material as THREE.Material).dispose();
    }
  });

  return {
    envMap: rt.texture,
    dispose() {
      rt.dispose();
    },
  };
}

/** Soft radial grounding contact shadow texture placed subtly under furniture legs & tree bases */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(8, 4, 2, 0.64)');
  grad.addColorStop(0.52, 'rgba(8, 4, 2, 0.30)');
  grad.addColorStop(1, 'rgba(8, 4, 2, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
