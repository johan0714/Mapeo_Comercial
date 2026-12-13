import { useEffect, useMemo } from 'react';
import { CloseIcon } from '@/components/common/Icons';
import { MobileBottomNav } from '@/components/common/MobileBottomNav';
import { MobileTopBar } from '@/components/common/MobileTopBar';
import { OutboxDrawer } from '@/components/common/OutboxDrawer';
import { SidebarNav } from '@/components/common/SidebarNav';
import {
  computeCityCoverage,
  filterTracksByDateRange,
} from '@/features/gps/coverageAnalysis';
import { useAutoSync } from '@/hooks/useAutoSync';
import { MapWorkspacePage } from '@/pages/MapWorkspacePage';
import {
  getActiveBusinesses,
  getBusinessStatusCounts,
  useBusinessStore,
} from '@/stores/useBusinessStore';
import { useCoverageStore } from '@/stores/useCoverageStore';
import { useTrackStore } from '@/stores/useTrackStore';
import { useVisitStore } from '@/stores/useVisitStore';

export function App() {
  const businesses = useBusinessStore((state) => state.businesses);
  const persistenceError = useBusinessStore((state) => state.persistenceError);
  const hydrateFromDb = useBusinessStore((state) => state.hydrateFromDb);
  const clearPersistenceError = useBusinessStore((state) => state.clearPersistenceError);

  const hydrateVisitsFromDb = useVisitStore((state) => state.hydrateVisitsFromDb);

  const tracks = useTrackStore((state) => state.tracks);
  const activeTrackId = useTrackStore((state) => state.activeTrackId);
  const hydrateTracksFromDb = useTrackStore((state) => state.hydrateTracksFromDb);

  const fromDate = useCoverageStore((state) => state.fromDate);
  const toDate = useCoverageStore((state) => state.toDate);
  const coverageConfig = useCoverageStore((state) => state.config);

  useAutoSync();

  useEffect(() => {
    void hydrateFromDb();
    void hydrateVisitsFromDb();
    void hydrateTracksFromDb();
  }, [hydrateFromDb, hydrateVisitsFromDb, hydrateTracksFromDb]);

  const activeBusinesses = useMemo(
    () => getActiveBusinesses(businesses),
    [businesses],
  );
  const counts = useMemo(
    () => getBusinessStatusCounts(businesses),
    [businesses],
  );

  const coveragePercent = useMemo(() => {
    const filtered = filterTracksByDateRange(tracks, fromDate, toDate);
    return computeCityCoverage(filtered, activeBusinesses, coverageConfig)
      .overallPercent;
  }, [tracks, fromDate, toDate, activeBusinesses, coverageConfig]);

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-canvas text-ink md:flex-row">
      {/* Navegación lateral minimalista en escritorio */}
      <SidebarNav
        totalBusinesses={activeBusinesses.length}
        totalTracks={tracks.length}
        hasActiveTrack={Boolean(activeTrackId)}
        coveragePercent={coveragePercent}
      />

      {/* Contenedor principal */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <MobileTopBar />

        {persistenceError && (
          <div
            role="alert"
            className="z-20 flex items-center justify-between gap-2 border-b border-rose-200 bg-rose-50 px-4 py-2 text-xs font-medium text-rose-900"
          >
            <span>Error de almacenamiento local: {persistenceError}</span>
            <button
              type="button"
              onClick={clearPersistenceError}
              aria-label="Cerrar error de almacenamiento"
              className="rounded-md p-1 hover:bg-rose-100"
            >
              <CloseIcon />
            </button>
          </div>
        )}

        <MapWorkspacePage counts={counts} />

        <MobileBottomNav />
      </div>

      <OutboxDrawer />
    </div>
  );
}
