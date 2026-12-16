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
    colorHex: '#C86400',
    badgeBgClass: 'bg-[#FFF3E6]',
    badgeTextClass: 'text-[#A04F00]',
    dotClass: 'bg-[#C86400]',
    activeRingClass: 'border-[#C86400] bg-[#FFF3E6] text-[#8A4300]',
  },
  visited: {
    id: 'visited',
    label: 'Visitado',
    shortLabel: 'Visitados',
    colorHex: '#0064D9',
    badgeBgClass: 'bg-[#EBF3FE]',
    badgeTextClass: 'text-[#0052B4]',
    dotClass: 'bg-[#0064D9]',
    activeRingClass: 'border-[#0064D9] bg-[#EBF3FE] text-[#004699]',
  },
  verified: {
    id: 'verified',
    label: 'Verificado',
    shortLabel: 'Verificados',
    colorHex: '#107E3E',
    badgeBgClass: 'bg-[#EBF7F0]',
    badgeTextClass: 'text-[#0C6531]',
    dotClass: 'bg-[#107E3E]',
    activeRingClass: 'border-[#107E3E] bg-[#EBF7F0] text-[#0A5328]',
  },
  to_verify: {
    id: 'to_verify',
    label: 'Por verificar',
    shortLabel: 'Por verificar',
    colorHex: '#6C47B8',
    badgeBgClass: 'bg-[#F3EFFC]',
    badgeTextClass: 'text-[#55349A]',
    dotClass: 'bg-[#6C47B8]',
    activeRingClass: 'border-[#6C47B8] bg-[#F3EFFC] text-[#452880]',
  },
};

export const LOCATION_SOURCE_LABELS: Record<LocationSource, string> = {
  gps: 'GPS del dispositivo',
  manual: 'Manual en mapa',
  imported: 'Importada',
};

export const WORKSHOP_ONLY_CATEGORY = 'Solo taller' as const;
export const RENTAL_CATEGORY = 'Local para arrendar' as const;

export const BUSINESS_CATEGORIES = [
  'Repuestos generales',
  'Taller y repuestos',
  WORKSHOP_ONLY_CATEGORY,
  RENTAL_CATEGORY,
  'Llantas y frenos',
  'Lubricantes y filtros',
  'Eléctricos e iluminación',
  'Accesorios y cascos',
  'Mayorista / Distribuidor',
  'Otro',
] as const;

export function isRentalPropertyCategory(category: string): boolean {
  const lower = category.trim().toLowerCase();
  return (
    lower.includes('arriendo') ||
    lower.includes('arrendar') ||
    lower.includes('alquiler')
  );
}

export function isWorkshopOnlyCategory(category: string): boolean {
  return category.trim().toLowerCase() === 'solo taller';
}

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
