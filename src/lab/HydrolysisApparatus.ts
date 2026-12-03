import * as THREE from 'three';
import {
  createBeakerGraduationTexture,
  createContactShadowTexture,
  createWoodTexture,
} from './textures';
import type { HydrolysisSceneId } from '../types/lab';

export interface HydrolysisApparatusHandle {
  group: THREE.Group;
  update: (
    elapsed: number,
    progress: number,
    sceneId: HydrolysisSceneId,
    compareInitialFinal: boolean
  ) => void;
  dispose: () => void;
}

export const HYDRO_RACK_X = -0.10;
export const HYDRO_RACK_Z = 0.04;
export const HYDRO_TWO_SLOT_XS = [-0.06, 0.06] as const;

export function isHydrolysisTwoTubeMode(
  sceneId: HydrolysisSceneId,
  compareInitialFinal: boolean
): boolean {
  return compareInitialFinal && sceneId !== 'reagents';
}

export function getHydrolysisActiveTubeX(
  sceneId: HydrolysisSceneId,
  compareInitialFinal: boolean
): number {
  return isHydrolysisTwoTubeMode(sceneId, compareInitialFinal)
    ? HYDRO_RACK_X + HYDRO_TWO_SLOT_XS[1]
    : HYDRO_RACK_X;
}

const STAND_POS = new THREE.Vector3(-0.28, 0.0, 0.11);
const STAND_TIP_POS = new THREE.Vector3(-0.28, 0.095, 0.11);

const ALKYL_BOTTLE_POS = new THREE.Vector3(0.16, 0, -0.06);
const NAOH_BOTTLE_POS = new THREE.Vector3(0.33, 0, -0.03);
const HNO3_BOTTLE_POS = new THREE.Vector3(0.19, 0, 0.16);
const AGNO3_BOTTLE_POS = new THREE.Vector3(0.36, 0, 0.19);

// Consistent physical liquid heights (m) shared across all scenes
const H_NAOH = 0.034;
const H_ALKYL = 0.020;
const H_HYDROLYZED = H_NAOH + H_ALKYL; // 0.054
const H_HNO3 = 0.018;
const H_NEUTRALIZED = H_HYDROLYZED + H_HNO3; // 0.072
const H_AGNO3 = 0.016;
const H_FINAL = H_NEUTRALIZED + H_AGNO3; // 0.088

const TUBE_BASE_Y = 0.012;
const TUBE_INNER_RADIUS = 0.0138;
const TUBE_OUTER_RADIUS = 0.0155;
const TUBE_HEIGHT = 0.155;
const TUBE_LIP_WORLD_Y = TUBE_BASE_Y + TUBE_HEIGHT + 0.004; // 0.171
const DROPPER_DISPENSE_Y = TUBE_LIP_WORLD_Y + 0.011; // 0.182

const FLOC_COUNT = 220;
const MICRO_FLOC_COUNT = 160;
const FALL_DROP_COUNT = 5;

const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();

const _colClear = new THREE.Color(0xf6fbff);
const _colOrg = new THREE.Color(0xeaf5fc);
const _colTurbidWhite = new THREE.Color(0xf5f8fc);

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function clamp01(x: number): number {
  return Math.max(0, Math.min(1, x));
}

function getMeniscusWorldY(totalFillHeight: number): number {
  if (totalFillHeight <= 0.0005) {
    return TUBE_BASE_Y + 0.0018; // inner rounded glass bottom
  }
  if (totalFillHeight <= 0.012) {
    return TUBE_BASE_Y + 0.0017 + (totalFillHeight / 0.012) * TUBE_INNER_RADIUS;
  }
  return TUBE_BASE_Y + 0.0155 + (totalFillHeight - 0.012);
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
}

/**
 * Synchronizes the camera with every single bottle draw, pipette transit,
 * droplet descent, mixing swirl, and AgCl precipitate formation/settling.
 * Guarantees the camera always arrives over the target tube BEFORE droplets form.
 */
export function computeHydrolysisAutoCamera(
  progress: number,
  sceneId: HydrolysisSceneId,
  compareInitialFinal: boolean,
  aspect: number,
  outTarget: THREE.Vector3,
  outCamPos: THREE.Vector3
) {
  const p = clamp01(progress);
  const twoTube = isHydrolysisTwoTubeMode(sceneId, compareInitialFinal);
  const activeX = getHydrolysisActiveTubeX(sceneId, compareInitialFinal);
  const frameTubeX = twoTube ? HYDRO_RACK_X : activeX;

  if (sceneId === 'reagents') {
    if (p < 0.20) {
      outTarget.set(0.08, 0.10, 0.06);
      outCamPos.set(0.12, 0.36, 0.84);
      applyAspectPullback(outTarget, outCamPos, aspect);
      return;
    }
    if (p < 0.42) {
      const t = smoothstep(0.20, 0.31, p);
      outTarget.set(
        THREE.MathUtils.lerp(0.08, 0.245, t),
        0.095,
        THREE.MathUtils.lerp(0.06, -0.045, t)
      );
      outCamPos.set(
        THREE.MathUtils.lerp(0.12, 0.245, t),
        THREE.MathUtils.lerp(0.36, 0.23, t),
        THREE.MathUtils.lerp(0.84, 0.41, t)
      );
      applyAspectPullback(outTarget, outCamPos, aspect);
      return;
    }
    if (p < 0.65) {
      const t = smoothstep(0.42, 0.53, p);
      outTarget.set(
        THREE.MathUtils.lerp(0.245, 0.275, t),
        0.095,
        THREE.MathUtils.lerp(-0.045, 0.175, t)
      );
      outCamPos.set(
        THREE.MathUtils.lerp(0.245, 0.275, t),
        0.23,
        THREE.MathUtils.lerp(0.41, 0.54, t)
      );
      applyAspectPullback(outTarget, outCamPos, aspect);
      return;
    }
    if (p < 0.84) {
      const t = smoothstep(0.65, 0.74, p);
      outTarget.set(
        THREE.MathUtils.lerp(0.275, HYDRO_RACK_X - 0.04, t),
        THREE.MathUtils.lerp(0.095, 0.09, t),
        THREE.MathUtils.lerp(0.175, HYDRO_RACK_Z + 0.02, t)
      );
      outCamPos.set(
        THREE.MathUtils.lerp(0.275, HYDRO_RACK_X - 0.02, t),
        THREE.MathUtils.lerp(0.23, 0.20, t),
        THREE.MathUtils.lerp(0.54, 0.44, t)
      );
      applyAspectPullback(outTarget, outCamPos, aspect);
      return;
    }
    const t = smoothstep(0.84, 0.95, p);
    outTarget.set(
      THREE.MathUtils.lerp(HYDRO_RACK_X - 0.04, 0.08, t),
      THREE.MathUtils.lerp(0.09, 0.10, t),
      THREE.MathUtils.lerp(HYDRO_RACK_Z + 0.02, 0.06, t)
    );
    outCamPos.set(
      THREE.MathUtils.lerp(HYDRO_RACK_X - 0.02, 0.12, t),
      THREE.MathUtils.lerp(0.20, 0.36, t),
      THREE.MathUtils.lerp(0.44, 0.84, t)
    );
    applyAspectPullback(outTarget, outCamPos, aspect);
    return;
  }

  if (sceneId === 'hydrolysis-state') {
    // Transfer 1 (NaOH): p = 0.02..0.36 -> drops start at u=0.56 => p = 0.210
    if (p < 0.15) {
      const t = smoothstep(0.00, 0.08, p);
      outTarget.set(
        THREE.MathUtils.lerp(0.04, NAOH_BOTTLE_POS.x - 0.01, t),
        0.105,
        THREE.MathUtils.lerp(0.04, NAOH_BOTTLE_POS.z + 0.01, t)
      );
      outCamPos.set(
        THREE.MathUtils.lerp(0.08, NAOH_BOTTLE_POS.x + 0.02, t),
        THREE.MathUtils.lerp(0.30, 0.24, t),
        THREE.MathUtils.lerp(0.66, 0.42, t)
      );
      applyAspectPullback(outTarget, outCamPos, aspect);
      return;
    }
    if (p < 0.36) {
      // Arrive at active tube BEFORE p = 0.210 (drops start at 0.210)
      const t = smoothstep(0.15, 0.20, p);
      outTarget.set(
        THREE.MathUtils.lerp(NAOH_BOTTLE_POS.x - 0.01, activeX, t),
        THREE.MathUtils.lerp(0.105, 0.092, t),
        THREE.MathUtils.lerp(NAOH_BOTTLE_POS.z + 0.01, HYDRO_RACK_Z, t)
      );
      outCamPos.set(
        THREE.MathUtils.lerp(NAOH_BOTTLE_POS.x + 0.02, activeX + 0.02, t),
        THREE.MathUtils.lerp(0.24, 0.175, t),
        THREE.MathUtils.lerp(0.42, 0.34, t)
      );
      applyAspectPullback(outTarget, outCamPos, aspect);
      return;
    }
    // Transfer 2 (Alkil-klorid): p = 0.36..0.72 -> drops start at u=0.56 => p = 0.562
    if (p < 0.50) {
      const t = smoothstep(0.36, 0.43, p);
      outTarget.set(
        THREE.MathUtils.lerp(activeX, ALKYL_BOTTLE_POS.x - 0.01, t),
        THREE.MathUtils.lerp(0.092, 0.105, t),
        THREE.MathUtils.lerp(HYDRO_RACK_Z, ALKYL_BOTTLE_POS.z + 0.01, t)
      );
      outCamPos.set(
        THREE.MathUtils.lerp(activeX + 0.02, ALKYL_BOTTLE_POS.x + 0.02, t),
        THREE.MathUtils.lerp(0.175, 0.24, t),
        THREE.MathUtils.lerp(0.34, 0.40, t)
      );
      applyAspectPullback(outTarget, outCamPos, aspect);
      return;
    }
    if (p < 0.72) {
      // Arrive at active tube BEFORE p = 0.562
      const t = smoothstep(0.50, 0.55, p);
      outTarget.set(
        THREE.MathUtils.lerp(ALKYL_BOTTLE_POS.x - 0.01, activeX, t),
        THREE.MathUtils.lerp(0.105, 0.085, t),
        THREE.MathUtils.lerp(ALKYL_BOTTLE_POS.z + 0.01, HYDRO_RACK_Z, t)
      );
      outCamPos.set(
        THREE.MathUtils.lerp(ALKYL_BOTTLE_POS.x + 0.02, activeX + 0.02, t),
        THREE.MathUtils.lerp(0.24, 0.165, t),
        THREE.MathUtils.lerp(0.40, 0.33, t)
      );
      applyAspectPullback(outTarget, outCamPos, aspect);
      return;
    }
    // Homogenization close-up (frames 1 tube or 2-tube comparison)
    const t = smoothstep(0.72, 0.80, p);
    outTarget.set(
      THREE.MathUtils.lerp(activeX, frameTubeX, t),
      THREE.MathUtils.lerp(0.085, 0.068, t),
      HYDRO_RACK_Z
    );
    outCamPos.set(
      THREE.MathUtils.lerp(activeX + 0.02, frameTubeX + 0.02, t),
      THREE.MathUtils.lerp(0.165, 0.135, t),
      THREE.MathUtils.lerp(0.33, twoTube ? 0.34 : 0.26, t)
    );
    applyAspectPullback(outTarget, outCamPos, aspect);
    return;
  }

  if (sceneId === 'neutralization') {
    // p = 0.00..0.14: show identified starting tube (Alkil-klorid + NaOH) & bottles
    if (p < 0.14) {
      outTarget.set(frameTubeX + 0.03, 0.088, 0.04);
      outCamPos.set(frameTubeX + 0.06, 0.21, 0.46);
      applyAspectPullback(outTarget, outCamPos, aspect);
      return;
    }
    // Transfer (HNO3): p = 0.14..0.72 -> drops start at u=0.56 => p = 0.465
    if (p < 0.37) {
      const t = smoothstep(0.14, 0.24, p);
      outTarget.set(
        THREE.MathUtils.lerp(frameTubeX + 0.03, HNO3_BOTTLE_POS.x - 0.01, t),
        0.102,
        THREE.MathUtils.lerp(0.04, HNO3_BOTTLE_POS.z + 0.01, t)
      );
      outCamPos.set(
        THREE.MathUtils.lerp(frameTubeX + 0.06, HNO3_BOTTLE_POS.x + 0.02, t),
        THREE.MathUtils.lerp(0.21, 0.24, t),
        THREE.MathUtils.lerp(0.46, 0.46, t)
      );
      applyAspectPullback(outTarget, outCamPos, aspect);
      return;
    }
    if (p < 0.72) {
      // Arrive at active tube BEFORE p = 0.465
      const t = smoothstep(0.37, 0.45, p);
      outTarget.set(
        THREE.MathUtils.lerp(HNO3_BOTTLE_POS.x - 0.01, activeX, t),
        THREE.MathUtils.lerp(0.102, 0.092, t),
        THREE.MathUtils.lerp(HNO3_BOTTLE_POS.z + 0.01, HYDRO_RACK_Z, t)
      );
      outCamPos.set(
        THREE.MathUtils.lerp(HNO3_BOTTLE_POS.x + 0.02, activeX + 0.02, t),
        THREE.MathUtils.lerp(0.24, 0.175, t),
        THREE.MathUtils.lerp(0.46, 0.35, t)
      );
      applyAspectPullback(outTarget, outCamPos, aspect);
      return;
    }
    // Neutralization swirl & calm comparison
    const t = smoothstep(0.72, 0.82, p);
    outTarget.set(
      THREE.MathUtils.lerp(activeX, frameTubeX, t),
      THREE.MathUtils.lerp(0.092, 0.075, t),
      HYDRO_RACK_Z
    );
    outCamPos.set(
      THREE.MathUtils.lerp(activeX + 0.02, frameTubeX + 0.02, t),
      THREE.MathUtils.lerp(0.175, 0.145, t),
      THREE.MathUtils.lerp(0.35, twoTube ? 0.35 : 0.29, t)
    );
    applyAspectPullback(outTarget, outCamPos, aspect);
    return;
  }

  // Scene 4: precipitate (p = 0.02..0.52 AgNO3 transfer -> drops start at u=0.56 => p = 0.300)
  if (p < 0.22) {
    const t = smoothstep(0.01, 0.10, p);
    outTarget.set(
      THREE.MathUtils.lerp(frameTubeX + 0.08, AGNO3_BOTTLE_POS.x - 0.01, t),
      0.105,
      THREE.MathUtils.lerp(0.06, AGNO3_BOTTLE_POS.z + 0.01, t)
    );
    outCamPos.set(
      THREE.MathUtils.lerp(frameTubeX + 0.12, AGNO3_BOTTLE_POS.x + 0.02, t),
      THREE.MathUtils.lerp(0.28, 0.24, t),
      THREE.MathUtils.lerp(0.62, 0.50, t)
    );
    applyAspectPullback(outTarget, outCamPos, aspect);
    return;
  }
  if (p < 0.52) {
    // Arrive cleanly over active tube BEFORE p = 0.300
    const t = smoothstep(0.22, 0.285, p);
    outTarget.set(
      THREE.MathUtils.lerp(AGNO3_BOTTLE_POS.x - 0.01, activeX, t),
      THREE.MathUtils.lerp(0.105, 0.095, t),
      THREE.MathUtils.lerp(AGNO3_BOTTLE_POS.z + 0.01, HYDRO_RACK_Z, t)
    );
    outCamPos.set(
      THREE.MathUtils.lerp(AGNO3_BOTTLE_POS.x + 0.02, activeX + 0.02, t),
      THREE.MathUtils.lerp(0.24, 0.17, t),
      THREE.MathUtils.lerp(0.50, 0.34, t)
    );
    applyAspectPullback(outTarget, outCamPos, aspect);
    return;
  }
  // Macro showcase of the curdy white AgCl precipitate forming & settling
  const t = smoothstep(0.52, 0.62, p);
  outTarget.set(
    THREE.MathUtils.lerp(activeX, frameTubeX, t),
    THREE.MathUtils.lerp(0.095, 0.062, t),
    HYDRO_RACK_Z
  );
  outCamPos.set(
    THREE.MathUtils.lerp(activeX + 0.02, frameTubeX + 0.02, t),
    THREE.MathUtils.lerp(0.17, 0.115, t),
    THREE.MathUtils.lerp(0.34, twoTube ? 0.31 : 0.23, t)
  );
  applyAspectPullback(outTarget, outCamPos, aspect);
}

export function createHydrolysisApparatus(
  isSoftwareGl: boolean,
  maxAnisotropy: number
): HydrolysisApparatusHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Shared PBR materials
  const glassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xf0f9ff,
      metalness: 0.04,
      roughness: 0.04,
      transmission: isSoftwareGl ? 0 : 0.9,
      transparent: true,
      opacity: isSoftwareGl ? 0.32 : 1,
      ior: 1.47,
      thickness: 0.008,
      clearcoat: 1.0,
      envMapIntensity: 1.5,
      depthWrite: false,
    })
  );

  const amberGlassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x7c3e14,
      metalness: 0.05,
      roughness: 0.08,
      transmission: isSoftwareGl ? 0 : 0.65,
      transparent: true,
      opacity: isSoftwareGl ? 0.72 : 1,
      ior: 1.5,
      thickness: 0.012,
      clearcoat: 1.0,
      envMapIntensity: 1.35,
      depthWrite: false,
    })
  );

  const woodTex = track(createWoodTexture(maxAnisotropy, '#b88b5a'));
  const woodMat = track(
    new THREE.MeshStandardMaterial({
      map: woodTex,
      roughness: 0.74,
      metalness: 0.02,
    })
  );

  const steelMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xdbe2ea,
      roughness: 0.24,
      metalness: 0.9,
      envMapIntensity: 1.1,
    })
  );

  const darkRubberMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.78,
      metalness: 0.05,
    })
  );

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

  // Crisp bottle label texture helper (strictly fitted width)
  const createFittedBottleLabelTex = (
    title: string,
    formula: string,
    subtitle: string,
    accentColor: string
  ) => {
    const width = 512;
    const height = 320;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, width - 20, height - 20);

    ctx.fillStyle = accentColor;
    ctx.fillRect(10, 10, width - 20, 24);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 42px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(title, 30, 94, width - 60);

    ctx.fillStyle = '#1e293b';
    ctx.font = '600 36px "JetBrains Mono", monospace';
    ctx.fillText(formula, 30, 152, width - 60);

    ctx.fillStyle = '#475569';
    ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(subtitle, 30, 204, width - 60);

    ctx.fillStyle = '#64748b';
    ctx.font = '500 18px "JetBrains Mono", monospace';
    ctx.fillText('LABORATÓRIUMI REAGENS', 30, 276, width - 60);

    const tex = track(new THREE.CanvasTexture(canvas));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    return tex;
  };

  // Dynamic test-tube contents plaque texture cache (identifies contents without equations/conclusions)
  const createTubePlaqueTex = (line1: string, line2 = '') => {
    const width = 384;
    const height = 128;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 6;
    ctx.strokeRect(5, 5, width - 10, height - 10);

    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (line2) {
      ctx.font = 'bold 31px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(line1, width / 2, 43, width - 32);
      ctx.fillStyle = '#1e293b';
      ctx.font = '600 28px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(line2, width / 2, 86, width - 32);
    } else {
      ctx.font = 'bold 34px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(line1, width / 2, height / 2, width - 32);
    }

    const tex = track(new THREE.CanvasTexture(canvas));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    return tex;
  };

  const plaqueTextures = {
    empty: createTubePlaqueTex('Üres kémcső'),
    naoh: createTubePlaqueTex('NaOH-oldat'),
    alkylNaoh: createTubePlaqueTex('Alkil-klorid', '+ NaOH-oldat'),
    neutralized: createTubePlaqueTex('Alkil-klorid + NaOH', '+ HNO₃-oldat'),
    precipitate: createTubePlaqueTex('Alkil-klorid + NaOH', '+ HNO₃ + AgNO₃'),
  };
  type PlaqueKey = keyof typeof plaqueTextures;

  // =========================================================================
  // 1. ADAPTIVE OAK RACKS (1-slot for single tube, 2-slot ONLY for comparison)
  // =========================================================================
  const buildRack = (slotXs: readonly number[], width: number) => {
    const rGroup = new THREE.Group();
    rGroup.position.set(HYDRO_RACK_X, 0, HYDRO_RACK_Z);

    const base = new THREE.Mesh(track(new THREE.BoxGeometry(width, 0.012, 0.088)), woodMat);
    base.position.y = 0.006;
    base.castShadow = true;
    base.receiveShadow = true;
    rGroup.add(base);

    const pillarOffset = width * 0.5 - 0.014;
    for (const sx of [-pillarOffset, pillarOffset]) {
      const pillar = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.0065, 0.0065, 0.098, 16)),
        woodMat
      );
      pillar.position.set(sx, 0.056, 0);
      pillar.castShadow = true;
      rGroup.add(pillar);
    }

    const hw = width * 0.5;
    const deckShape = new THREE.Shape();
    deckShape.moveTo(-hw, -0.036);
    deckShape.lineTo(hw, -0.036);
    deckShape.lineTo(hw, 0.036);
    deckShape.lineTo(-hw, 0.036);
    deckShape.closePath();

    for (const hx of slotXs) {
      const hole = new THREE.Path();
      hole.absarc(hx, 0, 0.0185, 0, Math.PI * 2, true);
      deckShape.holes.push(hole);
    }

    const deckGeo = track(
      new THREE.ExtrudeGeometry(deckShape, { depth: 0.010, bevelEnabled: false })
    );
    deckGeo.rotateX(Math.PI / 2);
    const deck = new THREE.Mesh(deckGeo, woodMat);
    deck.position.y = 0.106;
    deck.castShadow = true;
    deck.receiveShadow = true;
    rGroup.add(deck);

    for (const hx of slotXs) {
      const ring = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.0185, 0.0014, 8, 28)),
        steelMat
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(hx, 0.106, 0);
      rGroup.add(ring);
    }

    addContactShadow(rGroup, 0, 0, hw + 0.02, 0.065);
    group.add(rGroup);
    return rGroup;
  };

  const singleRack = buildRack([0], 0.115);
  const twoRack = buildRack(HYDRO_TWO_SLOT_XS, 0.22);
  twoRack.visible = false;

  // =========================================================================
  // 2. TEST TUBES (Primary Active Tube + Optional Reference Comparison Tube)
  // =========================================================================
  const buildTestTube = () => {
    const tubeGroup = new THREE.Group();
    tubeGroup.position.set(HYDRO_RACK_X, TUBE_BASE_Y, HYDRO_RACK_Z);

    const rOuter = TUBE_OUTER_RADIUS;
    const hTube = TUBE_HEIGHT;
    const glassPts: THREE.Vector2[] = [];
    for (let i = 0; i <= 10; i++) {
      const a = (i / 10) * (Math.PI * 0.5);
      glassPts.push(new THREE.Vector2(Math.sin(a) * rOuter, rOuter - Math.cos(a) * rOuter));
    }
    glassPts.push(new THREE.Vector2(rOuter, hTube));
    glassPts.push(new THREE.Vector2(rOuter + 0.0022, hTube + 0.002));
    glassPts.push(new THREE.Vector2(rOuter + 0.0022, hTube + 0.004));
    glassPts.push(new THREE.Vector2(rOuter - 0.001, hTube + 0.003));

    const tubeGlass = new THREE.Mesh(track(new THREE.LatheGeometry(glassPts, 32)), glassMat);
    tubeGlass.castShadow = true;
    tubeGlass.renderOrder = 10;
    tubeGroup.add(tubeGlass);

    const gradTex = track(createBeakerGraduationTexture(maxAnisotropy));
    const gradWrap = new THREE.Mesh(
      track(
        new THREE.CylinderGeometry(
          rOuter + 0.0003,
          rOuter + 0.0003,
          0.11,
          28,
          1,
          true,
          -Math.PI * 0.25,
          Math.PI * 0.5
        )
      ),
      track(
        new THREE.MeshBasicMaterial({
          map: gradTex,
          transparent: true,
          opacity: 0.42,
          depthWrite: false,
        })
      )
    );
    gradWrap.position.y = 0.072;
    gradWrap.renderOrder = 11;
    tubeGroup.add(gradWrap);

    // Bottom hemisphere cap translated so y=0 sits cleanly at the inner rounded glass floor (y = 0.0017)
    const rLiq = TUBE_INNER_RADIUS;
    const bottomBulbGeo = track(
      new THREE.SphereGeometry(rLiq, 24, 14, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5)
    );
    bottomBulbGeo.translate(0, rLiq, 0);
    const bottomBulbMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xf6fbff,
        roughness: 0.06,
        metalness: 0.0,
        transparent: true,
        opacity: 0.40,
        ior: 1.33,
        depthWrite: false,
      })
    );
    const bottomBulb = new THREE.Mesh(bottomBulbGeo, bottomBulbMat);
    bottomBulb.position.y = 0.0017;
    bottomBulb.renderOrder = 5;
    bottomBulb.visible = false;
    tubeGroup.add(bottomBulb);

    // Lower cylindrical column starting at y = 0.0155 (seamless above bottomBulb)
    const lowerGeo = track(new THREE.CylinderGeometry(rLiq, rLiq, 1.0, 28));
    lowerGeo.translate(0, 0.5, 0);
    const lowerMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xf6fbff,
        roughness: 0.06,
        metalness: 0.0,
        transparent: true,
        opacity: 0.40,
        ior: 1.33,
        clearcoat: 0.9,
        depthWrite: false,
      })
    );
    const lowerLiq = new THREE.Mesh(lowerGeo, lowerMat);
    lowerLiq.position.y = 0.0155;
    lowerLiq.renderOrder = 5;
    lowerLiq.visible = false;
    tubeGroup.add(lowerLiq);

    // Upper organic phase layer (immiscible Alkil-klorid before hydrolysis)
    const upperGeo = track(new THREE.CylinderGeometry(rLiq, rLiq, 1.0, 28));
    upperGeo.translate(0, 0.5, 0);
    const upperMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xeaf5fc,
        roughness: 0.05,
        metalness: 0.0,
        transparent: true,
        opacity: 0.50,
        ior: 1.40,
        clearcoat: 1.0,
        depthWrite: false,
      })
    );
    const upperLiq = new THREE.Mesh(upperGeo, upperMat);
    upperLiq.renderOrder = 6;
    upperLiq.visible = false;
    tubeGroup.add(upperLiq);

    // Crisp phase interface disc & top surface meniscus
    const meniscusRingMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        roughness: 0.04,
        metalness: 0.0,
        transparent: true,
        opacity: 0.62,
        clearcoat: 1.0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const phaseMeniscus = new THREE.Mesh(
      track(new THREE.RingGeometry(0.001, rLiq, 28)),
      meniscusRingMat
    );
    phaseMeniscus.rotation.x = -Math.PI / 2;
    phaseMeniscus.renderOrder = 8;
    phaseMeniscus.visible = false;
    tubeGroup.add(phaseMeniscus);

    const topMeniscus = new THREE.Mesh(
      track(new THREE.RingGeometry(0.001, rLiq, 28)),
      meniscusRingMat
    );
    topMeniscus.rotation.x = -Math.PI / 2;
    topMeniscus.renderOrder = 8;
    topMeniscus.visible = false;
    tubeGroup.add(topMeniscus);

    // Subtle refractive swirl during hydrolysis homogenization / HNO3 mixing
    const swirlMat = track(
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: 0 },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          varying vec3 vNormalView;
          varying vec3 vViewDir;
          void main() {
            vUv = uv;
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vNormalView = normalize(normalMatrix * normal);
            vViewDir = normalize(-mv.xyz);
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform float uOpacity;
          varying vec2 vUv;
          varying vec3 vNormalView;
          varying vec3 vViewDir;
          void main() {
            float wave = sin(vUv.y * 20.0 - uTime * 5.0 + vUv.x * 12.566) * 0.5 + 0.5;
            float ndotv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
            float alpha = pow(ndotv, 1.2) * wave * uOpacity * 0.28;
            if (alpha < 0.01) discard;
            gl_FragColor = vec4(0.92, 0.96, 1.0, alpha);
          }
        `,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.NormalBlending,
      })
    );
    const swirlMesh = new THREE.Mesh(
      track(new THREE.CylinderGeometry(rLiq * 0.86, rLiq * 0.86, 0.060, 20, 12, true)),
      swirlMat
    );
    swirlMesh.position.y = 0.044;
    swirlMesh.renderOrder = 7;
    swirlMesh.visible = false;
    tubeGroup.add(swirlMesh);

    // Dynamic base plaque identifying exact tube contents
    const plateMat = track(
      new THREE.MeshStandardMaterial({
        map: plaqueTextures.empty,
        roughness: 0.65,
        metalness: 0.0,
      })
    );
    const plateMesh = new THREE.Mesh(track(new THREE.BoxGeometry(0.088, 0.0025, 0.029)), plateMat);
    plateMesh.position.set(0, -0.0105, 0.060);
    tubeGroup.add(plateMesh);

    group.add(tubeGroup);

    return {
      group: tubeGroup,
      bottomBulb,
      bottomBulbMat,
      lowerLiq,
      lowerMat,
      upperLiq,
      upperMat,
      phaseMeniscus,
      topMeniscus,
      swirlMesh,
      swirlMat,
      plateMat,
    };
  };

  // activeTube performs the live reaction; refTube shows initial comparison state when toggled
  const activeTube = buildTestTube();
  const refTube = buildTestTube();
  refTube.group.visible = false;

  // =========================================================================
  // 3. CURDY, FLOCCULENT WHITE SILVER CHLORIDE (AgCl) PRECIPITATE SYSTEM
  // =========================================================================
  const createCurdyFlocGeometry = () => {
    const geo = track(new THREE.IcosahedronGeometry(0.0022, 2));
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const len = Math.sqrt(x * x + y * y + z * z) || 1;
      const nx = x / len;
      const ny = y / len;
      const nz = z / len;
      const lobe =
        0.68 +
        0.26 * Math.sin(nx * 5.2 + ny * 3.8) +
        0.19 * Math.cos(ny * 6.4 - nz * 4.9) +
        0.14 * Math.sin(nz * 7.1 + nx * 4.1);
      pos.setXYZ(i, x * lobe, y * lobe, z * lobe);
    }
    geo.computeVertexNormals();
    return geo;
  };

  const precipContainer = new THREE.Group();
  precipContainer.position.set(HYDRO_RACK_X, TUBE_BASE_Y, HYDRO_RACK_Z);
  group.add(precipContainer);

  // Volumetric milky-white turbidity shader inside the active liquid column
  const turbidityMat = track(
    new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uTurbidity: { value: 0 },
        uCloudBottom: { value: 1.0 },
        uCloudTop: { value: 1.0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vNormalView = normalize(normalMatrix * normal);
          vViewDir = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uTurbidity;
        uniform float uCloudBottom;
        uniform float uCloudTop;
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewDir;

        float hash2(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        float noise2(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash2(i), hash2(i + vec2(1.0, 0.0)), u.x),
            mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        void main() {
          float h = vUv.y;
          float n = noise2(vec2(vUv.x * 7.0 + uTime * 0.35, h * 9.0 + uTime * 0.22));
          float n2 = noise2(vec2(vUv.x * 13.0 - uTime * 0.4, h * 15.0));
          float curdTex = n * 0.6 + n2 * 0.4;

          float band = smoothstep(uCloudBottom - 0.14, uCloudBottom + 0.08, h) *
                       (1.0 - smoothstep(uCloudTop - 0.06, uCloudTop + 0.04, h));
          float ndotv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
          float softEdge = pow(ndotv, 0.72);
          float alpha = softEdge * band * (0.45 + 0.48 * curdTex) * uTurbidity;

          if (alpha < 0.01) discard;
          gl_FragColor = vec4(vec3(0.98, 0.99, 1.0), clamp(alpha, 0.0, 0.88));
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
    })
  );
  const turbidityGeo = track(new THREE.CylinderGeometry(0.0132, 0.0132, 1.0, 24, 16, false));
  turbidityGeo.translate(0, 0.5, 0);
  const turbidityMesh = new THREE.Mesh(turbidityGeo, turbidityMat);
  turbidityMesh.position.y = 0.008;
  turbidityMesh.renderOrder = 7;
  turbidityMesh.visible = false;
  precipContainer.add(turbidityMesh);

  // Macro curdy white flocs (220 multi-lobed matte chalk-white instances)
  const flocGeo = createCurdyFlocGeometry();
  const flocMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.95,
      metalness: 0.0,
      envMapIntensity: 0.06,
      transparent: true,
      opacity: 0.97,
    })
  );
  const flocInstanced = new THREE.InstancedMesh(flocGeo, flocMat, FLOC_COUNT);
  flocInstanced.frustumCulled = false;
  flocInstanced.renderOrder = 8;
  flocInstanced.visible = false;

  const microFlocGeo = track(new THREE.IcosahedronGeometry(0.00085, 1));
  const microFlocInstanced = new THREE.InstancedMesh(microFlocGeo, flocMat, MICRO_FLOC_COUNT);
  microFlocInstanced.frustumCulled = false;
  microFlocInstanced.renderOrder = 8;
  microFlocInstanced.visible = false;

  const flocSeeds = Array.from({ length: FLOC_COUNT }, (_, i) => {
    const s1 = Math.sin(i * 19.31 + 1.2) * 0.5 + 0.5;
    const s2 = Math.cos(i * 43.17 + 0.7) * 0.5 + 0.5;
    const s3 = Math.sin(i * 71.89 + 2.4) * 0.5 + 0.5;
    const angle = (i * 2.39996) % (Math.PI * 2);
    const rad = Math.sqrt(s1) * 0.0102;
    return {
      angle,
      rad,
      startH: 0.044 + s2 * 0.042,
      endH: 0.008 + s3 * 0.018,
      sx: 0.75 + s2 * 0.95,
      sy: 0.55 + s3 * 0.75,
      sz: 0.75 + s1 * 0.95,
      rotX: s1 * Math.PI * 2,
      rotY: s2 * Math.PI * 2,
      rotZ: s3 * Math.PI * 2,
      delay: s1 * 0.28,
      speed: 0.75 + s2 * 0.5,
      shade: 0.96 + s3 * 0.04,
    };
  });

  flocSeeds.forEach((f, idx) => {
    _color.setRGB(f.shade, f.shade, Math.min(1, f.shade + 0.01));
    flocInstanced.setColorAt(idx, _color);
  });
  if (flocInstanced.instanceColor) flocInstanced.instanceColor.needsUpdate = true;

  const microSeeds = Array.from({ length: MICRO_FLOC_COUNT }, (_, i) => {
    const s1 = Math.sin(i * 29.11 + 3.1) * 0.5 + 0.5;
    const s2 = Math.cos(i * 53.7 + 1.9) * 0.5 + 0.5;
    const angle = (i * 2.39996 + 0.8) % (Math.PI * 2);
    const rad = Math.sqrt(s1) * 0.0114;
    return {
      angle,
      rad,
      yBase: 0.016 + s2 * 0.068,
      drift: 0.4 + s1 * 0.8,
      scale: 0.65 + s2 * 0.85,
    };
  });

  precipContainer.add(flocInstanced);
  precipContainer.add(microFlocInstanced);

  // Settled bumpy white curdy sediment mound sitting flush on inner glass floor
  const sedimentGroup = new THREE.Group();
  const sedimentMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.96,
      metalness: 0.0,
      envMapIntensity: 0.05,
    })
  );
  const sedimentCapGeo = track(
    new THREE.SphereGeometry(0.0134, 22, 12, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5)
  );
  sedimentCapGeo.translate(0, 0.0134, 0);
  const sedimentCap = new THREE.Mesh(sedimentCapGeo, sedimentMat);
  sedimentCap.position.y = 0.0017;
  sedimentCap.renderOrder = 8;
  sedimentGroup.add(sedimentCap);

  const createCurdyBedGeo = () => {
    const geo = track(new THREE.CylinderGeometry(0.0132, 0.0130, 0.018, 24, 8));
    geo.translate(0, 0.009, 0);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      if (y > 0.013) {
        const mound =
          Math.sin(x * 260 + z * 220) * 0.0022 + Math.cos(x * 410 - z * 340) * 0.0015;
        pos.setY(i, y + mound);
      }
    }
    geo.computeVertexNormals();
    return geo;
  };
  const sedimentCol = new THREE.Mesh(createCurdyBedGeo(), sedimentMat);
  sedimentCol.position.y = 0.0145;
  sedimentCol.renderOrder = 8;
  sedimentGroup.add(sedimentCol);

  sedimentGroup.visible = false;
  precipContainer.add(sedimentGroup);

  // =========================================================================
  // 4. LABELED CHEMICAL REAGENT BOTTLES (4 Required Reagents)
  // =========================================================================
  const buildReagentBottle = (opts: {
    pos: THREE.Vector3;
    rotY: number;
    title: string;
    formula: string;
    subtitle: string;
    accentColor: string;
    capColor: number;
    amberGlass?: boolean;
  }) => {
    const bGroup = new THREE.Group();
    bGroup.position.copy(opts.pos);
    bGroup.rotation.y = opts.rotY;

    const pts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.036, 0.0),
      new THREE.Vector2(0.038, 0.006),
      new THREE.Vector2(0.038, 0.105),
      new THREE.Vector2(0.020, 0.132),
      new THREE.Vector2(0.020, 0.150),
      new THREE.Vector2(0.0, 0.150),
    ];
    const body = new THREE.Mesh(
      track(new THREE.LatheGeometry(pts, 28)),
      opts.amberGlass ? amberGlassMat : glassMat
    );
    body.castShadow = true;
    body.renderOrder = 10;
    bGroup.add(body);

    const liqGeo = track(new THREE.CylinderGeometry(0.0345, 0.0345, 1.0, 24));
    liqGeo.translate(0, 0.5, 0);
    const liq = new THREE.Mesh(
      liqGeo,
      track(
        new THREE.MeshPhysicalMaterial({
          color: 0xeaf4fc,
          roughness: 0.04,
          metalness: 0.0,
          transparent: true,
          opacity: opts.amberGlass ? 0.25 : 0.36,
          clearcoat: 1.0,
          depthWrite: false,
        })
      )
    );
    liq.position.y = 0.005;
    liq.scale.y = 0.088;
    liq.renderOrder = 6;
    bGroup.add(liq);

    const cap = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.023, 0.023, 0.024, 24)),
      track(new THREE.MeshStandardMaterial({ color: opts.capColor, roughness: 0.42 }))
    );
    cap.position.y = 0.153;
    cap.castShadow = true;
    bGroup.add(cap);

    const labelTex = createFittedBottleLabelTex(
      opts.title,
      opts.formula,
      opts.subtitle,
      opts.accentColor
    );
    const labelMesh = new THREE.Mesh(
      track(
        new THREE.CylinderGeometry(
          0.0388,
          0.0388,
          0.062,
          24,
          1,
          true,
          -Math.PI * 0.46,
          Math.PI * 0.92
        )
      ),
      track(new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.68 }))
    );
    labelMesh.position.y = 0.056;
    labelMesh.renderOrder = 11;
    bGroup.add(labelMesh);

    const ringMat = track(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(opts.accentColor),
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
      })
    );
    const activeRing = new THREE.Mesh(track(new THREE.RingGeometry(0.044, 0.054, 32)), ringMat);
    activeRing.rotation.x = -Math.PI / 2;
    activeRing.position.y = 0.0024;
    activeRing.renderOrder = 3;
    bGroup.add(activeRing);

    addContactShadow(bGroup, 0, 0, 0.056);
    group.add(bGroup);

    return { group: bGroup, cap, liq, ringMat };
  };

  const alkylBottle = buildReagentBottle({
    pos: ALKYL_BOTTLE_POS,
    rotY: -0.22,
    title: 'Alkil-klorid',
    formula: 'R–Cl',
    subtitle: 'Színtelen folyadék',
    accentColor: '#0f766e',
    capColor: 0x0f766e,
  });

  const naohBottle = buildReagentBottle({
    pos: NAOH_BOTTLE_POS,
    rotY: -0.34,
    title: 'Nátrium-hidroxid-oldat',
    formula: 'NaOH',
    subtitle: 'Vizes oldat',
    accentColor: '#1d4ed8',
    capColor: 0x1d4ed8,
  });

  const hno3Bottle = buildReagentBottle({
    pos: HNO3_BOTTLE_POS,
    rotY: -0.20,
    title: 'Salétromsavoldat',
    formula: 'HNO₃',
    subtitle: 'Hígított oldat',
    accentColor: '#b45309',
    capColor: 0xb45309,
  });

  const agno3Bottle = buildReagentBottle({
    pos: AGNO3_BOTTLE_POS,
    rotY: -0.32,
    title: 'Ezüst-nitrát-oldat',
    formula: 'AgNO₃',
    subtitle: 'Fénytől védve · vizes oldat',
    accentColor: '#6d28d9',
    capColor: 0x5b21b6,
    amberGlass: true,
  });

  // =========================================================================
  // 5. PIPETTE STAND & ARTICULATED DROPPER + GRAVITY-SYNCED DROPLETS
  // =========================================================================
  const pipStand = new THREE.Group();
  pipStand.position.copy(STAND_POS);

  const standBase = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.025, 0.027, 0.007, 20)),
    steelMat
  );
  standBase.position.y = 0.0035;
  pipStand.add(standBase);

  const standPost = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.003, 0.003, 0.145, 10)),
    steelMat
  );
  standPost.position.set(-0.015, 0.075, 0);
  pipStand.add(standPost);

  const standCollar = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.0065, 0.0017, 8, 16)),
    darkRubberMat
  );
  standCollar.rotation.x = Math.PI / 2;
  standCollar.position.set(0, 0.145, 0);
  pipStand.add(standCollar);
  addContactShadow(pipStand, 0, 0, 0.036);
  group.add(pipStand);

  const dropperGroup = new THREE.Group();
  dropperGroup.position.copy(STAND_TIP_POS);

  // Tip sits at local y = 0.000; stem goes to 0.110; bulb sits above 0.110 so neck never collides
  const dropperStem = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.0042, 0.0014, 0.110, 14)),
    glassMat
  );
  dropperStem.position.y = 0.055;
  dropperStem.renderOrder = 10;
  dropperGroup.add(dropperStem);

  const dropperLiqGeo = track(new THREE.CylinderGeometry(0.0032, 0.0011, 0.074, 12));
  dropperLiqGeo.translate(0, 0.037, 0);
  const dropperLiqMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xbae6fd,
      roughness: 0.04,
      metalness: 0.0,
      transparent: true,
      opacity: 0.74,
      clearcoat: 1.0,
      depthWrite: false,
    })
  );
  const dropperLiqMesh = new THREE.Mesh(dropperLiqGeo, dropperLiqMat);
  dropperLiqMesh.position.y = 0.004;
  dropperLiqMesh.renderOrder = 7;
  dropperLiqMesh.visible = false;
  dropperGroup.add(dropperLiqMesh);

  const dropperBulb = new THREE.Mesh(
    track(new THREE.CapsuleGeometry(0.0072, 0.018, 8, 14)),
    darkRubberMat
  );
  dropperBulb.position.y = 0.124;
  dropperGroup.add(dropperBulb);
  group.add(dropperGroup);

  // Falling reagent droplets from pipette tip into exact meniscus of target tube
  const fallDropGeo = track(new THREE.SphereGeometry(0.0020, 10, 8));
  const fallDropMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xeaf6ff,
      roughness: 0.04,
      metalness: 0.0,
      transparent: true,
      opacity: 0.88,
      clearcoat: 1.0,
      depthWrite: false,
    })
  );
  const fallDrops = Array.from({ length: FALL_DROP_COUNT }, () => {
    const m = new THREE.Mesh(fallDropGeo, fallDropMat);
    m.renderOrder = 8;
    m.visible = false;
    group.add(m);
    return m;
  });

  // =========================================================================
  // 6. HELPERS: CAP KINEMATICS, PIPETTE TRANSFER, TUBE FILL & MENISCUS
  // =========================================================================
  const bottles = [alkylBottle, naohBottle, hno3Bottle, agno3Bottle];

  // Cap lifts straight up then rests upright behind the bottle (z = -0.060), zero collisions
  const setCapState = (cap: THREE.Mesh, openAmt: number) => {
    if (openAmt <= 0.001) {
      cap.position.set(0, 0.153, 0);
    } else if (openAmt < 0.40) {
      const t = smoothstep(0.0, 0.40, openAmt);
      cap.position.set(0, THREE.MathUtils.lerp(0.153, 0.195, t), 0);
    } else {
      const t = smoothstep(0.40, 1.0, openAmt);
      cap.position.set(
        0,
        THREE.MathUtils.lerp(0.195, 0.012, t) + Math.sin(t * Math.PI) * 0.018,
        THREE.MathUtils.lerp(0, -0.060, t)
      );
    }
  };

  /**
   * Synchronized pipette transfer:
   * - u in [0.00, 0.14]: Cap opens behind bottle & pipette moves over bottle neck
   * - u in [0.14, 0.22]: Pipette dips into bottle liquid (bulb clears neck cleanly)
   * - u in [0.22, 0.36]: Pipette draws liquid (bottle level drops slightly, dropper fills)
   * - u in [0.36, 0.44]: Pipette lifts cleanly above neck
   * - u in [0.44, 0.56]: Pipette travels to target tube opening; cap closes behind it
   * - u in [0.56, 0.84]: 5 discrete drops swell at tip, fall strictly vertically to meniscusY,
   *                        and increment dispensedFrac ONLY as each drop strikes the liquid surface
   * - u in [0.84, 1.00]: Pipette returns smoothly to stand
   */
  const animatePipetteTransfer = (
    u: number,
    bottlePos: THREE.Vector3,
    bottleRef: { cap: THREE.Mesh; liq: THREE.Mesh; ringMat: THREE.MeshBasicMaterial },
    baseBottleLiqScale: number,
    targetTubeX: number,
    baseTubeTotalHeight: number,
    addedTubeHeight: number,
    liquidColorHex: number
  ): number => {
    const tNorm = clamp01(u);

    bottleRef.ringMat.opacity =
      tNorm < 0.86
        ? smoothstep(0.0, 0.10, tNorm) * 0.85
        : (1.0 - smoothstep(0.86, 1.0, tNorm)) * 0.85;

    const capOpen =
      tNorm < 0.46 ? smoothstep(0.0, 0.12, tNorm) : 1.0 - smoothstep(0.46, 0.60, tNorm);
    setCapState(bottleRef.cap, capOpen);

    dropperLiqMat.color.setHex(liquidColorHex);
    fallDropMat.color.setHex(liquidColorHex);

    const bottleHoverY = 0.195;
    const bottleDipY = 0.068;
    const bottleLiftY = 0.225;

    let fill = 0;
    let dispFrac = 0;
    let drawnAmt = 0;

    if (tNorm < 0.14) {
      const t = smoothstep(0.0, 0.14, tNorm);
      _vecA.set(bottlePos.x, bottleHoverY, bottlePos.z);
      dropperGroup.position.lerpVectors(STAND_TIP_POS, _vecA, t);
      dropperGroup.position.y += Math.sin(t * Math.PI) * 0.035;
    } else if (tNorm < 0.22) {
      const t = smoothstep(0.14, 0.22, tNorm);
      dropperGroup.position.set(
        bottlePos.x,
        THREE.MathUtils.lerp(bottleHoverY, bottleDipY, t),
        bottlePos.z
      );
    } else if (tNorm < 0.36) {
      const t = smoothstep(0.22, 0.36, tNorm);
      dropperGroup.position.set(bottlePos.x, bottleDipY, bottlePos.z);
      fill = t;
      drawnAmt = t;
    } else if (tNorm < 0.44) {
      const t = smoothstep(0.36, 0.44, tNorm);
      dropperGroup.position.set(
        bottlePos.x,
        THREE.MathUtils.lerp(bottleDipY, bottleLiftY, t),
        bottlePos.z
      );
      fill = 1.0;
      drawnAmt = 1.0;
    } else if (tNorm < 0.56) {
      const t = smoothstep(0.44, 0.56, tNorm);
      _vecA.set(bottlePos.x, bottleLiftY, bottlePos.z);
      _vecB.set(targetTubeX, DROPPER_DISPENSE_Y, HYDRO_RACK_Z);
      dropperGroup.position.lerpVectors(_vecA, _vecB, t);
      dropperGroup.position.y += Math.sin(t * Math.PI) * 0.028;
      fill = 1.0;
      drawnAmt = 1.0;
    } else if (tNorm < 0.84) {
      drawnAmt = 1.0;
      dropperGroup.position.set(targetTubeX, DROPPER_DISPENSE_Y, HYDRO_RACK_Z);

      const dU = (tNorm - 0.56) / 0.28; // [0, 1] across 5 drops
      const slot = dU * FALL_DROP_COUNT;

      // Sum exact per-drop volume leaving pipette vs landing on meniscus
      let leftTipSum = 0;
      let landedSum = 0;
      for (let i = 0; i < FALL_DROP_COUNT; i++) {
        const local = slot - i;
        leftTipSum += clamp01((local - 0.16) / 0.14);
        landedSum += clamp01((local - 0.96) / 0.04);
      }
      fill = 1.0 - leftTipSum / FALL_DROP_COUNT;
      dispFrac = landedSum / FALL_DROP_COUNT;

      const curMeniscusY = getMeniscusWorldY(baseTubeTotalHeight + dispFrac * addedTubeHeight);
      const tipDropOriginY = DROPPER_DISPENSE_Y - 0.002;

      for (let i = 0; i < FALL_DROP_COUNT; i++) {
        const local = slot - i;
        const drop = fallDrops[i];
        if (local > 0.02 && local < 0.97) {
          drop.visible = true;
          if (local < 0.22) {
            const grow = local / 0.22;
            drop.scale.setScalar(0.35 + 0.65 * grow);
            drop.position.set(targetTubeX, tipDropOriginY, HYDRO_RACK_Z);
          } else {
            const fallT = clamp01((local - 0.22) / 0.74);
            drop.scale.setScalar(1.0);
            drop.position.set(
              targetTubeX,
              THREE.MathUtils.lerp(tipDropOriginY, curMeniscusY, fallT * fallT),
              HYDRO_RACK_Z
            );
          }
        }
      }
    } else {
      drawnAmt = 1.0;
      dispFrac = 1.0;
      const t = smoothstep(0.84, 1.0, tNorm);
      _vecA.set(targetTubeX, DROPPER_DISPENSE_Y, HYDRO_RACK_Z);
      dropperGroup.position.lerpVectors(_vecA, STAND_TIP_POS, t);
      dropperGroup.position.y += Math.sin(t * Math.PI) * 0.035;
    }

    bottleRef.liq.scale.y = baseBottleLiqScale - drawnAmt * 0.004;
    dropperLiqMesh.visible = fill > 0.02;
    if (dropperLiqMesh.visible) {
      dropperLiqMesh.scale.set(1, fill, 1);
    }

    return dispFrac;
  };

  type TubeHandle = ReturnType<typeof buildTestTube>;

  const configureTube = (
    t: TubeHandle,
    opts: {
      plaque: PlaqueKey;
      lowerHeight: number;
      upperHeight?: number;
      lowerColor?: THREE.Color;
      lowerOpacity?: number;
      upperColor?: THREE.Color;
      upperOpacity?: number;
      swirlOpacity?: number;
      elapsed?: number;
    }
  ) => {
    t.plateMat.map = plaqueTextures[opts.plaque];

    const hL = Math.max(0, opts.lowerHeight);
    const hU = Math.max(0, opts.upperHeight ?? 0);
    const totalH = hL + hU;

    if (totalH < 0.0005) {
      t.bottomBulb.visible = false;
      t.lowerLiq.visible = false;
      t.upperLiq.visible = false;
      t.phaseMeniscus.visible = false;
      t.topMeniscus.visible = false;
      t.swirlMesh.visible = false;
      return;
    }

    // Bottom hemisphere fills cleanly from 0 -> 0.012m; cylinder takes any excess above 0.012m
    const bulbFrac = clamp01(hL / 0.012);
    const cylL = Math.max(0, hL - 0.012);

    t.bottomBulb.visible = hL > 0.0005;
    if (t.bottomBulb.visible) {
      const rx = Math.sqrt(Math.max(0.01, 2 * bulbFrac - bulbFrac * bulbFrac));
      t.bottomBulb.scale.set(rx, bulbFrac, rx);
    }

    t.lowerLiq.visible = cylL > 0.0005;
    t.lowerLiq.scale.y = cylL;

    const colL = opts.lowerColor ?? _colClear;
    t.bottomBulbMat.color.copy(colL);
    t.lowerMat.color.copy(colL);

    const opL = opts.lowerOpacity ?? 0.40;
    t.bottomBulbMat.opacity = opL;
    t.lowerMat.opacity = opL;

    // Local Y where lower column ends
    const lowerTopLocalY =
      hL <= 0.012 ? 0.0017 + (hL / 0.012) * TUBE_INNER_RADIUS : 0.0155 + cylL;

    t.upperLiq.visible = hU > 0.0005;
    t.phaseMeniscus.visible = hU > 0.0005 && hL > 0.0005;
    if (t.upperLiq.visible) {
      t.upperLiq.position.y = lowerTopLocalY;
      t.upperLiq.scale.y = hU;
      t.upperMat.color.copy(opts.upperColor ?? _colOrg);
      t.upperMat.opacity = opts.upperOpacity ?? 0.50;
      t.phaseMeniscus.position.y = lowerTopLocalY;
    }

    const totalTopLocalY = lowerTopLocalY + hU;
    t.topMeniscus.visible = totalH > 0.002;
    t.topMeniscus.position.y = totalTopLocalY;
    const topRadiusScale = hL < 0.012 && hU < 0.0005 ? Math.sqrt(Math.max(0.04, 2 * bulbFrac - bulbFrac * bulbFrac)) : 1.0;
    t.topMeniscus.scale.setScalar(topRadiusScale);

    const swOp = opts.swirlOpacity ?? 0;
    t.swirlMesh.visible = swOp > 0.01;
    if (t.swirlMesh.visible) {
      t.swirlMat.uniforms.uTime.value = opts.elapsed ?? 0;
      t.swirlMat.uniforms.uOpacity.value = swOp;
    }
  };

  // =========================================================================
  // 7. SCENE STATE MACHINE
  // =========================================================================
  const update = (
    elapsed: number,
    progress: number,
    sceneId: HydrolysisSceneId,
    compareInitialFinal: boolean
  ) => {
    const p = clamp01(progress);
    const twoTube = isHydrolysisTwoTubeMode(sceneId, compareInitialFinal);
    const activeX = getHydrolysisActiveTubeX(sceneId, compareInitialFinal);
    const refX = HYDRO_RACK_X + HYDRO_TWO_SLOT_XS[0];

    // Toggle adaptive wooden rack (1 slot when 1 tube, 2 slots ONLY when comparing)
    singleRack.visible = !twoTube;
    twoRack.visible = twoTube;
    activeTube.group.position.set(activeX, TUBE_BASE_Y, HYDRO_RACK_Z);
    refTube.group.visible = twoTube;
    refTube.group.position.set(refX, TUBE_BASE_Y, HYDRO_RACK_Z);
    precipContainer.position.set(activeX, TUBE_BASE_Y, HYDRO_RACK_Z);

    // Reset transients
    bottles.forEach((b) => {
      b.ringMat.opacity = 0;
      b.liq.scale.y = 0.088;
      setCapState(b.cap, 0);
    });
    dropperGroup.position.copy(STAND_TIP_POS);
    dropperLiqMesh.visible = false;
    fallDrops.forEach((d) => {
      d.visible = false;
    });
    turbidityMesh.visible = false;
    flocInstanced.visible = false;
    microFlocInstanced.visible = false;
    sedimentGroup.visible = false;

    if (sceneId === 'reagents') {
      // Scene 1: 1 clean empty test tube + 4 clearly labeled bottles
      configureTube(activeTube, { plaque: 'empty', lowerHeight: 0 });

      if (p >= 0.22 && p < 0.36) {
        alkylBottle.ringMat.opacity = 0.85 * Math.sin(smoothstep(0.22, 0.36, p) * Math.PI);
      } else if (p >= 0.32 && p < 0.45) {
        naohBottle.ringMat.opacity = 0.85 * Math.sin(smoothstep(0.32, 0.45, p) * Math.PI);
      } else if (p >= 0.45 && p < 0.58) {
        hno3Bottle.ringMat.opacity = 0.85 * Math.sin(smoothstep(0.45, 0.58, p) * Math.PI);
      } else if (p >= 0.54 && p < 0.68) {
        agno3Bottle.ringMat.opacity = 0.85 * Math.sin(smoothstep(0.54, 0.68, p) * Math.PI);
      }
      return;
    }

    if (sceneId === 'hydrolysis-state') {
      // Scene 2: Starts EMPTY -> NaOH-oldat (+0.034) -> Alkil-klorid (+0.020 two-phase) -> Hydrolysis (0.054 single phase)
      let naohFrac = 0;
      let alkylFrac = 0;

      if (p >= 0.02 && p < 0.36) {
        naohFrac = animatePipetteTransfer(
          (p - 0.02) / 0.34,
          NAOH_BOTTLE_POS,
          naohBottle,
          0.088,
          activeX,
          0.0,
          H_NAOH,
          0xbae6fd
        );
      } else if (p >= 0.36 && p < 0.72) {
        naohFrac = 1.0;
        naohBottle.liq.scale.y = 0.084;
        alkylFrac = animatePipetteTransfer(
          (p - 0.36) / 0.36,
          ALKYL_BOTTLE_POS,
          alkylBottle,
          0.088,
          activeX,
          H_NAOH,
          H_ALKYL,
          0xcffafe
        );
      } else if (p >= 0.72) {
        naohFrac = 1.0;
        alkylFrac = 1.0;
        naohBottle.liq.scale.y = 0.084;
        alkylBottle.liq.scale.y = 0.084;
      }

      const homoProg = smoothstep(0.75, 0.94, p);
      const swirl = smoothstep(0.72, 0.80, p) * (1.0 - smoothstep(0.88, 0.96, p));

      const naohH = naohFrac * H_NAOH;
      const alkylH = alkylFrac * H_ALKYL;
      const organicRemaining = alkylH * (1.0 - homoProg);
      const absorbedH = alkylH * homoProg;

      const plaque: PlaqueKey =
        alkylFrac > 0.02 ? 'alkylNaoh' : naohFrac > 0.02 ? 'naoh' : 'empty';

      configureTube(activeTube, {
        plaque,
        lowerHeight: naohH + absorbedH,
        upperHeight: organicRemaining,
        lowerColor: _colClear,
        upperColor: _colOrg,
        upperOpacity: 0.50 * (1.0 - homoProg * 0.8),
        swirlOpacity: swirl,
        elapsed,
      });

      if (twoTube) {
        // Left reference tube: initial two-layer state before hydrolysis
        configureTube(refTube, {
          plaque: 'alkylNaoh',
          lowerHeight: H_NAOH,
          upperHeight: H_ALKYL,
          lowerColor: _colClear,
          upperColor: _colOrg,
          upperOpacity: 0.50,
        });
      }
      return;
    }

    if (sceneId === 'neutralization') {
      // Scene 3: Starts with clearly identified Alkil-klorid + NaOH (0.054m) -> + HNO3 (+0.018) -> 0.072m clear
      naohBottle.liq.scale.y = 0.084;
      alkylBottle.liq.scale.y = 0.084;

      if (p < 0.14) {
        const pulse = Math.sin((p / 0.14) * Math.PI);
        alkylBottle.ringMat.opacity = 0.65 * pulse;
        naohBottle.ringMat.opacity = 0.65 * pulse;
      }

      let hno3Frac = 0;
      if (p >= 0.14 && p < 0.72) {
        hno3Frac = animatePipetteTransfer(
          (p - 0.14) / 0.58,
          HNO3_BOTTLE_POS,
          hno3Bottle,
          0.088,
          activeX,
          H_HYDROLYZED,
          H_HNO3,
          0xfef3c7
        );
      } else if (p >= 0.72) {
        hno3Frac = 1.0;
        hno3Bottle.liq.scale.y = 0.084;
      }

      const swirl = smoothstep(0.68, 0.77, p) * (1.0 - smoothstep(0.84, 0.94, p));

      configureTube(activeTube, {
        plaque: hno3Frac > 0.02 ? 'neutralized' : 'alkylNaoh',
        lowerHeight: H_HYDROLYZED + hno3Frac * H_HNO3,
        lowerColor: _colClear,
        swirlOpacity: swirl,
        elapsed,
      });

      if (twoTube) {
        // Left reference tube: un-neutralized alkaline hydrolyzate
        configureTube(refTube, {
          plaque: 'alkylNaoh',
          lowerHeight: H_HYDROLYZED,
          lowerColor: _colClear,
        });
      }
      return;
    }

    // Scene 4: Precipitate formation — starts with Alkil-klorid + NaOH + HNO3 (0.072m) -> + AgNO3 (+0.016) -> 0.088m + curdy white AgCl↓
    naohBottle.liq.scale.y = 0.084;
    alkylBottle.liq.scale.y = 0.084;
    hno3Bottle.liq.scale.y = 0.084;

    let agFrac = 0;
    if (p >= 0.02 && p < 0.52) {
      agFrac = animatePipetteTransfer(
        (p - 0.02) / 0.50,
        AGNO3_BOTTLE_POS,
        agno3Bottle,
        0.088,
        activeX,
        H_NEUTRALIZED,
        H_AGNO3,
        0xe2e8f0
      );
    } else if (p >= 0.52) {
      agFrac = 1.0;
      agno3Bottle.liq.scale.y = 0.084;
    }

    if (twoTube) {
      // Left reference tube: clear neutralized solution before AgNO3
      configureTube(refTube, {
        plaque: 'neutralized',
        lowerHeight: H_NEUTRALIZED,
        lowerColor: _colClear,
      });
    }

    // Precipitation triggers cleanly right when the first AgNO3 drop touches the meniscus (agFrac > 0, p ~ 0.36)
    const turbOnset = smoothstep(0.35, 0.54, p);
    const settleProg = smoothstep(0.60, 0.98, p);

    const hazeStrength = turbOnset * (1.0 - settleProg * 0.58);
    _color.copy(_colClear).lerp(_colTurbidWhite, hazeStrength);

    const liqHeight = H_NEUTRALIZED + agFrac * H_AGNO3;
    configureTube(activeTube, {
      plaque: agFrac > 0.02 ? 'precipitate' : 'neutralized',
      lowerHeight: liqHeight,
      lowerColor: _color,
      lowerOpacity: 0.40 + hazeStrength * 0.26,
    });

    // Milky white cloud expanding from top meniscus downward, clearing gently from top as flocs settle
    const cloudActive = turbOnset * (1.0 - settleProg * 0.65);
    turbidityMesh.visible = cloudActive > 0.02;
    if (turbidityMesh.visible) {
      const colHeight = liqHeight - 0.006;
      turbidityMesh.scale.y = colHeight;
      turbidityMat.uniforms.uTime.value = elapsed;
      turbidityMat.uniforms.uTurbidity.value = cloudActive;
      turbidityMat.uniforms.uCloudBottom.value = 1.0 - smoothstep(0.35, 0.58, p);
      turbidityMat.uniforms.uCloudTop.value = 1.0 - settleProg * 0.50;
    }

    // Curdy white matte AgCl flocs nucleate, clump, and settle to the rounded bottom
    const flocVis = smoothstep(0.38, 0.54, p);
    flocInstanced.visible = flocVis > 0.02;
    microFlocInstanced.visible = flocVis > 0.02;

    if (flocInstanced.visible) {
      for (let i = 0; i < FLOC_COUNT; i++) {
        const f = flocSeeds[i];
        const localGrowth = clamp01((flocVis - f.delay * 0.5) / 0.55);
        const settleT = clamp01((settleProg - f.delay * 0.45) * f.speed);
        const easedSettle = settleT * settleT * (3 - 2 * settleT);

        const curY = THREE.MathUtils.lerp(f.startH, f.endH, easedSettle);
        const sway = (1.0 - easedSettle) * 0.0018;
        const x =
          Math.cos(f.angle + elapsed * 0.25 * (1.0 - easedSettle)) * f.rad +
          Math.sin(elapsed * 1.1 + i) * sway;
        const z =
          Math.sin(f.angle + elapsed * 0.25 * (1.0 - easedSettle)) * f.rad +
          Math.cos(elapsed * 0.9 + i) * sway;

        _pos.set(x, curY, z);
        _euler.set(
          f.rotX + elapsed * 0.15 * (1.0 - easedSettle),
          f.rotY + elapsed * 0.12 * (1.0 - easedSettle),
          f.rotZ
        );
        _quat.setFromEuler(_euler);
        const sc = localGrowth * (0.78 + 0.36 * easedSettle);
        _scale.set(f.sx * sc, f.sy * sc, f.sz * sc);
        _mat4.compose(_pos, _quat, _scale);
        flocInstanced.setMatrixAt(i, _mat4);
      }
      flocInstanced.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < MICRO_FLOC_COUNT; i++) {
        const m = microSeeds[i];
        const settleBias = settleProg * 0.65;
        const curY = THREE.MathUtils.lerp(m.yBase, 0.012 + (m.yBase - 0.016) * 0.35, settleBias);
        const x = Math.cos(m.angle + elapsed * 0.3 * m.drift) * m.rad;
        const z = Math.sin(m.angle + elapsed * 0.3 * m.drift) * m.rad;
        _pos.set(x, curY, z);
        _quat.identity();
        const sc = flocVis * m.scale * (1.0 - settleProg * 0.35);
        _scale.setScalar(sc);
        _mat4.compose(_pos, _quat, _scale);
        microFlocInstanced.setMatrixAt(i, _mat4);
      }
      microFlocInstanced.instanceMatrix.needsUpdate = true;
    }

    // Matte white curdy sediment mound accumulating at the rounded bottom
    const bedBuild = smoothstep(0.58, 0.98, p);
    sedimentGroup.visible = bedBuild > 0.02;
    if (sedimentGroup.visible) {
      const capFrac = clamp01(bedBuild / 0.45);
      const capRx = Math.sqrt(Math.max(0.04, 2 * capFrac - capFrac * capFrac));
      sedimentCap.scale.set(capRx, capFrac, capRx);

      const colFrac = clamp01((bedBuild - 0.30) / 0.70);
      sedimentCol.visible = colFrac > 0.01;
      sedimentCol.scale.set(1, colFrac, 1);
    }
  };

  const dispose = () => {
    for (const d of disposables) {
      d.dispose();
    }
  };

  return { group, update, dispose };
}
