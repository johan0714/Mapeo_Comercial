import { useCallback, useEffect, useRef } from 'react';
import {
  ensureForegroundGpsPermission,
  getGpsPlatformCapabilities,
  startNativeBackgroundWatcher,
  stopNativeBackgroundWatcher,
} from '@/features/gps/backgroundGpsAdapter';
import { useMapUiStore } from '@/stores/useMapUiStore';
import { useTrackStore } from '@/stores/useTrackStore';

const TRACKING_GEO_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 15000,
  maximumAge: 2000,
};

/**
 * Orquesta tanto el seguimiento GPS manual (primer plano web/nativo) como el
 * seguimiento GPS automático en segundo plano (nativo vía Capacitor).
 */
export function useManualGpsTracker() {
  const webWatchIdRef = useRef<number | null>(null);
  const nativeWatcherIdRef = useRef<string | null>(null);

  const activeTrackId = useTrackStore((state) => state.activeTrackId);
  const tracks = useTrackStore((state) => state.tracks);
  const config = useTrackStore((state) => state.config);
  const recordGpsSample = useTrackStore((state) => state.recordGpsSample);
  const tickElapsedSecond = useTrackStore((state) => state.tickElapsedSecond);
  const setGpsTrackerError = useTrackStore((state) => state.setGpsTrackerError);

  const setUserLocation = useMapUiStore((state) => state.setUserLocation);

  const activeTrack = tracks.find((track) => track.id === activeTrackId) ?? null;
  const isRecording = activeTrack?.status === 'recording';
  const activeMode = activeTrack?.mode ?? 'manual';

  // Cronómetro de duración en vivo mientras el recorrido está grabando
  useEffect(() => {
    if (!isRecording) {
      return;
    }

    const timerId = window.setInterval(() => {
      tickElapsedSecond();
    }, 1000);

    return () => {
      window.clearInterval(timerId);
    };
  }, [isRecording, tickElapsedSecond]);

  // Motor de captura: nativo en segundo plano para modo 'automatic' en Capacitor, o watchPosition en 'manual'
  useEffect(() => {
    const clearWebWatcher = () => {
      if (webWatchIdRef.current !== null && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(webWatchIdRef.current);
        webWatchIdRef.current = null;
      }
    };

    const clearNativeWatcher = () => {
      const currentId = nativeWatcherIdRef.current;
      nativeWatcherIdRef.current = null;
      if (currentId) {
        void stopNativeBackgroundWatcher(currentId);
      }
    };

    if (!isRecording) {
      clearWebWatcher();
      clearNativeWatcher();
      return;
    }

    let cancelled = false;
    const capabilities = getGpsPlatformCapabilities();

    if (activeMode === 'automatic') {
      if (!capabilities.supportsBackgroundTracking) {
        setGpsTrackerError(capabilities.webLimitationMessage, false);
        return;
      }

      void startNativeBackgroundWatcher({
        config,
        onSample: (sample) => {
          if (cancelled) {
            return;
          }
          setUserLocation({
            lat: sample.latitude,
            lng: sample.longitude,
            accuracy: sample.accuracy ?? 15,
            heading: sample.heading,
            speed: sample.speed,
            timestamp: sample.recordedAt ? Date.parse(sample.recordedAt) : Date.now(),
          });
          void recordGpsSample(sample);
        },
        onError: (message, requiresSettings) => {
          if (!cancelled) {
            setGpsTrackerError(message, requiresSettings);
          }
        },
      })
        .then((watcherId) => {
          if (cancelled) {
            void stopNativeBackgroundWatcher(watcherId);
          } else {
            nativeWatcherIdRef.current = watcherId;
          }
        })
        .catch((error: unknown) => {
          if (!cancelled) {
            const message =
              error instanceof Error
                ? error.message
                : 'No se pudo iniciar el servicio nativo de GPS en segundo plano.';
            setGpsTrackerError(message, false);
          }
        });

      return () => {
        cancelled = true;
        clearNativeWatcher();
      };
    }

    // Modo manual (primer plano en web o móvil)
    void ensureForegroundGpsPermission().then((hasPermission) => {
      if (cancelled) {
        return;
      }
      if (!hasPermission || !('geolocation' in navigator)) {
        setGpsTrackerError(
          'Permiso GPS no concedido o navegador sin soporte. Puedes usar "+ Punto" manualmente.',
          false,
        );
        return;
      }

      webWatchIdRef.current = navigator.geolocation.watchPosition(
        (position) => {
          const recordedAt = new Date(position.timestamp).toISOString();
          setUserLocation({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
            accuracy: position.coords.accuracy,
            heading: position.coords.heading,
            speed: position.coords.speed,
            timestamp: position.timestamp,
          });

          void recordGpsSample({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy: position.coords.accuracy,
            speed: position.coords.speed,
            altitude: position.coords.altitude,
            heading: position.coords.heading,
            recordedAt,
          });
        },
        (error) => {
          if (error.code === error.PERMISSION_DENIED) {
            setGpsTrackerError(
              'Permiso GPS denegado. Habilita ubicación en el navegador para registrar puntos automáticamente.',
              false,
            );
          } else {
            setGpsTrackerError(
              'Señal GPS inestable o no disponible temporalmente. El recorrido sigue abierto esperando señal.',
              false,
            );
          }
        },
        TRACKING_GEO_OPTIONS,
      );
    });

    return () => {
      cancelled = true;
      clearWebWatcher();
    };
  }, [
    activeMode,
    config,
    isRecording,
    recordGpsSample,
    setGpsTrackerError,
    setUserLocation,
  ]);

  const captureCurrentPointNow = useCallback(
    (fallbackCenter?: { lat: number; lng: number }) => {
      if (!isRecording) {
        return;
      }

      if ('geolocation' in navigator) {
        navigator.geolocation.getCurrentPosition(
          (position) => {
            const recordedAt = new Date(position.timestamp).toISOString();
            setUserLocation({
              lat: position.coords.latitude,
              lng: position.coords.longitude,
              accuracy: position.coords.accuracy,
              heading: position.coords.heading,
              speed: position.coords.speed,
              timestamp: position.timestamp,
            });
            void recordGpsSample(
              {
                latitude: position.coords.latitude,
                longitude: position.coords.longitude,
                accuracy: position.coords.accuracy,
                speed: position.coords.speed,
                altitude: position.coords.altitude,
                heading: position.coords.heading,
                recordedAt,
              },
              true,
            );
          },
          () => {
            if (fallbackCenter) {
              void recordGpsSample(
                {
                  latitude: fallbackCenter.lat,
                  longitude: fallbackCenter.lng,
                  accuracy: null,
                  speed: null,
                  altitude: null,
                  heading: null,
                },
                true,
              );
            } else {
              setGpsTrackerError(
                'No se pudo obtener una lectura GPS en este instante.',
                false,
              );
            }
          },
          TRACKING_GEO_OPTIONS,
        );
      } else if (fallbackCenter) {
        void recordGpsSample(
          {
            latitude: fallbackCenter.lat,
            longitude: fallbackCenter.lng,
            accuracy: null,
            speed: null,
            altitude: null,
            heading: null,
          },
          true,
        );
      }
    },
    [isRecording, recordGpsSample, setGpsTrackerError, setUserLocation],
  );

  return {
    activeTrack,
    isRecording,
    captureCurrentPointNow,
  };
}
