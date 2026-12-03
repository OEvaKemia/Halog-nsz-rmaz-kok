import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createBeilsteinApparatus } from './BeilsteinApparatus';
import { computeDensityAutoCamera, createDensityApparatus } from './DensityApparatus';
import {
  computeHydrolysisAutoCamera,
  createHydrolysisApparatus,
  getHydrolysisActiveTubeX,
  HYDRO_RACK_X,
  HYDRO_RACK_Z,
  isHydrolysisTwoTubeMode,
} from './HydrolysisApparatus';
import { createLabEnvironment } from './LabEnvironment';
import { computePvcAutoCamera, createPvcApparatus } from './PvcApparatus';
import type {
  CameraPresetId,
  DensityCameraPresetId,
  DensitySceneId,
  ExperimentId,
  HydrolysisCameraPresetId,
  HydrolysisSceneId,
  PvcCameraPresetId,
  PvcSceneId,
  SampleMode,
} from '../types/lab';

export interface SceneControllerCallbacks {
  onProgressChange: (progress: number) => void;
  onPlaybackEnd: () => void;
  onContextLost: (lost: boolean) => void;
  onManualCameraOverride?: () => void;
}

const CYCLE_DURATION_BEILSTEIN_SEC = 14.0;
const CYCLE_DURATION_DENSITY_SEC = 22.0;
const CYCLE_DURATION_PVC_SEC = 20.0;
const CYCLE_DURATION_HYDROLYSIS_SEC = 24.0;

const _desiredCamPos = new THREE.Vector3();
const _desiredTarget = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export class LabSceneController {
  private container: HTMLElement;
  private callbacks: SceneControllerCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private pmremTexture: THREE.Texture;
  private labEnv: ReturnType<typeof createLabEnvironment>;
  private apparatus: ReturnType<typeof createBeilsteinApparatus>;
  private densityApparatus: ReturnType<typeof createDensityApparatus>;
  private pvcApparatus: ReturnType<typeof createPvcApparatus>;
  private hydrolysisApparatus: ReturnType<typeof createHydrolysisApparatus>;
  private resizeObserver: ResizeObserver;

  private clock = new THREE.Clock();
  private elapsed = 0;
  private frameId = 0;
  private disposed = false;

  // Live reactive state mirrored from React without recreating scene
  private inStartScreen = true;
  private activeExperiment: ExperimentId | null = null;
  private sampleMode: SampleMode = 'chloroform';
  private compareWithControl = false;
  private densitySceneId: DensitySceneId = 'two-liquids';
  private densityCompareInitialFinal = false;
  private pvcSceneId: PvcSceneId = 'initial-state';
  private pvcCompareInitialFinal = false;
  private hydrolysisSceneId: HydrolysisSceneId = 'reagents';
  private hydrolysisCompareInitialFinal = false;
  private isPlaying = false;
  private progress = 0.04;

  // Camera transition state
  private transitioningCamera = false;
  private activePreset: CameraPresetId = 'overview';
  private densityCameraPreset: DensityCameraPresetId | null = 'auto';
  private pvcCameraPreset: PvcCameraPresetId | null = 'auto';
  private hydrolysisCameraPreset: HydrolysisCameraPresetId | null = 'auto';

  constructor(container: HTMLElement, callbacks: SceneControllerCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 240);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    // WebGL context loss safety
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xeef2f6);
    this.scene.fog = new THREE.Fog(0xeef2f6, 3.8, 9.5);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.pmremTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.pmremTexture;
    pmremGenerator.dispose();

    // Camera
    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.04, 25);
    this.camera.position.set(0.42, 0.62, 1.38);

    // OrbitControls (touch & mouse enabled)
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(-0.05, 0.22, -0.04);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 0.19;
    this.controls.maxDistance = 2.6;
    this.controls.minPolarAngle = 0.14;
    this.controls.maxPolarAngle = Math.PI * 0.49;
    this.controls.minAzimuthAngle = -Math.PI * 0.58;
    this.controls.maxAzimuthAngle = Math.PI * 0.58;
    this.controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };
    this.controls.addEventListener('start', () => {
      // Immediately yield camera control to the student on drag/pinch
      this.transitioningCamera = false;
      if (this.activeExperiment === 'density-solubility' && this.densityCameraPreset !== null) {
        this.densityCameraPreset = null;
        this.callbacks.onManualCameraOverride?.();
      } else if (this.activeExperiment === 'pvc-pyrolysis' && this.pvcCameraPreset !== null) {
        this.pvcCameraPreset = null;
        this.callbacks.onManualCameraOverride?.();
      } else if (
        this.activeExperiment === 'alkyl-halide-hydrolysis' &&
        this.hydrolysisCameraPreset !== null
      ) {
        this.hydrolysisCameraPreset = null;
        this.callbacks.onManualCameraOverride?.();
      }
    });
    this.controls.update();

    // Lighting rig: warm natural window key light + cool hemisphere fill + rear rim
    const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0x94a3b8, 0.85);
    this.scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.45);
    keyLight.position.set(-2.0, 2.8, 1.9);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 8.0;
    keyLight.shadow.camera.left = -1.7;
    keyLight.shadow.camera.right = 1.7;
    keyLight.shadow.camera.top = 1.5;
    keyLight.shadow.camera.bottom = -1.5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.018;
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xe0f2fe, 0.48);
    fillLight.position.set(1.9, 1.8, 1.5);
    this.scene.add(fillLight);

    const maxAnisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.labEnv = createLabEnvironment(this.isSoftwareGl, maxAnisotropy);
    this.scene.add(this.labEnv.group);

    this.apparatus = createBeilsteinApparatus(this.isSoftwareGl, maxAnisotropy);
    this.scene.add(this.apparatus.group);

    this.densityApparatus = createDensityApparatus(this.isSoftwareGl, maxAnisotropy);
    this.densityApparatus.group.visible = false;
    this.scene.add(this.densityApparatus.group);

    this.pvcApparatus = createPvcApparatus(this.isSoftwareGl, maxAnisotropy);
    this.pvcApparatus.group.visible = false;
    this.scene.add(this.pvcApparatus.group);

    this.hydrolysisApparatus = createHydrolysisApparatus(this.isSoftwareGl, maxAnisotropy);
    this.hydrolysisApparatus.group.visible = false;
    this.scene.add(this.hydrolysisApparatus.group);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.startLoop();
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onContextLost(true);
  };

  private handleContextRestored = () => {
    this.callbacks.onContextLost(false);
  };

  private updateApparatusVisibility() {
    const showDensity = !this.inStartScreen && this.activeExperiment === 'density-solubility';
    const showPvc = !this.inStartScreen && this.activeExperiment === 'pvc-pyrolysis';
    const showHydrolysis =
      !this.inStartScreen && this.activeExperiment === 'alkyl-halide-hydrolysis';
    this.densityApparatus.group.visible = showDensity;
    this.pvcApparatus.group.visible = showPvc;
    this.hydrolysisApparatus.group.visible = showHydrolysis;
    this.apparatus.group.visible = !showDensity && !showPvc && !showHydrolysis;
  }

  public setInStartScreen(inStart: boolean) {
    if (this.inStartScreen === inStart) return;
    this.inStartScreen = inStart;
    this.updateApparatusVisibility();
    if (!inStart) {
      this.transitioningCamera = true;
    } else {
      this.transitioningCamera = false;
    }
  }

  public syncState(params: {
    activeExperiment: ExperimentId | null;
    sampleMode: SampleMode;
    compareWithControl: boolean;
    densitySceneId: DensitySceneId;
    densityCompareInitialFinal: boolean;
    pvcSceneId: PvcSceneId;
    pvcCompareInitialFinal: boolean;
    hydrolysisSceneId: HydrolysisSceneId;
    hydrolysisCompareInitialFinal: boolean;
    isPlaying: boolean;
    progress: number;
  }) {
    const expChanged = this.activeExperiment !== params.activeExperiment;
    const compareChanged = this.compareWithControl !== params.compareWithControl;
    const densityCompareChanged =
      this.densityCompareInitialFinal !== params.densityCompareInitialFinal;
    const hydrolysisCompareChanged =
      this.hydrolysisCompareInitialFinal !== params.hydrolysisCompareInitialFinal;

    this.activeExperiment = params.activeExperiment;
    this.sampleMode = params.sampleMode;
    this.compareWithControl = params.compareWithControl;
    this.densitySceneId = params.densitySceneId;
    this.densityCompareInitialFinal = params.densityCompareInitialFinal;
    this.pvcSceneId = params.pvcSceneId;
    this.pvcCompareInitialFinal = params.pvcCompareInitialFinal;
    this.hydrolysisSceneId = params.hydrolysisSceneId;
    this.hydrolysisCompareInitialFinal = params.hydrolysisCompareInitialFinal;
    this.isPlaying = params.isPlaying;
    this.progress = params.progress;

    this.updateApparatusVisibility();

    if (expChanged && params.activeExperiment !== null) {
      this.transitioningCamera = true;
    }
    if (compareChanged && this.activeExperiment === 'beilstein' && this.activePreset === 'flame') {
      this.transitioningCamera = true;
    }
    if (
      densityCompareChanged &&
      this.activeExperiment === 'density-solubility' &&
      (this.densityCameraPreset === 'interface' || this.densityCameraPreset === 'tubes')
    ) {
      this.transitioningCamera = true;
    }
    if (
      hydrolysisCompareChanged &&
      this.activeExperiment === 'alkyl-halide-hydrolysis' &&
      (this.hydrolysisCameraPreset === 'precipitate' || this.hydrolysisCameraPreset === 'tubes')
    ) {
      this.transitioningCamera = true;
    }
  }

  public setCameraPreset(preset: CameraPresetId) {
    this.activePreset = preset;
    this.transitioningCamera = true;
  }

  public setDensityCameraPreset(preset: DensityCameraPresetId | null) {
    this.densityCameraPreset = preset;
    if (preset !== null) {
      this.transitioningCamera = true;
    }
  }

  public setPvcCameraPreset(preset: PvcCameraPresetId | null) {
    this.pvcCameraPreset = preset;
    if (preset !== null) {
      this.transitioningCamera = true;
    }
  }

  public setHydrolysisCameraPreset(preset: HydrolysisCameraPresetId | null) {
    this.hydrolysisCameraPreset = preset;
    if (preset !== null) {
      this.transitioningCamera = true;
    }
  }

  private computePresetVectors() {
    // Slightly widen distance on narrow/portrait aspect ratios so nothing clips
    const aspectBoost = this.camera.aspect < 1.15 ? 1.24 : 1.0;

    if (this.activeExperiment === 'density-solubility') {
      if (this.densityCameraPreset === 'auto' || this.densityCameraPreset === null) {
        computeDensityAutoCamera(
          this.progress,
          this.densitySceneId,
          this.densityCompareInitialFinal,
          this.camera.aspect,
          _desiredTarget,
          _desiredCamPos
        );
        return;
      }

      if (this.densityCameraPreset === 'tubes') {
        _desiredTarget.set(-0.05, 0.11, 0.04);
        _desiredCamPos.set(-0.02, 0.19, 0.44 * aspectBoost);
        return;
      }

      if (this.densityCameraPreset === 'interface') {
        const shifted =
          this.densityCompareInitialFinal && this.densitySceneId !== 'two-liquids';
        const targetX = shifted ? 0.035 : -0.05;
        _desiredTarget.set(targetX, 0.081, 0.04);
        _desiredCamPos.set(targetX + 0.04, 0.115, 0.26 * aspectBoost);
        return;
      }

      if (this.densityCameraPreset === 'reagents') {
        _desiredTarget.set(0.25, 0.08, 0.09);
        _desiredCamPos.set(0.24, 0.27, 0.56 * aspectBoost);
        return;
      }

      // 'overview' for Experiment 02
      _desiredTarget.set(0.01, 0.11, 0.08);
      _desiredCamPos.set(0.14, 0.42, 0.88 * aspectBoost);
      return;
    }

    if (this.activeExperiment === 'pvc-pyrolysis') {
      if (this.pvcCameraPreset === 'auto' || this.pvcCameraPreset === null) {
        computePvcAutoCamera(
          this.progress,
          this.pvcSceneId,
          this.pvcCompareInitialFinal,
          this.camera.aspect,
          _desiredTarget,
          _desiredCamPos
        );
        return;
      }

      if (this.pvcCameraPreset === 'pvc-flame') {
        _desiredTarget.set(-1.10, 0.205, -0.39);
        _desiredCamPos.set(-1.01, 0.25, -0.04);
      } else if (this.pvcCameraPreset === 'litmus') {
        _desiredTarget.set(-0.88, 0.238, -0.42);
        _desiredCamPos.set(-0.88, 0.256, -0.15);
      } else if (this.pvcCameraPreset === 'residue') {
        _desiredTarget.set(-0.98, 0.048, -0.24);
        _desiredCamPos.set(-0.98, 0.195, -0.01);
      } else {
        // 'overview' inside fume hood (looks cleanly beneath glass sash bar)
        _desiredTarget.set(-0.98, 0.17, -0.39);
        _desiredCamPos.set(-0.93, 0.265, 0.10);
      }

      if (this.camera.aspect < 1.15) {
        const pull = this.camera.aspect < 0.75 ? 1.44 : 1.24;
        _desiredCamPos.sub(_desiredTarget).multiplyScalar(pull).add(_desiredTarget);
        if (_desiredCamPos.z < -0.08) {
          _desiredCamPos.y = Math.min(_desiredCamPos.y, 0.305);
        }
      }
      return;
    }

    if (this.activeExperiment === 'alkyl-halide-hydrolysis') {
      if (this.hydrolysisCameraPreset === 'auto' || this.hydrolysisCameraPreset === null) {
        computeHydrolysisAutoCamera(
          this.progress,
          this.hydrolysisSceneId,
          this.hydrolysisCompareInitialFinal,
          this.camera.aspect,
          _desiredTarget,
          _desiredCamPos
        );
        return;
      }

      if (this.hydrolysisCameraPreset === 'tubes') {
        const twoTube = isHydrolysisTwoTubeMode(
          this.hydrolysisSceneId,
          this.hydrolysisCompareInitialFinal
        );
        _desiredTarget.set(HYDRO_RACK_X, 0.088, HYDRO_RACK_Z);
        _desiredCamPos.set(
          HYDRO_RACK_X + 0.02,
          0.165,
          HYDRO_RACK_Z + (twoTube ? 0.36 : 0.30) * aspectBoost
        );
        return;
      }

      if (this.hydrolysisCameraPreset === 'precipitate') {
        const activeX = getHydrolysisActiveTubeX(
          this.hydrolysisSceneId,
          this.hydrolysisCompareInitialFinal
        );
        _desiredTarget.set(activeX, 0.062, HYDRO_RACK_Z);
        _desiredCamPos.set(activeX + 0.02, 0.115, HYDRO_RACK_Z + 0.21 * aspectBoost);
        return;
      }

      if (this.hydrolysisCameraPreset === 'reagents') {
        _desiredTarget.set(0.26, 0.095, 0.06);
        _desiredCamPos.set(0.26, 0.26, 0.06 + 0.48 * aspectBoost);
        return;
      }

      // 'overview' for Experiment 04
      _desiredTarget.set(0.08, 0.10, 0.06);
      _desiredCamPos.set(0.12, 0.36, 0.06 + 0.78 * aspectBoost);
      return;
    }

    if (this.activePreset === 'flame') {
      const compareShift =
        this.compareWithControl && this.sampleMode !== 'control' ? -0.14 : 0;
      _desiredTarget.set(-0.14 + compareShift, 0.27, -0.02);
      _desiredCamPos.set(
        0.02 + compareShift * 0.85,
        0.34,
        0.48 * aspectBoost * (compareShift !== 0 ? 1.25 : 1.0)
      );
      return;
    }

    if (this.activePreset === 'wire') {
      // Focus directly on where the copper spiral currently is (in air vs in flame vs sample)
      const p = this.progress;
      if (p >= 0.18 && p <= 0.41) {
        _desiredTarget.set(-0.14, 0.285, -0.02);
        _desiredCamPos.set(0.06, 0.34, 0.25 * aspectBoost);
      } else if (p >= 0.65) {
        _desiredTarget.set(-0.14, 0.285, -0.02);
        _desiredCamPos.set(0.06, 0.34, 0.26 * aspectBoost);
      } else if (p >= 0.45 && p <= 0.62 && this.sampleMode !== 'control') {
        const zOff = this.sampleMode === 'chloroform' ? 0.22 : 0.02;
        _desiredTarget.set(0.16, 0.03, zOff);
        _desiredCamPos.set(0.28, 0.16, zOff + 0.26 * aspectBoost);
      } else {
        _desiredTarget.set(0.02, 0.24, 0.10);
        _desiredCamPos.set(0.16, 0.31, 0.34 * aspectBoost);
      }
      return;
    }

    if (this.activePreset === 'samples') {
      _desiredTarget.set(0.21, 0.06, 0.12);
      _desiredCamPos.set(0.32, 0.30, 0.56 * aspectBoost);
      return;
    }

    // 'overview'
    _desiredTarget.set(0.02, 0.17, 0.02);
    _desiredCamPos.set(0.26, 0.52, 1.12 * aspectBoost);
  }

  private handleResize() {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop() {
    const tick = () => {
      if (this.disposed) return;

      const delta = Math.min(this.clock.getDelta(), 0.05);
      this.elapsed += delta;

      if (this.inStartScreen) {
        // Gentle scenic drift behind the start screen
        const angle = Math.sin(this.elapsed * 0.22) * 0.22;
        this.camera.position.set(Math.sin(angle) * 1.25 + 0.15, 0.56, Math.cos(angle) * 1.25);
        this.controls.target.set(-0.08, 0.22, -0.05);
        this.controls.update();
        this.apparatus.update(this.elapsed, 0.04, 'chloroform', false);
      } else {
        if (this.isPlaying) {
          const cycleDuration =
            this.activeExperiment === 'density-solubility'
              ? CYCLE_DURATION_DENSITY_SEC
              : this.activeExperiment === 'pvc-pyrolysis'
                ? CYCLE_DURATION_PVC_SEC
                : this.activeExperiment === 'alkyl-halide-hydrolysis'
                  ? CYCLE_DURATION_HYDROLYSIS_SEC
                  : CYCLE_DURATION_BEILSTEIN_SEC;
          this.progress += delta / cycleDuration;
          if (this.progress >= 1.0) {
            this.progress = 1.0;
            this.isPlaying = false;
            this.callbacks.onProgressChange(1.0);
            this.callbacks.onPlaybackEnd();
          } else {
            this.callbacks.onProgressChange(this.progress);
          }
        }

        const autoDensityTracking =
          this.activeExperiment === 'density-solubility' &&
          this.densityCameraPreset === 'auto';
        const autoPvcTracking =
          this.activeExperiment === 'pvc-pyrolysis' &&
          this.pvcCameraPreset === 'auto';
        const autoHydrolysisTracking =
          this.activeExperiment === 'alkyl-halide-hydrolysis' &&
          this.hydrolysisCameraPreset === 'auto';
        const autoTracking =
          autoDensityTracking || autoPvcTracking || autoHydrolysisTracking;

        if (this.transitioningCamera || autoTracking) {
          this.computePresetVectors();
          const lambda = autoTracking
            ? this.isSoftwareGl
              ? 12
              : 4.2
            : this.isSoftwareGl
              ? 18
              : 6.5;
          this.camera.position.x = THREE.MathUtils.damp(
            this.camera.position.x,
            _desiredCamPos.x,
            lambda,
            delta
          );
          this.camera.position.y = THREE.MathUtils.damp(
            this.camera.position.y,
            _desiredCamPos.y,
            lambda,
            delta
          );
          this.camera.position.z = THREE.MathUtils.damp(
            this.camera.position.z,
            _desiredCamPos.z,
            lambda,
            delta
          );
          this.controls.target.x = THREE.MathUtils.damp(
            this.controls.target.x,
            _desiredTarget.x,
            lambda,
            delta
          );
          this.controls.target.y = THREE.MathUtils.damp(
            this.controls.target.y,
            _desiredTarget.y,
            lambda,
            delta
          );
          this.controls.target.z = THREE.MathUtils.damp(
            this.controls.target.z,
            _desiredTarget.z,
            lambda,
            delta
          );

          if (
            !autoTracking &&
            this.camera.position.distanceToSquared(_desiredCamPos) < 0.00008 &&
            this.controls.target.distanceToSquared(_desiredTarget) < 0.00008
          ) {
            this.transitioningCamera = false;
          }
        }

        this.controls.update();
        if (this.activeExperiment === 'density-solubility') {
          this.densityApparatus.update(
            this.elapsed,
            this.progress,
            this.densitySceneId,
            this.densityCompareInitialFinal
          );
        } else if (this.activeExperiment === 'pvc-pyrolysis') {
          this.pvcApparatus.update(
            this.elapsed,
            this.progress,
            this.pvcSceneId,
            this.pvcCompareInitialFinal
          );
        } else if (this.activeExperiment === 'alkyl-halide-hydrolysis') {
          this.hydrolysisApparatus.update(
            this.elapsed,
            this.progress,
            this.hydrolysisSceneId,
            this.hydrolysisCompareInitialFinal
          );
        } else {
          this.apparatus.update(
            this.elapsed,
            this.progress,
            this.sampleMode,
            this.compareWithControl
          );
        }
      }

      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(tick, 16);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener(
      'webglcontextrestored',
      this.handleContextRestored
    );
    this.controls.dispose();
    this.labEnv.dispose();
    this.apparatus.dispose();
    this.densityApparatus.dispose();
    this.pvcApparatus.dispose();
    this.hydrolysisApparatus.dispose();
    this.pmremTexture.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
