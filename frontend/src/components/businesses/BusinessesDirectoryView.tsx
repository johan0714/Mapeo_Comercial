import { useMemo, useState } from 'react';
import {
  BuildingForRentIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  ClipboardCheckIcon,
  EditIcon,
  MapIcon,
  NavigationIcon,
  PlusIcon,
  SearchIcon,
  StoreIcon,
  WrenchIcon,
} from '@/components/common/Icons';
import {
  filterBusinesses,
  getActiveBusinesses,
  getBusinessStatusCounts,
  useBusinessStore,
} from '@/stores/useBusinessStore';
import { useMapUiStore } from '@/stores/useMapUiStore';
import { useOfflineStore } from '@/stores/useOfflineStore';
import { useVisitStore } from '@/stores/useVisitStore';
import {
  BUSINESS_CATEGORIES,
  BUSINESS_STATUS_META,
  BUSINESS_STATUS_ORDER,
  isRentalPropertyCategory,
  isWorkshopOnlyCategory,
  type Business,
  type BusinessStatusFilter,
} from '@/types/business';
import { USER_LOCATION_FOCUS_ZOOM } from '@/utils/mapConfig';
import { openGoogleMapsRoute } from '@/utils/navigation';

interface BusinessesDirectoryViewProps {
  onAddBusiness: () => void;
}

function formatSyncTime(iso: string | null): string {
  if (!iso) {
    return 'Pendiente de primera sincronización';
  }
  try {
    return `Última sinc.: ${new Intl.DateTimeFormat('es-CO', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso))}`;
  } catch {
    return 'Sincronizado';
  }
}

export function BusinessesDirectoryView({
  onAddBusiness,
}: BusinessesDirectoryViewProps) {
  const businesses = useBusinessStore((state) => state.businesses);
  const selectBusiness = useBusinessStore((state) => state.selectBusiness);
  const openEditForm = useBusinessStore((state) => state.openEditForm);

  const visits = useVisitStore((state) => state.visits);
  const openVisitForm = useVisitStore((state) => state.openVisitForm);

  const lastSyncAt = useOfflineStore((state) => state.lastSyncAt);
  const pendingSyncCount = useOfflineStore((state) => state.summary.pendingCount);

  const setActiveSection = useMapUiStore((state) => state.setActiveSection);
  const requestViewportCenter = useMapUiStore(
    (state) => state.requestViewportCenter,
  );

  const [headerExpanded, setHeaderExpanded] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<BusinessStatusFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  const activeBusinesses = useMemo(
    () => getActiveBusinesses(businesses),
    [businesses],
  );
  const counts = useMemo(
    () => getBusinessStatusCounts(businesses),
    [businesses],
  );

  const visitCountByBusiness = useMemo(() => {
    const map = new Map<string, number>();
    for (const v of visits) {
      map.set(v.businessId, (map.get(v.businessId) ?? 0) + 1);
    }
    return map;
  }, [visits]);

  const filteredBusinesses = useMemo(() => {
    const byStatusAndSearch = filterBusinesses(
      businesses,
      statusFilter,
      searchQuery,
    );
    if (categoryFilter === 'all') {
      return byStatusAndSearch;
    }
    return byStatusAndSearch.filter((item) => item.category === categoryFilter);
  }, [businesses, statusFilter, searchQuery, categoryFilter]);

  const visitedTotal = counts.visited + counts.verified;
  const pendingTotal = counts.pending + counts.to_verify;

  const handleOpenOnMap = (business: Business) => {
    selectBusiness(business.id);
    setActiveSection('map');
    requestViewportCenter(
      { lat: business.latitude, lng: business.longitude },
      USER_LOCATION_FOCUS_ZOOM,
    );
  };

  return (
    <section
      aria-label="Directorio de establecimientos"
      className="flex h-full w-full flex-col overflow-hidden bg-canvas"
    >
      {/* Cabecera ejecutiva colapsable (patrón SAP Fiori Horizon Object Page) */}
      <div className="relative shrink-0 border-b border-line bg-white px-4 pt-4 pb-3.5 sm:px-6">
        <div className="mx-auto max-w-6xl">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-line bg-canvas text-petrol sm:flex">
                <StoreIcon className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-[19px] font-bold tracking-tight text-ink">
                  Establecimientos
                </h1>
                <p className="text-xs text-ink-secondary">
                  Directorio comercial de repuestos para motos · Barrancabermeja
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className="hidden text-[11px] text-ink-muted lg:inline">
                {formatSyncTime(lastSyncAt)}
                {pendingSyncCount > 0 ? ` · ${pendingSyncCount} pend.` : ''}
              </span>
              <button
                type="button"
                onClick={onAddBusiness}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-petrol px-3.5 text-xs font-semibold text-white transition hover:bg-petrol-hover"
              >
                <PlusIcon className="h-4 w-4" />
                <span>Nuevo negocio</span>
              </button>
            </div>
          </div>

          {/* Franja de indicadores ejecutivos colapsable */}
          {headerExpanded && (
            <dl className="mt-4 flex flex-wrap items-baseline gap-x-8 gap-y-2 border-t border-line/70 pt-3">
              <div>
                <dt className="text-[11px] font-medium text-ink-muted">
                  Total registrados
                </dt>
                <dd className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-ink">
                  {activeBusinesses.length}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-medium text-ink-muted">
                  Visitados / Verificados
                </dt>
                <dd className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-pine">
                  {visitedTotal}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-medium text-ink-muted">
                  Pendientes / Por verificar
                </dt>
                <dd className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-[#C86400]">
                  {pendingTotal}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-medium text-ink-muted">
                  Visitas acumuladas
                </dt>
                <dd className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-petrol">
                  {visits.length}
                </dd>
              </div>
            </dl>
          )}
        </div>

        {/* Botón centrado de colapso estilo Horizon */}
        <button
          type="button"
          onClick={() => setHeaderExpanded((prev) => !prev)}
          aria-label={
            headerExpanded
              ? 'Contraer resumen de indicadores'
              : 'Expandir resumen de indicadores'
          }
          title={headerExpanded ? 'Contraer cabecera' : 'Expandir cabecera'}
          className="absolute -bottom-3 left-1/2 z-10 flex h-6 w-8 -translate-x-1/2 items-center justify-center rounded-full border border-line bg-white text-ink-secondary shadow-xs transition hover:border-petrol hover:text-petrol"
        >
          {headerExpanded ? (
            <ChevronUpIcon className="h-3.5 w-3.5" />
          ) : (
            <ChevronDownIcon className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      {/* Barra de filtros técnica */}
      <div className="shrink-0 border-b border-line bg-white/80 px-4 pt-4 pb-3 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 w-full flex-1 flex-wrap items-center gap-2">
            <div className="relative w-full min-w-0 sm:w-auto sm:min-w-[220px] sm:flex-1 sm:max-w-xs">
              <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar por nombre, dirección o teléfono..."
                className="h-9 w-full rounded-lg border border-line bg-white pl-8 pr-3 text-xs text-ink placeholder:text-ink-muted outline-none transition focus:border-petrol"
              />
            </div>

            <select
              aria-label="Filtrar por categoría"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-9 w-full min-w-0 rounded-lg border border-line bg-white px-3 py-0 text-xs font-medium text-ink outline-none transition focus:border-petrol sm:w-auto"
            >
              <option value="all">Todas las categorías</option>
              {BUSINESS_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>

            <div
              className="no-scrollbar flex max-w-full items-center gap-1 overflow-x-auto rounded-lg border border-line bg-canvas p-0.5"
              role="toolbar"
              aria-label="Filtrar directorio por estado"
            >
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className={`shrink-0 rounded-md px-2.5 py-1 text-[11px] transition ${
                  statusFilter === 'all'
                    ? 'bg-petrol font-semibold text-white'
                    : 'font-medium text-ink-secondary hover:bg-white hover:text-ink'
                }`}
              >
                Todos
              </button>
              {BUSINESS_STATUS_ORDER.map((statusId) => {
                const meta = BUSINESS_STATUS_META[statusId];
                const isActive = statusFilter === statusId;
                return (
                  <button
                    key={statusId}
                    type="button"
                    onClick={() => setStatusFilter(statusId)}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] transition ${
                      isActive
                        ? `${meta.activeRingClass} font-semibold`
                        : 'border-transparent font-medium text-ink-secondary hover:bg-white hover:text-ink'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`}
                    />
                    <span>{meta.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <span className="font-mono text-[11px] tabular-nums text-ink-muted">
            {filteredBusinesses.length} de {activeBusinesses.length}
          </span>
        </div>
      </div>

      {/* Contenido tabular / lista */}
      <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6">
        <div className="mx-auto max-w-6xl">
          {filteredBusinesses.length === 0 ? (
            <div className="rounded-xl border border-line bg-white px-6 py-12 text-center shadow-[0_1px_3px_rgba(29,45,62,0.04)]">
              <StoreIcon className="mx-auto h-7 w-7 text-ink-muted" />
              <p className="mt-3 text-sm font-semibold text-ink">
                {activeBusinesses.length === 0
                  ? 'Aún no hay establecimientos registrados'
                  : 'Ningún establecimiento coincide con los filtros actuales'}
              </p>
              <p className="mx-auto mt-1 max-w-md text-xs text-ink-secondary">
                {activeBusinesses.length === 0
                  ? 'Registra el primer establecimiento de repuestos para motos desde el mapa o con el botón Nuevo negocio.'
                  : 'Ajusta la búsqueda, la categoría o el estado seleccionado.'}
              </p>
              {activeBusinesses.length === 0 && (
                <button
                  type="button"
                  onClick={onAddBusiness}
                  className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg bg-petrol px-4 text-xs font-semibold text-white hover:bg-petrol-hover"
                >
                  <PlusIcon className="h-4 w-4" />
                  <span>Registrar establecimiento</span>
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-line bg-white shadow-[0_1px_3px_rgba(29,45,62,0.04)]">
              {/* Vista de tabla en escritorio */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-line bg-canvas text-[11px] font-semibold text-ink-secondary">
                      <th className="px-4 py-2.5">Establecimiento</th>
                      <th className="px-4 py-2.5">Categoría</th>
                      <th className="px-4 py-2.5">Estado</th>
                      <th className="px-4 py-2.5">Teléfono</th>
                      <th className="px-4 py-2.5 text-right">Visitas</th>
                      <th className="px-4 py-2.5 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {filteredBusinesses.map((business) => {
                      const meta = BUSINESS_STATUS_META[business.status];
                      const visitCount =
                        visitCountByBusiness.get(business.id) ?? 0;

                      return (
                        <tr
                          key={business.id}
                          className="transition hover:bg-petrol-soft/35"
                        >
                          <td className="px-4 py-3">
                            <button
                              type="button"
                              onClick={() => handleOpenOnMap(business)}
                              className="text-left"
                            >
                              <div className="font-semibold text-ink hover:text-petrol">
                                {business.name}
                              </div>
                              <div className="mt-0.5 text-[11px] text-ink-muted">
                                {business.address || 'Sin dirección'}
                              </div>
                            </button>
                          </td>
                          <td className="px-4 py-3 text-ink-secondary">
                            {isRentalPropertyCategory(business.category) ? (
                              <span className="inline-flex items-center gap-1 rounded bg-[#E6F4F1] px-2 py-0.5 text-[11px] font-semibold text-[#0F766E]">
                                <BuildingForRentIcon className="h-3.5 w-3.5" />
                                <span>{business.category}</span>
                              </span>
                            ) : isWorkshopOnlyCategory(business.category) ? (
                              <span className="inline-flex items-center gap-1 rounded bg-[#EBF0F5] px-2 py-0.5 text-[11px] font-semibold text-[#2B3A4A]">
                                <WrenchIcon className="h-3.5 w-3.5" />
                                <span>{business.category}</span>
                              </span>
                            ) : (
                              business.category
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-[11px] font-semibold ${meta.badgeBgClass} ${meta.badgeTextClass}`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`}
                              />
                              {meta.label}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-mono text-[11px] text-ink-secondary">
                            {business.phone || '—'}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums text-ink-secondary">
                            {visitCount}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  openGoogleMapsRoute(
                                    business.latitude,
                                    business.longitude,
                                  )
                                }
                                title="Cómo llegar en Google Maps"
                                className="inline-flex h-7 items-center gap-1 rounded-md border border-line bg-white px-2 text-[11px] font-medium text-petrol transition hover:border-petrol hover:bg-petrol-soft"
                              >
                                <NavigationIcon className="h-3.5 w-3.5" />
                                <span>Ir</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenOnMap(business)}
                                title="Ver en mapa"
                                className="inline-flex h-7 items-center gap-1 rounded-md border border-line bg-white px-2.5 text-[11px] font-medium text-ink-secondary transition hover:border-petrol hover:text-petrol"
                              >
                                <MapIcon className="h-3.5 w-3.5" />
                                <span>Mapa</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => openVisitForm(business.id)}
                                title="Registrar visita"
                                className="inline-flex h-7 items-center gap-1 rounded-md border border-line bg-white px-2 text-[11px] font-medium text-pine transition hover:border-pine hover:bg-pine-soft"
                              >
                                <ClipboardCheckIcon className="h-3.5 w-3.5" />
                                <span>Visita</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditForm(business.id)}
                                title="Editar establecimiento"
                                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-line bg-white text-ink-secondary transition hover:bg-canvas hover:text-ink"
                              >
                                <EditIcon className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Vista de lista compacta en móvil (botones cómodos en campo) */}
              <ul className="divide-y divide-line md:hidden">
                {filteredBusinesses.map((business) => {
                  const meta = BUSINESS_STATUS_META[business.status];
                  const visitCount = visitCountByBusiness.get(business.id) ?? 0;

                  return (
                    <li key={business.id} className="px-4 py-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold text-ink">
                            {business.name}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-ink-secondary">
                            {isRentalPropertyCategory(business.category) ? (
                              <span className="inline-flex items-center gap-1 rounded bg-[#E6F4F1] px-1.5 py-0.5 text-[10px] font-semibold text-[#0F766E]">
                                <BuildingForRentIcon className="h-3 w-3" />
                                {business.category}
                              </span>
                            ) : isWorkshopOnlyCategory(business.category) ? (
                              <span className="inline-flex items-center gap-1 rounded bg-[#EBF0F5] px-1.5 py-0.5 text-[10px] font-semibold text-[#2B3A4A]">
                                <WrenchIcon className="h-3 w-3" />
                                {business.category}
                              </span>
                            ) : (
                              <span>{business.category}</span>
                            )}
                            {visitCount > 0 ? (
                              <span>· {visitCount} visita(s)</span>
                            ) : null}
                          </div>
                          {business.address && (
                            <div className="mt-0.5 truncate text-[11px] text-ink-muted">
                              {business.address}
                            </div>
                          )}
                        </div>
                        <span
                          className={`inline-flex shrink-0 items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold ${meta.badgeBgClass} ${meta.badgeTextClass}`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`}
                          />
                          {meta.label}
                        </span>
                      </div>

                      <div className="mt-3 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            openGoogleMapsRoute(
                              business.latitude,
                              business.longitude,
                            )
                          }
                          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-petrol px-3 text-xs font-semibold text-white"
                        >
                          <NavigationIcon className="h-3.5 w-3.5" />
                          <span>Ir</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenOnMap(business)}
                          className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-line bg-canvas text-xs font-semibold text-petrol"
                        >
                          <MapIcon className="h-3.5 w-3.5" />
                          <span>Mapa</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openVisitForm(business.id)}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-xs font-semibold text-pine"
                        >
                          <ClipboardCheckIcon className="h-3.5 w-3.5" />
                          <span>Visita</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditForm(business.id)}
                          aria-label={`Editar ${business.name}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-white text-ink-secondary"
                        >
                          <EditIcon className="h-4 w-4" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
