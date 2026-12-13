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
  const canSync = isOnline && !isSyncing && syncConfigured;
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
      className="fixed inset-0 z-30 flex justify-end bg-ink/30 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Cola Outbox y persistencia offline"
    >
      <div className="flex h-full w-full max-w-md flex-col border-l border-line bg-white shadow-[0_8px_28px_rgba(28,31,34,0.12)]">
        <div className="flex items-center justify-between border-b border-line bg-canvas px-5 py-4">
          <div className="flex items-center gap-2.5">
            <CloudSyncIcon className="h-5 w-5 text-petrol" />
            <div>
              <h2 className="text-sm font-semibold text-ink">
                Sincronización y cola Outbox
              </h2>
              <p className="text-[11px] text-ink-muted">
                IndexedDB local (Dexie.js) · Idempotencia por UUID
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setOutboxOpen(false)}
            aria-label="Cerrar panel Outbox"
            className="flex h-7 w-7 items-center justify-center rounded-md text-ink-muted hover:bg-surface hover:text-ink"
          >
            <CloseIcon />
          </button>
        </div>

        {/* Franja compacta de estado */}
        <div className="grid grid-cols-3 divide-x divide-line border-b border-line bg-canvas py-2.5 text-center">
          <div>
            <div className="font-mono text-sm font-semibold tabular-nums text-[#92400E]">
              {summary.pendingCount}
            </div>
            <div className="text-[10px] text-ink-muted">Pendientes</div>
          </div>
          <div>
            <div className="font-mono text-sm font-semibold tabular-nums text-rose-700">
              {summary.failedCount}
            </div>
            <div className="text-[10px] text-ink-muted">Con error</div>
          </div>
          <div>
            <div
              className={`text-xs font-semibold ${
                isOnline ? 'text-pine' : 'text-[#92400E]'
              }`}
            >
              {isOnline ? 'En línea' : 'Offline'}
            </div>
            <div className="mt-0.5 text-[10px] text-ink-muted">Red</div>
          </div>
        </div>

        {/* Botón de sincronización */}
        <div className="space-y-2 border-b border-line px-5 py-3.5">
          <button
            type="button"
            disabled={!canSync}
            onClick={handleManualSync}
            className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-petrol px-4 text-xs font-semibold text-white transition hover:bg-petrol-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            <CloudSyncIcon className={`h-4 w-4 ${isSyncing ? 'animate-pulse' : ''}`} />
            <span>
              {isSyncing
                ? 'Sincronizando con el servidor...'
                : summary.totalCount > 0
                  ? `Sincronizar ahora (${summary.totalCount})`
                  : 'Sincronizar con la nube'}
            </span>
          </button>

          {lastSyncMessage && (
            <div className="rounded-lg border border-line bg-canvas px-3 py-2 text-xs text-ink-secondary">
              <p className="font-medium text-ink">{lastSyncMessage}</p>
              {lastSyncAt && (
                <p className="mt-0.5 text-[10px] text-ink-muted">
                  Última sincronización: {formatTime(lastSyncAt)}
                </p>
              )}
            </div>
          )}

          {!syncConfigured && (
            <p className="text-[11px] leading-relaxed text-ink-muted">
              Configura <code>VITE_API_BASE_URL</code> y{' '}
              <code>VITE_API_AUTH_TOKEN</code> en <code>frontend/.env</code> para
              enviar datos al backend Flask.
            </p>
          )}
        </div>

        {/* Operaciones y registro local */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          <section>
            <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              Operaciones en cola ({operations.length})
            </h3>

            {operations.length === 0 ? (
              <p className="rounded-lg border border-dashed border-line bg-canvas p-4 text-center text-xs text-ink-muted">
                No hay operaciones pendientes de sincronización.
              </p>
            ) : (
              <ul className="divide-y divide-line rounded-lg border border-line">
                {operations.map((op) => (
                  <li key={op.operationId} className="px-3 py-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-ink">
                        {ENTITY_LABELS[op.entityType]} · {ACTION_LABELS[op.action]}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                          op.status === 'failed'
                            ? 'bg-rose-50 text-rose-700'
                            : 'bg-[#FEF7EC] text-[#92400E]'
                        }`}
                      >
                        {op.status === 'failed' ? 'Error' : 'Pendiente'}
                      </span>
                    </div>
                    <div className="mt-0.5 font-mono text-[10px] text-ink-muted">
                      Op: {op.operationId}
                    </div>
                    <div className="mt-0.5 flex justify-between text-[10px] text-ink-muted">
                      <span>Entidad: {op.entityId.slice(0, 8)}…</span>
                      <span>{formatTime(op.createdAt)}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              Registro local reciente ({syncLogs.length})
            </h3>

            {syncLogs.length === 0 ? (
              <p className="text-xs text-ink-muted">Sin eventos registrados todavía.</p>
            ) : (
              <ul className="divide-y divide-line">
                {syncLogs.map((log, index) => (
                  <li
                    key={log.id ?? `${log.createdAt}-${index}`}
                    className="py-2 text-[11px]"
                  >
                    <div className="text-ink-secondary">{log.details}</div>
                    <div className="mt-0.5 text-[10px] text-ink-muted">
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
