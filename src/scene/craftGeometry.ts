import * as THREE from 'three';

function mergeGeometriesSimple(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalVerts = 0;
  let hasUv = false;
  let hasColor = false;
  for (const p of parts) {
    totalVerts += p.attributes.position.count;
    if (p.attributes.uv) hasUv = true;
    if (p.attributes.color) hasColor = true;
  }

  const pos = new Float32Array(totalVerts * 3);
  const norm = new Float32Array(totalVerts * 3);
  const uv = hasUv ? new Float32Array(totalVerts * 2) : null;
  const col = hasColor ? new Float32Array(totalVerts * 3) : null;

  let offset = 0;
  for (const p of parts) {
    const n = p.attributes.position.count;
    pos.set(p.attributes.position.array as Float32Array, offset * 3);
    if (!p.attributes.normal) p.computeVertexNormals();
    norm.set(p.attributes.normal.array as Float32Array, offset * 3);
    if (uv) {
      if (p.attributes.uv) {
        uv.set(p.attributes.uv.array as Float32Array, offset * 2);
      }
    }
    if (col) {
      if (p.attributes.color) {
        col.set(p.attributes.color.array as Float32Array, offset * 3);
      } else {
        for (let i = 0; i < n * 3; i += 1) col[offset * 3 + i] = 1.0;
      }
    }
    offset += n;
    p.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  if (uv) merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (col) merged.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return merged;
}

/**
 * Chamfered rounded-edge box centered at (0, 0, 0) so furniture, tabletops,
 * piano panels, books, and gift boxes catch smooth specular edge highlights.
 */
export function createBeveledBoxGeometry(
  w: number,
  h: number,
  d: number,
  bevel = 0.02,
  segments = 2,
): THREE.BufferGeometry {
  const b = Math.max(0.002, Math.min(bevel, Math.min(w, h, d) * 0.28));
  const iw = Math.max(0.004, w - b * 2);
  const ih = Math.max(0.004, h - b * 2);
  const id = Math.max(0.004, d - b * 2);
  const r = Math.min(b * 0.9, iw * 0.25, ih * 0.25);

  const shape = new THREE.Shape();
  const hw = iw * 0.5;
  const hh = ih * 0.5;
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: id,
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: segments,
    curveSegments: Math.max(3, segments + 1),
  });
  geo.center();

  // Re-normalize box UVs cleanly to [0..1] across front/side faces
  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  const normAttr = geo.attributes.normal as THREE.BufferAttribute;
  const uvArr = new Float32Array(posAttr.count * 2);
  for (let i = 0; i < posAttr.count; i += 1) {
    const px = posAttr.getX(i);
    const py = posAttr.getY(i);
    const pz = posAttr.getZ(i);
    const nx = Math.abs(normAttr.getX(i));
    const ny = Math.abs(normAttr.getY(i));
    const nz = Math.abs(normAttr.getZ(i));
    if (ny >= nx && ny >= nz) {
      uvArr[i * 2] = px / Math.max(0.001, w) + 0.5;
      uvArr[i * 2 + 1] = pz / Math.max(0.001, d) + 0.5;
    } else if (nx >= ny && nx >= nz) {
      uvArr[i * 2] = pz / Math.max(0.001, d) + 0.5;
      uvArr[i * 2 + 1] = py / Math.max(0.001, h) + 0.5;
    } else {
      uvArr[i * 2] = px / Math.max(0.001, w) + 0.5;
      uvArr[i * 2 + 1] = py / Math.max(0.001, h) + 0.5;
    }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
  return geo;
}

/**
 * Softly inflated plush cushion / throw pillow geometry with gently pinched corners
 * and organic upholstery fullness.
 */
export function createPuffedCushionGeometry(
  w: number,
  h: number,
  d: number,
  puff = 0.22,
  segs = 10,
): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(w, h, d, segs, Math.max(4, Math.floor(segs * 0.6)), segs);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const hw = Math.max(0.001, w * 0.5);
  const hh = Math.max(0.001, h * 0.5);
  const hd = Math.max(0.001, d * 0.5);

  for (let i = 0; i < pos.count; i += 1) {
    const ux = pos.getX(i) / hw; // -1..1
    const uy = pos.getY(i) / hh;
    const uz = pos.getZ(i) / hd;

    const ex = 1 - ux * ux;
    const ey = 1 - uy * uy;
    const ez = 1 - uz * uz;

    // Inflate center of each face while rounding/pinching corners gently
    const cornerSoft = 1 - 0.14 * Math.pow(ux * ux * uz * uz, 0.7);
    const bulgeX = Math.sign(ux) * Math.pow(Math.abs(ux), 0.92) * (1 + puff * 0.35 * ey * ez) * cornerSoft;
    const bulgeY = Math.sign(uy) * Math.pow(Math.abs(uy), 0.88) * (1 + puff * ex * ez);
    const bulgeZ = Math.sign(uz) * Math.pow(Math.abs(uz), 0.92) * (1 + puff * 0.35 * ex * ey) * cornerSoft;

    // Subtle piping seam pinch around mid-equator of thin cushions
    const seamPinch = 1 - 0.04 * Math.exp(-uy * uy * 14.0) * (1 - ex * ez * 0.6);

    pos.setXYZ(i, bulgeX * hw * seamPinch, bulgeY * hh, bulgeZ * hd * seamPinch);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Classic Victorian turned furniture leg profile (top collar, swelling baluster,
 * slender tapered ankle, and rounded bun foot), spanning y = 0 (floor) to y = height.
 */
export function createTurnedLegGeometry(
  topR: number,
  midR: number,
  botR: number,
  height: number,
  segs = 12,
): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(botR * 0.86, 0.0),
    new THREE.Vector2(botR * 1.12, height * 0.07),
    new THREE.Vector2(botR * 0.82, height * 0.16),
    new THREE.Vector2(botR * 1.02, height * 0.22),
    new THREE.Vector2(midR * 0.74, height * 0.44),
    new THREE.Vector2(midR * 1.18, height * 0.64),
    new THREE.Vector2(midR * 0.94, height * 0.78),
    new THREE.Vector2(topR * 1.14, height * 0.86),
    new THREE.Vector2(topR * 0.96, height * 0.94),
    new THREE.Vector2(topR, height),
    new THREE.Vector2(0.0, height),
  ];
  return new THREE.LatheGeometry(pts, segs);
}

/**
 * Organic spiral-scaled 3D pinecone geometry built from layered overlapping
 * angled cone-scale bracts (zero smooth brown cones!).
 */
export function createSculptedPineconeGeometry(radius = 0.08, height = 0.18): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const golden = Math.PI * (3 - Math.sqrt(5));

  // Solid dark woody core spine
  const core = new THREE.CylinderGeometry(radius * 0.22, radius * 0.36, height * 0.88, 7);
  core.translate(0, height * 0.44, 0);
  parts.push(core.index ? core.toNonIndexed() : core);
  core.dispose();

  const scaleCount = 26;
  const bractBase = new THREE.SphereGeometry(radius * 0.44, 6, 4);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();

  for (let i = 0; i < scaleCount; i += 1) {
    const t = i / (scaleCount - 1); // 0 base -> 1 tip
    const envelope = Math.sin(Math.pow(t, 0.76) * Math.PI * 0.92 + 0.18);
    const angle = i * golden;
    const rad = radius * envelope * 0.56;
    const y = t * height * 0.92 + height * 0.04;

    p.set(Math.cos(angle) * rad, y, Math.sin(angle) * rad);
    e.set(0.45 + (1 - t) * 0.42, -angle + Math.PI * 0.5, 0, 'YXZ');
    q.setFromEuler(e);
    const scl = 0.55 + envelope * 0.58;
    s.set(scl * 1.15, scl * 0.34, scl * 1.28);
    m.compose(p, q, s);

    const g = bractBase.index ? bractBase.toNonIndexed() : bractBase.clone();
    g.applyMatrix4(m);
    parts.push(g);
  }
  bractBase.dispose();

  return mergeGeometriesSimple(parts);
}

/**
 * Lush sculpted satin ribbon bow with curved plump loops, pinched center knot,
 * and gracefully curving swallowtail hanging ends.
 */
export function createSatinBowGeometry(scale = 1.0): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const push = (
    g: THREE.BufferGeometry,
    pos: [number, number, number],
    rot: [number, number, number],
    scl: [number, number, number],
  ) => {
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(...pos),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot, 'YXZ')),
      new THREE.Vector3(...scl),
    );
    const c = g.index ? g.toNonIndexed() : g.clone();
    c.applyMatrix4(m);
    parts.push(c);
    g.dispose();
  };

  // Pinched folded satin knot
  push(new THREE.SphereGeometry(0.021 * scale, 10, 8), [0, 0, 0.01 * scale], [0, 0, 0], [1.05, 0.92, 0.68]);

  // Curved pinched ribbon loops (upper pair + fuller lower pair)
  const loopConfigs: Array<[number, number, number, number, number]> = [
    [-1, 0.012, 0.0, 0.32, 1.0],
    [1, 0.012, 0.0, -0.32, 1.0],
    [-1, -0.008, -0.004, -0.22, 0.78],
    [1, -0.008, -0.004, 0.22, 0.78],
  ];
  for (const [side, yOff, zOff, tiltZ, sizeF] of loopConfigs) {
    const ls = scale * sizeF;
    const curve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(side * 0.038 * ls, 0.026 * ls, 0.018 * ls),
        new THREE.Vector3(side * 0.068 * ls, 0.01 * ls, 0.008 * ls),
        new THREE.Vector3(side * 0.048 * ls, -0.018 * ls, -0.006 * ls),
        new THREE.Vector3(0, -0.004 * ls, 0),
      ],
      false,
    );
    const tube = new THREE.TubeGeometry(curve, 12, 0.011 * ls, 6, false);
    push(tube, [0, yOff * scale, zOff * scale], [0.1, side * -0.18, tiltZ], [1, 1.15, 0.42]);
  }

  // Gently curving swallowtail hanging tails
  for (const side of [-1, 1]) {
    const tailShape = new THREE.Shape();
    tailShape.moveTo(-0.011 * scale, 0);
    tailShape.lineTo(0.011 * scale, 0);
    tailShape.quadraticCurveTo(
      0.018 * scale,
      -0.06 * scale,
      0.014 * scale,
      -0.115 * scale,
    );
    tailShape.lineTo(0, -0.095 * scale);
    tailShape.lineTo(-0.014 * scale, -0.115 * scale);
    tailShape.quadraticCurveTo(-0.018 * scale, -0.06 * scale, -0.011 * scale, 0);

    const tail = new THREE.ExtrudeGeometry(tailShape, {
      depth: 0.004 * scale,
      bevelEnabled: false,
      curveSegments: 6,
    });
    // Slight organic outward flutter curve
    const tPos = tail.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < tPos.count; i += 1) {
      const py = tPos.getY(i);
      const t = Math.min(1, Math.abs(py) / (0.115 * scale));
      tPos.setZ(i, tPos.getZ(i) + Math.sin(t * Math.PI) * 0.014 * scale - t * t * 0.012 * scale);
    }
    tail.computeVertexNormals();
    push(tail, [side * 0.01 * scale, -0.008 * scale, 0.002 * scale], [0.06, side * 0.16, side * 0.28], [1, 1, 1]);
  }

  return mergeGeometriesSimple(parts);
}

/**
 * Curved serrated 3D holly leaf blade with central V-fold crease.
 */
export function createHollyLeafGeometry(scale = 1.0): THREE.BufferGeometry {
  const s = scale;
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(0.055 * s, 0.025 * s, 0.072 * s, 0.065 * s);
  shape.quadraticCurveTo(0.048 * s, 0.09 * s, 0.068 * s, 0.135 * s);
  shape.quadraticCurveTo(0.036 * s, 0.165 * s, 0.042 * s, 0.20 * s);
  shape.quadraticCurveTo(0.018 * s, 0.215 * s, 0, 0.245 * s);
  shape.quadraticCurveTo(-0.018 * s, 0.215 * s, -0.042 * s, 0.20 * s);
  shape.quadraticCurveTo(-0.036 * s, 0.165 * s, -0.068 * s, 0.135 * s);
  shape.quadraticCurveTo(-0.048 * s, 0.09 * s, -0.072 * s, 0.065 * s);
  shape.quadraticCurveTo(-0.055 * s, 0.025 * s, 0, 0);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.006 * s,
    bevelEnabled: false,
    curveSegments: 5,
  });
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i += 1) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const t = py / (0.245 * s);
    // Gentle arch along leaf length + central V-ridge crease
    const archZ = Math.sin(t * Math.PI) * 0.032 * s - Math.pow(t, 2) * 0.026 * s;
    const foldZ = Math.abs(px) * 0.22;
    pos.setZ(i, pos.getZ(i) + archZ + foldZ);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Organic melted pillar candle with concave wax top pool and soft vertical wax-drip ribs.
 */
export function createMeltedCandleGeometry(
  radius: number,
  height: number,
  segs = 18,
): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(radius * 1.03, 0),
    new THREE.Vector2(radius * 1.01, height * 0.15),
    new THREE.Vector2(radius * 0.99, height * 0.52),
    new THREE.Vector2(radius * 0.97, height * 0.86),
    new THREE.Vector2(radius * 1.01, height * 0.96),
    new THREE.Vector2(radius * 0.92, height * 1.0),
    new THREE.Vector2(radius * 0.62, height * 0.93),
    new THREE.Vector2(radius * 0.18, height * 0.90),
    new THREE.Vector2(0, height * 0.90),
  ];
  const geo = new THREE.LatheGeometry(pts, segs);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i += 1) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    const r = Math.hypot(px, pz);
    if (r < 0.001) continue;
    const a = Math.atan2(pz, px);
    const topMask = THREE.MathUtils.smoothstep(py, height * 0.45, height * 0.98);
    // Asymmetric scalloped wax rim + organic melted drips descending down the sides
    const rimWave = Math.sin(a * 3 + 0.7) * 0.045 + Math.cos(a * 5 - 0.3) * 0.025;
    const dripBump = Math.max(0, Math.sin(a * 4 + 1.2) - 0.55) * 0.16 * Math.sin(topMask * Math.PI);
    const newY = py + rimWave * height * THREE.MathUtils.smoothstep(py, height * 0.86, height);
    const scaleR = 1 + dripBump * (r > radius * 0.7 ? 1 : 0);
    pos.setXYZ(i, px * scaleR, Math.min(height * 1.03, newY), pz * scaleR);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Procedural 256x256 luxury gift-wrap paper texture with woven linen grain
 * and contrasting foil-sheen roughness map.
 */
export function createGiftWrapTexture(
  baseHex: string,
  accentHex: string,
  pattern: 'tartan' | 'damask' | 'stripe' | 'dot',
): { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rctx = rCanvas.getContext('2d')!;

  // Matte cotton/linen paper base
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#c8c8c8'; // ~0.78 roughness
  rctx.fillRect(0, 0, size, size);

  // Subtle crosshatch paper grain
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  for (let i = 0; i < size; i += 4) {
    ctx.fillRect(0, i, size, 1);
    ctx.fillRect(i, 0, 1, size);
  }

  // Glossy metallic foil accent pattern
  ctx.strokeStyle = accentHex;
  ctx.fillStyle = accentHex;
  rctx.strokeStyle = '#3d3d3d'; // ~0.24 shiny foil
  rctx.fillStyle = '#3d3d3d';

  if (pattern === 'tartan') {
    ctx.globalAlpha = 0.24;
    for (let i = 0; i < size; i += 64) {
      ctx.fillStyle = '#0c0c0e';
      ctx.fillRect(i, 0, 18, size);
      ctx.fillRect(0, i, size, 18);
    }
    ctx.globalAlpha = 0.72;
    ctx.strokeStyle = accentHex;
    for (let i = 28; i < size; i += 64) {
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();

      rctx.lineWidth = 3;
      rctx.beginPath();
      rctx.moveTo(i, 0);
      rctx.lineTo(i, size);
      rctx.moveTo(0, i);
      rctx.lineTo(size, i);
      rctx.stroke();
    }
    ctx.globalAlpha = 0.32;
    for (let i = 54; i < size; i += 64) {
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();
    }
  } else if (pattern === 'stripe') {
    ctx.globalAlpha = 0.65;
    for (let i = -size; i < size * 2; i += 28) {
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + size, size);
      ctx.stroke();

      rctx.lineWidth = 6;
      rctx.beginPath();
      rctx.moveTo(i, 0);
      rctx.lineTo(i + size, size);
      rctx.stroke();
    }
  } else if (pattern === 'dot') {
    ctx.globalAlpha = 0.78;
    for (let y = 16; y < size; y += 32) {
      for (let x = ((y / 32) % 2 === 0 ? 16 : 0); x < size; x += 32) {
        ctx.beginPath();
        ctx.arc(x, y, 4.5, 0, Math.PI * 2);
        ctx.fill();
        rctx.beginPath();
        rctx.arc(x, y, 4.5, 0, Math.PI * 2);
        rctx.fill();
      }
    }
  } else {
    // 'damask' delicate diamond stars
    ctx.globalAlpha = 0.68;
    ctx.lineWidth = 2;
    for (let y = 0; y < size; y += 48) {
      for (let x = 0; x < size; x += 48) {
        const cx = x + 24;
        const cy = y + 24;
        ctx.beginPath();
        ctx.moveTo(cx, cy - 18);
        ctx.lineTo(cx + 18, cy);
        ctx.lineTo(cx, cy + 18);
        ctx.lineTo(cx - 18, cy);
        ctx.closePath();
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(cx, cy, 4, 0, Math.PI * 2);
        ctx.fill();

        rctx.beginPath();
        rctx.moveTo(cx, cy - 18);
        rctx.lineTo(cx + 18, cy);
        rctx.lineTo(cx, cy + 18);
        rctx.lineTo(cx - 18, cy);
        rctx.closePath();
        rctx.stroke();
      }
    }
  }

  ctx.globalAlpha = 1;
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;

  return { map, roughnessMap };
}

function hashPine(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/**
 * Solid sculpted multi-tier scalloped evergreen pine tree geometry
 * inspired by classic stylized cartoon pine illustrations:
 * overlapping drooping pointed lobes, fluted valleys, multi-tone forest green
 * vertex colors, sturdy tapered trunk, and subtle winter snow shoulders.
 */
export function createSculptedCartoonPineGeometry(options: {
  height: number;
  baseRadius: number;
  tiers?: number;
  seed?: number;
}): {
  foliageGeo: THREE.BufferGeometry;
  snowGeo: THREE.BufferGeometry;
  trunkGeo: THREE.BufferGeometry;
} {
  const { height, baseRadius, tiers = 6, seed = 1 } = options;

  // 1. Sturdy tapered brown trunk with subtle flared base (~14% exposed below tier 0)
  const trunkPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(baseRadius * 0.22, 0),
    new THREE.Vector2(baseRadius * 0.175, height * 0.08),
    new THREE.Vector2(baseRadius * 0.135, height * 0.18),
    new THREE.Vector2(baseRadius * 0.09, height * 0.36),
    new THREE.Vector2(0, height * 0.36),
  ];
  const trunkGeo = new THREE.LatheGeometry(trunkPts, 10);

  // 2. Overlapping sculpted scalloped evergreen tiers + subtle upper snow mantles
  const fPos: number[] = [];
  const fCol: number[] = [];
  const fIdx: number[] = [];
  let fVertOffset = 0;

  const sPos: number[] = [];
  const sIdx: number[] = [];
  let sVertOffset = 0;

  const cShadowCollar = new THREE.Color('#0d2b1c');
  const cValley = new THREE.Color('#133e28');
  const cMainGreen = new THREE.Color('#1f5f3b');
  const cSunRidge = new THREE.Color('#2f7b4c');
  const cUnderside = new THREE.Color('#0a1e14');
  const tmpCol = new THREE.Color();

  for (let k = 0; k < tiers; k += 1) {
    const tf = tiers > 1 ? k / (tiers - 1) : 0;
    const isTop = k === tiers - 1;
    const yTop = THREE.MathUtils.lerp(height * 0.42, height * 1.0, tf);
    const yBot = THREE.MathUtils.lerp(height * 0.14, height * 0.74, tf);
    const tierH = yTop - yBot;
    const tierR = baseRadius * (1.0 - Math.pow(tf, 0.88) * 0.74);
    const lobes = Math.round(9 - tf * 3);
    const segsS = lobes * 6;
    const phase = k * (Math.PI / lobes) + seed * 1.37;

    // Precompute smooth per-lobe radial variance so adjacent lobes stay continuous
    const lobeVars: number[] = [];
    for (let l = 0; l < lobes; l += 1) {
      lobeVars.push(0.93 + hashPine(seed * 73 + k * 19 + l * 7) * 0.14);
    }
    const sampleLobeVar = (sNorm: number): number => {
      const f = sNorm * lobes;
      const i0 = Math.floor(f) % lobes;
      const i1 = (i0 + 1) % lobes;
      const t = f - Math.floor(f);
      const st = t * t * (3 - 2 * t);
      return THREE.MathUtils.lerp(lobeVars[i0], lobeVars[i1], st);
    };

    const ringsV = 10; // 0=top apex, 1..7=outer scalloped skirt, 8=underside tuck, 9=bottom center
    const cols = segsS + 1;

    for (let v = 0; v < ringsV; v += 1) {
      for (let s = 0; s <= segsS; s += 1) {
        const sNorm = (s % segsS) / segsS;
        const theta = sNorm * Math.PI * 2 + phase;
        const lobeVar = sampleLobeVar(sNorm);
        const wave = 0.5 + 0.5 * Math.cos(lobes * (sNorm * Math.PI * 2));
        const ridge = Math.pow(wave, 1.45);

        let r = 0;
        let y = yTop;

        if (v === 0) {
          r = 0;
          y = yTop;
          tmpCol.copy(isTop ? cSunRidge : cShadowCollar);
        } else if (v <= 7) {
          const u = v / 7;
          const flare = Math.pow(u, 0.82) + 0.18 * Math.pow(u, 2.6);
          const lobeExt = 0.68 + 0.36 * ridge;
          r = tierR * flare * lobeExt * lobeVar;
          const hemDip = Math.pow(u, 2.2) * tierH * 0.24 * (ridge - 0.35);
          y = THREE.MathUtils.lerp(yTop, yBot, Math.pow(u, 0.94)) - hemDip;

          // Multi-tone forest green matching reference cartoon pine layers
          tmpCol.copy(cValley).lerp(cMainGreen, THREE.MathUtils.smoothstep(ridge, 0.15, 0.72));
          if (ridge > 0.55 && u > 0.3) {
            const tipBoost =
              THREE.MathUtils.smoothstep(ridge, 0.55, 0.98) *
              THREE.MathUtils.smoothstep(u, 0.3, 0.92);
            tmpCol.lerp(cSunRidge, tipBoost * 0.85);
          }
          if (!isTop && u < 0.34) {
            tmpCol.lerp(cShadowCollar, (1 - u / 0.34) * 0.72);
          }
        } else if (v === 8) {
          const lobeExt = 0.68 + 0.36 * ridge;
          r = tierR * 1.18 * lobeExt * lobeVar * 0.84;
          y = yBot + tierH * 0.08;
          tmpCol.copy(cUnderside);
        } else {
          r = 0;
          y = yBot + tierH * 0.16;
          tmpCol.copy(cUnderside);
        }

        fPos.push(Math.cos(theta) * r, y, Math.sin(theta) * r);
        fCol.push(tmpCol.r, tmpCol.g, tmpCol.b);
      }
    }

    // Verified outward winding: with x = r cos(theta), z = r sin(theta) and v advancing downward:
    // (+theta) x (+v) points strictly outward -> (a, b, c) and (b, d, c).
    for (let v = 0; v < ringsV - 1; v += 1) {
      for (let s = 0; s < segsS; s += 1) {
        const a = fVertOffset + v * cols + s;
        const b = a + 1;
        const c = a + cols;
        const d = c + 1;
        fIdx.push(a, b, c, b, d, c);
      }
    }
    fVertOffset += ringsV * cols;

    // Subtle sculpted upper winter snow mantle hugging the upper ridges (~30% upper crest)
    const sRings = 5; // 0=apex, 1..4=upper shoulder draping slightly farther on convex ridges
    const snowLift = baseRadius * 0.025;
    for (let v = 0; v < sRings; v += 1) {
      for (let s = 0; s <= segsS; s += 1) {
        const sNorm = (s % segsS) / segsS;
        const theta = sNorm * Math.PI * 2 + phase;
        const lobeVar = sampleLobeVar(sNorm);
        const wave = 0.5 + 0.5 * Math.cos(lobes * (sNorm * Math.PI * 2));
        const ridge = Math.pow(wave, 1.45);

        if (v === 0) {
          sPos.push(0, yTop + snowLift * 1.15, 0);
        } else {
          const sv = v / (sRings - 1);
          const maxU = 0.24 + 0.2 * ridge; // keeps ~70%+ of each tier rich pine green!
          const u = sv * maxU;
          const flare = Math.pow(u, 0.82) + 0.18 * Math.pow(u, 2.6);
          const lobeExt = 0.68 + 0.36 * ridge;
          const r = tierR * flare * lobeExt * lobeVar + (1 - sv * 0.45) * snowLift * 0.45;
          const hemDip = Math.pow(u, 2.2) * tierH * 0.24 * (ridge - 0.35);
          const taperDrop = sv === 1 ? snowLift * 0.9 : 0;
          const y =
            THREE.MathUtils.lerp(yTop, yBot, Math.pow(u, 0.94)) -
            hemDip +
            snowLift * (1 - sv * 0.55) -
            taperDrop;
          sPos.push(Math.cos(theta) * r, y, Math.sin(theta) * r);
        }
      }
    }

    for (let v = 0; v < sRings - 1; v += 1) {
      for (let s = 0; s < segsS; s += 1) {
        const a = sVertOffset + v * cols + s;
        const b = a + 1;
        const c = a + cols;
        const d = c + 1;
        sIdx.push(a, b, c, b, d, c);
      }
    }
    sVertOffset += sRings * cols;
  }

  const foliageGeo = new THREE.BufferGeometry();
  foliageGeo.setAttribute('position', new THREE.Float32BufferAttribute(fPos, 3));
  foliageGeo.setAttribute('color', new THREE.Float32BufferAttribute(fCol, 3));
  foliageGeo.setIndex(fIdx);
  foliageGeo.computeVertexNormals();

  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
  snowGeo.setIndex(sIdx);
  snowGeo.computeVertexNormals();

  return { foliageGeo, snowGeo, trunkGeo };
}
