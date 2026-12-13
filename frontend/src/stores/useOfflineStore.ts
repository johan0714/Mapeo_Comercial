import { create } from 'zustand';
import {
  getOutboxSummary,
  listOutboxOperations,
  listRecentSyncLogs,
} from '@/features/offline/outboxRepository';
import { syncPendingOperations } from '@/features/sync/syncEngine';
import type {
  OutboxOperation,
  OutboxSummary,
  SyncLogEntry,
} from '@/types/offline';

interface OfflineStoreState {
  summary: OutboxSummary;
  operations: OutboxOperation[];
  syncLogs: SyncLogEntry[];
  isOutboxOpen: boolean;
  isRefreshing: boolean;
  isSyncing: boolean;
  lastSyncAt: string | null;
  lastSyncMessage: string | null;
  storageError: string | null;

  refreshOfflineState: () => Promise<void>;
  syncNow: (onAfterSync?: () => Promise<void>) => Promise<void>;
  setOutboxOpen: (open: boolean) => void;
  clearStorageError: () => void;
}

const EMPTY_SUMMARY: OutboxSummary = {
  pendingCount: 0,
  failedCount: 0,
  totalCount: 0,
};

export const useOfflineStore = create<OfflineStoreState>((set, get) => ({
  summary: EMPTY_SUMMARY,
  operations: [],
  syncLogs: [],
  isOutboxOpen: false,
  isRefreshing: false,
  isSyncing: false,
  lastSyncAt: null,
  lastSyncMessage: null,
  storageError: null,

  refreshOfflineState: async () => {
    set({ isRefreshing: true });
    try {
      const [summary, operations, syncLogs] = await Promise.all([
        getOutboxSummary(),
        listOutboxOperations(),
        listRecentSyncLogs(20),
      ]);
      set({
        summary,
        operations,
        syncLogs,
        isRefreshing: false,
        storageError: null,
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'No se pudo consultar la cola offline en IndexedDB.';
      set({
        isRefreshing: false,
        storageError: message,
      });
    }
  },

  syncNow: async (onAfterSync) => {
    if (get().isSyncing) {
      return;
    }

    set({ isSyncing: true, lastSyncMessage: null });
    try {
      const result = await syncPendingOperations();
      if (result.skippedReason) {
        set({
          isSyncing: false,
          lastSyncMessage: result.skippedReason,
        });
      } else {
        const now = new Date().toISOString();
        const parts: string[] = [];
        if (result.syncedCount > 0) {
          parts.push(`Subidas: ${result.syncedCount}`);
        }
        parts.push(
          `En nube: ${result.pulledBusinesses} negocio(s) · ${result.pulledTracks} recorrido(s)`,
        );
        if (result.conflictCount > 0) {
          parts.push(`Conflictos resueltos: ${result.conflictCount}`);
        }
        if (result.failedCount > 0) {
          parts.push(`Errores: ${result.failedCount}`);
        }

        set({
          isSyncing: false,
          lastSyncAt: now,
          lastSyncMessage: parts.join(' · '),
        });
      }
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Error al sincronizar con el backend.';
      set({
        isSyncing: false,
        lastSyncMessage: message,
      });
    } finally {
      await get().refreshOfflineState();
      if (onAfterSync) {
        await onAfterSync();
      }
    }
  },

  setOutboxOpen: (open) => set({ isOutboxOpen: open }),

  clearStorageError: () => set({ storageError: null }),
}));
