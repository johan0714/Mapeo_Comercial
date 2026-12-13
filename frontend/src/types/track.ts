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

export interface Track {
  id: string;
  mode: TrackMode;
  status: TrackStatus;
  startedAt: string;
  endedAt: string | null;
  durationSeconds: number;
  distanceMeters: number;
  pointCount: number;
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
