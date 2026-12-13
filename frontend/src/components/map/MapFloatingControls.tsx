import {
  CompassIcon,
  CrosshairIcon,
  LayersIcon,
  ListIcon,
  MinusIcon,
  PlusIcon,
  RouteIcon,
} from '@/components/common/Icons';
import { useMapUiStore } from '@/stores/useMapUiStore';

interface MapFloatingControlsProps {
  activeBusinessCount: number;
  isListOpen: boolean;
  hasActiveTrack: boolean;
  showCoverageOverlay: boolean;
  onToggleList: () => void;
  onToggleCoverage: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onLocateUser: () => void;
  onResetCity: () => void;
  onAddBusiness: () => void;
  onStartTrack: () => void;
}

export function MapFloatingControls({
  activeBusinessCount,
  isListOpen,
  hasActiveTrack,
  showCoverageOverlay,
  onToggleList,
  onToggleCoverage,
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
      {/* Controles táctiles de mapa (lado derecho) */}
      <div className="pointer-events-none absolute right-3 top-20 z-10 flex flex-col gap-2">
        <button
          type="button"
          onClick={onToggleList}
          aria-label="Ver listado de establecimientos"
          title="Listado de establecimientos"
          className={`pointer-events-auto relative flex h-11 w-11 cursor-pointer items-center justify-center rounded-2xl border shadow-md backdrop-blur-sm transition ${
            isListOpen
              ? 'border-slate-900 bg-slate-900 text-white'
              : 'border-slate-200 bg-white/95 text-slate-700 hover:bg-slate-100'
          }`}
        >
          <ListIcon className="h-5 w-5" />
          {activeBusinessCount > 0 && (
            <span className="absolute -right-1 -top-1 flex min-w-5 items-center justify-center rounded-full bg-blue-600 px-1 text-[10px] font-bold text-white shadow-xs">
              {activeBusinessCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={onToggleCoverage}
          aria-label="Alternar capa de cobertura de calles y sectores"
          title="Capa de cobertura de calles y sectores"
          className={`pointer-events-auto flex h-11 w-11 cursor-pointer items-center justify-center rounded-2xl border shadow-md backdrop-blur-sm transition ${
            showCoverageOverlay
              ? 'border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700'
              : 'border-slate-200 bg-white/95 text-slate-700 hover:bg-slate-100'
          }`}
        >
          <LayersIcon className="h-5 w-5" />
        </button>

        <div className="pointer-events-auto flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white/95 shadow-md backdrop-blur-sm">
          <button
            type="button"
            onClick={onZoomIn}
            aria-label="Acercar mapa"
            title="Acercar"
            className="flex h-11 w-11 cursor-pointer items-center justify-center border-b border-slate-200 text-slate-700 transition hover:bg-slate-100 active:bg-slate-200"
          >
            <PlusIcon className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={onZoomOut}
            aria-label="Alejar mapa"
            title="Alejar"
            className="flex h-11 w-11 cursor-pointer items-center justify-center text-slate-700 transition hover:bg-slate-100 active:bg-slate-200"
          >
            <MinusIcon className="h-5 w-5" />
          </button>
        </div>

        <button
          type="button"
          onClick={onLocateUser}
          aria-label="Mostrar mi ubicación actual"
          title="Mi ubicación actual"
          className={`pointer-events-auto flex h-11 w-11 cursor-pointer items-center justify-center rounded-2xl border shadow-md backdrop-blur-sm transition ${
            isGpsActive
              ? 'border-blue-600 bg-blue-600 text-white hover:bg-blue-700'
              : 'border-slate-200 bg-white/95 text-slate-700 hover:bg-slate-100'
          } ${isLocating ? 'animate-pulse' : ''}`}
        >
          <CrosshairIcon className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={onResetCity}
          aria-label="Centrar en Barrancabermeja"
          title="Centrar en Barrancabermeja"
          className="pointer-events-auto flex h-11 w-11 cursor-pointer items-center justify-center rounded-2xl border border-slate-200 bg-white/95 text-slate-700 shadow-md backdrop-blur-sm transition hover:bg-slate-100 active:bg-slate-200"
        >
          <CompassIcon className="h-5 w-5" />
        </button>
      </div>

      {/* Acciones principales de campo (parte inferior) */}
      <div className="pointer-events-none absolute inset-x-3 bottom-8 z-10 flex flex-wrap items-center justify-center gap-2.5 sm:bottom-6 sm:justify-end">
        {!hasActiveTrack && (
          <button
            type="button"
            onClick={onStartTrack}
            className="pointer-events-auto inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-2xl border border-emerald-700 bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg transition hover:bg-emerald-700 active:scale-[0.99]"
          >
            <RouteIcon className="h-5 w-5" />
            <span>Iniciar recorrido</span>
          </button>
        )}

        <button
          type="button"
          onClick={onAddBusiness}
          className="pointer-events-auto inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-2xl border border-slate-900 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-lg transition hover:bg-slate-800 active:scale-[0.99]"
        >
          <PlusIcon className="h-5 w-5" />
          <span>Agregar negocio</span>
        </button>
      </div>
    </>
  );
}
