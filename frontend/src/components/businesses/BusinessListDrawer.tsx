import {
  CloseIcon,
  MapPinIcon,
  PlusIcon,
  SearchIcon,
} from '@/components/common/Icons';
import {
  BUSINESS_STATUS_META,
  type Business,
  type BusinessStatusFilter,
} from '@/types/business';

interface BusinessListDrawerProps {
  isOpen: boolean;
  businesses: Business[];
  totalActiveCount: number;
  selectedBusinessId: string | null;
  selectedStatus: BusinessStatusFilter;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onSelectBusiness: (business: Business) => void;
  onAddBusiness: () => void;
  onClose: () => void;
}

export function BusinessListDrawer({
  isOpen,
  businesses,
  totalActiveCount,
  selectedBusinessId,
  selectedStatus,
  searchQuery,
  onSearchChange,
  onSelectBusiness,
  onAddBusiness,
  onClose,
}: BusinessListDrawerProps) {
  if (!isOpen) {
    return null;
  }

  return (
    <aside
      className="pointer-events-auto absolute inset-y-3 left-3 right-3 z-20 flex flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white/97 shadow-2xl backdrop-blur-md sm:right-auto sm:w-96"
      aria-label="Listado de establecimientos registrados"
    >
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            Establecimientos ({businesses.length})
          </h2>
          <p className="text-[11px] text-slate-500">
            {selectedStatus === 'all'
              ? `${totalActiveCount} activos en Barrancabermeja`
              : `Filtro activo: ${BUSINESS_STATUS_META[selectedStatus].label}`}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar listado de establecimientos"
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
        >
          <CloseIcon />
        </button>
      </div>

      {/* Buscador rápido */}
      <div className="border-b border-slate-100 px-4 py-3">
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Buscar por nombre, dirección o teléfono..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900 outline-none transition focus:border-blue-600 focus:bg-white"
          />
        </div>
      </div>

      {/* Resultados */}
      <div className="flex-1 overflow-y-auto p-3">
        {businesses.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center px-4 py-8 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
              <MapPinIcon className="h-6 w-6" />
            </div>
            <p className="text-sm font-semibold text-slate-800">
              {totalActiveCount === 0
                ? 'Aún no hay establecimientos registrados'
                : 'Sin resultados para este filtro'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {totalActiveCount === 0
                ? 'Registra tu primer local usando tu GPS o tocando un punto en el mapa.'
                : 'Prueba limpiando la búsqueda o seleccionando otro estado.'}
            </p>
            {totalActiveCount === 0 && (
              <button
                type="button"
                onClick={onAddBusiness}
                className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
              >
                <PlusIcon className="h-4 w-4" />
                <span>Agregar negocio</span>
              </button>
            )}
          </div>
        ) : (
          <ul className="space-y-2">
            {businesses.map((business) => {
              const statusMeta = BUSINESS_STATUS_META[business.status];
              const isSelected = business.id === selectedBusinessId;

              return (
                <li key={business.id}>
                  <button
                    type="button"
                    onClick={() => onSelectBusiness(business)}
                    className={`w-full cursor-pointer rounded-2xl border p-3 text-left transition ${
                      isSelected
                        ? 'border-blue-500 bg-blue-50/70 shadow-xs'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="truncate text-sm font-bold text-slate-900">
                        {business.name}
                      </span>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${statusMeta.badgeBgClass} ${statusMeta.badgeTextClass}`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`} />
                        {statusMeta.label}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs font-medium text-slate-600">
                      {business.category}
                    </p>
                    {business.address && (
                      <p className="mt-1 truncate text-[11px] text-slate-500">
                        {business.address}
                      </p>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </aside>
  );
}
