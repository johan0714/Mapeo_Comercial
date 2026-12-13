import { useState } from 'react';
import {
  ClipboardCheckIcon,
  CloseIcon,
  CrosshairIcon,
  EditIcon,
  MapPinIcon,
  PhoneIcon,
  TrashIcon,
} from '@/components/common/Icons';
import {
  BUSINESS_STATUS_META,
  LOCATION_SOURCE_LABELS,
  type Business,
} from '@/types/business';
import type { Visit } from '@/types/visit';

interface BusinessDetailSheetProps {
  business: Business;
  visits: Visit[];
  onClose: () => void;
  onEdit: (id: string) => void;
  onSoftDelete: (id: string) => void;
  onFocusOnMap: (business: Business) => void;
  onRegisterVisit: (businessId: string) => void;
}

function formatDateTime(isoDate: string): string {
  try {
    return new Intl.DateTimeFormat('es-CO', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(isoDate));
  } catch {
    return isoDate;
  }
}

export function BusinessDetailSheet({
  business,
  visits,
  onClose,
  onEdit,
  onSoftDelete,
  onFocusOnMap,
  onRegisterVisit,
}: BusinessDetailSheetProps) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const statusMeta = BUSINESS_STATUS_META[business.status];

  return (
    <aside
      className="pointer-events-auto absolute inset-x-3 bottom-24 z-20 max-h-[60dvh] overflow-y-auto rounded-3xl border border-slate-200 bg-white/97 p-4 shadow-2xl backdrop-blur-md sm:inset-x-auto sm:bottom-6 sm:left-3 sm:w-96"
      aria-label={`Detalles de ${business.name}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusMeta.badgeBgClass} ${statusMeta.badgeTextClass}`}
            >
              <span className={`h-2 w-2 rounded-full ${statusMeta.dotClass}`} />
              {statusMeta.label}
            </span>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
              {business.category}
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                business.syncStatus === 'synced'
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-amber-50 text-amber-800'
              }`}
            >
              {business.syncStatus === 'synced' ? 'Sincronizado' : 'Pendiente de sync'}
            </span>
          </div>
          <h2 className="truncate text-base font-bold text-slate-900">
            {business.name}
          </h2>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar detalle del establecimiento"
          className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
        >
          <CloseIcon />
        </button>
      </div>

      <div className="mt-3 space-y-2 text-xs text-slate-700">
        {business.address && (
          <div className="flex items-start gap-2">
            <MapPinIcon className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <span>{business.address}</span>
          </div>
        )}

        {business.phone && (
          <div className="flex items-center gap-2">
            <PhoneIcon className="h-4 w-4 shrink-0 text-slate-400" />
            <a
              href={`tel:${business.phone}`}
              className="font-semibold text-blue-700 hover:underline"
            >
              {business.phone}
            </a>
          </div>
        )}

        <div className="rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
          <div className="font-mono">
            {business.latitude.toFixed(6)}, {business.longitude.toFixed(6)}
          </div>
          <div className="mt-0.5">
            Fuente: <strong>{LOCATION_SOURCE_LABELS[business.locationSource]}</strong>
          </div>
        </div>

        {business.description && (
          <p className="rounded-xl border border-slate-100 bg-white p-2.5 leading-relaxed text-slate-700">
            {business.description}
          </p>
        )}

        {business.photos.length > 0 && (
          <div className="grid grid-cols-3 gap-2 pt-1">
            {business.photos.map((photo) => (
              <img
                key={photo.id}
                src={photo.previewUrl}
                alt={photo.fileName}
                className="h-18 w-full rounded-xl border border-slate-200 object-cover"
              />
            ))}
          </div>
        )}

        <div className="flex flex-wrap justify-between gap-2 pt-1 text-[11px] text-slate-400">
          <span>Creado: {formatDateTime(business.createdAt)}</span>
          <span>Act.: {formatDateTime(business.updatedAt)}</span>
        </div>
      </div>

      {/* Historial de visitas comerciales */}
      <div className="mt-3 border-t border-slate-100 pt-3">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-xs font-bold text-slate-800">
            Visitas registradas ({visits.length})
          </h3>
          <button
            type="button"
            onClick={() => onRegisterVisit(business.id)}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-emerald-700"
          >
            <ClipboardCheckIcon className="h-3.5 w-3.5" />
            <span>Registrar visita</span>
          </button>
        </div>

        {visits.length === 0 ? (
          <p className="rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-500">
            Sin visitas registradas aún. Usa &quot;Registrar visita&quot; durante tu
            recorrido.
          </p>
        ) : (
          <ul className="max-h-36 space-y-1.5 overflow-y-auto pr-0.5">
            {visits.map((visit) => (
              <li
                key={visit.id}
                className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-[11px]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-800">
                    {formatDateTime(visit.visitedAt)}
                  </span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                      visit.syncStatus === 'synced'
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {visit.syncStatus === 'synced' ? 'Sync' : 'Local'}
                  </span>
                </div>
                <p className="mt-1 leading-relaxed text-slate-700">{visit.notes}</p>
                {visit.latitude !== null && visit.longitude !== null && (
                  <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                    GPS: {visit.latitude.toFixed(5)}, {visit.longitude.toFixed(5)}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Acciones del establecimiento */}
      {!confirmingDelete ? (
        <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={() => onEdit(business.id)}
            className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
          >
            <EditIcon className="h-4 w-4" />
            <span>Editar</span>
          </button>

          <button
            type="button"
            onClick={() => onFocusOnMap(business)}
            title="Centrar en mapa"
            className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            <CrosshairIcon className="h-4 w-4" />
            <span>Ubicar</span>
          </button>

          <button
            type="button"
            onClick={() => setConfirmingDelete(true)}
            aria-label="Eliminar establecimiento"
            title="Eliminar establecimiento"
            className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
          >
            <TrashIcon className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 p-3">
          <p className="text-xs font-semibold text-rose-900">
            ¿Eliminar este establecimiento?
          </p>
          <p className="mt-0.5 text-[11px] text-rose-700">
            Se aplicará borrado lógico y dejará de mostrarse en el mapa activo.
          </p>
          <div className="mt-2.5 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfirmingDelete(false)}
              className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => onSoftDelete(business.id)}
              className="cursor-pointer rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
            >
              Confirmar eliminación
            </button>
          </div>
        </div>
      )}
    </aside>
  );
}
