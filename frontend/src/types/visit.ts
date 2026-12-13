import type { SyncStatus } from '@/types/offline';

export interface Visit {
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

export interface VisitInput {
  businessId: string;
  trackId?: string | null;
  visitedAt: string;
  latitude: number | null;
  longitude: number | null;
  notes: string;
}
