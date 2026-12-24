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
    update(elapsed: number, dt: number) {
      skyUniforms.uTime.value = elapsed;
      starUniforms.uTime.value = elapsed;
      dustUniforms.uTime.value = elapsed;

      const palette = MOOD_PALETTES[targetMood];
      const lerpFactor = Math.min(1, dt * 2.2);
      skyUniforms.uTopColor.value.lerp(palette.skyTop, lerpFactor);
      skyUniforms.uHorizonColor.value.lerp(palette.skyHorizon, lerpFactor);
      skyUniforms.uAuroraA.value.lerp(palette.auroraA, lerpFactor);
      skyUniforms.uAuroraB.value.lerp(palette.auroraB, lerpFactor);
      skyUniforms.uAuroraC.value.lerp(palette.auroraC, lerpFactor);
      skyUniforms.uAuroraBoost.value +=
        (targetAuroraBoost - skyUniforms.uAuroraBoost.value) * Math.min(1, dt * 3.0);
      // Gradually relax aurora boost back toward 1.0
      targetAuroraBoost += (1.0 - targetAuroraBoost) * Math.min(1, dt * 0.45);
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
      envTarget.dispose();
    },
  };
}
