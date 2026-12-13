import { useState, type FormEvent } from 'react';
import { CloseIcon, RouteIcon } from '@/components/common/Icons';
import { getGpsPlatformCapabilities } from '@/features/gps/backgroundGpsAdapter';
import { useMapUiStore } from '@/stores/useMapUiStore';
import { useTrackStore } from '@/stores/useTrackStore';
import type { TrackMode } from '@/types/track';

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
      await startTrack(selectedMode, notes);
      setNotes('');
      setStartModalOpen(false);
      setActiveSection('map');
    } finally {
      setIsStarting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-end justify-center bg-slate-900/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="start-track-modal-title"
    >
      <div className="w-full max-w-md overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <RouteIcon className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="start-track-modal-title"
                className="text-sm font-bold text-slate-900"
              >
                Iniciar recorrido GPS
              </h2>
              <p className="text-[11px] text-slate-500">
                Entorno detectado: {PLATFORM_LABELS[capabilities.platform]}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setStartModalOpen(false)}
            aria-label="Cerrar selector de recorrido"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <CloseIcon />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-5 py-4">
          <div className="space-y-2.5">
            <span className="block text-xs font-bold text-slate-800">
              Modalidad de seguimiento
            </span>

            {/* Modo Manual */}
            <button
              type="button"
              onClick={() => setSelectedMode('manual')}
              className={`w-full cursor-pointer rounded-2xl border p-3.5 text-left transition ${
                selectedMode === 'manual'
                  ? 'border-emerald-600 bg-emerald-50/70 ring-1 ring-emerald-500'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900">
                  1. Seguimiento manual (primer plano)
                </span>
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                  Disponible
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
                Activas, pausas y finalizas el registro mientras la aplicación
                permanece abierta en pantalla. Funciona en web, Android e iOS.
              </p>
            </button>

            {/* Modo Automático en Segundo Plano (Capacitor) */}
            <button
              type="button"
              disabled={!capabilities.supportsBackgroundTracking}
              onClick={() => setSelectedMode('automatic')}
              className={`w-full rounded-2xl border p-3.5 text-left transition ${
                !capabilities.supportsBackgroundTracking
                  ? 'cursor-not-allowed border-slate-200 bg-slate-50 opacity-80'
                  : selectedMode === 'automatic'
                    ? 'cursor-pointer border-blue-600 bg-blue-50/70 ring-1 ring-blue-500'
                    : 'cursor-pointer border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900">
                  2. Seguimiento automático (segundo plano)
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    capabilities.supportsBackgroundTracking
                      ? 'bg-blue-100 text-blue-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {capabilities.supportsBackgroundTracking
                    ? 'Capacitor nativo'
                    : 'Solo Android / iOS'}
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
                Registra tu ruta continuamente con la pantalla apagada mediante
                servicio nativo en primer plano (notificación persistente en Android /
                permiso &quot;Siempre&quot; en iOS).
              </p>
            </button>

            {!capabilities.supportsBackgroundTracking && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-950">
                {capabilities.webLimitationMessage}
              </div>
            )}
          </div>

          {/* Nota / Sector */}
          <div>
            <label
              htmlFor="track-notes"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Sector o nota del recorrido (opcional)
            </label>
            <input
              id="track-notes"
              type="text"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Ej. Comuna 1 — Calle 52 y Sector Comercial"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <p className="text-[11px] text-slate-500">
            Parámetros activos: cada {config.minIntervalSeconds}s o &gt;
            {config.minDistanceMeters}m · precisión ≤ {config.maxAccuracyMeters}m.
          </p>

          <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setStartModalOpen(false)}
              className="cursor-pointer rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isStarting}
              className="cursor-pointer rounded-xl bg-emerald-600 px-5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-60"
            >
              {isStarting ? 'Iniciando...' : 'Comenzar recorrido'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
