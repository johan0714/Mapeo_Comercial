import { db } from '@/db/database';
import {
  isApiSyncConfigured,
  postSyncBatch,
  uploadBusinessPhotoApi,
} from '@/services/apiClient';
import type { OutboxOperation } from '@/types/offline';

export interface SyncRunSummary {
  syncedCount: number;
  conflictCount: number;
  failedCount: number;
  skippedReason: string | null;
}

let isSyncInFlight = false;

async function markEntitySynced(
  op: OutboxOperation,
  serverVersion: number | null,
): Promise<void> {
  if (op.entityType === 'business') {
    const updates: { syncStatus: 'synced'; version?: number } = {
      syncStatus: 'synced',
    };
    if (serverVersion !== null) {
      updates.version = serverVersion;
    }
    await db.businesses.update(op.entityId, updates);
    return;
  }

  if (op.entityType === 'visit') {
    await db.visits.update(op.entityId, { syncStatus: 'synced' });
    return;
  }

  if (op.entityType === 'track') {
    await db.tracks.update(op.entityId, { syncStatus: 'synced' });
    return;
  }

  if (op.entityType === 'track_point') {
    await db.trackPoints.update(op.entityId, { syncStatus: 'synced' });
  }
}

export async function syncPendingOperations(): Promise<SyncRunSummary> {
  if (isSyncInFlight) {
    return {
      syncedCount: 0,
      conflictCount: 0,
      failedCount: 0,
      skippedReason: 'Sincronización ya en progreso.',
    };
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {
      syncedCount: 0,
      conflictCount: 0,
      failedCount: 0,
      skippedReason: 'Sin conexión a internet.',
    };
  }

  if (!isApiSyncConfigured()) {
    return {
      syncedCount: 0,
      conflictCount: 0,
      failedCount: 0,
      skippedReason:
        'Configura VITE_API_BASE_URL y VITE_API_AUTH_TOKEN en frontend/.env para sincronizar.',
    };
  }

  isSyncInFlight = true;
  let syncedCount = 0;
  let conflictCount = 0;
  let failedCount = 0;

  try {
    const queued = await db.outboxOperations.orderBy('createdAt').toArray();
    if (queued.length === 0) {
      return {
        syncedCount: 0,
        conflictCount: 0,
        failedCount: 0,
        skippedReason: null,
      };
    }

    const jsonOps = queued.filter((op) => op.entityType !== 'business_photo');
    const photoOps = queued.filter((op) => op.entityType === 'business_photo');

    // 1. Sincroniza operaciones JSON (establecimientos, visitas, recorridos y puntos GPS)
    if (jsonOps.length > 0) {
      const response = await postSyncBatch(jsonOps);
      const opById = new Map(jsonOps.map((op) => [op.operationId, op]));
      const now = new Date().toISOString();

      await db.transaction(
        'rw',
        [
          db.businesses,
          db.visits,
          db.tracks,
          db.trackPoints,
          db.outboxOperations,
          db.syncLogs,
        ],
        async () => {
          for (const receipt of response.results) {
            const op = opById.get(receipt.operation_id);
            if (!op) {
              continue;
            }

            if (
              receipt.status === 'applied' ||
              receipt.status === 'duplicate' ||
              receipt.status === 'conflict_resolved'
            ) {
              await markEntitySynced(op, receipt.server_version);
              await db.outboxOperations.delete(op.operationId);
              syncedCount += 1;
              if (receipt.status === 'conflict_resolved') {
                conflictCount += 1;
              }
            } else {
              failedCount += 1;
              await db.outboxOperations.update(op.operationId, {
                status: 'failed',
                attempts: op.attempts + 1,
                lastError: receipt.message,
                updatedAt: now,
              });
            }
          }
        },
      );
    }

    // 2. Sincroniza fotografías como multipart/form-data (archivos fuera de MySQL)
    for (const photoOp of photoOps) {
      const photoRecord = await db.businessPhotos.get(photoOp.entityId);
      if (!photoRecord) {
        await db.outboxOperations.delete(photoOp.operationId);
        continue;
      }

      try {
        const uploaded = await uploadBusinessPhotoApi({
          businessId: photoRecord.businessId,
          photoId: photoRecord.id,
          fileName: photoRecord.fileName,
          blob: photoRecord.blob,
          operationId: photoOp.operationId,
        });

        await db.transaction(
          'rw',
          [db.businessPhotos, db.outboxOperations],
          async () => {
            await db.businessPhotos.update(photoRecord.id, {
              syncStatus: 'synced',
              remotePath: uploaded.file_path,
            });
            await db.outboxOperations.delete(photoOp.operationId);
          },
        );
        syncedCount += 1;
      } catch (error) {
        failedCount += 1;
        const message =
          error instanceof Error ? error.message : 'Error al subir fotografía.';
        await db.outboxOperations.update(photoOp.operationId, {
          status: 'failed',
          attempts: photoOp.attempts + 1,
          lastError: message,
          updatedAt: new Date().toISOString(),
        });
      }
    }

    await db.syncLogs.add({
      level: failedCount > 0 ? 'warning' : 'info',
      event: 'sync_completed',
      details: `Sincronización completada: ${syncedCount} confirmada(s), ${conflictCount} conflicto(s) resuelto(s), ${failedCount} con error.`,
      createdAt: new Date().toISOString(),
    });

    return {
      syncedCount,
      conflictCount,
      failedCount,
      skippedReason: null,
    };
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : 'No se pudo conectar con el servidor de sincronización.';
    await db.syncLogs.add({
      level: 'error',
      event: 'sync_failed',
      details: message,
      createdAt: new Date().toISOString(),
    });
    throw error;
  } finally {
    isSyncInFlight = false;
  }
}
