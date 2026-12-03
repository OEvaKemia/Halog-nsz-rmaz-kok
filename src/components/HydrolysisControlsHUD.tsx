import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Columns2,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import {
  HYDROLYSIS_SCENES,
  HYDROLYSIS_STAGE_MARKERS,
  type HydrolysisCameraPresetId,
  type HydrolysisSceneId,
} from '../types/lab';

interface HydrolysisControlsHUDProps {
  sceneId: HydrolysisSceneId;
  compareInitialFinal: boolean;
  isPlaying: boolean;
  progress: number;
  cameraPreset: HydrolysisCameraPresetId | null;
  onBackToStart: () => void;
  onSelectScene: (sceneId: HydrolysisSceneId) => void;
  onToggleCompare: () => void;
  onTogglePlay: () => void;
  onReplay: () => void;
  onScrub: (progress: number) => void;
  onJumpStage: (progress: number) => void;
  onSelectCameraPreset: (preset: HydrolysisCameraPresetId) => void;
}

const CAMERA_PRESETS: Array<{ id: HydrolysisCameraPresetId; label: string }> = [
  { id: 'auto', label: 'Automatikus' },
  { id: 'overview', label: 'Teljes nézet' },
  { id: 'tubes', label: 'Kémcsövek' },
  { id: 'precipitate', label: 'Csapadék' },
  { id: 'reagents', label: 'Vegyszerek' },
];

export function HydrolysisControlsHUD({
  sceneId,
  compareInitialFinal,
  isPlaying,
  progress,
  cameraPreset,
  onBackToStart,
  onSelectScene,
  onToggleCompare,
  onTogglePlay,
  onReplay,
  onScrub,
  onJumpStage,
  onSelectCameraPreset,
}: HydrolysisControlsHUDProps) {
  const [dockCollapsed, setDockCollapsed] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      } else if (e.code === 'Space' && e.target === document.body) {
        e.preventDefault();
        onTogglePlay();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onTogglePlay]);

  const activeStageIndex = HYDROLYSIS_STAGE_MARKERS.findIndex(
    (stage, idx) =>
      progress >= stage.start &&
      (progress < stage.end || idx === HYDROLYSIS_STAGE_MARKERS.length - 1)
  );

  const compareActive = compareInitialFinal && sceneId !== 'reagents';

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-2 sm:p-4">
      {/* Top Bar: Compact 1-row navigation & camera presets */}
      <header className="pointer-events-auto flex items-center justify-between gap-2 sm:gap-4 bg-white/95 border border-slate-200 rounded-xl px-2.5 sm:px-4 h-11 sm:h-12 shadow-sm max-w-full">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 shrink-0">
          <button
            type="button"
            onClick={onBackToStart}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-slate-700 hover:text-slate-950 px-2 py-1.5 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 min-h-[36px] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span className="hidden xs:inline sm:inline">Kísérletek</span>
          </button>
          <span className="h-4 w-px bg-slate-200 shrink-0" aria-hidden="true" />
          <span className="text-xs sm:text-sm font-semibold text-slate-900 whitespace-nowrap truncate">
            04 · Alkil-halogenidek hidrolízise
          </span>
        </div>

        <div
          className="flex items-center gap-1 overflow-x-auto no-scrollbar py-1"
          role="group"
          aria-label="Kameranézetek"
        >
          {CAMERA_PRESETS.map((preset) => {
            const active = cameraPreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectCameraPreset(preset.id)}
                className={`px-2.5 sm:px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[34px] cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Bottom Collapsible Control Dock */}
      <div className="flex flex-col items-center w-full">
        <div
          className={`pointer-events-auto flex flex-col items-center w-full max-w-[920px] transition-transform duration-200 ease-out ${
            dockCollapsed ? 'translate-y-[calc(100%-34px)]' : 'translate-y-0'
          }`}
        >
          {/* Collapse / Expand tab */}
          <button
            type="button"
            onClick={() => setDockCollapsed((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-white/95 border border-b-0 border-slate-200 rounded-t-xl text-xs font-medium text-slate-700 hover:text-slate-950 shadow-sm cursor-pointer min-h-[34px]"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                <span>Vezérlők megjelenítése</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                <span>Vezérlők elrejtése</span>
              </>
            )}
          </button>

          {/* Dock Surface */}
          <div className="w-full bg-white/95 border border-slate-200 rounded-2xl shadow-lg px-3 py-2.5 sm:px-4 sm:py-3 flex flex-col gap-2">
            {/* Row 1: 4 Observation Scenes + Initial/Final Comparison */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl overflow-x-auto max-w-full"
                role="group"
                aria-label="Megfigyelési jelenetek"
              >
                {HYDROLYSIS_SCENES.map((scene) => {
                  const active = sceneId === scene.id;
                  return (
                    <button
                      key={scene.id}
                      type="button"
                      onClick={() => onSelectScene(scene.id)}
                      className={`px-2.5 sm:px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[36px] cursor-pointer ${
                        active
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {scene.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={onToggleCompare}
                aria-pressed={compareActive}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap shrink-0 min-h-[38px] cursor-pointer ${
                  compareActive
                    ? 'bg-sky-700 text-white border-sky-700'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                <Columns2 className="w-3.5 h-3.5 shrink-0" />
                <span>Kezdeti és végső állapot</span>
              </button>
            </div>

            {/* Row 2: Playback controls, timeline scrubber, and stage jumpers */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-1 border-t border-slate-100">
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={onTogglePlay}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[36px] min-w-[90px] cursor-pointer"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="w-3.5 h-3.5" />
                      <span>Szünet</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      <span>Lejátszás</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={onReplay}
                  title="Visszajátszás az elejétől"
                  className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition-colors whitespace-nowrap shrink-0 min-h-[36px] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">Újra</span>
                </button>

                <div className="flex-1 sm:w-28 md:w-44 px-1 flex items-center">
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.002}
                    value={progress}
                    onChange={(e) => onScrub(parseFloat(e.target.value))}
                    aria-label="Jelenet idővonala"
                    className="lab-slider w-full"
                  />
                </div>
              </div>

              <div
                className="flex items-center gap-1 overflow-x-auto flex-1 justify-start sm:justify-end"
                role="group"
                aria-label="Állapotválasztó"
              >
                {HYDROLYSIS_STAGE_MARKERS.map((stage, idx) => {
                  const active = idx === activeStageIndex;
                  return (
                    <button
                      key={stage.id}
                      type="button"
                      onClick={() => onJumpStage(stage.jumpTo)}
                      className={`px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[32px] cursor-pointer ${
                        active
                          ? 'bg-slate-200 text-slate-950 font-semibold'
                          : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
                      }`}
                    >
                      {stage.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
