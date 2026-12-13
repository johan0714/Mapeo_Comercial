import {
  LayersIcon,
  MapIcon,
  RouteIcon,
  SettingsIcon,
  StoreIcon,
} from '@/components/common/Icons';
import { useMapUiStore } from '@/stores/useMapUiStore';
import type { AppSection } from '@/types/map';

const MOBILE_ITEMS: {
  id: AppSection;
  label: string;
  icon: (props: { className?: string }) => React.JSX.Element;
}[] = [
  { id: 'map', label: 'Mapa', icon: MapIcon },
  { id: 'businesses', label: 'Negocios', icon: StoreIcon },
  { id: 'tracks', label: 'Recorridos', icon: RouteIcon },
  { id: 'coverage', label: 'Cobertura', icon: LayersIcon },
  { id: 'settings', label: 'Ajustes', icon: SettingsIcon },
];

export function MobileBottomNav() {
  const activeSection = useMapUiStore((state) => state.activeSection);
  const setActiveSection = useMapUiStore((state) => state.setActiveSection);

  return (
    <nav
      className="z-20 grid h-14 shrink-0 grid-cols-5 border-t border-line bg-white md:hidden"
      aria-label="Navegación móvil"
    >
      {MOBILE_ITEMS.map((item) => {
        const Icon = item.icon;
        const isActive = activeSection === item.id;

        return (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveSection(item.id)}
            className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] transition ${
              isActive
                ? 'font-semibold text-petrol'
                : 'font-medium text-ink-muted hover:text-ink-secondary'
            }`}
          >
            {isActive && (
              <span
                aria-hidden="true"
                className="absolute top-0 left-3 right-3 h-[2px] rounded-b-full bg-petrol"
              />
            )}
            <Icon className="h-[18px] w-[18px]" />
            <span className="truncate">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
