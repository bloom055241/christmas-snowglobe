import * as THREE from 'three';
import { createBotanicalPineBoughMaps, createVolumetricPineBoughGeometry } from './christmasTree';
import { createHollyLeafGeometry, createSatinBowGeometry } from './craftGeometry';

export const CABIN_POSITION = new THREE.Vector3(0.9, 0.135, -0.32);
export const CABIN_ROTATION_Y = -0.52;
export const CABIN_INTERIOR_SCALE = 0.068;

export interface WinterVillage {
  group: THREE.Group;
  cabinGroup: THREE.Group;
  cabinPortalHit: THREE.Mesh;
  setDoorOpen: (progress: number) => void;
  setExteriorGlowFactor: (factor: number) => void;
  update: (elapsed: number, dt: number) => void;
  dispose: () => void;
}

function createSnowSparkleBump(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 650; i += 1) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 1 + Math.random() * 6;
    const v = 110 + Math.floor(Math.random() * 75);
    ctx.fillStyle = `rgba(${v}, ${v}, ${v}, 0.28)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 420; i += 1) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 1.5, 1.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function createCabinLogTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const logs = 9;
  const logH = 256 / logs;
  for (let i = 0; i < logs; i += 1) {
    const y = i * logH;
    const g = ctx.createLinearGradient(0, y, 0, y + logH);
    g.addColorStop(0, '#3e2517');
    g.addColorStop(0.32, '#72492f');
    g.addColorStop(0.68, '#5f3b25');
    g.addColorStop(1, '#2d190f');
    ctx.fillStyle = g;
    ctx.fillRect(0, y, 256, logH);
    ctx.fillStyle = 'rgba(20, 10, 5, 0.45)';
    ctx.fillRect(0, y + logH - 2, 256, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1.4);
  return tex;
}

function createVillageSnowman(
  snowMat: THREE.Material,
  crimsonMat: THREE.Material,
  darkMat: THREE.Material,
  barkMat: THREE.Material,
): THREE.Group {
  const sm = new THREE.Group();
  const body1 = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 14), snowMat);
  body1.position.y = 0.105;
  const body2 = new THREE.Mesh(new THREE.SphereGeometry(0.086, 16, 14), snowMat);
  body2.position.y = 0.255;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 12), snowMat);
  head.position.y = 0.375;

  // Cozy knitted crimson scarf + draped fringed tail
  const scarfRing = new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.017, 9, 18), crimsonMat);
  scarfRing.rotation.x = Math.PI / 2;
  scarfRing.position.y = 0.322;
  const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.095, 0.014), crimsonMat);
  scarfTail.position.set(0.046, 0.278, 0.062);
  scarfTail.rotation.z = 0.22;
  for (let f = -1; f <= 1; f += 1) {
    const fringe = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.022, 5), crimsonMat);
    fringe.position.set(0.056 + f * 0.008, 0.224, 0.064);
    fringe.rotation.z = 0.22;
    sm.add(fringe);
  }

  // Jaunty brushed black top hat with crimson ribbon band + holly sprig & berry
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.074, 0.01, 16), darkMat);
  brim.position.y = 0.428;
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.046, 0.082, 16), darkMat);
  crown.position.y = 0.472;
  const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.048, 0.018, 16), crimsonMat);
  hatBand.position.y = 0.442;
  const hollyMat = new THREE.MeshStandardMaterial({ color: '#175237', roughness: 0.4 });
  const hatLeaf = new THREE.Mesh(createHollyLeafGeometry(0.14), hollyMat);
  hatLeaf.position.set(0.042, 0.442, 0.034);
  hatLeaf.rotation.z = -0.7;
  const hatBerry = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 6), crimsonMat);
  hatBerry.position.set(0.042, 0.446, 0.04);

  // Orange carrot nose + coal eyes, smiling coal pebbles & rosy cheeks
  const carrotMat = new THREE.MeshStandardMaterial({ color: '#e66c22', roughness: 0.6 });
  const cheekMat = new THREE.MeshStandardMaterial({ color: '#e8958f', roughness: 0.85 });
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.058, 9), carrotMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 0.375, 0.074);

  for (const ex of [-0.022, 0.022]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 6, 6), darkMat);
    eye.position.set(ex, 0.394, 0.054);
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 6), cheekMat);
    cheek.scale.set(1, 0.65, 0.5);
    cheek.position.set(ex * 1.4, 0.365, 0.055);
    sm.add(eye, cheek);
  }
  for (let i = -2; i <= 2; i += 1) {
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.005, 5, 5), darkMat);
    dot.position.set(i * 0.012, 0.352 + Math.abs(i) * 0.004, 0.057 - Math.abs(i) * 0.003);
    sm.add(dot);
  }
  for (const by of [0.225, 0.275]) {
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.0095, 6, 6), darkMat);
    btn.position.set(0, by, 0.084);
    sm.add(btn);
  }

  // Forked curved organic twig arms (TubeGeometry!)
  for (const side of [-1, 1]) {
    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.074, 0.265, 0),
      new THREE.Vector3(side * 0.135, 0.295, 0.012),
      new THREE.Vector3(side * 0.175, 0.33, 0.02),
    ]);
    sm.add(new THREE.Mesh(new THREE.TubeGeometry(armCurve, 8, 0.006, 5, false), barkMat));
    const twig = new THREE.Mesh(new THREE.CylinderGeometry(0.0028, 0.004, 0.04, 5), barkMat);
    twig.position.set(side * 0.156, 0.34, 0.02);
    twig.rotation.z = side * -0.45;
    sm.add(twig);
  }

  sm.add(body1, body2, head, scarfRing, scarfTail, brim, crown, hatBand, hatLeaf, hatBerry, nose);
  return sm;
}

function createVictorianLamppost(
  ironMat: THREE.Material,
  crimsonMat: THREE.Material,
  wreathMat: THREE.Material,
  lanternGlassMat: THREE.Material,
  height = 0.88,
): { group: THREE.Group; light: THREE.PointLight } {
  const lampGroup = new THREE.Group();
  // Turned Victorian fluted lamppost column
  const colPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.074, 0),
    new THREE.Vector2(0.062, 0.08),
    new THREE.Vector2(0.044, 0.16),
    new THREE.Vector2(0.026, height - 0.16),
    new THREE.Vector2(0.048, height - 0.08),
    new THREE.Vector2(0.056, height - 0.02),
    new THREE.Vector2(0, height - 0.02),
  ];
  const column = new THREE.Mesh(new THREE.LatheGeometry(colPts, 10), ironMat);
  column.castShadow = true;

  // Miniature ladder-rest crossbar
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.16, 6), ironMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.y = height - 0.12;

  // Festive holly wreath + sculpted satin ribbon bow wrapped around the lamppost
  const miniWreath = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.014, 7, 14), wreathMat);
  miniWreath.position.set(0, height * 0.72, 0.028);
  const bow = new THREE.Mesh(createSatinBowGeometry(0.32), crimsonMat);
  bow.position.set(0, height * 0.67, 0.042);

  const lanternGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.042, 0.135, 6), lanternGlassMat);
  lanternGlass.position.y = height + 0.05;
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.003, 0.145, 5), ironMat);
    rib.position.set(Math.cos(a) * 0.052, height + 0.05, Math.sin(a) * 0.052);
    lampGroup.add(rib);
  }
  const lanternRoof = new THREE.Mesh(new THREE.ConeGeometry(0.092, 0.075, 6), ironMat);
  lanternRoof.position.y = height + 0.15;
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), ironMat);
  finial.position.y = height + 0.195;

  const light = new THREE.PointLight('#ffc878', 0.88, 2.5, 2.1);
  light.position.set(0, height + 0.05, 0);
  lampGroup.add(column, bar, miniWreath, bow, lanternGlass, lanternRoof, finial, light);
  return { group: lampGroup, light };
}

export function createWinterVillage(): WinterVillage {
  const group = new THREE.Group();
  group.name = 'OutdoorWinterVillage';

  // Shared materials for crisp fairytale detail at lean mobile draw-call count
  const snowBump = createSnowSparkleBump();
  const cabinLogTex = createCabinLogTexture();

  const snowMat = new THREE.MeshStandardMaterial({
    color: '#b8cbe0',
    roughness: 0.78,
    metalness: 0.03,
    bumpMap: snowBump,
    bumpScale: 0.018,
  });
  const roofSnowMat = new THREE.MeshStandardMaterial({ color: '#ccdcf0', roughness: 0.74, metalness: 0.03 });
  const timberMat = new THREE.MeshStandardMaterial({ map: cabinLogTex, roughness: 0.78, metalness: 0.04 });
  const darkBeamMat = new THREE.MeshStandardMaterial({ color: '#2b1910', roughness: 0.84 });
  const barkMat = new THREE.MeshStandardMaterial({ color: '#3b2418', roughness: 0.92 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#174032', roughness: 0.82 });
  const stoneWallMat = new THREE.MeshStandardMaterial({ color: '#61656e', roughness: 0.9 });
  const brassMat = new THREE.MeshStandardMaterial({ color: '#dfb872', roughness: 0.24, metalness: 0.9 });
  const ironMat = new THREE.MeshStandardMaterial({ color: '#1a1f26', roughness: 0.46, metalness: 0.78 });
  const crimsonMat = new THREE.MeshStandardMaterial({ color: '#a82238', roughness: 0.45, metalness: 0.1 });
  const shutterGreenMat = new THREE.MeshStandardMaterial({ color: '#194737', roughness: 0.62 });
  const wreathMat = new THREE.MeshStandardMaterial({ color: '#1a5138', roughness: 0.76 });
  const warmBulbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe09a').multiplyScalar(1.75) });
  const icicleMat = new THREE.MeshPhysicalMaterial({
    color: '#dff2ff',
    roughness: 0.08,
    metalness: 0.05,
    transparent: true,
    opacity: 0.76,
    clearcoat: 1.0,
  });
  const windowGlowMat = new THREE.MeshStandardMaterial({
    color: '#ffdf9e',
    emissive: '#ffaa44',
    emissiveIntensity: 1.9,
    roughness: 0.18,
  });
  const lanternGlassMat = new THREE.MeshStandardMaterial({
    color: '#fff1cc',
    emissive: '#ffbe66',
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });

  // 1. Subdivided Sculpted Snowy Meadow Disc (level sunken pad under the cabin so snow NEVER clips indoors!)
  const rings = 22;
  const segs = 64;
  const maxRadius = 2.25;
  const vertices: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const cosInv = Math.cos(-CABIN_ROTATION_Y);
  const sinInv = Math.sin(-CABIN_ROTATION_Y);

  const sampleSnowHeight = (x: number, z: number): number => {
    const r = Math.hypot(x, z);
    const normR = Math.min(1, r / maxRadius);
    const dome = 0.04 + (1 - normR * normR) * 0.12;
    const drift = Math.sin(x * 1.9 + 0.5) * Math.cos(z * 1.7 - 0.3) * 0.028 * (1 - normR * 0.7);
    let h = dome + drift;

    const dx = x - CABIN_POSITION.x;
    const dz = z - CABIN_POSITION.z;
    const lx = dx * cosInv - dz * sinInv;
    const lz = dx * sinInv + dz * cosInv;
    const bx = Math.max(0, Math.abs(lx) - 0.46);
    const bz = Math.max(0, Math.abs(lz) - 0.38);
    const edgeDist = Math.hypot(bx, bz);
    const padBlend = 1 - THREE.MathUtils.smoothstep(edgeDist, 0.0, 0.28);
    h = THREE.MathUtils.lerp(h, 0.085, padBlend);
    return h;
  };

  vertices.push(0, sampleSnowHeight(0, 0), 0);
  uvs.push(0.5, 0.5);

  for (let ring = 1; ring <= rings; ring += 1) {
    const rad = (ring / rings) * maxRadius;
    for (let s = 0; s < segs; s += 1) {
      const a = (s / segs) * Math.PI * 2;
      const x = Math.cos(a) * rad;
      const z = Math.sin(a) * rad;
      vertices.push(x, sampleSnowHeight(x, z), z);
      uvs.push(0.5 + x / (maxRadius * 2), 0.5 + z / (maxRadius * 2));
    }
  }

  for (let s = 0; s < segs; s += 1) {
    const next = (s + 1) % segs;
    indices.push(0, 1 + next, 1 + s);
  }
  for (let ring = 1; ring < rings; ring += 1) {
    const r0 = 1 + (ring - 1) * segs;
    const r1 = 1 + ring * segs;
    for (let s = 0; s < segs; s += 1) {
      const next = (s + 1) % segs;
      indices.push(r0 + s, r0 + next, r1 + next);
      indices.push(r0 + s, r1 + next, r1 + s);
    }
  }

  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  snowGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  snowGeo.setIndex(indices);
  snowGeo.computeVertexNormals();

  const snowMeadow = new THREE.Mesh(snowGeo, snowMat);
  snowMeadow.receiveShadow = true;
  group.add(snowMeadow);

  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(maxRadius, maxRadius + 0.02, 0.14, 64, 1, true), snowMat);
  skirt.position.y = -0.025;
  group.add(skirt);

  // 2. Winding Cobblestone Stepping Path + Striped Candy-Cane Border Stakes leading to the Cabin Porch!
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#7f8a98', roughness: 0.86, metalness: 0.05 });
  const pathPoints: Array<[number, number]> = [
    [-0.12, 1.56],
    [0.06, 1.32],
    [0.24, 1.04],
    [0.4, 0.76],
    [0.54, 0.48],
    [0.64, 0.22],
  ];
  for (const [sx, sz] of pathPoints) {
    const sy = sampleSnowHeight(sx, sz) + 0.008;
    const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.125, 0.032, 7), stoneMat);
    stone.position.set(sx, sy, sz);
    stone.scale.set(1.22, 1, 0.84);
    stone.rotation.y = sx * 3.1;
    stone.receiveShadow = true;
    group.add(stone);
  }

  // Miniature Candy-Cane Stakes flanking the stepping-stone path
  const whiteMat = new THREE.MeshStandardMaterial({ color: '#f5f2eb', roughness: 0.45 });
  const caneCoords: Array<[number, number, number]> = [
    [-0.08, 1.05, 0.4],
    [0.52, 1.08, -0.5],
    [0.18, 0.56, 0.3],
    [0.78, 0.62, -0.4],
  ];
  for (const [cx, cz, ry] of caneCoords) {
    const cane = new THREE.Group();
    const cy = sampleSnowHeight(cx, cz);
    cane.position.set(cx, cy, cz);
    cane.rotation.y = ry;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.15, 8), crimsonMat);
    stem.position.y = 0.075;
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.045, 8), whiteMat);
    stripe.position.y = 0.075;
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.011, 6, 12, Math.PI), crimsonMat);
    hook.position.set(0.024, 0.15, 0);
    cane.add(stem, stripe, hook);
    group.add(cane);
  }

  // 3. Real Hollowed Fairytale Alpine Timber Cabin (physically encloses the live 360° 3D Chalet!)
  const cabinGroup = new THREE.Group();
  cabinGroup.name = 'UnifiedAlpineCabin';
  cabinGroup.position.copy(CABIN_POSITION);
  cabinGroup.rotation.y = CABIN_ROTATION_Y;

  const plinthBase = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.07, 0.88), stoneWallMat);
  plinthBase.position.set(0, -0.036, 0);
  plinthBase.receiveShadow = true;
  cabinGroup.add(plinthBase);

  const wallT = 0.032;

  // Front Wall (+Z = +0.414) with REAL central doorway cutout (x: -0.13..+0.13, y: 0..0.34)
  const frontLeft = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.54, wallT), timberMat);
  frontLeft.position.set(-0.325, 0.27, 0.414);
  frontLeft.castShadow = true;
  frontLeft.receiveShadow = true;

  const frontRight = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.54, wallT), timberMat);
  frontRight.position.set(0.325, 0.27, 0.414);
  frontRight.castShadow = true;
  frontRight.receiveShadow = true;

  const frontTransom = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.2, wallT), timberMat);
  frontTransom.position.set(0, 0.44, 0.414);
  frontTransom.castShadow = true;

  const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.35, 0.05), darkBeamMat);
  frameL.position.set(-0.132, 0.175, 0.418);
  const frameR = frameL.clone();
  frameR.position.x = 0.132;
  const frameTop = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.026, 0.05), darkBeamMat);
  frameTop.position.set(0, 0.345, 0.418);
  cabinGroup.add(frontLeft, frontRight, frontTransom, frameL, frameR, frameTop);

  // Rear Wall (-Z = -0.414) aligned cleanly to the Chalet's 3-Bay Panoramic Window!
  const rearLeft = new THREE.Mesh(new THREE.BoxGeometry(0.632, 0.54, wallT), timberMat);
  rearLeft.position.set(-0.204, 0.27, -0.414);
  rearLeft.castShadow = true;
  const rearRight = new THREE.Mesh(new THREE.BoxGeometry(0.176, 0.54, wallT), timberMat);
  rearRight.position.set(0.432, 0.27, -0.414);
  rearRight.castShadow = true;
  const rearBelowWin = new THREE.Mesh(new THREE.BoxGeometry(0.232, 0.098, wallT), timberMat);
  rearBelowWin.position.set(0.228, 0.049, -0.414);
  const rearAboveWin = new THREE.Mesh(new THREE.BoxGeometry(0.232, 0.275, wallT), timberMat);
  rearAboveWin.position.set(0.228, 0.4025, -0.414);
  cabinGroup.add(rearLeft, rearRight, rearBelowWin, rearAboveWin);

  // Side Exterior Walls
  const sideLeft = new THREE.Mesh(new THREE.BoxGeometry(wallT, 0.54, 0.86), timberMat);
  sideLeft.position.set(-0.504, 0.27, 0);
  sideLeft.castShadow = true;
  sideLeft.receiveShadow = true;
  const sideRight = new THREE.Mesh(new THREE.BoxGeometry(wallT, 0.54, 0.86), timberMat);
  sideRight.position.set(0.504, 0.27, 0);
  sideRight.castShadow = true;
  sideRight.receiveShadow = true;
  cabinGroup.add(sideLeft, sideRight);

  // Corner timber log posts + interlocking protruding notched log ends!
  for (const [px, pz] of [
    [-0.505, -0.415],
    [0.505, -0.415],
    [-0.505, 0.415],
    [0.505, 0.415],
  ]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.56, 0.058), darkBeamMat);
    post.position.set(px, 0.28, pz);
    cabinGroup.add(post);

    const xSign = px < 0 ? -1 : 1;
    const zSign = pz < 0 ? -1 : 1;
    for (let r = 0; r < 6; r += 1) {
      const ly = 0.055 + r * 0.086;
      const logX = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.11, 7), timberMat);
      logX.rotation.z = Math.PI / 2;
      logX.position.set(px + xSign * 0.036, ly, pz);
      const logZ = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.11, 7), timberMat);
      logZ.rotation.x = Math.PI / 2;
      logZ.position.set(px, ly + 0.04, pz + zSign * 0.036);
      cabinGroup.add(logX, logZ);
    }
  }

  // Stone Porch Step + Stacked Firewood Pile + Doorstep Gift + Miniature Brass Porch Sconce!
  const porchStep = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.036, 0.16), stoneWallMat);
  porchStep.position.set(0, 0.018, 0.495);
  cabinGroup.add(porchStep);

  // Stacked miniature firewood pile tucked neatly against front-right cabin base
  for (let row = 0; row < 2; row += 1) {
    for (let l = 0; l < 3 - row; l += 1) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.11, 7), barkMat);
      log.rotation.z = Math.PI / 2;
      log.position.set(0.32, 0.025 + row * 0.036, 0.465 + (l - (1 - row * 0.5)) * 0.044);
      cabinGroup.add(log);
    }
  }
  // Tiny crimson-and-gold parcel waiting on the cabin doorstep
  const doorstepGift = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.065, 0.075), crimsonMat);
  doorstepGift.position.set(-0.22, 0.035, 0.485);
  doorstepGift.rotation.y = 0.25;
  const dgRibbon = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 0.018), brassMat);
  doorstepGift.add(dgRibbon);
  cabinGroup.add(doorstepGift);

  // Warm glowing brass porch wall lantern right above the oak door
  const porchLamp = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), warmBulbMat);
  porchLamp.position.set(0.165, 0.34, 0.452);
  const porchCap = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.028, 6), ironMat);
  porchCap.position.set(0.165, 0.372, 0.452);
  cabinGroup.add(porchLamp, porchCap);

  // Hinged Swinging Oak Front Door with Miniature Evergreen Wreath & Brass Knob
  const doorPivot = new THREE.Group();
  doorPivot.position.set(-0.125, 0.0, 0.422);

  const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.335, 0.024), darkBeamMat);
  doorLeaf.position.set(0.125, 0.168, 0);
  doorLeaf.castShadow = true;
  doorPivot.add(doorLeaf);

  // Recessed timber plank trim & curved brass door handle
  for (const px of [0.068, 0.125, 0.182]) {
    const plankSeam = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.29, 0.027), ironMat);
    plankSeam.position.set(px, 0.168, 0.002);
    doorPivot.add(plankSeam);
  }
  const doorKnob = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 8), brassMat);
  doorKnob.position.set(0.215, 0.155, 0.018);
  doorPivot.add(doorKnob);

  const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.015, 8, 16), wreathMat);
  wreath.position.set(0.125, 0.225, 0.02);
  const wreathBow = new THREE.Mesh(createSatinBowGeometry(0.28), crimsonMat);
  wreathBow.position.set(0.125, 0.18, 0.032);
  doorPivot.add(wreath, wreathBow);
  cabinGroup.add(doorPivot);

  // Gable Front/Back Roof Core + Thick Pitched Snow-Laden Roof Slopes + Eave Fairy Lights & Crystal Icicles!
  const gableGeo = new THREE.ConeGeometry(0.62, 0.42, 4);
  gableGeo.rotateY(Math.PI / 4);
  const gableCore = new THREE.Mesh(gableGeo, timberMat);
  gableCore.scale.set(1.24, 1, 1.02);
  gableCore.position.y = 0.75;
  cabinGroup.add(gableCore);

  const roofSlabGeo = new THREE.BoxGeometry(1.22, 0.085, 0.64);
  const roofLeft = new THREE.Mesh(roofSlabGeo, roofSnowMat);
  roofLeft.position.set(0, 0.75, 0.25);
  roofLeft.rotation.x = 0.65;
  roofLeft.castShadow = true;
  roofLeft.receiveShadow = true;

  const roofRight = new THREE.Mesh(roofSlabGeo, roofSnowMat);
  roofRight.position.set(0, 0.75, -0.25);
  roofRight.rotation.x = -0.65;
  roofRight.castShadow = true;
  roofRight.receiveShadow = true;
  cabinGroup.add(roofLeft, roofRight);

  const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.22, 10), roofSnowMat);
  ridge.rotation.z = Math.PI / 2;
  ridge.position.set(0, 0.95, 0);
  cabinGroup.add(ridge);

  // Warm Golden Eave Fairy Lights + Translucent Crystal Icicles hanging cleanly along front & back eaves!
  for (let i = 0; i < 11; i += 1) {
    const t = i / 10;
    const ex = (t - 0.5) * 1.14;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 6), warmBulbMat);
    bulb.position.set(ex, 0.545, 0.505);
    cabinGroup.add(bulb);

    if (i % 2 === 0) {
      const icicleH = 0.055 + (i % 3) * 0.022;
      const icicle = new THREE.Mesh(new THREE.ConeGeometry(0.01, icicleH, 5), icicleMat);
      icicle.rotation.x = Math.PI;
      icicle.position.set(ex + 0.03, 0.525 - icicleH * 0.5, 0.505);
      cabinGroup.add(icicle);
    }
  }

  // Stone Chimney aligned above the indoor stone fireplace
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.44, 0.18), stoneWallMat);
  chimney.position.set(-0.08, 0.92, -0.2);
  chimney.castShadow = true;
  const chimneyRim = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.22), roofSnowMat);
  chimneyRim.position.set(-0.08, 1.14, -0.2);
  cabinGroup.add(chimney, chimneyRim);

  // Warm Glowing Mullioned Exterior Windows with Forest-Green Shutters & Snow Window-Boxes!
  const makeWindow = (w: number, h: number, withShutters: boolean) => {
    const winGroup = new THREE.Group();
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), windowGlowMat);
    const fTop = new THREE.Mesh(new THREE.BoxGeometry(w + 0.036, 0.022, 0.028), darkBeamMat);
    fTop.position.y = h / 2;
    const fBot = fTop.clone();
    fBot.position.y = -h / 2;
    const mV = new THREE.Mesh(new THREE.BoxGeometry(0.016, h, 0.02), darkBeamMat);
    const mH = new THREE.Mesh(new THREE.BoxGeometry(w, 0.016, 0.02), darkBeamMat);
    winGroup.add(pane, fTop, fBot, mV, mH);

    if (withShutters) {
      for (const sx of [-1, 1]) {
        const sh = new THREE.Mesh(new THREE.BoxGeometry(0.044, h + 0.01, 0.016), shutterGreenMat);
        sh.position.set(sx * (w * 0.5 + 0.034), 0, 0.008);
        winGroup.add(sh);
      }
      const sillSnow = new THREE.Mesh(new THREE.BoxGeometry(w + 0.05, 0.026, 0.042), roofSnowMat);
      sillSnow.position.set(0, -h * 0.5 - 0.012, 0.016);
      winGroup.add(sillSnow);
    }
    return winGroup;
  };

  const frontWinL = makeWindow(0.17, 0.17, true);
  frontWinL.position.set(-0.32, 0.27, 0.436);
  const frontWinR = makeWindow(0.17, 0.17, true);
  frontWinR.position.set(0.32, 0.27, 0.436);
  const sideWin = makeWindow(0.22, 0.19, true);
  sideWin.position.set(-0.524, 0.27, 0);
  sideWin.rotation.y = -Math.PI / 2;
  cabinGroup.add(frontWinL, frontWinR, sideWin);

  const cabinLight = new THREE.PointLight('#ffaa4c', 1.35, 3.4, 2.0);
  cabinLight.position.set(0.0, 0.3, 0.64);
  cabinGroup.add(cabinLight);

  const cabinPortalHit = new THREE.Mesh(
    new THREE.BoxGeometry(1.22, 1.15, 1.08),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  cabinPortalHit.position.set(0, 0.5, 0.04);
  cabinPortalHit.layers.enable(1);
  cabinPortalHit.userData = { pickType: 'enter-cabin', realm: 'outdoor' };
  cabinGroup.add(cabinPortalHit);

  // 4. Procedural GLSL Rising Chimney Smoke Puffs
  const smokeCount = 26;
  const smokeOffsets = new Float32Array(smokeCount);
  const smokePositions = new Float32Array(smokeCount * 3);
  for (let i = 0; i < smokeCount; i += 1) {
    smokeOffsets[i] = i / smokeCount;
    smokePositions[i * 3] = -0.08;
    smokePositions[i * 3 + 1] = 1.18;
    smokePositions[i * 3 + 2] = -0.2;
  }
  const smokeGeo = new THREE.BufferGeometry();
  smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokePositions, 3));
  smokeGeo.setAttribute('aOffset', new THREE.BufferAttribute(smokeOffsets, 1));

  const smokeUniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
  };
  const smokeMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: smokeUniforms,
    vertexShader: /* glsl */ `
      attribute float aOffset;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vLife;
      void main() {
        float life = fract(aOffset + uTime * 0.16);
        vLife = life;
        vec3 p = position;
        p.y += life * 0.92;
        p.x += sin(life * 5.2 + uTime * 0.9) * 0.08 * life - life * 0.1;
        p.z += cos(life * 4.4 + uTime * 0.7) * 0.07 * life;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = (8.0 + life * 24.0) * uPixelRatio * (5.8 / max(1.0, -mv.z));
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vLife;
      void main() {
        float r = length(gl_PointCoord - 0.5);
        if (r > 0.5) discard;
        float puff = smoothstep(0.5, 0.06, r);
        float fade = smoothstep(0.0, 0.16, vLife) * smoothstep(1.0, 0.35, vLife);
        gl_FragColor = vec4(vec3(0.76, 0.82, 0.9), puff * fade * 0.24);
      }
    `,
  });
  const smoke = new THREE.Points(smokeGeo, smokeMat);
  smoke.renderOrder = 14;
  cabinGroup.add(smoke);
  group.add(cabinGroup);

  // 5. Two Festive Victorian Cast-Iron Lampposts with Holly Wreaths!
  const mainLamp = createVictorianLamppost(ironMat, crimsonMat, wreathMat, lanternGlassMat, 0.88);
  mainLamp.group.position.set(0.24, sampleSnowHeight(0.24, 0.94) - 0.01, 0.94);
  group.add(mainLamp.group);

  const sideLamp = createVictorianLamppost(ironMat, crimsonMat, wreathMat, lanternGlassMat, 0.76);
  sideLamp.group.position.set(1.42, sampleSnowHeight(1.42, 0.62) - 0.01, 0.62);
  sideLamp.group.rotation.y = -0.6;
  group.add(sideLamp.group);

  // 6. Charming Classic Snowman waving beside the front walkway!
  const snowman = createVillageSnowman(roofSnowMat, crimsonMat, ironMat, barkMat);
  snowman.position.set(-0.18, sampleSnowHeight(-0.18, 1.24) - 0.01, 1.24);
  snowman.rotation.y = 0.32;
  group.add(snowman);

  // 7. Reflective Frozen Midnight-Ice Pond & Miniature Arched Timber Footbridge!
  const pondX = -0.82;
  const pondZ = 1.36;
  const pondY = sampleSnowHeight(pondX, pondZ) + 0.006;
  const pondIceMat = new THREE.MeshPhysicalMaterial({
    color: '#2c5476',
    roughness: 0.09,
    metalness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const pondDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.012, 24), pondIceMat);
  pondDisc.scale.set(1.24, 1, 0.72);
  pondDisc.position.set(pondX, pondY, pondZ);
  pondDisc.rotation.y = 0.35;
  group.add(pondDisc);

  // Frosted snow stones rimming the frozen pond
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    const rx = Math.cos(a) * 0.50;
    const rz = Math.sin(a) * 0.29;
    const cosR = Math.cos(0.35);
    const sinR = Math.sin(0.35);
    const mound = new THREE.Mesh(new THREE.SphereGeometry(0.055 + (i % 3) * 0.016, 8, 6), roofSnowMat);
    mound.scale.set(1.3, 0.48, 1.0);
    mound.position.set(pondX + rx * cosR + rz * sinR, pondY + 0.012, pondZ - rx * sinR + rz * cosR);
    group.add(mound);
  }

  // Miniature Arched Timber Footbridge spanning the ice pond!
  const bridge = new THREE.Group();
  bridge.position.set(pondX, pondY + 0.01, pondZ);
  bridge.rotation.y = 0.35;
  for (let s = -3; s <= 3; s += 1) {
    const u = s / 3;
    const archY = 0.075 * (1 - u * u);
    const plank = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.018, 0.24), darkBeamMat);
    plank.position.set(u * 0.28, archY + 0.02, 0);
    plank.rotation.z = -u * 0.26;
    bridge.add(plank);
  }
  for (const bz of [-0.115, 0.115]) {
    for (const bx of [-0.26, 0, 0.26]) {
      const archY = bx === 0 ? 0.075 : 0.015;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.13, 6), darkBeamMat);
      post.position.set(bx, archY + 0.075, bz);
      const capSnow = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), roofSnowMat);
      capSnow.position.set(bx, archY + 0.145, bz);
      bridge.add(post, capSnow);
    }
    const railCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.27, 0.14, bz),
      new THREE.Vector3(0, 0.21, bz),
      new THREE.Vector3(0.27, 0.14, bz),
    ]);
    const rail = new THREE.Mesh(new THREE.TubeGeometry(railCurve, 12, 0.01, 6, false), darkBeamMat);
    bridge.add(rail);
  }
  group.add(bridge);

  // 8. Snow-Dusted Miniature Park Bench + Winding Split-Rail Fence Draped with Warm Fairy Lights!
  const bench = new THREE.Group();
  const benchX = 0.64;
  const benchZ = 1.44;
  bench.position.set(benchX, sampleSnowHeight(benchX, benchZ), benchZ);
  bench.rotation.y = -0.35;
  const bSeat = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.02, 0.12), darkBeamMat);
  bSeat.position.y = 0.085;
  const bBack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.02), darkBeamMat);
  bBack.position.set(0, 0.15, -0.055);
  bBack.rotation.x = -0.15;
  const bSnow = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.022, 0.1), roofSnowMat);
  bSnow.position.set(0, 0.102, 0);
  for (const lx of [-0.12, 0.12]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.09, 0.11), ironMat);
    leg.position.set(lx, 0.045, 0);
    bench.add(leg);
  }
  bench.add(bSeat, bBack, bSnow);
  group.add(bench);

  // Curved Rustic Split-Rail Fence segments with glowing micro fairy bulbs along the snowy village edge!
  const buildFenceArc = (startAngle: number, endAngle: number, posts: number, rad = 1.92) => {
    const postPositions: THREE.Vector3[] = [];
    for (let i = 0; i < posts; i += 1) {
      const a = THREE.MathUtils.lerp(startAngle, endAngle, i / (posts - 1));
      const fx = Math.cos(a) * rad;
      const fz = Math.sin(a) * rad;
      const fy = sampleSnowHeight(fx, fz);
      postPositions.push(new THREE.Vector3(fx, fy, fz));

      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.21, 7), darkBeamMat);
      post.position.set(fx, fy + 0.1, fz);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.024, 6, 6), roofSnowMat);
      cap.position.set(fx, fy + 0.21, fz);
      group.add(post, cap);

      if (i > 0) {
        const prev = postPositions[i - 1];
        const curr = postPositions[i];
        const len = prev.distanceTo(curr);
        const mid = prev.clone().add(curr).multiplyScalar(0.5);
        const yaw = Math.atan2(curr.x - prev.x, curr.z - prev.z);
        for (const rh of [0.08, 0.155]) {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.02, len), darkBeamMat);
          rail.position.set(mid.x, mid.y + rh, mid.z);
          rail.rotation.y = yaw;
          group.add(rail);
        }
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 6), warmBulbMat);
        bulb.position.set(mid.x, mid.y + 0.14, mid.z);
        group.add(bulb);
      }
    }
  };
  buildFenceArc(0.28, 1.05, 5, 1.88);
  buildFenceArc(2.35, 3.25, 5, 1.92);

  // 9. Botanical Snow-Flocked Mini-Pines (ALL 6 batched into 1 InstancedMesh of 5-spray volumetric boughs!)
  const miniPineMaps = createBotanicalPineBoughMaps(0.88, false);
  const miniBoughGeo = createVolumetricPineBoughGeometry(0.22, 0.28);
  const miniBoughMat = new THREE.MeshStandardMaterial({
    map: miniPineMaps.map,
    normalMap: miniPineMaps.normalMap,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughnessMap: miniPineMaps.roughnessMap,
    vertexColors: true,
    alphaTest: 0.36,
    side: THREE.DoubleSide,
    roughness: 0.82,
  });

  const pinePlacements: Array<[number, number, number, boolean]> = [
    [-1.48, -0.78, 1.08, true],
    [-1.12, -1.28, 0.86, false],
    [-0.12, -1.46, 0.94, true],
    [1.64, 0.44, 0.82, true],
    [-1.56, 0.22, 0.76, false],
    [1.22, 1.22, 0.64, true],
  ];

  const miniBoughEntries: Array<{ mat: THREE.Matrix4; col: THREE.Color }> = [];
  const mpDummy = new THREE.Object3D();
  const cMiniDeep = new THREE.Color('#8cae9e');
  const cMiniSnow = new THREE.Color('#cfe0f0');
  const mpCol = new THREE.Color();

  pinePlacements.forEach(([px, pz, s, dec], pIdx) => {
    const py = sampleSnowHeight(px, pz) - 0.01;
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026 * s, 0.052 * s, 0.22 * s, 7),
      barkMat,
    );
    trunk.position.set(px, py + 0.1 * s, pz);
    group.add(trunk);

    const core = new THREE.Mesh(
      new THREE.ConeGeometry(0.11 * s, 0.72 * s, 8),
      leafMat,
    );
    core.position.set(px, py + 0.44 * s, pz);
    group.add(core);

    const rings = 7;
    for (let r = 0; r < rings; r += 1) {
      const t = r / (rings - 1);
      const y = py + (0.19 + t * 0.68) * s;
      const rad = (0.28 - t * 0.23) * s;
      const cnt = Math.max(4, Math.round(7 * (1 - t * 0.45)));
      for (let b = 0; b < cnt; b += 1) {
        const a = (b / cnt) * Math.PI * 2 + r * 0.65 + pIdx * 0.4;
        mpDummy.position.set(px + Math.cos(a) * rad * 0.26, y, pz + Math.sin(a) * rad * 0.26);
        mpDummy.rotation.set(
          THREE.MathUtils.lerp(0.28, -0.32, t),
          Math.atan2(Math.cos(a), Math.sin(a)),
          0,
          'YXZ',
        );
        const sc = s * THREE.MathUtils.lerp(1.18, 0.42, t);
        mpDummy.scale.set(sc, sc * 0.9, sc);
        mpDummy.updateMatrix();
        mpCol.copy(cMiniDeep).lerp(cMiniSnow, 0.25 + t * 0.55);
        miniBoughEntries.push({ mat: mpDummy.matrix.clone(), col: mpCol.clone() });
      }

      if (dec && r < 4) {
        const ba = r * 1.9 + pIdx;
        const dot = new THREE.Mesh(new THREE.SphereGeometry(0.015 * s, 6, 6), warmBulbMat);
        dot.position.set(px + Math.cos(ba) * rad * 0.92, y - 0.02 * s, pz + Math.sin(ba) * rad * 0.92);
        group.add(dot);
      }
    }
  });
  const miniBoughInst = new THREE.InstancedMesh(miniBoughGeo, miniBoughMat, miniBoughEntries.length);
  miniBoughEntries.forEach((e, i) => {
    miniBoughInst.setMatrixAt(i, e.mat);
    miniBoughInst.setColorAt(i, e.col);
  });
  miniBoughInst.instanceMatrix.needsUpdate = true;
  if (miniBoughInst.instanceColor) miniBoughInst.instanceColor.needsUpdate = true;
  group.add(miniBoughInst);

  // 10. Festive Curved-Runner Wooden Sled stacked with miniature tied Christmas gifts!
  const sled = new THREE.Group();
  const sledX = -1.24;
  const sledZ = 0.86;
  sled.position.set(sledX, sampleSnowHeight(sledX, sledZ) + 0.005, sledZ);
  sled.rotation.y = 0.58;
  const runnerMat = new THREE.MeshStandardMaterial({ color: '#cfd7e0', roughness: 0.26, metalness: 0.86 });

  // Slatted wooden sled deck
  for (let i = -2; i <= 2; i += 1) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.016, 0.032), crimsonMat);
    slat.position.set(-0.01, 0.06, i * 0.042);
    sled.add(slat);
  }
  for (const zOff of [-0.082, 0.082]) {
    const rCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.21, 0.018, zOff),
      new THREE.Vector3(0.14, 0.012, zOff),
      new THREE.Vector3(0.22, 0.04, zOff),
      new THREE.Vector3(0.24, 0.085, zOff),
      new THREE.Vector3(0.2, 0.1, zOff),
    ]);
    sled.add(new THREE.Mesh(new THREE.TubeGeometry(rCurve, 14, 0.009, 6, false), runnerMat));
    for (const sx of [-0.12, 0.1]) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.048, 5), darkBeamMat);
      strut.position.set(sx, 0.036, zOff);
      sled.add(strut);
    }
  }
  // Two miniature gifts tucked snugly onto the wooden sled with tiny bows
  const sg1 = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.11), shutterGreenMat);
  sg1.position.set(-0.06, 0.115, 0);
  sg1.rotation.y = 0.18;
  sg1.add(new THREE.Mesh(new THREE.BoxGeometry(0.116, 0.096, 0.022), brassMat));
  const sg1Bow = new THREE.Mesh(createSatinBowGeometry(0.28), brassMat);
  sg1Bow.position.y = 0.052;
  sg1Bow.rotation.x = -Math.PI * 0.4;
  sg1.add(sg1Bow);
  const sg2 = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.075, 0.09), whiteMat);
  sg2.position.set(0.08, 0.106, 0.01);
  sg2.rotation.y = -0.22;
  sg2.add(new THREE.Mesh(new THREE.BoxGeometry(0.096, 0.08, 0.02), crimsonMat));
  const sg2Bow = new THREE.Mesh(createSatinBowGeometry(0.24), crimsonMat);
  sg2Bow.position.y = 0.042;
  sg2Bow.rotation.x = -Math.PI * 0.4;
  sg2.add(sg2Bow);
  sled.add(sg1, sg2);
  group.add(sled);

  let exteriorGlowFactor = 1.0;

  return {
    group,
    cabinGroup,
    cabinPortalHit,
    setDoorOpen(progress: number) {
      const p = THREE.MathUtils.clamp(progress, 0, 1);
      doorPivot.rotation.y = -p * 2.1;
    },
    setExteriorGlowFactor(factor: number) {
      exteriorGlowFactor = THREE.MathUtils.clamp(factor, 0, 1);
    },
    update(elapsed: number, _dt: number) {
      smokeUniforms.uTime.value = elapsed;
      const flicker =
        1.32 +
        Math.sin(elapsed * 4.4) * 0.09 +
        Math.cos(elapsed * 2.9) * 0.06;
      cabinLight.intensity = flicker * exteriorGlowFactor;
      windowGlowMat.emissiveIntensity = (1.8 + (flicker - 1.32) * 0.5) * (0.45 + 0.55 * exteriorGlowFactor);
      mainLamp.light.intensity = (0.9 + Math.sin(elapsed * 2.1) * 0.05) * exteriorGlowFactor;
      sideLamp.light.intensity = (0.72 + Math.cos(elapsed * 1.9) * 0.05) * exteriorGlowFactor;
    },
    dispose() {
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
      snowBump.dispose();
      cabinLogTex.dispose();
      miniPineMaps.map.dispose();
      miniPineMaps.normalMap.dispose();
      miniPineMaps.roughnessMap.dispose();
      miniBoughGeo.dispose();
      miniBoughMat.dispose();
    },
  };
}
