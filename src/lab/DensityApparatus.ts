import * as THREE from 'three';
import {
  createBeakerGraduationTexture,
  createChemicalLabelTexture,
  createContactShadowTexture,
  createSamplePlateLabelTexture,
  createWoodTexture,
  type BottleLabelConfig,
} from './textures';
import type { DensitySceneId } from '../types/lab';

export interface DensityApparatusHandle {
  group: THREE.Group;
  update: (
    elapsed: number,
    progress: number,
    sceneId: DensitySceneId,
    compareInitialFinal: boolean
  ) => void;
  dispose: () => void;
}

const DROPLET_COUNT = 84;

// Shared layout coordinates (also used by automatic camera tracking)
export const DENSITY_RACK_X = -0.05;
export const DENSITY_RACK_Z = 0.04;
export const DENSITY_SLOT_XS = [-0.085, 0.0, 0.085] as const;

const STAND_POS = new THREE.Vector3(-0.26, 0.0, 0.11);
const STAND_TIP_POS = new THREE.Vector3(-0.26, 0.095, 0.11);

const WATER_BOTTLE_POS = new THREE.Vector3(0.20, 0, -0.02);
const DCM_BOTTLE_POS = new THREE.Vector3(0.33, 0, 0.07);
const OIL_BOTTLE_POS = new THREE.Vector3(0.23, 0, 0.20);

const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();

const _colClearDroplet = new THREE.Color(0xf8fcff);
const _colOilDroplet = new THREE.Color(0xeab308);
const _colDcmClear = new THREE.Color(0xeaf4fb);
const _colDcmYellow = new THREE.Color(0xf4cf3e);
const _colWaterClear = new THREE.Color(0xf6fbff);
const _colEmulsionHaze = new THREE.Color(0xf1f5f9);
const _colOilHaze = new THREE.Color(0xfef08a);

const _colPipetteWater = new THREE.Color(0xbae6fd);
const _colPipetteDcm = new THREE.Color(0xcffafe);
const _colPipetteOil = new THREE.Color(0xeab308);

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function clamp01(x: number): number {
  return Math.max(0, Math.min(1, x));
}

export function computeDensityAutoCamera(
  progress: number,
  sceneId: DensitySceneId,
  compareInitialFinal: boolean,
  aspect: number,
  outTarget: THREE.Vector3,
  outCamPos: THREE.Vector3
) {
  const p = clamp01(progress);
  const aspectBoost = aspect < 1.15 ? 1.24 : 1.0;
  const shifted = compareInitialFinal && sceneId !== 'two-liquids';
  const mainWorldX = DENSITY_RACK_X + (shifted ? DENSITY_SLOT_XS[2] : DENSITY_SLOT_XS[1]);

  if (sceneId === 'two-liquids') {
    const leftTubeX = DENSITY_RACK_X + DENSITY_SLOT_XS[0];
    const rightTubeX = DENSITY_RACK_X + DENSITY_SLOT_XS[2];

    if (p < 0.24) {
      // Frame Desztillált víz bottle as it opens and pipette draws water
      const t = smoothstep(0.03, 0.14, p);
      outTarget.set(
        THREE.MathUtils.lerp(0.06, WATER_BOTTLE_POS.x - 0.02, t),
        THREE.MathUtils.lerp(0.11, 0.115, t),
        THREE.MathUtils.lerp(0.07, WATER_BOTTLE_POS.z + 0.01, t)
      );
      outCamPos.set(
        THREE.MathUtils.lerp(0.12, WATER_BOTTLE_POS.x + 0.01, t),
        THREE.MathUtils.lerp(0.36, 0.27, t),
        THREE.MathUtils.lerp(0.76, 0.44, t) * aspectBoost
      );
      return;
    }

    if (p < 0.48) {
      // Track filled pipette smoothly to Left tube (Desztillált víz)
      const t = smoothstep(0.24, 0.34, p);
      outTarget.set(
        THREE.MathUtils.lerp(WATER_BOTTLE_POS.x - 0.02, leftTubeX, t),
        THREE.MathUtils.lerp(0.115, 0.115, t),
        THREE.MathUtils.lerp(WATER_BOTTLE_POS.z + 0.01, DENSITY_RACK_Z, t)
      );
      outCamPos.set(
        THREE.MathUtils.lerp(WATER_BOTTLE_POS.x + 0.01, leftTubeX + 0.03, t),
        THREE.MathUtils.lerp(0.27, 0.22, t),
        THREE.MathUtils.lerp(0.44, 0.40, t) * aspectBoost
      );
      return;
    }

    if (p < 0.68) {
      // Pan over to Diklórmetán amber bottle as it opens and pipette draws CH2Cl2
      const t = smoothstep(0.48, 0.58, p);
      outTarget.set(
        THREE.MathUtils.lerp(leftTubeX, DCM_BOTTLE_POS.x - 0.02, t),
        0.115,
        THREE.MathUtils.lerp(DENSITY_RACK_Z, DCM_BOTTLE_POS.z + 0.01, t)
      );
      outCamPos.set(
        THREE.MathUtils.lerp(leftTubeX + 0.03, DCM_BOTTLE_POS.x + 0.01, t),
        THREE.MathUtils.lerp(0.22, 0.27, t),
        THREE.MathUtils.lerp(0.40, 0.45, t) * aspectBoost
      );
      return;
    }

    if (p < 0.90) {
      // Track filled pipette smoothly to Right tube (Diklórmetán)
      const t = smoothstep(0.68, 0.77, p);
      outTarget.set(
        THREE.MathUtils.lerp(DCM_BOTTLE_POS.x - 0.02, rightTubeX, t),
        0.115,
        THREE.MathUtils.lerp(DCM_BOTTLE_POS.z + 0.01, DENSITY_RACK_Z, t)
      );
      outCamPos.set(
        THREE.MathUtils.lerp(DCM_BOTTLE_POS.x + 0.01, rightTubeX + 0.03, t),
        THREE.MathUtils.lerp(0.27, 0.22, t),
        THREE.MathUtils.lerp(0.45, 0.40, t) * aspectBoost
      );
      return;
    }

    // Final calm comparison framing both filled tubes
    const t = smoothstep(0.90, 0.96, p);
    outTarget.set(
      THREE.MathUtils.lerp(rightTubeX, DENSITY_RACK_X, t),
      0.105,
      DENSITY_RACK_Z
    );
    outCamPos.set(
      THREE.MathUtils.lerp(rightTubeX + 0.03, DENSITY_RACK_X + 0.02, t),
      THREE.MathUtils.lerp(0.22, 0.19, t),
      THREE.MathUtils.lerp(0.40, 0.44, t) * aspectBoost
    );
    return;
  }

  if (sceneId === 'phase-separation') {
    if (p < 0.22) {
      // Frame Diklórmetán bottle during draw
      const t = smoothstep(0.02, 0.13, p);
      outTarget.set(
        THREE.MathUtils.lerp(0.06, DCM_BOTTLE_POS.x - 0.02, t),
        0.115,
        THREE.MathUtils.lerp(0.07, DCM_BOTTLE_POS.z + 0.01, t)
      );
      outCamPos.set(
        THREE.MathUtils.lerp(0.12, DCM_BOTTLE_POS.x + 0.01, t),
        THREE.MathUtils.lerp(0.35, 0.27, t),
        THREE.MathUtils.lerp(0.72, 0.45, t) * aspectBoost
      );
      return;
    }

    if (p < 0.45) {
      // Track pipette to main tube as CH2Cl2 fills lower layer
      const t = smoothstep(0.22, 0.31, p);
      outTarget.set(
        THREE.MathUtils.lerp(DCM_BOTTLE_POS.x - 0.02, mainWorldX, t),
        THREE.MathUtils.lerp(0.115, 0.10, t),
        THREE.MathUtils.lerp(DCM_BOTTLE_POS.z + 0.01, DENSITY_RACK_Z, t)
      );
      outCamPos.set(
        THREE.MathUtils.lerp(DCM_BOTTLE_POS.x + 0.01, mainWorldX + 0.03, t),
        THREE.MathUtils.lerp(0.27, 0.20, t),
        THREE.MathUtils.lerp(0.45, 0.38, t) * aspectBoost
      );
      return;
    }

    if (p < 0.65) {
      // Pan to Desztillált víz bottle during water draw
      const t = smoothstep(0.45, 0.55, p);
      outTarget.set(
        THREE.MathUtils.lerp(mainWorldX, WATER_BOTTLE_POS.x - 0.02, t),
        THREE.MathUtils.lerp(0.10, 0.115, t),
        THREE.MathUtils.lerp(DENSITY_RACK_Z, WATER_BOTTLE_POS.z + 0.01, t)
      );
      outCamPos.set(
        THREE.MathUtils.lerp(mainWorldX + 0.03, WATER_BOTTLE_POS.x + 0.01, t),
        THREE.MathUtils.lerp(0.20, 0.27, t),
        THREE.MathUtils.lerp(0.38, 0.44, t) * aspectBoost
      );
      return;
    }

    if (p < 0.87) {
      // Track water pipette to main tube and frame rising upper layer
      const t = smoothstep(0.65, 0.74, p);
      outTarget.set(
        THREE.MathUtils.lerp(WATER_BOTTLE_POS.x - 0.02, mainWorldX, t),
        THREE.MathUtils.lerp(0.115, 0.10, t),
        THREE.MathUtils.lerp(WATER_BOTTLE_POS.z + 0.01, DENSITY_RACK_Z, t)
      );
      outCamPos.set(
        THREE.MathUtils.lerp(WATER_BOTTLE_POS.x + 0.01, mainWorldX + 0.035, t),
        THREE.MathUtils.lerp(0.27, 0.18, t),
        THREE.MathUtils.lerp(0.44, 0.35, t) * aspectBoost
      );
      return;
    }

    // Macro zoom onto the formed phase interface
    const t = smoothstep(0.87, 0.94, p);
    outTarget.set(mainWorldX, THREE.MathUtils.lerp(0.10, 0.081, t), DENSITY_RACK_Z);
    outCamPos.set(
      THREE.MathUtils.lerp(mainWorldX + 0.035, mainWorldX + 0.04, t),
      THREE.MathUtils.lerp(0.18, 0.115, t),
      THREE.MathUtils.lerp(0.35, 0.26, t) * aspectBoost
    );
    return;
  }

  if (sceneId === 'mixing-dispersion') {
    if (p < 0.14) {
      // Briefly show source bottles + tube before stoppering and shaking
      const t = smoothstep(0.06, 0.14, p);
      outTarget.set(
        THREE.MathUtils.lerp(0.08, mainWorldX, t),
        0.105,
        THREE.MathUtils.lerp(0.06, DENSITY_RACK_Z, t)
      );
      outCamPos.set(
        THREE.MathUtils.lerp(0.15, mainWorldX + 0.03, t),
        THREE.MathUtils.lerp(0.32, 0.18, t),
        THREE.MathUtils.lerp(0.64, 0.37, t) * aspectBoost
      );
      return;
    }

    if (p < 0.42) {
      // Frame the entire stoppered tube during agitation & turbidity onset
      outTarget.set(mainWorldX, 0.105, DENSITY_RACK_Z);
      outCamPos.set(mainWorldX + 0.03, 0.18, 0.37 * aspectBoost);
      return;
    }

    // Gradually zoom in closer onto droplets & reforming phase interface
    const t = smoothstep(0.42, 0.65, p);
    outTarget.set(mainWorldX, THREE.MathUtils.lerp(0.105, 0.081, t), DENSITY_RACK_Z);
    outCamPos.set(
      THREE.MathUtils.lerp(mainWorldX + 0.03, mainWorldX + 0.04, t),
      THREE.MathUtils.lerp(0.18, 0.118, t),
      THREE.MathUtils.lerp(0.37, 0.27, t) * aspectBoost
    );
    return;
  }

  // Scene 4: cooking-oil
  if (p < 0.25) {
    // Frame Étolaj bottle as cap lifts and pipette fills with golden oil
    const t = smoothstep(0.02, 0.13, p);
    outTarget.set(
      THREE.MathUtils.lerp(0.06, OIL_BOTTLE_POS.x - 0.02, t),
      0.105,
      THREE.MathUtils.lerp(0.08, OIL_BOTTLE_POS.z - 0.01, t)
    );
    outCamPos.set(
      THREE.MathUtils.lerp(0.12, OIL_BOTTLE_POS.x + 0.01, t),
      THREE.MathUtils.lerp(0.34, 0.25, t),
      THREE.MathUtils.lerp(0.68, 0.47, t) * aspectBoost
    );
    return;
  }

  if (p < 0.46) {
    // Track golden-filled pipette to test tube as golden drops land on top of water
    const t = smoothstep(0.25, 0.34, p);
    outTarget.set(
      THREE.MathUtils.lerp(OIL_BOTTLE_POS.x - 0.02, mainWorldX, t),
      THREE.MathUtils.lerp(0.105, 0.12, t),
      THREE.MathUtils.lerp(OIL_BOTTLE_POS.z - 0.01, DENSITY_RACK_Z, t)
    );
    outCamPos.set(
      THREE.MathUtils.lerp(OIL_BOTTLE_POS.x + 0.01, mainWorldX + 0.03, t),
      THREE.MathUtils.lerp(0.25, 0.19, t),
      THREE.MathUtils.lerp(0.47, 0.35, t) * aspectBoost
    );
    return;
  }

  if (p < 0.65) {
    // Frame full tube during stoppering & gentle mixing
    const t = smoothstep(0.46, 0.54, p);
    outTarget.set(mainWorldX, THREE.MathUtils.lerp(0.12, 0.10, t), DENSITY_RACK_Z);
    outCamPos.set(
      mainWorldX + 0.03,
      THREE.MathUtils.lerp(0.19, 0.17, t),
      THREE.MathUtils.lerp(0.35, 0.36, t) * aspectBoost
    );
    return;
  }

  // Zoom closely onto the lower layer & phase interface as golden oil dissolves into CH2Cl2
  const t = smoothstep(0.65, 0.80, p);
  outTarget.set(mainWorldX, THREE.MathUtils.lerp(0.10, 0.076, t), DENSITY_RACK_Z);
  outCamPos.set(
    THREE.MathUtils.lerp(mainWorldX + 0.03, mainWorldX + 0.04, t),
    THREE.MathUtils.lerp(0.17, 0.115, t),
    THREE.MathUtils.lerp(0.36, 0.27, t) * aspectBoost
  );
}

interface DropletSeed {
  angle: number;
  radial: number;
  baseY: number;
  speed: number;
  phase: number;
  size: number;
  kind: 'dense' | 'light';
}

interface TubeState {
  lowerVisible: boolean;
  lowerHeightRatio: number;
  lowerOilTint: number;
  upperVisible: boolean;
  upperHeightRatio: number;
  interfaceVisible: number;
  turbidity: number;
  dropletIntensity: number;
  dropletMode: 'emulsion' | 'oil';
  dropletMixProgress: number;
  oilTopLens: number;
  stopperAmount: number;
  tiltAngle: number;
  elapsed: number;
}

interface LiquidTubeRig {
  root: THREE.Group;
  tubePivot: THREE.Group;
  applyState: (state: TubeState) => void;
}

interface BenchBottleRig {
  root: THREE.Group;
  neckTopY: number;
  liquidTipY: number;
  worldPos: THREE.Vector3;
  setState: (openAmount: number, highlightAmount: number, liquidFillRatio: number) => void;
}

function createFresnelGlassMaterial(
  tintHex: number,
  baseOpacity: number,
  edgeOpacity: number,
  roughness = 0.04
): THREE.MeshPhysicalMaterial {
  const mat = new THREE.MeshPhysicalMaterial({
    color: tintHex,
    metalness: 0.04,
    roughness,
    transparent: true,
    opacity: baseOpacity,
    ior: 1.47,
    reflectivity: 0.95,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.75,
    depthWrite: false,
    side: THREE.FrontSide,
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uEdgeOpacity = { value: edgeOpacity };
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uEdgeOpacity;`
      )
      .replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>
        float fresnelGlass = pow(1.0 - clamp(abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.0, 1.0), 2.3);
        gl_FragColor.a = clamp(gl_FragColor.a + fresnelGlass * uEdgeOpacity, 0.0, 0.94);`
      );
  };
  mat.customProgramCacheKey = () => `fresnel-glass-${baseOpacity}-${edgeOpacity}`;
  return mat;
}

export function createDensityApparatus(
  _isSoftwareGl: boolean,
  maxAnisotropy: number
): DensityApparatusHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Shared materials
  const birchTex = track(createWoodTexture(maxAnisotropy, '#c89e70'));
  const birchMat = track(
    new THREE.MeshStandardMaterial({
      map: birchTex,
      roughness: 0.62,
      metalness: 0.02,
    })
  );

  const brushedSteelMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.28,
      metalness: 0.85,
      envMapIntensity: 1.05,
    })
  );

  const darkTrimMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.55,
      metalness: 0.25,
    })
  );

  const stopperMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.35,
      metalness: 0.02,
    })
  );

  const ceramicMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.25,
      metalness: 0.02,
    })
  );

  // Clean transparent borosilicate glass (transmission=0 so nested transparent liquids remain 100% visible)
  const tubeGlassMat = track(createFresnelGlassMaterial(0xf0f9ff, 0.14, 0.52, 0.03));
  const bottleGlassMat = track(createFresnelGlassMaterial(0xf0f9ff, 0.18, 0.54, 0.04));
  // Translucent dark-amber glass so CH2Cl2 bottle looks authentic AND pipette dip remains visible inside
  const amberBottleMat = track(createFresnelGlassMaterial(0x92400e, 0.58, 0.36, 0.07));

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

  // Shared Test Tube Geometry (outer radius 0.0165, inner 0.0150, height 0.184)
  const tubePts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.010, 0.002),
    new THREE.Vector2(0.0155, 0.010),
    new THREE.Vector2(0.0165, 0.018),
    new THREE.Vector2(0.0165, 0.178),
    new THREE.Vector2(0.0195, 0.184),
    new THREE.Vector2(0.0176, 0.185),
    new THREE.Vector2(0.0148, 0.178),
    new THREE.Vector2(0.0148, 0.018),
    new THREE.Vector2(0.009, 0.005),
    new THREE.Vector2(0.0, 0.003),
  ];
  const glassTubeGeo = track(new THREE.LatheGeometry(tubePts, 32));

  // Shared Liquid Column Geometry (lower hemisphere + cylinder height = 0.064, radius = 0.0143)
  const lowerLiquidPts = [
    new THREE.Vector2(0.0, 0.0035),
    new THREE.Vector2(0.0085, 0.0055),
    new THREE.Vector2(0.0135, 0.012),
    new THREE.Vector2(0.0143, 0.018),
    new THREE.Vector2(0.0143, 0.064),
    new THREE.Vector2(0.0, 0.064),
  ];
  const lowerLiquidGeo = track(new THREE.LatheGeometry(lowerLiquidPts, 28));
  const upperLiquidGeo = track(new THREE.CylinderGeometry(0.0143, 0.0143, 0.056, 28));
  upperLiquidGeo.translate(0, 0.028, 0);

  // Curved refractive meniscus lens + edge highlight torus for phase interface
  const interfaceLensPts = [
    new THREE.Vector2(0.0, 0.0005),
    new THREE.Vector2(0.009, 0.0002),
    new THREE.Vector2(0.0142, -0.0012),
    new THREE.Vector2(0.0142, -0.0002),
    new THREE.Vector2(0.009, 0.0010),
    new THREE.Vector2(0.0, 0.0012),
  ];
  const interfaceLensGeo = track(new THREE.LatheGeometry(interfaceLensPts, 28));
  const meniscusRingGeo = track(new THREE.TorusGeometry(0.0141, 0.00085, 10, 32));
  meniscusRingGeo.rotateX(Math.PI / 2);

  // Concave upper air-liquid meniscus ring
  const topMeniscusGeo = track(new THREE.TorusGeometry(0.0140, 0.00075, 10, 32));
  topMeniscusGeo.rotateX(Math.PI / 2);

  // Oil lens floating on top of water in initial Stage of Scene 4
  const oilLensGeo = track(new THREE.CylinderGeometry(0.0140, 0.0135, 0.0055, 24));

  // Emulsion droplet sphere geometry
  const dropletSphereGeo = track(new THREE.SphereGeometry(0.0018, 10, 8));

  // Pre-generated deterministic droplet seeds
  const dropletSeeds: DropletSeed[] = [];
  for (let i = 0; i < DROPLET_COUNT; i++) {
    const s1 = Math.sin(i * 12.9898 + 1.2) * 43758.5453;
    const r1 = s1 - Math.floor(s1);
    const s2 = Math.sin(i * 78.233 + 3.4) * 24634.6345;
    const r2 = s2 - Math.floor(s2);
    const s3 = Math.sin(i * 39.425 + 7.1) * 19432.1234;
    const r3 = s3 - Math.floor(s3);
    dropletSeeds.push({
      angle: r1 * Math.PI * 2,
      radial: 0.15 + Math.sqrt(r2) * 0.72,
      baseY: 0.016 + r3 * 0.100,
      speed: 0.7 + (i % 5) * 0.25,
      phase: r1 * 6.28,
      size: 0.65 + r2 * 0.75,
      kind: i % 2 === 0 ? 'dense' : 'light',
    });
  }

  // Factory for an articulated liquid test tube rig
  const buildLiquidTubeRig = (): LiquidTubeRig => {
    const root = new THREE.Group();
    const tubePivot = new THREE.Group();
    tubePivot.position.set(0, 0.09, 0);
    root.add(tubePivot);

    const innerHolder = new THREE.Group();
    innerHolder.position.set(0, -0.09, 0);
    tubePivot.add(innerHolder);

    // Lower liquid material (CH2Cl2)
    const lowerMat = track(
      new THREE.MeshPhysicalMaterial({
        color: _colDcmClear.clone(),
        metalness: 0.0,
        roughness: 0.03,
        transparent: true,
        opacity: 0.34,
        ior: 1.424,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
        envMapIntensity: 1.65,
        depthWrite: false,
        side: THREE.FrontSide,
      })
    );
    const lowerMesh = new THREE.Mesh(lowerLiquidGeo, lowerMat);
    lowerMesh.renderOrder = 5;
    innerHolder.add(lowerMesh);

    // Upper liquid material (H2O)
    const upperMat = track(
      new THREE.MeshPhysicalMaterial({
        color: _colWaterClear.clone(),
        metalness: 0.0,
        roughness: 0.03,
        transparent: true,
        opacity: 0.22,
        ior: 1.333,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
        envMapIntensity: 1.35,
        depthWrite: false,
        side: THREE.FrontSide,
      })
    );
    const upperMesh = new THREE.Mesh(upperLiquidGeo, upperMat);
    upperMesh.position.y = 0.064;
    upperMesh.renderOrder = 6;
    innerHolder.add(upperMesh);

    // Temporary turbidity / cloudiness inner mist cylinder
    const hazeMat = track(
      new THREE.MeshStandardMaterial({
        color: _colEmulsionHaze.clone(),
        roughness: 0.85,
        metalness: 0.0,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
        side: THREE.FrontSide,
      })
    );
    const hazeGeo = track(new THREE.CylinderGeometry(0.0138, 0.0136, 0.104, 24));
    const hazeMesh = new THREE.Mesh(hazeGeo, hazeMat);
    hazeMesh.position.y = 0.066;
    hazeMesh.renderOrder = 6;
    innerHolder.add(hazeMesh);

    // Phase boundary refractive meniscus + specular Fresnel ring
    const interfaceMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        metalness: 0.15,
        roughness: 0.02,
        transparent: true,
        opacity: 0.75,
        clearcoat: 1.0,
        envMapIntensity: 2.4,
        depthWrite: false,
      })
    );
    const interfaceLens = new THREE.Mesh(interfaceLensGeo, interfaceMat);
    interfaceLens.position.y = 0.064;
    interfaceLens.renderOrder = 7;
    innerHolder.add(interfaceLens);

    const meniscusRingMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xf8fafc,
        metalness: 0.25,
        roughness: 0.04,
        transparent: true,
        opacity: 0.88,
        clearcoat: 1.0,
        envMapIntensity: 2.5,
        depthWrite: false,
      })
    );
    const meniscusRing = new THREE.Mesh(meniscusRingGeo, meniscusRingMat);
    meniscusRing.position.y = 0.0635;
    meniscusRing.renderOrder = 7;
    innerHolder.add(meniscusRing);

    // Upper air-liquid concave meniscus ring
    const topMeniscus = new THREE.Mesh(topMeniscusGeo, meniscusRingMat);
    topMeniscus.position.y = 0.120;
    topMeniscus.renderOrder = 8;
    innerHolder.add(topMeniscus);

    // Floating golden oil lens on top of water (Scene 4)
    const oilLensMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xeab308,
        roughness: 0.06,
        metalness: 0.0,
        transparent: true,
        opacity: 0.84,
        clearcoat: 1.0,
        depthWrite: false,
      })
    );
    const oilLensMesh = new THREE.Mesh(oilLensGeo, oilLensMat);
    oilLensMesh.position.y = 0.121;
    oilLensMesh.renderOrder = 7;
    oilLensMesh.visible = false;
    innerHolder.add(oilLensMesh);

    // InstancedMesh droplets inside the liquid column
    const dropletMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        roughness: 0.08,
        metalness: 0.05,
        transparent: true,
        opacity: 0.82,
        clearcoat: 1.0,
        depthWrite: false,
      })
    );
    const dropletInstanced = new THREE.InstancedMesh(dropletSphereGeo, dropletMat, DROPLET_COUNT);
    dropletInstanced.frustumCulled = false;
    dropletInstanced.renderOrder = 4;
    for (let i = 0; i < DROPLET_COUNT; i++) {
      dropletInstanced.setColorAt(i, _colClearDroplet);
    }
    if (dropletInstanced.instanceColor) {
      dropletInstanced.instanceColor.needsUpdate = true;
    }
    innerHolder.add(dropletInstanced);

    // Outer borosilicate glass shell (rendered last)
    const glassMesh = new THREE.Mesh(glassTubeGeo, tubeGlassMat);
    glassMesh.renderOrder = 10;
    innerHolder.add(glassMesh);

    // PTFE/ground-glass stopper (animates smoothly down into mouth)
    const stopperPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.0128, 0.0),
      new THREE.Vector2(0.0145, 0.016),
      new THREE.Vector2(0.019, 0.019),
      new THREE.Vector2(0.019, 0.028),
      new THREE.Vector2(0.0, 0.028),
    ];
    const stopperMesh = new THREE.Mesh(track(new THREE.LatheGeometry(stopperPts, 24)), stopperMat);
    stopperMesh.position.y = 0.168;
    stopperMesh.visible = false;
    innerHolder.add(stopperMesh);

    let lastDropletMode: 'emulsion' | 'oil' | null = null;

    const applyState = (s: TubeState) => {
      tubePivot.rotation.z = s.tiltAngle;

      if (s.stopperAmount > 0.01) {
        stopperMesh.visible = true;
        stopperMesh.position.y = THREE.MathUtils.lerp(0.215, 0.168, clamp01(s.stopperAmount));
      } else {
        stopperMesh.visible = false;
      }

      // Lower layer
      lowerMesh.visible = s.lowerVisible && s.lowerHeightRatio > 0.015;
      if (lowerMesh.visible) {
        lowerMesh.scale.set(1, s.lowerHeightRatio, 1);
        _color.copy(_colDcmClear).lerp(_colDcmYellow, s.lowerOilTint);
        lowerMat.color.copy(_color);
        lowerMat.opacity = 0.34 + s.lowerOilTint * 0.42;
      }

      // Upper layer
      upperMesh.visible = s.upperVisible && s.upperHeightRatio > 0.015;
      const lowerTopY = 0.064 * (s.lowerVisible ? s.lowerHeightRatio : 0);
      if (upperMesh.visible) {
        upperMesh.position.y = lowerTopY;
        upperMesh.scale.set(1, s.upperHeightRatio, 1);
      }

      // Phase interface
      const showInterface =
        s.lowerVisible &&
        s.upperVisible &&
        s.upperHeightRatio > 0.08 &&
        s.interfaceVisible > 0.02;
      interfaceLens.visible = showInterface;
      meniscusRing.visible = showInterface;
      if (showInterface) {
        interfaceLens.position.y = lowerTopY;
        meniscusRing.position.y = lowerTopY - 0.0005;
        interfaceMat.opacity = 0.72 * s.interfaceVisible;
        meniscusRingMat.opacity = 0.88 * s.interfaceVisible;
      }

      // Top air-liquid meniscus
      const topY = lowerTopY + (upperMesh.visible ? 0.056 * s.upperHeightRatio : 0);
      topMeniscus.visible = topY > 0.010;
      topMeniscus.position.y = topY - 0.0005;

      // Floating oil lens at top of water
      oilLensMesh.visible = s.oilTopLens > 0.015;
      if (oilLensMesh.visible) {
        oilLensMesh.position.y = topY + 0.002 * s.oilTopLens;
        oilLensMesh.scale.set(1, s.oilTopLens, 1);
        oilLensMat.opacity = 0.84 * Math.min(1, s.oilTopLens * 1.3);
      }

      // Temporary cloudiness / dispersion haze
      hazeMesh.visible = s.turbidity > 0.01;
      if (hazeMesh.visible) {
        _color.copy(_colEmulsionHaze).lerp(_colOilHaze, s.dropletMode === 'oil' ? 0.45 : 0.0);
        hazeMat.color.copy(_color);
        hazeMat.opacity = s.turbidity * 0.62;
      }

      // Emulsion / Oil droplets
      dropletInstanced.visible = s.dropletIntensity > 0.02;
      if (dropletInstanced.visible) {
        if (lastDropletMode !== s.dropletMode) {
          lastDropletMode = s.dropletMode;
          const tint = s.dropletMode === 'oil' ? _colOilDroplet : _colClearDroplet;
          for (let i = 0; i < DROPLET_COUNT; i++) {
            dropletInstanced.setColorAt(i, tint);
          }
          if (dropletInstanced.instanceColor) {
            dropletInstanced.instanceColor.needsUpdate = true;
          }
        }

        dropletMat.opacity = 0.86 * s.dropletIntensity;

        for (let i = 0; i < DROPLET_COUNT; i++) {
          const d = dropletSeeds[i];
          const swirl = s.elapsed * d.speed + d.phase;
          const r = d.radial * 0.0115;
          const x = Math.cos(d.angle + swirl * 0.6) * r;
          const z = Math.sin(d.angle + swirl * 0.6) * r;

          let y = d.baseY + Math.sin(swirl * 1.3) * 0.004;
          let size = d.size;

          if (s.dropletMode === 'emulsion') {
            if (d.kind === 'dense') {
              const targetY = 0.056 - (1 - d.baseY / 0.12) * 0.035;
              y = THREE.MathUtils.lerp(y, targetY, s.dropletMixProgress);
            } else {
              const targetY = 0.072 + (d.baseY / 0.12) * 0.040;
              y = THREE.MathUtils.lerp(y, targetY, s.dropletMixProgress);
            }
            size *= 1.0 - smoothstep(0.65, 1.0, s.dropletMixProgress) * 0.78;
          } else {
            const startY = 0.092 + (d.baseY - 0.016) * 0.25;
            const endY = 0.022 + (d.baseY - 0.016) * 0.36;
            y = THREE.MathUtils.lerp(startY, endY, s.dropletMixProgress);
            size *= 1.0 - smoothstep(0.58, 0.98, s.dropletMixProgress) * 0.85;
          }

          _pos.set(x, THREE.MathUtils.clamp(y, 0.014, 0.118), z);
          _quat.identity();
          const finalScale = Math.max(0.001, size * s.dropletIntensity);
          _scale.set(finalScale, finalScale, finalScale);
          _mat4.compose(_pos, _quat, _scale);
          dropletInstanced.setMatrixAt(i, _mat4);
        }
        dropletInstanced.instanceMatrix.needsUpdate = true;
      }
    };

    return { root, tubePivot, applyState };
  };

  // =========================================================================
  // 1. OPEN-VIEW KÉMCSŐÁLLVÁNY (Central Rack for Experiment 02)
  // =========================================================================
  const rackGroup = new THREE.Group();
  rackGroup.position.set(DENSITY_RACK_X, 0, DENSITY_RACK_Z);

  const rackBase = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.016, 0.088)), birchMat);
  rackBase.position.y = 0.008;
  rackBase.castShadow = true;
  rackBase.receiveShadow = true;
  rackGroup.add(rackBase);

  const rackTop = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.014, 0.078)), birchMat);
  rackTop.position.y = 0.118;
  rackTop.castShadow = true;
  rackGroup.add(rackTop);

  for (const px of [-0.146, 0.146]) {
    const post = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.007, 0.007, 0.112, 14)),
      brushedSteelMat
    );
    post.position.set(px, 0.063, 0);
    post.castShadow = true;
    rackGroup.add(post);
  }

  // 3 evenly spaced collar grommets + subtle active highlight rings
  const slotHighlightMats: THREE.MeshBasicMaterial[] = [];
  for (const sx of DENSITY_SLOT_XS) {
    const collar = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.0172, 0.0022, 8, 24)),
      darkTrimMat
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.set(sx, 0.125, 0);
    rackGroup.add(collar);

    const slotRingMat = track(
      new THREE.MeshBasicMaterial({
        color: 0x0284c7,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
      })
    );
    const slotRing = new THREE.Mesh(
      track(new THREE.RingGeometry(0.0185, 0.0235, 28)),
      slotRingMat
    );
    slotRing.rotation.x = -Math.PI / 2;
    slotRing.position.set(sx, 0.1256, 0);
    slotRing.renderOrder = 3;
    rackGroup.add(slotRing);
    slotHighlightMats.push(slotRingMat);
  }

  addContactShadow(rackGroup, 0, 0, 0.19, 0.08);
  group.add(rackGroup);

  const tubeLeft = buildLiquidTubeRig();
  tubeLeft.root.position.set(DENSITY_SLOT_XS[0], 0.017, 0);
  rackGroup.add(tubeLeft.root);

  const tubeCenter = buildLiquidTubeRig();
  tubeCenter.root.position.set(DENSITY_SLOT_XS[1], 0.017, 0);
  rackGroup.add(tubeCenter.root);

  const tubeRight = buildLiquidTubeRig();
  tubeRight.root.position.set(DENSITY_SLOT_XS[2], 0.017, 0);
  rackGroup.add(tubeRight.root);

  const makePlaque = (title: string, subtitle: string, x: number, z: number) => {
    const tex = track(createSamplePlateLabelTexture(title, subtitle, maxAnisotropy));
    const mesh = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.108, 0.004, 0.034)),
      track(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65 }))
    );
    mesh.position.set(x, 0.002, z);
    mesh.receiveShadow = true;
    rackGroup.add(mesh);
    return mesh;
  };

  const plaqueLeftWater = makePlaque('Desztillált víz', 'H₂O', DENSITY_SLOT_XS[0], 0.072);
  const plaqueRightDcm = makePlaque('Diklórmetán', 'CH₂Cl₂', DENSITY_SLOT_XS[2], 0.072);
  const plaqueCompareInitial = makePlaque('Kezdeti állapot', 'referencia', DENSITY_SLOT_XS[0], 0.072);
  const plaqueMainActive = makePlaque('Megfigyelt minta', 'kémcső', DENSITY_SLOT_XS[1], 0.072);

  // =========================================================================
  // 2. PIPETTA ÁLLVÁNY & ARTIKULÁLT VIRTUÁLIS PIPETTA (Visible Internal Liquid!)
  // =========================================================================
  const standGroup = new THREE.Group();
  standGroup.position.copy(STAND_POS);

  const standBase = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.028, 0.030, 0.008, 24)),
    brushedSteelMat
  );
  standBase.position.y = 0.004;
  standBase.castShadow = true;
  standBase.receiveShadow = true;
  standGroup.add(standBase);

  const standPost = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.0032, 0.0032, 0.165, 12)),
    brushedSteelMat
  );
  standPost.position.set(-0.016, 0.085, 0);
  standPost.castShadow = true;
  standGroup.add(standPost);

  const standArm = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.024, 0.005, 0.012)),
    darkTrimMat
  );
  standArm.position.set(-0.005, 0.168, 0);
  standGroup.add(standArm);

  const standCollar = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.0068, 0.0018, 8, 20)),
    darkTrimMat
  );
  standCollar.rotation.x = Math.PI / 2;
  standCollar.position.set(0.0, 0.168, 0);
  standGroup.add(standCollar);
  addContactShadow(standGroup, 0, 0, 0.042);
  group.add(standGroup);

  // Articulated Virtual Pipette in world `group` coordinates (pivot at glass tip!)
  const dropperGroup = new THREE.Group();
  dropperGroup.position.copy(STAND_TIP_POS);

  const pipetteGlassPts = [
    new THREE.Vector2(0.0012, 0.0),
    new THREE.Vector2(0.0022, 0.018),
    new THREE.Vector2(0.0043, 0.038),
    new THREE.Vector2(0.0043, 0.104),
    new THREE.Vector2(0.0054, 0.110),
    new THREE.Vector2(0.0054, 0.113),
    new THREE.Vector2(0.0040, 0.106),
  ];
  const pipetteStem = new THREE.Mesh(
    track(new THREE.LatheGeometry(pipetteGlassPts, 20)),
    bottleGlassMat
  );
  pipetteStem.renderOrder = 10;
  dropperGroup.add(pipetteStem);

  // Visible internal liquid inside the pipette barrel!
  const pipetteLiqGeo = track(new THREE.CylinderGeometry(0.0034, 0.0013, 0.072, 16));
  pipetteLiqGeo.translate(0, 0.036, 0);
  const pipetteLiqMat = track(
    new THREE.MeshPhysicalMaterial({
      color: _colPipetteWater.clone(),
      roughness: 0.04,
      metalness: 0.0,
      transparent: true,
      opacity: 0.72,
      clearcoat: 1.0,
      envMapIntensity: 1.5,
      depthWrite: false,
    })
  );
  const pipetteLiquidMesh = new THREE.Mesh(pipetteLiqGeo, pipetteLiqMat);
  pipetteLiquidMesh.position.y = 0.008;
  pipetteLiquidMesh.renderOrder = 7;
  pipetteLiquidMesh.visible = false;
  dropperGroup.add(pipetteLiquidMesh);

  // Sharp visible meniscus ring at the top of the pipette's liquid column
  const pipetteMeniscusMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    })
  );
  const pipetteMeniscusMesh = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.0033, 0.00045, 8, 20)),
    pipetteMeniscusMat
  );
  pipetteMeniscusMesh.rotation.x = Math.PI / 2;
  pipetteMeniscusMesh.position.y = 0.080;
  pipetteMeniscusMesh.renderOrder = 8;
  pipetteMeniscusMesh.visible = false;
  dropperGroup.add(pipetteMeniscusMesh);

  // Rubber squeeze bulb at top of pipette
  const pipetteBulb = new THREE.Mesh(
    track(new THREE.CapsuleGeometry(0.0076, 0.022, 8, 16)),
    track(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72 }))
  );
  pipetteBulb.position.y = 0.128;
  dropperGroup.add(pipetteBulb);

  group.add(dropperGroup);

  // Falling droplet in world `group` space (falls cleanly from pipette tip to rising liquid meniscus)
  const fallingDropMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xeab308,
      roughness: 0.04,
      transparent: true,
      opacity: 0.88,
      clearcoat: 1.0,
      depthWrite: false,
    })
  );
  const fallingDrop = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.0026, 12, 10)),
    fallingDropMat
  );
  fallingDrop.renderOrder = 8;
  fallingDrop.visible = false;
  group.add(fallingDrop);

  // =========================================================================
  // 3. VEGYSZERES ÜVEGEK A MUNKAPULTON (Articulated Caps + Active Base Rings)
  // =========================================================================
  const buildBenchBottle = (params: {
    pos: THREE.Vector3;
    rotY: number;
    amber: boolean;
    liquidColor: number;
    liquidOpacity: number;
    capColor: number;
    ringColor: number;
    capRestOffset: [number, number, number];
    labelCfg: BottleLabelConfig;
    scale?: number;
  }): BenchBottleRig => {
    const s = params.scale ?? 1.0;
    const bGroup = new THREE.Group();
    bGroup.position.copy(params.pos);
    bGroup.rotation.y = params.rotY;
    bGroup.scale.setScalar(s);

    const bodyPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.036, 0.0),
      new THREE.Vector2(0.038, 0.006),
      new THREE.Vector2(0.038, 0.105),
      new THREE.Vector2(0.020, 0.132),
      new THREE.Vector2(0.020, 0.150),
      new THREE.Vector2(0.0, 0.150),
    ];
    const bodyGeo = track(new THREE.LatheGeometry(bodyPts, 32));
    const bodyMesh = new THREE.Mesh(bodyGeo, params.amber ? amberBottleMat : bottleGlassMat);
    bodyMesh.renderOrder = 10;
    if (params.amber) {
      bodyMesh.castShadow = true;
    }
    bGroup.add(bodyMesh);

    // Internal liquid column (scales from bottom y=0.006 upward)
    const liqGeo = track(new THREE.CylinderGeometry(0.0345, 0.0345, 0.088, 24));
    liqGeo.translate(0, 0.044, 0);
    const liqMat = track(
      new THREE.MeshPhysicalMaterial({
        color: params.liquidColor,
        roughness: 0.05,
        metalness: 0.0,
        transparent: true,
        opacity: params.liquidOpacity,
        clearcoat: 1.0,
        depthWrite: false,
      })
    );
    const liqMesh = new THREE.Mesh(liqGeo, liqMat);
    liqMesh.position.y = 0.006;
    liqMesh.renderOrder = 6;
    bGroup.add(liqMesh);

    // Bottle liquid top meniscus ring
    const bottleMeniscus = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.0342, 0.001, 8, 28)),
      track(
        new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.45,
          depthWrite: false,
        })
      )
    );
    bottleMeniscus.rotation.x = Math.PI / 2;
    bottleMeniscus.position.y = 0.094;
    bottleMeniscus.renderOrder = 7;
    bGroup.add(bottleMeniscus);

    // Screw cap (articulates off onto bench when supplying liquid)
    const capMesh = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.023, 0.023, 0.024, 24)),
      track(new THREE.MeshStandardMaterial({ color: params.capColor, roughness: 0.42, metalness: 0.08 }))
    );
    capMesh.position.set(0, 0.153, 0);
    capMesh.castShadow = true;
    bGroup.add(capMesh);

    const labelTex = track(createChemicalLabelTexture(params.labelCfg, maxAnisotropy));
    const labelGeo = track(
      new THREE.CylinderGeometry(0.0388, 0.0388, 0.064, 28, 1, true, -Math.PI * 0.48, Math.PI * 0.96)
    );
    const labelMesh = new THREE.Mesh(
      labelGeo,
      track(new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.68 }))
    );
    labelMesh.position.y = 0.056;
    labelMesh.renderOrder = 11;
    bGroup.add(labelMesh);

    // Active indicator base ring on benchtop
    const ringMat = track(
      new THREE.MeshBasicMaterial({
        color: params.ringColor,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
      })
    );
    const activeRing = new THREE.Mesh(track(new THREE.RingGeometry(0.043, 0.053, 36)), ringMat);
    activeRing.rotation.x = -Math.PI / 2;
    activeRing.position.y = 0.0024;
    activeRing.renderOrder = 3;
    bGroup.add(activeRing);

    addContactShadow(bGroup, 0, 0, 0.06);
    group.add(bGroup);

    const [rx, ry, rz] = params.capRestOffset;
    const setState = (openAmount: number, highlightAmount: number, liquidFillRatio: number) => {
      const o = clamp01(openAmount);
      if (o <= 0.001) {
        capMesh.position.set(0, 0.153, 0);
      } else if (o < 0.45) {
        const t = smoothstep(0.0, 0.45, o);
        capMesh.position.set(0, THREE.MathUtils.lerp(0.153, 0.195, t), 0);
      } else {
        const t = smoothstep(0.45, 1.0, o);
        capMesh.position.set(
          THREE.MathUtils.lerp(0, rx, t),
          THREE.MathUtils.lerp(0.195, ry, t) + Math.sin(t * Math.PI) * 0.025,
          THREE.MathUtils.lerp(0, rz, t)
        );
      }

      ringMat.opacity = clamp01(highlightAmount) * 0.85;
      const fill = THREE.MathUtils.clamp(liquidFillRatio, 0.55, 1.0);
      liqMesh.scale.set(1, fill, 1);
      bottleMeniscus.position.y = 0.006 + 0.088 * fill;
    };

    return {
      root: bGroup,
      neckTopY: 0.152 * s,
      liquidTipY: 0.048 * s,
      worldPos: params.pos.clone(),
      setState,
    };
  };

  const waterBottle = buildBenchBottle({
    pos: WATER_BOTTLE_POS,
    rotY: -0.18,
    amber: false,
    liquidColor: 0xdbeafe,
    liquidOpacity: 0.36,
    capColor: 0x0284c7,
    ringColor: 0x0284c7,
    capRestOffset: [-0.048, 0.012, 0.036],
    labelCfg: {
      title: 'Desztillált víz',
      formula: 'H₂O',
      subtitle: 'Tiszta oldószer',
      accentColor: '#0284c7',
    },
    scale: 0.96,
  });

  const dcmBottle = buildBenchBottle({
    pos: DCM_BOTTLE_POS,
    rotY: -0.26,
    amber: true,
    liquidColor: 0xeaf4fb,
    liquidOpacity: 0.34,
    capColor: 0x0f766e,
    ringColor: 0x0f766e,
    capRestOffset: [0.056, 0.012, 0.024],
    labelCfg: {
      title: 'Diklórmetán',
      formula: 'CH₂Cl₂',
      subtitle: 'M = 84,93 g/mol',
      accentColor: '#0f766e',
      hazardHealth: true,
      hazardExclamation: true,
    },
    scale: 1.02,
  });

  const oilBottle = buildBenchBottle({
    pos: OIL_BOTTLE_POS,
    rotY: -0.15,
    amber: false,
    liquidColor: 0xeab308,
    liquidOpacity: 0.82,
    capColor: 0xd97706,
    ringColor: 0xeab308,
    capRestOffset: [0.055, 0.012, 0.022],
    labelCfg: {
      title: 'Étolaj',
      formula: 'Növényi olaj',
      subtitle: 'Sárgás színű folyadék',
      accentColor: '#ca8a04',
    },
    scale: 0.90,
  });

  // =========================================================================
  // 4. KIEGÉSZÍTŐ ÜVEGESZKÖZÖK (Beaker & Watch Dish on Left Bench)
  // =========================================================================
  const beakerGroup = new THREE.Group();
  beakerGroup.position.set(-0.36, 0, 0.18);

  const beakerPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.032, 0.0),
    new THREE.Vector2(0.036, 0.005),
    new THREE.Vector2(0.036, 0.095),
    new THREE.Vector2(0.040, 0.100),
    new THREE.Vector2(0.038, 0.101),
    new THREE.Vector2(0.034, 0.094),
    new THREE.Vector2(0.034, 0.005),
    new THREE.Vector2(0.0, 0.004),
  ];
  const beakerMesh = new THREE.Mesh(track(new THREE.LatheGeometry(beakerPts, 32)), bottleGlassMat);
  beakerMesh.renderOrder = 10;
  beakerGroup.add(beakerMesh);

  const gradTex = track(createBeakerGraduationTexture(maxAnisotropy));
  const gradMesh = new THREE.Mesh(
    track(
      new THREE.CylinderGeometry(0.0365, 0.0365, 0.074, 24, 1, true, -Math.PI * 0.45, Math.PI * 0.9)
    ),
    track(
      new THREE.MeshBasicMaterial({
        map: gradTex,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    )
  );
  gradMesh.position.y = 0.052;
  gradMesh.rotation.y = 0.35;
  gradMesh.renderOrder = 11;
  beakerGroup.add(gradMesh);

  const rodMesh = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.0024, 0.0024, 0.145, 12)),
    bottleGlassMat
  );
  rodMesh.position.set(0.006, 0.068, 0);
  rodMesh.rotation.z = -0.32;
  rodMesh.renderOrder = 9;
  beakerGroup.add(rodMesh);

  addContactShadow(beakerGroup, 0, 0, 0.055);
  group.add(beakerGroup);

  // Porcelain watch dish beside rack
  const dishGroup = new THREE.Group();
  dishGroup.position.set(-0.25, 0, 0.27);
  const dishPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.032, 0.0),
    new THREE.Vector2(0.042, 0.011),
    new THREE.Vector2(0.039, 0.013),
    new THREE.Vector2(0.028, 0.005),
    new THREE.Vector2(0.0, 0.004),
  ];
  const dishMesh = new THREE.Mesh(track(new THREE.LatheGeometry(dishPts, 28)), ceramicMat);
  dishMesh.castShadow = true;
  dishMesh.receiveShadow = true;
  dishGroup.add(dishMesh);
  addContactShadow(dishGroup, 0, 0, 0.05);
  group.add(dishGroup);

  // =========================================================================
  // 5. CONTINUOUS BOTTLE -> PIPETTE -> TEST TUBE TRANSFER EVALUATOR
  // =========================================================================
  interface TransferResult {
    addedFraction: number;
    bottleOpen: number;
    bottleHighlight: number;
    bottleLiquidDelta: number;
    pipettePos: THREE.Vector3;
    pipetteFill: number;
    bulbPinch: number;
    dropActive: boolean;
    dropProgress: number;
    slotHighlight: number;
  }

  const evaluateTransfer = (
    uRaw: number,
    startPos: THREE.Vector3,
    endPos: THREE.Vector3,
    bottle: BenchBottleRig,
    targetWorldX: number
  ): TransferResult => {
    const u = clamp01(uRaw);
    const bottleHoverY = bottle.neckTopY + 0.058;
    const bottleDipY = bottle.liquidTipY;
    const tubeMouthY = 0.206;
    const clearTravelY = 0.238;

    const bottleOpen =
      u < 0.45 ? smoothstep(0.0, 0.12, u) : 1.0 - smoothstep(0.46, 0.58, u);
    const bottleHighlight =
      u < 0.72 ? smoothstep(0.0, 0.08, u) : 1.0 - smoothstep(0.76, 0.94, u);
    const slotHighlight =
      smoothstep(0.52, 0.60, u) * (1.0 - smoothstep(0.88, 0.96, u));

    const pipettePos = new THREE.Vector3();
    let pipetteFill = 0;
    let bulbPinch = 0;
    let addedFraction = 0;
    let dropActive = false;
    let dropProgress = 0;
    let bottleLiquidDelta = 0;

    if (u < 0.14) {
      // Move smoothly from startPos to hovering above the open bottle neck
      const t = smoothstep(0.0, 0.14, u);
      _vecA.set(bottle.worldPos.x, bottleHoverY, bottle.worldPos.z);
      pipettePos.lerpVectors(startPos, _vecA, t);
      pipettePos.y += Math.sin(t * Math.PI) * 0.055;
    } else if (u < 0.24) {
      // Lower smoothly into the bottle's liquid
      const t = smoothstep(0.14, 0.24, u);
      pipettePos.set(
        bottle.worldPos.x,
        THREE.MathUtils.lerp(bottleHoverY, bottleDipY, t),
        bottle.worldPos.z
      );
    } else if (u < 0.40) {
      // Draw liquid visibly up into the pipette barrel
      const t = smoothstep(0.24, 0.40, u);
      pipettePos.set(bottle.worldPos.x, bottleDipY, bottle.worldPos.z);
      pipetteFill = t;
      bulbPinch = Math.sin(t * Math.PI) * 0.22;
      bottleLiquidDelta = t * 0.09;
    } else if (u < 0.58) {
      // Lift out of bottle and carry filled pipette smoothly over to target test tube
      pipetteFill = 1.0;
      bottleLiquidDelta = 0.09;
      if (u < 0.47) {
        const t = smoothstep(0.40, 0.47, u);
        pipettePos.set(
          bottle.worldPos.x,
          THREE.MathUtils.lerp(bottleDipY, clearTravelY, t),
          bottle.worldPos.z
        );
      } else {
        const t = smoothstep(0.47, 0.58, u);
        _vecA.set(bottle.worldPos.x, clearTravelY, bottle.worldPos.z);
        _vecB.set(targetWorldX, tubeMouthY, DENSITY_RACK_Z);
        pipettePos.lerpVectors(_vecA, _vecB, t);
        pipettePos.y += Math.sin(t * Math.PI) * 0.025;
      }
    } else if (u < 0.92) {
      // Dispense 6 synchronized drops from pipette tip into test tube while tube liquid rises 0 -> 1
      pipettePos.set(targetWorldX, tubeMouthY, DENSITY_RACK_Z);
      bottleLiquidDelta = 0.09;
      const dispenseU = (u - 0.58) / (0.92 - 0.58);
      pipetteFill = 1.0 - smoothstep(0.02, 0.96, dispenseU);
      addedFraction = smoothstep(0.10, 0.98, dispenseU);

      if (dispenseU >= 0.02 && dispenseU <= 0.94 && pipetteFill > 0.02) {
        const slot = ((dispenseU - 0.02) / 0.92) * 6.0;
        const dropPhase = slot - Math.floor(slot);
        if (dropPhase >= 0.05 && dropPhase <= 0.88) {
          dropActive = true;
          const fallT = (dropPhase - 0.05) / 0.83;
          dropProgress = fallT * fallT;
        }
        bulbPinch = Math.sin(dropPhase * Math.PI) * 0.14;
      }
    } else {
      // Lift and glide smoothly to endPos
      addedFraction = 1.0;
      bottleLiquidDelta = 0.09;
      const t = smoothstep(0.92, 1.0, u);
      _vecA.set(targetWorldX, tubeMouthY, DENSITY_RACK_Z);
      pipettePos.lerpVectors(_vecA, endPos, t);
      pipettePos.y += Math.sin(t * Math.PI) * 0.055;
    }

    return {
      addedFraction,
      bottleOpen,
      bottleHighlight,
      bottleLiquidDelta,
      pipettePos,
      pipetteFill,
      bulbPinch,
      dropActive,
      dropProgress,
      slotHighlight,
    };
  };

  const applyPipetteVisuals = (
    pos: THREE.Vector3,
    fill: number,
    reagent: 'water' | 'dcm' | 'oil',
    bulbPinch: number,
    dropActive: boolean,
    dropProgress: number,
    targetSurfaceWorldY: number
  ) => {
    dropperGroup.position.copy(pos);
    const squeeze = 1.0 - bulbPinch;
    pipetteBulb.scale.set(squeeze, 1.0 + bulbPinch * 0.35, squeeze);

    const col =
      reagent === 'oil'
        ? _colPipetteOil
        : reagent === 'dcm'
          ? _colPipetteDcm
          : _colPipetteWater;

    pipetteLiquidMesh.visible = fill > 0.015;
    pipetteMeniscusMesh.visible = fill > 0.015;
    if (pipetteLiquidMesh.visible) {
      pipetteLiqMat.color.copy(col);
      pipetteLiqMat.opacity = reagent === 'oil' ? 0.90 : 0.70;
      pipetteLiquidMesh.scale.set(1, fill, 1);
      pipetteMeniscusMesh.position.y = 0.008 + 0.072 * fill;
      const rScale = THREE.MathUtils.lerp(0.45, 1.0, fill);
      pipetteMeniscusMesh.scale.set(rScale, rScale, 1);
    }

    fallingDrop.visible = dropActive;
    if (dropActive) {
      fallingDropMat.color.copy(reagent === 'oil' ? _colOilDroplet : _colClearDroplet);
      fallingDropMat.opacity = reagent === 'oil' ? 0.92 : 0.80;
      const dropY = THREE.MathUtils.lerp(pos.y - 0.002, targetSurfaceWorldY, dropProgress);
      fallingDrop.position.set(pos.x, dropY, pos.z);
      fallingDrop.scale.set(0.92, 1.0 + dropProgress * 0.35, 0.92);
    }
  };

  // =========================================================================
  // 6. ANIMATION STATE MACHINE FOR THE 4 SCENES
  // =========================================================================
  const update = (
    elapsed: number,
    progress: number,
    sceneId: DensitySceneId,
    compareInitialFinal: boolean
  ) => {
    const p = clamp01(progress);

    // Reset dynamic bottle/slot highlights each frame before applying active scene
    let waterOpen = 0;
    let waterHi = 0;
    let waterFill = 1.0;

    let dcmOpen = 0;
    let dcmHi = 0;
    let dcmFill = 1.0;

    let oilOpen = 0;
    let oilHi = 0;
    let oilFill = 1.0;

    slotHighlightMats[0].opacity = 0;
    slotHighlightMats[1].opacity = 0;
    slotHighlightMats[2].opacity = 0;

    if (sceneId === 'two-liquids') {
      // Scene 1: Two separate colorless transparent tubes filled directly from their bottles
      tubeLeft.root.visible = true;
      tubeRight.root.visible = true;
      tubeCenter.root.visible = false;

      plaqueLeftWater.visible = true;
      plaqueRightDcm.visible = true;
      plaqueCompareInitial.visible = false;
      plaqueMainActive.visible = false;

      const leftWorldX = DENSITY_RACK_X + DENSITY_SLOT_XS[0];
      const rightWorldX = DENSITY_RACK_X + DENSITY_SLOT_XS[2];
      const handoffPos = new THREE.Vector3(leftWorldX, 0.235, DENSITY_RACK_Z);

      let waterLevel = 0;
      let dcmLevel = 0;

      if (p < 0.48) {
        // Transfer 1: Desztillált víz -> Left tube
        const u = (p - 0.04) / (0.48 - 0.04);
        if (p >= 0.04) {
          const res = evaluateTransfer(u, STAND_TIP_POS, handoffPos, waterBottle, leftWorldX);
          waterLevel = res.addedFraction;
          waterOpen = res.bottleOpen;
          waterHi = res.bottleHighlight;
          waterFill = 1.0 - res.bottleLiquidDelta;
          slotHighlightMats[0].color.setHex(0x0284c7);
          slotHighlightMats[0].opacity = res.slotHighlight * 0.78;
          const surfaceY = 0.017 + 0.056 * (waterLevel * 1.43);
          applyPipetteVisuals(
            res.pipettePos,
            res.pipetteFill,
            'water',
            res.bulbPinch,
            res.dropActive,
            res.dropProgress,
            surfaceY
          );
        } else {
          applyPipetteVisuals(STAND_TIP_POS, 0, 'water', 0, false, 0, 0.02);
        }
      } else {
        waterLevel = 1.0;
        waterFill = 0.91;
        // Transfer 2: Diklórmetán -> Right tube
        const u = (p - 0.48) / (0.94 - 0.48);
        if (p <= 0.94) {
          const res = evaluateTransfer(u, handoffPos, STAND_TIP_POS, dcmBottle, rightWorldX);
          dcmLevel = res.addedFraction;
          dcmOpen = res.bottleOpen;
          dcmHi = res.bottleHighlight;
          dcmFill = 1.0 - res.bottleLiquidDelta;
          slotHighlightMats[2].color.setHex(0x0f766e);
          slotHighlightMats[2].opacity = res.slotHighlight * 0.78;
          const surfaceY = 0.017 + 0.064 * (dcmLevel * 1.25);
          applyPipetteVisuals(
            res.pipettePos,
            res.pipetteFill,
            'dcm',
            res.bulbPinch,
            res.dropActive,
            res.dropProgress,
            surfaceY
          );
        } else {
          dcmLevel = 1.0;
          dcmFill = 0.91;
          applyPipetteVisuals(STAND_TIP_POS, 0, 'dcm', 0, false, 0, 0.02);
        }
      }

      waterBottle.setState(waterOpen, waterHi, waterFill);
      dcmBottle.setState(dcmOpen, dcmHi, dcmFill);
      oilBottle.setState(0, 0, 1.0);

      const shimmerTilt = Math.sin(smoothstep(0.94, 1.0, p) * Math.PI * 2) * 0.04;

      tubeLeft.applyState({
        lowerVisible: false,
        lowerHeightRatio: 0,
        lowerOilTint: 0,
        upperVisible: waterLevel > 0.01,
        upperHeightRatio: waterLevel * 1.43,
        interfaceVisible: 0,
        turbidity: 0,
        dropletIntensity: 0,
        dropletMode: 'emulsion',
        dropletMixProgress: 0,
        oilTopLens: 0,
        stopperAmount: 0,
        tiltAngle: shimmerTilt,
        elapsed,
      });

      tubeRight.applyState({
        lowerVisible: dcmLevel > 0.01,
        lowerHeightRatio: dcmLevel * 1.25,
        lowerOilTint: 0,
        upperVisible: false,
        upperHeightRatio: 0,
        interfaceVisible: 0,
        turbidity: 0,
        dropletIntensity: 0,
        dropletMode: 'emulsion',
        dropletMixProgress: 0,
        oilTopLens: 0,
        stopperAmount: 0,
        tiltAngle: -shimmerTilt,
        elapsed,
      });
      return;
    }

    // Scenes 2, 3, 4 use central main tube (+ optional left comparison initial-state tube)
    tubeRight.root.visible = false;
    tubeCenter.root.visible = true;
    tubeLeft.root.visible = compareInitialFinal;

    plaqueLeftWater.visible = false;
    plaqueRightDcm.visible = false;
    plaqueCompareInitial.visible = compareInitialFinal;
    plaqueMainActive.visible = true;

    const mainSlotIdx = compareInitialFinal ? 2 : 1;
    const mainLocalX = DENSITY_SLOT_XS[mainSlotIdx];
    const mainWorldX = DENSITY_RACK_X + mainLocalX;
    tubeCenter.root.position.x = mainLocalX;
    plaqueMainActive.position.x = mainLocalX;

    if (sceneId === 'phase-separation') {
      // Scene 2: Empty tube -> CH2Cl2 drawn from Diklórmetán bottle -> H2O drawn from Desztillált víz bottle
      const handoffPos = new THREE.Vector3(mainWorldX, 0.235, DENSITY_RACK_Z);
      let dcmLevel = 0;
      let waterLevel = 0;

      if (p < 0.45) {
        const u = (p - 0.03) / (0.45 - 0.03);
        if (p >= 0.03) {
          const res = evaluateTransfer(u, STAND_TIP_POS, handoffPos, dcmBottle, mainWorldX);
          dcmLevel = res.addedFraction;
          dcmOpen = res.bottleOpen;
          dcmHi = res.bottleHighlight;
          dcmFill = 1.0 - res.bottleLiquidDelta;
          slotHighlightMats[mainSlotIdx].color.setHex(0x0f766e);
          slotHighlightMats[mainSlotIdx].opacity = res.slotHighlight * 0.78;
          const surfaceY = 0.017 + 0.064 * dcmLevel;
          applyPipetteVisuals(
            res.pipettePos,
            res.pipetteFill,
            'dcm',
            res.bulbPinch,
            res.dropActive,
            res.dropProgress,
            surfaceY
          );
        } else {
          applyPipetteVisuals(STAND_TIP_POS, 0, 'dcm', 0, false, 0, 0.02);
        }
      } else {
        dcmLevel = 1.0;
        dcmFill = 0.91;
        const u = (p - 0.45) / (0.90 - 0.45);
        if (p <= 0.90) {
          const res = evaluateTransfer(u, handoffPos, STAND_TIP_POS, waterBottle, mainWorldX);
          waterLevel = res.addedFraction;
          waterOpen = res.bottleOpen;
          waterHi = res.bottleHighlight;
          waterFill = 1.0 - res.bottleLiquidDelta;
          slotHighlightMats[mainSlotIdx].color.setHex(0x0284c7);
          slotHighlightMats[mainSlotIdx].opacity = res.slotHighlight * 0.78;
          const surfaceY = 0.017 + 0.064 + 0.056 * waterLevel;
          applyPipetteVisuals(
            res.pipettePos,
            res.pipetteFill,
            'water',
            res.bulbPinch,
            res.dropActive,
            res.dropProgress,
            surfaceY
          );
        } else {
          waterLevel = 1.0;
          waterFill = 0.91;
          applyPipetteVisuals(STAND_TIP_POS, 0, 'water', 0, false, 0, 0.02);
        }
      }

      waterBottle.setState(waterOpen, waterHi, waterFill);
      dcmBottle.setState(dcmOpen, dcmHi, dcmFill);
      oilBottle.setState(0, 0, 1.0);

      const interfaceVis = smoothstep(0.70, 0.88, p);

      tubeCenter.applyState({
        lowerVisible: dcmLevel > 0.01,
        lowerHeightRatio: dcmLevel,
        lowerOilTint: 0,
        upperVisible: waterLevel > 0.01,
        upperHeightRatio: waterLevel,
        interfaceVisible: interfaceVis,
        turbidity: 0,
        dropletIntensity: 0,
        dropletMode: 'emulsion',
        dropletMixProgress: 0,
        oilTopLens: 0,
        stopperAmount: 0,
        tiltAngle: 0,
        elapsed,
      });

      if (compareInitialFinal) {
        // Initial single-liquid reference (CH2Cl2 prior to adding water)
        tubeLeft.applyState({
          lowerVisible: true,
          lowerHeightRatio: 1.0,
          lowerOilTint: 0,
          upperVisible: false,
          upperHeightRatio: 0,
          interfaceVisible: 0,
          turbidity: 0,
          dropletIntensity: 0,
          dropletMode: 'emulsion',
          dropletMixProgress: 0,
          oilTopLens: 0,
          stopperAmount: 0,
          tiltAngle: 0,
          elapsed,
        });
      }
      return;
    }

    if (sceneId === 'mixing-dispersion') {
      // Scene 3: Two established layers (soft source cue on H2O & CH2Cl2 bottles) -> stopper -> dispersion -> slow coalescence
      applyPipetteVisuals(STAND_TIP_POS, 0, 'water', 0, false, 0, 0.02);

      const initialSourceCue = 1.0 - smoothstep(0.06, 0.16, p);
      waterBottle.setState(0, initialSourceCue * 0.7, 0.91);
      dcmBottle.setState(0, initialSourceCue * 0.7, 0.91);
      oilBottle.setState(0, 0, 1.0);

      const stopperAmount = smoothstep(0.04, 0.13, p);
      const shakeEnv = smoothstep(0.14, 0.19, p) * (1.0 - smoothstep(0.32, 0.37, p));
      const tilt = Math.sin((p - 0.14) * Math.PI * 16) * 0.28 * shakeEnv;

      const turbidityBuild = smoothstep(0.18, 0.30, p);
      const turbidityClear = 1.0 - smoothstep(0.42, 0.86, p);
      const turbidity = turbidityBuild * turbidityClear;

      const dropletAppear = smoothstep(0.18, 0.28, p);
      const dropletFade = 1.0 - smoothstep(0.78, 0.92, p);
      const dropletIntensity = dropletAppear * dropletFade;
      const mixProgress = smoothstep(0.38, 0.90, p);

      const interfaceBreak = 1.0 - smoothstep(0.17, 0.26, p);
      const interfaceReform = smoothstep(0.58, 0.88, p);
      const interfaceVisible = Math.max(interfaceBreak, interfaceReform);

      tubeCenter.applyState({
        lowerVisible: true,
        lowerHeightRatio: 1.0,
        lowerOilTint: 0,
        upperVisible: true,
        upperHeightRatio: 1.0,
        interfaceVisible,
        turbidity,
        dropletIntensity,
        dropletMode: 'emulsion',
        dropletMixProgress: mixProgress,
        oilTopLens: 0,
        stopperAmount,
        tiltAngle: tilt,
        elapsed,
      });

      if (compareInitialFinal) {
        tubeLeft.applyState({
          lowerVisible: true,
          lowerHeightRatio: 1.0,
          lowerOilTint: 0,
          upperVisible: true,
          upperHeightRatio: 1.0,
          interfaceVisible: 1.0,
          turbidity: 0,
          dropletIntensity: 0,
          dropletMode: 'emulsion',
          dropletMixProgress: 0,
          oilTopLens: 0,
          stopperAmount: 1.0,
          tiltAngle: 0,
          elapsed,
        });
      }
      return;
    }

    // Scene 4: Cooking oil partitioning (Étolaj drawn directly from Étolaj bottle -> water/CH2Cl2 -> dissolves into lower CH2Cl2)
    let oilTopGrow = 0;
    if (p < 0.04) {
      applyPipetteVisuals(STAND_TIP_POS, 0, 'oil', 0, false, 0, 0.02);
      const cue = 1.0 - smoothstep(0.01, 0.05, p);
      waterBottle.setState(0, cue * 0.55, 0.91);
      dcmBottle.setState(0, cue * 0.55, 0.91);
      oilBottle.setState(0, 0, 1.0);
    } else if (p <= 0.47) {
      const u = (p - 0.04) / (0.47 - 0.04);
      const res = evaluateTransfer(u, STAND_TIP_POS, STAND_TIP_POS, oilBottle, mainWorldX);
      oilTopGrow = res.addedFraction;
      oilOpen = res.bottleOpen;
      oilHi = res.bottleHighlight;
      oilFill = 1.0 - res.bottleLiquidDelta;
      slotHighlightMats[mainSlotIdx].color.setHex(0xeab308);
      slotHighlightMats[mainSlotIdx].opacity = res.slotHighlight * 0.82;

      const surfaceY = 0.017 + 0.064 + 0.056 + 0.004 * oilTopGrow;
      applyPipetteVisuals(
        res.pipettePos,
        res.pipetteFill,
        'oil',
        res.bulbPinch,
        res.dropActive,
        res.dropProgress,
        surfaceY
      );
      waterBottle.setState(0, 0, 0.91);
      dcmBottle.setState(0, 0, 0.91);
      oilBottle.setState(oilOpen, oilHi, oilFill);
    } else {
      oilTopGrow = 1.0;
      applyPipetteVisuals(STAND_TIP_POS, 0, 'oil', 0, false, 0, 0.02);
      waterBottle.setState(0, 0, 0.91);
      dcmBottle.setState(0, 0, 0.91);
      oilBottle.setState(0, 0, 0.91);
    }

    const oilLensDisperse = 1.0 - smoothstep(0.50, 0.59, p);
    const oilTopLens = oilTopGrow * oilLensDisperse;

    const stopperAmount = smoothstep(0.45, 0.50, p);
    const oilShakeEnv = smoothstep(0.50, 0.54, p) * (1.0 - smoothstep(0.61, 0.65, p));
    const oilTilt = Math.sin((p - 0.50) * Math.PI * 14) * 0.24 * oilShakeEnv;

    const oilDropIn = smoothstep(0.50, 0.56, p);
    const oilDropOut = 1.0 - smoothstep(0.84, 0.94, p);
    const oilDropIntensity = oilDropIn * oilDropOut;
    const oilMigrate = smoothstep(0.63, 0.92, p);

    const oilTurbidity =
      smoothstep(0.51, 0.58, p) * (1.0 - smoothstep(0.68, 0.88, p)) * 0.55;

    // Lower CH2Cl2 phase smoothly dissolves the golden oil while upper H2O stays colorless!
    const lowerOilTint = smoothstep(0.66, 0.92, p);

    const oilInterfaceBreak = 1.0 - smoothstep(0.50, 0.57, p);
    const oilInterfaceReform = smoothstep(0.68, 0.88, p);
    const oilInterfaceVisible = Math.max(oilInterfaceBreak, oilInterfaceReform);

    tubeCenter.applyState({
      lowerVisible: true,
      lowerHeightRatio: 1.0,
      lowerOilTint,
      upperVisible: true,
      upperHeightRatio: 1.0,
      interfaceVisible: oilInterfaceVisible,
      turbidity: oilTurbidity,
      dropletIntensity: oilDropIntensity,
      dropletMode: 'oil',
      dropletMixProgress: oilMigrate,
      oilTopLens,
      stopperAmount,
      tiltAngle: oilTilt,
      elapsed,
    });

    if (compareInitialFinal) {
      tubeLeft.applyState({
        lowerVisible: true,
        lowerHeightRatio: 1.0,
        lowerOilTint: 0,
        upperVisible: true,
        upperHeightRatio: 1.0,
        interfaceVisible: 1.0,
        turbidity: 0,
        dropletIntensity: 0,
        dropletMode: 'oil',
        dropletMixProgress: 0,
        oilTopLens: 1.0,
        stopperAmount: 0,
        tiltAngle: 0,
        elapsed,
      });
    }
  };

  const dispose = () => {
    for (const d of disposables) {
      d.dispose();
    }
  };

  return { group, update, dispose };
}
