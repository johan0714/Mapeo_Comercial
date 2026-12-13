import { useMemo } from 'react';
import {
  LayersIcon,
  MapIcon,
  MapPinIcon,
  SettingsIcon,
} from '@/components/common/Icons';
import {
  computeCityCoverage,
  filterTracksByDateRange,
} from '@/features/gps/coverageAnalysis';
import {
  getActiveBusinesses,
  useBusinessStore,
} from '@/stores/useBusinessStore';
import { useCoverageStore } from '@/stores/useCoverageStore';
import { useMapUiStore } from '@/stores/useMapUiStore';
import { useTrackStore } from '@/stores/useTrackStore';
import { BUSINESS_STATUS_META, type Business } from '@/types/business';
import type { CoverageLevel } from '@/types/coverage';
import { formatDistance } from '@/utils/geo';
import { USER_LOCATION_FOCUS_ZOOM } from '@/utils/mapConfig';

const LEVEL_META: Record<
  CoverageLevel,
  { label: string; badgeClass: string; barClass: string; dotClass: string }
> = {
  explored: {
    label: 'Explorado',
    badgeClass: 'bg-pine-soft text-pine',
    barClass: 'bg-pine',
    dotClass: 'bg-pine',
  },
  partial: {
    label: 'Parcial',
    badgeClass: 'bg-[#FEF7EC] text-[#92400E]',
    barClass: 'bg-[#B45309]',
    dotClass: 'bg-[#B45309]',
  },
  pending: {
    label: 'Pendiente',
    badgeClass: 'bg-surface text-ink-secondary',
    barClass: 'bg-line-strong',
    dotClass: 'bg-ink-muted',
  },
};

export function TerritorialCoverageView() {
  const tracks = useTrackStore((state) => state.tracks);
  const businesses = useBusinessStore((state) => state.businesses);
  const selectBusiness = useBusinessStore((state) => state.selectBusiness);

  const fromDate = useCoverageStore((state) => state.fromDate);
  const toDate = useCoverageStore((state) => state.toDate);
  const config = useCoverageStore((state) => state.config);
  const selectedSectorId = useCoverageStore((state) => state.selectedSectorId);
  const setDateRange = useCoverageStore((state) => state.setDateRange);
  const clearDateRange = useCoverageStore((state) => state.clearDateRange);
  const setSelectedSectorId = useCoverageStore((state) => state.setSelectedSectorId);
  const setShowCoverageOverlay = useCoverageStore(
    (state) => state.setShowCoverageOverlay,
  );

  const setActiveSection = useMapUiStore((state) => state.setActiveSection);
  const requestViewportCenter = useMapUiStore(
    (state) => state.requestViewportCenter,
  );

  const activeBusinesses = useMemo(
    () => getActiveBusinesses(businesses),
    [businesses],
  );
  const businessMap = useMemo(
    () => new Map(activeBusinesses.map((b) => [b.id, b])),
    [activeBusinesses],
  );
  const filteredTracks = useMemo(
    () => filterTracksByDateRange(tracks, fromDate, toDate),
    [tracks, fromDate, toDate],
  );
  const report = useMemo(
    () => computeCityCoverage(filteredTracks, activeBusinesses, config),
    [filteredTracks, activeBusinesses, config],
  );

  const activeSector = useMemo(
    () =>
      report.sectors.find((s) => s.sector.id === selectedSectorId) ??
      report.sectors[0] ??
      null,
    [report.sectors, selectedSectorId],
  );

  const activeSectorBusinesses = useMemo(() => {
    if (!activeSector) {
      return [];
    }
    return activeSector.businessIds
      .map((id) => businessMap.get(id))
      .filter((b): b is Business => Boolean(b));
  }, [activeSector, businessMap]);

  const handleOpenCoverageOnMap = (sectorId?: string | null) => {
    setShowCoverageOverlay(true);
    setSelectedSectorId(sectorId ?? null);
    setActiveSection('map');
  };

  const handleLocateBusiness = (business: Business) => {
    setShowCoverageOverlay(true);
    selectBusiness(business.id);
    setActiveSection('map');
    requestViewportCenter(
      { lat: business.latitude, lng: business.longitude },
      USER_LOCATION_FOCUS_ZOOM,
    );
  };

  return (
    <section
      aria-label="Cobertura territorial de Barrancabermeja"
      className="flex h-full w-full flex-col overflow-hidden bg-canvas"
    >
      {/* Encabezado editorial con métricas sobrias */}
      <div className="shrink-0 border-b border-line bg-white px-4 py-4 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-ink">
              Cobertura territorial
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-secondary">
              <span>
                Avance global:{' '}
                <strong className="font-mono font-semibold tabular-nums text-petrol">
                  {report.overallPercent}%
                </strong>
              </span>
              <span className="text-line-strong">·</span>
              <span>
                Explorados:{' '}
                <strong className="font-mono font-semibold tabular-nums text-pine">
                  {report.exploredSectorsCount}
                </strong>
              </span>
              <span className="text-line-strong">·</span>
              <span>
                Parciales:{' '}
                <strong className="font-mono font-semibold tabular-nums text-[#92400E]">
                  {report.partialSectorsCount}
                </strong>
              </span>
              <span className="text-line-strong">·</span>
              <span>
                Pendientes:{' '}
                <strong className="font-mono font-semibold tabular-nums text-ink">
                  {report.pendingSectorsCount}
                </strong>
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveSection('settings')}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-xs font-medium text-ink-secondary transition hover:bg-surface hover:text-ink"
            >
              <SettingsIcon className="h-3.5 w-3.5" />
              <span>Umbrales</span>
            </button>
            <button
              type="button"
              onClick={() => handleOpenCoverageOnMap(null)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-petrol px-3.5 text-xs font-semibold text-white transition hover:bg-petrol-hover"
            >
              <LayersIcon className="h-4 w-4" />
              <span>Ver cobertura en mapa</span>
            </button>
          </div>
        </div>

        {/* Filtro de fechas y resumen de regla vigente */}
        <div className="mx-auto mt-3.5 flex max-w-6xl flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <input
              aria-label="Filtrar cobertura desde"
              type="date"
              value={fromDate}
              onChange={(e) => setDateRange(e.target.value, toDate)}
              className="h-8 rounded-lg border border-line bg-canvas px-2.5 text-xs text-ink outline-none focus:border-petrol focus:bg-white"
            />
            <span className="text-ink-muted">—</span>
            <input
              aria-label="Filtrar cobertura hasta"
              type="date"
              value={toDate}
              onChange={(e) => setDateRange(fromDate, e.target.value)}
              className="h-8 rounded-lg border border-line bg-canvas px-2.5 text-xs text-ink outline-none focus:border-petrol focus:bg-white"
            />
            {(fromDate || toDate) && (
              <button
                type="button"
                onClick={clearDateRange}
                className="rounded-md px-2 py-1 text-[11px] font-medium text-petrol hover:bg-petrol-soft"
              >
                Limpiar
              </button>
            )}
          </div>

          <p className="text-[11px] text-ink-muted">
            Criterio: cuadrante {config.cellSizeMeters} m · ≥{config.minPointsPerCell}{' '}
            pts · ≥{config.minDistancePerCellMeters} m · precisión ≤
            {config.maxPointAccuracyMeters} m
          </p>
        </div>
      </div>

      {/* Disposición de dos columnas en escritorio: sectores + inspector territorial */}
      <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Lista de sectores de Barrancabermeja */}
          <div className="overflow-hidden rounded-xl border border-line bg-white lg:col-span-7">
            <div className="border-b border-line bg-canvas px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              Sectores urbanos de Barrancabermeja ({report.sectors.length})
            </div>

            <ul className="divide-y divide-line">
              {report.sectors.map((item) => {
                const meta = LEVEL_META[item.level];
                const isSelected = activeSector?.sector.id === item.sector.id;

                return (
                  <li key={item.sector.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedSectorId(item.sector.id)}
                      className={`w-full px-4 py-3.5 text-left transition ${
                        isSelected
                          ? 'bg-petrol-soft/55'
                          : 'hover:bg-canvas/70'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className={`h-2 w-2 shrink-0 rounded-full ${meta.dotClass}`}
                            />
                            <span className="truncate text-[13px] font-semibold text-ink">
                              {item.sector.name}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate pl-4 text-[11px] text-ink-muted">
                            {item.sector.neighborhoods}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <span
                            className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${meta.badgeClass}`}
                          >
                            {meta.label}
                          </span>
                          <span className="w-9 text-right font-mono text-xs font-semibold tabular-nums text-ink">
                            {item.coveragePercent}%
                          </span>
                        </div>
                      </div>

                      <div className="mt-2.5 pl-4">
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface">
                          <div
                            className={`h-full rounded-full transition-all ${meta.barClass}`}
                            style={{
                              width: `${Math.max(
                                item.coveragePercent,
                                item.level === 'partial' ? 5 : 0,
                              )}%`,
                            }}
                          />
                        </div>

                        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-secondary">
                          <span>
                            Cuadrantes: {item.exploredCells} cubiertos ·{' '}
                            {item.partialCells} parciales / {item.totalCells}
                          </span>
                          <span className="font-mono tabular-nums">
                            {formatDistance(item.distanceMeters)} ·{' '}
                            {item.businessIds.length} negocio(s)
                          </span>
                        </div>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Inspector lateral del sector seleccionado */}
          <div className="overflow-hidden rounded-xl border border-line bg-white lg:col-span-5">
            {activeSector ? (
              <>
                <div className="border-b border-line bg-canvas px-4 py-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                        Sector seleccionado
                      </span>
                      <h2 className="mt-0.5 text-sm font-semibold text-ink">
                        {activeSector.sector.name}
                      </h2>
                      <p className="mt-0.5 text-[11px] text-ink-secondary">
                        {activeSector.sector.neighborhoods}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleOpenCoverageOnMap(activeSector.sector.id)}
                      className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-petrol px-3 text-[11px] font-semibold text-white transition hover:bg-petrol-hover"
                    >
                      <MapIcon className="h-3.5 w-3.5" />
                      <span>Ver sector</span>
                    </button>
                  </div>

                  <div className="mt-3 grid grid-cols-3 divide-x divide-line rounded-lg border border-line bg-white py-2 text-center">
                    <div>
                      <div className="font-mono text-xs font-semibold tabular-nums text-ink">
                        {activeSector.coveragePercent}%
                      </div>
                      <div className="text-[10px] text-ink-muted">Cobertura</div>
                    </div>
                    <div>
                      <div className="font-mono text-xs font-semibold tabular-nums text-pine">
                        {formatDistance(activeSector.distanceMeters)}
                      </div>
                      <div className="text-[10px] text-ink-muted">Recorrido</div>
                    </div>
                    <div>
                      <div className="font-mono text-xs font-semibold tabular-nums text-ink">
                        {activeSector.validPointCount}
                      </div>
                      <div className="text-[10px] text-ink-muted">Pts válidos</div>
                    </div>
                  </div>
                </div>

                <div className="px-4 py-3.5">
                  <div className="flex flex-col gap-0.5">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                      Establecimientos en este sector ({activeSectorBusinesses.length})
                    </h3>
                    {activeSectorBusinesses.length > 0 && (
                      <span className="text-[11px] text-ink-secondary">
                        {activeSector.visitedBusinessCount} visitado(s) ·{' '}
                        {activeSector.pendingBusinessCount} pendiente(s)
                      </span>
                    )}
                  </div>

                  {activeSectorBusinesses.length === 0 ? (
                    <div className="mt-3 rounded-lg border border-dashed border-line bg-canvas px-4 py-6 text-center">
                      <MapPinIcon className="mx-auto h-5 w-5 text-ink-muted" />
                      <p className="mt-2 text-xs font-medium text-ink">
                        Sin establecimientos registrados en este sector
                      </p>
                      <p className="mt-0.5 text-[11px] text-ink-muted">
                        Zona pendiente de levantamiento comercial en campo.
                      </p>
                    </div>
                  ) : (
                    <ul className="mt-2.5 divide-y divide-line">
                      {activeSectorBusinesses.map((business) => {
                        const meta = BUSINESS_STATUS_META[business.status];
                        return (
                          <li key={business.id}>
                            <button
                              type="button"
                              onClick={() => handleLocateBusiness(business)}
                              className="flex w-full items-center justify-between gap-2 py-2.5 text-left transition hover:text-petrol"
                            >
                              <div className="min-w-0">
                                <div className="truncate text-xs font-semibold text-ink">
                                  {business.name}
                                </div>
                                <div className="truncate text-[11px] text-ink-muted">
                                  {business.address || business.category}
                                </div>
                              </div>
                              <span
                                className={`inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold ${meta.badgeBgClass} ${meta.badgeTextClass}`}
                              >
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`}
                                />
                                {meta.label}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
