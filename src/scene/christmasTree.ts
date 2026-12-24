import * as THREE from 'three';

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
 * High-resolution 512x512 botanical Nordmann Fir / Alpine Spruce bough spray texture + Sobel normal map.
 * Draws 1,600+ individual feathery needles radiating naturally from branched woody twigs:
 * - Deep velvety midnight-pine dark green for warm candlelit indoor trees (matching luxury reference photo!)
 * - Optional soft powdery moonlit snow flocked delicately over the upper needles for outdoor/globe trees!
 */
export function createBotanicalPineBoughMaps(snowAmount: number): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
} {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  // Height canvas for crisp per-needle Sobel bump/normal lighting
  const hCanvas = document.createElement('canvas');
  hCanvas.width = size;
  hCanvas.height = size;
  const hctx = hCanvas.getContext('2d')!;
  hctx.fillStyle = '#000000';
  hctx.fillRect(0, 0, size, size);

  const cx = size * 0.5;
  const stemBaseY = size * 0.96;
  const stemTipY = size * 0.06;

  // Helper to paint a single lush feathered spruce shoot (woody stem + dense radiating fine needles)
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

    // 1. Deep shadow under-layer needles (creates lush velvety depth inside the bough!)
    ctx.lineCap = 'round';
    hctx.lineCap = 'round';
    for (let i = 0; i < needleCount; i += 1) {
      const t = i / Math.max(1, needleCount - 1);
      const px = x0 + dx * t;
      const py = y0 + dy * t;
      const taper = Math.sin(Math.pow(t, 0.72) * Math.PI * 0.92 + 0.14);
      const r1 = seededRand(seedBase + i * 3.1);
      const r2 = seededRand(seedBase + i * 7.3);
      const r3 = seededRand(seedBase + i * 11.7);

      for (const side of [-1, 1]) {
        const sRand = side > 0 ? r1 : r2;
        const spread = side * (0.42 + sRand * 0.58) * (1 - t * 0.35);
        const ang = baseAngle + spread + (r3 - 0.5) * 0.14;
        const len = maxNeedleLen * taper * (0.72 + sRand * 0.44);
        const nx = px + Math.cos(ang) * len;
        const ny = py + Math.sin(ang) * len;

        // Deep dark shadow needle
        const shade = Math.floor(r3 * 12);
        ctx.strokeStyle = `rgb(${5 + shade}, ${20 + shade}, ${11 + Math.floor(shade * 0.6)})`;
        ctx.lineWidth = 3.2 + (1 - t) * 1.4;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(nx, ny);
        ctx.stroke();

        hctx.strokeStyle = `rgb(90,90,90)`;
        hctx.lineWidth = 3.2;
        hctx.beginPath();
        hctx.moveTo(px, py);
        hctx.lineTo(nx, ny);
        hctx.stroke();
      }
    }

    // 2. Central woody reddish-brown fir twig
    ctx.strokeStyle = '#332014';
    ctx.lineWidth = Math.max(2.2, maxNeedleLen * 0.085);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    // 3. Rich mid-tone & warm-lit top pine needles (dense feathery Nordmann fir look!)
    for (let i = 0; i < needleCount * 1.35; i += 1) {
      const t = i / Math.max(1, needleCount * 1.35 - 1);
      const px = x0 + dx * t;
      const py = y0 + dy * t;
      const taper = Math.sin(Math.pow(t, 0.72) * Math.PI * 0.94 + 0.12);
      const r1 = seededRand(seedBase + 500 + i * 4.3);
      const r2 = seededRand(seedBase + 900 + i * 6.7);
      const r3 = seededRand(seedBase + 1300 + i * 9.1);

      for (const side of [-1, 1]) {
        const sRand = side > 0 ? r1 : r2;
        const spread = side * (0.28 + sRand * 0.68) * (1 - t * 0.34);
        const ang = baseAngle + spread + (r3 - 0.5) * 0.16;
        const len = maxNeedleLen * taper * (0.64 + sRand * 0.48);
        const nx = px + Math.cos(ang) * len;
        const ny = py + Math.sin(ang) * len;

        // Deep rich Nordmann fir dark emerald -> olive pine tip (never pale plastic mint!)
        const tipLift = t * 14 + r3 * 16;
        const rCol = Math.round(12 + tipLift * 0.55);
        const gCol = Math.round(38 + tipLift * 1.15);
        const bCol = Math.round(20 + tipLift * 0.52);
        ctx.strokeStyle = `rgb(${rCol}, ${gCol}, ${bCol})`;
        ctx.lineWidth = 2.0 + (1 - t) * 1.05;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(nx, ny);
        ctx.stroke();

        const hv = Math.round(145 + r3 * 95);
        hctx.strokeStyle = `rgb(${hv},${hv},${hv})`;
        hctx.lineWidth = 2.1;
        hctx.beginPath();
        hctx.moveTo(px, py);
        hctx.lineTo(nx, ny);
        hctx.stroke();

        // Crisp powdery alpine snow dusted organically onto upper/outer needle tips when snowAmount > 0!
        if (snowAmount > 0.08 && t > 0.18 && r3 < snowAmount * (0.48 + t * 0.42)) {
          const sx0 = px + (nx - px) * (0.36 + r1 * 0.25);
          const sy0 = py + (ny - py) * (0.36 + r1 * 0.25);
          ctx.strokeStyle = `rgba(218, 232, 246, ${0.58 + snowAmount * 0.34})`;
          ctx.lineWidth = 2.6 + snowAmount * 1.4;
          ctx.beginPath();
          ctx.moveTo(sx0, sy0);
          ctx.lineTo(nx, ny);
          ctx.stroke();

          hctx.strokeStyle = 'rgb(245,245,245)';
          hctx.lineWidth = 2.8;
          hctx.beginPath();
          hctx.moveTo(sx0, sy0);
          hctx.lineTo(nx, ny);
          hctx.stroke();
        }
      }
    }
  };

  // Multi-branched full spruce spray silhouette: main leader + 6 paired lateral sub-shoots!
  drawSpruceShoot(cx, stemBaseY * 0.90, cx - 142, stemBaseY * 0.52, 54, 42, 11);
  drawSpruceShoot(cx, stemBaseY * 0.90, cx + 142, stemBaseY * 0.52, 54, 42, 23);
  drawSpruceShoot(cx, stemBaseY * 0.72, cx - 156, stemBaseY * 0.34, 52, 42, 37);
  drawSpruceShoot(cx, stemBaseY * 0.72, cx + 156, stemBaseY * 0.34, 52, 42, 49);
  drawSpruceShoot(cx, stemBaseY * 0.52, cx - 118, stemBaseY * 0.18, 44, 34, 61);
  drawSpruceShoot(cx, stemBaseY * 0.52, cx + 118, stemBaseY * 0.18, 44, 34, 73);
  drawSpruceShoot(cx, stemBaseY * 0.34, cx - 72, stemBaseY * 0.10, 34, 26, 89);
  drawSpruceShoot(cx, stemBaseY * 0.34, cx + 72, stemBaseY * 0.10, 34, 26, 97);
  drawSpruceShoot(cx, stemBaseY, cx, stemTipY, 64, 68, 109);

  // Soft snow pillows clinging atop central bough clusters when snowy
  if (snowAmount > 0.15) {
    const pillowCount = Math.round(14 * snowAmount);
    for (let i = 0; i < pillowCount; i += 1) {
      const t = 0.2 + seededRand(i * 19.3) * 0.65;
      const sx = cx + (seededRand(i * 7.7) - 0.5) * 190 * (1 - t * 0.45);
      const sy = stemBaseY * (1 - t) + stemTipY * t;
      const rx = 18 + seededRand(i * 13.1) * 26;
      const ry = 8 + seededRand(i * 5.9) * 12;
      const grad = ctx.createRadialGradient(sx, sy, 2, sx, sy, rx);
      grad.addColorStop(0, `rgba(228, 239, 250, ${0.78 * snowAmount})`);
      grad.addColorStop(0.65, `rgba(196, 214, 234, ${0.42 * snowAmount})`);
      grad.addColorStop(1, 'rgba(196, 214, 234, 0)');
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
      const dx = (lum(x + 1, y) - lum(x - 1, y)) * 2.4;
      const dy = (lum(x, y + 1) - lum(x, y - 1)) * 2.4;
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

  return { map, normalMap };
}

/**
 * 3D Volumetric Cross-Arched Pine Bough Cluster Geometry:
 * Merges 3 curved, arched intersecting planes (top arching canopy fin + 2 angled lateral cross-fins
 * forming a full 3D volumetric evergreen bough cluster!) — NEVER looks flat or paper-thin from any
 * 360° angle, and NEVER looks like sharp plastic pyramids!
 */
export function createVolumetricPineBoughGeometry(width = 0.52, length = 0.62): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let vOffset = 0;

  // Helper to push a gracefully arched, drooping curved plane extending along +Z (from stem z=0 to tip z=length)
  const addCurvedFin = (rollZ: number, pitchX: number, yawY: number, wScale: number, lScale: number, yShift: number) => {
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
        // Graceful arch upward near middle + soft evergreen droop at the outer tip + subtle cross-cupping
        const archY = Math.sin(tz * Math.PI) * 0.045 * len - Math.pow(tz, 2.2) * 0.14 * len;
        const cupY = -Math.abs(tx - 0.5) * 0.065 * w;

        v.set(sx, archY + cupY + yShift, sz).applyQuaternion(q);
        positions.push(v.x, v.y, v.z);

        // Outward-and-upward rounded canopy normal for lush soft volumetric shading!
        n.set((tx - 0.5) * 0.55, 0.85, tz * 0.42).normalize().applyQuaternion(q);
        normals.push(n.x, n.y, n.z);

        // Map UV so v=0 is stem base (bottom of texture) and v=1 is feathery tip (top of texture)
        uvs.push(tx, tz);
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

  // Fin 1: Main horizontal drooping canopy spray
  addCurvedFin(0, 0.02, 0, 1.0, 1.0, 0.0);
  // Fin 2 & 3: Angled 3D cross-flared volumetric needle sprays (eliminates flat edge-on disappearance!)
  addCurvedFin(0.74, -0.06, 0.14, 0.82, 0.90, 0.015);
  addCurvedFin(-0.74, -0.06, -0.14, 0.82, 0.90, 0.015);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Refined, petite velvet satin ribbon bow (slim tasteful loops + delicate flowing tails —
 * NOT chunky cartoon macaroni rings!).
 */
function createDelicateRibbonBowGeometry(scale = 1.0): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const pushPart = (g: THREE.BufferGeometry, pos: [number, number, number], rot: [number, number, number], scl: [number, number, number]) => {
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(...pos),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)),
      new THREE.Vector3(...scl),
    );
    const cloned = g.index ? g.toNonIndexed() : g.clone();
    cloned.applyMatrix4(m);
    parts.push(cloned);
    g.dispose();
  };

  // Small puffed satin knot
  pushPart(new THREE.SphereGeometry(0.018 * scale, 7, 6), [0, 0, 0.008 * scale], [0, 0, 0], [1.05, 0.9, 0.72]);

  // Delicate slim left & right satin loops
  for (const s of [-1, 1]) {
    pushPart(
      new THREE.TorusGeometry(0.032 * scale, 0.0082 * scale, 6, 12),
      [s * 0.036 * scale, 0.008 * scale, 0],
      [0.16, s * -0.26, s * 0.24],
      [1.18, 0.72, 0.52],
    );
    // Slender draped hanging ribbon tails
    pushPart(
      new THREE.BoxGeometry(0.014 * scale, 0.095 * scale, 0.004 * scale),
      [s * 0.024 * scale, -0.056 * scale, 0.004 * scale],
      [0.08, s * 0.14, s * 0.26],
      [1, 1, 1],
    );
  }

  let totalVerts = 0;
  for (const p of parts) totalVerts += p.attributes.position.count;
  const posArr = new Float32Array(totalVerts * 3);
  const normArr = new Float32Array(totalVerts * 3);
  let offset = 0;
  for (const p of parts) {
    posArr.set(p.attributes.position.array as Float32Array, offset * 3);
    normArr.set(p.attributes.normal.array as Float32Array, offset * 3);
    offset += p.attributes.position.count;
    p.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normArr, 3));
  return merged;
}

/**
 * Slender Sculpted 8-Point Antique-Gold Bethlehem Starburst Finial Topper
 * (crisp elegant golden rays matching the heirloom parlor reference photo!).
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

  // Subtle golden starburst lens halo around the topper (warm amber, NOT blown-out white!)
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
  const trunkHeight = height * (isIndoor ? 0.14 : 0.18);
  const canopyBase = trunkHeight * (isIndoor ? 0.44 : 0.58);
  const canopyHeight = height - canopyBase;

  // 1. Dark Furrowed Pine Trunk + Deep Crimson-Gold Quilted Tree Skirt Indoors
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#2b180e', roughness: 0.94 });
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(baseRadius * 0.08, baseRadius * 0.15, trunkHeight * 1.35, 12),
    trunkMat,
  );
  trunk.position.y = trunkHeight * 0.65;
  trunk.castShadow = !isIndoor;
  group.add(trunk);

  if (isIndoor) {
    const skirtMat = new THREE.MeshStandardMaterial({ color: '#5c121f', roughness: 0.88, metalness: 0.04 });
    const skirtTrimMat = new THREE.MeshStandardMaterial({ color: '#cfa458', roughness: 0.36, metalness: 0.72 });
    const skirt = new THREE.Mesh(
      new THREE.CylinderGeometry(baseRadius * 0.18, baseRadius * 0.92, 0.055, 28),
      skirtMat,
    );
    skirt.position.y = 0.048;
    const skirtTrim = new THREE.Mesh(new THREE.TorusGeometry(baseRadius * 0.91, 0.016, 8, 36), skirtTrimMat);
    skirtTrim.rotation.x = Math.PI / 2;
    skirtTrim.position.y = 0.036;
    group.add(skirt, skirtTrim);
  }

  // 2. Deep Midnight-Pine Inner Core Cone (solid dark evergreen heart so zero gaps ever show through!)
  const coreMat = new THREE.MeshStandardMaterial({
    color: isIndoor ? '#06150c' : '#0b2319',
    emissive: isIndoor ? '#1c1004' : '#000000',
    emissiveIntensity: isIndoor ? 0.45 : 0,
    roughness: 0.96,
    metalness: 0.0,
  });
  const innerCore = new THREE.Mesh(
    new THREE.ConeGeometry(baseRadius * 0.72, canopyHeight * 0.95, 16, 6),
    coreMat,
  );
  innerCore.position.y = canopyBase + canopyHeight * 0.48;
  innerCore.castShadow = !isIndoor;
  innerCore.receiveShadow = !isIndoor;
  group.add(innerCore);

  // 3. Lush Botanical 3D Volumetric Cross-Arched Feathery Pine Boughs (1 Single InstancedMesh Draw Call!)
  const { map: boughMap, normalMap: boughNormal } = createBotanicalPineBoughMaps(snowAmount);
  const boughGeo = createVolumetricPineBoughGeometry(baseRadius * 0.44, baseRadius * 0.56);
  const boughMat = new THREE.MeshStandardMaterial({
    map: boughMap,
    normalMap: boughNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    alphaTest: 0.38,
    side: THREE.DoubleSide,
    roughness: isIndoor ? 0.86 : 0.80,
    metalness: 0.02,
    // Subtle warm amber internal light bounce on indoor pine needles (signature cozy candlelit glow!)
    emissive: isIndoor ? new THREE.Color('#241506') : new THREE.Color('#000000'),
    emissiveIntensity: isIndoor ? 0.34 : 0.0,
  });

  // High density organic evergreen tiers (zero sparse edges, zero geometric spikes!)
  const ringCount = isIndoor ? (mobileOptimized ? 19 : 25) : mobileOptimized ? 14 : 18;
  const boughSpecs: Array<{
    pos: THREE.Vector3;
    rot: THREE.Euler;
    scl: THREE.Vector3;
    col: THREE.Color;
  }> = [];

  const cDeep = new THREE.Color(isIndoor ? '#7e9482' : '#96b4a6');
  const cMid = new THREE.Color(isIndoor ? '#a8bfa8' : '#bdd4c8');
  const cWarmLit = new THREE.Color(isIndoor ? '#d6c89e' : '#d2e2ee');
  const tmpCol = new THREE.Color();

  for (let rIdx = 0; rIdx < ringCount; rIdx += 1) {
    const t = rIdx / (ringCount - 1); // 0 bottom -> 1 top
    const tierY = canopyBase + t * canopyHeight * 0.96;
    const tierRadius = baseRadius * (1 - Math.pow(t, 0.90) * 0.91);
    const branchesInRing = Math.max(
      5,
      Math.round((isIndoor ? (mobileOptimized ? 26 : 36) : mobileOptimized ? 18 : 24) * (1 - t * 0.74)),
    );

    for (let b = 0; b < branchesInRing; b += 1) {
      const seed = rIdx * 43 + b * 17 + (isIndoor ? 11 : 71);
      const jitterA = (seededRand(seed) - 0.5) * (Math.PI * 1.4 / branchesInRing);
      const a = (b / branchesInRing) * Math.PI * 2 + rIdx * 0.52 + jitterA;
      const radialStart = tierRadius * (0.34 + seededRand(seed + 1) * 0.28);
      const yOff = (seededRand(seed + 2) - 0.5) * (canopyHeight / ringCount) * 0.85;

      const x = Math.cos(a) * radialStart;
      const z = Math.sin(a) * radialStart;
      // Organic drooping lower boughs -> gracefully ascending crown boughs
      const droopPitch = THREE.MathUtils.lerp(0.32, -0.36, Math.pow(t, 0.82)) + (seededRand(seed + 3) - 0.5) * 0.16;
      const roll = (seededRand(seed + 4) - 0.5) * 0.42;

      // Length scales naturally so bottom boughs reach lushly out to baseRadius and top tapers delicately!
      const lenScale = THREE.MathUtils.lerp(1.22, 0.30, Math.pow(t, 0.85)) * (0.86 + seededRand(seed + 5) * 0.30);
      const widScale = THREE.MathUtils.lerp(1.16, 0.36, Math.pow(t, 0.85)) * (0.88 + seededRand(seed + 6) * 0.26);

      // Rich organic foliage depth + warm candlelit sheen near the middle lights
      const shadeSeed = seededRand(seed + 7);
      tmpCol.copy(cDeep).lerp(cMid, shadeSeed * 0.8 + t * 0.2);
      if (isIndoor && shadeSeed > 0.62) {
        tmpCol.lerp(cWarmLit, 0.26);
      }

      boughSpecs.push({
        pos: new THREE.Vector3(x, tierY + yOff, z),
        rot: new THREE.Euler(droopPitch, Math.atan2(x, z), roll, 'YXZ'),
        scl: new THREE.Vector3(widScale, 1.0, lenScale),
        col: tmpCol.clone(),
      });
    }
  }

  // Delicate feathery apex crown shoots right below the golden Bethlehem star
  for (let k = 0; k < 6; k += 1) {
    const a = (k / 6) * Math.PI * 2;
    boughSpecs.push({
      pos: new THREE.Vector3(Math.cos(a) * 0.02, canopyBase + canopyHeight * 0.94, Math.sin(a) * 0.02),
      rot: new THREE.Euler(-0.92, a, 0, 'YXZ'),
      scl: new THREE.Vector3(0.30, 0.85, 0.36),
      col: cMid.clone(),
    });
  }

  const boughMesh = new THREE.InstancedMesh(boughGeo, boughMat, boughSpecs.length);
  const dummy = new THREE.Object3D();
  boughSpecs.forEach((spec, i) => {
    dummy.position.copy(spec.pos);
    dummy.rotation.copy(spec.rot);
    dummy.scale.copy(spec.scl);
    dummy.updateMatrix();
    boughMesh.setMatrixAt(i, dummy.matrix);
    boughMesh.setColorAt(i, spec.col);
  });
  boughMesh.instanceMatrix.needsUpdate = true;
  if (boughMesh.instanceColor) boughMesh.instanceColor.needsUpdate = true;
  boughMesh.castShadow = !isIndoor;
  boughMesh.receiveShadow = !isIndoor;
  group.add(boughMesh);

  // 4. Refined Heirloom Glossy Metallic Ornaments (Burnished Gold, Deep Burgundy, Champagne Bronze, Warm Copper)
  // Nestled visibly among the dark velvety pine boughs just like the reference photo!
  const ornamentCount = isIndoor ? (mobileOptimized ? 60 : 88) : 36;
  const baubleGeo = new THREE.SphereGeometry(baseRadius * 0.056, 12, 10);
  const baubleMat = new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    roughness: 0.12,
    metalness: 0.80,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  const baubleInst = new THREE.InstancedMesh(baubleGeo, baubleMat, ornamentCount);
  const ornamentPalette = [
    new THREE.Color('#dba642'), // Burnished Antique Gold
    new THREE.Color('#991628'), // Deep Venetian Burgundy
    new THREE.Color('#ebc97e'), // Champagne Gold
    new THREE.Color('#b52c22'), // Classic Heirloom Crimson
    new THREE.Color('#cc813e'), // Warm Copper-Bronze
  ];
  for (let i = 0; i < ornamentCount; i += 1) {
    const t = 0.07 + (i / ornamentCount) * 0.84;
    const angle = i * 2.39996 + seededRand(i * 17.3) * 0.35;
    const y = canopyBase + t * canopyHeight * 0.94;
    const rad = baseRadius * (1 - Math.pow(t, 0.90) * 0.88) * (0.90 + seededRand(i * 5.1) * 0.16);
    const sz = THREE.MathUtils.lerp(1.22, 0.65, t) * (0.80 + seededRand(i * 9.7) * 0.42);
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

  // 5. Subtle Petite Crimson Silk Ribbon Bows (tastefully tucked among the lights — NOT huge cartoon bows!)
  const bowCount = isIndoor ? 14 : 8;
  const bowGeo = createDelicateRibbonBowGeometry(baseRadius * 0.85);
  const bowMat = new THREE.MeshStandardMaterial({
    color: '#8f1426',
    roughness: 0.56,
    metalness: 0.12,
  });
  const bowInst = new THREE.InstancedMesh(bowGeo, bowMat, bowCount);
  for (let i = 0; i < bowCount; i += 1) {
    const t = 0.14 + (i / bowCount) * 0.72;
    const angle = i * 2.39996 + 1.15;
    const y = canopyBase + t * canopyHeight * 0.93;
    const rad = baseRadius * (1 - Math.pow(t, 0.90) * 0.88) * 0.92;
    dummy.position.set(Math.cos(angle) * rad, y, Math.sin(angle) * rad);
    dummy.rotation.set(0.10, Math.atan2(Math.cos(angle), Math.sin(angle)), (seededRand(i * 11) - 0.5) * 0.18);
    dummy.scale.setScalar(THREE.MathUtils.lerp(1.05, 0.64, t));
    dummy.updateMatrix();
    bowInst.setMatrixAt(i, dummy.matrix);
  }
  bowInst.instanceMatrix.needsUpdate = true;
  group.add(bowInst);

  // 6. SIGNATURE REFERENCE MAGIC: Dense Warm Golden-Amber Starburst Fairy Lights + Internal Honey-Gold Bokeh Glow!!
  // Layer A: Soft warm amber ambient glow pools bathing the outer & mid pine boughs in honey-gold radiance!
  const glowCount = isIndoor ? (mobileOptimized ? 160 : 260) : 85;
  const glowPos = new Float32Array(glowCount * 3);
  const glowPhase = new Float32Array(glowCount);
  const glowSize = new Float32Array(glowCount);
  for (let i = 0; i < glowCount; i += 1) {
    const t = 0.04 + seededRand(i * 13.7 + 3) * 0.90;
    const a = i * 2.39996 + seededRand(i * 4.1) * 0.6;
    const r = baseRadius * (1 - Math.pow(t, 0.90) * 0.88) * (0.88 + seededRand(i * 7.9) * 0.24);
    glowPos[i * 3] = Math.cos(a) * r;
    glowPos[i * 3 + 1] = canopyBase + t * canopyHeight * 0.95;
    glowPos[i * 3 + 2] = Math.sin(a) * r;
    glowPhase[i] = seededRand(i * 9.3) * Math.PI * 2;
    glowSize[i] = (isIndoor ? 15.0 : 9.0) + seededRand(i * 15.1) * (isIndoor ? 12.5 : 6.0);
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

  // Layer B: 620+ Incandescent Warm-Gold Cinema Starburst Micro-Lights placed along outer bough tips!
  const starLightCount = isIndoor ? (mobileOptimized ? 400 : 620) : mobileOptimized ? 140 : 230;
  const bulbPos = new Float32Array(starLightCount * 3);
  const bulbPhase = new Float32Array(starLightCount);
  const bulbSize = new Float32Array(starLightCount);
  const bulbWarmth = new Float32Array(starLightCount);

  for (let i = 0; i < starLightCount; i += 1) {
    const isRibbon = i < starLightCount * 0.55;
    const t = isRibbon
      ? 0.04 + (i / (starLightCount * 0.55)) * 0.92
      : 0.04 + seededRand(i * 19.1 + 7) * 0.91;
    const a = isRibbon
      ? t * Math.PI * 2 * 11.5 + (seededRand(i * 3.7) - 0.5) * 0.45
      : i * 2.39996 + seededRand(i * 6.3) * 0.45;
    const sag = isRibbon ? Math.sin(a * 3.0) * 0.03 * canopyHeight * (1 - t * 0.5) : 0;
    const y = canopyBase + t * canopyHeight * 0.955 + sag + (seededRand(i * 8.1) - 0.5) * 0.05;
    // Place right among the outer feathery pine needle tips so 90%+ sparkle richly in 360°!
    const depthBias = isRibbon ? 1.00 + seededRand(i * 5.7) * 0.14 : 0.92 + seededRand(i * 5.7) * 0.21;
    const r = baseRadius * (1 - Math.pow(t, 0.90) * 0.89) * depthBias;

    bulbPos[i * 3] = Math.cos(a) * r;
    bulbPos[i * 3 + 1] = y;
    bulbPos[i * 3 + 2] = Math.sin(a) * r;
    bulbPhase[i] = seededRand(i * 11.3) * Math.PI * 2;
    // 26% hero 4-point cinema starburst jewels + 74% crisp warm honey-gold micro-LEDs!
    const isHeroStar = seededRand(i * 23.7) > 0.74;
    bulbSize[i] = isHeroStar
      ? (isIndoor ? 14.5 : 9.0) + seededRand(i * 4.9) * (isIndoor ? 8.5 : 4.5)
      : (isIndoor ? 5.6 : 4.0) + seededRand(i * 4.9) * (isIndoor ? 4.4 : 2.8);
    bulbWarmth[i] = seededRand(i * 17.9);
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
        vHero = step(10.5, aSize);
        gl_PointSize = min(aSize * (1.0 + uIgnite * 0.28) * uPixelRatio * (10.8 * uWorldScale / max(0.08, -mv.z)), 40.0 * uPixelRatio);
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

        // Incandescent warm honey filament core + rich amber-gold halo
        float core = exp(-r * r * 52.0);
        float halo = exp(-r * r * 10.5) * 0.58;

        // Crisp 4-point cinema lens starburst diffraction flare (signature reference sparkle!)
        float starH = exp(-abs(p.y) * 26.0) * exp(-abs(p.x) * 3.8);
        float starV = exp(-abs(p.x) * 26.0) * exp(-abs(p.y) * 3.8);
        vec2 dp = vec2(p.x * 0.707 - p.y * 0.707, p.x * 0.707 + p.y * 0.707);
        float diag = (exp(-abs(dp.y) * 30.0) * exp(-abs(dp.x) * 6.5) + exp(-abs(dp.x) * 30.0) * exp(-abs(dp.y) * 6.5)) * 0.48;
        float flare = (starH + starV + diag) * (0.34 + vHero * 0.78);

        // Rich golden-amber incandescent spectrum (never sterile blue-white!)
        vec3 colGold = mix(vec3(1.18, 0.68, 0.18), vec3(1.15, 0.84, 0.40), vWarmth);
        vec3 colCore = vec3(1.15, 0.93, 0.58);
        vec3 col = colGold * (halo + flare) + colCore * core * 1.1;

        float intensity = (core + halo + flare) * vTwinkle;
        gl_FragColor = vec4(col * vTwinkle * 1.18, clamp(intensity, 0.0, 1.0));
      }
    `,
  });
  group.add(new THREE.Points(bulbGeo, bulbMat));

  // 7. Crown Bethlehem 8-Point Golden Star Finial
  const star = createBethlehemStarMesh(baseRadius * 0.21);
  star.group.position.y = height + baseRadius * 0.11;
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
      boughMap.dispose();
      boughNormal.dispose();
      boughGeo.dispose();
      boughMat.dispose();
      baubleGeo.dispose();
      baubleMat.dispose();
      bowGeo.dispose();
      bowMat.dispose();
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
