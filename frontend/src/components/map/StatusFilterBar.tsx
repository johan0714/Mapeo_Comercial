import { useMapUiStore } from '@/stores/useMapUiStore';
import {
  BUSINESS_STATUS_META,
  BUSINESS_STATUS_ORDER,
  type BusinessStatusCounts,
} from '@/types/business';

interface StatusFilterBarProps {
  counts: BusinessStatusCounts;
}

export function StatusFilterBar({ counts }: StatusFilterBarProps) {
  const selectedStatus = useMapUiStore((state) => state.selectedStatus);
  const setSelectedStatus = useMapUiStore((state) => state.setSelectedStatus);

  const totalCount = BUSINESS_STATUS_ORDER.reduce(
    (sum, status) => sum + counts[status],
    0,
  );

  return (
    <div className="pointer-events-none absolute inset-x-0 top-3 z-10 flex justify-center px-3">
      <div
        className="no-scrollbar pointer-events-auto flex max-w-full items-center gap-1.5 overflow-x-auto rounded-2xl border border-slate-200/90 bg-white/92 p-1.5 shadow-md backdrop-blur-md"
        role="toolbar"
        aria-label="Filtrar establecimientos por estado"
      >
        <button
          type="button"
          onClick={() => setSelectedStatus('all')}
          className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
            selectedStatus === 'all'
              ? 'border-slate-900 bg-slate-900 text-white shadow-xs'
              : 'border-transparent bg-transparent text-slate-700 hover:bg-slate-100'
          }`}
        >
          <span>Todos</span>
          <span
            className={`rounded-full px-1.5 py-0.5 text-[11px] ${
              selectedStatus === 'all'
                ? 'bg-white/20 text-white'
                : 'bg-slate-100 text-slate-600'
            }`}
          >
            {totalCount}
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
              className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                isActive
                  ? `${meta.activeRingClass} ring-1 shadow-xs`
                  : 'border-transparent bg-transparent text-slate-700 hover:bg-slate-100'
              }`}
            >
              <span className={`h-2.5 w-2.5 rounded-full ${meta.dotClass}`} />
              <span>{meta.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[11px] ${
                  isActive
                    ? 'bg-white/80 text-slate-800'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {counts[statusId]}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
