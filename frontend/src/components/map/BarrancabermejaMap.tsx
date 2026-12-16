import { useEffect, useRef, type RefObject } from 'react';
import L from 'leaflet';
import { useMapUiStore } from '@/stores/useMapUiStore';
import {
  BUSINESS_STATUS_META,
  isRentalPropertyCategory,
  isWorkshopOnlyCategory,
  type Business,
} from '@/types/business';
import type { CityCoverageReport, CoverageLevel } from '@/types/coverage';
import type { Coordinates } from '@/types/map';
import { resolveTrackColor, type Track } from '@/types/track';
import { formatDistance, splitTrackIntoSegments } from '@/utils/geo';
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
  draftLocation: Coordinates | null;
  navigationTarget: Coordinates | null;
  activeTrack: Track | null;
  viewingTrack: Track | null;
  showCoverageOverlay: boolean;
  coverageReport: CityCoverageReport | null;
  coverageTracks: Track[];
  selectedSectorId: string | null;
  isPickingLocation: boolean;
  isPickingDestination: boolean;
  onSelectBusiness: (businessId: string) => void;
  onSelectSector: (sectorId: string) => void;
  onPickMapLocation: (lat: number, lng: number) => void;
  onQuickAddAtLocation: (lat: number, lng: number) => void;
  onSelectNavigationTarget: (lat: number, lng: number) => void;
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
    sectorColor: '#107E3E',
    sectorFillOpacity: 0.12,
    cellColor: '#107E3E',
    cellFillOpacity: 0.34,
  },
  partial: {
    label: 'Parcialmente explorado',
    sectorColor: '#C86400',
    sectorFillOpacity: 0.09,
    sectorDash: '5 4',
    cellColor: '#C86400',
    cellFillOpacity: 0.24,
  },
  pending: {
    label: 'Pendiente por explorar',
    sectorColor: '#556B82',
    sectorFillOpacity: 0.06,
    sectorDash: '3 5',
    cellColor: '#788FA6',
    cellFillOpacity: 0.14,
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
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

function escapeHtml(raw: string): string {
  return raw
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * Símbolo interno minimalista por categoría comercial dentro del marcador.
 */
function getCategoryGlyphSvg(category: string): string {
  const lower = category.toLowerCase();
  if (lower.includes('taller')) {
    return '<path d="M13 10.5L19 16.5M19 10.5L13 16.5" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/>';
  }
  if (lower.includes('llanta') || lower.includes('freno')) {
    return '<circle cx="16" cy="13.5" r="4.2" stroke="#ffffff" stroke-width="1.8" fill="none"/><circle cx="16" cy="13.5" r="1.4" fill="#ffffff"/>';
  }
  if (lower.includes('lubricante') || lower.includes('filtro')) {
    return '<path d="M16 9.5C16 9.5 12.6 13.2 12.6 15.1C12.6 17 14.1 18.2 16 18.2C17.9 18.2 19.4 17 19.4 15.1C19.4 13.2 16 9.5 16 9.5Z" fill="#ffffff"/>';
  }
  if (lower.includes('eléctrico') || lower.includes('electrico')) {
    return '<polygon points="16.8,9.2 12.8,14.2 15.8,14.2 15.2,18.2 19.2,13.2 16.2,13.2" fill="#ffffff"/>';
  }
  if (lower.includes('mayorista') || lower.includes('distribuidor')) {
    return '<rect x="12.5" y="10.2" width="7" height="6.6" rx="1" stroke="#ffffff" stroke-width="1.7" fill="none"/><line x1="12.5" y1="13" x2="19.5" y2="13" stroke="#ffffff" stroke-width="1.4"/>';
  }
  if (lower.includes('accesorio') || lower.includes('casco')) {
    return '<path d="M12.2 15.2A3.8 3.8 0 0 1 19.8 15.2V16.6H12.2V15.2Z" fill="#ffffff"/>';
  }
  // Repuestos generales / Otro: tuerca hexagonal geométrica
  return '<polygon points="16,9.8 19.2,11.6 19.2,15.4 16,17.2 12.8,15.4 12.8,11.6" stroke="#ffffff" stroke-width="1.7" fill="none"/><circle cx="16" cy="13.5" r="1.4" fill="#ffffff"/>';
}

function createBusinessMarkerIcon(
  colorHex: string,
  category: string,
  isSelected: boolean,
): L.DivIcon {
  const isRental = isRentalPropertyCategory(category);
  const isWorkshopOnly = isWorkshopOnlyCategory(category);

  // 1. Marcador diferenciado para "Local para arrendar": placa cuadrada redondeada verde petróleo (#0F766E)
  // con ícono de local/casa + punto de estado en la esquina superior derecha.
  if (isRental) {
    const size = isSelected ? 38 : 32;
    const halo = isSelected
      ? `<rect x="2" y="2" width="28" height="24" rx="7" fill="#0F766E" opacity="0.22" />`
      : '';

    return L.divIcon({
      className: 'business-marker-wrapper',
      html: `
        <svg width="${size}" height="${size}" viewBox="0 0 32 36" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter: drop-shadow(0 2px 5px rgba(15,118,110,0.34));">
          ${halo}
          <path d="M9 4H23C25.76 4 28 6.24 28 9V21C28 23.76 25.76 26 23 26H19.4L16 33L12.6 26H9C6.24 26 4 23.76 4 21V9C4 6.24 6.24 4 9 4Z" fill="#0F766E" stroke="#ffffff" stroke-width="2" stroke-linejoin="round"/>
          <path d="M10.2 14.2L16 9.4L21.8 14.2" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M11.8 13.6V20.2H20.2V13.6" stroke="#ffffff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
          <rect x="14.5" y="16.4" width="3" height="3.8" rx="0.5" fill="#ffffff"/>
          <circle cx="26.5" cy="6.5" r="4.2" fill="${colorHex}" stroke="#ffffff" stroke-width="1.7"/>
        </svg>
      `,
      iconSize: [size, size],
      iconAnchor: [size / 2, size],
      tooltipAnchor: [0, -size + 6],
    });
  }

  // 2. Marcador diferenciado para "Solo taller": escudo hexagonal gris acero (#2B3A4A)
  // con llave inglesa en blanco + punto de estado en la esquina superior derecha.
  if (isWorkshopOnly) {
    const size = isSelected ? 38 : 32;
    const halo = isSelected
      ? `<circle cx="16" cy="15" r="14" fill="#2B3A4A" opacity="0.22" />`
      : '';

    return L.divIcon({
      className: 'business-marker-wrapper',
      html: `
        <svg width="${size}" height="${size}" viewBox="0 0 32 36" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter: drop-shadow(0 2px 5px rgba(43,58,74,0.34));">
          ${halo}
          <path d="M16 3L27 8.5V19.5L16 33L5 19.5V8.5L16 3Z" fill="#2B3A4A" stroke="#ffffff" stroke-width="2" stroke-linejoin="round"/>
          <path d="M19.8 10.6C18.5 10.1 17 10.4 16 11.4C15.1 12.3 14.8 13.6 15.2 14.8L11.4 18.6C10.9 19.1 10.9 19.9 11.4 20.4C11.9 20.9 12.7 20.9 13.2 20.4L17 16.6C18.2 17 19.5 16.7 20.4 15.8C21.4 14.8 21.7 13.3 21.2 12L19.2 14L17.8 12.6L19.8 10.6Z" fill="#ffffff"/>
          <circle cx="26.5" cy="6.5" r="4.2" fill="${colorHex}" stroke="#ffffff" stroke-width="1.7"/>
        </svg>
      `,
      iconSize: [size, size],
      iconAnchor: [size / 2, size],
      tooltipAnchor: [0, -size + 6],
    });
  }

  // 3. Establecimientos de repuestos / refacciones: pin clásico con color de estado y símbolo mecánico
  const size = isSelected ? 36 : 30;
  const ring = isSelected
    ? `<circle cx="16" cy="13.5" r="13.5" fill="${colorHex}" opacity="0.18" />`
    : '';
  const glyph = getCategoryGlyphSvg(category);

  return L.divIcon({
    className: 'business-marker-wrapper',
    html: `
      <svg width="${size}" height="${size}" viewBox="0 0 32 36" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter: drop-shadow(0 2px 4px rgba(28,31,34,0.24));">
        ${ring}
        <path d="M16 2C9.65 2 4.5 7.15 4.5 13.5C4.5 21.4 16 33.5 16 33.5C16 33.5 27.5 21.4 27.5 13.5C27.5 7.15 22.35 2 16 2Z" fill="${colorHex}" stroke="#ffffff" stroke-width="2"/>
        ${glyph}
      </svg>
    `,
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
    tooltipAnchor: [0, -size + 6],
  });
}

const DRAFT_PIN_ICON = L.divIcon({
  className: 'draft-business-marker-wrapper',
  html: `
    <svg width="34" height="38" viewBox="0 0 32 36" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter: drop-shadow(0 3px 6px rgba(0,100,217,0.38));">
      <circle cx="16" cy="13.5" r="14" fill="#0064D9" opacity="0.2" />
      <path d="M16 2C9.65 2 4.5 7.15 4.5 13.5C4.5 21.4 16 33.5 16 33.5C16 33.5 27.5 21.4 27.5 13.5C27.5 7.15 22.35 2 16 2Z" fill="#0064D9" stroke="#ffffff" stroke-width="2.2"/>
      <line x1="16" y1="9.2" x2="16" y2="17.8" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round"/>
      <line x1="11.7" y1="13.5" x2="20.3" y2="13.5" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round"/>
    </svg>
  `,
  iconSize: [34, 38],
  iconAnchor: [17, 36],
  tooltipAnchor: [0, -32],
});

const DESTINATION_PIN_ICON = L.divIcon({
  className: 'destination-marker-wrapper',
  html: `
    <svg width="34" height="38" viewBox="0 0 32 36" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter: drop-shadow(0 3px 6px rgba(198,40,40,0.36));">
      <circle cx="16" cy="13.5" r="14" fill="#C62828" opacity="0.18" />
      <path d="M16 2C9.65 2 4.5 7.15 4.5 13.5C4.5 21.4 16 33.5 16 33.5C16 33.5 27.5 21.4 27.5 13.5C27.5 7.15 22.35 2 16 2Z" fill="#C62828" stroke="#ffffff" stroke-width="2.2"/>
      <polygon points="11.5,14 20.5,9.8 16.5,18.8 15.5,15 11.5,14" fill="#ffffff"/>
    </svg>
  `,
  iconSize: [34, 38],
  iconAnchor: [17, 36],
  tooltipAnchor: [0, -32],
});

export function BarrancabermejaMap({
  controllerRef,
  businesses,
  selectedBusinessId,
  draftLocation,
  navigationTarget,
  activeTrack,
  viewingTrack,
  showCoverageOverlay,
  coverageReport,
  coverageTracks,
  selectedSectorId,
  isPickingLocation,
  isPickingDestination,
  onSelectBusiness,
  onSelectSector,
  onPickMapLocation,
  onQuickAddAtLocation,
  onSelectNavigationTarget,
}: BarrancabermejaMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const coverageLayerRef = useRef<L.LayerGroup | null>(null);
  const trackLayerRef = useRef<L.LayerGroup | null>(null);
  const userLocationLayerRef = useRef<L.LayerGroup | null>(null);
  const geoDataLayerRef = useRef<L.LayerGroup | null>(null);
  const draftPinLayerRef = useRef<L.LayerGroup | null>(null);
  const destinationLayerRef = useRef<L.LayerGroup | null>(null);
  const lastFittedTrackIdRef = useRef<string | null>(null);
  const lastFittedSectorIdRef = useRef<string | null>(null);

  const activeTileProviderId = useMapUiStore((state) => state.activeTileProviderId);
  const userLocation = useMapUiStore((state) => state.userLocation);
  const viewportRequest = useMapUiStore((state) => state.viewportRequest);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }

    const map = L.map(container, {
      center: [BARRANCABERMEJA_CENTER.lat, BARRANCABERMEJA_CENTER.lng],
      zoom: BARRANCABERMEJA_DEFAULT_ZOOM,
      zoomControl: false,
      doubleClickZoom: false,
      attributionControl: true,
    });

    const coverageLayer = L.layerGroup().addTo(map);
    const trackLayer = L.layerGroup().addTo(map);
    const geoDataLayer = L.layerGroup().addTo(map);
    const draftPinLayer = L.layerGroup().addTo(map);
    const destinationLayer = L.layerGroup().addTo(map);
    const userLocationLayer = L.layerGroup().addTo(map);

    L.control
      .scale({
        imperial: false,
        maxWidth: 100,
        position: 'bottomleft',
      })
      .addTo(map);

    mapRef.current = map;
    coverageLayerRef.current = coverageLayer;
    trackLayerRef.current = trackLayer;
    geoDataLayerRef.current = geoDataLayer;
    draftPinLayerRef.current = draftPinLayer;
    destinationLayerRef.current = destinationLayer;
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
      draftPinLayerRef.current = null;
      destinationLayerRef.current = null;
      map.remove();
      mapRef.current = null;
    };
  }, [controllerRef]);

  // Capa base separada de datos geográficos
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

  // Capa de cobertura territorial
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

    for (const summary of coverageReport.sectors) {
      const style = COVERAGE_STYLES[summary.level];
      const isSelected = summary.sector.id === selectedSectorId;
      const bounds: L.LatLngBoundsExpression = [
        [summary.sector.bounds.south, summary.sector.bounds.west],
        [summary.sector.bounds.north, summary.sector.bounds.east],
      ];

      const rect = L.rectangle(bounds, {
        color: isSelected ? '#0064D9' : style.sectorColor,
        weight: isSelected ? 2.5 : 1.5,
        dashArray: isSelected ? undefined : style.sectorDash,
        fillColor: style.sectorColor,
        fillOpacity: isSelected ? style.sectorFillOpacity + 0.06 : style.sectorFillOpacity,
      });

      rect.bindTooltip(
        `<div style="font-size:12px;font-weight:600;color:#1D2D3E">${escapeHtml(summary.sector.name)}</div>
         <div style="font-size:11px;color:#556B82;margin-top:2px">${style.label} · ${summary.coveragePercent}%</div>
         <div style="font-size:11px;color:#556B82">${formatDistance(summary.distanceMeters)} · ${summary.businessIds.length} establecimiento(s)</div>`,
        { sticky: true, opacity: 0.98 },
      );

      rect.on('click', () => {
        if (!isPickingLocation) {
          onSelectSector(summary.sector.id);
        }
      });

      rect.addTo(layer);

      if (isSelected && lastFittedSectorIdRef.current !== summary.sector.id) {
        map.invalidateSize({ animate: false });
        const size = map.getSize();
        if (size.x > 0 && size.y > 0) {
          map.fitBounds(bounds, { padding: [48, 48], maxZoom: 15 });
          lastFittedSectorIdRef.current = summary.sector.id;
        } else {
          window.requestAnimationFrame(() => {
            map.invalidateSize({ animate: false });
            map.fitBounds(bounds, { padding: [48, 48], maxZoom: 15, animate: false });
            lastFittedSectorIdRef.current = summary.sector.id;
          });
        }
      }
    }

    for (const cell of coverageReport.cells) {
      const style = COVERAGE_STYLES[cell.level];
      const cellBounds: L.LatLngBoundsExpression = [
        [cell.bounds.south, cell.bounds.west],
        [cell.bounds.north, cell.bounds.east],
      ];

      L.rectangle(cellBounds, {
        color: style.cellColor,
        weight: 0.9,
        fillColor: style.cellColor,
        fillOpacity: style.cellFillOpacity,
        interactive: true,
      })
        .bindTooltip(
          `<div style="font-size:11px;font-weight:600;color:#1D2D3E">Cuadrante · ${style.label}</div>
           <div style="font-size:11px;color:#556B82">${cell.validPoints} pts GPS · ${formatDistance(cell.distanceMeters)}</div>`,
          { sticky: true },
        )
        .addTo(layer);
    }

    for (const track of coverageTracks) {
      if (track.points.length < 2) {
        continue;
      }
      const trackColor = resolveTrackColor(track.color, '#0064D9');
      const { continuousSegments, gapJumps } = splitTrackIntoSegments(track.points);
      for (const segment of continuousSegments) {
        if (segment.length < 2) {
          continue;
        }
        const latLngs: L.LatLngExpression[] = segment.map((pt) => [
          pt.latitude,
          pt.longitude,
        ]);
        L.polyline(latLngs, {
          color: trackColor,
          weight: 3.5,
          opacity: 0.85,
          interactive: false,
        }).addTo(layer);
      }

      for (const jump of gapJumps) {
        L.polyline(
          [
            [jump.from.latitude, jump.from.longitude],
            [jump.to.latitude, jump.to.longitude],
          ],
          {
            color: '#788FA6',
            weight: 2,
            opacity: 0.6,
            dashArray: '5 7',
            interactive: false,
          },
        ).addTo(layer);
      }
    }
  }, [
    showCoverageOverlay,
    coverageReport,
    coverageTracks,
    selectedSectorId,
    isPickingLocation,
    onSelectSector,
  ]);

  // Recorrido activo o histórico seleccionado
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
    const allLatLngs: L.LatLngExpression[] = track.points.map((pt) => [
      pt.latitude,
      pt.longitude,
    ]);
    const { continuousSegments, gapJumps } = splitTrackIntoSegments(track.points);
    const strokeColor = resolveTrackColor(
      track.color,
      isHistorical ? '#0064D9' : '#107E3E',
    );

    if (allLatLngs.length >= 2) {
      for (const segment of continuousSegments) {
        if (segment.length < 2) {
          continue;
        }
        const segLatLngs: L.LatLngExpression[] = segment.map((pt) => [
          pt.latitude,
          pt.longitude,
        ]);
        L.polyline(segLatLngs, {
          color: strokeColor,
          weight: 4,
          opacity: 0.9,
          lineJoin: 'round',
          lineCap: 'round',
        }).addTo(layer);
      }

      // Saltos por pantalla apagada o pérdida de señal en línea punteada discreta
      for (const jump of gapJumps) {
        L.polyline(
          [
            [jump.from.latitude, jump.from.longitude],
            [jump.to.latitude, jump.to.longitude],
          ],
          {
            color: '#788FA6',
            weight: 2.5,
            opacity: 0.8,
            dashArray: '6 8',
          },
        )
          .bindTooltip(
            `<div style="font-size:11px;font-weight:600;color:#1D2D3E">Corte de señal GPS</div>
             <div style="font-size:10px;color:#556B82">Tramo sin puntos intermedios (${formatDistance(jump.distanceMeters)})</div>`,
            { sticky: true },
          )
          .addTo(layer);
      }

      if (isHistorical && lastFittedTrackIdRef.current !== track.id) {
        const bounds = L.latLngBounds(allLatLngs);
        map.invalidateSize({ animate: false });
        const size = map.getSize();
        if (size.x > 0 && size.y > 0) {
          map.fitBounds(bounds, { padding: [56, 56], maxZoom: 17 });
          lastFittedTrackIdRef.current = track.id;
        } else {
          window.requestAnimationFrame(() => {
            map.invalidateSize({ animate: false });
            map.fitBounds(bounds, { padding: [56, 56], maxZoom: 17, animate: false });
            lastFittedTrackIdRef.current = track.id;
          });
        }
      }
    } else if (isHistorical && lastFittedTrackIdRef.current !== track.id) {
      map.invalidateSize({ animate: false });
      const size = map.getSize();
      if (size.x > 0 && size.y > 0) {
        map.flyTo(allLatLngs[0], 17, { duration: 0.7 });
      } else {
        window.requestAnimationFrame(() => {
          map.invalidateSize({ animate: false });
          map.setView(allLatLngs[0], 17, { animate: false });
        });
      }
      lastFittedTrackIdRef.current = track.id;
    }

    L.circleMarker(allLatLngs[0], {
      radius: 6,
      color: '#ffffff',
      weight: 2,
      fillColor: '#107E3E',
      fillOpacity: 1,
    })
      .bindTooltip('Inicio del recorrido', { direction: 'top' })
      .addTo(layer);

    if (allLatLngs.length >= 2) {
      const last = allLatLngs[allLatLngs.length - 1];
      L.circleMarker(last, {
        radius: 5.5,
        color: '#ffffff',
        weight: 2,
        fillColor: isHistorical ? '#1D2D3E' : '#107E3E',
        fillOpacity: 1,
      })
        .bindTooltip(isHistorical ? 'Fin del recorrido' : 'Último punto GPS', {
          direction: 'top',
        })
        .addTo(layer);
    }
  }, [activeTrack, viewingTrack]);

  // Marcadores de establecimientos por estado y categoría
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
        icon: createBusinessMarkerIcon(meta.colorHex, business.category, isSelected),
        zIndexOffset: isSelected ? 800 : 300,
      });

      marker.bindTooltip(
        `<div style="font-size:12px;font-weight:600;color:#1D2D3E">${escapeHtml(business.name)}</div>
         <div style="font-size:11px;color:#556B82">${escapeHtml(business.category)} · ${escapeHtml(meta.label)}</div>`,
        {
          direction: 'top',
          opacity: 0.98,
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

  // Doble clic / doble toque rápido en el mapa para registrar un establecimiento en esa coordenada
  useEffect(() => {
    const map = mapRef.current;
    if (!map) {
      return;
    }

    const handleDoubleClick = (event: L.LeafletMouseEvent) => {
      if (isPickingLocation) {
        return;
      }

      const target = event.originalEvent?.target as HTMLElement | null;
      if (target?.closest('.business-marker-wrapper')) {
        return;
      }

      onQuickAddAtLocation(
        Number(event.latlng.lat.toFixed(6)),
        Number(event.latlng.lng.toFixed(6)),
      );
    };

    map.on('dblclick', handleDoubleClick);
    return () => {
      map.off('dblclick', handleDoubleClick);
    };
  }, [isPickingLocation, onQuickAddAtLocation]);

  // Marcador temporal del punto fijado al crear un establecimiento
  useEffect(() => {
    const layer = draftPinLayerRef.current;
    if (!layer) {
      return;
    }

    layer.clearLayers();
    if (!draftLocation) {
      return;
    }

    L.marker([draftLocation.lat, draftLocation.lng], {
      icon: DRAFT_PIN_ICON,
      zIndexOffset: 950,
      interactive: false,
    })
      .bindTooltip(
        `<div style="font-size:11px;font-weight:600;color:#0064D9">Nuevo establecimiento</div>
         <div style="font-size:10px;font-family:monospace;color:#556B82">${draftLocation.lat.toFixed(5)}, ${draftLocation.lng.toFixed(5)}</div>`,
        { direction: 'top', permanent: false },
      )
      .addTo(layer);
  }, [draftLocation]);

  // Pulsación larga (celular) o clic derecho (PC) o modo "Ir a punto" para navegar con Google Maps
  useEffect(() => {
    const map = mapRef.current;
    const container = containerRef.current;
    if (!map || !container) {
      return;
    }

    const handleContextMenu = (event: L.LeafletMouseEvent) => {
      if (isPickingLocation) {
        return;
      }
      event.originalEvent?.preventDefault();
      onSelectNavigationTarget(
        Number(event.latlng.lat.toFixed(6)),
        Number(event.latlng.lng.toFixed(6)),
      );
    };

    const handleDestinationClick = (event: L.LeafletMouseEvent) => {
      if (!isPickingDestination) {
        return;
      }
      onSelectNavigationTarget(
        Number(event.latlng.lat.toFixed(6)),
        Number(event.latlng.lng.toFixed(6)),
      );
    };

    if (isPickingDestination) {
      container.style.cursor = 'crosshair';
    }

    map.on('contextmenu', handleContextMenu);
    map.on('click', handleDestinationClick);

    return () => {
      if (isPickingDestination && !isPickingLocation) {
        container.style.cursor = '';
      }
      map.off('contextmenu', handleContextMenu);
      map.off('click', handleDestinationClick);
    };
  }, [isPickingLocation, isPickingDestination, onSelectNavigationTarget]);

  // Marcador de destino seleccionado para ir con Google Maps
  useEffect(() => {
    const layer = destinationLayerRef.current;
    if (!layer) {
      return;
    }

    layer.clearLayers();
    if (!navigationTarget) {
      return;
    }

    L.marker([navigationTarget.lat, navigationTarget.lng], {
      icon: DESTINATION_PIN_ICON,
      zIndexOffset: 940,
      interactive: false,
    })
      .bindTooltip(
        `<div style="font-size:11px;font-weight:600;color:#C62828">Destino seleccionado</div>
         <div style="font-size:10px;font-family:monospace;color:#556B82">${navigationTarget.lat.toFixed(5)}, ${navigationTarget.lng.toFixed(5)}</div>`,
        { direction: 'top' },
      )
      .addTo(layer);
  }, [navigationTarget]);

  // Selección manual de punto en el mapa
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

  // Ubicación GPS actual del usuario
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
        color: '#0064D9',
        weight: 1.25,
        fillColor: '#0064D9',
        fillOpacity: 0.1,
        interactive: false,
      }).addTo(layer);
    }

    L.marker(latLng, {
      icon: USER_LOCATION_ICON,
      zIndexOffset: 1000,
    })
      .bindPopup(
        `<div style="font-size:12px;line-height:1.45;color:#1D2D3E">
          <strong>Ubicación actual</strong><br/>
          <span style="font-family:monospace">${userLocation.lat.toFixed(5)}, ${userLocation.lng.toFixed(5)}</span><br/>
          Precisión: ±${Math.round(userLocation.accuracy)} m
        </div>`,
      )
      .addTo(layer);
  }, [userLocation]);

  // Solicitudes de centrado (protegido contra tamaño 0x0 al volver desde otra sección)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !viewportRequest) {
      return;
    }

    const { lat, lng } = viewportRequest.center;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return;
    }

    const applyCenter = (animate: boolean) => {
      map.invalidateSize({ animate: false });
      const size = map.getSize();
      if (size.x <= 0 || size.y <= 0) {
        return false;
      }
      if (animate) {
        map.flyTo([lat, lng], viewportRequest.zoom, { duration: 0.7 });
      } else {
        map.setView([lat, lng], viewportRequest.zoom, { animate: false });
      }
      return true;
    };

    if (applyCenter(true)) {
      return;
    }

    const frameId = window.requestAnimationFrame(() => {
      applyCenter(false);
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [viewportRequest]);

  return (
    <div
      ref={containerRef}
      className="h-full w-full"
      role="region"
      aria-label="Mapa interactivo de Barrancabermeja"
    />
  );
}
