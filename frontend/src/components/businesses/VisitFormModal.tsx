import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import {
  ClipboardCheckIcon,
  CloseIcon,
  CrosshairIcon,
  MapPinIcon,
} from '@/components/common/Icons';
import { useBusinessStore } from '@/stores/useBusinessStore';
import { useMapUiStore } from '@/stores/useMapUiStore';
import { useVisitStore } from '@/stores/useVisitStore';
import type { Business } from '@/types/business';
import { visitFormSchema, type VisitFormValues } from '@/utils/visitSchema';

function toLocalDateTimeInputValue(date: Date): string {
  const offsetMinutes = date.getTimezoneOffset();
  const local = new Date(date.getTime() - offsetMinutes * 60_000);
  return local.toISOString().slice(0, 16);
}

interface VisitFormModalProps {
  business: Business;
  activeTrackId?: string | null;
}

export function VisitFormModal({
  business,
  activeTrackId = null,
}: VisitFormModalProps) {
  const userLocation = useMapUiStore((state) => state.userLocation);
  const setUserLocation = useMapUiStore((state) => state.setUserLocation);

  const registerVisit = useVisitStore((state) => state.registerVisit);
  const closeVisitForm = useVisitStore((state) => state.closeVisitForm);
  const updateBusiness = useBusinessStore((state) => state.updateBusiness);

  const [gpsStatusText, setGpsStatusText] = useState<string | null>(null);
  const [isFetchingGps, setIsFetchingGps] = useState(false);

  const canSuggestVisitedStatus =
    business.status === 'pending' || business.status === 'to_verify';

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<VisitFormValues>({
    resolver: zodResolver(visitFormSchema),
    defaultValues: {
      visitedAtLocal: toLocalDateTimeInputValue(new Date()),
      latitude: userLocation ? userLocation.lat.toFixed(6) : '',
      longitude: userLocation ? userLocation.lng.toFixed(6) : '',
      notes: '',
      markBusinessVisited: canSuggestVisitedStatus,
    },
  });

  const handleCaptureGps = () => {
    setGpsStatusText(null);
    if (userLocation) {
      setValue('latitude', userLocation.lat.toFixed(6), { shouldValidate: true });
      setValue('longitude', userLocation.lng.toFixed(6), { shouldValidate: true });
      setGpsStatusText(`GPS aplicado (±${Math.round(userLocation.accuracy)} m).`);
      return;
    }

    if (!('geolocation' in navigator)) {
      setGpsStatusText('Este navegador no soporta GPS.');
      return;
    }

    setIsFetchingGps(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = Number(position.coords.latitude.toFixed(6));
        const lng = Number(position.coords.longitude.toFixed(6));
        setUserLocation({
          lat,
          lng,
          accuracy: position.coords.accuracy,
          heading: position.coords.heading,
          speed: position.coords.speed,
          timestamp: position.timestamp,
        });
        setValue('latitude', lat.toFixed(6), { shouldValidate: true });
        setValue('longitude', lng.toFixed(6), { shouldValidate: true });
        setGpsStatusText(`GPS capturado (±${Math.round(position.coords.accuracy)} m).`);
        setIsFetchingGps(false);
      },
      () => {
        setGpsStatusText(
          'No se pudo obtener señal GPS. Puedes usar la ubicación del negocio o dejarlas vacías.',
        );
        setIsFetchingGps(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 5000 },
    );
  };

  const handleUseBusinessCoords = () => {
    setValue('latitude', business.latitude.toFixed(6), { shouldValidate: true });
    setValue('longitude', business.longitude.toFixed(6), { shouldValidate: true });
    setGpsStatusText('Se aplicaron las coordenadas del establecimiento.');
  };

  const onSubmit = async (values: VisitFormValues) => {
    const parsedDate = new Date(values.visitedAtLocal);
    const visitedAtIso = Number.isNaN(parsedDate.getTime())
      ? new Date().toISOString()
      : parsedDate.toISOString();

    const lat = values.latitude.trim() === '' ? null : Number(values.latitude.trim());
    const lng = values.longitude.trim() === '' ? null : Number(values.longitude.trim());

    await registerVisit(
      {
        businessId: business.id,
        trackId: activeTrackId,
        visitedAt: visitedAtIso,
        latitude: lat,
        longitude: lng,
        notes: values.notes.trim(),
      },
      business.name,
    );

    if (values.markBusinessVisited && canSuggestVisitedStatus) {
      await updateBusiness(business.id, {
        name: business.name,
        category: business.category,
        address: business.address,
        phone: business.phone,
        description: business.description,
        latitude: business.latitude,
        longitude: business.longitude,
        locationSource: business.locationSource,
        photos: business.photos,
        status: 'visited',
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-end justify-center bg-ink/35 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="visit-form-title"
    >
      <div className="flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-t-xl border border-line bg-white shadow-[0_12px_32px_rgba(28,31,34,0.16)] sm:rounded-xl">
        <div className="flex items-center justify-between border-b border-line bg-canvas px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <ClipboardCheckIcon className="h-[18px] w-[18px] text-pine" />
            <div className="min-w-0">
              <h2 id="visit-form-title" className="text-sm font-semibold text-ink">
                Registrar visita comercial
              </h2>
              <p className="truncate text-xs text-ink-muted">{business.name}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeVisitForm}
            aria-label="Cerrar formulario de visita"
            className="flex h-7 w-7 items-center justify-center rounded-md text-ink-muted hover:bg-surface hover:text-ink"
          >
            <CloseIcon />
          </button>
        </div>

        <form
          onSubmit={handleSubmit(onSubmit)}
          className="flex-1 space-y-4 overflow-y-auto px-5 py-4"
          noValidate
        >
          <div>
            <label
              htmlFor="visit-datetime"
              className="mb-1 block text-xs font-medium text-ink-secondary"
            >
              Fecha y hora de la visita *
            </label>
            <input
              id="visit-datetime"
              type="datetime-local"
              className="h-9 w-full rounded-lg border border-line bg-canvas px-3 text-xs text-ink outline-none transition focus:border-petrol focus:bg-white"
              {...register('visitedAtLocal')}
            />
            {errors.visitedAtLocal && (
              <p className="mt-1 text-xs font-medium text-rose-700">
                {errors.visitedAtLocal.message}
              </p>
            )}
          </div>

          <div className="rounded-lg border border-line bg-canvas p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-ink">
                Ubicación GPS de la visita
              </span>
              <span className="text-[11px] text-ink-muted">
                {activeTrackId ? 'Recorrido activo enlazado' : 'Sin recorrido activo'}
              </span>
            </div>

            <div className="mb-2.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleCaptureGps}
                disabled={isFetchingGps}
                className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-petrol/30 bg-petrol-soft px-2.5 text-xs font-semibold text-petrol transition hover:bg-petrol hover:text-white disabled:opacity-60"
              >
                <CrosshairIcon className="h-3.5 w-3.5" />
                <span>{isFetchingGps ? 'Capturando...' : 'Usar mi GPS'}</span>
              </button>
              <button
                type="button"
                onClick={handleUseBusinessCoords}
                className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-line bg-white px-2.5 text-xs font-medium text-ink-secondary transition hover:bg-surface hover:text-ink"
              >
                <MapPinIcon className="h-3.5 w-3.5" />
                <span>Usar del local</span>
              </button>
            </div>

            {gpsStatusText && (
              <p className="mb-2 text-[11px] font-medium text-petrol">
                {gpsStatusText}
              </p>
            )}

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor="visit-lat"
                  className="mb-1 block text-[11px] font-medium text-ink-muted"
                >
                  Latitud
                </label>
                <input
                  id="visit-lat"
                  type="text"
                  inputMode="decimal"
                  placeholder="Opcional"
                  className="h-8 w-full rounded-lg border border-line bg-white px-2.5 font-mono text-xs text-ink outline-none focus:border-petrol"
                  {...register('latitude')}
                />
                {errors.latitude && (
                  <p className="mt-1 text-[11px] text-rose-700">
                    {errors.latitude.message}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="visit-lng"
                  className="mb-1 block text-[11px] font-medium text-ink-muted"
                >
                  Longitud
                </label>
                <input
                  id="visit-lng"
                  type="text"
                  inputMode="decimal"
                  placeholder="Opcional"
                  className="h-8 w-full rounded-lg border border-line bg-white px-2.5 font-mono text-xs text-ink outline-none focus:border-petrol"
                  {...register('longitude')}
                />
                {errors.longitude && (
                  <p className="mt-1 text-[11px] text-rose-700">
                    {errors.longitude.message}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div>
            <label
              htmlFor="visit-notes"
              className="mb-1 block text-xs font-medium text-ink-secondary"
            >
              Observaciones de la visita *
            </label>
            <textarea
              id="visit-notes"
              rows={4}
              placeholder="Ej. Se habló con el encargado, solicita lista de precios de kits de arrastre..."
              className="w-full resize-none rounded-lg border border-line bg-canvas px-3 py-2 text-xs text-ink outline-none transition focus:border-petrol focus:bg-white"
              {...register('notes')}
            />
            {errors.notes && (
              <p className="mt-1 text-xs font-medium text-rose-700">
                {errors.notes.message}
              </p>
            )}
          </div>

          {canSuggestVisitedStatus && (
            <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-line bg-canvas px-3 py-2.5 text-xs font-medium text-ink">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-line-strong accent-petrol"
                {...register('markBusinessVisited')}
              />
              <span>Actualizar estado del negocio a Visitado</span>
            </label>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-line pt-3.5">
            <button
              type="button"
              onClick={closeVisitForm}
              className="h-8 rounded-lg border border-line bg-white px-3.5 text-xs font-medium text-ink-secondary hover:bg-surface"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="h-8 rounded-lg bg-pine px-4 text-xs font-semibold text-white transition hover:bg-pine-hover disabled:opacity-60"
            >
              Guardar visita
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
