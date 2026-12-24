import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import type { AmbientMood, OrnamentColorId, SavedOrnament, SceneRealm } from '../state/cardState';
import { createOutdoorEnvironment, MOOD_PALETTES } from './environment';
import { createInteriorWarmEnvMap } from './pbrTextures';
import { createOutdoorStage } from './outdoorStage';
import { createGlobeBase } from './globeBase';
import { createGlassDome } from './glassDome';
import { createSnowSystem } from './snowSystem';
import { createWinterVillage } from './winterVillage';
import { createChristmasTree } from './christmasTree';
import { createOrnamentManager } from './ornaments';
import { createGiftBoxCollection } from './giftBoxes';
import { createIndoorCabin } from './indoorCabin';

export type PickType =
  | 'enter-cabin'
  | 'exit-cabin'
  | 'open-letter'
  | 'fireplace'
  | 'stocking'
  | 'train'
  | 'lamp'
  | 'cocoa'
  | 'gramophone'
  | 'piano'
  | 'nutcracker'
  | 'clock'
  | 'fox'
  | 'telescope'
  | 'gift'
  | 'star'
  | 'ornament'
  | 'tree-surface';

export interface SceneCallbacks {
  onRealmTransitionStart?: (target: SceneRealm) => void;
  onRealmChanged?: (realm: SceneRealm) => void;
  onInteriorMixChange?: (mix: number) => void;
  onOrnamentPlaced?: (totalCount: number) => void;
  onOrnamentChimed?: (chimeIndex: number) => void;
  onStarIgnited?: () => void;
  onGiftUnwrapped?: (giftIndex: number, opened: boolean) => void;
  onOpenLetter?: () => void;
  onFireplaceStoked?: () => void;
  onStockingPopped?: (stockingIndex: number) => void;
  onTrainBoosted?: () => void;
  onLampToggled?: (isOn: boolean) => void;
  onCocoaSipped?: () => void;
  onGramophoneClicked?: () => void;
  onPianoPlayed?: (chordIndex: number) => void;
  onNutcrackerSaluted?: () => void;
  onClockChimed?: () => void;
  onFoxPetted?: () => void;
  onTelescopeAimed?: () => void;
  onSkyStarWished?: () => void;
  onSnowStirred?: () => void;
  onHoverTarget?: (pickType: PickType | null) => void;
  onFirstInteraction?: () => void;
}

const OUTDOOR_DESKTOP_POS = new THREE.Vector3(0.45, 1.62, 9.55);
const OUTDOOR_DESKTOP_TARGET = new THREE.Vector3(0, 0.62, 0);
const OUTDOOR_MOBILE_POS = new THREE.Vector3(0.35, 1.65, 11.4);
const OUTDOOR_MOBILE_TARGET = new THREE.Vector3(0, 0.42, 0);

// Spacious Grand Vaulted Chalet camera coordinates in indoorCabin.group local space (scale 0.068)
const INDOOR_LOCAL_POS = new THREE.Vector3(0.25, 2.72, 4.85);
const INDOOR_LOCAL_TARGET = new THREE.Vector3(0.05, 2.08, -0.55);
const DOOR_APPROACH_LOCAL = new THREE.Vector3(0.0, 2.75, 15.5);
const DOOR_THRESHOLD_LOCAL = new THREE.Vector3(0.0, 2.55, 6.2);
const DOOR_LOOK_LOCAL = new THREE.Vector3(0.0, 2.08, -0.65);

export class SnowGlobeApp {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private timer: THREE.Timer;

  private outdoorRoot: THREE.Group;
  private globePivot: THREE.Group;
  private outdoorEnv: ReturnType<typeof createOutdoorEnvironment>;
  private interiorEnv: ReturnType<typeof createInteriorWarmEnvMap>;
  private outdoorStage: ReturnType<typeof createOutdoorStage>;
  private globeBase: ReturnType<typeof createGlobeBase>;
  private glassDome: ReturnType<typeof createGlassDome>;
  private snowSystem: ReturnType<typeof createSnowSystem>;
  private village: ReturnType<typeof createWinterVillage>;
  private outdoorTree: ReturnType<typeof createChristmasTree>;
  private outdoorOrnaments: ReturnType<typeof createOrnamentManager>;
  private outdoorGifts: ReturnType<typeof createGiftBoxCollection>;
  private moonLight: THREE.DirectionalLight;
  private outdoorHemi: THREE.HemisphereLight;
  private warmRimLight: THREE.PointLight;

  private indoorCabin: ReturnType<typeof createIndoorCabin>;

  private activeRealm: SceneRealm = 'outdoor';
  private activeMood: AmbientMood = 'aurora';
  private interiorMix = 0; // 0 = outdoor snow globe, 1 = inside candlelit cabin parlor
  private isWishMode = false;
  private selectedColor: OrnamentColorId = 'crimson';
  private musicPlaying = false;
  private reducedMotion = false;

  // Interactive gesture & continuous 3D doorway flight state
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private pointerDownPos = new THREE.Vector2();
  private lastPointerX = 0;
  private lastPointerY = 0;
  private lastPointerTime = 0;
  private isDragging = false;
  private activePointers = new Set<number>();
  private hadMultiTouch = false;
  private hasInteracted = false;
  private virtualLandscape = false;
  private orientationTimer: number | null = null;
  private boundOrientationChange: () => void;

  private globeWobble = 0;
  private wobbleDir = 1;

  private flightActive = false;
  private flightTargetRealm: SceneRealm = 'outdoor';
  private flightElapsed = 0;
  private flightDuration = 1.48;
  private flightPosCurve: THREE.CatmullRomCurve3 | null = null;
  private flightTargetCurve: THREE.CatmullRomCurve3 | null = null;
  private flightStartFov = 42;
  private flightEndFov = 54;

  private introActive = false;
  private introClock = 0;
  private introStartPos = new THREE.Vector3();
  private introEndPos = new THREE.Vector3();

  // Frosted-Window drawing focus camera glide (smoothly frames live aurora outside the panoramic window!)
  private frostFocusActive = false;
  private frostBlend = 0;
  private frostSavedPos = new THREE.Vector3();
  private frostSavedTarget = new THREE.Vector3();
  private frostSavedFov = 58;

  private callbacks: SceneCallbacks;
  private boundResize: () => void;
  private boundPointerDown: (e: PointerEvent) => void;
  private boundPointerMove: (e: PointerEvent) => void;
  private boundPointerUp: (e: PointerEvent) => void;
  private boundPointerCancel: (e: PointerEvent) => void;

  constructor(
    container: HTMLElement,
    initialPlaqueHeadline: string,
    initialPlaqueSubtitle: string,
    initialRealm: SceneRealm,
    initialMood: AmbientMood,
    callbacks: SceneCallbacks,
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.activeRealm = initialRealm;
    this.activeMood = initialMood;
    this.reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const isMobile =
      Math.min(width, height) < 720 ||
      (window.matchMedia?.('(pointer: coarse)').matches ?? false);
    // Crisp 2.0x Retina on mobile (sharp & 36% lighter than 2.5x!) + 2.25x on desktop
    const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 2.0 : 2.25);

    // 1. Renderer configured to Three.js r188 standards
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    // Faster hardware PCF shadows on mobile GPUs, PCFSoft on desktop
    this.renderer.shadowMap.type = isMobile ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    // 2. Unified Single-Space Scene & Near-Capable Perspective Camera (0.01..65 -> zero near-clip indoors!)
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#070d17');
    this.scene.fog = new THREE.FogExp2('#07101d', 0.02);

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.012, 68);

    // 3. Hardware MSAA HalfFloat EffectComposer -> RenderPass -> UnrealBloomPass -> OutputPass
    // Mobile uses 2x MSAA + half-resolution bloom (4x faster bloom fill-rate, identical crisp glow!)
    const msaaSamples = this.renderer.capabilities.isWebGL2
      ? Math.min(isMobile ? 2 : 4, this.renderer.capabilities.maxSamples || 2)
      : 0;
    const renderTarget = new THREE.WebGLRenderTarget(
      Math.max(1, Math.floor(width * dpr)),
      Math.max(1, Math.floor(height * dpr)),
      {
        type: THREE.HalfFloatType,
        samples: msaaSamples,
      },
    );
    this.composer = new EffectComposer(this.renderer, renderTarget);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(width, height);
    this.composer.addPass(new RenderPass(this.scene, this.camera));

    const bloomW = isMobile ? Math.max(1, Math.floor(width * 0.5)) : Math.floor(width * dpr);
    const bloomH = isMobile ? Math.max(1, Math.floor(height * 0.5)) : Math.floor(height * dpr);
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(bloomW, bloomH),
      0.28,
      0.42,
      1.28,
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    // 4. OrbitControls (snappy, responsive touch orbit speed on smartphones!)
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = isMobile ? 0.11 : 0.07;
    this.controls.enablePan = false;
    this.controls.rotateSpeed = isMobile ? 1.38 : 0.72;
    this.controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_ROTATE,
    };
    this.controls.autoRotate = !this.reducedMotion;
    this.controls.autoRotateSpeed = 0.35;

    // 5. Build Unified Outdoor Snow Globe + Physically Nested Indoor Cabin Parlor
    this.outdoorRoot = new THREE.Group();
    this.outdoorRoot.name = 'UnifiedWinterWorld';
    this.scene.add(this.outdoorRoot);

    this.outdoorEnv = createOutdoorEnvironment(this.renderer);
    this.interiorEnv = createInteriorWarmEnvMap(this.renderer);
    this.scene.environment = this.outdoorEnv.envMap;
    this.scene.environmentIntensity = 0.36;
    this.outdoorRoot.add(this.outdoorEnv.group);

    this.outdoorStage = createOutdoorStage(isMobile);
    this.outdoorRoot.add(this.outdoorStage.group);

    this.outdoorHemi = new THREE.HemisphereLight('#5c82ab', '#0f1826', 0.42);
    this.outdoorRoot.add(this.outdoorHemi);

    this.moonLight = new THREE.DirectionalLight('#b6d2fa', 1.1);
    this.moonLight.position.set(-4.5, 7.5, 4.2);
    this.moonLight.castShadow = true;
    const shadowRes = isMobile ? 512 : 1024;
    this.moonLight.shadow.mapSize.set(shadowRes, shadowRes);
    this.moonLight.shadow.camera.near = 1;
    this.moonLight.shadow.camera.far = 20;
    this.moonLight.shadow.camera.left = -4;
    this.moonLight.shadow.camera.right = 4;
    this.moonLight.shadow.camera.top = 5;
    this.moonLight.shadow.camera.bottom = -3;
    this.moonLight.shadow.bias = -0.0005;
    this.outdoorRoot.add(this.moonLight);

    this.warmRimLight = new THREE.PointLight('#ffca7a', 0.95, 12, 1.6);
    this.warmRimLight.position.set(3.8, 1.6, 4.2);
    this.outdoorRoot.add(this.warmRimLight);

    this.globePivot = new THREE.Group();
    this.globePivot.name = 'GlobeShakePivot';
    this.outdoorRoot.add(this.globePivot);

    this.globeBase = createGlobeBase(initialPlaqueHeadline, initialPlaqueSubtitle);
    this.globePivot.add(this.globeBase.group);

    this.village = createWinterVillage();
    this.globePivot.add(this.village.group);

    // PHYSICALLY NEST the full 3D Indoor Hearth Parlor inside the Snow Globe's Alpine Cabin!
    this.indoorCabin = createIndoorCabin(isMobile);
    this.village.cabinGroup.add(this.indoorCabin.group);

    this.outdoorTree = createChristmasTree({
      height: 2.55,
      baseRadius: 0.84,
      snowAmount: 0.85,
      bulbCount: 94,
      realm: 'outdoor',
      mobileOptimized: isMobile,
    });
    // Positioned with generous snow clearance from the Alpine Cabin so branches never clip indoors
    this.outdoorTree.group.position.set(-0.66, 0.14, -0.06);
    this.globePivot.add(this.outdoorTree.group);

    this.outdoorOrnaments = createOrnamentManager('outdoor', 0.92);
    this.outdoorOrnaments.group.position.copy(this.outdoorTree.group.position);
    this.globePivot.add(this.outdoorOrnaments.group);

    const outdoorStarters: Array<[number, number, OrnamentColorId]> = [
      [0.24, 0.4, 'crimson'],
      [0.34, 2.1, 'gold'],
      [0.44, 3.8, 'pearl'],
      [0.54, 5.2, 'crimson'],
      [0.64, 1.2, 'sapphire'],
      [0.74, 3.0, 'gold'],
      [0.82, 4.8, 'rose'],
    ];
    for (const [normH, angle, color] of outdoorStarters) {
      const y = 0.54 + normH * 1.8;
      const r = 0.84 * (1 - normH * 0.84) * 0.97;
      this.outdoorOrnaments.addOrnament(
        new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r),
        color,
        false,
        false,
      );
    }

    this.outdoorGifts = createGiftBoxCollection('outdoor', [
      { position: [-1.08, 0.14, 0.54], size: [0.28, 0.22, 0.26], rotationY: 0.35, wrapColor: '#962236', ribbonColor: '#dfb872' },
      { position: [-0.66, 0.14, 0.76], size: [0.22, 0.26, 0.22], rotationY: -0.22, wrapColor: '#1a4a3a', ribbonColor: '#e5c689' },
      { position: [-0.28, 0.14, 0.52], size: [0.26, 0.18, 0.21], rotationY: 0.52, wrapColor: '#e0d3bc', ribbonColor: '#9b2436' },
    ]);
    this.globePivot.add(this.outdoorGifts.group);

    this.snowSystem = createSnowSystem(isMobile ? 760 : 1550);
    this.globePivot.add(this.snowSystem.points);

    this.glassDome = createGlassDome();
    this.globePivot.add(this.glassDome.group);

    // Ensure world matrices are computed before placing camera in unified coordinates
    this.scene.updateMatrixWorld(true);
    this.setMood(initialMood);
    this.applyRealmImmediate(initialRealm);

    // Pull slightly back before the opening reveal sweep outdoors
    if (initialRealm === 'outdoor') {
      const { pos, target } = this.getOutdoorCameraPose();
      this.camera.position.copy(pos).multiplyScalar(1.14);
      this.controls.target.copy(target);
      this.controls.update();
    }

    // 6. Timer & Event Listeners
    this.timer = new THREE.Timer();
    this.timer.connect(document);

    this.raycaster.layers.set(1);

    this.boundResize = () => this.handleResize();
    this.boundOrientationChange = () => {
      if (this.orientationTimer !== null) window.clearTimeout(this.orientationTimer);
      this.orientationTimer = window.setTimeout(() => {
        this.orientationTimer = null;
        this.handleResize();
      }, 140);
    };
    this.boundPointerDown = (e) => this.handlePointerDown(e);
    this.boundPointerMove = (e) => this.handlePointerMove(e);
    this.boundPointerUp = (e) => this.handlePointerUp(e);
    this.boundPointerCancel = (e) => this.handlePointerCancel(e);

    window.addEventListener('resize', this.boundResize);
    window.addEventListener('orientationchange', this.boundOrientationChange);
    this.renderer.domElement.addEventListener('pointerdown', this.boundPointerDown);
    this.renderer.domElement.addEventListener('pointermove', this.boundPointerMove);
    this.renderer.domElement.addEventListener('pointerup', this.boundPointerUp);
    this.renderer.domElement.addEventListener('pointercancel', this.boundPointerCancel);
  }

  public async initialize(): Promise<void> {
    // Enable crisp anisotropic texture filtering on brass plaque, timber planks, masonry & rug
    const maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    if (maxAniso > 1) {
      this.scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            if (m && 'map' in m && m.map instanceof THREE.Texture) {
              m.map.anisotropy = maxAniso;
              m.map.needsUpdate = true;
            }
          }
        }
      });
    }

    // Pre-warm BOTH indoor chalet & outdoor wonderland through the EXACT EffectComposer HalfFloat MSAA pipeline
    // BEFORE lifting #boot-curtain! Guarantees ZERO shader recompile & ZERO texture upload stall on doorway entry!
    const savedPos = this.camera.position.clone();
    const savedTarget = this.controls.target.clone();
    const savedFov = this.camera.fov;

    // Temporarily disable frustum culling on indoor visuals so even back-wall piano/clock/bookshelf upload now!
    const savedCullStates: Array<[THREE.Object3D, boolean]> = [];
    this.indoorCabin.visualGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
        savedCullStates.push([obj, obj.frustumCulled]);
        obj.frustumCulled = false;
      }
    });

    this.indoorCabin.setVisualVisible(true);
    this.indoorCabin.setInteriorMix(1);
    this.outdoorStage.setVisualVisible(true);
    this.globeBase.group.visible = true;
    this.snowSystem.points.visible = true;

    this.camera.position.copy(this.indoorLocalToWorld(INDOOR_LOCAL_POS));
    this.camera.fov = this.getIndoorFov();
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(this.indoorLocalToWorld(INDOOR_LOCAL_TARGET));

    // Warm up indoor chalet with interiorEnv AND outdoorEnv via composer.render() (same HalfFloat MSAA target!)
    this.scene.environment = this.interiorEnv.envMap;
    try {
      await this.renderer.compileAsync(this.scene, this.camera);
    } catch {
      // Fallback gracefully if driver lacks parallel shader compile
    }
    this.composer.render();

    for (const [obj, prev] of savedCullStates) {
      obj.frustumCulled = prev;
    }

    // Restore initial realm pose & paint crisp Frame 1 via composer before curtain lifts
    this.applyRealmImmediate(this.activeRealm);
    this.camera.position.copy(savedPos);
    this.controls.target.copy(savedTarget);
    this.camera.fov = savedFov;
    this.camera.updateProjectionMatrix();
    this.controls.update();

    try {
      await this.renderer.compileAsync(this.scene, this.camera);
    } catch {
      // Fallback gracefully
    }
    this.composer.render();
    this.renderer.setAnimationLoop(() => this.animate());
  }

  private indoorLocalToWorld(localVec: THREE.Vector3): THREE.Vector3 {
    this.globePivot.rotation.set(0, 0, 0);
    this.scene.updateMatrixWorld(true);
    return this.indoorCabin.group.localToWorld(localVec.clone());
  }

  private getOutdoorCameraPose(): { pos: THREE.Vector3; target: THREE.Vector3 } {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const aspect = w / Math.max(1, h);
    const isShortLandscape = h <= 520 && aspect >= 1.45;
    const isPortraitMobile = w < 720 && aspect < 1.15;
    const basePos = isPortraitMobile ? OUTDOOR_MOBILE_POS : OUTDOOR_DESKTOP_POS;
    const baseTarget = isPortraitMobile ? OUTDOOR_MOBILE_TARGET : OUTDOOR_DESKTOP_TARGET;

    // Phone landscape (e.g. 844x390 / 2.16:1): frame the full snow globe, lanterns, pines & aurora sky like desktop!
    if (isShortLandscape) {
      const target = new THREE.Vector3(0, 0.56, 0);
      const pos = new THREE.Vector3(0.45, 1.56, 10.35);
      return { pos, target };
    }

    if (aspect >= 1.15) {
      return { pos: basePos.clone(), target: baseTarget.clone() };
    }

    // Dynamically fit the full crystal dome, walnut base & flanking lanterns horizontally on portrait phones!
    const halfVertTan = Math.tan(THREE.MathUtils.degToRad(42 * 0.5));
    const desiredHalfWidth = aspect < 0.72 ? 3.12 : 2.85;
    const neededDist = THREE.MathUtils.clamp(
      desiredHalfWidth / (halfVertTan * Math.max(aspect, 0.42)),
      9.6,
      17.4,
    );
    const dir = basePos.clone().sub(baseTarget).normalize();
    const target = baseTarget.clone();
    if (aspect < 0.72) {
      target.y = 0.56;
    }
    return { pos: target.clone().addScaledVector(dir, neededDist), target };
  }

  private getIndoorFov(): number {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const aspect = w / Math.max(1, h);
    // Wide architectural Nordic chalet perspective adapted cleanly from ultra-wide phone landscape to portrait!
    if (aspect >= 1.9) return 54;
    if (aspect >= 1.45) return 58;
    if (aspect >= 1.0) return 58 + (1.45 - aspect) * 14;
    return Math.min(78, 64 + (1.0 - aspect) * 26);
  }

  private applyInteriorMix(mix: number, flightProgress = -1): void {
    const m = THREE.MathUtils.clamp(mix, 0, 1);
    this.interiorMix = m;

    // ZERO-RECOMPILE visibility culling:
    // - ONLY toggle visualGroup.visible (lights live in persistent always-visible lightsGroup!)
    // - NEVER toggle moonLight.castShadow (use renderer.shadowMap.autoUpdate instead -> ZERO shader recompile!)
    let showIndoor = m > 0.01;
    let hideOuterStage = m >= 0.99;
    if (this.flightActive && flightProgress >= 0) {
      if (this.flightTargetRealm === 'indoor') {
        showIndoor = true;
        // Cull outer landscape, walnut base & snow-globe particles right as camera crosses the open oak doorway!
        hideOuterStage = flightProgress > 0.58;
      } else {
        showIndoor = flightProgress < 0.74;
        hideOuterStage = flightProgress < 0.28;
      }
    }
    this.indoorCabin.setVisualVisible(showIndoor);
    this.outdoorStage.setVisualVisible(!hideOuterStage);
    this.globeBase.group.visible = !hideOuterStage;
    this.snowSystem.points.visible = !hideOuterStage;

    // Pause shadow-map pass cleanly during flight & indoors WITHOUT toggling castShadow!
    const needShadows = !hideOuterStage && !this.flightActive;
    if (this.renderer.shadowMap.autoUpdate !== needShadows) {
      this.renderer.shadowMap.autoUpdate = needShadows;
      if (needShadows) {
        this.renderer.shadowMap.needsUpdate = true;
      }
    }

    this.indoorCabin.setInteriorMix(m);
    this.village.setExteriorGlowFactor(1 - m);
    this.outdoorStage.setExteriorMix(1 - m);

    const palette = MOOD_PALETTES[this.activeMood];
    // Dim exterior directional sunlight gently indoors so the warm fireplace & golden tree own the room!
    this.moonLight.intensity = palette.moonIntensity * (1 - m * 0.78);
    this.outdoorHemi.intensity = palette.ambientIntensity * (1 - m * 0.72);
    this.warmRimLight.intensity = 0.95 * (1 - m * 0.88);
    // Swap to warm candlelit-lodge PMREM HDRI indoors (same PMREM CubeUV format, pre-warmed -> 0 stall!)
    const wantIndoorEnv = m >= 0.48;
    const targetEnv = wantIndoorEnv ? this.interiorEnv.envMap : this.outdoorEnv.envMap;
    if (this.scene.environment !== targetEnv) {
      this.scene.environment = targetEnv;
    }
    this.scene.environmentIntensity = THREE.MathUtils.lerp(0.36, 0.68, m);
    this.bloomPass.strength = THREE.MathUtils.lerp(0.28, 0.34, m);
    this.bloomPass.threshold = THREE.MathUtils.lerp(1.28, 1.18, m);

    this.callbacks.onInteriorMixChange?.(m);
  }

  private configureOrbitControlsForRealm(realm: SceneRealm): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const aspect = w / Math.max(1, h);
    const isMobile =
      Math.min(w, h) < 720 || (window.matchMedia?.('(pointer: coarse)').matches ?? false);
    this.controls.enableRotate = !this.virtualLandscape;
    if (realm === 'indoor') {
      // Unlock FULL 360° panoramic orbiting inside the grand vaulted chalet hall (with smooth furniture collision guard!)
      this.controls.minDistance = 0.14;
      this.controls.maxDistance = 0.41;
      this.controls.minPolarAngle = 0.72;
      this.controls.maxPolarAngle = 1.66;
      this.controls.minAzimuthAngle = -Infinity;
      this.controls.maxAzimuthAngle = Infinity;
      this.controls.rotateSpeed = isMobile ? 1.18 : 0.62;
      this.controls.dampingFactor = isMobile ? 0.11 : 0.07;
      this.controls.autoRotate = false;
    } else {
      const outdoorPose = this.getOutdoorCameraPose();
      const baseDist = outdoorPose.pos.distanceTo(outdoorPose.target);
      this.controls.minDistance = isMobile ? 6.2 : 4.8;
      this.controls.maxDistance = Math.max(aspect < 0.8 ? baseDist + 4.0 : 12.6, baseDist + 2.2);
      this.controls.minPolarAngle = 0.42;
      this.controls.maxPolarAngle = Math.PI * 0.53;
      this.controls.minAzimuthAngle = -Infinity;
      this.controls.maxAzimuthAngle = Infinity;
      this.controls.rotateSpeed = isMobile ? 1.38 : 0.72;
      this.controls.dampingFactor = isMobile ? 0.11 : 0.07;
      this.controls.autoRotate = !this.reducedMotion;
    }
  }

  private applyRealmImmediate(realm: SceneRealm): void {
    this.activeRealm = realm;
    if (realm === 'indoor') {
      const camPos = this.indoorLocalToWorld(INDOOR_LOCAL_POS);
      const targetPos = this.indoorLocalToWorld(INDOOR_LOCAL_TARGET);
      this.camera.position.copy(camPos);
      this.controls.target.copy(targetPos);
      this.camera.fov = this.getIndoorFov();
      this.camera.updateProjectionMatrix();
      this.village.setDoorOpen(1);
      this.glassDome.setOpacityFactor(0);
      this.applyInteriorMix(1);
    } else {
      const { pos, target } = this.getOutdoorCameraPose();
      this.camera.position.copy(pos);
      this.controls.target.copy(target);
      this.camera.fov = 42;
      this.camera.updateProjectionMatrix();
      this.village.setDoorOpen(0);
      this.glassDome.setOpacityFactor(1);
      this.applyInteriorMix(0);
    }
    this.configureOrbitControlsForRealm(realm);
    this.controls.update();
  }

  public playOpeningSweep(): void {
    if (this.activeRealm !== 'outdoor') return;
    const { pos } = this.getOutdoorCameraPose();
    this.introStartPos.copy(this.camera.position);
    this.introEndPos.copy(pos);
    this.introClock = 0;
    this.introActive = true;
    this.snowSystem.shake(0.55);
  }

  public getRealm(): SceneRealm {
    return this.activeRealm;
  }

  /**
   * True continuous 3D doorway fly-through! Zero opaque flash screen or instant snap:
   * the oak front door physically swings open and the camera flies straight through the
   * crystal glass dome and open doorway into (or out of) the real Hearth Parlor nested inside!
   */
  public switchRealm(targetRealm: SceneRealm): void {
    if (targetRealm === this.activeRealm || this.flightActive) return;

    this.markInteracted();
    this.introActive = false;
    this.callbacks.onRealmTransitionStart?.(targetRealm);

    // Stabilize globe tilt smoothly before flying through the doorway
    this.globeWobble = 0;
    this.globePivot.rotation.set(0, 0, 0);
    this.scene.updateMatrixWorld(true);

    const approachWorld = this.indoorLocalToWorld(DOOR_APPROACH_LOCAL);
    const thresholdWorld = this.indoorLocalToWorld(DOOR_THRESHOLD_LOCAL);
    const indoorPosWorld = this.indoorLocalToWorld(INDOOR_LOCAL_POS);
    const indoorTargetWorld = this.indoorLocalToWorld(INDOOR_LOCAL_TARGET);
    const doorLookWorld = this.indoorLocalToWorld(DOOR_LOOK_LOCAL);
    const outdoorPose = this.getOutdoorCameraPose();

    this.flightActive = true;
    this.flightTargetRealm = targetRealm;
    this.flightElapsed = 0;
    this.flightDuration = 1.48;
    this.renderer.shadowMap.autoUpdate = false;
    this.indoorCabin.setVisualVisible(true);
    this.outdoorStage.setVisualVisible(targetRealm === 'indoor');
    this.globeBase.group.visible = targetRealm === 'indoor';
    this.snowSystem.points.visible = targetRealm === 'indoor';
    this.flightStartFov = this.camera.fov;
    this.flightEndFov = targetRealm === 'indoor' ? this.getIndoorFov() : 42;

    this.controls.enabled = false;
    this.controls.autoRotate = false;

    if (targetRealm === 'indoor') {
      this.flightPosCurve = new THREE.CatmullRomCurve3(
        [this.camera.position.clone(), approachWorld, thresholdWorld, indoorPosWorld],
        false,
        'centripetal',
        0.4,
      );
      this.flightTargetCurve = new THREE.CatmullRomCurve3(
        [this.controls.target.clone(), doorLookWorld, indoorTargetWorld],
        false,
        'centripetal',
        0.4,
      );
    } else {
      this.flightPosCurve = new THREE.CatmullRomCurve3(
        [this.camera.position.clone(), thresholdWorld, approachWorld, outdoorPose.pos],
        false,
        'centripetal',
        0.4,
      );
      this.flightTargetCurve = new THREE.CatmullRomCurve3(
        [this.controls.target.clone(), doorLookWorld, outdoorPose.target],
        false,
        'centripetal',
        0.4,
      );
    }
  }

  public setPlaqueText(headline: string, subtitle: string): void {
    this.globeBase.setPlaqueText(headline, subtitle);
  }

  public setMood(mood: AmbientMood): void {
    this.activeMood = mood;
    this.outdoorEnv.setMood(mood);

    const palette = MOOD_PALETTES[mood];
    this.moonLight.color.copy(palette.moonColor);
    this.outdoorHemi.color.copy(palette.ambientColor);
    this.scene.fog = new THREE.FogExp2(palette.fogColor.getHex(), 0.02);
    this.applyInteriorMix(this.interiorMix);
  }

  public getMood(): AmbientMood {
    return this.activeMood;
  }

  public summonSleigh(): void {
    this.markInteracted();
    this.outdoorEnv.summonSleigh();
  }

  public spawnShootingStar(): void {
    this.markInteracted();
    this.outdoorEnv.spawnShootingStar();
  }

  public launchFireworksShow(grand = true): void {
    this.markInteracted();
    this.outdoorEnv.launchFireworksShow(grand);
  }

  public setVirtualLandscape(active: boolean): void {
    if (this.virtualLandscape === active) return;
    this.virtualLandscape = active;
    this.controls.enableRotate = !active;
    // Wait one animation frame for #viewport-root CSS 90deg swap to settle, then refit camera & renderer cleanly
    requestAnimationFrame(() => {
      this.handleResize(true);
    });
  }

  public setFrostWindowFocus(active: boolean): void {
    if (this.activeRealm !== 'indoor' || this.flightActive) {
      this.frostFocusActive = false;
      this.frostBlend = 0;
      return;
    }
    if (active && !this.frostFocusActive) {
      this.frostSavedPos.copy(this.camera.position);
      this.frostSavedTarget.copy(this.controls.target);
      this.frostSavedFov = this.camera.fov;
      this.frostFocusActive = true;
      this.controls.enabled = false;
    } else if (!active && this.frostFocusActive) {
      this.frostFocusActive = false;
      this.controls.enabled = true;
    }
  }

  public setMusicPlaying(playing: boolean): void {
    this.musicPlaying = playing;
  }

  public pulseMusic(strength: number): void {
    this.outdoorTree.pulseMusic(strength);
    this.indoorCabin.tree.pulseMusic(strength);
  }

  public setWishMode(enabled: boolean): void {
    this.isWishMode = enabled;
    this.renderer.domElement.style.cursor = enabled ? 'crosshair' : 'grab';
  }

  public setSelectedOrnamentColor(color: OrnamentColorId): void {
    this.selectedColor = color;
  }

  public setOuterSnowIntensity(level: number): void {
    this.outdoorStage.setSnowIntensity(level);
  }

  public shakeSnow(strength = 1.0): void {
    this.markInteracted();
    // Always stir the REAL 1,650 snow-globe snowflakes (visible from both outside & through the indoor cottage window!)
    this.snowSystem.shake(strength);
    if (this.activeRealm === 'outdoor') {
      this.outdoorOrnaments.jiggleAll(strength * 0.8);
      this.globeWobble = Math.min(1.0, this.globeWobble + 0.85 * strength);
      this.wobbleDir = Math.random() > 0.5 ? 1 : -1;
    } else {
      this.indoorCabin.shakeWindowSnow(strength);
    }
  }

  public igniteActiveTree(): void {
    this.markInteracted();
    if (this.activeRealm === 'outdoor') {
      this.outdoorTree.ignite();
      this.outdoorEnv.setAuroraBoost(2.1);
      const starPos = new THREE.Vector3();
      this.outdoorTree.starWorldPosition(starPos);
      this.outdoorOrnaments.group.worldToLocal(starPos);
      this.outdoorOrnaments.emitBurst(starPos, 42);
    } else {
      this.indoorCabin.tree.ignite();
      this.indoorCabin.stokeFire();
      this.outdoorEnv.setAuroraBoost(1.85);
      const starPos = new THREE.Vector3();
      this.indoorCabin.tree.starWorldPosition(starPos);
      this.indoorCabin.ornaments.group.worldToLocal(starPos);
      this.indoorCabin.ornaments.emitBurst(starPos, 46);
    }
    this.callbacks.onStarIgnited?.();
  }

  public loadSavedOrnaments(list: SavedOrnament[]): void {
    this.outdoorOrnaments.clearUserOrnaments();
    this.indoorCabin.ornaments.clearUserOrnaments();
    for (const item of list) {
      const pos = new THREE.Vector3(item.x, item.y, item.z);
      if (item.realm === 'indoor') {
        this.indoorCabin.ornaments.addOrnament(pos, item.color, true, false);
      } else {
        this.outdoorOrnaments.addOrnament(pos, item.color, true, false);
      }
    }
  }

  public getAllUserOrnaments(): SavedOrnament[] {
    return [
      ...this.outdoorOrnaments.getUserOrnaments(),
      ...this.indoorCabin.ornaments.getUserOrnaments(),
    ];
  }

  public getTotalUserOrnamentCount(): number {
    return this.outdoorOrnaments.getUserCount() + this.indoorCabin.ornaments.getUserCount();
  }

  private markInteracted(): void {
    if (!this.hasInteracted) {
      this.hasInteracted = true;
      this.callbacks.onFirstInteraction?.();
    }
  }

  private getLogicalPointer(e: PointerEvent): { x: number; y: number; w: number; h: number } {
    if (this.virtualLandscape) {
      // Exact 90deg CW inverse map from portrait screen (clientX, clientY) -> rotated landscape #viewport-root
      const w = this.container.clientWidth || window.innerHeight;
      const h = this.container.clientHeight || window.innerWidth;
      return {
        x: e.clientY,
        y: window.innerWidth - e.clientX,
        w,
        h,
      };
    }
    const rect = this.renderer.domElement.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      w: rect.width || 1,
      h: rect.height || 1,
    };
  }

  private setPointerNDC(e: PointerEvent): void {
    const pt = this.getLogicalPointer(e);
    this.pointer.set((pt.x / pt.w) * 2 - 1, -(pt.y / pt.h) * 2 + 1);
  }

  private resolveBestHit(hits: THREE.Intersection[]): THREE.Intersection | null {
    if (hits.length === 0) return null;
    const first = hits[0];
    const firstType = first.object.userData?.pickType as PickType | undefined;

    if (firstType === 'tree-surface' && !this.isWishMode) {
      const maxDelta = this.activeRealm === 'indoor' ? 0.08 : 0.45;
      for (let i = 1; i < hits.length; i += 1) {
        const candidate = hits[i];
        const cType = candidate.object.userData?.pickType as PickType | undefined;
        if (cType && cType !== 'tree-surface' && candidate.distance - first.distance < maxDelta) {
          return candidate;
        }
      }
    }
    return first;
  }

  private handlePointerDown(e: PointerEvent): void {
    if (this.flightActive) return;
    this.activePointers.add(e.pointerId);
    if (this.activePointers.size > 1) {
      this.hadMultiTouch = true;
      return;
    }
    this.hadMultiTouch = false;
    const lp = this.getLogicalPointer(e);
    this.pointerDownPos.set(lp.x, lp.y);
    this.lastPointerX = lp.x;
    this.lastPointerY = lp.y;
    this.lastPointerTime = performance.now();
    this.isDragging = true;
    this.introActive = false;
    this.controls.autoRotate = false;
  }

  private handlePointerCancel(e: PointerEvent): void {
    this.activePointers.delete(e.pointerId);
    if (this.activePointers.size === 0) {
      this.isDragging = false;
      this.hadMultiTouch = false;
    }
  }

  private handlePointerMove(e: PointerEvent): void {
    if (this.flightActive) return;
    if (this.isDragging) {
      const lp = this.getLogicalPointer(e);
      const now = performance.now();
      const dtMs = Math.max(8, now - this.lastPointerTime);
      const dx = lp.x - this.lastPointerX;
      const dy = lp.y - this.lastPointerY;

      // Custom 90deg-aligned smooth spherical orbiting when in 1-tap Virtual Landscape mode!
      if (this.virtualLandscape && !this.hadMultiTouch && !this.frostFocusActive) {
        const offset = this.camera.position.clone().sub(this.controls.target);
        const sph = new THREE.Spherical().setFromVector3(offset);
        const scale = (2 * Math.PI * this.controls.rotateSpeed) / Math.max(1, lp.h);
        sph.theta -= dx * scale;
        sph.phi = THREE.MathUtils.clamp(
          sph.phi - dy * scale,
          this.controls.minPolarAngle,
          this.controls.maxPolarAngle,
        );
        offset.setFromSpherical(sph);
        this.camera.position.copy(this.controls.target).add(offset);
        this.camera.lookAt(this.controls.target);
      }

      if (this.activeRealm === 'outdoor') {
        const velocity = dx / dtMs;
        if (Math.abs(velocity) > 0.85) {
          this.snowSystem.stir(velocity * 0.42);
          this.callbacks.onSnowStirred?.();
        }
      }

      this.lastPointerX = lp.x;
      this.lastPointerY = lp.y;
      this.lastPointerTime = now;
      return;
    }

    if (e.pointerType === 'mouse') {
      this.setPointerNDC(e);
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const best = this.resolveBestHit(this.raycaster.intersectObjects(this.getActivePickables(), false));
      const pickType = (best?.object.userData?.pickType as PickType | undefined) ?? null;

      if (this.isWishMode) {
        this.renderer.domElement.style.cursor = 'crosshair';
      } else if (pickType && pickType !== 'tree-surface') {
        this.renderer.domElement.style.cursor = 'pointer';
      } else {
        this.renderer.domElement.style.cursor = 'grab';
      }
      this.callbacks.onHoverTarget?.(
        pickType === 'tree-surface' && !this.isWishMode ? null : pickType,
      );
    }
  }

  private handlePointerUp(e: PointerEvent): void {
    this.activePointers.delete(e.pointerId);
    if (this.hadMultiTouch) {
      if (this.activePointers.size === 0) {
        this.isDragging = false;
        this.hadMultiTouch = false;
      }
      return;
    }
    if (!this.isDragging) return;
    this.isDragging = false;
    if (this.flightActive) return;

    // More forgiving tap slop on touchscreens so finger taps cleanly trigger 3D toys
    const tapTolerance = e.pointerType === 'mouse' ? 7 : 15;
    const lp = this.getLogicalPointer(e);
    const travel = Math.hypot(lp.x - this.pointerDownPos.x, lp.y - this.pointerDownPos.y);
    if (travel > tapTolerance) {
      this.markInteracted();
      return;
    }

    this.setPointerNDC(e);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hit = this.resolveBestHit(this.raycaster.intersectObjects(this.getActivePickables(), false));
    if (!hit) {
      // Clicking open starry aurora sky outdoors launches a luminous wishing shooting star!
      if (
        this.activeRealm === 'outdoor' &&
        !this.isWishMode &&
        this.raycaster.ray.direction.y > -0.05
      ) {
        this.markInteracted();
        this.outdoorEnv.spawnShootingStar(this.raycaster.ray.direction);
        this.callbacks.onSkyStarWished?.();
      }
      return;
    }

    const pickType = hit.object.userData?.pickType as PickType | undefined;

    if (pickType === 'ornament') {
      this.markInteracted();
      const mgr = this.activeRealm === 'outdoor' ? this.outdoorOrnaments : this.indoorCabin.ornaments;
      const chimeIdx = mgr.pulseOrnament(hit.object);
      this.callbacks.onOrnamentChimed?.(chimeIdx);
      return;
    }

    if (pickType === 'star') {
      this.igniteActiveTree();
      return;
    }

    if (pickType === 'gift') {
      this.markInteracted();
      const giftCol = this.activeRealm === 'outdoor' ? this.outdoorGifts : this.indoorCabin.gifts;
      const res = giftCol.interactGift(hit.object);
      if (res) {
        const mgr = this.activeRealm === 'outdoor' ? this.outdoorOrnaments : this.indoorCabin.ornaments;
        const localPos = mgr.group.worldToLocal(res.worldPos.clone());
        mgr.emitBurst(localPos, 28);
        this.callbacks.onGiftUnwrapped?.(res.giftIndex, res.opened);
      }
      return;
    }

    if (pickType === 'enter-cabin' && !this.isWishMode) {
      this.switchRealm('indoor');
      return;
    }

    if (pickType === 'exit-cabin' && !this.isWishMode) {
      this.switchRealm('outdoor');
      return;
    }

    if (pickType === 'open-letter' && !this.isWishMode) {
      this.markInteracted();
      this.callbacks.onOpenLetter?.();
      return;
    }

    if (pickType === 'stocking' && !this.isWishMode) {
      this.markInteracted();
      const idx = (hit.object.userData?.stockingIndex as number | undefined) ?? 0;
      this.indoorCabin.popStocking(idx);
      this.callbacks.onStockingPopped?.(idx);
      return;
    }

    if (pickType === 'train' && !this.isWishMode) {
      this.markInteracted();
      this.indoorCabin.boostTrain();
      this.callbacks.onTrainBoosted?.();
      return;
    }

    if (pickType === 'lamp' && !this.isWishMode) {
      this.markInteracted();
      const isOn = this.indoorCabin.toggleDeskLamp();
      this.callbacks.onLampToggled?.(isOn);
      return;
    }

    if (pickType === 'cocoa' && !this.isWishMode) {
      this.markInteracted();
      this.indoorCabin.swirlCocoaSteam();
      this.callbacks.onCocoaSipped?.();
      return;
    }

    if (pickType === 'gramophone' && !this.isWishMode) {
      this.markInteracted();
      this.indoorCabin.spinGramophone();
      this.callbacks.onGramophoneClicked?.();
      return;
    }

    if (pickType === 'piano' && !this.isWishMode) {
      this.markInteracted();
      const chordIdx = this.indoorCabin.playPianoAnim();
      this.callbacks.onPianoPlayed?.(chordIdx);
      return;
    }

    if (pickType === 'nutcracker' && !this.isWishMode) {
      this.markInteracted();
      this.indoorCabin.saluteNutcracker();
      this.callbacks.onNutcrackerSaluted?.();
      return;
    }

    if (pickType === 'clock' && !this.isWishMode) {
      this.markInteracted();
      this.indoorCabin.chimeClock();
      this.callbacks.onClockChimed?.();
      return;
    }

    if (pickType === 'fox' && !this.isWishMode) {
      this.markInteracted();
      this.indoorCabin.petSnowFox();
      this.callbacks.onFoxPetted?.();
      return;
    }

    if (pickType === 'telescope' && !this.isWishMode) {
      this.markInteracted();
      this.indoorCabin.aimTelescope();
      this.outdoorEnv.setAuroraBoost(2.0);
      this.outdoorEnv.summonSleigh();
      this.outdoorEnv.spawnShootingStar();
      this.callbacks.onTelescopeAimed?.();
      return;
    }

    if (pickType === 'fireplace' && !this.isWishMode) {
      this.markInteracted();
      this.indoorCabin.stokeFire();
      this.callbacks.onFireplaceStoked?.();
      return;
    }

    if (pickType === 'tree-surface') {
      this.markInteracted();
      const mgr = this.activeRealm === 'outdoor' ? this.outdoorOrnaments : this.indoorCabin.ornaments;
      const localPt = mgr.group.worldToLocal(hit.point.clone());
      const radial = new THREE.Vector3(localPt.x, 0, localPt.z);
      if (radial.lengthSq() > 0.0001) {
        radial.normalize().multiplyScalar(0.055);
        localPt.add(radial);
      }
      mgr.addOrnament(localPt, this.selectedColor, true, true);
      const total = this.getTotalUserOrnamentCount();
      this.callbacks.onOrnamentPlaced?.(total);
      if (total > 0 && total % 5 === 0) {
        this.igniteActiveTree();
      }
    }
  }

  private getActivePickables(): THREE.Object3D[] {
    if (this.activeRealm === 'outdoor') {
      return [
        this.outdoorTree.starHitMesh,
        ...this.outdoorOrnaments.getPickables(),
        ...this.outdoorGifts.getPickables(),
        this.village.cabinPortalHit,
        this.outdoorTree.surfaceProxy,
      ];
    }
    return this.indoorCabin.getPickables();
  }

  private handleResize(forceReframeOutdoor = false): void {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    const isMobile =
      Math.min(width, height) < 720 || (window.matchMedia?.('(pointer: coarse)').matches ?? false);
    const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 2.0 : 2.25);

    this.camera.aspect = width / height;
    if (this.activeRealm === 'indoor' && !this.flightActive) {
      this.camera.fov = this.getIndoorFov();
    } else if (
      this.activeRealm === 'outdoor' &&
      !this.flightActive &&
      (forceReframeOutdoor || !this.hasInteracted)
    ) {
      const { pos, target } = this.getOutdoorCameraPose();
      this.camera.position.copy(pos);
      this.controls.target.copy(target);
    }
    this.configureOrbitControlsForRealm(this.activeRealm);
    this.camera.updateProjectionMatrix();
    this.controls.update();
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(width, height);
  }

  private animate(): void {
    this.timer.update();
    const dt = Math.min(this.timer.getDelta(), 0.05);
    const elapsed = this.timer.getElapsed();

    // Opening camera sweep outdoors
    if (this.introActive) {
      this.introClock += dt / 1.45;
      const t = Math.min(1, this.introClock);
      const ease = 1 - Math.pow(1 - t, 3);
      this.camera.position.lerpVectors(this.introStartPos, this.introEndPos, ease);
      if (t >= 1) {
        this.introActive = false;
      }
    }

    // Continuous real-time 3D spline doorway fly-through (clamped-dt driven for silky frame-to-frame motion!)
    if (this.flightActive && this.flightPosCurve && this.flightTargetCurve) {
      this.flightElapsed += Math.min(dt, 0.036);
      const rawT = Math.min(1, this.flightElapsed / this.flightDuration);
      const ease = 0.5 - 0.5 * Math.cos(rawT * Math.PI);

      this.flightPosCurve.getPoint(ease, this.camera.position);
      this.flightTargetCurve.getPoint(ease, this.controls.target);
      this.camera.lookAt(this.controls.target);

      this.camera.fov = THREE.MathUtils.lerp(this.flightStartFov, this.flightEndFov, ease);
      this.camera.updateProjectionMatrix();

      if (this.flightTargetRealm === 'indoor') {
        this.village.setDoorOpen(THREE.MathUtils.smoothstep(rawT, 0.0, 0.26));
        this.glassDome.setOpacityFactor(1 - THREE.MathUtils.smoothstep(rawT, 0.14, 0.38));
        this.applyInteriorMix(THREE.MathUtils.smoothstep(rawT, 0.28, 0.84), rawT);
      } else {
        this.village.setDoorOpen(1 - THREE.MathUtils.smoothstep(rawT, 0.58, 0.96));
        this.glassDome.setOpacityFactor(THREE.MathUtils.smoothstep(rawT, 0.42, 0.78));
        this.applyInteriorMix(1 - THREE.MathUtils.smoothstep(rawT, 0.10, 0.60), rawT);
      }

      if (rawT >= 1) {
        this.flightActive = false;
        this.frostFocusActive = false;
        this.frostBlend = 0;
        this.activeRealm = this.flightTargetRealm;
        this.village.setDoorOpen(this.activeRealm === 'indoor' ? 1 : 0);
        this.glassDome.setOpacityFactor(this.activeRealm === 'indoor' ? 0 : 1);
        this.applyInteriorMix(this.activeRealm === 'indoor' ? 1 : 0);
        this.configureOrbitControlsForRealm(this.activeRealm);
        this.controls.enabled = true;
        this.controls.update();
        this.callbacks.onRealmChanged?.(this.activeRealm);
      }
    } else if (this.activeRealm === 'indoor' && (this.frostFocusActive || this.frostBlend > 0.004)) {
      const targetBlend = this.frostFocusActive ? 1 : 0;
      this.frostBlend += (targetBlend - this.frostBlend) * Math.min(1, dt * 6.5);
      if (!this.frostFocusActive && this.frostBlend < 0.01) {
        this.frostBlend = 0;
        this.camera.position.copy(this.frostSavedPos);
        this.controls.target.copy(this.frostSavedTarget);
        this.camera.fov = this.frostSavedFov;
        this.camera.updateProjectionMatrix();
        this.controls.update();
      } else {
        // Place camera just past the 3D window glass pane (backZ = -5.45) so live aurora, stars, snow & sleigh
        // fill the frosted drawing canvas cleanly without double mullions!
        const winCamPos = this.indoorLocalToWorld(new THREE.Vector3(3.35, 2.58, -5.62));
        const winCamTarget = this.indoorLocalToWorld(new THREE.Vector3(3.35, 2.95, -14.0));
        this.camera.position.lerpVectors(this.frostSavedPos, winCamPos, this.frostBlend);
        this.controls.target.lerpVectors(this.frostSavedTarget, winCamTarget, this.frostBlend);
        this.camera.fov = THREE.MathUtils.lerp(this.frostSavedFov, 54, this.frostBlend);
        this.camera.updateProjectionMatrix();
        this.camera.lookAt(this.controls.target);
      }
    } else {
      this.controls.update(dt);

      // Keep 360° indoor orbit camera strictly inside the cozy room using smooth Spring-Arm collision
      // so orbiting NEVER clips inside OR gets trapped behind the Christmas tree, walls, or furniture!
      if (this.activeRealm === 'indoor') {
        const localCam = this.indoorCabin.group.worldToLocal(this.camera.position.clone());
        const localTarget = this.indoorCabin.group.worldToLocal(this.controls.target.clone());
        let adjusted = false;

        const dx = localCam.x - localTarget.x;
        const dy = localCam.y - localTarget.y;
        const dz = localCam.z - localTarget.z;
        const horizDist = Math.hypot(dx, dz);

        if (horizDist > 0.01) {
          const ux = dx / horizDist;
          const uz = dz / horizDist;
          let maxHorizDist = horizDist;

          // 1. Safe room interior walls boundary (clear of piano, sofa, bookshelf & hearth stonework)
          const xMin = -5.15;
          const xMax = 3.95;
          const zMin = -3.15;
          const zMax = 4.92;
          if (ux < -0.0001) maxHorizDist = Math.min(maxHorizDist, (xMin - localTarget.x) / ux);
          if (ux > 0.0001) maxHorizDist = Math.min(maxHorizDist, (xMax - localTarget.x) / ux);
          if (uz < -0.0001) maxHorizDist = Math.min(maxHorizDist, (zMin - localTarget.z) / uz);
          if (uz > 0.0001) maxHorizDist = Math.min(maxHorizDist, (zMax - localTarget.z) / uz);

          // 2. Smooth 3D conical Spring-Arm barrier against the 4.15m Christmas Tree at (-3.55, -2.35):
          // Pulls camera gracefully IN FRONT of the outer pine boughs & baubles along the orbit arm!
          if (localCam.y < 4.75) {
            const treeHNorm = THREE.MathUtils.clamp((localCam.y - 0.35) / 4.25, 0, 1);
            const treeGuardR = 0.85 + (1 - treeHNorm * 0.72) * 1.18;
            const ocX = localTarget.x - -3.55;
            const ocZ = localTarget.z - -2.35;
            const b = ocX * ux + ocZ * uz;
            const c = ocX * ocX + ocZ * ocZ - treeGuardR * treeGuardR;
            const disc = b * b - c;
            if (disc > 0) {
              const tHit = -b - Math.sqrt(disc);
              if (tHit > 0.25 && tHit < maxHorizDist) {
                maxHorizDist = tHit;
              }
            }
          }

          if (maxHorizDist < horizDist) {
            const ratio = Math.max(0.24, maxHorizDist / horizDist);
            localCam.x = localTarget.x + dx * ratio;
            localCam.y = localTarget.y + dy * ratio;
            localCam.z = localTarget.z + dz * ratio;
            adjusted = true;
          }
        }

        // 3. Floor & chandelier vertical safety bounds
        const clampedY = THREE.MathUtils.clamp(localCam.y, 1.18, 4.12);
        if (clampedY !== localCam.y) {
          localCam.y = clampedY;
          adjusted = true;
        }

        if (adjusted) {
          this.indoorCabin.group.localToWorld(localCam);
          this.camera.position.copy(localCam);
          this.camera.lookAt(this.controls.target);
        }
      }
    }

    // Physical globe shake wobble outdoors only (never tilts the floor when standing inside the cabin!)
    if (this.activeRealm === 'outdoor' && !this.flightActive && this.globeWobble > 0.003) {
      this.globeWobble *= Math.exp(-dt * 3.4);
      this.globePivot.rotation.z = Math.sin(elapsed * 22) * this.globeWobble * 0.075 * this.wobbleDir;
      this.globePivot.rotation.x = Math.cos(elapsed * 18) * this.globeWobble * 0.04;
    } else if (this.globePivot.rotation.z !== 0 || this.globePivot.rotation.x !== 0) {
      this.globePivot.rotation.set(0, 0, 0);
    }

    // Only update active visible realms so mobile & desktop stay locked at silky 60fps!
    this.outdoorEnv.update(elapsed, dt);
    if (this.snowSystem.points.visible) {
      this.snowSystem.update(elapsed, dt);
    }

    if (this.globeBase.group.visible) {
      this.outdoorStage.update(elapsed, dt);
      this.globeBase.update(dt, this.musicPlaying);
    }
    const isPureIndoor = this.activeRealm === 'indoor' && !this.flightActive;
    if (!isPureIndoor) {
      this.village.update(elapsed, dt);
      this.outdoorTree.update(elapsed, dt);
      this.outdoorOrnaments.update(elapsed, dt);
      this.outdoorGifts.update(dt);
      this.glassDome.update(elapsed);
    }

    if (this.indoorCabin.visualGroup.visible) {
      this.indoorCabin.update(elapsed, dt, this.musicPlaying);
    }

    this.composer.render();
  }

  public dispose(): void {
    this.renderer.setAnimationLoop(null);
    if (this.orientationTimer !== null) window.clearTimeout(this.orientationTimer);
    window.removeEventListener('resize', this.boundResize);
    window.removeEventListener('orientationchange', this.boundOrientationChange);
    this.renderer.domElement.removeEventListener('pointerdown', this.boundPointerDown);
    this.renderer.domElement.removeEventListener('pointermove', this.boundPointerMove);
    this.renderer.domElement.removeEventListener('pointerup', this.boundPointerUp);
    this.renderer.domElement.removeEventListener('pointercancel', this.boundPointerCancel);

    this.controls.dispose();
    this.outdoorEnv.dispose();
    this.interiorEnv.dispose();
    this.outdoorStage.dispose();
    this.globeBase.dispose();
    this.village.dispose();
    this.outdoorTree.dispose();
    this.outdoorOrnaments.dispose();
    this.outdoorGifts.dispose();
    this.snowSystem.dispose();
    this.glassDome.dispose();
    this.indoorCabin.dispose();
    this.composer.dispose();
    this.renderer.dispose();
  }
}
