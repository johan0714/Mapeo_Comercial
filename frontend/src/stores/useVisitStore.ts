import { create } from 'zustand';
import {
  listAllVisitsOffline,
  saveNewVisitOffline,
} from '@/features/visits/visitRepository';
import { useOfflineStore } from '@/stores/useOfflineStore';
import type { Visit, VisitInput } from '@/types/visit';
import { generateUuid } from '@/utils/id';

interface VisitStoreState {
  visits: Visit[];
  isHydrated: boolean;
  activeVisitBusinessId: string | null;

  hydrateVisitsFromDb: () => Promise<void>;
  registerVisit: (input: VisitInput, businessName: string) => Promise<Visit>;
  openVisitForm: (businessId: string) => void;
  closeVisitForm: () => void;
}

export const useVisitStore = create<VisitStoreState>((set) => ({
  visits: [],
  isHydrated: false,
  activeVisitBusinessId: null,

  hydrateVisitsFromDb: async () => {
    const stored = await listAllVisitsOffline();
    set({
      visits: stored,
      isHydrated: true,
    });
  },

  registerVisit: async (input, businessName) => {
    const now = new Date().toISOString();
    const visit: Visit = {
      id: generateUuid(),
      businessId: input.businessId,
      trackId: input.trackId ?? null,
      visitedAt: input.visitedAt,
      latitude: input.latitude,
      longitude: input.longitude,
      notes: input.notes,
      createdAt: now,
      updatedAt: now,
      syncStatus: 'pending',
    };

    const persisted = await saveNewVisitOffline(visit, businessName);
    set((state) => ({
      visits: [persisted, ...state.visits].sort((a, b) =>
        b.visitedAt.localeCompare(a.visitedAt),
      ),
      activeVisitBusinessId: null,
    }));
    await useOfflineStore.getState().refreshOfflineState();
    return persisted;
  },

  openVisitForm: (businessId) => set({ activeVisitBusinessId: businessId }),

  closeVisitForm: () => set({ activeVisitBusinessId: null }),
}));

export function getVisitsForBusiness(visits: Visit[], businessId: string): Visit[] {
  return visits.filter((visit) => visit.businessId === businessId);
}
