import { useEffect, useRef, type RefObject } from 'react';
import L from 'leaflet';
import { useMapUiStore } from '@/stores/useMapUiStore';
import { BUSINESS_STATUS_META, type Business } from '@/types/business';
import type { CityCoverageReport, CoverageLevel } from '@/types/coverage';
import type { Coordinates } from '@/types/map';
import type { Track } from '@/types/track';
import { formatDistance } from '@/utils/geo';
import {
  BARRANCABERMEJA_CENTER,
  BARRANCABERMEJA_DEFAULT_ZOOM,
  getTileProviderById,
} from '@/utils/mapConfig';

export interface MapControllerHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  getCenter: () => Coordinates;
}

interface BarrancabermejaMapProps {
  controllerRef: RefObject<MapControllerHandle | null>;
  businesses: Business[];
  selectedBusinessId: string | null;
  activeTrack: Track | null;
  viewingTrack: Track | null;
  showCoverageOverlay: boolean;
  coverageReport: CityCoverageReport | null;
  coverageTracks: Track[];
  selectedSectorId: string | null;
  isPickingLocation: boolean;
  onSelectBusiness: (businessId: string) => void;
  onSelectSector: (sectorId: string) => void;
  onPickMapLocation: (lat: number, lng: number) => void;
}

const COVERAGE_STYLES: Record<
  CoverageLevel,
  {
    label: string;
    sectorColor: string;
    sectorFillOpacity: number;
    sectorDash?: string;
    cellColor: string;
    cellFillOpacity: number;
  }
> = {
  explored: {
    label: 'Explorado',
    sectorColor: '#059669',
    sectorFillOpacity: 0.14,
    cellColor: '#10b981',
    cellFillOpacity: 0.4,
  },
  partial: {
    label: 'Parcialmente explorado',
    sectorColor: '#d97706',
    sectorFillOpacity: 0.11,
    sectorDash: '6 4',
    cellColor: '#f59e0b',
    cellFillOpacity: 0.3,
  },
  pending: {
    label: 'Pendiente por explorar',
    sectorColor: '#64748b',
    sectorFillOpacity: 0.08,
    sectorDash: '4 6',
    cellColor: '#94a3b8',
    cellFillOpacity: 0.15,
  },
};

const USER_LOCATION_ICON = L.divIcon({
  className: 'user-location-marker-wrapper',
  html: `
    <div class="user-location-marker">
      <span class="user-location-pulse"></span>
      <span class="user-location-dot"></span>
    </div>
  `,
  iconSize: [20, 20],
  iconAnchor: [10, 10],
});

function escapeHtml(raw: string): string {
  return raw
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function createBusinessMarkerIcon(colorHex: string, isSelected: boolean): L.DivIcon {
  const size = isSelected ? 38 : 32;
  const ring = isSelected
    ? `<circle cx="16" cy="14" r="13" fill="none" stroke="#0f172a" stroke-width="2.2" opacity="0.28" />`
    : '';

  return L.divIcon({
    className: 'business-marker-wrapper',
    html: `
      <svg width="${size}" height="${size}" viewBox="0 0 32 36" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter: drop-shadow(0 3px 5px rgba(15,23,42,0.32));">
        ${ring}
        <path d="M16 2C9.373 2 4 7.373 4 14C4 22.25 16 34 16 34C16 34 28 22.25 28 14C28 7.373 22.627 2 16 2Z" fill="${colorHex}" stroke="#ffffff" stroke-width="2.2"/>
        <circle cx="16" cy="14" r="5" fill="#ffffff"/>
      </svg>
    `,
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
    tooltipAnchor: [0, -size + 6],
  });
}

export function BarrancabermejaMap({
  controllerRef,
  businesses,
  selectedBusinessId,
  activeTrack,
  viewingTrack,
  showCoverageOverlay,
  coverageReport,
  coverageTracks,
  selectedSectorId,
  isPickingLocation,
  onSelectBusiness,
  onSelectSector,
  onPickMapLocation,
}: BarrancabermejaMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const coverageLayerRef = useRef<L.LayerGroup | null>(null);
  const trackLayerRef = useRef<L.LayerGroup | null>(null);
  const userLocationLayerRef = useRef<L.LayerGroup | null>(null);
  const geoDataLayerRef = useRef<L.LayerGroup | null>(null);
  const lastFittedTrackIdRef = useRef<string | null>(null);
  const lastFittedSectorIdRef = useRef<string | null>(null);

  const activeTileProviderId = useMapUiStore((state) => state.activeTileProviderId);
  const userLocation = useMapUiStore((state) => state.userLocation);
  const viewportRequest = useMapUiStore((state) => state.viewportRequest);

  // Inicializa el mapa Leaflet una sola vez y separa la capa base de las capas geográficas
  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }

    const map = L.map(container, {
      center: [BARRANCABERMEJA_CENTER.lat, BARRANCABERMEJA_CENTER.lng],
      zoom: BARRANCABERMEJA_DEFAULT_ZOOM,
      zoomControl: false,
      attributionControl: true,
    });

    const coverageLayer = L.layerGroup().addTo(map);
    const trackLayer = L.layerGroup().addTo(map);
    const geoDataLayer = L.layerGroup().addTo(map);
    const userLocationLayer = L.layerGroup().addTo(map);

    L.control
      .scale({
        imperial: false,
        maxWidth: 110,
        position: 'bottomleft',
      })
      .addTo(map);

    mapRef.current = map;
    coverageLayerRef.current = coverageLayer;
    trackLayerRef.current = trackLayer;
    geoDataLayerRef.current = geoDataLayer;
    userLocationLayerRef.current = userLocationLayer;
    controllerRef.current = {
      zoomIn: () => map.zoomIn(),
      zoomOut: () => map.zoomOut(),
      getCenter: () => {
        const center = map.getCenter();
        return {
          lat: Number(center.lat.toFixed(6)),
          lng: Number(center.lng.toFixed(6)),
        };
      },
    };

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
    });
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      controllerRef.current = null;
      tileLayerRef.current = null;
      coverageLayerRef.current = null;
      trackLayerRef.current = null;
      userLocationLayerRef.current = null;
      geoDataLayerRef.current = null;
      map.remove();
      mapRef.current = null;
    };
  }, [controllerRef]);

  // Capa configurable de cobertura de sectores, cuadrantes de calles y recorridos filtrados
  useEffect(() => {
    const layer = coverageLayerRef.current;
    const map = mapRef.current;
    if (!layer || !map) {
      return;
    }

    layer.clearLayers();

    if (!showCoverageOverlay || !coverageReport) {
      lastFittedSectorIdRef.current = null;
      return;
    }

    // 1. Sectores urbanos de Barrancabermeja
    for (const summary of coverageReport.sectors) {
      const style = COVERAGE_STYLES[summary.level];
      const isSelected = summary.sector.id === selectedSectorId;
      const bounds: L.LatLngBoundsExpression = [
        [summary.sector.bounds.south, summary.sector.bounds.west],
        [summary.sector.bounds.north, summary.sector.bounds.east],
      ];

      const rect = L.rectangle(bounds, {
        color: isSelected ? '#0f172a' : style.sectorColor,
        weight: isSelected ? 3 : 1.8,
        dashArray: isSelected ? undefined : style.sectorDash,
        fillColor: style.sectorColor,
        fillOpacity: isSelected ? style.sectorFillOpacity + 0.08 : style.sectorFillOpacity,
      });

      rect.bindTooltip(
        `<div style="font-size:12px;font-weight:700">${escapeHtml(summary.sector.name)}</div>
         <div style="font-size:11px;color:#334155">${style.label} · ${summary.coveragePercent}%</div>
         <div style="font-size:11px;color:#475569">Recorrido: ${formatDistance(summary.distanceMeters)} · Negocios: ${summary.businessIds.length}</div>`,
        { sticky: true, opacity: 0.96 },
      );

      rect.on('click', () => {
        if (!isPickingLocation) {
          onSelectSector(summary.sector.id);
        }
      });

      rect.addTo(layer);

      if (isSelected && lastFittedSectorIdRef.current !== summary.sector.id) {
        map.fitBounds(bounds, { padding: [44, 44], maxZoom: 15 });
        lastFittedSectorIdRef.current = summary.sector.id;
      }
    }

    // 2. Cuadrantes de calles cubiertos y parciales (malla configurable)
    for (const cell of coverageReport.cells) {
      const style = COVERAGE_STYLES[cell.level];
      const cellBounds: L.LatLngBoundsExpression = [
        [cell.bounds.south, cell.bounds.west],
        [cell.bounds.north, cell.bounds.east],
      ];

      L.rectangle(cellBounds, {
        color: style.cellColor,
        weight: 1,
        fillColor: style.cellColor,
        fillOpacity: style.cellFillOpacity,
        interactive: true,
      })
        .bindTooltip(
          `<div style="font-size:11px;font-weight:600">Cuadrante: ${style.label}</div>
           <div style="font-size:11px;color:#475569">${cell.validPoints} pts GPS · ${formatDistance(cell.distanceMeters)}</div>`,
          { sticky: true },
        )
        .addTo(layer);
    }

    // 3. Superposición de todos los recorridos GPS filtrados por fecha
    for (const track of coverageTracks) {
      if (track.points.length < 2) {
        continue;
      }
      const latLngs: L.LatLngExpression[] = track.points.map((pt) => [
        pt.latitude,
        pt.longitude,
      ]);
      L.polyline(latLngs, {
        color: '#0284c7',
        weight: 3.5,
        opacity: 0.72,
        interactive: false,
      }).addTo(layer);
    }
  }, [
    showCoverageOverlay,
    coverageReport,
    coverageTracks,
    selectedSectorId,
    isPickingLocation,
    onSelectSector,
  ]);

  // Dibuja el recorrido GPS activo o el recorrido histórico seleccionado sobre el mapa
  useEffect(() => {
    const layer = trackLayerRef.current;
    const map = mapRef.current;
    if (!layer || !map) {
      return;
    }

    layer.clearLayers();

    const trackToDraw =
      viewingTrack && viewingTrack.points.length > 0
        ? { track: viewingTrack, isHistorical: true }
        : activeTrack && activeTrack.points.length > 0
          ? { track: activeTrack, isHistorical: false }
          : null;

    if (!trackToDraw) {
      lastFittedTrackIdRef.current = null;
      return;
    }

    const { track, isHistorical } = trackToDraw;
    const latLngs: L.LatLngExpression[] = track.points.map((pt) => [
      pt.latitude,
      pt.longitude,
    ]);

    const strokeColor = isHistorical ? '#4f46e5' : '#059669';

    if (latLngs.length >= 2) {
      const polyline = L.polyline(latLngs, {
        color: strokeColor,
        weight: 5,
        opacity: 0.88,
        lineJoin: 'round',
        lineCap: 'round',
      }).addTo(layer);

      if (isHistorical && lastFittedTrackIdRef.current !== track.id) {
        map.fitBounds(polyline.getBounds(), { padding: [52, 52], maxZoom: 17 });
        lastFittedTrackIdRef.current = track.id;
      }
    } else if (isHistorical && lastFittedTrackIdRef.current !== track.id) {
      map.flyTo(latLngs[0], 17, { duration: 0.7 });
      lastFittedTrackIdRef.current = track.id;
    }

    // Punto de inicio
    L.circleMarker(latLngs[0], {
      radius: 7,
      color: '#ffffff',
      weight: 2.5,
      fillColor: '#16a34a',
      fillOpacity: 1,
    })
      .bindTooltip('Inicio del recorrido', { direction: 'top' })
      .addTo(layer);

    // Punto final o último punto capturado
    if (latLngs.length >= 2) {
      const last = latLngs[latLngs.length - 1];
      L.circleMarker(last, {
        radius: 6.5,
        color: '#ffffff',
        weight: 2.5,
        fillColor: isHistorical ? '#dc2626' : '#059669',
        fillOpacity: 1,
      })
        .bindTooltip(isHistorical ? 'Fin del recorrido' : 'Último punto GPS', {
          direction: 'top',
        })
        .addTo(layer);
    }
  }, [activeTrack, viewingTrack]);

  // Carga o intercambia el proveedor de mapa base de forma independiente a los datos geográficos
  useEffect(() => {
    const map = mapRef.current;
    if (!map) {
      return;
    }

    if (tileLayerRef.current) {
      tileLayerRef.current.remove();
      tileLayerRef.current = null;
    }

    const provider = getTileProviderById(activeTileProviderId);
    const tileLayer = L.tileLayer(provider.urlTemplate, {
      attribution: provider.attribution,
      minZoom: provider.minZoom,
      maxZoom: provider.maxZoom,
    });

    tileLayer.addTo(map);
    tileLayerRef.current = tileLayer;
  }, [activeTileProviderId]);

  // Renderiza marcadores de establecimientos filtrados con color por estado comercial
  useEffect(() => {
    const layer = geoDataLayerRef.current;
    if (!layer) {
      return;
    }

    layer.clearLayers();

    for (const business of businesses) {
      const meta = BUSINESS_STATUS_META[business.status];
      const isSelected = business.id === selectedBusinessId;

      const marker = L.marker([business.latitude, business.longitude], {
        icon: createBusinessMarkerIcon(meta.colorHex, isSelected),
        zIndexOffset: isSelected ? 800 : 300,
      });

      marker.bindTooltip(
        `<div style="font-size:12px;font-weight:600">${escapeHtml(business.name)}</div>
         <div style="font-size:11px;color:#475569">${escapeHtml(meta.label)}</div>`,
        {
          direction: 'top',
          opacity: 0.96,
        },
      );

      marker.on('click', () => {
        if (!isPickingLocation) {
          onSelectBusiness(business.id);
        }
      });

      marker.addTo(layer);
    }
  }, [businesses, selectedBusinessId, isPickingLocation, onSelectBusiness]);

  // Modo selección manual de punto en el mapa
  useEffect(() => {
    const map = mapRef.current;
    const container = containerRef.current;
    if (!map || !container) {
      return;
    }

    if (!isPickingLocation) {
      container.style.cursor = '';
      return;
    }

    container.style.cursor = 'crosshair';

    const handleMapClick = (event: L.LeafletMouseEvent) => {
      onPickMapLocation(event.latlng.lat, event.latlng.lng);
    };

    map.on('click', handleMapClick);

    return () => {
      container.style.cursor = '';
      map.off('click', handleMapClick);
    };
  }, [isPickingLocation, onPickMapLocation]);

  // Dibuja la ubicación GPS actual y su radio de precisión aproximado
  useEffect(() => {
    const layer = userLocationLayerRef.current;
    if (!layer) {
      return;
    }

    layer.clearLayers();

    if (!userLocation) {
      return;
    }

    const latLng: L.LatLngExpression = [userLocation.lat, userLocation.lng];

    if (Number.isFinite(userLocation.accuracy) && userLocation.accuracy > 0) {
      L.circle(latLng, {
        radius: Math.min(userLocation.accuracy, 500),
        color: '#2563eb',
        weight: 1.5,
        fillColor: '#3b82f6',
        fillOpacity: 0.14,
        interactive: false,
      }).addTo(layer);
    }

    L.marker(latLng, {
      icon: USER_LOCATION_ICON,
      zIndexOffset: 1000,
    })
      .bindPopup(
        `<div style="font-size:13px;line-height:1.4">
          <strong>Tu ubicación actual</strong><br/>
          Lat: ${userLocation.lat.toFixed(5)}<br/>
          Lng: ${userLocation.lng.toFixed(5)}<br/>
          Precisión: ±${Math.round(userLocation.accuracy)} m
        </div>`,
      )
      .addTo(layer);
  }, [userLocation]);

  // Atiende solicitudes explícitas de centrado
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !viewportRequest) {
      return;
    }

    map.flyTo([viewportRequest.center.lat, viewportRequest.center.lng], viewportRequest.zoom, {
      duration: 0.8,
    });
  }, [viewportRequest]);

  return (
    <div
      ref={containerRef}
      className="h-full w-full bg-slate-200"
      role="region"
      aria-label="Mapa interactivo de Barrancabermeja"
    />
  );
}
