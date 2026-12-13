import {
  CloudSyncIcon,
  MapIcon,
  MapPinIcon,
  RouteIcon,
} from '@/components/common/Icons';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useMapUiStore } from '@/stores/useMapUiStore';
import { useOfflineStore } from '@/stores/useOfflineStore';
import type { BusinessStatusCounts } from '@/types/business';

interface AppHeaderProps {
  counts: BusinessStatusCounts;
}

export function AppHeader({ counts }: AppHeaderProps) {
  const isOnline = useOnlineStatus();
  const activeSection = useMapUiStore((state) => state.activeSection);
  const setActiveSection = useMapUiStore((state) => state.setActiveSection);

  const pendingSyncCount = useOfflineStore((state) => state.summary.pendingCount);
  const setOutboxOpen = useOfflineStore((state) => state.setOutboxOpen);

  const visitedTotal = counts.visited + counts.verified;
  const pendingTotal = counts.pending + counts.to_verify;

  return (
    <header className="z-20 flex h-14 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-3 shadow-xs sm:px-4">
      <div className="flex min-w-0 items-center gap-2.5">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white shadow-xs">
          <MapPinIcon className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <h1 className="truncate text-sm font-bold tracking-tight text-slate-900 sm:text-base">
            Mapa Moto
          </h1>
          <p className="truncate text-[11px] font-medium text-slate-500">
            Barrancabermeja, Santander
          </p>
        </div>
      </div>

      {/* Navegación principal en escritorio */}
      <nav
        className="hidden items-center gap-1 rounded-xl bg-slate-100 p-1 md:flex"
        aria-label="Navegación principal"
      >
        <button
          type="button"
          onClick={() => setActiveSection('map')}
          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
            activeSection === 'map'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <MapIcon className="h-4 w-4" />
          Mapa comercial
        </button>
        <button
          type="button"
          onClick={() => setActiveSection('tracks')}
          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
            activeSection === 'tracks'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <RouteIcon className="h-4 w-4" />
          Recorridos
        </button>
      </nav>

      {/* Indicadores de progreso, cola Outbox y estado de red */}
      <div className="flex items-center gap-1.5 sm:gap-2">
        <div
          className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold"
          aria-label="Resumen de negocios visitados y pendientes"
        >
          <span className="inline-flex items-center gap-1 text-blue-700" title="Visitados y verificados">
            <span className="h-2 w-2 rounded-full bg-blue-600" />
            <span className="hidden lg:inline">Visitados:</span>
            <span>{visitedTotal}</span>
          </span>
          <span className="text-slate-300">|</span>
          <span className="inline-flex items-center gap-1 text-amber-700" title="Pendientes y por verificar">
            <span className="h-2 w-2 rounded-full bg-amber-500" />
            <span className="hidden lg:inline">Pendientes:</span>
            <span>{pendingTotal}</span>
          </span>
        </div>

        <button
          type="button"
          onClick={() => setOutboxOpen(true)}
          aria-label={`Cola Outbox: ${pendingSyncCount} operaciones pendientes`}
          title="Ver cola Outbox y almacenamiento offline"
          className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold transition ${
            pendingSyncCount > 0
              ? 'bg-amber-50 text-amber-800 ring-1 ring-amber-200 hover:bg-amber-100'
              : 'bg-slate-100 text-slate-700 ring-1 ring-slate-200 hover:bg-slate-200'
          }`}
        >
          <CloudSyncIcon className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Outbox</span>
          <span>{pendingSyncCount}</span>
        </button>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
            isOnline
              ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
              : 'bg-rose-50 text-rose-700 ring-1 ring-rose-200'
          }`}
          title={
            isOnline
              ? 'Conectado a internet (mapa OpenStreetMap disponible)'
              : 'Sin conexión a internet (modo offline activo)'
          }
        >
          <span
            className={`h-2 w-2 rounded-full ${
              isOnline ? 'bg-emerald-500' : 'bg-rose-500'
            }`}
          />
          <span className="hidden sm:inline">{isOnline ? 'En línea' : 'Offline'}</span>
        </span>
      </div>
    </header>
  );
}
