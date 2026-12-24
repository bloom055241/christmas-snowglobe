import * as THREE from 'three';
import type { OrnamentColorId, SavedOrnament, SceneRealm } from '../state/cardState';

interface OrnamentStyle {
  color: string;
  emissive: string;
}

export const ORNAMENT_STYLES: Record<OrnamentColorId, OrnamentStyle> = {
  crimson: { color: '#a81f36', emissive: '#590d1b' },
  gold: { color: '#dfb462', emissive: '#6e4e18' },
  pearl: { color: '#efe9dc', emissive: '#625c4f' },
  sapphire: { color: '#28578f', emissive: '#102d54' },
  rose: { color: '#c77a6e', emissive: '#63312a' },
};

interface ActiveOrnament {
  root: THREE.Group;
  ball: THREE.Mesh;
  material: THREE.MeshPhysicalMaterial;
  colorId: OrnamentColorId;
  userPlaced: boolean;
  localPos: THREE.Vector3;
  age: number;
  swayPhase: number;
  swayEnergy: number;
  pulse: number;
  chimeIndex: number;
}

interface SparkParticle {
  alive: boolean;
  age: number;
  life: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
}

export interface OrnamentManager {
  group: THREE.Group;
  addOrnament: (
    localPosition: THREE.Vector3,
    colorId: OrnamentColorId,
    userPlaced: boolean,
    withBurst?: boolean,
  ) => void;
  clearUserOrnaments: () => void;
  getUserOrnaments: () => SavedOrnament[];
  getUserCount: () => number;
  getPickables: () => THREE.Object3D[];
  pulseOrnament: (mesh: THREE.Object3D) => number;
  emitBurst: (localPosition: THREE.Vector3, count?: number) => void;
  jiggleAll: (energy: number) => void;
  update: (elapsed: number, dt: number) => void;
  dispose: () => void;
}

export function createOrnamentManager(
  realm: SceneRealm,
  radiusScale = 1.0,
  worldScale = 1.0,
): OrnamentManager {
  const group = new THREE.Group();
  group.name = `Ornaments_${realm}`;

  const ballRadius = 0.088 * radiusScale;
  const ballGeo = new THREE.SphereGeometry(ballRadius, 20, 16);
  const capGeo = new THREE.CylinderGeometry(ballRadius * 0.32, ballRadius * 0.38, ballRadius * 0.36, 12);
  const hookGeo = new THREE.TorusGeometry(ballRadius * 0.24, ballRadius * 0.06, 8, 14);
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#d9b574',
    roughness: 0.26,
    metalness: 0.88,
  });

  const activeOrnaments: ActiveOrnament[] = [];
  let nextChimeIndex = 0;

  // Pooled golden stardust burst emitter
  const MAX_SPARKS = 220;
  const sparkPool: SparkParticle[] = Array.from({ length: MAX_SPARKS }, () => ({
    alive: false,
    age: 0,
    life: 1,
    x: 0,
    y: -99,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
  }));
  const sparkPositions = new Float32Array(MAX_SPARKS * 3);
  const sparkAlphas = new Float32Array(MAX_SPARKS);
  const sparkSizes = new Float32Array(MAX_SPARKS);

  const sparkGeo = new THREE.BufferGeometry();
  const sparkPosAttr = new THREE.BufferAttribute(sparkPositions, 3);
  sparkPosAttr.setUsage(THREE.DynamicDrawUsage);
  const sparkAlphaAttr = new THREE.BufferAttribute(sparkAlphas, 1);
  sparkAlphaAttr.setUsage(THREE.DynamicDrawUsage);
  const sparkSizeAttr = new THREE.BufferAttribute(sparkSizes, 1);
  sparkSizeAttr.setUsage(THREE.DynamicDrawUsage);

  sparkGeo.setAttribute('position', sparkPosAttr);
  sparkGeo.setAttribute('aAlpha', sparkAlphaAttr);
  sparkGeo.setAttribute('aSize', sparkSizeAttr);

  const sparkMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uWorldScale: { value: worldScale },
    },
    vertexShader: /* glsl */ `
      attribute float aAlpha;
      attribute float aSize;
      uniform float uPixelRatio;
      uniform float uWorldScale;
      varying float vAlpha;
      void main() {
        vAlpha = aAlpha;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = min(aSize * uPixelRatio * (12.0 * uWorldScale / max(0.05, -mv.z)), 22.0 * uPixelRatio);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      void main() {
        if (vAlpha <= 0.01) discard;
        vec2 p = gl_PointCoord - 0.5;
        float r = length(p);
        if (r > 0.5) discard;
        float glow = exp(-r * r * 18.0);
        float star = max(exp(-abs(p.x) * 18.0) * exp(-abs(p.y) * 5.0), exp(-abs(p.y) * 18.0) * exp(-abs(p.x) * 5.0)) * 0.55;
        vec3 col = vec3(1.5, 1.22, 0.72) * (glow + star);
        gl_FragColor = vec4(col, (glow + star) * vAlpha);
      }
    `,
  });

  const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
  sparkPoints.frustumCulled = false;
  sparkPoints.renderOrder = 16;
  group.add(sparkPoints);

  const emitBurst = (localPosition: THREE.Vector3, count = 24) => {
    let spawned = 0;
    for (let i = 0; i < MAX_SPARKS && spawned < count; i += 1) {
      const p = sparkPool[i];
      if (p.alive) continue;
      p.alive = true;
      p.age = 0;
      p.life = 0.65 + Math.random() * 0.75;
      p.x = localPosition.x;
      p.y = localPosition.y;
      p.z = localPosition.z;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const speed = (0.35 + Math.random() * 0.95) * radiusScale;
      p.vx = Math.sin(phi) * Math.cos(theta) * speed;
      p.vy = Math.abs(Math.cos(phi)) * speed * 1.15 + 0.25 * radiusScale;
      p.vz = Math.sin(phi) * Math.sin(theta) * speed;
      sparkSizes[i] = 3.6 + Math.random() * 4.5;
      spawned += 1;
    }
  };

  return {
    group,
    addOrnament(localPosition, colorId, userPlaced, withBurst = false) {
      // Prevent excessive clutter if user places tons of wishes
      const userItems = activeOrnaments.filter((o) => o.userPlaced);
      if (userPlaced && userItems.length >= 24) {
        const oldest = userItems[0];
        const idx = activeOrnaments.indexOf(oldest);
        if (idx >= 0) {
          group.remove(oldest.root);
          oldest.material.dispose();
          activeOrnaments.splice(idx, 1);
        }
      }

      const style = ORNAMENT_STYLES[colorId];
      const mat = new THREE.MeshPhysicalMaterial({
        color: style.color,
        emissive: style.emissive,
        emissiveIntensity: 0.35,
        roughness: 0.14,
        metalness: 0.36,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
      });

      const root = new THREE.Group();
      root.position.copy(localPosition);

      const ball = new THREE.Mesh(ballGeo, mat);
      ball.position.y = -ballRadius * 1.1;
      ball.castShadow = true;
      ball.layers.enable(1);
      const chimeIndex = nextChimeIndex++;
      ball.userData = { pickType: 'ornament', realm, chimeIndex };

      const cap = new THREE.Mesh(capGeo, brassMat);
      cap.position.y = -ballRadius * 0.12;
      const hook = new THREE.Mesh(hookGeo, brassMat);
      hook.position.y = ballRadius * 0.08;

      root.add(ball, cap, hook);
      group.add(root);

      activeOrnaments.push({
        root,
        ball,
        material: mat,
        colorId,
        userPlaced,
        localPos: localPosition.clone(),
        age: withBurst ? 0 : 1.0,
        swayPhase: Math.random() * Math.PI * 2,
        swayEnergy: withBurst ? 0.5 : 0.06,
        pulse: withBurst ? 1.0 : 0.0,
        chimeIndex,
      });

      if (withBurst) {
        emitBurst(localPosition, 26);
      }
    },
    clearUserOrnaments() {
      for (let i = activeOrnaments.length - 1; i >= 0; i -= 1) {
        const item = activeOrnaments[i];
        if (item.userPlaced) {
          group.remove(item.root);
          item.material.dispose();
          activeOrnaments.splice(i, 1);
        }
      }
    },
    getUserOrnaments(): SavedOrnament[] {
      return activeOrnaments
        .filter((o) => o.userPlaced)
        .map((o) => ({
          realm,
          x: Math.round(o.localPos.x * 1000) / 1000,
          y: Math.round(o.localPos.y * 1000) / 1000,
          z: Math.round(o.localPos.z * 1000) / 1000,
          color: o.colorId,
        }));
    },
    getUserCount(): number {
      return activeOrnaments.reduce((acc, o) => acc + (o.userPlaced ? 1 : 0), 0);
    },
    getPickables(): THREE.Object3D[] {
      return activeOrnaments.map((o) => o.ball);
    },
    pulseOrnament(mesh: THREE.Object3D): number {
      const found = activeOrnaments.find((o) => o.ball === mesh);
      if (!found) return 0;
      found.pulse = 1.35;
      found.swayEnergy = Math.min(0.85, found.swayEnergy + 0.55);
      emitBurst(found.localPos, 18);
      return found.chimeIndex;
    },
    emitBurst,
    jiggleAll(energy: number) {
      for (const item of activeOrnaments) {
        item.swayEnergy = Math.min(0.9, item.swayEnergy + energy * (0.4 + Math.random() * 0.35));
      }
    },
    update(elapsed: number, dt: number) {
      const safeDt = Math.min(dt, 0.05);

      for (const item of activeOrnaments) {
        if (item.age < 1) {
          item.age = Math.min(1, item.age + safeDt * 3.1);
          // Springy elastic pop-in curve
          const t = item.age;
          const elastic = 1 + Math.sin(t * Math.PI * 2.2) * Math.exp(-t * 4.2) * 0.42;
          const s = THREE.MathUtils.smoothstep(t, 0, 0.25) * elastic;
          item.root.scale.setScalar(Math.max(0.01, s));
        } else {
          item.root.scale.setScalar(1);
        }

        // Gentle hanging pendulum sway
        item.swayEnergy = Math.max(0.04, item.swayEnergy * Math.exp(-safeDt * 1.4));
        item.root.rotation.z = Math.sin(elapsed * 2.6 + item.swayPhase) * item.swayEnergy * 0.38;
        item.root.rotation.x = Math.cos(elapsed * 2.1 + item.swayPhase) * item.swayEnergy * 0.24;

        // Luminous glow ripple on tap/place
        item.pulse *= Math.exp(-safeDt * 2.6);
        item.material.emissiveIntensity = 0.35 + item.pulse * 2.1;
      }

      // Update pooled golden stardust sparks
      let anySpark = false;
      for (let i = 0; i < MAX_SPARKS; i += 1) {
        const p = sparkPool[i];
        if (!p.alive) {
          sparkAlphas[i] = 0;
          continue;
        }
        anySpark = true;
        p.age += safeDt;
        if (p.age >= p.life) {
          p.alive = false;
          sparkAlphas[i] = 0;
          continue;
        }
        p.vy -= 0.72 * safeDt;
        p.vx *= Math.exp(-safeDt * 1.8);
        p.vz *= Math.exp(-safeDt * 1.8);
        p.x += p.vx * safeDt;
        p.y += p.vy * safeDt;
        p.z += p.vz * safeDt;

        sparkPositions[i * 3] = p.x;
        sparkPositions[i * 3 + 1] = p.y;
        sparkPositions[i * 3 + 2] = p.z;

        const norm = p.age / p.life;
        sparkAlphas[i] = Math.sin(norm * Math.PI) * (1 - norm * 0.4);
      }

      if (anySpark) {
        sparkPosAttr.needsUpdate = true;
        sparkAlphaAttr.needsUpdate = true;
        sparkSizeAttr.needsUpdate = true;
      }
    },
    dispose() {
      for (const item of activeOrnaments) {
        item.material.dispose();
      }
      ballGeo.dispose();
      capGeo.dispose();
      hookGeo.dispose();
      brassMat.dispose();
      sparkGeo.dispose();
      sparkMat.dispose();
    },
  };
}
