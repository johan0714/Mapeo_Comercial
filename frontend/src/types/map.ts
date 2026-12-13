export interface Coordinates {
  lat: number;
  lng: number;
}

export interface UserLocation extends Coordinates {
  accuracy: number;
  heading: number | null;
  speed: number | null;
  timestamp: number;
}

export type GeolocationStatus =
  | 'idle'
  | 'locating'
  | 'active'
  | 'denied'
  | 'unavailable'
  | 'error';

/**
 * Contrato desacoplado para proveedores de mapas base.
 * Permite reemplazar OpenStreetMap o sumar un proveedor offline autorizado
 * (ej. servidor local de mosaicos MBTiles/PMTiles) sin alterar los datos geográficos.
 */
export interface MapTileProvider {
  id: string;
  name: string;
  description: string;
  urlTemplate: string;
  attribution: string;
  minZoom: number;
  maxZoom: number;
  supportsOffline: boolean;
}

export type AppSection =
  | 'map'
  | 'businesses'
  | 'tracks'
  | 'coverage'
  | 'settings';
