import type { AppConfig } from '../config/env.js';
import type {
  OpenAQEnvelope,
  OpenAQHourRecord,
  OpenAQLatestReading,
  OpenAQLocation,
  OpenAQSensor,
} from '../types/openaq.js';
import type { Logger } from '../utils/logger.js';

export type OpenAQErrorCode =
  | 'API_KEY_MISSING'
  | 'API_KEY_INVALID'
  | 'NOT_FOUND'
  | 'RATE_LIMITED'
  | 'TIMEOUT'
  | 'NETWORK_ERROR'
  | 'UPSTREAM_ERROR'
  | 'INVALID_RESPONSE';

export class OpenAQError extends Error {
  public readonly code: OpenAQErrorCode;
  public readonly statusCode: number;
  public readonly retryAfterSeconds?: number;

  constructor(
    code: OpenAQErrorCode,
    message: string,
    statusCode: number = 502,
    retryAfterSeconds?: number
  ) {
    super(message);
    this.name = 'OpenAQError';
    this.code = code;
    this.statusCode = statusCode;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export type FetchFn = typeof fetch;

export interface OpenAQClientOptions {
  config: AppConfig;
  logger: Logger;
  fetchFn?: FetchFn;
}

/**
 * Official OpenAQ API v3 HTTP Client.
 * Implements all five required API operations:
 *   A. GET /v3/locations/{locationId}
 *   B. GET /v3/locations/{locationId}/sensors
 *   C. GET /v3/locations/{locationId}/latest
 *   D. GET /v3/sensors/{sensorId}/hours
 *   E. GET /v3/sensors/{sensorId}
 */
export class OpenAQClient {
  private readonly config: AppConfig;
  private readonly logger: Logger;
  private readonly fetchFn: FetchFn;

  constructor({ config, logger, fetchFn }: OpenAQClientOptions) {
    this.config = config;
    this.logger = logger;
    this.fetchFn = fetchFn ?? fetch;
  }

  public isConfigured(): boolean {
    return this.config.openaqConfigured;
  }

  private async request<T>(
    endpointPath: string,
    query?: Record<string, string | number | undefined>
  ): Promise<OpenAQEnvelope<T>> {
    if (!this.config.openaqConfigured || !this.config.openaqApiKey) {
      throw new OpenAQError(
        'API_KEY_MISSING',
        'OpenAQ API key is not configured. Set OPENAQ_API_KEY in backend/.env to retrieve live government station data.',
        503
      );
    }

    const url = new URL(`${this.config.openaqBaseUrl}${endpointPath}`);
    if (query) {
      for (const [key, value] of Object.entries(query)) {
        if (value !== undefined && value !== '') {
          url.searchParams.set(key, String(value));
        }
      }
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.config.openaqTimeoutMs);

    try {
      this.logger.debug('Requesting OpenAQ API v3', {
        endpoint: endpointPath,
        query: query ?? {},
      });

      const response = await this.fetchFn(url.toString(), {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          'X-API-Key': this.config.openaqApiKey,
          'User-Agent': 'ChennaiAirWatch/1.0 (+https://openaq.org)',
        },
        signal: controller.signal,
      });

      if (response.status === 401 || response.status === 403) {
        throw new OpenAQError(
          'API_KEY_INVALID',
          'OpenAQ API authentication failed. Verify that OPENAQ_API_KEY in backend/.env is valid and active.',
          502
        );
      }

      if (response.status === 404) {
        throw new OpenAQError(
          'NOT_FOUND',
          `Requested OpenAQ resource was not found (${endpointPath}).`,
          404
        );
      }

      if (response.status === 429) {
        const retryHeader = response.headers.get('retry-after');
        const retryAfterSeconds = retryHeader ? Number.parseInt(retryHeader, 10) : 60;
        throw new OpenAQError(
          'RATE_LIMITED',
          `OpenAQ API rate limit reached. Please retry after ${Number.isFinite(retryAfterSeconds) ? retryAfterSeconds : 60} seconds.`,
          429,
          Number.isFinite(retryAfterSeconds) ? retryAfterSeconds : 60
        );
      }

      if (!response.ok) {
        throw new OpenAQError(
          'UPSTREAM_ERROR',
          `OpenAQ API responded with HTTP ${response.status} ${response.statusText}.`,
          502
        );
      }

      const data = (await response.json()) as OpenAQEnvelope<T>;
      if (!data || !Array.isArray(data.results)) {
        throw new OpenAQError(
          'INVALID_RESPONSE',
          'OpenAQ API returned an unexpected payload structure.',
          502
        );
      }

      return data;
    } catch (err: unknown) {
      if (err instanceof OpenAQError) {
        throw err;
      }

      if (err instanceof Error && err.name === 'AbortError') {
        throw new OpenAQError(
          'TIMEOUT',
          `OpenAQ API request timed out after ${this.config.openaqTimeoutMs}ms.`,
          504
        );
      }

      const safeMessage =
        err instanceof Error ? err.message : 'Unable to reach OpenAQ API v3.';
      throw new OpenAQError(
        'NETWORK_ERROR',
        `Network error communicating with OpenAQ API v3: ${safeMessage}`,
        502
      );
    } finally {
      clearTimeout(timeoutId);
    }
  }

  /**
   * Operation A: Retrieve station information
   * GET /v3/locations/{locationId}
   */
  public async getLocation(locationId: number): Promise<OpenAQLocation | null> {
    const res = await this.request<OpenAQLocation>(`/locations/${locationId}`);
    return res.results[0] ?? null;
  }

  /**
   * Operation B: Retrieve sensors belonging to a station
   * GET /v3/locations/{locationId}/sensors
   */
  public async getLocationSensors(locationId: number): Promise<OpenAQSensor[]> {
    const res = await this.request<OpenAQSensor>(`/locations/${locationId}/sensors`, {
      limit: 100,
    });
    return res.results;
  }

  /**
   * Operation C: Retrieve the latest measurements for a station
   * GET /v3/locations/{locationId}/latest
   */
  public async getLocationLatest(locationId: number): Promise<OpenAQLatestReading[]> {
    const res = await this.request<OpenAQLatestReading>(`/locations/${locationId}/latest`, {
      limit: 100,
    });
    return res.results;
  }

  /**
   * Operation D: Retrieve historical hourly measurements for a particular sensor
   * GET /v3/sensors/{sensorId}/hours
   */
  public async getSensorHours(
    sensorId: number,
    options: {
      datetimeFrom: string;
      datetimeTo: string;
      limit?: number;
      page?: number;
    }
  ): Promise<OpenAQHourRecord[]> {
    const res = await this.request<OpenAQHourRecord>(`/sensors/${sensorId}/hours`, {
      datetime_from: options.datetimeFrom,
      datetime_to: options.datetimeTo,
      limit: options.limit ?? 1000,
      page: options.page ?? 1,
    });
    return res.results;
  }

  /**
   * Operation E: Retrieve sensor metadata
   * GET /v3/sensors/{sensorId}
   */
  public async getSensor(sensorId: number): Promise<OpenAQSensor | null> {
    const res = await this.request<OpenAQSensor>(`/sensors/${sensorId}`);
    return res.results[0] ?? null;
  }
}
