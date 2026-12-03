export type ExperimentId =
  | 'beilstein'
  | 'density-solubility'
  | 'pvc-pyrolysis'
  | 'alkyl-halide-hydrolysis';

export interface ExperimentCatalogItem {
  id: ExperimentId;
  number: string;
  title: string;
  subtitle: string;
  active: boolean;
}

export type SampleMode = 'control' | 'chloroform' | 'pvc';

export type CameraPresetId = 'overview' | 'flame' | 'wire' | 'samples';

export type DensitySceneId =
  | 'two-liquids'
  | 'phase-separation'
  | 'mixing-dispersion'
  | 'cooking-oil';

export type DensityCameraPresetId = 'auto' | 'overview' | 'tubes' | 'interface' | 'reagents';

export type PvcSceneId =
  | 'initial-state'
  | 'thermal-behavior'
  | 'litmus-change'
  | 'charred-residue';

export type PvcCameraPresetId = 'auto' | 'overview' | 'pvc-flame' | 'litmus' | 'residue';

export type HydrolysisSceneId =
  | 'reagents'
  | 'hydrolysis-state'
  | 'neutralization'
  | 'precipitate';

export type HydrolysisCameraPresetId =
  | 'auto'
  | 'overview'
  | 'tubes'
  | 'precipitate'
  | 'reagents';

export interface SimulationState {
  sampleMode: SampleMode;
  compareWithControl: boolean;
  isPlaying: boolean;
  /** Normalized progress in [0, 1] */
  progress: number;
  cameraPreset: CameraPresetId;
}

export interface PhaseDefinition {
  id: string;
  label: string;
  start: number;
  end: number;
  jumpTo: number;
}

export interface DensitySceneDefinition {
  id: DensitySceneId;
  label: string;
}

export interface PvcSceneDefinition {
  id: PvcSceneId;
  label: string;
}

export interface HydrolysisSceneDefinition {
  id: HydrolysisSceneId;
  label: string;
}

export const BEILSTEIN_PHASES: PhaseDefinition[] = [
  {
    id: 'initial',
    label: '1. Rézhuzal',
    start: 0.0,
    end: 0.16,
    jumpTo: 0.04,
  },
  {
    id: 'oxidation',
    label: '2. Izzítás',
    start: 0.16,
    end: 0.45,
    jumpTo: 0.34,
  },
  {
    id: 'sample',
    label: '3. Minta',
    start: 0.45,
    end: 0.63,
    jumpTo: 0.54,
  },
  {
    id: 'flame-test',
    label: '4. Lángvizsgálat',
    start: 0.63,
    end: 1.0,
    jumpTo: 0.78,
  },
];

export const DENSITY_SCENES: DensitySceneDefinition[] = [
  { id: 'two-liquids', label: '1. A két folyadék' },
  { id: 'phase-separation', label: '2. Fázisszétválás' },
  { id: 'mixing-dispersion', label: '3. Keveredés' },
  { id: 'cooking-oil', label: '4. Étolaj megoszlása' },
];

export const DENSITY_STAGE_MARKERS: PhaseDefinition[] = [
  { id: 'start', label: 'Kezdeti állapot', start: 0.0, end: 0.25, jumpTo: 0.02 },
  { id: 'mid', label: 'Folyamat', start: 0.25, end: 0.78, jumpTo: 0.50 },
  { id: 'end', label: 'Végső állapot', start: 0.78, end: 1.0, jumpTo: 0.95 },
];

export const PVC_SCENES: PvcSceneDefinition[] = [
  { id: 'initial-state', label: '1. Kiindulási állapot' },
  { id: 'thermal-behavior', label: '2. Hőbomlás és égés' },
  { id: 'litmus-change', label: '3. Indikátor színváltozása' },
  { id: 'charred-residue', label: '4. Visszamaradó anyag' },
];

export const PVC_STAGE_MARKERS: PhaseDefinition[] = [
  { id: 'start', label: 'Kezdeti állapot', start: 0.0, end: 0.25, jumpTo: 0.02 },
  { id: 'mid', label: 'Folyamat', start: 0.25, end: 0.78, jumpTo: 0.48 },
  { id: 'end', label: 'Végső állapot', start: 0.78, end: 1.0, jumpTo: 0.95 },
];

export const HYDROLYSIS_SCENES: HydrolysisSceneDefinition[] = [
  { id: 'reagents', label: '1. Kiindulási anyagok' },
  { id: 'hydrolysis-state', label: '2. Hidrolízis' },
  { id: 'neutralization', label: '3. Lúgos és semlegesített' },
  { id: 'precipitate', label: '4. Csapadékképződés' },
];

export const HYDROLYSIS_STAGE_MARKERS: PhaseDefinition[] = [
  { id: 'start', label: 'Kezdeti állapot', start: 0.0, end: 0.25, jumpTo: 0.02 },
  { id: 'mid', label: 'Folyamat', start: 0.25, end: 0.78, jumpTo: 0.52 },
  { id: 'end', label: 'Végső állapot', start: 0.78, end: 1.0, jumpTo: 0.95 },
];

export const EXPERIMENT_CATALOG: ExperimentCatalogItem[] = [
  {
    id: 'beilstein',
    number: '01',
    title: 'Beilstein-próba',
    subtitle: 'Halogénatomok kvalitatív kimutatása szerves vegyületekből',
    active: true,
  },
  {
    id: 'density-solubility',
    number: '02',
    title: 'Sűrűség és oldhatóság',
    subtitle: 'Halogénezett szénhidrogének fizikai tulajdonságai',
    active: true,
  },
  {
    id: 'pvc-pyrolysis',
    number: '03',
    title: 'PVC égése és pirolízise',
    subtitle: 'Polivinil-klorid hőbomlásának vizsgálata',
    active: true,
  },
  {
    id: 'alkyl-halide-hydrolysis',
    number: '04',
    title: 'Alkil-halogenidek hidrolízise',
    subtitle: 'Nukleofil szubsztitúció és csapadékképződés',
    active: true,
  },
];
