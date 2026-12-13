import { useEffect, useRef, useState } from 'react';

/**
 * Mantiene la pantalla encendida mediante la Screen Wake Lock API mientras haya
 * un recorrido GPS activo en el navegador web, re-adquiriendo el bloqueo al
 * volver a la pestaña.
 */
export function useWakeLock(enabled: boolean): {
  isSupported: boolean;
  isActive: boolean;
} {
  const sentinelRef = useRef<WakeLockSentinel | null>(null);
  const [isActive, setIsActive] = useState(false);

  const isSupported =
    typeof navigator !== 'undefined' &&
    'wakeLock' in navigator &&
    typeof navigator.wakeLock?.request === 'function';

  useEffect(() => {
    if (!isSupported) {
      return;
    }

    let cancelled = false;

    const releaseLock = async () => {
      const current = sentinelRef.current;
      sentinelRef.current = null;
      if (current && !current.released) {
        try {
          await current.release();
        } catch {
          // Ignorar errores de liberación si el navegador ya lo liberó
        }
      }
      if (!cancelled) {
        setIsActive(false);
      }
    };

    const requestLock = async () => {
      if (
        cancelled ||
        !enabled ||
        document.visibilityState !== 'visible' ||
        !navigator.wakeLock
      ) {
        return;
      }

      if (sentinelRef.current && !sentinelRef.current.released) {
        return;
      }

      try {
        const sentinel = await navigator.wakeLock.request('screen');
        if (cancelled) {
          await sentinel.release();
          return;
        }
        sentinelRef.current = sentinel;
        setIsActive(true);
        sentinel.addEventListener('release', () => {
          if (!cancelled && sentinelRef.current === sentinel) {
            sentinelRef.current = null;
            setIsActive(false);
          }
        });
      } catch {
        if (!cancelled) {
          setIsActive(false);
        }
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && enabled) {
        void requestLock();
      }
    };

    if (enabled) {
      void requestLock();
      document.addEventListener('visibilitychange', handleVisibilityChange);
    } else {
      void releaseLock();
    }

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      void releaseLock();
    };
  }, [enabled, isSupported]);

  return { isSupported, isActive };
}
