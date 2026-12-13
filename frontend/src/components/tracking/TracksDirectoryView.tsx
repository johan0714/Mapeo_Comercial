import { useMemo } from 'react';
import {
  MapIcon,
  RouteIcon,
  SlidersIcon,
} from '@/components/common/Icons';
import { filterTracksByDateRange } from '@/features/gps/coverageAnalysis';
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

const STATUS_STYLE: Record<
  Track['status'],
  { label: string; badgeClass: string; dotClass: string }
> = {
  recording: {
    label: 'En curso',
    badgeClass: 'bg-pine-soft text-pine',
    dotClass: 'bg-pine',
  },
  paused: {
    label: 'Pausado',
    badgeClass: 'bg-[#FEF7EC] text-[#92400E]',
    dotClass: 'bg-[#B45309]',
  },
  completed: {
    label: 'Finalizado',
    badgeClass: 'bg-petrol-soft text-petrol',
    dotClass: 'bg-petrol',
  },
};

export function TracksDirectoryView() {
  const tracks = useTrackStore((state) => state.tracks);
  const activeTrackId = useTrackStore((state) => state.activeTrackId);
  const viewingTrackId = useTrackStore((state) => state.viewingTrackId);
  const setStartModalOpen = useTrackStore((state) => state.setStartModalOpen);
  const setViewingTrackId = useTrackStore((state) => state.setViewingTrackId);
  const setSettingsOpen = useTrackStore((state) => state.setSettingsOpen);

  const fromDate = useCoverageStore((state) => state.fromDate);
  const toDate = useCoverageStore((state) => state.toDate);
  const setDateRange = useCoverageStore((state) => state.setDateRange);
  const clearDateRange = useCoverageStore((state) => state.clearDateRange);

  const setActiveSection = useMapUiStore((state) => state.setActiveSection);

  const filteredTracks = useMemo(
    () => filterTracksByDateRange(tracks, fromDate, toDate),
    [tracks, fromDate, toDate],
  );

  const totalDistanceMeters = useMemo(
    () => filteredTracks.reduce((sum, t) => sum + t.distanceMeters, 0),
    [filteredTracks],
  );
  const totalPoints = useMemo(
    () => filteredTracks.reduce((sum, t) => sum + t.pointCount, 0),
    [filteredTracks],
  );

  const handleViewOnMap = (track: Track) => {
    setViewingTrackId(track.id === activeTrackId ? null : track.id);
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
      aria-label="Mis recorridos GPS"
      className="flex h-full w-full flex-col overflow-hidden bg-canvas"
    >
      {/* Encabezado limpio */}
      <div className="shrink-0 border-b border-line bg-white px-4 py-4 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-ink">
              Mis recorridos
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-secondary">
              <span>
                Registrados:{' '}
                <strong className="font-mono font-semibold tabular-nums text-ink">
                  {filteredTracks.length}
                </strong>
              </span>
              <span className="text-line-strong">·</span>
              <span>
                Distancia:{' '}
                <strong className="font-mono font-semibold tabular-nums text-pine">
                  {formatDistance(totalDistanceMeters)}
                </strong>
              </span>
              <span className="text-line-strong">·</span>
              <span>
                Puntos GPS:{' '}
                <strong className="font-mono font-semibold tabular-nums text-ink">
                  {totalPoints}
                </strong>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-xs font-medium text-ink-secondary transition hover:bg-surface hover:text-ink"
            >
              <SlidersIcon className="h-3.5 w-3.5" />
              <span>Ajustes GPS</span>
            </button>

            {activeTrackId ? (
              <button
                type="button"
                onClick={() => setActiveSection('map')}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-pine px-3.5 text-xs font-semibold text-white transition hover:bg-pine-hover"
              >
                <MapIcon className="h-4 w-4" />
                <span>Ver recorrido activo</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setStartModalOpen(true)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-petrol px-3.5 text-xs font-semibold text-white transition hover:bg-petrol-hover"
              >
                <RouteIcon className="h-4 w-4" />
                <span>Iniciar recorrido</span>
              </button>
            )}
          </div>
        </div>

        {/* Filtro por fechas */}
        <div className="mx-auto mt-4 flex max-w-6xl flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs text-ink-secondary">
            <label className="sr-only" htmlFor="tracks-from-date">
              Desde
            </label>
            <input
              id="tracks-from-date"
              type="date"
              value={fromDate}
              onChange={(e) => setDateRange(e.target.value, toDate)}
              className="h-8 rounded-lg border border-line bg-canvas px-2.5 text-xs text-ink outline-none focus:border-petrol focus:bg-white"
            />
            <span className="text-ink-muted">—</span>
            <label className="sr-only" htmlFor="tracks-to-date">
              Hasta
            </label>
            <input
              id="tracks-to-date"
              type="date"
              value={toDate}
              onChange={(e) => setDateRange(fromDate, e.target.value)}
              className="h-8 rounded-lg border border-line bg-canvas px-2.5 text-xs text-ink outline-none focus:border-petrol focus:bg-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-line bg-canvas p-0.5">
            <button
              type="button"
              onClick={() => applyDatePreset(null)}
              className={`rounded-md px-2.5 py-1 text-[11px] transition ${
                !fromDate && !toDate
                  ? 'bg-petrol font-semibold text-white'
                  : 'font-medium text-ink-secondary hover:bg-surface hover:text-ink'
              }`}
            >
              Todos
            </button>
            <button
              type="button"
              onClick={() => applyDatePreset(0)}
              className="rounded-md px-2.5 py-1 text-[11px] font-medium text-ink-secondary hover:bg-surface hover:text-ink"
            >
              Hoy
            </button>
            <button
              type="button"
              onClick={() => applyDatePreset(7)}
              className="rounded-md px-2.5 py-1 text-[11px] font-medium text-ink-secondary hover:bg-surface hover:text-ink"
            >
              7 días
            </button>
            <button
              type="button"
              onClick={() => applyDatePreset(30)}
              className="rounded-md px-2.5 py-1 text-[11px] font-medium text-ink-secondary hover:bg-surface hover:text-ink"
            >
              30 días
            </button>
          </div>
        </div>
      </div>

      {/* Tabla / listado de recorridos */}
      <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6">
        <div className="mx-auto max-w-6xl">
          {filteredTracks.length === 0 ? (
            <div className="rounded-xl border border-line bg-white px-6 py-12 text-center">
              <RouteIcon className="mx-auto h-7 w-7 text-ink-muted" />
              <p className="mt-3 text-sm font-semibold text-ink">
                {tracks.length === 0
                  ? 'Todavía no hay recorridos registrados'
                  : 'No hay recorridos dentro del rango de fechas'}
              </p>
              <p className="mx-auto mt-1 max-w-md text-xs text-ink-secondary">
                {tracks.length === 0
                  ? 'Inicia un recorrido manual o automático para registrar tu trayecto GPS por Barrancabermeja.'
                  : 'Amplía el rango de fechas o selecciona Todos para consultar el historial completo.'}
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-line bg-white">
              {/* Tabla escritorio */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-line bg-canvas text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                      <th className="px-4 py-2.5">Recorrido</th>
                      <th className="px-4 py-2.5">Fecha</th>
                      <th className="px-4 py-2.5">Modalidad</th>
                      <th className="px-4 py-2.5 text-right">Distancia</th>
                      <th className="px-4 py-2.5 text-right">Duración</th>
                      <th className="px-4 py-2.5 text-right">Puntos GPS</th>
                      <th className="px-4 py-2.5">Estado</th>
                      <th className="px-4 py-2.5 text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {filteredTracks.map((track) => {
                      const statusStyle = STATUS_STYLE[track.status];
                      const isViewing = viewingTrackId === track.id;

                      return (
                        <tr
                          key={track.id}
                          className={`transition hover:bg-canvas/70 ${
                            isViewing ? 'bg-petrol-soft/45' : ''
                          }`}
                        >
                          <td className="px-4 py-3 font-semibold text-ink">
                            {track.notes || 'Recorrido sin etiqueta'}
                          </td>
                          <td className="px-4 py-3 text-ink-secondary">
                            {formatTrackDate(track.startedAt)}
                          </td>
                          <td className="px-4 py-3 text-ink-secondary">
                            {track.mode === 'manual' ? 'Manual' : 'Automático'}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums font-medium text-pine">
                            {formatDistance(track.distanceMeters)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums text-ink-secondary">
                            {formatDuration(track.durationSeconds)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums text-ink-secondary">
                            {track.pointCount}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-semibold ${statusStyle.badgeClass}`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${statusStyle.dotClass}`}
                              />
                              {statusStyle.label}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => handleViewOnMap(track)}
                              className="inline-flex h-7 items-center gap-1 rounded-md border border-line bg-white px-2.5 text-[11px] font-medium text-ink transition hover:bg-surface"
                            >
                              <MapIcon className="h-3.5 w-3.5 text-petrol" />
                              <span>Ver en mapa</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Lista móvil */}
              <ul className="divide-y divide-line md:hidden">
                {filteredTracks.map((track) => {
                  const statusStyle = STATUS_STYLE[track.status];

                  return (
                    <li key={track.id} className="px-4 py-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold text-ink">
                            {track.notes || 'Recorrido sin etiqueta'}
                          </div>
                          <div className="mt-0.5 text-[11px] text-ink-muted">
                            {formatTrackDate(track.startedAt)} ·{' '}
                            {track.mode === 'manual' ? 'Manual' : 'Automático'}
                          </div>
                        </div>
                        <span
                          className={`inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold ${statusStyle.badgeClass}`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${statusStyle.dotClass}`}
                          />
                          {statusStyle.label}
                        </span>
                      </div>

                      <div className="mt-2.5 flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-3 font-mono text-[11px] tabular-nums text-ink-secondary">
                          <span className="font-semibold text-pine">
                            {formatDistance(track.distanceMeters)}
                          </span>
                          <span>{formatDuration(track.durationSeconds)}</span>
                          <span>{track.pointCount} pts</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleViewOnMap(track)}
                          className="inline-flex h-7 items-center gap-1 rounded-md border border-line bg-canvas px-2.5 text-[11px] font-medium text-ink"
                        >
                          <MapIcon className="h-3.5 w-3.5 text-petrol" />
                          <span>Mapa</span>
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
