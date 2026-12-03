import * as THREE from 'three';
import { createFlameRig, type FlameRig } from './flameShader';
import {
  createChemicalLabelTexture,
  createContactShadowTexture,
  createSamplePlateLabelTexture,
} from './textures';
import type { PvcSceneId } from '../types/lab';

export interface PvcApparatusHandle {
  group: THREE.Group;
  update: (
    elapsed: number,
    progress: number,
    sceneId: PvcSceneId,
    compareInitialFinal: boolean
  ) => void;
  dispose: () => void;
}

const DECK_Y = 0.022; // Top surface of fume hood stainless deck in LabEnvironment.ts
const SMOKE_COUNT = 22;

const BURNER_POS = new THREE.Vector3(-1.16, DECK_Y, -0.41);
const DISH_POS = new THREE.Vector3(-0.98, DECK_Y, -0.34);
const LITMUS_STRIP_POS = new THREE.Vector3(-0.88, DECK_Y + 0.275, -0.42);
const WATER_BOTTLE_POS = new THREE.Vector3(-0.70, DECK_Y, -0.26);

const RETORT_ROD_X = -1.395;
const RETORT_ROD_Z = -0.38;

const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _vecA = new THREE.Vector3();

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function clamp01(x: number): number {
  return Math.max(0, Math.min(1, x));
}

function applyAspectPullback(
  target: THREE.Vector3,
  camPos: THREE.Vector3,
  aspect: number
) {
  if (aspect >= 1.15) return;
  const boost = aspect < 0.75 ? 1.44 : 1.24;
  _vecA.copy(camPos).sub(target).multiplyScalar(boost);
  camPos.copy(target).add(_vecA);
  if (camPos.z < -0.08) {
    camPos.y = Math.min(camPos.y, 0.305);
  }
}

export function computePvcAutoCamera(
  progress: number,
  sceneId: PvcSceneId,
  _compareInitialFinal: boolean,
  aspect: number,
  outTarget: THREE.Vector3,
  outCamPos: THREE.Vector3
) {
  const p = clamp01(progress);

  if (sceneId === 'initial-state') {
    if (p < 0.42) {
      // Overview of fume hood setup showing burner, PVC sample, dish, bottle, and blue litmus paper
      outTarget.set(-0.98, 0.17, -0.39);
      outCamPos.set(-0.93, 0.265, 0.10);
      applyAspectPullback(outTarget, outCamPos, aspect);
      return;
    }
    if (p < 0.72) {
      // Glide toward original white plastic PVC sample in tongs
      const t = smoothstep(0.42, 0.58, p);
      outTarget.set(
        THREE.MathUtils.lerp(-0.98, -0.98, t),
        THREE.MathUtils.lerp(0.17, 0.195, t),
        THREE.MathUtils.lerp(-0.39, -0.34, t)
      );
      outCamPos.set(
        THREE.MathUtils.lerp(-0.93, -0.94, t),
        THREE.MathUtils.lerp(0.265, 0.24, t),
        THREE.MathUtils.lerp(0.10, -0.05, t)
      );
      applyAspectPullback(outTarget, outCamPos, aspect);
      return;
    }
    // Glide up/right to inspect crisp original blue litmus paper
    const t = smoothstep(0.72, 0.86, p);
    outTarget.set(
      THREE.MathUtils.lerp(-0.98, LITMUS_STRIP_POS.x, t),
      THREE.MathUtils.lerp(0.195, LITMUS_STRIP_POS.y, t),
      THREE.MathUtils.lerp(-0.34, LITMUS_STRIP_POS.z, t)
    );
    outCamPos.set(
      THREE.MathUtils.lerp(-0.94, LITMUS_STRIP_POS.x + 0.01, t),
      THREE.MathUtils.lerp(0.24, 0.285, t),
      THREE.MathUtils.lerp(-0.05, -0.16, t)
    );
    applyAspectPullback(outTarget, outCamPos, aspect);
    return;
  }

  if (sceneId === 'thermal-behavior') {
    if (p < 0.15) {
      // Frame burner + PVC moving into flame (litmus paper clearly separated to the right)
      const t = smoothstep(0.02, 0.14, p);
      outTarget.set(
        THREE.MathUtils.lerp(-1.02, -1.13, t),
        THREE.MathUtils.lerp(0.17, 0.205, t),
        THREE.MathUtils.lerp(-0.36, -0.40, t)
      );
      outCamPos.set(
        THREE.MathUtils.lerp(-0.94, -1.03, t),
        THREE.MathUtils.lerp(0.255, 0.25, t),
        THREE.MathUtils.lerp(0.10, -0.04, t)
      );
      applyAspectPullback(outTarget, outCamPos, aspect);
      return;
    }
    if (p < 0.56) {
      // Close-up on PVC softening, shrinking, darkening, sooty flame & rising smoke
      outTarget.set(-1.13, 0.215, -0.40);
      outCamPos.set(-1.03, 0.25, -0.06);
      applyAspectPullback(outTarget, outCamPos, aspect);
      return;
    }
    // Follow tongs withdrawing PVC over porcelain dish -> self-extinguishing
    const t = smoothstep(0.56, 0.68, p);
    outTarget.set(
      THREE.MathUtils.lerp(-1.13, -1.03, t),
      THREE.MathUtils.lerp(0.215, 0.195, t),
      THREE.MathUtils.lerp(-0.40, -0.36, t)
    );
    outCamPos.set(
      THREE.MathUtils.lerp(-1.03, -0.97, t),
      THREE.MathUtils.lerp(0.25, 0.245, t),
      THREE.MathUtils.lerp(-0.06, -0.05, t)
    );
    applyAspectPullback(outTarget, outCamPos, aspect);
    return;
  }

  if (sceneId === 'litmus-change') {
    if (p < 0.34) {
      // Connected view: PVC thermally decomposing at burner (left) + damp blue litmus strip (right)
      outTarget.set(-1.02, 0.23, -0.41);
      outCamPos.set(-0.98, 0.265, -0.01);
      applyAspectPullback(outTarget, outCamPos, aspect);
      return;
    }
    if (p < 0.50) {
      // Track hot decomposing PVC moved directly beneath damp blue litmus paper (flame goes out)
      const t = smoothstep(0.34, 0.50, p);
      outTarget.set(
        THREE.MathUtils.lerp(-1.02, LITMUS_STRIP_POS.x, t),
        THREE.MathUtils.lerp(0.23, 0.238, t),
        THREE.MathUtils.lerp(-0.41, LITMUS_STRIP_POS.z, t)
      );
      outCamPos.set(
        THREE.MathUtils.lerp(-0.98, LITMUS_STRIP_POS.x, t),
        THREE.MathUtils.lerp(0.265, 0.256, t),
        THREE.MathUtils.lerp(-0.01, -0.15, t)
      );
      applyAspectPullback(outTarget, outCamPos, aspect);
      return;
    }
    // Close-up showing decomposing PVC tip below & damp blue litmus paper turning gradually red above
    outTarget.set(LITMUS_STRIP_POS.x, 0.238, LITMUS_STRIP_POS.z);
    outCamPos.set(LITMUS_STRIP_POS.x, 0.256, -0.15);
    applyAspectPullback(outTarget, outCamPos, aspect);
    return;
  }

  // Scene 4: charred-residue (macro close-up comparing original white PVC vs matte charred residue)
  outTarget.set(-0.98, 0.048, -0.24);
  outCamPos.set(-0.98, 0.195, -0.01);
  applyAspectPullback(outTarget, outCamPos, aspect);
}

const GLSL_FBM_NOISE = /* glsl */ `
  float pvcHash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float pvcNoise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = pvcHash21(i);
    float b = pvcHash21(i + vec2(1.0, 0.0));
    float c = pvcHash21(i + vec2(0.0, 1.0));
    float d = pvcHash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }
  float pvcFbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * pvcNoise2(p);
      p = p * 2.04 + vec2(1.9, 6.4);
      a *= 0.5;
    }
    return v;
  }
`;

export function createPvcApparatus(
  _isSoftwareGl: boolean,
  maxAnisotropy: number
): PvcApparatusHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Shared materials
  const castIronMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.72,
      metalness: 0.55,
    })
  );

  const brushedSteelMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xdbe2ea,
      roughness: 0.24,
      metalness: 0.90,
      envMapIntensity: 1.15,
    })
  );

  const brassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd4a448,
      roughness: 0.26,
      metalness: 0.9,
      envMapIntensity: 1.15,
    })
  );

  const ceramicMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.22,
      metalness: 0.02,
    })
  );

  const glassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xf0f9ff,
      metalness: 0.04,
      roughness: 0.04,
      transparent: true,
      opacity: 0.22,
      ior: 1.47,
      clearcoat: 1.0,
      envMapIntensity: 1.5,
      depthWrite: false,
    })
  );

  // Localized subtle interior fume hood illumination so colors (white PVC, blue->red litmus, matte char) read clearly
  const hoodInteriorLight = new THREE.PointLight(0xf8fafc, 0.95, 1.4, 1.6);
  hoodInteriorLight.position.set(-1.02, 0.52, -0.30);
  group.add(hoodInteriorLight);

  const contactShadowTex = track(createContactShadowTexture());
  const addContactShadow = (
    parent: THREE.Object3D,
    x: number,
    z: number,
    radiusX: number,
    radiusZ = radiusX
  ) => {
    const geo = track(new THREE.PlaneGeometry(radiusX * 2, radiusZ * 2));
    const mat = track(
      new THREE.MeshBasicMaterial({
        map: contactShadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.42,
      })
    );
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.0012, z);
    mesh.renderOrder = 2;
    parent.add(mesh);
  };

  // =========================================================================
  // 1. LABORATÓRIUMI ÉGŐ (Bunsen Burner inside Fume Hood + Gas Line)
  // =========================================================================
  const burnerGroup = new THREE.Group();
  burnerGroup.position.copy(BURNER_POS);

  const baseLower = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.050, 0.056, 0.012, 28)),
    castIronMat
  );
  baseLower.position.y = 0.006;
  baseLower.castShadow = true;
  baseLower.receiveShadow = true;
  burnerGroup.add(baseLower);

  const baseUpper = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.028, 0.045, 0.012, 28)),
    castIronMat
  );
  baseUpper.position.y = 0.018;
  burnerGroup.add(baseUpper);

  const inletStem = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.0055, 0.0065, 0.036, 14)),
    brassMat
  );
  inletStem.rotation.z = Math.PI / 2;
  inletStem.position.set(-0.042, 0.014, 0);
  burnerGroup.add(inletStem);

  const burnerCollar = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.014, 0.014, 0.026, 22)),
    brassMat
  );
  burnerCollar.position.y = 0.036;
  burnerGroup.add(burnerCollar);

  const burnerBarrel = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.011, 0.0122, 0.105, 24)),
    brushedSteelMat
  );
  burnerBarrel.position.y = 0.101;
  burnerBarrel.castShadow = true;
  burnerGroup.add(burnerBarrel);

  const nozzleRim = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.0108, 0.0017, 10, 22)),
    brassMat
  );
  nozzleRim.rotation.x = Math.PI / 2;
  nozzleRim.position.y = 0.153;
  burnerGroup.add(nozzleRim);

  addContactShadow(burnerGroup, 0, 0, 0.072);

  // Realistic compact Bunsen flame (height ~0.118m above nozzle -> y = 0.154..0.272)
  const bunsenFlame: FlameRig = createFlameRig(3.7);
  bunsenFlame.group.position.set(0, 0.154, 0);
  bunsenFlame.group.scale.set(0.76, 0.42, 0.76);
  burnerGroup.add(bunsenFlame.group);
  group.add(burnerGroup);

  // Hood gas valve turret & short hose feeding the burner
  const hoodTurret = new THREE.Group();
  hoodTurret.position.set(-1.40, DECK_Y, -0.54);
  const turretBase = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.018, 0.024, 0.022, 16)),
    brassMat
  );
  turretBase.position.y = 0.011;
  hoodTurret.add(turretBase);
  const turretKnob = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.032, 0.012, 0.012)),
    track(new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.4 }))
  );
  turretKnob.position.y = 0.032;
  hoodTurret.add(turretKnob);
  group.add(hoodTurret);

  const hoseCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.40, DECK_Y + 0.018, -0.52),
    new THREE.Vector3(-1.32, DECK_Y + 0.008, -0.45),
    new THREE.Vector3(-1.25, DECK_Y + 0.008, -0.41),
    new THREE.Vector3(-1.20, DECK_Y + 0.014, -0.41),
  ]);
  const hoseMesh = new THREE.Mesh(
    track(new THREE.TubeGeometry(hoseCurve, 24, 0.0062, 10, false)),
    track(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78 }))
  );
  group.add(hoseMesh);

  // =========================================================================
  // 2. PORCELÁNTÁLKA (Evaporating Dish)
  // =========================================================================
  const buildPorcelainDish = (radiusScale = 1.0) => {
    const pts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.030 * radiusScale, 0.0),
      new THREE.Vector2(0.044 * radiusScale, 0.015 * radiusScale),
      new THREE.Vector2(0.047 * radiusScale, 0.021 * radiusScale),
      new THREE.Vector2(0.044 * radiusScale, 0.023 * radiusScale),
      new THREE.Vector2(0.028 * radiusScale, 0.006 * radiusScale),
      new THREE.Vector2(0.0, 0.005 * radiusScale),
    ];
    const mesh = new THREE.Mesh(track(new THREE.LatheGeometry(pts, 32)), ceramicMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };

  const dishGroup = new THREE.Group();
  dishGroup.position.copy(DISH_POS);
  dishGroup.add(buildPorcelainDish(1.0));
  addContactShadow(dishGroup, 0, 0, 0.058);
  group.add(dishGroup);

  // =========================================================================
  // 3. PROCEDURAL CHARRED CARBONACEOUS TEXTURES (Shared by Active & Final Residue)
  // =========================================================================
  const createCharredTextures = () => {
    const w = 512;
    const h = 256;
    const albedoCanvas = document.createElement('canvas');
    albedoCanvas.width = w;
    albedoCanvas.height = h;
    const aCtx = albedoCanvas.getContext('2d')!;

    const bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = w;
    bumpCanvas.height = h;
    const bCtx = bumpCanvas.getContext('2d')!;

    const roughCanvas = document.createElement('canvas');
    roughCanvas.width = w;
    roughCanvas.height = h;
    const rCtx = roughCanvas.getContext('2d')!;

    const baseGrad = aCtx.createLinearGradient(0, 0, w, 0);
    baseGrad.addColorStop(0.0, '#362317');
    baseGrad.addColorStop(0.32, '#231710');
    baseGrad.addColorStop(0.68, '#15110f');
    baseGrad.addColorStop(1.0, '#0d0b0b');
    aCtx.fillStyle = baseGrad;
    aCtx.fillRect(0, 0, w, h);

    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, w, h);

    // Strictly matte roughness everywhere (235-255 => 0.92-1.0)
    rCtx.fillStyle = '#f2f2f2';
    rCtx.fillRect(0, 0, w, h);

    let seed = 4219;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < 650; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const rx = 3 + rand() * 18;
      const ry = 2 + rand() * 11;
      const pick = rand();
      aCtx.fillStyle =
        pick < 0.50
          ? `rgba(12, 10, 10, ${0.28 + rand() * 0.35})`
          : pick < 0.85
            ? `rgba(45, 28, 18, ${0.22 + rand() * 0.25})`
            : `rgba(58, 48, 42, ${0.14 + rand() * 0.16})`;
      aCtx.beginPath();
      aCtx.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
      aCtx.fill();

      const bVal = Math.floor(70 + rand() * 145);
      bCtx.fillStyle = `rgba(${bVal}, ${bVal}, ${bVal}, 0.45)`;
      bCtx.beginPath();
      bCtx.ellipse(x, y, rx * 0.8, ry * 0.8, rand() * Math.PI, 0, Math.PI * 2);
      bCtx.fill();

      const rVal = Math.floor(234 + rand() * 21);
      rCtx.fillStyle = `rgb(${rVal}, ${rVal}, ${rVal})`;
      rCtx.beginPath();
      rCtx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      rCtx.fill();
    }

    for (let i = 0; i < 1400; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const r = 0.7 + rand() * 2.2;
      aCtx.fillStyle = rand() > 0.25 ? 'rgba(8, 7, 7, 0.55)' : 'rgba(66, 52, 42, 0.32)';
      aCtx.beginPath();
      aCtx.arc(x, y, r, 0, Math.PI * 2);
      aCtx.fill();

      bCtx.fillStyle = rand() > 0.4 ? 'rgba(20, 20, 20, 0.7)' : 'rgba(225, 225, 225, 0.5)';
      bCtx.beginPath();
      bCtx.arc(x, y, r, 0, Math.PI * 2);
      bCtx.fill();
    }

    const map = track(new THREE.CanvasTexture(albedoCanvas));
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = maxAnisotropy;

    const bumpMap = track(new THREE.CanvasTexture(bumpCanvas));
    bumpMap.anisotropy = maxAnisotropy;

    const roughnessMap = track(new THREE.CanvasTexture(roughCanvas));
    roughnessMap.anisotropy = maxAnisotropy;

    return { map, bumpMap, roughnessMap };
  };

  const charredMaps = createCharredTextures();

  // =========================================================================
  // 4. PVC-MINTA: CONTINUOUS 3D SHRINKING/DEFORMING GEOMETRY + MATTE CHAR SHADER
  // =========================================================================
  // Subdivided PVC strip anchored at x = 0 (tongs grip) -> tip at x = 0.068
  const pvcStripGeo = track(new THREE.BoxGeometry(0.068, 0.0042, 0.016, 32, 3, 10));
  pvcStripGeo.translate(0.034, 0, 0);

  // Active strip geometry with precomputed target deformed/shrunken vertex positions
  const activePvcGeo = track(pvcStripGeo.clone());
  const activePosAttr = activePvcGeo.attributes.position as THREE.BufferAttribute;
  const basePvcPositions = Float32Array.from(activePosAttr.array as Float32Array);
  const charPvcPositions = new Float32Array(basePvcPositions.length);

  {
    const hash2 = (x: number, z: number) => {
      const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
      return s - Math.floor(s);
    };

    for (let i = 0; i < activePosAttr.count; i++) {
      const x0 = basePvcPositions[i * 3];
      const y0 = basePvcPositions[i * 3 + 1];
      const z0 = basePvcPositions[i * 3 + 2];

      const u = clamp01(x0 / 0.068);
      const heat = smoothstep(0.14, 0.96, u);

      // Continuous axial shrinkage (~18%) & irregular width pinching
      let x1 = x0 - 0.012 * heat;
      const pinch = 1.0 - 0.38 * heat * (0.62 + 0.38 * Math.sin(u * 10.5 + 0.6));
      let z1 = z0 * pinch;

      // Irregular scalloped melted contour + lateral buckle
      z1 +=
        Math.sin(u * 7.5) * 0.0024 * heat +
        (hash2(x0 * 95, z0 * 95) - 0.5) * 0.0017 * heat;

      // Thermal softening droop + curled charred tip
      let y1 =
        y0 - Math.sin(heat * Math.PI * 0.85) * 0.013 + Math.pow(heat, 2.4) * 0.0045;

      // Coarse carbonaceous blisters & surface unevenness
      const blisterVal =
        (Math.sin(x0 * 310 + z0 * 230) * 0.45 +
          Math.cos(x0 * 520 - z0 * 390) * 0.35 +
          (hash2(x0 * 170, z0 * 170) - 0.5) * 0.7) *
        0.0016 *
        heat;
      y1 += (y0 >= 0 ? 1 : -1) * Math.abs(blisterVal) + blisterVal * 0.35;

      if (u > 0.86) {
        x1 -= (u - 0.86) * 0.009 * Math.abs(z0 / 0.008);
      }

      charPvcPositions[i * 3] = x1;
      charPvcPositions[i * 3 + 1] = y1;
      charPvcPositions[i * 3 + 2] = z1;
    }
  }

  let lastAppliedDeform = -1;
  const applyPvcDeformation = (deformAmount: number) => {
    const t = clamp01(deformAmount);
    if (Math.abs(t - lastAppliedDeform) < 0.0015) return;
    lastAppliedDeform = t;

    const arr = activePosAttr.array as Float32Array;
    for (let i = 0; i < arr.length; i++) {
      arr[i] = basePvcPositions[i] + (charPvcPositions[i] - basePvcPositions[i]) * t;
    }
    activePosAttr.needsUpdate = true;
    activePvcGeo.computeVertexNormals();
  };

  const activePvcUniforms = {
    uHeatChar: { value: 0.0 },
    uEmber: { value: 0.0 },
  };

  const activePvcMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: charredMaps.map,
      bumpMap: charredMaps.bumpMap,
      bumpScale: 0.0,
      roughnessMap: charredMaps.roughnessMap,
      roughness: 1.0,
      metalness: 0.0, // Strictly 0 in every animation phase
      envMapIntensity: 0.06,
    })
  );

  activePvcMat.onBeforeCompile = (shader) => {
    shader.uniforms.uHeatChar = activePvcUniforms.uHeatChar;
    shader.uniforms.uEmber = activePvcUniforms.uEmber;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vPvcLocal;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vPvcLocal = position;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uHeatChar;
        uniform float uEmber;
        varying vec3 vPvcLocal;
        ${GLSL_FBM_NOISE}`
      )
      .replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
          vec4 sampledCharColor = texture2D( map, vMapUv );
        #else
          vec4 sampledCharColor = vec4( 0.08, 0.06, 0.05, 1.0 );
        #endif
        float tipZone = smoothstep(0.010, 0.056, vPvcLocal.x);
        float organic = pvcFbm(vPvcLocal.xz * 220.0 + vec2(4.2, 1.7));
        float charProg = clamp(uHeatChar * (0.62 + 0.58 * tipZone) + (organic - 0.45) * 0.28 * uHeatChar, 0.0, 1.0);
        charProg *= smoothstep(0.005, 0.022, vPvcLocal.x);

        // Initial matte-satin ivory PVC polymer -> scorched brown -> porous matte carbon char
        vec3 plasticWhite = vec3(0.92, 0.90, 0.86);
        vec3 amberScorch = vec3(0.42, 0.23, 0.10);
        vec3 c = mix(plasticWhite, amberScorch, smoothstep(0.06, 0.36, charProg));
        c = mix(c, sampledCharColor.rgb, smoothstep(0.32, 0.82, charProg));
        diffuseColor.rgb *= c;`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `float roughnessFactor = roughness;
        #ifdef USE_ROUGHNESSMAP
          vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
          float charRough = clamp(texelRoughness.g, 0.92, 1.0);
        #else
          float charRough = 0.96;
        #endif
        float polymerRough = 0.64; // Matte-satin rigid PVC plastic, never metallic
        float rMask = smoothstep(0.06, 0.65, uHeatChar * smoothstep(0.008, 0.030, vPvcLocal.x));
        roughnessFactor = mix(polymerRough, charRough, rMask);`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float glowZone = smoothstep(0.030, 0.058, vPvcLocal.x);
        float emberFlicker = 0.7 + 0.3 * pvcNoise2(vPvcLocal.xz * 180.0);
        totalEmissiveRadiance += vec3(0.95, 0.26, 0.04) * uEmber * glowZone * emberFlicker * 0.55;`
      );
  };
  activePvcMat.customProgramCacheKey = () => 'pvc-plastic-to-matte-char-v3';

  const activePvcMesh = new THREE.Mesh(activePvcGeo, activePvcMat);
  activePvcMesh.castShadow = true;

  // Sooty yellow-orange secondary combustion flame attached near PVC tip (x = 0.048)
  const sootyFlameGeo = track(new THREE.CylinderGeometry(0.003, 0.012, 0.052, 20, 18, true));
  sootyFlameGeo.translate(0, 0.026, 0);
  const sootyFlameMat = track(
    new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: 0 },
      },
      vertexShader: /* glsl */ `
        uniform float uTime;
        uniform float uIntensity;
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewDir;
        ${GLSL_FBM_NOISE}
        void main() {
          vUv = uv;
          vec3 pos = position;
          float h = uv.y;
          float sway = (pvcFbm(vec2(h * 3.0 - uTime * 3.8, 2.1)) - 0.5) * 0.013 * pow(h, 1.2);
          pos.x += sway;
          pos.z += (pvcFbm(vec2(h * 3.0 - uTime * 3.4, 8.7)) - 0.5) * 0.011 * pow(h, 1.2);
          pos *= (0.45 + 0.65 * uIntensity);
          vec4 mv = modelViewMatrix * vec4(pos, 1.0);
          vNormalView = normalize(normalMatrix * normal);
          vViewDir = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uIntensity;
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewDir;
        ${GLSL_FBM_NOISE}
        void main() {
          float h = vUv.y;
          float turb = pvcFbm(vec2(vUv.x * 5.0, h * 4.2 - uTime * 4.8));
          float ndotv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
          float edge = pow(ndotv, 1.1);
          float env = smoothstep(0.0, 0.14, h) * (1.0 - smoothstep(0.45, 0.98, h - (turb - 0.5) * 0.22));
          float alpha = edge * env * (0.55 + 0.35 * turb) * uIntensity;

          vec3 yellowCore = vec3(1.0, 0.82, 0.22);
          vec3 orangeFlame = vec3(0.94, 0.42, 0.06);
          vec3 sootTip = vec3(0.28, 0.12, 0.05);
          vec3 col = mix(yellowCore, orangeFlame, smoothstep(0.15, 0.58, h));
          col = mix(col, sootTip, smoothstep(0.55, 0.95, h) * (0.55 + 0.45 * turb));

          if (alpha < 0.01) discard;
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.90));
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
    })
  );
  const sootyFlameMesh = new THREE.Mesh(sootyFlameGeo, sootyFlameMat);
  sootyFlameMesh.position.set(0.048, 0.001, 0);
  sootyFlameMesh.renderOrder = 14;
  sootyFlameMesh.visible = false;
  activePvcMesh.add(sootyFlameMesh);

  // Rising dark-gray soot/smoke puffs (InstancedMesh)
  const smokeGeo = track(new THREE.SphereGeometry(0.012, 10, 8));
  const smokeMat = track(
    new THREE.ShaderMaterial({
      uniforms: {
        uOpacity: { value: 0.0 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vNormalView;
        varying vec3 vViewDir;
        void main() {
          vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
          vNormalView = normalize(normalMatrix * mat3(instanceMatrix) * normal);
          vViewDir = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uOpacity;
        varying vec3 vNormalView;
        varying vec3 vViewDir;
        void main() {
          float ndotv = max(0.0, abs(dot(normalize(vNormalView), normalize(vViewDir))));
          float soft = pow(ndotv, 1.85);
          float alpha = soft * uOpacity * 0.42;
          if (alpha < 0.008) discard;
          gl_FragColor = vec4(vec3(0.18, 0.19, 0.22), alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    })
  );
  const smokeInstanced = new THREE.InstancedMesh(smokeGeo, smokeMat, SMOKE_COUNT);
  smokeInstanced.frustumCulled = false;
  smokeInstanced.renderOrder = 15;
  smokeInstanced.visible = false;
  group.add(smokeInstanced);

  // =========================================================================
  // 5. VASÁLLVÁNY & FÉMCSIPESZ (Retort Stand + Articulated Clamp + Metal Tongs)
  // =========================================================================
  const retortGroup = new THREE.Group();
  retortGroup.position.set(-1.37, DECK_Y, -0.35);

  const retortBase = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.12, 0.012, 0.16)),
    castIronMat
  );
  retortBase.position.y = 0.006;
  retortBase.castShadow = true;
  retortBase.receiveShadow = true;
  retortGroup.add(retortBase);

  const retortRod = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.0055, 0.0055, 0.30, 14)),
    brushedSteelMat
  );
  retortRod.position.set(-0.025, 0.155, -0.03);
  retortRod.castShadow = true;
  retortGroup.add(retortRod);
  addContactShadow(retortGroup, 0, 0, 0.09, 0.10);
  group.add(retortGroup);

  // Articulated clamp + tongs carriage pivoted cleanly around retort rod
  const clampCarriage = new THREE.Group();
  clampCarriage.position.set(RETORT_ROD_X, DECK_Y + 0.185, RETORT_ROD_Z);
  group.add(clampCarriage);

  const bosshead = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.022, 0.024, 0.022)),
    castIronMat
  );
  clampCarriage.add(bosshead);

  const fixedClampSleeve = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.0038, 0.0038, 0.19, 12)),
    brushedSteelMat
  );
  fixedClampSleeve.rotation.z = Math.PI / 2;
  fixedClampSleeve.position.set(0.095, 0, 0);
  clampCarriage.add(fixedClampSleeve);

  const tongsArmGroup = new THREE.Group();
  clampCarriage.add(tongsArmGroup);

  const clampCrossRod = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.0038, 0.0038, 0.14, 12)),
    brushedSteelMat
  );
  clampCrossRod.rotation.z = Math.PI / 2;
  clampCrossRod.position.set(0.105, 0, 0);
  tongsArmGroup.add(clampCrossRod);

  const tongsPivot = new THREE.Group();
  tongsPivot.position.set(0.175, 0, 0);
  tongsArmGroup.add(tongsPivot);

  const buildTongsBlade = (yOff: number, tiltZ: number) => {
    const blade = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.175, 0.0032, 0.0065)),
      brushedSteelMat
    );
    blade.position.set(0.068, yOff, 0);
    blade.rotation.z = tiltZ;
    blade.castShadow = true;
    tongsPivot.add(blade);
  };
  buildTongsBlade(0.0035, -0.015);
  buildTongsBlade(-0.0035, 0.015);

  const tongsRivet = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.0042, 0.0042, 0.012, 12)),
    castIronMat
  );
  tongsRivet.rotation.x = Math.PI / 2;
  tongsRivet.position.set(0.035, 0, 0);
  tongsPivot.add(tongsRivet);

  // PVC sample held securely in the tongs tips (at local x = 0.145)
  activePvcMesh.position.set(0.145, 0, 0);
  tongsPivot.add(activePvcMesh);

  // Helper to steer the PVC sample's heated tip smoothly to any target inside the fume hood
  const setTongsTipWorld = (worldX: number, worldY: number, worldZ: number, tiltZ: number) => {
    const dx = worldX - RETORT_ROD_X;
    const dz = worldZ - RETORT_ROD_Z;
    const r = Math.sqrt(dx * dx + dz * dz);
    clampCarriage.position.set(RETORT_ROD_X, worldY, RETORT_ROD_Z);
    clampCarriage.rotation.y = Math.atan2(-dz, dx);
    // 0.175 (pivot) + 0.145 (strip start) + 0.048 (heated tip region) = 0.368
    tongsArmGroup.position.x = r - 0.368;
    tongsPivot.rotation.z = tiltZ;
  };

  // =========================================================================
  // 6. NEDVES KÉK LAKMUSZPAPÍR + ÜVEGÁLLVÁNY (Strictly Separated from Flame)
  // =========================================================================
  const litmusHolderGroup = new THREE.Group();
  litmusHolderGroup.position.set(-0.76, DECK_Y, -0.50);

  const litmusBase = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.026, 0.028, 0.008, 20)),
    brushedSteelMat
  );
  litmusBase.position.y = 0.004;
  litmusHolderGroup.add(litmusBase);

  const litmusPost = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.0035, 0.0035, 0.305, 12)),
    glassMat
  );
  litmusPost.position.y = 0.156;
  litmusPost.renderOrder = 10;
  litmusHolderGroup.add(litmusPost);

  const litmusArm = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.0028, 0.0028, 0.1442, 12)),
    glassMat
  );
  litmusArm.rotation.z = Math.PI / 2;
  litmusArm.rotation.y = 0.588;
  litmusArm.position.set(-0.060, 0.305, 0.040);
  litmusArm.renderOrder = 10;
  litmusHolderGroup.add(litmusArm);

  addContactShadow(litmusHolderGroup, 0, 0, 0.036);
  group.add(litmusHolderGroup);

  // Litmus strip + micro clip centered at LITMUS_STRIP_POS (-0.88, DECK_Y + 0.275, -0.42)
  const litmusStripGroup = new THREE.Group();
  litmusStripGroup.position.copy(LITMUS_STRIP_POS);

  const litmusClip = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.018, 0.008, 0.006)),
    brushedSteelMat
  );
  litmusClip.position.y = 0.028;
  litmusStripGroup.add(litmusClip);

  const litmusUniforms = {
    uWetness: { value: 0.0 },
    uRedShift: { value: 0.0 },
  };

  const litmusMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      roughness: 0.92,
      metalness: 0.0,
      envMapIntensity: 0.12,
      side: THREE.DoubleSide,
    })
  );

  litmusMat.onBeforeCompile = (shader) => {
    shader.uniforms.uWetness = litmusUniforms.uWetness;
    shader.uniforms.uRedShift = litmusUniforms.uRedShift;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec2 vLitUv;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vLitUv = uv;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uWetness;
        uniform float uRedShift;
        varying vec2 vLitUv;
        ${GLSL_FBM_NOISE}`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float grain = pvcFbm(vLitUv * vec2(18.0, 38.0));
        float wetMask = clamp(uWetness, 0.0, 1.0);
        // Acid color shift spreads organically upward from exposed bottom edge (vLitUv.y = 0 -> 1)
        float acidSpread = clamp(uRedShift * 1.48 - vLitUv.y * 0.62 + (grain - 0.5) * 0.22, 0.0, 1.0);
        float redMask = smoothstep(0.16, 0.72, acidSpread) * wetMask;

        vec3 dryBlue = vec3(0.24, 0.51, 0.94);
        vec3 wetBlue = vec3(0.12, 0.34, 0.80);
        vec3 purpleMid = vec3(0.49, 0.16, 0.62);
        vec3 litmusRed = vec3(0.86, 0.15, 0.18);

        vec3 col = mix(dryBlue, wetBlue, wetMask);
        col = mix(col, purpleMid, smoothstep(0.10, 0.45, redMask) * (1.0 - smoothstep(0.55, 0.95, redMask)));
        col = mix(col, litmusRed, smoothstep(0.35, 0.85, redMask));
        col *= (0.93 + 0.12 * grain);
        diffuseColor.rgb = col;`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(0.94, 0.72, clamp(uWetness, 0.0, 1.0));`
      );
  };
  litmusMat.customProgramCacheKey = () => 'pvc-litmus-paper-v3';

  const litmusGeo = track(new THREE.BoxGeometry(0.017, 0.052, 0.0016, 8, 20, 1));
  const litmusMesh = new THREE.Mesh(litmusGeo, litmusMat);
  litmusMesh.castShadow = true;
  litmusStripGroup.add(litmusMesh);

  const litmusPlateTex = track(
    createSamplePlateLabelTexture('Kék lakmuszpapír', 'indikátor', maxAnisotropy)
  );
  const litmusPlate = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.095, 0.003, 0.030)),
    track(new THREE.MeshStandardMaterial({ map: litmusPlateTex, roughness: 0.65 }))
  );
  litmusPlate.position.set(-0.76, DECK_Y + 0.0015, -0.445);
  group.add(litmusPlate);
  group.add(litmusStripGroup);

  // =========================================================================
  // 7. DESZTILLÁLT VÍZ FELIRATÚ ÜVEG (Closed Reagent Bottle on Fume Hood Deck)
  // =========================================================================
  const bottleGroup = new THREE.Group();
  bottleGroup.position.copy(WATER_BOTTLE_POS);
  bottleGroup.rotation.y = -0.22;
  bottleGroup.scale.setScalar(0.94);

  const bottlePts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.036, 0.0),
    new THREE.Vector2(0.038, 0.006),
    new THREE.Vector2(0.038, 0.105),
    new THREE.Vector2(0.020, 0.132),
    new THREE.Vector2(0.020, 0.150),
    new THREE.Vector2(0.0, 0.150),
  ];
  const bottleBody = new THREE.Mesh(track(new THREE.LatheGeometry(bottlePts, 28)), glassMat);
  bottleBody.renderOrder = 10;
  bottleGroup.add(bottleBody);

  const bottleLiq = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.0345, 0.0345, 0.088, 24)),
    track(
      new THREE.MeshPhysicalMaterial({
        color: 0xdbeafe,
        roughness: 0.04,
        transparent: true,
        opacity: 0.36,
        clearcoat: 1.0,
        depthWrite: false,
      })
    )
  );
  bottleLiq.position.y = 0.050;
  bottleLiq.renderOrder = 6;
  bottleGroup.add(bottleLiq);

  const bottleCap = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.023, 0.023, 0.024, 24)),
    track(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.42 }))
  );
  bottleCap.position.y = 0.153;
  bottleCap.castShadow = true;
  bottleGroup.add(bottleCap);

  const waterLabelTex = track(
    createChemicalLabelTexture(
      {
        title: 'Desztillált víz',
        formula: 'H₂O',
        subtitle: 'Tiszta oldószer',
        accentColor: '#0284c7',
      },
      maxAnisotropy
    )
  );
  const waterLabelMesh = new THREE.Mesh(
    track(
      new THREE.CylinderGeometry(0.0388, 0.0388, 0.062, 24, 1, true, -Math.PI * 0.46, Math.PI * 0.92)
    ),
    track(new THREE.MeshStandardMaterial({ map: waterLabelTex, roughness: 0.68 }))
  );
  waterLabelMesh.position.y = 0.056;
  waterLabelMesh.renderOrder = 11;
  bottleGroup.add(waterLabelMesh);

  addContactShadow(bottleGroup, 0, 0, 0.058);
  group.add(bottleGroup);

  // =========================================================================
  // 8. ÖSSZEHASONLÍTÓ KIINDULÁSI MINTA & MATT ELSZENESEDETT MARADÉK (Scene 4)
  // =========================================================================
  const compareGroup = new THREE.Group();
  compareGroup.position.set(-1.05, DECK_Y, -0.24);

  const origTray = buildPorcelainDish(0.76);
  origTray.position.set(0, 0, 0);
  compareGroup.add(origTray);

  const origPvcMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf0ede6,
      roughness: 0.62,
      metalness: 0.0,
      envMapIntensity: 0.08,
    })
  );
  const origPvcMesh = new THREE.Mesh(pvcStripGeo, origPvcMat);
  origPvcMesh.position.set(-0.034, 0.010, 0);
  origPvcMesh.rotation.y = 0.15;
  origPvcMesh.castShadow = true;
  compareGroup.add(origPvcMesh);

  const origPlateTex = track(
    createSamplePlateLabelTexture('Kiindulási minta', 'PVC', maxAnisotropy)
  );
  const origPlate = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.095, 0.003, 0.030)),
    track(new THREE.MeshStandardMaterial({ map: origPlateTex, roughness: 0.65 }))
  );
  origPlate.position.set(0, 0.0015, 0.056);
  compareGroup.add(origPlate);
  addContactShadow(compareGroup, 0, 0, 0.045);
  group.add(compareGroup);

  // Sculpted shrunken, irregularly deformed carbonaceous residue geometry (preserved)
  const createCharredResidueGeometry = () => {
    const geo = track(new THREE.BoxGeometry(0.056, 0.0046, 0.0135, 36, 4, 12));
    const pos = geo.attributes.position;

    const hash2 = (x: number, z: number) => {
      const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
      return s - Math.floor(s);
    };

    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      let y = pos.getY(i);
      let z = pos.getZ(i);

      const t = (x + 0.028) / 0.056;
      const heat = Math.max(0, Math.min(1, t));

      const pinch = 1.0 - 0.34 * heat * (0.65 + 0.35 * Math.sin(t * 9.5 + 0.8));
      z *= pinch;

      z += Math.sin(t * 7.2) * 0.0022 * heat + (hash2(x * 90, z * 90) - 0.5) * 0.0014 * heat;
      y += -Math.sin(t * Math.PI) * 0.0042 + Math.pow(heat, 2.2) * 0.0075;

      const bump =
        (Math.sin(x * 320 + z * 240) * 0.45 +
          Math.cos(x * 540 - z * 410) * 0.35 +
          (hash2(x * 160, z * 160) - 0.5) * 0.7) *
        0.0014 *
        (0.35 + 0.65 * heat);
      y += Math.sign(y || 1) * Math.abs(bump) + bump * 0.4;

      if (heat > 0.85) {
        x -= (heat - 0.85) * 0.008 * Math.abs(z / 0.007);
      }

      pos.setXYZ(i, x, y, z);
    }
    geo.computeVertexNormals();
    return geo;
  };

  // Charred residue dish shown prominently in Scene 4 next to origTray
  const residueGroup = new THREE.Group();
  residueGroup.position.set(-0.91, DECK_Y, -0.24);
  residueGroup.add(buildPorcelainDish(0.84));

  const charredResidueMat = track(
    new THREE.MeshStandardMaterial({
      map: charredMaps.map,
      bumpMap: charredMaps.bumpMap,
      bumpScale: 0.0026,
      roughnessMap: charredMaps.roughnessMap,
      roughness: 0.98,
      metalness: 0.0,
      envMapIntensity: 0.06,
    })
  );
  const charredResidueGeo = createCharredResidueGeometry();
  const charredSampleMesh = new THREE.Mesh(charredResidueGeo, charredResidueMat);
  charredSampleMesh.position.set(0.0, 0.0115, 0);
  charredSampleMesh.rotation.set(0.03, -0.22, -0.05);
  charredSampleMesh.castShadow = true;
  residueGroup.add(charredSampleMesh);

  const residuePlateTex = track(
    createSamplePlateLabelTexture('Elszenesedett maradék', 'hőbomlás után', maxAnisotropy)
  );
  const residuePlate = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.105, 0.003, 0.030)),
    track(new THREE.MeshStandardMaterial({ map: residuePlateTex, roughness: 0.65 }))
  );
  residuePlate.position.set(0, 0.0015, 0.056);
  residueGroup.add(residuePlate);
  addContactShadow(residueGroup, 0, 0, 0.05);
  residueGroup.visible = false;
  group.add(residueGroup);

  // Small plaque beneath main active porcelain dish
  const mainDishPlateTex = track(
    createSamplePlateLabelTexture('Porcelántálka', 'PVC-minta', maxAnisotropy)
  );
  const mainDishPlate = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.095, 0.003, 0.030)),
    track(new THREE.MeshStandardMaterial({ map: mainDishPlateTex, roughness: 0.65 }))
  );
  mainDishPlate.position.set(DISH_POS.x, DECK_Y + 0.0015, DISH_POS.z + 0.060);
  group.add(mainDishPlate);

  const updateSmoke = (
    elapsed: number,
    smokeIntensity: number,
    originX: number,
    originY: number,
    originZ: number
  ) => {
    smokeInstanced.visible = smokeIntensity > 0.02;
    if (!smokeInstanced.visible) return;
    smokeMat.uniforms.uOpacity.value = smokeIntensity;

    for (let i = 0; i < SMOKE_COUNT; i++) {
      const seed = (i * 0.37) % 1;
      const life = (elapsed * 0.42 + i / SMOKE_COUNT) % 1;
      const riseY = life * 0.20;
      const driftZ = -life * 0.12 + Math.sin(elapsed * 2.2 + i * 1.7) * 0.011 * life;
      const driftX = Math.cos(elapsed * 1.8 + i * 2.3) * 0.015 * life + (seed - 0.5) * 0.010;

      _pos.set(originX + driftX, originY + riseY, originZ + driftZ);
      _quat.identity();
      const env = Math.sin(life * Math.PI);
      const s = (0.45 + life * 1.45) * env * (0.65 + 0.45 * smokeIntensity);
      _scale.set(s, s * 0.85, s);
      _mat4.compose(_pos, _quat, _scale);
      smokeInstanced.setMatrixAt(i, _mat4);
    }
    smokeInstanced.instanceMatrix.needsUpdate = true;
  };

  // =========================================================================
  // 9. ANIMATION STATE MACHINE FOR THE 4 INTERCONNECTED SCENES
  // =========================================================================
  const update = (
    elapsed: number,
    progress: number,
    sceneId: PvcSceneId,
    compareInitialFinal: boolean
  ) => {
    const p = clamp01(progress);

    let burnerLit = 0;
    let heatChar = 0;
    let deformAmt = 0;
    let ember = 0;
    let pvcFlame = 0;
    let smoke = 0;
    let wetness = 0;
    let redShift = 0;

    let tipX = DISH_POS.x;
    let tipY = DECK_Y + 0.185;
    let tipZ = DISH_POS.z;
    let tipTilt = -0.08;

    if (sceneId === 'initial-state') {
      // Scene 1: Original solid white plastic PVC & crisp dry blue litmus paper
      dishGroup.visible = true;
      mainDishPlate.visible = true;
      residueGroup.visible = false;
      compareGroup.visible = compareInitialFinal;
      litmusStripGroup.visible = true;
      litmusHolderGroup.visible = true;
      litmusPlate.visible = true;
      tongsArmGroup.visible = true;
    } else if (sceneId === 'thermal-behavior') {
      // Scene 2: Heating -> Continuous shrinking & deformation -> Darkening & matte rough char ->
      // Sooty flame & smoke -> External heat removed -> Self-extinguishes
      dishGroup.visible = true;
      mainDishPlate.visible = true;
      residueGroup.visible = false;
      compareGroup.visible = compareInitialFinal;
      litmusStripGroup.visible = true;
      litmusHolderGroup.visible = true;
      litmusPlate.visible = true;
      tongsArmGroup.visible = true;

      burnerLit =
        p < 0.56 ? smoothstep(0.01, 0.08, p) : 1.0 - smoothstep(0.56, 0.62, p);

      const inFlame =
        p < 0.56
          ? smoothstep(0.08, 0.20, p)
          : 1.0 - smoothstep(0.56, 0.66, p);

      tipX = THREE.MathUtils.lerp(DISH_POS.x, BURNER_POS.x, inFlame);
      tipY = DECK_Y + THREE.MathUtils.lerp(0.185, 0.205, inFlame);
      tipZ = THREE.MathUtils.lerp(DISH_POS.z, BURNER_POS.z, inFlame);
      tipTilt = THREE.MathUtils.lerp(-0.08, 0.04, inFlame);

      // Continuous progressive thermal deformation, shrinkage, darkening & rough matte finish
      deformAmt = smoothstep(0.18, 0.72, p);
      heatChar = smoothstep(0.16, 0.68, p);

      // Sooty yellow-orange combustion flame: builds in flame, persists briefly after withdrawal, then self-extinguishes
      const flameBuild = smoothstep(0.24, 0.36, p);
      const flameSelfExtinguish = 1.0 - smoothstep(0.65, 0.77, p);
      const sputter =
        p > 0.60 ? 0.65 + 0.35 * Math.sin(elapsed * 24.0) : 1.0;
      pvcFlame = flameBuild * flameSelfExtinguish * sputter;

      ember = smoothstep(0.28, 0.45, p) * (1.0 - smoothstep(0.72, 0.88, p));
      smoke = smoothstep(0.25, 0.38, p) * (1.0 - smoothstep(0.76, 0.94, p));
    } else if (sceneId === 'litmus-change') {
      // Scene 3: Connected visual demonstration:
      // 1) PVC undergoes thermal decomposition at burner (left)
      // 2) Burner turns off, tongs bring hot decomposing PVC directly beneath damp blue litmus strip (right, flame-free!)
      // 3) Colorless HCl rising from decomposing PVC turns damp blue litmus paper gradually red
      dishGroup.visible = true;
      mainDishPlate.visible = true;
      residueGroup.visible = false;
      compareGroup.visible = compareInitialFinal;
      litmusStripGroup.visible = true;
      litmusHolderGroup.visible = true;
      litmusPlate.visible = true;
      tongsArmGroup.visible = true;

      wetness = 0.78; // Pre-moistened damp blue litmus paper

      if (p < 0.34) {
        const moveIntoBurner = smoothstep(0.02, 0.14, p);
        burnerLit =
          p < 0.30 ? smoothstep(0.01, 0.07, p) : 1.0 - smoothstep(0.30, 0.35, p);

        tipX = THREE.MathUtils.lerp(DISH_POS.x, BURNER_POS.x, moveIntoBurner);
        tipY = DECK_Y + THREE.MathUtils.lerp(0.185, 0.205, moveIntoBurner);
        tipZ = THREE.MathUtils.lerp(DISH_POS.z, BURNER_POS.z, moveIntoBurner);
        tipTilt = THREE.MathUtils.lerp(-0.08, 0.04, moveIntoBurner);

        heatChar = smoothstep(0.10, 0.34, p) * 0.78;
        deformAmt = smoothstep(0.12, 0.34, p) * 0.72;
        pvcFlame =
          smoothstep(0.16, 0.24, p) * (1.0 - smoothstep(0.29, 0.34, p)) * 0.55;
        ember = smoothstep(0.18, 0.30, p) * 0.5;
        smoke = smoothstep(0.16, 0.26, p) * 0.35;
      } else {
        // Carry hot decomposing PVC cleanly under the damp blue litmus strip (zero flame near litmus!)
        const moveToLitmus = smoothstep(0.34, 0.48, p);
        burnerLit = 1.0 - smoothstep(0.30, 0.36, p);

        tipX = THREE.MathUtils.lerp(BURNER_POS.x, LITMUS_STRIP_POS.x, moveToLitmus);
        tipY = DECK_Y + THREE.MathUtils.lerp(0.205, 0.185, moveToLitmus);
        tipZ = THREE.MathUtils.lerp(BURNER_POS.z, LITMUS_STRIP_POS.z, moveToLitmus);
        tipTilt = THREE.MathUtils.lerp(0.04, -0.04, moveToLitmus);

        heatChar = 0.78 + 0.22 * smoothstep(0.34, 0.65, p);
        deformAmt = 0.72 + 0.28 * smoothstep(0.34, 0.65, p);
        pvcFlame = 0.0; // Strictly no flame near litmus paper
        ember = (1.0 - smoothstep(0.45, 0.75, p)) * 0.35;
        smoke = (1.0 - smoothstep(0.42, 0.62, p)) * 0.22;

        // Colorless HCl rising from decomposing PVC below turns damp blue litmus strip gradually red
        redShift = smoothstep(0.42, 0.92, p);
      }
    } else {
      // Scene 4: Side-by-side macro comparison of original white PVC vs matte charred residue
      dishGroup.visible = false;
      mainDishPlate.visible = false;
      compareGroup.visible = true;
      residueGroup.visible = true;
      litmusStripGroup.visible = false;
      litmusHolderGroup.visible = false;
      litmusPlate.visible = false;
      tongsArmGroup.visible = false;

      const rotOsc = Math.sin(p * Math.PI * 2) * 0.10;
      compareGroup.rotation.y = rotOsc;
      residueGroup.rotation.y = -rotOsc;
    }

    if (sceneId !== 'charred-residue') {
      compareGroup.rotation.y = 0;
      residueGroup.rotation.y = 0;
    }

    setTongsTipWorld(tipX, tipY, tipZ, tipTilt);
    applyPvcDeformation(deformAmt);

    // Apply Bunsen burner flame
    bunsenFlame.group.visible = burnerLit > 0.01;
    if (bunsenFlame.group.visible) {
      bunsenFlame.group.scale.set(
        0.76 * (0.45 + 0.55 * burnerLit),
        0.42 * burnerLit,
        0.76 * (0.45 + 0.55 * burnerLit)
      );
      bunsenFlame.update(elapsed, 0.0, 0.45);
    }

    // Apply active PVC strip thermal material state (metalness strictly 0 throughout)
    activePvcUniforms.uHeatChar.value = heatChar;
    activePvcUniforms.uEmber.value = ember;
    activePvcMat.bumpScale = heatChar * 0.0026;

    // Apply PVC sooty combustion flame
    sootyFlameMesh.visible = pvcFlame > 0.02;
    if (sootyFlameMesh.visible) {
      sootyFlameMat.uniforms.uTime.value = elapsed;
      sootyFlameMat.uniforms.uIntensity.value = pvcFlame;
    }

    updateSmoke(elapsed, smoke, tipX, tipY + 0.005, tipZ);

    // Apply litmus shader uniforms
    litmusUniforms.uWetness.value = wetness;
    litmusUniforms.uRedShift.value = redShift;
  };

  const dispose = () => {
    bunsenFlame.dispose();
    for (const d of disposables) {
      d.dispose();
    }
  };

  return { group, update, dispose };
}
