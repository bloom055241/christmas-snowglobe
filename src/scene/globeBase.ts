import * as THREE from 'three';

export interface GlobeBase {
  group: THREE.Group;
  setPlaqueText: (headline: string, subtitle: string) => void;
  update: (dt: number, musicPlaying: boolean) => void;
  dispose: () => void;
}

function createWalnutTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#2a1811');
  grad.addColorStop(0.45, '#3b2217');
  grad.addColorStop(0.85, '#24140e');
  grad.addColorStop(1, '#1b0f0a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Fine organic wood grain streaks
  for (let i = 0; i < 90; i += 1) {
    const y = (i / 90) * 256;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(18, 8, 4, 0.24)' : 'rgba(96, 58, 36, 0.16)';
    ctx.lineWidth = 1 + (i % 3);
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= 512; x += 32) {
      const wave = Math.sin(x * 0.025 + i * 0.7) * 3.5;
      ctx.lineTo(x, y + wave);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(2, 1);
  return tex;
}

function drawBrassPlaque(canvas: HTMLCanvasElement, headline: string, subtitle: string): void {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;

  // Brushed antique brass background
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#9c7942');
  grad.addColorStop(0.28, '#dfbe7e');
  grad.addColorStop(0.55, '#c59d58');
  grad.addColorStop(0.82, '#e3c78d');
  grad.addColorStop(1, '#8c6935');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle horizontal brushed sheen lines
  ctx.strokeStyle = 'rgba(255, 245, 220, 0.09)';
  ctx.lineWidth = 1;
  for (let y = 4; y < h; y += 5) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Fine engraved double border & corner rivets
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

export function createGlobeBase(initialHeadline: string, initialSubtitle: string): GlobeBase {
  const group = new THREE.Group();
  group.name = 'GlobeBase';

  const woodTex = createWalnutTexture();
  const woodMat = new THREE.MeshStandardMaterial({
    map: woodTex,
    roughness: 0.42,
    metalness: 0.08,
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: '#d6b273',
    roughness: 0.24,
    metalness: 0.9,
  });

  const darkBrassMat = new THREE.MeshStandardMaterial({
    color: '#8f6e3a',
    roughness: 0.34,
    metalness: 0.85,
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

  // 2. Brushed Antique-Brass Trim Collars (Upper Bezel & Lower Skirt)
  const upperRingGeo = new THREE.TorusGeometry(2.35, 0.068, 20, 72);
  const upperRing = new THREE.Mesh(upperRingGeo, brassMat);
  upperRing.rotation.x = Math.PI / 2;
  upperRing.position.y = -0.06;
  group.add(upperRing);

  const midBeadGeo = new THREE.TorusGeometry(2.18, 0.032, 14, 72);
  const midBead = new THREE.Mesh(midBeadGeo, darkBrassMat);
  midBead.rotation.x = Math.PI / 2;
  midBead.position.y = -0.34;
  group.add(midBead);

  const lowerRingGeo = new THREE.TorusGeometry(2.52, 0.052, 16, 72);
  const lowerRing = new THREE.Mesh(lowerRingGeo, brassMat);
  lowerRing.rotation.x = Math.PI / 2;
  lowerRing.position.y = -1.36;
  group.add(lowerRing);

  // 3. Curved Front Engraved Brass Dedication Plaque
  const plaqueCanvas = document.createElement('canvas');
  plaqueCanvas.width = 768;
  plaqueCanvas.height = 240;
  drawBrassPlaque(plaqueCanvas, initialHeadline, initialSubtitle);

  const plaqueTex = new THREE.CanvasTexture(plaqueCanvas);
  plaqueTex.colorSpace = THREE.SRGBColorSpace;
  plaqueTex.anisotropy = 4;

  const plaqueArc = 0.68; // radians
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

  // 4. Mechanical Brass Wind-Up Music Box Key on the right flank (+X)
  const keyPivot = new THREE.Group();
  keyPivot.position.set(2.16, -0.82, 0.12);
  keyPivot.rotation.y = -0.08;

  // Brass escutcheon collar mounted on pedestal side
  const escutcheon = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.08, 24), darkBrassMat);
  escutcheon.rotation.z = Math.PI / 2;
  keyPivot.add(escutcheon);

  // Rotating key shaft + Victorian bow handle
  const keySpinner = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.42, 16), brassMat);
  shaft.rotation.z = Math.PI / 2;
  shaft.position.x = 0.21;
  keySpinner.add(shaft);

  const bowLeft = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.036, 12, 24), brassMat);
  bowLeft.position.set(0.46, 0.11, 0);
  bowLeft.rotation.y = Math.PI / 2;
  keySpinner.add(bowLeft);

  const bowRight = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.036, 12, 24), brassMat);
  bowRight.position.set(0.46, -0.11, 0);
  bowRight.rotation.y = Math.PI / 2;
  keySpinner.add(bowRight);

  const keyHub = new THREE.Mesh(new THREE.SphereGeometry(0.072, 16, 12), brassMat);
  keyHub.position.set(0.42, 0, 0);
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
      woodTex.dispose();
      woodMat.dispose();
      brassMat.dispose();
      darkBrassMat.dispose();
      plaqueTex.dispose();
      plaqueMat.dispose();
    },
  };
}
