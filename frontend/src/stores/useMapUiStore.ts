import { create } from 'zustand';
import type { BusinessStatusFilter } from '@/types/business';
import type {
  AppSection,
  Coordinates,
  GeolocationStatus,
  UserLocation,
} from '@/types/map';
import {
  BARRANCABERMEJA_CENTER,
  BARRANCABERMEJA_DEFAULT_ZOOM,
  DEFAULT_TILE_PROVIDER_ID,
} from '@/utils/mapConfig';

interface MapViewportRequest {
  center: Coordinates;
  zoom: number;
  requestId: number;
}

interface PhaseNotice {
  title: string;
  message: string;
}

interface MapUiState {
  activeSection: AppSection;
  sidebarCollapsed: boolean;
  selectedStatus: BusinessStatusFilter;
  activeTileProviderId: string;
  userLocation: UserLocation | null;
  geolocationStatus: GeolocationStatus;
  geolocationError: string | null;
  viewportRequest: MapViewportRequest | null;
  phaseNotice: PhaseNotice | null;

  setActiveSection: (section: AppSection) => void;
  toggleSidebar: () => void;
  setSelectedStatus: (status: BusinessStatusFilter) => void;
  setActiveTileProviderId: (providerId: string) => void;
  setGeolocationStatus: (status: GeolocationStatus, error?: string | null) => void;
  setUserLocation: (location: UserLocation) => void;
  requestViewportCenter: (center: Coordinates, zoom?: number) => void;
  resetToBarrancabermeja: () => void;
  showPhaseNotice: (title: string, message: string) => void;
  clearPhaseNotice: () => void;
}

export const useMapUiStore = create<MapUiState>((set) => ({
  activeSection: 'map',
  sidebarCollapsed: false,
  selectedStatus: 'all',
  activeTileProviderId: DEFAULT_TILE_PROVIDER_ID,
  userLocation: null,
  geolocationStatus: 'idle',
  geolocationError: null,
  viewportRequest: null,
  phaseNotice: null,

  setActiveSection: (section) => set({ activeSection: section }),

  toggleSidebar: () =>
    set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),

  setSelectedStatus: (status) => set({ selectedStatus: status }),

  setActiveTileProviderId: (providerId) => set({ activeTileProviderId: providerId }),

  setGeolocationStatus: (status, error = null) =>
    set({ geolocationStatus: status, geolocationError: error }),

  setUserLocation: (location) =>
    set({
      userLocation: location,
      geolocationStatus: 'active',
      geolocationError: null,
    }),

  requestViewportCenter: (center, zoom = BARRANCABERMEJA_DEFAULT_ZOOM) =>
    set((state) => ({
      viewportRequest: {
        center,
        zoom,
        requestId: (state.viewportRequest?.requestId ?? 0) + 1,
      },
    })),

  resetToBarrancabermeja: () =>
    set((state) => ({
      viewportRequest: {
        center: BARRANCABERMEJA_CENTER,
        zoom: BARRANCABERMEJA_DEFAULT_ZOOM,
        requestId: (state.viewportRequest?.requestId ?? 0) + 1,
      },
    })),

  showPhaseNotice: (title, message) => set({ phaseNotice: { title, message } }),

  clearPhaseNotice: () => set({ phaseNotice: null }),
}));
