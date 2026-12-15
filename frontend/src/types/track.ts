import type { SyncStatus } from '@/types/offline';

export type TrackMode = 'manual' | 'automatic';
export type TrackStatus = 'recording' | 'paused' | 'completed';

export interface TrackPoint {
  id: string;
  trackId: string;
  latitude: number;
  longitude: number;
  accuracy: number | null;
  speed: number | null;
  altitude: number | null;
  heading: number | null;
  recordedAt: string;
  syncStatus: SyncStatus;
}

export interface TrackColorPreset {
  hex: string;
  label: string;
  description: string;
}

export const DEFAULT_TRACK_COLOR = '#0064D9';

export const TRACK_COLOR_PRESETS: TrackColorPreset[] = [
  { hex: '#0064D9', label: 'Ruta general', description: 'Azul técnico estándar' },
  { hex: '#C62828', label: 'Prioritario', description: 'Tramo clave para enfocarse' },
  { hex: '#C86400', label: 'Por repasar', description: 'Pendiente de segunda visita' },
  { hex: '#107E3E', label: 'Cubierto', description: 'Zona ya trabajada' },
  { hex: '#6C47B8', label: 'Mayoristas', description: 'Corredor de distribuidores' },
  { hex: '#00838F', label: 'Alterno', description: 'Calles secundarias' },
];

export function resolveTrackColor(
  color: string | null | undefined,
  fallback: string = DEFAULT_TRACK_COLOR,
): string {
  if (color && /^#[0-9A-Fa-f]{6}$/.test(color)) {
    return color;
  }
  return fallback;
}

export interface Track {
  id: string;
  mode: TrackMode;
  status: TrackStatus;
  startedAt: string;
  endedAt: string | null;
  durationSeconds: number;
  distanceMeters: number;
  pointCount: number;
  color: string | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
  syncStatus: SyncStatus;
  points: TrackPoint[];
}

export interface GpsTrackingConfig {
  minIntervalSeconds: number;
  minDistanceMeters: number;
  maxAccuracyMeters: number;
}

export const DEFAULT_GPS_CONFIG: GpsTrackingConfig = {
  minIntervalSeconds: 10,
  minDistanceMeters: 15,
  maxAccuracyMeters: 50,
};

export interface GpsSampleInput {
  latitude: number;
  longitude: number;
  accuracy: number | null;
  speed: number | null;
  altitude: number | null;
  heading: number | null;
  recordedAt?: string;
}
