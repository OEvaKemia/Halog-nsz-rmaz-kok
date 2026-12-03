import * as THREE from 'three';
import {
  createBeakerGraduationTexture,
  createChemicalLabelTexture,
  createContactShadowTexture,
  createEpoxyBenchTextures,
  createTileWallTextures,
  createWoodTexture,
  type BottleLabelConfig,
} from './textures';

export interface LabEnvironmentHandle {
  group: THREE.Group;
  dispose: () => void;
}

export function createLabEnvironment(
  isSoftwareGl: boolean,
  maxAnisotropy: number
): LabEnvironmentHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Shared PBR Materials
  const benchTex = createEpoxyBenchTextures(maxAnisotropy);
  track(benchTex.map);
  track(benchTex.roughnessMap);

  const benchMat = track(
    new THREE.MeshStandardMaterial({
      map: benchTex.map,
      roughnessMap: benchTex.roughnessMap,
      roughness: 0.42,
      metalness: 0.06,
      envMapIntensity: 0.7,
    })
  );

  const woodTex = createWoodTexture(maxAnisotropy, '#c89e70');
  track(woodTex);
  const birchWoodMat = track(
    new THREE.MeshStandardMaterial({
      map: woodTex,
      roughness: 0.62,
      metalness: 0.02,
    })
  );

  const tileTex = createTileWallTextures(maxAnisotropy);
  track(tileTex.map);
  track(tileTex.bumpMap);
  const tileWallMat = track(
    new THREE.MeshStandardMaterial({
      map: tileTex.map,
      bumpMap: tileTex.bumpMap,
      bumpScale: 0.004,
      roughness: 0.25,
      metalness: 0.02,
    })
  );

  const plasterWallMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.88,
      metalness: 0.0,
    })
  );

  const cabinetBodyMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.55,
      metalness: 0.1,
    })
  );

  const brushedSteelMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.28,
      metalness: 0.85,
      envMapIntensity: 1.0,
    })
  );

  const hoodFrameMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.42,
      metalness: 0.18,
    })
  );

  const darkTrimMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.5,
      metalness: 0.35,
    })
  );

  const brassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd4a448,
      roughness: 0.26,
      metalness: 0.9,
      envMapIntensity: 1.1,
    })
  );

  const glassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xf0f9ff,
      metalness: 0.0,
      roughness: 0.06,
      transmission: isSoftwareGl ? 0 : 0.92,
      transparent: true,
      opacity: isSoftwareGl ? 0.34 : 1.0,
      ior: 1.47,
      thickness: 0.018,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      depthWrite: false,
      envMapIntensity: 1.25,
    })
  );

  const amberGlassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x7c2d12,
      metalness: 0.04,
      roughness: 0.12,
      transmission: isSoftwareGl ? 0 : 0.42,
      transparent: isSoftwareGl,
      opacity: isSoftwareGl ? 0.92 : 1.0,
      ior: 1.52,
      thickness: 0.025,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.15,
    })
  );

  const clearLiquidMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xdbeafe,
      metalness: 0.0,
      roughness: 0.04,
      transmission: isSoftwareGl ? 0 : 0.85,
      transparent: true,
      opacity: isSoftwareGl ? 0.45 : 0.9,
      ior: 1.333,
      depthWrite: false,
    })
  );

  const contactShadowTex = track(createContactShadowTexture());
  const addContactShadow = (x: number, z: number, radiusX: number, radiusZ = radiusX) => {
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
    mesh.position.set(x, 0.001, z);
    mesh.renderOrder = 2;
    group.add(mesh);
  };

  // =========================================================================
  // 1. VALÓSÁGHŰ LABORASZTAL (Realistic Laboratory Workbench, top at y = 0)
  // =========================================================================
  const benchGeo = track(new THREE.BoxGeometry(3.6, 0.055, 1.55));
  const benchTop = new THREE.Mesh(benchGeo, benchMat);
  benchTop.position.set(0, -0.0275, -0.02);
  benchTop.receiveShadow = true;
  benchTop.castShadow = true;
  group.add(benchTop);

  // Subtle front oak/birch edge strip along bench
  const frontLipGeo = track(new THREE.BoxGeometry(3.6, 0.057, 0.024));
  const frontLip = new THREE.Mesh(frontLipGeo, birchWoodMat);
  frontLip.position.set(0, -0.0285, 0.755);
  frontLip.receiveShadow = true;
  group.add(frontLip);

  // Under-bench laboratory cabinetry
  const cabinetGeo = track(new THREE.BoxGeometry(3.46, 0.78, 1.36));
  const cabinet = new THREE.Mesh(cabinetGeo, cabinetBodyMat);
  cabinet.position.set(0, -0.445, -0.05);
  cabinet.receiveShadow = true;
  group.add(cabinet);

  // Drawer seam accents on front face
  for (let i = -2; i <= 2; i++) {
    const drawerGeo = track(new THREE.BoxGeometry(0.62, 0.16, 0.015));
    const drawer = new THREE.Mesh(drawerGeo, hoodFrameMat);
    drawer.position.set(i * 0.66, -0.17, 0.635);
    group.add(drawer);

    const handleGeo = track(new THREE.BoxGeometry(0.14, 0.014, 0.022));
    const handle = new THREE.Mesh(handleGeo, brushedSteelMat);
    handle.position.set(i * 0.66, -0.17, 0.648);
    group.add(handle);
  }

  // Lab Floor (far below bench so any wide camera tilt looks grounded)
  const floorGeo = track(new THREE.PlaneGeometry(14, 14));
  const floorMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xdbe2ea,
      roughness: 0.78,
      metalness: 0.02,
    })
  );
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.84;
  floor.receiveShadow = true;
  group.add(floor);

  // =========================================================================
  // 2. LABORATÓRIUMI FALAK, CSEMPE ÉS ABLAK (Lab Room & Natural Window)
  // =========================================================================
  const backTileGeo = track(new THREE.PlaneGeometry(5.6, 1.45));
  const backTiles = new THREE.Mesh(backTileGeo, tileWallMat);
  backTiles.position.set(0, 0.68, -0.80);
  backTiles.receiveShadow = true;
  group.add(backTiles);

  const upperBackWallGeo = track(new THREE.PlaneGeometry(8.0, 3.0));
  const upperBackWall = new THREE.Mesh(upperBackWallGeo, plasterWallMat);
  upperBackWall.position.set(0, 2.5, -0.81);
  upperBackWall.receiveShadow = true;
  group.add(upperBackWall);

  // Side walls to enclose room cleanly
  const rightWallGeo = track(new THREE.PlaneGeometry(8.0, 5.0));
  const rightWall = new THREE.Mesh(rightWallGeo, plasterWallMat);
  rightWall.rotation.y = -Math.PI / 2;
  rightWall.position.set(2.4, 1.4, 0.5);
  rightWall.receiveShadow = true;
  group.add(rightWall);

  // Left wall with daylight window
  const leftWallLower = new THREE.Mesh(
    track(new THREE.PlaneGeometry(8.0, 1.2)),
    plasterWallMat
  );
  leftWallLower.rotation.y = Math.PI / 2;
  leftWallLower.position.set(-2.35, -0.2, 0.5);
  group.add(leftWallLower);

  const windowGlowMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xf0f9ff,
    })
  );
  const windowPane = new THREE.Mesh(track(new THREE.PlaneGeometry(2.6, 1.6)), windowGlowMat);
  windowPane.rotation.y = Math.PI / 2;
  windowPane.position.set(-2.36, 1.2, -0.1);
  group.add(windowPane);

  // Window mullions
  for (const zOff of [-0.95, 0.0, 0.95]) {
    const mullion = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.04, 1.65, 0.045)),
      hoodFrameMat
    );
    mullion.position.set(-2.33, 1.2, zOff - 0.1);
    group.add(mullion);
  }

  // Reagent shelf on rear wall (right of fume hood)
  const shelfGeo = track(new THREE.BoxGeometry(1.38, 0.026, 0.22));
  const shelf = new THREE.Mesh(shelfGeo, birchWoodMat);
  shelf.position.set(0.68, 0.44, -0.68);
  shelf.castShadow = true;
  shelf.receiveShadow = true;
  group.add(shelf);

  for (const bx of [0.15, 1.2]) {
    const bracket = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.025, 0.12, 0.19)),
      brushedSteelMat
    );
    bracket.position.set(bx, 0.37, -0.69);
    group.add(bracket);
  }

  // =========================================================================
  // 3. ELSZÍVÓFÜLKE (Realistic Fume Hood on rear-left of bench)
  // =========================================================================
  const hoodGroup = new THREE.Group();
  hoodGroup.position.set(-1.05, 0, -0.44);

  // Hood stainless base deck (sits slightly above benchtop)
  const hoodDeck = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.06, 0.022, 0.64)),
    brushedSteelMat
  );
  hoodDeck.position.set(0, 0.011, 0);
  hoodDeck.receiveShadow = true;
  hoodGroup.add(hoodDeck);

  // Left & Right side housings
  for (const sx of [-0.50, 0.50]) {
    const sideWall = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.06, 0.98, 0.64)),
      hoodFrameMat
    );
    sideWall.position.set(sx, 0.49, 0);
    sideWall.castShadow = true;
    sideWall.receiveShadow = true;
    hoodGroup.add(sideWall);
  }

  // Rear interior baffle & back panel
  const hoodBack = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.94, 0.98, 0.04)),
    hoodFrameMat
  );
  hoodBack.position.set(0, 0.49, -0.30);
  hoodBack.receiveShadow = true;
  hoodGroup.add(hoodBack);

  const baffle = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.90, 0.72, 0.018)),
    brushedSteelMat
  );
  baffle.position.set(0, 0.44, -0.24);
  baffle.receiveShadow = true;
  hoodGroup.add(baffle);

  // Exhaust slots on baffle
  for (const sy of [0.22, 0.66]) {
    const slot = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.76, 0.032, 0.022)),
      darkTrimMat
    );
    slot.position.set(0, sy, -0.238);
    hoodGroup.add(slot);
  }

  // Top canopy & fascia with airflow control faceplate
  const canopy = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.06, 0.20, 0.66)),
    hoodFrameMat
  );
  canopy.position.set(0, 0.88, 0.01);
  canopy.castShadow = true;
  hoodGroup.add(canopy);

  // Exhaust duct pipe rising to ceiling
  const duct = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.11, 0.11, 0.9, 24)),
    brushedSteelMat
  );
  duct.position.set(0, 1.42, -0.10);
  hoodGroup.add(duct);

  // Hood control panel strip on right front pillar
  const ctrlPanel = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.052, 0.18, 0.018)),
    darkTrimMat
  );
  ctrlPanel.position.set(0.50, 0.68, 0.322);
  hoodGroup.add(ctrlPanel);

  // Interior overhead hood light strip
  const hoodLightStrip = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.74, 0.015, 0.06)),
    track(new THREE.MeshBasicMaterial({ color: 0xffffff }))
  );
  hoodLightStrip.position.set(0, 0.775, 0.02);
  hoodGroup.add(hoodLightStrip);

  // Transparent sliding glass sash
  const sashGlass = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.92, 0.42, 0.010)),
    glassMat
  );
  sashGlass.position.set(0, 0.56, 0.285);
  sashGlass.renderOrder = 8;
  hoodGroup.add(sashGlass);

  // Sash bottom aluminum grip bar
  const sashGrip = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.94, 0.024, 0.026)),
    brushedSteelMat
  );
  sashGrip.position.set(0, 0.35, 0.29);
  hoodGroup.add(sashGrip);

  group.add(hoodGroup);

  // =========================================================================
  // 4. GÁZCSAP ÉS GÁZCSŐ (Bench Gas Turret & Rubber Tubing)
  // =========================================================================
  const turretGroup = new THREE.Group();
  turretGroup.position.set(-0.34, 0, -0.48);

  const turretBase = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.024, 0.032, 0.025, 20)),
    brassMat
  );
  turretBase.position.y = 0.0125;
  turretGroup.add(turretBase);

  const turretStem = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.012, 0.014, 0.075, 16)),
    brassMat
  );
  turretStem.position.y = 0.06;
  turretGroup.add(turretStem);

  const nozzle = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.007, 0.010, 0.045, 12)),
    brassMat
  );
  nozzle.rotation.x = Math.PI / 2;
  nozzle.position.set(0, 0.078, 0.028);
  turretGroup.add(nozzle);

  const valveHandle = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.042, 0.014, 0.014)),
    track(new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.4 }))
  );
  valveHandle.position.set(0, 0.102, 0);
  turretGroup.add(valveHandle);
  group.add(turretGroup);

  // Rubber gas hose running cleanly from gas turret to burner base (at x=-0.16, z=-0.02)
  const hoseCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.34, 0.075, -0.43),
    new THREE.Vector3(-0.36, 0.014, -0.28),
    new THREE.Vector3(-0.33, 0.012, -0.10),
    new THREE.Vector3(-0.23, 0.016, -0.02),
  ]);
  const hoseGeo = track(new THREE.TubeGeometry(hoseCurve, 32, 0.0075, 12, false));
  const hoseMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.78,
      metalness: 0.05,
    })
  );
  const hoseMesh = new THREE.Mesh(hoseGeo, hoseMat);
  hoseMesh.castShadow = true;
  group.add(hoseMesh);

  // =========================================================================
  // 5. KÉMCSŐÁLLVÁNY KÉMCSÖVEKKEL (Test Tube Rack + 5 Borosilicate Test Tubes)
  // =========================================================================
  const rackGroup = new THREE.Group();
  rackGroup.position.set(0.74, 0, -0.26);
  rackGroup.rotation.y = -0.22;

  // Rack bottom base
  const rackBase = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.32, 0.016, 0.088)),
    birchWoodMat
  );
  rackBase.position.y = 0.008;
  rackBase.castShadow = true;
  rackBase.receiveShadow = true;
  rackGroup.add(rackBase);

  // Rack top bar
  const rackTop = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.32, 0.014, 0.082)),
    birchWoodMat
  );
  rackTop.position.y = 0.115;
  rackTop.castShadow = true;
  rackGroup.add(rackTop);

  // Side vertical posts
  for (const px of [-0.145, 0.145]) {
    const post = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.008, 0.008, 0.11, 14)),
      brushedSteelMat
    );
    post.position.set(px, 0.062, 0);
    post.castShadow = true;
    rackGroup.add(post);
  }

  // Test tube Lathe profile
  const tubePts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.008, 0.002),
    new THREE.Vector2(0.0125, 0.012),
    new THREE.Vector2(0.0125, 0.155),
    new THREE.Vector2(0.0155, 0.160),
    new THREE.Vector2(0.0135, 0.161),
    new THREE.Vector2(0.0112, 0.155),
    new THREE.Vector2(0.0112, 0.012),
    new THREE.Vector2(0.0, 0.003),
  ];
  const tubeGeo = track(new THREE.LatheGeometry(tubePts, 24));

  for (let i = 0; i < 5; i++) {
    const tx = -0.10 + i * 0.05;
    const tube = new THREE.Mesh(tubeGeo, glassMat);
    tube.position.set(tx, 0.018, 0);
    tube.renderOrder = 6;
    rackGroup.add(tube);

    // Subtle dark hole collar on top bar
    const collar = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.0135, 0.002, 8, 20)),
      darkTrimMat
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.set(tx, 0.122, 0);
    rackGroup.add(collar);

    // Fill 2 of the tubes with clear aqueous solution
    if (i === 1 || i === 3) {
      const liqH = i === 1 ? 0.065 : 0.085;
      const liqGeo = track(new THREE.CylinderGeometry(0.0108, 0.0108, liqH, 18));
      const liqMesh = new THREE.Mesh(liqGeo, clearLiquidMat);
      liqMesh.position.set(tx, 0.025 + liqH * 0.5, 0);
      liqMesh.renderOrder = 5;
      rackGroup.add(liqMesh);
    }
  }
  addContactShadow(0.74, -0.26, 0.20, 0.09);
  group.add(rackGroup);

  // =========================================================================
  // 6. ÜVEGBŐL KÉSZÜLT LABORATÓRIUMI ESZKÖZÖK (Beaker, Erlenmeyer Flask, Rod)
  // =========================================================================
  // 6a. Graduated 150 ml Borosilicate Beaker with clear water + stirring rod
  const beakerGroup = new THREE.Group();
  beakerGroup.position.set(0.56, 0, 0.14);

  const beakerPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.036, 0.0),
    new THREE.Vector2(0.040, 0.006),
    new THREE.Vector2(0.040, 0.105),
    new THREE.Vector2(0.044, 0.110),
    new THREE.Vector2(0.042, 0.111),
    new THREE.Vector2(0.038, 0.104),
    new THREE.Vector2(0.038, 0.005),
    new THREE.Vector2(0.0, 0.004),
  ];
  const beakerGeo = track(new THREE.LatheGeometry(beakerPts, 32));
  const beakerMesh = new THREE.Mesh(beakerGeo, glassMat);
  beakerMesh.renderOrder = 7;
  beakerGroup.add(beakerMesh);

  // Crisp graduation label overlay
  const gradTex = track(createBeakerGraduationTexture(maxAnisotropy));
  const gradGeo = track(
    new THREE.CylinderGeometry(0.0404, 0.0404, 0.082, 28, 1, true, -Math.PI * 0.45, Math.PI * 0.9)
  );
  const gradMat = track(
    new THREE.MeshBasicMaterial({
      map: gradTex,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const gradMesh = new THREE.Mesh(gradGeo, gradMat);
  gradMesh.position.y = 0.056;
  gradMesh.rotation.y = 0.2;
  gradMesh.renderOrder = 8;
  beakerGroup.add(gradMesh);

  // Liquid inside beaker
  const beakerLiq = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.037, 0.037, 0.055, 24)),
    clearLiquidMat
  );
  beakerLiq.position.y = 0.032;
  beakerLiq.renderOrder = 5;
  beakerGroup.add(beakerLiq);

  // Glass stirring rod leaning inside beaker
  const rodGeo = track(new THREE.CylinderGeometry(0.0026, 0.0026, 0.16, 12));
  const rodMesh = new THREE.Mesh(rodGeo, glassMat);
  rodMesh.position.set(0.008, 0.075, 0);
  rodMesh.rotation.z = -0.32;
  rodMesh.renderOrder = 6;
  beakerGroup.add(rodMesh);

  addContactShadow(0.56, 0.14, 0.065);
  group.add(beakerGroup);

  // 6b. 250 ml Erlenmeyer Flask
  const flaskGroup = new THREE.Group();
  flaskGroup.position.set(0.84, 0, 0.06);

  const flaskPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.042, 0.0),
    new THREE.Vector2(0.048, 0.008),
    new THREE.Vector2(0.020, 0.095),
    new THREE.Vector2(0.017, 0.135),
    new THREE.Vector2(0.021, 0.140),
    new THREE.Vector2(0.019, 0.141),
    new THREE.Vector2(0.015, 0.135),
    new THREE.Vector2(0.018, 0.095),
    new THREE.Vector2(0.044, 0.008),
    new THREE.Vector2(0.0, 0.004),
  ];
  const flaskGeo = track(new THREE.LatheGeometry(flaskPts, 32));
  const flaskMesh = new THREE.Mesh(flaskGeo, glassMat);
  flaskMesh.renderOrder = 7;
  flaskGroup.add(flaskMesh);
  addContactShadow(0.84, 0.06, 0.07);
  group.add(flaskGroup);

  // =========================================================================
  // 7. VEGYSZERES ÜVEGEK A POLCON (Stock Reagent Bottles with Labels)
  // =========================================================================
  const createReagentBottle = (
    x: number,
    y: number,
    z: number,
    rotY: number,
    amber: boolean,
    labelCfg: BottleLabelConfig,
    capColor: number,
    scale = 1
  ) => {
    const bGroup = new THREE.Group();
    bGroup.position.set(x, y, z);
    bGroup.rotation.y = rotY;
    bGroup.scale.setScalar(scale);

    const bodyPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.036, 0.0),
      new THREE.Vector2(0.038, 0.006),
      new THREE.Vector2(0.038, 0.105),
      new THREE.Vector2(0.020, 0.132),
      new THREE.Vector2(0.020, 0.150),
      new THREE.Vector2(0.0, 0.150),
    ];
    const bodyGeo = track(new THREE.LatheGeometry(bodyPts, 28));
    const bodyMesh = new THREE.Mesh(bodyGeo, amber ? amberGlassMat : glassMat);
    bodyMesh.castShadow = true;
    bGroup.add(bodyMesh);

    const capMesh = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.023, 0.023, 0.024, 24)),
      track(new THREE.MeshStandardMaterial({ color: capColor, roughness: 0.42, metalness: 0.08 }))
    );
    capMesh.position.y = 0.152;
    capMesh.castShadow = true;
    bGroup.add(capMesh);

    const labelTex = track(createChemicalLabelTexture(labelCfg, maxAnisotropy));
    const labelGeo = track(
      new THREE.CylinderGeometry(0.0386, 0.0386, 0.062, 24, 1, true, -Math.PI * 0.44, Math.PI * 0.88)
    );
    const labelMat = track(
      new THREE.MeshStandardMaterial({
        map: labelTex,
        roughness: 0.72,
        metalness: 0.0,
      })
    );
    const labelMesh = new THREE.Mesh(labelGeo, labelMat);
    labelMesh.position.y = 0.056;
    bGroup.add(labelMesh);

    group.add(bGroup);
  };

  createReagentBottle(
    0.26,
    0.453,
    -0.67,
    0.08,
    false,
    {
      title: 'Sósav',
      formula: 'HCl (cc.)',
      subtitle: 'M = 36,46 g/mol · 37%',
      accentColor: '#dc2626',
      hazardExclamation: true,
    },
    0xdc2626,
    0.96
  );

  createReagentBottle(
    0.48,
    0.453,
    -0.67,
    -0.05,
    true,
    {
      title: 'Ezüst-nitrát',
      formula: 'AgNO₃ (aq)',
      subtitle: 'c = 0,1 mol/dm³',
      accentColor: '#2563eb',
      hazardExclamation: true,
    },
    0x1d4ed8,
    0.92
  );

  createReagentBottle(
    0.70,
    0.453,
    -0.67,
    0.04,
    false,
    {
      title: 'Etanol',
      formula: 'C₂H₅OH',
      subtitle: 'M = 46,07 g/mol · 96%',
      accentColor: '#0284c7',
      hazardExclamation: true,
    },
    0x0f172a,
    0.95
  );

  createReagentBottle(
    0.92,
    0.453,
    -0.67,
    -0.12,
    false,
    {
      title: 'Desztillált víz',
      formula: 'H₂O',
      subtitle: 'M = 18,02 g/mol',
      accentColor: '#0ea5e9',
    },
    0x0284c7,
    1.0
  );

  const dispose = () => {
    for (const d of disposables) {
      d.dispose();
    }
  };

  return { group, dispose };
}
