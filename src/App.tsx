/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useState } from 'react';
import { DensityControlsHUD } from './components/DensityControlsHUD';
import { HydrolysisControlsHUD } from './components/HydrolysisControlsHUD';
import { LabControlsHUD } from './components/LabControlsHUD';
import { LabViewport } from './components/LabViewport';
import { PvcControlsHUD } from './components/PvcControlsHUD';
import { StartScreen } from './components/StartScreen';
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
} from './types/lab';

export default function App() {
  const [activeExperiment, setActiveExperiment] = useState<ExperimentId | null>(null);

  // Experiment 01 (Beilstein) state
  const [sampleMode, setSampleMode] = useState<SampleMode>('chloroform');
  const [compareWithControl, setCompareWithControl] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('overview');

  // Experiment 02 (Density & Solubility) state
  const [densitySceneId, setDensitySceneId] = useState<DensitySceneId>('two-liquids');
  const [densityCompareInitialFinal, setDensityCompareInitialFinal] = useState(false);
  const [densityCameraPreset, setDensityCameraPreset] =
    useState<DensityCameraPresetId | null>('auto');

  // Experiment 03 (PVC Pyrolysis) state
  const [pvcSceneId, setPvcSceneId] = useState<PvcSceneId>('initial-state');
  const [pvcCompareInitialFinal, setPvcCompareInitialFinal] = useState(false);
  const [pvcCameraPreset, setPvcCameraPreset] = useState<PvcCameraPresetId | null>('auto');

  // Experiment 04 (Alkyl Halide Hydrolysis) state
  const [hydrolysisSceneId, setHydrolysisSceneId] = useState<HydrolysisSceneId>('reagents');
  const [hydrolysisCompareInitialFinal, setHydrolysisCompareInitialFinal] = useState(false);
  const [hydrolysisCameraPreset, setHydrolysisCameraPreset] =
    useState<HydrolysisCameraPresetId | null>('auto');

  // Shared timeline & camera tick state
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0.0);
  const [cameraPresetTick, setCameraPresetTick] = useState(0);

  const handleSelectExperiment = useCallback((id: ExperimentId) => {
    setActiveExperiment(id);
    if (id === 'beilstein') {
      setSampleMode('chloroform');
      setCompareWithControl(false);
      setCameraPreset('overview');
    } else if (id === 'density-solubility') {
      setDensitySceneId('two-liquids');
      setDensityCompareInitialFinal(false);
      setDensityCameraPreset('auto');
    } else if (id === 'pvc-pyrolysis') {
      setPvcSceneId('initial-state');
      setPvcCompareInitialFinal(false);
      setPvcCameraPreset('auto');
    } else {
      setHydrolysisSceneId('reagents');
      setHydrolysisCompareInitialFinal(false);
      setHydrolysisCameraPreset('auto');
    }
    setProgress(0.0);
    setIsPlaying(true);
    setCameraPresetTick((t) => t + 1);
  }, []);

  const handleBackToStart = useCallback(() => {
    setIsPlaying(false);
    setActiveExperiment(null);
  }, []);

  const handleSelectSample = useCallback((mode: SampleMode) => {
    setSampleMode(mode);
    if (mode === 'control') {
      setCompareWithControl(false);
    }
  }, []);

  const handleToggleCompare = useCallback(() => {
    setCompareWithControl((prev) => {
      const next = !prev;
      if (next && sampleMode === 'control') {
        setSampleMode('chloroform');
      }
      return next;
    });
  }, [sampleMode]);

  const handleSelectDensityScene = useCallback((sceneId: DensitySceneId) => {
    setDensitySceneId(sceneId);
    if (sceneId === 'two-liquids') {
      setDensityCompareInitialFinal(false);
    }
    setDensityCameraPreset('auto');
    setCameraPresetTick((t) => t + 1);
    setProgress(0.0);
    setIsPlaying(true);
  }, []);

  const handleToggleDensityCompare = useCallback(() => {
    setDensityCompareInitialFinal((prev) => {
      const next = !prev;
      if (next && densitySceneId === 'two-liquids') {
        setDensitySceneId('phase-separation');
        setProgress(0.95);
        setIsPlaying(false);
      }
      return next;
    });
  }, [densitySceneId]);

  const handleSelectPvcScene = useCallback((sceneId: PvcSceneId) => {
    setPvcSceneId(sceneId);
    setPvcCameraPreset('auto');
    setCameraPresetTick((t) => t + 1);
    setProgress(0.0);
    setIsPlaying(true);
  }, []);

  const handleTogglePvcCompare = useCallback(() => {
    setPvcCompareInitialFinal((prev) => {
      const next = !prev;
      if (next && pvcSceneId === 'initial-state') {
        setPvcSceneId('charred-residue');
        setPvcCameraPreset('residue');
        setCameraPresetTick((t) => t + 1);
        setProgress(0.5);
        setIsPlaying(false);
      }
      return next;
    });
  }, [pvcSceneId]);

  const handleSelectHydrolysisScene = useCallback((sceneId: HydrolysisSceneId) => {
    setHydrolysisSceneId(sceneId);
    if (sceneId === 'reagents') {
      setHydrolysisCompareInitialFinal(false);
    }
    setHydrolysisCameraPreset('auto');
    setCameraPresetTick((t) => t + 1);
    setProgress(0.0);
    setIsPlaying(true);
  }, []);

  const handleToggleHydrolysisCompare = useCallback(() => {
    setHydrolysisCompareInitialFinal((prev) => {
      const next = !prev;
      if (next && hydrolysisSceneId === 'reagents') {
        setHydrolysisSceneId('precipitate');
        setHydrolysisCameraPreset('precipitate');
        setCameraPresetTick((t) => t + 1);
        setProgress(0.95);
        setIsPlaying(false);
      }
      return next;
    });
  }, [hydrolysisSceneId]);

  const handleTogglePlay = useCallback(() => {
    setIsPlaying((prev) => {
      if (!prev && progress >= 0.995) {
        setProgress(0.0);
      }
      return !prev;
    });
  }, [progress]);

  const handleReplay = useCallback(() => {
    setProgress(0.0);
    setIsPlaying(true);
    if (activeExperiment === 'density-solubility') {
      setDensityCameraPreset('auto');
      setCameraPresetTick((t) => t + 1);
    } else if (activeExperiment === 'pvc-pyrolysis') {
      setPvcCameraPreset('auto');
      setCameraPresetTick((t) => t + 1);
    } else if (activeExperiment === 'alkyl-halide-hydrolysis') {
      setHydrolysisCameraPreset('auto');
      setCameraPresetTick((t) => t + 1);
    }
  }, [activeExperiment]);

  const handleScrub = useCallback((nextProgress: number) => {
    setIsPlaying(false);
    setProgress(nextProgress);
  }, []);

  const handleJumpPhase = useCallback((jumpProgress: number) => {
    setIsPlaying(false);
    setProgress(jumpProgress);
  }, []);

  const handleSelectCameraPreset = useCallback((preset: CameraPresetId) => {
    setCameraPreset(preset);
    setCameraPresetTick((t) => t + 1);
  }, []);

  const handleSelectDensityCameraPreset = useCallback((preset: DensityCameraPresetId) => {
    setDensityCameraPreset(preset);
    setCameraPresetTick((t) => t + 1);
  }, []);

  const handleSelectPvcCameraPreset = useCallback((preset: PvcCameraPresetId) => {
    setPvcCameraPreset(preset);
    setCameraPresetTick((t) => t + 1);
  }, []);

  const handleSelectHydrolysisCameraPreset = useCallback((preset: HydrolysisCameraPresetId) => {
    setHydrolysisCameraPreset(preset);
    setCameraPresetTick((t) => t + 1);
  }, []);

  const handleManualCameraOverride = useCallback(() => {
    if (activeExperiment === 'pvc-pyrolysis') {
      setPvcCameraPreset(null);
    } else if (activeExperiment === 'alkyl-halide-hydrolysis') {
      setHydrolysisCameraPreset(null);
    } else {
      setDensityCameraPreset(null);
    }
  }, [activeExperiment]);

  const handlePlaybackEnd = useCallback(() => {
    setIsPlaying(false);
  }, []);

  return (
    <main className="relative w-full h-full overflow-hidden bg-slate-100">
      <LabViewport
        inStartScreen={activeExperiment === null}
        activeExperiment={activeExperiment}
        sampleMode={sampleMode}
        compareWithControl={compareWithControl}
        densitySceneId={densitySceneId}
        densityCompareInitialFinal={densityCompareInitialFinal}
        pvcSceneId={pvcSceneId}
        pvcCompareInitialFinal={pvcCompareInitialFinal}
        hydrolysisSceneId={hydrolysisSceneId}
        hydrolysisCompareInitialFinal={hydrolysisCompareInitialFinal}
        isPlaying={isPlaying}
        progress={progress}
        cameraPreset={cameraPreset}
        densityCameraPreset={densityCameraPreset}
        pvcCameraPreset={pvcCameraPreset}
        hydrolysisCameraPreset={hydrolysisCameraPreset}
        cameraPresetTick={cameraPresetTick}
        onProgressFromScene={setProgress}
        onPlaybackEnd={handlePlaybackEnd}
        onManualCameraOverride={handleManualCameraOverride}
      />

      {activeExperiment === null ? (
        <StartScreen onSelectExperiment={handleSelectExperiment} />
      ) : activeExperiment === 'density-solubility' ? (
        <DensityControlsHUD
          sceneId={densitySceneId}
          compareInitialFinal={densityCompareInitialFinal}
          isPlaying={isPlaying}
          progress={progress}
          cameraPreset={densityCameraPreset}
          onBackToStart={handleBackToStart}
          onSelectScene={handleSelectDensityScene}
          onToggleCompare={handleToggleDensityCompare}
          onTogglePlay={handleTogglePlay}
          onReplay={handleReplay}
          onScrub={handleScrub}
          onJumpStage={handleJumpPhase}
          onSelectCameraPreset={handleSelectDensityCameraPreset}
        />
      ) : activeExperiment === 'pvc-pyrolysis' ? (
        <PvcControlsHUD
          sceneId={pvcSceneId}
          compareInitialFinal={pvcCompareInitialFinal}
          isPlaying={isPlaying}
          progress={progress}
          cameraPreset={pvcCameraPreset}
          onBackToStart={handleBackToStart}
          onSelectScene={handleSelectPvcScene}
          onToggleCompare={handleTogglePvcCompare}
          onTogglePlay={handleTogglePlay}
          onReplay={handleReplay}
          onScrub={handleScrub}
          onJumpStage={handleJumpPhase}
          onSelectCameraPreset={handleSelectPvcCameraPreset}
        />
      ) : activeExperiment === 'alkyl-halide-hydrolysis' ? (
        <HydrolysisControlsHUD
          sceneId={hydrolysisSceneId}
          compareInitialFinal={hydrolysisCompareInitialFinal}
          isPlaying={isPlaying}
          progress={progress}
          cameraPreset={hydrolysisCameraPreset}
          onBackToStart={handleBackToStart}
          onSelectScene={handleSelectHydrolysisScene}
          onToggleCompare={handleToggleHydrolysisCompare}
          onTogglePlay={handleTogglePlay}
          onReplay={handleReplay}
          onScrub={handleScrub}
          onJumpStage={handleJumpPhase}
          onSelectCameraPreset={handleSelectHydrolysisCameraPreset}
        />
      ) : (
        <LabControlsHUD
          sampleMode={sampleMode}
          compareWithControl={compareWithControl}
          isPlaying={isPlaying}
          progress={progress}
          cameraPreset={cameraPreset}
          onBackToStart={handleBackToStart}
          onSelectSample={handleSelectSample}
          onToggleCompare={handleToggleCompare}
          onTogglePlay={handleTogglePlay}
          onReplay={handleReplay}
          onScrub={handleScrub}
          onJumpPhase={handleJumpPhase}
          onSelectCameraPreset={handleSelectCameraPreset}
        />
      )}
    </main>
  );
}
