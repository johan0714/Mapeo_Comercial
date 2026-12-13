export type CoverageLevel = 'pending' | 'partial' | 'explored';

export interface SectorBounds {
  south: number;
  west: number;
  north: number;
  east: number;
}

export interface CitySector {
  id: string;
  name: string;
  neighborhoods: string;
  bounds: SectorBounds;
}

/**
 * Parámetros configurables para evitar marcar una calle o sector como explorado
 * únicamente porque el GPS pasó cerca una vez.
 */
export interface CoverageConfig {
  cellSizeMeters: number;
  minPointsPerCell: number;
  minDistancePerCellMeters: number;
  maxPointAccuracyMeters: number;
  sectorExploredThresholdPercent: number;
}

export const DEFAULT_COVERAGE_CONFIG: CoverageConfig = {
  cellSizeMeters: 250,
  minPointsPerCell: 3,
  minDistancePerCellMeters: 80,
  maxPointAccuracyMeters: 35,
  sectorExploredThresholdPercent: 60,
};

export interface CoverageCellResult {
  key: string;
  sectorId: string;
  bounds: SectorBounds;
  validPoints: number;
  distanceMeters: number;
  level: CoverageLevel;
}

export interface SectorCoverageSummary {
  sector: CitySector;
  level: CoverageLevel;
  coveragePercent: number;
  totalCells: number;
  exploredCells: number;
  partialCells: number;
  pendingCells: number;
  validPointCount: number;
  distanceMeters: number;
  businessIds: string[];
  visitedBusinessCount: number;
  pendingBusinessCount: number;
}

export interface CityCoverageReport {
  sectors: SectorCoverageSummary[];
  cells: CoverageCellResult[];
  overallPercent: number;
  exploredSectorsCount: number;
  partialSectorsCount: number;
  pendingSectorsCount: number;
  totalTracksAnalyzed: number;
  totalDistanceMeters: number;
  unassignedBusinessIds: string[];
}
