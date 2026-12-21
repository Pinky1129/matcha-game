import * as THREE from 'three';
import {
  createBambooChasenTextures,
  createBambooMatTexture,
  createBambooShadowTexture,
  createBobaSyrupTexture,
  createBrassMeshTexture,
  createCheeseFoamTextures,
  createContactShadowTexture,
  createFruitPureeGradientTexture,
  createHinokiWoodTextures,
  createKintsugiGlazeTextures,
  createLinenClothTextures,
  createMatchaPowderTextures,
  createMatchaStreamTexture,
  createParticleSoftTexture,
  createPowderDustingAlphaMap,
  createShojiTexture,
  createSilkCordTextures,
  createVanillaIceCreamTextures,
  createWaterRippleRingTexture,
  createWaterStreamTexture,
} from './proceduralTextures';
import type { ToppingId } from '../game/types';

function createFoldedClothGeometry(
  width: number,
  height: number,
  depth: number,
  arch = 0.008,
): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(width, height, depth, 16, 4, 12);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const hw = width * 0.5;
  const hd = depth * 0.5;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = x / hw;
    const nz = z / hd;
    const edgeDist = Math.max(Math.abs(nx), Math.abs(nz));
    // Softly pillow corners & edges like folded natural hemp fabric
    const edgePinch = edgeDist > 0.72 ? Math.pow((edgeDist - 0.72) / 0.28, 2) * 0.58 : 0;
    const creaseWave = Math.sin(x * 16 + z * 8) * 0.003 + Math.cos(z * 14) * 0.0025;
    const pillow = (1 - (nx * nx * 0.45 + nz * nz * 0.45)) * arch;
    pos.setY(i, y * (1 - edgePinch) + (y > 0 ? pillow + creaseWave : -pillow * 0.12));
  }
  geo.computeVertexNormals();
  return geo;
}

function createPolarDiscGeometry(
  radius: number,
  rings: number,
  segments: number,
  domeHeight = 0,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Center vertex
  positions.push(0, domeHeight, 0);
  normals.push(0, 1, 0);
  uvs.push(0.5, 0.5);

  for (let r = 1; r <= rings; r++) {
    const t = r / rings;
    const rad = t * radius;
    const y = domeHeight * Math.cos(t * Math.PI * 0.5);
    for (let s = 0; s <= segments; s++) {
      const theta = (s / segments) * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      positions.push(cosT * rad, y, sinT * rad);
      normals.push(0, 1, 0);
      uvs.push(0.5 + cosT * t * 0.5, 0.5 + sinT * t * 0.5);
    }
  }

  const stride = segments + 1;
  // Inner fan
  for (let s = 0; s < segments; s++) {
    indices.push(0, 1 + s + 1, 1 + s);
  }
  // Outer rings
  for (let r = 1; r < rings; r++) {
    const rowStart = 1 + (r - 1) * stride;
    const nextRowStart = 1 + r * stride;
    for (let s = 0; s < segments; s++) {
      const a = rowStart + s;
      const b = rowStart + s + 1;
      const c = nextRowStart + s;
      const d = nextRowStart + s + 1;
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export interface TeaRoomRig {
  root: THREE.Group;
  shojiBackdrop: THREE.Mesh;
  bambooShadowPlane: THREE.Mesh;

  // Main props
  chawanGroup: THREE.Group;
  chawanPowderMound: THREE.Mesh;
  chawanPowderDusting: THREE.Mesh;
  bowlPowderPoints: THREE.Points;
  chawanPowderMat: THREE.MeshStandardMaterial;
  chawanLiquid: THREE.Mesh;
  chawanLiquidMat: THREE.MeshStandardMaterial;
  chawanFoamMat: THREE.MeshStandardMaterial;
  chawanFoamLayer: THREE.Mesh;
  clumpMeshes: THREE.Mesh[];

  sifterGroup: THREE.Group;
  sifterPowderDisc: THREE.Mesh;

  kettleGroup: THREE.Group;
  waterStreamMesh: THREE.Mesh;
  waterStreamTex: THREE.CanvasTexture;
  waterImpactCrown: THREE.Mesh;
  waterImpactRings: THREE.Mesh[];

  chasenGroup: THREE.Group;

  clothGroup: THREE.Group;
  clothMat: THREE.MeshPhysicalMaterial;

  overflowPuddle: THREE.Mesh;
  overflowPuddleMat: THREE.MeshStandardMaterial;

  natsumeGroup: THREE.Group;
  chashakuGroup: THREE.Group;
  scoopPowder: THREE.Mesh;

  catGroup: THREE.Group;
  catHead: THREE.Group;
  catTail: THREE.Group;

  glassStationGroup: THREE.Group;
  glassGroup: THREE.Group;
  glassBaseLiquid: THREE.Mesh;
  glassBaseLiquidMat: THREE.MeshStandardMaterial;
  glassMatchaLayer: THREE.Mesh;
  glassMatchaLayerMat: THREE.MeshStandardMaterial;
  glassMatchaTop: THREE.Mesh;
  glassMatchaTopMat: THREE.MeshStandardMaterial;
  glassPourStream: THREE.Mesh;
  glassPourStreamTex: THREE.CanvasTexture;
  glassPourStreamMat: THREE.MeshStandardMaterial;
  matchaImpactCrown: THREE.Mesh;
  matchaImpactRings: THREE.Mesh[];
  sparkleBubbles: THREE.InstancedMesh;
  toppingGroups: Record<ToppingId, THREE.Group>;

  // Particle pools
  powderPoints: THREE.Points;
  powderPositions: Float32Array;
  powderVelocities: Float32Array;
  waterSplashPoints: THREE.Points;
  waterSplashPositions: Float32Array;
  waterSplashVelocities: Float32Array;
  matchaSplashPoints: THREE.Points;
  matchaSplashPositions: Float32Array;
  matchaSplashVelocities: Float32Array;
  steamPoints: THREE.Points;
  steamPositions: Float32Array;
  steamPhases: Float32Array;

  // Raycast proxy targets
  sifterHitProxy: THREE.Mesh;
  chawanHitProxy: THREE.Mesh;
  clothHitProxy: THREE.Mesh;
  natsumeHitProxy: THREE.Mesh;
  chashakuHitProxy: THREE.Mesh;
  catHitProxy: THREE.Mesh;

  dispose: () => void;
}

export const GLASS_STATION_POS = new THREE.Vector3(5.45, 0.025, 0.25);

export function buildTeaRoomScene(
  isSoftwareGl: boolean,
  maxAnisotropy: number,
): TeaRoomRig {
  const root = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const contactTex = track(createContactShadowTexture());
  const addContactShadow = (parent: THREE.Object3D, radius: number, yOffset = 0.004) => {
    const geo = track(new THREE.CircleGeometry(radius, 24));
    geo.rotateX(-Math.PI / 2);
    const mat = track(
      new THREE.MeshBasicMaterial({
        map: contactTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.48,
      }),
    );
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = yOffset;
    parent.add(mesh);
    return mesh;
  };

  // =========================================================================
  // 1. TEA ROOM ARCHITECTURE: Extended Hinoki Desk, Bamboo Runner, Shoji
  // =========================================================================
  const { map: hinokiMap, bumpMap: hinokiBump } = createHinokiWoodTextures(maxAnisotropy);
  track(hinokiMap);
  track(hinokiBump);

  const tableGeo = track(new THREE.BoxGeometry(18.5, 0.36, 6.4));
  const tableMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: hinokiMap,
      bumpMap: hinokiBump,
      bumpScale: 0.015,
      roughness: 0.56,
      metalness: 0.02,
    }),
  );
  const tableMesh = new THREE.Mesh(tableGeo, tableMat);
  tableMesh.position.set(2.0, -0.18, 0);
  tableMesh.receiveShadow = !isSoftwareGl;
  root.add(tableMesh);

  const trimGeo = track(new THREE.BoxGeometry(18.54, 0.08, 6.44));
  const trimMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x4c3828,
      roughness: 0.7,
      metalness: 0.05,
    }),
  );
  const trimMesh = new THREE.Mesh(trimGeo, trimMat);
  trimMesh.position.set(2.0, -0.34, 0);
  root.add(trimMesh);

  // Bamboo Runner Mat for the tea-making ceremony side (left-center)
  const bambooTex = track(createBambooMatTexture(maxAnisotropy));
  const matGeo = track(new THREE.BoxGeometry(3.4, 0.024, 2.35));
  const matMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: bambooTex,
      roughness: 0.82,
      metalness: 0.0,
    }),
  );
  const bambooMat = new THREE.Mesh(matGeo, matMat);
  bambooMat.position.set(0.15, 0.012, 0.08);
  bambooMat.receiveShadow = !isSoftwareGl;
  root.add(bambooMat);

  // Shoji Washi Screen Backdrop
  const shojiTex = track(createShojiTexture(maxAnisotropy));
  shojiTex.wrapS = THREE.RepeatWrapping;
  shojiTex.repeat.set(1.8, 1);
  const shojiGeo = track(new THREE.PlaneGeometry(22, 7.6));
  const shojiMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: shojiTex,
      roughness: 0.92,
      metalness: 0.0,
      emissive: new THREE.Color('#F9F0DC'),
      emissiveIntensity: 0.22,
    }),
  );
  const shojiBackdrop = new THREE.Mesh(shojiGeo, shojiMat);
  shojiBackdrop.position.set(2.0, 2.8, -3.25);
  root.add(shojiBackdrop);

  // Swaying Sumi-e Bamboo Shadows projected on Shoji
  const bambooShadowTex = track(createBambooShadowTexture());
  const shadowGeo = track(new THREE.PlaneGeometry(16.0, 6.4));
  const shadowMat = track(
    new THREE.MeshBasicMaterial({
      map: bambooShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.85,
    }),
  );
  const bambooShadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  bambooShadowPlane.position.set(1.6, 2.75, -3.18);
  root.add(bambooShadowPlane);

  const pillarGeo = track(new THREE.BoxGeometry(0.32, 7.6, 0.35));
  const pillarMat = track(
    new THREE.MeshStandardMaterial({ color: 0x6b4e33, roughness: 0.78 }),
  );
  const leftPillar = new THREE.Mesh(pillarGeo, pillarMat);
  leftPillar.position.set(-4.6, 2.8, -3.05);
  const rightPillar = new THREE.Mesh(pillarGeo, pillarMat);
  rightPillar.position.set(7.8, 2.8, -3.05);
  root.add(leftPillar, rightPillar);

  // =========================================================================
  // 2. KINTSUGI BLACK-GLAZE CHAWAN (金繼黑釉茶碗) + POWDERY MATCHA INSIDE
  // =========================================================================
  const chawanGroup = new THREE.Group();
  chawanGroup.position.set(-0.35, 0.025, 0.08);
  root.add(chawanGroup);
  addContactShadow(chawanGroup, 0.85, 0.004);

  const { map: kintsugiMap, roughnessMap: kintsugiRough } =
    createKintsugiGlazeTextures(maxAnisotropy);
  track(kintsugiMap);
  track(kintsugiRough);

  const bowlProfile = [
    new THREE.Vector2(0.0, 0.06),
    new THREE.Vector2(0.34, 0.06),
    new THREE.Vector2(0.35, 0.0),
    new THREE.Vector2(0.41, 0.0),
    new THREE.Vector2(0.42, 0.08),
    new THREE.Vector2(0.64, 0.24),
    new THREE.Vector2(0.75, 0.56),
    new THREE.Vector2(0.77, 0.82),
    new THREE.Vector2(0.74, 0.84),
    new THREE.Vector2(0.69, 0.81),
    new THREE.Vector2(0.66, 0.54),
    new THREE.Vector2(0.52, 0.24),
    new THREE.Vector2(0.28, 0.13),
    new THREE.Vector2(0.0, 0.12),
  ];
  const chawanGeo = track(new THREE.LatheGeometry(bowlProfile, 36));
  const chawanMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: kintsugiMap,
      roughnessMap: kintsugiRough,
      roughness: 0.38,
      metalness: 0.18,
    }),
  );
  const chawanMesh = new THREE.Mesh(chawanGeo, chawanMat);
  chawanMesh.castShadow = !isSoftwareGl;
  chawanMesh.receiveShadow = !isSoftwareGl;
  chawanGroup.add(chawanMesh);

  const goldRimGeo = track(new THREE.TorusGeometry(0.73, 0.016, 10, 48));
  goldRimGeo.rotateX(Math.PI / 2);
  const goldMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe3bd5d,
      metalness: 0.92,
      roughness: 0.22,
    }),
  );
  const chawanGoldRim = new THREE.Mesh(goldRimGeo, goldMat);
  chawanGoldRim.position.y = 0.825;
  chawanGroup.add(chawanGoldRim);

  // Powdery Matcha Material (velvety matte + granular bump map)
  const { map: powderMap, bumpMap: powderBump } = createMatchaPowderTextures(
    '#5C8A38',
    maxAnisotropy,
  );
  track(powderMap);
  track(powderBump);

  const chawanPowderMat = track(
    new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      map: powderMap,
      bumpMap: powderBump,
      bumpScale: 0.032,
      roughness: 1.0,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );

  // Inner bowl ceramic height profile y(r) for zero-clipping powder placement
  const bowlInnerFloorY = (r: number) =>
    r <= 0.28 ? 0.12 + (r / 0.28) * 0.01 : 0.13 + ((r - 0.28) / 0.24) * 0.11;

  // Organic fluffy sifted mound strictly inside flat bowl floor (r <= 0.258 * 1.04 = 0.268 < 0.28)
  const moundProfile = [
    new THREE.Vector2(0.0, 0.25),
    new THREE.Vector2(0.06, 0.22),
    new THREE.Vector2(0.12, 0.16),
    new THREE.Vector2(0.175, 0.092),
    new THREE.Vector2(0.225, 0.034),
    new THREE.Vector2(0.25, 0.008),
    new THREE.Vector2(0.258, 0.0),
  ];
  const moundGeo = track(new THREE.LatheGeometry(moundProfile, 28));
  const mPos = moundGeo.attributes.position;
  for (let i = 0; i < mPos.count; i++) {
    const vx = mPos.getX(i);
    const vy = mPos.getY(i);
    const vz = mPos.getZ(i);
    const r = Math.hypot(vx, vz);
    if (r > 0.02 && vy > 0.012) {
      const jitter = Math.sin(vx * 35 + vz * 29) * 0.008 + Math.cos(vx * 51 - vz * 43) * 0.006;
      mPos.setY(i, Math.max(0.004, vy + jitter));
    }
  }
  moundGeo.computeVertexNormals();

  const chawanPowderMound = new THREE.Mesh(moundGeo, chawanPowderMat);
  chawanPowderMound.position.y = 0.138;
  chawanPowderMound.renderOrder = 3;
  chawanGroup.add(chawanPowderMound);

  // Bowl-conforming soft-feathered powder dusting resting cleanly above the inner ceramic wall
  const dustingGeo = track(createPolarDiscGeometry(0.36, 10, 28, 0));
  const dPos = dustingGeo.attributes.position;
  for (let i = 0; i < dPos.count; i++) {
    const vx = dPos.getX(i);
    const vz = dPos.getZ(i);
    const r = Math.hypot(vx, vz);
    const t = Math.min(1, r / 0.36);
    dPos.setY(i, bowlInnerFloorY(r) + 0.013 + 0.015 * (1 - t * t));
  }
  dustingGeo.computeVertexNormals();

  const dustingAlpha = track(createPowderDustingAlphaMap());
  const dustingMat = track(
    new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      map: powderMap,
      bumpMap: powderBump,
      bumpScale: 0.025,
      alphaMap: dustingAlpha,
      roughness: 1.0,
      metalness: 0.0,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      opacity: 0.92,
    }),
  );
  const chawanPowderDusting = new THREE.Mesh(dustingGeo, dustingMat);
  chawanPowderDusting.position.y = 0;
  chawanPowderDusting.renderOrder = 2;
  chawanGroup.add(chawanPowderDusting);

  // Fine granular powder particles resting cleanly atop the central mound inside the bowl
  const softParticleTex = track(createParticleSoftTexture());
  const BOWL_GRAIN_COUNT = 220;
  const bowlGrainPos = new Float32Array(BOWL_GRAIN_COUNT * 3);
  for (let i = 0; i < BOWL_GRAIN_COUNT; i++) {
    const a = Math.random() * Math.PI * 2;
    const rad = Math.pow(Math.random(), 0.72) * 0.245;
    const h = 0.146 + Math.max(0.008, 0.20 * (1 - rad / 0.26)) + Math.random() * 0.012;
    bowlGrainPos[i * 3] = Math.cos(a) * rad;
    bowlGrainPos[i * 3 + 1] = h;
    bowlGrainPos[i * 3 + 2] = Math.sin(a) * rad;
  }
  const bowlGrainGeo = track(new THREE.BufferGeometry());
  bowlGrainGeo.setAttribute('position', new THREE.BufferAttribute(bowlGrainPos, 3));
  const bowlGrainMat = track(
    new THREE.PointsMaterial({
      color: '#6B9C43',
      size: 0.028,
      map: softParticleTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.9,
    }),
  );
  const bowlPowderPoints = new THREE.Points(bowlGrainGeo, bowlGrainMat);
  bowlPowderPoints.renderOrder = 4;
  chawanGroup.add(bowlPowderPoints);

  // Tea powder clumps (up to 8) kept clear of inner sloped bowl walls
  const clumpMeshes: THREE.Mesh[] = [];
  const clumpGeo = track(new THREE.DodecahedronGeometry(0.042, 1));
  for (let i = 0; i < 8; i++) {
    const clump = new THREE.Mesh(clumpGeo, chawanPowderMat);
    const angle = (i / 8) * Math.PI * 2 + 0.4;
    const rad = 0.09 + (i % 3) * 0.055;
    clump.position.set(Math.cos(angle) * rad, 0.205, Math.sin(angle) * rad);
    clump.visible = false;
    chawanGroup.add(clump);
    clumpMeshes.push(clump);
  }

  // Dynamic Matcha Liquid Surface (High-segment polar disc for genuine fluid ripples!)
  const liquidGeo = track(createPolarDiscGeometry(0.64, 18, 40, 0));
  const liqPos = liquidGeo.attributes.position;
  const liqOrigY = new Float32Array(liqPos.count);
  for (let i = 0; i < liqPos.count; i++) {
    liqOrigY[i] = liqPos.getY(i);
  }
  liquidGeo.userData.origY = liqOrigY;

  const chawanLiquidMat = track(
    new THREE.MeshStandardMaterial({
      color: '#3A6B26',
      roughness: 0.16,
      metalness: 0.08,
      transparent: true,
      opacity: 0.96,
    }),
  );
  const chawanLiquid = new THREE.Mesh(liquidGeo, chawanLiquidMat);
  chawanLiquid.position.y = 0.2;
  chawanLiquid.visible = false;
  chawanGroup.add(chawanLiquid);

  // Domed Ceremonial Micro-Foam Layer (multi-ring polar dome + bumpMap!)
  const foamGeo = track(createPolarDiscGeometry(0.635, 18, 40, 0.024));
  const foamPos = foamGeo.attributes.position;
  const foamOrigY = new Float32Array(foamPos.count);
  for (let i = 0; i < foamPos.count; i++) {
    foamOrigY[i] = foamPos.getY(i);
  }
  foamGeo.userData.origY = foamOrigY;

  const chawanFoamMat = track(
    new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      emissive: new THREE.Color('#FFFFFF'),
      emissiveIntensity: 0.08,
      roughness: 0.62,
      metalness: 0.0,
      bumpScale: 0.018,
      transparent: true,
      depthWrite: false,
      opacity: 0.0,
    }),
  );
  const chawanFoamLayer = new THREE.Mesh(foamGeo, chawanFoamMat);
  chawanFoamLayer.position.y = 0.208;
  chawanFoamLayer.visible = false;
  chawanGroup.add(chawanFoamLayer);

  const chawanHitGeo = track(new THREE.CylinderGeometry(1.02, 0.88, 0.92, 16));
  const hitProxyMat = track(new THREE.MeshBasicMaterial({ visible: false }));
  const chawanHitProxy = new THREE.Mesh(chawanHitGeo, hitProxyMat);
  chawanHitProxy.position.y = 0.45;
  chawanGroup.add(chawanHitProxy);

  // =========================================================================
  // 3. ARTISAN BRASS & WALNUT TEA SIFTER (黃銅細網茶篩 — 職人雕琢版)
  // =========================================================================
  const sifterGroup = new THREE.Group();
  sifterGroup.position.set(-0.35, 1.38, 0.08);
  root.add(sifterGroup);

  const brassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd9af4c,
      metalness: 0.92,
      roughness: 0.22,
    }),
  );
  const antiqueBrassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xb08935,
      metalness: 0.88,
      roughness: 0.32,
    }),
  );

  // Lathed stepped brass sieve basket with rolled top & bottom rims
  const sieveBasketProfile = [
    new THREE.Vector2(0.39, -0.095),
    new THREE.Vector2(0.415, -0.095),
    new THREE.Vector2(0.425, -0.07),
    new THREE.Vector2(0.435, 0.04),
    new THREE.Vector2(0.46, 0.08),
    new THREE.Vector2(0.485, 0.11),
    new THREE.Vector2(0.47, 0.125),
    new THREE.Vector2(0.445, 0.115),
    new THREE.Vector2(0.42, 0.04),
    new THREE.Vector2(0.405, -0.075),
    new THREE.Vector2(0.39, -0.095),
  ];
  const sieveBasketGeo = track(new THREE.LatheGeometry(sieveBasketProfile, 36));
  const sieveBasket = new THREE.Mesh(sieveBasketGeo, brassMat);
  sieveBasket.castShadow = !isSoftwareGl;
  sifterGroup.add(sieveBasket);

  // Decorative mid-band collar on basket
  const sieveBandGeo = track(new THREE.TorusGeometry(0.432, 0.012, 8, 36));
  sieveBandGeo.rotateX(Math.PI / 2);
  const sieveBand = new THREE.Mesh(sieveBandGeo, antiqueBrassMat);
  sieveBand.position.y = 0.015;
  sifterGroup.add(sieveBand);

  // Fine woven metallic mesh disc (slightly concave like real tea sifter)
  const { map: meshMap, alphaMap: meshAlpha } = createBrassMeshTexture(maxAnisotropy);
  track(meshMap);
  track(meshAlpha);
  const meshDiscGeo = track(createPolarDiscGeometry(0.405, 8, 28, -0.032));
  const meshDiscMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: meshMap,
      alphaMap: meshAlpha,
      alphaTest: 0.35,
      transparent: true,
      metalness: 0.82,
      roughness: 0.32,
      side: THREE.DoubleSide,
    }),
  );
  const meshDisc = new THREE.Mesh(meshDiscGeo, meshDiscMat);
  meshDisc.position.y = -0.072;
  sifterGroup.add(meshDisc);

  // Resting hook ear on opposite side of handle (for resting on bowl rim)
  const sifterHookCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.46, 0.09, -0.07),
    new THREE.Vector3(-0.57, 0.09, -0.05),
    new THREE.Vector3(-0.6, 0.06, 0),
    new THREE.Vector3(-0.57, 0.09, 0.05),
    new THREE.Vector3(-0.46, 0.09, 0.07),
  ]);
  const sifterHookGeo = track(new THREE.TubeGeometry(sifterHookCurve, 16, 0.015, 8, false));
  const sifterHookMesh = new THREE.Mesh(sifterHookGeo, antiqueBrassMat);
  sifterGroup.add(sifterHookMesh);

  // Powdery tea bed inside the brass sifter (conformed above the concave mesh disc so it never clips)
  const sifterPowderGeo = track(createPolarDiscGeometry(0.34, 8, 24, 0));
  const spPos = sifterPowderGeo.attributes.position;
  for (let i = 0; i < spPos.count; i++) {
    const vx = spPos.getX(i);
    const vz = spPos.getZ(i);
    const r = Math.hypot(vx, vz);
    const meshRelY = 0.03 * (1 - Math.cos(Math.min(1, r / 0.405) * Math.PI * 0.5));
    const domeY = 0.04 * Math.cos(Math.min(1, r / 0.34) * Math.PI * 0.5);
    spPos.setY(i, meshRelY + 0.008 + domeY);
  }
  sifterPowderGeo.computeVertexNormals();
  const sifterPowderDisc = new THREE.Mesh(sifterPowderGeo, chawanPowderMat);
  sifterPowderDisc.position.y = -0.102;
  sifterGroup.add(sifterPowderDisc);

  // Turned ergonomic Walnut handle + brass ferrule + hanging eye ring
  const walnutMat = track(
    new THREE.MeshStandardMaterial({ color: 0x5c3e26, roughness: 0.54, metalness: 0.05 }),
  );
  const handleProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.036, 0.01),
    new THREE.Vector2(0.042, 0.14),
    new THREE.Vector2(0.034, 0.32),
    new THREE.Vector2(0.048, 0.56),
    new THREE.Vector2(0.052, 0.68),
    new THREE.Vector2(0.03, 0.74),
    new THREE.Vector2(0.0, 0.75),
  ];
  const turnedHandleGeo = track(new THREE.LatheGeometry(handleProfile, 18));
  turnedHandleGeo.rotateZ(-Math.PI / 2);
  const sifterHandle = new THREE.Mesh(turnedHandleGeo, walnutMat);
  sifterHandle.position.set(0.49, 0.055, 0);
  sifterHandle.rotation.z = 0.08;
  sifterGroup.add(sifterHandle);

  // Brass ferrule collar joining basket to walnut handle
  const ferruleGeo = track(new THREE.CylinderGeometry(0.044, 0.038, 0.08, 16));
  ferruleGeo.rotateZ(-Math.PI / 2);
  const ferruleMesh = new THREE.Mesh(ferruleGeo, brassMat);
  ferruleMesh.position.set(0.48, 0.054, 0);
  ferruleMesh.rotation.z = 0.08;
  sifterGroup.add(ferruleMesh);

  // Brass hanging ring at end of walnut handle
  const hangRingGeo = track(new THREE.TorusGeometry(0.038, 0.009, 8, 18));
  hangRingGeo.rotateX(Math.PI / 2);
  const hangRing = new THREE.Mesh(hangRingGeo, brassMat);
  hangRing.position.set(1.26, 0.115, 0);
  sifterGroup.add(hangRing);

  const sifterHitGeo = track(new THREE.CylinderGeometry(0.65, 0.65, 0.4, 14));
  const sifterHitProxy = new THREE.Mesh(sifterHitGeo, hitProxyMat);
  sifterGroup.add(sifterHitProxy);

  // =========================================================================
  // 4. GOOSENECK KETTLE (細口控溫手沖壺)
  // =========================================================================
  const kettleGroup = new THREE.Group();
  kettleGroup.position.set(1.25, 0.025, -0.58);
  root.add(kettleGroup);
  addContactShadow(kettleGroup, 0.62, 0.004);

  const kettleBodyProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.46, 0.0),
    new THREE.Vector2(0.48, 0.08),
    new THREE.Vector2(0.42, 0.62),
    new THREE.Vector2(0.34, 0.96),
    new THREE.Vector2(0.36, 1.0),
    new THREE.Vector2(0.0, 1.0),
  ];
  const kettleBodyGeo = track(new THREE.LatheGeometry(kettleBodyProfile, 28));
  const kettleMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x262523,
      metalness: 0.78,
      roughness: 0.32,
    }),
  );
  const kettleBody = new THREE.Mesh(kettleBodyGeo, kettleMat);
  kettleBody.castShadow = !isSoftwareGl;
  kettleGroup.add(kettleBody);

  const lidGeo = track(new THREE.CylinderGeometry(0.32, 0.34, 0.05, 24));
  const kettleLid = new THREE.Mesh(lidGeo, brassMat);
  kettleLid.position.y = 1.02;
  kettleGroup.add(kettleLid);

  const knobGeo = track(new THREE.SphereGeometry(0.075, 14, 12));
  const kettleKnob = new THREE.Mesh(knobGeo, walnutMat);
  kettleKnob.position.y = 1.1;
  kettleGroup.add(kettleKnob);

  const spoutCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.38, 0.25, 0),
    new THREE.Vector3(-0.66, 0.42, 0),
    new THREE.Vector3(-0.78, 0.85, 0),
    new THREE.Vector3(-0.92, 1.02, 0),
    new THREE.Vector3(-1.04, 0.96, 0),
  ]);
  const spoutGeo = track(new THREE.TubeGeometry(spoutCurve, 22, 0.042, 10, false));
  const kettleSpout = new THREE.Mesh(spoutGeo, kettleMat);
  kettleGroup.add(kettleSpout);

  const kHandleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.36, 0.86, 0),
    new THREE.Vector3(0.68, 0.88, 0),
    new THREE.Vector3(0.72, 0.45, 0),
    new THREE.Vector3(0.45, 0.22, 0),
  ]);
  const kHandleGeo = track(new THREE.TubeGeometry(kHandleCurve, 18, 0.036, 10, false));
  const kettleHandle = new THREE.Mesh(kHandleGeo, walnutMat);
  kettleGroup.add(kettleHandle);

  // World-space deformable parabolic hot water stream + impact crown & ripple rings
  const STREAM_RINGS = 24;
  const STREAM_SEGS = 12;
  const streamVertCount = (STREAM_RINGS + 1) * (STREAM_SEGS + 1);
  const streamPosArr = new Float32Array(streamVertCount * 3);
  const streamUvArr = new Float32Array(streamVertCount * 2);
  const streamIndices: number[] = [];
  for (let r = 0; r <= STREAM_RINGS; r++) {
    const v = 1 - r / STREAM_RINGS;
    for (let s = 0; s <= STREAM_SEGS; s++) {
      const idx = r * (STREAM_SEGS + 1) + s;
      streamUvArr[idx * 2] = s / STREAM_SEGS;
      streamUvArr[idx * 2 + 1] = v * 2.4;
    }
  }
  for (let r = 0; r < STREAM_RINGS; r++) {
    for (let s = 0; s < STREAM_SEGS; s++) {
      const a = r * (STREAM_SEGS + 1) + s;
      const b = a + STREAM_SEGS + 1;
      streamIndices.push(a, b, a + 1);
      streamIndices.push(a + 1, b, b + 1);
    }
  }
  const waterStreamGeo = track(new THREE.BufferGeometry());
  waterStreamGeo.setAttribute('position', new THREE.BufferAttribute(streamPosArr, 3));
  waterStreamGeo.setAttribute('uv', new THREE.BufferAttribute(streamUvArr, 2));
  waterStreamGeo.setIndex(streamIndices);
  waterStreamGeo.userData.rings = STREAM_RINGS;
  waterStreamGeo.userData.segs = STREAM_SEGS;

  const waterStreamTex = track(createWaterStreamTexture(maxAnisotropy));
  const waterStreamMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf4fcff,
      map: waterStreamTex,
      emissive: 0xcfeef8,
      emissiveIntensity: 0.06,
      roughness: 0.04,
      metalness: 0.14,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const waterStreamMesh = new THREE.Mesh(waterStreamGeo, waterStreamMat);
  waterStreamMesh.visible = false;
  waterStreamMesh.frustumCulled = false;
  waterStreamMesh.renderOrder = 4;
  root.add(waterStreamMesh);

  const crownGeo = track(new THREE.CylinderGeometry(0.068, 0.022, 0.052, 20, 1, true));
  const crownMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf4fcff,
      map: waterStreamTex,
      roughness: 0.1,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const waterImpactCrown = new THREE.Mesh(crownGeo, crownMat);
  waterImpactCrown.visible = false;
  waterImpactCrown.renderOrder = 5;
  root.add(waterImpactCrown);

  const rippleRingTex = track(createWaterRippleRingTexture());
  const rippleGeo = track(new THREE.PlaneGeometry(1, 1));
  rippleGeo.rotateX(-Math.PI / 2);
  const waterImpactRings: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const rMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xf0fcf7,
        map: rippleRingTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    const ring = new THREE.Mesh(rippleGeo, rMat);
    ring.visible = false;
    ring.renderOrder = 5;
    root.add(ring);
    waterImpactRings.push(ring);
  }

  // =========================================================================
  // 5. ARTISAN HYAKUBON-DATE BAMBOO CHASEN (職人百本立竹製茶筅)
  // =========================================================================
  const chasenGroup = new THREE.Group();
  chasenGroup.position.set(0.82, 0.025, 0.76);
  root.add(chasenGroup);
  addContactShadow(chasenGroup, 0.34, 0.004);

  const { map: bambooHandleMap, bumpMap: bambooHandleBump } =
    createBambooChasenTextures(maxAnisotropy);
  track(bambooHandleMap);
  track(bambooHandleBump);

  const { map: silkCordMap, bumpMap: silkCordBump } = createSilkCordTextures(maxAnisotropy);
  track(silkCordMap);
  track(silkCordBump);

  const bambooHandleMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: bambooHandleMap,
      bumpMap: bambooHandleBump,
      bumpScale: 0.008,
      roughness: 0.56,
      metalness: 0.02,
    }),
  );

  const bambooTineMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd6b778,
      roughness: 0.48,
      metalness: 0.02,
    }),
  );

  const bambooMatLight = track(
    new THREE.MeshStandardMaterial({
      color: 0xc8a768,
      roughness: 0.65,
      metalness: 0.02,
    }),
  );

  const silkCordMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: silkCordMap,
      bumpMap: silkCordBump,
      bumpScale: 0.015,
      roughness: 0.68,
      metalness: 0.04,
    }),
  );

  // 5a) Hollow lathed bamboo handle with natural 竹節 node ridge & shaved 皮剝ぎ shoulder
  const chasenHandleProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.001, 0.046), // inner hollow pith floor
    new THREE.Vector2(0.082, 0.044),
    new THREE.Vector2(0.092, 0.005), // chamfered inner rim
    new THREE.Vector2(0.112, 0.0), // bottom outer rim
    new THREE.Vector2(0.123, 0.014),
    new THREE.Vector2(0.12, 0.075),
    new THREE.Vector2(0.122, 0.126),
    new THREE.Vector2(0.131, 0.142), // 竹節 bamboo node ridge
    new THREE.Vector2(0.129, 0.155),
    new THREE.Vector2(0.119, 0.174),
    new THREE.Vector2(0.115, 0.228), // carved 皮剝ぎ boundary
    new THREE.Vector2(0.109, 0.236),
    new THREE.Vector2(0.109, 0.302),
    new THREE.Vector2(0.105, 0.338), // upper collar seated inside silk binding
    new THREE.Vector2(0.001, 0.338),
  ];
  const chasenHandleGeo = track(new THREE.LatheGeometry(chasenHandleProfile, 32));
  // Align UV.y cleanly to world height [0..0.34] (and keep hollow interior darker pith)
  const hPos = chasenHandleGeo.attributes.position as THREE.BufferAttribute;
  const hUv = chasenHandleGeo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < hPos.count; i++) {
    const px = hPos.getX(i);
    const py = hPos.getY(i);
    const pz = hPos.getZ(i);
    const radial = Math.hypot(px, pz);
    const vCoord =
      radial < 0.095 && py < 0.05 ? 0.02 : THREE.MathUtils.clamp(py / 0.338, 0.01, 0.99);
    hUv.setY(i, vCoord);
  }
  hUv.needsUpdate = true;
  chasenHandleGeo.computeVertexNormals();

  const chasenHandle = new THREE.Mesh(chasenHandleGeo, bambooHandleMat);
  chasenHandle.castShadow = !isSoftwareGl;
  chasenGroup.add(chasenHandle);

  // 5b) Split-culm carved slats (腰) fanning between the upper handle and woven silk knot
  const ribCount = 36;
  const ribGeo = track(new THREE.BoxGeometry(0.0082, 0.105, 0.01));
  const ribInstanced = new THREE.InstancedMesh(ribGeo, bambooTineMat, ribCount);
  const ribDummy = new THREE.Object3D();
  for (let i = 0; i < ribCount; i++) {
    const angle = (i / ribCount) * Math.PI * 2;
    ribDummy.position.set(Math.cos(angle) * 0.106, 0.294, Math.sin(angle) * 0.106);
    ribDummy.rotation.set(0, -angle + Math.PI / 2, 0);
    ribDummy.rotateX(-0.06);
    ribDummy.updateMatrix();
    ribInstanced.setMatrixAt(i, ribDummy.matrix);
  }
  ribInstanced.instanceMatrix.needsUpdate = true;
  chasenGroup.add(ribInstanced);

  // 5c) Braided black silk bindings (下編み + 上編み) & traditional tie knot (玉結び)
  const lowerKnotGeo = track(new THREE.TorusGeometry(0.1135, 0.0082, 10, 32));
  lowerKnotGeo.rotateX(Math.PI / 2);
  const lowerKnotMesh = new THREE.Mesh(lowerKnotGeo, silkCordMat);
  lowerKnotMesh.position.y = 0.312;
  chasenGroup.add(lowerKnotMesh);

  const upperKnotGeo = track(new THREE.TorusGeometry(0.114, 0.0118, 12, 32));
  upperKnotGeo.rotateX(Math.PI / 2);
  const upperKnotMesh = new THREE.Mesh(upperKnotGeo, silkCordMat);
  upperKnotMesh.position.y = 0.344;
  chasenGroup.add(upperKnotMesh);

  const tieKnotGeo = track(new THREE.SphereGeometry(0.014, 10, 8));
  const tieKnotMesh = new THREE.Mesh(tieKnotGeo, silkCordMat);
  tieKnotMesh.scale.set(1.25, 0.9, 0.75);
  tieKnotMesh.position.set(0, 0.33, 0.118);
  chasenGroup.add(tieKnotMesh);

  const tieTailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.332, 0.12),
    new THREE.Vector3(0.016, 0.318, 0.122),
    new THREE.Vector3(0.022, 0.298, 0.116),
  ]);
  const tieTailGeo = track(new THREE.TubeGeometry(tieTailCurve, 8, 0.0042, 6, false));
  const tieTailMesh = new THREE.Mesh(tieTailGeo, silkCordMat);
  chasenGroup.add(tieTailMesh);

  // 5d) 48 Ultra-fine double-tiered outer curled tines (外穂, radius <= 0.206 for clean non-clipping)
  const outerPrimaryCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.106, 0.342, 0),
    new THREE.Vector3(0.158, 0.48, 0),
    new THREE.Vector3(0.205, 0.66, 0),
    new THREE.Vector3(0.194, 0.785, 0),
    new THREE.Vector3(0.142, 0.855, 0),
    new THREE.Vector3(0.115, 0.832, 0),
  ]);
  const outerSecondaryCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.105, 0.342, 0),
    new THREE.Vector3(0.15, 0.49, 0),
    new THREE.Vector3(0.195, 0.67, 0),
    new THREE.Vector3(0.184, 0.79, 0),
    new THREE.Vector3(0.132, 0.848, 0),
    new THREE.Vector3(0.104, 0.822, 0),
  ]);
  const outerPrimaryGeo = track(new THREE.TubeGeometry(outerPrimaryCurve, 18, 0.0038, 5, false));
  const outerSecondaryGeo = track(
    new THREE.TubeGeometry(outerSecondaryCurve, 18, 0.0035, 5, false),
  );

  const outerHalfCount = 24;
  const outerPrimaryInst = new THREE.InstancedMesh(outerPrimaryGeo, bambooTineMat, outerHalfCount);
  const outerSecondaryInst = new THREE.InstancedMesh(
    outerSecondaryGeo,
    bambooTineMat,
    outerHalfCount,
  );
  const tineDummy = new THREE.Object3D();
  for (let i = 0; i < outerHalfCount; i++) {
    const baseAngle = (i / outerHalfCount) * Math.PI * 2;
    tineDummy.position.set(0, 0, 0);
    tineDummy.rotation.set(0, baseAngle, 0);
    tineDummy.updateMatrix();
    outerPrimaryInst.setMatrixAt(i, tineDummy.matrix);

    tineDummy.rotation.set(0, baseAngle + Math.PI / outerHalfCount, 0);
    tineDummy.updateMatrix();
    outerSecondaryInst.setMatrixAt(i, tineDummy.matrix);
  }
  outerPrimaryInst.instanceMatrix.needsUpdate = true;
  outerSecondaryInst.instanceMatrix.needsUpdate = true;
  chasenGroup.add(outerPrimaryInst, outerSecondaryInst);

  // 5e) Airy inner spiral coil (中穂 16 spiral prongs + 中芯 6 core filaments; no solid funnel!)
  const innerSpiralCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.068, 0.345, 0),
    new THREE.Vector3(0.094, 0.52, 0.024),
    new THREE.Vector3(0.078, 0.68, 0.048),
    new THREE.Vector3(0.036, 0.785, 0.042),
    new THREE.Vector3(0.012, 0.768, 0.014),
  ]);
  const innerSpiralGeo = track(new THREE.TubeGeometry(innerSpiralCurve, 15, 0.0034, 5, false));
  const innerCount = 16;
  const innerSpiralInst = new THREE.InstancedMesh(innerSpiralGeo, bambooTineMat, innerCount);
  for (let i = 0; i < innerCount; i++) {
    tineDummy.position.set(0, 0, 0);
    tineDummy.rotation.set(0, (i / innerCount) * Math.PI * 2, 0);
    tineDummy.updateMatrix();
    innerSpiralInst.setMatrixAt(i, tineDummy.matrix);
  }
  innerSpiralInst.instanceMatrix.needsUpdate = true;
  chasenGroup.add(innerSpiralInst);

  const coreSpiralCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.032, 0.348, 0),
    new THREE.Vector3(0.042, 0.54, 0.018),
    new THREE.Vector3(0.022, 0.7, 0.026),
    new THREE.Vector3(0.005, 0.745, 0.006),
  ]);
  const coreSpiralGeo = track(new THREE.TubeGeometry(coreSpiralCurve, 12, 0.003, 5, false));
  const coreCount = 6;
  const coreSpiralInst = new THREE.InstancedMesh(coreSpiralGeo, bambooTineMat, coreCount);
  for (let i = 0; i < coreCount; i++) {
    tineDummy.position.set(0, 0, 0);
    tineDummy.rotation.set(0, (i / coreCount) * Math.PI * 2 + 0.3, 0);
    tineDummy.updateMatrix();
    coreSpiralInst.setMatrixAt(i, tineDummy.matrix);
  }
  coreSpiralInst.instanceMatrix.needsUpdate = true;
  chasenGroup.add(coreSpiralInst);

  // =========================================================================
  // 6. FOLDED WHITE LINEN CHAKIN (摺疊白麻茶巾 — 織紋亞麻版) + OVERFLOW PUDDLE
  // =========================================================================
  const clothGroup = new THREE.Group();
  clothGroup.position.set(-1.5, 0.025, 0.65);
  root.add(clothGroup);
  addContactShadow(clothGroup, 0.45, 0.004);

  const {
    map: linenMap,
    bumpMap: linenBump,
    roughnessMap: linenRough,
  } = createLinenClothTextures(maxAnisotropy);
  track(linenMap);
  track(linenBump);
  track(linenRough);

  const clothMat = track(
    new THREE.MeshPhysicalMaterial({
      color: '#F2EFE6',
      map: linenMap,
      bumpMap: linenBump,
      bumpScale: 0.16,
      roughnessMap: linenRough,
      roughness: 0.98,
      metalness: 0.0,
      envMapIntensity: 0.18,
      sheen: 0.12,
      sheenRoughness: 0.92,
      sheenColor: new THREE.Color('#FAF6EC'),
    }),
  );
  const foldGeo1 = track(createFoldedClothGeometry(0.60, 0.056, 0.42, 0.012));
  const fold1 = new THREE.Mesh(foldGeo1, clothMat);
  fold1.position.y = 0.028;
  fold1.castShadow = !isSoftwareGl;
  fold1.receiveShadow = !isSoftwareGl;

  const foldGeo2 = track(createFoldedClothGeometry(0.54, 0.048, 0.37, 0.014));
  const fold2 = new THREE.Mesh(foldGeo2, clothMat);
  fold2.position.set(0.012, 0.072, -0.012);
  fold2.rotation.y = 0.06;
  fold2.castShadow = !isSoftwareGl;
  fold2.receiveShadow = !isSoftwareGl;
  clothGroup.add(fold1, fold2);

  const clothHitGeo = track(new THREE.BoxGeometry(0.85, 0.4, 0.7));
  const clothHitProxy = new THREE.Mesh(clothHitGeo, hitProxyMat);
  clothHitProxy.position.y = 0.15;
  clothGroup.add(clothHitProxy);

  const puddleGeo = track(new THREE.CircleGeometry(0.95, 28));
  puddleGeo.rotateX(-Math.PI / 2);
  const overflowPuddleMat = track(
    new THREE.MeshStandardMaterial({
      color: '#46742C',
      roughness: 0.14,
      metalness: 0.05,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    }),
  );
  const overflowPuddle = new THREE.Mesh(puddleGeo, overflowPuddleMat);
  overflowPuddle.position.set(-0.35, 0.032, 0.72);
  overflowPuddle.scale.set(1.25, 1, 0.75);
  overflowPuddle.visible = false;
  root.add(overflowPuddle);

  // =========================================================================
  // 7. MASTER'S LACQUER NATSUME CADDY (黑漆茶棗) & BAMBOO CHASHAKU SCOOP (竹製茶杓)
  // =========================================================================
  const natsumeGroup = new THREE.Group();
  natsumeGroup.position.set(-1.38, 0.025, -0.04);
  natsumeGroup.visible = false;
  root.add(natsumeGroup);
  addContactShadow(natsumeGroup, 0.44, 0.004);

  const urushiLacquerMat = track(
    new THREE.MeshPhysicalMaterial({
      color: '#1A1614',
      roughness: 0.2,
      metalness: 0.04,
      clearcoat: 0.85,
      clearcoatRoughness: 0.16,
    }),
  );

  // Jujube-shaped Natsume body (hollow open-top lacquer caddy)
  const natsumeProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.18, 0.0),
    new THREE.Vector2(0.24, 0.08),
    new THREE.Vector2(0.285, 0.24),
    new THREE.Vector2(0.275, 0.38),
    new THREE.Vector2(0.255, 0.42),
    new THREE.Vector2(0.23, 0.42),
    new THREE.Vector2(0.225, 0.26),
    new THREE.Vector2(0.0, 0.24),
  ];
  const natsumeGeo = track(new THREE.LatheGeometry(natsumeProfile, 32));
  const natsumeBody = new THREE.Mesh(natsumeGeo, urushiLacquerMat);
  natsumeBody.castShadow = !isSoftwareGl;
  natsumeBody.receiveShadow = !isSoftwareGl;
  natsumeGroup.add(natsumeBody);

  // Gold Maki-e rim ring on Natsume mouth
  const natsumeGoldRimGeo = track(new THREE.TorusGeometry(0.242, 0.008, 8, 32));
  natsumeGoldRimGeo.rotateX(Math.PI / 2);
  const natsumeGoldRim = new THREE.Mesh(natsumeGoldRimGeo, goldMat);
  natsumeGoldRim.position.y = 0.422;
  natsumeGroup.add(natsumeGoldRim);

  // Rich ceremonial koicha matcha powder mound inside the open Natsume
  const koichaPowderMat = track(
    new THREE.MeshStandardMaterial({
      color: '#346D24',
      map: powderMap,
      bumpMap: powderBump,
      bumpScale: 0.028,
      roughness: 0.98,
      metalness: 0.0,
    }),
  );
  const natsumePowderGeo = track(createPolarDiscGeometry(0.222, 8, 24, 0.085));
  const natsumePowder = new THREE.Mesh(natsumePowderGeo, koichaPowderMat);
  natsumePowder.position.y = 0.31;
  natsumeGroup.add(natsumePowder);

  // Open lacquer lid resting neatly behind-left of the caddy (clear of the linen towel)
  const lidProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.25, 0.0),
    new THREE.Vector2(0.275, 0.045),
    new THREE.Vector2(0.272, 0.115),
    new THREE.Vector2(0.245, 0.115),
    new THREE.Vector2(0.23, 0.03),
    new THREE.Vector2(0.0, 0.025),
  ];
  const natsumeLidGeo = track(new THREE.LatheGeometry(lidProfile, 28));
  const natsumeLid = new THREE.Mesh(natsumeLidGeo, urushiLacquerMat);
  natsumeLid.position.set(-0.46, 0.0, -0.24);
  natsumeLid.castShadow = !isSoftwareGl;
  natsumeGroup.add(natsumeLid);

  const lidGoldBand = new THREE.Mesh(natsumeGoldRimGeo, goldMat);
  lidGoldBand.position.set(-0.46, 0.115, -0.24);
  natsumeGroup.add(lidGoldBand);

  const natsumeHitGeo = track(new THREE.CylinderGeometry(0.48, 0.48, 0.65, 14));
  const natsumeHitProxy = new THREE.Mesh(natsumeHitGeo, hitProxyMat);
  natsumeHitProxy.position.set(-0.08, 0.3, 0.02);
  natsumeGroup.add(natsumeHitProxy);

  const chashakuGroup = new THREE.Group();
  chashakuGroup.position.set(-1.42, 0.62, 0.26);
  chashakuGroup.visible = false;
  root.add(chashakuGroup);

  const scoopCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.7, 0.05, 0),
    new THREE.Vector3(-0.2, 0.06, 0),
    new THREE.Vector3(0.35, 0.02, 0),
    new THREE.Vector3(0.55, -0.1, 0),
    new THREE.Vector3(0.68, -0.06, 0),
  ]);
  const scoopGeo = track(new THREE.TubeGeometry(scoopCurve, 24, 0.028, 8, false));
  const chashakuMesh = new THREE.Mesh(scoopGeo, bambooMatLight);
  chashakuMesh.scale.set(1, 0.45, 1.48);
  chashakuMesh.castShadow = !isSoftwareGl;
  chashakuGroup.add(chashakuMesh);

  // Carved bamboo node (節 / fushi) ring along the chashaku shaft
  const nodeGeo = track(new THREE.TorusGeometry(0.032, 0.008, 8, 16));
  nodeGeo.rotateY(Math.PI / 2);
  const nodeMat = track(new THREE.MeshStandardMaterial({ color: '#9D7B47', roughness: 0.52 }));
  const chashakuNode = new THREE.Mesh(nodeGeo, nodeMat);
  chashakuNode.position.set(-0.08, 0.025, 0);
  chashakuNode.scale.set(1.2, 0.72, 1.0);
  chashakuGroup.add(chashakuNode);

  const scoopPowderGeo = track(new THREE.SphereGeometry(0.072, 14, 12));
  const scoopPowderMat = track(
    new THREE.MeshStandardMaterial({
      color: '#346E22',
      map: powderMap,
      bumpMap: powderBump,
      bumpScale: 0.026,
      roughness: 0.96,
      metalness: 0.0,
    }),
  );
  const scoopPowder = new THREE.Mesh(scoopPowderGeo, scoopPowderMat);
  scoopPowder.position.set(0.59, -0.038, 0);
  scoopPowder.scale.set(1.25, 0.72, 1.04);
  scoopPowder.visible = false;
  chashakuGroup.add(scoopPowder);

  const chashakuHitGeo = track(new THREE.BoxGeometry(1.6, 0.5, 0.56));
  const chashakuHitProxy = new THREE.Mesh(chashakuHitGeo, hitProxyMat);
  chashakuHitProxy.position.set(-0.02, 0.0, 0);
  chashakuGroup.add(chashakuHitProxy);

  // =========================================================================
  // 8. CALICO SHOP CAT「茶丸」(三花店貓)
  // =========================================================================
  const catGroup = new THREE.Group();
  catGroup.position.set(1.82, 0.0, 0.85);
  catGroup.rotation.y = -0.62;
  root.add(catGroup);
  addContactShadow(catGroup, 0.42, 0.004);

  const whiteFurMat = track(new THREE.MeshStandardMaterial({ color: 0xf8f4ec, roughness: 0.85 }));
  const gingerFurMat = track(new THREE.MeshStandardMaterial({ color: 0xd97d3a, roughness: 0.85 }));
  const darkFurMat = track(new THREE.MeshStandardMaterial({ color: 0x2a2522, roughness: 0.85 }));
  const pinkNoseMat = track(new THREE.MeshStandardMaterial({ color: 0xe99299, roughness: 0.6 }));

  const catBodyGeo = track(new THREE.SphereGeometry(0.24, 18, 16));
  const catBody = new THREE.Mesh(catBodyGeo, whiteFurMat);
  catBody.scale.set(0.95, 1.2, 1.05);
  catBody.position.y = 0.26;
  catBody.castShadow = !isSoftwareGl;
  catGroup.add(catBody);

  const patch1 = new THREE.Mesh(track(new THREE.SphereGeometry(0.14, 12, 10)), gingerFurMat);
  patch1.position.set(-0.11, 0.31, -0.05);
  patch1.scale.set(0.9, 1.0, 1.1);
  const patch2 = new THREE.Mesh(track(new THREE.SphereGeometry(0.12, 12, 10)), darkFurMat);
  patch2.position.set(0.12, 0.25, -0.08);
  catGroup.add(patch1, patch2);

  const pawGeo = track(new THREE.SphereGeometry(0.06, 10, 10));
  const pawL = new THREE.Mesh(pawGeo, whiteFurMat);
  pawL.position.set(-0.09, 0.06, 0.19);
  const pawR = new THREE.Mesh(pawGeo, whiteFurMat);
  pawR.position.set(0.09, 0.06, 0.19);
  catGroup.add(pawL, pawR);

  const catHead = new THREE.Group();
  catHead.position.set(0, 0.56, 0.08);
  catGroup.add(catHead);

  const headSphere = new THREE.Mesh(track(new THREE.SphereGeometry(0.19, 18, 16)), whiteFurMat);
  headSphere.scale.set(1.06, 0.94, 0.96);
  catHead.add(headSphere);

  const earGeo = track(new THREE.ConeGeometry(0.075, 0.14, 12));
  const earL = new THREE.Mesh(earGeo, gingerFurMat);
  earL.position.set(-0.12, 0.16, 0);
  earL.rotation.z = 0.28;
  const earR = new THREE.Mesh(earGeo, darkFurMat);
  earR.position.set(0.12, 0.16, 0);
  earR.rotation.z = -0.28;
  catHead.add(earL, earR);

  const eyeGeo = track(new THREE.SphereGeometry(0.025, 8, 8));
  const eyeMat = track(new THREE.MeshStandardMaterial({ color: 0x1a1816, roughness: 0.2 }));
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.075, 0.02, 0.168);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(0.075, 0.02, 0.168);
  const noseMesh = new THREE.Mesh(track(new THREE.SphereGeometry(0.02, 8, 8)), pinkNoseMat);
  noseMesh.position.set(0, -0.025, 0.182);
  catHead.add(eyeL, eyeR, noseMesh);

  const collarGeo = track(new THREE.TorusGeometry(0.14, 0.018, 8, 20));
  collarGeo.rotateX(Math.PI / 2);
  const collarMat = track(new THREE.MeshStandardMaterial({ color: 0xc43b2b, roughness: 0.5 }));
  const collarMesh = new THREE.Mesh(collarGeo, collarMat);
  collarMesh.position.set(0, 0.43, 0.06);
  catGroup.add(collarMesh);

  const catTail = new THREE.Group();
  catTail.position.set(0, 0.14, -0.22);
  catGroup.add(catTail);
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.18, -0.14),
    new THREE.Vector3(0.08, 0.34, -0.18),
  ]);
  const tailGeo = track(new THREE.TubeGeometry(tailCurve, 12, 0.036, 8, false));
  const tailMesh = new THREE.Mesh(tailGeo, gingerFurMat);
  catTail.add(tailMesh);

  const catHitGeo = track(new THREE.SphereGeometry(0.68, 14, 14));
  const catHitProxy = new THREE.Mesh(catHitGeo, hitProxyMat);
  catHitProxy.position.set(0, 0.36, 0.04);
  catGroup.add(catHitProxy);

  // =========================================================================
  // 9. DEDICATED PLATING STATION & KIRIKO GOLD-RIM GLASS (切子杯獨立特調區)
  // =========================================================================
  const glassStationGroup = new THREE.Group();
  glassStationGroup.position.set(GLASS_STATION_POS.x, 0, GLASS_STATION_POS.z);
  root.add(glassStationGroup);

  // Lacquered Walnut & Brass-Inlaid Coaster (茶托) separating the drink stage
  const coasterGeo = track(new THREE.CylinderGeometry(0.68, 0.72, 0.028, 8));
  const coasterMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3b2c20,
      roughness: 0.42,
      metalness: 0.06,
    }),
  );
  const coasterMesh = new THREE.Mesh(coasterGeo, coasterMat);
  coasterMesh.position.y = 0.014;
  coasterMesh.receiveShadow = !isSoftwareGl;
  glassStationGroup.add(coasterMesh);

  const coasterInlayGeo = track(new THREE.TorusGeometry(0.56, 0.008, 8, 32));
  coasterInlayGeo.rotateX(Math.PI / 2);
  const coasterInlay = new THREE.Mesh(coasterInlayGeo, goldMat);
  coasterInlay.position.y = 0.029;
  glassStationGroup.add(coasterInlay);

  const glassGroup = new THREE.Group();
  glassGroup.position.set(GLASS_STATION_POS.x, GLASS_STATION_POS.y, GLASS_STATION_POS.z);
  root.add(glassGroup);
  addContactShadow(glassGroup, 0.52, 0.005);

  const glassWallGeo = track(new THREE.CylinderGeometry(0.42, 0.34, 1.18, 16, 1, true));
  const glassWallMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.06,
      metalness: 0.02,
      transmission: isSoftwareGl ? 0 : 0.9,
      transparent: true,
      opacity: isSoftwareGl ? 0.15 : 1,
      ior: 1.52,
      thickness: 0.6,
      clearcoat: isSoftwareGl ? 0.35 : 1.0,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const glassWall = new THREE.Mesh(glassWallGeo, glassWallMat);
  glassWall.position.y = 0.64;
  glassWall.renderOrder = 10;
  glassGroup.add(glassWall);

  const glassBottomGeo = track(new THREE.CylinderGeometry(0.34, 0.33, 0.1, 16));
  const glassBottomMat = track(
    new THREE.MeshStandardMaterial({
      color: '#E6EEEC',
      roughness: 0.1,
      metalness: 0.02,
      transparent: true,
      opacity: isSoftwareGl ? 0.16 : 0.32,
      depthWrite: false,
    }),
  );
  const glassBottom = new THREE.Mesh(glassBottomGeo, glassBottomMat);
  glassBottom.position.y = 0.05;
  glassBottom.renderOrder = 9;
  glassGroup.add(glassBottom);

  const glassGoldRimGeo = track(new THREE.TorusGeometry(0.42, 0.014, 10, 32));
  glassGoldRimGeo.rotateX(Math.PI / 2);
  const glassGoldRim = new THREE.Mesh(glassGoldRimGeo, goldMat);
  glassGoldRim.position.y = 1.23;
  glassGroup.add(glassGoldRim);

  const baseLiquidGeo = track(new THREE.CylinderGeometry(1.0, 1.0, 1.0, 24, 1, false));
  const bLayerPos = baseLiquidGeo.attributes.position as THREE.BufferAttribute;
  const bLayerOrigX = new Float32Array(bLayerPos.count);
  const bLayerOrigY = new Float32Array(bLayerPos.count);
  const bLayerOrigZ = new Float32Array(bLayerPos.count);
  for (let i = 0; i < bLayerPos.count; i++) {
    bLayerOrigX[i] = bLayerPos.getX(i);
    bLayerOrigY[i] = bLayerPos.getY(i);
    bLayerOrigZ[i] = bLayerPos.getZ(i);
  }
  baseLiquidGeo.userData.origX = bLayerOrigX;
  baseLiquidGeo.userData.origY = bLayerOrigY;
  baseLiquidGeo.userData.origZ = bLayerOrigZ;

  const glassBaseLiquidMat = track(
    new THREE.MeshStandardMaterial({
      color: '#FBF7EE',
      roughness: 0.25,
      metalness: 0.02,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
    }),
  );
  const glassBaseLiquid = new THREE.Mesh(baseLiquidGeo, glassBaseLiquidMat);
  glassBaseLiquid.position.y = 0.63;
  glassBaseLiquid.visible = false;
  glassBaseLiquid.renderOrder = 2;
  glassGroup.add(glassBaseLiquid);

  const matchaLayerGeo = track(new THREE.CylinderGeometry(1.0, 1.0, 1.0, 28, 1, true));
  const mLayerPos = matchaLayerGeo.attributes.position as THREE.BufferAttribute;
  const mLayerOrigX = new Float32Array(mLayerPos.count);
  const mLayerOrigY = new Float32Array(mLayerPos.count);
  const mLayerOrigZ = new Float32Array(mLayerPos.count);
  for (let i = 0; i < mLayerPos.count; i++) {
    mLayerOrigX[i] = mLayerPos.getX(i);
    mLayerOrigY[i] = mLayerPos.getY(i);
    mLayerOrigZ[i] = mLayerPos.getZ(i);
  }
  matchaLayerGeo.userData.origX = mLayerOrigX;
  matchaLayerGeo.userData.origY = mLayerOrigY;
  matchaLayerGeo.userData.origZ = mLayerOrigZ;

  const glassMatchaLayerMat = track(
    new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      roughness: 0.28,
      metalness: 0.02,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const glassMatchaLayer = new THREE.Mesh(matchaLayerGeo, glassMatchaLayerMat);
  glassMatchaLayer.position.y = 0.61;
  glassMatchaLayer.visible = false;
  glassMatchaLayer.renderOrder = 3;
  glassGroup.add(glassMatchaLayer);

  const matchaTopGeo = track(createPolarDiscGeometry(1.0, 12, 32, 0.012));
  const mTopPos = matchaTopGeo.attributes.position;
  const mTopOrigY = new Float32Array(mTopPos.count);
  for (let i = 0; i < mTopPos.count; i++) {
    mTopOrigY[i] = mTopPos.getY(i);
  }
  matchaTopGeo.userData.origY = mTopOrigY;

  const glassMatchaTopMat = track(
    new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      emissive: new THREE.Color('#F8FCF4'),
      emissiveIntensity: 0.12,
      roughness: 0.58,
      metalness: 0.0,
      transparent: true,
      opacity: 0.97,
    }),
  );
  const glassMatchaTop = new THREE.Mesh(matchaTopGeo, glassMatchaTopMat);
  glassMatchaTop.position.y = 1.08;
  glassMatchaTop.scale.setScalar(0.388);
  glassMatchaTop.visible = false;
  glassMatchaTop.renderOrder = 4;
  glassGroup.add(glassMatchaTop);

  // Deformable world-space silky matcha pouring ribbon (24 rings x 12 radial segments)
  const M_RINGS = 24;
  const M_SEGS = 12;
  const mVertCount = (M_RINGS + 1) * (M_SEGS + 1);
  const mPosArr = new Float32Array(mVertCount * 3);
  const mUvArr = new Float32Array(mVertCount * 2);
  const mIndices: number[] = [];
  for (let r = 0; r <= M_RINGS; r++) {
    const v = 1 - r / M_RINGS;
    for (let s = 0; s <= M_SEGS; s++) {
      const idx = r * (M_SEGS + 1) + s;
      mUvArr[idx * 2] = s / M_SEGS;
      mUvArr[idx * 2 + 1] = v * 2.2;
    }
  }
  for (let r = 0; r < M_RINGS; r++) {
    for (let s = 0; s < M_SEGS; s++) {
      const a = r * (M_SEGS + 1) + s;
      const b = a + M_SEGS + 1;
      mIndices.push(a, b, a + 1);
      mIndices.push(a + 1, b, b + 1);
    }
  }
  const glassPourStreamGeo = track(new THREE.BufferGeometry());
  glassPourStreamGeo.setAttribute('position', new THREE.BufferAttribute(mPosArr, 3));
  glassPourStreamGeo.setAttribute('uv', new THREE.BufferAttribute(mUvArr, 2));
  glassPourStreamGeo.setIndex(mIndices);
  glassPourStreamGeo.userData.rings = M_RINGS;
  glassPourStreamGeo.userData.segs = M_SEGS;

  const glassPourStreamTex = track(createMatchaStreamTexture(maxAnisotropy));
  const glassPourStreamMat = track(
    new THREE.MeshStandardMaterial({
      color: '#3A6B26',
      map: glassPourStreamTex,
      emissive: new THREE.Color('#2F591D'),
      emissiveIntensity: 0.14,
      roughness: 0.14,
      metalness: 0.04,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const glassPourStream = new THREE.Mesh(glassPourStreamGeo, glassPourStreamMat);
  glassPourStream.visible = false;
  glassPourStream.frustumCulled = false;
  glassPourStream.renderOrder = 6;
  root.add(glassPourStream);

  const matchaCrownGeo = track(new THREE.CylinderGeometry(0.088, 0.028, 0.056, 20, 1, true));
  const matchaCrownMat = track(
    new THREE.MeshStandardMaterial({
      color: '#4F8236',
      map: glassPourStreamTex,
      roughness: 0.18,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const matchaImpactCrown = new THREE.Mesh(matchaCrownGeo, matchaCrownMat);
  matchaImpactCrown.visible = false;
  matchaImpactCrown.renderOrder = 9;
  root.add(matchaImpactCrown);

  const matchaImpactRings: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const mrMat = track(
      new THREE.MeshBasicMaterial({
        color: '#DDF2CE',
        map: rippleRingTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    const ring = new THREE.Mesh(rippleGeo, mrMat);
    ring.visible = false;
    ring.renderOrder = 9;
    root.add(ring);
    matchaImpactRings.push(ring);
  }

  const bubbleGeo = track(new THREE.SphereGeometry(0.014, 8, 8));
  const bubbleMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.1,
      transparent: true,
      opacity: 0.75,
    }),
  );
  const sparkleBubbles = new THREE.InstancedMesh(bubbleGeo, bubbleMat, 36);
  sparkleBubbles.frustumCulled = false;
  sparkleBubbles.visible = false;
  sparkleBubbles.renderOrder = 5;
  glassGroup.add(sparkleBubbles);

  const toppingGroups = {} as Record<ToppingId, THREE.Group>;
  const makeToppingGroup = (id: ToppingId) => {
    const g = new THREE.Group();
    g.visible = false;
    glassGroup.add(g);
    toppingGroups[id] = g;
    return g;
  };

  const iceG = makeToppingGroup('crystal_ice');
  const iceGeo = track(new THREE.BoxGeometry(0.15, 0.15, 0.15));
  const iceMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe6f7fd,
      roughness: 0.08,
      metalness: 0.08,
      transparent: true,
      opacity: 0.78,
    }),
  );
  [
    [-0.14, 1.04, 0.1, 0.35],
    [0.14, 1.07, -0.08, -0.45],
    [0.01, 1.11, 0.13, 0.62],
    [-0.07, 1.01, -0.12, 0.22],
  ].forEach(([x, y, z, r]) => {
    const cube = new THREE.Mesh(iceGeo, iceMat);
    cube.position.set(x, y, z);
    cube.rotation.set(r, r * 1.4, r * 0.5);
    cube.renderOrder = 8;
    iceG.add(cube);
  });

  const bobaG = makeToppingGroup('boba_pearl');
  const bobaSyrupTex = track(createBobaSyrupTexture(maxAnisotropy));
  const bobaSyrupSleeve = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.324, 0.308, 0.24, 28, 1, true)),
    track(
      new THREE.MeshStandardMaterial({
        map: bobaSyrupTex,
        transparent: true,
        depthWrite: false,
        roughness: 0.22,
        side: THREE.DoubleSide,
      }),
    ),
  );
  bobaSyrupSleeve.position.y = 0.22;
  bobaSyrupSleeve.renderOrder = 4;
  bobaG.add(bobaSyrupSleeve);

  const bobaPool = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.304, 0.298, 0.036, 24)),
    track(
      new THREE.MeshStandardMaterial({
        color: '#5A2B12',
        roughness: 0.28,
        transparent: true,
        opacity: 0.68,
        depthWrite: false,
      }),
    ),
  );
  bobaPool.position.y = 0.118;
  bobaPool.renderOrder = 4;
  bobaG.add(bobaPool);

  const bobaGeo = track(new THREE.SphereGeometry(0.038, 14, 14));
  const bobaMat = track(
    new THREE.MeshStandardMaterial({
      color: '#1E0E07',
      roughness: 0.34,
      metalness: 0.04,
      transparent: true,
      opacity: 0.92,
      depthWrite: true,
    }),
  );
  // Outer ring packed cleanly inside the brown-sugar glaze sleeve resting on glass floor (y = 0.10 + 0.038)
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const p = new THREE.Mesh(bobaGeo, bobaMat);
    p.position.set(Math.cos(a) * 0.258, 0.14, Math.sin(a) * 0.258);
    p.renderOrder = 5;
    bobaG.add(p);
  }
  // Second staggered tier nestled along inner glass wall
  for (let i = 0; i < 11; i++) {
    const a = ((i + 0.45) / 11) * Math.PI * 2;
    const p = new THREE.Mesh(bobaGeo, bobaMat);
    p.position.set(Math.cos(a) * 0.244, 0.194 + (i % 2) * 0.014, Math.sin(a) * 0.244);
    p.renderOrder = 5;
    bobaG.add(p);
  }
  // Inner bed pearls resting inside the caramel syrup pool
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.25;
    const rad = i === 0 ? 0.0 : 0.135;
    const p = new THREE.Mesh(bobaGeo, bobaMat);
    p.position.set(Math.cos(a) * rad, 0.142 + (i % 2) * 0.02, Math.sin(a) * rad);
    p.renderOrder = 5;
    bobaG.add(p);
  }

  const strawG = makeToppingGroup('strawberry_puree');
  const strawGradTex = track(createFruitPureeGradientTexture('strawberry', maxAnisotropy));
  const strawPool = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.31, 0.298, 0.08, 24)),
    track(
      new THREE.MeshStandardMaterial({
        color: '#A81F32',
        roughness: 0.34,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      }),
    ),
  );
  strawPool.position.y = 0.142;
  strawPool.renderOrder = 4;
  const strawSleeve = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.358, 0.31, 0.58, 28, 1, true)),
    track(
      new THREE.MeshStandardMaterial({
        map: strawGradTex,
        transparent: true,
        depthWrite: false,
        roughness: 0.28,
        side: THREE.DoubleSide,
      }),
    ),
  );
  strawSleeve.position.y = 0.39;
  strawSleeve.renderOrder = 5;
  strawG.add(strawPool, strawSleeve);

  const mangoG = makeToppingGroup('mango_puree');
  const mangoGradTex = track(createFruitPureeGradientTexture('mango', maxAnisotropy));
  const mangoPool = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.312, 0.298, 0.08, 24)),
    track(
      new THREE.MeshStandardMaterial({
        color: '#DC7A08',
        roughness: 0.32,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      }),
    ),
  );
  mangoPool.position.y = 0.144;
  mangoPool.renderOrder = 4;
  const mangoSleeve = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.36, 0.312, 0.60, 28, 1, true)),
    track(
      new THREE.MeshStandardMaterial({
        map: mangoGradTex,
        transparent: true,
        depthWrite: false,
        roughness: 0.26,
        side: THREE.DoubleSide,
      }),
    ),
  );
  mangoSleeve.position.y = 0.40;
  mangoSleeve.renderOrder = 5;
  mangoG.add(mangoPool, mangoSleeve);

  // Pillowy micro-aerated sea-salt cheese foam cap crowning the top of the glass
  const foamCapG = makeToppingGroup('sea_salt_foam');
  const cheeseFoamMaps = createCheeseFoamTextures(maxAnisotropy);
  track(cheeseFoamMaps.map);
  track(cheeseFoamMaps.bumpMap);
  // Ordered bottom-to-top so LatheGeometry generates outward-facing normals (no back-face culling)
  const foamCapProfile = [
    new THREE.Vector2(0.0, 1.045),
    new THREE.Vector2(0.34, 1.045),
    new THREE.Vector2(0.388, 1.052),
    new THREE.Vector2(0.398, 1.108),
    new THREE.Vector2(0.406, 1.178),
    new THREE.Vector2(0.388, 1.220),
    new THREE.Vector2(0.295, 1.240),
    new THREE.Vector2(0.16, 1.250),
    new THREE.Vector2(0.0, 1.255),
  ];
  const foamCapGeo = track(new THREE.LatheGeometry(foamCapProfile, 36));
  const foamCapMat = track(
    new THREE.MeshStandardMaterial({
      map: cheeseFoamMaps.map,
      bumpMap: cheeseFoamMaps.bumpMap,
      bumpScale: 0.02,
      color: '#FFF4D8',
      roughness: 0.86,
      metalness: 0.0,
      transparent: true,
      opacity: 0.99,
    }),
  );
  const foamCap = new THREE.Mesh(foamCapGeo, foamCapMat);
  foamCap.renderOrder = 6;
  foamCapG.add(foamCap);
  // Soft aerated whipped-foam puffs crowning the top rim
  const foamPuffGeo = track(new THREE.SphereGeometry(0.12, 14, 12));
  [
    [0.0, 1.232, 0.0, 1.5, 0.38, 1.5],
    [0.14, 1.216, 0.09, 1.06, 0.34, 1.06],
    [-0.13, 1.216, -0.08, 1.02, 0.34, 1.02],
  ].forEach(([px, py, pz, sx, sy, sz]) => {
    const puff = new THREE.Mesh(foamPuffGeo, foamCapMat);
    puff.position.set(px, py, pz);
    puff.scale.set(sx, sy, sz);
    puff.renderOrder = 6;
    foamCapG.add(puff);
  });

  // Artisanal Kyoto Vanilla-Bean Ice Cream Scoop perched cleanly at the top + Mint Sprig + Rolled Wafer
  const scoopG = makeToppingGroup('vanilla_ice_cream');
  const scoopMaps = createVanillaIceCreamTextures(maxAnisotropy);
  track(scoopMaps.map);
  track(scoopMaps.bumpMap);
  const scoopMat = track(
    new THREE.MeshStandardMaterial({
      map: scoopMaps.map,
      bumpMap: scoopMaps.bumpMap,
      bumpScale: 0.015,
      color: '#FBEBC8',
      roughness: 0.65,
      metalness: 0.02,
    }),
  );
  const scoopBall = new THREE.Mesh(track(new THREE.SphereGeometry(0.192, 24, 20)), scoopMat);
  scoopBall.scale.set(1.04, 0.88, 1.04);
  scoopBall.position.set(0, 1.255, 0);
  scoopBall.renderOrder = 7;
  scoopG.add(scoopBall);

  // Ruffled hand-scooped ice-cream rim lobes around the base of the scoop
  const scoopLobeGeo = track(new THREE.SphereGeometry(0.06, 10, 10));
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const lobe = new THREE.Mesh(scoopLobeGeo, scoopMat);
    lobe.scale.set(1.14, 0.72, 1.06);
    lobe.position.set(Math.cos(a) * 0.16, 1.175 + (i % 2) * 0.012, Math.sin(a) * 0.16);
    lobe.renderOrder = 7;
    scoopG.add(lobe);
  }

  // Fresh emerald mint garnish sprig nestled on top-right of the scoop
  const mintLeafGeo = track(new THREE.SphereGeometry(0.054, 10, 8));
  const mintMat = track(
    new THREE.MeshStandardMaterial({
      color: '#3F7D2E',
      roughness: 0.55,
      metalness: 0.02,
    }),
  );
  const mintLeaf1 = new THREE.Mesh(mintLeafGeo, mintMat);
  mintLeaf1.scale.set(1.34, 0.18, 0.66);
  mintLeaf1.position.set(0.092, 1.408, 0.045);
  mintLeaf1.rotation.set(0.28, -0.45, 0.42);
  mintLeaf1.renderOrder = 8;
  const mintLeaf2 = new THREE.Mesh(mintLeafGeo, mintMat);
  mintLeaf2.scale.set(1.14, 0.18, 0.58);
  mintLeaf2.position.set(0.042, 1.424, 0.094);
  mintLeaf2.rotation.set(-0.22, -1.05, 0.48);
  mintLeaf2.renderOrder = 8;
  scoopG.add(mintLeaf1, mintLeaf2);

  // Crisp golden rolled wafer cigar stick tucked diagonally into the scoop
  const waferStick = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.021, 0.021, 0.29, 12)),
    track(new THREE.MeshStandardMaterial({ color: '#C98A42', roughness: 0.62 })),
  );
  waferStick.position.set(-0.15, 1.345, -0.03);
  waferStick.rotation.set(0.16, 0.15, 0.72);
  waferStick.renderOrder = 8;
  scoopG.add(waferStick);

  const dangoG = makeToppingGroup('hanami_dango');
  const dangoSkewerGroup = new THREE.Group();
  dangoSkewerGroup.position.set(0, 1.258, 0);
  dangoG.add(dangoSkewerGroup);

  const skewer = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.011, 0.011, 0.96, 10)),
    bambooMatLight,
  );
  skewer.rotation.z = Math.PI / 2;
  skewer.position.set(0.02, 0, 0);
  dangoSkewerGroup.add(skewer);

  const dangoBallGeo = track(new THREE.SphereGeometry(0.082, 16, 16));
  const dangoColors = ['#E99EB0', '#FAF7F0', '#7BA856'];
  dangoColors.forEach((col, idx) => {
    const ball = new THREE.Mesh(
      dangoBallGeo,
      track(new THREE.MeshStandardMaterial({ color: col, roughness: 0.6 })),
    );
    const offset = (idx - 1) * 0.165;
    ball.position.set(offset, 0, 0);
    dangoSkewerGroup.add(ball);
  });

  // Artisanal Kyoto Kuromitsu & Kinako Warabimochi (黑蜜黃豆粉蕨餅)
  const warabiG = makeToppingGroup('warabi_mochi');
  const warabiCubeGeo = track(new THREE.BoxGeometry(0.115, 0.088, 0.115, 3, 3, 3));
  const wPos = warabiCubeGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < wPos.count; i++) {
    const vx = wPos.getX(i);
    const vy = wPos.getY(i);
    const vz = wPos.getZ(i);
    // Softly pillowed hand-cut mochi corners
    const cornerDist = Math.hypot(vx / 0.058, vy / 0.044, vz / 0.058);
    const soften = cornerDist > 1.2 ? 0.88 : 1.0;
    wPos.setXYZ(i, vx * soften, vy * soften, vz * soften);
  }
  warabiCubeGeo.computeVertexNormals();

  const kinakoMat = track(
    new THREE.MeshStandardMaterial({
      color: '#CFA15A',
      roughness: 0.88,
      metalness: 0.0,
    }),
  );
  const kuromitsuMat = track(
    new THREE.MeshStandardMaterial({
      color: '#4E260E',
      roughness: 0.16,
      metalness: 0.08,
      transparent: true,
      opacity: 0.9,
    }),
  );
  const warabiPlacements: [number, number, number, number, number][] = [
    [-0.175, 1.245, 0.135, 0.32, 0.16],
    [0.185, 1.248, 0.115, -0.45, -0.14],
    [-0.025, 1.255, 0.215, 0.78, 0.12],
    [0.015, 1.312, 0.155, -0.22, 0.08],
  ];
  warabiPlacements.forEach(([px, py, pz, ry, rz]) => {
    const mochiWrap = new THREE.Group();
    mochiWrap.position.set(px, py, pz);
    mochiWrap.rotation.set(rz * 0.4, ry, rz);

    const mochiPiece = new THREE.Mesh(warabiCubeGeo, kinakoMat);
    mochiPiece.renderOrder = 8;
    mochiWrap.add(mochiPiece);

    const glazeCap = new THREE.Mesh(track(new THREE.SphereGeometry(0.048, 10, 8)), kuromitsuMat);
    glazeCap.scale.set(1.18, 0.28, 1.18);
    glazeCap.position.y = 0.038;
    glazeCap.renderOrder = 8;
    mochiWrap.add(glazeCap);

    warabiG.add(mochiWrap);
  });

  // Delicate Kyoto gold-leaf flake crowning the top warabimochi
  const goldLeafFlake = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.046, 0.005, 0.036)),
    goldMat,
  );
  goldLeafFlake.position.set(0.02, 1.36, 0.16);
  goldLeafFlake.rotation.set(0.18, 0.65, -0.12);
  goldLeafFlake.renderOrder = 9;
  warabiG.add(goldLeafFlake);

  // =========================================================================
  // 10. POOLED PARTICLES (Sifting Powdery Snow + 80°C Rising Steam)
  // =========================================================================
  const POWDER_COUNT = 220;
  const powderPositions = new Float32Array(POWDER_COUNT * 3);
  const powderVelocities = new Float32Array(POWDER_COUNT * 3);
  for (let i = 0; i < POWDER_COUNT; i++) {
    powderPositions[i * 3 + 1] = -10;
  }
  const powderGeo = track(new THREE.BufferGeometry());
  powderGeo.setAttribute('position', new THREE.BufferAttribute(powderPositions, 3));
  const powderMat = track(
    new THREE.PointsMaterial({
      color: '#63943E',
      size: 0.038,
      map: softParticleTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.88,
    }),
  );
  const powderPoints = new THREE.Points(powderGeo, powderMat);
  powderPoints.frustumCulled = false;
  root.add(powderPoints);

  const WATER_SPLASH_COUNT = 42;
  const waterSplashPositions = new Float32Array(WATER_SPLASH_COUNT * 3);
  const waterSplashVelocities = new Float32Array(WATER_SPLASH_COUNT * 3);
  for (let i = 0; i < WATER_SPLASH_COUNT; i++) {
    waterSplashPositions[i * 3 + 1] = -10;
  }
  const waterSplashGeo = track(new THREE.BufferGeometry());
  waterSplashGeo.setAttribute('position', new THREE.BufferAttribute(waterSplashPositions, 3));
  const waterSplashMat = track(
    new THREE.PointsMaterial({
      color: 0xf4fcff,
      size: 0.032,
      map: softParticleTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.85,
    }),
  );
  const waterSplashPoints = new THREE.Points(waterSplashGeo, waterSplashMat);
  waterSplashPoints.frustumCulled = false;
  waterSplashPoints.renderOrder = 6;
  root.add(waterSplashPoints);

  const MATCHA_SPLASH_COUNT = 34;
  const matchaSplashPositions = new Float32Array(MATCHA_SPLASH_COUNT * 3);
  const matchaSplashVelocities = new Float32Array(MATCHA_SPLASH_COUNT * 3);
  for (let i = 0; i < MATCHA_SPLASH_COUNT; i++) {
    matchaSplashPositions[i * 3 + 1] = -10;
  }
  const matchaSplashGeo = track(new THREE.BufferGeometry());
  matchaSplashGeo.setAttribute('position', new THREE.BufferAttribute(matchaSplashPositions, 3));
  const matchaSplashMat = track(
    new THREE.PointsMaterial({
      color: '#6CA642',
      size: 0.046,
      map: softParticleTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.94,
    }),
  );
  const matchaSplashPoints = new THREE.Points(matchaSplashGeo, matchaSplashMat);
  matchaSplashPoints.frustumCulled = false;
  matchaSplashPoints.renderOrder = 9;
  root.add(matchaSplashPoints);

  const STEAM_COUNT = 45;
  const steamPositions = new Float32Array(STEAM_COUNT * 3);
  const steamPhases = new Float32Array(STEAM_COUNT);
  for (let i = 0; i < STEAM_COUNT; i++) {
    steamPhases[i] = Math.random();
    steamPositions[i * 3 + 1] = -10;
  }
  const steamGeo = track(new THREE.BufferGeometry());
  steamGeo.setAttribute('position', new THREE.BufferAttribute(steamPositions, 3));
  const steamMat = track(
    new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.24,
      map: softParticleTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.22,
    }),
  );
  const steamPoints = new THREE.Points(steamGeo, steamMat);
  steamPoints.frustumCulled = false;
  root.add(steamPoints);

  return {
    root,
    shojiBackdrop,
    bambooShadowPlane,
    chawanGroup,
    chawanPowderMound,
    chawanPowderDusting,
    bowlPowderPoints,
    chawanPowderMat,
    chawanLiquid,
    chawanLiquidMat,
    chawanFoamMat,
    chawanFoamLayer,
    clumpMeshes,
    sifterGroup,
    sifterPowderDisc,
    kettleGroup,
    waterStreamMesh,
    waterStreamTex,
    waterImpactCrown,
    waterImpactRings,
    chasenGroup,
    clothGroup,
    clothMat,
    overflowPuddle,
    overflowPuddleMat,
    natsumeGroup,
    chashakuGroup,
    scoopPowder,
    catGroup,
    catHead,
    catTail,
    glassStationGroup,
    glassGroup,
    glassBaseLiquid,
    glassBaseLiquidMat,
    glassMatchaLayer,
    glassMatchaLayerMat,
    glassMatchaTop,
    glassMatchaTopMat,
    glassPourStream,
    glassPourStreamTex,
    glassPourStreamMat,
    matchaImpactCrown,
    matchaImpactRings,
    sparkleBubbles,
    toppingGroups,
    powderPoints,
    powderPositions,
    powderVelocities,
    waterSplashPoints,
    waterSplashPositions,
    waterSplashVelocities,
    matchaSplashPoints,
    matchaSplashPositions,
    matchaSplashVelocities,
    steamPoints,
    steamPositions,
    steamPhases,
    sifterHitProxy,
    chawanHitProxy,
    clothHitProxy,
    natsumeHitProxy,
    chashakuHitProxy,
    catHitProxy,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
