import { db } from '@/db/database';
import type { LocalVisitRecord, OutboxOperation } from '@/types/offline';
import type { Visit } from '@/types/visit';
import { generateUuid } from '@/utils/id';

function mapLocalToVisit(record: LocalVisitRecord): Visit {
  return {
    id: record.id,
    businessId: record.businessId,
    trackId: record.trackId,
    visitedAt: record.visitedAt,
    latitude: record.latitude,
    longitude: record.longitude,
    notes: record.notes,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    syncStatus: record.syncStatus,
  };
}

export async function listAllVisitsOffline(): Promise<Visit[]> {
  const records = await db.visits.orderBy('visitedAt').reverse().toArray();
  return records.map(mapLocalToVisit);
}

export async function listVisitsByBusinessOffline(
  businessId: string,
): Promise<Visit[]> {
  const records = await db.visits
    .where('businessId')
    .equals(businessId)
    .toArray();
  return records
    .sort((a, b) => b.visitedAt.localeCompare(a.visitedAt))
    .map(mapLocalToVisit);
}

export async function saveNewVisitOffline(
  visit: Visit,
  businessName: string,
): Promise<Visit> {
  const localRecord: LocalVisitRecord = {
    id: visit.id,
    businessId: visit.businessId,
    trackId: visit.trackId,
    visitedAt: visit.visitedAt,
    latitude: visit.latitude,
    longitude: visit.longitude,
    notes: visit.notes,
    createdAt: visit.createdAt,
    updatedAt: visit.updatedAt,
    syncStatus: 'pending',
  };

  const outboxEntry: OutboxOperation = {
    operationId: generateUuid(),
    entityType: 'visit',
    entityId: visit.id,
    action: 'create',
    payload: {
      id: visit.id,
      businessId: visit.businessId,
      trackId: visit.trackId,
      visitedAt: visit.visitedAt,
      latitude: visit.latitude,
      longitude: visit.longitude,
      notes: visit.notes,
      createdAt: visit.createdAt,
    },
    status: 'pending',
    attempts: 0,
    lastError: null,
    createdAt: visit.createdAt,
    updatedAt: visit.updatedAt,
  };

  await db.transaction(
    'rw',
    [db.visits, db.outboxOperations, db.syncLogs],
    async () => {
      await db.visits.put(localRecord);
      await db.outboxOperations.put(outboxEntry);
      await db.syncLogs.add({
        level: 'info',
        event: 'visit_created_offline',
        details: `Visita registrada en "${businessName}" y encolada en Outbox.`,
        createdAt: visit.createdAt,
      });
    },
  );

  return mapLocalToVisit(localRecord);
}
