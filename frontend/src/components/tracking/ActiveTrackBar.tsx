import { useState } from 'react';
import {
  CrosshairIcon,
  PauseIcon,
  PlayIcon,
  SlidersIcon,
  StopIcon,
} from '@/components/common/Icons';
import {
  getGpsPlatformCapabilities,
  openNativeLocationSettings,
} from '@/features/gps/backgroundGpsAdapter';
import { useWakeLock } from '@/hooks/useWakeLock';
import { useTrackStore } from '@/stores/useTrackStore';
import {
  resolveTrackColor,
  TRACK_COLOR_PRESETS,
  type Track,
} from '@/types/track';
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
  const updateTrackColor = useTrackStore((state) => state.updateTrackColor);
  const setSettingsOpen = useTrackStore((state) => state.setSettingsOpen);

  const [confirmingFinish, setConfirmingFinish] = useState(false);
  const [keepScreenAwake, setKeepScreenAwake] = useState(true);

  const isRecording = track.status === 'recording';
  const activeColor = resolveTrackColor(track.color, '#107E3E');
  const capabilities = getGpsPlatformCapabilities();
  const isWebForeground = !capabilities.supportsBackgroundTracking;
  const wakeLock = useWakeLock(isRecording && isWebForeground && keepScreenAwake);

  return (
    <section
      aria-label="Control de recorrido GPS activo"
      className="pointer-events-auto absolute inset-x-3 bottom-16 z-20 mx-auto max-w-md rounded-xl border border-line bg-white/96 p-3.5 shadow-[0_6px_22px_rgba(28,31,34,0.1)] backdrop-blur-sm sm:inset-x-auto sm:bottom-6 sm:left-3 sm:w-[356px]"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={`h-2 w-2 rounded-full ${
              isRecording ? 'animate-pulse bg-pine' : 'bg-[#B45309]'
            }`}
          />
          <span className="text-xs font-semibold text-ink">
            {isRecording ? 'Recorrido GPS en curso' : 'Recorrido GPS pausado'}
          </span>
          <span className="rounded bg-surface px-1.5 py-0.5 text-[10px] font-medium text-ink-secondary">
            {track.mode === 'manual' ? 'Manual' : 'Automático'}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          aria-label="Ajustar parámetros de captura GPS"
          title={`Ajustes GPS (${config.minIntervalSeconds}s · ${config.minDistanceMeters}m · ≤${config.maxAccuracyMeters}m)`}
          className="flex h-7 w-7 items-center justify-center rounded-md text-ink-muted transition hover:bg-surface hover:text-ink"
        >
          <SlidersIcon className="h-3.5 w-3.5" />
        </button>
      </div>

      {recoveredAfterReload && (
        <div className="mt-2 rounded-lg border border-[#F0D9B5] bg-[#FEF7EC] px-2.5 py-1.5 text-[11px] text-[#78350F]">
          Recorrido recuperado tras interrupción. Pulsa <strong>Reanudar</strong> o{' '}
          <strong>Finalizar</strong>.
        </div>
      )}

      {gpsTrackerError && (
        <div className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-800">
          <p>{gpsTrackerError}</p>
          {backgroundPermissionNeedsSettings && (
            <button
              type="button"
              onClick={() => void openNativeLocationSettings()}
              className="mt-1.5 inline-flex rounded-md bg-rose-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-800"
            >
              Abrir ajustes de ubicación
            </button>
          )}
        </div>
      )}

      {/* Telemetría compacta con divisores finos */}
      <div className="mt-2.5 grid grid-cols-3 divide-x divide-line rounded-lg border border-line bg-canvas py-2 text-center">
        <div>
          <div className="font-mono text-xs font-semibold tabular-nums text-ink">
            {formatDuration(elapsedSeconds)}
          </div>
          <div className="text-[10px] text-ink-muted">Duración</div>
        </div>
        <div>
          <div className="font-mono text-xs font-semibold tabular-nums text-pine">
            {formatDistance(track.distanceMeters)}
          </div>
          <div className="text-[10px] text-ink-muted">Distancia</div>
        </div>
        <div>
          <div className="font-mono text-xs font-semibold tabular-nums text-ink">
            {track.pointCount}
          </div>
          <div className="text-[10px] text-ink-muted">Puntos GPS</div>
        </div>
      </div>

      {/* Selector rápido de color del tramo en vivo */}
      <div className="mt-2 flex items-center justify-between gap-2 text-[10px] text-ink-muted">
        <span>Color del tramo:</span>
        <div className="flex items-center gap-1.5" role="group" aria-label="Cambiar color del recorrido activo">
          {TRACK_COLOR_PRESETS.map((preset) => {
            const selected = activeColor.toLowerCase() === preset.hex.toLowerCase();
            return (
              <button
                key={preset.hex}
                type="button"
                onClick={() => void updateTrackColor(track.id, preset.hex)}
                title={`${preset.label} (${preset.description})`}
                aria-label={`Asignar color ${preset.label}`}
                className={`h-4 w-4 rounded-full transition ${
                  selected
                    ? 'scale-110 ring-2 ring-ink ring-offset-1'
                    : 'opacity-80 hover:scale-110 hover:opacity-100'
                }`}
                style={{ backgroundColor: preset.hex }}
              />
            );
          })}
        </div>
      </div>

      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5 text-[10px] text-ink-muted">
        <span>
          Cada {config.minIntervalSeconds}s o &gt;{config.minDistanceMeters}m (≤
          {config.maxAccuracyMeters}m)
        </span>
        <div className="flex items-center gap-2">
          {filteredLowAccuracyCount > 0 && (
            <span>Filtrados: {filteredLowAccuracyCount}</span>
          )}
          {isWebForeground && wakeLock.isSupported && (
            <button
              type="button"
              onClick={() => setKeepScreenAwake((prev) => !prev)}
              title="Evita que la pantalla se apague automáticamente mientras grabas en el navegador"
              className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold transition ${
                keepScreenAwake && wakeLock.isActive
                  ? 'bg-pine-soft text-pine'
                  : 'bg-surface text-ink-secondary hover:bg-surface-hover'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  keepScreenAwake && wakeLock.isActive
                    ? 'bg-pine'
                    : 'bg-ink-muted'
                }`}
              />
              {keepScreenAwake ? 'Pantalla activa' : 'Reposo normal'}
            </button>
          )}
        </div>
      </div>

      {isWebForeground && isRecording && (
        <p className="mt-1 text-[10px] leading-snug text-ink-muted">
          En navegador el GPS se pausa si bloqueas el celular; para grabar con
          pantalla apagada usa la app Android.
        </p>
      )}

      {!confirmingFinish ? (
        <div className="mt-3 flex items-center gap-1.5">
          {isRecording ? (
            <button
              type="button"
              onClick={() => void pauseActiveTrack()}
              className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg border border-line bg-canvas px-3 text-xs font-semibold text-ink transition hover:bg-surface"
            >
              <PauseIcon className="h-3 w-3 text-[#B45309]" />
              <span>Pausar</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void resumeActiveTrack()}
              className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg bg-pine px-3 text-xs font-semibold text-white transition hover:bg-pine-hover"
            >
              <PlayIcon className="h-3 w-3" />
              <span>Reanudar</span>
            </button>
          )}

          {isRecording && (
            <button
              type="button"
              onClick={onCapturePointNow}
              title="Registrar punto GPS ahora"
              className="inline-flex h-8 items-center justify-center gap-1 rounded-lg border border-line bg-white px-2.5 text-xs font-medium text-ink-secondary transition hover:bg-surface hover:text-ink"
            >
              <CrosshairIcon className="h-3.5 w-3.5" />
              <span>+ Punto</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setConfirmingFinish(true)}
            className="inline-flex h-8 items-center justify-center gap-1 rounded-lg border border-line bg-white px-2.5 text-xs font-medium text-rose-700 transition hover:border-rose-200 hover:bg-rose-50"
          >
            <StopIcon className="h-3 w-3" />
            <span>Finalizar</span>
          </button>
        </div>
      ) : (
        <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5">
          <span className="text-xs font-medium text-rose-900">
            ¿Finalizar recorrido?
          </span>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setConfirmingFinish(false)}
              className="rounded-md border border-line bg-white px-2.5 py-1 text-xs font-medium text-ink-secondary"
            >
              No
            </button>
            <button
              type="button"
              onClick={() => {
                setConfirmingFinish(false);
                void finishActiveTrack();
              }}
              className="rounded-md bg-rose-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-800"
            >
              Sí, finalizar
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
