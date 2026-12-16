import type {
  AlertsResponse,
  AlertThresholds,
  HealthResponse,
  HistoryResponse,
  OverviewResponse,
  StationDetailResponse,
  StationReadingsResponse,
  StationsResponse,
} from '@/types/api';

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/+$/, '') || 'http://localhost:4000';

export const POLL_INTERVAL_MS =
  Math.max(30, Number(process.env.NEXT_PUBLIC_POLL_INTERVAL_SECONDS || 300)) * 1000;

export const CONFIGURED_STATIONS_LIST = [
  { id: 12046, shortName: 'Perungudi', fullName: 'Perungudi, Chennai - TNPCB' },
  { id: 11581, shortName: 'Arumbakkam', fullName: 'Arumbakkam, Chennai - TNPCB' },
  { id: 11579, shortName: 'Kodungaiyur', fullName: 'Kodungaiyur, Chennai - TNPCB' },
  { id: 11578, shortName: 'Royapuram', fullName: 'Royapuram, Chennai - TNPCB' },
] as const;

export const DEFAULT_THRESHOLDS: AlertThresholds = {
  pm25: 60,
  pm10: 100,
  no2: 80,
  so2: 80,
  co: 2000,
  o3: 100,
};

async function apiGet<T>(path: string, signal?: AbortSignal): Promise<T> {
  const url = `${API_BASE_URL}${path}`;
  const response = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    cache: 'no-store',
    signal,
  });

  if (!response.ok) {
    let errorMessage = `Backend API returned HTTP ${response.status}`;
    try {
      const errBody = await response.json();
      if (errBody?.message) errorMessage = errBody.message;
    } catch {
      // ignore non-json error body
    }
    throw new Error(errorMessage);
  }

  return (await response.json()) as T;
}

export function fetchHealth(signal?: AbortSignal): Promise<HealthResponse> {
  return apiGet<HealthResponse>('/api/health', signal);
}

export function fetchOverview(forceRefresh = false, signal?: AbortSignal): Promise<OverviewResponse> {
  return apiGet<OverviewResponse>(
    `/api/overview${forceRefresh ? '?refresh=true' : ''}`,
    signal
  );
}

export function fetchStations(forceRefresh = false, signal?: AbortSignal): Promise<StationsResponse> {
  return apiGet<StationsResponse>(
    `/api/stations${forceRefresh ? '?refresh=true' : ''}`,
    signal
  );
}

export function fetchStationDetail(
  stationId: number,
  forceRefresh = false,
  signal?: AbortSignal
): Promise<StationDetailResponse> {
  return apiGet<StationDetailResponse>(
    `/api/stations/${stationId}${forceRefresh ? '?refresh=true' : ''}`,
    signal
  );
}

export function fetchStationReadings(
  stationId: number,
  forceRefresh = false,
  signal?: AbortSignal
): Promise<StationReadingsResponse> {
  return apiGet<StationReadingsResponse>(
    `/api/readings/${stationId}${forceRefresh ? '?refresh=true' : ''}`,
    signal
  );
}

export function fetchStationHistory(
  stationId: number,
  params: {
    parameter: string;
    range: '24h' | '7d' | '30d';
    sensorId?: number;
    refresh?: boolean;
  },
  signal?: AbortSignal
): Promise<HistoryResponse> {
  const qs = new URLSearchParams({
    parameter: params.parameter,
    range: params.range,
  });
  if (params.sensorId) qs.set('sensorId', String(params.sensorId));
  if (params.refresh) qs.set('refresh', 'true');
  return apiGet<HistoryResponse>(`/api/readings/${stationId}/history?${qs.toString()}`, signal);
}

export function fetchAlerts(
  thresholds?: Partial<AlertThresholds>,
  forceRefresh = false,
  signal?: AbortSignal
): Promise<AlertsResponse> {
  const qs = new URLSearchParams();
  if (thresholds) {
    for (const [k, v] of Object.entries(thresholds)) {
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
        qs.set(k, String(v));
      }
    }
  }
  if (forceRefresh) qs.set('refresh', 'true');
  const queryStr = qs.toString();
  return apiGet<AlertsResponse>(`/api/alerts${queryStr ? `?${queryStr}` : ''}`, signal);
}

export function formatValue(value: number | null | undefined, maxDecimals = 2): string {
  if (value === null || value === undefined || Number.isNaN(value)) return 'N/A';
  if (value === 0) return '0';
  const abs = Math.abs(value);
  if (abs < 0.01) {
    return Number(value.toFixed(4)).toString();
  }
  return Number(value.toFixed(maxDecimals)).toString();
}

export function formatUnit(unit: string | null | undefined): string {
  if (!unit) return '';
  const trimmed = unit.trim();
  if (trimmed === 'c' || trimmed === 'C') return '°C';
  return trimmed;
}

export function formatAge(ageMinutes: number | null | undefined): string {
  if (ageMinutes === null || ageMinutes === undefined) return 'No timestamp';
  if (ageMinutes < 1) return 'Just reported';
  if (ageMinutes < 60) return `${ageMinutes}m ago`;
  const hours = Math.floor(ageMinutes / 60);
  const mins = ageMinutes % 60;
  if (hours < 24) return mins > 0 ? `${hours}h ${mins}m ago` : `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ${hours % 24}h ago`;
}
