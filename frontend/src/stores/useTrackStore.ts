import { create } from 'zustand';
import {
  appendTrackPointOffline,
  createTrackOffline,
  listTracksWithPointsOffline,
  updateTrackColorOffline,
  updateTrackLifecycleOffline,
} from '@/features/gps/trackRepository';
import { useOfflineStore } from '@/stores/useOfflineStore';
import {
  DEFAULT_GPS_CONFIG,
  type GpsSampleInput,
  type GpsTrackingConfig,
  type Track,
  type TrackMode,
  type TrackPoint,
} from '@/types/track';
import {
  calculatePolylineDistanceMeters,
  evaluateGpsSample,
} from '@/utils/geo';
import { generateUuid } from '@/utils/id';

const GPS_CONFIG_STORAGE_KEY = 'mapa_moto_gps_config_v1';

function loadSavedGpsConfig(): GpsTrackingConfig {
  if (typeof window === 'undefined') {
    return DEFAULT_GPS_CONFIG;
  }
  try {
    const raw = window.localStorage.getItem(GPS_CONFIG_STORAGE_KEY);
    if (!raw) {
      return DEFAULT_GPS_CONFIG;
    }
    const parsed = JSON.parse(raw) as Partial<GpsTrackingConfig>;
    return {
      minIntervalSeconds: clampNumber(parsed.minIntervalSeconds, 2, 300, 10),
      minDistanceMeters: clampNumber(parsed.minDistanceMeters, 3, 500, 15),
      maxAccuracyMeters: clampNumber(parsed.maxAccuracyMeters, 10, 250, 50),
    };
  } catch {
    return DEFAULT_GPS_CONFIG;
  }
}

function clampNumber(
  value: unknown,
  min: number,
  max: number,
  fallback: number,
): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, Math.round(value)));
}

interface TrackStoreState {
  tracks: Track[];
  isHydrated: boolean;
  activeTrackId: string | null;
  viewingTrackId: string | null;
  config: GpsTrackingConfig;
  elapsedSeconds: number;
  recoveredAfterReload: boolean;
  filteredLowAccuracyCount: number;
  gpsTrackerError: string | null;
  backgroundPermissionNeedsSettings: boolean;
  isSettingsOpen: boolean;
  isStartModalOpen: boolean;

  hydrateTracksFromDb: () => Promise<void>;
  startTrack: (mode?: TrackMode, notes?: string, color?: string | null) => Promise<Track>;
  updateTrackColor: (trackId: string, color: string | null) => Promise<void>;
  pauseActiveTrack: () => Promise<void>;
  resumeActiveTrack: () => Promise<void>;
  finishActiveTrack: () => Promise<void>;
  recordGpsSample: (sample: GpsSampleInput, force?: boolean) => Promise<boolean>;
  tickElapsedSecond: () => void;
  updateConfig: (partial: Partial<GpsTrackingConfig>) => void;
  setViewingTrackId: (trackId: string | null) => void;
  setGpsTrackerError: (message: string | null, requiresSettings?: boolean) => void;
  setSettingsOpen: (open: boolean) => void;
  setStartModalOpen: (open: boolean) => void;
  dismissRecoveryBanner: () => void;
}

export const useTrackStore = create<TrackStoreState>((set, get) => ({
  tracks: [],
  isHydrated: false,
  activeTrackId: null,
  viewingTrackId: null,
  config: loadSavedGpsConfig(),
  elapsedSeconds: 0,
  recoveredAfterReload: false,
  filteredLowAccuracyCount: 0,
  gpsTrackerError: null,
  backgroundPermissionNeedsSettings: false,
  isSettingsOpen: false,
  isStartModalOpen: false,

  hydrateTracksFromDb: async () => {
    const storedTracks = await listTracksWithPointsOffline();
    const currentActiveId = get().activeTrackId;

    // Recuperación automática tras cierre o recarga inesperada
    const unfinished = storedTracks.find(
      (track) => track.status === 'recording' || track.status === 'paused',
    );

    if (unfinished && !currentActiveId) {
      let restoredTrack = unfinished;
      if (unfinished.status === 'recording') {
        await updateTrackLifecycleOffline({
          trackId: unfinished.id,
          status: 'paused',
          endedAt: null,
          durationSeconds: unfinished.durationSeconds,
          distanceMeters: unfinished.distanceMeters,
        });
        restoredTrack = { ...unfinished, status: 'paused' };
      }

      set({
        tracks: storedTracks.map((item) =>
          item.id === restoredTrack.id ? restoredTrack : item,
        ),
        isHydrated: true,
        activeTrackId: restoredTrack.id,
        elapsedSeconds: restoredTrack.durationSeconds,
        recoveredAfterReload: true,
      });
      await useOfflineStore.getState().refreshOfflineState();
      return;
    }

    set({
      tracks: storedTracks,
      isHydrated: true,
    });
  },

  startTrack: async (mode = 'manual', notes = '', color = null) => {
    const existingActive = get().tracks.find(
      (track) => track.id === get().activeTrackId && track.status !== 'completed',
    );
    if (existingActive) {
      return existingActive;
    }

    const now = new Date().toISOString();
    const newTrack: Track = {
      id: generateUuid(),
      mode,
      status: 'recording',
      startedAt: now,
      endedAt: null,
      durationSeconds: 0,
      distanceMeters: 0,
      pointCount: 0,
      color,
      notes: notes.trim(),
      createdAt: now,
      updatedAt: now,
      syncStatus: 'pending',
      points: [],
    };

    const persisted = await createTrackOffline(newTrack);
    set((state) => ({
      tracks: [persisted, ...state.tracks],
      activeTrackId: persisted.id,
      viewingTrackId: null,
      elapsedSeconds: 0,
      recoveredAfterReload: false,
      filteredLowAccuracyCount: 0,
      gpsTrackerError: null,
    }));
    await useOfflineStore.getState().refreshOfflineState();
    return persisted;
  },

  updateTrackColor: async (trackId, color) => {
    await updateTrackColorOffline(trackId, color);
    const now = new Date().toISOString();
    set((state) => ({
      tracks: state.tracks.map((item) =>
        item.id === trackId
          ? {
              ...item,
              color,
              updatedAt: now,
              syncStatus: 'pending',
            }
          : item,
      ),
    }));
    await useOfflineStore.getState().refreshOfflineState();
  },

  pauseActiveTrack: async () => {
    const { activeTrackId, tracks, elapsedSeconds } = get();
    const active = tracks.find((t) => t.id === activeTrackId);
    if (!active || active.status !== 'recording') {
      return;
    }

    await updateTrackLifecycleOffline({
      trackId: active.id,
      status: 'paused',
      endedAt: null,
      durationSeconds: elapsedSeconds,
      distanceMeters: active.distanceMeters,
    });

    set((state) => ({
      tracks: state.tracks.map((item) =>
        item.id === active.id
          ? {
              ...item,
              status: 'paused',
              durationSeconds: elapsedSeconds,
              updatedAt: new Date().toISOString(),
              syncStatus: 'pending',
            }
          : item,
      ),
    }));
    await useOfflineStore.getState().refreshOfflineState();
  },

  resumeActiveTrack: async () => {
    const { activeTrackId, tracks, elapsedSeconds } = get();
    const active = tracks.find((t) => t.id === activeTrackId);
    if (!active || active.status !== 'paused') {
      return;
    }

    await updateTrackLifecycleOffline({
      trackId: active.id,
      status: 'recording',
      endedAt: null,
      durationSeconds: elapsedSeconds,
      distanceMeters: active.distanceMeters,
    });

    set((state) => ({
      tracks: state.tracks.map((item) =>
        item.id === active.id
          ? {
              ...item,
              status: 'recording',
              updatedAt: new Date().toISOString(),
              syncStatus: 'pending',
            }
          : item,
      ),
      recoveredAfterReload: false,
      gpsTrackerError: null,
    }));
    await useOfflineStore.getState().refreshOfflineState();
  },

  finishActiveTrack: async () => {
    const { activeTrackId, tracks, elapsedSeconds } = get();
    const active = tracks.find((t) => t.id === activeTrackId);
    if (!active) {
      return;
    }

    const endedAt = new Date().toISOString();
    await updateTrackLifecycleOffline({
      trackId: active.id,
      status: 'completed',
      endedAt,
      durationSeconds: elapsedSeconds,
      distanceMeters: active.distanceMeters,
    });

    set((state) => ({
      tracks: state.tracks.map((item) =>
        item.id === active.id
          ? {
              ...item,
              status: 'completed',
              endedAt,
              durationSeconds: elapsedSeconds,
              updatedAt: endedAt,
              syncStatus: 'pending',
            }
          : item,
      ),
      activeTrackId: null,
      viewingTrackId: active.id,
      elapsedSeconds: 0,
      recoveredAfterReload: false,
      gpsTrackerError: null,
    }));
    await useOfflineStore.getState().refreshOfflineState();
  },

  recordGpsSample: async (sample, force = false) => {
    const { activeTrackId, tracks, config, elapsedSeconds } = get();
    const active = tracks.find((t) => t.id === activeTrackId);
    if (!active || active.status !== 'recording') {
      return false;
    }

    const lastAccepted =
      active.points.length > 0 ? active.points[active.points.length - 1] : null;
    const decision = evaluateGpsSample(sample, lastAccepted, config, force);

    if (!decision.accepted) {
      if (decision.reason === 'poor_accuracy') {
        set((state) => ({
          filteredLowAccuracyCount: state.filteredLowAccuracyCount + 1,
        }));
      }
      return false;
    }

    const recordedAt = sample.recordedAt ?? new Date().toISOString();
    const point: TrackPoint = {
      id: generateUuid(),
      trackId: active.id,
      latitude: Number(sample.latitude.toFixed(6)),
      longitude: Number(sample.longitude.toFixed(6)),
      accuracy:
        sample.accuracy !== null && Number.isFinite(sample.accuracy)
          ? Math.round(sample.accuracy * 100) / 100
          : null,
      speed:
        sample.speed !== null && Number.isFinite(sample.speed) && sample.speed >= 0
          ? Math.round(sample.speed * 100) / 100
          : null,
      altitude:
        sample.altitude !== null && Number.isFinite(sample.altitude)
          ? Math.round(sample.altitude * 100) / 100
          : null,
      heading:
        sample.heading !== null &&
        Number.isFinite(sample.heading) &&
        sample.heading >= 0 &&
        sample.heading <= 360
          ? Math.round(sample.heading * 100) / 100
          : null,
      recordedAt,
      syncStatus: 'pending',
    };

    const nextPoints = [...active.points, point];
    const nextDistance = calculatePolylineDistanceMeters(nextPoints);
    const nextCount = nextPoints.length;

    await appendTrackPointOffline(
      point,
      nextDistance,
      nextCount,
      elapsedSeconds,
    );

    set((state) => ({
      tracks: state.tracks.map((item) =>
        item.id === active.id
          ? {
              ...item,
              points: nextPoints,
              distanceMeters: nextDistance,
              pointCount: nextCount,
              durationSeconds: elapsedSeconds,
              updatedAt: recordedAt,
              syncStatus: 'pending',
            }
          : item,
      ),
      gpsTrackerError: null,
    }));
    await useOfflineStore.getState().refreshOfflineState();
    return true;
  },

  tickElapsedSecond: () =>
    set((state) => ({
      elapsedSeconds: state.elapsedSeconds + 1,
    })),

  updateConfig: (partial) =>
    set((state) => {
      const updated: GpsTrackingConfig = {
        minIntervalSeconds: clampNumber(
          partial.minIntervalSeconds ?? state.config.minIntervalSeconds,
          2,
          300,
          10,
        ),
        minDistanceMeters: clampNumber(
          partial.minDistanceMeters ?? state.config.minDistanceMeters,
          3,
          500,
          15,
        ),
        maxAccuracyMeters: clampNumber(
          partial.maxAccuracyMeters ?? state.config.maxAccuracyMeters,
          10,
          250,
          50,
        ),
      };
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(
            GPS_CONFIG_STORAGE_KEY,
            JSON.stringify(updated),
          );
        } catch {
          // Ignora cuota de localStorage
        }
      }
      return { config: updated };
    }),

  setViewingTrackId: (trackId) => set({ viewingTrackId: trackId }),

  setGpsTrackerError: (message, requiresSettings = false) =>
    set({
      gpsTrackerError: message,
      backgroundPermissionNeedsSettings: requiresSettings,
    }),

  setSettingsOpen: (open) => set({ isSettingsOpen: open }),

  setStartModalOpen: (open) => set({ isStartModalOpen: open }),

  dismissRecoveryBanner: () => set({ recoveredAfterReload: false }),
}));
