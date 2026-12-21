import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  LIGHTING_PRESETS,
  getBaseById,
  getTeaById,
} from '../game/data';
import { LOW_SIFT_THRESHOLD } from '../game/rules';
import type {
  CraftState,
  CraftStep,
  GamePhase,
  LightingMood,
  ToppingId,
} from '../game/types';
import { GLASS_STATION_POS, buildTeaRoomScene } from './teaRoomBuilder';
import {
  createDrinkGradientTexture,
  createDrinkTopFoamTexture,
  createMatchaFoamTextures,
  createMatchaPowderTextures,
} from './proceduralTextures';

export interface TeaRoomCanvasProps {
  phase: GamePhase;
  step: CraftStep;
  craft: CraftState;
  lightingMood: LightingMood;
  isPouringWater: boolean;
  isPouringMatcha: boolean;
  siftPulseKey: number;
  siftSneezeKey: number;
  toppingPulse: { id: ToppingId; seq: number } | null;
  onTapSifter: () => void;
  onSiftDragDelta: (deltaNorm: number, speed: number) => void;
  onStartPourWater: () => void;
  onStopPourWater: () => void;
  onWhiskDragMove: (dx: number, dy: number, speedPxMs: number, wReversed: boolean) => void;
  onQuickWhiskStroke: () => void;
  onClothWipeDelta: (delta: number) => void;
  onCatPetClick: () => void;
  masterScoopStage: 'ready' | 'scooped' | 'pouring';
  onMasterScoopStageChange: (stage: 'ready' | 'scooped' | 'pouring') => void;
  onCompleteMasterScoop: () => void;
  baseAdded: boolean;
  basePulseKey: number;
  onWebGLReady?: (capturePng: () => string | null) => void;
}

// Pre-allocated scratch helpers (zero GC inside animation loop)
const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();
const _currentLook = new THREE.Vector3(0, 0.6, 0);
const _pointerNdc = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();
const _tablePlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.03);
const _scoopPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.02);
const _planeHit = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _colA = new THREE.Color();
const _colB = new THREE.Color();
const _spoutTip = new THREE.Vector3();
const _chawanRim = new THREE.Vector3();
const _streamPt = new THREE.Vector3();
const _streamNext = new THREE.Vector3();
const _streamTang = new THREE.Vector3();
const _streamNorm = new THREE.Vector3();
const _streamBinorm = new THREE.Vector3();

function easeOutBounce(x: number): number {
  const n1 = 7.5625;
  const d1 = 2.75;
  if (x < 1 / d1) {
    return n1 * x * x;
  } else if (x < 2 / d1) {
    const t = x - 1.5 / d1;
    return n1 * t * t + 0.75;
  } else if (x < 2.5 / d1) {
    const t = x - 2.25 / d1;
    return n1 * t * t + 0.9375;
  } else {
    const t = x - 2.625 / d1;
    return n1 * t * t + 0.984375;
  }
}

function easeOutBack(x: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

export const TeaRoomCanvas: React.FC<TeaRoomCanvasProps> = (props) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const forceRenderRef = useRef<(() => void) | null>(null);
  const propsRef = useRef<TeaRoomCanvasProps>(props);
  propsRef.current = props;

  // Trigger counters for one-shot impulses
  const lastSiftKeyRef = useRef<number>(props.siftPulseKey);
  const lastSiftSneezeKeyRef = useRef<number>(props.siftSneezeKey);
  const sifterBounceRef = useRef<number>(0);
  const powderBurstRef = useRef<number>(0);
  const catSneezeStartRef = useRef<number>(0);
  const lastCatPetsRef = useRef<number>(props.craft.catPets);
  const catPetStartRef = useRef<number>(0);
  const lastToppingSeqRef = useRef<number>(0);
  const toppingAnimStartRef = useRef<Partial<Record<ToppingId, number>>>({});
  const lastWhiskStrokesRef = useRef<number>(props.craft.whiskStrokes);
  const buttonWhiskTimerRef = useRef<number>(0);
  const fluidMomentumRef = useRef<number>(0);
  const fluidSwirlAngleRef = useRef<number>(0);
  const matchaFlowMomentumRef = useRef<number>(0);
  const matchaSwirlAngleRef = useRef<number>(0);
  const lastBasePulseRef = useRef<number>(props.basePulseKey);
  const baseAnimStartRef = useRef<number>(0);
  const baseSwitchOnlyRef = useRef<boolean>(false);

  // Interactive drag state refs
  const activeDragModeRef = useRef<
    'none' | 'sift' | 'pour_water' | 'whisk' | 'wipe' | 'pet_cat' | 'master_scoop'
  >('none');
  const scoopDipStartRef = useRef<number>(0);
  const scoopPourStartRef = useRef<number>(0);
  const scoopCompletedFiredRef = useRef<boolean>(false);
  const scoopDragStartedStageRef = useRef<'ready' | 'scooped' | 'pouring'>('ready');
  const scoopCursorRef = useRef<{ x: number; z: number; active: boolean }>({
    x: -1.36,
    z: -0.02,
    active: false,
  });
  const lastCatSwipePetMsRef = useRef<number>(0);
  const lastPointerPosRef = useRef<{ x: number; y: number; t: number }>({ x: 0, y: 0, t: 0 });
  const pointerDownOriginRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const pointerMovedDistRef = useRef<number>(0);
  const whiskCursorRef = useRef<{
    x: number;
    z: number;
    vx: number;
    vz: number;
    active: boolean;
  }>({
    x: 0,
    z: 0,
    vx: 0,
    vz: 0,
    active: false,
  });
  const whiskAccumRef = useRef<{
    dist: number;
    dtMs: number;
    dx: number;
    dy: number;
    lastDirX: number;
    lastDirY: number;
  }>({
    dist: 0,
    dtMs: 0,
    dx: 0,
    dy: 0,
    lastDirX: 0,
    lastDirY: 0,
  });
  const clothOffsetRef = useRef<{ x: number; z: number }>({ x: -1.55, z: 0.65 });
  const prevFoamBucketRef = useRef<number>(-1);
  const prevFoamTeaIdRef = useRef<string>('');
  const prevPowderTeaIdRef = useRef<string>('');
  const prevDrinkKeyRef = useRef<string>('');
  const prevDrinkTopTeaRef = useRef<string>('');

  // React prop pulse watchers
  useEffect(() => {
    if (props.siftPulseKey !== lastSiftKeyRef.current) {
      lastSiftKeyRef.current = props.siftPulseKey;
      sifterBounceRef.current = 1.0;
      powderBurstRef.current = 1.0;
    }
  }, [props.siftPulseKey]);

  useEffect(() => {
    if (props.siftSneezeKey !== lastSiftSneezeKeyRef.current) {
      lastSiftSneezeKeyRef.current = props.siftSneezeKey;
      sifterBounceRef.current = 1.25;
      powderBurstRef.current = 1.8;
      catSneezeStartRef.current = performance.now();
    }
  }, [props.siftSneezeKey]);

  useEffect(() => {
    if (props.craft.catPets > lastCatPetsRef.current) {
      catPetStartRef.current = performance.now();
    }
    lastCatPetsRef.current = props.craft.catPets;
  }, [props.craft.catPets]);

  useEffect(() => {
    if (props.craft.whiskStrokes > lastWhiskStrokesRef.current) {
      buttonWhiskTimerRef.current = 0.55;
      fluidMomentumRef.current = Math.min(3.6, fluidMomentumRef.current + 1.15);
    }
    lastWhiskStrokesRef.current = props.craft.whiskStrokes;
  }, [props.craft.whiskStrokes]);

  useEffect(() => {
    if (props.toppingPulse && props.toppingPulse.seq !== lastToppingSeqRef.current) {
      lastToppingSeqRef.current = props.toppingPulse.seq;
      toppingAnimStartRef.current[props.toppingPulse.id] = performance.now();
    }
  }, [props.toppingPulse]);

  useEffect(() => {
    if (props.craft.triggeredEvent !== 'master_gaze' || props.craft.eventResolved) {
      scoopDipStartRef.current = 0;
      scoopPourStartRef.current = 0;
      scoopCompletedFiredRef.current = false;
      scoopCursorRef.current.active = false;
    }
  }, [props.craft.triggeredEvent, props.craft.eventResolved]);

  useEffect(() => {
    if (props.basePulseKey !== lastBasePulseRef.current) {
      const wasAdded = lastBasePulseRef.current > 0 && baseAnimStartRef.current > 0;
      lastBasePulseRef.current = props.basePulseKey;
      baseSwitchOnlyRef.current = wasAdded;
      baseAnimStartRef.current = performance.now();
    }
    if (!props.baseAdded) {
      baseAnimStartRef.current = 0;
      baseSwitchOnlyRef.current = false;
    }
  }, [props.basePulseKey, props.baseAdded]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // 1. Detect software WebGL cleanly via renderer string
    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param) ?? '');
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    // 2. Renderer & Scene Setup
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight,
    );

    container.appendChild(renderer.domElement);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#F3EFE6');
    scene.fog = new THREE.FogExp2('#F3EFE6', 0.036);

    // Mandatory studio environment map for metallic brass, kintsugi gold & glass
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envMap = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envMap;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      42,
      (container.clientWidth || window.innerWidth) /
        (container.clientHeight || window.innerHeight),
      0.1,
      45,
    );
    camera.position.set(1.35, 2.38, 5.25);
    camera.lookAt(1.45, 0.56, 0.15);

    // Warm/cool balanced 3-point tea room lighting rig
    const hemiLight = new THREE.HemisphereLight('#DCECF5', '#8B7963', 1.05);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#FFF8EB', 2.35);
    keyLight.position.set(3.2, 5.4, 2.8);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 18;
      const d = 5.5;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#FFF4DC', 0.85);
    rimLight.position.set(-3.0, 2.8, -2.5);
    scene.add(rimLight);

    // Build all composite 3D tea room props
    const maxAniso = isSoftwareGl ? 1 : renderer.capabilities.getMaxAnisotropy();
    const rig = buildTeaRoomScene(isSoftwareGl, maxAniso);
    scene.add(rig.root);

    // OrbitControls (only enabled in Result 360° inspection mode centered on isolated glass station)
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enabled = false;
    controls.enablePan = false;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 1.45;
    controls.maxDistance = 3.8;
    controls.minPolarAngle = 0.28;
    controls.maxPolarAngle = Math.PI * 0.46;
    controls.target.set(GLASS_STATION_POS.x, 0.72, GLASS_STATION_POS.z);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Expose synchronous snapshot capture for PNG card export
    propsRef.current.onWebGLReady?.(() => {
      try {
        renderer.render(scene, camera);
        return renderer.domElement.toDataURL('image/png');
      } catch {
        return null;
      }
    });

    // Dynamic texture handles for disposal
    let activeFoamMaps: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } | null = null;
    let activePowderMaps: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } | null = null;
    let activeDrinkGradTex: THREE.CanvasTexture | null = null;
    let activeDrinkTopTex: THREE.CanvasTexture | null = null;

    // Safe inner collision radius inside the Kintsugi bowl based on water level
    const getMaxWhiskRadius = (waterLevel: number) => {
      const waterFrac = waterLevel / 100;
      const innerWallR = 0.48 + waterFrac * 0.16;
      const chasenCrownAndTilt = 0.265;
      return Math.max(0.11, innerWallR - chasenCrownAndTilt);
    };

    // =========================================================================
    // POINTER & GESTURE INTERACTIONS ON 3D PROPS
    // =========================================================================
    const updatePointerNdc = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      _pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (e: PointerEvent) => {
      const p = propsRef.current;
      if (p.phase !== 'playing') return;
      updatePointerNdc(e.clientX, e.clientY);
      lastPointerPosRef.current = { x: e.clientX, y: e.clientY, t: performance.now() };
      pointerDownOriginRef.current = { x: e.clientX, y: e.clientY };
      pointerMovedDistRef.current = 0;
      _raycaster.setFromCamera(_pointerNdc, camera);

      // Event 3: Self-controlled 3D Natsume + Bamboo Chashaku scoop action
      if (p.craft.triggeredEvent === 'master_gaze' && !p.craft.eventResolved) {
        if (p.masterScoopStage === 'pouring') return;
        scoopDragStartedStageRef.current = p.masterScoopStage;
        const scoopHits = _raycaster.intersectObjects(
          [rig.natsumeHitProxy, rig.chashakuHitProxy, rig.chawanHitProxy],
          false,
        );
        const hitObj = scoopHits[0]?.object;

        if (p.masterScoopStage === 'ready') {
          const hitLeftHalf =
            _raycaster.ray.intersectPlane(_tablePlane, _planeHit) && _planeHit.x < -0.72;
          if (hitObj === rig.natsumeHitProxy || hitObj === rig.chashakuHitProxy || hitLeftHalf) {
            activeDragModeRef.current = 'master_scoop';
            scoopDipStartRef.current = performance.now();
            scoopCursorRef.current = { x: -1.72, z: -0.04, active: false };
            p.onMasterScoopStageChange('scooped');
          }
          return;
        }

        if (p.masterScoopStage === 'scooped') {
          if (hitObj === rig.chawanHitProxy) {
            scoopPourStartRef.current = performance.now();
            scoopCompletedFiredRef.current = false;
            scoopCursorRef.current.active = false;
            activeDragModeRef.current = 'none';
            p.onMasterScoopStageChange('pouring');
            return;
          }
          activeDragModeRef.current = 'master_scoop';
          if (_raycaster.ray.intersectPlane(_scoopPlane, _planeHit)) {
            scoopCursorRef.current = {
              x: THREE.MathUtils.clamp(_planeHit.x - 0.59, -1.9, -0.35),
              z: THREE.MathUtils.clamp(_planeHit.z, -0.36, 0.72),
              active: true,
            };
          } else {
            scoopCursorRef.current.active = true;
          }
          return;
        }
        return;
      }

      // Event 4: Direct 3D touch/pet on the calico shop cat「茶丸」
      if (p.craft.triggeredEvent === 'cat_jump' && !p.craft.eventResolved) {
        const catHits = _raycaster.intersectObject(rig.catHitProxy, false);
        if (catHits.length > 0) {
          activeDragModeRef.current = 'pet_cat';
          lastCatSwipePetMsRef.current = performance.now();
          p.onCatPetClick();
          return;
        }
        return;
      }

      const hasTableSpill =
        p.craft.triggeredEvent === 'overflow' &&
        !p.craft.eventResolved &&
        p.craft.wipeProgress < 96;

      // Event 1 or active overflow spill: Self-controlled 3D white linen cloth wiping on spilled tea table
      if (p.craft.triggeredEvent === 'overflow' && !p.craft.eventResolved) {
        activeDragModeRef.current = 'wipe';
        if (_raycaster.ray.intersectPlane(_tablePlane, _planeHit)) {
          clothOffsetRef.current.x = THREE.MathUtils.clamp(_planeHit.x, -1.75, 0.75);
          clothOffsetRef.current.z = THREE.MathUtils.clamp(_planeHit.z, 0.05, 1.38);
        }
        return;
      }

      if (hasTableSpill) {
        const clothHits = _raycaster.intersectObjects(
          [rig.clothHitProxy, rig.overflowPuddle],
          false,
        );
        if (clothHits.length > 0) {
          activeDragModeRef.current = 'wipe';
          return;
        }
      }

      const eventBlocking = p.craft.triggeredEvent !== null && !p.craft.eventResolved;

      if (p.step === 1) {
        // Allow clicking or dragging anywhere on the canvas/tea room to sift
        activeDragModeRef.current = 'sift';
      } else if (p.step === 2 && !eventBlocking && p.craft.waterLevel < 98) {
        // Allow pressing/holding anywhere on blank space to pour 80°C hot water
        activeDragModeRef.current = 'pour_water';
        p.onStartPourWater();
      } else if (p.step === 3 && !eventBlocking && !p.craft.whiskFinished) {
        // Allow clicking or dragging anywhere on blank space to whisk
        activeDragModeRef.current = 'whisk';
        whiskCursorRef.current.active = true;
        whiskAccumRef.current = {
          dist: 0,
          dtMs: 0,
          dx: 0,
          dy: 0,
          lastDirX: 0,
          lastDirY: 0,
        };
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const mode = activeDragModeRef.current;
      const p = propsRef.current;
      if (p.phase === 'playing' && p.craft.triggeredEvent === 'cat_jump' && !p.craft.eventResolved) {
        updatePointerNdc(e.clientX, e.clientY);
        _raycaster.setFromCamera(_pointerNdc, camera);
        const catHits = _raycaster.intersectObject(rig.catHitProxy, false);
        renderer.domElement.style.cursor = catHits.length > 0 ? 'pointer' : 'default';
        if (mode === 'pet_cat' && catHits.length > 0) {
          const nowMs = performance.now();
          if (nowMs - lastCatSwipePetMsRef.current > 260) {
            lastCatSwipePetMsRef.current = nowMs;
            p.onCatPetClick();
          }
          return;
        }
      } else if (
        p.phase === 'playing' &&
        p.craft.triggeredEvent === 'master_gaze' &&
        !p.craft.eventResolved
      ) {
        if (mode === 'master_scoop') {
          renderer.domElement.style.cursor = 'grabbing';
        } else {
          updatePointerNdc(e.clientX, e.clientY);
          _raycaster.setFromCamera(_pointerNdc, camera);
          const targets =
            p.masterScoopStage === 'ready'
              ? [rig.natsumeHitProxy, rig.chashakuHitProxy]
              : p.masterScoopStage === 'scooped'
                ? [rig.chashakuHitProxy, rig.chawanHitProxy]
                : [];
          const hits = targets.length > 0 ? _raycaster.intersectObjects(targets, false) : [];
          renderer.domElement.style.cursor =
            hits.length > 0
              ? p.masterScoopStage === 'scooped' && hits[0].object === rig.chawanHitProxy
                ? 'pointer'
                : 'grab'
              : 'default';
        }
      } else if (renderer.domElement.style.cursor !== 'default') {
        renderer.domElement.style.cursor = 'default';
      }

      if (mode === 'none') return;
      const now = performance.now();
      const dx = e.clientX - lastPointerPosRef.current.x;
      const dy = e.clientY - lastPointerPosRef.current.y;
      const dtMs = Math.max(8, now - lastPointerPosRef.current.t);
      lastPointerPosRef.current = { x: e.clientX, y: e.clientY, t: now };
      pointerMovedDistRef.current = Math.max(
        pointerMovedDistRef.current,
        Math.hypot(
          e.clientX - pointerDownOriginRef.current.x,
          e.clientY - pointerDownOriginRef.current.y,
        ),
      );

      if (
        mode === 'master_scoop' &&
        p.craft.triggeredEvent === 'master_gaze' &&
        !p.craft.eventResolved &&
        p.masterScoopStage === 'scooped'
      ) {
        if (
          scoopDragStartedStageRef.current === 'ready' &&
          pointerMovedDistRef.current < 26
        ) {
          return;
        }
        updatePointerNdc(e.clientX, e.clientY);
        _raycaster.setFromCamera(_pointerNdc, camera);
        if (_raycaster.ray.intersectPlane(_scoopPlane, _planeHit)) {
          scoopCursorRef.current.x = THREE.MathUtils.clamp(_planeHit.x - 0.59, -1.9, -0.35);
          scoopCursorRef.current.z = THREE.MathUtils.clamp(_planeHit.z, -0.36, 0.72);
          scoopCursorRef.current.active = true;
        }
        return;
      }

      const dist = Math.hypot(dx, dy);
      if (dist < 2) return;

      if (mode === 'sift' && p.step === 1) {
        const speed = dist / dtMs;
        sifterBounceRef.current = Math.min(1.0, sifterBounceRef.current + 0.35);
        powderBurstRef.current = 1.0;
        p.onSiftDragDelta(Math.min(0.14, Math.abs(dx) * 0.0024), speed);
      } else if (mode === 'whisk' && p.step === 3 && !p.craft.whiskFinished) {
        const maxR = getMaxWhiskRadius(p.craft.waterLevel);
        let nx = whiskCursorRef.current.x + dx * 0.0038;
        let nz = whiskCursorRef.current.z + dy * 0.0038;
        const r = Math.hypot(nx, nz);
        if (r > maxR) {
          nx = (nx / r) * maxR;
          nz = (nz / r) * maxR;
        }
        whiskCursorRef.current.vx = THREE.MathUtils.clamp(dx * 0.025, -1, 1);
        whiskCursorRef.current.vz = THREE.MathUtils.clamp(dy * 0.025, -1, 1);
        whiskCursorRef.current.x = nx;
        whiskCursorRef.current.z = nz;
        fluidMomentumRef.current = Math.min(3.6, fluidMomentumRef.current + dist * 0.032);

        const acc = whiskAccumRef.current;
        acc.dist += dist;
        acc.dtMs += dtMs;
        acc.dx += dx;
        acc.dy += dy;

        if (acc.dist >= 20) {
          const strokeSpeed = acc.dist / Math.max(12, acc.dtMs);
          const dirLen = Math.hypot(acc.dx, acc.dy) || 1;
          const ndx = acc.dx / dirLen;
          const ndy = acc.dy / dirLen;
          const dot = acc.lastDirX * ndx + acc.lastDirY * ndy;
          const wReversed = acc.lastDirX === 0 && acc.lastDirY === 0 ? true : dot < 0.55;
          acc.lastDirX = ndx;
          acc.lastDirY = ndy;

          p.onWhiskDragMove(acc.dx, acc.dy, strokeSpeed, wReversed);
          acc.dist = 0;
          acc.dtMs = 0;
          acc.dx = 0;
          acc.dy = 0;
        }
      } else if (
        mode === 'wipe' &&
        p.craft.triggeredEvent === 'overflow' &&
        !p.craft.eventResolved &&
        p.craft.wipeProgress < 96
      ) {
        updatePointerNdc(e.clientX, e.clientY);
        _raycaster.setFromCamera(_pointerNdc, camera);
        let wipeEfficiency = 0.18;
        if (_raycaster.ray.intersectPlane(_tablePlane, _planeHit)) {
          const prevX = clothOffsetRef.current.x;
          const prevZ = clothOffsetRef.current.z;
          const nextX = THREE.MathUtils.clamp(_planeHit.x, -1.75, 0.75);
          const nextZ = THREE.MathUtils.clamp(_planeHit.z, 0.05, 1.38);
          const worldStep = Math.hypot(nextX - prevX, nextZ - prevZ);
          clothOffsetRef.current.x = nextX;
          clothOffsetRef.current.z = nextZ;
          // Higher wipe progress when scrubbing directly over the spilled tea puddle (-0.35, 0.72)
          const distToPuddle = Math.hypot(nextX - -0.35, nextZ - 0.72);
          wipeEfficiency = distToPuddle < 1.05 ? 5.0 : 1.0;
          p.onClothWipeDelta(Math.min(2.4, worldStep * wipeEfficiency));
        } else {
          p.onClothWipeDelta(Math.min(1.2, dist * 0.025));
        }
      }
    };

    const onPointerUp = () => {
      const p = propsRef.current;
      if (activeDragModeRef.current === 'pour_water') {
        p.onStopPourWater();
      } else if (
        activeDragModeRef.current === 'master_scoop' &&
        p.phase === 'playing' &&
        p.craft.triggeredEvent === 'master_gaze' &&
        !p.craft.eventResolved &&
        p.masterScoopStage === 'scooped'
      ) {
        const tipX = scoopCursorRef.current.x + 0.59;
        const tipZ = scoopCursorRef.current.z;
        const distToBowl = Math.hypot(tipX - -0.35, tipZ - 0.08);
        const allowSingleGesturePour =
          scoopDragStartedStageRef.current === 'scooped'
            ? distToBowl < 0.78
            : pointerMovedDistRef.current >= 56 && distToBowl < 0.62;
        if (allowSingleGesturePour && scoopCursorRef.current.active) {
          scoopPourStartRef.current = performance.now();
          scoopCompletedFiredRef.current = false;
          p.onMasterScoopStageChange('pouring');
        }
        scoopCursorRef.current.active = false;
      } else if (
        activeDragModeRef.current === 'sift' &&
        p.phase === 'playing' &&
        p.step === 1 &&
        pointerMovedDistRef.current < 12
      ) {
        p.onTapSifter();
      } else if (
        activeDragModeRef.current === 'whisk' &&
        p.phase === 'playing' &&
        p.step === 3 &&
        !p.craft.whiskFinished &&
        pointerMovedDistRef.current < 16
      ) {
        p.onQuickWhiskStroke();
      }
      activeDragModeRef.current = 'none';
      whiskCursorRef.current.active = false;
      whiskCursorRef.current.vx = 0;
      whiskCursorRef.current.vz = 0;
    };

    const domEl = renderer.domElement;
    domEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    window.addEventListener('blur', onPointerUp);

    // =========================================================================
    // RESIZE HANDLER
    // =========================================================================
    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // =========================================================================
    // MAIN ANIMATION LOOP (Clamped dt & Software-WebGL afterDraw pacing)
    // =========================================================================
    let lastTimeMs = performance.now();
    const startTimeMs = lastTimeMs;
    let frameId = 0;
    let disposed = false;
    let prevPhase: GamePhase = propsRef.current.phase;
    let prevStep: CraftStep = propsRef.current.step;

    function afterDraw(cb: () => void) {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function updateScene(dt: number, elapsed: number) {
      const p = propsRef.current;
      const { craft, phase, step, lightingMood } = p;
      const tea = getTeaById(craft.teaId);
      const base = getBaseById(craft.baseId);
      const isPortrait = camera.aspect < 0.85;

      // 1) Lighting & Mood Interpolation
      const moodPreset =
        LIGHTING_PRESETS.find((m) => m.id === (phase === 'result' ? lightingMood : 'morning')) ??
        LIGHTING_PRESETS[0];

      _colA.set(moodPreset.bgHex);
      if (scene.background instanceof THREE.Color) {
        scene.background.lerp(_colA, 1 - Math.exp(-4 * dt));
      }
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.lerp(_colA, 1 - Math.exp(-4 * dt));
      }
      keyLight.color.lerp(_colB.set(moodPreset.keyColor), 1 - Math.exp(-4 * dt));
      keyLight.intensity = THREE.MathUtils.damp(keyLight.intensity, moodPreset.keyIntensity, 4, dt);
      hemiLight.color.lerp(_colB.set(moodPreset.hemiSky), 1 - Math.exp(-4 * dt));
      hemiLight.groundColor.lerp(_colB.set(moodPreset.hemiGround), 1 - Math.exp(-4 * dt));
      hemiLight.intensity = THREE.MathUtils.damp(
        hemiLight.intensity,
        moodPreset.hemiIntensity,
        4,
        dt,
      );
      renderer.toneMappingExposure = THREE.MathUtils.damp(
        renderer.toneMappingExposure,
        moodPreset.exposure,
        4,
        dt,
      );

      // Gentle wind-blown sumi-e bamboo shadow sway on Shoji screen
      rig.bambooShadowPlane.position.x = 1.6 + Math.sin(elapsed * 0.52) * 0.05;
      rig.bambooShadowPlane.rotation.z =
        Math.sin(elapsed * 0.65) * 0.012 + Math.sin(elapsed * 1.45) * 0.004;

      // 2) Camera Choreography per Game Phase & Step (Portrait & Landscape Adaptive)
      const portraitZBoost = isPortrait ? 1.15 : 0;
      if (phase === 'result') {
        if (prevPhase !== 'result') {
          rig.chawanGroup.position.set(-0.35, 0.025, 0.08);
          rig.chawanGroup.rotation.z = 0;
          rig.chasenGroup.position.set(0.82, 0.025, 0.76);
          rig.chasenGroup.rotation.set(0, 0, 0);
          rig.glassPourStream.visible = false;
          toppingAnimStartRef.current = {};
          if (isPortrait) {
            camera.position.set(GLASS_STATION_POS.x, 1.55, 3.35);
            controls.target.set(GLASS_STATION_POS.x, 0.66, GLASS_STATION_POS.z);
          } else {
            // Isolated Kiriko glass frames right-of-center away from left appraisal card
            camera.position.set(GLASS_STATION_POS.x - 0.42, 1.52, 2.95);
            controls.target.set(GLASS_STATION_POS.x - 0.34, 0.72, GLASS_STATION_POS.z);
          }
          controls.enabled = true;
          controls.update();
        }
        controls.enabled = true;
        controls.update();
      } else {
        controls.enabled = false;
        if (phase === 'title') {
          _camTargetPos.set(
            (isPortrait ? 0.55 : 2.1) + Math.sin(elapsed * 0.25) * 0.14,
            isPortrait ? 2.68 : 2.48,
            (isPortrait ? 4.35 : 5.95) + portraitZBoost * 0.5,
          );
          _camTargetLook.set(isPortrait ? 0.45 : 2.15, 0.56, 0.15);
        } else if (step === 1) {
          // Steeper top-down view so BOTH the ornate brass sifter AND the powdery matcha pile inside the bowl are clearly visible
          _camTargetPos.set(-0.35, isPortrait ? 2.88 : 2.74, 1.46 + portraitZBoost);
          _camTargetLook.set(-0.35, 0.28, 0.08);
        } else if (step === 2) {
          if (craft.triggeredEvent === 'overflow' && !craft.eventResolved) {
            _camTargetPos.set(-0.55, isPortrait ? 2.42 : 2.18, 2.55 + portraitZBoost);
            _camTargetLook.set(-0.55, 0.2, 0.62);
          } else if (craft.triggeredEvent === 'master_gaze' && !craft.eventResolved) {
            _camTargetPos.set(-0.72, isPortrait ? 2.66 : 2.34, 3.06 + portraitZBoost);
            _camTargetLook.set(-0.74, 0.78, 0.14);
          } else if (craft.triggeredEvent === 'cat_jump' && !craft.eventResolved) {
            _camTargetPos.set(0.34, isPortrait ? 2.15 : 1.96, 2.72 + portraitZBoost);
            _camTargetLook.set(0.24, 0.42, 0.34);
          } else {
            _camTargetPos.set(0.24, isPortrait ? 2.08 : 1.94, 2.66 + portraitZBoost);
            _camTargetLook.set(0.08, 0.62, 0.05);
          }
        } else if (step === 3) {
          _camTargetPos.set(-0.35, isPortrait ? 2.45 : 2.28, 1.72 + portraitZBoost * 0.75);
          _camTargetLook.set(-0.35, 0.32, 0.08);
        } else {
          // Step 4: Isolated Kiriko glass plating station framed high and wide so full tilted chawan & taller flowing matcha waterfall fit cleanly
          const targetCamX = GLASS_STATION_POS.x - (isPortrait ? 0.16 : 0.42);
          const targetLookX = GLASS_STATION_POS.x - (isPortrait ? 0.14 : 0.36);
          if (prevStep !== 4) {
            rig.chawanGroup.position.set(
              GLASS_STATION_POS.x - 1.55,
              0.025,
              GLASS_STATION_POS.z + 0.10,
            );
            rig.chawanGroup.rotation.z = 0;
            camera.position.set(targetCamX - 0.55, isPortrait ? 1.88 : 1.82, isPortrait ? 5.85 : 5.55);
            _currentLook.set(targetLookX - 0.35, isPortrait ? 0.42 : 0.64, GLASS_STATION_POS.z);
          }
          _camTargetPos.set(
            targetCamX,
            isPortrait ? 1.86 : 1.82,
            isPortrait ? 5.85 : 5.55,
          );
          _camTargetLook.set(
            targetLookX,
            isPortrait ? 0.42 : 0.64,
            GLASS_STATION_POS.z,
          );
        }
        if (prevStep === 4 && step !== 4) {
          rig.chawanGroup.position.set(-0.35, 0.025, 0.08);
          rig.chawanGroup.rotation.z = 0;
        }

        camera.position.x = THREE.MathUtils.damp(camera.position.x, _camTargetPos.x, 4.5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _camTargetPos.y, 4.5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _camTargetPos.z, 4.5, dt);
        _currentLook.x = THREE.MathUtils.damp(_currentLook.x, _camTargetLook.x, 5.0, dt);
        _currentLook.y = THREE.MathUtils.damp(_currentLook.y, _camTargetLook.y, 5.0, dt);
        _currentLook.z = THREE.MathUtils.damp(_currentLook.z, _camTargetLook.z, 5.0, dt);
        camera.lookAt(_currentLook);
      }
      prevPhase = phase;
      prevStep = step;

      // 3) Powdery Granular Matcha Material & Bowl Mound State
      if (prevPowderTeaIdRef.current !== craft.teaId) {
        prevPowderTeaIdRef.current = craft.teaId;
        if (activePowderMaps) {
          activePowderMaps.map.dispose();
          activePowderMaps.bumpMap.dispose();
        }
        activePowderMaps = createMatchaPowderTextures(tea.powderColor, maxAniso);
        rig.chawanPowderMat.map = activePowderMaps.map;
        rig.chawanPowderMat.bumpMap = activePowderMaps.bumpMap;
        rig.chawanPowderMat.color.set('#FFFFFF');
        rig.chawanPowderMat.needsUpdate = true;

        const dustMat = rig.chawanPowderDusting.material as THREE.MeshStandardMaterial;
        dustMat.map = activePowderMaps.map;
        dustMat.bumpMap = activePowderMaps.bumpMap;
        dustMat.needsUpdate = true;
      }

      const isDilutedVisual =
        craft.eventOutcome === 'diluted_tea' ||
        (craft.waterLevel > 18 && craft.siftProgress < LOW_SIFT_THRESHOLD);
      const dilutionMix =
        craft.eventOutcome === 'diluted_tea'
          ? 0.68
          : isDilutedVisual
            ? Math.min(0.62, 0.25 + (1 - craft.siftProgress / LOW_SIFT_THRESHOLD) * 0.42)
            : 0;

      _colA.set(tea.liquidColor);
      if (craft.eventOutcome === 'master_scoop') {
        _colB.set('#194612');
        _colA.lerp(_colB, 0.38);
      } else if (dilutionMix > 0) {
        _colB.set('#C8D8BE');
        _colA.lerp(_colB, dilutionMix);
      }
      rig.chawanLiquidMat.color.copy(_colA);
      (rig.powderPoints.material as THREE.PointsMaterial).color.set(
        craft.triggeredEvent === 'master_gaze' && !craft.eventResolved ? '#346E22' : tea.powderColor,
      );
      (rig.bowlPowderPoints.material as THREE.PointsMaterial).color.set(tea.powderColor);

      const siftFrac = craft.siftProgress / 100;
      const dissolveFrac = Math.min(1, craft.waterLevel / 45);
      const showBowlPowder = phase === 'playing' && dissolveFrac < 0.95;

      // Visibly present powder dusting + central mound inside bowl right from Step 1
      const moundHeightScale = Math.max(
        0.04,
        (0.24 + siftFrac * 0.86) * (1 - dissolveFrac * 0.92),
      );
      const moundRadiusScale = 0.5 + siftFrac * 0.54;
      rig.chawanPowderMound.visible = showBowlPowder;
      rig.chawanPowderMound.scale.set(moundRadiusScale, moundHeightScale, moundRadiusScale);

      rig.chawanPowderDusting.visible = showBowlPowder;
      const dustingMat = rig.chawanPowderDusting.material as THREE.MeshStandardMaterial;
      dustingMat.opacity = (0.48 + siftFrac * 0.48) * (1 - dissolveFrac);

      rig.bowlPowderPoints.visible = showBowlPowder;
      (rig.bowlPowderPoints.material as THREE.PointsMaterial).opacity =
        (0.45 + siftFrac * 0.5) * (1 - dissolveFrac);
      rig.bowlPowderPoints.scale.set(
        0.55 + siftFrac * 0.45,
        0.35 + siftFrac * 0.65 * (1 - dissolveFrac * 0.85),
        0.55 + siftFrac * 0.45,
      );

      // Visible tea clumps in bowl
      for (let i = 0; i < rig.clumpMeshes.length; i++) {
        const showClump =
          phase === 'playing' && i < craft.remainingClumps && craft.foamDensity < 92;
        rig.clumpMeshes[i].visible = showClump;
        if (showClump && craft.waterLevel > 10) {
          rig.clumpMeshes[i].position.y = 0.205 + (craft.waterLevel / 100) * 0.34;
        } else {
          rig.clumpMeshes[i].position.y = 0.205;
        }
      }

      // 4) Step 1 Ornate Brass Sifter Animation & 220 Falling Powder Grains
      const showSifter = phase === 'playing' && step === 1;
      rig.sifterGroup.visible = showSifter;
      if (showSifter) {
        sifterBounceRef.current = THREE.MathUtils.damp(sifterBounceRef.current, 0, 8, dt);
        rig.sifterGroup.position.x =
          -0.35 + Math.sin(elapsed * 22) * sifterBounceRef.current * 0.14;
        rig.sifterGroup.position.y =
          1.5 + Math.abs(Math.sin(elapsed * 16)) * sifterBounceRef.current * 0.05;
        rig.sifterGroup.position.z = -0.02;
        rig.sifterGroup.rotation.x = 0.14 + Math.sin(elapsed * 18) * sifterBounceRef.current * 0.04;
        rig.sifterPowderDisc.scale.setScalar(Math.max(0.2, 1 - siftFrac * 0.7));
      }

      // Update falling powder snow particles (POOL = 220) for Step 1 sifter OR Step 2 master_gaze chashaku pour
      const nowPerf = performance.now();
      const scoopPourElapsed =
        p.masterScoopStage === 'pouring' && scoopPourStartRef.current > 0
          ? nowPerf - scoopPourStartRef.current
          : 0;
      const scoopPourParticlesActive =
        phase === 'playing' &&
        craft.triggeredEvent === 'master_gaze' &&
        !craft.eventResolved &&
        p.masterScoopStage === 'pouring' &&
        scoopPourElapsed > 180 &&
        scoopPourElapsed < 780;
      (rig.powderPoints.material as THREE.PointsMaterial).size = scoopPourParticlesActive
        ? 0.056
        : 0.038;
      const emitterMinY = scoopPourParticlesActive ? 0.56 : 0.25;
      const powderEmitActive = showSifter || scoopPourParticlesActive;

      powderBurstRef.current = Math.max(0, powderBurstRef.current - dt * 2.4);
      if (scoopPourParticlesActive) {
        powderBurstRef.current = Math.max(powderBurstRef.current, 1.45);
      }
      const pAttr = rig.powderPoints.geometry.attributes.position as THREE.BufferAttribute;
      const powderCount = rig.powderPositions.length / 3;
      for (let i = 0; i < powderCount; i++) {
        const idx = i * 3;
        if (!powderEmitActive && rig.powderPositions[idx + 1] <= emitterMinY) {
          rig.powderPositions[idx + 1] = -10;
        } else if (rig.powderPositions[idx + 1] > emitterMinY) {
          rig.powderVelocities[idx + 1] -= 2.3 * dt;
          rig.powderPositions[idx] += rig.powderVelocities[idx] * dt;
          rig.powderPositions[idx + 1] += rig.powderVelocities[idx + 1] * dt;
          rig.powderPositions[idx + 2] += rig.powderVelocities[idx + 2] * dt;
        } else if (powderEmitActive && powderBurstRef.current > 0.12 && Math.random() < 0.45) {
          const angle = Math.random() * Math.PI * 2;
          if (scoopPourParticlesActive) {
            const r = Math.random() * 0.09;
            rig.powderPositions[idx] = -0.35 + Math.cos(angle) * r;
            rig.powderPositions[idx + 1] = 1.14;
            rig.powderPositions[idx + 2] = 0.08 + Math.sin(angle) * r;
          } else {
            const r = Math.random() * 0.24;
            rig.powderPositions[idx] = rig.sifterGroup.position.x + Math.cos(angle) * r;
            rig.powderPositions[idx + 1] = rig.sifterGroup.position.y - 0.085;
            rig.powderPositions[idx + 2] = rig.sifterGroup.position.z + Math.sin(angle) * r;
          }
          rig.powderVelocities[idx] = (Math.random() - 0.5) * 0.14;
          rig.powderVelocities[idx + 1] = -0.25 - Math.random() * 0.28;
          rig.powderVelocities[idx + 2] = (Math.random() - 0.5) * 0.14;
        } else {
          rig.powderPositions[idx + 1] = -10;
        }
      }
      pAttr.needsUpdate = true;

      // 5) Step 2 Gooseneck Kettle Pouring & Fluid Swirl Dynamics
      const inWaterStep = phase === 'playing' && step === 2;
      const pouringWater = inWaterStep && p.isPouringWater;
      rig.kettleGroup.visible = !(phase === 'playing' && step === 4);
      const targetKettleX = pouringWater ? 0.92 : inWaterStep ? 1.08 : 1.65;
      const targetKettleY = pouringWater ? 1.15 : inWaterStep ? 0.92 : 0.025;
      const targetKettleZ = pouringWater ? 0.08 : inWaterStep ? 0.08 : -0.35;
      const targetKettleRotZ = pouringWater ? 0.44 : inWaterStep ? 0.14 : 0;

      const kettleDamp = pouringWater ? 16 : 9;
      rig.kettleGroup.position.x = THREE.MathUtils.damp(
        rig.kettleGroup.position.x,
        targetKettleX,
        kettleDamp,
        dt,
      );
      rig.kettleGroup.position.y = THREE.MathUtils.damp(
        rig.kettleGroup.position.y,
        targetKettleY,
        kettleDamp,
        dt,
      );
      rig.kettleGroup.position.z = THREE.MathUtils.damp(
        rig.kettleGroup.position.z,
        targetKettleZ,
        kettleDamp,
        dt,
      );
      rig.kettleGroup.rotation.z = THREE.MathUtils.damp(
        rig.kettleGroup.rotation.z,
        targetKettleRotZ,
        kettleDamp,
        dt,
      );
      rig.kettleGroup.updateMatrixWorld();

      if (pouringWater) {
        fluidMomentumRef.current = Math.min(2.6, fluidMomentumRef.current + dt * 3.5);
      } else {
        fluidMomentumRef.current = THREE.MathUtils.damp(fluidMomentumRef.current, 0, 1.8, dt);
      }
      fluidSwirlAngleRef.current += dt * (0.45 + fluidMomentumRef.current * 2.1);

      // Chawan Liquid height, dynamic swirl & layered micro-foam
      const waterFrac = craft.waterLevel / 100;
      const hasWater = craft.waterLevel > 1;
      const bowlDrain =
        phase === 'playing' && step === 4 ? Math.max(0.06, 1 - craft.pourProgress / 104) : 1;
      const effectiveWaterFrac = waterFrac * bowlDrain;
      const liquidY = 0.19 + effectiveWaterFrac * 0.44;
      const liquidWorldY = 0.025 + (hasWater ? 0.19 + waterFrac * 0.44 : 0.15);
      const radiusScale = 0.62 + effectiveWaterFrac * 0.36;

      // Dynamic world-space parabolic water stream from kettle spout to rising water level
      const streamActive = pouringWater && rig.kettleGroup.rotation.z > 0.22;
      rig.waterStreamMesh.visible = streamActive;
      let impactWorldX = -0.48;
      let impactWorldZ = 0.08;

      if (streamActive) {
        _spoutTip.set(-1.04, 0.96, 0).applyMatrix4(rig.kettleGroup.matrixWorld);
        const tiltFrac = THREE.MathUtils.clamp((rig.kettleGroup.rotation.z - 0.18) / 0.24, 0, 1);
        impactWorldX = THREE.MathUtils.clamp(_spoutTip.x - 0.14 * tiltFrac, -0.62, -0.14);
        impactWorldZ = _spoutTip.z;
        const impactWorldY = liquidWorldY - 0.018;

        rig.waterStreamTex.offset.y = -elapsed * 3.8;
        rig.waterStreamTex.offset.x = elapsed * 0.14;

        const sGeo = rig.waterStreamMesh.geometry;
        const sPos = sGeo.attributes.position as THREE.BufferAttribute;
        const rings = (sGeo.userData.rings as number) || 24;
        const segs = (sGeo.userData.segs as number) || 12;

        const evalStreamPoint = (t: number, out: THREE.Vector3) => {
          const arcX = 1 - Math.pow(1 - t, 1.6);
          const flutterX = Math.sin(t * 10 - elapsed * 20) * 0.004 * t;
          const flutterZ = Math.cos(t * 8 - elapsed * 16) * 0.003 * t;
          const arcY = Math.pow(t, 1.55);
          out.set(
            _spoutTip.x + (impactWorldX - _spoutTip.x) * arcX + flutterX,
            _spoutTip.y + (impactWorldY - _spoutTip.y) * arcY,
            _spoutTip.z + flutterZ,
          );
        };

        for (let r = 0; r <= rings; r++) {
          const t = r / rings;
          evalStreamPoint(t, _streamPt);
          evalStreamPoint(Math.min(1, t + 0.02), _streamNext);
          if (r === rings) {
            evalStreamPoint(t - 0.02, _streamNext);
            _streamTang.subVectors(_streamPt, _streamNext).normalize();
          } else {
            _streamTang.subVectors(_streamNext, _streamPt).normalize();
          }

          _streamBinorm.set(0, 0, 1);
          _streamNorm.crossVectors(_streamTang, _streamBinorm).normalize();
          _streamBinorm.crossVectors(_streamNorm, _streamTang).normalize();

          const taper = 1 - t * 0.36;
          const rayleighWave =
            1 +
            0.17 * Math.sin(t * 16 - elapsed * 28) +
            0.09 * Math.cos(t * 25 - elapsed * 42);
          const radius = 0.025 * taper * rayleighWave;

          for (let s = 0; s <= segs; s++) {
            const ang = (s / segs) * Math.PI * 2;
            const cA = Math.cos(ang) * radius;
            const sA = Math.sin(ang) * radius;
            const vIdx = r * (segs + 1) + s;
            sPos.setXYZ(
              vIdx,
              _streamPt.x + _streamNorm.x * cA + _streamBinorm.x * sA,
              _streamPt.y + _streamNorm.y * cA + _streamBinorm.y * sA,
              _streamPt.z + _streamNorm.z * cA + _streamBinorm.z * sA,
            );
          }
        }
        sPos.needsUpdate = true;
        sGeo.computeVertexNormals();

        // Splash crown & concentric ripples at water entry point
        rig.waterImpactCrown.visible = hasWater;
        if (hasWater) {
          rig.waterImpactCrown.position.set(impactWorldX, liquidWorldY + 0.015, impactWorldZ);
          rig.waterImpactCrown.rotation.y = elapsed * 5.2;
          rig.waterImpactCrown.scale.set(
            1 + Math.sin(elapsed * 26) * 0.15,
            0.85 + Math.cos(elapsed * 32) * 0.24,
            1 + Math.cos(elapsed * 22) * 0.15,
          );
          for (let i = 0; i < rig.waterImpactRings.length; i++) {
            const ring = rig.waterImpactRings[i];
            const ringPhase = (elapsed * 1.65 + i / rig.waterImpactRings.length) % 1;
            ring.visible = true;
            ring.position.set(impactWorldX, liquidWorldY + 0.009, impactWorldZ);
            ring.scale.setScalar(0.1 + ringPhase * (0.42 + waterFrac * 0.36) * 1.15);
            (ring.material as THREE.MeshBasicMaterial).opacity =
              Math.sin(ringPhase * Math.PI) * 0.85;
          }
        }
      } else {
        rig.waterImpactCrown.visible = false;
        for (let i = 0; i < rig.waterImpactRings.length; i++) {
          rig.waterImpactRings[i].visible = false;
        }
      }

      // Splash droplet beads jumping from hot water impact dimple
      const wsAttr = rig.waterSplashPoints.geometry.attributes.position as THREE.BufferAttribute;
      const wsCount = rig.waterSplashPositions.length / 3;
      for (let i = 0; i < wsCount; i++) {
        const idx = i * 3;
        if (rig.waterSplashPositions[idx + 1] > liquidWorldY - 0.02) {
          rig.waterSplashVelocities[idx + 1] -= 4.8 * dt;
          rig.waterSplashPositions[idx] += rig.waterSplashVelocities[idx] * dt;
          rig.waterSplashPositions[idx + 1] += rig.waterSplashVelocities[idx + 1] * dt;
          rig.waterSplashPositions[idx + 2] += rig.waterSplashVelocities[idx + 2] * dt;
          if (rig.waterSplashPositions[idx + 1] <= liquidWorldY - 0.01) {
            rig.waterSplashPositions[idx + 1] = -10;
          }
        } else if (streamActive && hasWater && Math.random() < 0.38) {
          const ang = Math.random() * Math.PI * 2;
          const speedR = 0.14 + Math.random() * 0.32;
          rig.waterSplashPositions[idx] = impactWorldX + Math.cos(ang) * 0.025;
          rig.waterSplashPositions[idx + 1] = liquidWorldY + 0.016;
          rig.waterSplashPositions[idx + 2] = impactWorldZ + Math.sin(ang) * 0.025;
          rig.waterSplashVelocities[idx] = Math.cos(ang) * speedR;
          rig.waterSplashVelocities[idx + 1] = 0.55 + Math.random() * 0.58;
          rig.waterSplashVelocities[idx + 2] = Math.sin(ang) * speedR;
        } else {
          rig.waterSplashPositions[idx + 1] = -10;
        }
      }
      wsAttr.needsUpdate = true;

      rig.chawanLiquid.visible =
        hasWater && !(phase === 'playing' && step === 4 && craft.pourProgress > 96);

      if (rig.chawanLiquid.visible) {
        rig.chawanLiquid.position.y = liquidY;
        rig.chawanLiquid.scale.set(radiusScale, 1, radiusScale);
        rig.chawanLiquid.rotation.y = fluidSwirlAngleRef.current * 0.45;
        rig.chawanLiquidMat.roughness = pouringWater ? 0.07 : 0.16;

        // Multi-ring radial waves + vortex spiral across polar liquid surface
        const liqGeo = rig.chawanLiquid.geometry;
        const pos = liqGeo.attributes.position as THREE.BufferAttribute;
        const origY = liqGeo.userData.origY as Float32Array;
        const flowBoost = fluidMomentumRef.current;
        const rippleAmp =
          step === 3 && (whiskCursorRef.current.active || flowBoost > 0.15)
            ? 0.008 + Math.min(0.022, flowBoost * 0.007)
            : pouringWater
              ? 0.021
              : 0.004;

        // Offset impact wave origin toward where the kettle jet lands inside the bowl
        const impactLocalX = streamActive
          ? THREE.MathUtils.clamp((impactWorldX - -0.35) / Math.max(0.4, radiusScale), -0.35, 0.35)
          : 0;
        const impactLocalZ = streamActive
          ? THREE.MathUtils.clamp((impactWorldZ - 0.08) / Math.max(0.4, radiusScale), -0.35, 0.35)
          : 0;
        const cosSwirl = Math.cos(-rig.chawanLiquid.rotation.y);
        const sinSwirl = Math.sin(-rig.chawanLiquid.rotation.y);
        const waveOriginX = impactLocalX * cosSwirl - impactLocalZ * sinSwirl;
        const waveOriginZ = impactLocalX * sinSwirl + impactLocalZ * cosSwirl;

        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i);
          const z = pos.getZ(i);
          const distCenter = Math.hypot(x, z);
          const distWave = Math.hypot(x - waveOriginX, z - waveOriginZ);
          const theta = Math.atan2(z, x);
          const radialWave = Math.sin(distWave * 24 - elapsed * 14) * rippleAmp;
          const spiralWave =
            Math.cos(distCenter * 12 - fluidSwirlAngleRef.current * 2.6 + theta * 3) *
            (rippleAmp * 0.58);
          // Taper wave slightly near ceramic outer rim to avoid clipping bowl edge
          const rimDamp = 1 - Math.pow(Math.min(1, distCenter / 0.64), 2.5) * 0.55;
          pos.setY(i, origY[i] + (radialWave + spiralWave) * rimDamp);
        }
        pos.needsUpdate = true;

        // Domed Velvety Ceremonial White Micro-Foam Layer (lacy floating white froth over deep green matcha)
        const foamFrac = craft.foamDensity / 100;
        rig.chawanFoamLayer.visible = foamFrac > 0.04;
        rig.chawanFoamLayer.position.y = liquidY + 0.016;
        rig.chawanFoamLayer.scale.set(radiusScale, 1, radiusScale);
        rig.chawanFoamLayer.rotation.y = fluidSwirlAngleRef.current * 0.45;
        rig.chawanFoamMat.opacity = Math.min(0.96, 0.55 + foamFrac * 0.42);

        const foamGeo = rig.chawanFoamLayer.geometry;
        const fPos = foamGeo.attributes.position as THREE.BufferAttribute;
        const fOrigY = foamGeo.userData.origY as Float32Array;
        for (let i = 0; i < fPos.count; i++) {
          const x = fPos.getX(i);
          const z = fPos.getZ(i);
          const dist = Math.hypot(x, z);
          const theta = Math.atan2(z, x);
          const radialWave = Math.sin(dist * 22 - elapsed * 11) * rippleAmp;
          const spiralWave =
            Math.cos(dist * 12 - fluidSwirlAngleRef.current * 2.4 + theta * 3) *
            (rippleAmp * 0.58);
          const rimDamp = 1 - Math.pow(Math.min(1, dist / 0.64), 2.5) * 0.55;
          fPos.setY(i, fOrigY[i] + (radialWave + spiralWave) * rimDamp);
        }
        fPos.needsUpdate = true;

        const foamBucket = Math.floor(craft.foamDensity / 12);
        if (foamBucket !== prevFoamBucketRef.current || prevFoamTeaIdRef.current !== craft.teaId) {
          prevFoamBucketRef.current = foamBucket;
          prevFoamTeaIdRef.current = craft.teaId;
          if (activeFoamMaps) {
            activeFoamMaps.map.dispose();
            activeFoamMaps.bumpMap.dispose();
          }
          activeFoamMaps = createMatchaFoamTextures(
            tea.liquidColor,
            tea.foamColor,
            foamFrac,
            maxAniso,
          );
          rig.chawanFoamMat.map = activeFoamMaps.map;
          rig.chawanFoamMat.bumpMap = activeFoamMaps.bumpMap;
          rig.chawanFoamMat.needsUpdate = true;
        }
      } else {
        rig.chawanFoamLayer.visible = false;
      }

      // Rising 80°C steam particles
      const steamActive = craft.waterLevel > 15 && phase === 'playing' && step >= 2 && step <= 3;
      const sAttr = rig.steamPoints.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < 45; i++) {
        const idx = i * 3;
        if (steamActive) {
          rig.steamPhases[i] = (rig.steamPhases[i] + dt * 0.42) % 1;
          const t = rig.steamPhases[i];
          const angle = i * 1.7 + elapsed * 0.8;
          const spread = 0.1 + t * 0.32;
          rig.steamPositions[idx] = -0.35 + Math.cos(angle) * spread;
          rig.steamPositions[idx + 1] = 0.55 + t * 0.95;
          rig.steamPositions[idx + 2] = 0.08 + Math.sin(angle) * spread;
        } else {
          rig.steamPositions[idx + 1] = -10;
        }
      }
      sAttr.needsUpdate = true;

      // 6) Step 3 Non-Clipping Bamboo Chasen Whisking Kinematics
      const inWhiskStep = phase === 'playing' && step === 3 && !craft.whiskFinished;
      buttonWhiskTimerRef.current = Math.max(0, buttonWhiskTimerRef.current - dt);

      let offsetX = whiskCursorRef.current.x;
      let offsetZ = whiskCursorRef.current.z;
      let tiltX = 0;
      let tiltZ = 0;

      if (inWhiskStep) {
        const maxR = getMaxWhiskRadius(craft.waterLevel);
        // Smooth W-pattern stroke when clicking button OR subtle natural swirl idle
        if (buttonWhiskTimerRef.current > 0 && !whiskCursorRef.current.active) {
          const wPhase = elapsed * 24;
          offsetX = Math.sin(wPhase) * (maxR * 0.82);
          offsetZ = Math.sin(wPhase * 2) * (maxR * 0.46);
          tiltZ = -Math.cos(wPhase) * 0.09;
          tiltX = Math.cos(wPhase * 2) * 0.06;
        } else if (whiskCursorRef.current.active) {
          tiltZ = -whiskCursorRef.current.vx * 0.11;
          tiltX = whiskCursorRef.current.vz * 0.09;
        }
        // Strict radial collision boundary so tines NEVER pierce bowl wall
        const dist = Math.hypot(offsetX, offsetZ);
        if (dist > maxR) {
          offsetX = (offsetX / dist) * maxR;
          offsetZ = (offsetZ / dist) * maxR;
        }
      }

      const safeChasenWhiskY = Math.max(1.08, (hasWater ? 0.025 + liquidY : 0.215) + 0.72);
      const chasenTargetX = inWhiskStep ? -0.35 + offsetX : 0.82;
      const chasenTargetY = inWhiskStep ? safeChasenWhiskY : 0.025;
      const chasenTargetZ = inWhiskStep ? 0.08 + offsetZ : 0.76;
      const chasenTargetRotX = inWhiskStep ? Math.PI + tiltX : 0;
      const chasenTargetRotZ = inWhiskStep ? tiltZ : 0;

      rig.chasenGroup.position.x = THREE.MathUtils.damp(
        rig.chasenGroup.position.x,
        chasenTargetX,
        16,
        dt,
      );
      rig.chasenGroup.position.y = THREE.MathUtils.damp(
        rig.chasenGroup.position.y,
        chasenTargetY,
        12,
        dt,
      );
      rig.chasenGroup.position.z = THREE.MathUtils.damp(
        rig.chasenGroup.position.z,
        chasenTargetZ,
        16,
        dt,
      );
      rig.chasenGroup.rotation.x = THREE.MathUtils.damp(
        rig.chasenGroup.rotation.x,
        chasenTargetRotX,
        12,
        dt,
      );
      rig.chasenGroup.rotation.z = THREE.MathUtils.damp(
        rig.chasenGroup.rotation.z,
        chasenTargetRotZ,
        14,
        dt,
      );

      // 7) Event Overlays in 3D: Overflow Puddle, Cloth Green Tinting, Master Scoop, Cat Jump
      const isOverflowActive =
        craft.triggeredEvent === 'overflow' &&
        !craft.eventResolved &&
        craft.eventOutcome !== 'clean_wipe' &&
        craft.eventOutcome !== 'broth_style' &&
        craft.wipeProgress < 96;
      rig.overflowPuddle.visible = isOverflowActive && phase === 'playing' && (step === 2 || step === 3);
      if (rig.overflowPuddle.visible) {
        const cleanFrac = Math.max(0.05, 1 - craft.wipeProgress / 100);
        rig.overflowPuddle.scale.set(1.25 * cleanFrac, 1, 0.75 * cleanFrac);
        rig.overflowPuddleMat.color.set(tea.liquidColor);
        rig.overflowPuddleMat.opacity = 0.85 * cleanFrac;
      }

      const wipeFactor = craft.wipeProgress / 100;
      _colA.set('#EBE6DA');
      _colB.set(tea.powderColor);
      rig.clothMat.color.copy(_colA).lerp(_colB, wipeFactor * 0.72);
      if (isOverflowActive) {
        rig.clothGroup.position.x = THREE.MathUtils.damp(
          rig.clothGroup.position.x,
          clothOffsetRef.current.x,
          18,
          dt,
        );
        rig.clothGroup.position.z = THREE.MathUtils.damp(
          rig.clothGroup.position.z,
          clothOffsetRef.current.z,
          18,
          dt,
        );
        const isWipingNow = activeDragModeRef.current === 'wipe';
        rig.clothGroup.rotation.y = THREE.MathUtils.damp(
          rig.clothGroup.rotation.y,
          isWipingNow ? Math.sin(elapsed * 18) * 0.18 : 0.05,
          14,
          dt,
        );
        rig.clothGroup.rotation.z = THREE.MathUtils.damp(
          rig.clothGroup.rotation.z,
          isWipingNow ? Math.cos(elapsed * 20) * 0.07 : 0,
          14,
          dt,
        );
      } else {
        rig.clothGroup.position.x = THREE.MathUtils.damp(rig.clothGroup.position.x, -1.5, 6, dt);
        rig.clothGroup.position.z = THREE.MathUtils.damp(rig.clothGroup.position.z, 0.65, 6, dt);
        rig.clothGroup.rotation.y = THREE.MathUtils.damp(rig.clothGroup.rotation.y, 0, 8, dt);
        rig.clothGroup.rotation.z = THREE.MathUtils.damp(rig.clothGroup.rotation.z, 0, 8, dt);
      }

      // Master Natsume Caddie & Tactile Self-Scoop Bamboo Chashaku (Event 3)
      const showScoop =
        phase === 'playing' && craft.triggeredEvent === 'master_gaze' && !craft.eventResolved;
      rig.natsumeGroup.visible = showScoop;
      rig.chashakuGroup.visible = showScoop;
      if (showScoop) {
        const scoopNow = performance.now();
        const dipAge = scoopDipStartRef.current > 0 ? scoopNow - scoopDipStartRef.current : 9999;
        const dipFrac = dipAge < 380 ? dipAge / 380 : 1;
        const pourAge = scoopPourStartRef.current > 0 ? scoopNow - scoopPourStartRef.current : 0;

        let targetX = -1.72;
        let targetY = 0.62 + Math.sin(elapsed * 2.4) * 0.022;
        let targetZ = -0.04;
        let targetRotX = 0;
        let targetRotZ = -0.14;

        if (p.masterScoopStage === 'ready') {
          rig.scoopPowder.visible = false;
          rig.scoopPowder.scale.set(1.25, 0.72, 1.04);
        } else if (p.masterScoopStage === 'scooped') {
          if (dipFrac < 1) {
            // Animated dip down into the Natsume caddy to scoop koicha matcha
            const dipWave = Math.sin(dipFrac * Math.PI);
            targetX = -1.96 + dipFrac * 0.28;
            targetY = 0.6 - dipWave * 0.22;
            targetZ = -0.04;
            targetRotZ = -0.26 + dipFrac * 0.4;
            rig.scoopPowder.visible = dipFrac > 0.42;
            const s = dipFrac > 0.42 ? THREE.MathUtils.clamp((dipFrac - 0.42) / 0.58, 0.2, 1) : 0.2;
            rig.scoopPowder.scale.set(1.25 * s, 0.72 * s, 1.04 * s);
          } else if (scoopCursorRef.current.active) {
            // Directly track pointer across the work plane above Natsume & Chawan
            targetX = scoopCursorRef.current.x;
            targetY = 1.1;
            targetZ = scoopCursorRef.current.z;
            const tipX = targetX + 0.59;
            const overBowl = Math.hypot(tipX - -0.35, targetZ - 0.08) < 0.72;
            targetRotZ = overBowl ? -0.1 : 0.05;
            rig.scoopPowder.visible = true;
            rig.scoopPowder.scale.set(1.25, 0.72, 1.04);
          } else {
            // Loaded and poised cleanly between Natsume & Chawan inviting next move
            targetX = -1.36;
            targetY = 1.04 + Math.cos(elapsed * 2.4) * 0.022;
            targetZ = 0.04;
            targetRotZ = 0.06;
            rig.scoopPowder.visible = true;
            rig.scoopPowder.scale.set(1.25, 0.72, 1.04);
          }
        } else if (p.masterScoopStage === 'pouring') {
          const pourFrac = THREE.MathUtils.clamp(pourAge / 850, 0, 1);
          targetX = -0.94;
          targetZ = 0.08;
          if (pourFrac < 0.26) {
            // Glide neatly over center of Chawan
            targetY = 1.24;
            targetRotX = 0.25 * (pourFrac / 0.26);
            targetRotZ = -0.05;
            rig.scoopPowder.visible = true;
            rig.scoopPowder.scale.set(1.25, 0.72, 1.04);
          } else if (pourFrac < 0.76) {
            // Twist wrist forward + gentle rim-tap bounce to shake powder into tea
            const tapPhase = (pourFrac - 0.26) / 0.5;
            const rimBounce = Math.abs(Math.sin(tapPhase * Math.PI * 2.5)) * 0.045;
            targetY = 1.18 - rimBounce;
            targetRotX = 1.48;
            targetRotZ = -0.12;
            fluidMomentumRef.current = Math.min(2.6, fluidMomentumRef.current + dt * 2.4);
            const remain = Math.max(0, 1 - tapPhase * 1.15);
            rig.scoopPowder.visible = remain > 0.05;
            rig.scoopPowder.scale.set(1.25 * remain, 0.72 * remain, 1.04 * remain);
          } else {
            // Lift away cleanly after dropping the scoop
            targetY = 1.32;
            targetRotX = 1.48 * (1 - (pourFrac - 0.76) / 0.24);
            targetRotZ = 0.04;
            rig.scoopPowder.visible = false;
          }

          if (pourFrac >= 1 && !scoopCompletedFiredRef.current) {
            scoopCompletedFiredRef.current = true;
            p.onCompleteMasterScoop();
          }
        }

        rig.chashakuGroup.position.x = THREE.MathUtils.damp(
          rig.chashakuGroup.position.x,
          targetX,
          16,
          dt,
        );
        rig.chashakuGroup.position.y = THREE.MathUtils.damp(
          rig.chashakuGroup.position.y,
          targetY,
          16,
          dt,
        );
        rig.chashakuGroup.position.z = THREE.MathUtils.damp(
          rig.chashakuGroup.position.z,
          targetZ,
          16,
          dt,
        );
        rig.chashakuGroup.rotation.x = THREE.MathUtils.damp(
          rig.chashakuGroup.rotation.x,
          targetRotX,
          16,
          dt,
        );
        rig.chashakuGroup.rotation.z = THREE.MathUtils.damp(
          rig.chashakuGroup.rotation.z,
          targetRotZ,
          16,
          dt,
        );
      } else {
        rig.scoopPowder.visible = false;
      }

      // Calico Shop Cat「茶丸」+ Sneeze Recoil + Happy Pet Hop
      const catOnTable =
        phase === 'playing' && craft.triggeredEvent === 'cat_jump' && !craft.eventResolved;
      const nowMs = performance.now();
      const sneezeAgeMs = catSneezeStartRef.current > 0 ? nowMs - catSneezeStartRef.current : 9999;
      const sneezeFrac = sneezeAgeMs < 720 ? sneezeAgeMs / 720 : 1;
      const sneezeHeadRotX =
        sneezeFrac < 0.22
          ? -0.34 * (sneezeFrac / 0.22)
          : sneezeFrac < 0.45
            ? 0.44 * Math.sin(((sneezeFrac - 0.22) / 0.23) * Math.PI)
            : sneezeFrac < 1
              ? Math.sin(sneezeFrac * Math.PI * 6) * (1 - sneezeFrac) * 0.14
              : 0;
      const sneezeHopY =
        sneezeFrac < 0.55 ? Math.sin((sneezeFrac / 0.55) * Math.PI) * 0.085 : 0;

      const petAgeMs = catPetStartRef.current > 0 ? nowMs - catPetStartRef.current : 9999;
      const petFrac = petAgeMs < 520 ? petAgeMs / 520 : 1;
      const petHopY = petFrac < 1 ? Math.sin(petFrac * Math.PI) * 0.095 : 0;
      const petHeadNod = petFrac < 1 ? Math.sin(petFrac * Math.PI * 2) * 0.22 : 0;

      const catTargetX = catOnTable ? 0.52 : step === 4 ? 0.95 : 1.82;
      const catTargetY = (catOnTable ? 0.03 : 0.0) + petHopY + sneezeHopY;
      const catTargetZ = catOnTable ? 0.55 : 0.85;
      const catTargetRotY = catOnTable ? -0.9 : -0.62;
      rig.catGroup.position.x = THREE.MathUtils.damp(rig.catGroup.position.x, catTargetX, 7, dt);
      rig.catGroup.position.y = THREE.MathUtils.damp(rig.catGroup.position.y, catTargetY, 12, dt);
      rig.catGroup.position.z = THREE.MathUtils.damp(rig.catGroup.position.z, catTargetZ, 7, dt);
      rig.catGroup.rotation.y = THREE.MathUtils.damp(rig.catGroup.rotation.y, catTargetRotY, 7, dt);
      rig.catTail.rotation.z =
        Math.sin(elapsed * (catOnTable || sneezeFrac < 1 ? 8.0 : 2.2)) * 0.38;
      rig.catHead.rotation.z = Math.sin(elapsed * 1.4) * 0.06;
      rig.catHead.rotation.x = sneezeHeadRotX + petHeadNod;

      // 8) Step 4: Isolated Kiriko Glass Station & Fluid Chawan Pouring
      const showGlass = phase === 'result' || (phase === 'playing' && step === 4);
      rig.glassGroup.visible = showGlass || phase === 'title';

      const pouringMatcha = phase === 'playing' && step === 4 && p.isPouringMatcha;
      const inStep4 = phase === 'playing' && step === 4;
      const chawanTargetX = pouringMatcha
        ? GLASS_STATION_POS.x - 1.36
        : inStep4
          ? GLASS_STATION_POS.x - 1.55
          : -0.35;
      const chawanTargetY = pouringMatcha ? 1.66 : 0.025;
      const chawanTargetZ = pouringMatcha
        ? GLASS_STATION_POS.z
        : inStep4
          ? GLASS_STATION_POS.z + 0.10
          : 0.08;
      const chawanTargetRotZ = pouringMatcha ? -0.78 : 0;
      const chawanDamp = inStep4 ? 15 : 6;

      rig.chawanGroup.position.x = THREE.MathUtils.damp(
        rig.chawanGroup.position.x,
        chawanTargetX,
        inStep4 ? 12 : chawanDamp,
        dt,
      );
      rig.chawanGroup.position.y = THREE.MathUtils.damp(
        rig.chawanGroup.position.y,
        chawanTargetY,
        inStep4 ? 16 : chawanDamp,
        dt,
      );
      rig.chawanGroup.position.z = THREE.MathUtils.damp(
        rig.chawanGroup.position.z,
        chawanTargetZ,
        chawanDamp,
        dt,
      );
      rig.chawanGroup.rotation.z = THREE.MathUtils.damp(
        rig.chawanGroup.rotation.z,
        chawanTargetRotZ,
        inStep4 ? 16 : chawanDamp,
        dt,
      );
      rig.chawanGroup.updateMatrixWorld();

      if (pouringMatcha) {
        matchaFlowMomentumRef.current = Math.min(2.6, matchaFlowMomentumRef.current + dt * 4.5);
      } else {
        matchaFlowMomentumRef.current = THREE.MathUtils.damp(
          matchaFlowMomentumRef.current,
          0,
          2.0,
          dt,
        );
      }
      matchaSwirlAngleRef.current += dt * (0.12 + matchaFlowMomentumRef.current * 0.95);

      // Empty-to-full glass pouring: cup starts empty at 0%; clicking a base fills lower 40%; matcha pour fills cleanly up to 100%
      const pourFrac =
        phase === 'title' ? 0.96 : THREE.MathUtils.clamp(craft.pourProgress / 100, 0, 1);
      const baseAnimAge =
        baseAnimStartRef.current > 0 ? performance.now() - baseAnimStartRef.current : 9999;
      const rawBaseEase =
        !p.baseAdded && phase !== 'title' && phase !== 'result'
          ? 0
          : baseAnimAge < 460
            ? 1 - Math.pow(1 - baseAnimAge / 460, 3)
            : 1;
      const baseAnimFrac = baseSwitchOnlyRef.current
        ? 0.72 + 0.28 * rawBaseEase
        : rawBaseEase;
      const minBaseLevel =
        phase === 'playing' && step === 4 && p.baseAdded ? 0.4 * baseAnimFrac : 0;
      const totalFillFrac = minBaseLevel + (1 - minBaseLevel) * pourFrac;
      const showBlendedDrink = pourFrac > 0.015;
      const colHeight = totalFillFrac * 1.06;
      const liquidSurfaceY = 0.11 + colHeight;
      const rBottom = 0.308;
      const rTop = 0.308 + 0.084 * totalFillFrac;
      const glassSurfaceWorldY = GLASS_STATION_POS.y + liquidSurfaceY;

      // Deformable world-space silky matcha pouring ribbon, impact crown & ripples
      const matchaStreamActive = pouringMatcha && rig.chawanGroup.rotation.z < -0.22;
      rig.glassPourStream.visible = matchaStreamActive;
      const mImpactX = GLASS_STATION_POS.x - 0.02;
      const mImpactZ = GLASS_STATION_POS.z + 0.03;
      const mImpactY = Math.max(GLASS_STATION_POS.y + 0.105, glassSurfaceWorldY - 0.02);

      if (matchaStreamActive) {
        _chawanRim.set(0.72, 0.81, 0).applyMatrix4(rig.chawanGroup.matrixWorld);
        rig.glassPourStreamMat.color.copy(rig.chawanLiquidMat.color);
        _colB.set(tea.powderColor);
        if (dilutionMix > 0) {
          _colB.lerp(rig.chawanLiquidMat.color, dilutionMix);
        }
        rig.glassPourStreamMat.emissive.copy(_colB);
        rig.glassPourStreamMat.emissiveIntensity = dilutionMix > 0 ? 0.14 : 0.24;
        rig.glassPourStreamTex.offset.y = -elapsed * 4.4;
        rig.glassPourStreamTex.offset.x = Math.sin(elapsed * 2.6) * 0.08;

        const mGeo = rig.glassPourStream.geometry;
        const mPos = mGeo.attributes.position as THREE.BufferAttribute;
        const rings = (mGeo.userData.rings as number) || 24;
        const segs = (mGeo.userData.segs as number) || 12;

        const evalMatchaPoint = (t: number, out: THREE.Vector3) => {
          const arcX = 1 - Math.pow(1 - t, 1.45);
          const arcY = Math.pow(t, 1.52);
          const ribbonSwayZ = Math.sin(t * 7.5 - elapsed * 14) * 0.014 * t;
          const ribbonSwayX = Math.cos(t * 9.0 - elapsed * 17) * 0.008 * t;
          out.set(
            _chawanRim.x + (mImpactX - _chawanRim.x) * arcX + ribbonSwayX,
            _chawanRim.y + (mImpactY - _chawanRim.y) * arcY,
            _chawanRim.z + (mImpactZ - _chawanRim.z) * t + ribbonSwayZ,
          );
        };

        for (let r = 0; r <= rings; r++) {
          const t = r / rings;
          evalMatchaPoint(t, _streamPt);
          if (r === rings) {
            evalMatchaPoint(t - 0.02, _streamNext);
            _streamTang.subVectors(_streamPt, _streamNext).normalize();
          } else {
            evalMatchaPoint(Math.min(1, t + 0.02), _streamNext);
            _streamTang.subVectors(_streamNext, _streamPt).normalize();
          }

          _streamBinorm.set(0, 0, 1);
          _streamNorm.crossVectors(_streamTang, _streamBinorm).normalize();
          _streamBinorm.crossVectors(_streamNorm, _streamTang).normalize();

          const taper = 1 - t * 0.36;
          const wave =
            1 +
            0.24 * Math.sin(t * 14 - elapsed * 24) +
            0.12 * Math.cos(t * 22 - elapsed * 36);
          const radiusN = 0.04 * taper * wave * (1 - t * 0.14);
          const radiusB = 0.056 * taper * wave;

          for (let s = 0; s <= segs; s++) {
            const ang = (s / segs) * Math.PI * 2;
            const cA = Math.cos(ang) * radiusN;
            const sA = Math.sin(ang) * radiusB;
            const vIdx = r * (segs + 1) + s;
            mPos.setXYZ(
              vIdx,
              _streamPt.x + _streamNorm.x * cA + _streamBinorm.x * sA,
              _streamPt.y + _streamNorm.y * cA + _streamBinorm.y * sA,
              _streamPt.z + _streamNorm.z * cA + _streamBinorm.z * sA,
            );
          }
        }
        mPos.needsUpdate = true;
        mGeo.computeVertexNormals();

        rig.matchaImpactCrown.visible = true;
        (rig.matchaImpactCrown.material as THREE.MeshStandardMaterial).color.copy(
          rig.chawanLiquidMat.color,
        );
        rig.matchaImpactCrown.position.set(mImpactX, glassSurfaceWorldY + 0.022, mImpactZ);
        rig.matchaImpactCrown.rotation.y = elapsed * 4.8;
        rig.matchaImpactCrown.scale.set(
          0.95 + Math.sin(elapsed * 24) * 0.2,
          0.92 + Math.cos(elapsed * 28) * 0.3,
          0.95 + Math.cos(elapsed * 20) * 0.2,
        );
        for (let i = 0; i < rig.matchaImpactRings.length; i++) {
          const ring = rig.matchaImpactRings[i];
          const ringPhase = (elapsed * 1.85 + i / rig.matchaImpactRings.length) % 1;
          ring.visible = true;
          ring.position.set(mImpactX, glassSurfaceWorldY + 0.012, mImpactZ);
          ring.scale.setScalar((0.08 + ringPhase * 0.56) * (0.76 + totalFillFrac * 0.24));
          const rMat = ring.material as THREE.MeshBasicMaterial;
          rMat.color.copy(rig.chawanLiquidMat.color);
          rMat.opacity = Math.sin(ringPhase * Math.PI) * 0.85;
        }
      } else {
        rig.matchaImpactCrown.visible = false;
        for (let i = 0; i < rig.matchaImpactRings.length; i++) {
          rig.matchaImpactRings[i].visible = false;
        }
      }

      // Emerald matcha droplets splashing above the rising drink surface
      const msAttr = rig.matchaSplashPoints.geometry.attributes.position as THREE.BufferAttribute;
      (rig.matchaSplashPoints.material as THREE.PointsMaterial).color.set(tea.powderColor);
      const msCount = rig.matchaSplashPositions.length / 3;
      let msActiveAny = false;
      for (let i = 0; i < msCount; i++) {
        const idx = i * 3;
        if (rig.matchaSplashPositions[idx + 1] > glassSurfaceWorldY - 0.02) {
          rig.matchaSplashVelocities[idx + 1] -= 4.6 * dt;
          rig.matchaSplashPositions[idx] += rig.matchaSplashVelocities[idx] * dt;
          rig.matchaSplashPositions[idx + 1] += rig.matchaSplashVelocities[idx + 1] * dt;
          rig.matchaSplashPositions[idx + 2] += rig.matchaSplashVelocities[idx + 2] * dt;
          if (rig.matchaSplashPositions[idx + 1] <= glassSurfaceWorldY - 0.01) {
            rig.matchaSplashPositions[idx + 1] = -10;
          } else {
            msActiveAny = true;
          }
        } else if (matchaStreamActive && Math.random() < 0.48) {
          const ang = Math.random() * Math.PI * 2;
          const speedR = 0.11 + Math.random() * 0.22;
          rig.matchaSplashPositions[idx] = mImpactX + Math.cos(ang) * 0.026;
          rig.matchaSplashPositions[idx + 1] = glassSurfaceWorldY + 0.022;
          rig.matchaSplashPositions[idx + 2] = mImpactZ + Math.sin(ang) * 0.026;
          rig.matchaSplashVelocities[idx] = Math.cos(ang) * speedR;
          rig.matchaSplashVelocities[idx + 1] = 0.52 + Math.random() * 0.58;
          rig.matchaSplashVelocities[idx + 2] = Math.sin(ang) * speedR;
          msActiveAny = true;
        } else {
          rig.matchaSplashPositions[idx + 1] = -10;
        }
      }
      rig.matchaSplashPoints.visible = matchaStreamActive || msActiveAny;
      msAttr.needsUpdate = true;

      // Render base liquid when user clicks a base liquid button before or early during matcha pour
      const showAddedBaseOnly =
        phase === 'playing' &&
        step === 4 &&
        p.baseAdded &&
        baseAnimFrac > 0.01 &&
        pourFrac < 0.18;
      rig.glassBaseLiquid.visible = showAddedBaseOnly;
      if (showAddedBaseOnly) {
        const bGeo = rig.glassBaseLiquid.geometry;
        const bPos = bGeo.attributes.position as THREE.BufferAttribute;
        const bOrigX = bGeo.userData.origX as Float32Array;
        const bOrigY = bGeo.userData.origY as Float32Array;
        const bOrigZ = bGeo.userData.origZ as Float32Array;
        for (let i = 0; i < bPos.count; i++) {
          const rad = bOrigY[i] > 0 ? rTop : rBottom;
          bPos.setX(i, bOrigX[i] * rad);
          bPos.setZ(i, bOrigZ[i] * rad);
        }
        bPos.needsUpdate = true;
        rig.glassBaseLiquid.scale.set(1, Math.max(0.01, colHeight), 1);
        rig.glassBaseLiquid.position.y = 0.11 + colHeight * 0.5;
        rig.glassBaseLiquidMat.color.set(base.color);
        rig.glassBaseLiquidMat.opacity =
          base.opacity * (showBlendedDrink ? Math.max(0, 1 - pourFrac * 6) : 1);
      }

      rig.sparkleBubbles.visible =
        showGlass && (showBlendedDrink || showAddedBaseOnly) && base.sparkling;
      if (rig.sparkleBubbles.visible) {
        const bubbleSpan = Math.max(0.04, colHeight - 0.05);
        const bubbleMaxR = rTop * 0.72;
        for (let i = 0; i < 36; i++) {
          const bPhase = (elapsed * 0.55 + i * 0.13) % 1;
          const angle = i * 2.3;
          const rad = Math.min(bubbleMaxR, 0.06 + ((i * 19) % 24) * 0.009);
          _dummy.position.set(
            Math.cos(angle) * rad,
            0.125 + bPhase * bubbleSpan,
            Math.sin(angle) * rad,
          );
          _dummy.scale.setScalar(0.75 + Math.sin(elapsed * 4 + i) * 0.25);
          _dummy.updateMatrix();
          rig.sparkleBubbles.setMatrixAt(i, _dummy.matrix);
        }
        rig.sparkleBubbles.instanceMatrix.needsUpdate = true;
      }

      rig.glassMatchaLayer.visible = showBlendedDrink;
      rig.glassMatchaTop.visible = showBlendedDrink && !craft.toppings.includes('sea_salt_foam');
      if (showBlendedDrink) {
        const layerGeo = rig.glassMatchaLayer.geometry;
        const lPos = layerGeo.attributes.position as THREE.BufferAttribute;
        const origX = layerGeo.userData.origX as Float32Array;
        const origY = layerGeo.userData.origY as Float32Array;
        const origZ = layerGeo.userData.origZ as Float32Array;
        for (let i = 0; i < lPos.count; i++) {
          const rad = origY[i] > 0 ? rTop : rBottom;
          lPos.setX(i, origX[i] * rad);
          lPos.setZ(i, origZ[i] * rad);
        }
        lPos.needsUpdate = true;

        rig.glassMatchaLayer.scale.set(1, colHeight, 1);
        rig.glassMatchaLayer.position.y = 0.11 + colHeight * 0.5;
        rig.glassMatchaLayer.rotation.y = matchaSwirlAngleRef.current;

        rig.glassMatchaTop.position.y = 0.11 + colHeight;
        rig.glassMatchaTop.scale.setScalar(rTop * 0.992);

        const pourBucket = Math.floor(pourFrac * 10);
        const dilutionTag = dilutionMix > 0 ? Math.round(dilutionMix * 10) : 0;
        const drinkKey = `${craft.baseId}:${craft.teaId}:${pourBucket}:${dilutionTag}`;
        if (drinkKey !== prevDrinkKeyRef.current) {
          prevDrinkKeyRef.current = drinkKey;
          const prevOffsetX = activeDrinkGradTex ? activeDrinkGradTex.offset.x : 0;
          if (activeDrinkGradTex) activeDrinkGradTex.dispose();
          const drinkHex = dilutionMix > 0 ? `#${rig.chawanLiquidMat.color.getHexString()}` : tea.liquidColor;
          activeDrinkGradTex = createDrinkGradientTexture(
            base.color,
            drinkHex,
            pourFrac,
            maxAniso,
          );
          activeDrinkGradTex.offset.x = prevOffsetX;
          rig.glassMatchaLayerMat.map = activeDrinkGradTex;
          rig.glassMatchaLayerMat.needsUpdate = true;
        }
        if (activeDrinkGradTex) {
          activeDrinkGradTex.offset.x =
            (activeDrinkGradTex.offset.x + dt * (0.04 + matchaFlowMomentumRef.current * 0.48)) %
            1;
        }
        const drinkTopKey = `${craft.teaId}:${dilutionTag}`;
        if (drinkTopKey !== prevDrinkTopTeaRef.current) {
          prevDrinkTopTeaRef.current = drinkTopKey;
          if (activeDrinkTopTex) activeDrinkTopTex.dispose();
          const drinkTopHex = dilutionMix > 0 ? `#${rig.chawanLiquidMat.color.getHexString()}` : tea.liquidColor;
          activeDrinkTopTex = createDrinkTopFoamTexture(drinkTopHex, maxAniso);
          rig.glassMatchaTopMat.map = activeDrinkTopTex;
          rig.glassMatchaTopMat.needsUpdate = true;
        }

        if (rig.glassMatchaTop.visible) {
          const topGeo = rig.glassMatchaTop.geometry;
          const tPos = topGeo.attributes.position as THREE.BufferAttribute;
          const tOrigY = topGeo.userData.origY as Float32Array;
          const pourWaveAmp = 0.005 + matchaFlowMomentumRef.current * 0.036;
          const cosR = Math.cos(-matchaSwirlAngleRef.current * 0.65);
          const sinR = Math.sin(-matchaSwirlAngleRef.current * 0.65);
          const waveOX = 0.14 * cosR - 0.05 * sinR;
          const waveOZ = 0.14 * sinR + 0.05 * cosR;
          rig.glassMatchaTop.rotation.y = matchaSwirlAngleRef.current * 0.65;

          for (let i = 0; i < tPos.count; i++) {
            const x = tPos.getX(i);
            const z = tPos.getZ(i);
            const distCenter = Math.hypot(x, z);
            const distImpact = Math.hypot(x - waveOX, z - waveOZ);
            const theta = Math.atan2(z, x);
            const radial = Math.sin(distImpact * 18 - elapsed * 14) * pourWaveAmp;
            const swirl =
              Math.cos(distCenter * 9 - matchaSwirlAngleRef.current * 2.5 + theta * 3) *
              (pourWaveAmp * 0.55);
            const rimDamp = 1 - Math.pow(Math.min(1, distCenter), 2.4) * 0.65;
            tPos.setY(i, tOrigY[i] + (radial + swirl) * rimDamp);
          }
          tPos.needsUpdate = true;
        }
      }
      const surfaceDeltaY = liquidSurfaceY - 1.17;
      const hasCheeseFoam = phase !== 'title' && craft.toppings.includes('sea_salt_foam');
      const animNowMs = performance.now();

      (Object.keys(rig.toppingGroups) as ToppingId[]).forEach((tid) => {
        const g = rig.toppingGroups[tid];
        const active =
          phase === 'title'
            ? tid === 'crystal_ice' || tid === 'hanami_dango'
            : craft.toppings.includes(tid);
        g.visible = active;
        if (!active) {
          g.position.set(0, 0, 0);
          g.rotation.set(0, 0, 0);
          g.scale.set(1, 1, 1);
          return;
        }

        const animStart = toppingAnimStartRef.current[tid] ?? 0;
        const animElapsed = animStart > 0 ? animNowMs - animStart : 9999;
        const t = animElapsed < 780 ? THREE.MathUtils.clamp(animElapsed / 780, 0, 1) : 1;

        const isFloatingSurface =
          tid === 'crystal_ice' ||
          tid === 'sea_salt_foam' ||
          tid === 'vanilla_ice_cream' ||
          tid === 'warabi_mochi';
        const bob = tid === 'crystal_ice' && t >= 1 ? Math.sin(elapsed * 2.1) * 0.015 : 0;
        const foamCrownBoost =
          hasCheeseFoam && (tid === 'vanilla_ice_cream' || tid === 'warabi_mochi') ? 0.048 : 0;
        const minSurfaceDelta =
          tid === 'crystal_ice'
            ? -0.825
            : tid === 'sea_salt_foam'
              ? -0.94
              : tid === 'vanilla_ice_cream'
                ? -1.01
                : -1.05;
        const clampedSurfaceDelta = Math.max(minSurfaceDelta, surfaceDeltaY);
        const effectiveTopY = 1.17 + clampedSurfaceDelta;
        const itemWallScale = Math.min(
          1.02,
          (0.326 + 0.08 * ((effectiveTopY - 0.05) / 1.18)) / 0.404,
        );
        const baseY = (isFloatingSurface ? clampedSurfaceDelta : 0) + foamCrownBoost + bob;

        if (t < 1) {
          if (tid === 'sea_salt_foam') {
            const pivotY = 1.12;
            const pSpring = easeOutBack(t);
            const dropY = Math.pow(1 - t, 3) * 0.24;
            const sy = THREE.MathUtils.clamp(0.24 + 0.76 * pSpring, 0.24, 1.12);
            const sxz = THREE.MathUtils.clamp(0.68 + 0.32 * pSpring, 0.68, 1.08);
            g.position.y = baseY + dropY + pivotY * (1 - sy);
            g.scale.set(itemWallScale * sxz, sy, itemWallScale * sxz);
            g.rotation.set(0, (1 - t) * 0.45, 0);
          } else if (tid === 'strawberry_puree' || tid === 'mango_puree') {
            const pivotY = 0.105;
            const pSpring = easeOutBack(t);
            const sy = THREE.MathUtils.clamp(0.14 + 0.86 * pSpring, 0.14, 1.08);
            const sxz = 0.85 + 0.15 * t;
            g.position.y = baseY + pivotY * (1 - sy);
            g.scale.set(sxz, sy, sxz);
            g.rotation.set(0, (1 - Math.pow(t, 0.6)) * 2.2, 0);
          } else if (tid === 'boba_pearl') {
            const pivotY = 0.14;
            const pBounce = easeOutBounce(t);
            const dropY = (1 - pBounce) * 0.66;
            const squash = Math.sin(t * Math.PI * 3) * (1 - t) * 0.14;
            const sy = 1 - squash;
            g.position.y = baseY + dropY + pivotY * (1 - sy);
            g.scale.set(1 + squash * 0.6, sy, 1 + squash * 0.6);
            g.rotation.set(0, (1 - t) * 0.9, 0);
          } else {
            // Solid/top items (crystal_ice, vanilla_ice_cream, hanami_dango, warabi_mochi)
            const pivotY =
              tid === 'crystal_ice' ? 1.06 : tid === 'warabi_mochi' ? 1.27 : 1.26;
            const pBounce = easeOutBounce(t);
            const dropY = (1 - pBounce) * 0.74;
            const squash = Math.sin(t * Math.PI * 3) * (1 - t) * 0.15;
            const sy = 1 - squash;
            g.position.y = baseY + dropY + pivotY * (1 - sy);
            const baseXZ = tid === 'crystal_ice' ? itemWallScale : 1;
            g.scale.set(baseXZ * (1 + squash * 0.7), sy, baseXZ * (1 + squash * 0.7));
            g.rotation.set(
              Math.cos(t * Math.PI * 3) * (1 - t) * 0.1,
              (1 - t) * 0.65,
              Math.sin(t * Math.PI * 4) * (1 - t) * 0.16,
            );
          }
        } else {
          toppingAnimStartRef.current[tid] = 0;
          g.position.y = baseY;
          g.rotation.set(0, 0, 0);
          if (tid === 'sea_salt_foam' || tid === 'crystal_ice') {
            g.scale.set(itemWallScale, 1, itemWallScale);
          } else {
            g.scale.set(1, 1, 1);
          }
        }
      });
    }

    function tick() {
      if (disposed) return;
      const nowMs = performance.now();
      const rawDt = (nowMs - lastTimeMs) / 1000;
      lastTimeMs = nowMs;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
      const elapsed = (nowMs - startTimeMs) / 1000;

      updateScene(dt, elapsed);
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    if (isSoftwareGl) {
      updateScene(0.016, 0);
      renderer.render(scene, camera);
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    // Allow immediate flush when entering result screen
    const forceRenderNow = () => {
      if (disposed) return;
      const elapsed = (performance.now() - startTimeMs) / 1000;
      updateScene(0.016, elapsed);
      renderer.render(scene, camera);
    };
    forceRenderRef.current = forceRenderNow;

    return () => {
      disposed = true;
      forceRenderRef.current = null;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      domEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('blur', onPointerUp);
      window.removeEventListener('resize', onResize);
      if (activeFoamMaps) {
        activeFoamMaps.map.dispose();
        activeFoamMaps.bumpMap.dispose();
      }
      if (activePowderMaps) {
        activePowderMaps.map.dispose();
        activePowderMaps.bumpMap.dispose();
      }
      if (activeDrinkGradTex) activeDrinkGradTex.dispose();
      if (activeDrinkTopTex) activeDrinkTopTex.dispose();
      controls.dispose();
      envMap.dispose();
      rig.dispose();
      renderer.dispose();
      if (domEl.parentNode === container) {
        container.removeChild(domEl);
      }
    };
  }, []);

  useEffect(() => {
    forceRenderRef.current?.();
  }, [props.phase, props.step, props.lightingMood]);

  return (
    <div
      ref={mountRef}
      data-testid="tea-room-canvas"
      className="fixed inset-0 w-full h-full overflow-hidden"
    />
  );
};
