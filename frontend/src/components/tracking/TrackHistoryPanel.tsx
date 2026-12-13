import { useMemo } from 'react';
import {
  LayersIcon,
  MapIcon,
  RouteIcon,
  SlidersIcon,
} from '@/components/common/Icons';
import { CoverageAnalysisView } from '@/components/tracking/CoverageAnalysisView';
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
import type { Track } from '@/types/track';
import { formatDistance, formatDuration } from '@/utils/geo';

function formatTrackDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('es-CO', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function toInputDate(date: Date): string {
  const offsetMinutes = date.getTimezoneOffset();
  const local = new Date(date.getTime() - offsetMinutes * 60_000);
  return local.toISOString().slice(0, 10);
}

const STATUS_BADGES: Record<
  Track['status'],
  { label: string; className: string }
> = {
  recording: {
    label: 'Grabando',
    className: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  },
  paused: {
    label: 'Pausado',
    className: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
  },
  completed: {
    label: 'Finalizado',
    className: 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200',
  },
};

export function TrackHistoryPanel() {
  const tracks = useTrackStore((state) => state.tracks);
  const activeTrackId = useTrackStore((state) => state.activeTrackId);
  const viewingTrackId = useTrackStore((state) => state.viewingTrackId);
  const gpsConfig = useTrackStore((state) => state.config);
  const setStartModalOpen = useTrackStore((state) => state.setStartModalOpen);
  const setViewingTrackId = useTrackStore((state) => state.setViewingTrackId);
  const setSettingsOpen = useTrackStore((state) => state.setSettingsOpen);

  const businesses = useBusinessStore((state) => state.businesses);

  const activeSubTab = useCoverageStore((state) => state.activeSubTab);
  const fromDate = useCoverageStore((state) => state.fromDate);
  const toDate = useCoverageStore((state) => state.toDate);
  const coverageConfig = useCoverageStore((state) => state.config);
  const setActiveSubTab = useCoverageStore((state) => state.setActiveSubTab);
  const setDateRange = useCoverageStore((state) => state.setDateRange);
  const clearDateRange = useCoverageStore((state) => state.clearDateRange);

  const setActiveSection = useMapUiStore((state) => state.setActiveSection);

  const activeBusinesses = useMemo(
    () => getActiveBusinesses(businesses),
    [businesses],
  );

  const filteredTracks = useMemo(
    () => filterTracksByDateRange(tracks, fromDate, toDate),
    [tracks, fromDate, toDate],
  );

  const coverageReport = useMemo(
    () => computeCityCoverage(filteredTracks, activeBusinesses, coverageConfig),
    [filteredTracks, activeBusinesses, coverageConfig],
  );

  const handleViewOnMap = (track: Track) => {
    if (track.id === activeTrackId) {
      setViewingTrackId(null);
    } else {
      setViewingTrackId(track.id);
    }
    setActiveSection('map');
  };

  const applyDatePreset = (daysBack: number | null) => {
    if (daysBack === null) {
      clearDateRange();
      return;
    }
    const today = new Date();
    const start = new Date();
    start.setDate(today.getDate() - daysBack);
    setDateRange(toInputDate(start), toInputDate(today));
  };

  return (
    <section
      className="h-full w-full overflow-y-auto bg-slate-50 p-4 sm:p-6"
      aria-label="Historial de recorridos y cobertura de sectores"
    >
      <div className="mx-auto max-w-3xl space-y-4">
        {/* Encabezado y selector de sub-pestaña */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Recorridos y cobertura de Barrancabermeja
              </h2>
              <p className="text-xs text-slate-500">
                GPS: cada {gpsConfig.minIntervalSeconds}s o &gt;
                {gpsConfig.minDistanceMeters}m · Precisión ≤{' '}
                {gpsConfig.maxAccuracyMeters}m
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <SlidersIcon className="h-4 w-4" />
                <span>Ajustes GPS</span>
              </button>

              {activeTrackId ? (
                <button
                  type="button"
                  onClick={() => setActiveSection('map')}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <MapIcon className="h-4 w-4" />
                  <span>Ver recorrido activo</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setStartModalOpen(true)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <RouteIcon className="h-4 w-4" />
                  <span>Iniciar recorrido</span>
                </button>
              )}
            </div>
          </div>

          {/* Sub-pestañas: Historial vs Cobertura */}
          <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setActiveSubTab('history')}
              className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                activeSubTab === 'history'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <RouteIcon className="h-4 w-4" />
              <span>Historial ({filteredTracks.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('coverage')}
              className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                activeSubTab === 'coverage'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayersIcon className="h-4 w-4" />
              <span>Cobertura y sectores ({coverageReport.overallPercent}%)</span>
            </button>
          </div>

          {/* Filtro por fecha (compartido entre historial y cobertura) */}
          <div className="mt-3 flex flex-wrap items-end gap-2 border-t border-slate-100 pt-3">
            <label className="text-[11px] font-semibold text-slate-600">
              Desde
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setDateRange(e.target.value, toDate)}
                className="mt-0.5 block rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
              />
            </label>
            <label className="text-[11px] font-semibold text-slate-600">
              Hasta
              <input
                type="date"
                value={toDate}
                onChange={(e) => setDateRange(fromDate, e.target.value)}
                className="mt-0.5 block rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
              />
            </label>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => applyDatePreset(null)}
                className={`cursor-pointer rounded-xl px-2.5 py-1.5 text-[11px] font-semibold transition ${
                  !fromDate && !toDate
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Todos
              </button>
              <button
                type="button"
                onClick={() => applyDatePreset(0)}
                className="cursor-pointer rounded-xl bg-slate-100 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-200"
              >
                Hoy
              </button>
              <button
                type="button"
                onClick={() => applyDatePreset(7)}
                className="cursor-pointer rounded-xl bg-slate-100 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-200"
              >
                7 días
              </button>
              <button
                type="button"
                onClick={() => applyDatePreset(30)}
                className="cursor-pointer rounded-xl bg-slate-100 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-200"
              >
                30 días
              </button>
            </div>
          </div>
        </div>

        {/* Contenido según sub-pestaña */}
        {activeSubTab === 'coverage' ? (
          <CoverageAnalysisView
            report={coverageReport}
            businesses={activeBusinesses}
          />
        ) : filteredTracks.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
              <RouteIcon className="h-6 w-6" />
            </div>
            <h3 className="text-sm font-bold text-slate-900">
              {tracks.length === 0
                ? 'Todavía no has registrado recorridos'
                : 'No hay recorridos en el rango de fechas seleccionado'}
            </h3>
            <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-slate-500">
              {tracks.length === 0
                ? 'Pulsa "Iniciar recorrido" antes de salir a recorrer un sector de Barrancabermeja.'
                : 'Amplía las fechas o selecciona "Todos" para ver todos los trayectos guardados.'}
            </p>
          </div>
        ) : (
          <ul className="space-y-3">
            {filteredTracks.map((track) => {
              const badge = STATUS_BADGES[track.status];
              const isViewing = viewingTrackId === track.id;

              return (
                <li
                  key={track.id}
                  className={`rounded-2xl border bg-white p-4 shadow-xs transition ${
                    isViewing
                      ? 'border-indigo-400 ring-1 ring-indigo-200'
                      : 'border-slate-200'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                          {track.mode === 'manual' ? 'Manual' : 'Automático'}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            track.syncStatus === 'synced'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-50 text-amber-800'
                          }`}
                        >
                          {track.syncStatus === 'synced' ? 'Sincronizado' : 'Local'}
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm font-bold text-slate-900">
                        {formatTrackDate(track.startedAt)}
                      </p>
                      {track.notes && (
                        <p className="mt-0.5 text-xs text-slate-600">
                          {track.notes}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleViewOnMap(track)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
                    >
                      <MapIcon className="h-3.5 w-3.5" />
                      <span>Ver en mapa</span>
                    </button>
                  </div>

                  <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2.5 text-center">
                    <div>
                      <div className="font-mono text-xs font-bold text-slate-900">
                        {formatDuration(track.durationSeconds)}
                      </div>
                      <div className="text-[10px] text-slate-500">Duración</div>
                    </div>
                    <div>
                      <div className="font-mono text-xs font-bold text-emerald-700">
                        {formatDistance(track.distanceMeters)}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        Distancia aprox.
                      </div>
                    </div>
                    <div>
                      <div className="font-mono text-xs font-bold text-slate-900">
                        {track.pointCount}
                      </div>
                      <div className="text-[10px] text-slate-500">Puntos GPS</div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
