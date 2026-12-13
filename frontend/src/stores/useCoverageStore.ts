import { create } from 'zustand';
import {
  DEFAULT_COVERAGE_CONFIG,
  type CoverageConfig,
} from '@/types/coverage';

const COVERAGE_CONFIG_STORAGE_KEY = 'mapa_moto_coverage_config_v1';

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, Math.round(value)));
}

function loadSavedCoverageConfig(): CoverageConfig {
  if (typeof window === 'undefined') {
    return DEFAULT_COVERAGE_CONFIG;
  }
  try {
    const raw = window.localStorage.getItem(COVERAGE_CONFIG_STORAGE_KEY);
    if (!raw) {
      return DEFAULT_COVERAGE_CONFIG;
    }
    const parsed = JSON.parse(raw) as Partial<CoverageConfig>;
    return {
      cellSizeMeters: clampInt(parsed.cellSizeMeters, 100, 600, 250),
      minPointsPerCell: clampInt(parsed.minPointsPerCell, 2, 20, 3),
      minDistancePerCellMeters: clampInt(parsed.minDistancePerCellMeters, 20, 500, 80),
      maxPointAccuracyMeters: clampInt(parsed.maxPointAccuracyMeters, 10, 150, 35),
      sectorExploredThresholdPercent: clampInt(
        parsed.sectorExploredThresholdPercent,
        20,
        95,
        60,
      ),
    };
  } catch {
    return DEFAULT_COVERAGE_CONFIG;
  }
}

export type TracksSubTab = 'history' | 'coverage';

interface CoverageStoreState {
  activeSubTab: TracksSubTab;
  showCoverageOverlay: boolean;
  selectedSectorId: string | null;
  fromDate: string;
  toDate: string;
  config: CoverageConfig;

  setActiveSubTab: (tab: TracksSubTab) => void;
  setShowCoverageOverlay: (visible: boolean) => void;
  toggleCoverageOverlay: () => void;
  setSelectedSectorId: (sectorId: string | null) => void;
  setDateRange: (fromDate: string, toDate: string) => void;
  clearDateRange: () => void;
  updateConfig: (partial: Partial<CoverageConfig>) => void;
  resetConfig: () => void;
}

export const useCoverageStore = create<CoverageStoreState>((set) => ({
  activeSubTab: 'history',
  showCoverageOverlay: false,
  selectedSectorId: null,
  fromDate: '',
  toDate: '',
  config: loadSavedCoverageConfig(),

  setActiveSubTab: (tab) => set({ activeSubTab: tab }),

  setShowCoverageOverlay: (visible) => set({ showCoverageOverlay: visible }),

  toggleCoverageOverlay: () =>
    set((state) => ({ showCoverageOverlay: !state.showCoverageOverlay })),

  setSelectedSectorId: (sectorId) => set({ selectedSectorId: sectorId }),

  setDateRange: (fromDate, toDate) => set({ fromDate, toDate }),

  clearDateRange: () => set({ fromDate: '', toDate: '' }),

  updateConfig: (partial) =>
    set((state) => {
      const updated: CoverageConfig = {
        cellSizeMeters: clampInt(
          partial.cellSizeMeters ?? state.config.cellSizeMeters,
          100,
          600,
          250,
        ),
        minPointsPerCell: clampInt(
          partial.minPointsPerCell ?? state.config.minPointsPerCell,
          2,
          20,
          3,
        ),
        minDistancePerCellMeters: clampInt(
          partial.minDistancePerCellMeters ?? state.config.minDistancePerCellMeters,
          20,
          500,
          80,
        ),
        maxPointAccuracyMeters: clampInt(
          partial.maxPointAccuracyMeters ?? state.config.maxPointAccuracyMeters,
          10,
          150,
          35,
        ),
        sectorExploredThresholdPercent: clampInt(
          partial.sectorExploredThresholdPercent ??
            state.config.sectorExploredThresholdPercent,
          20,
          95,
          60,
        ),
      };
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(
            COVERAGE_CONFIG_STORAGE_KEY,
            JSON.stringify(updated),
          );
        } catch {
          // Ignora cuota de localStorage
        }
      }
      return { config: updated };
    }),

  resetConfig: () =>
    set(() => {
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(
            COVERAGE_CONFIG_STORAGE_KEY,
            JSON.stringify(DEFAULT_COVERAGE_CONFIG),
          );
        } catch {
          // Ignora cuota de localStorage
        }
      }
      return { config: DEFAULT_COVERAGE_CONFIG };
    }),
}));
