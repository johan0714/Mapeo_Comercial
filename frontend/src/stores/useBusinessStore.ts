import { create } from 'zustand';
import {
  listBusinessesWithPhotos,
  saveNewBusinessOffline,
  saveUpdatedBusinessOffline,
  softDeleteBusinessOffline,
} from '@/features/offline/businessRepository';
import { useOfflineStore } from '@/stores/useOfflineStore';
import {
  EMPTY_STATUS_COUNTS,
  type Business,
  type BusinessInput,
  type BusinessStatusCounts,
  type BusinessStatusFilter,
  type LocationSource,
} from '@/types/business';
import { generateUuid } from '@/utils/id';

export interface DraftLocation {
  lat: number;
  lng: number;
  source: LocationSource;
}

interface BusinessStoreState {
  businesses: Business[];
  isHydrated: boolean;
  isLoading: boolean;
  persistenceError: string | null;
  selectedBusinessId: string | null;
  isListOpen: boolean;
  searchQuery: string;
  formMode: 'closed' | 'create' | 'edit';
  editingBusinessId: string | null;
  isPickingLocation: boolean;
  draftLocation: DraftLocation | null;

  hydrateFromDb: () => Promise<void>;
  createBusiness: (input: BusinessInput) => Promise<Business>;
  updateBusiness: (id: string, input: BusinessInput) => Promise<Business | null>;
  softDeleteBusiness: (id: string) => Promise<void>;
  clearPersistenceError: () => void;
  selectBusiness: (id: string | null) => void;
  setListOpen: (open: boolean) => void;
  setSearchQuery: (query: string) => void;
  openCreateForm: (initialLocation?: DraftLocation | null) => void;
  openEditForm: (id: string) => void;
  closeForm: () => void;
  startLocationPick: () => void;
  confirmLocationPick: (lat: number, lng: number) => void;
  cancelLocationPick: () => void;
  setDraftLocation: (location: DraftLocation | null) => void;
}

export const useBusinessStore = create<BusinessStoreState>((set, get) => ({
  businesses: [],
  isHydrated: false,
  isLoading: false,
  persistenceError: null,
  selectedBusinessId: null,
  isListOpen: false,
  searchQuery: '',
  formMode: 'closed',
  editingBusinessId: null,
  isPickingLocation: false,
  draftLocation: null,

  hydrateFromDb: async () => {
    if (get().isLoading) {
      return;
    }

    set({ isLoading: true, persistenceError: null });
    try {
      const storedBusinesses = await listBusinessesWithPhotos();
      set({
        businesses: storedBusinesses,
        isHydrated: true,
        isLoading: false,
      });
      await useOfflineStore.getState().refreshOfflineState();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'No se pudieron cargar los datos guardados en IndexedDB.';
      set({
        isHydrated: true,
        isLoading: false,
        persistenceError: message,
      });
    }
  },

  createBusiness: async (input) => {
    const now = new Date().toISOString();
    const candidate: Business = {
      id: generateUuid(),
      ...input,
      version: 1,
      syncStatus: 'pending',
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };

    try {
      const persisted = await saveNewBusinessOffline(candidate);
      set((state) => ({
        businesses: [persisted, ...state.businesses],
        selectedBusinessId: persisted.id,
        formMode: 'closed',
        editingBusinessId: null,
        isPickingLocation: false,
        draftLocation: null,
        persistenceError: null,
      }));
      await useOfflineStore.getState().refreshOfflineState();
      return persisted;
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'No se pudo guardar el establecimiento en IndexedDB.';
      set({ persistenceError: message });
      throw error;
    }
  },

  updateBusiness: async (id, input) => {
    const existing = get().businesses.find((item) => item.id === id && !item.deletedAt);
    if (!existing) {
      return null;
    }

    const previousPhotoIds = existing.photos.map((photo) => photo.id);
    const candidate: Business = {
      ...existing,
      ...input,
      syncStatus: 'pending',
      updatedAt: new Date().toISOString(),
    };

    try {
      const persisted = await saveUpdatedBusinessOffline(candidate, previousPhotoIds);
      set((state) => ({
        businesses: state.businesses.map((item) => (item.id === id ? persisted : item)),
        selectedBusinessId: persisted.id,
        formMode: 'closed',
        editingBusinessId: null,
        isPickingLocation: false,
        draftLocation: null,
        persistenceError: null,
      }));
      await useOfflineStore.getState().refreshOfflineState();
      return persisted;
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'No se pudieron guardar los cambios en IndexedDB.';
      set({ persistenceError: message });
      throw error;
    }
  },

  softDeleteBusiness: async (id) => {
    const now = new Date().toISOString();
    try {
      await softDeleteBusinessOffline(id, now);
      set((state) => ({
        businesses: state.businesses.map((item) =>
          item.id === id
            ? {
                ...item,
                deletedAt: now,
                updatedAt: now,
                syncStatus: 'pending',
                version: (item.version ?? 1) + 1,
              }
            : item,
        ),
        selectedBusinessId:
          state.selectedBusinessId === id ? null : state.selectedBusinessId,
        formMode: state.editingBusinessId === id ? 'closed' : state.formMode,
        editingBusinessId:
          state.editingBusinessId === id ? null : state.editingBusinessId,
        persistenceError: null,
      }));
      await useOfflineStore.getState().refreshOfflineState();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'No se pudo registrar el borrado lógico en IndexedDB.';
      set({ persistenceError: message });
      throw error;
    }
  },

  clearPersistenceError: () => set({ persistenceError: null }),

  selectBusiness: (id) =>
    set({
      selectedBusinessId: id,
      formMode: 'closed',
      editingBusinessId: null,
      isPickingLocation: false,
    }),

  setListOpen: (open) => set({ isListOpen: open }),

  setSearchQuery: (query) => set({ searchQuery: query }),

  openCreateForm: (initialLocation = null) =>
    set({
      formMode: 'create',
      editingBusinessId: null,
      selectedBusinessId: null,
      isPickingLocation: false,
      draftLocation: initialLocation,
    }),

  openEditForm: (id) => {
    const target = get().businesses.find((item) => item.id === id && !item.deletedAt);
    if (!target) {
      return;
    }

    set({
      formMode: 'edit',
      editingBusinessId: id,
      selectedBusinessId: null,
      isPickingLocation: false,
      draftLocation: {
        lat: target.latitude,
        lng: target.longitude,
        source: target.locationSource,
      },
    });
  },

  closeForm: () =>
    set({
      formMode: 'closed',
      editingBusinessId: null,
      isPickingLocation: false,
      draftLocation: null,
    }),

  startLocationPick: () =>
    set({
      isPickingLocation: true,
      selectedBusinessId: null,
      isListOpen: false,
    }),

  confirmLocationPick: (lat, lng) =>
    set((state) => ({
      isPickingLocation: false,
      formMode: state.formMode === 'closed' ? 'create' : state.formMode,
      draftLocation: {
        lat: Number(lat.toFixed(6)),
        lng: Number(lng.toFixed(6)),
        source: 'manual',
      },
    })),

  cancelLocationPick: () =>
    set({
      isPickingLocation: false,
    }),

  setDraftLocation: (location) => set({ draftLocation: location }),
}));

export function getActiveBusinesses(businesses: Business[]): Business[] {
  return businesses.filter((business) => business.deletedAt === null);
}

export function getBusinessStatusCounts(businesses: Business[]): BusinessStatusCounts {
  const counts: BusinessStatusCounts = { ...EMPTY_STATUS_COUNTS };
  for (const business of businesses) {
    if (business.deletedAt === null) {
      counts[business.status] += 1;
    }
  }
  return counts;
}

export function filterBusinesses(
  businesses: Business[],
  statusFilter: BusinessStatusFilter,
  searchQuery = '',
): Business[] {
  const normalizedQuery = searchQuery.trim().toLowerCase();

  return businesses.filter((business) => {
    if (business.deletedAt !== null) {
      return false;
    }
    if (statusFilter !== 'all' && business.status !== statusFilter) {
      return false;
    }
    if (!normalizedQuery) {
      return true;
    }

    return (
      business.name.toLowerCase().includes(normalizedQuery) ||
      business.category.toLowerCase().includes(normalizedQuery) ||
      business.address.toLowerCase().includes(normalizedQuery) ||
      business.phone.toLowerCase().includes(normalizedQuery)
    );
  });
}
