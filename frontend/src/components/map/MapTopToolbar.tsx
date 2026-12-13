import { useMemo, useState } from 'react';
import { CloseIcon, SearchIcon } from '@/components/common/Icons';
import { useMapUiStore } from '@/stores/useMapUiStore';
import {
  BUSINESS_STATUS_META,
  BUSINESS_STATUS_ORDER,
  type Business,
  type BusinessStatusCounts,
} from '@/types/business';
import { formatDistance } from '@/utils/geo';

interface MapTopToolbarProps {
  counts: BusinessStatusCounts;
  businesses: Business[];
  totalTracks: number;
  totalDistanceMeters: number;
  showBottomSummary: boolean;
  onSelectSearchResult: (business: Business) => void;
}

export function MapTopToolbar({
  counts,
  businesses,
  totalTracks,
  totalDistanceMeters,
  showBottomSummary,
  onSelectSearchResult,
}: MapTopToolbarProps) {
  const selectedStatus = useMapUiStore((state) => state.selectedStatus);
  const setSelectedStatus = useMapUiStore((state) => state.setSelectedStatus);

  const [query, setQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  const totalBusinesses = BUSINESS_STATUS_ORDER.reduce(
    (sum, status) => sum + counts[status],
    0,
  );
  const visitedTotal = counts.visited + counts.verified;
  const pendingTotal = counts.pending + counts.to_verify;

  const searchMatches = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) {
      return [];
    }
    return businesses
      .filter(
        (b) =>
          b.name.toLowerCase().includes(normalized) ||
          b.address.toLowerCase().includes(normalized) ||
          b.category.toLowerCase().includes(normalized),
      )
      .slice(0, 6);
  }, [businesses, query]);

  const handlePickResult = (business: Business) => {
    setQuery('');
    setSearchFocused(false);
    onSelectSearchResult(business);
  };

  return (
    <>
      <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex items-start justify-start">
        {/* Barra superior: búsqueda discreta + filtros compactos por estado */}
        <div className="pointer-events-auto relative flex max-w-full flex-col gap-1.5 sm:flex-row sm:items-center">
        <div className="relative flex items-center rounded-lg border border-line bg-white/96 px-2.5 shadow-[0_2px_10px_rgba(28,31,34,0.06)] backdrop-blur-sm">
          <SearchIcon className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
          <input
            type="search"
            value={query}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => window.setTimeout(() => setSearchFocused(false), 160)}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar negocio o dirección..."
            aria-label="Buscar establecimiento en el mapa"
            className="h-9 w-48 bg-transparent pl-2 pr-1 text-xs text-ink placeholder:text-ink-muted outline-none sm:w-52"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Limpiar búsqueda"
              className="rounded p-0.5 text-ink-muted hover:text-ink"
            >
              <CloseIcon className="h-3.5 w-3.5" />
            </button>
          )}

          {/* Resultados instantáneos de búsqueda en mapa */}
          {searchFocused && query.trim().length > 0 && (
            <div className="absolute left-0 top-10 z-30 w-full min-w-[260px] overflow-hidden rounded-lg border border-line bg-white shadow-[0_8px_24px_rgba(28,31,34,0.1)]">
              {searchMatches.length === 0 ? (
                <div className="px-3 py-2.5 text-xs text-ink-muted">
                  Sin coincidencias en Barrancabermeja.
                </div>
              ) : (
                <ul className="divide-y divide-line">
                  {searchMatches.map((item) => {
                    const meta = BUSINESS_STATUS_META[item.status];
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onMouseDown={() => handlePickResult(item)}
                          className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition hover:bg-canvas"
                        >
                          <div className="min-w-0">
                            <div className="truncate font-medium text-ink">
                              {item.name}
                            </div>
                            <div className="truncate text-[11px] text-ink-muted">
                              {item.address || item.category}
                            </div>
                          </div>
                          <span
                            className={`h-2 w-2 shrink-0 rounded-full ${meta.dotClass}`}
                            title={meta.label}
                          />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Filtros compactos por estado */}
        <div
          className="no-scrollbar flex max-w-full items-center gap-0.5 overflow-x-auto rounded-lg border border-line bg-white/96 p-1 shadow-[0_2px_10px_rgba(28,31,34,0.06)] backdrop-blur-sm"
          role="toolbar"
          aria-label="Filtrar establecimientos por estado"
        >
          <button
            type="button"
            onClick={() => setSelectedStatus('all')}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] transition ${
              selectedStatus === 'all'
                ? 'bg-petrol font-semibold text-white'
                : 'font-medium text-ink-secondary hover:bg-surface hover:text-ink'
            }`}
          >
            <span>Todos</span>
            <span
              className={`font-mono text-[10px] tabular-nums ${
                selectedStatus === 'all' ? 'text-white/80' : 'text-ink-muted'
              }`}
            >
              {totalBusinesses}
            </span>
          </button>

          {BUSINESS_STATUS_ORDER.map((statusId) => {
            const meta = BUSINESS_STATUS_META[statusId];
            const isActive = selectedStatus === statusId;

            return (
              <button
                key={statusId}
                type="button"
                onClick={() => setSelectedStatus(statusId)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] transition ${
                  isActive
                    ? `${meta.activeRingClass} font-semibold`
                    : 'border-transparent font-medium text-ink-secondary hover:bg-surface hover:text-ink'
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${meta.dotClass}`} />
                <span>{meta.label}</span>
                <span className="font-mono text-[10px] tabular-nums opacity-75">
                  {counts[statusId]}
                </span>
              </button>
            );
          })}
        </div>
        </div>
      </div>

      {/* Franja inferior izquierda: resumen sobrio y compacto de actividad (sin tarjetas grandes) */}
      {showBottomSummary && (
        <div
          aria-label="Resumen de actividad territorial"
          className="pointer-events-auto absolute bottom-9 left-3 z-10 hidden items-center divide-x divide-line rounded-lg border border-line bg-white/95 py-1.5 text-[11px] shadow-[0_2px_10px_rgba(28,31,34,0.06)] backdrop-blur-sm lg:flex"
        >
          <div className="flex items-baseline gap-1.5 px-3">
            <span className="text-ink-muted">Negocios</span>
            <span className="font-mono font-semibold tabular-nums text-ink">
              {totalBusinesses}
            </span>
          </div>
          <div className="flex items-baseline gap-1.5 px-3">
            <span className="text-ink-muted">Visitados</span>
            <span className="font-mono font-semibold tabular-nums text-pine">
              {visitedTotal}
            </span>
          </div>
          <div className="flex items-baseline gap-1.5 px-3">
            <span className="text-ink-muted">Pendientes</span>
            <span className="font-mono font-semibold tabular-nums text-[#92400E]">
              {pendingTotal}
            </span>
          </div>
          <div className="flex items-baseline gap-1.5 px-3">
            <span className="text-ink-muted">Recorridos</span>
            <span className="font-mono font-semibold tabular-nums text-ink">
              {totalTracks}
            </span>
          </div>
          {totalDistanceMeters > 0 && (
            <div className="flex items-baseline gap-1.5 px-3">
              <span className="text-ink-muted">Distancia</span>
              <span className="font-mono font-semibold tabular-nums text-petrol">
                {formatDistance(totalDistanceMeters)}
              </span>
            </div>
          )}
        </div>
      )}
    </>
  );
}
