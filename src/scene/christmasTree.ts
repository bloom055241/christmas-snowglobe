import * as THREE from 'three';
import { createSatinBowGeometry, createSculptedPineconeGeometry } from './craftGeometry';

export interface ChristmasTreeOptions {
  height: number;
  baseRadius: number;
  snowAmount: number; // 0 for cozy indoor parlor, 0.75-1.0 for snow-dusted snow globe / outdoor alpine forest
  bulbCount: number;
  realm: 'outdoor' | 'indoor';
  worldScale?: number;
  mobileOptimized?: boolean;
}

export interface ChristmasTreeController {
  group: THREE.Group;
  surfaceProxy: THREE.Mesh;
  starHitMesh: THREE.Mesh;
  starWorldPosition: (target: THREE.Vector3) => THREE.Vector3;
  ignite: () => void;
  pulseMusic: (strength: number) => void;
  update: (elapsed: number, dt: number) => void;
  dispose: () => void;
}

function seededRand(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/**
 * High-resolution botanical Nordmann Fir / Alpine Spruce bough spray texture
 * with curved tapering individual needles, woody reddish-brown bark twigs,
 * Sobel tangent normalMap, and per-needle waxy roughnessMap.
 * (768x768 on desktop, 512x512 on mobile for crisp close-up needle fidelity.)
 */
export function createBotanicalPineBoughMaps(
  snowAmount: number,
  highRes = true,
): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = highRes ? 768 : 512;
  const s = size / 512;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const hCanvas = document.createElement('canvas');
  hCanvas.width = size;
  hCanvas.height = size;
  const hctx = hCanvas.getContext('2d')!;
  hctx.fillStyle = '#000000';
  hctx.fillRect(0, 0, size, size);

  // Roughness canvas: woody bark ~0.88 (224), snow ~0.76 (194), waxy needles ~0.50 (128)
  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rctx = rCanvas.getContext('2d')!;
  rctx.fillStyle = 'rgb(200,200,200)';
  rctx.fillRect(0, 0, size, size);

  const cx = size * 0.5;
  const stemBaseY = size * 0.96;
  const stemTipY = size * 0.05;

  const drawSpruceShoot = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    maxNeedleLen: number,
    needleCount: number,
    seedBase: number,
  ) => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const baseAngle = Math.atan2(dy, dx);
    const lenMul = s;

    ctx.lineCap = 'round';
    hctx.lineCap = 'round';
    rctx.lineCap = 'round';

    // 1. Deep shadow under-layer curved needles (lush velvety interior depth)
    for (let i = 0; i < needleCount; i += 1) {
      const t = i / Math.max(1, needleCount - 1);
      const px = x0 + dx * t;
      const py = y0 + dy * t;
      const taper = Math.sin(Math.pow(t, 0.72) * Math.PI * 0.9 + 0.14);
      const r1 = seededRand(seedBase + i * 3.1);
      const r2 = seededRand(seedBase + i * 7.3);
      const r3 = seededRand(seedBase + i * 11.7);

      for (const side of [-1, 1]) {
        const sRand = side > 0 ? r1 : r2;
        const spread = side * (0.45 + sRand * 0.6) * (1 - t * 0.34);
        const ang = baseAngle + spread + (r3 - 0.5) * 0.16;
        const nLen = maxNeedleLen * lenMul * taper * (0.72 + sRand * 0.48);
        const nx = px + Math.cos(ang) * nLen;
        const ny = py + Math.sin(ang) * nLen;
        // Subtle organic forward curve on every needle
        const cAng = ang - side * 0.16;
        const cxp = px + Math.cos(cAng) * (nLen * 0.52);
        const cyp = py + Math.sin(cAng) * (nLen * 0.52);

        const shade = Math.floor(r3 * 10);
        ctx.strokeStyle = `rgb(${4 + shade}, ${18 + shade}, ${10 + Math.floor(shade * 0.6)})`;
        ctx.lineWidth = (3.4 + (1 - t) * 1.6) * lenMul;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.quadraticCurveTo(cxp, cyp, nx, ny);
        ctx.stroke();

        hctx.strokeStyle = 'rgb(85,85,85)';
        hctx.lineWidth = 3.2 * lenMul;
        hctx.beginPath();
        hctx.moveTo(px, py);
        hctx.quadraticCurveTo(cxp, cyp, nx, ny);
        hctx.stroke();

        rctx.strokeStyle = 'rgb(165,165,165)';
        rctx.lineWidth = 3.0 * lenMul;
        rctx.beginPath();
        rctx.moveTo(px, py);
        rctx.quadraticCurveTo(cxp, cyp, nx, ny);
        rctx.stroke();
      }
    }

    // 2. Reddish-brown woody fir twig spine
    ctx.strokeStyle = '#3b2416';
    ctx.lineWidth = Math.max(2.2, maxNeedleLen * 0.1 * lenMul);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    ctx.strokeStyle = '#573620';
    ctx.lineWidth = Math.max(1.2, maxNeedleLen * 0.045 * lenMul);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    rctx.strokeStyle = 'rgb(228,228,228)';
    rctx.lineWidth = Math.max(2.5, maxNeedleLen * 0.1 * lenMul);
    rctx.beginPath();
    rctx.moveTo(x0, y0);
    rctx.lineTo(x1, y1);
    rctx.stroke();

    // 3. Dense mid-tone & waxy glaucous-emerald top needles with subtle midrib sheen
    const topCount = Math.round(needleCount * 1.65);
    for (let i = 0; i < topCount; i += 1) {
      const t = i / Math.max(1, topCount - 1);
      const px = x0 + dx * t;
      const py = y0 + dy * t;
      const taper = Math.sin(Math.pow(t, 0.72) * Math.PI * 0.94 + 0.1);
      const r1 = seededRand(seedBase + 500 + i * 4.3);
      const r2 = seededRand(seedBase + 900 + i * 6.7);
      const r3 = seededRand(seedBase + 1300 + i * 9.1);
      const r4 = seededRand(seedBase + 1700 + i * 2.9);

      for (const side of [-1, 1]) {
        const sRand = side > 0 ? r1 : r2;
        const spread = side * (0.28 + sRand * 0.72) * (1 - t * 0.34);
        const ang = baseAngle + spread + (r3 - 0.5) * 0.18;
        const nLen = maxNeedleLen * lenMul * taper * (0.62 + sRand * 0.52);
        const nx = px + Math.cos(ang) * nLen;
        const ny = py + Math.sin(ang) * nLen;
        const cAng = ang - side * (0.14 + r4 * 0.12);
        const cxp = px + Math.cos(cAng) * (nLen * 0.54);
        const cyp = py + Math.sin(cAng) * (nLen * 0.54);

        // Rich Nordmann fir dark emerald -> subtle waxy olive/glaucous-blue outer tip
        const tipLift = t * 18 + r3 * 20;
        const blueSheen = r4 > 0.65 ? 8 : 0;
        const rCol = Math.round(10 + tipLift * 0.52);
        const gCol = Math.round(38 + tipLift * 1.24);
        const bCol = Math.round(20 + tipLift * 0.58 + blueSheen);
        ctx.strokeStyle = `rgb(${rCol}, ${gCol}, ${bCol})`;
        ctx.lineWidth = (2.15 + (1 - t) * 1.05) * lenMul;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.quadraticCurveTo(cxp, cyp, nx, ny);
        ctx.stroke();

        // Delicate pale waxy midrib highlight on top-layer outer needles
        if (r4 > 0.58 && t > 0.12) {
          ctx.strokeStyle = `rgba(${Math.min(255, rCol + 42)}, ${Math.min(255, gCol + 58)}, ${Math.min(255, bCol + 38)}, 0.42)`;
          ctx.lineWidth = Math.max(0.85, 0.9 * lenMul);
          ctx.beginPath();
          ctx.moveTo(px + (nx - px) * 0.18, py + (ny - py) * 0.18);
          ctx.quadraticCurveTo(cxp, cyp, nx, ny);
          ctx.stroke();
        }

        const hv = Math.round(145 + r3 * 102);
        hctx.strokeStyle = `rgb(${hv},${hv},${hv})`;
        hctx.lineWidth = 2.1 * lenMul;
        hctx.beginPath();
        hctx.moveTo(px, py);
        hctx.quadraticCurveTo(cxp, cyp, nx, ny);
        hctx.stroke();

        // Waxy cuticles reflect candlelight/moonlight softly (~0.48-0.58 roughness)
        const rv = Math.round(118 + r4 * 34);
        rctx.strokeStyle = `rgb(${rv},${rv},${rv})`;
        rctx.lineWidth = 2.0 * lenMul;
        rctx.beginPath();
        rctx.moveTo(px, py);
        rctx.quadraticCurveTo(cxp, cyp, nx, ny);
        rctx.stroke();

        // Crisp powdery alpine snow dusted organically onto upper/outer needle tips when snowAmount > 0
        if (snowAmount > 0.08 && t > 0.14 && r3 < snowAmount * (0.5 + t * 0.42)) {
          const sx0 = px + (nx - px) * (0.34 + r1 * 0.25);
          const sy0 = py + (ny - py) * (0.34 + r1 * 0.25);
          ctx.strokeStyle = `rgba(224, 236, 248, ${0.62 + snowAmount * 0.34})`;
          ctx.lineWidth = (2.6 + snowAmount * 1.4) * lenMul;
          ctx.beginPath();
          ctx.moveTo(sx0, sy0);
          ctx.lineTo(nx, ny);
          ctx.stroke();

          hctx.strokeStyle = 'rgb(250,250,250)';
          hctx.lineWidth = 2.8 * lenMul;
          hctx.beginPath();
          hctx.moveTo(sx0, sy0);
          hctx.lineTo(nx, ny);
          hctx.stroke();

          rctx.strokeStyle = 'rgb(198,198,198)';
          rctx.lineWidth = 2.6 * lenMul;
          rctx.beginPath();
          rctx.moveTo(sx0, sy0);
          rctx.lineTo(nx, ny);
          rctx.stroke();
        }
      }
    }
  };

  // Multi-branched full spruce spray silhouette: main leader + 6 paired asymmetric lateral shoots!
  drawSpruceShoot(cx, stemBaseY * 0.91, cx - 146 * s, stemBaseY * 0.56, 54, 44, 11);
  drawSpruceShoot(cx, stemBaseY * 0.89, cx + 150 * s, stemBaseY * 0.52, 54, 44, 23);
  drawSpruceShoot(cx, stemBaseY * 0.74, cx - 164 * s, stemBaseY * 0.37, 52, 42, 37);
  drawSpruceShoot(cx, stemBaseY * 0.71, cx + 160 * s, stemBaseY * 0.34, 52, 42, 49);
  drawSpruceShoot(cx, stemBaseY * 0.56, cx - 130 * s, stemBaseY * 0.21, 46, 36, 61);
  drawSpruceShoot(cx, stemBaseY * 0.54, cx + 126 * s, stemBaseY * 0.19, 46, 36, 73);
  drawSpruceShoot(cx, stemBaseY * 0.38, cx - 86 * s, stemBaseY * 0.11, 36, 28, 89);
  drawSpruceShoot(cx, stemBaseY * 0.36, cx + 82 * s, stemBaseY * 0.10, 36, 28, 97);
  drawSpruceShoot(cx, stemBaseY * 0.22, cx - 42 * s, stemBaseY * 0.05, 26, 18, 131);
  drawSpruceShoot(cx, stemBaseY * 0.21, cx + 44 * s, stemBaseY * 0.05, 26, 18, 149);
  drawSpruceShoot(cx, stemBaseY, cx, stemTipY, 64, 72, 109);

  // Solid opaque bark patch right at UV (0.5, 0.04) so 3D woody branch geometry ALWAYS passes alphaTest!
  ctx.fillStyle = '#4a2e1b';
  ctx.fillRect(cx - 22 * s, size - 44 * s, 44 * s, 44 * s);
  rctx.fillStyle = 'rgb(228,228,228)';
  rctx.fillRect(cx - 22 * s, size - 44 * s, 44 * s, 44 * s);

  // Soft bumpy crystalline snow pillows clinging atop central bough clusters when snowy
  if (snowAmount > 0.15) {
    const pillowCount = Math.round(18 * snowAmount);
    for (let i = 0; i < pillowCount; i += 1) {
      const t = 0.18 + seededRand(i * 19.3) * 0.68;
      const sx = cx + (seededRand(i * 7.7) - 0.5) * 204 * s * (1 - t * 0.44);
      const sy = stemBaseY * (1 - t) + stemTipY * t;
      const rx = (16 + seededRand(i * 13.1) * 26) * s;
      const ry = (7 + seededRand(i * 5.9) * 12) * s;
      const grad = ctx.createRadialGradient(sx, sy, 2, sx, sy, rx);
      grad.addColorStop(0, `rgba(232, 242, 252, ${0.84 * snowAmount})`);
      grad.addColorStop(0.62, `rgba(198, 216, 236, ${0.46 * snowAmount})`);
      grad.addColorStop(1, 'rgba(198, 216, 236, 0)');
      ctx.fillStyle = grad;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.scale(1, ry / rx);
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Derive 256x256 Sobel tangent normal map from the needle heightfield
  const nSize = 256;
  const nCanvas = document.createElement('canvas');
  nCanvas.width = nSize;
  nCanvas.height = nSize;
  const nctx = nCanvas.getContext('2d')!;
  const hSmall = document.createElement('canvas');
  hSmall.width = nSize;
  hSmall.height = nSize;
  hSmall.getContext('2d')!.drawImage(hCanvas, 0, 0, nSize, nSize);
  const src = hSmall.getContext('2d')!.getImageData(0, 0, nSize, nSize).data;
  const nImg = nctx.createImageData(nSize, nSize);
  const lum = (x: number, y: number) => {
    const cx2 = Math.max(0, Math.min(nSize - 1, x));
    const cy2 = Math.max(0, Math.min(nSize - 1, y));
    return src[(cy2 * nSize + cx2) * 4] / 255;
  };
  for (let y = 0; y < nSize; y += 1) {
    for (let x = 0; x < nSize; x += 1) {
      const dx = (lum(x + 1, y) - lum(x - 1, y)) * 2.8;
      const dy = (lum(x, y + 1) - lum(x, y - 1)) * 2.8;
      const inv = 1 / Math.hypot(-dx, -dy, 1);
      const idx = (y * nSize + x) * 4;
      nImg.data[idx] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      nImg.data[idx + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
      nImg.data[idx + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      nImg.data[idx + 3] = 255;
    }
  }
  nctx.putImageData(nImg, 0, 0);

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const normalMap = new THREE.CanvasTexture(nCanvas);
  normalMap.anisotropy = 4;

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.anisotropy = 4;

  return { map, normalMap, roughnessMap };
}

/**
 * True 3D Branched Woody-Twig + 5-Spray Curved Volumetric Needle Cluster Geometry
 * with baked vertex-color Ambient Occlusion (deep shadowed inner stem -> luminous tips!).
 * Looks full, feathery, and 3D cylindrical from ANY 360° camera angle.
 */
export function createVolumetricPineBoughGeometry(
  width = 0.52,
  length = 0.62,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  let vOffset = 0;

  // 1. Central 3D tapered woody branch + 2 angled lateral forks (UV pinned inside solid bark patch!)
  const addTwigTube = (pts: THREE.Vector3[], baseR: number, tipR: number) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.TubeGeometry(curve, 5, baseR, 5, false);
    const posAttr = tube.attributes.position as THREE.BufferAttribute;
    const normAttr = tube.attributes.normal as THREE.BufferAttribute;
    const uvAttr = tube.attributes.uv as THREE.BufferAttribute;
    const idxAttr = tube.index!;

    // Taper radius smoothly from baseR -> tipR along curve u
    const tmp = new THREE.Vector3();
    for (let i = 0; i < posAttr.count; i += 1) {
      const u = uvAttr.getX(i);
      const center = curve.getPointAt(THREE.MathUtils.clamp(u, 0, 1));
      const scale = THREE.MathUtils.lerp(1.0, tipR / Math.max(0.001, baseR), u);
      tmp.fromBufferAttribute(posAttr, i).sub(center).multiplyScalar(scale).add(center);
      positions.push(tmp.x, tmp.y, tmp.z);
      normals.push(normAttr.getX(i), normAttr.getY(i), normAttr.getZ(i));
      // Pin to guaranteed opaque bark swatch at (0.5, 0.04)
      uvs.push(0.5, 0.04);
      // Deep inner bark AO
      const ao = THREE.MathUtils.lerp(0.52, 0.88, u);
      colors.push(ao * 0.95, ao * 0.78, ao * 0.65);
    }
    for (let i = 0; i < idxAttr.count; i += 1) {
      indices.push(vOffset + idxAttr.getX(i));
    }
    vOffset += posAttr.count;
    tube.dispose();
  };

  addTwigTube(
    [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0.015 * length, 0.42 * length),
      new THREE.Vector3(0, -0.055 * length, 0.82 * length),
    ],
    Math.max(0.008, width * 0.026),
    Math.max(0.003, width * 0.009),
  );
  for (const side of [-1, 1]) {
    addTwigTube(
      [
        new THREE.Vector3(0, 0.01 * length, 0.28 * length),
        new THREE.Vector3(side * 0.14 * width, -0.012 * length, 0.56 * length),
      ],
      Math.max(0.005, width * 0.015),
      Math.max(0.0025, width * 0.006),
    );
  }

  // 2. Five curved, cupped, multi-angled needle spray fins with baked Ambient Occlusion
  const addCurvedFin = (
    rollZ: number,
    pitchX: number,
    yawY: number,
    wScale: number,
    lScale: number,
    yShift: number,
    tipCurl: number,
  ) => {
    const segX = 2;
    const segZ = 3;
    const w = width * wScale;
    const len = length * lScale;
    const rot = new THREE.Euler(pitchX, yawY, rollZ, 'YXZ');
    const q = new THREE.Quaternion().setFromEuler(rot);
    const v = new THREE.Vector3();
    const n = new THREE.Vector3();

    for (let iz = 0; iz <= segZ; iz += 1) {
      const tz = iz / segZ; // 0 stem -> 1 tip
      for (let ix = 0; ix <= segX; ix += 1) {
        const tx = ix / segX; // 0 left -> 1 right
        const sx = (tx - 0.5) * w;
        const sz = tz * len;
        // Graceful arch upward -> gentle mid droop -> authentic Nordmann-fir upward tip curl!
        const archY =
          Math.sin(tz * Math.PI) * 0.048 * len -
          Math.pow(tz, 2.0) * 0.13 * len +
          Math.pow(tz, 4.0) * tipCurl * len;
        const cupY = -Math.abs(tx - 0.5) * 0.08 * w;

        v.set(sx, archY + cupY + yShift, sz).applyQuaternion(q);
        positions.push(v.x, v.y, v.z);

        // Rounded upward-and-outward normal for lush volumetric light wrap
        n.set((tx - 0.5) * 0.62, 0.82, tz * 0.44).normalize().applyQuaternion(q);
        normals.push(n.x, n.y, n.z);

        uvs.push(tx, tz);

        // Baked vertex Ambient Occlusion: darker deep interior stem (0.48) -> bright outer tips (1.0)
        const edgeBoost = Math.abs(tx - 0.5) * 0.18;
        const ao = THREE.MathUtils.clamp(0.48 + tz * 0.46 + edgeBoost, 0.46, 1.0);
        // Subtle cool-shadow interior to warm sunlit tip shift
        colors.push(ao * 0.96, ao * 1.0, ao * 0.95);
      }
    }

    const row = segX + 1;
    for (let iz = 0; iz < segZ; iz += 1) {
      for (let ix = 0; ix < segX; ix += 1) {
        const a = vOffset + iz * row + ix;
        const b = a + 1;
        const c = a + row;
        const d = c + 1;
        indices.push(a, c, b);
        indices.push(b, c, d);
      }
    }
    vOffset += (segX + 1) * (segZ + 1);
  };

  // Top overarching canopy spray with subtle upward Nordmann-fir tip curl
  addCurvedFin(0, 0.04, 0, 1.04, 1.02, 0.008, 0.065);
  // Two diagonal upper-side whorl sprays
  addCurvedFin(0.68, -0.05, 0.15, 0.88, 0.94, 0.012, 0.045);
  addCurvedFin(-0.68, -0.05, -0.15, 0.88, 0.94, 0.012, 0.045);
  // Two cross-flared lower under-sprays (eliminates flat profile from any angle!)
  addCurvedFin(1.18, -0.10, 0.08, 0.72, 0.82, -0.006, 0.03);
  addCurvedFin(-1.18, -0.10, -0.08, 0.72, 0.82, -0.006, 0.03);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  return geo;
}

/**
 * Shared shoot-layout definitions for the A2 Nordmann fir spray so the
 * deep-emerald green needles texture and the upper-ridge powdery snow texture
 * align 1-to-1 with zero white/grey wash over the rich evergreen foliage.
 */
interface A2ShootDef {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  maxNeedleLen: number;
  needleCount: number;
  seed: number;
}

function getA2ShootDefs(size: number): A2ShootDef[] {
  const s = size / 512;
  const cx = size * 0.5;
  const baseY = size * 0.96;
  const tipY = size * 0.05;
  return [
    // 4 graceful paired herringbone lateral shoots (fuller lower -> delicate tip)
    { x0: cx, y0: baseY * 0.88, x1: cx - 152 * s, y1: baseY * 0.56, maxNeedleLen: 52, needleCount: 44, seed: 13 },
    { x0: cx, y0: baseY * 0.86, x1: cx + 154 * s, y1: baseY * 0.53, maxNeedleLen: 52, needleCount: 44, seed: 29 },
    { x0: cx, y0: baseY * 0.7, x1: cx - 166 * s, y1: baseY * 0.36, maxNeedleLen: 49, needleCount: 42, seed: 41 },
    { x0: cx, y0: baseY * 0.68, x1: cx + 162 * s, y1: baseY * 0.33, maxNeedleLen: 49, needleCount: 42, seed: 53 },
    { x0: cx, y0: baseY * 0.5, x1: cx - 122 * s, y1: baseY * 0.19, maxNeedleLen: 42, needleCount: 34, seed: 67 },
    { x0: cx, y0: baseY * 0.48, x1: cx + 118 * s, y1: baseY * 0.18, maxNeedleLen: 42, needleCount: 34, seed: 79 },
    { x0: cx, y0: baseY * 0.3, x1: cx - 72 * s, y1: baseY * 0.09, maxNeedleLen: 32, needleCount: 24, seed: 97 },
    { x0: cx, y0: baseY * 0.29, x1: cx + 70 * s, y1: baseY * 0.08, maxNeedleLen: 32, needleCount: 24, seed: 107 },
    // Main central Nordmann fir leader shoot
    { x0: cx, y0: baseY, x1: cx, y1: tipY, maxNeedleLen: 60, needleCount: 68, seed: 127 },
  ];
}

function buildSobelNormalMap(heightCanvas: HTMLCanvasElement, nSize = 256, strength = 2.6): THREE.CanvasTexture {
  const nCanvas = document.createElement('canvas');
  nCanvas.width = nSize;
  nCanvas.height = nSize;
  const nctx = nCanvas.getContext('2d')!;
  const hSmall = document.createElement('canvas');
  hSmall.width = nSize;
  hSmall.height = nSize;
  hSmall.getContext('2d')!.drawImage(heightCanvas, 0, 0, nSize, nSize);
  const src = hSmall.getContext('2d')!.getImageData(0, 0, nSize, nSize).data;
  const nImg = nctx.createImageData(nSize, nSize);
  const lum = (x: number, y: number) => {
    const cx2 = Math.max(0, Math.min(nSize - 1, x));
    const cy2 = Math.max(0, Math.min(nSize - 1, y));
    return src[(cy2 * nSize + cx2) * 4] / 255;
  };
  for (let y = 0; y < nSize; y += 1) {
    for (let x = 0; x < nSize; x += 1) {
      const dx = (lum(x + 1, y) - lum(x - 1, y)) * strength;
      const dy = (lum(x, y + 1) - lum(x, y - 1)) * strength;
      const inv = 1 / Math.hypot(-dx, -dy, 1);
      const idx = (y * nSize + x) * 4;
      nImg.data[idx] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      nImg.data[idx + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
      nImg.data[idx + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      nImg.data[idx + 3] = 255;
    }
  }
  nctx.putImageData(nImg, 0, 0);
  const tex = new THREE.CanvasTexture(nCanvas);
  tex.anisotropy = 4;
  return tex;
}

/**
 * Dedicated A2 PURE DEEP-EMERALD Nordmann Fir Bough Texture (ZERO white/grey frost wash!).
 * Sumptuous velvety dark spruce shadows, warm reddish-brown bark twigs, and crisp waxy olive-emerald needle tips.
 */
export function createA2NordmannGreenMaps(highRes = true): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = highRes ? 768 : 512;
  const s = size / 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const hCanvas = document.createElement('canvas');
  hCanvas.width = size;
  hCanvas.height = size;
  const hctx = hCanvas.getContext('2d')!;
  hctx.fillStyle = '#000000';
  hctx.fillRect(0, 0, size, size);

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rctx = rCanvas.getContext('2d')!;
  rctx.fillStyle = 'rgb(205,205,205)';
  rctx.fillRect(0, 0, size, size);

  const shoots = getA2ShootDefs(size);
  ctx.lineCap = 'round';
  hctx.lineCap = 'round';
  rctx.lineCap = 'round';

  for (const sh of shoots) {
    const dx = sh.x1 - sh.x0;
    const dy = sh.y1 - sh.y0;
    const baseAngle = Math.atan2(dy, dx);

    // 1. Deep shadow under-layer needles for velvety spruce density
    for (let i = 0; i < sh.needleCount; i += 1) {
      const t = i / Math.max(1, sh.needleCount - 1);
      const px = sh.x0 + dx * t;
      const py = sh.y0 + dy * t;
      const taper = Math.sin(Math.pow(t, 0.72) * Math.PI * 0.9 + 0.14);
      const r1 = seededRand(sh.seed + i * 3.1);
      const r2 = seededRand(sh.seed + i * 7.3);
      const r3 = seededRand(sh.seed + i * 11.7);

      for (const side of [-1, 1]) {
        const sRand = side > 0 ? r1 : r2;
        const spread = side * (0.44 + sRand * 0.58) * (1 - t * 0.34);
        const ang = baseAngle + spread + (r3 - 0.5) * 0.16;
        const nLen = sh.maxNeedleLen * s * taper * (0.72 + sRand * 0.46);
        const nx = px + Math.cos(ang) * nLen;
        const ny = py + Math.sin(ang) * nLen;
        const cAng = ang - side * 0.14;
        const cxp = px + Math.cos(cAng) * (nLen * 0.52);
        const cyp = py + Math.sin(cAng) * (nLen * 0.52);

        const shade = Math.floor(r3 * 9);
        ctx.strokeStyle = `rgb(${8 + shade}, ${28 + shade}, ${15 + Math.floor(shade * 0.55)})`;
        ctx.lineWidth = (3.4 + (1 - t) * 1.4) * s;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.quadraticCurveTo(cxp, cyp, nx, ny);
        ctx.stroke();

        hctx.strokeStyle = 'rgb(88,88,88)';
        hctx.lineWidth = 3.2 * s;
        hctx.beginPath();
        hctx.moveTo(px, py);
        hctx.quadraticCurveTo(cxp, cyp, nx, ny);
        hctx.stroke();

        rctx.strokeStyle = 'rgb(162,162,162)';
        rctx.lineWidth = 3.0 * s;
        rctx.beginPath();
        rctx.moveTo(px, py);
        rctx.quadraticCurveTo(cxp, cyp, nx, ny);
        rctx.stroke();
      }
    }

    // 2. Warm reddish-brown woody fir twig spine
    ctx.strokeStyle = '#3b2415';
    ctx.lineWidth = Math.max(2.2, sh.maxNeedleLen * 0.095 * s);
    ctx.beginPath();
    ctx.moveTo(sh.x0, sh.y0);
    ctx.lineTo(sh.x1, sh.y1);
    ctx.stroke();

    ctx.strokeStyle = '#5a3822';
    ctx.lineWidth = Math.max(1.1, sh.maxNeedleLen * 0.042 * s);
    ctx.beginPath();
    ctx.moveTo(sh.x0, sh.y0);
    ctx.lineTo(sh.x1, sh.y1);
    ctx.stroke();

    rctx.strokeStyle = 'rgb(225,225,225)';
    rctx.lineWidth = Math.max(2.4, sh.maxNeedleLen * 0.095 * s);
    rctx.beginPath();
    rctx.moveTo(sh.x0, sh.y0);
    rctx.lineTo(sh.x1, sh.y1);
    rctx.stroke();

    // 3. Rich velvety mid-emerald & waxy olive-emerald outer needles (zero white/grey paint!)
    const topCount = Math.round(sh.needleCount * 1.72);
    for (let i = 0; i < topCount; i += 1) {
      const t = i / Math.max(1, topCount - 1);
      const px = sh.x0 + dx * t;
      const py = sh.y0 + dy * t;
      const taper = Math.sin(Math.pow(t, 0.72) * Math.PI * 0.94 + 0.1);
      const r1 = seededRand(sh.seed + 500 + i * 4.3);
      const r2 = seededRand(sh.seed + 900 + i * 6.7);
      const r3 = seededRand(sh.seed + 1300 + i * 9.1);
      const r4 = seededRand(sh.seed + 1700 + i * 2.9);

      for (const side of [-1, 1]) {
        const sRand = side > 0 ? r1 : r2;
        const spread = side * (0.28 + sRand * 0.72) * (1 - t * 0.34);
        const ang = baseAngle + spread + (r3 - 0.5) * 0.18;
        const nLen = sh.maxNeedleLen * s * taper * (0.64 + sRand * 0.5);
        const nx = px + Math.cos(ang) * nLen;
        const ny = py + Math.sin(ang) * nLen;
        const cAng = ang - side * (0.14 + r4 * 0.12);
        const cxp = px + Math.cos(cAng) * (nLen * 0.54);
        const cyp = py + Math.sin(cAng) * (nLen * 0.54);

        const mixT = Math.min(1, t * 0.55 + r3 * 0.5);
        const rCol = Math.round(THREE.MathUtils.lerp(20, 48, mixT));
        const gCol = Math.round(THREE.MathUtils.lerp(62, 108, mixT));
        const bCol = Math.round(THREE.MathUtils.lerp(31, 55, mixT));
        ctx.strokeStyle = `rgb(${rCol}, ${gCol}, ${bCol})`;
        ctx.lineWidth = (2.1 + (1 - t) * 1.0) * s;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.quadraticCurveTo(cxp, cyp, nx, ny);
        ctx.stroke();

        // Warm sunlit waxy olive-emerald needle tips on upper outer strokes
        if (r4 > 0.62 && t > 0.15) {
          ctx.strokeStyle = 'rgba(72, 130, 68, 0.72)';
          ctx.lineWidth = Math.max(0.9, 1.05 * s);
          ctx.beginPath();
          ctx.moveTo(px + (nx - px) * 0.38, py + (ny - py) * 0.38);
          ctx.quadraticCurveTo(cxp, cyp, nx, ny);
          ctx.stroke();
        }

        const hv = Math.round(145 + r3 * 105);
        hctx.strokeStyle = `rgb(${hv},${hv},${hv})`;
        hctx.lineWidth = 2.1 * s;
        hctx.beginPath();
        hctx.moveTo(px, py);
        hctx.quadraticCurveTo(cxp, cyp, nx, ny);
        hctx.stroke();

        const rv = Math.round(118 + r4 * 32); // ~0.48..0.58 waxy needle sheen
        rctx.strokeStyle = `rgb(${rv},${rv},${rv})`;
        rctx.lineWidth = 2.0 * s;
        rctx.beginPath();
        rctx.moveTo(px, py);
        rctx.quadraticCurveTo(cxp, cyp, nx, ny);
        rctx.stroke();
      }
    }
  }

  // Solid opaque bark swatch right at UV (0.5, 0.04) so 3D woody branch tubes always pass alphaTest
  const cx = size * 0.5;
  ctx.fillStyle = '#4a2e1b';
  ctx.fillRect(cx - 22 * s, size - 44 * s, 44 * s, 44 * s);
  rctx.fillStyle = 'rgb(226,226,226)';
  rctx.fillRect(cx - 22 * s, size - 44 * s, 44 * s, 44 * s);

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const normalMap = buildSobelNormalMap(hCanvas, 256, 2.7);
  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.anisotropy = 4;

  return { map, normalMap, roughnessMap };
}

/**
 * Dedicated A2 UPPER-RIDGE POWDERY SNOW-ON-NEEDLES Texture (512x512).
 * Follows the exact same central + lateral Nordmann fir shoots as the green spray,
 * creating soft fluffy snow drifts with feathered snow-frosted needle fringes at all edges.
 */
export function createA2NordmannSnowFrostMaps(): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
} {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const hCanvas = document.createElement('canvas');
  hCanvas.width = size;
  hCanvas.height = size;
  const hctx = hCanvas.getContext('2d')!;
  hctx.fillStyle = '#000000';
  hctx.fillRect(0, 0, size, size);

  const shoots = getA2ShootDefs(size);
  ctx.lineCap = 'round';
  hctx.lineCap = 'round';

  for (const sh of shoots) {
    const dx = sh.x1 - sh.x0;
    const dy = sh.y1 - sh.y0;
    const baseAngle = Math.atan2(dy, dx);

    // 1. Soft feathery snow-dusted pine needle strokes extending along the upper ridges (t = 0.22..0.96)
    const count = Math.round(sh.needleCount * 0.95);
    for (let i = 0; i < count; i += 1) {
      const t = 0.2 + (i / Math.max(1, count - 1)) * 0.78;
      const px = sh.x0 + dx * t;
      const py = sh.y0 + dy * t;
      const taper = Math.sin(Math.pow(t, 0.72) * Math.PI * 0.92 + 0.12);
      const r1 = seededRand(sh.seed + 2100 + i * 3.7);
      const r2 = seededRand(sh.seed + 2500 + i * 5.9);
      const r3 = seededRand(sh.seed + 2900 + i * 8.3);

      for (const side of [-1, 1]) {
        const sRand = side > 0 ? r1 : r2;
        if (sRand < 0.18 && t < 0.45) continue;
        const spread = side * (0.26 + sRand * 0.62) * (1 - t * 0.34);
        const ang = baseAngle + spread + (r3 - 0.5) * 0.14;
        // Slightly shorter than the green needles underneath so lush emerald peeks cleanly around edges
        const nLen = sh.maxNeedleLen * taper * (0.48 + sRand * 0.34);
        const nx = px + Math.cos(ang) * nLen;
        const ny = py + Math.sin(ang) * nLen;

        const bright = t * 0.45 + r3 * 0.55;
        const cr = Math.round(THREE.MathUtils.lerp(212, 242, bright));
        const cg = Math.round(THREE.MathUtils.lerp(228, 248, bright));
        const cb = Math.round(THREE.MathUtils.lerp(246, 255, bright));
        ctx.strokeStyle = `rgba(${cr}, ${cg}, ${cb}, 0.94)`;
        ctx.lineWidth = 3.2 + (1 - t) * 1.4;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(nx, ny);
        ctx.stroke();

        const hv = Math.round(160 + bright * 88);
        hctx.strokeStyle = `rgb(${hv},${hv},${hv})`;
        hctx.lineWidth = 3.4;
        hctx.beginPath();
        hctx.moveTo(px, py);
        hctx.lineTo(nx, ny);
        hctx.stroke();
      }
    }

    // 2. Fluffy granular powdery snow core resting gently along the shoot's upper spine
    const puffs = Math.max(7, Math.round(sh.needleCount * 0.22));
    for (let i = 0; i < puffs; i += 1) {
      const t = 0.24 + (i / Math.max(1, puffs - 1)) * 0.72;
      const sx = sh.x0 + dx * t + (seededRand(sh.seed + 3100 + i) - 0.5) * 10;
      const sy = sh.y0 + dy * t + (seededRand(sh.seed + 3300 + i) - 0.5) * 8;
      const r = (10 + Math.sin(t * Math.PI) * 11) * (0.76 + seededRand(sh.seed + 3500 + i) * 0.44);

      const grad = ctx.createRadialGradient(sx - r * 0.15, sy - r * 0.15, 1, sx, sy, r);
      grad.addColorStop(0, 'rgba(246, 251, 255, 0.98)');
      grad.addColorStop(0.65, 'rgba(222, 236, 250, 0.88)');
      grad.addColorStop(1, 'rgba(210, 228, 246, 0.0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();

      hctx.fillStyle = 'rgb(245,245,245)';
      hctx.beginPath();
      hctx.arc(sx, sy, r * 0.72, 0, Math.PI * 2);
      hctx.fill();
    }
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const normalMap = buildSobelNormalMap(hCanvas, 256, 1.8);
  return { map, normalMap };
}

/**
 * True 3D Volumetric Bottlebrush Nordmann Fir Bough Geometry (matching Reference A2):
 * 3D tapered dark woody stem + 2 lateral forks + 6 intersecting curved 3D needle spray fins
 * (including a steep vertical cross-fin for true side-profile thickness from every 360° angle!).
 */
function createA2BottlebrushBoughGeometry(
  width = 0.5,
  length = 0.62,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  let vOffset = 0;

  const addTwigTube = (pts: THREE.Vector3[], baseR: number, tipR: number) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.TubeGeometry(curve, 5, baseR, 5, false);
    const posAttr = tube.attributes.position as THREE.BufferAttribute;
    const normAttr = tube.attributes.normal as THREE.BufferAttribute;
    const uvAttr = tube.attributes.uv as THREE.BufferAttribute;
    const idxAttr = tube.index!;
    const tmp = new THREE.Vector3();
    for (let i = 0; i < posAttr.count; i += 1) {
      const u = uvAttr.getX(i);
      const center = curve.getPointAt(THREE.MathUtils.clamp(u, 0, 1));
      const scale = THREE.MathUtils.lerp(1.0, tipR / Math.max(0.001, baseR), u);
      tmp.fromBufferAttribute(posAttr, i).sub(center).multiplyScalar(scale).add(center);
      positions.push(tmp.x, tmp.y, tmp.z);
      normals.push(normAttr.getX(i), normAttr.getY(i), normAttr.getZ(i));
      uvs.push(0.5, 0.04); // pinned to solid bark swatch
      const ao = THREE.MathUtils.lerp(0.5, 0.85, u);
      colors.push(ao * 0.94, ao * 0.78, ao * 0.65);
    }
    for (let i = 0; i < idxAttr.count; i += 1) {
      indices.push(vOffset + idxAttr.getX(i));
    }
    vOffset += posAttr.count;
    tube.dispose();
  };

  addTwigTube(
    [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0.015 * length, 0.44 * length),
      new THREE.Vector3(0, -0.05 * length, 0.84 * length),
    ],
    Math.max(0.008, width * 0.026),
    Math.max(0.003, width * 0.009),
  );
  for (const side of [-1, 1]) {
    addTwigTube(
      [
        new THREE.Vector3(0, 0.008 * length, 0.28 * length),
        new THREE.Vector3(side * 0.14 * width, -0.012 * length, 0.56 * length),
      ],
      Math.max(0.005, width * 0.015),
      Math.max(0.0025, width * 0.006),
    );
  }

  const addCurvedFin = (
    rollZ: number,
    pitchX: number,
    yawY: number,
    wScale: number,
    lScale: number,
    yShift: number,
    tipCurl: number,
  ) => {
    const segX = 2;
    const segZ = 3;
    const w = width * wScale;
    const len = length * lScale;
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitchX, yawY, rollZ, 'YXZ'));
    const v = new THREE.Vector3();
    const n = new THREE.Vector3();

    for (let iz = 0; iz <= segZ; iz += 1) {
      const tz = iz / segZ;
      for (let ix = 0; ix <= segX; ix += 1) {
        const tx = ix / segX;
        const sx = (tx - 0.5) * w;
        const sz = tz * len;
        const archY =
          Math.sin(tz * Math.PI) * 0.045 * len -
          Math.pow(tz, 2.0) * 0.125 * len +
          Math.pow(tz, 4.0) * tipCurl * len;
        const cupY = -Math.abs(tx - 0.5) * 0.08 * w;

        v.set(sx, archY + cupY + yShift, sz).applyQuaternion(q);
        positions.push(v.x, v.y, v.z);

        n.set((tx - 0.5) * 0.58, 0.84, tz * 0.42).normalize().applyQuaternion(q);
        normals.push(n.x, n.y, n.z);

        uvs.push(tx, tz);

        const edgeBoost = Math.abs(tx - 0.5) * 0.16;
        const ao = THREE.MathUtils.clamp(0.5 + tz * 0.44 + edgeBoost, 0.48, 1.0);
        colors.push(ao * 0.96, ao * 1.0, ao * 0.95);
      }
    }

    const row = segX + 1;
    for (let iz = 0; iz < segZ; iz += 1) {
      for (let ix = 0; ix < segX; ix += 1) {
        const a = vOffset + iz * row + ix;
        const b = a + 1;
        const c = a + row;
        const d = c + 1;
        indices.push(a, c, b);
        indices.push(b, c, d);
      }
    }
    vOffset += (segX + 1) * (segZ + 1);
  };

  // 1. Primary arched canopy spray with authentic upward Nordmann-fir tip curl
  addCurvedFin(0, 0.03, 0, 1.06, 1.02, 0.006, 0.068);
  // 2. Two angled upper-side bottlebrush sprays
  addCurvedFin(0.72, -0.04, 0.12, 0.88, 0.94, 0.008, 0.048);
  addCurvedFin(-0.72, -0.04, -0.12, 0.88, 0.94, 0.008, 0.048);
  // 3. Steep cross-axis vertical ridge fin lowered slightly so it never slices through the top snow crest!
  addCurvedFin(1.48, 0.01, 0.0, 0.5, 0.88, -0.022, 0.044);
  // 4. Lower fullness fans for plush dark-emerald underside volume
  addCurvedFin(1.18, -0.1, 0.06, 0.72, 0.84, -0.012, 0.032);
  addCurvedFin(-1.18, -0.1, -0.06, 0.72, 0.84, -0.012, 0.032);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  return geo;
}

/**
 * Curved cupped powdery snow-mantle shell lofted cleanly above the upper crown
 * of each hero Nordmann fir branch (zero Z-fighting, lush green peeks around edges).
 */
export function createA2SnowRidgeGeometry(
  width = 0.5,
  length = 0.62,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  let vOffset = 0;

  const cInner = new THREE.Color('#bfd6ec');
  const cOuter = new THREE.Color('#f7fbff');
  const tmpCol = new THREE.Color();

  const addSnowFin = (rollZ: number, pitchX: number, wScale: number, lScale: number, yLift: number) => {
    const segX = 2;
    const segZ = 3;
    const w = width * wScale;
    const len = length * lScale;
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitchX, 0, rollZ, 'YXZ'));
    const v = new THREE.Vector3();
    const n = new THREE.Vector3();

    for (let iz = 0; iz <= segZ; iz += 1) {
      const tz = iz / segZ;
      for (let ix = 0; ix <= segX; ix += 1) {
        const tx = ix / segX;
        const sx = (tx - 0.5) * w;
        const sz = tz * len;
        const archY =
          Math.sin(tz * Math.PI) * 0.045 * len -
          Math.pow(tz, 2.0) * 0.125 * len +
          Math.pow(tz, 4.0) * 0.068 * len;
        const cupY = -Math.abs(tx - 0.5) * 0.07 * w;
        v.set(sx, archY + cupY + yLift, sz).applyQuaternion(q);
        positions.push(v.x, v.y, v.z);

        n.set((tx - 0.5) * 0.42, 0.9, tz * 0.25).normalize().applyQuaternion(q);
        normals.push(n.x, n.y, n.z);

        uvs.push(tx, tz);

        tmpCol.copy(cInner).lerp(cOuter, THREE.MathUtils.clamp(0.35 + tz * 0.65, 0, 1));
        colors.push(tmpCol.r, tmpCol.g, tmpCol.b);
      }
    }

    const row = segX + 1;
    for (let iz = 0; iz < segZ; iz += 1) {
      for (let ix = 0; ix < segX; ix += 1) {
        const a = vOffset + iz * row + ix;
        const b = a + 1;
        const c = a + row;
        const d = c + 1;
        indices.push(a, c, b);
        indices.push(b, c, d);
      }
    }
    vOffset += (segX + 1) * (segZ + 1);
  };

  const lift = width * 0.072;
  // Primary upper snow crest lofted crisply atop the green canopy spray
  addSnowFin(0, 0.03, 0.88, 0.99, lift);
  // Two gentle upper-lateral draped snow wings hugging the curved crown
  addSnowFin(0.32, 0.01, 0.7, 0.9, lift * 0.88);
  addSnowFin(-0.32, 0.01, 0.7, 0.9, lift * 0.88);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  return geo;
}

/**
 * True 3D Sculpted Faceted 5-Pointed Golden Star Topper (matching Reference A2):
 * Front and back diamond apexes triangulated cleanly to 5 outer tips & 5 inner valleys.
 */
function createFacetedFivePointStarMesh(radius: number): {
  group: THREE.Group;
  starMat: THREE.MeshStandardMaterial;
  haloMat: THREE.SpriteMaterial;
  hitMesh: THREE.Mesh;
} {
  const group = new THREE.Group();
  const points = 5;
  const ringCount = points * 2;
  const depth = radius * 0.36;
  const ringVerts: THREE.Vector3[] = [];
  for (let i = 0; i < ringCount; i += 1) {
    const a = (i / ringCount) * Math.PI * 2 + Math.PI / 2;
    const r = i % 2 === 0 ? radius : radius * 0.42;
    ringVerts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0));
  }

  const pos: number[] = [];
  const fApex = new THREE.Vector3(0, 0, depth);
  const bApex = new THREE.Vector3(0, 0, -depth);

  // Separate non-indexed triangles per facet so computeVertexNormals yields crisp sculptural bevels!
  for (let i = 0; i < ringCount; i += 1) {
    const v0 = ringVerts[i];
    const v1 = ringVerts[(i + 1) % ringCount];
    // Front face CCW (+Z normal)
    pos.push(fApex.x, fApex.y, fApex.z, v0.x, v0.y, v0.z, v1.x, v1.y, v1.z);
    // Back face CCW from back (-Z normal)
    pos.push(bApex.x, bApex.y, bApex.z, v1.x, v1.y, v1.z, v0.x, v0.y, v0.z);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();

  const starMat = new THREE.MeshStandardMaterial({
    color: '#ffe599',
    emissive: '#ffbc48',
    emissiveIntensity: 1.6,
    roughness: 0.2,
    metalness: 0.82,
    flatShading: true,
  });
  group.add(new THREE.Mesh(geo, starMat));

  const haloCanvas = document.createElement('canvas');
  haloCanvas.width = 128;
  haloCanvas.height = 128;
  const hctx = haloCanvas.getContext('2d')!;
  const grad = hctx.createRadialGradient(64, 64, 3, 64, 64, 62);
  grad.addColorStop(0.0, 'rgba(255, 245, 208, 0.92)');
  grad.addColorStop(0.24, 'rgba(255, 204, 112, 0.56)');
  grad.addColorStop(0.56, 'rgba(255, 158, 56, 0.16)');
  grad.addColorStop(1.0, 'rgba(255, 145, 45, 0)');
  hctx.fillStyle = grad;
  hctx.fillRect(0, 0, 128, 128);
  const haloTex = new THREE.CanvasTexture(haloCanvas);
  haloTex.colorSpace = THREE.SRGBColorSpace;
  const haloMat = new THREE.SpriteMaterial({
    map: haloTex,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 0.66,
  });
  const halo = new THREE.Sprite(haloMat);
  halo.scale.setScalar(radius * 4.2);
  group.add(halo);

  const hitMesh = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 1.9, 12, 10),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitMesh.layers.enable(1);
  hitMesh.userData = { pickType: 'star' };
  group.add(hitMesh);

  return { group, starMat, haloMat, hitMesh };
}

/**
 * Heirloom merged ornament geometry: blown glass sphere + fluted brass crown cap + eyelet ring.
 */
function createHeirloomBaubleGeometry(radius: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const ball = new THREE.SphereGeometry(radius, 12, 10);
  parts.push(ball.index ? ball.toNonIndexed() : ball);
  ball.dispose();

  const cap = new THREE.CylinderGeometry(radius * 0.28, radius * 0.36, radius * 0.32, 10);
  cap.translate(0, radius * 0.98, 0);
  parts.push(cap.index ? cap.toNonIndexed() : cap);
  cap.dispose();

  const ring = new THREE.TorusGeometry(radius * 0.2, radius * 0.055, 6, 10);
  ring.translate(0, radius * 1.24, 0);
  parts.push(ring.index ? ring.toNonIndexed() : ring);
  ring.dispose();

  let total = 0;
  for (const p of parts) total += p.attributes.position.count;
  const pos = new Float32Array(total * 3);
  const norm = new Float32Array(total * 3);
  let off = 0;
  for (const p of parts) {
    pos.set(p.attributes.position.array as Float32Array, off * 3);
    norm.set(p.attributes.normal.array as Float32Array, off * 3);
    off += p.attributes.position.count;
    p.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  return merged;
}

/**
 * Slender Sculpted 8-Point Antique-Gold Bethlehem Starburst Finial Topper.
 */
function createBethlehemStarMesh(radius: number): {
  group: THREE.Group;
  starMat: THREE.MeshStandardMaterial;
  haloMat: THREE.SpriteMaterial;
  hitMesh: THREE.Mesh;
} {
  const group = new THREE.Group();

  const shape = new THREE.Shape();
  const points = 8;
  for (let i = 0; i < points * 2; i += 1) {
    const isOuter = i % 2 === 0;
    const isCardinal = i % 4 === 0;
    const r = isOuter ? (isCardinal ? radius * 1.12 : radius * 0.72) : radius * 0.22;
    const a = (i / (points * 2)) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: radius * 0.16,
    bevelEnabled: true,
    bevelThickness: radius * 0.06,
    bevelSize: radius * 0.04,
    bevelSegments: 2,
  });
  geo.center();

  const starMat = new THREE.MeshStandardMaterial({
    color: '#ffe399',
    emissive: '#ffbe52',
    emissiveIntensity: 1.55,
    roughness: 0.22,
    metalness: 0.75,
  });

  const starA = new THREE.Mesh(geo, starMat);
  const starB = new THREE.Mesh(geo, starMat);
  starB.rotation.y = Math.PI / 2;
  group.add(starA, starB);

  const haloCanvas = document.createElement('canvas');
  haloCanvas.width = 128;
  haloCanvas.height = 128;
  const hctx = haloCanvas.getContext('2d')!;
  const grad = hctx.createRadialGradient(64, 64, 3, 64, 64, 62);
  grad.addColorStop(0.0, 'rgba(255, 245, 208, 0.92)');
  grad.addColorStop(0.22, 'rgba(255, 204, 112, 0.56)');
  grad.addColorStop(0.55, 'rgba(255, 158, 56, 0.18)');
  grad.addColorStop(1.0, 'rgba(255, 145, 45, 0)');
  hctx.fillStyle = grad;
  hctx.fillRect(0, 0, 128, 128);
  const haloTex = new THREE.CanvasTexture(haloCanvas);
  haloTex.colorSpace = THREE.SRGBColorSpace;
  const haloMat = new THREE.SpriteMaterial({
    map: haloTex,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 0.68,
  });
  const halo = new THREE.Sprite(haloMat);
  halo.scale.setScalar(radius * 4.4);
  group.add(halo);

  const hitMesh = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 1.9, 12, 10),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitMesh.layers.enable(1);
  hitMesh.userData = { pickType: 'star' };
  group.add(hitMesh);

  return { group, starMat, haloMat, hitMesh };
}

export function createChristmasTree(options: ChristmasTreeOptions): ChristmasTreeController {
  const { height, baseRadius, snowAmount, realm, worldScale = 1, mobileOptimized = false } = options;
  const group = new THREE.Group();
  group.name = `ChristmasTree_${realm}`;

  const isIndoor = realm === 'indoor';
  const trunkHeight = height * (isIndoor ? 0.14 : 0.16);
  const canopyBase = isIndoor ? height * 0.175 : height * 0.125;
  const canopyHeight = height - canopyBase;

  // 1. Fluted Tapered Pine Bark Trunk with Root Flare + Quilted Crimson-Gold Skirt Indoors
  const trunkMat = new THREE.MeshStandardMaterial({ color: isIndoor ? '#331d11' : '#3d2517', roughness: 0.94 });
  const trunkPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(baseRadius * 0.21, 0),
    new THREE.Vector2(baseRadius * 0.16, trunkHeight * 0.25),
    new THREE.Vector2(baseRadius * 0.125, trunkHeight * 0.68),
    new THREE.Vector2(baseRadius * 0.085, trunkHeight * 1.35),
    new THREE.Vector2(0, trunkHeight * 1.35),
  ];
  const trunk = new THREE.Mesh(new THREE.LatheGeometry(trunkPts, 14), trunkMat);
  trunk.castShadow = !isIndoor;
  group.add(trunk);

  if (isIndoor) {
    const skirtMat = new THREE.MeshStandardMaterial({ color: '#5c121f', roughness: 0.88, metalness: 0.04 });
    const skirtTrimMat = new THREE.MeshStandardMaterial({ color: '#cfa458', roughness: 0.36, metalness: 0.72 });
    const skirtGeo = new THREE.CylinderGeometry(baseRadius * 0.18, baseRadius * 0.94, 0.06, 36);
    const sPos = skirtGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < sPos.count; i += 1) {
      const px = sPos.getX(i);
      const py = sPos.getY(i);
      const pz = sPos.getZ(i);
      const r = Math.hypot(px, pz);
      if (r > baseRadius * 0.35) {
        const a = Math.atan2(pz, px);
        const pleat = Math.sin(a * 14) * 0.012;
        sPos.setY(i, py + pleat);
      }
    }
    skirtGeo.computeVertexNormals();
    const skirt = new THREE.Mesh(skirtGeo, skirtMat);
    skirt.position.y = 0.048;
    const skirtTrim = new THREE.Mesh(new THREE.TorusGeometry(baseRadius * 0.93, 0.016, 8, 40), skirtTrimMat);
    skirtTrim.rotation.x = Math.PI / 2;
    skirtTrim.position.y = 0.036;
    group.add(skirt, skirtTrim);
  }

  // 2. Deep Midnight-Pine Inner Core Cone
  //    Outdoor A2 tree uses a narrower shadow core (0.38) so layered radiating boughs articulate cleanly!
  const coreMat = new THREE.MeshStandardMaterial({
    color: isIndoor ? '#05130b' : '#061a0e',
    emissive: isIndoor ? '#1b0f04' : '#081207',
    emissiveIntensity: isIndoor ? 0.42 : 0.16,
    roughness: 0.96,
    metalness: 0.0,
  });
  const innerCore = new THREE.Mesh(
    new THREE.ConeGeometry(baseRadius * (isIndoor ? 0.7 : 0.38), canopyHeight * 0.95, 16, 6),
    coreMat,
  );
  innerCore.position.y = canopyBase + canopyHeight * 0.48;
  innerCore.castShadow = !isIndoor;
  innerCore.receiveShadow = !isIndoor;
  group.add(innerCore);

  // 3. Foliage: Indoor keeps botanical alpha-cutout 5-spray boughs untouched;
  //    Outdoor A2 uses pure deep-emerald volumetric bottlebrush sprays + matched upper powdery snow ridges!
  let boughMap: THREE.CanvasTexture | null = null;
  let boughNormal: THREE.CanvasTexture | null = null;
  let boughRoughness: THREE.CanvasTexture | null = null;
  let a2SnowMaps: { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture } | null = null;
  let snowCapGeo: THREE.BufferGeometry | null = null;
  let snowCapMat: THREE.MeshStandardMaterial | null = null;
  let boughGeo: THREE.BufferGeometry;
  let boughMat: THREE.MeshStandardMaterial;

  if (isIndoor) {
    const maps = createBotanicalPineBoughMaps(snowAmount, !mobileOptimized);
    boughMap = maps.map;
    boughNormal = maps.normalMap;
    boughRoughness = maps.roughnessMap;
    boughGeo = createVolumetricPineBoughGeometry(baseRadius * 0.46, baseRadius * 0.59);
    boughMat = new THREE.MeshStandardMaterial({
      map: boughMap,
      normalMap: boughNormal,
      normalScale: new THREE.Vector2(0.82, 0.82),
      roughnessMap: boughRoughness,
      vertexColors: true,
      alphaTest: 0.36,
      side: THREE.DoubleSide,
      roughness: 0.82,
      metalness: 0.02,
      emissive: new THREE.Color('#241506'),
      emissiveIntensity: 0.32,
    });
  } else {
    const a2GreenMaps = createA2NordmannGreenMaps(!mobileOptimized);
    boughMap = a2GreenMaps.map;
    boughNormal = a2GreenMaps.normalMap;
    boughRoughness = a2GreenMaps.roughnessMap;
    boughGeo = createA2BottlebrushBoughGeometry(baseRadius * 0.52, baseRadius * 0.64);
    boughMat = new THREE.MeshStandardMaterial({
      map: boughMap,
      normalMap: boughNormal,
      normalScale: new THREE.Vector2(0.86, 0.86),
      roughnessMap: boughRoughness,
      vertexColors: true,
      alphaTest: 0.4,
      side: THREE.DoubleSide,
      roughness: 0.78,
      metalness: 0.02,
      emissive: new THREE.Color('#111a0b'),
      emissiveIntensity: 0.22,
    });
  }

  // High density organic evergreen tiers
  const ringCount = isIndoor ? (mobileOptimized ? 19 : 26) : mobileOptimized ? 10 : 13;
  const boughSpecs: Array<{
    pos: THREE.Vector3;
    rot: THREE.Euler;
    scl: THREE.Vector3;
    col: THREE.Color;
    hasSnowCap: boolean;
    snowScale: number;
  }> = [];

  const cDeep = new THREE.Color(isIndoor ? '#829984' : '#9cc4a2');
  const cMid = new THREE.Color(isIndoor ? '#adc4ac' : '#c6e8ca');
  const cWarmLit = new THREE.Color(isIndoor ? '#dbcca0' : '#dcf4d8');
  const tmpCol = new THREE.Color();

  for (let rIdx = 0; rIdx < ringCount; rIdx += 1) {
    const t = rIdx / (ringCount - 1);
    const tierY = canopyBase + t * canopyHeight * 0.955;
    const tierRadius = baseRadius * (1 - Math.pow(t, isIndoor ? 0.9 : 0.86) * (isIndoor ? 0.91 : 0.89));
    const branchesInRing = Math.max(
      isIndoor ? 5 : 4,
      Math.round((isIndoor ? (mobileOptimized ? 26 : 36) : mobileOptimized ? 11 : 15) * (1 - t * (isIndoor ? 0.74 : 0.68))),
    );

    for (let b = 0; b < branchesInRing; b += 1) {
      const seed = rIdx * 43 + b * 17 + (isIndoor ? 11 : 71);
      const jitterA = (seededRand(seed) - 0.5) * ((Math.PI * (isIndoor ? 1.4 : 0.95)) / branchesInRing);
      const a = (b / branchesInRing) * Math.PI * 2 + rIdx * (isIndoor ? 0.52 : 0.78) + jitterA;

      if (isIndoor) {
        const whorlRhythm = 0.92 + Math.sin(rIdx * 1.45 + b * 0.9) * 0.08;
        const radialStart = tierRadius * (0.32 + seededRand(seed + 1) * 0.28) * whorlRhythm;
        let yOff = (seededRand(seed + 2) - 0.5) * (canopyHeight / ringCount) * 0.85;
        if (rIdx <= 1) yOff = Math.max(0, yOff);
        const x = Math.cos(a) * radialStart;
        const z = Math.sin(a) * radialStart;
        const droopPitch =
          THREE.MathUtils.lerp(0.04, -0.36, Math.pow(t, 0.85)) + (seededRand(seed + 3) - 0.5) * 0.12;
        const roll = (seededRand(seed + 4) - 0.5) * 0.42;
        const lenScale =
          THREE.MathUtils.lerp(1.24, 0.3, Math.pow(t, 0.85)) *
          whorlRhythm *
          (0.86 + seededRand(seed + 5) * 0.3);
        const widScale =
          THREE.MathUtils.lerp(1.18, 0.36, Math.pow(t, 0.85)) *
          (0.88 + seededRand(seed + 6) * 0.26) *
          (rIdx === 0 ? 0.88 : 1.0);
        const shadeSeed = seededRand(seed + 7);
        tmpCol.copy(cDeep).lerp(cMid, shadeSeed * 0.78 + t * 0.22);
        if (shadeSeed > 0.62) tmpCol.lerp(cWarmLit, 0.26);

        boughSpecs.push({
          pos: new THREE.Vector3(x, tierY + yOff, z),
          rot: new THREE.Euler(droopPitch, Math.atan2(x, z), roll, 'YXZ'),
          scl: new THREE.Vector3(widScale, 1.0, lenScale),
          col: tmpCol.clone(),
          hasSnowCap: false,
          snowScale: 1.0,
        });
      } else {
        // A2: Clearly stepped horizontal-to-gently-sweeping radiating Nordmann fir whorls!
        const reachVar = 0.84 + seededRand(seed + 1) * 0.32;
        const radialStart = tierRadius * (0.24 + seededRand(seed + 2) * 0.14);
        const yOff = (seededRand(seed + 3) - 0.5) * (canopyHeight / ringCount) * 0.38;
        const x = Math.cos(a) * radialStart;
        const z = Math.sin(a) * radialStart;

        let droopPitch: number;
        if (t < 0.24) {
          droopPitch = THREE.MathUtils.lerp(0.12, 0.04, t / 0.24);
        } else if (t < 0.72) {
          droopPitch = THREE.MathUtils.lerp(0.02, -0.14, (t - 0.24) / 0.48);
        } else {
          droopPitch = THREE.MathUtils.lerp(-0.22, -0.6, (t - 0.72) / 0.28);
        }
        droopPitch += (seededRand(seed + 4) - 0.5) * 0.1;
        const roll = (seededRand(seed + 5) - 0.5) * 0.24;

        const lenScale = THREE.MathUtils.lerp(1.24, 0.32, Math.pow(t, 0.86)) * reachVar;
        const widScale =
          THREE.MathUtils.lerp(1.12, 0.38, Math.pow(t, 0.86)) *
          (0.88 + seededRand(seed + 6) * 0.24);
        const shadeSeed = seededRand(seed + 7);
        tmpCol.copy(cDeep).lerp(cMid, shadeSeed * 0.72 + t * 0.28);
        if (shadeSeed > 0.6) tmpCol.lerp(cWarmLit, 0.35);

        // Apply powdery upper-surface snow ONLY to outer-reaching hero boughs (~68%)!
        const snowRoll = seededRand(seed + 9);
        const isHeroOutreach = reachVar > 0.91;
        const hasSnowCap = snowAmount > 0.2 && isHeroOutreach && snowRoll > 0.12;
        const snowScale = t < 0.28 ? 0.92 : 1.0;

        boughSpecs.push({
          pos: new THREE.Vector3(x, tierY + yOff, z),
          rot: new THREE.Euler(droopPitch, Math.atan2(x, z), roll, 'YXZ'),
          scl: new THREE.Vector3(widScale, 1.0, lenScale),
          col: tmpCol.clone(),
          hasSnowCap,
          snowScale,
        });
      }
    }

    // Subtle recessed dark-green interior filler twigs between A2 whorls (no snow!) so no gaps show
    if (!isIndoor && rIdx < ringCount - 1 && !mobileOptimized) {
      const fillCount = Math.max(4, Math.round(branchesInRing * 0.6));
      for (let f = 0; f < fillCount; f += 1) {
        const fSeed = rIdx * 97 + f * 31 + 211;
        const a = ((f + 0.5) / fillCount) * Math.PI * 2 + rIdx * 0.4;
        const rStart = tierRadius * 0.16;
        const x = Math.cos(a) * rStart;
        const z = Math.sin(a) * rStart;
        boughSpecs.push({
          pos: new THREE.Vector3(x, tierY + (canopyHeight / ringCount) * 0.45, z),
          rot: new THREE.Euler(0.06, Math.atan2(x, z), (seededRand(fSeed) - 0.5) * 0.2, 'YXZ'),
          scl: new THREE.Vector3(
            THREE.MathUtils.lerp(0.95, 0.34, t),
            0.9,
            THREE.MathUtils.lerp(0.9, 0.26, t),
          ),
          col: cDeep.clone(),
          hasSnowCap: false,
          snowScale: 1.0,
        });
      }
    }
  }

  // Dense feathery apex crown shoots right below the golden star topper
  const apexCount = isIndoor ? 7 : 6;
  for (let k = 0; k < apexCount; k += 1) {
    const a = (k / apexCount) * Math.PI * 2;
    boughSpecs.push({
      pos: new THREE.Vector3(
        Math.cos(a) * 0.02,
        canopyBase + canopyHeight * 0.94,
        Math.sin(a) * 0.02,
      ),
      rot: new THREE.Euler(-0.94, a, 0, 'YXZ'),
      scl: new THREE.Vector3(0.32, 0.85, 0.38),
      col: cMid.clone(),
      hasSnowCap: !isIndoor && snowAmount > 0.25 && k % 2 === 0,
      snowScale: 0.9,
    });
  }

  const boughMesh = new THREE.InstancedMesh(boughGeo, boughMat, boughSpecs.length);
  const dummy = new THREE.Object3D();
  const snowSpecs: Array<{ pos: THREE.Vector3; rot: THREE.Euler; scl: THREE.Vector3 }> = [];

  boughSpecs.forEach((spec, i) => {
    dummy.position.copy(spec.pos);
    dummy.rotation.copy(spec.rot);
    dummy.scale.copy(spec.scl);
    dummy.updateMatrix();
    boughMesh.setMatrixAt(i, dummy.matrix);
    boughMesh.setColorAt(i, spec.col);

    if (spec.hasSnowCap) {
      snowSpecs.push({
        pos: spec.pos.clone(),
        rot: spec.rot.clone(),
        scl: new THREE.Vector3(spec.scl.x * spec.snowScale, 1.0, spec.scl.z * spec.snowScale),
      });
    }
  });
  boughMesh.instanceMatrix.needsUpdate = true;
  if (boughMesh.instanceColor) boughMesh.instanceColor.needsUpdate = true;
  boughMesh.castShadow = !isIndoor;
  boughMesh.receiveShadow = !isIndoor;
  group.add(boughMesh);

  // Feathery powdery snow-on-needles mantle resting crisply atop A2 outer-reaching hero boughs
  if (!isIndoor && snowSpecs.length > 0) {
    a2SnowMaps = createA2NordmannSnowFrostMaps();
    snowCapGeo = createA2SnowRidgeGeometry(baseRadius * 0.52, baseRadius * 0.64);
    snowCapMat = new THREE.MeshStandardMaterial({
      map: a2SnowMaps.map,
      normalMap: a2SnowMaps.normalMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
      vertexColors: true,
      alphaTest: 0.28,
      side: THREE.DoubleSide,
      roughness: 0.6,
      metalness: 0.03,
      emissive: new THREE.Color('#223448'),
      emissiveIntensity: 0.22,
    });
    const snowCapInst = new THREE.InstancedMesh(snowCapGeo, snowCapMat, snowSpecs.length);
    snowSpecs.forEach((sp, i) => {
      dummy.position.copy(sp.pos);
      dummy.rotation.copy(sp.rot);
      dummy.scale.copy(sp.scl);
      dummy.updateMatrix();
      snowCapInst.setMatrixAt(i, dummy.matrix);
    });
    snowCapInst.instanceMatrix.needsUpdate = true;
    snowCapInst.receiveShadow = true;
    group.add(snowCapInst);
  }

  // 4. Heirloom Glossy Metallic Ornaments (merged sphere + fluted gold crown cap + eyelet!)
  //    A2 outdoor tree uses ONLY 2 classic alternating colors: Ruby Crimson & Satin Champagne Gold!
  const ornamentCount = isIndoor ? (mobileOptimized ? 60 : 88) : 30;
  const baubleGeo = createHeirloomBaubleGeometry(baseRadius * (isIndoor ? 0.056 : 0.068));
  const baubleMat = new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    roughness: isIndoor ? 0.12 : 0.18,
    metalness: 0.82,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const baubleInst = new THREE.InstancedMesh(baubleGeo, baubleMat, ornamentCount);
  const ornamentPalette = isIndoor
    ? [
        new THREE.Color('#dba642'),
        new THREE.Color('#991628'),
        new THREE.Color('#ebc97e'),
        new THREE.Color('#b52c22'),
        new THREE.Color('#1f6158'),
      ]
    : [
        new THREE.Color('#a81624'), // Classic Ruby Crimson (A2)
        new THREE.Color('#e0b558'), // Warm Satin Champagne Gold (A2)
      ];
  for (let i = 0; i < ornamentCount; i += 1) {
    const t = 0.08 + (i / ornamentCount) * 0.82;
    const angle = i * 2.39996 + seededRand(i * 17.3) * (isIndoor ? 0.35 : 0.25);
    const y = canopyBase + t * canopyHeight * 0.94;
    const rad =
      baseRadius *
      (1 - Math.pow(t, isIndoor ? 0.9 : 0.86) * 0.88) *
      (isIndoor ? 0.9 + seededRand(i * 5.1) * 0.16 : 0.94 + seededRand(i * 5.1) * 0.1);
    const sz = THREE.MathUtils.lerp(isIndoor ? 1.22 : 1.08, 0.72, t) * (0.88 + seededRand(i * 9.7) * 0.26);
    dummy.position.set(Math.cos(angle) * rad, y, Math.sin(angle) * rad);
    dummy.rotation.set(0, angle, 0);
    dummy.scale.setScalar(sz);
    dummy.updateMatrix();
    baubleInst.setMatrixAt(i, dummy.matrix);
    baubleInst.setColorAt(i, ornamentPalette[i % ornamentPalette.length]);
  }
  baubleInst.instanceMatrix.needsUpdate = true;
  if (baubleInst.instanceColor) baubleInst.instanceColor.needsUpdate = true;
  group.add(baubleInst);

  // 4b. Sculpted Natural 3D Spiral Pinecones (indoor parlor only — omitted on A2 outdoor tree)
  let pineconeGeo: THREE.BufferGeometry | null = null;
  let pineconeMat: THREE.MeshStandardMaterial | null = null;
  if (isIndoor) {
    const pineconeCount = mobileOptimized ? 18 : 28;
    pineconeGeo = createSculptedPineconeGeometry(baseRadius * 0.048, baseRadius * 0.11);
    pineconeMat = new THREE.MeshStandardMaterial({
      color: '#5b361f',
      roughness: 0.84,
      metalness: 0.04,
    });
    const pineconeInst = new THREE.InstancedMesh(pineconeGeo, pineconeMat, pineconeCount);
    for (let i = 0; i < pineconeCount; i += 1) {
      const t = 0.1 + (i / pineconeCount) * 0.72;
      const angle = i * 2.39996 + 0.68;
      const y = canopyBase + t * canopyHeight * 0.92;
      const rad = baseRadius * (1 - Math.pow(t, 0.9) * 0.88) * 0.9;
      dummy.position.set(Math.cos(angle) * rad, y, Math.sin(angle) * rad);
      dummy.rotation.set(0.35 + seededRand(i * 7) * 0.3, angle, Math.PI * 0.85);
      dummy.scale.setScalar(THREE.MathUtils.lerp(1.15, 0.72, t));
      dummy.updateMatrix();
      pineconeInst.setMatrixAt(i, dummy.matrix);
    }
    pineconeInst.instanceMatrix.needsUpdate = true;
    group.add(pineconeInst);
  }

  // 5. Lush Sculpted Velvet Ribbon Bows (prominent iconic crimson bows on A2 outdoor tree!)
  const bowCount = isIndoor ? 16 : 14;
  const bowGeo = createSatinBowGeometry(baseRadius * (isIndoor ? 0.9 : 1.12));
  const bowMat = new THREE.MeshStandardMaterial({
    color: isIndoor ? '#8f1426' : '#9e1222',
    roughness: isIndoor ? 0.46 : 0.56,
    metalness: isIndoor ? 0.14 : 0.08,
  });
  const bowInst = new THREE.InstancedMesh(bowGeo, bowMat, bowCount);
  for (let i = 0; i < bowCount; i += 1) {
    const t = isIndoor ? 0.14 + (i / bowCount) * 0.72 : 0.1 + (i / bowCount) * 0.74;
    const angle = i * 2.39996 + (isIndoor ? 1.15 : 0.52);
    const y = canopyBase + t * canopyHeight * 0.93;
    const rad =
      baseRadius *
      (1 - Math.pow(t, isIndoor ? 0.9 : 0.86) * 0.88) *
      (isIndoor ? 0.93 : 0.95);
    dummy.position.set(Math.cos(angle) * rad, y, Math.sin(angle) * rad);
    dummy.rotation.set(
      0.08,
      Math.atan2(Math.cos(angle), Math.sin(angle)),
      (seededRand(i * 11) - 0.5) * 0.14,
    );
    dummy.scale.setScalar(THREE.MathUtils.lerp(isIndoor ? 1.05 : 1.08, isIndoor ? 0.64 : 0.74, t));
    dummy.updateMatrix();
    bowInst.setMatrixAt(i, dummy.matrix);
  }
  bowInst.instanceMatrix.needsUpdate = true;
  group.add(bowInst);

  // 5b. Delicate Draped Golden Pearl Bead Garland (indoor parlor only — omitted on A2 outdoor tree)
  let beadGeo: THREE.BufferGeometry | null = null;
  let beadMat: THREE.MeshStandardMaterial | null = null;
  if (isIndoor) {
    const swagLoops = mobileOptimized ? 120 : 180;
    beadGeo = new THREE.SphereGeometry(baseRadius * 0.014, 6, 5);
    beadMat = new THREE.MeshStandardMaterial({
      color: '#e6c274',
      roughness: 0.24,
      metalness: 0.88,
    });
    const beadInst = new THREE.InstancedMesh(beadGeo, beadMat, swagLoops);
    for (let i = 0; i < swagLoops; i += 1) {
      const frac = i / (swagLoops - 1);
      const t = 0.1 + frac * 0.78;
      const angle = frac * Math.PI * 2 * 6.0;
      const sag = Math.abs(Math.sin(angle * 2.5)) * 0.055 * canopyHeight * (1 - t * 0.55);
      const rad = baseRadius * (1 - Math.pow(t, 0.9) * 0.89) * 0.995;
      dummy.position.set(
        Math.cos(angle) * rad,
        canopyBase + t * canopyHeight * 0.94 - sag,
        Math.sin(angle) * rad,
      );
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1.0 + (i % 5 === 0 ? 0.35 : 0));
      dummy.updateMatrix();
      beadInst.setMatrixAt(i, dummy.matrix);
    }
    beadInst.instanceMatrix.needsUpdate = true;
    group.add(beadInst);
  }

  // 5c. Delicate Warm-Bronze Spiral Fairy-Light Wire weaving through A2 branches
  let wireGeo: THREE.BufferGeometry | null = null;
  let wireMat: THREE.MeshStandardMaterial | null = null;
  if (!isIndoor) {
    const wirePts: THREE.Vector3[] = [];
    const wireSteps = 96;
    const turns = 6.5;
    for (let i = 0; i <= wireSteps; i += 1) {
      const frac = i / wireSteps;
      const t = 0.06 + frac * 0.84;
      const angle = frac * Math.PI * 2 * turns;
      const sag = Math.sin(angle * 2.0) * 0.018 * canopyHeight * (1 - t * 0.5);
      const rad = baseRadius * (1 - Math.pow(t, 0.86) * 0.89) * 0.89;
      wirePts.push(
        new THREE.Vector3(
          Math.cos(angle) * rad,
          canopyBase + t * canopyHeight * 0.94 + sag,
          Math.sin(angle) * rad,
        ),
      );
    }
    const wireCurve = new THREE.CatmullRomCurve3(wirePts);
    wireGeo = new THREE.TubeGeometry(wireCurve, 108, Math.max(0.0038, baseRadius * 0.005), 4, false);
    wireMat = new THREE.MeshStandardMaterial({
      color: '#8f6d34',
      roughness: 0.45,
      metalness: 0.72,
    });
    group.add(new THREE.Mesh(wireGeo, wireMat));
  }

  // 6. Warm Golden-Amber Internal Bokeh Glow + Crisp Pinpoint Micro Fairy Lights
  const glowCount = isIndoor ? (mobileOptimized ? 160 : 260) : 65;
  const glowPos = new Float32Array(glowCount * 3);
  const glowPhase = new Float32Array(glowCount);
  const glowSize = new Float32Array(glowCount);
  for (let i = 0; i < glowCount; i += 1) {
    const t = 0.05 + seededRand(i * 13.7 + 3) * 0.88;
    const a = i * 2.39996 + seededRand(i * 4.1) * 0.6;
    const depthR = isIndoor
      ? 0.88 + seededRand(i * 7.9) * 0.24
      : 0.62 + seededRand(i * 7.9) * 0.22; // nestled deeply inside A2 branches!
    const r = baseRadius * (1 - Math.pow(t, isIndoor ? 0.9 : 0.86) * 0.88) * depthR;
    glowPos[i * 3] = Math.cos(a) * r;
    glowPos[i * 3 + 1] = canopyBase + t * canopyHeight * 0.94;
    glowPos[i * 3 + 2] = Math.sin(a) * r;
    glowPhase[i] = seededRand(i * 9.3) * Math.PI * 2;
    glowSize[i] = (isIndoor ? 15.0 : 10.5) + seededRand(i * 15.1) * (isIndoor ? 12.5 : 5.5);
  }
  const glowGeo = new THREE.BufferGeometry();
  glowGeo.setAttribute('position', new THREE.BufferAttribute(glowPos, 3));
  glowGeo.setAttribute('aPhase', new THREE.BufferAttribute(glowPhase, 1));
  glowGeo.setAttribute('aSize', new THREE.BufferAttribute(glowSize, 1));

  const glowUniforms = {
    uTime: { value: 0 },
    uIgnite: { value: 0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    uWorldScale: { value: worldScale },
  };
  const glowMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: glowUniforms,
    vertexShader: /* glsl */ `
      attribute float aPhase;
      attribute float aSize;
      uniform float uTime;
      uniform float uIgnite;
      uniform float uPixelRatio;
      uniform float uWorldScale;
      varying float vPulse;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vPulse = 0.74 + 0.26 * sin(uTime * 1.15 + aPhase) + uIgnite * 0.55;
        gl_PointSize = min(aSize * uPixelRatio * (11.5 * uWorldScale / max(0.08, -mv.z)), 48.0 * uPixelRatio);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vPulse;
      void main() {
        float r = length(gl_PointCoord - 0.5);
        if (r > 0.5) discard;
        float soft = pow(1.0 - r * 2.0, 2.2);
        vec3 amber = vec3(1.05, 0.58, 0.14);
        gl_FragColor = vec4(amber * soft * 0.26 * vPulse, soft * 0.24 * vPulse);
      }
    `,
  });
  group.add(new THREE.Points(glowGeo, glowMat));

  const starLightCount = isIndoor ? (mobileOptimized ? 400 : 620) : mobileOptimized ? 110 : 180;
  const bulbPos = new Float32Array(starLightCount * 3);
  const bulbPhase = new Float32Array(starLightCount);
  const bulbSize = new Float32Array(starLightCount);
  const bulbWarmth = new Float32Array(starLightCount);

  for (let i = 0; i < starLightCount; i += 1) {
    if (isIndoor) {
      const isRibbon = i < starLightCount * 0.55;
      const t = isRibbon
        ? 0.04 + (i / (starLightCount * 0.55)) * 0.92
        : 0.04 + seededRand(i * 19.1 + 7) * 0.91;
      const a = isRibbon
        ? t * Math.PI * 2 * 11.5 + (seededRand(i * 3.7) - 0.5) * 0.45
        : i * 2.39996 + seededRand(i * 6.3) * 0.45;
      const sag = isRibbon ? Math.sin(a * 3.0) * 0.03 * canopyHeight * (1 - t * 0.5) : 0;
      const y = canopyBase + t * canopyHeight * 0.955 + sag + (seededRand(i * 8.1) - 0.5) * 0.05;
      const depthBias = isRibbon ? 1.0 + seededRand(i * 5.7) * 0.14 : 0.92 + seededRand(i * 5.7) * 0.21;
      const r = baseRadius * (1 - Math.pow(t, 0.9) * 0.89) * depthBias;

      bulbPos[i * 3] = Math.cos(a) * r;
      bulbPos[i * 3 + 1] = y;
      bulbPos[i * 3 + 2] = Math.sin(a) * r;
      bulbPhase[i] = seededRand(i * 11.3) * Math.PI * 2;
      const isHeroStar = seededRand(i * 23.7) > 0.74;
      bulbSize[i] = isHeroStar
        ? 14.5 + seededRand(i * 4.9) * 8.5
        : 5.6 + seededRand(i * 4.9) * 4.4;
      bulbWarmth[i] = seededRand(i * 17.9);
    } else {
      // A2: Crisp pinpoint micro-LEDs weaving along a graceful 6.5-turn spiral through mid-to-outer boughs!
      const frac = i / Math.max(1, starLightCount - 1);
      const t = 0.06 + frac * 0.84;
      const a = frac * Math.PI * 2 * 6.5 + (seededRand(i * 3.7) - 0.5) * 0.22;
      const sag = Math.sin(a * 2.0) * 0.018 * canopyHeight * (1 - t * 0.5);
      const y = canopyBase + t * canopyHeight * 0.94 + sag + (seededRand(i * 8.1) - 0.5) * 0.032;
      const depthBias = 0.8 + seededRand(i * 5.7) * 0.18;
      const r = baseRadius * (1 - Math.pow(t, 0.86) * 0.89) * depthBias;

      bulbPos[i * 3] = Math.cos(a) * r;
      bulbPos[i * 3 + 1] = y;
      bulbPos[i * 3 + 2] = Math.sin(a) * r;
      bulbPhase[i] = seededRand(i * 11.3) * Math.PI * 2;
      const isHeroStar = seededRand(i * 23.7) > 0.82;
      bulbSize[i] = isHeroStar
        ? 9.2 + seededRand(i * 4.9) * 2.6
        : 4.8 + seededRand(i * 4.9) * 3.4;
      bulbWarmth[i] = seededRand(i * 17.9);
    }
  }

  const bulbGeo = new THREE.BufferGeometry();
  bulbGeo.setAttribute('position', new THREE.BufferAttribute(bulbPos, 3));
  bulbGeo.setAttribute('aPhase', new THREE.BufferAttribute(bulbPhase, 1));
  bulbGeo.setAttribute('aSize', new THREE.BufferAttribute(bulbSize, 1));
  bulbGeo.setAttribute('aWarmth', new THREE.BufferAttribute(bulbWarmth, 1));

  const bulbUniforms = {
    uTime: { value: 0 },
    uIgnite: { value: 0 },
    uPulse: { value: 0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    uWorldScale: { value: worldScale },
  };
  const bulbMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: bulbUniforms,
    vertexShader: /* glsl */ `
      attribute float aPhase;
      attribute float aSize;
      attribute float aWarmth;
      uniform float uTime;
      uniform float uIgnite;
      uniform float uPulse;
      uniform float uPixelRatio;
      uniform float uWorldScale;
      varying float vTwinkle;
      varying float vWarmth;
      varying float vHero;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float slowTwinkle = 0.66 + 0.34 * sin(uTime * (1.45 + fract(aPhase) * 1.6) + aPhase);
        vTwinkle = slowTwinkle + uIgnite * 0.95 + uPulse * 0.25;
        vWarmth = aWarmth;
        vHero = step(${isIndoor ? '10.5' : '8.8'}, aSize);
        gl_PointSize = min(aSize * (1.0 + uIgnite * 0.28) * uPixelRatio * (10.8 * uWorldScale / max(0.08, -mv.z)), ${isIndoor ? '40.0' : '24.0'} * uPixelRatio);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vTwinkle;
      varying float vWarmth;
      varying float vHero;
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        float r = length(p);
        if (r > 0.5) discard;

        float core = exp(-r * r * 52.0);
        float halo = exp(-r * r * 10.5) * 0.58;

        float starH = exp(-abs(p.y) * 26.0) * exp(-abs(p.x) * 3.8);
        float starV = exp(-abs(p.x) * 26.0) * exp(-abs(p.y) * 3.8);
        vec2 dp = vec2(p.x * 0.707 - p.y * 0.707, p.x * 0.707 + p.y * 0.707);
        float diag = (exp(-abs(dp.y) * 30.0) * exp(-abs(dp.x) * 6.5) + exp(-abs(dp.x) * 30.0) * exp(-abs(dp.y) * 6.5)) * 0.48;
        float flare = (starH + starV + diag) * (0.34 + vHero * 0.78);

        vec3 colGold = mix(vec3(1.18, 0.68, 0.18), vec3(1.15, 0.84, 0.40), vWarmth);
        vec3 colCore = vec3(1.15, 0.93, 0.58);
        vec3 col = colGold * (halo + flare) + colCore * core * 1.1;

        float intensity = (core + halo + flare) * vTwinkle;
        gl_FragColor = vec4(col * vTwinkle * 1.18, clamp(intensity, 0.0, 1.0));
      }
    `,
  });
  group.add(new THREE.Points(bulbGeo, bulbMat));

  // 7. Crown Star Topper (Indoor: Bethlehem 8-Point Star; Outdoor A2: Sculpted Faceted 5-Point Gold Star!)
  const star = isIndoor
    ? createBethlehemStarMesh(baseRadius * 0.21)
    : createFacetedFivePointStarMesh(baseRadius * 0.22);
  star.group.position.y = height + baseRadius * (isIndoor ? 0.11 : 0.09);
  star.hitMesh.userData.realm = realm;
  group.add(star.group);

  // 8. Invisible Raycast Surface Proxy Cone for Hanging Custom Wish Ornaments
  const surfaceProxy = new THREE.Mesh(
    new THREE.ConeGeometry(baseRadius * 0.98, canopyHeight * 0.96, 18),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  surfaceProxy.position.y = canopyBase + canopyHeight * 0.48;
  surfaceProxy.layers.enable(1);
  surfaceProxy.userData = { pickType: 'tree-surface', realm };
  group.add(surfaceProxy);

  let igniteEnergy = 0;
  let musicPulse = 0;

  return {
    group,
    surfaceProxy,
    starHitMesh: star.hitMesh,
    starWorldPosition(target: THREE.Vector3) {
      return star.group.getWorldPosition(target);
    },
    ignite() {
      igniteEnergy = 1.85;
    },
    pulseMusic(strength: number) {
      musicPulse = Math.min(1.0, musicPulse + strength * 0.55);
    },
    update(elapsed: number, dt: number) {
      const safeDt = Math.min(dt, 0.05);
      igniteEnergy *= Math.exp(-safeDt * 1.25);
      musicPulse *= Math.exp(-safeDt * 5.2);

      bulbUniforms.uTime.value = elapsed;
      bulbUniforms.uIgnite.value = igniteEnergy;
      bulbUniforms.uPulse.value = musicPulse;

      glowUniforms.uTime.value = elapsed;
      glowUniforms.uIgnite.value = igniteEnergy;

      star.group.rotation.y = Math.sin(elapsed * 0.6) * 0.24;
      const starPulse = 1 + igniteEnergy * 0.34 + musicPulse * 0.08 + Math.sin(elapsed * 2.1) * 0.03;
      star.group.scale.setScalar(starPulse);
      star.starMat.emissiveIntensity = 1.45 + igniteEnergy * 1.45 + musicPulse * 0.24;
      star.haloMat.opacity = Math.min(0.95, 0.62 + igniteEnergy * 0.32 + Math.sin(elapsed * 2.4) * 0.05);
    },
    dispose() {
      boughMap?.dispose();
      boughNormal?.dispose();
      boughRoughness?.dispose();
      a2SnowMaps?.map.dispose();
      a2SnowMaps?.normalMap.dispose();
      snowCapGeo?.dispose();
      snowCapMat?.dispose();
      boughGeo.dispose();
      boughMat.dispose();
      baubleGeo.dispose();
      baubleMat.dispose();
      pineconeGeo?.dispose();
      pineconeMat?.dispose();
      bowGeo.dispose();
      bowMat.dispose();
      beadGeo?.dispose();
      beadMat?.dispose();
      wireGeo?.dispose();
      wireMat?.dispose();
      glowGeo.dispose();
      glowMat.dispose();
      bulbGeo.dispose();
      bulbMat.dispose();
      star.haloMat.map?.dispose();
      group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
    },
  };
}
