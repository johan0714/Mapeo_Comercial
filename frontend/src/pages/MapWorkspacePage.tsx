import { useMemo, useRef, useState } from 'react';
import { BusinessDetailSheet } from '@/components/businesses/BusinessDetailSheet';
import { BusinessFormModal } from '@/components/businesses/BusinessFormModal';
import { BusinessesDirectoryView } from '@/components/businesses/BusinessesDirectoryView';
import { VisitFormModal } from '@/components/businesses/VisitFormModal';
import { CloseIcon, MapPinIcon, NavigationIcon, PlusIcon } from '@/components/common/Icons';
import {
  BarrancabermejaMap,
  type MapControllerHandle,
} from '@/components/map/BarrancabermejaMap';
import { MapFloatingControls } from '@/components/map/MapFloatingControls';
import { MapTopToolbar } from '@/components/map/MapTopToolbar';
import { SettingsView } from '@/components/settings/SettingsView';
import { ActiveTrackBar } from '@/components/tracking/ActiveTrackBar';
import { GpsSettingsModal } from '@/components/tracking/GpsSettingsModal';
import { StartTrackModal } from '@/components/tracking/StartTrackModal';
import { TerritorialCoverageView } from '@/components/tracking/TerritorialCoverageView';
import { TracksDirectoryView } from '@/components/tracking/TracksDirectoryView';
import {
  computeCityCoverage,
  filterTracksByDateRange,
} from '@/features/gps/coverageAnalysis';
import { useCurrentLocation } from '@/hooks/useCurrentLocation';
import { useManualGpsTracker } from '@/hooks/useManualGpsTracker';
import {
  filterBusinesses,
  getActiveBusinesses,
  useBusinessStore,
} from '@/stores/useBusinessStore';
import { useCoverageStore } from '@/stores/useCoverageStore';
import { useMapUiStore } from '@/stores/useMapUiStore';
import { useTrackStore } from '@/stores/useTrackStore';
import { getVisitsForBusiness, useVisitStore } from '@/stores/useVisitStore';
import type { Business, BusinessStatusCounts } from '@/types/business';
import type { Coordinates } from '@/types/map';
import { resolveTrackColor } from '@/types/track';
import { formatDistance, formatDuration } from '@/utils/geo';
import { USER_LOCATION_FOCUS_ZOOM } from '@/utils/mapConfig';
import { openGoogleMapsRoute } from '@/utils/navigation';

interface MapWorkspacePageProps {
  counts: BusinessStatusCounts;
}

export function MapWorkspacePage({ counts }: MapWorkspacePageProps) {
  const mapControllerRef = useRef<MapControllerHandle | null>(null);
  const [isPickingDestination, setIsPickingDestination] = useState(false);
  const [navigationTarget, setNavigationTarget] = useState<Coordinates | null>(null);
  const { locateNow } = useCurrentLocation();
  const { activeTrack, captureCurrentPointNow } = useManualGpsTracker();

  const activeSection = useMapUiStore((state) => state.activeSection);
  const selectedStatus = useMapUiStore((state) => state.selectedStatus);
  const userLocation = useMapUiStore((state) => state.userLocation);
  const geolocationStatus = useMapUiStore((state) => state.geolocationStatus);
  const geolocationError = useMapUiStore((state) => state.geolocationError);

  const setActiveSection = useMapUiStore((state) => state.setActiveSection);
  const resetToBarrancabermeja = useMapUiStore((state) => state.resetToBarrancabermeja);
  const requestViewportCenter = useMapUiStore((state) => state.requestViewportCenter);
  const setGeolocationStatus = useMapUiStore((state) => state.setGeolocationStatus);

  const businesses = useBusinessStore((state) => state.businesses);
  const selectedBusinessId = useBusinessStore((state) => state.selectedBusinessId);
  const formMode = useBusinessStore((state) => state.formMode);
  const editingBusinessId = useBusinessStore((state) => state.editingBusinessId);
  const isPickingLocation = useBusinessStore((state) => state.isPickingLocation);
  const draftLocation = useBusinessStore((state) => state.draftLocation);

  const selectBusiness = useBusinessStore((state) => state.selectBusiness);
  const openCreateForm = useBusinessStore((state) => state.openCreateForm);
  const openEditForm = useBusinessStore((state) => state.openEditForm);
  const softDeleteBusiness = useBusinessStore((state) => state.softDeleteBusiness);
  const confirmLocationPick = useBusinessStore((state) => state.confirmLocationPick);
  const cancelLocationPick = useBusinessStore((state) => state.cancelLocationPick);

  const visits = useVisitStore((state) => state.visits);
  const activeVisitBusinessId = useVisitStore((state) => state.activeVisitBusinessId);
  const openVisitForm = useVisitStore((state) => state.openVisitForm);

  const tracks = useTrackStore((state) => state.tracks);
  const viewingTrackId = useTrackStore((state) => state.viewingTrackId);
  const elapsedSeconds = useTrackStore((state) => state.elapsedSeconds);
  const setStartModalOpen = useTrackStore((state) => state.setStartModalOpen);
  const setViewingTrackId = useTrackStore((state) => state.setViewingTrackId);

  const showCoverageOverlay = useCoverageStore((state) => state.showCoverageOverlay);
  const selectedSectorId = useCoverageStore((state) => state.selectedSectorId);
  const fromDate = useCoverageStore((state) => state.fromDate);
  const toDate = useCoverageStore((state) => state.toDate);
  const coverageConfig = useCoverageStore((state) => state.config);
  const toggleCoverageOverlay = useCoverageStore((state) => state.toggleCoverageOverlay);
  const setShowCoverageOverlay = useCoverageStore((state) => state.setShowCoverageOverlay);
  const setSelectedSectorId = useCoverageStore((state) => state.setSelectedSectorId);

  const activeBusinesses = useMemo(
    () => getActiveBusinesses(businesses),
    [businesses],
  );

  const visibleOnMapBusinesses = useMemo(
    () => filterBusinesses(businesses, selectedStatus),
    [businesses, selectedStatus],
  );

  const selectedBusiness = useMemo(
    () =>
      activeBusinesses.find((item) => item.id === selectedBusinessId) ?? null,
    [activeBusinesses, selectedBusinessId],
  );

  const editingBusiness = useMemo(
    () =>
      activeBusinesses.find((item) => item.id === editingBusinessId) ?? null,
    [activeBusinesses, editingBusinessId],
  );

  const activeVisitBusiness = useMemo(
    () =>
      activeBusinesses.find((item) => item.id === activeVisitBusinessId) ?? null,
    [activeBusinesses, activeVisitBusinessId],
  );

  const selectedBusinessVisits = useMemo(
    () =>
      selectedBusiness ? getVisitsForBusiness(visits, selectedBusiness.id) : [],
    [selectedBusiness, visits],
  );

  const viewingTrack = useMemo(
    () => tracks.find((track) => track.id === viewingTrackId) ?? null,
    [tracks, viewingTrackId],
  );

  const totalTracksDistanceMeters = useMemo(
    () => tracks.reduce((sum, track) => sum + track.distanceMeters, 0),
    [tracks],
  );

  const filteredCoverageTracks = useMemo(
    () => filterTracksByDateRange(tracks, fromDate, toDate),
    [tracks, fromDate, toDate],
  );

  const coverageReport = useMemo(
    () =>
      showCoverageOverlay
        ? computeCityCoverage(
            filteredCoverageTracks,
            activeBusinesses,
            coverageConfig,
          )
        : null,
    [showCoverageOverlay, filteredCoverageTracks, activeBusinesses, coverageConfig],
  );

  const selectedSectorSummary = useMemo(
    () =>
      coverageReport?.sectors.find(
        (item) => item.sector.id === selectedSectorId,
      ) ?? null,
    [coverageReport, selectedSectorId],
  );

  const handleOpenCreateForm = () => {
    if (userLocation) {
      openCreateForm({
        lat: userLocation.lat,
        lng: userLocation.lng,
        source: 'gps',
      });
      return;
    }

    const mapCenter = mapControllerRef.current?.getCenter();
    openCreateForm(
      mapCenter
        ? { lat: mapCenter.lat, lng: mapCenter.lng, source: 'manual' }
        : null,
    );
  };

  const handleQuickAddAtLocation = (lat: number, lng: number) => {
    setNavigationTarget(null);
    setIsPickingDestination(false);
    openCreateForm({ lat, lng, source: 'manual' });
  };

  const handleSelectNavigationTarget = (lat: number, lng: number) => {
    selectBusiness(null);
    setIsPickingDestination(false);
    setNavigationTarget({ lat, lng });
  };

  const handleTogglePickDestination = () => {
    setNavigationTarget(null);
    selectBusiness(null);
    setIsPickingDestination((prev) => !prev);
  };

  const handleSelectSearchBusiness = (business: Business) => {
    selectBusiness(business.id);
    requestViewportCenter(
      { lat: business.latitude, lng: business.longitude },
      USER_LOCATION_FOCUS_ZOOM,
    );
  };

  const handleFocusBusinessOnMap = (business: Business) => {
    requestViewportCenter(
      { lat: business.latitude, lng: business.longitude },
      USER_LOCATION_FOCUS_ZOOM,
    );
  };

  const handleStartTrack = () => {
    selectBusiness(null);
    setStartModalOpen(true);
  };

  const handleCapturePointNow = () => {
    const center = mapControllerRef.current?.getCenter();
    captureCurrentPointNow(center);
  };

  return (
    <main className="relative flex-1 overflow-hidden">
      {/* 1. Mapa principal (permanece montado para conservar estado de Leaflet y mosaicos) */}
      <div
        className={`relative h-full w-full ${
          activeSection === 'map' ? 'block' : 'hidden'
        }`}
      >
        <BarrancabermejaMap
          controllerRef={mapControllerRef}
          businesses={visibleOnMapBusinesses}
          selectedBusinessId={selectedBusinessId}
          draftLocation={
            formMode === 'create' && draftLocation
              ? { lat: draftLocation.lat, lng: draftLocation.lng }
              : null
          }
          navigationTarget={navigationTarget}
          activeTrack={activeTrack}
          viewingTrack={viewingTrack}
          showCoverageOverlay={showCoverageOverlay}
          coverageReport={coverageReport}
          coverageTracks={filteredCoverageTracks}
          selectedSectorId={selectedSectorId}
          isPickingLocation={isPickingLocation}
          isPickingDestination={isPickingDestination}
          onSelectBusiness={(id) => {
            setNavigationTarget(null);
            setIsPickingDestination(false);
            selectBusiness(id);
          }}
          onSelectSector={setSelectedSectorId}
          onPickMapLocation={confirmLocationPick}
          onQuickAddAtLocation={handleQuickAddAtLocation}
          onSelectNavigationTarget={handleSelectNavigationTarget}
        />

        {!isPickingLocation && !isPickingDestination && (
          <MapTopToolbar
            counts={counts}
            businesses={activeBusinesses}
            totalTracks={tracks.length}
            totalDistanceMeters={totalTracksDistanceMeters}
            showBottomSummary={!selectedBusiness && !activeTrack && !navigationTarget}
            onSelectSearchResult={handleSelectSearchBusiness}
          />
        )}

        {/* Banner sobrio de selección de destino para ir con Google Maps */}
        {isPickingDestination && !isPickingLocation && (
          <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex justify-center">
            <div className="pointer-events-auto flex items-center gap-3 rounded-lg border border-petrol bg-petrol px-4 py-2 text-xs font-medium text-white shadow-md">
              <NavigationIcon className="h-4 w-4 shrink-0" />
              <span>Toca cualquier punto del mapa para ir con Google Maps</span>
              <button
                type="button"
                onClick={() => setIsPickingDestination(false)}
                className="rounded-md bg-white/15 px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-white/25"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}

        {/* Banner sobrio de selección manual de coordenadas */}
        {isPickingLocation && (
          <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex justify-center">
            <div className="pointer-events-auto flex items-center gap-3 rounded-lg border border-petrol bg-petrol px-4 py-2 text-xs font-medium text-white shadow-md">
              <MapPinIcon className="h-4 w-4 shrink-0" />
              <span>Toca el mapa para fijar la ubicación del establecimiento</span>
              <button
                type="button"
                onClick={cancelLocationPick}
                className="rounded-md bg-white/15 px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-white/25"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}

        {/* Pila vertical única en esquina superior izquierda (cero superposiciones entre capas) */}
        {!isPickingLocation && !selectedBusiness && (
          <div className="pointer-events-none absolute left-3 top-28 z-10 flex max-w-[calc(100%-5rem)] flex-col items-start gap-2 sm:top-16">
            {viewingTrack && !activeTrack && (
              <div className="pointer-events-auto flex items-center gap-2 rounded-lg border border-line bg-white/96 px-3 py-1.5 text-xs font-medium text-ink shadow-[0_2px_10px_rgba(28,31,34,0.06)]">
                <span
                  className="h-2.5 w-2.5 rounded-full ring-1 ring-black/10"
                  style={{ backgroundColor: resolveTrackColor(viewingTrack.color) }}
                />
                <span>
                  {viewingTrack.notes || 'Recorrido'}: {formatDistance(viewingTrack.distanceMeters)} ·{' '}
                  {viewingTrack.pointCount} pts
                </span>
                <button
                  type="button"
                  onClick={() => setViewingTrackId(null)}
                  aria-label="Ocultar recorrido histórico"
                  className="rounded p-0.5 text-ink-muted hover:bg-surface hover:text-ink"
                >
                  <CloseIcon className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {showCoverageOverlay && coverageReport && (
              <div className="pointer-events-auto rounded-lg border border-line bg-white/96 px-3 py-2 text-xs shadow-[0_2px_10px_rgba(28,31,34,0.06)] backdrop-blur-sm">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-semibold text-ink">
                    Cobertura territorial ·{' '}
                    <span className="font-mono text-petrol">
                      {coverageReport.overallPercent}%
                    </span>
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setActiveSection('coverage')}
                      className="rounded-md bg-petrol-soft px-2 py-0.5 text-[11px] font-semibold text-petrol hover:bg-petrol hover:text-white"
                    >
                      Detalle
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowCoverageOverlay(false)}
                      aria-label="Ocultar capa de cobertura"
                      className="rounded p-0.5 text-ink-muted hover:bg-surface hover:text-ink"
                    >
                      <CloseIcon className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[10px] font-medium text-ink-secondary">
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-xs bg-pine" />
                    Explorado
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-xs bg-[#B45309]" />
                    Parcial
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-xs bg-ink-muted" />
                    Pendiente
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-0.5 w-3 bg-petrol" />
                    Rutas
                  </span>
                </div>

                {selectedSectorSummary && (
                  <div className="mt-2 border-t border-line pt-1.5 text-[11px] text-ink-secondary">
                    <div className="font-semibold text-ink">
                      {selectedSectorSummary.sector.name}
                    </div>
                    <div>
                      {selectedSectorSummary.coveragePercent}% ·{' '}
                      {formatDistance(selectedSectorSummary.distanceMeters)} ·{' '}
                      {selectedSectorSummary.businessIds.length} negocio(s)
                    </div>
                  </div>
                )}
              </div>
            )}

            {geolocationStatus === 'active' &&
              userLocation &&
              !viewingTrack &&
              !activeTrack &&
              !showCoverageOverlay && (
                <div className="hidden items-center gap-1.5 rounded-lg border border-line bg-white/95 px-2.5 py-1 text-[11px] font-medium text-ink-secondary shadow-xs sm:inline-flex">
                  <span className="h-1.5 w-1.5 rounded-full bg-pine" />
                  GPS activo · ±{Math.round(userLocation.accuracy)} m
                </div>
              )}
          </div>
        )}

        {/* Indicador de recorrido activo cuando el inspector está abierto */}
        {activeTrack && selectedBusiness && !isPickingLocation && (
          <div className="pointer-events-none absolute bottom-6 left-1/2 z-10 -translate-x-1/2">
            <div className="rounded-lg border border-pine/30 bg-white/96 px-3 py-1.5 text-xs font-medium text-pine shadow-sm">
              {activeTrack.status === 'recording' ? 'Grabando GPS' : 'GPS pausado'} ·{' '}
              <span className="font-mono">{formatDuration(elapsedSeconds)}</span> ·{' '}
              <span className="font-mono">{formatDistance(activeTrack.distanceMeters)}</span>
            </div>
          </div>
        )}

        {!isPickingLocation && (
          <MapFloatingControls
            hasActiveTrack={Boolean(activeTrack)}
            showCoverageOverlay={showCoverageOverlay}
            isPickingDestination={isPickingDestination}
            onToggleCoverage={toggleCoverageOverlay}
            onTogglePickDestination={handleTogglePickDestination}
            onZoomIn={() => mapControllerRef.current?.zoomIn()}
            onZoomOut={() => mapControllerRef.current?.zoomOut()}
            onLocateUser={locateNow}
            onResetCity={resetToBarrancabermeja}
            onAddBusiness={handleOpenCreateForm}
            onStartTrack={handleStartTrack}
          />
        )}

        {/* Tarjeta de punto destino libre en el mapa -> abrir ruta en Google Maps */}
        {navigationTarget && !selectedBusiness && !isPickingLocation && (
          <div className="pointer-events-auto absolute inset-x-3 bottom-18 z-20 mx-auto max-w-sm rounded-xl border border-line bg-white p-3.5 shadow-[0_8px_28px_rgba(29,45,62,0.16)] sm:inset-x-auto sm:bottom-9 sm:left-3 sm:w-[340px]">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#C62828]" />
                <div>
                  <div className="text-xs font-semibold text-ink">
                    Punto de destino en el mapa
                  </div>
                  <div className="font-mono text-[11px] text-ink-muted">
                    {navigationTarget.lat.toFixed(5)}, {navigationTarget.lng.toFixed(5)}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setNavigationTarget(null)}
                aria-label="Cerrar punto de destino"
                className="flex h-7 w-7 items-center justify-center rounded-md text-ink-muted hover:bg-canvas hover:text-ink"
              >
                <CloseIcon className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  openGoogleMapsRoute(navigationTarget.lat, navigationTarget.lng)
                }
                className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-petrol px-3 text-xs font-semibold text-white transition hover:bg-petrol-hover"
              >
                <NavigationIcon className="h-3.5 w-3.5" />
                <span>Abrir en Google Maps</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  handleQuickAddAtLocation(
                    navigationTarget.lat,
                    navigationTarget.lng,
                  )
                }
                title="Registrar establecimiento en este punto"
                className="inline-flex h-9 items-center justify-center gap-1 rounded-lg border border-line bg-white px-2.5 text-xs font-medium text-ink-secondary transition hover:border-petrol hover:text-petrol"
              >
                <PlusIcon className="h-3.5 w-3.5" />
                <span>Negocio</span>
              </button>
            </div>
          </div>
        )}

        {/* Telemetría GPS activa */}
        {activeTrack && !selectedBusiness && !isPickingLocation && (
          <ActiveTrackBar
            track={activeTrack}
            onCapturePointNow={handleCapturePointNow}
          />
        )}

        {/* Inspector lateral del establecimiento seleccionado */}
        {selectedBusiness && !isPickingLocation && (
          <BusinessDetailSheet
            business={selectedBusiness}
            visits={selectedBusinessVisits}
            onClose={() => selectBusiness(null)}
            onEdit={openEditForm}
            onSoftDelete={softDeleteBusiness}
            onFocusOnMap={handleFocusBusinessOnMap}
            onRegisterVisit={openVisitForm}
          />
        )}

        {/* Error de geolocalización */}
        {geolocationError && (
          <div className="pointer-events-none absolute inset-x-3 top-28 z-20 flex justify-center sm:top-16">
            <div
              role="alert"
              className="pointer-events-auto flex w-full max-w-md items-start gap-2.5 rounded-lg border border-[#F0D9B5] bg-[#FEF7EC] px-3.5 py-2.5 text-xs text-[#78350F] shadow-sm"
            >
              <span className="flex-1 leading-relaxed">{geolocationError}</span>
              <button
                type="button"
                onClick={() => setGeolocationStatus('idle', null)}
                aria-label="Cerrar aviso de ubicación"
                className="rounded p-0.5 hover:bg-[#F7E5C8]"
              >
                <CloseIcon />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 2. Establecimientos */}
      {activeSection === 'businesses' && (
        <BusinessesDirectoryView onAddBusiness={handleOpenCreateForm} />
      )}

      {/* 3. Mis recorridos */}
      {activeSection === 'tracks' && <TracksDirectoryView />}

      {/* 4. Cobertura territorial */}
      {activeSection === 'coverage' && <TerritorialCoverageView />}

      {/* 5. Configuración */}
      {activeSection === 'settings' && <SettingsView />}

      {/* Modales transversales */}
      {formMode !== 'closed' && (
        <BusinessFormModal
          key={`${formMode}-${editingBusiness?.id ?? 'new'}`}
          mode={formMode}
          editingBusiness={editingBusiness}
          hidden={isPickingLocation}
        />
      )}

      {activeVisitBusiness && (
        <VisitFormModal
          key={`visit-${activeVisitBusiness.id}`}
          business={activeVisitBusiness}
          activeTrackId={activeTrack?.id ?? null}
        />
      )}

      <GpsSettingsModal />
      <StartTrackModal />
    </main>
  );
}
