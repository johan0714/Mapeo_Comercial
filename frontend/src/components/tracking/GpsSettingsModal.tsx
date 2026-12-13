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
      className="fixed inset-0 z-30 flex items-end justify-center bg-slate-900/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gps-settings-title"
    >
      <div className="w-full max-w-md overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-800">
              <SlidersIcon className="h-5 w-5" />
            </div>
            <div>
              <h2 id="gps-settings-title" className="text-sm font-bold text-slate-900">
                Parámetros de captura GPS
              </h2>
              <p className="text-[11px] text-slate-500">
                Regla: captura si supera el tiempo o la distancia y cumple la precisión
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSettingsOpen(false)}
            aria-label="Cerrar parámetros GPS"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <CloseIcon />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-5 py-4">
          <div>
            <label
              htmlFor="gps-interval"
              className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-700"
            >
              <span>Intervalo mínimo de captura</span>
              <span className="font-mono text-slate-900">{intervalSec} s</span>
            </label>
            <input
              id="gps-interval"
              type="number"
              min={2}
              max={300}
              value={intervalSec}
              onChange={(e) => setIntervalSec(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-600"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Recomendado para moto en ciudad: 10 segundos.
            </p>
          </div>

          <div>
            <label
              htmlFor="gps-distance"
              className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-700"
            >
              <span>Desplazamiento mínimo</span>
              <span className="font-mono text-slate-900">{distanceM} m</span>
            </label>
            <input
              id="gps-distance"
              type="number"
              min={3}
              max={500}
              value={distanceM}
              onChange={(e) => setDistanceM(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-600"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Recomendado para capturar curvas y cambios de calle: 15 metros.
            </p>
          </div>

          <div>
            <label
              htmlFor="gps-accuracy"
              className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-700"
            >
              <span>Precisión máxima permitida (filtro)</span>
              <span className="font-mono text-slate-900">≤ {accuracyM} m</span>
            </label>
            <input
              id="gps-accuracy"
              type="number"
              min={10}
              max={250}
              value={accuracyM}
              onChange={(e) => setAccuracyM(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-600"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Lecturas con error mayor a {accuracyM} m se descartan automáticamente.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={handleResetDefaults}
              className="cursor-pointer rounded-xl px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              Valores por defecto
            </button>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="cursor-pointer rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="cursor-pointer rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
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
