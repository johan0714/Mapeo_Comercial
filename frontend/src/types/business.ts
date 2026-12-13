export type BusinessStatus = 'pending' | 'visited' | 'verified' | 'to_verify';

export type BusinessStatusFilter = 'all' | BusinessStatus;

export type LocationSource = 'gps' | 'manual' | 'imported';

export interface BusinessStatusMeta {
  id: BusinessStatus;
  label: string;
  shortLabel: string;
  colorHex: string;
  badgeBgClass: string;
  badgeTextClass: string;
  dotClass: string;
  activeRingClass: string;
}

export const BUSINESS_STATUS_ORDER: BusinessStatus[] = [
  'pending',
  'visited',
  'verified',
  'to_verify',
];

export const BUSINESS_STATUS_META: Record<BusinessStatus, BusinessStatusMeta> = {
  pending: {
    id: 'pending',
    label: 'Pendiente',
    shortLabel: 'Pendientes',
    colorHex: '#d97706',
    badgeBgClass: 'bg-amber-50',
    badgeTextClass: 'text-amber-800',
    dotClass: 'bg-amber-500',
    activeRingClass: 'ring-amber-500 border-amber-500 bg-amber-50 text-amber-900',
  },
  visited: {
    id: 'visited',
    label: 'Visitado',
    shortLabel: 'Visitados',
    colorHex: '#2563eb',
    badgeBgClass: 'bg-blue-50',
    badgeTextClass: 'text-blue-800',
    dotClass: 'bg-blue-600',
    activeRingClass: 'ring-blue-500 border-blue-600 bg-blue-50 text-blue-900',
  },
  verified: {
    id: 'verified',
    label: 'Verificado',
    shortLabel: 'Verificados',
    colorHex: '#059669',
    badgeBgClass: 'bg-emerald-50',
    badgeTextClass: 'text-emerald-800',
    dotClass: 'bg-emerald-600',
    activeRingClass: 'ring-emerald-500 border-emerald-600 bg-emerald-50 text-emerald-900',
  },
  to_verify: {
    id: 'to_verify',
    label: 'Por verificar',
    shortLabel: 'Por verificar',
    colorHex: '#7c3aed',
    badgeBgClass: 'bg-violet-50',
    badgeTextClass: 'text-violet-800',
    dotClass: 'bg-violet-600',
    activeRingClass: 'ring-violet-500 border-violet-600 bg-violet-50 text-violet-900',
  },
};

export const LOCATION_SOURCE_LABELS: Record<LocationSource, string> = {
  gps: 'GPS del dispositivo',
  manual: 'Manual en mapa',
  imported: 'Importada',
};

export const BUSINESS_CATEGORIES = [
  'Repuestos generales',
  'Taller y repuestos',
  'Llantas y frenos',
  'Lubricantes y filtros',
  'Eléctricos e iluminación',
  'Accesorios y cascos',
  'Mayorista / Distribuidor',
  'Otro',
] as const;

import type { SyncStatus } from '@/types/offline';

export interface BusinessPhoto {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  previewUrl: string;
  blob?: Blob;
  remotePath?: string | null;
  syncStatus?: SyncStatus;
  createdAt: string;
}

export interface Business {
  id: string;
  name: string;
  category: string;
  address: string;
  phone: string;
  description: string;
  latitude: number;
  longitude: number;
  locationSource: LocationSource;
  photos: BusinessPhoto[];
  status: BusinessStatus;
  version?: number;
  syncStatus?: SyncStatus;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface BusinessInput {
  name: string;
  category: string;
  address: string;
  phone: string;
  description: string;
  latitude: number;
  longitude: number;
  locationSource: LocationSource;
  photos: BusinessPhoto[];
  status: BusinessStatus;
}

export type BusinessStatusCounts = Record<BusinessStatus, number>;

export const EMPTY_STATUS_COUNTS: BusinessStatusCounts = {
  pending: 0,
  visited: 0,
  verified: 0,
  to_verify: 0,
};
