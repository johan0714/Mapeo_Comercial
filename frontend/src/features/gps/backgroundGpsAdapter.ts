import { Capacitor, registerPlugin } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import type {
  BackgroundGeolocationPlugin,
  CallbackError,
  Location,
} from '@capacitor-community/background-geolocation';
import type { GpsSampleInput, GpsTrackingConfig } from '@/types/track';

const BackgroundGeolocation = registerPlugin<BackgroundGeolocationPlugin>(
  'BackgroundGeolocation',
);

export type RuntimePlatform = 'android' | 'ios' | 'web';

export interface GpsPlatformCapabilities {
  platform: RuntimePlatform;
  isNative: boolean;
  supportsBackgroundTracking: boolean;
  webLimitationMessage: string;
}

export function getGpsPlatformCapabilities(): GpsPlatformCapabilities {
  const rawPlatform = Capacitor.getPlatform();
  const platform: RuntimePlatform =
    rawPlatform === 'android' || rawPlatform === 'ios' ? rawPlatform : 'web';
  const isNative = Capacitor.isNativePlatform();

  return {
    platform,
    isNative,
    supportsBackgroundTracking: isNative,
    webLimitationMessage:
      'En navegador web no es posible garantizar seguimiento GPS continuo con la pantalla apagada o la pestaña cerrada. Para seguimiento automático en segundo plano usa la app instalada en Android o iOS (Capacitor).',
  };
}

export async function ensureForegroundGpsPermission(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) {
    return 'geolocation' in navigator;
  }

  const current = await Geolocation.checkPermissions();
  if (
    current.location === 'granted' ||
    current.coarseLocation === 'granted'
  ) {
    return true;
  }

  const requested = await Geolocation.requestPermissions({
    permissions: ['location'],
  });
  return (
    requested.location === 'granted' || requested.coarseLocation === 'granted'
  );
}

export interface NativeBackgroundWatcherCallbacks {
  config: GpsTrackingConfig;
  onSample: (sample: GpsSampleInput) => void;
  onError: (message: string, requiresSettings: boolean) => void;
}

/**
 * Inicia el servicio nativo de geolocalización en segundo plano mediante Capacitor.
 * En Android muestra una notificación persistente de servicio en primer plano (Foreground Service);
 * en iOS utiliza UIBackgroundModes=location con permiso "Siempre".
 */
export async function startNativeBackgroundWatcher({
  config,
  onSample,
  onError,
}: NativeBackgroundWatcherCallbacks): Promise<string> {
  if (!Capacitor.isNativePlatform()) {
    throw new Error(
      'El seguimiento automático en segundo plano requiere ejecutarse en Android o iOS nativo (Capacitor).',
    );
  }

  const watcherId = await BackgroundGeolocation.addWatcher(
    {
      backgroundTitle: 'Mapa Moto · Recorrido GPS activo',
      backgroundMessage:
        'Registrando tu recorrido comercial en Barrancabermeja. Toca para abrir la app.',
      requestPermissions: true,
      stale: false,
      distanceFilter: config.minDistanceMeters,
    },
    (location?: Location, error?: CallbackError) => {
      if (error) {
        if (error.code === 'NOT_AUTHORIZED') {
          onError(
            'Permiso de ubicación en segundo plano no autorizado. Habilita "Permitir todo el tiempo" en ajustes del dispositivo.',
            true,
          );
        } else {
          onError(
            error.message ||
              'Error al recibir lectura del servicio GPS en segundo plano.',
            false,
          );
        }
        return;
      }

      if (!location) {
        return;
      }

      const recordedAt =
        location.time !== null && Number.isFinite(location.time)
          ? new Date(location.time).toISOString()
          : new Date().toISOString();

      onSample({
        latitude: location.latitude,
        longitude: location.longitude,
        accuracy: Number.isFinite(location.accuracy) ? location.accuracy : null,
        speed: location.speed,
        altitude: location.altitude,
        heading: location.bearing,
        recordedAt,
      });
    },
  );

  return watcherId;
}

export async function stopNativeBackgroundWatcher(
  watcherId: string,
): Promise<void> {
  if (!Capacitor.isNativePlatform() || !watcherId) {
    return;
  }
  await BackgroundGeolocation.removeWatcher({ id: watcherId });
}

export async function openNativeLocationSettings(): Promise<void> {
  if (!Capacitor.isNativePlatform()) {
    return;
  }
  await BackgroundGeolocation.openSettings();
}
