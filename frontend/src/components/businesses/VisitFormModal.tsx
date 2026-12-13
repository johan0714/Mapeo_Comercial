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
      className="fixed inset-0 z-30 flex items-end justify-center bg-slate-900/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="visit-form-title"
    >
      <div className="flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <ClipboardCheckIcon className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 id="visit-form-title" className="text-sm font-bold text-slate-900">
                Registrar visita comercial
              </h2>
              <p className="truncate text-xs text-slate-500">{business.name}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeVisitForm}
            aria-label="Cerrar formulario de visita"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <CloseIcon />
          </button>
        </div>

        <form
          onSubmit={handleSubmit(onSubmit)}
          className="flex-1 space-y-4 overflow-y-auto px-5 py-4"
          noValidate
        >
          {/* Fecha y hora */}
          <div>
            <label
              htmlFor="visit-datetime"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Fecha y hora de la visita *
            </label>
            <input
              id="visit-datetime"
              type="datetime-local"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
              {...register('visitedAtLocal')}
            />
            {errors.visitedAtLocal && (
              <p className="mt-1 text-xs font-medium text-rose-600">
                {errors.visitedAtLocal.message}
              </p>
            )}
          </div>

          {/* Ubicación GPS de la visita */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800">
                Ubicación GPS de la visita
              </span>
              <span className="text-[11px] text-slate-500">
                {activeTrackId ? 'Recorrido activo enlazado' : 'Sin recorrido activo'}
              </span>
            </div>

            <div className="mb-2.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleCaptureGps}
                disabled={isFetchingGps}
                className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-2.5 py-2 text-xs font-semibold text-blue-800 transition hover:bg-blue-100 disabled:opacity-60"
              >
                <CrosshairIcon className="h-3.5 w-3.5" />
                <span>{isFetchingGps ? 'Capturando...' : 'Usar mi GPS'}</span>
              </button>
              <button
                type="button"
                onClick={handleUseBusinessCoords}
                className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
              >
                <MapPinIcon className="h-3.5 w-3.5" />
                <span>Usar del local</span>
              </button>
            </div>

            {gpsStatusText && (
              <p className="mb-2 text-[11px] font-medium text-blue-700">
                {gpsStatusText}
              </p>
            )}

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor="visit-lat"
                  className="mb-1 block text-[11px] font-semibold text-slate-600"
                >
                  Latitud
                </label>
                <input
                  id="visit-lat"
                  type="text"
                  inputMode="decimal"
                  placeholder="Opcional"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-mono text-slate-900 outline-none focus:border-blue-600"
                  {...register('latitude')}
                />
                {errors.latitude && (
                  <p className="mt-1 text-[11px] text-rose-600">
                    {errors.latitude.message}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="visit-lng"
                  className="mb-1 block text-[11px] font-semibold text-slate-600"
                >
                  Longitud
                </label>
                <input
                  id="visit-lng"
                  type="text"
                  inputMode="decimal"
                  placeholder="Opcional"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-mono text-slate-900 outline-none focus:border-blue-600"
                  {...register('longitude')}
                />
                {errors.longitude && (
                  <p className="mt-1 text-[11px] text-rose-600">
                    {errors.longitude.message}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Observaciones */}
          <div>
            <label
              htmlFor="visit-notes"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Observaciones de la visita *
            </label>
            <textarea
              id="visit-notes"
              rows={4}
              placeholder="Ej. Se habló con el encargado, solicita lista de precios de kits de arrastre y pastillas de freno..."
              className="w-full resize-none rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
              {...register('notes')}
            />
            {errors.notes && (
              <p className="mt-1 text-xs font-medium text-rose-600">
                {errors.notes.message}
              </p>
            )}
          </div>

          {/* Cambio rápido de estado a Visitado */}
          {canSuggestVisitedStatus && (
            <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-blue-100 bg-blue-50/60 px-3 py-2.5 text-xs font-medium text-blue-950">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-slate-300 text-blue-600"
                {...register('markBusinessVisited')}
              />
              <span>Actualizar automáticamente el estado del negocio a Visitado</span>
            </label>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={closeVisitForm}
              className="cursor-pointer rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="cursor-pointer rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-60"
            >
              Guardar visita
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
