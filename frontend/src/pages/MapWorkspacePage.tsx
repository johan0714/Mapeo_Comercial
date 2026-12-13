import { useMemo, useRef } from 'react';
import { BusinessDetailSheet } from '@/components/businesses/BusinessDetailSheet';
import { BusinessFormModal } from '@/components/businesses/BusinessFormModal';
import { BusinessListDrawer } from '@/components/businesses/BusinessListDrawer';
import { VisitFormModal } from '@/components/businesses/VisitFormModal';
import { CloseIcon, MapPinIcon } from '@/components/common/Icons';
import {
  BarrancabermejaMap,
  type MapControllerHandle,
} from '@/components/map/BarrancabermejaMap';
import { MapFloatingControls } from '@/components/map/MapFloatingControls';
import { StatusFilterBar } from '@/components/map/StatusFilterBar';
import { ActiveTrackBar } from '@/components/tracking/ActiveTrackBar';
import { GpsSettingsModal } from '@/components/tracking/GpsSettingsModal';
import { StartTrackModal } from '@/components/tracking/StartTrackModal';
import { TrackHistoryPanel } from '@/components/tracking/TrackHistoryPanel';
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
import { formatDistance, formatDuration } from '@/utils/geo';
import { USER_LOCATION_FOCUS_ZOOM } from '@/utils/mapConfig';

interface MapWorkspacePageProps {
  counts: BusinessStatusCounts;
}

export function MapWorkspacePage({ counts }: MapWorkspacePageProps) {
  const mapControllerRef = useRef<MapControllerHandle | null>(null);
  const { locateNow } = useCurrentLocation();
  const { activeTrack, captureCurrentPointNow } = useManualGpsTracker();

  const activeSection = useMapUiStore((state) => state.activeSection);
  const selectedStatus = useMapUiStore((state) => state.selectedStatus);
  const userLocation = useMapUiStore((state) => state.userLocation);
  const geolocationStatus = useMapUiStore((state) => state.geolocationStatus);
  const geolocationError = useMapUiStore((state) => state.geolocationError);
  const phaseNotice = useMapUiStore((state) => state.phaseNotice);

  const resetToBarrancabermeja = useMapUiStore((state) => state.resetToBarrancabermeja);
  const requestViewportCenter = useMapUiStore((state) => state.requestViewportCenter);
  const setGeolocationStatus = useMapUiStore((state) => state.setGeolocationStatus);
  const clearPhaseNotice = useMapUiStore((state) => state.clearPhaseNotice);

  const businesses = useBusinessStore((state) => state.businesses);
  const selectedBusinessId = useBusinessStore((state) => state.selectedBusinessId);
  const isListOpen = useBusinessStore((state) => state.isListOpen);
  const searchQuery = useBusinessStore((state) => state.searchQuery);
  const formMode = useBusinessStore((state) => state.formMode);
  const editingBusinessId = useBusinessStore((state) => state.editingBusinessId);
  const isPickingLocation = useBusinessStore((state) => state.isPickingLocation);

  const selectBusiness = useBusinessStore((state) => state.selectBusiness);
  const setListOpen = useBusinessStore((state) => state.setListOpen);
  const setSearchQuery = useBusinessStore((state) => state.setSearchQuery);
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
  const setActiveSubTab = useCoverageStore((state) => state.setActiveSubTab);
  const setActiveSection = useMapUiStore((state) => state.setActiveSection);

  const activeBusinesses = useMemo(
    () => getActiveBusinesses(businesses),
    [businesses],
  );

  const visibleOnMapBusinesses = useMemo(
    () => filterBusinesses(businesses, selectedStatus),
    [businesses, selectedStatus],
  );

  const filteredListBusinesses = useMemo(
    () => filterBusinesses(businesses, selectedStatus, searchQuery),
    [businesses, selectedStatus, searchQuery],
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
    clearPhaseNotice();
    setListOpen(false);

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

  const handleSelectBusinessFromList = (business: Business) => {
    selectBusiness(business.id);
    setListOpen(false);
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
    clearPhaseNotice();
    selectBusiness(null);
    setListOpen(false);
    setStartModalOpen(true);
  };

  const handleCapturePointNow = () => {
    const center = mapControllerRef.current?.getCenter();
    captureCurrentPointNow(center);
  };

  return (
    <main className="relative flex-1 overflow-hidden">
      {/* Mantiene montado el mapa para conservar zoom, encuadre y mosaicos al cambiar de pestaña */}
      <div
        className={`relative h-full w-full ${
          activeSection === 'map' ? 'block' : 'hidden'
        }`}
      >
        <BarrancabermejaMap
          controllerRef={mapControllerRef}
          businesses={visibleOnMapBusinesses}
          selectedBusinessId={selectedBusinessId}
          activeTrack={activeTrack}
          viewingTrack={viewingTrack}
          showCoverageOverlay={showCoverageOverlay}
          coverageReport={coverageReport}
          coverageTracks={filteredCoverageTracks}
          selectedSectorId={selectedSectorId}
          isPickingLocation={isPickingLocation}
          onSelectBusiness={selectBusiness}
          onSelectSector={setSelectedSectorId}
          onPickMapLocation={confirmLocationPick}
        />

        {!isPickingLocation && <StatusFilterBar counts={counts} />}

        {/* Banner activo cuando el usuario elige un punto manual sobre el mapa */}
        {isPickingLocation && (
          <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex justify-center">
            <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-blue-600 bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xl">
              <MapPinIcon className="h-4 w-4 shrink-0" />
              <span>Toca el mapa para fijar la ubicación del establecimiento</span>
              <button
                type="button"
                onClick={cancelLocationPick}
                className="cursor-pointer rounded-lg bg-white/15 px-2.5 py-1 text-xs font-bold text-white transition hover:bg-white/25"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}

        {/* Indicador cuando se visualiza un recorrido histórico sobre el mapa */}
        {viewingTrack && !activeTrack && !isPickingLocation && !isListOpen && (
          <div className="pointer-events-none absolute left-3 top-20 z-10">
            <div className="pointer-events-auto flex items-center gap-2 rounded-2xl border border-indigo-200 bg-white/95 px-3 py-1.5 text-xs font-semibold text-indigo-900 shadow-md backdrop-blur-sm">
              <span className="h-2.5 w-2.5 rounded-full bg-indigo-600" />
              <span>
                Recorrido: {formatDistance(viewingTrack.distanceMeters)} ·{' '}
                {viewingTrack.pointCount} pts
              </span>
              <button
                type="button"
                onClick={() => setViewingTrackId(null)}
                aria-label="Ocultar recorrido histórico"
                className="cursor-pointer rounded-lg p-0.5 text-indigo-700 hover:bg-indigo-100"
              >
                <CloseIcon className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Indicador compacto cuando hay un recorrido activo pero el detalle de un negocio está abierto */}
        {activeTrack && (selectedBusiness || isListOpen) && !isPickingLocation && (
          <div className="pointer-events-none absolute left-3 top-20 z-10">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/95 px-3 py-1.5 text-xs font-semibold text-emerald-900 shadow-sm backdrop-blur-sm">
              {activeTrack.status === 'recording' ? 'Grabando' : 'Pausado'} ·{' '}
              {formatDuration(elapsedSeconds)} · {formatDistance(activeTrack.distanceMeters)}
            </div>
          </div>
        )}

        {/* Leyenda interactiva cuando la capa de cobertura está activa */}
        {showCoverageOverlay && coverageReport && !isPickingLocation && !isListOpen && (
          <div className="pointer-events-none absolute left-3 top-20 z-10 max-w-[calc(100%-5rem)]">
            <div className="pointer-events-auto rounded-2xl border border-emerald-200 bg-white/95 px-3 py-2 text-xs shadow-md backdrop-blur-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="font-bold text-slate-900">
                  Cobertura: {coverageReport.overallPercent}%
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSubTab('coverage');
                      setActiveSection('tracks');
                    }}
                    className="cursor-pointer rounded-lg bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
                  >
                    Detalle
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCoverageOverlay(false)}
                    aria-label="Ocultar capa de cobertura"
                    className="cursor-pointer rounded-lg p-0.5 text-slate-500 hover:bg-slate-100"
                  >
                    <CloseIcon className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="mt-1.5 flex flex-wrap items-center gap-2.5 text-[10px] font-semibold text-slate-600">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-xs bg-emerald-500" />
                  Explorado
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-xs bg-amber-500" />
                  Parcial
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-xs bg-slate-400" />
                  Pendiente
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-1 w-3 rounded-full bg-sky-600" />
                  Rutas
                </span>
              </div>

              {selectedSectorSummary && (
                <div className="mt-2 border-t border-slate-100 pt-1.5 text-[11px] text-slate-700">
                  <div className="font-bold text-slate-900">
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
          </div>
        )}

        {!isPickingLocation && (
          <MapFloatingControls
            activeBusinessCount={activeBusinesses.length}
            isListOpen={isListOpen}
            hasActiveTrack={Boolean(activeTrack)}
            showCoverageOverlay={showCoverageOverlay}
            onToggleList={() => setListOpen(!isListOpen)}
            onToggleCoverage={toggleCoverageOverlay}
            onZoomIn={() => mapControllerRef.current?.zoomIn()}
            onZoomOut={() => mapControllerRef.current?.zoomOut()}
            onLocateUser={locateNow}
            onResetCity={resetToBarrancabermeja}
            onAddBusiness={handleOpenCreateForm}
            onStartTrack={handleStartTrack}
          />
        )}

        {/* Barra de control del recorrido GPS activo */}
        {activeTrack && !selectedBusiness && !isListOpen && !isPickingLocation && (
          <ActiveTrackBar
            track={activeTrack}
            onCapturePointNow={handleCapturePointNow}
          />
        )}

        {/* Listado consultable y filtrable */}
        <BusinessListDrawer
          isOpen={isListOpen && !isPickingLocation}
          businesses={filteredListBusinesses}
          totalActiveCount={activeBusinesses.length}
          selectedBusinessId={selectedBusinessId}
          selectedStatus={selectedStatus}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onSelectBusiness={handleSelectBusinessFromList}
          onAddBusiness={handleOpenCreateForm}
          onClose={() => setListOpen(false)}
        />

        {/* Detalle del establecimiento seleccionado */}
        {selectedBusiness && !isListOpen && !isPickingLocation && (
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

        {/* Indicador compacto de precisión GPS cuando está activo */}
        {geolocationStatus === 'active' &&
          userLocation &&
          !isListOpen &&
          !isPickingLocation &&
          !viewingTrack &&
          !activeTrack && (
            <div className="pointer-events-none absolute left-3 top-20 z-10 hidden sm:block">
              <div className="rounded-xl border border-blue-200 bg-white/92 px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm backdrop-blur-sm">
                GPS activo · ±{Math.round(userLocation.accuracy)} m
              </div>
            </div>
          )}

        {/* Mensaje de error o permiso de geolocalización */}
        {geolocationError && (
          <div className="pointer-events-none absolute inset-x-3 top-20 z-20 flex justify-center sm:top-18">
            <div
              role="alert"
              className="pointer-events-auto flex w-full max-w-md items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/95 px-3.5 py-2.5 text-xs text-amber-950 shadow-md backdrop-blur-sm"
            >
              <span className="flex-1 leading-relaxed">{geolocationError}</span>
              <button
                type="button"
                onClick={() => setGeolocationStatus('idle', null)}
                aria-label="Cerrar aviso de ubicación"
                className="cursor-pointer rounded-lg p-1 text-amber-800 hover:bg-amber-100"
              >
                <CloseIcon />
              </button>
            </div>
          </div>
        )}

        {/* Aviso no intrusivo */}
        {phaseNotice && (
          <div className="pointer-events-none absolute inset-x-3 bottom-24 z-20 flex justify-center sm:bottom-22 sm:justify-end">
            <div
              role="status"
              className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border border-slate-200 bg-white/95 p-3.5 shadow-xl backdrop-blur-md"
            >
              <div className="flex-1">
                <p className="text-xs font-bold text-slate-900">{phaseNotice.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {phaseNotice.message}
                </p>
              </div>
              <button
                type="button"
                onClick={clearPhaseNotice}
                aria-label="Cerrar aviso"
                className="cursor-pointer rounded-lg p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                <CloseIcon />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal de creación y edición */}
      {formMode !== 'closed' && (
        <BusinessFormModal
          key={`${formMode}-${editingBusiness?.id ?? 'new'}`}
          mode={formMode}
          editingBusiness={editingBusiness}
          hidden={isPickingLocation}
        />
      )}

      {/* Modal de registro de visita comercial (vincula automáticamente el recorrido activo) */}
      {activeVisitBusiness && (
        <VisitFormModal
          key={`visit-${activeVisitBusiness.id}`}
          business={activeVisitBusiness}
          activeTrackId={activeTrack?.id ?? null}
        />
      )}

      <GpsSettingsModal />
      <StartTrackModal />

      {activeSection === 'tracks' && <TrackHistoryPanel />}
    </main>
  );
}
