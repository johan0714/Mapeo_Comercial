import { useEffect, useState } from 'react';
import {
  BuildingForRentIcon,
  CameraIcon,
  ClipboardCheckIcon,
  CloseIcon,
  CrosshairIcon,
  EditIcon,
  MapPinIcon,
  NavigationIcon,
  PhoneIcon,
  StoreIcon,
  TrashIcon,
  WrenchIcon,
} from '@/components/common/Icons';
import {
  BUSINESS_STATUS_META,
  LOCATION_SOURCE_LABELS,
  isRentalPropertyCategory,
  isWorkshopOnlyCategory,
  type Business,
} from '@/types/business';
import type { Visit } from '@/types/visit';
import { openGoogleMapsRoute } from '@/utils/navigation';

interface BusinessDetailSheetProps {
  business: Business;
  visits: Visit[];
  onClose: () => void;
  onEdit: (id: string) => void;
  onSoftDelete: (id: string) => void;
  onFocusOnMap: (business: Business) => void;
  onRegisterVisit: (businessId: string) => void;
}

type DetailTab = 'info' | 'visits' | 'photos';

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
  const [activeTab, setActiveTab] = useState<DetailTab>('info');
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const statusMeta = BUSINESS_STATUS_META[business.status];

  // Restablecer estado al cambiar de establecimiento seleccionado
  useEffect(() => {
    setActiveTab('info');
    setConfirmingDelete(false);
  }, [business.id]);

  const shortId = business.id.slice(0, 8).toUpperCase();
  const isRental = isRentalPropertyCategory(business.category);
  const isWorkshopOnly = isWorkshopOnlyCategory(business.category);

  return (
    <aside
      className="pointer-events-auto absolute inset-x-2 bottom-2 z-20 flex max-h-[72dvh] flex-col overflow-hidden rounded-xl border border-line bg-white shadow-[0_10px_30px_rgba(29,45,62,0.14)] sm:inset-x-auto sm:bottom-9 sm:left-3 sm:top-16 sm:max-h-none sm:w-[392px]"
      aria-label={`Detalles de ${business.name}`}
    >
      {/* Cabecera tipo Object Header (SAP Fiori Horizon) */}
      <div className="shrink-0 bg-white px-4 pt-3.5">
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex min-w-0 items-start gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border ${
                isRental
                  ? 'border-[#0F766E]/30 bg-[#E6F4F1] text-[#0F766E]'
                  : isWorkshopOnly
                    ? 'border-[#2B3A4A]/30 bg-[#EBF0F5] text-[#2B3A4A]'
                    : 'border-line bg-canvas text-petrol'
              }`}
            >
              {isRental ? (
                <BuildingForRentIcon className="h-5 w-5" />
              ) : isWorkshopOnly ? (
                <WrenchIcon className="h-5 w-5" />
              ) : (
                <StoreIcon className="h-5 w-5" />
              )}
            </div>

            <div className="min-w-0">
              <h2 className="truncate text-[15px] font-bold tracking-tight text-ink">
                {business.name}
              </h2>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-ink-secondary">
                <span className="truncate">{business.category}</span>
                <span className="text-line-strong">·</span>
                <span className="font-mono text-[10px] text-ink-muted">
                  #{shortId}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar detalle del establecimiento"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-ink-muted transition hover:bg-canvas hover:text-ink"
          >
            <CloseIcon />
          </button>
        </div>

        {/* Franja de atributos ejecutivos (sin tarjetas pesadas) */}
        <dl className="mt-3 grid grid-cols-3 gap-3 border-t border-line/80 py-2.5">
          <div>
            <dt className="text-[10px] font-medium text-ink-muted">Estado</dt>
            <dd className="mt-1">
              <span
                className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-semibold ${statusMeta.badgeBgClass} ${statusMeta.badgeTextClass}`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`}
                />
                {statusMeta.label}
              </span>
            </dd>
          </div>

          <div>
            <dt className="text-[10px] font-medium text-ink-muted">Visitas</dt>
            <dd className="mt-1 font-mono text-sm font-semibold tabular-nums text-ink">
              {visits.length}
            </dd>
          </div>

          <div>
            <dt className="text-[10px] font-medium text-ink-muted">
              Sincronización
            </dt>
            <dd
              className={`mt-1 text-xs font-semibold ${
                business.syncStatus === 'synced'
                  ? 'text-pine'
                  : 'text-[#A04F00]'
              }`}
            >
              {business.syncStatus === 'synced' ? 'Al día' : 'Pendiente'}
            </dd>
          </div>
        </dl>

        {/* Barra de pestañas Horizon con línea inferior activa */}
        <div
          role="tablist"
          aria-label="Secciones del establecimiento"
          className="-mx-4 flex border-y border-line bg-white px-4"
        >
          {(
            [
              { id: 'info', label: 'Información' },
              { id: 'visits', label: `Visitas (${visits.length})` },
              { id: 'photos', label: `Fotos (${business.photos.length})` },
            ] as const
          ).map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id)}
                className={`relative mr-5 py-2.5 text-xs transition ${
                  isActive
                    ? 'font-semibold text-petrol'
                    : 'font-medium text-ink-secondary hover:text-ink'
                }`}
              >
                {tab.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[2.5px] rounded-t-full bg-petrol"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Cuerpo por pestaña sobre fondo gris técnico suave */}
      <div className="flex-1 overflow-y-auto bg-canvas/70 p-4">
        {activeTab === 'info' && (
          <div className="space-y-3">
            <dl className="divide-y divide-line rounded-lg border border-line bg-white text-xs">
              <div className="flex items-start gap-2.5 px-3.5 py-2.5">
                <dt className="sr-only">Dirección</dt>
                <MapPinIcon className="mt-0.5 h-4 w-4 shrink-0 text-petrol" />
                <dd className="text-ink">
                  <div className="text-[10px] font-medium text-ink-muted">
                    Dirección
                  </div>
                  <div className="mt-0.5">
                    {business.address || (
                      <span className="text-ink-muted">
                        Sin dirección registrada
                      </span>
                    )}
                  </div>
                </dd>
              </div>

              <div className="flex items-start gap-2.5 px-3.5 py-2.5">
                <dt className="sr-only">Teléfono</dt>
                <PhoneIcon className="mt-0.5 h-4 w-4 shrink-0 text-petrol" />
                <dd className="min-w-0">
                  <div className="text-[10px] font-medium text-ink-muted">
                    Teléfono
                  </div>
                  <div className="mt-0.5">
                    {business.phone ? (
                      <a
                        href={`tel:${business.phone}`}
                        className="font-mono font-medium text-petrol hover:underline"
                      >
                        {business.phone}
                      </a>
                    ) : (
                      <span className="text-ink-muted">No registrado</span>
                    )}
                  </div>
                </dd>
              </div>

              <div className="grid grid-cols-2 gap-3 px-3.5 py-2.5">
                <div>
                  <dt className="text-[10px] font-medium text-ink-muted">
                    Coordenadas GPS
                  </dt>
                  <dd className="mt-0.5 font-mono text-[11px] tabular-nums text-ink">
                    {business.latitude.toFixed(5)},{' '}
                    {business.longitude.toFixed(5)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] font-medium text-ink-muted">
                    Fuente
                  </dt>
                  <dd className="mt-0.5 text-[11px] font-medium text-ink-secondary">
                    {LOCATION_SOURCE_LABELS[business.locationSource]}
                  </dd>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 px-3.5 py-2.5 text-[11px]">
                <div>
                  <dt className="text-[10px] font-medium text-ink-muted">
                    Registrado
                  </dt>
                  <dd className="mt-0.5 text-ink-secondary">
                    {formatDateTime(business.createdAt)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] font-medium text-ink-muted">
                    Actualizado
                  </dt>
                  <dd className="mt-0.5 text-ink-secondary">
                    {formatDateTime(business.updatedAt)}
                  </dd>
                </div>
              </div>
            </dl>

            {business.description && (
              <div className="rounded-lg border border-line bg-white px-3.5 py-3">
                <h3 className="text-[11px] font-semibold text-ink">
                  Observaciones comerciales
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                  {business.description}
                </p>
              </div>
            )}
          </div>
        )}

        {activeTab === 'visits' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-ink-secondary">
                Historial de campo ({visits.length})
              </span>
              <button
                type="button"
                onClick={() => onRegisterVisit(business.id)}
                className="inline-flex h-8 items-center gap-1.5 rounded-md bg-pine px-2.5 text-xs font-semibold text-white transition hover:bg-pine-hover"
              >
                <ClipboardCheckIcon className="h-3.5 w-3.5" />
                <span>Nueva visita</span>
              </button>
            </div>

            {visits.length === 0 ? (
              <div className="rounded-lg border border-dashed border-line-strong bg-white px-4 py-6 text-center">
                <ClipboardCheckIcon className="mx-auto h-5 w-5 text-ink-muted" />
                <p className="mt-2 text-xs font-semibold text-ink">
                  Sin visitas registradas
                </p>
                <p className="mt-0.5 text-[11px] text-ink-secondary">
                  Registra la primera visita comercial con observaciones y punto
                  GPS.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-white">
                {visits.map((visit) => (
                  <li key={visit.id} className="px-3.5 py-2.5">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-ink">
                        {formatDateTime(visit.visitedAt)}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                          visit.syncStatus === 'synced'
                            ? 'bg-pine-soft text-pine'
                            : 'bg-surface text-ink-secondary'
                        }`}
                      >
                        {visit.syncStatus === 'synced' ? 'Sincronizada' : 'Local'}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                      {visit.notes}
                    </p>
                    {visit.latitude !== null && visit.longitude !== null && (
                      <p className="mt-1 font-mono text-[10px] text-ink-muted">
                        GPS: {visit.latitude.toFixed(5)},{' '}
                        {visit.longitude.toFixed(5)}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {activeTab === 'photos' && (
          <div>
            {business.photos.length === 0 ? (
              <div className="rounded-lg border border-dashed border-line-strong bg-white px-4 py-6 text-center">
                <CameraIcon className="mx-auto h-5 w-5 text-ink-muted" />
                <p className="mt-2 text-xs font-semibold text-ink">
                  Sin fotografías cargadas
                </p>
                <p className="mt-0.5 text-[11px] text-ink-secondary">
                  Pulsa Editar para adjuntar fotografías de la fachada o
                  vitrina.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                {business.photos.map((photo) => (
                  <figure
                    key={photo.id}
                    className="overflow-hidden rounded-lg border border-line bg-white"
                  >
                    <img
                      src={photo.previewUrl}
                      alt={photo.fileName}
                      className="h-28 w-full object-cover"
                    />
                    <figcaption className="truncate px-2 py-1 text-[10px] text-ink-muted">
                      {photo.fileName}
                    </figcaption>
                  </figure>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Pie de acciones operativas (área táctil cómoda en campo) */}
      <div className="shrink-0 border-t border-line bg-white px-4 py-3">
        {!confirmingDelete ? (
          <div className="space-y-2">
            <button
              type="button"
              onClick={() =>
                openGoogleMapsRoute(business.latitude, business.longitude)
              }
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-petrol/30 bg-petrol-soft px-3 text-xs font-semibold text-petrol transition hover:bg-petrol hover:text-white"
            >
              <NavigationIcon className="h-3.5 w-3.5" />
              <span>Cómo llegar (Google Maps)</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onRegisterVisit(business.id)}
                className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-pine px-3 text-xs font-semibold text-white transition hover:bg-pine-hover"
              >
                <ClipboardCheckIcon className="h-3.5 w-3.5" />
                <span>Visita</span>
              </button>

              <button
                type="button"
                onClick={() => onEdit(business.id)}
                className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-petrol px-3 text-xs font-semibold text-white transition hover:bg-petrol-hover"
              >
                <EditIcon className="h-3.5 w-3.5" />
                <span>Editar</span>
              </button>

              <button
                type="button"
                onClick={() => onFocusOnMap(business)}
                title="Centrar en mapa"
                aria-label="Centrar establecimiento en el mapa"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-white text-ink-secondary transition hover:bg-canvas hover:text-ink"
              >
                <CrosshairIcon className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => setConfirmingDelete(true)}
                aria-label="Eliminar establecimiento"
                title="Eliminar establecimiento"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-white text-ink-secondary transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
              >
                <TrashIcon className="h-4 w-4" />
              </button>
            </div>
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
                className="h-8 rounded-md border border-line bg-white px-3 text-xs font-medium text-ink-secondary hover:bg-canvas"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => onSoftDelete(business.id)}
                className="h-8 rounded-md bg-rose-700 px-3 text-xs font-semibold text-white hover:bg-rose-800"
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
