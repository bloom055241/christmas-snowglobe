import * as THREE from 'three';

export interface GlobeBase {
  group: THREE.Group;
  setPlaqueText: (headline: string, subtitle: string) => void;
  update: (dt: number, musicPlaying: boolean) => void;
  dispose: () => void;
}

function createWalnutMaps(): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = w;
  rCanvas.height = h;
  const rctx = rCanvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#2a1811');
  grad.addColorStop(0.45, '#3f2418');
  grad.addColorStop(0.85, '#24140e');
  grad.addColorStop(1, '#1a0e0a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  rctx.fillStyle = 'rgb(104,104,104)';
  rctx.fillRect(0, 0, w, h);

  // Fine organic smoked-walnut wood grain streaks
  for (let i = 0; i < 110; i += 1) {
    const y = (i / 110) * h;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(18, 8, 4, 0.28)' : 'rgba(104, 62, 38, 0.18)';
    ctx.lineWidth = 1 + (i % 3);
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= w; x += 24) {
      const wave = Math.sin(x * 0.025 + i * 0.7) * 3.5 + Math.cos(x * 0.06 + i * 1.3) * 1.2;
      ctx.lineTo(x, y + wave);
    }
    ctx.stroke();

    rctx.strokeStyle = i % 2 === 0 ? 'rgb(138,138,138)' : 'rgb(88,88,88)';
    rctx.lineWidth = 1.4;
    rctx.stroke();
  }

  // Derive Sobel tangent normalMap from luminance
  const src = ctx.getImageData(0, 0, w, h).data;
  const nCanvas = document.createElement('canvas');
  nCanvas.width = w;
  nCanvas.height = h;
  const nctx = nCanvas.getContext('2d')!;
  const nImg = nctx.createImageData(w, h);
  const lum = (x: number, y: number) => {
    const cx = (x + w) % w;
    const cy = Math.max(0, Math.min(h - 1, y));
    return src[(cy * w + cx) * 4] / 255;
  };
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const dx = (lum(x + 1, y) - lum(x - 1, y)) * 2.2;
      const dy = (lum(x, y + 1) - lum(x, y - 1)) * 2.2;
      const inv = 1 / Math.hypot(-dx, -dy, 1);
      const idx = (y * w + x) * 4;
      nImg.data[idx] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      nImg.data[idx + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
      nImg.data[idx + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      nImg.data[idx + 3] = 255;
    }
  }
  nctx.putImageData(nImg, 0, 0);

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.repeat.set(2, 1);

  const normalMap = new THREE.CanvasTexture(nCanvas);
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.ClampToEdgeWrapping;
  normalMap.repeat.set(2, 1);

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.ClampToEdgeWrapping;
  roughnessMap.repeat.set(2, 1);

  return { map, normalMap, roughnessMap };
}

function drawBrassPlaque(canvas: HTMLCanvasElement, headline: string, subtitle: string): void {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#9c7942');
  grad.addColorStop(0.28, '#dfbe7e');
  grad.addColorStop(0.55, '#c59d58');
  grad.addColorStop(0.82, '#e3c78d');
  grad.addColorStop(1, '#8c6935');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(255, 245, 220, 0.09)';
  ctx.lineWidth = 1;
  for (let y = 4; y < h; y += 5) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  ctx.strokeStyle = '#3d2810';
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 16, w - 36, h - 32);
  ctx.strokeStyle = 'rgba(255, 243, 214, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(24, 22, w - 48, h - 44);

  const rivets: Array<[number, number]> = [
    [40, 38],
    [w - 40, 38],
    [40, h - 38],
    [w - 40, h - 38],
  ];
  for (const [rx, ry] of rivets) {
    ctx.beginPath();
    ctx.arc(rx, ry, 7, 0, Math.PI * 2);
    ctx.fillStyle = '#5c3f1c';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(rx - 1.5, ry - 1.5, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = '#ebd39e';
    ctx.fill();
  }

  const cleanHeadline = headline.trim() || 'For You';
  const hasCjk = /[\u4e00-\u9fff]/.test(cleanHeadline) || /[\u4e00-\u9fff]/.test(subtitle);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const fontSize = cleanHeadline.length > 14 ? 46 : 58;
  ctx.font = hasCjk
    ? `600 ${fontSize}px "Noto Serif SC", "Cormorant Garamond", Georgia, serif`
    : `italic 600 ${fontSize}px "Cormorant Garamond", Georgia, serif`;
  ctx.fillStyle = 'rgba(255, 246, 224, 0.45)';
  ctx.fillText(cleanHeadline, w / 2 + 1.5, h * 0.42 + 1.5);
  ctx.fillStyle = '#261708';
  ctx.fillText(cleanHeadline, w / 2, h * 0.42);

  ctx.font = hasCjk
    ? '500 24px "Noto Serif SC", "Cormorant Garamond", Georgia, serif'
    : '500 26px "Cormorant Garamond", Georgia, serif';
  ctx.fillStyle = 'rgba(255, 246, 224, 0.35)';
  ctx.fillText(subtitle, w / 2 + 1, h * 0.72 + 1);
  ctx.fillStyle = '#3c250d';
  ctx.fillText(subtitle, w / 2, h * 0.72);
}

/**
 * Pierced Victorian scrollwork butterfly music-box key handle (ExtrudeGeometry).
 */
function createVictorianKeyBowGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.055);
  shape.bezierCurveTo(0.06, -0.055, 0.14, -0.18, 0.11, -0.26);
  shape.bezierCurveTo(0.08, -0.34, -0.08, -0.34, -0.11, -0.24);
  shape.bezierCurveTo(-0.13, -0.16, -0.06, -0.08, -0.04, -0.02);
  shape.lineTo(-0.04, 0.02);
  shape.bezierCurveTo(-0.06, 0.08, -0.13, 0.16, -0.11, 0.24);
  shape.bezierCurveTo(-0.08, 0.34, 0.08, 0.34, 0.11, 0.26);
  shape.bezierCurveTo(0.14, 0.18, 0.06, 0.055, 0, 0.055);
  shape.closePath();

  // Pierced ornamental teardrop cutouts inside each wing
  for (const s of [-1, 1]) {
    const hole = new THREE.Path();
    hole.absellipse(0.0, s * 0.20, 0.048, 0.072, 0, Math.PI * 2, false, 0);
    shape.holes.push(hole);
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.042,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 2,
    curveSegments: 16,
  });
  geo.center();
  return geo;
}

export function createGlobeBase(initialHeadline: string, initialSubtitle: string): GlobeBase {
  const group = new THREE.Group();
  group.name = 'GlobeBase';

  const woodMaps = createWalnutMaps();
  const woodMat = new THREE.MeshStandardMaterial({
    map: woodMaps.map,
    normalMap: woodMaps.normalMap,
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughnessMap: woodMaps.roughnessMap,
    roughness: 0.9,
    metalness: 0.08,
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: '#d9b574',
    roughness: 0.22,
    metalness: 0.92,
  });

  const darkBrassMat = new THREE.MeshStandardMaterial({
    color: '#8f6e3a',
    roughness: 0.32,
    metalness: 0.86,
  });

  // 1. Turned Smoked-Walnut Pedestal Profile (from tabletop y = -1.62 up to glass collar y = 0.0)
  const lathePoints: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -1.62),
    new THREE.Vector2(2.62, -1.62),
    new THREE.Vector2(2.66, -1.52),
    new THREE.Vector2(2.58, -1.42),
    new THREE.Vector2(2.44, -1.32),
    new THREE.Vector2(2.22, -1.16),
    new THREE.Vector2(2.14, -0.92),
    new THREE.Vector2(2.13, -0.58),
    new THREE.Vector2(2.22, -0.34),
    new THREE.Vector2(2.38, -0.16),
    new THREE.Vector2(2.35, -0.02),
    new THREE.Vector2(2.24, 0.0),
    new THREE.Vector2(0.0, 0.0),
  ];
  const pedestalGeo = new THREE.LatheGeometry(lathePoints, 72);
  const pedestal = new THREE.Mesh(pedestalGeo, woodMat);
  pedestal.castShadow = true;
  pedestal.receiveShadow = true;
  group.add(pedestal);

  // 2. Brushed Antique-Brass Trim Collars + Decorative Brass Beading
  const upperRing = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.068, 20, 72), brassMat);
  upperRing.rotation.x = Math.PI / 2;
  upperRing.position.y = -0.06;
  group.add(upperRing);

  const midBead = new THREE.Mesh(new THREE.TorusGeometry(2.18, 0.032, 14, 72), darkBrassMat);
  midBead.rotation.x = Math.PI / 2;
  midBead.position.y = -0.34;
  group.add(midBead);

  const lowerRing = new THREE.Mesh(new THREE.TorusGeometry(2.52, 0.052, 16, 72), brassMat);
  lowerRing.rotation.x = Math.PI / 2;
  lowerRing.position.y = -1.36;
  group.add(lowerRing);

  // Delicate instanced brass pearl beading along upper & lower molding rings
  const beadGeo = new THREE.SphereGeometry(0.022, 6, 5);
  const beadCount = 96;
  const beadInst = new THREE.InstancedMesh(beadGeo, brassMat, beadCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < beadCount; i += 1) {
    const isUpper = i < 48;
    const idx = isUpper ? i : i - 48;
    const a = (idx / 48) * Math.PI * 2;
    const r = isUpper ? 2.26 : 2.57;
    const y = isUpper ? -0.22 : -1.43;
    dummy.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
    dummy.updateMatrix();
    beadInst.setMatrixAt(i, dummy.matrix);
  }
  beadInst.instanceMatrix.needsUpdate = true;
  group.add(beadInst);

  // 3. Curved Front Engraved Brass Dedication Plaque
  const plaqueCanvas = document.createElement('canvas');
  plaqueCanvas.width = 768;
  plaqueCanvas.height = 240;
  drawBrassPlaque(plaqueCanvas, initialHeadline, initialSubtitle);

  const plaqueTex = new THREE.CanvasTexture(plaqueCanvas);
  plaqueTex.colorSpace = THREE.SRGBColorSpace;
  plaqueTex.anisotropy = 4;

  const plaqueArc = 0.68;
  const plaqueGeo = new THREE.CylinderGeometry(
    2.175,
    2.175,
    0.56,
    40,
    1,
    true,
    -plaqueArc / 2,
    plaqueArc,
  );
  const plaqueMat = new THREE.MeshStandardMaterial({
    map: plaqueTex,
    roughness: 0.28,
    metalness: 0.82,
  });
  const plaque = new THREE.Mesh(plaqueGeo, plaqueMat);
  plaque.position.y = -0.78;
  group.add(plaque);

  // 4. Sculpted Pierced Victorian Scrollwork Brass Wind-Up Key on right flank (+X)
  const keyPivot = new THREE.Group();
  keyPivot.position.set(2.16, -0.82, 0.12);
  keyPivot.rotation.y = -0.08;

  const escutcheon = new THREE.Mesh(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.06, -0.04),
        new THREE.Vector2(0.19, -0.04),
        new THREE.Vector2(0.21, 0.0),
        new THREE.Vector2(0.16, 0.04),
        new THREE.Vector2(0.09, 0.06),
        new THREE.Vector2(0.06, 0.06),
      ],
      24,
    ),
    darkBrassMat,
  );
  escutcheon.rotation.z = -Math.PI / 2;
  keyPivot.add(escutcheon);

  const keySpinner = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.052, 0.42, 16), brassMat);
  shaft.rotation.z = Math.PI / 2;
  shaft.position.x = 0.21;
  keySpinner.add(shaft);

  const keyCollar = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.015, 8, 18), darkBrassMat);
  keyCollar.rotation.y = Math.PI / 2;
  keyCollar.position.x = 0.38;
  keySpinner.add(keyCollar);

  const keyBow = new THREE.Mesh(createVictorianKeyBowGeometry(), brassMat);
  keyBow.position.set(0.45, 0, 0);
  keyBow.rotation.y = Math.PI / 2;
  keySpinner.add(keyBow);

  const keyHub = new THREE.Mesh(new THREE.SphereGeometry(0.066, 16, 12), brassMat);
  keyHub.position.set(0.43, 0, 0);
  keySpinner.add(keyHub);

  keyPivot.add(keySpinner);
  group.add(keyPivot);

  let spinSpeed = 0;

  return {
    group,
    setPlaqueText(headline: string, subtitle: string) {
      drawBrassPlaque(plaqueCanvas, headline, subtitle);
      plaqueTex.needsUpdate = true;
    },
    update(dt: number, musicPlaying: boolean) {
      const targetSpeed = musicPlaying ? 0.92 : 0;
      spinSpeed += (targetSpeed - spinSpeed) * Math.min(1, dt * 3.5);
      keySpinner.rotation.x += spinSpeed * dt;
    },
    dispose() {
      group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
        }
      });
      woodMaps.map.dispose();
      woodMaps.normalMap.dispose();
      woodMaps.roughnessMap.dispose();
      woodMat.dispose();
      brassMat.dispose();
      darkBrassMat.dispose();
      plaqueTex.dispose();
      plaqueMat.dispose();
    },
  };
}
