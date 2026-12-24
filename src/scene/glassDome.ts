import * as THREE from 'three';

export const GLOBE_CENTER = new THREE.Vector3(0, 1.35, 0);
export const GLOBE_INNER_RADIUS = 2.64;
export const GLOBE_OUTER_RADIUS = 2.69;

export interface GlassDome {
  group: THREE.Group;
  setOpacityFactor: (factor: number) => void;
  update: (elapsed: number) => void;
  dispose: () => void;
}

export function createGlassDome(): GlassDome {
  const group = new THREE.Group();
  group.name = 'CrystalGlassDome';

  // Sphere clipped cleanly just inside the brass collar at y = -0.05
  // thetaStart = 0 (north pole), thetaLength covers down to y = -0.05
  // cos(theta) = (y - cy) / R = (-0.05 - 1.35) / 2.69 = -0.5204 -> theta ≈ 2.118 rad
  const domeThetaLength = Math.acos((-0.05 - GLOBE_CENTER.y) / GLOBE_OUTER_RADIUS);

  // Layer 1: Ultra-Clear Physical Clearcoat Specular Reflection Shell (preserves razor-sharp internal details!)
  const outerGeo = new THREE.SphereGeometry(GLOBE_OUTER_RADIUS, 64, 48, 0, Math.PI * 2, 0, domeThetaLength);
  const outerMat = new THREE.MeshPhysicalMaterial({
    color: '#d4e8ff',
    transparent: true,
    opacity: 0.055,
    roughness: 0.03,
    metalness: 0.02,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    reflectivity: 0.9,
    ior: 1.52,
    envMapIntensity: 0.85,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  const outerGlass = new THREE.Mesh(outerGeo, outerMat);
  outerGlass.position.copy(GLOBE_CENTER);
  outerGlass.renderOrder = 20;
  group.add(outerGlass);

  // Layer 2: Custom GLSL Fresnel Crystal Rim, Curved Specular Window Arc & Subtle Frost Collar
  const fresnelUniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 1.0 },
    uRimIce: { value: new THREE.Color('#a8d8ff') },
    uRimGold: { value: new THREE.Color('#f0cf92') },
  };
  const rimGeo = new THREE.SphereGeometry(GLOBE_OUTER_RADIUS + 0.008, 64, 48, 0, Math.PI * 2, 0, domeThetaLength);
  const rimMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
    uniforms: fresnelUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vNormalWorld;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;

      void main() {
        vLocalPos = position;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uRimIce;
      uniform vec3 uRimGold;
      varying vec3 vNormalWorld;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;

      void main() {
        vec3 N = normalize(vNormalWorld);
        vec3 V = normalize(vViewDir);
        float ndotv = max(dot(N, V), 0.0);

        // Crisp refractive crystal glass edge (crystal clear center, jewel rim!)
        float fresnel = pow(1.0 - ndotv, 4.2);
        float thinRim = pow(1.0 - ndotv, 8.5);

        // Upper-left studio window specular arc (gives unmistakable blown-glass curvature)
        vec3 keyLightDir = normalize(vec3(-0.55, 0.72, 0.42));
        vec3 H1 = normalize(keyLightDir + V);
        float spec1 = pow(max(dot(N, H1), 0.0), 140.0) * 0.62;

        // Warm opposing candlelight catch-light on the right curve
        vec3 warmDir = normalize(vec3(0.68, 0.25, 0.55));
        vec3 H2 = normalize(warmDir + V);
        float spec2 = pow(max(dot(N, H2), 0.0), 72.0) * 0.24;

        // Delicate frost rim right where glass seats into the brass collar
        float baseFrost = smoothstep(-0.98, -1.35, vLocalPos.y) * 0.12;

        float shimmer = 0.95 + 0.05 * sin(uTime * 1.4 + vLocalPos.x * 2.2);
        vec3 rimColor = mix(uRimIce, uRimGold, smoothstep(-0.3, 0.85, N.x * 0.5 + 0.5) * 0.38);
        vec3 finalCol =
          rimColor * (fresnel * 0.32 + thinRim * 0.45) * shimmer +
          vec3(0.95, 0.98, 1.0) * spec1 +
          uRimGold * spec2 +
          vec3(0.75, 0.86, 0.96) * baseFrost;

        float alpha = clamp(fresnel * 0.36 + thinRim * 0.48 + spec1 + spec2 + baseFrost, 0.0, 0.78) * uOpacity;
        gl_FragColor = vec4(finalCol * uOpacity, alpha);
      }
    `,
  });
  const rimGlass = new THREE.Mesh(rimGeo, rimMat);
  rimGlass.position.copy(GLOBE_CENTER);
  rimGlass.renderOrder = 21;
  group.add(rimGlass);

  return {
    group,
    setOpacityFactor(factor: number) {
      const f = THREE.MathUtils.clamp(factor, 0, 1);
      outerMat.opacity = 0.055 * f;
      fresnelUniforms.uOpacity.value = f;
      group.visible = f > 0.01;
    },
    update(elapsed: number) {
      fresnelUniforms.uTime.value = elapsed;
    },
    dispose() {
      outerGeo.dispose();
      outerMat.dispose();
      rimGeo.dispose();
      rimMat.dispose();
    },
  };
}
