import { BrandMark, CloudSyncIcon } from '@/components/common/Icons';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useMapUiStore } from '@/stores/useMapUiStore';
import { useOfflineStore } from '@/stores/useOfflineStore';
import type { AppSection } from '@/types/map';

const SECTION_TITLES: Record<AppSection, string> = {
  map: 'Mapa comercial',
  businesses: 'Establecimientos',
  tracks: 'Mis recorridos',
  coverage: 'Cobertura territorial',
  settings: 'Configuración',
};

export function MobileTopBar() {
  const isOnline = useOnlineStatus();
  const activeSection = useMapUiStore((state) => state.activeSection);
  const pendingSyncCount = useOfflineStore((state) => state.summary.pendingCount);
  const setOutboxOpen = useOfflineStore((state) => state.setOutboxOpen);

  return (
    <header className="z-20 flex h-12 shrink-0 items-center justify-between border-b border-line bg-white px-3 shadow-[0_1px_3px_rgba(29,45,62,0.04)] md:hidden">
      <div className="flex min-w-0 items-center gap-2">
        <BrandMark className="h-6 w-6 shrink-0" />
        <div className="min-w-0 leading-tight">
          <span className="block truncate text-[13px] font-semibold tracking-tight text-ink">
            {SECTION_TITLES[activeSection]}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setOutboxOpen(true)}
          aria-label={`Cola Outbox: ${pendingSyncCount} operaciones pendientes`}
          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line bg-canvas px-2.5 text-[11px] font-medium text-ink-secondary transition hover:bg-surface"
        >
          <CloudSyncIcon className="h-3.5 w-3.5 text-petrol" />
          <span className="font-mono tabular-nums">{pendingSyncCount}</span>
        </button>

        <span
          className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-secondary"
          title={isOnline ? 'En línea' : 'Sin conexión'}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              isOnline ? 'bg-pine' : 'bg-[#C86400]'
            }`}
          />
          <span>{isOnline ? 'Online' : 'Offline'}</span>
        </span>
      </div>
    </header>
  );
}
