import { useEffect, useRef, useState } from 'react';
import { LabSceneController } from '../lab/LabSceneController';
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

interface LabViewportProps {
  inStartScreen: boolean;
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
  cameraPreset: CameraPresetId;
  densityCameraPreset: DensityCameraPresetId | null;
  pvcCameraPreset: PvcCameraPresetId | null;
  hydrolysisCameraPreset: HydrolysisCameraPresetId | null;
  cameraPresetTick: number;
  onProgressFromScene: (progress: number) => void;
  onPlaybackEnd: () => void;
  onManualCameraOverride?: () => void;
}

export function LabViewport({
  inStartScreen,
  activeExperiment,
  sampleMode,
  compareWithControl,
  densitySceneId,
  densityCompareInitialFinal,
  pvcSceneId,
  pvcCompareInitialFinal,
  hydrolysisSceneId,
  hydrolysisCompareInitialFinal,
  isPlaying,
  progress,
  cameraPreset,
  densityCameraPreset,
  pvcCameraPreset,
  hydrolysisCameraPreset,
  cameraPresetTick,
  onProgressFromScene,
  onPlaybackEnd,
  onManualCameraOverride,
}: LabViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<LabSceneController | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const callbacksRef = useRef({ onProgressFromScene, onPlaybackEnd, onManualCameraOverride });
  callbacksRef.current = { onProgressFromScene, onPlaybackEnd, onManualCameraOverride };

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const ctrl = new LabSceneController(el, {
      onProgressChange: (p) => callbacksRef.current.onProgressFromScene(p),
      onPlaybackEnd: () => callbacksRef.current.onPlaybackEnd(),
      onContextLost: (lost) => setContextLost(lost),
      onManualCameraOverride: () => callbacksRef.current.onManualCameraOverride?.(),
    });
    controllerRef.current = ctrl;

    return () => {
      ctrl.dispose();
      controllerRef.current = null;
    };
  }, []);

  useEffect(() => {
    controllerRef.current?.setInStartScreen(inStartScreen);
  }, [inStartScreen]);

  useEffect(() => {
    controllerRef.current?.syncState({
      activeExperiment,
      sampleMode,
      compareWithControl,
      densitySceneId,
      densityCompareInitialFinal,
      pvcSceneId,
      pvcCompareInitialFinal,
      hydrolysisSceneId,
      hydrolysisCompareInitialFinal,
      isPlaying,
      progress,
    });
  }, [
    activeExperiment,
    sampleMode,
    compareWithControl,
    densitySceneId,
    densityCompareInitialFinal,
    pvcSceneId,
    pvcCompareInitialFinal,
    hydrolysisSceneId,
    hydrolysisCompareInitialFinal,
    isPlaying,
    progress,
  ]);

  useEffect(() => {
    if (!inStartScreen) {
      if (activeExperiment === 'density-solubility') {
        controllerRef.current?.setDensityCameraPreset(densityCameraPreset);
      } else if (activeExperiment === 'pvc-pyrolysis') {
        controllerRef.current?.setPvcCameraPreset(pvcCameraPreset);
      } else if (activeExperiment === 'alkyl-halide-hydrolysis') {
        controllerRef.current?.setHydrolysisCameraPreset(hydrolysisCameraPreset);
      } else {
        controllerRef.current?.setCameraPreset(cameraPreset);
      }
    }
  }, [
    activeExperiment,
    cameraPreset,
    densityCameraPreset,
    pvcCameraPreset,
    hydrolysisCameraPreset,
    cameraPresetTick,
    inStartScreen,
  ]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-slate-100">
      <div ref={mountRef} className="w-full h-full" />
      {contextLost && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-100/95 p-6 text-center">
          <div className="max-w-md bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
            <h2 className="text-base font-semibold text-slate-900">
              A 3D megjelenítés ideiglenesen megszakadt
            </h2>
            <p className="text-sm text-slate-600 mt-2">
              A böngésző grafikus környezete újratöltésre vár. Frissítsd az oldalt a
              laboratórium folytatásához.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
