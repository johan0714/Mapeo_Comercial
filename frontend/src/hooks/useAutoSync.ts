import { useEffect, useRef } from 'react';
import { isApiSyncConfigured } from '@/services/apiClient';
import { useBusinessStore } from '@/stores/useBusinessStore';
import { useOfflineStore } from '@/stores/useOfflineStore';
import { useTrackStore } from '@/stores/useTrackStore';
import { useVisitStore } from '@/stores/useVisitStore';

const RESUME_SYNC_COOLDOWN_MS = 30_000;

/**
 * Ejecuta sincronización bidireccional (Push Outbox + Pull desde nube)
 * automáticamente al iniciar la aplicación, al recuperar conexión a internet
 * y al volver a la pestaña/app tras un intervalo prudente.
 */
export function useAutoSync() {
  const syncNow = useOfflineStore((state) => state.syncNow);
  const hydrateFromDb = useBusinessStore((state) => state.hydrateFromDb);
  const hydrateVisitsFromDb = useVisitStore((state) => state.hydrateVisitsFromDb);
  const hydrateTracksFromDb = useTrackStore((state) => state.hydrateTracksFromDb);
  const lastAutoSyncRef = useRef<number>(0);

  useEffect(() => {
    const runBidirectionalSync = (force: boolean) => {
      const { isSyncing } = useOfflineStore.getState();
      if (!navigator.onLine || isSyncing || !isApiSyncConfigured()) {
        return;
      }

      const now = Date.now();
      if (!force && now - lastAutoSyncRef.current < RESUME_SYNC_COOLDOWN_MS) {
        return;
      }
      lastAutoSyncRef.current = now;

      void syncNow(async () => {
        await Promise.all([
          hydrateFromDb(),
          hydrateVisitsFromDb(),
          hydrateTracksFromDb(),
        ]);
      });
    };

    // Sincronización inicial al abrir la app (web o APK) para descargar datos de otros dispositivos
    const startupTimer = window.setTimeout(() => {
      runBidirectionalSync(true);
    }, 600);

    const handleOnline = () => runBidirectionalSync(true);
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        runBidirectionalSync(false);
      }
    };

    window.addEventListener('online', handleOnline);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.clearTimeout(startupTimer);
      window.removeEventListener('online', handleOnline);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [hydrateFromDb, hydrateTracksFromDb, hydrateVisitsFromDb, syncNow]);
}
