import { useCallback, useEffect, useRef } from 'react';
import { useMapUiStore } from '@/stores/useMapUiStore';
import { USER_LOCATION_FOCUS_ZOOM } from '@/utils/mapConfig';

const GEOLOCATION_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 12000,
  maximumAge: 5000,
};

function mapGeolocationError(error: GeolocationPositionError): {
  status: 'denied' | 'unavailable' | 'error';
  message: string;
} {
  switch (error.code) {
    case error.PERMISSION_DENIED:
      return {
        status: 'denied',
        message:
          'Permiso de ubicación denegado. Habilita el acceso GPS en el navegador para ver tu posición.',
      };
    case error.POSITION_UNAVAILABLE:
      return {
        status: 'unavailable',
        message:
          'No se pudo obtener la señal GPS. Verifica que la ubicación del dispositivo esté activada.',
      };
    case error.TIMEOUT:
      return {
        status: 'error',
        message: 'Tiempo de espera agotado al obtener tu ubicación. Intenta nuevamente.',
      };
    default:
      return {
        status: 'error',
        message: 'Ocurrió un error al consultar tu ubicación actual.',
      };
  }
}

export function useCurrentLocation() {
  const watchIdRef = useRef<number | null>(null);
  const setGeolocationStatus = useMapUiStore((state) => state.setGeolocationStatus);
  const setUserLocation = useMapUiStore((state) => state.setUserLocation);
  const requestViewportCenter = useMapUiStore((state) => state.requestViewportCenter);

  const stopWatching = useCallback(() => {
    if (watchIdRef.current !== null && 'geolocation' in navigator) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }, []);

  const startWatching = useCallback(() => {
    if (!('geolocation' in navigator) || watchIdRef.current !== null) {
      return;
    }

    watchIdRef.current = navigator.geolocation.watchPosition(
      (position) => {
        setUserLocation({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          accuracy: position.coords.accuracy,
          heading: position.coords.heading,
          speed: position.coords.speed,
          timestamp: position.timestamp,
        });
      },
      (error) => {
        const mapped = mapGeolocationError(error);
        setGeolocationStatus(mapped.status, mapped.message);
        if (mapped.status === 'denied') {
          stopWatching();
        }
      },
      GEOLOCATION_OPTIONS,
    );
  }, [setGeolocationStatus, setUserLocation, stopWatching]);

  const locateNow = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setGeolocationStatus(
        'unavailable',
        'Este navegador no soporta geolocalización GPS.',
      );
      return;
    }

    setGeolocationStatus('locating', null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const location = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          accuracy: position.coords.accuracy,
          heading: position.coords.heading,
          speed: position.coords.speed,
          timestamp: position.timestamp,
        };
        setUserLocation(location);
        requestViewportCenter(
          { lat: location.lat, lng: location.lng },
          USER_LOCATION_FOCUS_ZOOM,
        );
        startWatching();
      },
      (error) => {
        const mapped = mapGeolocationError(error);
        setGeolocationStatus(mapped.status, mapped.message);
      },
      GEOLOCATION_OPTIONS,
    );
  }, [requestViewportCenter, setGeolocationStatus, setUserLocation, startWatching]);

  useEffect(() => {
    return () => {
      stopWatching();
    };
  }, [stopWatching]);

  return {
    locateNow,
    stopWatching,
  };
}
