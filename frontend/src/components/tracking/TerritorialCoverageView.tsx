import { useMemo, useState } from 'react';
import {
  ChevronDownIcon,
  ChevronUpIcon,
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

type CoverageTab = 'sectors' | 'methodology';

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
    badgeClass: 'bg-[#FFF3E6] text-[#A04F00]',
    barClass: 'bg-[#C86400]',
    dotClass: 'bg-[#C86400]',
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
  const updateConfig = useCoverageStore((state) => state.updateConfig);
  const resetConfig = useCoverageStore((state) => state.resetConfig);

  const setActiveSection = useMapUiStore((state) => state.setActiveSection);
  const requestViewportCenter = useMapUiStore(
    (state) => state.requestViewportCenter,
  );

  const [headerExpanded, setHeaderExpanded] = useState(true);
  const [activeTab, setActiveTab] = useState<CoverageTab>('sectors');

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
      {/* Cabecera ejecutiva colapsable + pestañas Horizon */}
      <div className="relative shrink-0 border-b border-line bg-white px-4 pt-4 sm:px-6">
        <div className="mx-auto max-w-6xl">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-line bg-canvas text-petrol sm:flex">
                <LayersIcon className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-[19px] font-bold tracking-tight text-ink">
                  Cobertura territorial
                </h1>
                <p className="text-xs text-ink-secondary">
                  Análisis de calles y sectores recorridos · Barrancabermeja
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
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

          {headerExpanded && (
            <dl className="mt-4 flex flex-wrap items-baseline gap-x-8 gap-y-2 border-t border-line/70 pt-3">
              <div>
                <dt className="text-[11px] font-medium text-ink-muted">
                  Avance global
                </dt>
                <dd className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-petrol">
                  {report.overallPercent}%
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-medium text-ink-muted">
                  Sectores explorados
                </dt>
                <dd className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-pine">
                  {report.exploredSectorsCount} / {report.sectors.length}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-medium text-ink-muted">
                  Parciales
                </dt>
                <dd className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-[#C86400]">
                  {report.partialSectorsCount}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-medium text-ink-muted">
                  Pendientes
                </dt>
                <dd className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-ink">
                  {report.pendingSectorsCount}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-medium text-ink-muted">
                  Recorridos analizados
                </dt>
                <dd className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-ink-secondary">
                  {filteredTracks.length}
                </dd>
              </div>
            </dl>
          )}

          {/* Barra de pestañas Horizon */}
          <div
            role="tablist"
            aria-label="Vistas de cobertura territorial"
            className="mt-3 flex items-center gap-6 border-t border-line/70"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'sectors'}
              onClick={() => setActiveTab('sectors')}
              className={`relative py-2.5 text-xs transition ${
                activeTab === 'sectors'
                  ? 'font-semibold text-petrol'
                  : 'font-medium text-ink-secondary hover:text-ink'
              }`}
            >
              Sectores y establecimientos ({report.sectors.length})
              {activeTab === 'sectors' && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-[2.5px] rounded-t-full bg-petrol"
                />
              )}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'methodology'}
              onClick={() => setActiveTab('methodology')}
              className={`relative inline-flex items-center gap-1.5 py-2.5 text-xs transition ${
                activeTab === 'methodology'
                  ? 'font-semibold text-petrol'
                  : 'font-medium text-ink-secondary hover:text-ink'
              }`}
            >
              <SettingsIcon className="h-3.5 w-3.5" />
              <span>Metodología y umbrales</span>
              {activeTab === 'methodology' && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-[2.5px] rounded-t-full bg-petrol"
                />
              )}
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setHeaderExpanded((prev) => !prev)}
          aria-label={
            headerExpanded
              ? 'Contraer indicadores de cobertura'
              : 'Expandir indicadores de cobertura'
          }
          title={headerExpanded ? 'Contraer cabecera' : 'Expandir cabecera'}
          className="absolute -bottom-3 left-1/2 z-10 flex h-6 w-8 -translate-x-1/2 items-center justify-center rounded-full border border-line bg-white text-ink-secondary shadow-xs transition hover:border-petrol hover:text-petrol"
        >
          {headerExpanded ? (
            <ChevronUpIcon className="h-3.5 w-3.5" />
          ) : (
            <ChevronDownIcon className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      {/* Contenido por pestaña */}
      {activeTab === 'sectors' ? (
        <>
          {/* Barra de filtro de fechas + criterio vigente */}
          <div className="shrink-0 border-b border-line bg-white/80 px-4 pt-4 pb-3 sm:px-6">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-medium text-ink-secondary">
                  Periodo:
                </span>
                <input
                  aria-label="Filtrar cobertura desde"
                  type="date"
                  value={fromDate}
                  onChange={(e) => setDateRange(e.target.value, toDate)}
                  className="h-8 rounded-lg border border-line bg-white px-2.5 text-xs text-ink outline-none focus:border-petrol"
                />
                <span className="text-ink-muted">—</span>
                <input
                  aria-label="Filtrar cobertura hasta"
                  type="date"
                  value={toDate}
                  onChange={(e) => setDateRange(fromDate, e.target.value)}
                  className="h-8 rounded-lg border border-line bg-white px-2.5 text-xs text-ink outline-none focus:border-petrol"
                />
                {(fromDate || toDate) && (
                  <button
                    type="button"
                    onClick={clearDateRange}
                    className="rounded-md px-2 py-1 text-[11px] font-semibold text-petrol hover:bg-petrol-soft"
                  >
                    Limpiar
                  </button>
                )}
              </div>

              <p className="font-mono text-[11px] text-ink-muted">
                Cuadrante {config.cellSizeMeters} m · ≥{config.minPointsPerCell}{' '}
                pts · ≥{config.minDistancePerCellMeters} m · ≤
                {config.maxPointAccuracyMeters} m
              </p>
            </div>
          </div>

          {/* Disposición de dos columnas: sectores + inspector territorial */}
          <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6">
            <div className="mx-auto grid max-w-6xl grid-cols-1 gap-4 lg:grid-cols-12">
              {/* Lista de sectores de Barrancabermeja */}
              <div className="overflow-hidden rounded-xl border border-line bg-white shadow-[0_1px_3px_rgba(29,45,62,0.04)] lg:col-span-7">
                <div className="border-b border-line bg-canvas px-4 py-2.5 text-[11px] font-semibold text-ink-secondary">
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
                          className={`relative w-full px-4 py-3.5 text-left transition ${
                            isSelected
                              ? 'bg-petrol-soft/50'
                              : 'hover:bg-canvas/70'
                          }`}
                        >
                          {isSelected && (
                            <span
                              aria-hidden="true"
                              className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-petrol"
                            />
                          )}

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
                                className={`rounded px-2 py-0.5 text-[10px] font-semibold ${meta.badgeClass}`}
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
              <div className="overflow-hidden rounded-xl border border-line bg-white shadow-[0_1px_3px_rgba(29,45,62,0.04)] lg:col-span-5">
                {activeSector ? (
                  <>
                    <div className="border-b border-line bg-white px-4 py-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-petrol">
                            Sector seleccionado
                          </span>
                          <h2 className="mt-0.5 text-[15px] font-bold text-ink">
                            {activeSector.sector.name}
                          </h2>
                          <p className="mt-0.5 text-[11px] text-ink-secondary">
                            {activeSector.sector.neighborhoods}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            handleOpenCoverageOnMap(activeSector.sector.id)
                          }
                          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-petrol px-3 text-[11px] font-semibold text-white transition hover:bg-petrol-hover"
                        >
                          <MapIcon className="h-3.5 w-3.5" />
                          <span>Ver sector</span>
                        </button>
                      </div>

                      <dl className="mt-3 grid grid-cols-3 gap-3 border-t border-line/70 pt-2.5">
                        <div>
                          <dt className="text-[10px] text-ink-muted">
                            Cobertura
                          </dt>
                          <dd className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-petrol">
                            {activeSector.coveragePercent}%
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[10px] text-ink-muted">
                            Recorrido
                          </dt>
                          <dd className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-pine">
                            {formatDistance(activeSector.distanceMeters)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[10px] text-ink-muted">
                            Pts válidos
                          </dt>
                          <dd className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-ink">
                            {activeSector.validPointCount}
                          </dd>
                        </div>
                      </dl>
                    </div>

                    <div className="bg-canvas/45 px-4 py-3.5">
                      <div className="flex flex-col gap-0.5">
                        <h3 className="text-[11px] font-semibold text-ink-secondary">
                          Establecimientos en este sector (
                          {activeSectorBusinesses.length})
                        </h3>
                        {activeSectorBusinesses.length > 0 && (
                          <span className="text-[11px] text-ink-muted">
                            {activeSector.visitedBusinessCount} visitado(s) ·{' '}
                            {activeSector.pendingBusinessCount} pendiente(s)
                          </span>
                        )}
                      </div>

                      {activeSectorBusinesses.length === 0 ? (
                        <div className="mt-3 rounded-lg border border-dashed border-line-strong bg-white px-4 py-6 text-center">
                          <MapPinIcon className="mx-auto h-5 w-5 text-ink-muted" />
                          <p className="mt-2 text-xs font-semibold text-ink">
                            Sin establecimientos registrados en este sector
                          </p>
                          <p className="mt-0.5 text-[11px] text-ink-secondary">
                            Zona pendiente de levantamiento comercial en campo.
                          </p>
                        </div>
                      ) : (
                        <ul className="mt-2.5 divide-y divide-line overflow-hidden rounded-lg border border-line bg-white">
                          {activeSectorBusinesses.map((business) => {
                            const meta = BUSINESS_STATUS_META[business.status];
                            return (
                              <li key={business.id}>
                                <button
                                  type="button"
                                  onClick={() => handleLocateBusiness(business)}
                                  className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left transition hover:bg-petrol-soft/35"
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
                                    className={`inline-flex shrink-0 items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold ${meta.badgeBgClass} ${meta.badgeTextClass}`}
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
        </>
      ) : (
        /* Pestaña de metodología configurable de cobertura */
        <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6">
          <div className="mx-auto max-w-4xl rounded-xl border border-line bg-white p-5 shadow-[0_1px_3px_rgba(29,45,62,0.04)]">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
              <div>
                <h2 className="text-sm font-semibold text-ink">
                  Criterio configurable de cobertura territorial
                </h2>
                <p className="mt-1 max-w-2xl text-xs leading-relaxed text-ink-secondary">
                  Una calle o cuadrante no se marca como explorado solo porque el
                  GPS pasó cerca. Debe cumplir simultáneamente con la precisión
                  mínima, cantidad de puntos y distancia recorrida dentro de la
                  celda.
                </p>
              </div>
              <button
                type="button"
                onClick={resetConfig}
                className="h-8 rounded-lg border border-line bg-white px-3 text-xs font-medium text-petrol transition hover:border-petrol hover:bg-petrol-soft"
              >
                Restablecer valores por defecto
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block text-xs font-medium text-ink-secondary">
                Tamaño de cuadrante (m)
                <input
                  type="number"
                  min={100}
                  max={600}
                  step={50}
                  value={config.cellSizeMeters}
                  onChange={(e) =>
                    updateConfig({ cellSizeMeters: Number(e.target.value) })
                  }
                  className="mt-1.5 h-9 w-full rounded-lg border border-line bg-canvas px-3 font-mono text-xs text-ink outline-none focus:border-petrol focus:bg-white"
                />
              </label>

              <label className="block text-xs font-medium text-ink-secondary">
                Mín. puntos GPS por cuadrante
                <input
                  type="number"
                  min={2}
                  max={20}
                  value={config.minPointsPerCell}
                  onChange={(e) =>
                    updateConfig({ minPointsPerCell: Number(e.target.value) })
                  }
                  className="mt-1.5 h-9 w-full rounded-lg border border-line bg-canvas px-3 font-mono text-xs text-ink outline-none focus:border-petrol focus:bg-white"
                />
              </label>

              <label className="block text-xs font-medium text-ink-secondary">
                Distancia mín. dentro del cuadrante (m)
                <input
                  type="number"
                  min={20}
                  max={500}
                  step={10}
                  value={config.minDistancePerCellMeters}
                  onChange={(e) =>
                    updateConfig({
                      minDistancePerCellMeters: Number(e.target.value),
                    })
                  }
                  className="mt-1.5 h-9 w-full rounded-lg border border-line bg-canvas px-3 font-mono text-xs text-ink outline-none focus:border-petrol focus:bg-white"
                />
              </label>

              <label className="block text-xs font-medium text-ink-secondary">
                Precisión máx. punto válido (m)
                <input
                  type="number"
                  min={10}
                  max={150}
                  step={5}
                  value={config.maxPointAccuracyMeters}
                  onChange={(e) =>
                    updateConfig({
                      maxPointAccuracyMeters: Number(e.target.value),
                    })
                  }
                  className="mt-1.5 h-9 w-full rounded-lg border border-line bg-canvas px-3 font-mono text-xs text-ink outline-none focus:border-petrol focus:bg-white"
                />
              </label>

              <label className="block text-xs font-medium text-ink-secondary sm:col-span-2">
                % de cuadrantes cubiertos para marcar sector como Explorado
                <input
                  type="number"
                  min={20}
                  max={95}
                  step={5}
                  value={config.sectorExploredThresholdPercent}
                  onChange={(e) =>
                    updateConfig({
                      sectorExploredThresholdPercent: Number(e.target.value),
                    })
                  }
                  className="mt-1.5 h-9 w-full rounded-lg border border-line bg-canvas px-3 font-mono text-xs text-ink outline-none focus:border-petrol focus:bg-white"
                />
              </label>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
