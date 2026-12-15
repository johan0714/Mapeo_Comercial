import { db } from '@/db/database';
import type {
  LocalTrackPointRecord,
  LocalTrackRecord,
  OutboxOperation,
} from '@/types/offline';
import type { Track, TrackPoint, TrackStatus } from '@/types/track';
import { generateUuid } from '@/utils/id';

function mapLocalPoint(record: LocalTrackPointRecord): TrackPoint {
  return {
    id: record.id,
    trackId: record.trackId,
    latitude: record.latitude,
    longitude: record.longitude,
    accuracy: record.accuracy,
    speed: record.speed,
    altitude: record.altitude,
    heading: record.heading,
    recordedAt: record.recordedAt,
    syncStatus: record.syncStatus,
  };
}

function mapLocalTrack(
  record: LocalTrackRecord,
  points: LocalTrackPointRecord[],
): Track {
  return {
    id: record.id,
    mode: record.mode,
    status: record.status,
    startedAt: record.startedAt,
    endedAt: record.endedAt,
    durationSeconds: record.durationSeconds ?? 0,
    distanceMeters: record.distanceMeters,
    pointCount: record.pointCount,
    color: record.color ?? null,
    notes: record.notes ?? '',
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    syncStatus: record.syncStatus,
    points: points
      .sort((a, b) => a.recordedAt.localeCompare(b.recordedAt))
      .map(mapLocalPoint),
  };
}

export async function listTracksWithPointsOffline(): Promise<Track[]> {
  const [trackRecords, allPoints] = await Promise.all([
    db.tracks.orderBy('startedAt').reverse().toArray(),
    db.trackPoints.orderBy('recordedAt').toArray(),
  ]);

  const pointsByTrack = new Map<string, LocalTrackPointRecord[]>();
  for (const pt of allPoints) {
    const group = pointsByTrack.get(pt.trackId) ?? [];
    group.push(pt);
    pointsByTrack.set(pt.trackId, group);
  }

  return trackRecords.map((record) =>
    mapLocalTrack(record, pointsByTrack.get(record.id) ?? []),
  );
}

export async function createTrackOffline(track: Track): Promise<Track> {
  const localRecord: LocalTrackRecord = {
    id: track.id,
    mode: track.mode,
    status: track.status,
    startedAt: track.startedAt,
    endedAt: track.endedAt,
    durationSeconds: track.durationSeconds,
    distanceMeters: track.distanceMeters,
    pointCount: track.pointCount,
    color: track.color,
    notes: track.notes,
    createdAt: track.createdAt,
    updatedAt: track.updatedAt,
    syncStatus: 'pending',
  };

  const outboxEntry: OutboxOperation = {
    operationId: generateUuid(),
    entityType: 'track',
    entityId: track.id,
    action: 'create',
    payload: {
      id: track.id,
      mode: track.mode,
      status: track.status,
      startedAt: track.startedAt,
      color: track.color,
      notes: track.notes,
      createdAt: track.createdAt,
    },
    status: 'pending',
    attempts: 0,
    lastError: null,
    createdAt: track.createdAt,
    updatedAt: track.updatedAt,
  };

  await db.transaction(
    'rw',
    [db.tracks, db.outboxOperations, db.syncLogs],
    async () => {
      await db.tracks.put(localRecord);
      await db.outboxOperations.put(outboxEntry);
      await db.syncLogs.add({
        level: 'info',
        event: 'track_started_offline',
        details: `Recorrido GPS (${track.mode}) iniciado y respaldado en IndexedDB.`,
        createdAt: track.createdAt,
      });
    },
  );

  return mapLocalTrack(localRecord, []);
}

export async function appendTrackPointOffline(
  point: TrackPoint,
  updatedDistanceMeters: number,
  updatedPointCount: number,
  updatedDurationSeconds: number,
): Promise<void> {
  const now = new Date().toISOString();
  const localPoint: LocalTrackPointRecord = {
    id: point.id,
    trackId: point.trackId,
    latitude: point.latitude,
    longitude: point.longitude,
    accuracy: point.accuracy,
    speed: point.speed,
    altitude: point.altitude,
    heading: point.heading,
    recordedAt: point.recordedAt,
    syncStatus: 'pending',
  };

  const outboxEntry: OutboxOperation = {
    operationId: generateUuid(),
    entityType: 'track_point',
    entityId: point.id,
    action: 'create',
    payload: {
      id: point.id,
      trackId: point.trackId,
      latitude: point.latitude,
      longitude: point.longitude,
      accuracy: point.accuracy,
      speed: point.speed,
      altitude: point.altitude,
      heading: point.heading,
      recordedAt: point.recordedAt,
    },
    status: 'pending',
    attempts: 0,
    lastError: null,
    createdAt: now,
    updatedAt: now,
  };

  await db.transaction(
    'rw',
    [db.tracks, db.trackPoints, db.outboxOperations],
    async () => {
      await db.trackPoints.put(localPoint);
      await db.tracks.update(point.trackId, {
        distanceMeters: updatedDistanceMeters,
        pointCount: updatedPointCount,
        durationSeconds: updatedDurationSeconds,
        updatedAt: now,
        syncStatus: 'pending',
      });
      await db.outboxOperations.put(outboxEntry);
    },
  );
}

export async function updateTrackColorOffline(
  trackId: string,
  color: string | null,
): Promise<void> {
  const now = new Date().toISOString();
  const outboxEntry: OutboxOperation = {
    operationId: generateUuid(),
    entityType: 'track',
    entityId: trackId,
    action: 'update',
    payload: { color },
    status: 'pending',
    attempts: 0,
    lastError: null,
    createdAt: now,
    updatedAt: now,
  };

  await db.transaction('rw', [db.tracks, db.outboxOperations], async () => {
    await db.tracks.update(trackId, {
      color,
      updatedAt: now,
      syncStatus: 'pending',
    });
    await db.outboxOperations.put(outboxEntry);
  });
}

export async function updateTrackLifecycleOffline(params: {
  trackId: string;
  status: TrackStatus;
  endedAt: string | null;
  durationSeconds: number;
  distanceMeters: number;
  notes?: string;
}): Promise<void> {
  const now = new Date().toISOString();
  const outboxEntry: OutboxOperation = {
    operationId: generateUuid(),
    entityType: 'track',
    entityId: params.trackId,
    action: 'update',
    payload: {
      status: params.status,
      endedAt: params.endedAt,
      durationSeconds: params.durationSeconds,
      distanceMeters: params.distanceMeters,
      ...(params.notes !== undefined ? { notes: params.notes } : {}),
    },
    status: 'pending',
    attempts: 0,
    lastError: null,
    createdAt: now,
    updatedAt: now,
  };

  await db.transaction(
    'rw',
    [db.tracks, db.outboxOperations, db.syncLogs],
    async () => {
      await db.tracks.update(params.trackId, {
        status: params.status,
        endedAt: params.endedAt,
        durationSeconds: params.durationSeconds,
        distanceMeters: params.distanceMeters,
        ...(params.notes !== undefined ? { notes: params.notes } : {}),
        updatedAt: now,
        syncStatus: 'pending',
      });
      await db.outboxOperations.put(outboxEntry);
      if (params.status === 'completed') {
        await db.syncLogs.add({
          level: 'info',
          event: 'track_completed_offline',
          details: `Recorrido finalizado (${Math.round(params.distanceMeters)} m) y encolado en Outbox.`,
          createdAt: now,
        });
      }
    },
  );
}
