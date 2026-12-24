import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { AmbientMood } from '../state/cardState';

export interface MoodPalette {
  skyTop: THREE.Color;
  skyHorizon: THREE.Color;
  auroraA: THREE.Color;
  auroraB: THREE.Color;
  auroraC: THREE.Color;
  moonColor: THREE.Color;
  moonIntensity: number;
  ambientColor: THREE.Color;
  ambientIntensity: number;
  fogColor: THREE.Color;
}

export const MOOD_PALETTES: Record<AmbientMood, MoodPalette> = {
  aurora: {
    skyTop: new THREE.Color('#040914'),
    skyHorizon: new THREE.Color('#0d1f33'),
    auroraA: new THREE.Color('#2fb09c'),
    auroraB: new THREE.Color('#6ec9b5'),
    auroraC: new THREE.Color('#cf9f68'),
    moonColor: new THREE.Color('#b6d2fa'),
    moonIntensity: 1.1,
    ambientColor: new THREE.Color('#476585'),
    ambientIntensity: 0.42,
    fogColor: new THREE.Color('#07101d'),
  },
  hearth: {
    skyTop: new THREE.Color('#090710'),
    skyHorizon: new THREE.Color('#1f151f'),
    auroraA: new THREE.Color('#c77c4e'),
    auroraB: new THREE.Color('#deb775'),
    auroraC: new THREE.Color('#804050'),
    moonColor: new THREE.Color('#f2c79a'),
    moonIntensity: 1.0,
    ambientColor: new THREE.Color('#61493d'),
    ambientIntensity: 0.46,
    fogColor: new THREE.Color('#120c14'),
  },
  moonlit: {
    skyTop: new THREE.Color('#040a16'),
    skyHorizon: new THREE.Color('#132640'),
    auroraA: new THREE.Color('#5d99db'),
    auroraB: new THREE.Color('#b3d4f7'),
    auroraC: new THREE.Color('#7f93db'),
    moonColor: new THREE.Color('#cce4ff'),
    moonIntensity: 1.25,
    ambientColor: new THREE.Color('#4e6c90'),
    ambientIntensity: 0.48,
    fogColor: new THREE.Color('#091324'),
  },
};

export interface OutdoorEnvironment {
  group: THREE.Group;
  envMap: THREE.Texture;
  setMood: (mood: AmbientMood) => void;
  setAuroraBoost: (boost: number) => void;
  spawnShootingStar: (worldDir?: THREE.Vector3) => void;
  summonSleigh: () => void;
  launchFireworksShow: (grand?: boolean) => void;
  update: (elapsed: number, dt: number) => void;
  dispose: () => void;
}

export function createOutdoorEnvironment(renderer: THREE.WebGLRenderer): OutdoorEnvironment {
  const group = new THREE.Group();
  group.name = 'OutdoorEnvironment';

  // Procedural studio reflection environment for crisp crystal glass & brass highlights
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new RoomEnvironment();
  const envTarget = pmrem.fromScene(envScene, 0.04);
  envScene.dispose();
  pmrem.dispose();

  // 1. Deep Winter Night Sky Dome + Painterly Aurora Borealis GLSL
  const skyUniforms = {
    uTime: { value: 0 },
    uTopColor: { value: MOOD_PALETTES.aurora.skyTop.clone() },
    uHorizonColor: { value: MOOD_PALETTES.aurora.skyHorizon.clone() },
    uAuroraA: { value: MOOD_PALETTES.aurora.auroraA.clone() },
    uAuroraB: { value: MOOD_PALETTES.aurora.auroraB.clone() },
    uAuroraC: { value: MOOD_PALETTES.aurora.auroraC.clone() },
    uAuroraBoost: { value: 1.0 },
  };

  const skyGeo = new THREE.SphereGeometry(42, 48, 32);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: skyUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uAuroraA;
      uniform vec3 uAuroraB;
      uniform vec3 uAuroraC;
      uniform float uAuroraBoost;
      varying vec3 vWorldDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = rot * p * 2.05;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 col = mix(uHorizonColor, uTopColor, smoothstep(0.38, 0.88, h));

        // Soft glowing moon mist behind the globe
        vec3 moonDir = normalize(vec3(-0.42, 0.52, -0.74));
        float moonGlow = pow(max(dot(dir, moonDir), 0.0), 18.0);
        col += vec3(0.18, 0.25, 0.36) * moonGlow * 0.65;

        // Aurora borealis ribbons in upper sky dome
        if (dir.y > 0.02) {
          vec2 uv = dir.xz / (dir.y + 0.38);
          float wave1 = fbm(vec2(uv.x * 1.1 + uTime * 0.045, uv.y * 0.6 - uTime * 0.025));
          float wave2 = fbm(vec2(uv.x * 1.8 - uTime * 0.035, uv.y * 1.2 + wave1 * 1.8));
          float curtain = smoothstep(0.36, 0.78, wave2) * smoothstep(0.03, 0.24, dir.y) * smoothstep(0.88, 0.34, dir.y);

          // Vertical shimmering striations
          float rays = 0.62 + 0.38 * sin(uv.x * 14.0 + wave1 * 9.0 + uTime * 0.5);
          float band = curtain * rays;

          vec3 auroraCol = mix(uAuroraA, uAuroraB, smoothstep(0.15, 0.55, dir.y));
          auroraCol = mix(auroraCol, uAuroraC, smoothstep(0.45, 0.75, wave1) * 0.52);

          col += auroraCol * band * 0.52 * uAuroraBoost;
        }

        // Subtle warm horizon table-glow below equator
        float lower = smoothstep(0.5, 0.12, h);
        col = mix(col, uTopColor * 0.65, lower * 0.75);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  skyMesh.matrixAutoUpdate = false;
  skyMesh.updateMatrix();
  group.add(skyMesh);

  // 2. Twinkling Starfield
  const starCount = 720;
  const starPos = new Float32Array(starCount * 3);
  const starPhase = new Float32Array(starCount);
  const starSize = new Float32Array(starCount);
  const starTint = new Float32Array(starCount * 3);
  const tintPalette = [
    new THREE.Color('#f7f2e8'),
    new THREE.Color('#cfe4ff'),
    new THREE.Color('#f3d59b'),
  ];

  for (let i = 0; i < starCount; i += 1) {
    const u = Math.random();
    const v = Math.random();
    const theta = u * Math.PI * 2;
    const phi = Math.acos(0.05 + v * 0.94); // Mostly upper sky
    const r = 24 + Math.random() * 14;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi) - 1.0;
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

    starPhase[i] = Math.random() * Math.PI * 2;
    starSize[i] = 1.4 + Math.pow(Math.random(), 2.4) * 3.6;
    const tint = tintPalette[i % tintPalette.length];
    starTint[i * 3] = tint.r;
    starTint[i * 3 + 1] = tint.g;
    starTint[i * 3 + 2] = tint.b;
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('aPhase', new THREE.BufferAttribute(starPhase, 1));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSize, 1));
  starGeo.setAttribute('aTint', new THREE.BufferAttribute(starTint, 3));

  const starUniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
  };
  const starMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: starUniforms,
    vertexShader: /* glsl */ `
      attribute float aPhase;
      attribute float aSize;
      attribute vec3 aTint;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vTwinkle;
      varying vec3 vTint;

      void main() {
        vTint = aTint;
        vTwinkle = 0.55 + 0.45 * sin(uTime * (1.2 + fract(aPhase) * 1.4) + aPhase);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * uPixelRatio * (18.0 / max(1.0, -mv.z));
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vTwinkle;
      varying vec3 vTint;
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        float d = length(p);
        if (d > 0.5) discard;
        float core = exp(-d * d * 24.0);
        float halo = smoothstep(0.5, 0.0, d) * 0.35;
        gl_FragColor = vec4(vTint * (core + halo) * vTwinkle * 1.35, (core + halo) * vTwinkle);
      }
    `,
  });
  const stars = new THREE.Points(starGeo, starMat);
  stars.frustumCulled = false;
  group.add(stars);

  // 3. Soft Ambient Outer Winter Dust (subtle depth outside the globe)
  const dustCount = 160;
  const dustPos = new Float32Array(dustCount * 3);
  const dustSeed = new Float32Array(dustCount);
  for (let i = 0; i < dustCount; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const radius = 3.8 + Math.random() * 8.5;
    dustPos[i * 3] = Math.cos(angle) * radius;
    dustPos[i * 3 + 1] = -1.2 + Math.random() * 7.8;
    dustPos[i * 3 + 2] = Math.sin(angle) * radius;
    dustSeed[i] = Math.random() * Math.PI * 2;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(dustSeed, 1));
  const dustUniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
  };
  const dustMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: dustUniforms,
    vertexShader: /* glsl */ `
      attribute float aSeed;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vAlpha;
      void main() {
        vec3 pos = position;
        pos.y = mod(pos.y - uTime * (0.14 + fract(aSeed) * 0.08) + 1.4, 8.2) - 1.4;
        pos.x += sin(uTime * 0.45 + aSeed) * 0.25;
        pos.z += cos(uTime * 0.35 + aSeed * 1.3) * 0.25;
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_PointSize = (2.6 + fract(aSeed * 3.1) * 2.2) * uPixelRatio * (8.5 / max(1.0, -mv.z));
        vAlpha = 0.22 + 0.16 * sin(uTime * 0.9 + aSeed);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float soft = smoothstep(0.5, 0.0, d);
        gl_FragColor = vec4(vec3(0.84, 0.91, 1.0) * soft, soft * vAlpha);
      }
    `,
  });
  const outerDust = new THREE.Points(dustGeo, dustMat);
  outerDust.frustumCulled = false;
  group.add(outerDust);

  // 4. Seamless Grounded Shadow & Candlelit Reflection Pool (melts softly into the night horizon)
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 512;
  shadowCanvas.height = 512;
  const sctx = shadowCanvas.getContext('2d')!;
  const grad = sctx.createRadialGradient(256, 256, 48, 256, 256, 252);
  grad.addColorStop(0.0, 'rgba(3, 6, 12, 0.94)');
  grad.addColorStop(0.42, 'rgba(6, 11, 20, 0.76)');
  grad.addColorStop(0.62, 'rgba(214, 178, 115, 0.14)');
  grad.addColorStop(0.82, 'rgba(18, 30, 48, 0.14)');
  grad.addColorStop(1.0, 'rgba(7, 13, 23, 0)');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 512, 512);

  const shadowTex = new THREE.CanvasTexture(shadowCanvas);
  shadowTex.colorSpace = THREE.SRGBColorSpace;
  const tableGeo = new THREE.PlaneGeometry(11.5, 11.5);
  const tableMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
  });
  const table = new THREE.Mesh(tableGeo, tableMat);
  table.rotation.x = -Math.PI / 2;
  table.position.y = -1.62;
  table.matrixAutoUpdate = false;
  table.updateMatrix();
  group.add(table);

  // 5. Sculpted Heirloom Victorian Santa Sleigh + 4 Articulated Galloping Reindeer + Stardust Ribbon (0 extra lights!)
  const sleighGroup = new THREE.Group();
  sleighGroup.name = 'AuroraSantaSleigh';
  sleighGroup.visible = false;
  group.add(sleighGroup);

  // Soft additive glow sprite texture shared by sleigh carriage lantern & Rudolph's glowing ruby nose
  const glowSpriteCanvas = document.createElement('canvas');
  glowSpriteCanvas.width = 128;
  glowSpriteCanvas.height = 128;
  const gctx = glowSpriteCanvas.getContext('2d')!;
  const gGrad = gctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  gGrad.addColorStop(0.0, 'rgba(255, 252, 240, 1.0)');
  gGrad.addColorStop(0.26, 'rgba(255, 224, 158, 0.72)');
  gGrad.addColorStop(0.58, 'rgba(255, 178, 96, 0.22)');
  gGrad.addColorStop(1.0, 'rgba(255, 160, 80, 0.0)');
  gctx.fillStyle = gGrad;
  gctx.fillRect(0, 0, 128, 128);
  const sleighGlowTex = new THREE.CanvasTexture(glowSpriteCanvas);
  sleighGlowTex.colorSpace = THREE.SRGBColorSpace;

  // Sculpted PBR materials with balanced warm self-luminance so fine shapes read crisply against the midnight aurora
  const sleighCrimsonMat = new THREE.MeshStandardMaterial({
    color: '#b21e32',
    emissive: '#590d18',
    emissiveIntensity: 0.58,
    roughness: 0.28,
    metalness: 0.16,
  });
  const sleighVelvetMat = new THREE.MeshStandardMaterial({
    color: '#6e1423',
    emissive: '#2c070d',
    emissiveIntensity: 0.45,
    roughness: 0.82,
    metalness: 0.04,
  });
  const sleighGoldMat = new THREE.MeshStandardMaterial({
    color: '#f5d27e',
    emissive: '#b5842e',
    emissiveIntensity: 0.56,
    roughness: 0.22,
    metalness: 0.86,
  });
  const sleighWoodMat = new THREE.MeshStandardMaterial({
    color: '#5a321c',
    emissive: '#26140a',
    emissiveIntensity: 0.42,
    roughness: 0.65,
    metalness: 0.08,
  });
  const santaFurMat = new THREE.MeshStandardMaterial({
    color: '#fbf6ed',
    emissive: '#cfc4b2',
    emissiveIntensity: 0.44,
    roughness: 0.88,
    metalness: 0.0,
  });
  const santaSkinMat = new THREE.MeshStandardMaterial({
    color: '#f5c2a2',
    emissive: '#8f593e',
    emissiveIntensity: 0.42,
    roughness: 0.65,
    metalness: 0.0,
  });
  const leatherDarkMat = new THREE.MeshStandardMaterial({
    color: '#251a18',
    emissive: '#100a09',
    emissiveIntensity: 0.35,
    roughness: 0.58,
    metalness: 0.14,
  });
  const deerCoatMat = new THREE.MeshStandardMaterial({
    color: '#9b643d',
    emissive: '#4d2d17',
    emissiveIntensity: 0.48,
    roughness: 0.72,
    metalness: 0.04,
  });
  const deerRuffMat = new THREE.MeshStandardMaterial({
    color: '#ede0ca',
    emissive: '#8e7c62',
    emissiveIntensity: 0.42,
    roughness: 0.86,
    metalness: 0.0,
  });
  const antlerMat = new THREE.MeshStandardMaterial({
    color: '#efe0be',
    emissive: '#a48d62',
    emissiveIntensity: 0.48,
    roughness: 0.48,
    metalness: 0.12,
  });
  const sackMat = new THREE.MeshStandardMaterial({
    color: '#9e7a52',
    emissive: '#4c3820',
    emissiveIntensity: 0.4,
    roughness: 0.9,
    metalness: 0.0,
  });
  const giftEmeraldMat = new THREE.MeshStandardMaterial({
    color: '#1f6e52',
    emissive: '#0c3325',
    emissiveIntensity: 0.46,
    roughness: 0.42,
    metalness: 0.12,
  });
  const giftSapphireMat = new THREE.MeshStandardMaterial({
    color: '#285896',
    emissive: '#11294a',
    emissiveIntensity: 0.46,
    roughness: 0.42,
    metalness: 0.14,
  });
  const lanternCoreMat = new THREE.MeshBasicMaterial({ color: '#fff3c4' });
  const rudolphNoseMat = new THREE.MeshBasicMaterial({ color: '#ff3648' });

  const sleighMaterials: THREE.Material[] = [
    sleighCrimsonMat,
    sleighVelvetMat,
    sleighGoldMat,
    sleighWoodMat,
    santaFurMat,
    santaSkinMat,
    leatherDarkMat,
    deerCoatMat,
    deerRuffMat,
    antlerMat,
    sackMat,
    giftEmeraldMat,
    giftSapphireMat,
    lanternCoreMat,
    rudolphNoseMat,
  ];
  const sleighGeos: THREE.BufferGeometry[] = [];
  const trackSleighGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    sleighGeos.push(g);
    return g;
  };

  // --- Baroque Victorian Carved Sleigh Hull (aligned along +X forward) ---
  const sleighHull = new THREE.Group();

  // Swan-neck scrolled carved sleigh side-wall silhouette
  const sideShape = new THREE.Shape();
  sideShape.moveTo(-0.96, -0.06);
  sideShape.bezierCurveTo(-1.12, 0.24, -1.04, 0.62, -0.78, 0.66);
  sideShape.bezierCurveTo(-0.52, 0.68, -0.44, 0.34, -0.18, 0.28);
  sideShape.bezierCurveTo(0.14, 0.22, 0.36, 0.32, 0.56, 0.48);
  sideShape.bezierCurveTo(0.74, 0.62, 0.94, 0.54, 0.88, 0.36);
  sideShape.bezierCurveTo(0.84, 0.24, 0.72, 0.16, 0.68, -0.04);
  sideShape.bezierCurveTo(0.45, -0.18, -0.58, -0.2, -0.96, -0.06);

  const sideWallGeo = trackSleighGeo(
    new THREE.ExtrudeGeometry(sideShape, {
      depth: 0.065,
      bevelEnabled: true,
      bevelThickness: 0.016,
      bevelSize: 0.014,
      bevelSegments: 2,
      curveSegments: 18,
    }),
  );

  // Gilded filigree rail tracing the upper Baroque S-curve of both side walls
  const upperTrimCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.98, 0.22, 0),
    new THREE.Vector3(-0.92, 0.58, 0),
    new THREE.Vector3(-0.68, 0.62, 0),
    new THREE.Vector3(-0.34, 0.34, 0),
    new THREE.Vector3(0.06, 0.26, 0),
    new THREE.Vector3(0.46, 0.42, 0),
    new THREE.Vector3(0.78, 0.52, 0),
    new THREE.Vector3(0.87, 0.39, 0),
  ]);
  const upperTrimGeo = trackSleighGeo(new THREE.TubeGeometry(upperTrimCurve, 28, 0.024, 7, false));

  for (const sz of [-0.36, 0.36]) {
    const panel = new THREE.Mesh(sideWallGeo, sleighCrimsonMat);
    panel.position.z = sz - 0.0325;
    sleighHull.add(panel);

    const rail = new THREE.Mesh(upperTrimGeo, sleighGoldMat);
    rail.position.z = sz + (sz > 0 ? 0.032 : -0.032);
    sleighHull.add(rail);

    // Ornate double-scroll forged gold iron runner
    const runnerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.12, -0.26, sz),
      new THREE.Vector3(-0.96, -0.34, sz),
      new THREE.Vector3(-0.3, -0.34, sz),
      new THREE.Vector3(0.58, -0.33, sz),
      new THREE.Vector3(1.02, -0.18, sz),
      new THREE.Vector3(1.24, 0.08, sz),
      new THREE.Vector3(1.18, 0.29, sz),
      new THREE.Vector3(1.02, 0.26, sz),
      new THREE.Vector3(1.05, 0.14, sz),
    ]);
    const runnerMesh = new THREE.Mesh(
      trackSleighGeo(new THREE.TubeGeometry(runnerCurve, 32, 0.03, 7, false)),
      sleighGoldMat,
    );
    sleighHull.add(runnerMesh);

    // Three curved golden scroll struts supporting the sleigh body above the runners
    for (const sx of [-0.62, 0.02, 0.56]) {
      const strutCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx - 0.08, -0.33, sz),
        new THREE.Vector3(sx + 0.04, -0.21, sz),
        new THREE.Vector3(sx, -0.09, sz),
      ]);
      const strut = new THREE.Mesh(
        trackSleighGeo(new THREE.TubeGeometry(strutCurve, 10, 0.02, 6, false)),
        sleighGoldMat,
      );
      sleighHull.add(strut);
    }
  }

  // Carved wooden chassis floor, curved prow front, scalloped back panel & tufted bench seat
  const floorDeck = new THREE.Mesh(trackSleighGeo(new THREE.BoxGeometry(1.56, 0.1, 0.68)), sleighWoodMat);
  floorDeck.position.set(-0.12, -0.1, 0);
  const backPanel = new THREE.Mesh(trackSleighGeo(new THREE.BoxGeometry(0.1, 0.66, 0.7)), sleighCrimsonMat);
  backPanel.position.set(-0.92, 0.26, 0);
  backPanel.rotation.z = 0.24;
  const prowFront = new THREE.Mesh(trackSleighGeo(new THREE.BoxGeometry(0.1, 0.54, 0.68)), sleighCrimsonMat);
  prowFront.position.set(0.72, 0.2, 0);
  prowFront.rotation.z = -0.38;
  const benchSeat = new THREE.Mesh(trackSleighGeo(new THREE.BoxGeometry(0.46, 0.16, 0.66)), sleighVelvetMat);
  benchSeat.position.set(0.06, 0.08, 0);
  const benchBack = new THREE.Mesh(trackSleighGeo(new THREE.BoxGeometry(0.12, 0.38, 0.66)), sleighVelvetMat);
  benchBack.position.set(-0.18, 0.28, 0);
  benchBack.rotation.z = 0.18;
  const crossbarFront = new THREE.Mesh(
    trackSleighGeo(new THREE.CylinderGeometry(0.024, 0.024, 0.84, 8)),
    sleighGoldMat,
  );
  crossbarFront.rotation.x = Math.PI / 2;
  crossbarFront.position.set(0.92, -0.19, 0);
  sleighHull.add(floorDeck, backPanel, prowFront, benchSeat, benchBack, crossbarFront);

  // Hanging Brass Carriage Lantern on curved prow arm (swings like a real pendulum in flight!)
  const lanternHook = new THREE.Mesh(
    trackSleighGeo(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(0.78, 0.42, 0.0),
          new THREE.Vector3(0.98, 0.56, 0.0),
          new THREE.Vector3(1.08, 0.46, 0.0),
        ]),
        12,
        0.016,
        6,
        false,
      ),
    ),
    sleighGoldMat,
  );
  const lanternSwingPivot = new THREE.Group();
  lanternSwingPivot.position.set(1.08, 0.46, 0);
  const lanternCap = new THREE.Mesh(trackSleighGeo(new THREE.ConeGeometry(0.1, 0.08, 6)), sleighGoldMat);
  lanternCap.position.set(0, -0.04, 0);
  const lanternGlass = new THREE.Mesh(trackSleighGeo(new THREE.CylinderGeometry(0.068, 0.056, 0.14, 6)), lanternCoreMat);
  lanternGlass.position.set(0, -0.14, 0);
  const lanternBase = new THREE.Mesh(trackSleighGeo(new THREE.CylinderGeometry(0.062, 0.04, 0.04, 6)), sleighGoldMat);
  lanternBase.position.set(0, -0.22, 0);
  const lanternHaloMat = new THREE.SpriteMaterial({
    map: sleighGlowTex,
    color: '#ffd98a',
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  sleighMaterials.push(lanternHaloMat);
  const lanternHalo = new THREE.Sprite(lanternHaloMat);
  lanternHalo.position.set(0, -0.14, 0);
  lanternHalo.scale.set(0.85, 0.85, 1);
  lanternSwingPivot.add(lanternCap, lanternGlass, lanternBase, lanternHalo);
  sleighHull.add(lanternHook, lanternSwingPivot);

  // Overstuffed Toy Sack + Wrapped Ribbon Presents in the back of the sleigh
  const sackProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.28, 0.05),
    new THREE.Vector2(0.36, 0.24),
    new THREE.Vector2(0.31, 0.46),
    new THREE.Vector2(0.13, 0.56),
    new THREE.Vector2(0.21, 0.66),
    new THREE.Vector2(0.14, 0.69),
  ];
  const toySack = new THREE.Mesh(trackSleighGeo(new THREE.LatheGeometry(sackProfile, 14)), sackMat);
  toySack.position.set(-0.56, 0.06, -0.04);
  toySack.rotation.z = 0.22;
  const sackTie = new THREE.Mesh(trackSleighGeo(new THREE.TorusGeometry(0.14, 0.022, 6, 14)), sleighGoldMat);
  sackTie.rotation.x = Math.PI / 2;
  sackTie.position.set(-0.68, 0.58, -0.04);
  sackTie.rotation.y = 0.22;
  sleighHull.add(toySack, sackTie);

  const addSleighGift = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    rz: number,
  ) => {
    const g = new THREE.Group();
    const box = new THREE.Mesh(trackSleighGeo(new THREE.BoxGeometry(w, h, d)), mat);
    const ribA = new THREE.Mesh(trackSleighGeo(new THREE.BoxGeometry(w + 0.015, h + 0.015, d * 0.22)), sleighGoldMat);
    const ribB = new THREE.Mesh(trackSleighGeo(new THREE.BoxGeometry(w * 0.22, h + 0.015, d + 0.015)), sleighGoldMat);
    g.add(box, ribA, ribB);
    g.position.set(x, y, z);
    g.rotation.z = rz;
    sleighHull.add(g);
  };
  addSleighGift(-0.42, 0.36, 0.2, 0.24, 0.22, 0.22, giftEmeraldMat, -0.15);
  addSleighGift(-0.76, 0.46, 0.16, 0.22, 0.2, 0.2, giftSapphireMat, 0.26);
  addSleighGift(-0.34, 0.54, -0.18, 0.19, 0.19, 0.19, sleighCrimsonMat, 0.12);

  // --- Expressive Sculpted Santa Claus (with waving arm, fur-trimmed coat, beard & drooping cap!) ---
  const santaGroup = new THREE.Group();
  santaGroup.position.set(0.14, 0.16, 0);

  const coatProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.27, 0.0),
    new THREE.Vector2(0.25, 0.16),
    new THREE.Vector2(0.22, 0.34),
    new THREE.Vector2(0.15, 0.46),
  ];
  const santaCoat = new THREE.Mesh(trackSleighGeo(new THREE.LatheGeometry(coatProfile, 14)), sleighCrimsonMat);
  const coatHem = new THREE.Mesh(trackSleighGeo(new THREE.TorusGeometry(0.26, 0.04, 8, 16)), santaFurMat);
  coatHem.rotation.x = Math.PI / 2;
  coatHem.position.y = 0.03;
  const santaBelt = new THREE.Mesh(trackSleighGeo(new THREE.CylinderGeometry(0.238, 0.246, 0.065, 14)), leatherDarkMat);
  santaBelt.position.y = 0.18;
  const beltBuckle = new THREE.Mesh(trackSleighGeo(new THREE.BoxGeometry(0.03, 0.085, 0.095)), sleighGoldMat);
  beltBuckle.position.set(0.24, 0.18, 0);
  const furCollar = new THREE.Mesh(trackSleighGeo(new THREE.TorusGeometry(0.145, 0.042, 8, 14)), santaFurMat);
  furCollar.rotation.x = Math.PI / 2;
  furCollar.position.y = 0.46;

  // Head, rosy nose, lush layered snow-white beard & drooping pom-pom hat
  const santaHead = new THREE.Mesh(trackSleighGeo(new THREE.SphereGeometry(0.135, 12, 10)), santaSkinMat);
  santaHead.position.set(0.02, 0.58, 0);
  const santaNose = new THREE.Mesh(trackSleighGeo(new THREE.SphereGeometry(0.032, 8, 8)), sleighCrimsonMat);
  santaNose.position.set(0.15, 0.58, 0);
  const beardMain = new THREE.Mesh(trackSleighGeo(new THREE.ConeGeometry(0.115, 0.24, 10)), santaFurMat);
  beardMain.position.set(0.11, 0.46, 0);
  beardMain.rotation.z = 0.28;
  beardMain.rotation.x = Math.PI;
  const beardCheekL = new THREE.Mesh(trackSleighGeo(new THREE.SphereGeometry(0.075, 8, 8)), santaFurMat);
  beardCheekL.position.set(0.11, 0.52, 0.055);
  const beardCheekR = beardCheekL.clone();
  beardCheekR.position.z = -0.055;

  const hatBrim = new THREE.Mesh(trackSleighGeo(new THREE.TorusGeometry(0.125, 0.036, 8, 14)), santaFurMat);
  hatBrim.rotation.x = Math.PI / 2;
  hatBrim.rotation.y = 0.18;
  hatBrim.position.set(0.0, 0.67, 0);
  const hatTailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, 0.68, 0),
    new THREE.Vector3(-0.07, 0.84, 0),
    new THREE.Vector3(-0.22, 0.86, 0),
    new THREE.Vector3(-0.34, 0.76, 0),
  ]);
  const hatCone = new THREE.Mesh(trackSleighGeo(new THREE.TubeGeometry(hatTailCurve, 14, 0.072, 8, false)), sleighCrimsonMat);
  const hatTip = new THREE.Mesh(trackSleighGeo(new THREE.ConeGeometry(0.072, 0.18, 8)), sleighCrimsonMat);
  hatTip.position.set(-0.28, 0.81, 0);
  hatTip.rotation.z = 2.0;
  const hatPom = new THREE.Mesh(trackSleighGeo(new THREE.SphereGeometry(0.055, 8, 8)), santaFurMat);
  hatPom.position.set(-0.36, 0.74, 0);

  // Left arm holding the golden reins
  const reinsArm = new THREE.Group();
  reinsArm.position.set(0.06, 0.39, -0.16);
  const rArmSleeve = new THREE.Mesh(trackSleighGeo(new THREE.CapsuleGeometry(0.055, 0.24, 5, 8)), sleighCrimsonMat);
  rArmSleeve.rotation.z = Math.PI * 0.44;
  rArmSleeve.position.set(0.14, -0.02, 0);
  const rArmCuff = new THREE.Mesh(trackSleighGeo(new THREE.CylinderGeometry(0.064, 0.064, 0.05, 8)), santaFurMat);
  rArmCuff.rotation.z = Math.PI / 2;
  rArmCuff.position.set(0.26, -0.04, 0);
  const rArmMitten = new THREE.Mesh(trackSleighGeo(new THREE.SphereGeometry(0.055, 8, 8)), leatherDarkMat);
  rArmMitten.position.set(0.32, -0.04, 0);
  reinsArm.add(rArmSleeve, rArmCuff, rArmMitten);

  // Right arm raised joyfully waving!
  const santaWaveArm = new THREE.Group();
  santaWaveArm.position.set(0.04, 0.41, 0.17);
  const wArmSleeve = new THREE.Mesh(trackSleighGeo(new THREE.CapsuleGeometry(0.055, 0.25, 5, 8)), sleighCrimsonMat);
  wArmSleeve.rotation.z = -0.58;
  wArmSleeve.position.set(0.08, 0.14, 0.04);
  const wArmCuff = new THREE.Mesh(trackSleighGeo(new THREE.CylinderGeometry(0.064, 0.064, 0.05, 8)), santaFurMat);
  wArmCuff.rotation.z = -0.58;
  wArmCuff.position.set(0.15, 0.26, 0.06);
  const wArmMitten = new THREE.Mesh(trackSleighGeo(new THREE.SphereGeometry(0.058, 8, 8)), leatherDarkMat);
  wArmMitten.position.set(0.19, 0.32, 0.07);
  santaWaveArm.add(wArmSleeve, wArmCuff, wArmMitten);

  santaGroup.add(
    santaCoat,
    coatHem,
    santaBelt,
    beltBuckle,
    furCollar,
    santaHead,
    santaNose,
    beardMain,
    beardCheekL,
    beardCheekR,
    hatBrim,
    hatCone,
    hatTip,
    hatPom,
    reinsArm,
    santaWaveArm,
  );
  sleighHull.add(santaGroup);
  sleighGroup.add(sleighHull);

  // --- 4 Sculpted 2-Joint Articulated Curve-Following Reindeer (true knee & hock flexion, fluid sky gallop!) ---
  interface ArticulatedLeg {
    hip: THREE.Group;
    knee: THREE.Group;
  }
  interface ReindeerRig {
    root: THREE.Group;
    frontLegL: ArticulatedLeg;
    frontLegR: ArticulatedLeg;
    hindLegL: ArticulatedLeg;
    hindLegR: ArticulatedLeg;
    headPivot: THREE.Group;
    tail: THREE.Mesh;
    distBehindLead: number;
    lateralOffset: number;
  }
  const reindeerRigs: ReindeerRig[] = [];

  const createArticulatedLeg = (isFront: boolean): ArticulatedLeg => {
    // Upper limb attached at shoulder / hip socket
    const hip = new THREE.Group();
    const upperLen = isFront ? 0.21 : 0.23;
    const upper = new THREE.Mesh(
      trackSleighGeo(new THREE.CapsuleGeometry(isFront ? 0.038 : 0.048, upperLen, 5, 8)),
      deerCoatMat,
    );
    upper.position.y = -upperLen * 0.52;
    hip.add(upper);

    // True articulated knee (forelimb) / hock (hindlimb) joint
    const knee = new THREE.Group();
    knee.position.set(0, -upperLen * 1.02, 0);
    const jointCap = new THREE.Mesh(trackSleighGeo(new THREE.SphereGeometry(0.032, 7, 7)), deerCoatMat);
    const lowerLen = isFront ? 0.22 : 0.24;
    const lower = new THREE.Mesh(
      trackSleighGeo(new THREE.CapsuleGeometry(0.023, lowerLen, 5, 8)),
      deerCoatMat,
    );
    lower.position.y = -lowerLen * 0.54;
    const hoof = new THREE.Mesh(trackSleighGeo(new THREE.CylinderGeometry(0.024, 0.03, 0.052, 7)), leatherDarkMat);
    hoof.position.set(0.012, -lowerLen * 1.08, 0);
    knee.add(jointCap, lower, hoof);
    hip.add(knee);

    return { hip, knee };
  };

  const buildBranchedAntler = (side: number): THREE.Group => {
    const ant = new THREE.Group();
    const mainCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(-0.04, 0.14, side * 0.06),
      new THREE.Vector3(-0.08, 0.28, side * 0.14),
      new THREE.Vector3(-0.02, 0.42, side * 0.19),
    ]);
    ant.add(new THREE.Mesh(trackSleighGeo(new THREE.TubeGeometry(mainCurve, 12, 0.015, 5, false)), antlerMat));
    // Three royal forked tines
    const tineConfigs: Array<[THREE.Vector3, THREE.Vector3]> = [
      [new THREE.Vector3(-0.03, 0.12, side * 0.05), new THREE.Vector3(0.09, 0.22, side * 0.08)],
      [new THREE.Vector3(-0.07, 0.25, side * 0.13), new THREE.Vector3(0.04, 0.37, side * 0.17)],
      [new THREE.Vector3(-0.05, 0.34, side * 0.16), new THREE.Vector3(-0.14, 0.45, side * 0.22)],
    ];
    for (const [p0, p1] of tineConfigs) {
      const tineCurve = new THREE.CatmullRomCurve3([p0, p0.clone().lerp(p1, 0.55).add(new THREE.Vector3(0, 0.02, 0)), p1]);
      ant.add(new THREE.Mesh(trackSleighGeo(new THREE.TubeGeometry(tineCurve, 6, 0.011, 5, false)), antlerMat));
    }
    return ant;
  };

  const reindeerSlots: Array<{ x: number; y: number; z: number; isRudolph: boolean }> = [
    { x: -0.35, y: 0.06, z: 0.17, isRudolph: false },
    { x: 0.92, y: 0.12, z: -0.15, isRudolph: false },
    { x: 2.18, y: 0.16, z: 0.13, isRudolph: false },
    { x: 3.45, y: 0.22, z: -0.02, isRudolph: true },
  ];

  reindeerSlots.forEach((slot) => {
    const deer = new THREE.Group();

    // Sculpted athletic chest, waist, haunch & fluffy cream belly/tail
    const chest = new THREE.Mesh(trackSleighGeo(new THREE.SphereGeometry(0.175, 12, 10)), deerCoatMat);
    chest.scale.set(1.25, 0.94, 0.84);
    chest.position.set(0.15, 0.02, 0);
    const barrel = new THREE.Mesh(trackSleighGeo(new THREE.CapsuleGeometry(0.14, 0.44, 6, 10)), deerCoatMat);
    barrel.rotation.z = Math.PI / 2;
    barrel.position.set(-0.02, 0.01, 0);
    const haunch = new THREE.Mesh(trackSleighGeo(new THREE.SphereGeometry(0.165, 12, 10)), deerCoatMat);
    haunch.scale.set(1.18, 0.96, 0.82);
    haunch.position.set(-0.26, 0.02, 0);
    const chestRuff = new THREE.Mesh(trackSleighGeo(new THREE.SphereGeometry(0.145, 10, 8)), deerRuffMat);
    chestRuff.scale.set(0.95, 1.05, 0.86);
    chestRuff.position.set(0.24, 0.09, 0);
    const tail = new THREE.Mesh(trackSleighGeo(new THREE.ConeGeometry(0.055, 0.16, 7)), deerRuffMat);
    tail.position.set(-0.45, 0.11, 0);
    tail.rotation.z = 0.82;

    // Crimson saddle blanket & gilded jingle-bell harness collar
    const blanket = new THREE.Mesh(
      trackSleighGeo(new THREE.CylinderGeometry(0.154, 0.154, 0.26, 12, 1, false, -Math.PI * 0.45, Math.PI * 0.9)),
      sleighCrimsonMat,
    );
    blanket.rotation.z = Math.PI / 2;
    blanket.position.set(-0.04, 0.03, 0);
    const harnessRing = new THREE.Mesh(trackSleighGeo(new THREE.TorusGeometry(0.155, 0.024, 7, 14)), sleighCrimsonMat);
    harnessRing.rotation.y = Math.PI / 2;
    harnessRing.rotation.x = 0.24;
    harnessRing.position.set(0.24, 0.09, 0);
    for (let b = 0; b < 5; b += 1) {
      const a = (b / 5) * Math.PI * 2;
      const bell = new THREE.Mesh(trackSleighGeo(new THREE.SphereGeometry(0.026, 7, 7)), sleighGoldMat);
      bell.position.set(0.25, 0.09 + Math.sin(a) * 0.158, Math.cos(a) * 0.158);
      deer.add(bell);
    }

    // Arched neck + sculpted head + snout + ears + crowned branched antlers
    const headPivot = new THREE.Group();
    headPivot.position.set(0.26, 0.14, 0);
    const neck = new THREE.Mesh(trackSleighGeo(new THREE.CylinderGeometry(0.072, 0.112, 0.34, 10)), deerCoatMat);
    neck.position.set(0.08, 0.12, 0);
    neck.rotation.z = -0.44;
    const cranium = new THREE.Mesh(trackSleighGeo(new THREE.SphereGeometry(0.1, 10, 8)), deerCoatMat);
    cranium.scale.set(1.22, 0.88, 0.82);
    cranium.position.set(0.19, 0.29, 0);
    const muzzle = new THREE.Mesh(trackSleighGeo(new THREE.CylinderGeometry(0.044, 0.068, 0.18, 8)), deerCoatMat);
    muzzle.rotation.z = Math.PI / 2 + 0.16;
    muzzle.position.set(0.32, 0.26, 0);
    for (const ez of [-0.075, 0.075]) {
      const ear = new THREE.Mesh(trackSleighGeo(new THREE.ConeGeometry(0.032, 0.12, 6)), deerCoatMat);
      ear.position.set(0.13, 0.37, ez);
      ear.rotation.z = 0.72;
      ear.rotation.x = ez > 0 ? 0.45 : -0.45;
      headPivot.add(ear);
    }
    const antlerL = buildBranchedAntler(1);
    antlerL.position.set(0.17, 0.36, 0.04);
    const antlerR = buildBranchedAntler(-1);
    antlerR.position.set(0.17, 0.36, -0.04);
    headPivot.add(neck, cranium, muzzle, antlerL, antlerR);

    if (slot.isRudolph) {
      const nose = new THREE.Mesh(trackSleighGeo(new THREE.SphereGeometry(0.056, 10, 8)), rudolphNoseMat);
      nose.position.set(0.42, 0.25, 0);
      const rudolphHaloMat = new THREE.SpriteMaterial({
        map: sleighGlowTex,
        color: '#ff4d5c',
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      sleighMaterials.push(rudolphHaloMat);
      const rudolphHalo = new THREE.Sprite(rudolphHaloMat);
      rudolphHalo.position.set(0.43, 0.25, 0);
      rudolphHalo.scale.set(0.68, 0.68, 1);
      headPivot.add(nose, rudolphHalo);
    } else {
      const nose = new THREE.Mesh(trackSleighGeo(new THREE.SphereGeometry(0.034, 8, 8)), leatherDarkMat);
      nose.position.set(0.41, 0.25, 0);
      headPivot.add(nose);
    }

    // 4 Articulated 2-Joint Legs (hip/shoulder -> knee/hock -> hoof)
    const frontLegL = createArticulatedLeg(true);
    frontLegL.hip.position.set(0.22, -0.04, 0.09);
    const frontLegR = createArticulatedLeg(true);
    frontLegR.hip.position.set(0.22, -0.04, -0.09);
    const hindLegL = createArticulatedLeg(false);
    hindLegL.hip.position.set(-0.27, -0.03, 0.09);
    const hindLegR = createArticulatedLeg(false);
    hindLegR.hip.position.set(-0.27, -0.03, -0.09);

    deer.add(
      chest,
      barrel,
      haunch,
      chestRuff,
      tail,
      blanket,
      harnessRing,
      headPivot,
      frontLegL.hip,
      frontLegR.hip,
      hindLegL.hip,
      hindLegR.hip,
    );
    sleighGroup.add(deer);

    const idxInTeam = reindeerRigs.length; // 0 = rear wheel deer .. 3 = lead Rudolph
    reindeerRigs.push({
      root: deer,
      frontLegL,
      frontLegR,
      hindLegL,
      hindLegR,
      headPivot,
      tail,
      distBehindLead: (3 - idxInTeam) * 1.68,
      lateralOffset: slot.z,
    });
  });

  // Dynamic Living Double Golden Reins (updated every frame to curve & ripple organically between Santa & all 4 deer!)
  const REIN_SEGMENTS = 36;
  const reinLineMat = new THREE.LineBasicMaterial({
    color: '#f8d888',
    transparent: true,
    opacity: 0.88,
  });
  sleighMaterials.push(reinLineMat);
  const reinBuffers: Float32Array[] = [];
  const reinGeos: THREE.BufferGeometry[] = [];
  const reinLines: THREE.Line[] = [];
  for (let side = 0; side < 2; side += 1) {
    const arr = new Float32Array((REIN_SEGMENTS + 1) * 3);
    const rGeo = trackSleighGeo(new THREE.BufferGeometry());
    rGeo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const rLine = new THREE.Line(rGeo, reinLineMat);
    rLine.frustumCulled = false;
    sleighGroup.add(rLine);
    reinBuffers.push(arr);
    reinGeos.push(rGeo);
    reinLines.push(rLine);
  }

  // Grand continuous horizon-to-aurora flight path:
  // Emerges smoothly from far left mist -> banks gracefully over snow globe & past chalet window
  // -> spirals smoothly upward into the deep northern aurora sky and dissolves into starlight!
  const sleighArc = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-34.0, 2.2, -32.0),
    new THREE.Vector3(-22.5, 5.9, -21.5),
    new THREE.Vector3(-10.5, 7.4, -22.6),
    new THREE.Vector3(0.4, 7.75, -23.4),
    new THREE.Vector3(10.8, 6.9, -21.4),
    new THREE.Vector3(18.5, 4.9, -17.4),
    new THREE.Vector3(26.5, 9.2, -23.8),
    new THREE.Vector3(34.2, 16.0, -34.0),
    new THREE.Vector3(39.0, 22.6, -41.5),
  ]);
  const sleighArcLen = sleighArc.getLength();
  const SLEIGH_DIST_BEHIND_LEAD = 7.45;
  const SLEIGH_MAX_PROGRESS = 1.0 + SLEIGH_DIST_BEHIND_LEAD / sleighArcLen;

  const flTmpP0 = new THREE.Vector3();
  const flTmpP1 = new THREE.Vector3();
  const flTmpP2 = new THREE.Vector3();
  const flFwd = new THREE.Vector3();
  const flFwdAhead = new THREE.Vector3();
  const flTurn = new THREE.Vector3();
  const flRight = new THREE.Vector3();
  const flUp = new THREE.Vector3();
  const flUpBank = new THREE.Vector3();
  const flRightBank = new THREE.Vector3();
  const flBasis = new THREE.Matrix4();
  const flPitchQ = new THREE.Quaternion();
  const flWorldUp = new THREE.Vector3(0, 1, 0);
  const flZAxis = new THREE.Vector3(0, 0, 1);
  const flLocalPt = new THREE.Vector3();
  const reinCtrlPts: THREE.Vector3[] = Array.from({ length: 6 }, () => new THREE.Vector3());

  const placeOnFlightArc = (
    targetObj: THREE.Object3D,
    uRaw: number,
    lateralOff: number,
    wavePhase: number,
    waveAmpY: number,
    extraPitch: number,
    baseScale = 1.16,
  ): number => {
    if (uRaw <= 0.001 || uRaw >= 0.998) {
      targetObj.visible = false;
      return 0;
    }
    const u = THREE.MathUtils.clamp(uRaw, 0.001, 0.998);
    const enterFade = THREE.MathUtils.smoothstep(u, 0.001, 0.085);
    const exitFade = 1 - THREE.MathUtils.smoothstep(u, 0.83, 0.996);
    const vis = Math.max(0.015, enterFade * exitFade);

    targetObj.visible = true;
    targetObj.scale.setScalar(baseScale * vis);

    sleighArc.getPointAt(u, flTmpP0);
    sleighArc.getPointAt(Math.min(0.9992, u + 0.01), flTmpP1);
    sleighArc.getPointAt(Math.min(0.9998, u + 0.026), flTmpP2);

    flFwd.subVectors(flTmpP1, flTmpP0).normalize();
    flFwdAhead.subVectors(flTmpP2, flTmpP1).normalize();
    flTurn.crossVectors(flFwd, flFwdAhead);

    flRight.crossVectors(flFwd, flWorldUp);
    if (flRight.lengthSq() < 0.0001) {
      flRight.set(0, 0, 1);
    } else {
      flRight.normalize();
    }
    flUp.crossVectors(flRight, flFwd).normalize();

    // Smooth aerodynamic banking into curves + gentle winter wind roll
    const bankRoll =
      THREE.MathUtils.clamp(flTurn.y * 7.2, -0.34, 0.34) + Math.sin(wavePhase * 0.62) * 0.065;
    flUpBank
      .copy(flUp)
      .multiplyScalar(Math.cos(bankRoll))
      .addScaledVector(flRight, Math.sin(bankRoll))
      .normalize();
    flRightBank.crossVectors(flFwd, flUpBank).normalize();

    // Dreamy sky-wave undulation & lateral wind drift
    const yWave = Math.sin(wavePhase) * waveAmpY * vis;
    const latDrift = (lateralOff + Math.sin(wavePhase * 0.55) * 0.11) * vis;
    targetObj.position
      .copy(flTmpP0)
      .addScaledVector(flRight, latDrift)
      .addScaledVector(flUp, yWave);

    flBasis.makeBasis(flFwd, flUpBank, flRightBank);
    targetObj.quaternion.setFromRotationMatrix(flBasis);
    if (Math.abs(extraPitch) > 0.0001) {
      flPitchQ.setFromAxisAngle(flZAxis, extraPitch);
      targetObj.quaternion.multiply(flPitchQ);
    }
    return vis;
  };

  let sleighActive = false;
  let sleighProgress = 0;
  let sleighFarewellBurstDone = false;
  let nextAutoSleighTimer = 16.0;
  let sleighDustAccum = 0;

  // Lush Sparkling Golden & Ice-Starlight Ribbon emitted behind the gliding sleigh runners
  const sleighDustMax = 240;
  const sdPos = new Float32Array(sleighDustMax * 3);
  const sdVel = new Float32Array(sleighDustMax * 3);
  const sdLife = new Float32Array(sleighDustMax);
  const sdMaxLife = new Float32Array(sleighDustMax);
  const sdSize = new Float32Array(sleighDustMax);
  let sdCursor = 0;

  const sleighDustGeo = new THREE.BufferGeometry();
  sleighDustGeo.setAttribute('position', new THREE.BufferAttribute(sdPos, 3));
  sleighDustGeo.setAttribute('aLife', new THREE.BufferAttribute(sdLife, 1));
  sleighDustGeo.setAttribute('aSize', new THREE.BufferAttribute(sdSize, 1));
  const sleighDustUniforms = {
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
  };
  const sleighDustMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: sleighDustUniforms,
    vertexShader: /* glsl */ `
      attribute float aLife;
      attribute float aSize;
      uniform float uPixelRatio;
      varying float vLife;
      void main() {
        vLife = aLife;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * uPixelRatio * (26.0 / max(2.0, -mv.z)) * smoothstep(0.0, 0.25, aLife);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vLife;
      void main() {
        if (vLife <= 0.005) discard;
        vec2 p = gl_PointCoord - 0.5;
        float d = length(p);
        if (d > 0.5) discard;
        float core = exp(-d * d * 26.0);
        float flare = max(0.0, 1.0 - abs(p.x) * 14.0) * max(0.0, 1.0 - abs(p.y) * 3.0) * 0.45
                    + max(0.0, 1.0 - abs(p.y) * 14.0) * max(0.0, 1.0 - abs(p.x) * 3.0) * 0.45;
        float star = core + flare + smoothstep(0.45, 0.0, d) * 0.35;
        vec3 col = mix(vec3(0.98, 0.74, 0.34), vec3(1.0, 0.97, 0.85), smoothstep(0.25, 0.85, vLife));
        gl_FragColor = vec4(col * star * 1.45, star * vLife);
      }
    `,
  });
  const sleighDustPoints = new THREE.Points(sleighDustGeo, sleighDustMat);
  sleighDustPoints.frustumCulled = false;
  group.add(sleighDustPoints);

  const emitSleighDust = (origin: THREE.Vector3, count: number) => {
    for (let i = 0; i < count; i += 1) {
      const idx = sdCursor++ % sleighDustMax;
      sdPos[idx * 3] = origin.x + (Math.random() - 0.5) * 0.95;
      sdPos[idx * 3 + 1] = origin.y + (Math.random() - 0.5) * 0.55;
      sdPos[idx * 3 + 2] = origin.z + (Math.random() - 0.5) * 0.95;
      sdVel[idx * 3] = (Math.random() - 0.5) * 0.5;
      sdVel[idx * 3 + 1] = -0.42 - Math.random() * 0.48;
      sdVel[idx * 3 + 2] = (Math.random() - 0.5) * 0.5;
      sdMaxLife[idx] = 1.9 + Math.random() * 1.3;
      sdLife[idx] = 1.0;
      sdSize[idx] = 2.8 + Math.random() * 4.2;
    }
  };

  // 6. Luminous Shooting Stars Pool (6 simultaneous glowing streaks rendered in 1 draw call!)
  const SHOOT_SLOTS = 6;
  const SHOOT_TAIL_PTS = 26;
  const shootTotal = SHOOT_SLOTS * SHOOT_TAIL_PTS;
  const shPos = new Float32Array(shootTotal * 3);
  const shAlpha = new Float32Array(shootTotal);
  const shSize = new Float32Array(shootTotal);
  const shColor = new Float32Array(shootTotal * 3);

  interface ShootingStarSlot {
    active: boolean;
    age: number;
    duration: number;
    start: THREE.Vector3;
    end: THREE.Vector3;
    tint: THREE.Color;
  }
  const shootSlots: ShootingStarSlot[] = Array.from({ length: SHOOT_SLOTS }, () => ({
    active: false,
    age: 0,
    duration: 1.15,
    start: new THREE.Vector3(),
    end: new THREE.Vector3(),
    tint: new THREE.Color('#fff1c8'),
  }));
  let shootCursor = 0;
  let nextAmbientStarTimer = 9.0;

  const shootGeo = new THREE.BufferGeometry();
  shootGeo.setAttribute('position', new THREE.BufferAttribute(shPos, 3));
  shootGeo.setAttribute('aAlpha', new THREE.BufferAttribute(shAlpha, 1));
  shootGeo.setAttribute('aSize', new THREE.BufferAttribute(shSize, 1));
  shootGeo.setAttribute('aColor', new THREE.BufferAttribute(shColor, 3));
  const shootUniforms = {
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
  };
  const shootMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: shootUniforms,
    vertexShader: /* glsl */ `
      attribute float aAlpha;
      attribute float aSize;
      attribute vec3 aColor;
      uniform float uPixelRatio;
      varying float vAlpha;
      varying vec3 vColor;
      void main() {
        vAlpha = aAlpha;
        vColor = aColor;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * uPixelRatio * (26.0 / max(2.0, -mv.z));
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      varying vec3 vColor;
      void main() {
        if (vAlpha <= 0.005) discard;
        vec2 p = gl_PointCoord - 0.5;
        float d = length(p);
        if (d > 0.5) discard;
        float core = exp(-d * d * 26.0);
        float halo = smoothstep(0.5, 0.0, d) * 0.45;
        gl_FragColor = vec4(vColor * (core * 1.85 + halo), (core + halo) * vAlpha);
      }
    `,
  });
  const shootingStarsMesh = new THREE.Points(shootGeo, shootMat);
  shootingStarsMesh.frustumCulled = false;
  group.add(shootingStarsMesh);

  const shootPalette = [
    new THREE.Color('#fff4d4'),
    new THREE.Color('#d2f6ff'),
    new THREE.Color('#ffdfa0'),
  ];

  const spawnShootingStarInternal = (worldDir?: THREE.Vector3) => {
    const slot = shootSlots[shootCursor++ % SHOOT_SLOTS];
    slot.active = true;
    slot.age = 0;
    slot.duration = 0.95 + Math.random() * 0.35;
    slot.tint.copy(shootPalette[shootCursor % shootPalette.length]);

    const skyR = 29;
    if (worldDir) {
      const dir = worldDir.clone().normalize();
      const center = dir.multiplyScalar(skyR);
      const side = new THREE.Vector3(-dir.z, 0, dir.x).normalize();
      const sign = Math.random() > 0.4 ? 1 : -1;
      slot.start.copy(center).addScaledVector(side, -3.2 * sign);
      slot.start.y += 2.2;
      slot.end.copy(center).addScaledVector(side, 6.2 * sign);
      slot.end.y -= 3.8;
    } else {
      const x0 = -15 + Math.random() * 28;
      const y0 = 7.2 + Math.random() * 6.5;
      const z0 = -25 - Math.random() * 5;
      slot.start.set(x0, y0, z0);
      slot.end.set(x0 + (Math.random() > 0.5 ? 8.8 : -8.8), y0 - 4.8, z0 + 2.2);
    }
  };

  // 7. Symphonic 6-Type, 24-Shell Rising-Rocket 3D Aurora Fireworks Show (5,200 sparks, 1 draw call, 0 PointLights!)
  type FireworkKind =
    | 'chrysanthemum'
    | 'willow'
    | 'saturn-ring'
    | 'heart'
    | 'christmas-star'
    | 'brocade-crackle';

  const FW_MAX = 5200;
  const fwPos = new Float32Array(FW_MAX * 3);
  const fwVel = new Float32Array(FW_MAX * 3);
  const fwColor = new Float32Array(FW_MAX * 3);
  const fwAge = new Float32Array(FW_MAX);
  const fwMaxAge = new Float32Array(FW_MAX);
  const fwSize = new Float32Array(FW_MAX);
  const fwSeed = new Float32Array(FW_MAX);
  const fwDrag = new Float32Array(FW_MAX);
  const fwGrav = new Float32Array(FW_MAX);
  const fwStrobe = new Float32Array(FW_MAX);
  let fwCursor = 0;

  interface ScheduledShell {
    delay: number;
    origin: THREE.Vector3;
    kind: FireworkKind;
    primary: THREE.Color;
    secondary: THREE.Color;
    scale: number;
    withRocket: boolean;
  }
  interface ActiveRocket {
    start: THREE.Vector3;
    target: THREE.Vector3;
    age: number;
    duration: number;
    shell: ScheduledShell;
    trailAccum: number;
  }
  const fwQueue: ScheduledShell[] = [];
  const fwRockets: ActiveRocket[] = [];

  const fwGeo = new THREE.BufferGeometry();
  fwGeo.setAttribute('position', new THREE.BufferAttribute(fwPos, 3));
  fwGeo.setAttribute('aColor', new THREE.BufferAttribute(fwColor, 3));
  fwGeo.setAttribute('aLife', new THREE.BufferAttribute(fwAge, 1));
  fwGeo.setAttribute('aSize', new THREE.BufferAttribute(fwSize, 1));
  fwGeo.setAttribute('aSeed', new THREE.BufferAttribute(fwSeed, 1));
  fwGeo.setAttribute('aStrobe', new THREE.BufferAttribute(fwStrobe, 1));

  const fwUniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
  };
  const fwMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: fwUniforms,
    vertexShader: /* glsl */ `
      attribute vec3 aColor;
      attribute float aLife;
      attribute float aSize;
      attribute float aSeed;
      attribute float aStrobe;
      uniform float uTime;
      uniform float uPixelRatio;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vColor = aColor;
        float baseTwinkle = 0.72 + 0.28 * sin(uTime * 16.0 + aSeed * 37.0);
        float crackle = step(0.32, sin(uTime * 42.0 + aSeed * 91.0) * 0.5 + 0.5);
        float flicker = mix(baseTwinkle, crackle * 1.35, aStrobe * smoothstep(0.85, 0.15, aLife));
        vAlpha = aLife * flicker;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * uPixelRatio * (27.0 / max(2.0, -mv.z)) * (0.38 + 0.82 * aLife);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        if (vAlpha <= 0.008) discard;
        vec2 p = gl_PointCoord - 0.5;
        float d = length(p);
        if (d > 0.5) discard;
        float core = exp(-d * d * 24.0);
        float flare = max(0.0, 1.0 - abs(p.x) * 14.0) * max(0.0, 1.0 - abs(p.y) * 3.0) * 0.5
                    + max(0.0, 1.0 - abs(p.y) * 14.0) * max(0.0, 1.0 - abs(p.x) * 3.0) * 0.5;
        float halo = smoothstep(0.5, 0.0, d) * 0.44;
        vec3 hdr = mix(vColor, vec3(1.0, 0.98, 0.92), core * 0.58) * (core * 2.0 + flare + halo);
        gl_FragColor = vec4(hdr, (core + halo) * vAlpha);
      }
    `,
  });
  const fireworksPoints = new THREE.Points(fwGeo, fwMat);
  fireworksPoints.frustumCulled = false;
  group.add(fireworksPoints);

  const emitSpark = (
    px: number,
    py: number,
    pz: number,
    vx: number,
    vy: number,
    vz: number,
    col: THREE.Color,
    lifeSec: number,
    size: number,
    dragRate = 1.45,
    gravity = 1.55,
    strobe = 0,
  ) => {
    const idx = fwCursor++ % FW_MAX;
    fwPos[idx * 3] = px;
    fwPos[idx * 3 + 1] = py;
    fwPos[idx * 3 + 2] = pz;
    fwVel[idx * 3] = vx;
    fwVel[idx * 3 + 1] = vy;
    fwVel[idx * 3 + 2] = vz;
    fwColor[idx * 3] = col.r;
    fwColor[idx * 3 + 1] = col.g;
    fwColor[idx * 3 + 2] = col.b;
    fwMaxAge[idx] = lifeSec;
    fwAge[idx] = 1.0;
    fwSize[idx] = size;
    fwSeed[idx] = Math.random();
    fwDrag[idx] = dragRate;
    fwGrav[idx] = gravity;
    fwStrobe[idx] = strobe;
  };

  // Orient 2D shaped shells (heart / christmas-star / saturn-ring) toward the viewer smoothly!
  const buildViewerBasis = (origin: THREE.Vector3) => {
    const toViewer = new THREE.Vector3(-origin.x, 1.5 - origin.y, 4.0 - origin.z).normalize();
    const worldUp = new THREE.Vector3(0, 1, 0);
    const right = new THREE.Vector3().crossVectors(worldUp, toViewer).normalize();
    const up = new THREE.Vector3().crossVectors(toViewer, right).normalize();
    return { right, up, forward: toViewer };
  };

  const detonateFireworkShell = (shell: ScheduledShell) => {
    const { origin, primary, secondary, scale, kind } = shell;
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    const whiteFlash = new THREE.Color('#fff9ea');

    // Luminous center flash sparks for every shell
    for (let f = 0; f < 14; f += 1) {
      const a = Math.random() * Math.PI * 2;
      const b = (Math.random() - 0.5) * Math.PI;
      const sp = 0.8 + Math.random() * 1.4;
      emitSpark(
        origin.x,
        origin.y,
        origin.z,
        Math.cos(a) * Math.cos(b) * sp,
        Math.sin(b) * sp,
        Math.sin(a) * Math.cos(b) * sp,
        whiteFlash,
        0.55 + Math.random() * 0.25,
        7.5 * scale,
        2.8,
        0.3,
        0,
      );
    }

    if (kind === 'chrysanthemum') {
      // Crisp radial comet streaks (56 rays x 4 trailing beads each = 224 sparks!)
      const rays = 58;
      for (let i = 0; i < rays; i += 1) {
        const yDir = 1 - ((i + 0.5) / rays) * 2;
        const rPlane = Math.sqrt(Math.max(0, 1 - yDir * yDir));
        const theta = goldenAngle * i + Math.random() * 0.14;
        const dx = Math.cos(theta) * rPlane;
        const dy = yDir;
        const dz = Math.sin(theta) * rPlane;
        const baseSpd = (5.8 + Math.random() * 0.9) * scale;
        for (let t = 0; t < 4; t += 1) {
          const factor = 1 - t * 0.16;
          const col = t === 0 ? primary : t === 1 ? primary : secondary;
          emitSpark(
            origin.x,
            origin.y,
            origin.z,
            dx * baseSpd * factor,
            dy * baseSpd * factor + 0.55,
            dz * baseSpd * factor,
            col,
            (2.4 - t * 0.25) + Math.random() * 0.45,
            (t === 0 ? 6.2 : 4.2 - t * 0.65) * scale,
            1.42,
            1.55,
            t === 0 ? 0.25 : 0,
          );
        }
      }
      // Inner jewel pistil core
      for (let k = 0; k < 36; k += 1) {
        const yDir = 1 - ((k + 0.5) / 36) * 2;
        const rPlane = Math.sqrt(Math.max(0, 1 - yDir * yDir));
        const th = goldenAngle * k;
        const sp = 2.9 * scale;
        emitSpark(
          origin.x,
          origin.y,
          origin.z,
          Math.cos(th) * rPlane * sp,
          yDir * sp + 0.4,
          Math.sin(th) * rPlane * sp,
          secondary,
          1.7 + Math.random() * 0.5,
          4.8 * scale,
          1.6,
          1.1,
          0.6,
        );
      }
      return;
    }

    if (kind === 'willow') {
      // Long-drifting weeping liquid-gold willow curtains (44 drooping strands x 5 trailing sparks!)
      const strands = 46;
      for (let i = 0; i < strands; i += 1) {
        const yDir = 0.85 - ((i + 0.5) / strands) * 1.45;
        const rPlane = Math.sqrt(Math.max(0.04, 1 - Math.min(0.96, yDir * yDir)));
        const th = goldenAngle * i + Math.random() * 0.2;
        const dx = Math.cos(th) * rPlane;
        const dy = yDir;
        const dz = Math.sin(th) * rPlane;
        const baseSpd = (4.9 + Math.random() * 1.1) * scale;
        for (let t = 0; t < 5; t += 1) {
          const f = 1 - t * 0.14;
          emitSpark(
            origin.x,
            origin.y,
            origin.z,
            dx * baseSpd * f,
            dy * baseSpd * f + 0.9,
            dz * baseSpd * f,
            t < 2 ? primary : secondary,
            3.35 + Math.random() * 0.95 - t * 0.18,
            (5.4 - t * 0.6) * scale,
            1.65,
            2.18,
            t === 0 ? 0.4 : 0.15,
          );
        }
      }
      return;
    }

    if (kind === 'saturn-ring') {
      // Tilted luminous planetary Saturn Ring + contrasting inner jewel sphere!
      const { right, up, forward } = buildViewerBasis(origin);
      const tiltAngle = 0.42 + (Math.random() - 0.5) * 0.4;
      const ringNormal = up.clone().multiplyScalar(Math.cos(tiltAngle)).addScaledVector(forward, Math.sin(tiltAngle)).normalize();
      const ringU = right.clone().normalize();
      const ringV = new THREE.Vector3().crossVectors(ringNormal, ringU).normalize();

      const ringPts = 92;
      for (let i = 0; i < ringPts; i += 1) {
        const a = (i / ringPts) * Math.PI * 2;
        const dir = ringU.clone().multiplyScalar(Math.cos(a)).addScaledVector(ringV, Math.sin(a));
        const sp = (6.3 + (Math.random() - 0.5) * 0.35) * scale;
        emitSpark(
          origin.x,
          origin.y,
          origin.z,
          dir.x * sp,
          dir.y * sp + 0.45,
          dir.z * sp,
          primary,
          2.65 + Math.random() * 0.45,
          6.0 * scale,
          1.45,
          1.25,
          0.35,
        );
      }
      // Contrasting glowing core sphere inside the ring
      for (let k = 0; k < 84; k += 1) {
        const yDir = 1 - ((k + 0.5) / 84) * 2;
        const rPlane = Math.sqrt(Math.max(0, 1 - yDir * yDir));
        const th = goldenAngle * k;
        const sp = (3.1 + Math.random() * 0.5) * scale;
        emitSpark(
          origin.x,
          origin.y,
          origin.z,
          Math.cos(th) * rPlane * sp,
          yDir * sp + 0.45,
          Math.sin(th) * rPlane * sp,
          secondary,
          2.25 + Math.random() * 0.55,
          5.2 * scale,
          1.5,
          1.2,
          0.55,
        );
      }
      return;
    }

    if (kind === 'heart') {
      // Crisp romantic parametric 3D Heart facing the viewer + inner golden mini-heart!
      const { right, up, forward } = buildViewerBasis(origin);
      const emitHeartRing = (count: number, spdScale: number, col: THREE.Color, size: number) => {
        for (let i = 0; i < count; i += 1) {
          const t = (i / count) * Math.PI * 2;
          const hx = (16 * Math.pow(Math.sin(t), 3)) / 16;
          const hy = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16;
          const v = right
            .clone()
            .multiplyScalar(hx * spdScale)
            .addScaledVector(up, hy * spdScale)
            .addScaledVector(forward, (Math.random() - 0.5) * 0.45);
          emitSpark(
            origin.x,
            origin.y,
            origin.z,
            v.x,
            v.y + 0.55,
            v.z,
            col,
            2.85 + Math.random() * 0.45,
            size * scale,
            1.52,
            0.95,
            0.35,
          );
        }
      };
      emitHeartRing(116, 6.2 * scale, primary, 6.4);
      emitHeartRing(54, 3.6 * scale, secondary, 4.8);
      return;
    }

    if (kind === 'christmas-star') {
      // Crisp 5-Point Christmas Star outline + glittering inner starburst!
      const { right, up, forward } = buildViewerBasis(origin);
      const starVerts: Array<[number, number]> = [];
      for (let i = 0; i < 10; i += 1) {
        const angle = (i * Math.PI) / 5 + Math.PI / 2;
        const rad = i % 2 === 0 ? 1.0 : 0.42;
        starVerts.push([Math.cos(angle) * rad, Math.sin(angle) * rad]);
      }
      const perEdge = 13;
      for (let e = 0; e < 10; e += 1) {
        const [x0, y0] = starVerts[e];
        const [x1, y1] = starVerts[(e + 1) % 10];
        for (let s = 0; s < perEdge; s += 1) {
          const f = s / perEdge;
          const sx = THREE.MathUtils.lerp(x0, x1, f);
          const sy = THREE.MathUtils.lerp(y0, y1, f);
          const sp = 6.5 * scale;
          const v = right
            .clone()
            .multiplyScalar(sx * sp)
            .addScaledVector(up, sy * sp)
            .addScaledVector(forward, (Math.random() - 0.5) * 0.4);
          emitSpark(
            origin.x,
            origin.y,
            origin.z,
            v.x,
            v.y + 0.55,
            v.z,
            s % 3 === 0 ? secondary : primary,
            2.7 + Math.random() * 0.5,
            (s === 0 ? 7.2 : 5.4) * scale,
            1.52,
            1.02,
            0.55,
          );
        }
      }
      // Radiating inner glitter dust
      for (let k = 0; k < 42; k += 1) {
        const a = Math.random() * Math.PI * 2;
        const sp = (1.8 + Math.random() * 2.2) * scale;
        const v = right.clone().multiplyScalar(Math.cos(a) * sp).addScaledVector(up, Math.sin(a) * sp);
        emitSpark(
          origin.x,
          origin.y,
          origin.z,
          v.x,
          v.y + 0.45,
          v.z,
          secondary,
          2.0 + Math.random() * 0.55,
          4.5 * scale,
          1.55,
          1.15,
          0.9,
        );
      }
      return;
    }

    // 'brocade-crackle': Grand arching golden palm fronds + dense sparkling diamond strobe crackle!
    const arms = 14;
    for (let a = 0; a < arms; a += 1) {
      const yDir = 0.92 - ((a + 0.5) / arms) * 1.1;
      const rPlane = Math.sqrt(Math.max(0.05, 1 - yDir * yDir));
      const th = goldenAngle * a * 1.3;
      const dx = Math.cos(th) * rPlane;
      const dy = yDir;
      const dz = Math.sin(th) * rPlane;
      const topSpd = (6.6 + Math.random() * 0.9) * scale;
      for (let seg = 0; seg < 10; seg += 1) {
        const frac = 1 - seg * 0.085;
        emitSpark(
          origin.x,
          origin.y,
          origin.z,
          dx * topSpd * frac + (Math.random() - 0.5) * 0.35,
          dy * topSpd * frac + 0.95,
          dz * topSpd * frac + (Math.random() - 0.5) * 0.35,
          seg < 4 ? primary : secondary,
          3.15 + Math.random() * 0.7 - seg * 0.1,
          (6.2 - seg * 0.34) * scale,
          1.45,
          2.05,
          seg < 2 ? 0.35 : 0.0,
        );
      }
    }
    // High-frequency diamond crackle halo cloud
    for (let c = 0; c < 110; c += 1) {
      const yDir = 1 - ((c + 0.5) / 110) * 2;
      const rPlane = Math.sqrt(Math.max(0, 1 - yDir * yDir));
      const th = goldenAngle * c + Math.random() * 0.35;
      const sp = (4.2 + Math.random() * 3.1) * scale;
      emitSpark(
        origin.x,
        origin.y,
        origin.z,
        Math.cos(th) * rPlane * sp,
        yDir * sp + 0.5,
        Math.sin(th) * rPlane * sp,
        c % 2 === 0 ? whiteFlash : secondary,
        2.45 + Math.random() * 0.95,
        5.0 * scale,
        1.55,
        1.35,
        1.0,
      );
    }
  };

  // Smooth mood interpolation targets
  let targetMood: AmbientMood = 'aurora';
  let targetAuroraBoost = 1.0;

  return {
    group,
    envMap: envTarget.texture,
    setMood(mood: AmbientMood) {
      targetMood = mood;
    },
    setAuroraBoost(boost: number) {
      targetAuroraBoost = boost;
    },
    spawnShootingStar(worldDir?: THREE.Vector3) {
      spawnShootingStarInternal(worldDir);
    },
    summonSleigh() {
      if (!sleighActive) {
        sleighActive = true;
        sleighProgress = 0;
        sleighFarewellBurstDone = false;
        sleighGroup.visible = true;
      } else {
        emitSleighDust(sleighHull.position, 28);
      }
      targetAuroraBoost = Math.max(targetAuroraBoost, 1.78);
      nextAutoSleighTimer = 34.0;
    },
    launchFireworksShow(grand = true) {
      targetAuroraBoost = 2.35;
      const gold = new THREE.Color('#ffd87a');
      const champagne = new THREE.Color('#fff2cc');
      const crimson = new THREE.Color('#ff4d72');
      const rose = new THREE.Color('#ff8fb8');
      const emerald = new THREE.Color('#4cf5cc');
      const ice = new THREE.Color('#7ec8ff');
      const violet = new THREE.Color('#c89eff');
      const amber = new THREE.Color('#ffb35c');

      // 24 choreographed shells spanning 6 distinct pyrotechnic species cleanly framed in BOTH outdoor sky & indoor chalet window!
      const grandPlan: ScheduledShell[] = [
        // Act I — Opening Rising Rocket Salute (0.0s - 3.0s)
        { delay: 0.05, origin: new THREE.Vector3(-9.6, 6.9, -22.2), kind: 'chrysanthemum', primary: gold, secondary: champagne, scale: 1.05, withRocket: true },
        { delay: 0.35, origin: new THREE.Vector3(9.4, 7.1, -22.2), kind: 'chrysanthemum', primary: crimson, secondary: gold, scale: 1.05, withRocket: true },
        { delay: 1.05, origin: new THREE.Vector3(16.8, 4.5, -17.6), kind: 'saturn-ring', primary: emerald, secondary: gold, scale: 0.98, withRocket: true },
        { delay: 1.85, origin: new THREE.Vector3(-5.2, 7.6, -23.0), kind: 'saturn-ring', primary: ice, secondary: rose, scale: 1.04, withRocket: true },
        { delay: 2.55, origin: new THREE.Vector3(6.2, 6.5, -21.8), kind: 'willow', primary: gold, secondary: champagne, scale: 1.02, withRocket: false },

        // Act II — Romance & Christmas Magic (3.2s - 6.8s)
        { delay: 3.3, origin: new THREE.Vector3(-0.2, 7.35, -22.8), kind: 'heart', primary: crimson, secondary: gold, scale: 1.08, withRocket: true },
        { delay: 4.05, origin: new THREE.Vector3(18.4, 5.0, -16.6), kind: 'heart', primary: rose, secondary: champagne, scale: 0.98, withRocket: true },
        { delay: 4.75, origin: new THREE.Vector3(-10.8, 6.8, -22.4), kind: 'christmas-star', primary: gold, secondary: ice, scale: 1.05, withRocket: true },
        { delay: 5.15, origin: new THREE.Vector3(10.6, 6.9, -22.2), kind: 'christmas-star', primary: champagne, secondary: emerald, scale: 1.05, withRocket: true },
        { delay: 5.95, origin: new THREE.Vector3(-6.4, 6.2, -21.8), kind: 'brocade-crackle', primary: gold, secondary: violet, scale: 1.04, withRocket: false },
        { delay: 6.55, origin: new THREE.Vector3(14.8, 3.9, -18.8), kind: 'christmas-star', primary: gold, secondary: crimson, scale: 0.96, withRocket: true },

        // Act III — Symphonic Crescendo Volley (7.2s - 10.6s)
        { delay: 7.25, origin: new THREE.Vector3(5.8, 7.5, -22.6), kind: 'chrysanthemum', primary: emerald, secondary: champagne, scale: 1.06, withRocket: true },
        { delay: 7.75, origin: new THREE.Vector3(-8.2, 7.4, -22.6), kind: 'willow', primary: amber, secondary: gold, scale: 1.1, withRocket: false },
        { delay: 8.35, origin: new THREE.Vector3(17.6, 4.7, -17.2), kind: 'brocade-crackle', primary: gold, secondary: ice, scale: 1.0, withRocket: true },
        { delay: 8.95, origin: new THREE.Vector3(-1.4, 7.1, -22.2), kind: 'saturn-ring', primary: violet, secondary: gold, scale: 1.05, withRocket: true },
        { delay: 9.5, origin: new THREE.Vector3(8.6, 6.4, -21.8), kind: 'heart', primary: rose, secondary: gold, scale: 1.02, withRocket: false },
        { delay: 9.95, origin: new THREE.Vector3(-9.8, 6.6, -22.0), kind: 'chrysanthemum', primary: ice, secondary: champagne, scale: 1.04, withRocket: true },
        { delay: 10.45, origin: new THREE.Vector3(15.4, 5.1, -18.2), kind: 'willow', primary: gold, secondary: rose, scale: 1.02, withRocket: false },

        // Act IV — 6-Shell Simultaneous Grand Finale Salvo (11.1s - 12.8s)
        { delay: 11.1, origin: new THREE.Vector3(-11.2, 7.0, -22.6), kind: 'brocade-crackle', primary: gold, secondary: crimson, scale: 1.1, withRocket: true },
        { delay: 11.25, origin: new THREE.Vector3(11.0, 7.1, -22.6), kind: 'brocade-crackle', primary: gold, secondary: emerald, scale: 1.1, withRocket: true },
        { delay: 11.45, origin: new THREE.Vector3(-5.2, 7.8, -23.0), kind: 'willow', primary: gold, secondary: champagne, scale: 1.12, withRocket: false },
        { delay: 11.6, origin: new THREE.Vector3(5.4, 7.7, -23.0), kind: 'willow', primary: amber, secondary: champagne, scale: 1.12, withRocket: false },
        { delay: 11.9, origin: new THREE.Vector3(17.2, 4.8, -17.4), kind: 'brocade-crackle', primary: gold, secondary: rose, scale: 1.05, withRocket: true },
        { delay: 12.2, origin: new THREE.Vector3(0.2, 7.4, -22.6), kind: 'christmas-star', primary: gold, secondary: crimson, scale: 1.16, withRocket: true },
      ];

      // Rich 6-shell half-way milestone celebration
      const miniPlan: ScheduledShell[] = [
        { delay: 0.05, origin: new THREE.Vector3(-8.4, 6.9, -22.4), kind: 'chrysanthemum', primary: gold, secondary: champagne, scale: 1.02, withRocket: true },
        { delay: 0.45, origin: new THREE.Vector3(8.2, 7.0, -22.2), kind: 'christmas-star', primary: ice, secondary: gold, scale: 1.02, withRocket: true },
        { delay: 1.1, origin: new THREE.Vector3(16.8, 4.5, -17.6), kind: 'saturn-ring', primary: emerald, secondary: gold, scale: 0.98, withRocket: true },
        { delay: 1.8, origin: new THREE.Vector3(0.0, 7.35, -22.8), kind: 'heart', primary: rose, secondary: gold, scale: 1.06, withRocket: true },
        { delay: 2.55, origin: new THREE.Vector3(-5.6, 6.6, -22.0), kind: 'willow', primary: gold, secondary: champagne, scale: 1.04, withRocket: false },
        { delay: 2.8, origin: new THREE.Vector3(5.8, 6.7, -22.0), kind: 'brocade-crackle', primary: gold, secondary: crimson, scale: 1.06, withRocket: false },
      ];

      const plan = grand ? grandPlan : miniPlan;
      for (const item of plan) {
        fwQueue.push({
          ...item,
          origin: item.origin.clone(),
        });
      }
      if (grand && !sleighActive) {
        sleighActive = true;
        sleighProgress = 0;
        sleighFarewellBurstDone = false;
        sleighGroup.visible = true;
      }
    },
    update(elapsed: number, dt: number) {
      skyUniforms.uTime.value = elapsed;
      starUniforms.uTime.value = elapsed;
      dustUniforms.uTime.value = elapsed;
      fwUniforms.uTime.value = elapsed;

      const palette = MOOD_PALETTES[targetMood];
      const lerpFactor = Math.min(1, dt * 2.2);
      skyUniforms.uTopColor.value.lerp(palette.skyTop, lerpFactor);
      skyUniforms.uHorizonColor.value.lerp(palette.skyHorizon, lerpFactor);
      skyUniforms.uAuroraA.value.lerp(palette.auroraA, lerpFactor);
      skyUniforms.uAuroraB.value.lerp(palette.auroraB, lerpFactor);
      skyUniforms.uAuroraC.value.lerp(palette.auroraC, lerpFactor);
      skyUniforms.uAuroraBoost.value +=
        (targetAuroraBoost - skyUniforms.uAuroraBoost.value) * Math.min(1, dt * 3.0);
      targetAuroraBoost += (1.0 - targetAuroraBoost) * Math.min(1, dt * 0.45);

      // Update Curve-Following Decoupled Santa Sleigh & 4 Articulated Reindeer (true banking, wind glide & living reins!)
      if (!sleighActive) {
        nextAutoSleighTimer -= dt;
        if (nextAutoSleighTimer <= 0) {
          sleighActive = true;
          sleighProgress = 0;
          sleighFarewellBurstDone = false;
          sleighGroup.visible = true;
          nextAutoSleighTimer = 36.0 + Math.random() * 14.0;
        }
      } else {
        // Serene cruise past the snow globe, exhilarating joyful acceleration as they climb away into the aurora!
        const speedMult = 0.88 + THREE.MathUtils.smoothstep(sleighProgress, 0.66, 0.95) * 0.45;
        sleighProgress += (dt / 22.5) * speedMult;

        if (sleighProgress >= SLEIGH_MAX_PROGRESS) {
          sleighActive = false;
          sleighGroup.visible = false;
        } else {
          // Organic 2-joint deer bounding gallop kinematics (smooth knee folding + hock extension + spine wave!)
          const animateForeleg = (leg: ArticulatedLeg, ph: number) => {
            const reach = Math.sin(ph);
            const lift = Math.cos(ph);
            leg.hip.rotation.z = 0.14 + reach * 0.78;
            const tuck = Math.max(0, -reach * 0.62 + Math.max(0, lift) * 0.78);
            leg.knee.rotation.z = -0.12 - tuck * 1.18;
          };

          const animateHindleg = (leg: ArticulatedLeg, ph: number) => {
            const swing = Math.sin(ph + Math.PI * 0.85);
            const lift = Math.cos(ph + Math.PI * 0.85);
            leg.hip.rotation.z = 0.08 + swing * 0.78;
            const tuck = Math.max(0, swing * 0.82 + Math.max(0, lift) * 0.42);
            leg.knee.rotation.z = -0.12 - tuck * 1.08;
          };

          // 1. Place & animate each of the 4 reindeer independently along the curved 3D sky spline!
          reindeerRigs.forEach((rig, idx) => {
            const uDeer = sleighProgress - rig.distBehindLead / sleighArcLen;
            const gallopPhase = elapsed * 5.6 - (3 - idx) * 0.62;
            const glideWave = elapsed * 1.85 - (3 - idx) * 0.48;
            const spineWave = Math.cos(gallopPhase);

            placeOnFlightArc(
              rig.root,
              uDeer,
              rig.lateralOffset,
              glideWave,
              0.24,
              spineWave * 0.15,
              1.16,
            );

            // Graceful head poise & tail counter-wave
            rig.headPivot.rotation.z = -spineWave * 0.14 + Math.sin(gallopPhase + 0.5) * 0.05;
            rig.tail.rotation.z = 0.82 - spineWave * 0.25;

            // Natural rotary gallop slight left-right lead offset
            animateForeleg(rig.frontLegL, gallopPhase);
            animateForeleg(rig.frontLegR, gallopPhase - 0.34);
            animateHindleg(rig.hindLegL, gallopPhase);
            animateHindleg(rig.hindLegR, gallopPhase - 0.34);
          });

          // 2. Place Santa's Baroque Sleigh gliding buoyantly behind the reindeer team with smooth lag & follow-through!
          const uSleigh = sleighProgress - SLEIGH_DIST_BEHIND_LEAD / sleighArcLen;
          const sleighGlidePhase = elapsed * 1.85 - 2.35;
          const sleighPitchBob = Math.cos(sleighGlidePhase) * 0.065;
          const sleighVis = placeOnFlightArc(
            sleighHull,
            uSleigh,
            0,
            sleighGlidePhase,
            0.28,
            sleighPitchBob,
            1.18,
          );

          // Merry waving Santa arm, gentle torso lean & swinging brass prow lantern pendulum!
          santaGroup.rotation.z = -sleighPitchBob * 0.7 + Math.sin(elapsed * 2.2) * 0.04;
          santaWaveArm.rotation.z = Math.sin(elapsed * 4.6) * 0.28;
          hatPom.position.y = 0.74 + Math.sin(elapsed * 5.6) * 0.025;
          lanternSwingPivot.rotation.z = -0.14 - sleighPitchBob * 1.8 + Math.sin(elapsed * 3.1) * 0.12;
          lanternSwingPivot.rotation.x = Math.cos(elapsed * 2.3) * 0.08;

          // 3. Update dynamic living golden reins flexing between Santa's hands and each bounding reindeer!
          const leadVis = reindeerRigs[3].root.visible ? reindeerRigs[3].root.scale.x / 1.16 : 0;
          const allDeerVisible = reindeerRigs.every((r) => r.root.visible);
          const reinFade = Math.min(sleighVis, leadVis);
          const showReins = allDeerVisible && reinFade > 0.06;
          reinLines[0].visible = showReins;
          reinLines[1].visible = showReins;
          reinLineMat.opacity = reinFade * 0.88;
          if (showReins) {
            sleighHull.updateMatrixWorld(true);
            for (const rig of reindeerRigs) rig.root.updateMatrixWorld(true);

            for (let side = 0; side < 2; side += 1) {
              const rz = side === 0 ? -1 : 1;
              // Anchor 0: Santa's hand; 1: sleigh prow; 2..5: 4 reindeer collar rings in order
              flLocalPt.set(0.52, 0.52, rz * 0.14);
              reinCtrlPts[0].copy(flLocalPt).applyMatrix4(sleighHull.matrixWorld);
              flLocalPt.set(0.92, 0.36, rz * 0.22);
              reinCtrlPts[1].copy(flLocalPt).applyMatrix4(sleighHull.matrixWorld);

              for (let r = 0; r < 4; r += 1) {
                const rig = reindeerRigs[r];
                flLocalPt.set(r === 3 ? 0.34 : 0.25, r === 3 ? 0.22 : 0.11, rz * (r === 3 ? 0.09 : 0.14));
                reinCtrlPts[2 + r].copy(flLocalPt).applyMatrix4(rig.root.matrixWorld);
              }

              const buf = reinBuffers[side];
              const spans = reinCtrlPts.length - 1;
              for (let s = 0; s <= REIN_SEGMENTS; s += 1) {
                const f = (s / REIN_SEGMENTS) * spans;
                const segIdx = Math.min(spans - 1, Math.floor(f));
                const localT = f - segIdx;
                const pA = reinCtrlPts[segIdx];
                const pB = reinCtrlPts[segIdx + 1];
                // Subtle natural catenary sag between each span
                const sag = Math.sin(localT * Math.PI) * (segIdx === 0 ? 0.12 : 0.075) * sleighVis;
                buf[s * 3] = THREE.MathUtils.lerp(pA.x, pB.x, localT);
                buf[s * 3 + 1] = THREE.MathUtils.lerp(pA.y, pB.y, localT) - sag;
                buf[s * 3 + 2] = THREE.MathUtils.lerp(pA.z, pB.z, localT);
              }
              (reinGeos[side].attributes.position as THREE.BufferAttribute).needsUpdate = true;
            }
          }

          // Farewell shimmering stardust burst as sleigh dissolves into distant northern aurora stars!
          if (uSleigh > 0.87 && !sleighFarewellBurstDone && sleighVis > 0.04) {
            sleighFarewellBurstDone = true;
            emitSleighDust(sleighHull.position, 38);
          }

          if (sleighVis > 0.04) {
            sleighDustAccum += dt * (46 * sleighVis + (uSleigh > 0.8 ? 22 : 0));
            const toEmit = Math.floor(sleighDustAccum);
            if (toEmit > 0) {
              sleighDustAccum -= toEmit;
              flLocalPt.set(-1.15, -0.22, 0).applyMatrix4(sleighHull.matrixWorld);
              emitSleighDust(flLocalPt, Math.min(toEmit, 5));
            }
          }
        }
      }

      // Advance sleigh golden stardust particles
      let sdDirty = false;
      for (let i = 0; i < sleighDustMax; i += 1) {
        if (sdLife[i] <= 0) continue;
        sdDirty = true;
        sdLife[i] = Math.max(0, sdLife[i] - dt / Math.max(0.5, sdMaxLife[i]));
        sdPos[i * 3] += sdVel[i * 3] * dt;
        sdPos[i * 3 + 1] += sdVel[i * 3 + 1] * dt;
        sdPos[i * 3 + 2] += sdVel[i * 3 + 2] * dt;
      }
      if (sdDirty) {
        (sleighDustGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
        (sleighDustGeo.attributes.aLife as THREE.BufferAttribute).needsUpdate = true;
        (sleighDustGeo.attributes.aSize as THREE.BufferAttribute).needsUpdate = true;
      }

      // Ambient periodic shooting stars + active streak updates
      nextAmbientStarTimer -= dt;
      if (nextAmbientStarTimer <= 0) {
        spawnShootingStarInternal();
        nextAmbientStarTimer = 14.0 + Math.random() * 10.0;
      }

      let shDirty = false;
      for (let s = 0; s < SHOOT_SLOTS; s += 1) {
        const slot = shootSlots[s];
        if (!slot.active) continue;
        shDirty = true;
        slot.age += dt;
        const t = slot.age / slot.duration;
        const base = s * SHOOT_TAIL_PTS;
        if (t >= 1) {
          slot.active = false;
          for (let k = 0; k < SHOOT_TAIL_PTS; k += 1) {
            shAlpha[base + k] = 0;
          }
          continue;
        }
        const env = Math.sin(t * Math.PI);
        for (let k = 0; k < SHOOT_TAIL_PTS; k += 1) {
          const frac = k / (SHOOT_TAIL_PTS - 1);
          const sampleT = Math.max(0, t - frac * 0.24);
          const idx = base + k;
          shPos[idx * 3] = THREE.MathUtils.lerp(slot.start.x, slot.end.x, sampleT);
          shPos[idx * 3 + 1] = THREE.MathUtils.lerp(slot.start.y, slot.end.y, sampleT);
          shPos[idx * 3 + 2] = THREE.MathUtils.lerp(slot.start.z, slot.end.z, sampleT);
          shAlpha[idx] = env * Math.pow(1 - frac, 1.9);
          shSize[idx] = THREE.MathUtils.lerp(8.2, 1.6, frac);
          shColor[idx * 3] = slot.tint.r;
          shColor[idx * 3 + 1] = slot.tint.g;
          shColor[idx * 3 + 2] = slot.tint.b;
        }
      }
      if (shDirty) {
        (shootGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
        (shootGeo.attributes.aAlpha as THREE.BufferAttribute).needsUpdate = true;
        (shootGeo.attributes.aSize as THREE.BufferAttribute).needsUpdate = true;
        (shootGeo.attributes.aColor as THREE.BufferAttribute).needsUpdate = true;
      }

      // Launch queued shells (either rising golden comet rocket -> burst, or immediate aerial burst)
      const rocketTailCol = new THREE.Color('#ffe09e');
      for (let q = fwQueue.length - 1; q >= 0; q -= 1) {
        fwQueue[q].delay -= dt;
        if (fwQueue[q].delay <= 0) {
          const item = fwQueue[q];
          fwQueue.splice(q, 1);
          if (item.withRocket) {
            const start = new THREE.Vector3(
              item.origin.x + (Math.random() - 0.5) * 2.4,
              -0.8,
              item.origin.z - 0.8,
            );
            fwRockets.push({
              start,
              target: item.origin.clone(),
              age: 0,
              duration: 0.58,
              shell: item,
              trailAccum: 0,
            });
          } else {
            detonateFireworkShell(item);
          }
        }
      }

      // Advance ascending firework rockets trailing golden comet sparks
      for (let r = fwRockets.length - 1; r >= 0; r -= 1) {
        const rk = fwRockets[r];
        rk.age += dt;
        const p = Math.min(1, rk.age / rk.duration);
        const ease = 1 - Math.pow(1 - p, 2.2);
        const rx = THREE.MathUtils.lerp(rk.start.x, rk.target.x, ease);
        const ry = THREE.MathUtils.lerp(rk.start.y, rk.target.y, ease);
        const rz = THREE.MathUtils.lerp(rk.start.z, rk.target.z, ease);

        rk.trailAccum += dt * 55;
        const emitN = Math.floor(rk.trailAccum);
        if (emitN > 0) {
          rk.trailAccum -= emitN;
          for (let e = 0; e < Math.min(emitN, 4); e += 1) {
            emitSpark(
              rx + (Math.random() - 0.5) * 0.16,
              ry + (Math.random() - 0.5) * 0.16,
              rz,
              (Math.random() - 0.5) * 0.65,
              -1.4 - Math.random() * 0.9,
              (Math.random() - 0.5) * 0.65,
              rocketTailCol,
              0.42 + Math.random() * 0.25,
              3.4 + Math.random() * 1.8,
              2.2,
              1.6,
              0.25,
            );
          }
        }
        if (p >= 1) {
          detonateFireworkShell(rk.shell);
          fwRockets.splice(r, 1);
        }
      }

      // Advance active firework sparks with species-specific drag & gravity
      let fwDirty = false;
      for (let i = 0; i < FW_MAX; i += 1) {
        if (fwAge[i] <= 0) continue;
        fwDirty = true;
        fwAge[i] = Math.max(0, fwAge[i] - dt / Math.max(0.35, fwMaxAge[i]));
        const drag = Math.exp(-dt * fwDrag[i]);
        fwVel[i * 3] *= drag;
        fwVel[i * 3 + 1] = fwVel[i * 3 + 1] * drag - fwGrav[i] * dt;
        fwVel[i * 3 + 2] *= drag;
        fwPos[i * 3] += fwVel[i * 3] * dt;
        fwPos[i * 3 + 1] += fwVel[i * 3 + 1] * dt;
        fwPos[i * 3 + 2] += fwVel[i * 3 + 2] * dt;
      }
      if (fwDirty) {
        (fwGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
        (fwGeo.attributes.aLife as THREE.BufferAttribute).needsUpdate = true;
        (fwGeo.attributes.aColor as THREE.BufferAttribute).needsUpdate = true;
        (fwGeo.attributes.aSize as THREE.BufferAttribute).needsUpdate = true;
        (fwGeo.attributes.aSeed as THREE.BufferAttribute).needsUpdate = true;
        (fwGeo.attributes.aStrobe as THREE.BufferAttribute).needsUpdate = true;
      }
    },
    dispose() {
      skyGeo.dispose();
      skyMat.dispose();
      starGeo.dispose();
      starMat.dispose();
      dustGeo.dispose();
      dustMat.dispose();
      tableGeo.dispose();
      tableMat.dispose();
      shadowTex.dispose();
      sleighGlowTex.dispose();
      sleighGeos.forEach((g) => g.dispose());
      sleighMaterials.forEach((m) => m.dispose());
      sleighDustGeo.dispose();
      sleighDustMat.dispose();
      shootGeo.dispose();
      shootMat.dispose();
      fwGeo.dispose();
      fwMat.dispose();
      envTarget.dispose();
    },
  };
}
