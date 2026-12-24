import * as THREE from 'three';
import { GLOBE_CENTER, GLOBE_INNER_RADIUS } from './glassDome';

export interface SnowSystem {
  points: THREE.Points;
  shake: (strength?: number) => void;
  stir: (angularVelocity: number) => void;
  update: (elapsed: number, dt: number) => void;
  dispose: () => void;
}

export function createSnowSystem(count = 1650): SnowSystem {
  const maxR = GLOBE_INNER_RADIUS - 0.1;
  const floorY = 0.08;

  const positions = new Float32Array(count * 3);
  const velocities = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);

  const respawnFlake = (i: number, randomHeight: boolean) => {
    const idx = i * 3;
    const u = Math.random();
    const angle = Math.random() * Math.PI * 2;
    const y = randomHeight
      ? floorY + Math.random() * (GLOBE_CENTER.y + maxR - floorY - 0.12)
      : GLOBE_CENTER.y + maxR * (0.45 + Math.random() * 0.48);

    const dy = y - GLOBE_CENTER.y;
    const sliceR = Math.sqrt(Math.max(0.04, maxR * maxR - dy * dy)) * 0.92;
    const r = Math.sqrt(u) * sliceR;

    positions[idx] = Math.cos(angle) * r;
    positions[idx + 1] = y;
    positions[idx + 2] = Math.sin(angle) * r;

    velocities[idx] = (Math.random() - 0.5) * 0.08;
    velocities[idx + 1] = -(0.16 + Math.random() * 0.22);
    velocities[idx + 2] = (Math.random() - 0.5) * 0.08;
  };

  for (let i = 0; i < count; i += 1) {
    respawnFlake(i, true);
    sizes[i] = 2.2 + Math.pow(Math.random(), 2.0) * 5.8;
    phases[i] = Math.random() * Math.PI * 2;
  }

  const geometry = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(positions, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', posAttr);
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

  const uniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    uSparkleBoost: { value: 0 },
  };

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms,
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aPhase;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uSparkleBoost;
      varying float vSparkle;
      varying float vPhase;
      varying float vNearFade;

      void main() {
        vPhase = aPhase;
        vSparkle = 0.65 + 0.35 * sin(uTime * (2.2 + fract(aPhase) * 2.0) + aPhase * 3.0) + uSparkleBoost * 0.35;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float depth = max(0.15, -mv.z);
        vNearFade = smoothstep(0.14, 0.48, -mv.z);
        gl_PointSize = min(aSize * uPixelRatio * (11.5 / depth), 18.0 * uPixelRatio);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vSparkle;
      varying float vPhase;
      varying float vNearFade;

      void main() {
        if (vNearFade <= 0.01) discard;
        vec2 p = gl_PointCoord - 0.5;
        float r = length(p);
        if (r > 0.5) discard;

        // Soft 6-fold crystal shimmer blended with creamy snow bokeh
        float angle = atan(p.y, p.x) + vPhase;
        float crystal = 0.8 + 0.2 * cos(angle * 6.0);
        float disc = smoothstep(0.5, 0.08, r);
        float core = exp(-r * r * 18.0);
        float alpha = (disc * 0.55 * crystal + core * 0.55) * clamp(vSparkle, 0.4, 1.4) * vNearFade;

        vec3 tint = mix(vec3(0.86, 0.93, 1.0), vec3(1.0, 0.97, 0.90), fract(vPhase * 2.7));
        gl_FragColor = vec4(tint * alpha, alpha * 0.88);
      }
    `,
  });

  const points = new THREE.Points(geometry, material);
  points.name = 'SnowGlobeFlakes';
  points.renderOrder = 15;
  points.frustumCulled = false;

  let swirlEnergy = 0.25;
  let swirlDir = 1;

  return {
    points,
    shake(strength = 1.0) {
      swirlEnergy = Math.min(3.8, swirlEnergy + 2.4 * strength);
      swirlDir = Math.random() > 0.5 ? 1 : -1;
      for (let i = 0; i < count; i += 1) {
        const idx = i * 3;
        const x = positions[idx];
        const z = positions[idx + 2];
        const dist = Math.max(0.15, Math.hypot(x, z));
        // Kick snow upward and into a lively vortex
        velocities[idx] += (-z / dist) * (1.2 + Math.random() * 1.4) * strength * swirlDir + (Math.random() - 0.5) * 0.9;
        velocities[idx + 1] += (0.9 + Math.random() * 1.9) * strength;
        velocities[idx + 2] += (x / dist) * (1.2 + Math.random() * 1.4) * strength * swirlDir + (Math.random() - 0.5) * 0.9;
      }
    },
    stir(angularVelocity: number) {
      const mag = Math.min(1.6, Math.abs(angularVelocity));
      if (mag < 0.08) return;
      swirlEnergy = Math.min(2.6, swirlEnergy + mag * 0.55);
      swirlDir = angularVelocity >= 0 ? 1 : -1;
    },
    update(elapsed: number, dt: number) {
      const clampedDt = Math.min(dt, 0.045);
      uniforms.uTime.value = elapsed;
      uniforms.uSparkleBoost.value = Math.min(1.0, swirlEnergy * 0.35);

      // Exponentially settle the snowstorm back to a peaceful snowfall over ~12 seconds
      swirlEnergy = Math.max(0.12, swirlEnergy * Math.exp(-clampedDt * 0.34));
      const damping = Math.exp(-clampedDt * 1.35);

      for (let i = 0; i < count; i += 1) {
        const idx = i * 3;
        let x = positions[idx];
        let y = positions[idx + 1];
        let z = positions[idx + 2];

        let vx = velocities[idx];
        let vy = velocities[idx + 1];
        let vz = velocities[idx + 2];

        const ph = phases[i];
        const horizDist = Math.max(0.08, Math.hypot(x, z));

        // Gentle vortex tangential force + organic wind flutter
        const swirlForce = swirlEnergy * 0.85 * swirlDir;
        vx += ((-z / horizDist) * swirlForce + Math.sin(elapsed * 0.9 + ph + y * 1.7) * 0.24) * clampedDt;
        vz += ((x / horizDist) * swirlForce + Math.cos(elapsed * 0.85 + ph * 1.3 + y * 1.5) * 0.24) * clampedDt;

        // Gravity pulls flakes smoothly down while strong swirl lifts them
        const gravity = -0.32 + Math.min(0.28, swirlEnergy * 0.11);
        vy += gravity * clampedDt;

        vx *= damping;
        vy = vy * damping - (0.09 + (i % 7) * 0.015) * (1 - damping);
        vz *= damping;

        x += vx * clampedDt;
        y += vy * clampedDt;
        z += vz * clampedDt;

        // Keep flakes strictly inside the spherical glass dome
        const dx = x - GLOBE_CENTER.x;
        const dy = y - GLOBE_CENTER.y;
        const dz = z - GLOBE_CENTER.z;
        const dist = Math.hypot(dx, dy, dz);
        if (dist > maxR) {
          const inv = maxR / dist;
          x = GLOBE_CENTER.x + dx * inv;
          y = GLOBE_CENTER.y + dy * inv;
          z = GLOBE_CENTER.z + dz * inv;
          // Slide softly along inner glass wall
          const nx = dx / dist;
          const ny = dy / dist;
          const nz = dz / dist;
          const dot = vx * nx + vy * ny + vz * nz;
          if (dot > 0) {
            vx -= nx * dot * 1.35;
            vy -= ny * dot * 1.35;
            vz -= nz * dot * 1.35;
          }
        }

        // Deflect snowflakes gently around the cabin interior volume so snow never falls through the cabin roof!
        const cdx = x - 0.90;
        const cdz = z + 0.32;
        if (y < 1.06 && cdx * cdx + cdz * cdz < 0.44) {
          const cDist = Math.max(0.05, Math.hypot(cdx, cdz));
          const pushR = 0.67;
          x = 0.90 + (cdx / cDist) * pushR;
          z = -0.32 + (cdz / cDist) * pushR;
        }

        // Settled on snow meadow? Gently respawn near the dome apex to keep continuous snowfall
        if (y < floorY) {
          if (swirlEnergy > 0.65) {
            y = floorY + 0.04;
            vy = Math.abs(vy) * 0.6 + swirlEnergy * 0.45;
          } else {
            respawnFlake(i, false);
            continue;
          }
        }

        positions[idx] = x;
        positions[idx + 1] = y;
        positions[idx + 2] = z;
        velocities[idx] = vx;
        velocities[idx + 1] = vy;
        velocities[idx + 2] = vz;
      }

      posAttr.needsUpdate = true;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
