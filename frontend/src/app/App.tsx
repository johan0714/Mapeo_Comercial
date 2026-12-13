import { useEffect, useMemo } from 'react';
import { AppHeader } from '@/components/common/AppHeader';
import { CloseIcon } from '@/components/common/Icons';
import { MobileBottomNav } from '@/components/common/MobileBottomNav';
import { OutboxDrawer } from '@/components/common/OutboxDrawer';
import { useAutoSync } from '@/hooks/useAutoSync';
import { MapWorkspacePage } from '@/pages/MapWorkspacePage';
import {
  getBusinessStatusCounts,
  useBusinessStore,
} from '@/stores/useBusinessStore';
import { useTrackStore } from '@/stores/useTrackStore';
import { useVisitStore } from '@/stores/useVisitStore';

export function App() {
  const businesses = useBusinessStore((state) => state.businesses);
  const persistenceError = useBusinessStore((state) => state.persistenceError);
  const hydrateFromDb = useBusinessStore((state) => state.hydrateFromDb);
  const hydrateVisitsFromDb = useVisitStore((state) => state.hydrateVisitsFromDb);
  const hydrateTracksFromDb = useTrackStore((state) => state.hydrateTracksFromDb);
  const clearPersistenceError = useBusinessStore((state) => state.clearPersistenceError);

  useAutoSync();

  useEffect(() => {
    void hydrateFromDb();
    void hydrateVisitsFromDb();
    void hydrateTracksFromDb();
  }, [hydrateFromDb, hydrateVisitsFromDb, hydrateTracksFromDb]);

  const counts = useMemo(() => getBusinessStatusCounts(businesses), [businesses]);

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-slate-50 text-slate-900">
      <AppHeader counts={counts} />

      {persistenceError && (
        <div
          role="alert"
          className="z-20 flex items-center justify-between gap-2 border-b border-rose-200 bg-rose-50 px-4 py-2 text-xs font-medium text-rose-900"
        >
          <span>Error de almacenamiento offline: {persistenceError}</span>
          <button
            type="button"
            onClick={clearPersistenceError}
            aria-label="Cerrar error de almacenamiento"
            className="cursor-pointer rounded-lg p-1 hover:bg-rose-100"
          >
            <CloseIcon />
          </button>
        </div>
      )}

      <MapWorkspacePage counts={counts} />
      <MobileBottomNav />
      <OutboxDrawer />
    </div>
  );
}
