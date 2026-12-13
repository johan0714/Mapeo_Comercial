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
    colorHex: '#B45309',
    badgeBgClass: 'bg-[#FEF7EC]',
    badgeTextClass: 'text-[#92400E]',
    dotClass: 'bg-[#B45309]',
    activeRingClass: 'border-[#B45309] bg-[#FEF7EC] text-[#78350F]',
  },
  visited: {
    id: 'visited',
    label: 'Visitado',
    shortLabel: 'Visitados',
    colorHex: '#0F4C5C',
    badgeBgClass: 'bg-[#E8F1F3]',
    badgeTextClass: 'text-[#0F4C5C]',
    dotClass: 'bg-[#0F4C5C]',
    activeRingClass: 'border-[#0F4C5C] bg-[#E8F1F3] text-[#0B3A47]',
  },
  verified: {
    id: 'verified',
    label: 'Verificado',
    shortLabel: 'Verificados',
    colorHex: '#0D7A5F',
    badgeBgClass: 'bg-[#E6F4EF]',
    badgeTextClass: 'text-[#0D7A5F]',
    dotClass: 'bg-[#0D7A5F]',
    activeRingClass: 'border-[#0D7A5F] bg-[#E6F4EF] text-[#085A45]',
  },
  to_verify: {
    id: 'to_verify',
    label: 'Por verificar',
    shortLabel: 'Por verificar',
    colorHex: '#5B4B8A',
    badgeBgClass: 'bg-[#F1EFF8]',
    badgeTextClass: 'text-[#4C3D75]',
    dotClass: 'bg-[#5B4B8A]',
    activeRingClass: 'border-[#5B4B8A] bg-[#F1EFF8] text-[#3E3161]',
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
