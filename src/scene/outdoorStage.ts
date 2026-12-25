import * as THREE from 'three';
import {
  createA2NordmannGreenMaps,
  createA2NordmannSnowFrostMaps,
  createA2SnowRidgeGeometry,
  createBotanicalPineBoughMaps,
  createVolumetricPineBoughGeometry,
} from './christmasTree';
import {
  createB1BranchSnowDriftGeometry,
  createB1ForestBoughGeometry,
  createB1SpruceTrunkGeometry,
  createBeveledBoxGeometry,
  createGiftWrapTexture,
  createHollyLeafGeometry,
  createMeltedCandleGeometry,
  createSatinBowGeometry,
  createSculptedPineconeGeometry,
  createSpruceBarkMaps,
} from './craftGeometry';

export interface OutdoorStage {
  group: THREE.Group;
  setVisualVisible: (visible: boolean) => void;
  setExteriorMix: (factor: number) => void;
  setSnowIntensity: (level: number) => void;
  update: (elapsed: number, dt: number) => void;
  dispose: () => void;
}

function hash2(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

/**
 * Generates sparkling wind-swept snow bump + tangent normal maps
 * so the outdoor snowy valley gleams subtly under lantern light & aurora sky.
 */
function createOuterSnowMaps(): { bumpMap: THREE.CanvasTexture; normalMap: THREE.CanvasTexture } {
  const size = 256;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;
  bctx.fillStyle = '#7e7e7e';
  bctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 40; i += 1) {
    const y = (i / 40) * size;
    const grad = bctx.createLinearGradient(0, y, 0, y + 14);
    grad.addColorStop(0, 'rgba(196, 196, 196, 0.22)');
    grad.addColorStop(0.5, 'rgba(108, 108, 108, 0.16)');
    grad.addColorStop(1, 'rgba(196, 196, 196, 0.22)');
    bctx.fillStyle = grad;
    bctx.fillRect(0, y, size, 14);
  }
  for (let i = 0; i < 650; i += 1) {
    const x = hash2(i, 1) * size;
    const y = hash2(i, 2) * size;
    const r = 1 + hash2(i, 3) * 5;
    const v = 125 + Math.floor(hash2(i, 4) * 90);
    bctx.fillStyle = `rgba(${v},${v},${v},0.22)`;
    bctx.beginPath();
    bctx.arc(x, y, r, 0, Math.PI * 2);
    bctx.fill();
  }
  for (let i = 0; i < 580; i += 1) {
    bctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    bctx.fillRect(hash2(i, 5) * size, hash2(i, 6) * size, 1.5, 1.5);
  }

  const src = bctx.getImageData(0, 0, size, size).data;
  const nCanvas = document.createElement('canvas');
  nCanvas.width = size;
  nCanvas.height = size;
  const nctx = nCanvas.getContext('2d')!;
  const nImg = nctx.createImageData(size, size);
  const lum = (x: number, y: number) => src[(((y + size) % size) * size + ((x + size) % size)) * 4] / 255;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = (lum(x + 1, y) - lum(x - 1, y)) * 2.1;
      const dy = (lum(x, y + 1) - lum(x, y - 1)) * 2.1;
      const inv = 1 / Math.hypot(-dx, -dy, 1);
      const idx = (y * size + x) * 4;
      nImg.data[idx] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      nImg.data[idx + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
      nImg.data[idx + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      nImg.data[idx + 3] = 255;
    }
  }
  nctx.putImageData(nImg, 0, 0);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(9, 9);

  const normalMap = new THREE.CanvasTexture(nCanvas);
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(9, 9);

  return { bumpMap, normalMap };
}

/**
 * Seamless Continuous 360° Alpine Mountain Range Horizon Ring:
 * Sweeps organically around the entire snowy valley with broad multi-ridged massifs,
 * smooth snow-valley foothill skirts, and atmospheric rock-to-glacier-to-snow ridge shading
 * (ZERO isolated pointy cones or floating seams from any tilt angle!).
 */
function createContinuousAlpineRangeRing(options: {
  rInner: number;
  rCrest: number;
  rOuter: number;
  minHeight: number;
  maxHeight: number;
  seed: number;
  snowYAt: (x: number, z: number) => number;
  colors: {
    skirt: string;
    rockDark: string;
    rockMid: string;
    glacier: string;
    snowCrest: string;
  };
  material: THREE.Material;
  blendSkirtToSnow: boolean;
}): THREE.Mesh {
  const {
    rInner,
    rCrest,
    rOuter,
    minHeight,
    maxHeight,
    seed,
    snowYAt,
    colors: pal,
    material,
    blendSkirtToSnow,
  } = options;

  const segA = 160;
  const segR = 11; // 0 = valley floor skirt -> 8 = mountain crest ridge -> 11 = back drop
  const crestIdx = 8;

  const verts: number[] = [];
  const uvs: number[] = [];
  const vColors: number[] = [];
  const idx: number[] = [];

  const cSkirt = new THREE.Color(pal.skirt);
  const cRockDark = new THREE.Color(pal.rockDark);
  const cRockMid = new THREE.Color(pal.rockMid);
  const cGlacier = new THREE.Color(pal.glacier);
  const cSnow = new THREE.Color(pal.snowCrest);
  const tmp = new THREE.Color();

  // Multi-harmonic continuous mountain ridgeline elevation (broad alpine massifs + sweeping saddles)
  const ridgeProfile = (a: number): { h: number; ridgeOffset: number; snowBias: number } => {
    // Organic ridged-multifractal alpine silhouette (broad sweeping ridges, no spiky needles)
    const w1 = 0.5 + 0.5 * Math.sin(a * 3.0 + seed);
    const w2 = 1.0 - Math.abs(Math.sin(a * 5.0 - seed * 1.3));
    const w3 = 0.5 + 0.5 * Math.cos(a * 8.0 + seed * 2.1);
    const w4 = 1.0 - Math.abs(Math.sin(a * 13.0 - seed * 0.7));
    const w5 = 0.5 + 0.5 * Math.sin(a * 21.0 + seed * 3.4);

    let combined = w1 * 0.34 + Math.pow(w2, 1.35) * 0.30 + w3 * 0.18 + w4 * 0.12 + w5 * 0.06;

    // Gentle scenic alpine valley pass directly behind the Snow Globe (a ≈ -PI/2) so Northern Lights shine wide!
    const distFromNorth = Math.atan2(Math.sin(a + Math.PI / 2), Math.cos(a + Math.PI / 2));
    const auroraPassDip = Math.exp(-(distFromNorth * distFromNorth) / 0.28) * 0.32;
    combined = THREE.MathUtils.clamp(combined * (1 - auroraPassDip), 0.12, 1.0);

    const h = THREE.MathUtils.lerp(minHeight, maxHeight, combined);
    // Natural meandering ridge line radius (pushes spurs forward & pulls glacial cirques back)
    const ridgeOffset =
      Math.sin(a * 6.0 + seed * 1.7) * 1.45 +
      Math.cos(a * 11.0 - seed) * 0.72 +
      Math.sin(a * 17.0 + seed * 2.3) * 0.32;
    const snowBias = (w2 - 0.5) * 0.16 + (w4 - 0.5) * 0.10;
    return { h, ridgeOffset, snowBias };
  };

  const ringStride = segA + 1;

  for (let j = 0; j <= segR; j += 1) {
    const isFront = j <= crestIdx;
    const tFront = isFront ? j / crestIdx : 1 - (j - crestIdx) / (segR - crestIdx);

    for (let s = 0; s <= segA; s += 1) {
      const a = (s / segA) * Math.PI * 2;
      const { h: crestH, ridgeOffset, snowBias } = ridgeProfile(a);

      // Smooth cross-section radius from inner valley foot -> meandering crest -> outer back slope
      let r: number;
      if (isFront) {
        r = THREE.MathUtils.lerp(rInner, rCrest + ridgeOffset, Math.pow(tFront, 0.92));
      } else {
        const tBack = (j - crestIdx) / (segR - crestIdx);
        r = THREE.MathUtils.lerp(rCrest + ridgeOffset, rOuter, tBack);
      }

      // Lateral rocky buttresses/spurs descending down the front slopes toward the snow valley
      const spurNoise =
        Math.sin(a * 14.0 + seed + tFront * 2.2) * 0.55 +
        Math.cos(a * 23.0 - seed * 1.5 + tFront * 3.1) * 0.28;
      const spurLift = isFront ? spurNoise * Math.sin(tFront * Math.PI) * (crestH * 0.085) : 0;

      // Concave alpine slope curve (gentle foothills rising gracefully into steeper upper snow ridges!)
      const slopeCurve = Math.pow(tFront, 1.38);
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const floorY = snowYAt(Math.cos(a) * rInner, Math.sin(a) * rInner) - 0.18;
      const y = isFront
        ? floorY + crestH * slopeCurve + spurLift
        : floorY + crestH * Math.pow(tFront, 1.15) - 1.2 * (1 - tFront);

      verts.push(x, y, z);
      uvs.push((s / segA) * 18.0, (j / segR) * 2.4);

      // Rich layered vertex coloring: valley snow skirt -> alpine slate rock -> glacier blue -> moonlit snow ridge
      const hNorm = THREE.MathUtils.clamp(slopeCurve + (spurNoise * 0.06) + snowBias * tFront, 0, 1);
      const ridgeFacet = THREE.MathUtils.clamp(0.5 + spurNoise * 0.65, 0, 1);
      const rockCol = tmp.copy(cRockDark).lerp(cRockMid, ridgeFacet * 0.8 + tFront * 0.2);

      const glacierMix = THREE.MathUtils.smoothstep(hNorm, 0.36, 0.72);
      const snowMix = THREE.MathUtils.smoothstep(hNorm, 0.62, 0.92);
      rockCol.lerp(cGlacier, glacierMix * 0.85);
      rockCol.lerp(cSnow, snowMix);

      if (blendSkirtToSnow && isFront) {
        // Blend bottom snow-skirt smoothly into the white snowy valley plain (ZERO harsh ground seam!)
        const skirtBlend = 1 - THREE.MathUtils.smoothstep(tFront, 0.0, 0.24);
        rockCol.lerp(cSkirt, skirtBlend);
      }

      vColors.push(rockCol.r, rockCol.g, rockCol.b);
    }
  }

  for (let j = 0; j < segR; j += 1) {
    const row0 = j * ringStride;
    const row1 = (j + 1) * ringStride;
    for (let s = 0; s < segA; s += 1) {
      const a = row0 + s;
      const b = row0 + s + 1;
      const c = row1 + s;
      const d = row1 + s + 1;
      // Verified inward-and-upward front-facing winding order!
      idx.push(a, b, c);
      idx.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(vColors, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, material);
}

function createBrassLanternVisual(
  brassMat: THREE.Material,
  darkIronMat: THREE.Material,
  flameMat: THREE.Material,
): { group: THREE.Group; flame: THREE.Mesh } {
  const group = new THREE.Group();

  // Turned Victorian stepped cast-iron & brass base
  const basePts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.32, 0),
    new THREE.Vector2(0.3, 0.055),
    new THREE.Vector2(0.25, 0.095),
    new THREE.Vector2(0.27, 0.135),
    new THREE.Vector2(0.22, 0.17),
    new THREE.Vector2(0, 0.17),
  ];
  const baseMesh = new THREE.Mesh(new THREE.LatheGeometry(basePts, 10), darkIronMat);
  const trimBot = new THREE.Mesh(new THREE.TorusGeometry(0.255, 0.02, 8, 12), brassMat);
  trimBot.rotation.x = Math.PI / 2;
  trimBot.position.y = 0.135;
  group.add(baseMesh, trimBot);

  // 4 chamfered brass corner bars with scrolled top finials
  for (let i = 0; i < 4; i += 1) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.56, 8), brassMat);
    pillar.position.set(Math.cos(a) * 0.205, 0.43, Math.sin(a) * 0.205);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.028, 7, 6), brassMat);
    finial.position.set(Math.cos(a) * 0.205, 0.72, Math.sin(a) * 0.205);
    group.add(pillar, finial);
  }

  const glass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.185, 0.175, 0.48, 16, 1, true),
    new THREE.MeshPhysicalMaterial({
      color: '#fff4da',
      transparent: true,
      opacity: 0.24,
      roughness: 0.05,
      clearcoat: 1.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  glass.position.y = 0.42;

  // Melted wax pillar candle + dark braided wick
  const candle = new THREE.Mesh(
    createMeltedCandleGeometry(0.074, 0.26, 14),
    new THREE.MeshStandardMaterial({ color: '#f3ead9', roughness: 0.56 }),
  );
  candle.position.y = 0.16;
  const wick = new THREE.Mesh(
    new THREE.CylinderGeometry(0.006, 0.006, 0.032, 5),
    darkIronMat,
  );
  wick.position.y = 0.415;

  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.044, 0.14, 10), flameMat);
  flame.position.y = 0.48;

  // Domed Victorian chimney cap + perforated brass crown
  const capPts = [
    new THREE.Vector2(0.31, 0),
    new THREE.Vector2(0.28, 0.04),
    new THREE.Vector2(0.22, 0.12),
    new THREE.Vector2(0.12, 0.19),
    new THREE.Vector2(0.095, 0.25),
    new THREE.Vector2(0.12, 0.28),
    new THREE.Vector2(0.04, 0.31),
    new THREE.Vector2(0, 0.31),
  ];
  const cap = new THREE.Mesh(new THREE.LatheGeometry(capPts, 10), darkIronMat);
  cap.position.y = 0.68;
  const crownRim = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.016, 8, 12), brassMat);
  crownRim.rotation.x = Math.PI / 2;
  crownRim.position.y = 0.72;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.015, 8, 16), brassMat);
  ring.position.y = 1.04;
  group.add(glass, candle, wick, flame, cap, crownRim, ring);

  return { group, flame };
}

function createValleyLampPost(
  darkIronMat: THREE.Material,
  brassMat: THREE.Material,
  snowMat: THREE.Material,
  glowMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  // Turned fluted Victorian cast-iron column
  const colPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.22, 0),
    new THREE.Vector2(0.19, 0.14),
    new THREE.Vector2(0.13, 0.42),
    new THREE.Vector2(0.15, 0.54),
    new THREE.Vector2(0.075, 0.72),
    new THREE.Vector2(0.056, 2.52),
    new THREE.Vector2(0.088, 2.68),
    new THREE.Vector2(0.048, 2.84),
    new THREE.Vector2(0, 2.86),
  ];
  const column = new THREE.Mesh(new THREE.LatheGeometry(colPts, 10), darkIronMat);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.086, 0.022, 6, 12), brassMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 2.86;
  // Classic horizontal ladder-rest crossbar
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.56, 6), darkIronMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.y = 2.68;
  for (const sx of [-0.28, 0.28]) {
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), brassMat);
    tip.position.set(sx, 2.68, 0);
    g.add(tip);
  }
  const cage = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.135, 0.36, 6), glowMat);
  cage.position.y = 3.08;
  // Thin vertical corner brass mullions framing the 6-pane glass lantern
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.01, 0.38, 5), darkIronMat);
    rib.position.set(Math.cos(a) * 0.172, 3.08, Math.sin(a) * 0.172);
    rib.rotation.z = Math.cos(a) * 0.17;
    rib.rotation.x = -Math.sin(a) * 0.17;
    g.add(rib);
  }
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.20, 6), darkIronMat);
  cap.position.y = 3.36;
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.042, 7, 6), brassMat);
  finial.position.y = 3.49;
  const snowCap = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.14, 6), snowMat);
  snowCap.position.y = 3.41;
  g.add(column, collar, bar, cage, cap, finial, snowCap);
  return g;
}

function createDecorGift(
  w: number,
  h: number,
  d: number,
  wrapColor: string,
  ribbonColor: string,
  pattern: 'tartan' | 'damask' | 'stripe' | 'dot' = 'tartan',
): THREE.Group {
  const g = new THREE.Group();
  const wrapTex = createGiftWrapTexture(wrapColor, ribbonColor, pattern);
  const wrapMat = new THREE.MeshStandardMaterial({
    map: wrapTex.map,
    roughnessMap: wrapTex.roughnessMap,
    roughness: 0.9,
    metalness: 0.14,
  });
  const ribMat = new THREE.MeshStandardMaterial({ color: ribbonColor, roughness: 0.24, metalness: 0.8 });

  const bevel = Math.min(w, h, d) * 0.045;
  const body = new THREE.Mesh(createBeveledBoxGeometry(w, h * 0.86, d, bevel, 2), wrapMat);
  body.position.y = h * 0.43;
  body.castShadow = true;
  body.receiveShadow = true;

  const lid = new THREE.Mesh(createBeveledBoxGeometry(w * 1.06, h * 0.22, d * 1.06, bevel, 2), wrapMat);
  lid.position.y = h * 0.9;

  const ribW = Math.min(w, d) * 0.16;
  const r1 = new THREE.Mesh(createBeveledBoxGeometry(ribW, h + 0.02, d * 1.08, 0.008, 1), ribMat);
  r1.position.y = h * 0.51;
  const r2 = new THREE.Mesh(createBeveledBoxGeometry(w * 1.08, h + 0.02, ribW, 0.008, 1), ribMat);
  r2.position.y = h * 0.51;

  const bow = new THREE.Mesh(createSatinBowGeometry(Math.min(w, d) * 2.15), ribMat);
  bow.position.set(0, h + 0.04, 0);
  bow.rotation.x = -Math.PI * 0.42;
  g.add(body, lid, r1, r2, bow);
  return g;
}

function createDistantValleyChalet(
  woodMat: THREE.Material,
  snowMat: THREE.Material,
  glowMat: THREE.Material,
  trimMat: THREE.Material,
): THREE.Group {
  const c = new THREE.Group();
  const body = new THREE.Mesh(createBeveledBoxGeometry(1.16, 0.68, 0.88, 0.025, 1), woodMat);
  body.position.y = 0.34;
  // Overhanging snow-draped alpine eaves
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.04, 0.62, 4), snowMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 0.94;
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.44, 0.16), woodMat);
  chimney.position.set(0.28, 1.06, -0.1);
  const chimneySnow = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.2), snowMat);
  chimneySnow.position.set(0.28, 1.3, -0.1);
  for (const wx of [-0.32, 0.32]) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.03), trimMat);
    frame.position.set(wx, 0.38, 0.44);
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.19, 0.19), glowMat);
    win.position.set(wx, 0.38, 0.458);
    c.add(frame, win);
  }
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.38, 0.03), trimMat);
  doorFrame.position.set(0, 0.22, 0.44);
  const door = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.32), glowMat);
  door.position.set(0, 0.22, 0.458);
  c.add(body, roof, chimney, chimneySnow, doorFrame, door);
  return c;
}

export function createOutdoorStage(isMobile = false): OutdoorStage {
  const group = new THREE.Group();
  group.name = 'OutdoorWinterWonderland';

  // Separate visualGroup (toggled when indoors) from lightsGroup (ALWAYS visible -> ZERO shader recompile!)
  const visualGroup = new THREE.Group();
  visualGroup.name = 'OutdoorVisuals';
  const lightsGroup = new THREE.Group();
  lightsGroup.name = 'OutdoorPersistentLights';
  group.add(visualGroup, lightsGroup);

  const baseY = -1.62;
  const { bumpMap: snowBump, normalMap: snowNormal } = createOuterSnowMaps();

  // 1. Sparkling Normal-Mapped Snowbound Terrain gently sweeping into alpine hills
  const snowFieldMat = new THREE.MeshStandardMaterial({
    color: '#b4c9e0',
    roughness: 0.66,
    metalness: 0.05,
    bumpMap: snowBump,
    bumpScale: 0.032,
    normalMap: snowNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
  });

  const rings = 28;
  const segs = 72;
  const outerR = 26.5;
  const verts: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  const snowY = (x: number, z: number): number => {
    const r = Math.hypot(x, z);
    if (r < 2.65) return baseY - 0.015;
    const t = THREE.MathUtils.smoothstep(r, 2.65, 11.5);
    const farRise = THREE.MathUtils.smoothstep(r, 11.5, 26.0) * 0.92;
    const drift =
      (Math.sin(x * 0.38 + 0.6) * Math.cos(z * 0.34 - 0.4) * 0.32 +
        Math.sin(x * 0.85 - z * 0.65) * 0.11) *
      t;
    const frontClear = z > 2.2 ? THREE.MathUtils.smoothstep(z, 2.2, 10.5) * 0.34 : 0;
    return baseY - 0.01 + drift + farRise - frontClear;
  };

  verts.push(0, baseY - 0.015, 0);
  uvs.push(0.5, 0.5);
  for (let ring = 1; ring <= rings; ring += 1) {
    const rad = Math.pow(ring / rings, 1.32) * outerR;
    for (let s = 0; s < segs; s += 1) {
      const a = (s / segs) * Math.PI * 2;
      const x = Math.cos(a) * rad;
      const z = Math.sin(a) * rad;
      verts.push(x, snowY(x, z), z);
      uvs.push(x * 0.08 + 0.5, z * 0.08 + 0.5);
    }
  }
  for (let s = 0; s < segs; s += 1) {
    const next = (s + 1) % segs;
    idx.push(0, 1 + next, 1 + s);
  }
  for (let ring = 1; ring < rings; ring += 1) {
    const r0 = 1 + (ring - 1) * segs;
    const r1 = 1 + ring * segs;
    for (let s = 0; s < segs; s += 1) {
      const next = (s + 1) % segs;
      idx.push(r0 + s, r0 + next, r1 + next);
      idx.push(r0 + s, r1 + next, r1 + s);
    }
  }

  const terrainGeo = new THREE.BufferGeometry();
  terrainGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  terrainGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  terrainGeo.setIndex(idx);
  terrainGeo.computeVertexNormals();
  const snowTerrain = new THREE.Mesh(terrainGeo, snowFieldMat);
  snowTerrain.receiveShadow = true;
  visualGroup.add(snowTerrain);

  // 2. Continuous Sweeping 360° Two-Tier Alpine Mountain Range Horizon framing the Northern Lights Aurora!
  // Replaces isolated conical peaks with grand natural multi-ridge horizon silhouettes at every camera tilt angle!
  const nearRangeMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    normalMap: snowNormal,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughness: 0.84,
    metalness: 0.04,
  });
  const farRangeMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.02,
  });

  // Front sweeping snow-crested alpine foothills & main ridge (merges seamlessly into the snow valley plain!)
  const nearAlpineRange = createContinuousAlpineRangeRing({
    rInner: 23.6,
    rCrest: 29.8,
    rOuter: 34.5,
    minHeight: 3.6,
    maxHeight: 9.8,
    seed: 1.25,
    snowYAt: snowY,
    colors: {
      skirt: '#b4c9e0',
      rockDark: '#122238',
      rockMid: '#1f3654',
      glacier: '#5e81a8',
      snowCrest: '#bdd4ec',
    },
    material: nearRangeMat,
    blendSkirtToSnow: true,
  });
  visualGroup.add(nearAlpineRange);

  // Secondary distant misty high-alpine skyline rising softly behind the main ridge saddles for true depth!
  const farAlpineRange = createContinuousAlpineRangeRing({
    rInner: 30.2,
    rCrest: 36.2,
    rOuter: 40.0,
    minHeight: 6.2,
    maxHeight: 13.8,
    seed: 4.15,
    snowYAt: snowY,
    colors: {
      skirt: '#0c192c',
      rockDark: '#0b182b',
      rockMid: '#182d4a',
      glacier: '#406086',
      snowCrest: '#87a8cb',
    },
    material: farRangeMat,
    blendSkirtToSnow: false,
  });
  visualGroup.add(farAlpineRange);

  // Cozy Glowing Alpine Valley Foothill Village + Warm Snow-Capped Valley Lamp Posts
  const brassMat = new THREE.MeshStandardMaterial({ color: '#dfb872', roughness: 0.24, metalness: 0.9 });
  const darkIronMat = new THREE.MeshStandardMaterial({ color: '#1b1d22', roughness: 0.48, metalness: 0.8 });
  const chaletWoodMat = new THREE.MeshStandardMaterial({ color: '#261712', roughness: 0.9 });
  const peakSnowMat = new THREE.MeshStandardMaterial({ color: '#b4cce2', roughness: 0.74 });
  const chaletGlowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd37e').multiplyScalar(1.75) });

  const valleyChalets: Array<[number, number, number, number]> = [
    [-8.6, -15.4, 0.96, 0.35],
    [-6.6, -16.8, 0.78, -0.18],
    [-4.8, -15.6, 0.72, 0.25],
    [6.4, -15.8, 0.88, -0.32],
    [8.8, -14.2, 0.94, -0.45],
    [10.8, -15.6, 0.75, -0.2],
  ];
  for (const [cx, cz, sc, ry] of valleyChalets) {
    const ch = createDistantValleyChalet(chaletWoodMat, peakSnowMat, chaletGlowMat, darkIronMat);
    ch.position.set(cx, snowY(cx, cz) - 0.06, cz);
    ch.scale.setScalar(sc);
    ch.rotation.y = ry;
    visualGroup.add(ch);
  }

  for (const [px, pz] of [
    [-6.2, -7.8],
    [6.5, -7.4],
  ]) {
    const post = createValleyLampPost(darkIronMat, brassMat, peakSnowMat, chaletGlowMat);
    post.position.set(px, snowY(px, pz) - 0.02, pz);
    visualGroup.add(post);
  }

  // 3. Lush Sculpted Botanical Evergreen Pine, Holly, Spiral Pinecone & Satin Bow Pedestal Wreath!
  const wreathMaps = createBotanicalPineBoughMaps(0.35, false);
  const wreathBoughGeo = createVolumetricPineBoughGeometry(0.36, 0.44);
  const wreathBoughMat = new THREE.MeshStandardMaterial({
    map: wreathMaps.map,
    normalMap: wreathMaps.normalMap,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughnessMap: wreathMaps.roughnessMap,
    vertexColors: true,
    alphaTest: 0.36,
    side: THREE.DoubleSide,
    roughness: 0.8,
  });
  const berryMat = new THREE.MeshStandardMaterial({ color: '#b51c33', roughness: 0.24, metalness: 0.16 });
  const coneMat = new THREE.MeshStandardMaterial({ color: '#5c3822', roughness: 0.84 });
  const hollyMat = new THREE.MeshStandardMaterial({ color: '#14442f', roughness: 0.34, metalness: 0.06 });
  const bowRedMat = new THREE.MeshStandardMaterial({ color: '#9c1c30', roughness: 0.42, metalness: 0.16 });
  const flameMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe098').multiplyScalar(1.9) });
  const fairyBulbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffda86').multiplyScalar(1.8) });

  const sprigCount = isMobile ? 36 : 48;
  const sprigMesh = new THREE.InstancedMesh(wreathBoughGeo, wreathBoughMat, sprigCount);
  const dummy = new THREE.Object3D();
  const wTint = new THREE.Color();
  for (let i = 0; i < sprigCount; i += 1) {
    const a = (i / sprigCount) * Math.PI * 2;
    const rad = 2.66 + (i % 2) * 0.09;
    dummy.position.set(Math.cos(a) * rad, baseY + 0.07 + (i % 3) * 0.024, Math.sin(a) * rad);
    dummy.rotation.set(
      0.08 + (i % 2) * 0.14,
      Math.atan2(Math.cos(a), Math.sin(a)) + (i % 2 === 0 ? 0.85 : -0.85),
      (i % 3 - 1) * 0.22,
      'YXZ',
    );
    dummy.scale.set(1.0 + (i % 2) * 0.14, 0.88, 1.05);
    dummy.updateMatrix();
    sprigMesh.setMatrixAt(i, dummy.matrix);
    wTint.set(i % 3 === 0 ? '#a4c4b2' : '#c4dcd0');
    sprigMesh.setColorAt(i, wTint);
  }
  sprigMesh.instanceMatrix.needsUpdate = true;
  if (sprigMesh.instanceColor) sprigMesh.instanceColor.needsUpdate = true;
  visualGroup.add(sprigMesh);

  // Instanced curved 3D serrated holly leaves + spiral pinecones around the wreath
  const hollyGeo = createHollyLeafGeometry(0.95);
  const hollyCount = 32;
  const hollyInst = new THREE.InstancedMesh(hollyGeo, hollyMat, hollyCount);
  for (let i = 0; i < hollyCount; i += 1) {
    const a = (i / hollyCount) * Math.PI * 2 + 0.06;
    const r = 2.84 + (i % 2) * 0.07;
    dummy.position.set(Math.cos(a) * r, baseY + 0.12 + (i % 2) * 0.03, Math.sin(a) * r);
    dummy.rotation.set(-1.18, -a + (i % 2 === 0 ? 0.5 : -0.5), 0.25, 'YXZ');
    dummy.scale.setScalar(0.9 + (i % 3) * 0.14);
    dummy.updateMatrix();
    hollyInst.setMatrixAt(i, dummy.matrix);
  }
  hollyInst.instanceMatrix.needsUpdate = true;
  visualGroup.add(hollyInst);

  const pineconeGeo = createSculptedPineconeGeometry(0.085, 0.19);
  const coneCount = 8;
  const coneInst = new THREE.InstancedMesh(pineconeGeo, coneMat, coneCount);
  for (let i = 0; i < coneCount; i += 1) {
    const a = (i / coneCount) * Math.PI * 2 + 0.22;
    const r = 2.89;
    dummy.position.set(Math.cos(a) * r, baseY + 0.09, Math.sin(a) * r);
    dummy.rotation.set(1.25, a, 0.4);
    dummy.scale.setScalar(0.95 + (i % 2) * 0.2);
    dummy.updateMatrix();
    coneInst.setMatrixAt(i, dummy.matrix);
  }
  coneInst.instanceMatrix.needsUpdate = true;
  visualGroup.add(coneInst);

  // Petite crimson satin bows around the wreath rim
  const wreathBowGeo = createSatinBowGeometry(1.1);
  const wBowInst = new THREE.InstancedMesh(wreathBowGeo, bowRedMat, 4);
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    dummy.position.set(Math.cos(a) * 2.94, baseY + 0.17, Math.sin(a) * 2.94);
    dummy.rotation.set(-0.28, -a + Math.PI / 2, 0);
    dummy.scale.setScalar(1.0);
    dummy.updateMatrix();
    wBowInst.setMatrixAt(i, dummy.matrix);
  }
  wBowInst.instanceMatrix.needsUpdate = true;
  visualGroup.add(wBowInst);

  for (let i = 0; i < 28; i += 1) {
    const a = (i / 28) * Math.PI * 2;
    const r = 2.86;
    if (i % 2 === 0) {
      for (let b = 0; b < 3; b += 1) {
        const berry = new THREE.Mesh(new THREE.SphereGeometry(0.036, 7, 6), berryMat);
        berry.position.set(
          Math.cos(a + b * 0.035) * (r + (b % 2) * 0.045),
          baseY + 0.16 + (b === 1 ? 0.03 : 0),
          Math.sin(a + b * 0.035) * (r + (b % 2) * 0.045),
        );
        visualGroup.add(berry);
      }
    } else {
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.038, 7, 7), fairyBulbMat);
      bulb.position.set(Math.cos(a) * (r + 0.04), baseY + 0.18, Math.sin(a) * (r + 0.04));
      visualGroup.add(bulb);
    }
  }

  // 4. Brass Hurricane Lanterns (visuals in visualGroup, persistent PointLights in lightsGroup -> ZERO recompile!)
  const lanternFlames: THREE.Mesh[] = [];
  const lanternLights: THREE.PointLight[] = [];
  const lanternCoords: Array<[number, number, number]> = [
    [-3.42, 1.28, 0.45],
    [3.48, 1.22, -0.5],
  ];
  for (const [lx, lz, rot] of lanternCoords) {
    const ly = snowY(lx, lz);
    const l = createBrassLanternVisual(brassMat, darkIronMat, flameMat);
    l.group.position.set(lx, ly, lz);
    l.group.rotation.y = rot;
    visualGroup.add(l.group);
    lanternFlames.push(l.flame);

    if (!isMobile || lanternLights.length === 0) {
      const light = new THREE.PointLight('#ffbd68', isMobile ? 2.1 : 1.65, isMobile ? 9.5 : 6.2, 2.0);
      // Keep mobile lantern light off-center near the left hurricane lantern so it never casts a glare spot onto the center brass plaque!
      light.position.set(isMobile ? -2.95 : lx, ly + 0.75, isMobile ? 1.85 : lz);
      lightsGroup.add(light);
      lanternLights.push(light);
    }
  }

  const waxCream = new THREE.MeshStandardMaterial({ color: '#f3e9d6', roughness: 0.65 });
  const waxRed = new THREE.MeshStandardMaterial({ color: '#9c2336', roughness: 0.58 });
  const candleSpecs: Array<[number, number, number, number, THREE.Material]> = [
    [-3.12, 1.98, 0.13, 0.50, waxCream],
    [-2.82, 2.26, 0.11, 0.34, waxRed],
    [3.22, 1.94, 0.125, 0.46, waxCream],
    [2.88, 2.24, 0.10, 0.30, waxRed],
  ];
  for (const [cx, cz, cr, ch, mat] of candleSpecs) {
    const cy = snowY(cx, cz);
    const body = new THREE.Mesh(createMeltedCandleGeometry(cr, ch, 16), mat);
    body.position.set(cx, cy, cz);
    const wick = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.035, 5), darkIronMat);
    wick.position.set(cx, cy + ch * 0.94, cz);
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.11, 8), flameMat);
    fl.position.set(cx, cy + ch + 0.04, cz);
    lanternFlames.push(fl);
    visualGroup.add(body, wick, fl);
  }

  const glassRedMat = new THREE.MeshPhysicalMaterial({ color: '#b81f38', roughness: 0.1, metalness: 0.68, clearcoat: 1 });
  for (const [bx, bz, br, mat] of [
    [2.48, 2.45, 0.14, brassMat],
    [2.76, 2.52, 0.11, brassMat],
    [-2.42, 2.48, 0.13, glassRedMat],
    [-2.14, 2.58, 0.10, brassMat],
  ] as Array<[number, number, number, THREE.Material]>) {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(br, 16, 14), mat);
    ball.position.set(bx, snowY(bx, bz) + br * 0.82, bz);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(br * 0.28, br * 0.34, br * 0.28, 10), brassMat);
    cap.position.set(bx, snowY(bx, bz) + br * 1.78, bz);
    visualGroup.add(ball, cap);
  }

  const outerGifts: Array<[number, number, [number, number, number], number, string, string, 'tartan' | 'damask' | 'stripe' | 'dot']> = [
    [-3.48, 0.18, [0.76, 0.60, 0.72], 0.35, '#922034', '#e0bc74', 'tartan'],
    [-2.86, -0.62, [0.64, 0.74, 0.62], -0.25, '#194538', '#e5c686', 'damask'],
    [3.38, -0.35, [0.70, 0.56, 0.68], -0.4, '#214066', '#dfb872', 'stripe'],
    [3.88, 0.42, [0.56, 0.48, 0.56], 0.22, '#e2d7c3', '#9e2436', 'dot'],
  ];
  for (const [gx, gz, sz, rot, wc, rc, pat] of outerGifts) {
    const gift = createDecorGift(sz[0], sz[1], sz[2], wc, rc, pat);
    gift.position.set(gx, snowY(gx, gz), gz);
    gift.rotation.y = rot;
    visualGroup.add(gift);
  }

  // 5. Realistic 4-Draw-Call B1 Nordic Snowy Spruce Forest (Reference B1!)
  const barkMaps = createSpruceBarkMaps();
  const b1GreenMaps = createA2NordmannGreenMaps(!isMobile);
  const b1FrostMaps = createA2NordmannSnowFrostMaps();
  const treeH = 2.58;
  const treeBaseR = 0.84;
  const b1TrunkGeo = createB1SpruceTrunkGeometry(treeH, treeBaseR);
  const b1BoughGeo = createB1ForestBoughGeometry(0.54, 0.68);
  const b1FrostGeo = createA2SnowRidgeGeometry(0.54, 0.68);
  const b1SnowDriftGeo = createB1BranchSnowDriftGeometry(0.54, 0.68);

  const trunkMat = new THREE.MeshStandardMaterial({
    map: barkMaps.map,
    normalMap: barkMaps.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    vertexColors: true,
    roughness: 0.94,
  });
  const forestGreenMat = new THREE.MeshStandardMaterial({
    map: b1GreenMaps.map,
    normalMap: b1GreenMaps.normalMap,
    normalScale: new THREE.Vector2(0.82, 0.82),
    roughnessMap: b1GreenMaps.roughnessMap,
    vertexColors: true,
    alphaTest: 0.4,
    side: THREE.DoubleSide,
    roughness: 0.78,
    metalness: 0.02,
    emissive: new THREE.Color('#091a12'),
    emissiveIntensity: 0.24,
  });
  const forestFrostMat = new THREE.MeshStandardMaterial({
    map: b1FrostMaps.map,
    normalMap: b1FrostMaps.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    vertexColors: true,
    alphaTest: 0.3,
    side: THREE.DoubleSide,
    roughness: 0.64,
    metalness: 0.03,
    emissive: new THREE.Color('#1d2f44'),
    emissiveIntensity: 0.2,
  });
  const forestSnowDriftMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    vertexColors: true,
    normalMap: snowNormal,
    normalScale: new THREE.Vector2(0.26, 0.26),
    roughness: 0.62,
    metalness: 0.03,
    emissive: new THREE.Color('#1b2d42'),
    emissiveIntensity: 0.2,
  });

  // Harmoniously framed B1 spruce forest skyline (outside full 360° mobile & desktop camera orbit radius!)
  const treeCoords: Array<[number, number, number, number]> = [
    [-12.8, -14.0, 4.15, 1.1],
    [-9.2, -17.0, 3.55, 2.3],
    [-15.8, -10.8, 3.85, 3.5],
    [-6.6, -18.6, 2.95, 4.1],
    [12.6, -14.2, 4.25, 4.7],
    [9.2, -16.8, 3.45, 5.9],
    [15.8, -10.6, 3.9, 7.1],
    [6.8, -18.4, 3.0, 7.7],
    [-18.4, -4.4, 4.1, 8.3],
    [18.4, -4.6, 3.95, 9.5],
    [-18.8, 3.4, 3.6, 10.7],
    [18.8, 3.2, 3.7, 11.9],
    [-16.8, 11.4, 3.85, 13.1],
    [16.8, 11.2, 3.85, 14.3],
  ];

  const trunkMatrices: THREE.Matrix4[] = [];
  const greenSpecs: Array<{ m: THREE.Matrix4; c: THREE.Color }> = [];
  const frostMatrices: THREE.Matrix4[] = [];
  const driftMatrices: THREE.Matrix4[] = [];

  const treeObj = new THREE.Object3D();
  const branchObj = new THREE.Object3D();
  const cBoughDeep = new THREE.Color('#9bc0a8');
  const cBoughOuter = new THREE.Color('#cce6d4');

  const whorlCount = isMobile ? 8 : 11;

  treeCoords.forEach(([tx, tz, sc, seed], ti) => {
    const ty = snowY(tx, tz) - 0.04;
    treeObj.position.set(tx, ty, tz);
    treeObj.rotation.set(0, seed * 1.17, 0);
    treeObj.scale.setScalar(sc);
    treeObj.updateMatrix();
    trunkMatrices.push(treeObj.matrix.clone());

    const pushBranch = (
      lx: number,
      ly: number,
      lz: number,
      rx: number,
      ry: number,
      rz: number,
      sx: number,
      sy: number,
      sz: number,
      tintMix: number,
      addFrost: boolean,
      addDrift: boolean,
      driftScale = 1.0,
    ) => {
      branchObj.position.set(lx, ly, lz);
      branchObj.rotation.set(rx, ry, rz, 'YXZ');
      branchObj.scale.set(sx, sy, sz);
      branchObj.updateMatrix();
      const worldMat = new THREE.Matrix4().multiplyMatrices(treeObj.matrix, branchObj.matrix);
      greenSpecs.push({
        m: worldMat,
        c: cBoughDeep.clone().lerp(cBoughOuter, tintMix),
      });
      if (addFrost) frostMatrices.push(worldMat.clone());
      if (addDrift) {
        branchObj.scale.set(sx * driftScale, sy * driftScale, sz * driftScale);
        branchObj.updateMatrix();
        driftMatrices.push(new THREE.Matrix4().multiplyMatrices(treeObj.matrix, branchObj.matrix));
      }
    };

    for (let w = 0; w < whorlCount; w += 1) {
      const t = w / (whorlCount - 1);
      const y = THREE.MathUtils.lerp(0.145, 0.915, t) * treeH;
      const bCount = Math.max(
        4,
        Math.round(THREE.MathUtils.lerp(isMobile ? 7 : 9, 4, Math.pow(t, 0.85))),
      );

      for (let b = 0; b < bCount; b += 1) {
        const s = ti * 193 + w * 41 + b * 17 + 7;
        const jA = (hash2(s, 1) - 0.5) * ((Math.PI * 1.15) / bCount);
        const a = (b / bCount) * Math.PI * 2 + w * 0.68 + jA;
        const reachVar = 0.78 + hash2(s, 2) * 0.46;
        const yOff = (hash2(s, 3) - 0.5) * ((treeH * 0.76) / whorlCount) * 0.42;

        let droopPitch: number;
        if (t < 0.35) {
          droopPitch = THREE.MathUtils.lerp(0.34, 0.2, t / 0.35);
        } else if (t < 0.74) {
          droopPitch = THREE.MathUtils.lerp(0.18, 0.02, (t - 0.35) / 0.39);
        } else {
          droopPitch = THREE.MathUtils.lerp(-0.04, -0.44, (t - 0.74) / 0.26);
        }
        droopPitch += (hash2(s, 4) - 0.5) * 0.14;
        const roll = (hash2(s, 5) - 0.5) * 0.22;

        const lenS = THREE.MathUtils.lerp(1.56, 0.38, Math.pow(t, 0.84)) * reachVar;
        const widS = THREE.MathUtils.lerp(1.36, 0.4, Math.pow(t, 0.86)) * (0.86 + hash2(s, 6) * 0.28);
        const rStart = 0.015 + (1 - t) * 0.03;

        const snowRoll = hash2(s, 7);
        const isSnowy = t < 0.35 ? snowRoll > 0.2 : t < 0.74 ? snowRoll > 0.18 : true;
        const hasDrift = isSnowy && reachVar > 0.86;
        const driftScale = t >= 0.74 ? 0.78 : 1.0;

        pushBranch(
          Math.cos(a) * rStart,
          y + yOff,
          Math.sin(a) * rStart,
          droopPitch,
          Math.atan2(Math.cos(a), Math.sin(a)),
          roll,
          widS,
          1.0,
          lenS,
          hash2(s, 8),
          isSnowy,
          hasDrift,
          driftScale,
        );
      }
    }

    // Iconic B1 slender upright frosted crown leader + 4 petite angled apex twigs
    pushBranch(0, treeH * 0.915, 0, -1.48, 0, 0, 0.36, 0.9, 0.46, 0.85, true, false);
    for (let k = 0; k < 4; k += 1) {
      const a = (k / 4) * Math.PI * 2 + seed * 0.4;
      pushBranch(
        Math.cos(a) * 0.016,
        treeH * 0.895,
        Math.sin(a) * 0.016,
        -1.12,
        a,
        0,
        0.3,
        0.85,
        0.34,
        0.78,
        true,
        true,
        0.66,
      );
    }
  });

  const trunkInst = new THREE.InstancedMesh(b1TrunkGeo, trunkMat, trunkMatrices.length);
  trunkMatrices.forEach((m, i) => trunkInst.setMatrixAt(i, m));
  trunkInst.instanceMatrix.needsUpdate = true;

  const greenInst = new THREE.InstancedMesh(b1BoughGeo, forestGreenMat, greenSpecs.length);
  greenSpecs.forEach((sp, i) => {
    greenInst.setMatrixAt(i, sp.m);
    greenInst.setColorAt(i, sp.c);
  });
  greenInst.instanceMatrix.needsUpdate = true;
  if (greenInst.instanceColor) greenInst.instanceColor.needsUpdate = true;

  const frostInst = new THREE.InstancedMesh(b1FrostGeo, forestFrostMat, frostMatrices.length);
  frostMatrices.forEach((m, i) => frostInst.setMatrixAt(i, m));
  frostInst.instanceMatrix.needsUpdate = true;

  const driftInst = new THREE.InstancedMesh(b1SnowDriftGeo, forestSnowDriftMat, driftMatrices.length);
  driftMatrices.forEach((m, i) => driftInst.setMatrixAt(i, m));
  driftInst.instanceMatrix.needsUpdate = true;

  visualGroup.add(trunkInst, greenInst, frostInst, driftInst);

  // 6. Unmistakable 5-Tier Centered Exterior Snowfall System (0% Off -> 45% Light -> 100% Cozy -> 155% Heavy -> 200% Blizzard!)
  const maxSnowCount = isMobile ? 3200 : 5800;
  const sPos = new Float32Array(maxSnowCount * 3);
  const sSeed = new Float32Array(maxSnowCount);
  const sSize = new Float32Array(maxSnowCount);

  for (let i = 0; i < maxSnowCount; i += 1) {
    const a = hash2(i, 11) * Math.PI * 2;
    const band = i % 4;
    const r =
      band === 0
        ? 3.1 + hash2(i, 12) * 5.6
        : band < 3
          ? 3.4 + Math.pow(hash2(i, 12), 0.72) * 9.8
          : 11.5 + hash2(i, 12) * 8.5;
    sPos[i * 3] = Math.cos(a) * r;
    sPos[i * 3 + 1] = baseY + hash2(i, 13) * 13.0;
    sPos[i * 3 + 2] = Math.sin(a) * r;
    sSeed[i] = hash2(i, 14) * Math.PI * 2;
    sSize[i] = 2.4 + Math.pow(hash2(i, 15), 1.75) * 6.4;
  }
  const sGeo = new THREE.BufferGeometry();
  sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  sGeo.setAttribute('aSeed', new THREE.BufferAttribute(sSeed, 1));
  sGeo.setAttribute('aSize', new THREE.BufferAttribute(sSize, 1));

  const snowUniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    uSpeedScale: { value: 1.0 },
    uWindSlant: { value: 0.22 },
    uSizeScale: { value: 0.92 },
    uOpacityScale: { value: 0.85 },
  };
  const sMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: snowUniforms,
    vertexShader: /* glsl */ `
      attribute float aSeed;
      attribute float aSize;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uSpeedScale;
      uniform float uWindSlant;
      uniform float uSizeScale;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        float speed = (0.42 + fract(aSeed * 3.7) * 0.34) * uSpeedScale;
        p.y = mod(p.y - uTime * speed + 2.0, 13.0) - 2.0;
        float driftX = uTime * uWindSlant * (1.85 + fract(aSeed * 2.1) * 0.95);
        p.x = mod(p.x + driftX + 15.0, 30.0) - 15.0
            + sin(uTime * (0.65 + uWindSlant * 0.45) + aSeed + p.y * 0.42) * (0.26 + uWindSlant * 0.24);
        p.z += cos(uTime * 0.55 + aSeed * 1.4 + p.y * 0.36) * (0.24 + uWindSlant * 0.22);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float nearFade = smoothstep(0.6, 2.2, -mv.z);
        gl_PointSize = min(aSize * uSizeScale * uPixelRatio * (12.4 / max(0.85, -mv.z)), 26.0 * uPixelRatio);
        vAlpha = (0.50 + 0.32 * sin(uTime * 1.4 + aSeed)) * nearFade;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacityScale;
      varying float vAlpha;
      void main() {
        float a = vAlpha * uOpacityScale;
        if (a <= 0.01) discard;
        vec2 p = gl_PointCoord - 0.5;
        float r = length(p);
        if (r > 0.5) discard;
        float soft = smoothstep(0.5, 0.03, r);
        gl_FragColor = vec4(vec3(0.92, 0.97, 1.0) * soft, clamp(soft * a, 0.0, 1.0));
      }
    `,
  });
  const outerSnow = new THREE.Points(sGeo, sMat);
  outerSnow.frustumCulled = false;
  visualGroup.add(outerSnow);

  const applySnowLevel = (level: number) => {
    const clamped = THREE.MathUtils.clamp(level, 0, 2.0);
    const norm = clamped / 2.0;
    const countFrac = clamped <= 0.01 ? 0 : Math.pow(norm, 2.25);
    const drawCount = countFrac <= 0 ? 0 : Math.max(36, Math.round(maxSnowCount * countFrac));
    sGeo.setDrawRange(0, drawCount);
    outerSnow.visible = drawCount > 0;

    snowUniforms.uSpeedScale.value = 0.45 + Math.pow(norm, 1.35) * 2.05;
    snowUniforms.uWindSlant.value = Math.pow(norm, 1.7) * 1.55;
    snowUniforms.uSizeScale.value = 0.58 + norm * 1.02;
    snowUniforms.uOpacityScale.value = clamped <= 0.01 ? 0 : 0.46 + norm * 0.78;
  };
  applySnowLevel(1.0);

  let exteriorMix = 1.0;

  return {
    group,
    setVisualVisible(visible: boolean) {
      visualGroup.visible = visible;
    },
    setExteriorMix(factor: number) {
      exteriorMix = THREE.MathUtils.clamp(factor, 0, 1);
      const baseIntensity = isMobile ? 2.1 : 1.65;
      for (const light of lanternLights) {
        light.intensity = baseIntensity * exteriorMix;
      }
    },
    setSnowIntensity(level: number) {
      applySnowLevel(level);
    },
    update(elapsed: number, _dt: number) {
      snowUniforms.uTime.value = elapsed;
      const baseIntensity = isMobile ? 2.1 : 1.65;
      lanternLights.forEach((light, i) => {
        const flick = 1.0 + Math.sin(elapsed * 2.6 + i * 1.7) * 0.05;
        light.intensity = baseIntensity * flick * exteriorMix;
      });
      lanternFlames.forEach((flame, i) => {
        flame.scale.set(
          1 + Math.sin(elapsed * 4.2 + i) * 0.05,
          1 + Math.cos(elapsed * 5.0 + i) * 0.08,
          1,
        );
      });
    },
    dispose() {
      snowBump.dispose();
      snowNormal.dispose();
      barkMaps.map.dispose();
      barkMaps.normalMap.dispose();
      b1GreenMaps.map.dispose();
      b1GreenMaps.normalMap.dispose();
      b1GreenMaps.roughnessMap.dispose();
      b1FrostMaps.map.dispose();
      b1FrostMaps.normalMap.dispose();
      b1TrunkGeo.dispose();
      b1BoughGeo.dispose();
      b1FrostGeo.dispose();
      b1SnowDriftGeo.dispose();
      trunkMat.dispose();
      forestGreenMat.dispose();
      forestFrostMat.dispose();
      forestSnowDriftMat.dispose();
      wreathMaps.map.dispose();
      wreathMaps.normalMap.dispose();
      wreathMaps.roughnessMap.dispose();
      wreathBoughGeo.dispose();
      wreathBoughMat.dispose();
      hollyGeo.dispose();
      pineconeGeo.dispose();
      wreathBowGeo.dispose();
      group.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
    },
  };
}
