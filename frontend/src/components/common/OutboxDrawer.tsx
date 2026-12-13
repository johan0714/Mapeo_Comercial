import { CloseIcon, CloudSyncIcon } from '@/components/common/Icons';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { isApiSyncConfigured } from '@/services/apiClient';
import { useBusinessStore } from '@/stores/useBusinessStore';
import { useOfflineStore } from '@/stores/useOfflineStore';
import { useTrackStore } from '@/stores/useTrackStore';
import { useVisitStore } from '@/stores/useVisitStore';
import type { OutboxAction, OutboxEntityType } from '@/types/offline';

const ENTITY_LABELS: Record<OutboxEntityType, string> = {
  business: 'Establecimiento',
  business_photo: 'Fotografía',
  visit: 'Visita',
  track: 'Recorrido',
  track_point: 'Punto GPS',
};

const ACTION_LABELS: Record<OutboxAction, string> = {
  create: 'Crear',
  update: 'Actualizar',
  delete: 'Borrado lógico',
  upload_photo: 'Subir foto',
};

function formatTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('es-CO', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function OutboxDrawer() {
  const isOnline = useOnlineStatus();
  const isOutboxOpen = useOfflineStore((state) => state.isOutboxOpen);
  const summary = useOfflineStore((state) => state.summary);
  const operations = useOfflineStore((state) => state.operations);
  const syncLogs = useOfflineStore((state) => state.syncLogs);
  const isSyncing = useOfflineStore((state) => state.isSyncing);
  const lastSyncAt = useOfflineStore((state) => state.lastSyncAt);
  const lastSyncMessage = useOfflineStore((state) => state.lastSyncMessage);
  const syncNow = useOfflineStore((state) => state.syncNow);
  const setOutboxOpen = useOfflineStore((state) => state.setOutboxOpen);
  const hydrateFromDb = useBusinessStore((state) => state.hydrateFromDb);
  const hydrateVisitsFromDb = useVisitStore((state) => state.hydrateVisitsFromDb);
  const hydrateTracksFromDb = useTrackStore((state) => state.hydrateTracksFromDb);

  if (!isOutboxOpen) {
    return null;
  }

  const syncConfigured = isApiSyncConfigured();
  const canSync = isOnline && !isSyncing && summary.totalCount > 0;
  const handleManualSync = () =>
    void syncNow(async () => {
      await Promise.all([
        hydrateFromDb(),
        hydrateVisitsFromDb(),
        hydrateTracksFromDb(),
      ]);
    });

  return (
    <div
      className="fixed inset-0 z-30 flex justify-end bg-slate-900/40 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Cola Outbox y persistencia offline"
    >
      <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
              <CloudSyncIcon className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Almacenamiento offline y Outbox
              </h2>
              <p className="text-[11px] text-slate-500">
                IndexedDB local (Dexie.js) · Idempotencia por UUID
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setOutboxOpen(false)}
            aria-label="Cerrar panel Outbox"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <CloseIcon />
          </button>
        </div>

        {/* Resumen */}
        <div className="grid grid-cols-3 gap-2 border-b border-slate-100 bg-slate-50 px-5 py-3">
          <div className="rounded-xl border border-slate-200 bg-white p-2.5 text-center">
            <div className="text-lg font-bold text-amber-700">{summary.pendingCount}</div>
            <div className="text-[11px] font-medium text-slate-500">Pendientes</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-2.5 text-center">
            <div className="text-lg font-bold text-rose-700">{summary.failedCount}</div>
            <div className="text-[11px] font-medium text-slate-500">Con error</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-2.5 text-center">
            <div
              className={`text-sm font-bold ${
                isOnline ? 'text-emerald-700' : 'text-rose-700'
              }`}
            >
              {isOnline ? 'En línea' : 'Offline'}
            </div>
            <div className="mt-1 text-[11px] font-medium text-slate-500">Red</div>
          </div>
        </div>

        {/* Acción de sincronización con el backend Flask */}
        <div className="space-y-2 border-b border-slate-100 px-5 py-3">
          <button
            type="button"
            disabled={!canSync}
            onClick={handleManualSync}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <CloudSyncIcon className={`h-4 w-4 ${isSyncing ? 'animate-pulse' : ''}`} />
            <span>
              {isSyncing
                ? 'Sincronizando con el servidor...'
                : `Sincronizar ahora (${summary.totalCount})`}
            </span>
          </button>

          {lastSyncMessage && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
              <p className="font-medium">{lastSyncMessage}</p>
              {lastSyncAt && (
                <p className="mt-0.5 text-[10px] text-slate-400">
                  Última sincronización: {formatTime(lastSyncAt)}
                </p>
              )}
            </div>
          )}

          {!syncConfigured && (
            <p className="text-[11px] leading-relaxed text-amber-800">
              Para enviar datos al backend Flask, copia <code>frontend/.env.example</code> a{' '}
              <code>frontend/.env</code> con la URL y el token de la API.
            </p>
          )}
        </div>

        {/* Lista de operaciones en Outbox */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          <section>
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
              Operaciones en cola ({operations.length})
            </h3>

            {operations.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-500">
                No hay operaciones pendientes de sincronización.
              </p>
            ) : (
              <ul className="space-y-2">
                {operations.map((op) => (
                  <li
                    key={op.operationId}
                    className="rounded-xl border border-slate-200 bg-white p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">
                        {ENTITY_LABELS[op.entityType]} · {ACTION_LABELS[op.action]}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          op.status === 'failed'
                            ? 'bg-rose-50 text-rose-700'
                            : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {op.status === 'failed' ? 'Error' : 'Pendiente'}
                      </span>
                    </div>
                    <div className="mt-1 font-mono text-[10px] text-slate-500">
                      Op: {op.operationId}
                    </div>
                    <div className="mt-1 flex justify-between text-[11px] text-slate-400">
                      <span>Entidad: {op.entityId.slice(0, 8)}…</span>
                      <span>{formatTime(op.createdAt)}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Bitácora local */}
          <section>
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
              Registro local reciente ({syncLogs.length})
            </h3>

            {syncLogs.length === 0 ? (
              <p className="text-xs text-slate-400">Sin eventos registrados todavía.</p>
            ) : (
              <ul className="space-y-1.5">
                {syncLogs.map((log, index) => (
                  <li
                    key={log.id ?? `${log.createdAt}-${index}`}
                    className="rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-700"
                  >
                    <div className="font-medium text-slate-800">{log.details}</div>
                    <div className="mt-0.5 text-[10px] text-slate-400">
                      {formatTime(log.createdAt)}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
