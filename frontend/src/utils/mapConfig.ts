import type { Coordinates, MapTileProvider } from '@/types/map';

/**
 * Coordenadas centrales de Barrancabermeja, Santander, Colombia.
 */
export const BARRANCABERMEJA_CENTER: Coordinates = {
  lat: 7.0653,
  lng: -73.8547,
};

export const BARRANCABERMEJA_DEFAULT_ZOOM = 14;
export const USER_LOCATION_FOCUS_ZOOM = 17;

/**
 * Proveedores de mapas base separados de los datos geográficos de negocio.
 * Nota: OpenStreetMap estándar se usa únicamente para consulta en línea y
 * no debe emplearse para descarga masiva de mosaicos offline. En fases
 * posteriores se puede registrar aquí un proveedor offline autorizado.
 */
export const MAP_TILE_PROVIDERS: MapTileProvider[] = [
  {
    id: 'osm-standard',
    name: 'OpenStreetMap Estándar',
    description: 'Mapa base comunitario en línea de calles y sectores.',
    urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
    minZoom: 5,
    maxZoom: 19,
    supportsOffline: false,
  },
];

export const DEFAULT_TILE_PROVIDER_ID = 'osm-standard';

export function getTileProviderById(providerId: string): MapTileProvider {
  return (
    MAP_TILE_PROVIDERS.find((provider) => provider.id === providerId) ??
    MAP_TILE_PROVIDERS[0]
  );
}
