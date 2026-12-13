import { useState, type FormEvent } from 'react';
import { CloseIcon, SlidersIcon } from '@/components/common/Icons';
import { useTrackStore } from '@/stores/useTrackStore';
import { DEFAULT_GPS_CONFIG } from '@/types/track';

export function GpsSettingsModal() {
  const isOpen = useTrackStore((state) => state.isSettingsOpen);
  const config = useTrackStore((state) => state.config);
  const updateConfig = useTrackStore((state) => state.updateConfig);
  const setSettingsOpen = useTrackStore((state) => state.setSettingsOpen);

  const [intervalSec, setIntervalSec] = useState<number>(config.minIntervalSeconds);
  const [distanceM, setDistanceM] = useState<number>(config.minDistanceMeters);
  const [accuracyM, setAccuracyM] = useState<number>(config.maxAccuracyMeters);

  if (!isOpen) {
    return null;
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    updateConfig({
      minIntervalSeconds: intervalSec,
      minDistanceMeters: distanceM,
      maxAccuracyMeters: accuracyM,
    });
    setSettingsOpen(false);
  };

  const handleResetDefaults = () => {
    setIntervalSec(DEFAULT_GPS_CONFIG.minIntervalSeconds);
    setDistanceM(DEFAULT_GPS_CONFIG.minDistanceMeters);
    setAccuracyM(DEFAULT_GPS_CONFIG.maxAccuracyMeters);
    updateConfig(DEFAULT_GPS_CONFIG);
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-end justify-center bg-ink/35 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gps-settings-title"
    >
      <div className="w-full max-w-md overflow-hidden rounded-t-xl border border-line bg-white shadow-[0_12px_32px_rgba(28,31,34,0.16)] sm:rounded-xl">
        <div className="flex items-center justify-between border-b border-line bg-canvas px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <SlidersIcon className="h-4 w-4 text-petrol" />
            <div>
              <h2 id="gps-settings-title" className="text-sm font-semibold text-ink">
                Parámetros de captura GPS
              </h2>
              <p className="text-[11px] text-ink-muted">
                Intervalo, desplazamiento mínimo y filtro de precisión
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSettingsOpen(false)}
            aria-label="Cerrar parámetros GPS"
            className="flex h-7 w-7 items-center justify-center rounded-md text-ink-muted hover:bg-surface hover:text-ink"
          >
            <CloseIcon />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-5 py-4">
          <div>
            <label
              htmlFor="gps-interval"
              className="mb-1 flex items-center justify-between text-xs font-medium text-ink-secondary"
            >
              <span>Intervalo mínimo de captura</span>
              <span className="font-mono text-ink">{intervalSec} s</span>
            </label>
            <input
              id="gps-interval"
              type="number"
              min={2}
              max={300}
              value={intervalSec}
              onChange={(e) => setIntervalSec(Number(e.target.value))}
              className="h-9 w-full rounded-lg border border-line bg-canvas px-3 font-mono text-xs text-ink outline-none focus:border-petrol focus:bg-white"
            />
          </div>

          <div>
            <label
              htmlFor="gps-distance"
              className="mb-1 flex items-center justify-between text-xs font-medium text-ink-secondary"
            >
              <span>Desplazamiento mínimo</span>
              <span className="font-mono text-ink">{distanceM} m</span>
            </label>
            <input
              id="gps-distance"
              type="number"
              min={3}
              max={500}
              value={distanceM}
              onChange={(e) => setDistanceM(Number(e.target.value))}
              className="h-9 w-full rounded-lg border border-line bg-canvas px-3 font-mono text-xs text-ink outline-none focus:border-petrol focus:bg-white"
            />
          </div>

          <div>
            <label
              htmlFor="gps-accuracy"
              className="mb-1 flex items-center justify-between text-xs font-medium text-ink-secondary"
            >
              <span>Precisión máxima permitida</span>
              <span className="font-mono text-ink">≤ {accuracyM} m</span>
            </label>
            <input
              id="gps-accuracy"
              type="number"
              min={10}
              max={250}
              value={accuracyM}
              onChange={(e) => setAccuracyM(Number(e.target.value))}
              className="h-9 w-full rounded-lg border border-line bg-canvas px-3 font-mono text-xs text-ink outline-none focus:border-petrol focus:bg-white"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3.5">
            <button
              type="button"
              onClick={handleResetDefaults}
              className="text-xs font-medium text-petrol hover:underline"
            >
              Valores por defecto
            </button>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="h-8 rounded-lg border border-line bg-white px-3.5 text-xs font-medium text-ink-secondary hover:bg-surface"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="h-8 rounded-lg bg-petrol px-4 text-xs font-semibold text-white hover:bg-petrol-hover"
              >
                Guardar ajustes
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
