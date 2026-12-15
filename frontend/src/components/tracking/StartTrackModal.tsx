import { useState, type FormEvent } from 'react';
import { CloseIcon, RouteIcon } from '@/components/common/Icons';
import { getGpsPlatformCapabilities } from '@/features/gps/backgroundGpsAdapter';
import { useMapUiStore } from '@/stores/useMapUiStore';
import { useTrackStore } from '@/stores/useTrackStore';
import {
  DEFAULT_TRACK_COLOR,
  TRACK_COLOR_PRESETS,
  type TrackMode,
} from '@/types/track';

const PLATFORM_LABELS = {
  android: 'Android nativo (Capacitor)',
  ios: 'iOS nativo (Capacitor)',
  web: 'Navegador web',
} as const;

export function StartTrackModal() {
  const isOpen = useTrackStore((state) => state.isStartModalOpen);
  const config = useTrackStore((state) => state.config);
  const startTrack = useTrackStore((state) => state.startTrack);
  const setStartModalOpen = useTrackStore((state) => state.setStartModalOpen);
  const setActiveSection = useMapUiStore((state) => state.setActiveSection);

  const capabilities = getGpsPlatformCapabilities();

  const [selectedMode, setSelectedMode] = useState<TrackMode>(
    capabilities.supportsBackgroundTracking ? 'automatic' : 'manual',
  );
  const [selectedColor, setSelectedColor] = useState<string>(DEFAULT_TRACK_COLOR);
  const [notes, setNotes] = useState('');
  const [isStarting, setIsStarting] = useState(false);

  if (!isOpen) {
    return null;
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (
      selectedMode === 'automatic' &&
      !capabilities.supportsBackgroundTracking
    ) {
      return;
    }

    setIsStarting(true);
    try {
      await startTrack(selectedMode, notes, selectedColor);
      setNotes('');
      setSelectedColor(DEFAULT_TRACK_COLOR);
      setStartModalOpen(false);
      setActiveSection('map');
    } finally {
      setIsStarting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-end justify-center bg-ink/35 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="start-track-modal-title"
    >
      <div className="w-full max-w-md overflow-hidden rounded-t-xl border border-line bg-white shadow-[0_12px_32px_rgba(28,31,34,0.16)] sm:rounded-xl">
        <div className="flex items-center justify-between border-b border-line bg-canvas px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <RouteIcon className="h-[18px] w-[18px] text-pine" />
            <div>
              <h2
                id="start-track-modal-title"
                className="text-sm font-semibold text-ink"
              >
                Iniciar recorrido GPS
              </h2>
              <p className="text-[11px] text-ink-muted">
                Entorno detectado: {PLATFORM_LABELS[capabilities.platform]}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setStartModalOpen(false)}
            aria-label="Cerrar selector de recorrido"
            className="flex h-7 w-7 items-center justify-center rounded-md text-ink-muted hover:bg-surface hover:text-ink"
          >
            <CloseIcon />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-5 py-4">
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-ink">
              Modalidad de seguimiento
            </span>

            <button
              type="button"
              onClick={() => setSelectedMode('manual')}
              className={`w-full rounded-lg border p-3 text-left transition ${
                selectedMode === 'manual'
                  ? 'border-petrol bg-petrol-soft/60'
                  : 'border-line bg-white hover:bg-canvas'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-ink">
                  1. Seguimiento manual (primer plano)
                </span>
                <span className="rounded bg-pine-soft px-1.5 py-0.5 text-[10px] font-semibold text-pine">
                  Disponible
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-ink-secondary">
                Activas, pausas y finalizas el registro mientras la aplicación
                permanece abierta en pantalla.
              </p>
            </button>

            <button
              type="button"
              disabled={!capabilities.supportsBackgroundTracking}
              onClick={() => setSelectedMode('automatic')}
              className={`w-full rounded-lg border p-3 text-left transition ${
                !capabilities.supportsBackgroundTracking
                  ? 'cursor-not-allowed border-line bg-canvas opacity-75'
                  : selectedMode === 'automatic'
                    ? 'border-petrol bg-petrol-soft/60'
                    : 'border-line bg-white hover:bg-canvas'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-ink">
                  2. Seguimiento automático (segundo plano)
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                    capabilities.supportsBackgroundTracking
                      ? 'bg-petrol-soft text-petrol'
                      : 'bg-surface text-ink-secondary'
                  }`}
                >
                  {capabilities.supportsBackgroundTracking
                    ? 'Capacitor nativo'
                    : 'Solo Android / iOS'}
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-ink-secondary">
                Registra tu ruta continuamente con pantalla apagada mediante
                servicio nativo de Capacitor.
              </p>
            </button>

            {!capabilities.supportsBackgroundTracking && (
              <div className="rounded-lg border border-line bg-canvas px-3 py-2 text-[11px] leading-relaxed text-ink-secondary">
                {capabilities.webLimitationMessage}
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="track-notes"
              className="mb-1 block text-xs font-medium text-ink-secondary"
            >
              Nombre o sector del recorrido (opcional)
            </label>
            <input
              id="track-notes"
              type="text"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Ej. Comuna 1 — Calle 52 y Sector Comercial"
              className="h-9 w-full rounded-lg border border-line bg-canvas px-3 text-xs text-ink outline-none focus:border-petrol focus:bg-white"
            />
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-medium text-ink-secondary">
              Color del tramo en el mapa
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {TRACK_COLOR_PRESETS.map((preset) => {
                const isSelected = selectedColor === preset.hex;
                return (
                  <button
                    key={preset.hex}
                    type="button"
                    onClick={() => setSelectedColor(preset.hex)}
                    title={preset.description}
                    className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left text-[11px] transition ${
                      isSelected
                        ? 'border-petrol bg-petrol-soft/70 font-semibold text-ink'
                        : 'border-line bg-white font-medium text-ink-secondary hover:bg-canvas'
                    }`}
                  >
                    <span
                      className="h-3 w-3 shrink-0 rounded-full ring-1 ring-black/10"
                      style={{ backgroundColor: preset.hex }}
                    />
                    <span className="truncate">{preset.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <p className="font-mono text-[11px] text-ink-muted">
            Captura: cada {config.minIntervalSeconds}s o &gt;
            {config.minDistanceMeters}m · precisión ≤ {config.maxAccuracyMeters}m
          </p>

          <div className="flex items-center justify-end gap-2 border-t border-line pt-3.5">
            <button
              type="button"
              onClick={() => setStartModalOpen(false)}
              className="h-8 rounded-lg border border-line bg-white px-3.5 text-xs font-medium text-ink-secondary hover:bg-surface"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isStarting}
              className="h-8 rounded-lg bg-pine px-4 text-xs font-semibold text-white transition hover:bg-pine-hover disabled:opacity-60"
            >
              {isStarting ? 'Iniciando...' : 'Comenzar recorrido'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
