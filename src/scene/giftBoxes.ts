import * as THREE from 'three';
import type { SceneRealm } from '../state/cardState';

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

    const wrapMat = new THREE.MeshStandardMaterial({
      color: spec.wrapColor,
      roughness: 0.54,
      metalness: 0.08,
    });
    const ribbonMat = new THREE.MeshStandardMaterial({
      color: spec.ribbonColor,
      roughness: 0.24,
      metalness: 0.78,
    });
    const glowMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#ffda88').multiplyScalar(1.8),
      transparent: true,
      opacity: 0,
    });
    disposables.push(wrapMat, ribbonMat, glowMat);

    // Box Base
    const bodyH = h * 0.78;
    const bodyGeo = new THREE.BoxGeometry(w, bodyH, d);
    const body = new THREE.Mesh(bodyGeo, wrapMat);
    body.position.y = bodyH * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    root.add(body);

    // Side ribbons around box body
    const ribW = Math.min(w, d) * 0.17;
    const rib1Geo = new THREE.BoxGeometry(ribW, bodyH + 0.004, d + 0.01);
    const rib2Geo = new THREE.BoxGeometry(w + 0.01, bodyH + 0.006, ribW);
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

    // Hinged Lid Pivot (pivots at back edge so opening looks tactile and charming!)
    const lidH = h * 0.26;
    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, bodyH, -d * 0.52);

    const lidGeo = new THREE.BoxGeometry(w * 1.06, lidH, d * 1.06);
    const lid = new THREE.Mesh(lidGeo, wrapMat);
    lid.position.set(0, lidH * 0.5, d * 0.52);
    lid.castShadow = true;
    lidPivot.add(lid);

    const lidRib1Geo = new THREE.BoxGeometry(ribW * 1.08, lidH + 0.008, d * 1.08);
    const lidRib2Geo = new THREE.BoxGeometry(w * 1.08, lidH + 0.008, ribW * 1.08);
    const lidRib1 = new THREE.Mesh(lidRib1Geo, ribbonMat);
    const lidRib2 = new THREE.Mesh(lidRib2Geo, ribbonMat);
    lidRib1.position.copy(lid.position);
    lidRib2.position.copy(lid.position);
    lidPivot.add(lidRib1, lidRib2);

    // Sculpted 4-loop ribbon bow atop the lid
    const bowLoopGeo = new THREE.TorusGeometry(ribW * 0.82, ribW * 0.22, 8, 16);
    for (let b = 0; b < 4; b += 1) {
      const loop = new THREE.Mesh(bowLoopGeo, ribbonMat);
      const a = (b * Math.PI) / 2 + Math.PI / 4;
      loop.position.set(
        Math.cos(a) * ribW * 0.65,
        lidH + ribW * 0.42,
        d * 0.52 + Math.sin(a) * ribW * 0.65,
      );
      loop.rotation.y = -a;
      loop.rotation.x = 0.55;
      lidPivot.add(loop);
    }
    root.add(lidPivot);

    // Dedicated clickable hit mesh
    const hitGeo = new THREE.BoxGeometry(w * 1.25, h * 1.25, d * 1.25);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const hitMesh = new THREE.Mesh(hitGeo, hitMat);
    hitMesh.position.y = h * 0.58;
    hitMesh.layers.enable(1);
    hitMesh.userData = { pickType: 'gift', realm, giftIndex: idx };
    root.add(hitMesh);

    disposables.push(bodyGeo, rib1Geo, rib2Geo, innerGeo, lidGeo, lidRib1Geo, lidRib2Geo, bowLoopGeo, hitGeo, hitMat);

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
