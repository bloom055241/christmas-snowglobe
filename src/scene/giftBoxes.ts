import * as THREE from 'three';
import type { SceneRealm } from '../state/cardState';
import {
  createBeveledBoxGeometry,
  createGiftWrapTexture,
  createSatinBowGeometry,
} from './craftGeometry';

export interface GiftBoxSpec {
  position: [number, number, number];
  size: [number, number, number];
  rotationY: number;
  wrapColor: string;
  ribbonColor: string;
}

interface ActiveGift {
  root: THREE.Group;
  lidPivot: THREE.Group;
  innerGlow: THREE.Mesh;
  hitMesh: THREE.Mesh;
  isOpen: boolean;
  openProgress: number;
  bounce: number;
  baseY: number;
  giftIndex: number;
}

export interface GiftBoxCollection {
  group: THREE.Group;
  getPickables: () => THREE.Object3D[];
  interactGift: (hitObj: THREE.Object3D) => { worldPos: THREE.Vector3; opened: boolean; giftIndex: number } | null;
  update: (dt: number) => void;
  dispose: () => void;
}

const WRAP_PATTERNS = ['tartan', 'damask', 'stripe', 'dot'] as const;

export function createGiftBoxCollection(
  realm: SceneRealm,
  specs: GiftBoxSpec[],
): GiftBoxCollection {
  const group = new THREE.Group();
  group.name = `GiftBoxes_${realm}`;

  const gifts: ActiveGift[] = [];
  const disposables: Array<{ dispose: () => void }> = [];

  specs.forEach((spec, idx) => {
    const [w, h, d] = spec.size;
    const root = new THREE.Group();
    root.position.set(spec.position[0], spec.position[1], spec.position[2]);
    root.rotation.y = spec.rotationY;

    const pattern = WRAP_PATTERNS[idx % WRAP_PATTERNS.length];
    const wrapTex = createGiftWrapTexture(spec.wrapColor, spec.ribbonColor, pattern);
    const wrapMat = new THREE.MeshStandardMaterial({
      map: wrapTex.map,
      roughnessMap: wrapTex.roughnessMap,
      roughness: 0.92,
      metalness: 0.14,
    });
    const ribbonMat = new THREE.MeshStandardMaterial({
      color: spec.ribbonColor,
      roughness: 0.24,
      metalness: 0.8,
    });
    const tagMat = new THREE.MeshStandardMaterial({
      color: '#f2e8d4',
      roughness: 0.72,
      metalness: 0.04,
    });
    const glowMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#ffda88').multiplyScalar(1.8),
      transparent: true,
      opacity: 0,
    });
    disposables.push(wrapTex.map, wrapTex.roughnessMap, wrapMat, ribbonMat, tagMat, glowMat);

    // Beveled Box Base (smooth chamfered edges catch warm candlelight!)
    const bodyH = h * 0.78;
    const bevelR = Math.min(w, h, d) * 0.045;
    const bodyGeo = createBeveledBoxGeometry(w, bodyH, d, bevelR, 2);
    const body = new THREE.Mesh(bodyGeo, wrapMat);
    body.position.y = bodyH * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    root.add(body);

    // Raised satin ribbons around box body
    const ribW = Math.min(w, d) * 0.165;
    const rib1Geo = createBeveledBoxGeometry(ribW, bodyH + 0.005, d + 0.012, 0.003, 1);
    const rib2Geo = createBeveledBoxGeometry(w + 0.012, bodyH + 0.007, ribW, 0.003, 1);
    const rib1 = new THREE.Mesh(rib1Geo, ribbonMat);
    const rib2 = new THREE.Mesh(rib2Geo, ribbonMat);
    rib1.position.y = bodyH * 0.5;
    rib2.position.y = bodyH * 0.5;
    root.add(rib1, rib2);

    // Inner warm golden shimmer seen when lid pops open
    const innerGeo = new THREE.PlaneGeometry(w * 0.86, d * 0.86);
    const innerGlow = new THREE.Mesh(innerGeo, glowMat);
    innerGlow.rotation.x = -Math.PI / 2;
    innerGlow.position.y = bodyH + 0.005;
    root.add(innerGlow);

    // Hinged Beveled Lid Pivot
    const lidH = h * 0.26;
    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, bodyH, -d * 0.52);

    const lidGeo = createBeveledBoxGeometry(w * 1.07, lidH, d * 1.07, bevelR, 2);
    const lid = new THREE.Mesh(lidGeo, wrapMat);
    lid.position.set(0, lidH * 0.5, d * 0.52);
    lid.castShadow = true;
    lidPivot.add(lid);

    const lidRib1Geo = createBeveledBoxGeometry(ribW * 1.08, lidH + 0.009, d * 1.09, 0.003, 1);
    const lidRib2Geo = createBeveledBoxGeometry(w * 1.09, lidH + 0.009, ribW * 1.08, 0.003, 1);
    const lidRib1 = new THREE.Mesh(lidRib1Geo, ribbonMat);
    const lidRib2 = new THREE.Mesh(lidRib2Geo, ribbonMat);
    lidRib1.position.copy(lid.position);
    lidRib2.position.copy(lid.position);
    lidPivot.add(lidRib1, lidRib2);

    // Sculpted lush satin bow + tiny parchment gift tag on the lid
    const bowGeo = createSatinBowGeometry(Math.min(w, d) * 2.1);
    const bow = new THREE.Mesh(bowGeo, ribbonMat);
    bow.position.set(0, lidH + 0.02, d * 0.52);
    bow.rotation.x = -Math.PI * 0.42;
    lidPivot.add(bow);

    const tagGeo = new THREE.BoxGeometry(w * 0.24, 0.005, d * 0.14);
    const tag = new THREE.Mesh(tagGeo, tagMat);
    tag.position.set(w * 0.22, lidH + 0.009, d * 0.52 + d * 0.18);
    tag.rotation.y = 0.45;
    lidPivot.add(tag);

    root.add(lidPivot);

    // Dedicated clickable hit mesh
    const hitGeo = new THREE.BoxGeometry(w * 1.25, h * 1.25, d * 1.25);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const hitMesh = new THREE.Mesh(hitGeo, hitMat);
    hitMesh.position.y = h * 0.58;
    hitMesh.layers.enable(1);
    hitMesh.userData = { pickType: 'gift', realm, giftIndex: idx };
    root.add(hitMesh);

    disposables.push(
      bodyGeo,
      rib1Geo,
      rib2Geo,
      innerGeo,
      lidGeo,
      lidRib1Geo,
      lidRib2Geo,
      bowGeo,
      tagGeo,
      hitGeo,
      hitMat,
    );

    group.add(root);
    gifts.push({
      root,
      lidPivot,
      innerGlow,
      hitMesh,
      isOpen: false,
      openProgress: 0,
      bounce: 0,
      baseY: spec.position[1],
      giftIndex: idx,
    });
  });

  return {
    group,
    getPickables() {
      return gifts.map((g) => g.hitMesh);
    },
    interactGift(hitObj: THREE.Object3D) {
      const found = gifts.find((g) => g.hitMesh === hitObj);
      if (!found) return null;
      found.isOpen = !found.isOpen;
      found.bounce = 1.0;
      const worldPos = new THREE.Vector3();
      found.root.getWorldPosition(worldPos);
      worldPos.y += 0.22;
      return { worldPos, opened: found.isOpen, giftIndex: found.giftIndex };
    },
    update(dt: number) {
      const safeDt = Math.min(dt, 0.05);
      for (const g of gifts) {
        const target = g.isOpen ? 1 : 0;
        g.openProgress += (target - g.openProgress) * Math.min(1, safeDt * 7.5);
        g.lidPivot.rotation.x = -g.openProgress * 1.38;

        const mat = g.innerGlow.material as THREE.MeshBasicMaterial;
        mat.opacity = g.openProgress * 0.92;

        if (g.bounce > 0.005) {
          g.bounce *= Math.exp(-safeDt * 6.0);
          const hop = Math.sin(g.bounce * Math.PI * 2.5) * g.bounce;
          g.root.position.y = g.baseY + Math.max(0, hop) * 0.1;
          g.root.scale.set(1 + hop * 0.06, 1 - hop * 0.05, 1 + hop * 0.06);
        } else {
          g.root.position.y = g.baseY;
          g.root.scale.setScalar(1);
        }
      }
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}
