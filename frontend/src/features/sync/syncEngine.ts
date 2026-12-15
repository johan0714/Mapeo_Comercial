import { db, type LocalBusinessRecord } from '@/db/database';
import {
  fetchBusinessesApi,
  fetchTracksWithPointsApi,
  fetchVisitsApi,
  isApiSyncConfigured,
  postSyncBatch,
  uploadBusinessPhotoApi,
} from '@/services/apiClient';
import type {
  LocalTrackPointRecord,
  LocalTrackRecord,
  LocalVisitRecord,
  OutboxOperation,
} from '@/types/offline';

export interface SyncRunSummary {
  syncedCount: number;
  conflictCount: number;
  failedCount: number;
  pulledBusinesses: number;
  pulledVisits: number;
  pulledTracks: number;
  skippedReason: string | null;
}

const SYNC_BATCH_SIZE = 100;

let isSyncInFlight = false;

function getOperationPriority(op: OutboxOperation): number {
  if (op.action === 'create' && (op.entityType === 'business' || op.entityType === 'track')) {
    return 1;
  }
  if (op.entityType === 'track_point') {
    return 2;
  }
  if (op.entityType === 'visit') {
    return 3;
  }
  return 4;
}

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

/**
 * Descarga establecimientos, visitas y recorridos GPS desde el backend y los
 * fusiona en IndexedDB sin sobrescribir cambios locales aún pendientes de subir.
 */
async function pullServerDataIntoLocalDb(): Promise<{
  pulledBusinesses: number;
  pulledVisits: number;
  pulledTracks: number;
}> {
  const [remoteBusinesses, remoteVisits, remoteTracks] = await Promise.all([
    fetchBusinessesApi(),
    fetchVisitsApi(),
    fetchTracksWithPointsApi(),
  ]);

  let pulledBusinesses = 0;
  let pulledVisits = 0;
  let pulledTracks = 0;

  await db.transaction(
    'rw',
    [
      db.businesses,
      db.visits,
      db.tracks,
      db.trackPoints,
      db.outboxOperations,
    ],
    async () => {
      const remainingOutbox = await db.outboxOperations.toArray();
      const pendingBusinessIds = new Set(
        remainingOutbox
          .filter((op) => op.entityType === 'business')
          .map((op) => op.entityId),
      );
      const pendingVisitIds = new Set(
        remainingOutbox
          .filter((op) => op.entityType === 'visit')
          .map((op) => op.entityId),
      );
      const pendingTrackIds = new Set(
        remainingOutbox
          .filter((op) => op.entityType === 'track')
          .map((op) => op.entityId),
      );

      for (const remote of remoteBusinesses) {
        if (pendingBusinessIds.has(remote.id)) {
          continue;
        }
        const record: LocalBusinessRecord = {
          id: remote.id,
          name: remote.name,
          category: remote.category,
          address: remote.address ?? '',
          phone: remote.phone ?? '',
          description: remote.description ?? '',
          latitude: Number(remote.latitude),
          longitude: Number(remote.longitude),
          locationSource: remote.location_source,
          status: remote.status,
          version: remote.version ?? 1,
          syncStatus: 'synced',
          createdAt: remote.created_at,
          updatedAt: remote.updated_at,
          deletedAt: remote.deleted_at ?? null,
        };
        await db.businesses.put(record);
        pulledBusinesses += 1;
      }

      for (const remote of remoteVisits) {
        if (pendingVisitIds.has(remote.id) || remote.deleted_at) {
          continue;
        }
        const record: LocalVisitRecord = {
          id: remote.id,
          businessId: remote.business_id,
          trackId: remote.track_id ?? null,
          visitedAt: remote.visited_at,
          latitude: remote.latitude ?? null,
          longitude: remote.longitude ?? null,
          notes: remote.notes ?? '',
          createdAt: remote.created_at,
          updatedAt: remote.updated_at,
          syncStatus: 'synced',
        };
        await db.visits.put(record);
        pulledVisits += 1;
      }

      const pointsToPut: LocalTrackPointRecord[] = [];
      for (const remote of remoteTracks) {
        if (remote.deleted_at) {
          continue;
        }

        const existingLocal = await db.tracks.get(remote.id);
        const isLocallyRecording =
          existingLocal?.status === 'recording' ||
          existingLocal?.status === 'paused';

        if (!pendingTrackIds.has(remote.id) && !isLocallyRecording) {
          const record: LocalTrackRecord = {
            id: remote.id,
            mode: remote.mode,
            status: remote.status,
            startedAt: remote.started_at,
            endedAt: remote.ended_at ?? null,
            durationSeconds: remote.duration_seconds ?? 0,
            distanceMeters: Number(remote.distance_meters ?? 0),
            pointCount: remote.point_count ?? (remote.points?.length ?? 0),
            color: remote.color ?? null,
            notes: remote.notes ?? '',
            createdAt: remote.created_at,
            updatedAt: remote.updated_at,
            syncStatus: 'synced',
          };
          await db.tracks.put(record);
          pulledTracks += 1;
        }

        if (remote.points && remote.points.length > 0) {
          for (const pt of remote.points) {
            pointsToPut.push({
              id: pt.id,
              trackId: pt.track_id,
              latitude: Number(pt.latitude),
              longitude: Number(pt.longitude),
              accuracy: pt.accuracy_meters ?? null,
              speed: pt.speed_mps ?? null,
              altitude: pt.altitude_meters ?? null,
              heading: pt.heading_degrees ?? null,
              recordedAt: pt.recorded_at,
              syncStatus: 'synced',
            });
          }
        }
      }

      if (pointsToPut.length > 0) {
        await db.trackPoints.bulkPut(pointsToPut);
      }
    },
  );

  return { pulledBusinesses, pulledVisits, pulledTracks };
}

export async function syncPendingOperations(): Promise<SyncRunSummary> {
  if (isSyncInFlight) {
    return {
      syncedCount: 0,
      conflictCount: 0,
      failedCount: 0,
      pulledBusinesses: 0,
      pulledVisits: 0,
      pulledTracks: 0,
      skippedReason: 'Sincronización ya en progreso.',
    };
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {
      syncedCount: 0,
      conflictCount: 0,
      failedCount: 0,
      pulledBusinesses: 0,
      pulledVisits: 0,
      pulledTracks: 0,
      skippedReason: 'Sin conexión a internet.',
    };
  }

  if (!isApiSyncConfigured()) {
    return {
      syncedCount: 0,
      conflictCount: 0,
      failedCount: 0,
      pulledBusinesses: 0,
      pulledVisits: 0,
      pulledTracks: 0,
      skippedReason:
        'Configura VITE_API_BASE_URL y VITE_API_AUTH_TOKEN para sincronizar con la nube.',
    };
  }

  isSyncInFlight = true;
  let syncedCount = 0;
  let conflictCount = 0;
  let failedCount = 0;

  try {
    const queued = await db.outboxOperations.orderBy('createdAt').toArray();
    const jsonOps = queued
      .filter((op) => op.entityType !== 'business_photo')
      .sort((a, b) => {
        const prioDiff = getOperationPriority(a) - getOperationPriority(b);
        if (prioDiff !== 0) {
          return prioDiff;
        }
        return a.createdAt.localeCompare(b.createdAt);
      });
    const photoOps = queued.filter((op) => op.entityType === 'business_photo');

    // 1. PUSH: Sincroniza operaciones JSON en lotes de hasta 100 operaciones
    // (evita el límite de 500 ops del endpoint y timeouts en recorridos largos de campo)
    for (let offset = 0; offset < jsonOps.length; offset += SYNC_BATCH_SIZE) {
      const chunk = jsonOps.slice(offset, offset + SYNC_BATCH_SIZE);
      const response = await postSyncBatch(chunk);
      const opById = new Map(chunk.map((op) => [op.operationId, op]));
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

    // 2. PUSH: Sincroniza fotografías como multipart/form-data (archivos fuera de MySQL)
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

    // 3. PULL: Descarga desde la nube los datos registrados desde otros dispositivos (APK <-> Web)
    const { pulledBusinesses, pulledVisits, pulledTracks } =
      await pullServerDataIntoLocalDb();

    await db.syncLogs.add({
      level: failedCount > 0 ? 'warning' : 'info',
      event: 'sync_completed',
      details: `Sync bidireccional: ${syncedCount} subida(s), ${pulledBusinesses} negocio(s) · ${pulledVisits} visita(s) · ${pulledTracks} recorrido(s) en nube${
        conflictCount > 0 ? `, ${conflictCount} conflicto(s)` : ''
      }${failedCount > 0 ? `, ${failedCount} error(es)` : ''}.`,
      createdAt: new Date().toISOString(),
    });

    return {
      syncedCount,
      conflictCount,
      failedCount,
      pulledBusinesses,
      pulledVisits,
      pulledTracks,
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
