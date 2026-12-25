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
 * Tileable 256x256 dark furrowed Nordic spruce bark texture + Sobel normalMap
 * with scaly vertical bark plates and deep shadowed fissures (matching Reference B1).
 */
export function createSpruceBarkMaps(): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
} {
  const size = 256;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = size;
  cCanvas.height = size;
  const cctx = cCanvas.getContext('2d')!;
  cctx.fillStyle = '#2a1b12';
  cctx.fillRect(0, 0, size, size);

  const hCanvas = document.createElement('canvas');
  hCanvas.width = size;
  hCanvas.height = size;
  const hctx = hCanvas.getContext('2d')!;
  hctx.fillStyle = '#2c2c2c';
  hctx.fillRect(0, 0, size, size);

  // Overlapping vertical scaly spruce bark plates
  for (let i = 0; i < 180; i += 1) {
    const s = i * 31.7;
    const x = hashPine(s) * size;
    const y = hashPine(s + 1) * size;
    const w = 6 + hashPine(s + 2) * 14;
    const h = 24 + hashPine(s + 3) * 56;
    const shade = hashPine(s + 4);
    const r = Math.round(THREE.MathUtils.lerp(46, 86, shade));
    const g = Math.round(THREE.MathUtils.lerp(30, 58, shade));
    const b = Math.round(THREE.MathUtils.lerp(20, 40, shade));
    const hv = Math.round(THREE.MathUtils.lerp(115, 225, shade));

    for (const oy of [-size, 0, size]) {
      for (const ox of [-size, 0, size]) {
        const px = x + ox;
        const py = y + oy;
        if (px + w < 0 || px > size || py + h < 0 || py > size) continue;
        cctx.fillStyle = `rgb(${r},${g},${b})`;
        cctx.fillRect(px, py, w, h);
        cctx.strokeStyle = 'rgba(18, 10, 6, 0.72)';
        cctx.lineWidth = 1.6;
        cctx.strokeRect(px, py, w, h);

        hctx.fillStyle = `rgb(${hv},${hv},${hv})`;
        hctx.fillRect(px, py, w, h);
        hctx.strokeStyle = '#141414';
        hctx.lineWidth = 2.0;
        hctx.strokeRect(px, py, w, h);
      }
    }
  }

  // Deep vertical bark furrows
  for (let i = 0; i < 42; i += 1) {
    const x = hashPine(i * 17.3 + 90) * size;
    const lw = 1.2 + hashPine(i * 11.1) * 2.2;
    cctx.strokeStyle = 'rgba(16, 9, 5, 0.8)';
    cctx.lineWidth = lw;
    cctx.beginPath();
    cctx.moveTo(x, 0);
    cctx.bezierCurveTo(
      x + (hashPine(i + 2) - 0.5) * 14,
      size * 0.35,
      x + (hashPine(i + 4) - 0.5) * 14,
      size * 0.7,
      x,
      size,
    );
    cctx.stroke();

    hctx.strokeStyle = '#0c0c0c';
    hctx.lineWidth = lw + 1;
    hctx.beginPath();
    hctx.moveTo(x, 0);
    hctx.bezierCurveTo(
      x + (hashPine(i + 2) - 0.5) * 14,
      size * 0.35,
      x + (hashPine(i + 4) - 0.5) * 14,
      size * 0.7,
      x,
      size,
    );
    hctx.stroke();
  }

  // Sobel tangent normalMap
  const hData = hctx.getImageData(0, 0, size, size).data;
  const nCanvas = document.createElement('canvas');
  nCanvas.width = size;
  nCanvas.height = size;
  const nctx = nCanvas.getContext('2d')!;
  const nImg = nctx.createImageData(size, size);
  const nd = nImg.data;
  const sampleH = (x: number, y: number): number => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return hData[(wy * size + wx) * 4] / 255;
  };
  const strength = 2.6;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const gx =
        sampleH(x + 1, y - 1) + 2 * sampleH(x + 1, y) + sampleH(x + 1, y + 1) -
        (sampleH(x - 1, y - 1) + 2 * sampleH(x - 1, y) + sampleH(x - 1, y + 1));
      const gy =
        sampleH(x - 1, y + 1) + 2 * sampleH(x, y + 1) + sampleH(x + 1, y + 1) -
        (sampleH(x - 1, y - 1) + 2 * sampleH(x, y - 1) + sampleH(x + 1, y - 1));
      const nx = -gx * strength;
      const ny = -gy * strength;
      const nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      const o = (y * size + x) * 4;
      nd[o] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
      nd[o + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
      nd[o + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
      nd[o + 3] = 255;
    }
  }
  nctx.putImageData(nImg, 0, 0);

  const map = new THREE.CanvasTexture(cCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 4);
  map.anisotropy = 4;

  const normalMap = new THREE.CanvasTexture(nCanvas);
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(2, 4);
  normalMap.anisotropy = 4;

  return { map, normalMap };
}

/**
 * Realistic tapered Nordic spruce trunk with organic root flare, subtle bark flutes,
 * slight natural lean, and 3 small bare lower dead-wood twigs (matching Reference B1).
 */
export function createB1SpruceTrunkGeometry(
  height: number,
  baseRadius: number,
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const trunkPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(baseRadius * 0.145, 0),
    new THREE.Vector2(baseRadius * 0.102, height * 0.045),
    new THREE.Vector2(baseRadius * 0.072, height * 0.12),
    new THREE.Vector2(baseRadius * 0.058, height * 0.28),
    new THREE.Vector2(baseRadius * 0.042, height * 0.52),
    new THREE.Vector2(baseRadius * 0.025, height * 0.76),
    new THREE.Vector2(baseRadius * 0.015, height * 0.93),
    new THREE.Vector2(0, height * 0.93),
  ];
  const lathe = new THREE.LatheGeometry(trunkPts, 12);
  const pos = lathe.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  const cDark = new THREE.Color('#6e5a4c');
  const cMid = new THREE.Color('#b8a494');
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i += 1) {
    let px = pos.getX(i);
    const py = pos.getY(i);
    let pz = pos.getZ(i);
    const tf = py / Math.max(0.001, height);
    const r = Math.hypot(px, pz);
    if (r > 0.001) {
      const a = Math.atan2(pz, px);
      const flute = Math.sin(a * 6 + py * 3.8) * 0.006 * baseRadius * (1 - tf * 0.7);
      const s = (r + flute) / r;
      px *= s;
      pz *= s;
    }
    // Subtle natural organic trunk sway
    px += Math.sin(tf * Math.PI * 1.15) * baseRadius * 0.022;
    pz += Math.sin(tf * Math.PI * 0.85) * baseRadius * 0.012;
    pos.setXYZ(i, px, py, pz);

    const baseAO = 1 - THREE.MathUtils.smoothstep(tf, 0.0, 0.06);
    const topAO = THREE.MathUtils.smoothstep(tf, 0.35, 0.85);
    tmp.copy(cMid).lerp(cDark, Math.max(baseAO * 0.72, topAO * 0.55));
    col[i * 3] = tmp.r;
    col[i * 3 + 1] = tmp.g;
    col[i * 3 + 2] = tmp.b;
  }
  lathe.setAttribute('color', new THREE.BufferAttribute(col, 3));
  lathe.computeVertexNormals();
  parts.push(lathe.toNonIndexed());
  lathe.dispose();

  // 3 tiny bare lower dead-wood twigs poking subtly from the lower trunk (authentic B1 detail!)
  const twigSpecs: Array<[number, number, number, number]> = [
    [0.105, 0.65, 1.32, 0.16],
    [0.135, 2.75, 1.24, 0.19],
    [0.165, 4.55, 1.18, 0.15],
  ];
  for (const [yFrac, az, pitch, lenFrac] of twigSpecs) {
    const twig = new THREE.CylinderGeometry(baseRadius * 0.005, baseRadius * 0.012, baseRadius * lenFrac, 5);
    twig.translate(0, baseRadius * lenFrac * 0.5, 0);
    twig.rotateX(pitch);
    twig.rotateY(az);
    twig.translate(0, height * yFrac, 0);
    const tni = twig.toNonIndexed();
    twig.dispose();
    const tc = new Float32Array(tni.attributes.position.count * 3);
    for (let i = 0; i < tni.attributes.position.count; i += 1) {
      tc[i * 3] = cDark.r;
      tc[i * 3 + 1] = cDark.g;
      tc[i * 3 + 2] = cDark.b;
    }
    tni.setAttribute('color', new THREE.BufferAttribute(tc, 3));
    parts.push(tni);
  }

  return mergeGeometriesSimple(parts);
}

/**
 * Lightweight 6-fin intersecting curved 3D volumetric spruce bough geometry
 * (matching exact curve arch of `createA2SnowRidgeGeometry` without twig tube overhead!).
 */
export function createB1ForestBoughGeometry(
  width = 0.54,
  length = 0.68,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  let vOffset = 0;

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
        const ao = THREE.MathUtils.clamp(0.46 + tz * 0.48 + edgeBoost, 0.44, 1.0);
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
        indices.push(a, c, b, b, c, d);
      }
    }
    vOffset += (segX + 1) * (segZ + 1);
  };

  // Exact match to A2 branch arch so `createA2SnowRidgeGeometry` and `createB1BranchSnowDriftGeometry` sit flush!
  addCurvedFin(0, 0.03, 0, 1.06, 1.02, 0.006, 0.068);
  addCurvedFin(0.72, -0.04, 0.12, 0.88, 0.94, 0.008, 0.048);
  addCurvedFin(-0.72, -0.04, -0.12, 0.88, 0.94, 0.008, 0.048);
  addCurvedFin(1.48, 0.01, 0.0, 0.48, 0.88, -0.022, 0.044);
  addCurvedFin(1.15, -0.1, 0.06, 0.68, 0.82, -0.012, 0.032);
  addCurvedFin(-1.15, -0.1, -0.06, 0.68, 0.82, -0.012, 0.032);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  return geo;
}

/**
 * Contoured natural 3-forked curved 3D snow-drift blanket resting atop a drooping
 * Nordic spruce bough (matching Reference B1 — organic elongated branch snow drifts, zero eggs/blobs!).
 */
export function createB1BranchSnowDriftGeometry(
  width = 0.54,
  length = 0.68,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  let vOffset = 0;

  const cRim = new THREE.Color('#8ea9c7');
  const cMid = new THREE.Color('#d4e4f4');
  const cCrest = new THREE.Color('#f4f9ff');
  const tmp = new THREE.Color();

  const boughArchAt = (sz: number): number => {
    const tz = THREE.MathUtils.clamp(sz / length, 0, 1);
    return (
      Math.sin(tz * Math.PI) * 0.045 * length -
      Math.pow(tz, 2.0) * 0.125 * length +
      Math.pow(tz, 4.0) * 0.068 * length
    );
  };

  const addSnowDriftRibbon = (
    yaw: number,
    zStart: number,
    segLen: number,
    maxW: number,
    maxH: number,
    yBaseOffset: number,
    xShift: number,
  ) => {
    const lenSegs = 6; // 7 stations along the snow ribbon
    const crossSegs = 6; // 7 cross-section verts wrapping from left tucked edge over dome to right tucked edge
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const cols = crossSegs + 1;

    for (let il = 0; il <= lenSegs; il += 1) {
      const tz = il / lenSegs; // 0..1 along ribbon
      const wEnv = Math.sin(Math.pow(tz, 0.72) * Math.PI) * (0.88 + 0.16 * Math.sin(tz * 7.5));
      const hEnv = Math.sin(Math.pow(tz, 0.78) * Math.PI) * (0.86 + 0.2 * Math.cos(tz * 6.2));
      const localZ = tz * segLen;

      for (let ix = 0; ix <= crossSegs; ix += 1) {
        const tx = ix / crossSegs; // 0 left under -> 0.5 crest -> 1 right under
        const angle = (tx - 0.5) * Math.PI; // -PI/2 .. +PI/2
        const halfW = maxW * 0.5 * Math.max(0.06, wEnv);
        const h = maxH * Math.max(0.04, hEnv);

        // Gently wrap underneath at left/right rim so the snow drift looks plump and seated
        const localX = Math.sin(angle) * halfW;
        const rimDrop = ix === 0 || ix === crossSegs ? -h * 0.18 : 0;
        const localY = Math.cos(angle) * h + rimDrop;

        // Rotate ribbon offset around its root at (xShift, zStart)
        const wx = xShift + localX * cosY + localZ * sinY;
        const wz = zStart - localX * sinY + localZ * cosY;
        const wy = boughArchAt(wz) + yBaseOffset + localY;

        positions.push(wx, wy, wz);

        const crestFactor = Math.max(0, Math.cos(angle));
        if (crestFactor < 0.45) tmp.copy(cRim).lerp(cMid, crestFactor / 0.45);
        else tmp.copy(cMid).lerp(cCrest, (crestFactor - 0.45) / 0.55);
        colors.push(tmp.r, tmp.g, tmp.b);
      }
    }

    // Verified upward-and-outward winding: (+tx) x (+tz) points UP (+Y) -> (a, c, b), (b, c, d)
    // Wait: localX goes - to +, localZ goes 0 to +len -> dP/dtx = (+1, 0, 0), dP/dtz = (0, 0, +1)
    // (+X) x (+Z) = (0, -1, 0) downward! So (+Z) x (+X) = +Y upward -> (a, c, b), (b, c, d)!
    for (let il = 0; il < lenSegs; il += 1) {
      for (let ix = 0; ix < crossSegs; ix += 1) {
        const a = vOffset + il * cols + ix;
        const b = a + 1;
        const c = a + cols;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
    vOffset += (lenSegs + 1) * cols;
  };

  // 1. Central main spruce bough snow drift
  addSnowDriftRibbon(0, 0.12 * length, 0.74 * length, width * 0.42, width * 0.135, width * 0.048, 0);
  // 2. Left lateral fork snow drift
  addSnowDriftRibbon(0.52, 0.24 * length, 0.5 * length, width * 0.3, width * 0.1, width * 0.036, width * 0.04);
  // 3. Right lateral fork snow drift
  addSnowDriftRibbon(-0.52, 0.24 * length, 0.5 * length, width * 0.3, width * 0.1, width * 0.036, -width * 0.04);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
