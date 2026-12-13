import { useState } from 'react';
import {
  CrosshairIcon,
  PauseIcon,
  PlayIcon,
  SlidersIcon,
  StopIcon,
} from '@/components/common/Icons';
import { openNativeLocationSettings } from '@/features/gps/backgroundGpsAdapter';
import { useTrackStore } from '@/stores/useTrackStore';
import type { Track } from '@/types/track';
import { formatDistance, formatDuration } from '@/utils/geo';

interface ActiveTrackBarProps {
  track: Track;
  onCapturePointNow: () => void;
}

export function ActiveTrackBar({
  track,
  onCapturePointNow,
}: ActiveTrackBarProps) {
  const elapsedSeconds = useTrackStore((state) => state.elapsedSeconds);
  const recoveredAfterReload = useTrackStore((state) => state.recoveredAfterReload);
  const filteredLowAccuracyCount = useTrackStore(
    (state) => state.filteredLowAccuracyCount,
  );
  const gpsTrackerError = useTrackStore((state) => state.gpsTrackerError);
  const backgroundPermissionNeedsSettings = useTrackStore(
    (state) => state.backgroundPermissionNeedsSettings,
  );
  const config = useTrackStore((state) => state.config);

  const pauseActiveTrack = useTrackStore((state) => state.pauseActiveTrack);
  const resumeActiveTrack = useTrackStore((state) => state.resumeActiveTrack);
  const finishActiveTrack = useTrackStore((state) => state.finishActiveTrack);
  const setSettingsOpen = useTrackStore((state) => state.setSettingsOpen);

  const [confirmingFinish, setConfirmingFinish] = useState(false);

  const isRecording = track.status === 'recording';

  return (
    <section
      aria-label="Control de recorrido GPS activo"
      className="pointer-events-auto absolute inset-x-3 bottom-24 z-20 mx-auto max-w-md rounded-3xl border border-slate-200 bg-white/96 p-3.5 shadow-2xl backdrop-blur-md sm:inset-x-auto sm:bottom-6 sm:left-3 sm:w-96"
    >
      {/* Cabecera de estado */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={`h-2.5 w-2.5 rounded-full ${
              isRecording ? 'animate-pulse bg-emerald-500' : 'bg-amber-500'
            }`}
          />
          <span className="text-xs font-bold text-slate-900">
            {isRecording ? 'Recorrido GPS en curso' : 'Recorrido GPS pausado'}
          </span>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
            {track.mode === 'manual' ? 'Manual' : 'Automático'}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          aria-label="Ajustar parámetros de captura GPS"
          title={`Ajustes GPS (${config.minIntervalSeconds}s · ${config.minDistanceMeters}m · ≤${config.maxAccuracyMeters}m)`}
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
        >
          <SlidersIcon className="h-4 w-4" />
        </button>
      </div>

      {recoveredAfterReload && (
        <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-900">
          Recorrido recuperado tras interrupción. Pulsa <strong>Reanudar</strong> para
          continuar o <strong>Finalizar</strong> para cerrarlo.
        </div>
      )}

      {gpsTrackerError && (
        <div className="mt-2 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-800">
          <p>{gpsTrackerError}</p>
          {backgroundPermissionNeedsSettings && (
            <button
              type="button"
              onClick={() => void openNativeLocationSettings()}
              className="mt-1.5 inline-flex cursor-pointer rounded-lg bg-rose-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-800"
            >
              Abrir ajustes de ubicación
            </button>
          )}
        </div>
      )}

      {/* Métricas en vivo */}
      <div className="mt-2.5 grid grid-cols-3 gap-2 rounded-2xl bg-slate-50 p-2.5 text-center">
        <div>
          <div className="font-mono text-sm font-bold text-slate-900">
            {formatDuration(elapsedSeconds)}
          </div>
          <div className="text-[10px] font-medium text-slate-500">Duración</div>
        </div>
        <div>
          <div className="font-mono text-sm font-bold text-emerald-700">
            {formatDistance(track.distanceMeters)}
          </div>
          <div className="text-[10px] font-medium text-slate-500">Distancia</div>
        </div>
        <div>
          <div className="font-mono text-sm font-bold text-slate-900">
            {track.pointCount}
          </div>
          <div className="text-[10px] font-medium text-slate-500">Puntos GPS</div>
        </div>
      </div>

      <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-500">
        <span>
          Regla: cada {config.minIntervalSeconds}s o &gt;{config.minDistanceMeters}m (≤
          {config.maxAccuracyMeters}m)
        </span>
        {filteredLowAccuracyCount > 0 && (
          <span>Filtrados: {filteredLowAccuracyCount}</span>
        )}
      </div>

      {/* Botones de control */}
      {!confirmingFinish ? (
        <div className="mt-3 flex items-center gap-2">
          {isRecording ? (
            <button
              type="button"
              onClick={() => void pauseActiveTrack()}
              className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-3 py-2 text-xs font-semibold text-white transition hover:bg-amber-600"
            >
              <PauseIcon className="h-3.5 w-3.5" />
              <span>Pausar</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void resumeActiveTrack()}
              className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700"
            >
              <PlayIcon className="h-3.5 w-3.5" />
              <span>Reanudar</span>
            </button>
          )}

          {isRecording && (
            <button
              type="button"
              onClick={onCapturePointNow}
              title="Registrar punto GPS ahora"
              className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              <CrosshairIcon className="h-3.5 w-3.5" />
              <span>+ Punto</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setConfirmingFinish(true)}
            className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
          >
            <StopIcon className="h-3.5 w-3.5" />
            <span>Finalizar</span>
          </button>
        </div>
      ) : (
        <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2">
          <span className="text-xs font-semibold text-rose-900">
            ¿Finalizar recorrido?
          </span>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setConfirmingFinish(false)}
              className="cursor-pointer rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700"
            >
              No
            </button>
            <button
              type="button"
              onClick={() => {
                setConfirmingFinish(false);
                void finishActiveTrack();
              }}
              className="cursor-pointer rounded-lg bg-rose-600 px-3 py-1 text-xs font-semibold text-white hover:bg-rose-700"
            >
              Sí, finalizar
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
