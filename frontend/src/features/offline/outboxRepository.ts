import { db } from '@/db/database';
import type {
  OutboxOperation,
  OutboxSummary,
  SyncLogEntry,
} from '@/types/offline';

export async function listOutboxOperations(): Promise<OutboxOperation[]> {
  return db.outboxOperations.orderBy('createdAt').reverse().toArray();
}

export async function getOutboxSummary(): Promise<OutboxSummary> {
  const [pendingCount, failedCount, totalCount] = await Promise.all([
    db.outboxOperations.where('status').equals('pending').count(),
    db.outboxOperations.where('status').equals('failed').count(),
    db.outboxOperations.count(),
  ]);

  return {
    pendingCount,
    failedCount,
    totalCount,
  };
}

export async function listRecentSyncLogs(limit = 20): Promise<SyncLogEntry[]> {
  return db.syncLogs.orderBy('id').reverse().limit(limit).toArray();
}
