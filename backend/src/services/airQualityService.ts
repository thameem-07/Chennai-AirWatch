import type { AppConfig } from '../config/env.js';
import {
  CHENNAI_STATIONS,
  CORE_POLLUTANTS,
  PARAMETER_DESCRIPTORS,
  findConfiguredStation,
  type ConfiguredStation,
} from '../config/stations.js';
import type {
  AlertItem,
  AlertsResponse,
  AlertThresholds,
  Coordinates,
  DataStatus,
  HealthResponse,
  HistoryPoint,
  HistoryResponse,
  NormalizedMeasurement,
  NormalizedSensor,
  OverviewPollutantCard,
  OverviewResponse,
  StationDetailResponse,
  StationMeta,
  StationReadingsResponse,
  StationSummary,
} from '../types/api.js';
import type {
  OpenAQLatestReading,
  OpenAQLocation,
  OpenAQSensor,
} from '../types/openaq.js';
import { SafeCache } from '../utils/cache.js';
import type { Logger } from '../utils/logger.js';
import {
  computeDateRange,
  determineDataStatus,
  formatIST,
  nowTimestamps,
} from '../utils/time.js';
import { OpenAQClient, OpenAQError } from './openaqClient.js';

const DATA_SOURCE_LABEL = 'OpenAQ API v3';

export const DEFAULT_ALERT_THRESHOLDS: AlertThresholds = {
  pm25: 60,
  pm10: 100,
  no2: 80,
  so2: 80,
  co: 2000,
  o3: 100,
};

export const ALERT_THRESHOLD_UNITS: Record<keyof AlertThresholds, string> = {
  pm25: 'µg/m³',
  pm10: 'µg/m³',
  no2: 'µg/m³',
  so2: 'µg/m³',
  co: 'µg/m³',
  o3: 'µg/m³',
};

interface CachedStationBundle {
  location: OpenAQLocation | null;
  sensors: OpenAQSensor[];
  latest: OpenAQLatestReading[];
  fetchedAtUtc: string;
}

interface CachedHistoryBundle {
  points: HistoryPoint[];
  unit: string | null;
  sensorId: number | null;
  availableSensors: Array<{ sensorId: number; parameter: string; unit: string; name: string }>;
  fetchedAtUtc: string;
}

function normalizeParameterName(rawName: string | undefined | null): string {
  if (!rawName) return 'unknown';
  return rawName.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
}

function getDisplayName(paramCode: string, apiDisplayName?: string | null): string {
  const known = PARAMETER_DESCRIPTORS[paramCode];
  if (known) return known.displayName;
  if (apiDisplayName && apiDisplayName.trim().length > 0) return apiDisplayName.trim();
  return paramCode.toUpperCase();
}

function extractValidCoordinates(
  coords?: { latitude?: number | null; longitude?: number | null } | null
): Coordinates | null {
  if (!coords) return null;
  const { latitude, longitude } = coords;
  if (
    typeof latitude === 'number' &&
    typeof longitude === 'number' &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  ) {
    return { latitude, longitude };
  }
  return null;
}

/**
 * Safely compares a real sensor reading against a threshold in µg/m³.
 * Only performs exact SI mass conversion (µg/m³ <-> mg/m³).
 * Never compares incompatible units (e.g., ppm vs µg/m³).
 */
function convertToUgPerM3IfCompatible(value: number, unit: string | null): number | null {
  if (!unit) return null;
  const cleaned = unit.trim().toLowerCase().replace(/\s+/g, '');
  if (
    cleaned === 'µg/m³' ||
    cleaned === 'ug/m³' ||
    cleaned === 'µg/m3' ||
    cleaned === 'ug/m3'
  ) {
    return value;
  }
  if (cleaned === 'mg/m³' || cleaned === 'mg/m3') {
    return value * 1000;
  }
  return null;
}

export class AirQualityService {
  private readonly config: AppConfig;
  private readonly client: OpenAQClient;
  private readonly cache: SafeCache;
  private readonly logger: Logger;

  constructor(options: {
    config: AppConfig;
    client: OpenAQClient;
    cache?: SafeCache;
    logger: Logger;
  }) {
    this.config = options.config;
    this.client = options.client;
    this.cache = options.cache ?? new SafeCache();
    this.logger = options.logger;
  }

  public getConfiguredStations(): readonly ConfiguredStation[] {
    return CHENNAI_STATIONS;
  }

  public getHealth(): HealthResponse {
    const now = nowTimestamps();
    return {
      status: this.config.openaqConfigured ? 'ok' : 'degraded',
      service: 'Chennai AirWatch API',
      version: '1.0.0',
      timestampUtc: now.utc,
      timestampIST: now.ist,
      openaq: {
        configured: this.config.openaqConfigured,
        baseUrl: this.config.openaqBaseUrl,
        status: this.config.openaqConfigured ? 'configured' : 'setup_required',
        ...(this.config.openaqConfigured
          ? {}
          : {
              setupInstructions:
                'Register for a free API key at https://explore.openaq.org/register, copy backend/.env.example to backend/.env, set OPENAQ_API_KEY, and restart the backend server.',
            }),
      },
      settings: {
        freshnessThresholdMinutes: this.config.freshnessThresholdMinutes,
        cacheTtlSeconds: this.config.cacheTtlSeconds,
        requestTimeoutMs: this.config.openaqTimeoutMs,
      },
      cache: this.cache.stats(),
    };
  }

  private buildStationMeta(
    cfg: ConfiguredStation,
    location: OpenAQLocation | null
  ): StationMeta {
    return {
      id: cfg.id,
      name: location?.name || cfg.name,
      shortName: cfg.shortName,
      locality: location?.locality || cfg.locality,
      owner: location?.owner?.name || cfg.owner,
      provider: location?.provider?.name || cfg.provider,
      instrumentType:
        location?.instruments && location.instruments.length > 0
          ? location.instruments.map((i) => i.name).join(', ')
          : cfg.instrumentType,
      timezone: location?.timezone || 'Asia/Kolkata',
      // Coordinates strictly come from OpenAQ metadata — never fabricated!
      coordinates: extractValidCoordinates(location?.coordinates),
      openaqExplorerUrl: cfg.openaqExplorerUrl,
      isMonitor: location?.isMonitor ?? true,
      isMobile: location?.isMobile ?? false,
    };
  }

  private async fetchStationBundle(
    stationId: number,
    forceRefresh: boolean = false
  ): Promise<{
    bundle: CachedStationBundle | null;
    isCached: boolean;
    error: string | null;
  }> {
    const cacheKey = `station:${stationId}:bundle`;

    if (!forceRefresh) {
      const fresh = this.cache.getFresh<CachedStationBundle>(cacheKey);
      if (fresh) {
        return { bundle: fresh.value, isCached: true, error: null };
      }
    }

    if (!this.client.isConfigured()) {
      return {
        bundle: null,
        isCached: false,
        error:
          'OpenAQ API key is not configured. Set OPENAQ_API_KEY in backend/.env to fetch live government station measurements.',
      };
    }

    try {
      const [location, sensors, latest] = await Promise.all([
        this.client.getLocation(stationId),
        this.client.getLocationSensors(stationId),
        this.client.getLocationLatest(stationId),
      ]);

      // Ensure every latest reading has corresponding sensor metadata via /v3/sensors/{sensorId} if missing
      const knownSensorIds = new Set(sensors.map((s) => s.id));
      const missingSensorIds = [
        ...new Set(
          latest
            .map((r) => r.sensorsId)
            .filter((id) => typeof id === 'number' && !knownSensorIds.has(id))
        ),
      ];

      if (missingSensorIds.length > 0) {
        const extraSensors = await Promise.all(
          missingSensorIds.map(async (sid) => {
            try {
              return await this.client.getSensor(sid);
            } catch {
              return null;
            }
          })
        );
        for (const s of extraSensors) {
          if (s) sensors.push(s);
        }
      }

      const bundle: CachedStationBundle = {
        location,
        sensors,
        latest,
        fetchedAtUtc: new Date().toISOString(),
      };

      this.cache.set(cacheKey, bundle, this.config.cacheTtlSeconds);
      return { bundle, isCached: false, error: null };
    } catch (err: unknown) {
      const message =
        err instanceof OpenAQError
          ? err.message
          : 'Failed to retrieve data from OpenAQ API v3.';

      this.logger.warn('OpenAQ station fetch failed', {
        stationId,
        error: message,
        code: err instanceof OpenAQError ? err.code : 'UNKNOWN',
      });

      const staleFallback = this.cache.getStaleFallback<CachedStationBundle>(cacheKey);
      if (staleFallback) {
        return {
          bundle: staleFallback.value,
          isCached: true,
          error: `Upstream request failed (${message}). Displaying previously fetched cached data from ${formatIST(staleFallback.value.fetchedAtUtc) ?? staleFallback.value.fetchedAtUtc}.`,
        };
      }

      return { bundle: null, isCached: false, error: message };
    }
  }

  private normalizeReadingsFromBundle(
    stationId: number,
    bundle: CachedStationBundle | null,
    referenceNow: Date = new Date()
  ): {
    allSensorReadings: NormalizedMeasurement[];
    measurements: NormalizedMeasurement[];
    hasMultipleSensorsForSameParameter: boolean;
    latestMeasurementAt: string | null;
    overallStatus: DataStatus;
  } {
    if (!bundle) {
      const unavailableDefaults: NormalizedMeasurement[] = CORE_POLLUTANTS.map((param) => ({
        parameter: param,
        displayName: getDisplayName(param),
        value: null,
        unit: PARAMETER_DESCRIPTORS[param]?.defaultUnit ?? null,
        sensorId: null,
        stationId,
        measuredAt: null,
        measuredAtIST: null,
        ageMinutes: null,
        status: 'unavailable',
        reportedByStation: false,
        source: DATA_SOURCE_LABEL,
      }));
      return {
        allSensorReadings: [],
        measurements: unavailableDefaults,
        hasMultipleSensorsForSameParameter: false,
        latestMeasurementAt: null,
        overallStatus: 'unavailable',
      };
    }

    const sensorMap = new Map<number, OpenAQSensor>();
    for (const s of bundle.sensors) {
      sensorMap.set(s.id, s);
    }

    const latestBySensorId = new Map<number, OpenAQLatestReading>();
    for (const reading of bundle.latest) {
      if (typeof reading.sensorsId === 'number') {
        const existing = latestBySensorId.get(reading.sensorsId);
        if (
          !existing ||
          new Date(reading.datetime?.utc ?? 0).getTime() >
            new Date(existing.datetime?.utc ?? 0).getTime()
        ) {
          latestBySensorId.set(reading.sensorsId, reading);
        }
      }
    }

    const allSensorReadings: NormalizedMeasurement[] = [];
    const seenSensorIds = new Set<number>();

    // First process every sensor listed on the station
    for (const sensor of bundle.sensors) {
      seenSensorIds.add(sensor.id);
      const paramCode = normalizeParameterName(sensor.parameter?.name);
      const displayName = getDisplayName(paramCode, sensor.parameter?.displayName);
      const unit = sensor.parameter?.units ?? null;

      const latestReading = latestBySensorId.get(sensor.id);
      const rawValue =
        latestReading !== undefined
          ? latestReading.value
          : sensor.latest !== undefined && sensor.latest !== null
            ? sensor.latest.value
            : null;
      const measuredAtUtc =
        latestReading?.datetime?.utc ??
        sensor.latest?.datetime?.utc ??
        null;

      const validValue =
        typeof rawValue === 'number' && Number.isFinite(rawValue) ? rawValue : null;

      const { status, ageMinutes } = determineDataStatus(
        validValue,
        measuredAtUtc,
        this.config.freshnessThresholdMinutes,
        referenceNow
      );

      allSensorReadings.push({
        parameter: paramCode,
        displayName,
        value: validValue,
        unit,
        sensorId: sensor.id,
        stationId,
        measuredAt: measuredAtUtc,
        measuredAtIST: formatIST(measuredAtUtc),
        ageMinutes,
        status,
        reportedByStation: true,
        source: DATA_SOURCE_LABEL,
      });
    }

    // Handle any latest readings whose sensor wasn't in bundle.sensors
    for (const [sid, reading] of latestBySensorId.entries()) {
      if (seenSensorIds.has(sid)) continue;
      const sensor = sensorMap.get(sid);
      const paramCode = normalizeParameterName(sensor?.parameter?.name ?? `sensor_${sid}`);
      const validValue =
        typeof reading.value === 'number' && Number.isFinite(reading.value)
          ? reading.value
          : null;
      const measuredAtUtc = reading.datetime?.utc ?? null;
      const { status, ageMinutes } = determineDataStatus(
        validValue,
        measuredAtUtc,
        this.config.freshnessThresholdMinutes,
        referenceNow
      );

      allSensorReadings.push({
        parameter: paramCode,
        displayName: getDisplayName(paramCode, sensor?.parameter?.displayName),
        value: validValue,
        unit: sensor?.parameter?.units ?? null,
        sensorId: sid,
        stationId,
        measuredAt: measuredAtUtc,
        measuredAtIST: formatIST(measuredAtUtc),
        ageMinutes,
        status,
        reportedByStation: true,
        source: DATA_SOURCE_LABEL,
      });
    }

    // Detect multiple sensors measuring the same pollutant (never silently merged!)
    const paramCounts = new Map<string, number>();
    for (const r of allSensorReadings) {
      paramCounts.set(r.parameter, (paramCounts.get(r.parameter) ?? 0) + 1);
    }
    const hasMultipleSensorsForSameParameter = [...paramCounts.values()].some((c) => c > 1);

    // Build measurements array preserving all reported sensors and noting missing core pollutants as unavailable
    const measurements: NormalizedMeasurement[] = [...allSensorReadings];
    const reportedParams = new Set(allSensorReadings.map((r) => r.parameter));
    for (const core of CORE_POLLUTANTS) {
      if (!reportedParams.has(core)) {
        measurements.push({
          parameter: core,
          displayName: getDisplayName(core),
          value: null,
          unit: PARAMETER_DESCRIPTORS[core]?.defaultUnit ?? null,
          sensorId: null,
          stationId,
          measuredAt: null,
          measuredAtIST: null,
          ageMinutes: null,
          status: 'unavailable',
          reportedByStation: false,
          source: DATA_SOURCE_LABEL,
        });
      }
    }

    // Determine latest measurement timestamp across all valid sensors
    let latestMs = -1;
    let latestMeasurementAt: string | null = null;
    for (const r of allSensorReadings) {
      if (r.value !== null && r.measuredAt) {
        const ms = new Date(r.measuredAt).getTime();
        if (!Number.isNaN(ms) && ms > latestMs) {
          latestMs = ms;
          latestMeasurementAt = r.measuredAt;
        }
      }
    }

    // Also inspect location.datetimeLast if sensors returned no latest readings
    if (!latestMeasurementAt && bundle.location?.datetimeLast?.utc) {
      latestMeasurementAt = bundle.location.datetimeLast.utc;
    }

    let overallStatus: DataStatus = 'unavailable';
    if (allSensorReadings.some((r) => r.status === 'recent')) {
      overallStatus = 'recent';
    } else if (allSensorReadings.some((r) => r.status === 'stale')) {
      overallStatus = 'stale';
    }

    return {
      allSensorReadings,
      measurements,
      hasMultipleSensorsForSameParameter,
      latestMeasurementAt,
      overallStatus,
    };
  }

  public async getStationReadings(
    stationId: number,
    forceRefresh: boolean = false
  ): Promise<StationReadingsResponse | null> {
    const cfg = findConfiguredStation(stationId);
    if (!cfg) return null;

    const { bundle, isCached, error } = await this.fetchStationBundle(stationId, forceRefresh);
    const meta = this.buildStationMeta(cfg, bundle?.location ?? null);
    const normalized = this.normalizeReadingsFromBundle(stationId, bundle);

    return {
      station: {
        id: meta.id,
        name: meta.name,
        shortName: meta.shortName,
        locality: meta.locality,
        owner: meta.owner,
        provider: meta.provider,
        instrumentType: meta.instrumentType,
        coordinates: meta.coordinates,
        openaqExplorerUrl: meta.openaqExplorerUrl,
      },
      source: DATA_SOURCE_LABEL,
      measurements: normalized.measurements,
      allSensorReadings: normalized.allSensorReadings,
      hasMultipleSensorsForSameParameter: normalized.hasMultipleSensorsForSameParameter,
      lastFetchedAt: bundle?.fetchedAtUtc ?? null,
      lastFetchedAtIST: formatIST(bundle?.fetchedAtUtc),
      latestMeasurementAt: normalized.latestMeasurementAt,
      latestMeasurementAtIST: formatIST(normalized.latestMeasurementAt),
      freshnessThresholdMinutes: this.config.freshnessThresholdMinutes,
      dataStatus: normalized.overallStatus,
      isCached,
      error,
    };
  }

  public async getStationDetail(
    stationId: number,
    forceRefresh: boolean = false
  ): Promise<StationDetailResponse | null> {
    const cfg = findConfiguredStation(stationId);
    if (!cfg) return null;

    const { bundle, isCached, error } = await this.fetchStationBundle(stationId, forceRefresh);
    const meta = this.buildStationMeta(cfg, bundle?.location ?? null);
    const normalized = this.normalizeReadingsFromBundle(stationId, bundle);

    const sensors: NormalizedSensor[] = (bundle?.sensors ?? []).map((s) => {
      const paramCode = normalizeParameterName(s.parameter?.name);
      return {
        sensorId: s.id,
        name: s.name,
        parameter: paramCode,
        displayName: getDisplayName(paramCode, s.parameter?.displayName),
        unit: s.parameter?.units ?? 'unknown',
        datetimeFirstUtc: s.datetimeFirst?.utc ?? null,
        datetimeLastUtc: s.datetimeLast?.utc ?? null,
        datetimeLastIST: formatIST(s.datetimeLast?.utc),
      };
    });

    const datetimeLastUtc =
      bundle?.location?.datetimeLast?.utc ?? normalized.latestMeasurementAt;

    return {
      station: meta,
      source: DATA_SOURCE_LABEL,
      sensors,
      datetimeFirstUtc: bundle?.location?.datetimeFirst?.utc ?? null,
      datetimeLastUtc,
      datetimeLastIST: formatIST(datetimeLastUtc),
      lastFetchedAt: bundle?.fetchedAtUtc ?? null,
      lastFetchedAtIST: formatIST(bundle?.fetchedAtUtc),
      dataStatus: normalized.overallStatus,
      isCached,
      error,
    };
  }

  public async getStations(forceRefresh: boolean = false): Promise<{
    source: string;
    openaqConfigured: boolean;
    freshnessThresholdMinutes: number;
    generatedAtUtc: string;
    generatedAtIST: string;
    stations: StationSummary[];
  }> {
    const now = nowTimestamps();
    const summaries = await Promise.all(
      CHENNAI_STATIONS.map(async (cfg): Promise<StationSummary> => {
        const { bundle, isCached, error } = await this.fetchStationBundle(
          cfg.id,
          forceRefresh
        );
        const meta = this.buildStationMeta(cfg, bundle?.location ?? null);
        const normalized = this.normalizeReadingsFromBundle(cfg.id, bundle);

        const reportingParameters = [
          ...new Set(
            normalized.allSensorReadings
              .filter((r) => r.value !== null)
              .map((r) => r.parameter)
          ),
        ];

        return {
          ...meta,
          dataStatus: normalized.overallStatus,
          availableSensorCount: normalized.allSensorReadings.length,
          reportingParameters,
          latestMeasurementAt: normalized.latestMeasurementAt,
          latestMeasurementAtIST: formatIST(normalized.latestMeasurementAt),
          lastFetchedAt: bundle?.fetchedAtUtc ?? null,
          lastFetchedAtIST: formatIST(bundle?.fetchedAtUtc),
          isCached,
          error,
        };
      })
    );

    return {
      source: DATA_SOURCE_LABEL,
      openaqConfigured: this.config.openaqConfigured,
      freshnessThresholdMinutes: this.config.freshnessThresholdMinutes,
      generatedAtUtc: now.utc,
      generatedAtIST: now.ist,
      stations: summaries,
    };
  }

  public async getStationHistory(
    stationId: number,
    options: {
      parameter: string;
      range: '24h' | '7d' | '30d';
      sensorId?: number;
      forceRefresh?: boolean;
    }
  ): Promise<HistoryResponse | null> {
    const cfg = findConfiguredStation(stationId);
    if (!cfg) return null;

    const paramCode = normalizeParameterName(options.parameter);
    const { datetimeFromUtc, datetimeToUtc, expectedHours } = computeDateRange(options.range);
    const { bundle, error: stationError } = await this.fetchStationBundle(
      stationId,
      options.forceRefresh ?? false
    );

    if (!bundle) {
      return {
        station: { id: cfg.id, name: cfg.name, shortName: cfg.shortName },
        parameter: paramCode,
        displayName: getDisplayName(paramCode),
        unit: PARAMETER_DESCRIPTORS[paramCode]?.defaultUnit ?? null,
        sensorId: options.sensorId ?? null,
        availableSensors: [],
        range: options.range,
        datetimeFromUtc,
        datetimeToUtc,
        source: DATA_SOURCE_LABEL,
        points: [],
        statistics: {
          min: null,
          max: null,
          avg: null,
          validCount: 0,
          expectedSlots: expectedHours,
          missingSlots: expectedHours,
        },
        lastFetchedAt: null,
        lastFetchedAtIST: null,
        dataStatus: 'unavailable',
        isCached: false,
        error: stationError ?? 'Station sensor metadata is unavailable.',
      };
    }

    const matchingSensors = bundle.sensors.filter(
      (s) => normalizeParameterName(s.parameter?.name) === paramCode
    );

    const availableSensors = matchingSensors.map((s) => ({
      sensorId: s.id,
      parameter: normalizeParameterName(s.parameter?.name),
      unit: s.parameter?.units ?? 'unknown',
      name: s.name,
    }));

    // Select specific sensorId if provided and valid; otherwise select the most recently active sensor
    let selectedSensor: OpenAQSensor | undefined;
    if (options.sensorId) {
      selectedSensor = bundle.sensors.find((s) => s.id === options.sensorId);
    } else if (matchingSensors.length > 0) {
      selectedSensor = [...matchingSensors].sort((a, b) => {
        const aTime = new Date(a.datetimeLast?.utc ?? 0).getTime();
        const bTime = new Date(b.datetimeLast?.utc ?? 0).getTime();
        return bTime - aTime;
      })[0];
    }

    if (!selectedSensor) {
      return {
        station: {
          id: cfg.id,
          name: bundle.location?.name || cfg.name,
          shortName: cfg.shortName,
        },
        parameter: paramCode,
        displayName: getDisplayName(paramCode),
        unit: null,
        sensorId: null,
        availableSensors,
        range: options.range,
        datetimeFromUtc,
        datetimeToUtc,
        source: DATA_SOURCE_LABEL,
        points: [],
        statistics: {
          min: null,
          max: null,
          avg: null,
          validCount: 0,
          expectedSlots: expectedHours,
          missingSlots: expectedHours,
        },
        lastFetchedAt: bundle.fetchedAtUtc,
        lastFetchedAtIST: formatIST(bundle.fetchedAtUtc),
        dataStatus: 'unavailable',
        isCached: false,
        error: `${cfg.shortName} does not report a ${getDisplayName(paramCode)} sensor in OpenAQ metadata.`,
      };
    }

    const historyCacheKey = `history:${stationId}:${selectedSensor.id}:${options.range}`;
    let historyBundle: CachedHistoryBundle | null = null;
    let isCached = false;
    let historyError: string | null = null;

    if (!options.forceRefresh) {
      const fresh = this.cache.getFresh<CachedHistoryBundle>(historyCacheKey);
      if (fresh) {
        historyBundle = fresh.value;
        isCached = true;
      }
    }

    if (!historyBundle) {
      try {
        const records = await this.client.getSensorHours(selectedSensor.id, {
          datetimeFrom: datetimeFromUtc,
          datetimeTo: datetimeToUtc,
          limit: 1000,
          page: 1,
        });

        const sorted = [...records]
          .filter((r) => typeof r.value === 'number' && Number.isFinite(r.value))
          .sort(
            (a, b) =>
              new Date(a.period.datetimeTo.utc).getTime() -
              new Date(b.period.datetimeTo.utc).getTime()
          );

        // Build points with explicit gap markers so charts NEVER interpolate across missing periods
        const points: HistoryPoint[] = [];
        for (let i = 0; i < sorted.length; i += 1) {
          const rec = sorted[i];
          const endUtc = rec.period.datetimeTo.utc;
          const startUtc = rec.period.datetimeFrom.utc;

          if (i > 0) {
            const prevEndMs = new Date(sorted[i - 1].period.datetimeTo.utc).getTime();
            const currStartMs = new Date(startUtc).getTime();
            const gapHours = Math.floor((currStartMs - prevEndMs) / (60 * 60 * 1000));
            if (gapHours >= 1) {
              const gapMarkerUtc = new Date(prevEndMs + 60 * 60 * 1000).toISOString();
              points.push({
                periodStartUtc: new Date(prevEndMs).toISOString(),
                periodEndUtc: gapMarkerUtc,
                periodEndIST: formatIST(gapMarkerUtc) ?? gapMarkerUtc,
                value: null,
                min: null,
                max: null,
                avg: null,
                percentComplete: 0,
                isGap: true,
              });
            }
          }

          points.push({
            periodStartUtc: startUtc,
            periodEndUtc: endUtc,
            periodEndIST: formatIST(endUtc) ?? endUtc,
            value: rec.value,
            min: rec.summary?.min ?? null,
            max: rec.summary?.max ?? null,
            avg: rec.summary?.avg ?? rec.value,
            percentComplete: rec.coverage?.percentComplete ?? null,
            isGap: false,
          });
        }

        historyBundle = {
          points,
          unit:
            sorted[0]?.parameter?.units ?? selectedSensor.parameter?.units ?? null,
          sensorId: selectedSensor.id,
          availableSensors,
          fetchedAtUtc: new Date().toISOString(),
        };

        this.cache.set(historyCacheKey, historyBundle, this.config.cacheTtlSeconds);
      } catch (err: unknown) {
        const message =
          err instanceof OpenAQError
            ? err.message
            : 'Unable to fetch historical measurements from OpenAQ API v3.';
        const fallback = this.cache.getStaleFallback<CachedHistoryBundle>(historyCacheKey);
        if (fallback) {
          historyBundle = fallback.value;
          isCached = true;
          historyError = `Upstream historical fetch failed (${message}). Showing cached historical data from ${formatIST(fallback.value.fetchedAtUtc)}.`;
        } else {
          historyError = message;
        }
      }
    }

    const points = historyBundle?.points ?? [];
    const validValues = points
      .filter((p) => !p.isGap && p.value !== null)
      .map((p) => p.value as number);

    const min = validValues.length > 0 ? Math.min(...validValues) : null;
    const max = validValues.length > 0 ? Math.max(...validValues) : null;
    const avg =
      validValues.length > 0
        ? Number(
            (validValues.reduce((acc, v) => acc + v, 0) / validValues.length).toFixed(2)
          )
        : null;

    const lastValidPoint = [...points].reverse().find((p) => !p.isGap && p.value !== null);
    const { status } = determineDataStatus(
      lastValidPoint?.value ?? null,
      lastValidPoint?.periodEndUtc ?? null,
      this.config.freshnessThresholdMinutes
    );

    return {
      station: {
        id: cfg.id,
        name: bundle.location?.name || cfg.name,
        shortName: cfg.shortName,
      },
      parameter: paramCode,
      displayName: getDisplayName(paramCode, selectedSensor.parameter?.displayName),
      unit: historyBundle?.unit ?? selectedSensor.parameter?.units ?? null,
      sensorId: selectedSensor.id,
      availableSensors,
      range: options.range,
      datetimeFromUtc,
      datetimeToUtc,
      source: DATA_SOURCE_LABEL,
      points,
      statistics: {
        min,
        max,
        avg,
        validCount: validValues.length,
        expectedSlots: expectedHours,
        missingSlots: Math.max(0, expectedHours - validValues.length),
      },
      lastFetchedAt: historyBundle?.fetchedAtUtc ?? bundle.fetchedAtUtc,
      lastFetchedAtIST: formatIST(historyBundle?.fetchedAtUtc ?? bundle.fetchedAtUtc),
      dataStatus: status,
      isCached,
      error: historyError,
    };
  }

  public async getOverview(forceRefresh: boolean = false): Promise<OverviewResponse> {
    const now = nowTimestamps();

    const readingsList = await Promise.all(
      CHENNAI_STATIONS.map(async (cfg) => {
        const res = await this.getStationReadings(cfg.id, forceRefresh);
        return { cfg, res };
      })
    );

    const stations: StationSummary[] = readingsList.map(({ cfg, res }) => {
      const reportingParameters = res
        ? [
            ...new Set(
              res.allSensorReadings
                .filter((r) => r.value !== null)
                .map((r) => r.parameter)
            ),
          ]
        : [];
      return {
        id: cfg.id,
        name: res?.station.name ?? cfg.name,
        shortName: cfg.shortName,
        locality: res?.station.locality ?? cfg.locality,
        owner: res?.station.owner ?? cfg.owner,
        provider: res?.station.provider ?? cfg.provider,
        instrumentType: res?.station.instrumentType ?? cfg.instrumentType,
        timezone: 'Asia/Kolkata',
        coordinates: res?.station.coordinates ?? null,
        openaqExplorerUrl: cfg.openaqExplorerUrl,
        isMonitor: true,
        isMobile: false,
        dataStatus: res?.dataStatus ?? 'unavailable',
        availableSensorCount: res?.allSensorReadings.length ?? 0,
        reportingParameters,
        latestMeasurementAt: res?.latestMeasurementAt ?? null,
        latestMeasurementAtIST: res?.latestMeasurementAtIST ?? null,
        lastFetchedAt: res?.lastFetchedAt ?? null,
        lastFetchedAtIST: res?.lastFetchedAtIST ?? null,
        isCached: res?.isCached ?? false,
        error: res?.error ?? null,
      };
    });

    const recentCount = stations.filter((s) => s.dataStatus === 'recent').length;
    const staleCount = stations.filter((s) => s.dataStatus === 'stale').length;
    const unavailableCount = stations.filter((s) => s.dataStatus === 'unavailable').length;

    // Build pollutant overview cards with explicit station attribution (no unmethodological citywide averaging!)
    const pollutants: OverviewPollutantCard[] = CORE_POLLUTANTS.map((param) => {
      const descriptor = PARAMETER_DESCRIPTORS[param];
      const stationReadings: OverviewPollutantCard['stationReadings'] = [];

      for (const { cfg, res } of readingsList) {
        if (!res) continue;
        // Find all sensors at this station measuring this parameter
        const matching = res.allSensorReadings.filter((m) => m.parameter === param);
        if (matching.length === 0) {
          stationReadings.push({
            stationId: cfg.id,
            stationName: res.station.name,
            stationShortName: cfg.shortName,
            sensorId: null,
            value: null,
            unit: null,
            measuredAt: null,
            measuredAtIST: null,
            status: 'unavailable',
          });
        } else {
          // Preserve each sensor separately if multiple sensors exist
          for (const m of matching) {
            stationReadings.push({
              stationId: cfg.id,
              stationName: res.station.name,
              stationShortName: cfg.shortName,
              sensorId: m.sensorId,
              value: m.value,
              unit: m.unit,
              measuredAt: m.measuredAt,
              measuredAtIST: m.measuredAtIST,
              status: m.status,
            });
          }
        }
      }

      // Pick the single most recent valid reading to surface on the card, explicitly attributed to that station
      const validReadings = stationReadings
        .filter((sr) => sr.value !== null && sr.measuredAt !== null)
        .sort((a, b) => {
          if (a.status === 'recent' && b.status !== 'recent') return -1;
          if (b.status === 'recent' && a.status !== 'recent') return 1;
          return (
            new Date(b.measuredAt ?? 0).getTime() - new Date(a.measuredAt ?? 0).getTime()
          );
        });

      const primary = validReadings[0] ?? null;

      return {
        parameter: param,
        displayName: descriptor.displayName,
        fullName: descriptor.fullName,
        value: primary?.value ?? null,
        unit: primary?.unit ?? descriptor.defaultUnit,
        sensorId: primary?.sensorId ?? null,
        stationId: primary?.stationId ?? null,
        stationName: primary?.stationName ?? null,
        stationShortName: primary?.stationShortName ?? null,
        measuredAt: primary?.measuredAt ?? null,
        measuredAtIST: primary?.measuredAtIST ?? null,
        ageMinutes: primary?.measuredAt
          ? determineDataStatus(
              primary.value,
              primary.measuredAt,
              this.config.freshnessThresholdMinutes
            ).ageMinutes
          : null,
        status: primary?.status ?? 'unavailable',
        stationReadings,
        attributionNote: primary
          ? `Showing latest reported reading from ${primary.stationShortName} (Sensor #${primary.sensorId}). Stations are not averaged into a synthetic citywide value.`
          : 'No Chennai monitoring station currently has a retrievable reading for this parameter.',
      };
    });

    // Latest fetch timestamp across stations
    let latestFetchUtc: string | null = null;
    for (const st of stations) {
      if (st.lastFetchedAt) {
        if (
          !latestFetchUtc ||
          new Date(st.lastFetchedAt).getTime() > new Date(latestFetchUtc).getTime()
        ) {
          latestFetchUtc = st.lastFetchedAt;
        }
      }
    }

    let apiConnectionStatus: OverviewResponse['apiConnectionStatus'] = 'online';
    let topError: string | null = null;

    if (!this.config.openaqConfigured) {
      apiConnectionStatus = 'setup_required';
      topError =
        'OpenAQ API key is not configured on the backend server. Configure OPENAQ_API_KEY in backend/.env to connect to live TNPCB/CPCB station data.';
    } else if (unavailableCount === stations.length) {
      apiConnectionStatus = 'error';
      topError =
        stations.find((s) => s.error)?.error ??
        'All configured Chennai stations are currently unreachable via OpenAQ API v3.';
    } else if (unavailableCount > 0 || staleCount > 0) {
      apiConnectionStatus = 'degraded';
    }

    return {
      source: DATA_SOURCE_LABEL,
      generatedAtUtc: now.utc,
      generatedAtIST: now.ist,
      lastFetchedAt: latestFetchUtc,
      lastFetchedAtIST: formatIST(latestFetchUtc),
      openaqConfigured: this.config.openaqConfigured,
      apiConnectionStatus,
      freshnessThresholdMinutes: this.config.freshnessThresholdMinutes,
      stationCounts: {
        total: stations.length,
        recent: recentCount,
        stale: staleCount,
        unavailable: unavailableCount,
        available: recentCount + staleCount,
      },
      pollutants,
      stations,
      methodologyNote:
        'Chennai AirWatch displays individual pollutant concentrations attributed to specific TNPCB/CPCB monitoring stations. Measurements from different stations are never averaged into an unverified citywide value, and composite AQI is intentionally not fabricated from partial readings.',
      error: topError,
    };
  }

  public async getAlerts(
    customThresholds?: Partial<AlertThresholds>,
    forceRefresh: boolean = false
  ): Promise<AlertsResponse> {
    const now = nowTimestamps();
    const thresholds: AlertThresholds = {
      pm25: customThresholds?.pm25 ?? DEFAULT_ALERT_THRESHOLDS.pm25,
      pm10: customThresholds?.pm10 ?? DEFAULT_ALERT_THRESHOLDS.pm10,
      no2: customThresholds?.no2 ?? DEFAULT_ALERT_THRESHOLDS.no2,
      so2: customThresholds?.so2 ?? DEFAULT_ALERT_THRESHOLDS.so2,
      co: customThresholds?.co ?? DEFAULT_ALERT_THRESHOLDS.co,
      o3: customThresholds?.o3 ?? DEFAULT_ALERT_THRESHOLDS.o3,
    };

    const readingsList = await Promise.all(
      CHENNAI_STATIONS.map(async (cfg) => ({
        cfg,
        res: await this.getStationReadings(cfg.id, forceRefresh),
      }))
    );

    const alerts: AlertItem[] = [];
    let latestFetchUtc: string | null = null;

    for (const { cfg, res } of readingsList) {
      if (res?.lastFetchedAt) {
        if (
          !latestFetchUtc ||
          new Date(res.lastFetchedAt).getTime() > new Date(latestFetchUtc).getTime()
        ) {
          latestFetchUtc = res.lastFetchedAt;
        }
      }

      if (!res || res.dataStatus === 'unavailable') {
        alerts.push({
          id: `unavailable-${cfg.id}`,
          category: 'station_unavailable',
          severity: 'warning',
          title: `Station Unavailable — ${cfg.shortName}`,
          message:
            res?.error ??
            `No valid measurements are currently available from ${cfg.name}.`,
          stationId: cfg.id,
          stationName: res?.station.name ?? cfg.name,
          pollutant: null,
          displayName: null,
          actualValue: null,
          unit: null,
          threshold: null,
          measuredAt: res?.latestMeasurementAt ?? null,
          measuredAtIST: res?.latestMeasurementAtIST ?? null,
          thresholdLabel: 'System Availability Check',
        });
        continue;
      }

      if (res.dataStatus === 'stale') {
        alerts.push({
          id: `stale-${cfg.id}`,
          category: 'stale_data',
          severity: 'info',
          title: `Stale Sensor Data — ${cfg.shortName}`,
          message: `Latest reported measurement from ${res.station.name} is older than the configured ${this.config.freshnessThresholdMinutes}-minute freshness threshold.`,
          stationId: cfg.id,
          stationName: res.station.name,
          pollutant: null,
          displayName: null,
          actualValue: null,
          unit: null,
          threshold: this.config.freshnessThresholdMinutes,
          measuredAt: res.latestMeasurementAt,
          measuredAtIST: res.latestMeasurementAtIST,
          thresholdLabel: `Application Freshness Threshold (${this.config.freshnessThresholdMinutes} min)`,
        });
      } else {
        // Surface individual stale sensors even when other sensors at the station are recent
        for (const m of res.allSensorReadings) {
          if (m.status !== 'stale' || m.value === null) continue;
          alerts.push({
            id: `stale-sensor-${cfg.id}-${m.parameter}-${m.sensorId ?? 'na'}`,
            category: 'stale_data',
            severity: 'info',
            title: `Stale ${m.displayName} Sensor — ${cfg.shortName}`,
            message: `${m.displayName} (Sensor #${m.sensorId ?? 'N/A'}) at ${res.station.name} last reported ${m.value} ${m.unit ?? ''} at ${m.measuredAtIST ?? m.measuredAt ?? 'unknown time'}, exceeding the ${this.config.freshnessThresholdMinutes}-minute freshness threshold.`,
            stationId: cfg.id,
            stationName: res.station.name,
            pollutant: m.parameter,
            displayName: m.displayName,
            actualValue: m.value,
            unit: m.unit,
            threshold: this.config.freshnessThresholdMinutes,
            measuredAt: m.measuredAt,
            measuredAtIST: m.measuredAtIST,
            thresholdLabel: `Application Freshness Threshold (${this.config.freshnessThresholdMinutes} min)`,
          });
        }
      }

      for (const m of res.allSensorReadings) {
        if (m.value === null) continue;
        if (!(m.parameter in thresholds)) continue;

        const key = m.parameter as keyof AlertThresholds;
        const thresholdVal = thresholds[key];
        const comparableValue = convertToUgPerM3IfCompatible(m.value, m.unit);
        if (comparableValue === null) {
          // Never compare incompatible units silently
          continue;
        }

        if (comparableValue >= thresholdVal) {
          const isCritical = comparableValue >= thresholdVal * 1.5;
          alerts.push({
            id: `threshold-${cfg.id}-${m.parameter}-${m.sensorId ?? 'na'}`,
            category: 'pollutant_threshold',
            severity: isCritical ? 'critical' : 'warning',
            title: `${isCritical ? 'Elevated' : 'High'} ${m.displayName} — ${cfg.shortName}`,
            message: `${m.displayName} reading of ${m.value} ${m.unit ?? ''} at ${res.station.name} exceeds the application-configured warning threshold of ${thresholdVal} ${ALERT_THRESHOLD_UNITS[key]}.`,
            stationId: cfg.id,
            stationName: res.station.name,
            pollutant: m.parameter,
            displayName: m.displayName,
            actualValue: m.value,
            unit: m.unit,
            threshold: thresholdVal,
            measuredAt: m.measuredAt,
            measuredAtIST: m.measuredAtIST,
            thresholdLabel: 'Application-Configured Warning Threshold',
          });
        }
      }
    }

    const severityRank: Record<AlertItem['severity'], number> = {
      critical: 0,
      warning: 1,
      info: 2,
    };
    alerts.sort((a, b) => severityRank[a.severity] - severityRank[b.severity]);

    return {
      source: DATA_SOURCE_LABEL,
      disclaimer:
        'Pollutant thresholds shown here are application-configured warning thresholds for exploratory monitoring and do NOT represent official government health advisories or CPCB AQI notifications.',
      thresholds,
      thresholdUnits: ALERT_THRESHOLD_UNITS,
      freshnessThresholdMinutes: this.config.freshnessThresholdMinutes,
      generatedAtUtc: now.utc,
      generatedAtIST: now.ist,
      lastFetchedAt: latestFetchUtc,
      lastFetchedAtIST: formatIST(latestFetchUtc),
      openaqConfigured: this.config.openaqConfigured,
      counts: {
        total: alerts.length,
        critical: alerts.filter((a) => a.severity === 'critical').length,
        warning: alerts.filter((a) => a.severity === 'warning').length,
        info: alerts.filter((a) => a.severity === 'info').length,
      },
      alerts,
    };
  }
}
