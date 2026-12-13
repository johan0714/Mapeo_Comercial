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
      className="pointer-events-auto absolute inset-x-2 bottom-2 z-20 flex max-h-[68dvh] flex-col overflow-hidden rounded-xl border border-line bg-white shadow-[0_8px_28px_rgba(28,31,34,0.12)] sm:inset-x-auto sm:bottom-9 sm:left-3 sm:top-16 sm:max-h-none sm:w-[364px]"
      aria-label={`Detalles de ${business.name}`}
    >
      {/* Cabecera del inspector */}
      <div className="flex items-start justify-between gap-3 border-b border-line bg-canvas px-4 py-3.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-semibold ${statusMeta.badgeBgClass} ${statusMeta.badgeTextClass}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`} />
              {statusMeta.label}
            </span>
            <span className="text-[11px] font-medium text-ink-muted">
              {business.syncStatus === 'synced' ? 'Sincronizado' : 'Pendiente de sync'}
            </span>
          </div>
          <h2 className="mt-1.5 truncate text-[15px] font-semibold tracking-tight text-ink">
            {business.name}
          </h2>
          <p className="text-xs text-ink-secondary">{business.category}</p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar detalle del establecimiento"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-ink-muted transition hover:bg-surface hover:text-ink"
        >
          <CloseIcon />
        </button>
      </div>

      {/* Contenido estructurado desplazable */}
      <div className="flex-1 divide-y divide-line overflow-y-auto px-4">
        {/* Datos principales */}
        <dl className="space-y-2.5 py-3.5 text-xs">
          <div className="flex items-start gap-2.5">
            <dt className="sr-only">Dirección</dt>
            <MapPinIcon className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" />
            <dd className="text-ink">
              {business.address || (
                <span className="text-ink-muted">Sin dirección registrada</span>
              )}
            </dd>
          </div>

          {business.phone && (
            <div className="flex items-center gap-2.5">
              <dt className="sr-only">Teléfono</dt>
              <PhoneIcon className="h-4 w-4 shrink-0 text-ink-muted" />
              <dd>
                <a
                  href={`tel:${business.phone}`}
                  className="font-medium text-petrol hover:underline"
                >
                  {business.phone}
                </a>
              </dd>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 rounded-lg bg-canvas px-3 py-2">
            <div>
              <dt className="text-[10px] font-medium uppercase tracking-wider text-ink-muted">
                Coordenadas
              </dt>
              <dd className="mt-0.5 font-mono text-[11px] tabular-nums text-ink">
                {business.latitude.toFixed(5)}, {business.longitude.toFixed(5)}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] font-medium uppercase tracking-wider text-ink-muted">
                Fuente
              </dt>
              <dd className="mt-0.5 text-[11px] font-medium text-ink-secondary">
                {LOCATION_SOURCE_LABELS[business.locationSource]}
              </dd>
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] text-ink-muted">
            <span>Registro: {formatDateTime(business.createdAt)}</span>
          </div>
        </dl>

        {/* Descripción */}
        {business.description && (
          <div className="py-3.5">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              Descripción
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">
              {business.description}
            </p>
          </div>
        )}

        {/* Fotografías */}
        {business.photos.length > 0 && (
          <div className="py-3.5">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              Fotografías ({business.photos.length})
            </h3>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {business.photos.map((photo) => (
                <img
                  key={photo.id}
                  src={photo.previewUrl}
                  alt={photo.fileName}
                  className="h-18 w-full rounded-lg border border-line object-cover"
                />
              ))}
            </div>
          </div>
        )}

        {/* Historial de visitas */}
        <div className="py-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              Visitas registradas ({visits.length})
            </h3>
            <button
              type="button"
              onClick={() => onRegisterVisit(business.id)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-pine transition hover:text-pine-hover"
            >
              <ClipboardCheckIcon className="h-3.5 w-3.5" />
              <span>Registrar visita</span>
            </button>
          </div>

          {visits.length === 0 ? (
            <p className="mt-2 text-xs text-ink-muted">
              Sin visitas registradas todavía.
            </p>
          ) : (
            <ul className="mt-2.5 divide-y divide-line">
              {visits.map((visit) => (
                <li key={visit.id} className="py-2 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-medium text-ink">
                      {formatDateTime(visit.visitedAt)}
                    </span>
                    <span className="text-[10px] text-ink-muted">
                      {visit.syncStatus === 'synced' ? 'Sync' : 'Local'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                    {visit.notes}
                  </p>
                  {visit.latitude !== null && visit.longitude !== null && (
                    <p className="mt-0.5 font-mono text-[10px] text-ink-muted">
                      {visit.latitude.toFixed(5)}, {visit.longitude.toFixed(5)}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Pie de acciones */}
      <div className="border-t border-line bg-canvas px-4 py-3">
        {!confirmingDelete ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onEdit(business.id)}
              className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg bg-petrol px-3 text-xs font-semibold text-white transition hover:bg-petrol-hover"
            >
              <EditIcon className="h-3.5 w-3.5" />
              <span>Editar</span>
            </button>

            <button
              type="button"
              onClick={() => onFocusOnMap(business)}
              title="Centrar en mapa"
              className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-line bg-white px-3 text-xs font-medium text-ink-secondary transition hover:bg-surface hover:text-ink"
            >
              <CrosshairIcon className="h-3.5 w-3.5" />
              <span>Ubicar</span>
            </button>

            <button
              type="button"
              onClick={() => setConfirmingDelete(true)}
              aria-label="Eliminar establecimiento"
              title="Eliminar establecimiento"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-white text-ink-secondary transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
            >
              <TrashIcon className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            <p className="text-xs font-medium text-ink">
              ¿Confirmar eliminación lógica de este registro?
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmingDelete(false)}
                className="rounded-md border border-line bg-white px-2.5 py-1 text-xs font-medium text-ink-secondary hover:bg-surface"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => onSoftDelete(business.id)}
                className="rounded-md bg-rose-700 px-3 py-1 text-xs font-semibold text-white hover:bg-rose-800"
              >
                Confirmar eliminación
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
