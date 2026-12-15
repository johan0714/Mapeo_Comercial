import type { OutboxOperation } from '@/types/offline';

export interface SyncReceiptResult {
  operation_id: string;
  entity_type: string;
  entity_id: string;
  action: string;
  status: 'applied' | 'duplicate' | 'conflict_resolved' | 'rejected';
  message: string;
  server_version: number | null;
  server_updated_at: string | null;
}

export interface SyncBatchResponse {
  processed: number;
  applied: number;
  duplicates: number;
  conflicts_resolved: number;
  rejected: number;
  results: SyncReceiptResult[];
  server_time: string;
}

export interface UploadedPhotoResponse {
  id: string;
  business_id: string;
  file_path: string;
  original_filename: string;
  mime_type: string;
  size_bytes: number;
  created_at: string;
}

export interface RemoteBusinessDto {
  id: string;
  name: string;
  category: string;
  address: string;
  phone: string;
  description: string | null;
  latitude: number;
  longitude: number;
  location_source: 'gps' | 'manual' | 'imported';
  status: 'pending' | 'visited' | 'verified' | 'to_verify';
  version: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface RemoteVisitDto {
  id: string;
  business_id: string;
  track_id: string | null;
  visited_at: string;
  latitude: number | null;
  longitude: number | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface RemoteTrackPointDto {
  id: string;
  track_id: string;
  latitude: number;
  longitude: number;
  accuracy_meters: number | null;
  speed_mps: number | null;
  altitude_meters: number | null;
  heading_degrees: number | null;
  recorded_at: string;
  created_at: string;
}

export interface RemoteTrackDto {
  id: string;
  mode: 'manual' | 'automatic';
  status: 'recording' | 'paused' | 'completed';
  started_at: string;
  ended_at: string | null;
  duration_seconds: number;
  distance_meters: number;
  point_count: number;
  color?: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  points?: RemoteTrackPointDto[];
}

export class ApiClientError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = 'ApiClientError';
    this.statusCode = statusCode;
  }
}

export function getApiConfig(): { baseUrl: string; authToken: string } {
  const rawBaseUrl =
    (import.meta.env.VITE_API_BASE_URL as string | undefined) ??
    'http://127.0.0.1:5000';
  const authToken =
    (import.meta.env.VITE_API_AUTH_TOKEN as string | undefined) ?? '';

  return {
    baseUrl: rawBaseUrl.replace(/\/+$/, ''),
    authToken: authToken.trim(),
  };
}

export function isApiSyncConfigured(): boolean {
  const { baseUrl, authToken } = getApiConfig();
  return Boolean(baseUrl && authToken);
}

function buildAuthHeaders(extra?: Record<string, string>): HeadersInit {
  const { authToken } = getApiConfig();
  const headers: Record<string, string> = {
    ...(extra ?? {}),
  };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }
  return headers;
}

async function parseErrorMessage(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { message?: string; error?: string };
    return data.message ?? data.error ?? `Error HTTP ${response.status}`;
  } catch {
    return `Error HTTP ${response.status}`;
  }
}

export async function postSyncBatch(
  operations: OutboxOperation[],
  deviceId = 'web-client',
): Promise<SyncBatchResponse> {
  const { baseUrl } = getApiConfig();
  const response = await fetch(`${baseUrl}/api/v1/sync`, {
    method: 'POST',
    headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({
      device_id: deviceId,
      operations: operations.map((op) => ({
        operation_id: op.operationId,
        entity_type: op.entityType,
        entity_id: op.entityId,
        action: op.action,
        payload: op.payload,
        created_at: op.createdAt,
      })),
    }),
  });

  if (!response.ok) {
    throw new ApiClientError(await parseErrorMessage(response), response.status);
  }

  return (await response.json()) as SyncBatchResponse;
}

export async function uploadBusinessPhotoApi(params: {
  businessId: string;
  photoId: string;
  fileName: string;
  blob: Blob;
  operationId: string;
}): Promise<UploadedPhotoResponse> {
  const { baseUrl } = getApiConfig();
  const formData = new FormData();
  formData.append('photo_id', params.photoId);
  formData.append('file', params.blob, params.fileName);

  const response = await fetch(
    `${baseUrl}/api/v1/businesses/${encodeURIComponent(params.businessId)}/photos`,
    {
      method: 'POST',
      headers: buildAuthHeaders({
        'X-Operation-Id': params.operationId,
      }),
      body: formData,
    },
  );

  if (!response.ok) {
    throw new ApiClientError(await parseErrorMessage(response), response.status);
  }

  return (await response.json()) as UploadedPhotoResponse;
}

export async function fetchBusinessesApi(): Promise<RemoteBusinessDto[]> {
  const { baseUrl } = getApiConfig();
  const response = await fetch(
    `${baseUrl}/api/v1/businesses?include_deleted=true`,
    {
      method: 'GET',
      headers: buildAuthHeaders(),
    },
  );
  if (!response.ok) {
    throw new ApiClientError(await parseErrorMessage(response), response.status);
  }
  const data = (await response.json()) as { items: RemoteBusinessDto[] };
  return data.items ?? [];
}

export async function fetchVisitsApi(): Promise<RemoteVisitDto[]> {
  const { baseUrl } = getApiConfig();
  const response = await fetch(`${baseUrl}/api/v1/visits`, {
    method: 'GET',
    headers: buildAuthHeaders(),
  });
  if (!response.ok) {
    throw new ApiClientError(await parseErrorMessage(response), response.status);
  }
  const data = (await response.json()) as { items: RemoteVisitDto[] };
  return data.items ?? [];
}

export async function fetchTracksWithPointsApi(): Promise<RemoteTrackDto[]> {
  const { baseUrl } = getApiConfig();
  const response = await fetch(
    `${baseUrl}/api/v1/tracks?include_points=true`,
    {
      method: 'GET',
      headers: buildAuthHeaders(),
    },
  );
  if (!response.ok) {
    throw new ApiClientError(await parseErrorMessage(response), response.status);
  }
  const data = (await response.json()) as { items: RemoteTrackDto[] };
  return data.items ?? [];
}
