import {
  BrandMark,
  ChevronLeftIcon,
  ChevronRightIcon,
  CloudSyncIcon,
  LayersIcon,
  MapIcon,
  RouteIcon,
  SettingsIcon,
  StoreIcon,
} from '@/components/common/Icons';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useMapUiStore } from '@/stores/useMapUiStore';
import { useOfflineStore } from '@/stores/useOfflineStore';
import type { AppSection } from '@/types/map';

interface SidebarNavProps {
  totalBusinesses: number;
  totalTracks: number;
  hasActiveTrack: boolean;
  coveragePercent: number;
}

interface NavItem {
  id: AppSection;
  label: string;
  icon: (props: { className?: string }) => React.JSX.Element;
  meta?: string;
  pulse?: boolean;
}

export function SidebarNav({
  totalBusinesses,
  totalTracks,
  hasActiveTrack,
  coveragePercent,
}: SidebarNavProps) {
  const isOnline = useOnlineStatus();
  const activeSection = useMapUiStore((state) => state.activeSection);
  const collapsed = useMapUiStore((state) => state.sidebarCollapsed);
  const setActiveSection = useMapUiStore((state) => state.setActiveSection);
  const toggleSidebar = useMapUiStore((state) => state.toggleSidebar);

  const pendingSyncCount = useOfflineStore((state) => state.summary.pendingCount);
  const setOutboxOpen = useOfflineStore((state) => state.setOutboxOpen);

  const navItems: NavItem[] = [
    { id: 'map', label: 'Mapa', icon: MapIcon },
    {
      id: 'businesses',
      label: 'Establecimientos',
      icon: StoreIcon,
      meta: String(totalBusinesses),
    },
    {
      id: 'tracks',
      label: 'Mis recorridos',
      icon: RouteIcon,
      meta: String(totalTracks),
      pulse: hasActiveTrack,
    },
    {
      id: 'coverage',
      label: 'Cobertura territorial',
      icon: LayersIcon,
      meta: `${coveragePercent}%`,
    },
    { id: 'settings', label: 'Configuración', icon: SettingsIcon },
  ];

  return (
    <aside
      aria-label="Navegación lateral"
      className={`z-20 hidden shrink-0 flex-col border-r border-line bg-white shadow-[1px_0_4px_rgba(29,45,62,0.04)] transition-[width] duration-200 md:flex ${
        collapsed ? 'w-[64px]' : 'w-[244px]'
      }`}
    >
      {/* Identidad del sistema y control de colapso */}
      <div className="flex h-14 items-center justify-between border-b border-line px-3.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <BrandMark className="h-7 w-7 shrink-0" />
          {!collapsed && (
            <div className="min-w-0 leading-tight">
              <div className="truncate text-[13px] font-semibold tracking-tight text-ink">
                Territorio Moto
              </div>
              <div className="truncate text-[11px] text-ink-muted">
                Barrancabermeja · GIS
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={toggleSidebar}
          aria-label={collapsed ? 'Expandir navegación' : 'Contraer navegación'}
          title={collapsed ? 'Expandir menú' : 'Contraer menú'}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-ink-secondary transition hover:bg-canvas hover:text-ink"
        >
          {collapsed ? (
            <ChevronRightIcon className="h-4 w-4" />
          ) : (
            <ChevronLeftIcon className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* Lista principal de secciones */}
      <nav className="flex-1 space-y-1 px-2.5 py-3" aria-label="Secciones principales">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveSection(item.id)}
              title={collapsed ? item.label : undefined}
              className={`group relative flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] transition ${
                collapsed ? 'justify-center' : 'justify-between'
              } ${
                isActive
                  ? 'bg-petrol-soft font-semibold text-petrol'
                  : 'font-medium text-ink-secondary hover:bg-canvas hover:text-ink'
              }`}
            >
              {/* Indicador lateral Horizon de sección activa */}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-petrol"
                />
              )}

              <span className="flex min-w-0 items-center gap-2.5">
                <Icon
                  className={`h-[18px] w-[18px] shrink-0 ${
                    isActive
                      ? 'text-petrol'
                      : 'text-ink-muted group-hover:text-ink-secondary'
                  }`}
                />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </span>

              {!collapsed && (
                <span className="flex items-center gap-1.5">
                  {item.pulse && (
                    <span
                      className="h-1.5 w-1.5 animate-pulse rounded-full bg-pine"
                      title="Recorrido activo"
                    />
                  )}
                  {item.meta !== undefined && (
                    <span
                      className={`rounded-md px-1.5 py-0.5 font-mono text-[11px] tabular-nums ${
                        isActive
                          ? 'bg-white/80 font-semibold text-petrol'
                          : 'text-ink-muted'
                      }`}
                    >
                      {item.meta}
                    </span>
                  )}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Pie discreto: estado de conectividad y cola Outbox */}
      <div className="border-t border-line bg-canvas/60 p-2.5">
        <button
          type="button"
          onClick={() => setOutboxOpen(true)}
          aria-label={`Cola Outbox: ${pendingSyncCount} operaciones pendientes`}
          title="Sincronización y cola Outbox"
          className={`flex w-full items-center rounded-lg border border-transparent px-2.5 py-2 text-xs transition hover:border-line hover:bg-white ${
            collapsed ? 'justify-center' : 'justify-between'
          }`}
        >
          <span className="flex items-center gap-2 text-ink-secondary">
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${
                isOnline ? 'bg-pine' : 'bg-[#C86400]'
              }`}
            />
            {!collapsed && (
              <span className="font-medium text-ink">
                {isOnline ? 'En línea' : 'Sin conexión'}
              </span>
            )}
          </span>

          {!collapsed && (
            <span
              className={`inline-flex items-center gap-1 font-mono text-[11px] tabular-nums ${
                pendingSyncCount > 0 ? 'font-semibold text-[#A04F00]' : 'text-ink-muted'
              }`}
            >
              <CloudSyncIcon className="h-3.5 w-3.5" />
              {pendingSyncCount}
            </span>
          )}
        </button>
      </div>
    </aside>
  );
}
