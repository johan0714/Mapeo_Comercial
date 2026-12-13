import { MapIcon, RouteIcon } from '@/components/common/Icons';
import { useMapUiStore } from '@/stores/useMapUiStore';

export function MobileBottomNav() {
  const activeSection = useMapUiStore((state) => state.activeSection);
  const setActiveSection = useMapUiStore((state) => state.setActiveSection);

  return (
    <nav
      className="z-20 grid h-15 shrink-0 grid-cols-2 border-t border-slate-200 bg-white md:hidden"
      aria-label="Navegación móvil"
    >
      <button
        type="button"
        onClick={() => setActiveSection('map')}
        className={`flex cursor-pointer flex-col items-center justify-center gap-0.5 text-xs font-semibold transition ${
          activeSection === 'map'
            ? 'text-blue-700'
            : 'text-slate-500 hover:text-slate-800'
        }`}
      >
        <MapIcon className="h-5 w-5" />
        <span>Mapa</span>
      </button>

      <button
        type="button"
        onClick={() => setActiveSection('tracks')}
        className={`flex cursor-pointer flex-col items-center justify-center gap-0.5 text-xs font-semibold transition ${
          activeSection === 'tracks'
            ? 'text-blue-700'
            : 'text-slate-500 hover:text-slate-800'
        }`}
      >
        <RouteIcon className="h-5 w-5" />
        <span>Recorridos</span>
      </button>
    </nav>
  );
}
