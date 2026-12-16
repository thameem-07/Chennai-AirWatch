export type DataStatus = 'recent' | 'stale' | 'unavailable';

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface StationMeta {
  id: number;
  name: string;
  shortName: string;
  locality: string;
  owner: string;
  provider: string;
  instrumentType: string;
  timezone: string;
  coordinates: Coordinates | null;
  openaqExplorerUrl: string;
  isMonitor: boolean;
  isMobile: boolean;
}

export interface NormalizedSensor {
  sensorId: number;
  name: string;
  parameter: string;
  displayName: string;
  unit: string;
  datetimeFirstUtc: string | null;
  datetimeLastUtc: string | null;
  datetimeLastIST: string | null;
}

export interface NormalizedMeasurement {
  parameter: string;
  displayName: string;
  value: number | null;
  unit: string | null;
  sensorId: number | null;
  stationId: number;
  measuredAt: string | null;
  measuredAtIST: string | null;
  ageMinutes: number | null;
  status: DataStatus;
  reportedByStation: boolean;
  source: string;
}

export interface StationSummary extends StationMeta {
  dataStatus: DataStatus;
  availableSensorCount: number;
  reportingParameters: string[];
  latestMeasurementAt: string | null;
  latestMeasurementAtIST: string | null;
  lastFetchedAt: string | null;
  lastFetchedAtIST: string | null;
  isCached: boolean;
  error: string | null;
}

export interface StationsResponse {
  source: string;
  openaqConfigured: boolean;
  freshnessThresholdMinutes: number;
  generatedAtUtc: string;
  generatedAtIST: string;
  stations: StationSummary[];
}

export interface StationDetailResponse {
  station: StationMeta;
  source: string;
  sensors: NormalizedSensor[];
  datetimeFirstUtc: string | null;
  datetimeLastUtc: string | null;
  datetimeLastIST: string | null;
  lastFetchedAt: string | null;
  lastFetchedAtIST: string | null;
  dataStatus: DataStatus;
  isCached: boolean;
  error: string | null;
}

export interface StationReadingsResponse {
  station: {
    id: number;
    name: string;
    shortName: string;
    locality: string;
    owner: string;
    provider: string;
    instrumentType: string;
    coordinates: Coordinates | null;
    openaqExplorerUrl: string;
  };
  source: string;
  measurements: NormalizedMeasurement[];
  allSensorReadings: NormalizedMeasurement[];
  hasMultipleSensorsForSameParameter: boolean;
  lastFetchedAt: string | null;
  lastFetchedAtIST: string | null;
  latestMeasurementAt: string | null;
  latestMeasurementAtIST: string | null;
  freshnessThresholdMinutes: number;
  dataStatus: DataStatus;
  isCached: boolean;
  error: string | null;
}

export interface HistoryPoint {
  periodStartUtc: string;
  periodEndUtc: string;
  periodEndIST: string;
  value: number | null;
  min: number | null;
  max: number | null;
  avg: number | null;
  percentComplete: number | null;
  isGap: boolean;
}

export interface HistoryResponse {
  station: {
    id: number;
    name: string;
    shortName: string;
  };
  parameter: string;
  displayName: string;
  unit: string | null;
  sensorId: number | null;
  availableSensors: Array<{
    sensorId: number;
    parameter: string;
    unit: string;
    name: string;
  }>;
  range: string;
  datetimeFromUtc: string;
  datetimeToUtc: string;
  source: string;
  points: HistoryPoint[];
  statistics: {
    min: number | null;
    max: number | null;
    avg: number | null;
    validCount: number;
    expectedSlots: number;
    missingSlots: number;
  };
  lastFetchedAt: string | null;
  lastFetchedAtIST: string | null;
  dataStatus: DataStatus;
  isCached: boolean;
  error: string | null;
}

export interface OverviewPollutantCard {
  parameter: string;
  displayName: string;
  fullName: string;
  value: number | null;
  unit: string | null;
  sensorId: number | null;
  stationId: number | null;
  stationName: string | null;
  stationShortName: string | null;
  measuredAt: string | null;
  measuredAtIST: string | null;
  ageMinutes: number | null;
  status: DataStatus;
  stationReadings: Array<{
    stationId: number;
    stationName: string;
    stationShortName: string;
    sensorId: number | null;
    value: number | null;
    unit: string | null;
    measuredAt: string | null;
    measuredAtIST: string | null;
    status: DataStatus;
  }>;
  attributionNote: string;
}

export interface OverviewResponse {
  source: string;
  generatedAtUtc: string;
  generatedAtIST: string;
  lastFetchedAt: string | null;
  lastFetchedAtIST: string | null;
  openaqConfigured: boolean;
  apiConnectionStatus: 'online' | 'degraded' | 'setup_required' | 'error';
  freshnessThresholdMinutes: number;
  stationCounts: {
    total: number;
    recent: number;
    stale: number;
    unavailable: number;
    available: number;
  };
  pollutants: OverviewPollutantCard[];
  stations: StationSummary[];
  methodologyNote: string;
  error: string | null;
}

export interface AlertThresholds {
  pm25: number;
  pm10: number;
  no2: number;
  so2: number;
  co: number;
  o3: number;
}

export interface AlertItem {
  id: string;
  category: 'pollutant_threshold' | 'stale_data' | 'station_unavailable';
  severity: 'info' | 'warning' | 'critical';
  title: string;
  message: string;
  stationId: number;
  stationName: string;
  pollutant: string | null;
  displayName: string | null;
  actualValue: number | null;
  unit: string | null;
  threshold: number | null;
  measuredAt: string | null;
  measuredAtIST: string | null;
  thresholdLabel: string;
}

export interface AlertsResponse {
  source: string;
  disclaimer: string;
  thresholds: AlertThresholds;
  thresholdUnits: Record<keyof AlertThresholds, string>;
  freshnessThresholdMinutes: number;
  generatedAtUtc: string;
  generatedAtIST: string;
  lastFetchedAt: string | null;
  lastFetchedAtIST: string | null;
  openaqConfigured: boolean;
  counts: {
    total: number;
    critical: number;
    warning: number;
    info: number;
  };
  alerts: AlertItem[];
}

export interface HealthResponse {
  status: 'ok' | 'degraded';
  service: string;
  version: string;
  timestampUtc: string;
  timestampIST: string;
  openaq: {
    configured: boolean;
    baseUrl: string;
    status: 'configured' | 'setup_required';
    setupInstructions?: string;
  };
  settings: {
    freshnessThresholdMinutes: number;
    cacheTtlSeconds: number;
    requestTimeoutMs: number;
  };
  cache: {
    entries: number;
    hits: number;
    misses: number;
  };
}
