export type SyncStatus = 'pending' | 'synced' | 'failed';

export type OutboxEntityType =
  | 'business'
  | 'business_photo'
  | 'visit'
  | 'track'
  | 'track_point';

export type OutboxAction = 'create' | 'update' | 'delete' | 'upload_photo';

export type OutboxOperationStatus = 'pending' | 'syncing' | 'failed';

export interface OutboxOperation {
  operationId: string;
  entityType: OutboxEntityType;
  entityId: string;
  action: OutboxAction;
  payload: Record<string, unknown>;
  status: OutboxOperationStatus;
  attempts: number;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SyncLogEntry {
  id?: number;
  level: 'info' | 'warning' | 'error';
  event: string;
  details: string;
  createdAt: string;
}

export interface OutboxSummary {
  pendingCount: number;
  failedCount: number;
  totalCount: number;
}

export interface LocalVisitRecord {
  id: string;
  businessId: string;
  trackId: string | null;
  visitedAt: string;
  latitude: number | null;
  longitude: number | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
  syncStatus: SyncStatus;
}

export interface LocalTrackRecord {
  id: string;
  mode: 'manual' | 'automatic';
  status: 'recording' | 'paused' | 'completed';
  startedAt: string;
  endedAt: string | null;
  durationSeconds?: number;
  distanceMeters: number;
  pointCount: number;
  color?: string | null;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  syncStatus: SyncStatus;
}

/**
 * Los puntos GPS son inmutables (solo inserción, nunca edición) para garantizar
 * trazabilidad exacta de los recorridos y sincronización idempotente sin conflictos.
 */
export interface LocalTrackPointRecord {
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
