import { useMemo, useState } from 'react';
import {
  LayersIcon,
  MapIcon,
  MapPinIcon,
  SlidersIcon,
} from '@/components/common/Icons';
import { useBusinessStore } from '@/stores/useBusinessStore';
import { useCoverageStore } from '@/stores/useCoverageStore';
import { useMapUiStore } from '@/stores/useMapUiStore';
import { BUSINESS_STATUS_META, type Business } from '@/types/business';
import type { CityCoverageReport, CoverageLevel } from '@/types/coverage';
import { formatDistance } from '@/utils/geo';
import { USER_LOCATION_FOCUS_ZOOM } from '@/utils/mapConfig';

const LEVEL_META: Record<
  CoverageLevel,
  { label: string; badgeClass: string; barClass: string }
> = {
  explored: {
    label: 'Explorado',
    badgeClass: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
    barClass: 'bg-emerald-600',
  },
  partial: {
    label: 'Parcial',
    badgeClass: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
    barClass: 'bg-amber-500',
  },
  pending: {
    label: 'Pendiente',
    badgeClass: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200',
    barClass: 'bg-slate-300',
  },
};

interface CoverageAnalysisViewProps {
  report: CityCoverageReport;
  businesses: Business[];
}

export function CoverageAnalysisView({
  report,
  businesses,
}: CoverageAnalysisViewProps) {
  const config = useCoverageStore((state) => state.config);
  const selectedSectorId = useCoverageStore((state) => state.selectedSectorId);
  const setShowCoverageOverlay = useCoverageStore(
    (state) => state.setShowCoverageOverlay,
  );
  const setSelectedSectorId = useCoverageStore(
    (state) => state.setSelectedSectorId,
  );
  const updateConfig = useCoverageStore((state) => state.updateConfig);
  const resetConfig = useCoverageStore((state) => state.resetConfig);

  const setActiveSection = useMapUiStore((state) => state.setActiveSection);
  const requestViewportCenter = useMapUiStore(
    (state) => state.requestViewportCenter,
  );
  const selectBusiness = useBusinessStore((state) => state.selectBusiness);

  const [showConfigForm, setShowConfigForm] = useState(false);
  const [expandedSectorId, setExpandedSectorId] = useState<string | null>(
    selectedSectorId,
  );

  const businessMap = useMemo(
    () => new Map(businesses.map((b) => [b.id, b])),
    [businesses],
  );

  const handleOpenCoverageOnMap = (sectorId?: string) => {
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
    <div className="space-y-4">
      {/* Tarjeta resumen de cobertura */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Cobertura comercial de Barrancabermeja
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              {report.totalTracksAnalyzed} recorrido(s) analizados ·{' '}
              {formatDistance(report.totalDistanceMeters)} válidos en ruta
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowConfigForm((prev) => !prev)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <SlidersIcon className="h-3.5 w-3.5" />
              <span>Metodología</span>
            </button>
            <button
              type="button"
              onClick={() => handleOpenCoverageOnMap()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <LayersIcon className="h-4 w-4" />
              <span>Ver cobertura en mapa</span>
            </button>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-xl bg-slate-50 p-2.5 text-center">
            <div className="text-lg font-bold text-slate-900">
              {report.overallPercent}%
            </div>
            <div className="text-[11px] text-slate-500">Cuadrantes cubiertos</div>
          </div>
          <div className="rounded-xl bg-emerald-50 p-2.5 text-center">
            <div className="text-lg font-bold text-emerald-700">
              {report.exploredSectorsCount}
            </div>
            <div className="text-[11px] text-emerald-800">Sectores explorados</div>
          </div>
          <div className="rounded-xl bg-amber-50 p-2.5 text-center">
            <div className="text-lg font-bold text-amber-700">
              {report.partialSectorsCount}
            </div>
            <div className="text-[11px] text-amber-800">Sectores parciales</div>
          </div>
          <div className="rounded-xl bg-slate-100 p-2.5 text-center">
            <div className="text-lg font-bold text-slate-700">
              {report.pendingSectorsCount}
            </div>
            <div className="text-[11px] text-slate-600">Sectores pendientes</div>
          </div>
        </div>

        {/* Parámetros configurables de metodología */}
        {showConfigForm && (
          <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900">
                Metodología configurable de cobertura
              </span>
              <button
                type="button"
                onClick={resetConfig}
                className="cursor-pointer text-[11px] font-semibold text-blue-700 hover:underline"
              >
                Restablecer valores
              </button>
            </div>
            <p className="mb-3 text-[11px] leading-relaxed text-slate-600">
              Un cuadrante de calles no se marca como <strong>Explorado</strong> solo
              porque el GPS pasó cerca una vez: debe cumplir simultáneamente con el
              mínimo de puntos válidos, distancia mínima recorrida dentro del cuadrante
              y precisión GPS aceptable.
            </p>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <label className="block text-[11px] font-semibold text-slate-700">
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
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                />
              </label>

              <label className="block text-[11px] font-semibold text-slate-700">
                Mín. puntos GPS por cuadrante
                <input
                  type="number"
                  min={2}
                  max={20}
                  value={config.minPointsPerCell}
                  onChange={(e) =>
                    updateConfig({ minPointsPerCell: Number(e.target.value) })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                />
              </label>

              <label className="block text-[11px] font-semibold text-slate-700">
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
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                />
              </label>

              <label className="block text-[11px] font-semibold text-slate-700">
                Precisión máx. de punto válido (m)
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
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                />
              </label>

              <label className="block text-[11px] font-semibold text-slate-700 sm:col-span-2">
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
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                />
              </label>
            </div>
          </div>
        )}
      </div>

      {/* Tarjetas por sector */}
      <ul className="space-y-3">
        {report.sectors.map((item) => {
          const meta = LEVEL_META[item.level];
          const isExpanded = expandedSectorId === item.sector.id;
          const sectorBusinesses = item.businessIds
            .map((id) => businessMap.get(id))
            .filter((b): b is Business => Boolean(b));

          return (
            <li
              key={item.sector.id}
              className={`rounded-2xl border bg-white p-4 shadow-xs transition ${
                selectedSectorId === item.sector.id
                  ? 'border-slate-900 ring-1 ring-slate-300'
                  : 'border-slate-200'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
                    >
                      {meta.label}
                    </span>
                    <span className="font-mono text-xs font-bold text-slate-800">
                      {item.coveragePercent}%
                    </span>
                  </div>
                  <h4 className="mt-1 text-sm font-bold text-slate-900">
                    {item.sector.name}
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    {item.sector.neighborhoods}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleOpenCoverageOnMap(item.sector.id)}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <MapIcon className="h-3.5 w-3.5" />
                  <span>Ver sector</span>
                </button>
              </div>

              {/* Barra de progreso */}
              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full transition-all ${meta.barClass}`}
                  style={{ width: `${Math.max(item.coveragePercent, item.level === 'partial' ? 6 : 0)}%` }}
                />
              </div>

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                <span>
                  Cuadrantes: <strong>{item.exploredCells}</strong> cubiertos ·{' '}
                  <strong>{item.partialCells}</strong> parciales / {item.totalCells}
                </span>
                <span>
                  Ruta: <strong>{formatDistance(item.distanceMeters)}</strong> (
                  {item.validPointCount} pts)
                </span>
              </div>

              {/* Establecimientos encontrados en el sector */}
              <div className="mt-3 border-t border-slate-100 pt-2.5">
                <button
                  type="button"
                  onClick={() =>
                    setExpandedSectorId(isExpanded ? null : item.sector.id)
                  }
                  className="flex w-full cursor-pointer items-center justify-between text-left text-xs font-semibold text-slate-800 hover:text-blue-700"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <MapPinIcon className="h-3.5 w-3.5 text-slate-500" />
                    Establecimientos en este sector ({sectorBusinesses.length})
                    {sectorBusinesses.length > 0 && (
                      <span className="text-[11px] font-normal text-slate-500">
                        · {item.visitedBusinessCount} visitado(s),{' '}
                        {item.pendingBusinessCount} pendiente(s)
                      </span>
                    )}
                  </span>
                  <span className="text-[11px] text-blue-700">
                    {isExpanded ? 'Ocultar' : 'Ver listado'}
                  </span>
                </button>

                {isExpanded && (
                  <div className="mt-2">
                    {sectorBusinesses.length === 0 ? (
                      <p className="rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-500">
                        Aún no hay establecimientos registrados en este sector.
                      </p>
                    ) : (
                      <ul className="space-y-1.5">
                        {sectorBusinesses.map((business) => {
                          const statusMeta = BUSINESS_STATUS_META[business.status];
                          return (
                            <li key={business.id}>
                              <button
                                type="button"
                                onClick={() => handleLocateBusiness(business)}
                                className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-left text-xs transition hover:border-blue-300 hover:bg-blue-50/50"
                              >
                                <div className="min-w-0">
                                  <div className="truncate font-semibold text-slate-900">
                                    {business.name}
                                  </div>
                                  <div className="truncate text-[11px] text-slate-500">
                                    {business.address || business.category}
                                  </div>
                                </div>
                                <span
                                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusMeta.badgeBgClass} ${statusMeta.badgeTextClass}`}
                                >
                                  {statusMeta.label}
                                </span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
