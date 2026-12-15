import {
  CompassIcon,
  CrosshairIcon,
  LayersIcon,
  MinusIcon,
  NavigationIcon,
  PlusIcon,
  RouteIcon,
} from '@/components/common/Icons';
import { useMapUiStore } from '@/stores/useMapUiStore';

interface MapFloatingControlsProps {
  hasActiveTrack: boolean;
  showCoverageOverlay: boolean;
  isPickingDestination: boolean;
  onToggleCoverage: () => void;
  onTogglePickDestination: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onLocateUser: () => void;
  onResetCity: () => void;
  onAddBusiness: () => void;
  onStartTrack: () => void;
}

export function MapFloatingControls({
  hasActiveTrack,
  showCoverageOverlay,
  isPickingDestination,
  onToggleCoverage,
  onTogglePickDestination,
  onZoomIn,
  onZoomOut,
  onLocateUser,
  onResetCity,
  onAddBusiness,
  onStartTrack,
}: MapFloatingControlsProps) {
  const geolocationStatus = useMapUiStore((state) => state.geolocationStatus);
  const isLocating = geolocationStatus === 'locating';
  const isGpsActive = geolocationStatus === 'active';

  return (
    <>
      {/* Barra vertical compacta de herramientas cartográficas */}
      <div className="pointer-events-none absolute right-3 top-28 z-10 flex flex-col gap-2 sm:top-16">
        <div className="pointer-events-auto flex flex-col divide-y divide-line overflow-hidden rounded-lg border border-line bg-white/96 shadow-[0_2px_10px_rgba(28,31,34,0.06)] backdrop-blur-sm">
          <button
            type="button"
            onClick={onZoomIn}
            aria-label="Acercar mapa"
            title="Acercar"
            className="flex h-9 w-9 items-center justify-center text-ink-secondary transition hover:bg-canvas hover:text-ink"
          >
            <PlusIcon className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onZoomOut}
            aria-label="Alejar mapa"
            title="Alejar"
            className="flex h-9 w-9 items-center justify-center text-ink-secondary transition hover:bg-canvas hover:text-ink"
          >
            <MinusIcon className="h-4 w-4" />
          </button>
        </div>

        <div className="pointer-events-auto flex flex-col divide-y divide-line overflow-hidden rounded-lg border border-line bg-white/96 shadow-[0_2px_10px_rgba(28,31,34,0.06)] backdrop-blur-sm">
          <button
            type="button"
            onClick={onLocateUser}
            aria-label="Mostrar mi ubicación actual"
            title="Mi ubicación actual"
            className={`flex h-9 w-9 items-center justify-center transition ${
              isGpsActive
                ? 'bg-pine text-white hover:bg-pine-hover'
                : 'text-ink-secondary hover:bg-canvas hover:text-ink'
            } ${isLocating ? 'animate-pulse' : ''}`}
          >
            <CrosshairIcon className="h-[17px] w-[17px]" />
          </button>

          <button
            type="button"
            onClick={onResetCity}
            aria-label="Centrar en Barrancabermeja"
            title="Centrar en Barrancabermeja"
            className="flex h-9 w-9 items-center justify-center text-ink-secondary transition hover:bg-canvas hover:text-ink"
          >
            <CompassIcon className="h-[17px] w-[17px]" />
          </button>

          <button
            type="button"
            onClick={onToggleCoverage}
            aria-label="Alternar capa de cobertura de calles y sectores"
            title="Capa de cobertura territorial"
            className={`flex h-9 w-9 items-center justify-center transition ${
              showCoverageOverlay
                ? 'bg-petrol text-white hover:bg-petrol-hover'
                : 'text-ink-secondary hover:bg-canvas hover:text-ink'
            }`}
          >
            <LayersIcon className="h-[17px] w-[17px]" />
          </button>

          <button
            type="button"
            onClick={onTogglePickDestination}
            aria-label="Elegir un punto del mapa para ir con Google Maps"
            title="Ir a un punto en Google Maps (o mantén presionado en el mapa)"
            className={`flex h-9 w-9 items-center justify-center transition ${
              isPickingDestination
                ? 'bg-petrol text-white hover:bg-petrol-hover'
                : 'text-ink-secondary hover:bg-canvas hover:text-ink'
            }`}
          >
            <NavigationIcon className="h-[17px] w-[17px]" />
          </button>
        </div>
      </div>

      {/* Acciones operativas sobrias en esquina inferior derecha (área táctil cómoda para campo) */}
      <div className="pointer-events-none absolute bottom-6 right-3 z-10 flex items-center gap-2">
        {!hasActiveTrack && (
          <button
            type="button"
            onClick={onStartTrack}
            className="pointer-events-auto inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-white/98 px-3.5 text-xs font-semibold text-ink shadow-[0_2px_10px_rgba(29,45,62,0.1)] backdrop-blur-sm transition hover:border-line-strong hover:bg-canvas sm:h-9"
          >
            <RouteIcon className="h-4 w-4 text-pine" />
            <span>Iniciar recorrido</span>
          </button>
        )}

        <button
          type="button"
          onClick={onAddBusiness}
          className="pointer-events-auto inline-flex h-10 items-center gap-1.5 rounded-lg bg-petrol px-4 text-xs font-semibold text-white shadow-[0_2px_10px_rgba(0,100,217,0.28)] transition hover:bg-petrol-hover sm:h-9 sm:px-3.5"
        >
          <PlusIcon className="h-4 w-4" />
          <span>Nuevo negocio</span>
        </button>
      </div>
    </>
  );
}
