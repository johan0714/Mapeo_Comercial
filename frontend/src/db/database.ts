import Dexie, { type EntityTable } from 'dexie';
import type { BusinessStatus, LocationSource } from '@/types/business';
import type {
  LocalTrackPointRecord,
  LocalTrackRecord,
  LocalVisitRecord,
  OutboxOperation,
  SyncLogEntry,
  SyncStatus,
} from '@/types/offline';

export interface LocalBusinessRecord {
  id: string;
  name: string;
  category: string;
  address: string;
  phone: string;
  description: string;
  latitude: number;
  longitude: number;
  locationSource: LocationSource;
  status: BusinessStatus;
  version: number;
  syncStatus: SyncStatus;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface LocalBusinessPhotoRecord {
  id: string;
  businessId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  blob: Blob;
  remotePath: string | null;
  syncStatus: SyncStatus;
  createdAt: string;
}

export class MapaMotoDatabase extends Dexie {
  businesses!: EntityTable<LocalBusinessRecord, 'id'>;
  businessPhotos!: EntityTable<LocalBusinessPhotoRecord, 'id'>;
  visits!: EntityTable<LocalVisitRecord, 'id'>;
  tracks!: EntityTable<LocalTrackRecord, 'id'>;
  trackPoints!: EntityTable<LocalTrackPointRecord, 'id'>;
  outboxOperations!: EntityTable<OutboxOperation, 'operationId'>;
  syncLogs!: EntityTable<SyncLogEntry, 'id'>;

  constructor() {
    super('mapa_moto_offline');

    this.version(1).stores({
      businesses: 'id, status, syncStatus, createdAt, updatedAt, deletedAt',
      businessPhotos: 'id, businessId, syncStatus, createdAt',
      visits: 'id, businessId, trackId, visitedAt, syncStatus',
      tracks: 'id, status, startedAt, syncStatus',
      trackPoints: 'id, trackId, recordedAt, [trackId+recordedAt], syncStatus',
      outboxOperations: 'operationId, status, entityType, entityId, createdAt',
      syncLogs: '++id, level, createdAt',
    });
  }
}

export const db = new MapaMotoDatabase();
