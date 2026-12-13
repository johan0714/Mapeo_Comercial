import type { GpsSampleInput, GpsTrackingConfig, TrackPoint } from '@/types/track';

const EARTH_RADIUS_METERS = 6_371_000;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/**
 * Calcula la distancia geodésica aproximada en metros entre dos coordenadas WGS84 (fórmula Haversine).
 */
export function haversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const phi1 = toRadians(lat1);
  const phi2 = toRadians(lat2);
  const deltaPhi = toRadians(lat2 - lat1);
  const deltaLambda = toRadians(lng2 - lng1);

  const a =
    Math.sin(deltaPhi / 2) ** 2 +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) ** 2;

  return 2 * EARTH_RADIUS_METERS * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function calculatePolylineDistanceMeters(
  points: Pick<TrackPoint, 'latitude' | 'longitude'>[],
): number {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    total += haversineMeters(
      points[i - 1].latitude,
      points[i - 1].longitude,
      points[i].latitude,
      points[i].longitude,
    );
  }
  return Math.round(total * 100) / 100;
}

export interface GpsPointDecision {
  accepted: boolean;
  reason?: 'poor_accuracy' | 'below_threshold';
  distanceFromLastMeters: number;
  elapsedSeconds: number;
}

/**
 * Evalúa si una lectura GPS cumple con los filtros de precisión, intervalo mínimo
 * (10 s por defecto) o desplazamiento mínimo (15 m por defecto).
 */
export function evaluateGpsSample(
  sample: GpsSampleInput,
  lastAccepted: TrackPoint | null,
  config: GpsTrackingConfig,
  force = false,
): GpsPointDecision {
  if (
    !force &&
    sample.accuracy !== null &&
    Number.isFinite(sample.accuracy) &&
    sample.accuracy > config.maxAccuracyMeters
  ) {
    return {
      accepted: false,
      reason: 'poor_accuracy',
      distanceFromLastMeters: 0,
      elapsedSeconds: 0,
    };
  }

  if (!lastAccepted) {
    return {
      accepted: true,
      distanceFromLastMeters: 0,
      elapsedSeconds: 0,
    };
  }

  const distance = haversineMeters(
    lastAccepted.latitude,
    lastAccepted.longitude,
    sample.latitude,
    sample.longitude,
  );
  const sampleMs = sample.recordedAt ? Date.parse(sample.recordedAt) : Date.now();
  const lastMs = Date.parse(lastAccepted.recordedAt);
  const elapsedSeconds = Math.max(0, (sampleMs - lastMs) / 1000);

  if (
    force ||
    elapsedSeconds >= config.minIntervalSeconds ||
    distance >= config.minDistanceMeters
  ) {
    return {
      accepted: true,
      distanceFromLastMeters: distance,
      elapsedSeconds,
    };
  }

  return {
    accepted: false,
    reason: 'below_threshold',
    distanceFromLastMeters: distance,
    elapsedSeconds,
  };
}

export function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters <= 0) {
    return '0 m';
  }
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }
  return `${(meters / 1000).toFixed(2)} km`;
}

export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  return [hours, minutes, seconds]
    .map((unit) => String(unit).padStart(2, '0'))
    .join(':');
}
