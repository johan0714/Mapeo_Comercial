import { useState } from 'react';
import { CloudSyncIcon, SettingsIcon } from '@/components/common/Icons';
import { getGpsPlatformCapabilities } from '@/features/gps/backgroundGpsAdapter';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { getApiConfig, isApiSyncConfigured } from '@/services/apiClient';
import { useBusinessStore } from '@/stores/useBusinessStore';
import { useCoverageStore } from '@/stores/useCoverageStore';
import { useOfflineStore } from '@/stores/useOfflineStore';
import { useTrackStore } from '@/stores/useTrackStore';
import { useVisitStore } from '@/stores/useVisitStore';
import { DEFAULT_GPS_CONFIG } from '@/types/track';
import { MAP_TILE_PROVIDERS } from '@/utils/mapConfig';

type SettingsTab = 'sync' | 'gps' | 'coverage' | 'system';

const PLATFORM_LABELS = {
  android: 'Android nativo (Capacitor)',
  ios: 'iOS nativo (Capacitor)',
  web: 'Navegador web',
} as const;

function formatSyncTimestamp(iso: string | null): string {
  if (!iso) {
    return 'Sin sincronización reciente';
  }
  try {
    return new Intl.DateTimeFormat('es-CO', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function SettingsView() {
  const isOnline = useOnlineStatus();
  const capabilities = getGpsPlatformCapabilities();
  const apiConfig = getApiConfig();
  const syncConfigured = isApiSyncConfigured();

  const gpsConfig = useTrackStore((state) => state.config);
  const updateGpsConfig = useTrackStore((state) => state.updateConfig);

  const coverageConfig = useCoverageStore((state) => state.config);
  const updateCoverageConfig = useCoverageStore((state) => state.updateConfig);
  const resetCoverageConfig = useCoverageStore((state) => state.resetConfig);

  const summary = useOfflineStore((state) => state.summary);
  const isSyncing = useOfflineStore((state) => state.isSyncing);
  const lastSyncAt = useOfflineStore((state) => state.lastSyncAt);
  const lastSyncMessage = useOfflineStore((state) => state.lastSyncMessage);
  const syncNow = useOfflineStore((state) => state.syncNow);
  const setOutboxOpen = useOfflineStore((state) => state.setOutboxOpen);

  const hydrateFromDb = useBusinessStore((state) => state.hydrateFromDb);
  const hydrateVisitsFromDb = useVisitStore((state) => state.hydrateVisitsFromDb);
  const hydrateTracksFromDb = useTrackStore((state) => state.hydrateTracksFromDb);

  const [activeTab, setActiveTab] = useState<SettingsTab>('sync');

  const handleSync = () =>
    void syncNow(async () => {
      await Promise.all([
        hydrateFromDb(),
        hydrateVisitsFromDb(),
        hydrateTracksFromDb(),
      ]);
    });

  return (
    <section
      aria-label="Configuración del sistema"
      className="flex h-full w-full flex-col overflow-hidden bg-canvas"
    >
      {/* Cabecera ejecutiva Horizon + pestañas */}
      <div className="shrink-0 border-b border-line bg-white px-4 pt-4 sm:px-6">
        <div className="mx-auto max-w-5xl">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-line bg-canvas text-petrol sm:flex">
                <SettingsIcon className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-[19px] font-bold tracking-tight text-ink">
                  Configuración
                </h1>
                <p className="text-xs text-ink-secondary">
                  Sincronización en la nube, parámetros GPS y criterios de
                  cobertura
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={!isOnline || isSyncing || !syncConfigured}
              onClick={handleSync}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-petrol px-3.5 text-xs font-semibold text-white transition hover:bg-petrol-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              <CloudSyncIcon className="h-4 w-4" />
              <span>
                {isSyncing
                  ? 'Sincronizando...'
                  : summary.totalCount > 0
                    ? `Sincronizar ahora (${summary.totalCount})`
                    : 'Sincronizar con la nube'}
              </span>
            </button>
          </div>

          <dl className="mt-4 flex flex-wrap items-baseline gap-x-8 gap-y-2 border-t border-line/70 pt-3">
            <div>
              <dt className="text-[11px] font-medium text-ink-muted">
                Conectividad
              </dt>
              <dd
                className={`mt-0.5 text-sm font-semibold ${
                  isOnline ? 'text-pine' : 'text-[#C86400]'
                }`}
              >
                {isOnline ? 'En línea' : 'Sin conexión (Offline)'}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-medium text-ink-muted">
                Cola Outbox
              </dt>
              <dd className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-ink">
                {summary.pendingCount} pend. · {summary.failedCount} error(es)
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-medium text-ink-muted">
                Última sincronización
              </dt>
              <dd className="mt-0.5 text-sm font-medium text-ink-secondary">
                {formatSyncTimestamp(lastSyncAt)}
              </dd>
            </div>
          </dl>

          {/* Barra de pestañas Horizon */}
          <div
            role="tablist"
            aria-label="Secciones de configuración"
            className="no-scrollbar mt-3 flex items-center gap-6 overflow-x-auto border-t border-line/70"
          >
            {(
              [
                { id: 'sync', label: 'Sincronización y nube' },
                { id: 'gps', label: 'Captura GPS' },
                { id: 'coverage', label: 'Cobertura territorial' },
                { id: 'system', label: 'Plataforma y mapas' },
              ] as const
            ).map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative shrink-0 py-2.5 text-xs transition ${
                    isActive
                      ? 'font-semibold text-petrol'
                      : 'font-medium text-ink-secondary hover:text-ink'
                  }`}
                >
                  {tab.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-[2.5px] rounded-t-full bg-petrol"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Contenido por pestaña */}
      <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6">
        <div className="mx-auto max-w-5xl rounded-xl border border-line bg-white p-5 shadow-[0_1px_3px_rgba(29,45,62,0.04)]">
          {activeTab === 'sync' && (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
              <div className="md:col-span-5">
                <h2 className="text-sm font-semibold text-ink">
                  Almacenamiento offline y sincronización
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                  Todos los registros se almacenan primero en IndexedDB
                  (Dexie.js) y se encolan en la tabla Outbox con UUID idempotente
                  para evitar duplicados en MySQL 8.
                </p>
              </div>

              <div className="space-y-4 md:col-span-7">
                <dl className="grid grid-cols-2 gap-3 rounded-lg border border-line bg-canvas p-3.5 text-xs">
                  <div>
                    <dt className="text-[11px] text-ink-muted">Conectividad</dt>
                    <dd className="mt-0.5 font-semibold text-ink">
                      {isOnline ? 'En línea' : 'Sin conexión (Offline)'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-ink-muted">Cola Outbox</dt>
                    <dd className="mt-0.5 font-mono font-semibold text-ink">
                      {summary.pendingCount} pendiente(s) ·{' '}
                      {summary.failedCount} error(es)
                    </dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-[11px] text-ink-muted">
                      API configurada
                    </dt>
                    <dd className="mt-0.5 truncate font-mono text-[11px] text-ink-secondary">
                      {syncConfigured
                        ? apiConfig.baseUrl
                        : 'Sin token en variables de entorno (modo solo local)'}
                    </dd>
                  </div>
                </dl>

                {lastSyncMessage && (
                  <p className="rounded-lg border border-line bg-petrol-soft/50 px-3 py-2 text-xs text-ink">
                    {lastSyncMessage}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={!isOnline || isSyncing || !syncConfigured}
                    onClick={handleSync}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-petrol px-3.5 text-xs font-semibold text-white transition hover:bg-petrol-hover disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <CloudSyncIcon className="h-3.5 w-3.5" />
                    <span>
                      {isSyncing
                        ? 'Sincronizando...'
                        : summary.totalCount > 0
                          ? `Sincronizar ahora (${summary.totalCount})`
                          : 'Sincronizar con la nube'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setOutboxOpen(true)}
                    className="inline-flex h-9 items-center rounded-lg border border-line bg-white px-3 text-xs font-medium text-ink-secondary transition hover:border-petrol hover:text-petrol"
                  >
                    Inspeccionar cola Outbox
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'gps' && (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
              <div className="md:col-span-5">
                <h2 className="text-sm font-semibold text-ink">
                  Parámetros de captura GPS
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                  Controla la frecuencia y calidad de los puntos GPS inmutables
                  registrados durante tus recorridos en Barrancabermeja.
                </p>
                <button
                  type="button"
                  onClick={() => updateGpsConfig(DEFAULT_GPS_CONFIG)}
                  className="mt-3 text-xs font-semibold text-petrol hover:underline"
                >
                  Restablecer recomendados (10 s · 15 m · 50 m)
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3 md:col-span-7">
                <label className="block text-xs font-medium text-ink-secondary">
                  Intervalo mín. (s)
                  <input
                    type="number"
                    min={2}
                    max={300}
                    value={gpsConfig.minIntervalSeconds}
                    onChange={(e) =>
                      updateGpsConfig({
                        minIntervalSeconds: Number(e.target.value),
                      })
                    }
                    className="mt-1.5 h-9 w-full rounded-lg border border-line bg-canvas px-3 font-mono text-xs text-ink outline-none focus:border-petrol focus:bg-white"
                  />
                </label>

                <label className="block text-xs font-medium text-ink-secondary">
                  Desplazamiento (m)
                  <input
                    type="number"
                    min={3}
                    max={500}
                    value={gpsConfig.minDistanceMeters}
                    onChange={(e) =>
                      updateGpsConfig({
                        minDistanceMeters: Number(e.target.value),
                      })
                    }
                    className="mt-1.5 h-9 w-full rounded-lg border border-line bg-canvas px-3 font-mono text-xs text-ink outline-none focus:border-petrol focus:bg-white"
                  />
                </label>

                <label className="block text-xs font-medium text-ink-secondary">
                  Precisión máx. (m)
                  <input
                    type="number"
                    min={10}
                    max={250}
                    value={gpsConfig.maxAccuracyMeters}
                    onChange={(e) =>
                      updateGpsConfig({
                        maxAccuracyMeters: Number(e.target.value),
                      })
                    }
                    className="mt-1.5 h-9 w-full rounded-lg border border-line bg-canvas px-3 font-mono text-xs text-ink outline-none focus:border-petrol focus:bg-white"
                  />
                </label>
              </div>
            </div>
          )}

          {activeTab === 'coverage' && (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
              <div className="md:col-span-5">
                <h2 className="text-sm font-semibold text-ink">
                  Metodología de cobertura territorial
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                  Evita marcar una zona como explorada por un solo paso cercano.
                  Un cuadrante requiere cumplir simultáneamente los umbrales de
                  puntos, distancia y precisión.
                </p>
                <button
                  type="button"
                  onClick={resetCoverageConfig}
                  className="mt-3 text-xs font-semibold text-petrol hover:underline"
                >
                  Restablecer umbrales por defecto
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 md:col-span-7">
                <label className="block text-xs font-medium text-ink-secondary">
                  Tamaño de cuadrante (m)
                  <input
                    type="number"
                    min={100}
                    max={600}
                    step={50}
                    value={coverageConfig.cellSizeMeters}
                    onChange={(e) =>
                      updateCoverageConfig({
                        cellSizeMeters: Number(e.target.value),
                      })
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
                    value={coverageConfig.minPointsPerCell}
                    onChange={(e) =>
                      updateCoverageConfig({
                        minPointsPerCell: Number(e.target.value),
                      })
                    }
                    className="mt-1.5 h-9 w-full rounded-lg border border-line bg-canvas px-3 font-mono text-xs text-ink outline-none focus:border-petrol focus:bg-white"
                  />
                </label>

                <label className="block text-xs font-medium text-ink-secondary">
                  Distancia mín. en cuadrante (m)
                  <input
                    type="number"
                    min={20}
                    max={500}
                    step={10}
                    value={coverageConfig.minDistancePerCellMeters}
                    onChange={(e) =>
                      updateCoverageConfig({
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
                    value={coverageConfig.maxPointAccuracyMeters}
                    onChange={(e) =>
                      updateCoverageConfig({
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
                    value={coverageConfig.sectorExploredThresholdPercent}
                    onChange={(e) =>
                      updateCoverageConfig({
                        sectorExploredThresholdPercent: Number(e.target.value),
                      })
                    }
                    className="mt-1.5 h-9 w-full rounded-lg border border-line bg-canvas px-3 font-mono text-xs text-ink outline-none focus:border-petrol focus:bg-white"
                  />
                </label>
              </div>
            </div>
          )}

          {activeTab === 'system' && (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
              <div className="md:col-span-5">
                <h2 className="text-sm font-semibold text-ink">
                  Entorno y cartografía base
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                  Capacidades nativas detectadas mediante Capacitor y separación
                  entre datos geográficos y mapas base autorizados.
                </p>
              </div>

              <dl className="divide-y divide-line rounded-lg border border-line bg-canvas/50 text-xs md:col-span-7">
                <div className="flex items-center justify-between px-4 py-3">
                  <dt className="text-ink-secondary">
                    Plataforma de ejecución
                  </dt>
                  <dd className="font-semibold text-ink">
                    {PLATFORM_LABELS[capabilities.platform]}
                  </dd>
                </div>
                <div className="flex items-center justify-between px-4 py-3">
                  <dt className="text-ink-secondary">
                    GPS automático en segundo plano
                  </dt>
                  <dd
                    className={`font-semibold ${
                      capabilities.supportsBackgroundTracking
                        ? 'text-pine'
                        : 'text-ink-muted'
                    }`}
                  >
                    {capabilities.supportsBackgroundTracking
                      ? 'Habilitado (Capacitor nativo)'
                      : 'Requiere app Android / iOS'}
                  </dd>
                </div>
                <div className="flex items-center justify-between px-4 py-3">
                  <dt className="text-ink-secondary">
                    Proveedor de mapa base
                  </dt>
                  <dd className="font-medium text-ink">
                    {MAP_TILE_PROVIDERS[0].name} (en línea)
                  </dd>
                </div>
              </dl>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
