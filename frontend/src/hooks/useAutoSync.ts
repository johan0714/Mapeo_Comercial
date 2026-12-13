import { useEffect } from 'react';
import { isApiSyncConfigured } from '@/services/apiClient';
import { useBusinessStore } from '@/stores/useBusinessStore';
import { useOfflineStore } from '@/stores/useOfflineStore';
import { useTrackStore } from '@/stores/useTrackStore';
import { useVisitStore } from '@/stores/useVisitStore';

/**
 * Detecta la recuperación de conexión a internet y ejecuta automáticamente
 * la sincronización de la cola Outbox cuando el backend esté configurado.
 */
export function useAutoSync() {
  const syncNow = useOfflineStore((state) => state.syncNow);
  const hydrateFromDb = useBusinessStore((state) => state.hydrateFromDb);
  const hydrateVisitsFromDb = useVisitStore((state) => state.hydrateVisitsFromDb);
  const hydrateTracksFromDb = useTrackStore((state) => state.hydrateTracksFromDb);

  useEffect(() => {
    const triggerIfReady = () => {
      const { summary, isSyncing } = useOfflineStore.getState();
      if (
        navigator.onLine &&
        !isSyncing &&
        summary.totalCount > 0 &&
        isApiSyncConfigured()
      ) {
        void syncNow(async () => {
          await Promise.all([
            hydrateFromDb(),
            hydrateVisitsFromDb(),
            hydrateTracksFromDb(),
          ]);
        });
      }
    };

    window.addEventListener('online', triggerIfReady);
    return () => {
      window.removeEventListener('online', triggerIfReady);
    };
  }, [hydrateFromDb, hydrateTracksFromDb, hydrateVisitsFromDb, syncNow]);
}
