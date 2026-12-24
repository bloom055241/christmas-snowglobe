import * as THREE from 'three';
import { createBotanicalPineBoughMaps, createVolumetricPineBoughGeometry } from './christmasTree';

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
 * Seamless Vertex-Blended Sculpted Alpine Massif framing the Northern Lights Aurora.
 */
function createAlpineMassif(
  radius: number,
  height: number,
  seed: number,
  massifMat: THREE.Material,
): THREE.Mesh {
  const geo = new THREE.ConeGeometry(radius, height, 34, 12, true);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);

  const cBase = new THREE.Color('#112036');
  const cMidRock = new THREE.Color('#1f3452');
  const cGlacier = new THREE.Color('#6f90b5');
  const cSnowCrest = new THREE.Color('#c5daf0');
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const dist = Math.hypot(x, z);
    const tDown = THREE.MathUtils.clamp((height * 0.5 - y) / height, 0, 1);
    const hNorm = 1 - tDown;
    const theta = Math.atan2(z, x);

    if (dist > 0.01) {
      const ridge1 = Math.sin(theta * 3 + seed) * 0.22;
      const ridge2 = Math.cos(theta * 6 - seed * 1.45) * 0.12;
      const ridge3 = Math.sin(theta * 11 + seed * 2.1 + hNorm * 3.0) * 0.055;
      const shoulder = Math.sin(theta * 2 + seed * 0.7) * 0.16 * Math.pow(tDown, 0.65);
      const flare = 1 + Math.pow(tDown, 1.9) * 0.22;
      const sr = flare * (1 + (ridge1 + ridge2 + ridge3 + shoulder) * Math.pow(tDown, 0.45));
      const dy = (ridge1 * 0.45 + ridge2 * 0.35) * height * 0.14 * tDown * (1 - tDown * 0.5);
      pos.setXYZ(i, x * sr, y + dy, z * sr);
    }

    const ridgeSnowBoost =
      Math.sin(theta * 3 + seed) * 0.10 +
      Math.cos(theta * 6 - seed * 1.45) * 0.06 +
      Math.sin(theta * 9 + seed) * 0.03;
    const snowHeight = hNorm + ridgeSnowBoost;
    const snowBlend = THREE.MathUtils.smoothstep(snowHeight, 0.40, 0.72);
    const crestBlend = THREE.MathUtils.smoothstep(snowHeight, 0.66, 0.92);
    const baseShade = THREE.MathUtils.smoothstep(hNorm, 0.0, 0.48);

    tmp.copy(cBase).lerp(cMidRock, baseShade);
    tmp.lerp(cGlacier, snowBlend * 0.85);
    tmp.lerp(cSnowCrest, crestBlend);

    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, massifMat);
  mesh.position.y = height * 0.46;
  return mesh;
}

function createBrassLanternVisual(
  brassMat: THREE.Material,
  darkIronMat: THREE.Material,
  flameMat: THREE.Material,
): { group: THREE.Group; flame: THREE.Mesh } {
  const group = new THREE.Group();

  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.30, 0.12, 8), darkIronMat);
  foot.position.y = 0.06;
  const trimBot = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.045, 8), brassMat);
  trimBot.position.y = 0.14;
  group.add(foot, trimBot);

  for (let i = 0; i < 4; i += 1) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.54, 8), brassMat);
    pillar.position.set(Math.cos(a) * 0.2, 0.42, Math.sin(a) * 0.2);
    group.add(pillar);
  }

  const glass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.185, 0.175, 0.48, 12, 1, true),
    new THREE.MeshPhysicalMaterial({
      color: '#fff4da',
      transparent: true,
      opacity: 0.24,
      roughness: 0.06,
      clearcoat: 1.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  glass.position.y = 0.42;

  const candle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.072, 0.076, 0.26, 12),
    new THREE.MeshStandardMaterial({ color: '#f3ead9', roughness: 0.62 }),
  );
  candle.position.y = 0.28;

  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.044, 0.14, 10), flameMat);
  flame.position.y = 0.48;

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.29, 0.22, 8), darkIronMat);
  cap.position.y = 0.78;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.014, 8, 16), brassMat);
  ring.position.y = 0.94;
  group.add(glass, candle, flame, cap, ring);

  return { group, flame };
}

function createValleyLampPost(
  darkIronMat: THREE.Material,
  brassMat: THREE.Material,
  snowMat: THREE.Material,
  glowMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.19, 0.52, 8), darkIronMat);
  base.position.y = 0.26;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.072, 2.45, 8), darkIronMat);
  pole.position.y = 1.72;
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.024, 6, 12), brassMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 2.86;
  const cage = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.14, 0.36, 6), glowMat);
  cage.position.y = 3.08;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.20, 6), darkIronMat);
  cap.position.y = 3.36;
  const snowCap = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.14, 6), snowMat);
  snowCap.position.y = 3.41;
  g.add(base, pole, collar, cage, cap, snowCap);
  return g;
}

function createDecorGift(w: number, h: number, d: number, wrapColor: string, ribbonColor: string): THREE.Group {
  const g = new THREE.Group();
  const wrapMat = new THREE.MeshStandardMaterial({ color: wrapColor, roughness: 0.56, metalness: 0.06 });
  const ribMat = new THREE.MeshStandardMaterial({ color: ribbonColor, roughness: 0.28, metalness: 0.78 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wrapMat);
  body.position.y = h * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;

  const lid = new THREE.Mesh(new THREE.BoxGeometry(w + 0.03, h * 0.2, d + 0.03), wrapMat);
  lid.position.y = h * 0.92;

  const r1 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.16, h + 0.02, d + 0.04), ribMat);
  r1.position.y = h * 0.51;
  const r2 = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, h + 0.02, d * 0.16), ribMat);
  r2.position.y = h * 0.51;

  for (const side of [-1, 1]) {
    const loop = new THREE.Mesh(new THREE.TorusGeometry(w * 0.15, w * 0.042, 8, 12), ribMat);
    loop.position.set(side * w * 0.14, h + 0.08, 0);
    loop.rotation.y = side * 0.35;
    loop.rotation.z = side * -0.25;
    g.add(loop);
  }
  g.add(body, lid, r1, r2);
  return g;
}

function createDistantValleyChalet(woodMat: THREE.Material, snowMat: THREE.Material, glowMat: THREE.Material): THREE.Group {
  const c = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.66, 0.86), woodMat);
  body.position.y = 0.33;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.92, 0.56, 4), snowMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 0.92;
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.42, 0.16), woodMat);
  chimney.position.set(0.26, 1.05, -0.1);
  for (const wx of [-0.30, 0.30]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.20, 0.20), glowMat);
    win.position.set(wx, 0.38, 0.436);
    c.add(win);
  }
  const door = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.32), glowMat);
  door.position.set(0, 0.22, 0.436);
  c.add(body, roof, chimney, door);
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
  const outerR = 28;
  const verts: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  const snowY = (x: number, z: number): number => {
    const r = Math.hypot(x, z);
    if (r < 2.65) return baseY - 0.015;
    const t = THREE.MathUtils.smoothstep(r, 2.65, 11.5);
    const farRise = THREE.MathUtils.smoothstep(r, 11.5, 27.0) * 1.65;
    const drift =
      (Math.sin(x * 0.38 + 0.6) * Math.cos(z * 0.34 - 0.4) * 0.36 +
        Math.sin(x * 0.85 - z * 0.65) * 0.12) *
      t;
    const frontClear = z > 2.2 ? THREE.MathUtils.smoothstep(z, 2.2, 10.5) * 0.38 : 0;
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

  // 2. Seamless Sculpted Alpine Mountain Range framing the untouched Northern Lights Aurora
  const massifMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    normalMap: snowNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.84,
    metalness: 0.05,
  });

  const mountainSpecs: Array<[number, number, number, number, number]> = [
    [-17.2, -20.5, 8.4, 11.8, 0.7],
    [-10.4, -22.8, 7.8, 10.6, 1.9],
    [-4.2, -24.8, 6.8, 7.9, 2.8],
    [1.8, -25.4, 6.4, 6.6, 3.6], // Open central alpine pass showcases the sweeping Northern Lights Aurora!
    [7.8, -23.6, 7.6, 10.2, 4.7],
    [14.2, -21.0, 8.6, 12.2, 5.9],
    [20.2, -17.0, 7.4, 9.8, 7.1],
    [-21.8, -13.2, 7.2, 9.4, 8.2],
    [22.4, -8.5, 6.8, 8.2, 9.4],
    [-22.6, -4.0, 6.5, 7.8, 10.6],
  ];
  for (const [mx, mz, rad, h, seed] of mountainSpecs) {
    const peak = createAlpineMassif(rad, h, seed, massifMat);
    peak.position.set(mx, baseY - 0.55, mz);
    visualGroup.add(peak);
  }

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
    const ch = createDistantValleyChalet(chaletWoodMat, peakSnowMat, chaletGlowMat);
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

  // 3. Lush Sculpted Evergreen Pine, Holly, Pinecone & Golden Fairy-Light Pedestal Wreath
  const pineMat = new THREE.MeshStandardMaterial({ color: '#133d2e', roughness: 0.82 });
  const berryMat = new THREE.MeshStandardMaterial({ color: '#b51c33', roughness: 0.26, metalness: 0.14 });
  const coneMat = new THREE.MeshStandardMaterial({ color: '#5c3822', roughness: 0.86 });
  const flameMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe098').multiplyScalar(1.9) });
  const fairyBulbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffda86').multiplyScalar(1.8) });

  const sprigCount = 56;
  const sprigGeo = new THREE.ConeGeometry(0.14, 0.46, 6);
  const sprigMesh = new THREE.InstancedMesh(sprigGeo, pineMat, sprigCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < sprigCount; i += 1) {
    const a = (i / sprigCount) * Math.PI * 2;
    const rad = 2.74 + (i % 2) * 0.12;
    dummy.position.set(Math.cos(a) * rad, baseY + 0.08 + (i % 3) * 0.026, Math.sin(a) * rad);
    dummy.rotation.set(Math.PI / 2 - 0.22, -a + (i % 2 === 0 ? 0.55 : -0.55), 0);
    dummy.scale.set(1.16, 1.0, 0.72);
    dummy.updateMatrix();
    sprigMesh.setMatrixAt(i, dummy.matrix);
  }
  sprigMesh.instanceMatrix.needsUpdate = true;
  visualGroup.add(sprigMesh);

  for (let i = 0; i < 28; i += 1) {
    const a = (i / 28) * Math.PI * 2;
    const r = 2.86;
    if (i % 2 === 0) {
      for (let b = 0; b < 3; b += 1) {
        const berry = new THREE.Mesh(new THREE.SphereGeometry(0.036, 7, 6), berryMat);
        berry.position.set(
          Math.cos(a + b * 0.035) * (r + (b % 2) * 0.045),
          baseY + 0.15 + (b === 1 ? 0.03 : 0),
          Math.sin(a + b * 0.035) * (r + (b % 2) * 0.045),
        );
        visualGroup.add(berry);
      }
    } else {
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.038, 7, 7), fairyBulbMat);
      bulb.position.set(Math.cos(a) * (r + 0.04), baseY + 0.17, Math.sin(a) * (r + 0.04));
      visualGroup.add(bulb);
    }
    if (i % 4 === 1) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.16, 7), coneMat);
      cone.position.set(Math.cos(a + 0.08) * (r + 0.1), baseY + 0.10, Math.sin(a + 0.08) * (r + 0.1));
      cone.rotation.set(1.2, a, 0.4);
      visualGroup.add(cone);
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
    const body = new THREE.Mesh(new THREE.CylinderGeometry(cr, cr * 1.04, ch, 14), mat);
    body.position.set(cx, cy + ch * 0.5, cz);
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.11, 8), flameMat);
    fl.position.set(cx, cy + ch + 0.06, cz);
    lanternFlames.push(fl);
    visualGroup.add(body, fl);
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
    visualGroup.add(ball);
  }

  const outerGifts: Array<[number, number, [number, number, number], number, string, string]> = [
    [-3.48, 0.18, [0.76, 0.60, 0.72], 0.35, '#922034', '#e0bc74'],
    [-2.86, -0.62, [0.64, 0.74, 0.62], -0.25, '#194538', '#e5c686'],
    [3.38, -0.35, [0.70, 0.56, 0.68], -0.4, '#214066', '#dfb872'],
    [3.88, 0.42, [0.56, 0.48, 0.56], 0.22, '#e2d7c3', '#9e2436'],
  ];
  for (const [gx, gz, sz, rot, wc, rc] of outerGifts) {
    const gift = createDecorGift(sz[0], sz[1], sz[2], wc, rc);
    gift.position.set(gx, snowY(gx, gz), gz);
    gift.rotation.y = rot;
    visualGroup.add(gift);
  }

  // 5. Realistic Botanical Snow-Flocked 3D Volumetric Pine Forest Ring (ZERO shiny traffic cones!)
  // Uses the same high-resolution 512x512 individual-needle snowy fir bough texture on 3D cross-arched
  // bough sprays — ALL 14 forest pines batched into 1 single InstancedMesh draw call!
  const { map: forestBoughMap, normalMap: forestBoughNormal } = createBotanicalPineBoughMaps(0.92);
  const forestBoughGeo = createVolumetricPineBoughGeometry(0.95, 1.22);
  const forestBoughMat = new THREE.MeshStandardMaterial({
    map: forestBoughMap,
    normalMap: forestBoughNormal,
    normalScale: new THREE.Vector2(0.7, 0.7),
    alphaTest: 0.36,
    side: THREE.DoubleSide,
    roughness: 0.86,
    metalness: 0.02,
  });
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#241610', roughness: 0.94 });
  const darkCoreMat = new THREE.MeshStandardMaterial({ color: '#081b15', roughness: 0.95 });

  // Harmoniously framed forest skyline (outside full 360° mobile & desktop camera orbit radius!)
  const treeCoords: Array<[number, number, number, number]> = [
    [-12.8, -14.0, 4.3, 1.1],
    [-9.2, -17.0, 3.6, 2.3],
    [-15.8, -10.8, 3.9, 3.5],
    [-6.6, -18.6, 2.9, 4.1],
    [12.6, -14.2, 4.4, 4.7],
    [9.2, -16.8, 3.5, 5.9],
    [15.8, -10.6, 4.0, 7.1],
    [6.8, -18.4, 3.0, 7.7],
    [-18.4, -4.4, 4.2, 8.3],
    [18.4, -4.6, 4.1, 9.5],
    [-18.8, 3.4, 3.7, 10.7],
    [18.8, 3.2, 3.8, 11.9],
    [-16.8, 11.4, 4.0, 13.1],
    [16.8, 11.2, 4.0, 14.3],
  ];

  const forestBoughMatrices: Array<{ mat: THREE.Matrix4; col: THREE.Color }> = [];
  const tiersPerTree = isMobile ? 11 : 15;
  const cForestDeep = new THREE.Color('#86a49d');
  const cForestSnow = new THREE.Color('#c8dced');
  const tmpTreeCol = new THREE.Color();

  for (const [tx, tz, sc, seed] of treeCoords) {
    const ty = snowY(tx, tz) - 0.06;
    const treeH = sc * 2.15;
    const baseR = sc * 0.56;

    // Furrowed trunk + slim evergreen inner shadow core (completely cloaked in feathery snow-flocked boughs!)
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055 * sc, 0.105 * sc, 0.58 * sc, 7),
      trunkMat,
    );
    trunk.position.set(tx, ty + 0.29 * sc, tz);
    visualGroup.add(trunk);

    const core = new THREE.Mesh(
      new THREE.ConeGeometry(baseR * 0.36, treeH * 0.76, 10),
      darkCoreMat,
    );
    core.position.set(tx, ty + 0.44 * sc + treeH * 0.38, tz);
    visualGroup.add(core);

    for (let rIdx = 0; rIdx < tiersPerTree; rIdx += 1) {
      const t = rIdx / (tiersPerTree - 1);
      const y = ty + 0.44 * sc + t * (treeH * 0.86);
      const rad = baseR * (1 - Math.pow(t, 0.88) * 0.88);
      const count = Math.max(5, Math.round((isMobile ? 10 : 14) * (1 - t * 0.62)));

      for (let b = 0; b < count; b += 1) {
        const s = seed * 31 + rIdx * 19 + b * 7;
        const a = (b / count) * Math.PI * 2 + rIdx * 0.62 + (hash2(s, 1) - 0.5) * 0.45;
        const rStart = rad * (0.16 + hash2(s, 2) * 0.28);
        const px = tx + Math.cos(a) * rStart;
        const pz = tz + Math.sin(a) * rStart;
        const py = y + (hash2(s, 3) - 0.5) * 0.20 * sc;

        const pitch = THREE.MathUtils.lerp(0.34, -0.34, Math.pow(t, 0.8)) + (hash2(s, 4) - 0.5) * 0.14;
        const roll = (hash2(s, 5) - 0.5) * 0.36;
        const lenS = THREE.MathUtils.lerp(1.58, 0.40, Math.pow(t, 0.85)) * (sc / 4.0) * (0.86 + hash2(s, 6) * 0.30);
        const widS = THREE.MathUtils.lerp(1.62, 0.48, Math.pow(t, 0.85)) * (sc / 4.0) * (0.88 + hash2(s, 7) * 0.26);

        dummy.position.set(px, py, pz);
        dummy.rotation.set(pitch, Math.atan2(Math.cos(a), Math.sin(a)), roll, 'YXZ');
        dummy.scale.set(widS, 1.0, lenS);
        dummy.updateMatrix();

        tmpTreeCol.copy(cForestDeep).lerp(cForestSnow, 0.28 + t * 0.46 + hash2(s, 8) * 0.22);
        forestBoughMatrices.push({ mat: dummy.matrix.clone(), col: tmpTreeCol.clone() });
      }
    }
  }

  const forestInst = new THREE.InstancedMesh(forestBoughGeo, forestBoughMat, forestBoughMatrices.length);
  forestBoughMatrices.forEach((item, i) => {
    forestInst.setMatrixAt(i, item.mat);
    forestInst.setColorAt(i, item.col);
  });
  forestInst.instanceMatrix.needsUpdate = true;
  if (forestInst.instanceColor) forestInst.instanceColor.needsUpdate = true;
  visualGroup.add(forestInst);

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
      forestBoughMap.dispose();
      forestBoughNormal.dispose();
      forestBoughGeo.dispose();
      forestBoughMat.dispose();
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
