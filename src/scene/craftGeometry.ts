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
 * Tileable fine chevron-ribbed pine needle micro-detail normalMap + waxy roughnessMap
 * so solid/sculpted 3D evergreen foliage catches directional light with tactile botanical grain.
 */
export function createPineNeedleMicroMaps(): {
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 256;
  const hCanvas = document.createElement('canvas');
  hCanvas.width = size;
  hCanvas.height = size;
  const hctx = hCanvas.getContext('2d')!;
  hctx.fillStyle = '#5c5c5c';
  hctx.fillRect(0, 0, size, size);

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rctx = rCanvas.getContext('2d')!;
  rctx.fillStyle = '#d4d4d4';
  rctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 460; i += 1) {
    const s = i * 19.37;
    const x = hashPine(s) * size;
    const y = hashPine(s + 1) * size;
    const len = 16 + hashPine(s + 2) * 26;
    const side = hashPine(s + 3) < 0.5 ? -1 : 1;
    const angle = side * (0.24 + hashPine(s + 4) * 0.42);
    const dx = Math.sin(angle) * len;
    const dy = Math.cos(angle) * len;
    const shade = 152 + Math.floor(hashPine(s + 5) * 94);
    const rShade = 148 + Math.floor(hashPine(s + 6) * 34);

    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const px = x + ox;
        const py = y + oy;
        if (px < -30 || px > size + 30 || py < -30 || py > size + 30) continue;

        hctx.strokeStyle = `rgb(${shade},${shade},${shade})`;
        hctx.lineWidth = 2.3;
        hctx.lineCap = 'round';
        hctx.beginPath();
        hctx.moveTo(px, py);
        hctx.lineTo(px + dx, py + dy);
        hctx.stroke();

        rctx.strokeStyle = `rgb(${rShade},${rShade},${rShade})`;
        rctx.lineWidth = 2.1;
        rctx.lineCap = 'round';
        rctx.beginPath();
        rctx.moveTo(px, py);
        rctx.lineTo(px + dx, py + dy);
        rctx.stroke();
      }
    }
  }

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
  const strength = 2.25;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const gx =
        (sampleH(x + 1, y - 1) + 2 * sampleH(x + 1, y) + sampleH(x + 1, y + 1)) -
        (sampleH(x - 1, y - 1) + 2 * sampleH(x - 1, y) + sampleH(x - 1, y + 1));
      const gy =
        (sampleH(x - 1, y + 1) + 2 * sampleH(x, y + 1) + sampleH(x + 1, y + 1)) -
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

  const normalMap = new THREE.CanvasTexture(nCanvas);
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(2, 2);

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2, 2);

  return { normalMap, roughnessMap };
}

/**
 * Tall slender fairytale Nordic frosted alpine pine tree geometry (matching Reference B3):
 * - 8 gracefully concave-flaring drooping evergreen tiers with feathered 3-sub-frond needle hems
 * - Billowy 3D overhanging rounded snow blanket ledges draping EVERY single tier (not just the tip)
 * - Tall slender snow-hooded crown spire at the apex
 * - Furrowed tapered alpine bark trunk clearly exposed beneath the lowest boughs
 */
export function createNordicFrostedAlpinePineGeometry(options: {
  height: number;
  baseRadius: number;
  tiers?: number;
  seed?: number;
  mobileOptimized?: boolean;
}): {
  foliageGeo: THREE.BufferGeometry;
  snowGeo: THREE.BufferGeometry;
  trunkGeo: THREE.BufferGeometry;
} {
  const { height, baseRadius, tiers = 8, seed = 1, mobileOptimized = false } = options;

  // 1. Furrowed tapered bark trunk with gentle root flare (~13.5% visible below lowest boughs)
  const trunkPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(baseRadius * 0.165, 0),
    new THREE.Vector2(baseRadius * 0.132, height * 0.045),
    new THREE.Vector2(baseRadius * 0.105, height * 0.11),
    new THREE.Vector2(baseRadius * 0.092, height * 0.16),
    new THREE.Vector2(baseRadius * 0.052, height * 0.56),
    new THREE.Vector2(0, height * 0.56),
  ];
  const trunkGeo = new THREE.LatheGeometry(trunkPts, 12);
  const tPos = trunkGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < tPos.count; i += 1) {
    const px = tPos.getX(i);
    const py = tPos.getY(i);
    const pz = tPos.getZ(i);
    const r = Math.hypot(px, pz);
    if (r > 0.002) {
      const a = Math.atan2(pz, px);
      const furrow = Math.sin(a * 7 + seed * 1.9 + py * 4.5) * 0.008 * baseRadius;
      const scale = (r + furrow) / r;
      tPos.setX(i, px * scale);
      tPos.setZ(i, pz * scale);
    }
  }
  trunkGeo.computeVertexNormals();

  // 2. Overlapping feathered evergreen bough tiers + thick rounded 3D snow ledges on EVERY tier
  const fPos: number[] = [];
  const fUv: number[] = [];
  const fCol: number[] = [];
  const fIdx: number[] = [];
  let fVertOffset = 0;

  const sPos: number[] = [];
  const sUv: number[] = [];
  const sCol: number[] = [];
  const sIdx: number[] = [];
  let sVertOffset = 0;

  // B3 Nordic spruce palette (rich deep pine under-tiers -> frosted moonlight feather tips)
  const cShadowCollar = new THREE.Color('#0b2217');
  const cValley = new THREE.Color('#113423');
  const cMidGreen = new THREE.Color('#1c4d35');
  const cFrondRidge = new THREE.Color('#2f6e4e');
  const cFrostTip = new THREE.Color('#7ea89d');
  const cUnderside = new THREE.Color('#091b12');

  // B3 3D snow ledge shading palette (glacial AO shadow crease -> crisp moonlit white crest -> soft blue lip)
  const cSnowCrease = new THREE.Color('#88a7c7');
  const cSnowShoulder = new THREE.Color('#cfe2f4');
  const cSnowCrest = new THREE.Color('#f4f9ff');
  const cSnowPeak = new THREE.Color('#f8fcff');
  const cSnowBrow = new THREE.Color('#e4f0fb');
  const cSnowLip = new THREE.Color('#a4c1de');
  const cSnowTuck = new THREE.Color('#7f9dbc');
  const tmpCol = new THREE.Color();

  // Shared helper computing exact point on tier's feathered evergreen surface
  const evalTierSurface = (
    u: number,
    theta: number,
    sNorm: number,
    tierR: number,
    yTop: number,
    yBot: number,
    lobes: number,
    lobeVar: number,
  ): { r: number; y: number; ridge: number; frond: number } => {
    const wave = 0.5 + 0.5 * Math.cos(lobes * (sNorm * Math.PI * 2));
    const ridge = Math.pow(wave, 1.32);
    const frondWave = 0.5 + 0.5 * Math.cos(lobes * 3 * (sNorm * Math.PI * 2) + 0.4);
    const frond = Math.pow(frondWave, 1.4);

    // Concave flaring alpine spire skirt (sweeps gently outward near the drooping hem)
    const flare = Math.pow(u, 0.84) + 0.24 * Math.pow(u, 2.35);
    const primaryLobe = 0.72 + 0.34 * ridge;
    const hemFeatherMask = THREE.MathUtils.smoothstep(u, 0.52, 0.96);
    const frondExt = 1.0 + (frond - 0.38) * 0.14 * hemFeatherMask;
    const r = Math.max(0.002, tierR * flare * primaryLobe * lobeVar * frondExt);

    const tierH = yTop - yBot;
    const hemDroop = Math.pow(u, 2.0) * tierH * 0.24 * (ridge - 0.32);
    const frondDroop = hemFeatherMask * tierH * 0.065 * (frond - 0.4);
    const y = THREE.MathUtils.lerp(yTop, yBot, Math.pow(u, 0.9)) - hemDroop - frondDroop;

    void theta;
    return { r, y, ridge, frond };
  };

  for (let k = 0; k < tiers; k += 1) {
    const tf = tiers > 1 ? k / (tiers - 1) : 0;
    const isTop = k === tiers - 1;
    const yTop = THREE.MathUtils.lerp(height * 0.3, height * 0.9, tf);
    const yBot = THREE.MathUtils.lerp(height * 0.115, height * 0.78, tf);
    const tierR = baseRadius * (1.0 - Math.pow(tf, 0.78) * 0.76);
    const lobes = Math.round(9 - tf * 3);
    const segsPerLobe = mobileOptimized ? 6 : 8;
    const segsS = lobes * segsPerLobe;
    const phase = k * (Math.PI / lobes) * 1.15 + seed * 1.43;

    const lobeVars: number[] = [];
    for (let l = 0; l < lobes; l += 1) {
      lobeVars.push(0.9 + hashPine(seed * 73 + k * 19 + l * 7) * 0.22);
    }
    const sampleLobeVar = (sNorm: number): number => {
      const f = sNorm * lobes;
      const i0 = Math.floor(f) % lobes;
      const i1 = (i0 + 1) % lobes;
      const t = f - Math.floor(f);
      const st = t * t * (3 - 2 * t);
      return THREE.MathUtils.lerp(lobeVars[i0], lobeVars[i1], st);
    };

    // --- Evergreen Feathered Tier ---
    const ringsV = 10; // 0=inner collar, 1..7=flaring skirt, 8=underside tuck, 9=inner base
    const cols = segsS + 1;
    const tierH = yTop - yBot;

    for (let v = 0; v < ringsV; v += 1) {
      for (let s = 0; s <= segsS; s += 1) {
        const sNorm = (s % segsS) / segsS;
        const theta = sNorm * Math.PI * 2 + phase;
        const lobeVar = sampleLobeVar(sNorm);

        let r = 0;
        let y = yTop;
        let uvV = 0;

        if (v === 0) {
          r = tierR * 0.24;
          y = yTop + tierH * 0.04;
          uvV = 0;
          tmpCol.copy(cShadowCollar);
        } else if (v <= 7) {
          const u = v / 7;
          const pt = evalTierSurface(u, theta, sNorm, tierR, yTop, yBot, lobes, lobeVar);
          r = pt.r;
          y = pt.y;
          uvV = u * 1.6;

          tmpCol.copy(cValley).lerp(cMidGreen, THREE.MathUtils.smoothstep(pt.ridge, 0.14, 0.72));
          if (u > 0.45) {
            const frondLift =
              THREE.MathUtils.smoothstep(pt.ridge * 0.65 + pt.frond * 0.35, 0.42, 0.96) *
              THREE.MathUtils.smoothstep(u, 0.45, 0.95);
            tmpCol.lerp(cFrondRidge, frondLift * 0.88);
          }
          if (u > 0.85) {
            const frostMask =
              THREE.MathUtils.smoothstep(u, 0.85, 1.0) * (0.55 + pt.frond * 0.45);
            tmpCol.lerp(cFrostTip, frostMask * 0.32);
          }
          if (!isTop && u < 0.36) {
            tmpCol.lerp(cShadowCollar, (1 - u / 0.36) * 0.74);
          }
        } else if (v === 8) {
          const hem = evalTierSurface(1.0, theta, sNorm, tierR, yTop, yBot, lobes, lobeVar);
          r = hem.r * 0.72;
          y = hem.y + tierH * 0.085;
          uvV = 1.75;
          tmpCol.copy(cUnderside);
        } else {
          r = 0;
          y = yBot + tierH * 0.22;
          uvV = 1.9;
          tmpCol.copy(cUnderside);
        }

        fPos.push(Math.cos(theta) * r, y, Math.sin(theta) * r);
        fUv.push(sNorm * lobes * 1.4, uvV);
        fCol.push(tmpCol.r, tmpCol.g, tmpCol.b);
      }
    }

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

    // --- Billowy 3D Rounded Snow Ledge Draping EVERY Single Tier (p = 0..6) ---
    const pCount = 7;
    const snowThick = tierR * (0.12 + (isTop ? 0.03 : 0));

    for (let p = 0; p < pCount; p += 1) {
      for (let s = 0; s <= segsS; s += 1) {
        const sNorm = (s % segsS) / segsS;
        const theta = sNorm * Math.PI * 2 + phase;
        const lobeVar = sampleLobeVar(sNorm);
        const wave = 0.5 + 0.5 * Math.cos(lobes * (sNorm * Math.PI * 2));
        const ridge = Math.pow(wave, 1.32);
        // Smooth secondary drift billow so snow shelves look organically sculpted, never rigid!
        const driftWave = 0.92 + 0.14 * Math.sin(lobes * 2 * (sNorm * Math.PI * 2) + k * 1.7 + seed);
        // Keep ~35-42% feathery dark-green pine needle fringe cleanly visible beneath every snow ledge (matching B3!)
        const uEdge = THREE.MathUtils.clamp(0.58 + 0.14 * ridge + (driftWave - 1.0) * 0.16, 0.55, 0.74);

        let u = 0.16;
        let rOff = 0;
        let yOff = 0;
        let uvV = 0;

        switch (p) {
          case 0: // tucked inside upper collar shadow
            u = 0.14;
            rOff = -0.01 * tierR;
            yOff = 0.0;
            uvV = 0.0;
            tmpCol.copy(cSnowCrease);
            break;
          case 1: // emerging shoulder
            u = 0.25;
            rOff = 0.022 * tierR;
            yOff = snowThick * 0.44 * driftWave;
            uvV = 0.22;
            tmpCol.copy(cSnowShoulder);
            break;
          case 2: // upper plush swell
            u = 0.41;
            rOff = 0.036 * tierR;
            yOff = snowThick * 0.78 * driftWave;
            uvV = 0.48;
            tmpCol.copy(cSnowCrest);
            break;
          case 3: // outer pillow peak
            u = THREE.MathUtils.lerp(0.46, uEdge - 0.05, 0.8);
            rOff = 0.048 * tierR;
            yOff = snowThick * 0.88 * driftWave;
            uvV = 0.72;
            tmpCol.copy(cSnowPeak);
            break;
          case 4: // rounded snow-ledge brow
            u = uEdge;
            rOff = 0.054 * tierR;
            yOff = snowThick * 0.58 * driftWave;
            uvV = 0.88;
            tmpCol.copy(cSnowBrow);
            break;
          case 5: // lower curved snow overhang lip
            u = uEdge + 0.022;
            rOff = 0.03 * tierR;
            yOff = snowThick * 0.16 * driftWave;
            uvV = 1.0;
            tmpCol.copy(cSnowLip);
            break;
          default: // clean inner tuck back into green foliage
            u = uEdge - 0.05;
            rOff = -0.018 * tierR;
            yOff = -0.008 * tierR;
            uvV = 1.1;
            tmpCol.copy(cSnowTuck);
            break;
        }

        const basePt = evalTierSurface(
          THREE.MathUtils.clamp(u, 0.08, 0.96),
          theta,
          sNorm,
          tierR,
          yTop,
          yBot,
          lobes,
          lobeVar,
        );
        const rr = Math.max(0.002, basePt.r + rOff);
        const yy = basePt.y + yOff;

        sPos.push(Math.cos(theta) * rr, yy, Math.sin(theta) * rr);
        sUv.push(sNorm * lobes * 1.2, uvV);
        sCol.push(tmpCol.r, tmpCol.g, tmpCol.b);
      }
    }

    for (let p = 0; p < pCount - 1; p += 1) {
      for (let s = 0; s < segsS; s += 1) {
        const a = sVertOffset + p * cols + s;
        const b = a + 1;
        const c = a + cols;
        const d = c + 1;
        sIdx.push(a, b, c, b, d, c);
      }
    }
    sVertOffset += pCount * cols;
  }

  // 3. Tall Slender Snow-Hooded Crown Spire (matching B3's iconic graceful snow-tipped peak!)
  const spireLobes = 6;
  const spireSegs = spireLobes * (mobileOptimized ? 5 : 7);
  const spireCols = spireSegs + 1;
  const spireRings = 9;
  const spireTopY = height * 1.03;
  const spireBotY = height * 0.855;
  const spireBaseR = baseRadius * 0.215;

  for (let v = 0; v < spireRings; v += 1) {
    const u = v / (spireRings - 1); // 0 apex -> 1 scalloped hem
    for (let s = 0; s <= spireSegs; s += 1) {
      const sNorm = (s % spireSegs) / spireSegs;
      const theta = sNorm * Math.PI * 2 + seed * 1.43;
      const scallop = 0.5 + 0.5 * Math.cos(spireLobes * (sNorm * Math.PI * 2));
      const sr =
        v === 0
          ? 0
          : v === spireRings - 1
            ? spireBaseR * (0.76 + 0.24 * scallop) * 0.72
            : spireBaseR * (Math.pow(u, 0.86) + 0.14 * u * u) * (0.78 + 0.28 * scallop);
      const sy =
        v === spireRings - 1
          ? spireBotY + (spireTopY - spireBotY) * 0.08
          : THREE.MathUtils.lerp(spireTopY, spireBotY, Math.pow(u, 0.88)) -
            Math.pow(u, 2.2) * (spireTopY - spireBotY) * 0.16 * (scallop - 0.35);

      sPos.push(Math.cos(theta) * sr, sy, Math.sin(theta) * sr);
      sUv.push(sNorm * 3.0, u * 1.4);
      if (v === spireRings - 1) tmpCol.copy(cSnowTuck);
      else if (u < 0.45) tmpCol.copy(cSnowPeak);
      else if (u < 0.82) tmpCol.copy(cSnowCrest).lerp(cSnowBrow, (u - 0.45) / 0.37);
      else tmpCol.copy(cSnowLip);
      sCol.push(tmpCol.r, tmpCol.g, tmpCol.b);
    }
  }
  for (let v = 0; v < spireRings - 1; v += 1) {
    for (let s = 0; s < spireSegs; s += 1) {
      const a = sVertOffset + v * spireCols + s;
      const b = a + 1;
      const c = a + spireCols;
      const d = c + 1;
      sIdx.push(a, b, c, b, d, c);
    }
  }

  const foliageGeo = new THREE.BufferGeometry();
  foliageGeo.setAttribute('position', new THREE.Float32BufferAttribute(fPos, 3));
  foliageGeo.setAttribute('uv', new THREE.Float32BufferAttribute(fUv, 2));
  foliageGeo.setAttribute('color', new THREE.Float32BufferAttribute(fCol, 3));
  foliageGeo.setIndex(fIdx);
  foliageGeo.computeVertexNormals();

  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
  snowGeo.setAttribute('uv', new THREE.Float32BufferAttribute(sUv, 2));
  snowGeo.setAttribute('color', new THREE.Float32BufferAttribute(sCol, 3));
  snowGeo.setIndex(sIdx);
  snowGeo.computeVertexNormals();

  return { foliageGeo, snowGeo, trunkGeo };
}
