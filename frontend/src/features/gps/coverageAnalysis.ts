import type { Business } from '@/types/business';
import type {
  CityCoverageReport,
  CitySector,
  CoverageCellResult,
  CoverageConfig,
  CoverageLevel,
  SectorBounds,
  SectorCoverageSummary,
} from '@/types/coverage';
import type { Track, TrackPoint } from '@/types/track';
import { haversineMeters, isGpsSignalGap } from '@/utils/geo';

/**
 * Sectores urbanos de referencia de Barrancabermeja, Santander (Comunas 1 a 7).
 * Coordenadas aproximadas para planificación comercial de recorridos en campo.
 */
export const BARRANCABERMEJA_SECTORS: CitySector[] = [
  {
    id: 'comuna-1-centro',
    name: 'Comuna 1 · Centro y Sector Comercial',
    neighborhoods: 'Sector Comercial, Calle 49–52, Colombia, Buenos Aires, Puerto',
    bounds: { south: 7.055, west: -73.872, north: 7.072, east: -73.852 },
  },
  {
    id: 'comuna-2-torcoroma',
    name: 'Comuna 2 · Torcoroma y El Rosario',
    neighborhoods: 'Torcoroma, El Rosario, Olaya Herrera, Aguas Claras, Parnaso',
    bounds: { south: 7.072, west: -73.872, north: 7.086, east: -73.852 },
  },
  {
    id: 'comuna-5-oriente-centro',
    name: 'Comuna 5 · Primero de Mayo y Pueblo Nuevo',
    neighborhoods: 'Primero de Mayo, Pueblo Nuevo, Versalles, La Esperanza, Uribe Uribe',
    bounds: { south: 7.055, west: -73.852, north: 7.072, east: -73.834 },
  },
  {
    id: 'comuna-3-nororiente',
    name: 'Comuna 3 · La Floresta y 22 de Marzo',
    neighborhoods: 'La Floresta, 22 de Marzo, Santa Isabel, San Luis, Cristo Rey',
    bounds: { south: 7.072, west: -73.852, north: 7.088, east: -73.832 },
  },
  {
    id: 'comuna-4-suroriente',
    name: 'Comuna 4 · El Castillo y Las Granjas',
    neighborhoods: 'El Castillo, Las Granjas, Provivienda, Yarima, Limonar',
    bounds: { south: 7.038, west: -73.864, north: 7.055, east: -73.834 },
  },
  {
    id: 'comuna-6-norte',
    name: 'Comuna 6 · Boston y San Pedro',
    neighborhoods: 'Boston, San Pedro, Benjamín Herrera, 20 de Agosto, Danubio',
    bounds: { south: 7.086, west: -73.868, north: 7.102, east: -73.840 },
  },
  {
    id: 'comuna-7-oriente',
    name: 'Comuna 7 · Villarelis y El Campín',
    neighborhoods: 'Villarelis, El Campín, 9 de Abril, Pablo Acuña, Los Corales',
    bounds: { south: 7.050, west: -73.834, north: 7.084, east: -73.812 },
  },
];

// Aproximación métrica a la latitud de Barrancabermeja (~7.065° N)
const METERS_PER_DEG_LAT = 110_574;
const METERS_PER_DEG_LNG_BARRANCA = 111_320 * Math.cos((7.0653 * Math.PI) / 180);

export function isPointInsideBounds(
  lat: number,
  lng: number,
  bounds: SectorBounds,
): boolean {
  return (
    lat >= bounds.south &&
    lat <= bounds.north &&
    lng >= bounds.west &&
    lng <= bounds.east
  );
}

export function findSectorForCoordinates(
  lat: number,
  lng: number,
): CitySector | null {
  for (const sector of BARRANCABERMEJA_SECTORS) {
    if (isPointInsideBounds(lat, lng, sector.bounds)) {
      return sector;
    }
  }
  return null;
}

export function filterTracksByDateRange(
  tracks: Track[],
  fromDate: string,
  toDate: string,
): Track[] {
  const fromMs = fromDate ? Date.parse(`${fromDate}T00:00:00`) : null;
  const toMs = toDate ? Date.parse(`${toDate}T23:59:59.999`) : null;

  return tracks.filter((track) => {
    const startedMs = Date.parse(track.startedAt);
    if (!Number.isFinite(startedMs)) {
      return true;
    }
    if (fromMs !== null && Number.isFinite(fromMs) && startedMs < fromMs) {
      return false;
    }
    if (toMs !== null && Number.isFinite(toMs) && startedMs > toMs) {
      return false;
    }
    return true;
  });
}

function getValidTrackPoints(
  points: TrackPoint[],
  maxAccuracyMeters: number,
): TrackPoint[] {
  return points.filter(
    (point) =>
      point.accuracy === null ||
      !Number.isFinite(point.accuracy) ||
      point.accuracy <= maxAccuracyMeters,
  );
}

/**
 * Calcula la cobertura real de calles (celdas de malla configurable) y sectores
 * a partir de los recorridos GPS filtrados por fecha y los establecimientos activos.
 */
export function computeCityCoverage(
  tracks: Track[],
  businesses: Business[],
  config: CoverageConfig,
): CityCoverageReport {
  const latStep = config.cellSizeMeters / METERS_PER_DEG_LAT;
  const lngStep = config.cellSizeMeters / METERS_PER_DEG_LNG_BARRANCA;

  interface CellAccumulator {
    key: string;
    sectorId: string;
    bounds: SectorBounds;
    validPoints: number;
    distanceMeters: number;
  }

  const cellsBySector = new Map<string, Map<string, CellAccumulator>>();
  const totalCellsPerSector = new Map<string, number>();
  const sectorStats = new Map<
    string,
    { validPoints: number; distanceMeters: number }
  >();

  for (const sector of BARRANCABERMEJA_SECTORS) {
    cellsBySector.set(sector.id, new Map());
    sectorStats.set(sector.id, { validPoints: 0, distanceMeters: 0 });
    const rows = Math.max(
      1,
      Math.ceil((sector.bounds.north - sector.bounds.south) / latStep),
    );
    const cols = Math.max(
      1,
      Math.ceil((sector.bounds.east - sector.bounds.west) / lngStep),
    );
    totalCellsPerSector.set(sector.id, rows * cols);
  }

  let totalDistanceMeters = 0;

  for (const track of tracks) {
    const validPoints = getValidTrackPoints(
      track.points,
      config.maxPointAccuracyMeters,
    );

    for (let i = 0; i < validPoints.length; i += 1) {
      const pt = validPoints[i];
      const prevPoint = i > 0 ? validPoints[i - 1] : null;
      const segmentMeters =
        prevPoint && !isGpsSignalGap(prevPoint, pt)
          ? haversineMeters(
              prevPoint.latitude,
              prevPoint.longitude,
              pt.latitude,
              pt.longitude,
            )
          : 0;

      // Excluye saltos por pérdida de señal o pantalla apagada del cálculo de cobertura
      const safeSegment = segmentMeters <= 500 ? segmentMeters : 0;
      totalDistanceMeters += safeSegment;

      const sector = findSectorForCoordinates(pt.latitude, pt.longitude);
      if (!sector) {
        continue;
      }

      const row = Math.max(
        0,
        Math.floor((pt.latitude - sector.bounds.south) / latStep),
      );
      const col = Math.max(
        0,
        Math.floor((pt.longitude - sector.bounds.west) / lngStep),
      );
      const cellKey = `${sector.id}:${row}:${col}`;

      const sectorCells = cellsBySector.get(sector.id)!;
      let cell = sectorCells.get(cellKey);
      if (!cell) {
        const south = sector.bounds.south + row * latStep;
        const west = sector.bounds.west + col * lngStep;
        cell = {
          key: cellKey,
          sectorId: sector.id,
          bounds: {
            south,
            west,
            north: Math.min(sector.bounds.north, south + latStep),
            east: Math.min(sector.bounds.east, west + lngStep),
          },
          validPoints: 0,
          distanceMeters: 0,
        };
        sectorCells.set(cellKey, cell);
      }

      cell.validPoints += 1;
      cell.distanceMeters += safeSegment;

      const sStat = sectorStats.get(sector.id)!;
      sStat.validPoints += 1;
      sStat.distanceMeters += safeSegment;
    }
  }

  // Agrupa establecimientos activos por sector
  const activeBusinesses = businesses.filter((b) => b.deletedAt === null);
  const businessesBySector = new Map<string, Business[]>();
  const unassignedBusinessIds: string[] = [];

  for (const sector of BARRANCABERMEJA_SECTORS) {
    businessesBySector.set(sector.id, []);
  }

  for (const business of activeBusinesses) {
    const sector = findSectorForCoordinates(
      business.latitude,
      business.longitude,
    );
    if (sector) {
      businessesBySector.get(sector.id)!.push(business);
    } else {
      unassignedBusinessIds.push(business.id);
    }
  }

  const allCells: CoverageCellResult[] = [];
  const sectorSummaries: SectorCoverageSummary[] = [];

  let totalGridCells = 0;
  let totalExploredGridCells = 0;
  let exploredSectorsCount = 0;
  let partialSectorsCount = 0;
  let pendingSectorsCount = 0;

  for (const sector of BARRANCABERMEJA_SECTORS) {
    const totalCells = totalCellsPerSector.get(sector.id) ?? 1;
    const touchedCells = cellsBySector.get(sector.id)!;
    const stats = sectorStats.get(sector.id)!;
    const sectorBusinesses = businessesBySector.get(sector.id) ?? [];

    let exploredCells = 0;
    let partialCells = 0;

    for (const acc of touchedCells.values()) {
      const isCellExplored =
        acc.validPoints >= config.minPointsPerCell &&
        acc.distanceMeters >= config.minDistancePerCellMeters;

      const cellLevel: CoverageLevel = isCellExplored ? 'explored' : 'partial';
      if (isCellExplored) {
        exploredCells += 1;
      } else {
        partialCells += 1;
      }

      allCells.push({
        key: acc.key,
        sectorId: acc.sectorId,
        bounds: acc.bounds,
        validPoints: acc.validPoints,
        distanceMeters: Math.round(acc.distanceMeters),
        level: cellLevel,
      });
    }

    const pendingCells = Math.max(0, totalCells - exploredCells - partialCells);
    // Una celda parcial aporta media ponderación al avance visual, pero el estado 'explored'
    // solo se alcanza cuando las celdas completamente cubiertas superan el umbral configurado.
    const strictCoveredPercent = Math.round((exploredCells / totalCells) * 100);
    const visualProgressPercent = Math.min(
      100,
      Math.round(((exploredCells + partialCells * 0.35) / totalCells) * 100),
    );

    let level: CoverageLevel = 'pending';
    if (strictCoveredPercent >= config.sectorExploredThresholdPercent) {
      level = 'explored';
      exploredSectorsCount += 1;
    } else if (exploredCells > 0 || partialCells > 0) {
      level = 'partial';
      partialSectorsCount += 1;
    } else {
      pendingSectorsCount += 1;
    }

    totalGridCells += totalCells;
    totalExploredGridCells += exploredCells;

    const visitedBusinessCount = sectorBusinesses.filter(
      (b) => b.status === 'visited' || b.status === 'verified',
    ).length;
    const pendingBusinessCount = sectorBusinesses.length - visitedBusinessCount;

    sectorSummaries.push({
      sector,
      level,
      coveragePercent:
        level === 'explored' ? strictCoveredPercent : visualProgressPercent,
      totalCells,
      exploredCells,
      partialCells,
      pendingCells,
      validPointCount: stats.validPoints,
      distanceMeters: Math.round(stats.distanceMeters),
      businessIds: sectorBusinesses.map((b) => b.id),
      visitedBusinessCount,
      pendingBusinessCount,
    });
  }

  const overallPercent =
    totalGridCells > 0
      ? Math.round((totalExploredGridCells / totalGridCells) * 100)
      : 0;

  return {
    sectors: sectorSummaries,
    cells: allCells,
    overallPercent,
    exploredSectorsCount,
    partialSectorsCount,
    pendingSectorsCount,
    totalTracksAnalyzed: tracks.length,
    totalDistanceMeters: Math.round(totalDistanceMeters),
    unassignedBusinessIds,
  };
}
