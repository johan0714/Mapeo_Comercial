import { useEffect, useState, type ChangeEvent } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import {
  BuildingForRentIcon,
  CameraIcon,
  CloseIcon,
  CrosshairIcon,
  MapPinIcon,
  StoreIcon,
  TrashIcon,
  WrenchIcon,
} from '@/components/common/Icons';
import { useBusinessStore } from '@/stores/useBusinessStore';
import { useMapUiStore } from '@/stores/useMapUiStore';
import {
  BUSINESS_CATEGORIES,
  BUSINESS_STATUS_META,
  BUSINESS_STATUS_ORDER,
  LOCATION_SOURCE_LABELS,
  RENTAL_CATEGORY,
  WORKSHOP_ONLY_CATEGORY,
  isRentalPropertyCategory,
  isWorkshopOnlyCategory,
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
  const setActiveSection = useMapUiStore((state) => state.setActiveSection);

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
  const currentCategory = watch('category');
  const isRental = isRentalPropertyCategory(currentCategory);
  const isWorkshopOnly = isWorkshopOnlyCategory(currentCategory);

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

  const handleStartLocationPick = () => {
    setActiveSection('map');
    startLocationPick();
  };

  return (
    <div
      className={`fixed inset-0 z-30 flex items-end justify-center bg-ink/35 p-0 backdrop-blur-[1px] sm:items-center sm:p-4 ${
        hidden ? 'hidden' : ''
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="business-form-title"
    >
      <div className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-xl border border-line bg-white shadow-[0_12px_32px_rgba(28,31,34,0.16)] sm:rounded-xl">
        {/* Encabezado del formulario */}
        <div className="flex items-center justify-between border-b border-line bg-canvas px-5 py-3.5">
          <div>
            <h2 id="business-form-title" className="text-sm font-semibold text-ink">
              {mode === 'edit' ? 'Editar establecimiento' : 'Registrar establecimiento'}
            </h2>
            <p className="text-[11px] text-ink-muted">
              Repuestos y talleres de motos · Barrancabermeja
            </p>
          </div>
          <button
            type="button"
            onClick={closeForm}
            aria-label="Cerrar formulario"
            className="flex h-7 w-7 items-center justify-center rounded-md text-ink-muted transition hover:bg-surface hover:text-ink"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>

        {/* Cuerpo desplazable */}
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="flex-1 space-y-4 overflow-y-auto px-5 py-4"
          noValidate
        >
          {/* Tipo de punto: Repuestos vs Solo taller vs Local para arrendar */}
          <div>
            <span className="mb-1.5 block text-xs font-medium text-ink-secondary">
              Tipo de registro en el mapa
            </span>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  if (isRental || isWorkshopOnly) {
                    setValue('category', BUSINESS_CATEGORIES[0], {
                      shouldValidate: true,
                    });
                  }
                }}
                className={`flex flex-col items-center justify-center gap-1 rounded-lg border px-2 py-2 text-center text-[11px] transition sm:flex-row sm:gap-1.5 ${
                  !isRental && !isWorkshopOnly
                    ? 'border-petrol bg-petrol-soft font-semibold text-petrol'
                    : 'border-line bg-white font-medium text-ink-secondary hover:bg-canvas'
                }`}
              >
                <StoreIcon className="h-4 w-4 shrink-0" />
                <span className="leading-tight">Repuestos</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setValue('category', WORKSHOP_ONLY_CATEGORY, {
                    shouldValidate: true,
                  })
                }
                className={`flex flex-col items-center justify-center gap-1 rounded-lg border px-2 py-2 text-center text-[11px] transition sm:flex-row sm:gap-1.5 ${
                  isWorkshopOnly
                    ? 'border-[#2B3A4A] bg-[#EBF0F5] font-semibold text-[#2B3A4A]'
                    : 'border-line bg-white font-medium text-ink-secondary hover:bg-canvas'
                }`}
              >
                <WrenchIcon className="h-4 w-4 shrink-0" />
                <span className="leading-tight">Solo taller</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setValue('category', RENTAL_CATEGORY, {
                    shouldValidate: true,
                  })
                }
                className={`flex flex-col items-center justify-center gap-1 rounded-lg border px-2 py-2 text-center text-[11px] transition sm:flex-row sm:gap-1.5 ${
                  isRental
                    ? 'border-[#0F766E] bg-[#E6F4F1] font-semibold text-[#0F766E]'
                    : 'border-line bg-white font-medium text-ink-secondary hover:bg-canvas'
                }`}
              >
                <BuildingForRentIcon className="h-4 w-4 shrink-0" />
                <span className="leading-tight">Local para arrendar</span>
              </button>
            </div>
          </div>

          {/* Nombre comercial */}
          <div>
            <label
              htmlFor="business-name"
              className="mb-1 block text-xs font-medium text-ink-secondary"
            >
              {isRental
                ? 'Nombre o referencia del local *'
                : isWorkshopOnly
                  ? 'Nombre del taller *'
                  : 'Nombre comercial *'}
            </label>
            <input
              id="business-name"
              type="text"
              placeholder={
                isRental
                  ? 'Ej. Local esquinero Calle 52 — aprox. 60 m²'
                  : isWorkshopOnly
                    ? 'Ej. Taller de Motos Don Carlos'
                    : 'Ej. Motorepuestos El Petrolero'
              }
              className="h-9 w-full rounded-lg border border-line bg-canvas px-3 text-xs text-ink outline-none transition focus:border-petrol focus:bg-white"
              {...register('name')}
            />
            {errors.name && (
              <p className="mt-1 text-xs font-medium text-rose-700">
                {errors.name.message}
              </p>
            )}
          </div>

          {/* Categoría y Teléfono */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="business-category"
                className="mb-1 block text-xs font-medium text-ink-secondary"
              >
                Categoría *
              </label>
              <select
                id="business-category"
                className="h-9 w-full rounded-lg border border-line bg-canvas px-3 text-xs text-ink outline-none transition focus:border-petrol focus:bg-white"
                {...register('category')}
              >
                {BUSINESS_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
              {errors.category && (
                <p className="mt-1 text-xs font-medium text-rose-700">
                  {errors.category.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="business-phone"
                className="mb-1 block text-xs font-medium text-ink-secondary"
              >
                Teléfono
              </label>
              <input
                id="business-phone"
                type="tel"
                placeholder="Ej. 315 400 1122"
                className="h-9 w-full rounded-lg border border-line bg-canvas px-3 text-xs text-ink outline-none transition focus:border-petrol focus:bg-white"
                {...register('phone')}
              />
              {errors.phone && (
                <p className="mt-1 text-xs font-medium text-rose-700">
                  {errors.phone.message}
                </p>
              )}
            </div>
          </div>

          {/* Estado comercial */}
          <div>
            <span className="mb-1.5 block text-xs font-medium text-ink-secondary">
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
                    className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs font-semibold transition ${
                      isSelected
                        ? meta.activeRingClass
                        : 'border-line bg-white text-ink-secondary hover:bg-canvas'
                    }`}
                  >
                    <span className={`h-2 w-2 shrink-0 rounded-full ${meta.dotClass}`} />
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
              className="mb-1 block text-xs font-medium text-ink-secondary"
            >
              Dirección / Referencia
            </label>
            <input
              id="business-address"
              type="text"
              placeholder="Ej. Calle 52 # 18-45, Barrio Colombia"
              className="h-9 w-full rounded-lg border border-line bg-canvas px-3 text-xs text-ink outline-none transition focus:border-petrol focus:bg-white"
              {...register('address')}
            />
            {errors.address && (
              <p className="mt-1 text-xs font-medium text-rose-700">
                {errors.address.message}
              </p>
            )}
          </div>

          {/* Ubicación GPS o Manual */}
          <div className="rounded-lg border border-line bg-canvas p-3">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-ink">
                Ubicación geográfica *
              </span>
              <span className="text-[11px] font-medium text-ink-muted">
                Fuente: {LOCATION_SOURCE_LABELS[currentSource]}
              </span>
            </div>

            <div className="mb-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={handleUseGps}
                disabled={isFetchingGps}
                className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-petrol/30 bg-petrol-soft px-3 text-xs font-semibold text-petrol transition hover:bg-petrol hover:text-white disabled:opacity-60"
              >
                <CrosshairIcon className="h-3.5 w-3.5" />
                <span>{isFetchingGps ? 'Obteniendo GPS...' : 'Usar mi GPS'}</span>
              </button>

              <button
                type="button"
                onClick={handleStartLocationPick}
                className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-line bg-white px-3 text-xs font-medium text-ink-secondary transition hover:bg-surface hover:text-ink"
              >
                <MapPinIcon className="h-3.5 w-3.5" />
                <span>Elegir punto en el mapa</span>
              </button>
            </div>

            {gpsFeedback && (
              <p className="mb-2.5 text-xs font-medium text-petrol">{gpsFeedback}</p>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="business-lat"
                  className="mb-1 block text-[11px] font-medium text-ink-muted"
                >
                  Latitud
                </label>
                <input
                  id="business-lat"
                  type="number"
                  step="any"
                  className="h-8 w-full rounded-lg border border-line bg-white px-2.5 font-mono text-xs text-ink outline-none focus:border-petrol"
                  {...register('latitude', {
                    valueAsNumber: true,
                    onChange: () => setValue('locationSource', 'manual'),
                  })}
                />
                {errors.latitude && (
                  <p className="mt-1 text-[11px] font-medium text-rose-700">
                    {errors.latitude.message}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="business-lng"
                  className="mb-1 block text-[11px] font-medium text-ink-muted"
                >
                  Longitud
                </label>
                <input
                  id="business-lng"
                  type="number"
                  step="any"
                  className="h-8 w-full rounded-lg border border-line bg-white px-2.5 font-mono text-xs text-ink outline-none focus:border-petrol"
                  {...register('longitude', {
                    valueAsNumber: true,
                    onChange: () => setValue('locationSource', 'manual'),
                  })}
                />
                {errors.longitude && (
                  <p className="mt-1 text-[11px] font-medium text-rose-700">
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
              className="mb-1 block text-xs font-medium text-ink-secondary"
            >
              Descripción / Notas comerciales
            </label>
            <textarea
              id="business-description"
              rows={3}
              placeholder="Ej. Maneja repuestos originales Yamaha y Bajaj, horario de lunes a sábado..."
              className="w-full resize-none rounded-lg border border-line bg-canvas px-3 py-2 text-xs text-ink outline-none transition focus:border-petrol focus:bg-white"
              {...register('description')}
            />
            {errors.description && (
              <p className="mt-1 text-xs font-medium text-rose-700">
                {errors.description.message}
              </p>
            )}
          </div>

          {/* Fotografías */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-xs font-medium text-ink-secondary">
                Fotografías ({photos.length}/{MAX_PHOTOS_PER_BUSINESS})
              </span>
              <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-xs font-medium text-ink-secondary transition hover:bg-surface hover:text-ink">
                <CameraIcon className="h-3.5 w-3.5" />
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
              <p className="mb-2 text-xs font-medium text-rose-700">{photoError}</p>
            )}

            {photos.length > 0 && (
              <div className="grid grid-cols-3 gap-2">
                {photos.map((photo) => (
                  <div
                    key={photo.id}
                    className="group relative overflow-hidden rounded-lg border border-line bg-canvas"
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
                      className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-md bg-ink/80 text-white transition hover:bg-rose-700"
                    >
                      <TrashIcon className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Botones de acción */}
          <div className="flex items-center justify-end gap-2 border-t border-line pt-3.5">
            <button
              type="button"
              onClick={closeForm}
              className="h-8 rounded-lg border border-line bg-white px-3.5 text-xs font-medium text-ink-secondary transition hover:bg-surface"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="h-8 rounded-lg bg-petrol px-4 text-xs font-semibold text-white transition hover:bg-petrol-hover disabled:opacity-60"
            >
              {mode === 'edit' ? 'Guardar cambios' : 'Guardar negocio'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
