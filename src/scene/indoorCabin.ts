import * as THREE from 'three';
import { createChristmasTree, type ChristmasTreeController } from './christmasTree';
import { createGiftBoxCollection, type GiftBoxCollection } from './giftBoxes';
import { createOrnamentManager, type OrnamentManager } from './ornaments';
import {
  createAlpineFieldstonePBR,
  createContactShadowTexture,
  createHeirloomRugPBR,
  createNordicAuroraPaintingPBR,
  createNordicTimberPBR,
  createWovenFabricPBR,
} from './pbrTextures';
import { CABIN_INTERIOR_SCALE } from './winterVillage';

export interface IndoorCabin {
  group: THREE.Group;
  visualGroup: THREE.Group;
  tree: ChristmasTreeController;
  ornaments: OrnamentManager;
  gifts: GiftBoxCollection;
  windowPortalHit: THREE.Mesh;
  letterHit: THREE.Mesh;
  fireplaceHit: THREE.Mesh;
  setVisualVisible: (visible: boolean) => void;
  setInteriorMix: (mix: number) => void;
  stokeFire: () => void;
  popStocking: (stockingIndex: number) => void;
  boostTrain: () => void;
  toggleDeskLamp: () => boolean;
  swirlCocoaSteam: () => void;
  playPianoAnim: () => number;
  saluteNutcracker: () => void;
  spinGramophone: () => void;
  chimeClock: () => void;
  petSnowFox: () => void;
  aimTelescope: () => void;
  shakeWindowSnow: (strength?: number) => void;
  getPickables: () => THREE.Object3D[];
  update: (elapsed: number, dt: number, musicPlaying: boolean) => void;
  dispose: () => void;
}

function createClockFaceTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f3e8d2';
  ctx.beginPath();
  ctx.arc(96, 96, 92, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#755326';
  ctx.lineWidth = 6;
  ctx.stroke();

  ctx.strokeStyle = '#2d1c0d';
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    const inner = i % 3 === 0 ? 64 : 72;
    ctx.lineWidth = i % 3 === 0 ? 5 : 3;
    ctx.beginPath();
    ctx.moveTo(96 + Math.cos(a) * inner, 96 + Math.sin(a) * inner);
    ctx.lineTo(96 + Math.cos(a) * 82, 96 + Math.sin(a) * 82);
    ctx.stroke();
  }
  // 11:55 Christmas Eve hands!
  ctx.strokeStyle = '#1b1108';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(96, 96);
  ctx.lineTo(80, 44);
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(96, 96);
  ctx.lineTo(74, 30);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWorldTiledBox(w: number, h: number, d: number, tileSize = 1.25): THREE.BoxGeometry {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  const faceDims: Array<[number, number]> = [
    [d, h],
    [d, h],
    [w, d],
    [w, d],
    [w, h],
    [w, h],
  ];
  for (let f = 0; f < 6; f += 1) {
    const [fw, fh] = faceDims[f];
    const base = f * 4;
    for (let v = 0; v < 4; v += 1) {
      uv.setXY(base + v, (uv.getX(base + v) * fw) / tileSize, (uv.getY(base + v) * fh) / tileSize);
    }
  }
  uv.needsUpdate = true;
  return geo;
}

function createStocking(fabricMat: THREE.Material): THREE.Group {
  const s = new THREE.Group();
  const cuffMat = new THREE.MeshStandardMaterial({ color: '#f4ecde', roughness: 0.94 });
  const goldTrim = new THREE.MeshStandardMaterial({ color: '#dfb872', roughness: 0.28, metalness: 0.82 });

  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.128, 0.125, 0.125, 16), cuffMat);
  cuff.position.y = -0.055;
  const trim = new THREE.Mesh(new THREE.TorusGeometry(0.122, 0.015, 8, 18), goldTrim);
  trim.rotation.x = Math.PI / 2;
  trim.position.y = -0.118;
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.102, 0.11, 0.38, 16), fabricMat);
  leg.position.y = -0.29;
  const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.102, 0.16, 8, 14), fabricMat);
  foot.position.set(0.085, -0.49, 0.02);
  foot.rotation.z = Math.PI / 2 - 0.18;

  s.add(cuff, trim, leg, foot);
  return s;
}

function createWingbackArmchair(oakMat: THREE.Material, velvetMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const throwMat = new THREE.MeshStandardMaterial({ color: '#efe5d2', roughness: 0.94 });
  const pillowMat = new THREE.MeshStandardMaterial({ color: '#942336', roughness: 0.84 });

  for (const [lx, lz] of [
    [-0.44, -0.42],
    [0.44, -0.42],
    [-0.44, 0.42],
    [0.44, 0.42],
  ]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.032, 0.34, 10), oakMat);
    leg.position.set(lx, 0.17, lz);
    g.add(leg);
  }

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.24, 1.02), velvetMat);
  base.position.set(0, 0.42, 0);
  const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.16, 0.9), velvetMat);
  cushion.position.set(0, 0.58, 0.04);
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.04, 1.08, 0.22), velvetMat);
  back.position.set(0, 1.04, -0.42);
  back.rotation.x = -0.1;

  for (const sx of [-0.48, 0.48]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.42, 0.94), velvetMat);
    arm.position.set(sx, 0.72, -0.01);
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.94, 12), velvetMat);
    roll.rotation.x = Math.PI / 2;
    roll.position.set(sx, 0.92, -0.01);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.6, 0.4), velvetMat);
    wing.position.set(sx, 1.24, -0.24);
    g.add(arm, roll, wing);
  }

  const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.38, 0.14), pillowMat);
  pillow.position.set(-0.14, 0.84, -0.18);
  pillow.rotation.set(-0.24, 0.22, 0.08);

  const throwTop = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.56), throwMat);
  throwTop.position.set(0.49, 1.01, 0.04);
  const throwDrape = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.52, 0.54), throwMat);
  throwDrape.position.set(0.58, 0.74, 0.04);

  const stool = new THREE.Group();
  stool.position.set(0.08, 0, 0.98);
  const stoolPad = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.18, 0.48), velvetMat);
  stoolPad.position.y = 0.32;
  stool.add(stoolPad);
  for (const [fx, fz] of [
    [-0.24, -0.18],
    [0.24, -0.18],
    [-0.24, 0.18],
    [0.24, 0.18],
  ]) {
    const fLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.024, 0.24, 8), oakMat);
    fLeg.position.set(fx, 0.12, fz);
    stool.add(fLeg);
  }

  g.add(base, cushion, back, pillow, throwTop, throwDrape, stool);
  return g;
}

function createChesterfieldSofa(oakMat: THREE.Material, velvetMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const cushionMat = velvetMat;
  const pillowGold = new THREE.MeshStandardMaterial({ color: '#dcb874', roughness: 0.78, metalness: 0.08 });
  const pillowGreen = new THREE.MeshStandardMaterial({ color: '#1b4a3c', roughness: 0.84 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.34, 1.05), velvetMat);
  base.position.set(0, 0.36, 0);
  const back = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.86, 0.26), velvetMat);
  back.position.set(0, 0.92, -0.4);
  g.add(base, back);

  for (const sx of [-1.18, 1.18]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.56, 1.02), velvetMat);
    arm.position.set(sx, 0.72, 0);
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 1.02, 12), velvetMat);
    roll.rotation.x = Math.PI / 2;
    roll.position.set(sx, 0.98, 0);
    g.add(arm, roll);
  }
  for (const cx of [-0.72, 0, 0.72]) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.18, 0.78), cushionMat);
    seat.position.set(cx, 0.61, 0.08);
    g.add(seat);
  }
  for (const [lx, lz] of [
    [-1.12, -0.42],
    [1.12, -0.42],
    [-1.12, 0.42],
    [1.12, 0.42],
  ]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.036, 0.2, 8), oakMat);
    leg.position.set(lx, 0.1, lz);
    g.add(leg);
  }

  const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.38, 0.14), pillowGold);
  p1.position.set(-0.78, 0.88, -0.16);
  p1.rotation.set(-0.2, 0.26, 0.1);
  const p2 = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.4, 0.14), pillowGreen);
  p2.position.set(0.74, 0.88, -0.15);
  p2.rotation.set(-0.22, -0.24, -0.08);
  g.add(p1, p2);

  return g;
}

function createUprightPiano(brassMat: THREE.Material): {
  group: THREE.Group;
  keysMesh: THREE.Mesh;
  hitMesh: THREE.Mesh;
} {
  const group = new THREE.Group();
  const mahogMat = new THREE.MeshStandardMaterial({ color: '#381911', roughness: 0.34, metalness: 0.12 });
  const ivoryMat = new THREE.MeshStandardMaterial({ color: '#f5efe2', roughness: 0.35 });
  const ebonyMat = new THREE.MeshStandardMaterial({ color: '#141416', roughness: 0.3 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.78, 1.48, 0.62), mahogMat);
  body.position.set(0, 0.74, -0.14);
  const topCap = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.08, 0.7), mahogMat);
  topCap.position.set(0, 1.52, -0.12);
  const keyBed = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.12, 0.42), mahogMat);
  keyBed.position.set(0, 0.78, 0.28);

  const keysMesh = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.055, 0.24), ivoryMat);
  keysMesh.position.set(0, 0.86, 0.32);

  // Ebony black key accents
  for (let i = -7; i <= 7; i += 1) {
    if (i % 7 === 0 || i % 7 === 3) continue;
    const bk = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.04, 0.14), ebonyMat);
    bk.position.set(i * 0.095, 0.895, 0.27);
    group.add(bk);
  }

  // Open sheet music stand + brass pedals
  const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.32, 0.02), ivoryMat);
  sheet.position.set(0, 1.18, 0.19);
  sheet.rotation.x = -0.18;
  for (const px of [-0.12, 0.0, 0.12]) {
    const pedal = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.14), brassMat);
    pedal.position.set(px, 0.06, 0.22);
    group.add(pedal);
  }

  // Matching velvet piano bench
  const benchSeat = new THREE.Mesh(
    new THREE.BoxGeometry(0.96, 0.12, 0.42),
    new THREE.MeshStandardMaterial({ color: '#7a1c2b', roughness: 0.82 }),
  );
  benchSeat.position.set(0, 0.56, 0.92);
  for (const [bx, bz] of [
    [-0.4, 0.76],
    [0.4, 0.76],
    [-0.4, 1.08],
    [0.4, 1.08],
  ]) {
    const bLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.026, 0.52, 8), mahogMat);
    bLeg.position.set(bx, 0.26, bz);
    group.add(bLeg);
  }

  const hitMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.95, 1.65, 1.15),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitMesh.position.set(0, 0.85, 0.15);
  hitMesh.layers.enable(1);
  hitMesh.userData = { pickType: 'piano', realm: 'indoor' };

  group.add(body, topCap, keyBed, keysMesh, sheet, benchSeat, hitMesh);
  return { group, keysMesh, hitMesh };
}

function createVintageGramophone(oakMat: THREE.Material, brassMat: THREE.Material): {
  group: THREE.Group;
  vinylDisc: THREE.Mesh;
  hornPivot: THREE.Group;
  hitMesh: THREE.Mesh;
} {
  const group = new THREE.Group();

  // Turned-leg cabinet stand
  const cab = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.88, 0.72), oakMat);
  cab.position.y = 0.44;
  const cabTop = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.06, 0.8), oakMat);
  cabTop.position.y = 0.91;
  group.add(cab, cabTop);

  // Wooden gramophone plinth + spinning black vinyl LP record
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.16, 0.52), oakMat);
  box.position.y = 1.02;
  const vinylDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.22, 0.015, 24),
    new THREE.MeshStandardMaterial({ color: '#141519', roughness: 0.25, metalness: 0.45 }),
  );
  vinylDisc.position.y = 1.115;
  const label = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.075, 0.018, 16),
    new THREE.MeshStandardMaterial({ color: '#a32638', roughness: 0.5 }),
  );
  vinylDisc.add(label);

  // Iconic flared antique-brass horn (LatheGeometry!)
  const hornPivot = new THREE.Group();
  hornPivot.position.set(-0.16, 1.18, -0.14);
  const hornPts = [
    new THREE.Vector2(0.022, 0.0),
    new THREE.Vector2(0.04, 0.14),
    new THREE.Vector2(0.09, 0.32),
    new THREE.Vector2(0.2, 0.5),
    new THREE.Vector2(0.32, 0.62),
  ];
  const hornGeo = new THREE.LatheGeometry(hornPts, 24);
  const horn = new THREE.Mesh(
    hornGeo,
    new THREE.MeshStandardMaterial({
      color: '#dfb86c',
      roughness: 0.22,
      metalness: 0.9,
      side: THREE.DoubleSide,
    }),
  );
  horn.rotation.x = 0.95;
  horn.rotation.z = -0.35;
  hornPivot.add(horn);

  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.26, 8), brassMat);
  arm.rotation.z = Math.PI / 2;
  arm.position.set(0.08, 1.14, 0.04);

  const hitMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.05, 1.9, 0.95),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitMesh.position.y = 0.95;
  hitMesh.layers.enable(1);
  hitMesh.userData = { pickType: 'gramophone', realm: 'indoor' };

  group.add(box, vinylDisc, hornPivot, arm, hitMesh);
  return { group, vinylDisc, hornPivot, hitMesh };
}

function createBookshelfWithNutcracker(oakMat: THREE.Material, brassMat: THREE.Material): {
  group: THREE.Group;
  nutcrackerRoot: THREE.Group;
  nutcrackerHit: THREE.Mesh;
} {
  const g = new THREE.Group();
  const shelfW = 2.15;
  const shelfH = 3.25;
  const shelfD = 0.48;

  const backBoard = new THREE.Mesh(new THREE.BoxGeometry(shelfW, shelfH, 0.05), oakMat);
  backBoard.position.set(0, shelfH * 0.5, -shelfD * 0.45);
  const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.09, shelfH, shelfD), oakMat);
  sideL.position.set(-shelfW * 0.5, shelfH * 0.5, 0);
  const sideR = sideL.clone();
  sideR.position.x = shelfW * 0.5;
  g.add(backBoard, sideL, sideR);

  const bookColors = ['#7c1f2e', '#1a4236', '#1e3a5c', '#9c6e32', '#522938', '#2d4739', '#b89a67'];
  const shelfYs = [0.12, 0.78, 1.46, 2.14, 2.82, 3.22];
  shelfYs.forEach((sy, idx) => {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(shelfW + 0.08, 0.075, shelfD + 0.04), oakMat);
    plank.position.set(0, sy, 0);
    g.add(plank);

    if (idx < 4) {
      let cursorX = -shelfW * 0.44;
      for (let b = 0; b < 14 && cursorX < shelfW * 0.42; b += 1) {
        if (idx === 2 && cursorX > 0.05 && cursorX < 0.65) {
          cursorX += 0.55;
          continue;
        }
        const bw = 0.075 + ((idx * 5 + b * 3) % 4) * 0.02;
        const bh = 0.38 + ((idx * 7 + b * 11) % 5) * 0.045;
        const col = bookColors[(idx * 4 + b) % bookColors.length];
        const book = new THREE.Mesh(
          new THREE.BoxGeometry(bw, bh, 0.3),
          new THREE.MeshStandardMaterial({ color: col, roughness: 0.78 }),
        );
        book.position.set(cursorX + bw * 0.5, sy + 0.038 + bh * 0.5, 0.02);
        g.add(book);
        cursorX += bw + 0.016;
      }
    }
  });

  // Clickable Painted Wooden Nutcracker Soldier!
  const nutcrackerRoot = new THREE.Group();
  nutcrackerRoot.position.set(0.32, 1.5, 0.06);
  const nutRed = new THREE.MeshStandardMaterial({ color: '#a81f35', roughness: 0.42 });
  const nutDark = new THREE.MeshStandardMaterial({ color: '#1b1d24', roughness: 0.48 });
  const nutFace = new THREE.MeshStandardMaterial({ color: '#f0d4b6', roughness: 0.62 });
  const nutLegs = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.072, 0.22, 10), nutDark);
  nutLegs.position.y = 0.11;
  const nutTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.076, 0.24, 10), nutRed);
  nutTorso.position.y = 0.34;
  const nutHead = new THREE.Mesh(new THREE.SphereGeometry(0.078, 12, 10), nutFace);
  nutHead.position.y = 0.52;
  const nutHat = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.074, 0.18, 10), nutDark);
  nutHat.position.y = 0.67;
  const nutBand = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.012, 6, 14), brassMat);
  nutBand.rotation.x = Math.PI / 2;
  nutBand.position.y = 0.59;
  nutcrackerRoot.add(nutLegs, nutTorso, nutHead, nutHat, nutBand);

  const nutcrackerHit = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 0.9, 0.48),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  nutcrackerHit.position.y = 0.42;
  nutcrackerHit.layers.enable(1);
  nutcrackerHit.userData = { pickType: 'nutcracker', realm: 'indoor' };
  nutcrackerRoot.add(nutcrackerHit);
  g.add(nutcrackerRoot);

  // Warm fairy-light droplets along top crown
  const bulbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd98a').multiplyScalar(1.65) });
  for (let i = 0; i < 10; i += 1) {
    const bx = (i / 9 - 0.5) * (shelfW - 0.16);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), bulbMat);
    bulb.position.set(bx, shelfH - 0.04 - Math.sin((i / 9) * Math.PI) * 0.06, shelfD * 0.55);
    g.add(bulb);
  }

  return { group: g, nutcrackerRoot, nutcrackerHit };
}

function createPendulumClock(oakMat: THREE.Material, brassMat: THREE.Material): {
  group: THREE.Group;
  pendulumPivot: THREE.Group;
  hitMesh: THREE.Mesh;
  faceTex: THREE.CanvasTexture;
} {
  const group = new THREE.Group();
  const faceTex = createClockFaceTexture();

  const caseBox = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.95, 0.34), oakMat);
  caseBox.position.y = 0.98;
  const pediment = new THREE.Mesh(new THREE.ConeGeometry(0.58, 0.38, 4), oakMat);
  pediment.rotation.y = Math.PI / 4;
  pediment.position.y = 2.14;

  const dial = new THREE.Mesh(
    new THREE.CircleGeometry(0.32, 24),
    new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.45 }),
  );
  dial.position.set(0, 1.48, 0.18);
  const dialRim = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.025, 10, 24), brassMat);
  dialRim.position.set(0, 1.48, 0.18);

  const pendulumPivot = new THREE.Group();
  pendulumPivot.position.set(0, 1.05, 0.19);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.72, 8), brassMat);
  rod.position.y = -0.36;
  const bob = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.03, 18), brassMat);
  bob.rotation.x = Math.PI / 2;
  bob.position.y = -0.74;
  pendulumPivot.add(rod, bob);

  const hitMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.05, 2.3, 0.55),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitMesh.position.y = 1.15;
  hitMesh.layers.enable(1);
  hitMesh.userData = { pickType: 'clock', realm: 'indoor' };

  group.add(caseBox, pediment, dial, dialRim, pendulumPivot, hitMesh);
  return { group, pendulumPivot, hitMesh, faceTex };
}

function createToyTrainTrack(trackRadius: number, brassMat: THREE.Material): {
  trackGroup: THREE.Group;
  trainPivot: THREE.Group;
  trainHit: THREE.Mesh;
} {
  const trackGroup = new THREE.Group();
  const railMat = new THREE.MeshStandardMaterial({ color: '#454a54', roughness: 0.35, metalness: 0.82 });
  const tieMat = new THREE.MeshStandardMaterial({ color: '#2b180e', roughness: 0.88 });

  const outerRail = new THREE.Mesh(new THREE.TorusGeometry(trackRadius + 0.065, 0.013, 8, 64), railMat);
  outerRail.rotation.x = Math.PI / 2;
  outerRail.position.y = 0.025;
  const innerRail = new THREE.Mesh(new THREE.TorusGeometry(trackRadius - 0.065, 0.013, 8, 64), railMat);
  innerRail.rotation.x = Math.PI / 2;
  innerRail.position.y = 0.025;
  trackGroup.add(outerRail, innerRail);

  const tieCount = 46;
  for (let i = 0; i < tieCount; i += 1) {
    const a = (i / tieCount) * Math.PI * 2;
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.016, 0.04), tieMat);
    tie.position.set(Math.cos(a) * trackRadius, 0.012, Math.sin(a) * trackRadius);
    tie.rotation.y = -a;
    trackGroup.add(tie);
  }

  const trainPivot = new THREE.Group();
  const locoRedMat = new THREE.MeshStandardMaterial({ color: '#a31f34', roughness: 0.34, metalness: 0.25 });
  const blackIronMat = new THREE.MeshStandardMaterial({ color: '#181b20', roughness: 0.45, metalness: 0.72 });
  const coachGreenMat = new THREE.MeshStandardMaterial({ color: '#184235', roughness: 0.42, metalness: 0.18 });
  const lampGlowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe29c').multiplyScalar(1.9) });

  const placeCarOnTrack = (car: THREE.Group, angleOffset: number) => {
    const holder = new THREE.Group();
    holder.rotation.y = angleOffset;
    car.position.set(trackRadius, 0.032, 0);
    holder.add(car);
    trainPivot.add(holder);
  };

  // Classic Steam Locomotive
  const loco = new THREE.Group();
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.48), blackIronMat);
  chassis.position.y = 0.065;
  const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.28, 14), locoRedMat);
  boiler.rotation.x = Math.PI / 2;
  boiler.position.set(0, 0.16, -0.06);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 0.18), locoRedMat);
  cab.position.set(0, 0.19, 0.14);
  const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, 0.21), brassMat);
  cabRoof.position.set(0, 0.31, 0.14);
  const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.026, 0.13, 10), blackIronMat);
  stack.position.set(0, 0.27, -0.14);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), brassMat);
  dome.position.set(0, 0.24, -0.02);
  const headlamp = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), lampGlowMat);
  headlamp.position.set(0, 0.175, -0.21);
  loco.add(chassis, boiler, cab, cabRoof, stack, dome, headlamp);

  for (const wz of [-0.14, 0.0, 0.14]) {
    for (const wx of [-0.105, 0.105]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.022, 12), brassMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.046, wz);
      loco.add(wheel);
    }
  }
  const trainHit = new THREE.Mesh(
    new THREE.BoxGeometry(0.52, 0.48, 0.9),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  trainHit.position.set(0, 0.22, 0);
  trainHit.layers.enable(1);
  trainHit.userData = { pickType: 'train', realm: 'indoor' };
  loco.add(trainHit);
  placeCarOnTrack(loco, 0);

  // Gift Tender Car
  const tender = new THREE.Group();
  const tBody = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.13, 0.32), coachGreenMat);
  tBody.position.y = 0.11;
  const g1 = new THREE.Mesh(
    new THREE.BoxGeometry(0.085, 0.085, 0.085),
    new THREE.MeshStandardMaterial({ color: '#d8b468', roughness: 0.35 }),
  );
  g1.position.set(-0.025, 0.21, -0.05);
  const g2 = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.095, 0.08),
    new THREE.MeshStandardMaterial({ color: '#a82238', roughness: 0.45 }),
  );
  g2.position.set(0.03, 0.215, 0.06);
  tender.add(tBody, g1, g2);
  placeCarOnTrack(tender, -0.34);

  // Glowing Holiday Passenger Caboose
  const coach = new THREE.Group();
  const cBody = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.19, 0.36), locoRedMat);
  cBody.position.y = 0.15;
  const cRoof = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.032, 0.4), brassMat);
  cRoof.position.y = 0.26;
  const cWinL = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.08), lampGlowMat);
  cWinL.rotation.y = -Math.PI / 2;
  cWinL.position.set(-0.098, 0.16, 0);
  const cWinR = cWinL.clone();
  cWinR.rotation.y = Math.PI / 2;
  cWinR.position.x = 0.098;
  coach.add(cBody, cRoof, cWinL, cWinR);
  placeCarOnTrack(coach, -0.68);

  trackGroup.add(trainPivot);
  return { trackGroup, trainPivot, trainHit };
}

/** 100% Original Cozy Companion: Sleepy Fluffy Arctic Snow Fox curled on a sculpted sheepskin fur rug! */
function createSleepySnowFox(): {
  group: THREE.Group;
  headGroup: THREE.Group;
  tailGroup: THREE.Group;
  hitMesh: THREE.Mesh;
} {
  const group = new THREE.Group();
  const furMat = new THREE.MeshStandardMaterial({ color: '#f2ece2', roughness: 0.92, metalness: 0.02 });
  const creamMat = new THREE.MeshStandardMaterial({ color: '#e6dccb', roughness: 0.94 });
  const earPinkMat = new THREE.MeshStandardMaterial({ color: '#d9a49c', roughness: 0.82 });
  const noseMat = new THREE.MeshStandardMaterial({ color: '#1c1816', roughness: 0.28, metalness: 0.2 });

  // Sculpted organic fluffy ivory sheepskin rug beneath the fox
  const rugGeo = new THREE.CylinderGeometry(0.86, 0.92, 0.055, 24);
  const rugPos = rugGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < rugPos.count; i += 1) {
    const x = rugPos.getX(i);
    const z = rugPos.getZ(i);
    const a = Math.atan2(z, x);
    const scallop = 1 + Math.sin(a * 5) * 0.14 + Math.cos(a * 3) * 0.09;
    rugPos.setX(i, x * scallop * 1.15);
    rugPos.setZ(i, z * scallop * 0.88);
  }
  rugGeo.computeVertexNormals();
  const sheepskin = new THREE.Mesh(rugGeo, creamMat);
  sheepskin.position.y = 0.028;
  group.add(sheepskin);

  // Curled plump snowy fox body
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.34, 18, 14), furMat);
  body.scale.set(1.25, 0.72, 0.96);
  body.position.set(0.02, 0.24, -0.02);
  group.add(body);

  // Resting head tucked gently on front paws
  const headGroup = new THREE.Group();
  headGroup.position.set(-0.28, 0.29, 0.16);
  headGroup.rotation.y = 0.42;

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.21, 16, 14), furMat);
  skull.scale.set(1.06, 0.88, 1.0);
  const snout = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 12), furMat);
  snout.rotation.x = Math.PI / 2 + 0.12;
  snout.position.set(0, -0.04, 0.21);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), noseMat);
  nose.position.set(0, -0.055, 0.33);
  headGroup.add(skull, snout, nose);

  // Expressive pointed Arctic fox ears + peaceful closed sleeping eye arcs
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.078, 0.22, 10), furMat);
    ear.position.set(sx * 0.13, 0.19, -0.02);
    ear.rotation.z = -sx * 0.26;
    ear.rotation.x = 0.1;
    const innerEar = new THREE.Mesh(new THREE.ConeGeometry(0.046, 0.14, 8), earPinkMat);
    innerEar.position.set(sx * 0.13, 0.18, 0.015);
    innerEar.rotation.z = -sx * 0.26;
    const eye = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.008, 6, 12, Math.PI), noseMat);
    eye.position.set(sx * 0.088, 0.025, 0.175);
    eye.rotation.z = Math.PI;
    headGroup.add(ear, innerEar, eye);
  }
  group.add(headGroup);

  // Fluffy curled snow-fox tail wrapping warmly around the front
  const tailGroup = new THREE.Group();
  tailGroup.position.set(0.36, 0.18, 0.12);
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.16, 0.02, 0.22),
    new THREE.Vector3(-0.08, 0.04, 0.34),
    new THREE.Vector3(-0.34, 0.03, 0.28),
  ]);
  const tailTube = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 20, 0.125, 12, false), furMat);
  const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), furMat);
  tailTip.position.set(-0.34, 0.03, 0.28);
  tailGroup.add(tailTube, tailTip);
  group.add(tailGroup);

  const hitMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.75, 0.8, 0.65, 12),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitMesh.position.set(0, 0.32, 0.06);
  hitMesh.layers.enable(1);
  hitMesh.userData = { pickType: 'fox', realm: 'indoor' };
  group.add(hitMesh);

  return { group, headGroup, tailGroup, hitMesh };
}

/** 100% Original Observatory Prop: Antique Brass Astronomical Stargazing Telescope aimed at the Aurora Window! */
function createBrassTelescope(oakMat: THREE.Material, brassMat: THREE.Material): {
  group: THREE.Group;
  tubePivot: THREE.Group;
  hitMesh: THREE.Mesh;
} {
  const group = new THREE.Group();

  // Mahogany tripod legs with brass foot tips
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.018, 1.38, 8), oakMat);
    leg.position.set(Math.cos(a) * 0.26, 0.62, Math.sin(a) * 0.26);
    leg.rotation.z = -Math.cos(a) * 0.36;
    leg.rotation.x = Math.sin(a) * 0.36;
    group.add(leg);
  }
  const yoke = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 0.14, 12), brassMat);
  yoke.position.y = 1.24;
  group.add(yoke);

  const tubePivot = new THREE.Group();
  tubePivot.position.set(0, 1.34, 0);
  tubePivot.rotation.x = 0.36;
  const mainTube = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.05, 1.02, 18), brassMat);
  mainTube.rotation.x = Math.PI / 2;
  const dewShield = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.072, 0.24, 18), brassMat);
  dewShield.rotation.x = Math.PI / 2;
  dewShield.position.z = -0.58;
  const eyepiece = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, 0.22, 12), brassMat);
  eyepiece.rotation.x = Math.PI / 2;
  eyepiece.position.z = 0.56;
  const lensGlass = new THREE.Mesh(
    new THREE.CircleGeometry(0.068, 16),
    new THREE.MeshPhysicalMaterial({ color: '#78e6d2', roughness: 0.05, metalness: 0.2, clearcoat: 1 }),
  );
  lensGlass.position.z = -0.7;
  lensGlass.rotation.y = Math.PI;
  tubePivot.add(mainTube, dewShield, eyepiece, lensGlass);
  group.add(tubePivot);

  const hitMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.48, 1.85, 10),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitMesh.position.y = 0.95;
  hitMesh.layers.enable(1);
  hitMesh.userData = { pickType: 'telescope', realm: 'indoor' };
  group.add(hitMesh);

  return { group, tubePivot, hitMesh };
}

/**
 * Grand Vaulted Nordic Aurora Observatory Chalet (13.8m × 11.2m × 7.35m vaulted A-frame cathedral hall)
 * 100% original real-time 360° 3D PBR space nested physically inside the Snow Globe cabin!
 */
export function createIndoorCabin(isMobile = false): IndoorCabin {
  const S = CABIN_INTERIOR_SCALE;
  const S2 = S * S;

  const rootGroup = new THREE.Group();
  rootGroup.name = 'IndoorHearthParlor';
  rootGroup.position.set(0, 0.008, 0);
  rootGroup.scale.setScalar(S);

  // Separate visualGroup (culled outdoors) from lightsGroup (ALWAYS visible -> ZERO shader recompile!)
  const group = new THREE.Group();
  group.name = 'IndoorParlorVisuals';
  const lightsGroup = new THREE.Group();
  lightsGroup.name = 'IndoorPersistentLights';
  rootGroup.add(group, lightsGroup);

  // Full Sobel Normal + Roughness PBR Material Suite!
  const floorPBR = createNordicTimberPBR('floor', 3.6, 3.0);
  const wallPBR = createNordicTimberPBR('wall', 3.4, 2.2);
  const rugPBR = createHeirloomRugPBR();
  const stonePBR = createAlpineFieldstonePBR(1.8, 2.8);
  const paintingPBR = createNordicAuroraPaintingPBR();
  const velvetGreenPBR = createWovenFabricPBR('#1a4a3c', 'velvet', 4);
  const velvetRedPBR = createWovenFabricPBR('#7d1e2f', 'velvet', 4);
  const knitCrimsonPBR = createWovenFabricPBR('#a32438', 'knit', 3);
  const knitPinePBR = createWovenFabricPBR('#1b4c3b', 'knit', 3);
  const contactShadowTex = createContactShadowTexture();

  const floorMat = new THREE.MeshStandardMaterial({
    map: floorPBR.map,
    normalMap: floorPBR.normalMap,
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughnessMap: floorPBR.roughnessMap,
    roughness: 0.76,
    metalness: 0.04,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    map: wallPBR.map,
    normalMap: wallPBR.normalMap,
    normalScale: new THREE.Vector2(0.46, 0.46),
    roughnessMap: wallPBR.roughnessMap,
    roughness: 0.86,
    metalness: 0.02,
  });
  const beamMat = new THREE.MeshStandardMaterial({
    color: '#2c1910',
    normalMap: wallPBR.normalMap,
    normalScale: new THREE.Vector2(0.22, 0.22),
    roughness: 0.84,
    metalness: 0.03,
  });
  const oakMat = new THREE.MeshStandardMaterial({
    color: '#5a3620',
    normalMap: floorPBR.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.48,
    metalness: 0.08,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    map: stonePBR.map,
    normalMap: stonePBR.normalMap,
    normalScale: new THREE.Vector2(1.35, 1.35),
    roughnessMap: stonePBR.roughnessMap,
    roughness: 0.92,
    metalness: 0.05,
  });
  const slateTrimMat = new THREE.MeshStandardMaterial({ color: '#393430', roughness: 0.84, metalness: 0.07 });
  const brassMat = new THREE.MeshStandardMaterial({ color: '#e0bc78', roughness: 0.22, metalness: 0.92 });
  const darkIronMat = new THREE.MeshStandardMaterial({ color: '#1b1a1c', roughness: 0.46, metalness: 0.82 });
  const velvetRedMat = new THREE.MeshStandardMaterial({
    map: velvetRedPBR.map,
    normalMap: velvetRedPBR.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: velvetRedPBR.roughnessMap,
    roughness: 0.84,
    metalness: 0.05,
  });
  const velvetGreenMat = new THREE.MeshStandardMaterial({
    map: velvetGreenPBR.map,
    normalMap: velvetGreenPBR.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: velvetGreenPBR.roughnessMap,
    roughness: 0.84,
    metalness: 0.05,
  });
  const knitCrimsonMat = new THREE.MeshStandardMaterial({
    map: knitCrimsonPBR.map,
    normalMap: knitCrimsonPBR.normalMap,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughness: 0.92,
  });
  const knitPineMat = new THREE.MeshStandardMaterial({
    map: knitPinePBR.map,
    normalMap: knitPinePBR.normalMap,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughness: 0.92,
  });
  const wreathMat = new THREE.MeshStandardMaterial({ color: '#154533', roughness: 0.78 });

  // Grounding contact shadow helper so every piece of furniture sits solidly anchored to the floor!
  const contactMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const addContactShadow = (x: number, z: number, sx: number, sz: number, y = 0.036) => {
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz), contactMat);
    sh.rotation.x = -Math.PI / 2;
    sh.position.set(x, y, z);
    group.add(sh);
  };

  // 1. Grand Vaulted Chalet Architecture (W = 13.8, D = 11.2, Wall H = 4.65, Pitched Ridge H = 7.35)
  const halfW = 6.9;
  const backZ = -5.45;
  const frontZ = 5.45;
  const wallH = 4.65;

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14.0, 11.2), floorMat);
  floor.rotation.x = -Math.PI / 2;
  group.add(floor);

  // Grand Woven Nordic Hearth Tapestry Rug with real wool weave normals (cleanly at y = 0.03!)
  const rug = new THREE.Mesh(
    new THREE.PlaneGeometry(7.6, 5.5),
    new THREE.MeshStandardMaterial({
      map: rugPBR.map,
      normalMap: rugPBR.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: rugPBR.roughnessMap,
      roughness: 0.94,
    }),
  );
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(0.0, 0.03, -0.55);
  group.add(rug);

  const fringeMat = new THREE.MeshStandardMaterial({ color: '#e2d5bd', roughness: 0.95 });
  for (const fx of [-3.88, 3.88]) {
    const fringe = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 5.44), fringeMat);
    fringe.rotation.x = -Math.PI / 2;
    fringe.position.set(fx, 0.028, -0.55);
    group.add(fringe);
  }

  // Architectural Baseboards & Chair-Rail Wainscoting Molding along the Timber Walls
  const addWallTrim = (x: number, z: number, len: number, rotY: number) => {
    const baseboard = new THREE.Mesh(new THREE.BoxGeometry(len, 0.24, 0.08), beamMat);
    baseboard.position.set(x, 0.12, z);
    baseboard.rotation.y = rotY;
    const chairRail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.1, 0.07), beamMat);
    chairRail.position.set(x, 1.24, z);
    chairRail.rotation.y = rotY;
    const brassStrip = new THREE.Mesh(new THREE.BoxGeometry(len, 0.024, 0.085), brassMat);
    brassStrip.position.set(x, 1.26, z);
    brassStrip.rotation.y = rotY;
    group.add(baseboard, chairRail, brassStrip);
  };
  addWallTrim(-halfW + 0.13, 0, 10.9, Math.PI / 2);
  addWallTrim(halfW - 0.13, 0, 10.9, -Math.PI / 2);
  addWallTrim(-2.6, backZ + 0.13, 8.4, 0);

  // North Back Wall (-Z = -5.45) with STRICTLY non-overlapping segments around 3-Bay Panoramic Window
  // Window opening: center (3.35, 2.55), w = 3.40 (x in [1.65, 5.05]), h = 2.45 (y in [1.325, 3.775])
  const backLeft = new THREE.Mesh(new THREE.BoxGeometry(8.55, wallH, 0.22), wallMat);
  backLeft.position.set(-2.625, wallH / 2, backZ);
  const backRight = new THREE.Mesh(new THREE.BoxGeometry(1.85, wallH, 0.22), wallMat);
  backRight.position.set(5.975, wallH / 2, backZ);
  const backBelowWin = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.325, 0.22), wallMat);
  backBelowWin.position.set(3.35, 0.6625, backZ);
  const backAboveWin = new THREE.Mesh(new THREE.BoxGeometry(3.4, wallH - 3.775, 0.22), wallMat);
  backAboveWin.position.set(3.35, 3.775 + (wallH - 3.775) / 2, backZ);
  group.add(backLeft, backRight, backBelowWin, backAboveWin);

  // South Front Wall (+Z = +5.45) with wide timber chalet doorway cutout (x in [-1.9, +1.9])
  const frontL = new THREE.Mesh(new THREE.BoxGeometry(5.0, wallH, 0.2), wallMat);
  frontL.position.set(-4.4, wallH / 2, frontZ);
  const frontR = new THREE.Mesh(new THREE.BoxGeometry(5.0, wallH, 0.2), wallMat);
  frontR.position.set(4.4, wallH / 2, frontZ);
  const frontTransom = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.95, 0.2), wallMat);
  frontTransom.position.set(0, wallH - 0.475, frontZ);
  group.add(frontL, frontR, frontTransom);

  // East & West Timber Side Walls
  const westWall = new THREE.Mesh(new THREE.BoxGeometry(0.22, wallH, 11.12), wallMat);
  westWall.position.set(-halfW, wallH / 2, 0);
  const eastWall = new THREE.Mesh(new THREE.BoxGeometry(0.22, wallH, 11.12), wallMat);
  eastWall.position.set(halfW, wallH / 2, 0);
  group.add(westWall, eastWall);

  // Vaulted Cathedral A-Frame Ceiling Slopes & Gable Triangles (rising from y=4.65 to ridge y=7.35!)
  const slopeLen = Math.hypot(halfW + 0.3, 2.75);
  const slopeAngle = Math.atan2(2.75, halfW);
  const roofSlopeL = new THREE.Mesh(new THREE.PlaneGeometry(slopeLen, 11.3), beamMat);
  roofSlopeL.position.set(-halfW / 2, 4.65 + 1.375, 0);
  roofSlopeL.rotation.x = Math.PI / 2;
  roofSlopeL.rotation.y = slopeAngle;
  const roofSlopeR = new THREE.Mesh(new THREE.PlaneGeometry(slopeLen, 11.3), beamMat);
  roofSlopeR.position.set(halfW / 2, 4.65 + 1.375, 0);
  roofSlopeR.rotation.x = Math.PI / 2;
  roofSlopeR.rotation.y = -slopeAngle;
  group.add(roofSlopeL, roofSlopeR);

  // North & South Gable End Triangles closing the vaulted cathedral ceiling cleanly
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-halfW, 0);
  gableShape.lineTo(halfW, 0);
  gableShape.lineTo(0, 2.72);
  gableShape.closePath();
  const gableGeo = new THREE.ShapeGeometry(gableShape);
  const northGable = new THREE.Mesh(gableGeo, wallMat);
  northGable.position.set(0, wallH, backZ + 0.08);
  const southGable = new THREE.Mesh(gableGeo, wallMat);
  southGable.position.set(0, wallH, frontZ - 0.08);
  southGable.rotation.y = Math.PI;
  group.add(northGable, southGable);

  // Exposed A-Frame Oak Cathedral Trusses + Central Ridge Beam + Mezzanine Gallery Balcony on South End
  const ridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 11.0), beamMat);
  ridgeBeam.position.set(0, 7.22, 0);
  group.add(ridgeBeam);

  for (const tz of [-3.4, -0.9, 1.6, 3.8]) {
    const tieBeam = new THREE.Mesh(new THREE.BoxGeometry(13.6, 0.24, 0.24), beamMat);
    tieBeam.position.set(0, 4.62, tz);
    const kingPost = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.55, 0.22), beamMat);
    kingPost.position.set(0, 5.9, tz);
    group.add(tieBeam, kingPost);
  }

  // Crisscrossed Warm Overhead Canopy Fairy Lights draped between timber rafters!
  const canopyBulbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd88a').multiplyScalar(1.65) });
  for (const [zA, zB] of [
    [-3.4, -0.9],
    [-0.9, 1.6],
    [1.6, 3.8],
  ]) {
    for (let i = 1; i <= 9; i += 1) {
      const t = i / 10;
      const x = (t - 0.5) * 11.8;
      const z = THREE.MathUtils.lerp(zA, zB, t);
      const sag = Math.sin(t * Math.PI) * 0.42;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), canopyBulbMat);
      bulb.position.set(x, 4.46 - sag, z);
      group.add(bulb);
    }
  }

  // Grand 8-Candle Wrought-Iron Cathedral Chandelier suspended over the central hearth rug!
  const chandelier = new THREE.Group();
  chandelier.position.set(0.0, 4.65, -0.95);
  const chChain = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 2.55, 8), darkIronMat);
  chChain.position.y = 1.28;
  const chWheel = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.042, 10, 36), darkIronMat);
  chWheel.rotation.x = Math.PI / 2;
  chandelier.add(chChain, chWheel);

  const candleFlameMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe09a').multiplyScalar(1.9) });
  const candleFlames: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.12, 6), darkIronMat);
    spoke.rotation.z = Math.PI / 2;
    spoke.rotation.y = -a;
    spoke.position.set(Math.cos(a) * 0.56, 0.02, Math.sin(a) * 0.56);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.052, 0.05, 10), brassMat);
    cup.position.set(Math.cos(a) * 1.12, 0.05, Math.sin(a) * 1.12);
    const cWax = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.036, 0.24, 10),
      new THREE.MeshStandardMaterial({ color: '#f3ead9', roughness: 0.55 }),
    );
    cWax.position.set(Math.cos(a) * 1.12, 0.18, Math.sin(a) * 1.12);
    const cFlame = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.09, 8), candleFlameMat);
    cFlame.position.set(Math.cos(a) * 1.12, 0.34, Math.sin(a) * 1.12);
    candleFlames.push(cFlame);

    // Dangling faceted crystal teardrop prisms catching golden chandelier reflections!
    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.055, 0),
      new THREE.MeshPhysicalMaterial({
        color: '#fff6e2',
        roughness: 0.04,
        metalness: 0.12,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.82,
      }),
    );
    crystal.scale.set(0.65, 1.65, 0.65);
    crystal.position.set(Math.cos(a + 0.39) * 1.08, -0.14, Math.sin(a + 0.39) * 1.08);
    chandelier.add(spoke, cup, cWax, cFlame, crystal);
  }
  const chandelierLight = new THREE.PointLight('#ffd498', 0, 20.0 * S, 2.0);
  chandelierLight.position.set(0.0, 4.3, -0.95);
  lightsGroup.add(chandelierLight);
  group.add(chandelier);

  // 2. Grand Cathedral River-Stone Fireplace (North Center x = -0.85, z = -4.82) — ZERO coplanar overlap!
  const fireplace = new THREE.Group();
  fireplace.position.set(-0.85, 0, -4.82);

  const hearthBase = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.22, 1.32), slateTrimMat);
  hearthBase.position.set(0, 0.11, 0.18);
  fireplace.add(hearthBase);

  // Strictly non-overlapping tiers:
  // hearthBase [0..0.22], pillarL/R [0.22..1.72], headerStone [1.72..2.22], mantel [2.22..2.42], chimneyStack [2.42..7.18]
  const pillarMats = [slateTrimMat, slateTrimMat, slateTrimMat, slateTrimMat, stoneMat, stoneMat];
  const pillarL = new THREE.Mesh(createWorldTiledBox(0.68, 1.5, 0.9), pillarMats);
  pillarL.position.set(-1.02, 0.97, -0.02);
  const pillarR = new THREE.Mesh(createWorldTiledBox(0.68, 1.5, 0.9), pillarMats);
  pillarR.position.set(1.02, 0.97, -0.02);
  const headerStone = new THREE.Mesh(createWorldTiledBox(2.72, 0.5, 0.9), pillarMats);
  headerStone.position.set(0, 1.97, -0.02);
  const chimneyStack = new THREE.Mesh(createWorldTiledBox(2.26, 4.76, 0.8), pillarMats);
  chimneyStack.position.set(0, 4.8, -0.08);
  const fireboxBack = new THREE.Mesh(
    new THREE.BoxGeometry(1.34, 1.5, 0.14),
    new THREE.MeshStandardMaterial({ color: '#140d0a', roughness: 0.96 }),
  );
  fireboxBack.position.set(0, 0.97, -0.36);
  fireplace.add(pillarL, pillarR, headerStone, chimneyStack, fireboxBack);

  const mantel = new THREE.Mesh(new THREE.BoxGeometry(3.16, 0.2, 1.1), beamMat);
  mantel.position.set(0, 2.32, 0.06);
  fireplace.add(mantel);
  for (const cx of [-1.14, 1.14]) {
    const corbel = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 0.18), beamMat);
    corbel.position.set(cx, 2.07, 0.525);
    fireplace.add(corbel);
  }

  // Ornate Gilded-Frame Nordic Aurora Fjord Oil Painting + Brass Picture Light Sconce Above Mantel!
  const frameOuter = new THREE.Mesh(new THREE.BoxGeometry(1.66, 1.18, 0.08), brassMat);
  frameOuter.position.set(0, 3.48, 0.35);
  const frameInnerMat = new THREE.Mesh(
    new THREE.BoxGeometry(1.52, 1.04, 0.085),
    new THREE.MeshStandardMaterial({ color: '#2b1b0e', roughness: 0.72 }),
  );
  frameInnerMat.position.set(0, 3.48, 0.352);
  const canvasPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.42, 0.94),
    new THREE.MeshStandardMaterial({
      map: paintingPBR.map,
      normalMap: paintingPBR.normalMap,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughness: 0.9,
      metalness: 0.0,
    }),
  );
  canvasPlane.position.set(0, 3.48, 0.398);
  // Museum brass picture light bar crowning the painting
  const picLampBar = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.74, 10), brassMat);
  picLampBar.rotation.z = Math.PI / 2;
  picLampBar.position.set(0, 4.18, 0.56);
  const picLampArm = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.24, 8), brassMat);
  picLampArm.rotation.x = Math.PI / 2;
  picLampArm.position.set(0, 4.18, 0.44);
  const picLampLight = isMobile ? null : new THREE.PointLight('#ffda98', 0, 4.2 * S, 2.0);
  if (picLampLight) {
    picLampLight.position.set(-0.85, 4.02, -4.2);
    lightsGroup.add(picLampLight);
  }
  fireplace.add(frameOuter, frameInnerMat, canvasPlane, picLampBar, picLampArm);

  // Lush Sculpted Evergreen Pine-Sprig Mantel Garland (82 angled pine boughs + glossy holly berries + fairy lights!)
  const berryMat = new THREE.MeshStandardMaterial({ color: '#ba1c32', roughness: 0.22, metalness: 0.14 });
  for (let i = 0; i < 64; i += 1) {
    const t = i / 63;
    const gx = (t - 0.5) * 3.04;
    const sag = Math.sin(t * Math.PI) * 0.08;
    const sprig = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.24, 6), wreathMat);
    sprig.position.set(gx, 2.41 - sag * 0.42 + ((i % 3) - 1) * 0.032, 0.56 + ((i % 2) * 0.05));
    sprig.rotation.set(0.95 + (i % 3) * 0.22, (i * 1.1) % 6.28, (i % 2 === 0 ? 1 : -1) * 0.72);
    fireplace.add(sprig);
    if (i % 4 === 1) {
      const berry = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), berryMat);
      berry.position.set(gx + 0.02, 2.40 - sag * 0.35, 0.64);
      fireplace.add(berry);
    }
  }
  const mantelBulbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe09a').multiplyScalar(1.75) });
  for (let i = 0; i < 15; i += 1) {
    const bx = (i / 14 - 0.5) * 2.8;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), mantelBulbMat);
    bulb.position.set(bx, 2.38 - Math.sin((i / 14) * Math.PI) * 0.05, 0.67);
    fireplace.add(bulb);
  }

  interface InteractiveStocking {
    root: THREE.Group;
    hitMesh: THREE.Mesh;
    baseRotZ: number;
    bounce: number;
    sway: number;
    mouthLocalPos: THREE.Vector3;
  }
  const interactiveStockings: InteractiveStocking[] = [];
  (
    [
      [-0.92, knitCrimsonMat, 0.05],
      [-0.08, knitPineMat, -0.04],
      [0.78, knitCrimsonMat, 0.04],
    ] as Array<[number, THREE.Material, number]>
  ).forEach(([sx, mat, rot], idx) => {
    const st = createStocking(mat);
    st.position.set(sx, 2.28, 0.64);
    st.rotation.z = rot;

    const stHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.72, 0.34),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    stHit.position.set(0.04, -0.3, 0.02);
    stHit.layers.enable(1);
    stHit.userData = { pickType: 'stocking', realm: 'indoor', stockingIndex: idx };
    st.add(stHit);

    fireplace.add(st);
    interactiveStockings.push({
      root: st,
      hitMesh: stHit,
      baseRotZ: rot,
      bounce: 0,
      sway: 0,
      mouthLocalPos: new THREE.Vector3(sx, 2.28, 0.68),
    });
  });

  // Realistic Multi-Layer Metallic Foil Confetti, Curled Helical Streamers, Foil Stars & Golden Glitter Cannon!
  const createFoilShimmerTexture = (): THREE.CanvasTexture => {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    const grad = ctx.createLinearGradient(0, 0, 64, 64);
    grad.addColorStop(0.0, '#d8d8d8');
    grad.addColorStop(0.28, '#ffffff');
    grad.addColorStop(0.52, '#cfcfcf');
    grad.addColorStop(0.78, '#ffffff');
    grad.addColorStop(1.0, '#d2d2d2');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 90; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(180,180,180,0.16)';
      ctx.fillRect((i * 19) % 64, (i * 29) % 64, 3, 1);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  // 1. True 3D Helical Curled Serpentine Ribbon Geometry (graceful coiling satin-foil ribbon!)
  const createCurledStreamerGeometry = (): THREE.BufferGeometry => {
    const segs = 20;
    const width = 0.048;
    const length = 0.62;
    const radius = 0.056;
    const turns = 1.9;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (let i = 0; i <= segs; i += 1) {
      const t = i / segs;
      const y = (t - 0.5) * length;
      const ang = t * Math.PI * 2 * turns;
      // Gently widen coil slightly toward bottom tip like a real sprung curling ribbon
      const r = radius * (0.62 + 0.58 * Math.sin(t * Math.PI * 0.85 + 0.2));
      const cx = Math.cos(ang) * r;
      const cz = Math.sin(ang) * r;
      const halfW = width * 0.5 * (0.68 + 0.32 * Math.sin(t * Math.PI));
      const tx = -Math.sin(ang) * halfW * 0.48;
      const ty = halfW * 0.86;
      const tz = Math.cos(ang) * halfW * 0.48;

      positions.push(cx - tx, y - ty, cz - tz);
      positions.push(cx + tx, y + ty, cz + tz);
      uvs.push(0, t, 1, t);
    }
    for (let i = 0; i < segs; i += 1) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  };

  // 2. Curved Saddle-Cupped Metallic Mylar Confetti Flake (catches real specular glints as it flutters!)
  const createBentFoilFlakeGeometry = (): THREE.BufferGeometry => {
    const geo = new THREE.PlaneGeometry(0.068, 0.088, 3, 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = (x * x) * 9.5 - (y * y) * 4.5;
      pos.setZ(i, z);
    }
    geo.computeVertexNormals();
    return geo;
  };

  // 3. Stamped Metallic Foil 5-Point Star Confetti
  const createFoilStarGeometry = (): THREE.BufferGeometry => {
    const shape = new THREE.Shape();
    for (let i = 0; i < 10; i += 1) {
      const r = i % 2 === 0 ? 0.072 : 0.031;
      const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
      if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    shape.closePath();
    return new THREE.ShapeGeometry(shape);
  };

  const foilShimmerTex = createFoilShimmerTexture();
  const foilMat = new THREE.MeshPhysicalMaterial({
    map: foilShimmerTex,
    color: '#ffffff',
    emissive: '#382714',
    emissiveIntensity: 0.32,
    metalness: 0.68,
    roughness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.07,
    iridescence: 0.65,
    iridescenceIOR: 1.38,
    envMapIntensity: 2.1,
    side: THREE.DoubleSide,
  });

  interface ConfettiPiece {
    alive: boolean;
    kind: 'flake' | 'streamer' | 'star';
    meshIdx: number;
    age: number;
    life: number;
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    rx: number;
    ry: number;
    rz: number;
    vrx: number;
    vry: number;
    vrz: number;
    scale: number;
    flutterPhase: number;
    flutterFreq: number;
  }

  const FLAKE_MAX = 160;
  const STREAMER_MAX = 56;
  const STAR_MAX = 48;
  const CONFETTI_MAX = FLAKE_MAX + STREAMER_MAX + STAR_MAX;

  const flakeGeo = createBentFoilFlakeGeometry();
  const streamerGeo = createCurledStreamerGeometry();
  const starFoilGeo = createFoilStarGeometry();

  const flakeMesh = new THREE.InstancedMesh(flakeGeo, foilMat, FLAKE_MAX);
  const streamerMesh = new THREE.InstancedMesh(streamerGeo, foilMat, STREAMER_MAX);
  const starFoilMesh = new THREE.InstancedMesh(starFoilGeo, foilMat, STAR_MAX);
  flakeMesh.frustumCulled = false;
  streamerMesh.frustumCulled = false;
  starFoilMesh.frustumCulled = false;

  // Curated heirloom metallic holiday foil palette (champagne gold, crimson foil, rose gold, pearl silver, emerald)
  const foilPalette = [
    new THREE.Color('#f5cf6e'), // Champagne Gold
    new THREE.Color('#d4243b'), // Metallic Venetian Crimson
    new THREE.Color('#e8b24c'), // Antique Burnished Gold
    new THREE.Color('#f0a89b'), // Satin Rose Gold
    new THREE.Color('#faf2e1'), // Iridescent Pearl Ivory
    new THREE.Color('#258a62'), // Jewel Emerald Foil
  ];
  const starPalette = [
    new THREE.Color('#ffe082'),
    new THREE.Color('#f5c256'),
    new THREE.Color('#fff4d4'),
    new THREE.Color('#f2b4a0'),
  ];

  const confettiDummy = new THREE.Object3D();
  confettiDummy.scale.setScalar(0);
  confettiDummy.updateMatrix();
  for (let i = 0; i < FLAKE_MAX; i += 1) {
    flakeMesh.setMatrixAt(i, confettiDummy.matrix);
    flakeMesh.setColorAt(i, foilPalette[i % foilPalette.length]);
  }
  for (let i = 0; i < STREAMER_MAX; i += 1) {
    streamerMesh.setMatrixAt(i, confettiDummy.matrix);
    streamerMesh.setColorAt(i, foilPalette[i % foilPalette.length]);
  }
  for (let i = 0; i < STAR_MAX; i += 1) {
    starFoilMesh.setMatrixAt(i, confettiDummy.matrix);
    starFoilMesh.setColorAt(i, starPalette[i % starPalette.length]);
  }
  flakeMesh.instanceMatrix.needsUpdate = true;
  streamerMesh.instanceMatrix.needsUpdate = true;
  starFoilMesh.instanceMatrix.needsUpdate = true;
  if (flakeMesh.instanceColor) flakeMesh.instanceColor.needsUpdate = true;
  if (streamerMesh.instanceColor) streamerMesh.instanceColor.needsUpdate = true;
  if (starFoilMesh.instanceColor) starFoilMesh.instanceColor.needsUpdate = true;
  fireplace.add(flakeMesh, streamerMesh, starFoilMesh);

  const confettiPool: ConfettiPiece[] = [];
  for (let i = 0; i < FLAKE_MAX; i += 1) {
    confettiPool.push({
      alive: false, kind: 'flake', meshIdx: i, age: 0, life: 1,
      x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0,
      rx: 0, ry: 0, rz: 0, vrx: 0, vry: 0, vrz: 0,
      scale: 1, flutterPhase: Math.random() * Math.PI * 2, flutterFreq: 5.5 + Math.random() * 3.5,
    });
  }
  for (let i = 0; i < STREAMER_MAX; i += 1) {
    confettiPool.push({
      alive: false, kind: 'streamer', meshIdx: i, age: 0, life: 1,
      x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0,
      rx: 0, ry: 0, rz: 0, vrx: 0, vry: 0, vrz: 0,
      scale: 1, flutterPhase: Math.random() * Math.PI * 2, flutterFreq: 3.8 + Math.random() * 2.4,
    });
  }
  for (let i = 0; i < STAR_MAX; i += 1) {
    confettiPool.push({
      alive: false, kind: 'star', meshIdx: i, age: 0, life: 1,
      x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0,
      rx: 0, ry: 0, rz: 0, vrx: 0, vry: 0, vrz: 0,
      scale: 1, flutterPhase: Math.random() * Math.PI * 2, flutterFreq: 6.0 + Math.random() * 3.0,
    });
  }

  // 4. Fine Shimmering Golden Party-Popper Glitter Spark Dust (adds realistic celebratory sparkle cloud!)
  const GLITTER_MAX = 150;
  const glitterPos = new Float32Array(GLITTER_MAX * 3);
  const glitterVel = new Float32Array(GLITTER_MAX * 3);
  const glitterLife = new Float32Array(GLITTER_MAX);
  const glitterAge = new Float32Array(GLITTER_MAX);
  const glitterSize = new Float32Array(GLITTER_MAX);
  const glitterPhase = new Float32Array(GLITTER_MAX);
  for (let i = 0; i < GLITTER_MAX; i += 1) {
    glitterPos[i * 3 + 1] = -99;
    glitterAge[i] = 99;
    glitterLife[i] = 1;
    glitterSize[i] = 0;
    glitterPhase[i] = Math.random() * Math.PI * 2;
  }
  const glitterGeo = new THREE.BufferGeometry();
  const glitterPosAttr = new THREE.BufferAttribute(glitterPos, 3);
  const glitterSizeAttr = new THREE.BufferAttribute(glitterSize, 1);
  glitterGeo.setAttribute('position', glitterPosAttr);
  glitterGeo.setAttribute('aSize', glitterSizeAttr);
  glitterGeo.setAttribute('aPhase', new THREE.BufferAttribute(glitterPhase, 1));
  const glitterUniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    uWorldScale: { value: S },
  };
  const glitterMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: glitterUniforms,
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aPhase;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uWorldScale;
      varying float vSpark;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        // Rapid metallic glitter twinkle as micro-specks tumble in candlelight!
        vSpark = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(uTime * 16.0 + aPhase * 5.0), 2.5);
        gl_PointSize = min(aSize * uPixelRatio * (11.5 * uWorldScale / max(0.06, -mv.z)), 22.0 * uPixelRatio);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vSpark;
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        float r = length(p);
        if (r > 0.5) discard;
        float core = exp(-r * r * 36.0);
        float star = (exp(-abs(p.x) * 22.0) * exp(-abs(p.y) * 5.0) + exp(-abs(p.y) * 22.0) * exp(-abs(p.x) * 5.0)) * 0.55;
        vec3 gold = vec3(1.18, 0.90, 0.44);
        float a = clamp((core + star) * vSpark, 0.0, 1.0);
        gl_FragColor = vec4(gold * (core * 1.4 + star) * vSpark, a);
      }
    `,
  });
  const glitterPoints = new THREE.Points(glitterGeo, glitterMat);
  glitterPoints.frustumCulled = false;
  fireplace.add(glitterPoints);

  let flakeCursor = 0;
  let streamerCursor = 0;
  let starCursor = 0;
  let glitterCursor = 0;

  const spawnPiece = (p: ConfettiPiece, origin: THREE.Vector3, powerBoost: number, lifeMin: number, scaleRange: [number, number]) => {
    p.alive = true;
    p.age = 0;
    p.life = lifeMin + Math.random() * 1.6;
    p.x = origin.x + (Math.random() - 0.5) * 0.14;
    p.y = origin.y + 0.06;
    p.z = origin.z + (Math.random() - 0.5) * 0.08;

    const az = (Math.random() - 0.5) * 1.55;
    const speed = (2.6 + Math.random() * 2.9) * powerBoost;
    p.vx = Math.sin(az) * speed;
    p.vy = (2.9 + Math.random() * 2.8) * powerBoost;
    p.vz = (1.45 + Math.random() * 2.55) * powerBoost;

    p.rx = Math.random() * Math.PI * 2;
    p.ry = Math.random() * Math.PI * 2;
    p.rz = Math.random() * Math.PI * 2;
    const spin = p.kind === 'streamer' ? 7.5 : 13.5;
    p.vrx = (Math.random() - 0.5) * spin;
    p.vry = (Math.random() - 0.5) * spin;
    p.vrz = (Math.random() - 0.5) * (spin * 0.85);
    p.scale = scaleRange[0] + Math.random() * (scaleRange[1] - scaleRange[0]);
  };

  const launchStockingConfetti = (origin: THREE.Vector3) => {
    // 72 shimmering bent foil confetti flakes
    for (let k = 0; k < 72; k += 1) {
      const p = confettiPool[flakeCursor];
      flakeCursor = (flakeCursor + 1) % FLAKE_MAX;
      spawnPiece(p, origin, 1.0, 2.5, [0.78, 1.28]);
    }
    // 26 curled 3D helical metallic foil serpentine streamers
    for (let k = 0; k < 26; k += 1) {
      const p = confettiPool[FLAKE_MAX + streamerCursor];
      streamerCursor = (streamerCursor + 1) % STREAMER_MAX;
      spawnPiece(p, origin, 1.12, 2.7, [0.82, 1.34]);
    }
    // 22 stamped metallic gold 5-point foil stars
    for (let k = 0; k < 22; k += 1) {
      const p = confettiPool[FLAKE_MAX + STREAMER_MAX + starCursor];
      starCursor = (starCursor + 1) % STAR_MAX;
      spawnPiece(p, origin, 1.05, 2.6, [0.80, 1.25]);
    }
    // 85 glittering golden party-popper shimmer dust sparks!
    for (let k = 0; k < 85; k += 1) {
      const idx = glitterCursor;
      glitterCursor = (glitterCursor + 1) % GLITTER_MAX;
      glitterAge[idx] = 0;
      glitterLife[idx] = 1.4 + Math.random() * 1.5;
      glitterPos[idx * 3] = origin.x + (Math.random() - 0.5) * 0.14;
      glitterPos[idx * 3 + 1] = origin.y + 0.06;
      glitterPos[idx * 3 + 2] = origin.z + (Math.random() - 0.5) * 0.08;
      const az = (Math.random() - 0.5) * 1.55;
      const spd = 1.6 + Math.random() * 3.1;
      glitterVel[idx * 3] = Math.sin(az) * spd;
      glitterVel[idx * 3 + 1] = 2.2 + Math.random() * 3.1;
      glitterVel[idx * 3 + 2] = 1.2 + Math.random() * 2.6;
      glitterSize[idx] = 4.5 + Math.random() * 6.5;
    }
    glitterPosAttr.needsUpdate = true;
    glitterSizeAttr.needsUpdate = true;
  };

  // Miniature Collectible Snow Globe + Brass Taper Candles on Mantel
  const miniGlobe = new THREE.Group();
  miniGlobe.position.set(0, 2.42, 0.22);
  const miniBase = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.12, 16), beamMat);
  miniBase.position.y = 0.06;
  const miniRim = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.014, 8, 20), brassMat);
  miniRim.rotation.x = Math.PI / 2;
  miniRim.position.y = 0.12;
  const miniTree = new THREE.Mesh(
    new THREE.ConeGeometry(0.08, 0.18, 8),
    new THREE.MeshStandardMaterial({ color: '#1b4e3c', roughness: 0.75 }),
  );
  miniTree.position.y = 0.2;
  const miniGlass = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 20, 16),
    new THREE.MeshPhysicalMaterial({
      color: '#e5f2ff',
      transparent: true,
      opacity: 0.26,
      roughness: 0.06,
      clearcoat: 1,
      depthWrite: false,
    }),
  );
  miniGlass.position.y = 0.26;
  miniGlobe.add(miniBase, miniRim, miniTree, miniGlass);
  fireplace.add(miniGlobe);

  for (const cx of [-1.18, 1.18]) {
    const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.085, 0.14, 12), brassMat);
    holder.position.set(cx, 2.49, 0.16);
    const wax = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.035, 0.28, 12),
      new THREE.MeshStandardMaterial({ color: '#f3ead9', roughness: 0.55 }),
    );
    wax.position.set(cx, 2.7, 0.16);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.085, 8), candleFlameMat);
    flame.position.set(cx, 2.88, 0.16);
    candleFlames.push(flame);
    fireplace.add(holder, wax, flame);
  }

  // Birch Firewood Basket & Iron Poker Stand flanking the Hearth
  const basket = new THREE.Group();
  basket.position.set(-1.18, 0.22, 0.56);
  const wickerMat = new THREE.MeshStandardMaterial({ color: '#694427', roughness: 0.88 });
  const birchBarkMat = new THREE.MeshStandardMaterial({ color: '#dcd4c6', roughness: 0.85 });
  const basketTub = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.32, 12, 1, true), wickerMat);
  basketTub.position.y = 0.16;
  basket.add(basketTub);
  for (let l = 0; l < 5; l += 1) {
    const bLog = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.44, 8), birchBarkMat);
    bLog.position.set((l - 2) * 0.065, 0.28 + (l % 2) * 0.04, (l % 2 - 0.5) * 0.07);
    bLog.rotation.z = (l - 2) * 0.16;
    bLog.rotation.x = 0.18;
    basket.add(bLog);
  }
  fireplace.add(basket);

  const toolStand = new THREE.Group();
  toolStand.position.set(1.22, 0.22, 0.56);
  const standBase = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.04, 12), darkIronMat);
  const standRod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.82, 8), darkIronMat);
  standRod.position.y = 0.41;
  const poker = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.68, 6), brassMat);
  poker.position.set(-0.055, 0.4, 0.02);
  const tongs = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.68, 6), brassMat);
  tongs.position.set(0.055, 0.4, 0.02);
  toolStand.add(standBase, standRod, poker, tongs);
  fireplace.add(toolStand);

  // Grate, Charred Logs, Molten-Charcoal Bed, Dancing Flames & Embers
  for (let b = -2; b <= 2; b += 1) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.036, 0.52), darkIronMat);
    bar.position.set(b * 0.19, 0.29, 0.02);
    fireplace.add(bar);
  }
  const frontRail = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.046, 0.046), darkIronMat);
  frontRail.position.set(0, 0.34, 0.26);
  fireplace.add(frontRail);

  const logMat = new THREE.MeshStandardMaterial({
    color: '#22120b',
    emissive: '#c43408',
    emissiveIntensity: 0.65,
    roughness: 0.94,
  });
  const log1 = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.11, 0.88, 10), logMat);
  log1.rotation.z = Math.PI / 2 - 0.18;
  log1.rotation.y = 0.28;
  log1.position.set(-0.04, 0.42, -0.02);
  const log2 = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.105, 0.84, 10), logMat);
  log2.rotation.z = Math.PI / 2 + 0.22;
  log2.rotation.y = -0.35;
  log2.position.set(0.06, 0.48, 0.05);

  const coalUniforms = { uTime: { value: 0 }, uStoke: { value: 1.0 } };
  const coalMat = new THREE.ShaderMaterial({
    uniforms: coalUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uStoke;
      varying vec3 vPos;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
      }
      void main() {
        vec2 p = vPos.xz * 10.0;
        float n = noise(p) * 0.6 + noise(p * 2.3 + 4.1) * 0.4;
        float center = 1.0 - smoothstep(0.05, 0.48, length(vPos.xz));
        float pulse = 0.88 + 0.12 * sin(uTime * 1.6 + n * 4.0);
        float heat = smoothstep(0.32, 0.76, n + center * 0.45) * pulse * uStoke;
        vec3 col = mix(vec3(0.06, 0.04, 0.03), vec3(1.05, 0.22, 0.03), smoothstep(0.1, 0.55, heat));
        col = mix(col, vec3(1.65, 0.72, 0.16), smoothstep(0.62, 1.15, heat));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const coalBed = new THREE.Mesh(new THREE.SphereGeometry(0.45, 18, 12), coalMat);
  coalBed.scale.set(1.25, 0.24, 0.84);
  coalBed.position.set(0, 0.27, -0.02);
  fireplace.add(log1, log2, coalBed);

  const flameUniforms = { uTime: { value: 0 }, uStoke: { value: 1.0 } };
  const flameMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: flameUniforms,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uStoke;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        p.x += sin(uTime * 2.8 + p.y * 3.4 + p.x * 2.0) * 0.07 * uv.y * uStoke;
        p.y *= 0.88 + 0.16 * uStoke;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uStoke;
      varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
      }
      void main() {
        vec2 uv = vUv;
        float n = noise(vec2(uv.x * 4.2, uv.y * 4.6 - uTime * 2.8)) * 0.65 + noise(vec2(uv.x * 8.2 + 1.7, uv.y * 7.6 - uTime * 4.4)) * 0.35;
        float xDist = abs(uv.x - 0.5) * 2.0;
        float width = mix(0.92, 0.08, pow(uv.y, 0.82));
        float shape = smoothstep(width, width * 0.18, xDist + (n - 0.5) * 0.4);
        float mask = shape * smoothstep(0.0, 0.16, uv.y) * smoothstep(1.0, 0.18, uv.y);
        if (mask < 0.02) discard;
        vec3 col = mix(vec3(1.1, 0.22, 0.03), vec3(1.65, 0.72, 0.16), smoothstep(0.05, 0.55, mask + (1.0 - uv.y) * 0.35));
        col = mix(col, vec3(2.1, 1.78, 1.05), smoothstep(0.55, 0.95, mask * (1.15 - uv.y)));
        gl_FragColor = vec4(col * uStoke, mask * 0.88);
      }
    `,
  });
  const flamePlaneGeo = new THREE.PlaneGeometry(1.02, 1.15, 8, 12);
  for (const ang of [0, 0.52, -0.52]) {
    const fMesh = new THREE.Mesh(flamePlaneGeo, flameMat);
    fMesh.position.set(0, 0.78, -0.02);
    fMesh.rotation.y = ang;
    fireplace.add(fMesh);
  }

  const emberCount = 72;
  const emberPos = new Float32Array(emberCount * 3);
  const emberSeed = new Float32Array(emberCount);
  for (let i = 0; i < emberCount; i += 1) {
    emberPos[i * 3] = (Math.random() - 0.5) * 0.72;
    emberPos[i * 3 + 1] = 0.32;
    emberPos[i * 3 + 2] = (Math.random() - 0.5) * 0.35;
    emberSeed[i] = Math.random();
  }
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  emberGeo.setAttribute('aSeed', new THREE.BufferAttribute(emberSeed, 1));
  const emberUniforms = {
    uTime: { value: 0 },
    uStoke: { value: 1.0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    uWorldScale: { value: S },
  };
  const emberMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: emberUniforms,
    vertexShader: /* glsl */ `
      attribute float aSeed;
      uniform float uTime;
      uniform float uStoke;
      uniform float uPixelRatio;
      uniform float uWorldScale;
      varying float vLife;
      void main() {
        float life = fract(aSeed + uTime * (0.28 + fract(aSeed * 7.3) * 0.24));
        vLife = life;
        vec3 p = position;
        p.y += life * (1.35 * uStoke);
        p.x += sin(uTime * 2.2 + aSeed * 18.0) * 0.16 * life;
        p.z += cos(uTime * 1.9 + aSeed * 12.0) * 0.1 * life;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = min((2.6 + fract(aSeed * 5.1) * 3.0) * uPixelRatio * (11.0 * uWorldScale / max(0.05, -mv.z)), 13.0 * uPixelRatio);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vLife;
      void main() {
        float r = length(gl_PointCoord - 0.5);
        if (r > 0.5) discard;
        float glow = exp(-r * r * 18.0);
        float fade = smoothstep(0.0, 0.12, vLife) * smoothstep(1.0, 0.4, vLife);
        gl_FragColor = vec4(vec3(2.0, 0.96, 0.28) * glow, glow * fade);
      }
    `,
  });
  fireplace.add(new THREE.Points(emberGeo, emberMat));

  const hearthLight = new THREE.PointLight('#ff9a46', 0, 18.0 * S, 2.0);
  hearthLight.position.set(-0.85, 1.1, -3.87);
  lightsGroup.add(hearthLight);

  // Subtle warm tree-heart honey-gold light (desktop only, always in lightsGroup -> zero shader recompile!)
  const treeWarmLight = isMobile ? null : new THREE.PointLight('#ffb956', 0, 6.2 * S, 2.0);
  if (treeWarmLight) {
    treeWarmLight.position.set(-3.05, 1.75, -1.62);
    lightsGroup.add(treeWarmLight);
  }

  const fireplaceHit = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 1.4, 0.8),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  fireplaceHit.position.set(0, 0.9, 0.15);
  fireplaceHit.layers.enable(1);
  fireplaceHit.userData = { pickType: 'fireplace', realm: 'indoor' };
  fireplace.add(fireplaceHit);
  group.add(fireplace);

  // 3. Wide 3-Bay Panoramic Frosted Window + Cushioned Window Seat + Crimson Velvet Curtains!
  const windowGroup = new THREE.Group();
  windowGroup.position.set(3.35, 2.55, backZ);

  const frameW = 3.4;
  const frameH = 2.45;
  const sill = new THREE.Mesh(new THREE.BoxGeometry(frameW + 0.36, 0.14, 0.54), beamMat);
  sill.position.set(0, -frameH / 2 - 0.07, 0.06);
  const topTrim = new THREE.Mesh(new THREE.BoxGeometry(frameW + 0.32, 0.14, 0.4), beamMat);
  topTrim.position.set(0, frameH / 2 + 0.07, 0.02);
  const sideTrimL = new THREE.Mesh(new THREE.BoxGeometry(0.14, frameH, 0.4), beamMat);
  sideTrimL.position.set(-frameW / 2 - 0.07, 0, 0.02);
  const sideTrimR = sideTrimL.clone();
  sideTrimR.position.x = frameW / 2 + 0.07;

  const jambMat = new THREE.MeshStandardMaterial({ color: '#140c08', roughness: 0.94 });
  const jambL = new THREE.Mesh(new THREE.BoxGeometry(0.08, frameH, 1.0), jambMat);
  jambL.position.set(-frameW / 2 + 0.03, 0, -0.38);
  const jambR = jambL.clone();
  jambR.position.x = frameW / 2 - 0.03;
  const jambTop = new THREE.Mesh(new THREE.BoxGeometry(frameW, 0.08, 1.0), jambMat);
  jambTop.position.set(0, frameH / 2 - 0.03, -0.38);
  const jambBot = jambTop.clone();
  jambBot.position.y = -frameH / 2 + 0.03;

  // 3-Bay Panoramic Mullions (2 vertical posts + 2 horizontal bars)
  for (const mx of [-frameW / 6, frameW / 6]) {
    const mv = new THREE.Mesh(new THREE.BoxGeometry(0.07, frameH, 0.14), beamMat);
    mv.position.x = mx;
    windowGroup.add(mv);
  }
  for (const my of [-0.36, 0.36]) {
    const mh = new THREE.Mesh(new THREE.BoxGeometry(frameW, 0.06, 0.14), beamMat);
    mh.position.y = my;
    windowGroup.add(mh);
  }
  windowGroup.add(sill, topTrim, sideTrimL, sideTrimR, jambL, jambR, jambTop, jambBot);

  // Brass Curtain Rod & Draped Crimson Velvet Curtains
  const curtainRod = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, frameW + 1.25, 12), brassMat);
  curtainRod.rotation.z = Math.PI / 2;
  curtainRod.position.set(0, frameH / 2 + 0.24, 0.26);
  windowGroup.add(curtainRod);
  for (const fx of [-frameW / 2 - 0.64, frameW / 2 + 0.64]) {
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), brassMat);
    finial.position.set(fx, frameH / 2 + 0.24, 0.26);
    windowGroup.add(finial);
  }
  for (const side of [-1, 1]) {
    const cx = side * (frameW / 2 + 0.26);
    for (let fold = 0; fold < 3; fold += 1) {
      const drape = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.14, frameH + 0.9, 10),
        velvetRedMat,
      );
      drape.position.set(cx + side * fold * 0.095, -0.14, 0.22 + (fold % 2) * 0.035);
      drape.rotation.z = -side * 0.03;
      windowGroup.add(drape);
    }
    const tieback = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.026, 8, 16), brassMat);
    tieback.rotation.x = Math.PI / 2;
    tieback.position.set(cx + side * 0.08, -0.35, 0.25);
    windowGroup.add(tieback);
  }

  // Cushioned Window Bench tucked cleanly beneath the panoramic window
  const benchBase = new THREE.Mesh(new THREE.BoxGeometry(3.55, 0.72, 0.85), oakMat);
  benchBase.position.set(3.35, 0.36, backZ + 0.56);
  const benchCushion = new THREE.Mesh(
    new THREE.BoxGeometry(3.45, 0.16, 0.8),
    new THREE.MeshStandardMaterial({ color: '#1b4739', roughness: 0.88 }),
  );
  benchCushion.position.set(3.35, 0.8, backZ + 0.56);
  group.add(benchBase, benchCushion);

  const paneMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {},
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vec2 c = abs(vUv - 0.5) * 2.0;
        float corner = smoothstep(0.72, 1.4, length(c));
        float glint = smoothstep(0.42, 0.0, length(vUv - vec2(0.24, 0.78))) * 0.05;
        gl_FragColor = vec4(vec3(0.84, 0.93, 1.0), corner * 0.14 + glint);
      }
    `,
  });
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(frameW - 0.04, frameH - 0.04), paneMat);
  pane.position.z = -0.02;
  windowGroup.add(pane);

  // Close-range romantic falling flurries outside the 3-bay panoramic window
  const winSnowCount = 180;
  const winSnowPos = new Float32Array(winSnowCount * 3);
  const winSnowVel = new Float32Array(winSnowCount * 2);
  for (let i = 0; i < winSnowCount; i += 1) {
    winSnowPos[i * 3] = (Math.random() - 0.5) * 4.4;
    winSnowPos[i * 3 + 1] = (Math.random() - 0.5) * 3.0;
    winSnowPos[i * 3 + 2] = -1.2 - Math.random() * 1.8;
    winSnowVel[i * 2] = (Math.random() - 0.5) * 0.24;
    winSnowVel[i * 2 + 1] = -(0.35 + Math.random() * 0.42);
  }
  const winSnowGeo = new THREE.BufferGeometry();
  const winSnowAttr = new THREE.BufferAttribute(winSnowPos, 3);
  winSnowAttr.setUsage(THREE.DynamicDrawUsage);
  winSnowGeo.setAttribute('position', winSnowAttr);
  const winSnowMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uWorldScale: { value: S },
      uOpacity: { value: 0 },
    },
    vertexShader: /* glsl */ `
      uniform float uPixelRatio;
      uniform float uWorldScale;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = min(4.2 * uPixelRatio * (10.0 * uWorldScale / max(0.05, -mv.z)), 14.0 * uPixelRatio);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      void main() {
        if (uOpacity <= 0.01) discard;
        float r = length(gl_PointCoord - 0.5);
        if (r > 0.5) discard;
        float a = smoothstep(0.5, 0.05, r) * uOpacity;
        gl_FragColor = vec4(vec3(0.92, 0.96, 1.0) * a, a * 0.85);
      }
    `,
  });
  windowGroup.add(new THREE.Points(winSnowGeo, winSnowMat));

  const windowMoonLight = new THREE.PointLight('#74d8cc', 3.1 * S2, 11.5 * S, 2.0);
  windowMoonLight.position.set(0, 0.35, 1.9);
  windowGroup.add(windowMoonLight);

  // Subtle Volumetric Aurora-Moonlight Light Shaft streaming diagonally from the Conservatory Window!
  const rayUniforms = { uTime: { value: 0 }, uOpacity: { value: 0 }, uBoost: { value: 0 } };
  const rayMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: rayUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      uniform float uBoost;
      varying vec2 vUv;
      void main() {
        if (uOpacity <= 0.01) discard;
        float edgeX = smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.75, vUv.x);
        float fadeY = smoothstep(0.0, 0.3, vUv.y) * pow(vUv.y, 1.35);
        float rib = 0.78 + 0.22 * sin(vUv.x * 9.0 + uTime * 0.55);
        vec3 auroraTint = mix(vec3(0.45, 0.85, 0.82), vec3(0.75, 0.90, 1.0), vUv.y);
        float alpha = edgeX * fadeY * rib * (0.075 + uBoost * 0.07) * uOpacity;
        gl_FragColor = vec4(auroraTint * alpha, alpha);
      }
    `,
  });
  const rayShaft = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 4.8), rayMat);
  rayShaft.position.set(-0.2, -0.75, 1.95);
  rayShaft.rotation.x = -0.68;
  rayShaft.rotation.y = -0.18;
  windowGroup.add(rayShaft);

  // Swirling Live Northern Lights Curtain visible right outside the panoramic window glass!
  const winAuroraUniforms = { uTime: { value: 0 }, uOpacity: { value: 0 }, uBoost: { value: 0 } };
  const winAuroraMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: winAuroraUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      uniform float uBoost;
      varying vec2 vUv;
      void main() {
        if (uOpacity <= 0.01) discard;
        float w1 = sin(vUv.x * 6.5 + uTime * 0.45) * 0.14;
        float w2 = cos(vUv.x * 11.0 - uTime * 0.35) * 0.07;
        float ribbon = exp(-pow((vUv.y - 0.62 - w1 - w2) * 4.2, 2.0));
        float ribbon2 = exp(-pow((vUv.y - 0.76 + w1 * 0.8) * 5.0, 2.0));
        float rays = 0.65 + 0.35 * sin(vUv.x * 26.0 + uTime * 0.9);
        vec3 col = vec3(0.24, 0.96, 0.76) * ribbon * rays + vec3(0.38, 0.62, 1.0) * ribbon2 * 0.75;
        float a = clamp((ribbon + ribbon2 * 0.6) * (0.48 + uBoost * 0.42), 0.0, 0.9) * uOpacity * smoothstep(0.18, 0.55, vUv.y);
        gl_FragColor = vec4(col * a, a);
      }
    `,
  });
  const winAuroraPlane = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.7), winAuroraMat);
  winAuroraPlane.position.set(0, 0.15, -2.5);
  windowGroup.add(winAuroraPlane);

  const windowPortalHit = new THREE.Mesh(
    new THREE.PlaneGeometry(frameW, frameH),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  windowPortalHit.position.z = 0.08;
  windowPortalHit.layers.enable(1);
  windowPortalHit.userData = { pickType: 'exit-cabin', realm: 'indoor' };
  windowGroup.add(windowPortalHit);
  group.add(windowGroup);

  // 4. West Zone: Towering 4.15m Parlor Christmas Tree + Circling Interactive Steam Train + Upright Piano!
  const tree = createChristmasTree({
    height: 4.15,
    baseRadius: 1.24,
    snowAmount: 0.0,
    bulbCount: 128,
    realm: 'indoor',
    worldScale: S,
    mobileOptimized: isMobile,
  });
  tree.group.position.set(-3.55, 0.0, -2.35);
  group.add(tree.group);

  const ornaments = createOrnamentManager('indoor', 1.38, S);
  ornaments.group.position.copy(tree.group.position);
  group.add(ornaments.group);

  const starterSpecs: Array<[number, number, 'crimson' | 'gold' | 'pearl' | 'sapphire' | 'rose']> = [
    [0.2, 0.3, 'crimson'],
    [0.28, 1.8, 'gold'],
    [0.36, 3.3, 'pearl'],
    [0.44, 4.9, 'crimson'],
    [0.52, 0.95, 'sapphire'],
    [0.6, 2.4, 'gold'],
    [0.68, 4.0, 'rose'],
    [0.76, 5.5, 'pearl'],
    [0.83, 1.6, 'crimson'],
    [0.88, 3.5, 'gold'],
  ];
  for (const [normH, angle, color] of starterSpecs) {
    const y = 0.8 + normH * 2.88;
    const r = 1.24 * (1 - normH * 0.84) * 0.97;
    ornaments.addOrnament(new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r), color, false, false);
  }

  const gifts = createGiftBoxCollection('indoor', [
    { position: [-2.75, 0.025, -1.6], size: [0.48, 0.36, 0.44], rotationY: 0.28, wrapColor: '#8e2234', ribbonColor: '#dfb872' },
    { position: [-3.42, 0.025, -1.3], size: [0.42, 0.44, 0.42], rotationY: -0.35, wrapColor: '#1b473a', ribbonColor: '#e5c689' },
    { position: [-4.15, 0.025, -1.55], size: [0.50, 0.32, 0.40], rotationY: 0.45, wrapColor: '#d9ccb6', ribbonColor: '#9b2436' },
    { position: [-2.95, 0.025, -2.95], size: [0.40, 0.34, 0.40], rotationY: 0.12, wrapColor: '#24476e', ribbonColor: '#dfb872' },
    { position: [-4.18, 0.025, -2.75], size: [0.40, 0.38, 0.36], rotationY: -0.2, wrapColor: '#8d5932', ribbonColor: '#f0d8a8' },
    { position: [-3.58, 0.025, -3.28], size: [0.44, 0.30, 0.38], rotationY: 0.5, wrapColor: '#7a1c2b', ribbonColor: '#f0d8a8' },
    { position: [-2.52, 0.025, -2.28], size: [0.38, 0.28, 0.36], rotationY: -0.42, wrapColor: '#7a1c2b', ribbonColor: '#e0bc74' },
    { position: [-4.52, 0.025, -2.18], size: [0.44, 0.26, 0.40], rotationY: 0.22, wrapColor: '#1a4235', ribbonColor: '#dfb872' },
  ]);
  group.add(gifts.group);

  const { trackGroup, trainPivot, trainHit } = createToyTrainTrack(1.52, brassMat);
  trackGroup.position.set(-3.55, 0.032, -2.35);
  group.add(trackGroup);

  // Interactive Mahogany Upright Christmas Piano along the West Wall!
  const piano = createUprightPiano(brassMat);
  piano.group.position.set(-6.05, 0.0, 1.55);
  piano.group.rotation.y = Math.PI / 2 - 0.1;
  group.add(piano.group);

  // 5. East Lounge Zone: Wingback Armchair, Chesterfield Sofa, Interactive Brass Gramophone, Brass Telescope & Bookshelf!
  const armchair = createWingbackArmchair(oakMat, velvetGreenMat);
  armchair.position.set(1.65, 0.0, -2.75);
  armchair.rotation.y = -0.58;
  armchair.scale.setScalar(1.06);
  group.add(armchair);

  const sofa = createChesterfieldSofa(oakMat, velvetRedMat);
  sofa.position.set(4.85, 0.0, -0.35);
  sofa.rotation.y = -Math.PI / 2 + 0.18;
  group.add(sofa);

  const gramophone = createVintageGramophone(oakMat, brassMat);
  gramophone.group.position.set(5.45, 0.0, -3.15);
  gramophone.group.rotation.y = -0.82;
  group.add(gramophone.group);

  const bookshelf = createBookshelfWithNutcracker(oakMat, brassMat);
  bookshelf.group.position.set(6.15, 0.0, 2.35);
  bookshelf.group.rotation.y = -Math.PI / 2;
  group.add(bookshelf.group);

  // Original Cozy Hearth Companion: Sleepy White Arctic Snow Fox curled on a sheepskin rug by the fire!
  const snowFox = createSleepySnowFox();
  snowFox.group.position.set(-0.75, 0.032, -2.65);
  snowFox.group.rotation.y = 0.28;
  group.add(snowFox.group);

  // Original Observatory Accent: Antique Brass Stargazing Telescope aimed at the Aurora Conservatory Window!
  const telescope = createBrassTelescope(oakMat, brassMat);
  telescope.group.position.set(4.25, 0.0, -3.65);
  telescope.group.rotation.y = 0.34;
  group.add(telescope.group);

  // Soft Grounding Contact AO Shadows tucked cleanly under every major furniture piece!
  addContactShadow(-3.55, -2.35, 3.2, 3.2); // Christmas tree & gifts
  addContactShadow(1.65, -2.6, 1.9, 2.2);   // Wingback armchair & ottoman
  addContactShadow(4.85, -0.35, 1.9, 3.2);  // Chesterfield sofa
  addContactShadow(1.95, 0.45, 2.3, 1.5);   // Reading & cocoa table
  addContactShadow(-6.05, 1.55, 1.6, 2.5);  // Mahogany upright piano
  addContactShadow(5.45, -3.15, 1.4, 1.4);  // Brass gramophone cabinet
  addContactShadow(6.15, 2.35, 1.2, 2.6);   // Timber bookshelf
  addContactShadow(-0.75, -2.65, 2.1, 1.6); // Arctic snow fox & sheepskin rug

  // 6. Interactive Hearthside Oak Reading & Tea Table: Wax-Sealed Letter, Toggleable Banker Lamp, Steaming Cocoa & Cookies!
  const desk = new THREE.Group();
  desk.position.set(1.95, 0, 0.45);
  desk.rotation.y = -0.36;

  const tabletop = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.09, 0.96), oakMat);
  tabletop.position.y = 0.9;
  desk.add(tabletop);

  const runner = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.014, 0.98),
    new THREE.MeshStandardMaterial({ color: '#ece2d0', roughness: 0.88 }),
  );
  runner.position.set(-0.08, 0.952, 0);
  desk.add(runner);

  for (const [lx, lz] of [
    [-0.74, -0.38],
    [0.74, -0.38],
    [-0.74, 0.38],
    [0.74, 0.38],
  ]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.036, 0.88, 10), oakMat);
    leg.position.set(lx, 0.44, lz);
    desk.add(leg);
  }

  // Clickable Crimson Wax-Sealed Keepsake Envelope + Feather Quill
  const envGroup = new THREE.Group();
  envGroup.position.set(-0.08, 0.968, 0.12);
  envGroup.rotation.y = 0.12;
  const envelopeMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.48, 0.024, 0.33),
    new THREE.MeshStandardMaterial({ color: '#f5ede0', roughness: 0.7 }),
  );
  const sealMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.056, 0.018, 16),
    new THREE.MeshStandardMaterial({ color: '#9e2a3b', emissive: '#4d0e17', emissiveIntensity: 0.35, roughness: 0.34 }),
  );
  sealMesh.position.set(0, 0.016, 0.01);
  envGroup.add(envelopeMesh, sealMesh);

  const letterHit = new THREE.Mesh(
    new THREE.BoxGeometry(0.66, 0.28, 0.48),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  letterHit.position.y = 0.08;
  letterHit.layers.enable(1);
  letterHit.userData = { pickType: 'open-letter', realm: 'indoor' };
  envGroup.add(letterHit);
  desk.add(envGroup);

  const inkwell = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.046, 0.068, 12), brassMat);
  inkwell.position.set(0.28, 0.98, 0.14);
  const quillShaft = new THREE.Mesh(
    new THREE.ConeGeometry(0.014, 0.28, 6),
    new THREE.MeshStandardMaterial({ color: '#f4eee2', roughness: 0.65 }),
  );
  quillShaft.position.set(0.32, 1.12, 0.11);
  quillShaft.rotation.z = -0.35;
  desk.add(inkwell, quillShaft);

  // Plate of Gingerbread Cookies
  const plate = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.14, 0.024, 18),
    new THREE.MeshStandardMaterial({ color: '#f2ece2', roughness: 0.3 }),
  );
  plate.position.set(-0.54, 0.96, 0.18);
  const cookieMat = new THREE.MeshStandardMaterial({ color: '#8f5228', roughness: 0.82 });
  for (const [cx, cz] of [
    [-0.055, -0.02],
    [0.055, 0.03],
    [0.0, -0.065],
  ]) {
    const cookie = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.018, 10), cookieMat);
    cookie.position.set(-0.54 + cx, 0.985, 0.18 + cz);
    desk.add(cookie);
  }
  desk.add(plate);

  // Interactive Steaming Marshmallow Hot Cocoa Mug (Click to swirl warm steam clouds!)
  const cocoaGroup = new THREE.Group();
  cocoaGroup.position.set(-0.56, 0.95, -0.2);
  const mugMat = new THREE.MeshStandardMaterial({ color: '#822234', roughness: 0.32 });
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.072, 0.155, 16), mugMat);
  mug.position.y = 0.078;
  const cocoaTop = new THREE.Mesh(
    new THREE.CircleGeometry(0.074, 14),
    new THREE.MeshStandardMaterial({ color: '#3b2114', roughness: 0.25 }),
  );
  cocoaTop.rotation.x = -Math.PI / 2;
  cocoaTop.position.y = 0.148;
  const mugHandle = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.013, 8, 16), mugMat);
  mugHandle.position.set(-0.082, 0.078, 0);
  cocoaGroup.add(mug, cocoaTop, mugHandle);

  const mallowMat = new THREE.MeshStandardMaterial({ color: '#faf6ef', roughness: 0.85 });
  const mallowGroup = new THREE.Group();
  for (const [mx, mz] of [
    [-0.024, -0.018],
    [0.025, 0.018],
    [-0.005, 0.03],
  ]) {
    const mallow = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.02, 8), mallowMat);
    mallow.position.set(mx, 0.156, mz);
    mallowGroup.add(mallow);
  }
  cocoaGroup.add(mallowGroup);

  // Rising GLSL Hot Cocoa Steam Wisps (monotonic integrated phase -> NEVER jumps, reverses, or flickers on click!)
  const steamCount = 34;
  const steamPos = new Float32Array(steamCount * 3);
  const steamSeed = new Float32Array(steamCount);
  const steamDrift = new Float32Array(steamCount);
  for (let i = 0; i < steamCount; i += 1) {
    const angle = (i / steamCount) * Math.PI * 2 * 3.0;
    const rad = 0.008 + ((i * 7) % 10) * 0.0038;
    steamPos[i * 3] = Math.cos(angle) * rad;
    steamPos[i * 3 + 1] = 0.175;
    steamPos[i * 3 + 2] = Math.sin(angle) * rad;
    steamSeed[i] = i / steamCount;
    steamDrift[i] = angle;
  }
  const steamGeo = new THREE.BufferGeometry();
  steamGeo.setAttribute('position', new THREE.BufferAttribute(steamPos, 3));
  steamGeo.setAttribute('aSeed', new THREE.BufferAttribute(steamSeed, 1));
  steamGeo.setAttribute('aDrift', new THREE.BufferAttribute(steamDrift, 1));
  const steamUniforms = {
    uPhase: { value: 0 },
    uSwirlPhase: { value: 0 },
    uSwirl: { value: 0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    uWorldScale: { value: S },
  };
  const steamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: steamUniforms,
    vertexShader: /* glsl */ `
      attribute float aSeed;
      attribute float aDrift;
      uniform float uPhase;
      uniform float uSwirlPhase;
      uniform float uSwirl;
      uniform float uPixelRatio;
      uniform float uWorldScale;
      varying float vLife;
      varying float vSwirl;
      void main() {
        // Strictly monotonic phase prevents backward teleporting when boost rises or decays!
        float life = fract(aSeed + uPhase);
        vLife = life;
        vSwirl = uSwirl;
        vec3 p = position;
        float height = mix(0.46, 0.78, uSwirl);
        p.y += life * height;
        // Soft natural curling wisp trajectory; expands gracefully into a fragrant spiral when tapped!
        float curlRadius = (0.032 + uSwirl * 0.068) * pow(life, 0.85);
        float curlAngle = aDrift + life * (4.4 + uSwirl * 2.8) + uSwirlPhase;
        p.x += sin(curlAngle) * curlRadius;
        p.z += cos(curlAngle * 0.88 + 0.7) * curlRadius * 0.85;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float basePt = mix(9.0, 12.5, uSwirl) + life * mix(16.0, 22.0, uSwirl);
        gl_PointSize = min(basePt * uPixelRatio * (5.5 * uWorldScale / max(0.05, -mv.z)), 28.0 * uPixelRatio);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vLife;
      varying float vSwirl;
      void main() {
        float r = length(gl_PointCoord - 0.5);
        if (r > 0.5) discard;
        // Ultra-soft feathery steam cloud puff (zero hard dots!)
        float puff = pow(smoothstep(0.5, 0.02, r), 1.65);
        float fade = smoothstep(0.0, 0.18, vLife) * smoothstep(1.0, 0.25, vLife);
        float alpha = puff * fade * mix(0.18, 0.31, vSwirl);
        gl_FragColor = vec4(vec3(0.97, 0.94, 0.90), alpha);
      }
    `,
  });
  cocoaGroup.add(new THREE.Points(steamGeo, steamMat));

  const cocoaHit = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 0.36, 10),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  cocoaHit.position.y = 0.16;
  cocoaHit.layers.enable(1);
  cocoaHit.userData = { pickType: 'cocoa', realm: 'indoor' };
  cocoaGroup.add(cocoaHit);
  desk.add(cocoaGroup);

  // Interactive Toggleable Emerald-Glass Brass Banker's Lamp!
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.125, 0.05, 16), brassMat);
  lampBase.position.set(0.56, 0.96, -0.2);
  const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.38, 10), brassMat);
  lampStem.position.set(0.56, 1.17, -0.2);
  const lampShadeMat = new THREE.MeshStandardMaterial({
    color: '#185e43',
    emissive: '#227a52',
    emissiveIntensity: 0.65,
    roughness: 0.22,
    side: THREE.DoubleSide,
  });
  const lampShade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.088, 0.14, 0.28, 14, 1, false, 0, Math.PI),
    lampShadeMat,
  );
  lampShade.rotation.z = Math.PI / 2;
  lampShade.rotation.y = 0.45;
  lampShade.position.set(0.52, 1.38, -0.18);
  const lampBulbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffdf9b').multiplyScalar(1.85) });
  const lampBulb = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), lampBulbMat);
  lampBulb.position.set(0.52, 1.34, -0.18);
  const deskLampLight = new THREE.PointLight('#ffca7a', 0, 5.8 * S, 2.0);
  deskLampLight.position.set(2.39, 1.28, 0.47);
  lightsGroup.add(deskLampLight);

  const lampHit = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.24, 0.6, 10),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  lampHit.position.set(0.54, 1.22, -0.18);
  lampHit.layers.enable(1);
  lampHit.userData = { pickType: 'lamp', realm: 'indoor' };
  desk.add(lampBase, lampStem, lampShade, lampBulb, lampHit);
  group.add(desk);

  // 7. South Wall Details (Revealed during full 360° indoor exploration!): Pendulum Wall Clock & Winter Coat Rack
  const wallClock = createPendulumClock(oakMat, brassMat);
  wallClock.group.position.set(-3.65, 1.55, frontZ - 0.24);
  wallClock.group.rotation.y = Math.PI;
  group.add(wallClock.group);

  // Rustic wooden coat stand with red knit winter scarf beside front door
  const coatStand = new THREE.Group();
  coatStand.position.set(3.25, 0, frontZ - 0.95);
  const cPole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 2.25, 10), oakMat);
  cPole.position.y = 1.12;
  const cBase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.08, 12), oakMat);
  cBase.position.y = 0.04;
  const scarf = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.85, 0.14), velvetRedMat);
  scarf.position.set(0.12, 1.58, 0.05);
  scarf.rotation.z = -0.14;
  coatStand.add(cPole, cBase, scarf);
  group.add(coatStand);

  // 8. Floating Warm Candlelight Dust Motes across the Grand Vaulted Hall
  const moteCount = 96;
  const motePos = new Float32Array(moteCount * 3);
  const moteSeed = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i += 1) {
    motePos[i * 3] = (Math.random() - 0.5) * 11.2;
    motePos[i * 3 + 1] = 0.5 + Math.random() * 5.2;
    motePos[i * 3 + 2] = (Math.random() - 0.5) * 9.2;
    moteSeed[i] = Math.random() * Math.PI * 2;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  moteGeo.setAttribute('aSeed', new THREE.BufferAttribute(moteSeed, 1));
  const moteUniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    uWorldScale: { value: S },
    uOpacity: { value: 0 },
  };
  const moteMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: moteUniforms,
    vertexShader: /* glsl */ `
      attribute float aSeed;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uWorldScale;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        p.y += sin(uTime * 0.35 + aSeed) * 0.2;
        p.x += cos(uTime * 0.28 + aSeed * 1.4) * 0.18;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = min((2.2 + fract(aSeed * 2.7) * 2.0) * uPixelRatio * (11.0 * uWorldScale / max(0.05, -mv.z)), 11.0 * uPixelRatio);
        vAlpha = 0.24 + 0.14 * sin(uTime * 0.9 + aSeed * 2.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying float vAlpha;
      void main() {
        if (uOpacity <= 0.01) discard;
        float r = length(gl_PointCoord - 0.5);
        if (r > 0.5) discard;
        float soft = smoothstep(0.5, 0.0, r);
        gl_FragColor = vec4(vec3(1.05, 0.85, 0.52) * soft, soft * vAlpha * uOpacity);
      }
    `,
  });
  group.add(new THREE.Points(moteGeo, moteMat));

  const parlorFill = new THREE.HemisphereLight('#ffe0b8', '#3c2317', 0.0);
  lightsGroup.add(parlorFill);

  // Two antique brass wall sconces illuminating the West (piano/clock) & East (sofa/bookshelf/Nutcracker) wings
  const buildWallSconce = (x: number, y: number, z: number, facingSign: number) => {
    const sc = new THREE.Group();
    sc.position.set(x, y, z);
    const backplate = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.05, 12), brassMat);
    backplate.rotation.z = Math.PI / 2;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.04), brassMat);
    arm.position.set(facingSign * 0.12, -0.02, 0);
    const shade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.15, 0.22, 12),
      new THREE.MeshStandardMaterial({
        color: '#fff2d2',
        emissive: '#ffbe66',
        emissiveIntensity: 1.45,
        roughness: 0.35,
      }),
    );
    shade.position.set(facingSign * 0.22, 0.08, 0);
    sc.add(backplate, arm, shade);
    group.add(sc);
    if (isMobile) return null;
    const sconceLight = new THREE.PointLight('#ffbd72', 0, 8.8 * S, 2.0);
    sconceLight.position.set(x + facingSign * 0.55, y + 0.12, z);
    lightsGroup.add(sconceLight);
    return sconceLight;
  };
  const westSconceLight = buildWallSconce(-6.86, 2.95, 0.35, 1);
  const eastSconceLight = buildWallSconce(6.86, 2.95, 0.55, -1);

  // Interactive animation states
  let fireStoke = 1.0;
  let windowStorm = 0.2;
  let miniGlobeWobble = 0;
  let trainAngle = 0;
  let trainBoost = 0;
  let deskLampOn = true;
  let cocoaSwirlTarget = 0;
  let cocoaSwirl = 0;
  let cocoaSteamPhase = 0;
  let cocoaSwirlPhase = 0;
  let pianoAnim = 0;
  let pianoChordIdx = 0;
  let nutcrackerAnim = 0;
  let gramophonePulse = 0;
  let clockSwingBoost = 0;
  let foxHappyAnim = 0;
  let telescopeAnim = 0;
  let auroraBoost = 0;
  let interiorMix = 0;

  return {
    group: rootGroup,
    visualGroup: group,
    tree,
    ornaments,
    gifts,
    windowPortalHit,
    letterHit,
    fireplaceHit,
    setVisualVisible(visible: boolean) {
      group.visible = visible;
    },
    setInteriorMix(mix: number) {
      interiorMix = THREE.MathUtils.clamp(mix, 0, 1);
      // On mobile, boost hemisphere fill + chandelier so omitting 3 auxiliary PointLights keeps identical rich warmth at 2x fragment speed!
      parlorFill.intensity = (isMobile ? 1.92 : 1.45) * interiorMix;
      moteUniforms.uOpacity.value = interiorMix;
      winSnowMat.uniforms.uOpacity.value = interiorMix;
      rayUniforms.uOpacity.value = interiorMix;
      winAuroraUniforms.uOpacity.value = interiorMix;
      chandelierLight.intensity = (isMobile ? 8.2 : 6.6) * S2 * interiorMix;
      hearthLight.intensity = 7.2 * fireStoke * S2 * interiorMix;
      if (treeWarmLight) treeWarmLight.intensity = 3.2 * S2 * interiorMix;
      if (picLampLight) picLampLight.intensity = 2.0 * S2 * interiorMix;
      if (westSconceLight) westSconceLight.intensity = 4.2 * S2 * interiorMix;
      if (eastSconceLight) eastSconceLight.intensity = 4.2 * S2 * interiorMix;
      deskLampLight.intensity = deskLampOn ? 2.8 * S2 * interiorMix : 0;
    },
    stokeFire() {
      fireStoke = Math.min(1.65, fireStoke + 0.55);
    },
    popStocking(stockingIndex: number) {
      const target = interactiveStockings[stockingIndex] ?? interactiveStockings[0];
      if (!target) return;
      target.bounce = 1.0;
      target.sway = 1.0;
      launchStockingConfetti(target.mouthLocalPos);
    },
    boostTrain() {
      trainBoost = Math.min(2.6, trainBoost + 1.8);
    },
    toggleDeskLamp(): boolean {
      deskLampOn = !deskLampOn;
      deskLampLight.intensity = deskLampOn ? 2.4 * S2 * interiorMix : 0;
      lampShadeMat.emissiveIntensity = deskLampOn ? 0.65 : 0.05;
      lampBulbMat.color.set(deskLampOn ? '#ffdf9b' : '#4a4337').multiplyScalar(deskLampOn ? 1.85 : 1.0);
      return deskLampOn;
    },
    swirlCocoaSteam() {
      cocoaSwirlTarget = 1.0;
    },
    playPianoAnim(): number {
      pianoAnim = 1.0;
      return pianoChordIdx++;
    },
    saluteNutcracker() {
      nutcrackerAnim = 1.0;
    },
    spinGramophone() {
      gramophonePulse = 1.0;
    },
    chimeClock() {
      clockSwingBoost = 1.0;
    },
    petSnowFox() {
      foxHappyAnim = 1.0;
    },
    aimTelescope() {
      telescopeAnim = 1.0;
      auroraBoost = 1.0;
    },
    shakeWindowSnow(strength = 1.0) {
      windowStorm = Math.min(3.5, windowStorm + 2.2 * strength);
      miniGlobeWobble = Math.min(1.0, miniGlobeWobble + 0.85 * strength);
      ornaments.jiggleAll(0.6 * strength);
    },
    getPickables() {
      return [
        ...interactiveStockings.map((s) => s.hitMesh),
        snowFox.hitMesh,
        telescope.hitMesh,
        trainHit,
        lampHit,
        cocoaHit,
        gramophone.hitMesh,
        piano.hitMesh,
        bookshelf.nutcrackerHit,
        wallClock.hitMesh,
        windowPortalHit,
        letterHit,
        fireplaceHit,
        tree.starHitMesh,
        ...ornaments.getPickables(),
        ...gifts.getPickables(),
        tree.surfaceProxy,
      ];
    },
    update(elapsed: number, dt: number, musicPlaying: boolean) {
      const safeDt = Math.min(dt, 0.05);

      flameUniforms.uTime.value = elapsed;
      coalUniforms.uTime.value = elapsed;
      emberUniforms.uTime.value = elapsed;
      moteUniforms.uTime.value = elapsed;
      rayUniforms.uTime.value = elapsed;
      winAuroraUniforms.uTime.value = elapsed;

      auroraBoost = Math.max(0, auroraBoost - safeDt * 0.25);
      rayUniforms.uBoost.value = auroraBoost;
      winAuroraUniforms.uBoost.value = auroraBoost;

      // Sleepy Arctic Snow Fox breathing & happy tail-wag / head-tilt when petted!
      if (foxHappyAnim > 0.005) {
        foxHappyAnim *= Math.exp(-safeDt * 1.9);
        snowFox.headGroup.rotation.z = Math.sin(elapsed * 9.5) * foxHappyAnim * 0.22;
        snowFox.tailGroup.rotation.y = Math.sin(elapsed * 14.0) * foxHappyAnim * 0.32;
      } else {
        snowFox.headGroup.rotation.z = Math.sin(elapsed * 1.1) * 0.03;
        snowFox.tailGroup.rotation.y = Math.sin(elapsed * 0.9) * 0.025;
      }

      // Brass Stargazing Telescope gentle sweep when clicked
      if (telescopeAnim > 0.005) {
        telescopeAnim *= Math.exp(-safeDt * 1.6);
        telescope.tubePivot.rotation.y = Math.sin(telescopeAnim * Math.PI * 2) * 0.28 * telescopeAnim;
        telescope.tubePivot.rotation.x = 0.36 + Math.sin(telescopeAnim * Math.PI) * 0.16;
      } else {
        telescope.tubePivot.rotation.y = 0;
        telescope.tubePivot.rotation.x = 0.36;
      }

      fireStoke += (1.0 - fireStoke) * Math.min(1, safeDt * 0.65);
      flameUniforms.uStoke.value = fireStoke;
      coalUniforms.uStoke.value = fireStoke;
      emberUniforms.uStoke.value = fireStoke;

      // Smoothly ramp cocoa swirl up on tap, then gently drift back to calm steam (monotonic phase -> zero jump!)
      cocoaSwirlTarget *= Math.exp(-safeDt * 0.72);
      cocoaSwirl += (cocoaSwirlTarget - cocoaSwirl) * Math.min(1, safeDt * 5.2);
      cocoaSteamPhase = (cocoaSteamPhase + safeDt * (0.34 + cocoaSwirl * 0.42)) % 1000;
      cocoaSwirlPhase = (cocoaSwirlPhase + safeDt * (1.85 + cocoaSwirl * 2.65)) % (Math.PI * 200);
      steamUniforms.uPhase.value = cocoaSteamPhase;
      steamUniforms.uSwirlPhase.value = cocoaSwirlPhase;
      steamUniforms.uSwirl.value = cocoaSwirl;

      // Marshmallows gently bob & swirl inside the hot cocoa mug when tapped
      mallowGroup.rotation.y += safeDt * (0.14 + cocoaSwirl * 2.2);
      mallowGroup.position.y = Math.sin(elapsed * 5.5) * 0.004 * cocoaSwirl;

      // Steady velvety hearth glow (scaled cleanly by interiorMix so outdoors sees zero indoor bleed!)
      const gentleWarmth =
        7.2 * fireStoke +
        Math.sin(elapsed * 1.45) * 0.2 +
        Math.cos(elapsed * 2.3) * 0.09;
      hearthLight.intensity = gentleWarmth * S2 * interiorMix;

      candleFlames.forEach((f, idx) => {
        f.scale.set(
          1 + Math.sin(elapsed * 3.4 + idx) * 0.04,
          1 + Math.cos(elapsed * 4.2 + idx * 1.7) * 0.07,
          1,
        );
      });

      // Circling Steam Train with whistle-boost acceleration!
      trainBoost *= Math.exp(-safeDt * 0.85);
      trainAngle += (0.38 + trainBoost * 0.95) * safeDt;
      trainPivot.rotation.y = trainAngle;

      // Spinning Vintage Gramophone Vinyl Disc + Horn Bounce!
      if (musicPlaying || gramophonePulse > 0.02) {
        gramophone.vinylDisc.rotation.y -= (musicPlaying ? 1.8 : 0.4 + gramophonePulse * 4.0) * safeDt;
      }
      if (gramophonePulse > 0.005) {
        gramophonePulse *= Math.exp(-safeDt * 3.2);
        const hop = 1 + Math.sin(gramophonePulse * Math.PI * 3) * gramophonePulse * 0.12;
        gramophone.hornPivot.scale.setScalar(hop);
      } else {
        gramophone.hornPivot.scale.setScalar(1);
      }

      // Piano Keys Ripple
      if (pianoAnim > 0.005) {
        pianoAnim *= Math.exp(-safeDt * 3.5);
        piano.keysMesh.position.y = 0.86 - Math.sin(pianoAnim * Math.PI * 4) * pianoAnim * 0.022;
      } else {
        piano.keysMesh.position.y = 0.86;
      }

      // Nutcracker Salute Hop & Spin
      if (nutcrackerAnim > 0.005) {
        nutcrackerAnim *= Math.exp(-safeDt * 2.6);
        bookshelf.nutcrackerRoot.position.y = 1.5 + Math.abs(Math.sin(nutcrackerAnim * Math.PI * 3)) * 0.18 * nutcrackerAnim;
        bookshelf.nutcrackerRoot.rotation.y = (1 - nutcrackerAnim) * Math.PI * 2;
      } else {
        bookshelf.nutcrackerRoot.position.y = 1.5;
        bookshelf.nutcrackerRoot.rotation.y = 0;
      }

      // Pendulum Wall Clock Tick-Tock Swing
      clockSwingBoost *= Math.exp(-safeDt * 1.2);
      wallClock.pendulumPivot.rotation.z = Math.sin(elapsed * 3.14) * (0.18 + clockSwingBoost * 0.28);

      // Stocking Bounce + Confetti Streamer Physics
      for (const st of interactiveStockings) {
        if (st.bounce > 0.005 || st.sway > 0.005) {
          st.bounce *= Math.exp(-safeDt * 5.2);
          st.sway *= Math.exp(-safeDt * 2.4);
          const pop = Math.sin(st.bounce * Math.PI * 3.0) * st.bounce;
          st.root.scale.set(1 + pop * 0.18, 1 - pop * 0.14, 1 + pop * 0.18);
          st.root.rotation.z = st.baseRotZ + Math.sin(elapsed * 14) * st.sway * 0.28;
        } else {
          st.root.scale.setScalar(1);
          st.root.rotation.z = st.baseRotZ;
        }
      }

      let dirtyFlakes = false;
      let dirtyStreamers = false;
      let dirtyStars = false;
      const airDragFast = Math.exp(-safeDt * 2.65);
      for (let i = 0; i < CONFETTI_MAX; i += 1) {
        const p = confettiPool[i];
        if (!p.alive) continue;
        const targetMesh =
          p.kind === 'flake' ? flakeMesh : p.kind === 'streamer' ? streamerMesh : starFoilMesh;
        if (p.kind === 'flake') dirtyFlakes = true;
        else if (p.kind === 'streamer') dirtyStreamers = true;
        else dirtyStars = true;

        p.age += safeDt;
        if (p.age >= p.life || p.y < 0.05) {
          p.alive = false;
          confettiDummy.scale.setScalar(0);
          confettiDummy.updateMatrix();
          targetMesh.setMatrixAt(p.meshIdx, confettiDummy.matrix);
          continue;
        }
        // Authentic aerodynamic leaf-flutter physics: brisk cannon burst -> gentle swaying fall!
        const grav = p.kind === 'streamer' ? 2.45 : 2.15;
        const terminalVy = p.kind === 'streamer' ? -0.92 : -0.68;
        p.vy -= grav * safeDt;
        p.vx = p.vx * airDragFast + Math.sin(elapsed * p.flutterFreq + p.flutterPhase) * 0.55 * safeDt;
        p.vz = p.vz * airDragFast + Math.cos(elapsed * (p.flutterFreq * 0.85) + p.flutterPhase) * 0.42 * safeDt;
        p.vy = Math.max(terminalVy, p.vy * Math.exp(-safeDt * 1.15));

        p.x += p.vx * safeDt;
        p.y += p.vy * safeDt;
        p.z += p.vz * safeDt;
        p.rx += p.vrx * safeDt;
        p.ry += p.vry * safeDt;
        p.rz += p.vrz * safeDt;

        const fadeOut = 1 - THREE.MathUtils.smoothstep(p.age / p.life, 0.72, 1.0);
        // Curled streamers gently unfurl outward from compact coil right after launch!
        const unfurl = p.kind === 'streamer' ? THREE.MathUtils.smoothstep(p.age, 0.0, 0.22) * 0.55 + 0.45 : 1.0;
        confettiDummy.position.set(p.x, p.y, p.z);
        confettiDummy.rotation.set(p.rx, p.ry, p.rz);
        confettiDummy.scale.set(p.scale * fadeOut, p.scale * unfurl * fadeOut, p.scale * fadeOut);
        confettiDummy.updateMatrix();
        targetMesh.setMatrixAt(p.meshIdx, confettiDummy.matrix);
      }
      if (dirtyFlakes) flakeMesh.instanceMatrix.needsUpdate = true;
      if (dirtyStreamers) streamerMesh.instanceMatrix.needsUpdate = true;
      if (dirtyStars) starFoilMesh.instanceMatrix.needsUpdate = true;

      // Update sparkling golden party-popper glitter dust cloud
      glitterUniforms.uTime.value = elapsed;
      let anyGlitter = false;
      const gDrag = Math.exp(-safeDt * 3.1);
      for (let i = 0; i < GLITTER_MAX; i += 1) {
        if (glitterAge[i] >= glitterLife[i]) continue;
        anyGlitter = true;
        glitterAge[i] += safeDt;
        if (glitterAge[i] >= glitterLife[i]) {
          glitterPos[i * 3 + 1] = -99;
          glitterSize[i] = 0;
          continue;
        }
        glitterVel[i * 3] *= gDrag;
        glitterVel[i * 3 + 1] = Math.max(-0.45, (glitterVel[i * 3 + 1] - 1.65 * safeDt) * Math.exp(-safeDt * 1.4));
        glitterVel[i * 3 + 2] *= gDrag;
        glitterPos[i * 3] += glitterVel[i * 3] * safeDt + Math.sin(elapsed * 4.5 + i) * 0.08 * safeDt;
        glitterPos[i * 3 + 1] += glitterVel[i * 3 + 1] * safeDt;
        glitterPos[i * 3 + 2] += glitterVel[i * 3 + 2] * safeDt;
        const lifeFrac = glitterAge[i] / glitterLife[i];
        glitterSize[i] = (3.4 + (i % 5) * 1.05) * (1 - THREE.MathUtils.smoothstep(lifeFrac, 0.55, 1.0));
      }
      if (anyGlitter) {
        glitterPosAttr.needsUpdate = true;
        glitterSizeAttr.needsUpdate = true;
      }

      if (miniGlobeWobble > 0.004) {
        miniGlobeWobble *= Math.exp(-safeDt * 3.8);
        miniGlobe.rotation.z = Math.sin(elapsed * 26) * miniGlobeWobble * 0.22;
      } else {
        miniGlobe.rotation.z = 0;
      }

      windowStorm = Math.max(0.18, windowStorm * Math.exp(-safeDt * 0.42));
      for (let i = 0; i < winSnowCount; i += 1) {
        const idx = i * 3;
        winSnowPos[idx] += (winSnowVel[i * 2] + Math.sin(elapsed * 1.4 + i) * 0.35 + windowStorm * 0.65) * safeDt;
        winSnowPos[idx + 1] += winSnowVel[i * 2 + 1] * (1 + windowStorm * 0.55) * safeDt;

        if (winSnowPos[idx + 1] < -1.55) {
          winSnowPos[idx + 1] = 1.55;
          winSnowPos[idx] = (Math.random() - 0.5) * 4.4;
        }
        if (winSnowPos[idx] > 2.25) winSnowPos[idx] = -2.25;
        if (winSnowPos[idx] < -2.25) winSnowPos[idx] = 2.25;
      }
      winSnowAttr.needsUpdate = true;

      tree.update(elapsed, safeDt);
      ornaments.update(elapsed, safeDt);
      gifts.update(safeDt);
    },
    dispose() {
      tree.dispose();
      ornaments.dispose();
      gifts.dispose();
      floorPBR.dispose();
      wallPBR.dispose();
      rugPBR.dispose();
      stonePBR.dispose();
      paintingPBR.dispose();
      velvetGreenPBR.dispose();
      velvetRedPBR.dispose();
      knitCrimsonPBR.dispose();
      knitPinePBR.dispose();
      contactShadowTex.dispose();
      foilShimmerTex.dispose();
      wallClock.faceTex.dispose();
      group.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
    },
  };
}
