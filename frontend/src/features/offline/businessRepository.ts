import {
  db,
  type LocalBusinessPhotoRecord,
  type LocalBusinessRecord,
} from '@/db/database';
import type { Business, BusinessPhoto } from '@/types/business';
import type { OutboxOperation } from '@/types/offline';
import { generateUuid } from '@/utils/id';

// Caché de Object URLs para previsualización local sin duplicar memoria en navegador
const photoObjectUrlCache = new Map<string, string>();

function getOrCreateObjectUrl(photoId: string, blob: Blob): string {
  const existing = photoObjectUrlCache.get(photoId);
  if (existing) {
    return existing;
  }

  const created = URL.createObjectURL(blob);
  photoObjectUrlCache.set(photoId, created);
  return created;
}

function revokePhotoObjectUrl(photoId: string): void {
  const existing = photoObjectUrlCache.get(photoId);
  if (existing) {
    URL.revokeObjectURL(existing);
    photoObjectUrlCache.delete(photoId);
  }
}

async function resolvePhotoBlob(photo: BusinessPhoto): Promise<Blob> {
  if (photo.blob instanceof Blob) {
    return photo.blob;
  }

  const response = await fetch(photo.previewUrl);
  return response.blob();
}

function buildBusinessOutboxPayload(record: LocalBusinessRecord): Record<string, unknown> {
  return {
    id: record.id,
    name: record.name,
    category: record.category,
    address: record.address,
    phone: record.phone,
    description: record.description,
    latitude: record.latitude,
    longitude: record.longitude,
    locationSource: record.locationSource,
    status: record.status,
    version: record.version,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    deletedAt: record.deletedAt,
  };
}

function mapLocalToBusiness(
  record: LocalBusinessRecord,
  photoRecords: LocalBusinessPhotoRecord[],
): Business {
  return {
    id: record.id,
    name: record.name,
    category: record.category,
    address: record.address,
    phone: record.phone,
    description: record.description,
    latitude: record.latitude,
    longitude: record.longitude,
    locationSource: record.locationSource,
    status: record.status,
    version: record.version,
    syncStatus: record.syncStatus,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    deletedAt: record.deletedAt,
    photos: photoRecords.map((photo) => ({
      id: photo.id,
      fileName: photo.fileName,
      mimeType: photo.mimeType,
      sizeBytes: photo.sizeBytes,
      previewUrl: getOrCreateObjectUrl(photo.id, photo.blob),
      blob: photo.blob,
      remotePath: photo.remotePath,
      syncStatus: photo.syncStatus,
      createdAt: photo.createdAt,
    })),
  };
}

export async function listBusinessesWithPhotos(): Promise<Business[]> {
  const [records, allPhotos] = await Promise.all([
    db.businesses.orderBy('createdAt').reverse().toArray(),
    db.businessPhotos.orderBy('createdAt').toArray(),
  ]);

  const photosByBusiness = new Map<string, LocalBusinessPhotoRecord[]>();
  for (const photo of allPhotos) {
    const group = photosByBusiness.get(photo.businessId) ?? [];
    group.push(photo);
    photosByBusiness.set(photo.businessId, group);
  }

  return records.map((record) =>
    mapLocalToBusiness(record, photosByBusiness.get(record.id) ?? []),
  );
}

export async function saveNewBusinessOffline(business: Business): Promise<Business> {
  const now = business.updatedAt;
  const localRecord: LocalBusinessRecord = {
    id: business.id,
    name: business.name,
    category: business.category,
    address: business.address,
    phone: business.phone,
    description: business.description,
    latitude: business.latitude,
    longitude: business.longitude,
    locationSource: business.locationSource,
    status: business.status,
    version: 1,
    syncStatus: 'pending',
    createdAt: business.createdAt,
    updatedAt: business.updatedAt,
    deletedAt: null,
  };

  // Prepara los Blobs antes de abrir la transacción IndexedDB
  const photoRecords: LocalBusinessPhotoRecord[] = await Promise.all(
    business.photos.map(async (photo) => {
      const blob = await resolvePhotoBlob(photo);
      return {
        id: photo.id,
        businessId: business.id,
        fileName: photo.fileName,
        mimeType: photo.mimeType,
        sizeBytes: blob.size || photo.sizeBytes,
        blob,
        remotePath: photo.remotePath ?? null,
        syncStatus: 'pending',
        createdAt: photo.createdAt,
      };
    }),
  );

  const outboxEntries: OutboxOperation[] = [
    {
      operationId: generateUuid(),
      entityType: 'business',
      entityId: business.id,
      action: 'create',
      payload: buildBusinessOutboxPayload(localRecord),
      status: 'pending',
      attempts: 0,
      lastError: null,
      createdAt: now,
      updatedAt: now,
    },
    ...photoRecords.map<OutboxOperation>((photo) => ({
      operationId: generateUuid(),
      entityType: 'business_photo',
      entityId: photo.id,
      action: 'upload_photo',
      payload: {
        photoId: photo.id,
        businessId: photo.businessId,
        fileName: photo.fileName,
        mimeType: photo.mimeType,
        sizeBytes: photo.sizeBytes,
        createdAt: photo.createdAt,
      },
      status: 'pending',
      attempts: 0,
      lastError: null,
      createdAt: now,
      updatedAt: now,
    })),
  ];

  await db.transaction(
    'rw',
    [db.businesses, db.businessPhotos, db.outboxOperations, db.syncLogs],
    async () => {
      await db.businesses.put(localRecord);
      if (photoRecords.length > 0) {
        await db.businessPhotos.bulkPut(photoRecords);
      }
      await db.outboxOperations.bulkPut(outboxEntries);
      await db.syncLogs.add({
        level: 'info',
        event: 'business_created_offline',
        details: `Establecimiento "${business.name}" guardado localmente y encolado (${outboxEntries.length} operación/es).`,
        createdAt: now,
      });
    },
  );

  return mapLocalToBusiness(localRecord, photoRecords);
}

export async function saveUpdatedBusinessOffline(
  business: Business,
  previousPhotoIds: string[],
): Promise<Business> {
  const now = business.updatedAt;
  const nextVersion = (business.version ?? 1) + 1;

  const localRecord: LocalBusinessRecord = {
    id: business.id,
    name: business.name,
    category: business.category,
    address: business.address,
    phone: business.phone,
    description: business.description,
    latitude: business.latitude,
    longitude: business.longitude,
    locationSource: business.locationSource,
    status: business.status,
    version: nextVersion,
    syncStatus: 'pending',
    createdAt: business.createdAt,
    updatedAt: business.updatedAt,
    deletedAt: business.deletedAt,
  };

  const previousIdSet = new Set(previousPhotoIds);
  const currentIdSet = new Set(business.photos.map((photo) => photo.id));
  const removedPhotoIds = previousPhotoIds.filter((id) => !currentIdSet.has(id));

  const photoRecords: LocalBusinessPhotoRecord[] = await Promise.all(
    business.photos.map(async (photo) => {
      const blob = await resolvePhotoBlob(photo);
      const isNew = !previousIdSet.has(photo.id);
      return {
        id: photo.id,
        businessId: business.id,
        fileName: photo.fileName,
        mimeType: photo.mimeType,
        sizeBytes: blob.size || photo.sizeBytes,
        blob,
        remotePath: photo.remotePath ?? null,
        syncStatus: isNew ? 'pending' : (photo.syncStatus ?? 'pending'),
        createdAt: photo.createdAt,
      };
    }),
  );

  const newlyAddedPhotos = photoRecords.filter((photo) => !previousIdSet.has(photo.id));

  const outboxEntries: OutboxOperation[] = [
    {
      operationId: generateUuid(),
      entityType: 'business',
      entityId: business.id,
      action: 'update',
      payload: {
        ...buildBusinessOutboxPayload(localRecord),
        baseVersion: nextVersion - 1,
      },
      status: 'pending',
      attempts: 0,
      lastError: null,
      createdAt: now,
      updatedAt: now,
    },
    ...newlyAddedPhotos.map<OutboxOperation>((photo) => ({
      operationId: generateUuid(),
      entityType: 'business_photo',
      entityId: photo.id,
      action: 'upload_photo',
      payload: {
        photoId: photo.id,
        businessId: photo.businessId,
        fileName: photo.fileName,
        mimeType: photo.mimeType,
        sizeBytes: photo.sizeBytes,
        createdAt: photo.createdAt,
      },
      status: 'pending',
      attempts: 0,
      lastError: null,
      createdAt: now,
      updatedAt: now,
    })),
  ];

  await db.transaction(
    'rw',
    [db.businesses, db.businessPhotos, db.outboxOperations, db.syncLogs],
    async () => {
      await db.businesses.put(localRecord);
      if (removedPhotoIds.length > 0) {
        await db.businessPhotos.bulkDelete(removedPhotoIds);
      }
      if (photoRecords.length > 0) {
        await db.businessPhotos.bulkPut(photoRecords);
      }
      await db.outboxOperations.bulkPut(outboxEntries);
      await db.syncLogs.add({
        level: 'info',
        event: 'business_updated_offline',
        details: `Establecimiento "${business.name}" actualizado localmente (v${nextVersion}).`,
        createdAt: now,
      });
    },
  );

  for (const removedId of removedPhotoIds) {
    revokePhotoObjectUrl(removedId);
  }

  return mapLocalToBusiness(localRecord, photoRecords);
}

export async function softDeleteBusinessOffline(
  businessId: string,
  deletedAt: string,
): Promise<void> {
  const existing = await db.businesses.get(businessId);
  if (!existing) {
    return;
  }

  const nextVersion = existing.version + 1;
  const updatedRecord: LocalBusinessRecord = {
    ...existing,
    version: nextVersion,
    syncStatus: 'pending',
    updatedAt: deletedAt,
    deletedAt,
  };

  const outboxEntry: OutboxOperation = {
    operationId: generateUuid(),
    entityType: 'business',
    entityId: businessId,
    action: 'delete',
    payload: {
      id: businessId,
      deletedAt,
      updatedAt: deletedAt,
      version: nextVersion,
      baseVersion: existing.version,
    },
    status: 'pending',
    attempts: 0,
    lastError: null,
    createdAt: deletedAt,
    updatedAt: deletedAt,
  };

  await db.transaction(
    'rw',
    [db.businesses, db.outboxOperations, db.syncLogs],
    async () => {
      await db.businesses.put(updatedRecord);
      await db.outboxOperations.put(outboxEntry);
      await db.syncLogs.add({
        level: 'info',
        event: 'business_soft_deleted_offline',
        details: `Borrado lógico aplicado a "${existing.name}" y encolado en Outbox.`,
        createdAt: deletedAt,
      });
    },
  );
}
