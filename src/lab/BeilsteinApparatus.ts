import * as THREE from 'three';
import { createCopperWireMaterial } from './copperWireMaterial';
import { createFlameRig, type FlameRig } from './flameShader';
import {
  createChemicalLabelTexture,
  createContactShadowTexture,
  createSamplePlateLabelTexture,
  createWoodTexture,
} from './textures';
import type { SampleMode } from '../types/lab';

export interface BeilsteinApparatusHandle {
  group: THREE.Group;
  update: (
    elapsed: number,
    progress: number,
    sampleMode: SampleMode,
    compareWithControl: boolean
  ) => void;
  dispose: () => void;
}

const _tipPos = new THREE.Vector3();
const _holderPos = new THREE.Vector3();
const _targetDir = new THREE.Vector3();
const _ctrlTipPos = new THREE.Vector3();
const _ctrlHolderPos = new THREE.Vector3();

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function createHelicalCopperWireGeometry(): THREE.TubeGeometry {
  const points: THREE.Vector3[] = [];
  // Straight shank from 0.0 to 0.095
  for (let i = 0; i <= 10; i++) {
    points.push(new THREE.Vector3((i / 10) * 0.095, 0, 0));
  }
  // 3-turn tight spiral loop from 0.095 to 0.145 (classic Beilstein wire loop)
  const turns = 3.0;
  const steps = 42;
  for (let i = 1; i <= steps; i++) {
    const u = i / steps;
    const angle = u * turns * Math.PI * 2;
    const radius = 0.0072 * Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.5) * (1 - u * 0.25);
    const x = 0.095 + u * 0.052;
    const y = Math.sin(angle) * radius;
    const z = Math.cos(angle) * radius - radius * 0.2;
    points.push(new THREE.Vector3(x, y, z));
  }
  const curve = new THREE.CatmullRomCurve3(points);
  return new THREE.TubeGeometry(curve, 72, 0.0017, 10, false);
}

export function createBeilsteinApparatus(
  isSoftwareGl: boolean,
  maxAnisotropy: number
): BeilsteinApparatusHandle {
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

  const brassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd4a448,
      roughness: 0.26,
      metalness: 0.9,
      envMapIntensity: 1.15,
    })
  );

  const chromeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xdbe2ea,
      roughness: 0.20,
      metalness: 0.92,
      envMapIntensity: 1.2,
    })
  );

  const woodTex = track(createWoodTexture(maxAnisotropy, '#9a6842'));
  const woodHandleMat = track(
    new THREE.MeshStandardMaterial({
      map: woodTex,
      roughness: 0.65,
      metalness: 0.05,
    })
  );

  const ceramicMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.22,
      metalness: 0.02,
    })
  );

  const amberBottleMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x7c2d12,
      metalness: 0.04,
      roughness: 0.10,
      transmission: isSoftwareGl ? 0 : 0.45,
      transparent: isSoftwareGl,
      opacity: isSoftwareGl ? 0.92 : 1.0,
      ior: 1.52,
      thickness: 0.025,
      clearcoat: 1.0,
      envMapIntensity: 1.2,
    })
  );

  const pvcPorcelainMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xdbe3ec,
      roughness: 0.26,
      metalness: 0.03,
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
        opacity: 0.46,
      })
    );
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.0012, z);
    mesh.renderOrder = 2;
    parent.add(mesh);
  };

  // Helper: Build a multi-part Bunsen burner (height to nozzle rim = 0.165 m)
  const buildBunsenBurner = (seed: number): { burnerGroup: THREE.Group; flame: FlameRig } => {
    const burnerGroup = new THREE.Group();

    // 1. Heavy stepped cast-iron base
    const baseLower = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.056, 0.062, 0.014, 32)),
      castIronMat
    );
    baseLower.position.y = 0.007;
    baseLower.castShadow = true;
    baseLower.receiveShadow = true;
    burnerGroup.add(baseLower);

    const baseUpper = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.032, 0.050, 0.014, 32)),
      castIronMat
    );
    baseUpper.position.y = 0.021;
    baseUpper.castShadow = true;
    burnerGroup.add(baseUpper);

    // 2. Brass gas inlet side barb (pointing -X toward gas hose)
    const inletStem = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.006, 0.007, 0.042, 16)),
      brassMat
    );
    inletStem.rotation.z = Math.PI / 2;
    inletStem.position.set(-0.046, 0.016, 0);
    burnerGroup.add(inletStem);

    // 3. Brass air-regulator collar
    const collar = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.0155, 0.0155, 0.028, 24)),
      brassMat
    );
    collar.position.y = 0.042;
    collar.castShadow = true;
    burnerGroup.add(collar);

    // Air intake slot cutouts (dark inner core visual)
    const airSlot = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.0158, 0.0158, 0.012, 20, 1, true, 0.3, 0.9)),
      castIronMat
    );
    airSlot.position.y = 0.042;
    burnerGroup.add(airSlot);

    // 4. Brushed chrome/steel mixing barrel tube
    const barrel = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.0115, 0.0128, 0.108, 24)),
      chromeMat
    );
    barrel.position.y = 0.110;
    barrel.castShadow = true;
    burnerGroup.add(barrel);

    // 5. Nozzle crown rim
    const nozzleRim = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.0112, 0.0018, 12, 24)),
      brassMat
    );
    nozzleRim.rotation.x = Math.PI / 2;
    nozzleRim.position.y = 0.164;
    burnerGroup.add(nozzleRim);

    // Inner dark bore
    const bore = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.0095, 0.0095, 0.006, 20)),
      castIronMat
    );
    bore.position.y = 0.162;
    burnerGroup.add(bore);

    addContactShadow(burnerGroup, 0, 0, 0.08);

    // Attach flame rig right at nozzle tip
    const flame = createFlameRig(seed);
    flame.group.position.set(0, 0.165, 0);
    burnerGroup.add(flame.group);

    return { burnerGroup, flame };
  };

  // =========================================================================
  // 1. PRIMARY BUNSEN BURNER (at x = -0.14, z = -0.02)
  // =========================================================================
  const BURNER_X = -0.14;
  const BURNER_Z = -0.02;
  const { burnerGroup: primaryBurner, flame: primaryFlame } = buildBunsenBurner(1.0);
  primaryBurner.position.set(BURNER_X, 0, BURNER_Z);
  group.add(primaryBurner);

  // =========================================================================
  // 2. RETORT STAND + ARTICULATED COPPER WIRE HOLDER & HELICAL COPPER WIRE
  // =========================================================================
  const standGroup = new THREE.Group();
  standGroup.position.set(0.06, 0, -0.24);

  const standPlate = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.15, 0.014, 0.11)),
    castIronMat
  );
  standPlate.position.y = 0.007;
  standPlate.castShadow = true;
  standPlate.receiveShadow = true;
  standGroup.add(standPlate);

  const standRod = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.0065, 0.0065, 0.42, 16)),
    chromeMat
  );
  standRod.position.set(0, 0.22, -0.025);
  standRod.castShadow = true;
  standGroup.add(standRod);

  // Bosshead clamp sliding vertically with arm
  const clampGroup = new THREE.Group();
  clampGroup.position.set(0, 0.28, -0.025);
  const bosshead = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.026, 0.028, 0.026)),
    castIronMat
  );
  clampGroup.add(bosshead);
  const thumbscrew = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.004, 0.004, 0.024, 12)),
    brassMat
  );
  thumbscrew.rotation.z = Math.PI / 2;
  thumbscrew.position.x = 0.018;
  clampGroup.add(thumbscrew);
  standGroup.add(clampGroup);

  addContactShadow(standGroup, 0, 0, 0.11, 0.08);
  group.add(standGroup);

  // Articulated wire holder assembly (world space pivot at handle rear, pointing +X toward tip)
  const wireHandleAssembly = new THREE.Group();

  // Insulated wooden handle (-0.11 to 0.0 in local X)
  const woodHandle = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.0072, 0.0082, 0.115, 18)),
    woodHandleMat
  );
  woodHandle.rotation.z = Math.PI / 2;
  woodHandle.position.x = -0.065;
  woodHandle.castShadow = true;
  wireHandleAssembly.add(woodHandle);

  // Brass ferrule chuck holding the wire
  const chuck = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.0055, 0.0072, 0.022, 16)),
    brassMat
  );
  chuck.rotation.z = Math.PI / 2;
  chuck.position.x = -0.004;
  chuck.castShadow = true;
  wireHandleAssembly.add(chuck);

  // Helical copper wire (0.0 to ~0.147 in local X)
  const wireGeo = track(createHelicalCopperWireGeometry());
  const copperHandle = createCopperWireMaterial();
  track(copperHandle.material);
  const copperWireMesh = new THREE.Mesh(wireGeo, copperHandle.material);
  copperWireMesh.castShadow = true;
  wireHandleAssembly.add(copperWireMesh);

  // Subtle virtual liquid sample droplet sheen dot on coil ONLY when dipped in liquid chloroform
  const dropletGeo = track(new THREE.SphereGeometry(0.0034, 12, 10));
  const dropletMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      roughness: 0.05,
      metalness: 0.0,
      transparent: true,
      opacity: 0.72,
      clearcoat: 1.0,
    })
  );
  const sampleDroplet = new THREE.Mesh(dropletGeo, dropletMat);
  sampleDroplet.position.set(0.125, -0.003, 0);
  sampleDroplet.visible = false;
  wireHandleAssembly.add(sampleDroplet);

  // Tiny solid white PVC trace adhering to the hot coil ONLY after touching the solid PVC foil
  const pvcTraceGeo = track(new THREE.BoxGeometry(0.0044, 0.0022, 0.0034));
  const pvcTraceMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.48,
      metalness: 0.0,
    })
  );
  const pvcSolidTrace = new THREE.Mesh(pvcTraceGeo, pvcTraceMat);
  pvcSolidTrace.position.set(0.126, -0.0022, 0.001);
  pvcSolidTrace.rotation.set(0.2, 0.4, 0.15);
  pvcSolidTrace.visible = false;
  wireHandleAssembly.add(pvcSolidTrace);

  group.add(wireHandleAssembly);

  // =========================================================================
  // 3. KLOROFORM ZÁRT VEGYSZERES ÜVEG + VIRTUÁLIS MINTATÁLKA
  // =========================================================================
  const CHCL3_BOTTLE_X = 0.31;
  const CHCL3_BOTTLE_Z = 0.18;

  const chloroformGroup = new THREE.Group();
  chloroformGroup.position.set(CHCL3_BOTTLE_X, 0, CHCL3_BOTTLE_Z);
  chloroformGroup.rotation.y = -0.35;

  const bottlePts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.036, 0.0),
    new THREE.Vector2(0.039, 0.007),
    new THREE.Vector2(0.039, 0.105),
    new THREE.Vector2(0.020, 0.134),
    new THREE.Vector2(0.020, 0.152),
    new THREE.Vector2(0.0, 0.152),
  ];
  const bottleMesh = new THREE.Mesh(track(new THREE.LatheGeometry(bottlePts, 32)), amberBottleMat);
  bottleMesh.castShadow = true;
  chloroformGroup.add(bottleMesh);

  // Sealed phenolic black screw cap
  const sealedCap = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.0235, 0.0235, 0.025, 24)),
    castIronMat
  );
  sealedCap.position.y = 0.155;
  sealedCap.castShadow = true;
  chloroformGroup.add(sealedCap);

  // Tamper-evident neck band
  const neckRing = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.0225, 0.0225, 0.006, 24)),
    track(new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.45 }))
  );
  neckRing.position.y = 0.141;
  chloroformGroup.add(neckRing);

  const chcl3LabelTex = track(
    createChemicalLabelTexture(
      {
        title: 'Kloroform',
        formula: 'CHCl₃',
        subtitle: 'M = 119,38 g/mol',
        accentColor: '#0284c7',
        hazardHealth: true,
        hazardExclamation: true,
      },
      maxAnisotropy
    )
  );
  const chcl3LabelGeo = track(
    new THREE.CylinderGeometry(0.0396, 0.0396, 0.064, 28, 1, true, -Math.PI * 0.46, Math.PI * 0.92)
  );
  const chcl3LabelMesh = new THREE.Mesh(
    chcl3LabelGeo,
    track(new THREE.MeshStandardMaterial({ map: chcl3LabelTex, roughness: 0.7 }))
  );
  chcl3LabelMesh.position.y = 0.056;
  chloroformGroup.add(chcl3LabelMesh);

  addContactShadow(chloroformGroup, 0, 0, 0.065);
  group.add(chloroformGroup);

  // Virtual Chloroform sample dish right next to the sealed bottle
  const CHCL3_DISH_X = 0.16;
  const CHCL3_DISH_Z = 0.22;
  const dishGroup = new THREE.Group();
  dishGroup.position.set(CHCL3_DISH_X, 0, CHCL3_DISH_Z);

  const dishPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.028, 0.0),
    new THREE.Vector2(0.036, 0.012),
    new THREE.Vector2(0.033, 0.014),
    new THREE.Vector2(0.024, 0.005),
    new THREE.Vector2(0.0, 0.004),
  ];
  const dishMesh = new THREE.Mesh(track(new THREE.LatheGeometry(dishPts, 28)), ceramicMat);
  dishMesh.castShadow = true;
  dishMesh.receiveShadow = true;
  dishGroup.add(dishMesh);

  const dishLiquid = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.024, 0.021, 0.003, 24)),
    track(
      new THREE.MeshPhysicalMaterial({
        color: 0xe0f2fe,
        roughness: 0.04,
        transmission: isSoftwareGl ? 0 : 0.92,
        transparent: true,
        opacity: isSoftwareGl ? 0.55 : 0.95,
        ior: 1.446,
      })
    )
  );
  dishLiquid.position.y = 0.006;
  dishGroup.add(dishLiquid);

  // Bench plaque in front of virtual chloroform sample
  const chcl3PlaqueTex = track(
    createSamplePlateLabelTexture('Kloroform (CHCl₃)', 'virtuális minta', maxAnisotropy)
  );
  const chcl3Plaque = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.11, 0.004, 0.036)),
    track(new THREE.MeshStandardMaterial({ map: chcl3PlaqueTex, roughness: 0.65 }))
  );
  chcl3Plaque.position.set(0.04, 0.002, 0.062);
  chcl3Plaque.receiveShadow = true;
  dishGroup.add(chcl3Plaque);

  addContactShadow(dishGroup, 0, 0, 0.055);
  group.add(dishGroup);

  // =========================================================================
  // 4. PVC-MINTA (Fehér szilárd PVC-fólia egy porcelántálkában)
  // =========================================================================
  const PVC_X = 0.16;
  const PVC_Z = 0.02;
  const pvcGroup = new THREE.Group();
  pvcGroup.position.set(PVC_X, 0, PVC_Z);

  // Dry porcelain dish (porcelántálka)
  const pvcDishPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.032, 0.0),
    new THREE.Vector2(0.043, 0.015),
    new THREE.Vector2(0.045, 0.018),
    new THREE.Vector2(0.041, 0.019),
    new THREE.Vector2(0.038, 0.015),
    new THREE.Vector2(0.028, 0.006),
    new THREE.Vector2(0.0, 0.005),
  ];
  const pvcDishMesh = new THREE.Mesh(
    track(new THREE.LatheGeometry(pvcDishPts, 32)),
    pvcPorcelainMat
  );
  pvcDishMesh.castShadow = true;
  pvcDishMesh.receiveShadow = true;
  pvcGroup.add(pvcDishMesh);

  // White solid PVC foil material (crisp opaque white flexible plastic sheen)
  const pvcFoilMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.30,
      metalness: 0.02,
      clearcoat: 0.28,
      clearcoatRoughness: 0.35,
    })
  );

  // Main curved white PVC foil sheet inside the porcelain dish
  const foilGeo = track(new THREE.BoxGeometry(0.048, 0.0014, 0.028, 14, 1, 6));
  const foilPos = foilGeo.attributes.position;
  for (let i = 0; i < foilPos.count; i++) {
    const fx = foilPos.getX(i);
    const fz = foilPos.getZ(i);
    // Gentle natural foil curl along edges so it clearly reads as flexible solid plastic foil
    const curl = Math.pow(fx / 0.024, 2) * 0.0045 + Math.sin(fz * 80) * 0.0008;
    foilPos.setY(i, foilPos.getY(i) + curl);
  }
  foilGeo.computeVertexNormals();

  const pvcFoilSheet = new THREE.Mesh(foilGeo, pvcFoilMat);
  pvcFoilSheet.position.set(0, 0.0085, 0);
  pvcFoilSheet.rotation.y = 0.22;
  pvcFoilSheet.castShadow = true;
  pvcFoilSheet.receiveShadow = true;
  pvcGroup.add(pvcFoilSheet);

  // Second smaller cut strip of white PVC foil resting diagonally across the main foil
  const foilStripGeo = track(new THREE.BoxGeometry(0.028, 0.0013, 0.014, 8, 1, 4));
  const stripPos = foilStripGeo.attributes.position;
  for (let i = 0; i < stripPos.count; i++) {
    const sx = stripPos.getX(i);
    stripPos.setY(i, stripPos.getY(i) + Math.pow(sx / 0.014, 2) * 0.0028);
  }
  foilStripGeo.computeVertexNormals();

  const pvcFoilStrip = new THREE.Mesh(foilStripGeo, pvcFoilMat);
  pvcFoilStrip.position.set(0.004, 0.0112, -0.002);
  pvcFoilStrip.rotation.set(0.06, -0.58, -0.04);
  pvcFoilStrip.castShadow = true;
  pvcFoilStrip.receiveShadow = true;
  pvcGroup.add(pvcFoilStrip);

  // Bench plaque in front of PVC sample
  const pvcPlaqueTex = track(
    createSamplePlateLabelTexture('PVC-minta', 'szilárd fólia · (C₂H₃Cl)ₙ', maxAnisotropy)
  );
  const pvcPlaque = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.115, 0.004, 0.036)),
    track(new THREE.MeshStandardMaterial({ map: pvcPlaqueTex, roughness: 0.65 }))
  );
  pvcPlaque.position.set(0, 0.002, 0.072);
  pvcPlaque.receiveShadow = true;
  pvcGroup.add(pvcPlaque);

  addContactShadow(pvcGroup, 0, 0, 0.075);
  group.add(pvcGroup);

  // =========================================================================
  // 5. COMPARISON REFERENCE BURNER (Side-by-side Negative Control)
  // =========================================================================
  const compareGroup = new THREE.Group();
  const CTRL_BURNER_X = -0.42;
  const CTRL_BURNER_Z = -0.02;
  const { burnerGroup: ctrlBurner, flame: ctrlFlame } = buildBunsenBurner(4.7);
  ctrlBurner.position.set(CTRL_BURNER_X, 0, CTRL_BURNER_Z);
  compareGroup.add(ctrlBurner);

  // Reference copper wire on small holder
  const ctrlWireAssembly = new THREE.Group();
  const ctrlWoodHandle = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.007, 0.008, 0.11, 16)),
    woodHandleMat
  );
  ctrlWoodHandle.rotation.z = Math.PI / 2;
  ctrlWoodHandle.position.x = -0.062;
  ctrlWireAssembly.add(ctrlWoodHandle);

  const ctrlCopperHandle = createCopperWireMaterial();
  track(ctrlCopperHandle.material);
  const ctrlWireMesh = new THREE.Mesh(wireGeo, ctrlCopperHandle.material);
  ctrlWireAssembly.add(ctrlWireMesh);
  compareGroup.add(ctrlWireAssembly);

  // Crisp plaque on bench marking reference vs active
  const ctrlPlaqueTex = track(
    createSamplePlateLabelTexture('Negatív kontroll', 'minta nélkül', maxAnisotropy)
  );
  const ctrlPlaque = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.115, 0.004, 0.036)),
    track(new THREE.MeshStandardMaterial({ map: ctrlPlaqueTex, roughness: 0.65 }))
  );
  ctrlPlaque.position.set(CTRL_BURNER_X, 0.002, 0.095);
  compareGroup.add(ctrlPlaque);

  compareGroup.visible = false;
  group.add(compareGroup);

  // =========================================================================
  // 6. KINEMATIC & CHEMICAL PHENOMENON INTERPOLATION
  // =========================================================================
  const REST_TIP = new THREE.Vector3(0.02, 0.24, 0.11);
  const FLAME_TIP = new THREE.Vector3(BURNER_X, 0.285, BURNER_Z);
  const CTRL_COOL_TIP = new THREE.Vector3(0.02, 0.24, 0.09);

  // Chloroform: clear liquid immersion inside porcelain dish
  const CHCL3_HOVER_TIP = new THREE.Vector3(CHCL3_DISH_X, 0.036, CHCL3_DISH_Z);
  const CHCL3_DIP_TIP = new THREE.Vector3(CHCL3_DISH_X, 0.0095, CHCL3_DISH_Z);

  // PVC: hot oxidized wire touches top surface of solid white PVC foil (no liquid immersion)
  const PVC_HOVER_TIP = new THREE.Vector3(PVC_X, 0.036, PVC_Z);
  const PVC_TOUCH_TIP = new THREE.Vector3(PVC_X, 0.0155, PVC_Z);

  const update = (
    elapsed: number,
    progress: number,
    sampleMode: SampleMode,
    compareWithControl: boolean
  ) => {
    const p = Math.max(0, Math.min(1, progress));

    // Determine active wire tip position along timeline
    if (p < 0.14) {
      // Phase 1: Pure metallic copper inspection
      _tipPos.copy(REST_TIP);
    } else if (p < 0.21) {
      // Move into flame
      const u = smoothstep(0.14, 0.21, p);
      _tipPos.lerpVectors(REST_TIP, FLAME_TIP, u);
      _tipPos.y += Math.sin(u * Math.PI) * 0.04;
    } else if (p < 0.39) {
      // Phase 2: Heating inside flame -> CuO black oxide forms
      _tipPos.copy(FLAME_TIP);
    } else if (p < 0.47) {
      // Move out toward sample station (distinct per sample)
      const u = smoothstep(0.39, 0.47, p);
      const hoverTarget =
        sampleMode === 'chloroform'
          ? CHCL3_HOVER_TIP
          : sampleMode === 'pvc'
            ? PVC_HOVER_TIP
            : CTRL_COOL_TIP;
      _tipPos.lerpVectors(FLAME_TIP, hoverTarget, u);
      _tipPos.y += Math.sin(u * Math.PI) * 0.08;
    } else if (p < 0.60) {
      // Phase 3: Distinct demonstration per state of matter
      if (sampleMode === 'control') {
        _tipPos.copy(CTRL_COOL_TIP);
      } else if (sampleMode === 'chloroform') {
        // Liquid immersion: hover -> dip down into liquid -> hold submerged -> lift out
        if (p < 0.51) {
          const u = smoothstep(0.47, 0.51, p);
          _tipPos.lerpVectors(CHCL3_HOVER_TIP, CHCL3_DIP_TIP, u);
        } else if (p < 0.56) {
          _tipPos.copy(CHCL3_DIP_TIP);
        } else {
          const u = smoothstep(0.56, 0.60, p);
          _tipPos.lerpVectors(CHCL3_DIP_TIP, CHCL3_HOVER_TIP, u);
        }
      } else {
        // Solid PVC foil: gentle surface contact on top of dry white foil (no dipping into liquid)
        if (p < 0.51) {
          const u = smoothstep(0.47, 0.51, p);
          _tipPos.lerpVectors(PVC_HOVER_TIP, PVC_TOUCH_TIP, u);
        } else if (p < 0.56) {
          _tipPos.copy(PVC_TOUCH_TIP);
        } else {
          const u = smoothstep(0.56, 0.60, p);
          _tipPos.lerpVectors(PVC_TOUCH_TIP, PVC_HOVER_TIP, u);
        }
      }
    } else if (p < 0.67) {
      // Move back into burner flame
      const u = smoothstep(0.60, 0.67, p);
      const from =
        sampleMode === 'chloroform'
          ? CHCL3_HOVER_TIP
          : sampleMode === 'pvc'
            ? PVC_HOVER_TIP
            : CTRL_COOL_TIP;
      _tipPos.lerpVectors(from, FLAME_TIP, u);
      _tipPos.y += Math.sin(u * Math.PI) * 0.09;
    } else {
      // Phase 4: Flame observation (hold steady inside flame through 1.0 for close-up inspection)
      _tipPos.copy(FLAME_TIP);
    }

    // Position handle rear smoothly behind/right of tip so clamp & rod align naturally
    _holderPos.set(_tipPos.x + 0.125, _tipPos.y + 0.032, _tipPos.z - 0.035);
    wireHandleAssembly.position.copy(_holderPos);

    // Orient wire assembly so local +X point (0.128, 0, 0) aims directly at _tipPos
    _targetDir.subVectors(_tipPos, _holderPos).normalize();
    const yaw = Math.atan2(-_targetDir.z, _targetDir.x);
    const pitch = Math.asin(Math.max(-0.95, Math.min(0.95, _targetDir.y)));
    wireHandleAssembly.rotation.set(0, yaw, pitch, 'YXZ');

    // Sync bosshead clamp height visually
    clampGroup.position.y = THREE.MathUtils.clamp(_holderPos.y, 0.14, 0.38);

    // Copper oxidation state: builds up during Phase 2 heating (0.24 -> 0.38) and persists afterwards
    const oxideAmount = smoothstep(0.23, 0.37, p);

    // Incandescent thermal glow while inside the hot flame (for PVC, slight residual warmth during solid foil touch)
    const heatPhase1 = smoothstep(0.19, 0.25, p) * (1.0 - smoothstep(0.38, 0.44, p));
    const pvcWarmTouch =
      sampleMode === 'pvc'
        ? smoothstep(0.38, 0.43, p) * (1.0 - smoothstep(0.49, 0.56, p)) * 0.25
        : 0.0;
    const heatPhase2 = smoothstep(0.65, 0.71, p);
    const heatGlow = Math.max(heatPhase1, pvcWarmTouch, heatPhase2) * 0.85;

    // Distinct sample attachment visuals:
    // - Chloroform: liquid droplet + wet sheen on wire
    // - PVC: tiny solid white plastic trace on wire, NO liquid droplet and NO wet sheen
    const hasSample = sampleMode !== 'control';
    const sampleWindow = smoothstep(0.52, 0.56, p) * (1.0 - smoothstep(0.68, 0.74, p));
    const liquidSheen = sampleMode === 'chloroform' ? sampleWindow : 0.0;
    sampleDroplet.visible = sampleMode === 'chloroform' && sampleWindow > 0.15;
    pvcSolidTrace.visible = sampleMode === 'pvc' && sampleWindow > 0.15;

    copperHandle.updateState(oxideAmount, heatGlow, liquidSheen);

    // Positive Beilstein green/blue-green flame coloration ONLY during Phase 4 when halogen sample is in flame
    const halogenStrength = hasSample ? smoothstep(0.66, 0.73, p) : 0;

    // Wire height normalized inside flame (nozzle at 0.165, flame height 0.28)
    const wireHeightNorm = THREE.MathUtils.clamp((_tipPos.y - 0.165) / 0.28, 0.15, 0.85);
    primaryFlame.update(elapsed, halogenStrength, wireHeightNorm);

    // Comparison control burner (always Negative Control: natural blue flame, no halogen)
    const showCompare = compareWithControl && sampleMode !== 'control';
    compareGroup.visible = showCompare;
    if (showCompare) {
      ctrlFlame.update(elapsed, 0.0, 0.42);
      // Sync reference wire entering/exiting its flame without sample
      const ctrlInFlame =
        (p >= 0.18 && p <= 0.41) || (p >= 0.65 && p <= 0.96);
      const ctrlTargetX = ctrlInFlame ? CTRL_BURNER_X : CTRL_BURNER_X + 0.08;
      const ctrlTargetY = ctrlInFlame ? 0.285 : 0.24;
      const ctrlTargetZ = ctrlInFlame ? CTRL_BURNER_Z : 0.08;
      _ctrlTipPos.set(ctrlTargetX, ctrlTargetY, ctrlTargetZ);
      _ctrlHolderPos.set(ctrlTargetX - 0.115, ctrlTargetY + 0.025, ctrlTargetZ - 0.03);
      ctrlWireAssembly.position.copy(_ctrlHolderPos);
      _targetDir.subVectors(_ctrlTipPos, _ctrlHolderPos).normalize();
      ctrlWireAssembly.rotation.set(
        0,
        Math.atan2(-_targetDir.z, _targetDir.x),
        Math.asin(Math.max(-0.95, Math.min(0.95, _targetDir.y))),
        'YXZ'
      );
      ctrlCopperHandle.updateState(oxideAmount, heatGlow, 0);
    }
  };

  const dispose = () => {
    primaryFlame.dispose();
    ctrlFlame.dispose();
    for (const d of disposables) {
      d.dispose();
    }
  };

  return { group, update, dispose };
}
