import { useEffect, useState, type ChangeEvent } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import {
  CameraIcon,
  CloseIcon,
  CrosshairIcon,
  MapPinIcon,
  TrashIcon,
} from '@/components/common/Icons';
import { useBusinessStore } from '@/stores/useBusinessStore';
import { useMapUiStore } from '@/stores/useMapUiStore';
import {
  BUSINESS_CATEGORIES,
  BUSINESS_STATUS_META,
  BUSINESS_STATUS_ORDER,
  LOCATION_SOURCE_LABELS,
  type Business,
  type BusinessPhoto,
  type LocationSource,
} from '@/types/business';
import {
  businessFormSchema,
  type BusinessFormValues,
} from '@/utils/businessSchema';
import { generateUuid } from '@/utils/id';
import { BARRANCABERMEJA_CENTER, USER_LOCATION_FOCUS_ZOOM } from '@/utils/mapConfig';

const MAX_PHOTO_SIZE_BYTES = 5 * 1024 * 1024;
const MAX_PHOTOS_PER_BUSINESS = 6;

interface BusinessFormModalProps {
  mode: 'create' | 'edit';
  editingBusiness: Business | null;
  hidden: boolean;
}

export function BusinessFormModal({
  mode,
  editingBusiness,
  hidden,
}: BusinessFormModalProps) {
  const draftLocation = useBusinessStore((state) => state.draftLocation);
  const createBusiness = useBusinessStore((state) => state.createBusiness);
  const updateBusiness = useBusinessStore((state) => state.updateBusiness);
  const closeForm = useBusinessStore((state) => state.closeForm);
  const startLocationPick = useBusinessStore((state) => state.startLocationPick);

  const userLocation = useMapUiStore((state) => state.userLocation);
  const setUserLocation = useMapUiStore((state) => state.setUserLocation);
  const requestViewportCenter = useMapUiStore((state) => state.requestViewportCenter);

  const [photos, setPhotos] = useState<BusinessPhoto[]>(
    () => editingBusiness?.photos ?? [],
  );
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [gpsFeedback, setGpsFeedback] = useState<string | null>(null);
  const [isFetchingGps, setIsFetchingGps] = useState(false);

  const initialLat =
    editingBusiness?.latitude ??
    draftLocation?.lat ??
    userLocation?.lat ??
    BARRANCABERMEJA_CENTER.lat;
  const initialLng =
    editingBusiness?.longitude ??
    draftLocation?.lng ??
    userLocation?.lng ??
    BARRANCABERMEJA_CENTER.lng;
  const initialSource: LocationSource =
    editingBusiness?.locationSource ??
    draftLocation?.source ??
    (userLocation ? 'gps' : 'manual');

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<BusinessFormValues>({
    resolver: zodResolver(businessFormSchema),
    defaultValues: {
      name: editingBusiness?.name ?? '',
      category: editingBusiness?.category ?? BUSINESS_CATEGORIES[0],
      address: editingBusiness?.address ?? '',
      phone: editingBusiness?.phone ?? '',
      description: editingBusiness?.description ?? '',
      latitude: Number(initialLat.toFixed(6)),
      longitude: Number(initialLng.toFixed(6)),
      locationSource: initialSource,
      status: editingBusiness?.status ?? 'pending',
    },
  });

  const currentStatus = watch('status');
  const currentSource = watch('locationSource');

  // Sincroniza coordenadas elegidas manualmente en el mapa sin perder el resto del formulario
  useEffect(() => {
    if (!draftLocation) {
      return;
    }

    setValue('latitude', Number(draftLocation.lat.toFixed(6)), {
      shouldValidate: true,
      shouldDirty: true,
    });
    setValue('longitude', Number(draftLocation.lng.toFixed(6)), {
      shouldValidate: true,
      shouldDirty: true,
    });
    setValue('locationSource', draftLocation.source, {
      shouldValidate: true,
      shouldDirty: true,
    });
  }, [draftLocation, setValue]);

  const handleUseGps = () => {
    setGpsFeedback(null);

    if (userLocation) {
      setValue('latitude', Number(userLocation.lat.toFixed(6)), {
        shouldValidate: true,
        shouldDirty: true,
      });
      setValue('longitude', Number(userLocation.lng.toFixed(6)), {
        shouldValidate: true,
        shouldDirty: true,
      });
      setValue('locationSource', 'gps', { shouldValidate: true, shouldDirty: true });
      setGpsFeedback(`Ubicación GPS aplicada (±${Math.round(userLocation.accuracy)} m).`);
      return;
    }

    if (!('geolocation' in navigator)) {
      setGpsFeedback('Este navegador no soporta geolocalización GPS.');
      return;
    }

    setIsFetchingGps(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords = {
          lat: Number(position.coords.latitude.toFixed(6)),
          lng: Number(position.coords.longitude.toFixed(6)),
        };
        setUserLocation({
          ...coords,
          accuracy: position.coords.accuracy,
          heading: position.coords.heading,
          speed: position.coords.speed,
          timestamp: position.timestamp,
        });
        setValue('latitude', coords.lat, { shouldValidate: true, shouldDirty: true });
        setValue('longitude', coords.lng, { shouldValidate: true, shouldDirty: true });
        setValue('locationSource', 'gps', { shouldValidate: true, shouldDirty: true });
        setGpsFeedback(`Ubicación GPS obtenida (±${Math.round(position.coords.accuracy)} m).`);
        setIsFetchingGps(false);
      },
      () => {
        setGpsFeedback(
          'No se pudo obtener el GPS. Puedes tocar "Elegir en el mapa" o escribir las coordenadas.',
        );
        setIsFetchingGps(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 5000 },
    );
  };

  const handlePhotoSelection = (event: ChangeEvent<HTMLInputElement>) => {
    setPhotoError(null);
    const files = Array.from(event.target.files ?? []);
    if (files.length === 0) {
      return;
    }

    const remainingSlots = MAX_PHOTOS_PER_BUSINESS - photos.length;
    if (remainingSlots <= 0) {
      setPhotoError(`Máximo ${MAX_PHOTOS_PER_BUSINESS} fotografías por establecimiento.`);
      event.target.value = '';
      return;
    }

    const acceptedPhotos: BusinessPhoto[] = [];
    for (const file of files.slice(0, remainingSlots)) {
      if (!file.type.startsWith('image/')) {
        setPhotoError('Solo se permiten archivos de imagen.');
        continue;
      }
      if (file.size > MAX_PHOTO_SIZE_BYTES) {
        setPhotoError(`"${file.name}" supera el límite de 5 MB.`);
        continue;
      }

      const previewUrl = URL.createObjectURL(file);
      acceptedPhotos.push({
        id: generateUuid(),
        fileName: file.name,
        mimeType: file.type,
        sizeBytes: file.size,
        previewUrl,
        blob: file,
        syncStatus: 'pending',
        createdAt: new Date().toISOString(),
      });
    }

    if (acceptedPhotos.length > 0) {
      setPhotos((prev) => [...prev, ...acceptedPhotos]);
    }
    event.target.value = '';
  };

  const handleRemovePhoto = (photoId: string) => {
    setPhotos((prev) => prev.filter((photo) => photo.id !== photoId));
  };

  const onSubmit = async (values: BusinessFormValues) => {
    const payload = {
      ...values,
      photos,
    };

    try {
      const saved =
        mode === 'edit' && editingBusiness
          ? await updateBusiness(editingBusiness.id, payload)
          : await createBusiness(payload);

      if (saved) {
        requestViewportCenter(
          { lat: saved.latitude, lng: saved.longitude },
          USER_LOCATION_FOCUS_ZOOM,
        );
      }
    } catch {
      // El error se refleja en persistenceError del store
    }
  };

  return (
    <div
      className={`fixed inset-0 z-30 flex items-end justify-center bg-slate-900/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4 ${
        hidden ? 'hidden' : ''
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="business-form-title"
    >
      <div className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
        {/* Encabezado del formulario */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 id="business-form-title" className="text-base font-bold text-slate-900">
              {mode === 'edit' ? 'Editar establecimiento' : 'Registrar establecimiento'}
            </h2>
            <p className="text-xs text-slate-500">
              Repuestos y talleres de motos · Barrancabermeja
            </p>
          </div>
          <button
            type="button"
            onClick={closeForm}
            aria-label="Cerrar formulario"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>

        {/* Cuerpo desplazable */}
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="flex-1 space-y-4 overflow-y-auto px-5 py-4"
          noValidate
        >
          {/* Nombre comercial */}
          <div>
            <label
              htmlFor="business-name"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Nombre comercial *
            </label>
            <input
              id="business-name"
              type="text"
              placeholder="Ej. Motorepuestos El Petrolero"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
              {...register('name')}
            />
            {errors.name && (
              <p className="mt-1 text-xs font-medium text-rose-600">
                {errors.name.message}
              </p>
            )}
          </div>

          {/* Categoría y Teléfono */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="business-category"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Categoría *
              </label>
              <select
                id="business-category"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                {...register('category')}
              >
                {BUSINESS_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
              {errors.category && (
                <p className="mt-1 text-xs font-medium text-rose-600">
                  {errors.category.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="business-phone"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Teléfono
              </label>
              <input
                id="business-phone"
                type="tel"
                placeholder="Ej. 315 400 1122"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                {...register('phone')}
              />
              {errors.phone && (
                <p className="mt-1 text-xs font-medium text-rose-600">
                  {errors.phone.message}
                </p>
              )}
            </div>
          </div>

          {/* Estado comercial */}
          <div>
            <span className="mb-1.5 block text-xs font-semibold text-slate-700">
              Estado comercial *
            </span>
            <div className="grid grid-cols-2 gap-2">
              {BUSINESS_STATUS_ORDER.map((statusId) => {
                const meta = BUSINESS_STATUS_META[statusId];
                const isSelected = currentStatus === statusId;

                return (
                  <button
                    key={statusId}
                    type="button"
                    onClick={() =>
                      setValue('status', statusId, {
                        shouldValidate: true,
                        shouldDirty: true,
                      })
                    }
                    className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition ${
                      isSelected
                        ? `${meta.activeRingClass} ring-1 shadow-xs`
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${meta.dotClass}`} />
                    <span>{meta.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dirección */}
          <div>
            <label
              htmlFor="business-address"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Dirección / Referencia
            </label>
            <input
              id="business-address"
              type="text"
              placeholder="Ej. Calle 52 # 18-45, Barrio Colombia"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
              {...register('address')}
            />
            {errors.address && (
              <p className="mt-1 text-xs font-medium text-rose-600">
                {errors.address.message}
              </p>
            )}
          </div>

          {/* Ubicación GPS o Manual */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-800">
                Ubicación geográfica *
              </span>
              <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200">
                Fuente: {LOCATION_SOURCE_LABELS[currentSource]}
              </span>
            </div>

            <div className="mb-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={handleUseGps}
                disabled={isFetchingGps}
                className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-800 transition hover:bg-blue-100 disabled:opacity-60"
              >
                <CrosshairIcon className="h-4 w-4" />
                <span>{isFetchingGps ? 'Obteniendo GPS...' : 'Usar mi GPS'}</span>
              </button>

              <button
                type="button"
                onClick={startLocationPick}
                className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-100"
              >
                <MapPinIcon className="h-4 w-4" />
                <span>Elegir punto en el mapa</span>
              </button>
            </div>

            {gpsFeedback && (
              <p className="mb-2.5 text-xs font-medium text-blue-700">{gpsFeedback}</p>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="business-lat"
                  className="mb-1 block text-[11px] font-semibold text-slate-600"
                >
                  Latitud
                </label>
                <input
                  id="business-lat"
                  type="number"
                  step="any"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-mono text-slate-900 outline-none focus:border-blue-600"
                  {...register('latitude', {
                    valueAsNumber: true,
                    onChange: () => setValue('locationSource', 'manual'),
                  })}
                />
                {errors.latitude && (
                  <p className="mt-1 text-[11px] font-medium text-rose-600">
                    {errors.latitude.message}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="business-lng"
                  className="mb-1 block text-[11px] font-semibold text-slate-600"
                >
                  Longitud
                </label>
                <input
                  id="business-lng"
                  type="number"
                  step="any"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-mono text-slate-900 outline-none focus:border-blue-600"
                  {...register('longitude', {
                    valueAsNumber: true,
                    onChange: () => setValue('locationSource', 'manual'),
                  })}
                />
                {errors.longitude && (
                  <p className="mt-1 text-[11px] font-medium text-rose-600">
                    {errors.longitude.message}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Descripción */}
          <div>
            <label
              htmlFor="business-description"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Descripción / Notas comerciales
            </label>
            <textarea
              id="business-description"
              rows={3}
              placeholder="Ej. Maneja repuestos originales Yamaha y Bajaj, horario de lunes a sábado..."
              className="w-full resize-none rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
              {...register('description')}
            />
            {errors.description && (
              <p className="mt-1 text-xs font-medium text-rose-600">
                {errors.description.message}
              </p>
            )}
          </div>

          {/* Fotografías */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">
                Fotografías ({photos.length}/{MAX_PHOTOS_PER_BUSINESS})
              </span>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100">
                <CameraIcon className="h-4 w-4" />
                <span>Adjuntar fotos</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handlePhotoSelection}
                  className="hidden"
                />
              </label>
            </div>

            {photoError && (
              <p className="mb-2 text-xs font-medium text-rose-600">{photoError}</p>
            )}

            {photos.length > 0 && (
              <div className="grid grid-cols-3 gap-2">
                {photos.map((photo) => (
                  <div
                    key={photo.id}
                    className="group relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100"
                  >
                    <img
                      src={photo.previewUrl}
                      alt={photo.fileName}
                      className="h-20 w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemovePhoto(photo.id)}
                      aria-label={`Quitar foto ${photo.fileName}`}
                      className="absolute right-1 top-1 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-slate-900/80 text-white transition hover:bg-rose-600"
                    >
                      <TrashIcon className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Botones de acción */}
          <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={closeForm}
              className="cursor-pointer rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="cursor-pointer rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:opacity-60"
            >
              {mode === 'edit' ? 'Guardar cambios' : 'Guardar negocio'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
