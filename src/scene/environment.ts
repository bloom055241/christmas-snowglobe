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

  // 5. Santa & 3-Reindeer Sleigh Silhouette + Trailing Golden Stardust (0 extra lights -> 0 shader recompile!)
  const sleighGroup = new THREE.Group();
  sleighGroup.name = 'AuroraSantaSleigh';
  sleighGroup.visible = false;
  group.add(sleighGroup);

  const sleighDarkMat = new THREE.MeshBasicMaterial({ color: '#1b1420' });
  const sleighGoldMat = new THREE.MeshBasicMaterial({ color: '#f7d58b' });
  const sleighCrimsonMat = new THREE.MeshBasicMaterial({ color: '#c42e42' });
  const sleighGlowMat = new THREE.MeshBasicMaterial({ color: '#fff0bd' });
  const rudolphNoseMat = new THREE.MeshBasicMaterial({ color: '#ff3d4e' });

  // Curved gilded sleigh runners & hull (aligned along +X forward direction)
  const sleighHull = new THREE.Group();
  for (const rz of [-0.26, 0.26]) {
    const runnerPts = [
      new THREE.Vector3(-0.78, -0.22, rz),
      new THREE.Vector3(0.45, -0.22, rz),
      new THREE.Vector3(0.82, -0.05, rz),
      new THREE.Vector3(0.95, 0.14, rz),
    ];
    const runnerCurve = new THREE.CatmullRomCurve3(runnerPts);
    const runnerMesh = new THREE.Mesh(
      new THREE.TubeGeometry(runnerCurve, 14, 0.032, 6, false),
      sleighGoldMat,
    );
    sleighHull.add(runnerMesh);
  }
  const sledBody = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.36, 0.56), sleighCrimsonMat);
  sledBody.position.set(-0.08, 0.04, 0);
  const sledBack = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.42, 0.58), sleighGoldMat);
  sledBack.position.set(-0.62, 0.24, 0);
  sledBack.rotation.z = 0.28;
  const sledProw = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.54), sleighGoldMat);
  sledProw.position.set(0.54, 0.14, 0);
  sledProw.rotation.z = -0.35;
  const giftSack = new THREE.Mesh(new THREE.SphereGeometry(0.29, 10, 8), sleighDarkMat);
  giftSack.scale.set(1.05, 0.92, 0.9);
  giftSack.position.set(-0.34, 0.34, 0);
  const santaTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.38, 8), sleighCrimsonMat);
  santaTorso.position.set(0.12, 0.38, 0);
  const santaHead = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), sleighGlowMat);
  santaHead.position.set(0.14, 0.62, 0);
  const santaHat = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.26, 8), sleighCrimsonMat);
  santaHat.position.set(0.08, 0.78, 0);
  santaHat.rotation.z = 0.42;
  const lanternBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), sleighGlowMat);
  lanternBeacon.position.set(0.68, 0.32, 0);
  sleighHull.add(sledBody, sledBack, sledProw, giftSack, santaTorso, santaHead, santaHat, lanternBeacon);
  sleighHull.position.x = -1.65;
  sleighGroup.add(sleighHull);

  // 3 Bounding Antlered Reindeer harnessed ahead of the sleigh
  const reindeerList: THREE.Group[] = [];
  const reindeerXOffsets = [0.05, 1.15, 2.25];
  reindeerXOffsets.forEach((rx, idx) => {
    const deer = new THREE.Group();
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.42, 4, 8), sleighDarkMat);
    torso.rotation.z = Math.PI / 2;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.3, 6), sleighDarkMat);
    neck.position.set(0.24, 0.19, 0);
    neck.rotation.z = -0.45;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.12), sleighDarkMat);
    head.position.set(0.36, 0.33, 0);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.022, 6, 12), sleighGoldMat);
    collar.position.set(0.22, 0.14, 0);
    collar.rotation.y = Math.PI / 2;

    // Antlers
    for (const az of [-0.07, 0.07]) {
      const antler = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.28, 5), sleighGoldMat);
      antler.position.set(0.32, 0.48, az);
      antler.rotation.z = 0.22;
      antler.rotation.x = az > 0 ? 0.32 : -0.32;
      deer.add(antler);
    }
    // Fore & hind bounding legs
    const legGeo = new THREE.CylinderGeometry(0.026, 0.02, 0.36, 5);
    const legFL = new THREE.Mesh(legGeo, sleighDarkMat);
    legFL.position.set(0.22, -0.2, 0.06);
    legFL.rotation.z = 0.55;
    const legBL = new THREE.Mesh(legGeo, sleighDarkMat);
    legBL.position.set(-0.22, -0.2, -0.06);
    legBL.rotation.z = -0.58;
    deer.add(torso, neck, head, collar, legFL, legBL);

    // Lead reindeer Rudolph gets a luminous ruby nose!
    if (idx === 2) {
      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), rudolphNoseMat);
      nose.position.set(0.5, 0.34, 0);
      deer.add(nose);
    }

    deer.position.set(rx, 0.06, idx === 1 ? 0.14 : -0.08);
    sleighGroup.add(deer);
    reindeerList.push(deer);
  });

  // Glowing golden reins connecting sleigh to reindeer team
  const reinsPts = [
    new THREE.Vector3(-1.05, 0.25, 0),
    new THREE.Vector3(0.05, 0.18, 0),
    new THREE.Vector3(1.15, 0.2, 0.08),
    new THREE.Vector3(2.3, 0.24, -0.04),
  ];
  const reinsMesh = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(reinsPts), 16, 0.016, 5, false),
    sleighGoldMat,
  );
  sleighGroup.add(reinsMesh);
  sleighGroup.scale.setScalar(1.06);

  // Sweeping northern-sky arc visible BOTH behind the snow globe outdoors AND through the chalet panoramic window!
  const sleighArc = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-21.5, 7.6, -18.5),
    new THREE.Vector3(-10.5, 9.0, -22.8),
    new THREE.Vector3(0.2, 9.3, -23.6),
    new THREE.Vector3(10.5, 8.2, -21.8),
    new THREE.Vector3(18.8, 4.9, -17.4),
    new THREE.Vector3(25.2, 3.6, -8.5),
  ]);
  const sleighTmpPos = new THREE.Vector3();
  const sleighTmpAhead = new THREE.Vector3();
  const sleighForward = new THREE.Vector3();
  let sleighActive = false;
  let sleighProgress = 0;
  let nextAutoSleighTimer = 16.0;
  let sleighDustAccum = 0;

  // Golden Stardust Ribbon emitted behind the gliding sleigh
  const sleighDustMax = 140;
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
        float star = exp(-d * d * 24.0) + smoothstep(0.45, 0.0, d) * 0.42;
        vec3 col = mix(vec3(0.95, 0.72, 0.34), vec3(1.0, 0.96, 0.82), smoothstep(0.2, 0.85, vLife));
        gl_FragColor = vec4(col * star * 1.4, star * vLife);
      }
    `,
  });
  const sleighDustPoints = new THREE.Points(sleighDustGeo, sleighDustMat);
  sleighDustPoints.frustumCulled = false;
  group.add(sleighDustPoints);

  const emitSleighDust = (origin: THREE.Vector3, count: number) => {
    for (let i = 0; i < count; i += 1) {
      const idx = sdCursor++ % sleighDustMax;
      sdPos[idx * 3] = origin.x + (Math.random() - 0.5) * 0.75;
      sdPos[idx * 3 + 1] = origin.y + (Math.random() - 0.5) * 0.45;
      sdPos[idx * 3 + 2] = origin.z + (Math.random() - 0.5) * 0.75;
      sdVel[idx * 3] = (Math.random() - 0.5) * 0.45;
      sdVel[idx * 3 + 1] = -0.38 - Math.random() * 0.42;
      sdVel[idx * 3 + 2] = (Math.random() - 0.5) * 0.45;
      const ml = 1.6 + Math.random() * 1.2;
      sdMaxLife[idx] = ml;
      sdLife[idx] = 1.0;
      sdSize[idx] = 2.6 + Math.random() * 3.8;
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

  // 7. Grand 3D Aurora Fireworks Show (1,400 additive willow-peony sparks, 1 draw call, 0 PointLights!)
  const FW_MAX = 1400;
  const fwPos = new Float32Array(FW_MAX * 3);
  const fwVel = new Float32Array(FW_MAX * 3);
  const fwColor = new Float32Array(FW_MAX * 3);
  const fwAge = new Float32Array(FW_MAX);
  const fwMaxAge = new Float32Array(FW_MAX);
  const fwSize = new Float32Array(FW_MAX);
  const fwSeed = new Float32Array(FW_MAX);
  let fwCursor = 0;

  interface ScheduledShell {
    delay: number;
    origin: THREE.Vector3;
    primary: THREE.Color;
    secondary: THREE.Color;
    count: number;
    speed: number;
  }
  const fwQueue: ScheduledShell[] = [];

  const fwGeo = new THREE.BufferGeometry();
  fwGeo.setAttribute('position', new THREE.BufferAttribute(fwPos, 3));
  fwGeo.setAttribute('aColor', new THREE.BufferAttribute(fwColor, 3));
  fwGeo.setAttribute('aLife', new THREE.BufferAttribute(fwAge, 1));
  fwGeo.setAttribute('aSize', new THREE.BufferAttribute(fwSize, 1));
  fwGeo.setAttribute('aSeed', new THREE.BufferAttribute(fwSeed, 1));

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
      uniform float uTime;
      uniform float uPixelRatio;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vColor = aColor;
        float twinkle = 0.68 + 0.32 * sin(uTime * 19.0 + aSeed * 31.0);
        vAlpha = aLife * twinkle;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * uPixelRatio * (26.0 / max(2.0, -mv.z)) * (0.45 + 0.75 * aLife);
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
        float flare = max(0.0, 1.0 - abs(p.x) * 14.0) * max(0.0, 1.0 - abs(p.y) * 3.0) * 0.45
                    + max(0.0, 1.0 - abs(p.y) * 14.0) * max(0.0, 1.0 - abs(p.x) * 3.0) * 0.45;
        float halo = smoothstep(0.5, 0.0, d) * 0.42;
        vec3 hdr = mix(vColor, vec3(1.0, 0.98, 0.92), core * 0.55) * (core * 1.9 + flare + halo);
        gl_FragColor = vec4(hdr, (core + halo) * vAlpha);
      }
    `,
  });
  const fireworksPoints = new THREE.Points(fwGeo, fwMat);
  fireworksPoints.frustumCulled = false;
  group.add(fireworksPoints);

  const detonateFireworkShell = (shell: ScheduledShell) => {
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < shell.count; i += 1) {
      const idx = fwCursor++ % FW_MAX;
      // Inner glittering heart + outer willow peony shell
      const isInner = i < shell.count * 0.25;
      const frac = isInner
        ? (i + 0.5) / (shell.count * 0.25)
        : (i - shell.count * 0.25 + 0.5) / (shell.count * 0.75);
      const yDir = 1 - 2 * frac;
      const rPlane = Math.sqrt(Math.max(0, 1 - yDir * yDir));
      const theta = goldenAngle * i + Math.random() * 0.18;
      const spd = shell.speed * (isInner ? 0.54 : 0.88 + Math.random() * 0.26);

      fwPos[idx * 3] = shell.origin.x;
      fwPos[idx * 3 + 1] = shell.origin.y;
      fwPos[idx * 3 + 2] = shell.origin.z;

      fwVel[idx * 3] = Math.cos(theta) * rPlane * spd;
      fwVel[idx * 3 + 1] = yDir * spd + 0.65;
      fwVel[idx * 3 + 2] = Math.sin(theta) * rPlane * spd;

      const c = isInner ? shell.secondary : shell.primary;
      fwColor[idx * 3] = c.r;
      fwColor[idx * 3 + 1] = c.g;
      fwColor[idx * 3 + 2] = c.b;

      fwMaxAge[idx] = 2.15 + Math.random() * 0.95;
      fwAge[idx] = 1.0;
      fwSize[idx] = isInner ? 3.4 + Math.random() * 2.2 : 4.2 + Math.random() * 3.4;
      fwSeed[idx] = Math.random();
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
        sleighGroup.visible = true;
      } else {
        // Extra celebratory stardust burst if already gliding across the sky!
        emitSleighDust(sleighGroup.position, 22);
      }
      targetAuroraBoost = Math.max(targetAuroraBoost, 1.75);
      nextAutoSleighTimer = 34.0;
    },
    launchFireworksShow(grand = true) {
      targetAuroraBoost = 2.2;
      const gold = new THREE.Color('#ffd87a');
      const crimson = new THREE.Color('#ff5a78');
      const emerald = new THREE.Color('#5ef2cf');
      const rose = new THREE.Color('#ffa2bc');
      const ice = new THREE.Color('#8ec8ff');
      const pearl = new THREE.Color('#fff5dc');

      // Shells cover BOTH outdoor northern aurora crown AND right outside the indoor panoramic aurora window!
      const grandPlan: ScheduledShell[] = [
        { delay: 0.05, origin: new THREE.Vector3(-8.4, 8.2, -22.4), primary: gold, secondary: pearl, count: 145, speed: 5.4 },
        { delay: 0.72, origin: new THREE.Vector3(16.8, 4.4, -17.6), primary: crimson, secondary: gold, count: 145, speed: 5.2 },
        { delay: 1.45, origin: new THREE.Vector3(8.6, 8.6, -22.2), primary: emerald, secondary: pearl, count: 145, speed: 5.5 },
        { delay: 2.25, origin: new THREE.Vector3(0.2, 9.5, -23.2), primary: rose, secondary: gold, count: 155, speed: 5.9 },
        { delay: 3.1, origin: new THREE.Vector3(18.6, 5.2, -16.4), primary: ice, secondary: pearl, count: 140, speed: 5.3 },
        { delay: 4.0, origin: new THREE.Vector3(-5.8, 7.1, -21.8), primary: crimson, secondary: pearl, count: 145, speed: 5.3 },
        { delay: 4.95, origin: new THREE.Vector3(14.6, 3.8, -19.0), primary: gold, secondary: emerald, count: 145, speed: 5.4 },
        { delay: 5.9, origin: new THREE.Vector3(5.6, 7.6, -21.8), primary: gold, secondary: rose, count: 145, speed: 5.5 },
        { delay: 6.95, origin: new THREE.Vector3(-10.2, 9.0, -22.8), primary: ice, secondary: gold, count: 140, speed: 5.7 },
        { delay: 7.9, origin: new THREE.Vector3(0.5, 9.2, -22.6), primary: gold, secondary: crimson, count: 165, speed: 6.4 },
      ];
      const miniPlan: ScheduledShell[] = [
        { delay: 0.05, origin: new THREE.Vector3(-7.6, 8.4, -22.4), primary: gold, secondary: pearl, count: 135, speed: 5.3 },
        { delay: 0.75, origin: new THREE.Vector3(16.8, 4.5, -17.6), primary: emerald, secondary: gold, count: 135, speed: 5.2 },
        { delay: 1.55, origin: new THREE.Vector3(7.4, 8.6, -22.2), primary: rose, secondary: pearl, count: 145, speed: 5.6 },
      ];
      const plan = grand ? grandPlan : miniPlan;
      for (const item of plan) {
        fwQueue.push({
          ...item,
          origin: item.origin.clone(),
        });
      }
      // Also summon Santa's sleigh to glide through the grand finale!
      if (grand && !sleighActive) {
        sleighActive = true;
        sleighProgress = 0;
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

      // Update Santa & Reindeer Sleigh flight + stardust ribbon
      if (!sleighActive) {
        nextAutoSleighTimer -= dt;
        if (nextAutoSleighTimer <= 0) {
          sleighActive = true;
          sleighProgress = 0;
          sleighGroup.visible = true;
          nextAutoSleighTimer = 36.0 + Math.random() * 14.0;
        }
      } else {
        sleighProgress += dt / 15.5;
        if (sleighProgress >= 1) {
          sleighActive = false;
          sleighGroup.visible = false;
        } else {
          sleighArc.getPointAt(sleighProgress, sleighTmpPos);
          sleighArc.getPointAt(Math.min(1, sleighProgress + 0.015), sleighTmpAhead);
          sleighTmpPos.y += Math.sin(elapsed * 2.4) * 0.24;
          sleighGroup.position.copy(sleighTmpPos);

          sleighForward.subVectors(sleighTmpAhead, sleighTmpPos).normalize();
          const yaw = Math.atan2(-sleighForward.z, sleighForward.x);
          const pitch = Math.asin(THREE.MathUtils.clamp(sleighForward.y, -0.5, 0.5));
          sleighGroup.rotation.set(0, yaw, pitch);

          reindeerList.forEach((deer, idx) => {
            const gallop = Math.sin(elapsed * 8.5 + idx * 1.15);
            deer.position.y = 0.08 + gallop * 0.11;
            deer.rotation.z = gallop * 0.14;
          });

          sleighDustAccum += dt * 32;
          const toEmit = Math.floor(sleighDustAccum);
          if (toEmit > 0) {
            sleighDustAccum -= toEmit;
            const tailOrigin = sleighTmpPos.clone().addScaledVector(sleighForward, -1.7);
            emitSleighDust(tailOrigin, Math.min(toEmit, 4));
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
          const frac = k / (SHOOT_TAIL_PTS - 1); // 0 = bright head, 1 = soft tail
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

      // Process queued firework shells
      for (let q = fwQueue.length - 1; q >= 0; q -= 1) {
        fwQueue[q].delay -= dt;
        if (fwQueue[q].delay <= 0) {
          detonateFireworkShell(fwQueue[q]);
          fwQueue.splice(q, 1);
        }
      }

      // Advance active firework sparks with air drag & willow gravity
      let fwDirty = false;
      const drag = Math.exp(-dt * 1.38);
      for (let i = 0; i < FW_MAX; i += 1) {
        if (fwAge[i] <= 0) continue;
        fwDirty = true;
        fwAge[i] = Math.max(0, fwAge[i] - dt / Math.max(0.8, fwMaxAge[i]));
        fwVel[i * 3] *= drag;
        fwVel[i * 3 + 1] = fwVel[i * 3 + 1] * drag - 1.48 * dt;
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
      sleighDustGeo.dispose();
      sleighDustMat.dispose();
      shootGeo.dispose();
      shootMat.dispose();
      fwGeo.dispose();
      fwMat.dispose();
      sleighDarkMat.dispose();
      sleighGoldMat.dispose();
      sleighCrimsonMat.dispose();
      sleighGlowMat.dispose();
      rudolphNoseMat.dispose();
      envTarget.dispose();
    },
  };
}
