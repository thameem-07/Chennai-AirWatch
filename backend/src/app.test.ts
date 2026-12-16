import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from './app.js';
import type { AppConfig } from './config/env.js';
import { SafeCache } from './utils/cache.js';

function makeConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  return {
    port: 4000,
    nodeEnv: 'test',
    corsOrigin: 'http://localhost:3000',
    openaqApiKey: 'test-secret-key-do-not-leak',
    openaqConfigured: true,
    openaqBaseUrl: 'https://api.openaq.org/v3',
    freshnessThresholdMinutes: 120,
    cacheTtlSeconds: 300,
    openaqTimeoutMs: 2000,
    rateLimitMaxPerMin: 500,
    ...overrides,
  };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('Chennai AirWatch Backend API', () => {
  it('reports setup_required on /api/health and unavailable stations when OPENAQ_API_KEY is missing', async () => {
    const config = makeConfig({ openaqApiKey: '', openaqConfigured: false });
    const { app } = createApp({ config });

    const healthRes = await request(app).get('/api/health');
    expect(healthRes.status).toBe(200);
    expect(healthRes.body.status).toBe('degraded');
    expect(healthRes.body.openaq.configured).toBe(false);
    expect(healthRes.body.openaq.status).toBe('setup_required');
    expect(healthRes.body.openaq.setupInstructions).toContain('OPENAQ_API_KEY');

    const stationsRes = await request(app).get('/api/stations');
    expect(stationsRes.status).toBe(200);
    expect(stationsRes.body.stations).toHaveLength(4);
    for (const st of stationsRes.body.stations) {
      expect(st.dataStatus).toBe('unavailable');
      expect(st.coordinates).toBeNull();
      expect(st.error).toContain('OpenAQ API key is not configured');
    }
  });

  it('validates stationId and rejects invalid or unconfigured station IDs', async () => {
    const config = makeConfig({ openaqApiKey: '', openaqConfigured: false });
    const { app } = createApp({ config });

    const badFormat = await request(app).get('/api/stations/not-a-number');
    expect(badFormat.status).toBe(400);

    const unknownStation = await request(app).get('/api/stations/999999');
    expect(unknownStation.status).toBe(404);

    const badReadings = await request(app).get('/api/readings/abc');
    expect(badReadings.status).toBe(400);

    const unknownReadings = await request(app).get('/api/readings/999999');
    expect(unknownReadings.status).toBe(404);
  });

  it('normalizes OpenAQ v3 responses accurately, preserves multiple sensors, and marks missing pollutants as null/unavailable', async () => {
    const recentUtc = new Date(Date.now() - 30 * 60 * 1000).toISOString();
    const staleUtc = new Date(Date.now() - 300 * 60 * 1000).toISOString();

    const mockFetch = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      // Verify API key is sent in header
      const headers = init?.headers as Record<string, string>;
      expect(headers['X-API-Key']).toBe('test-secret-key-do-not-leak');

      if (url.endsWith('/locations/12046')) {
        return jsonResponse({
          meta: { name: 'openaq-api', website: '/', page: 1, limit: 100, found: 1 },
          results: [
            {
              id: 12046,
              name: 'Perungudi, Chennai - TNPCB',
              locality: 'Chennai',
              timezone: 'Asia/Kolkata',
              owner: { id: 10, name: 'Tamil Nadu Pollution Control Board' },
              provider: { id: 20, name: 'CPCB' },
              isMonitor: true,
              isMobile: false,
              coordinates: { latitude: 12.9565, longitude: 80.2417 },
              datetimeFirst: { utc: '2020-01-01T00:00:00Z', local: '2020-01-01T05:30:00+05:30' },
              datetimeLast: { utc: recentUtc, local: recentUtc },
            },
          ],
        });
      }

      if (url.includes('/locations/12046/sensors')) {
        return jsonResponse({
          meta: { name: 'openaq-api', website: '/', page: 1, limit: 100, found: 3 },
          results: [
            {
              id: 5001,
              name: 'pm25 µg/m³',
              parameter: { id: 2, name: 'pm25', units: 'µg/m³', displayName: 'PM2.5' },
              datetimeLast: { utc: recentUtc, local: recentUtc },
            },
            {
              id: 5002,
              name: 'co µg/m³',
              parameter: { id: 4, name: 'co', units: 'µg/m³', displayName: 'CO' },
              datetimeLast: { utc: staleUtc, local: staleUtc },
            },
            {
              id: 5003,
              name: 'co ppm',
              parameter: { id: 8, name: 'co', units: 'ppm', displayName: 'CO' },
              datetimeLast: { utc: recentUtc, local: recentUtc },
            },
          ],
        });
      }

      if (url.includes('/locations/12046/latest')) {
        return jsonResponse({
          meta: { name: 'openaq-api', website: '/', page: 1, limit: 100, found: 3 },
          results: [
            {
              datetime: { utc: recentUtc, local: recentUtc },
              value: 72.4,
              sensorsId: 5001,
              locationsId: 12046,
            },
            {
              datetime: { utc: staleUtc, local: staleUtc },
              value: 850,
              sensorsId: 5002,
              locationsId: 12046,
            },
            {
              datetime: { utc: recentUtc, local: recentUtc },
              value: 0.9,
              sensorsId: 5003,
              locationsId: 12046,
            },
          ],
        });
      }

      return jsonResponse({ meta: { name: 'openaq-api', website: '/', page: 1, limit: 100, found: 0 }, results: [] }, 404);
    });

    const { app } = createApp({
      config: makeConfig(),
      fetchFn: mockFetch as typeof fetch,
      cache: new SafeCache(),
    });

    const res = await request(app).get('/api/readings/12046');
    expect(res.status).toBe(200);
    expect(JSON.stringify(res.body)).not.toContain('test-secret-key-do-not-leak');

    expect(res.body.station.id).toBe(12046);
    expect(res.body.station.coordinates).toEqual({ latitude: 12.9565, longitude: 80.2417 });
    expect(res.body.dataStatus).toBe('recent');
    expect(res.body.hasMultipleSensorsForSameParameter).toBe(true);
    expect(res.body.lastFetchedAt).toBeTruthy();

    // PM2.5 recent
    const pm25 = res.body.allSensorReadings.find((m: { sensorId: number }) => m.sensorId === 5001);
    expect(pm25.value).toBe(72.4);
    expect(pm25.unit).toBe('µg/m³');
    expect(pm25.status).toBe('recent');
    expect(pm25.measuredAtIST).toContain('IST');

    // Multiple CO sensors preserved separately with distinct units
    const coUg = res.body.allSensorReadings.find((m: { sensorId: number }) => m.sensorId === 5002);
    const coPpm = res.body.allSensorReadings.find((m: { sensorId: number }) => m.sensorId === 5003);
    expect(coUg.unit).toBe('µg/m³');
    expect(coUg.status).toBe('stale');
    expect(coPpm.unit).toBe('ppm');
    expect(coPpm.status).toBe('recent');

    // Missing pollutant (PM10) must be null & unavailable, NEVER zero
    const pm10 = res.body.measurements.find((m: { parameter: string }) => m.parameter === 'pm10');
    expect(pm10.value).toBeNull();
    expect(pm10.status).toBe('unavailable');
    expect(pm10.reportedByStation).toBe(false);
  });

  it('handles OpenAQ timeout gracefully and serves clearly labeled cached fallback when available', async () => {
    const recentUtc = new Date(Date.now() - 20 * 60 * 1000).toISOString();
    let shouldTimeout = false;

    const mockFetch = vi.fn(async (input: string | URL | Request) => {
      if (shouldTimeout) {
        const abortErr = new Error('The operation was aborted');
        abortErr.name = 'AbortError';
        throw abortErr;
      }
      const url = String(input);
      if (url.endsWith('/locations/11581')) {
        return jsonResponse({
          meta: { name: 'openaq-api', website: '/', page: 1, limit: 100, found: 1 },
          results: [
            {
              id: 11581,
              name: 'Arumbakkam, Chennai - TNPCB',
              coordinates: { latitude: 13.0724, longitude: 80.2102 },
            },
          ],
        });
      }
      if (url.includes('/locations/11581/sensors')) {
        return jsonResponse({
          meta: { name: 'openaq-api', website: '/', page: 1, limit: 100, found: 1 },
          results: [
            {
              id: 6001,
              name: 'pm25 µg/m³',
              parameter: { id: 2, name: 'pm25', units: 'µg/m³', displayName: 'PM2.5' },
            },
          ],
        });
      }
      if (url.includes('/locations/11581/latest')) {
        return jsonResponse({
          meta: { name: 'openaq-api', website: '/', page: 1, limit: 100, found: 1 },
          results: [
            {
              datetime: { utc: recentUtc, local: recentUtc },
              value: 41.2,
              sensorsId: 6001,
              locationsId: 11581,
            },
          ],
        });
      }
      return jsonResponse({ meta: { name: 'openaq-api', website: '/', page: 1, limit: 100, found: 0 }, results: [] });
    });

    const { app } = createApp({
      config: makeConfig(),
      fetchFn: mockFetch as typeof fetch,
      cache: new SafeCache(),
    });

    // 1. First fetch succeeds
    const okRes = await request(app).get('/api/readings/11581');
    expect(okRes.status).toBe(200);
    expect(okRes.body.isCached).toBe(false);
    expect(okRes.body.allSensorReadings[0].value).toBe(41.2);

    // 2. Subsequent forced refresh times out -> returns cached fallback with explicit warning
    shouldTimeout = true;
    const fallbackRes = await request(app).get('/api/readings/11581?refresh=true');
    expect(fallbackRes.status).toBe(200);
    expect(fallbackRes.body.isCached).toBe(true);
    expect(fallbackRes.body.error).toContain('timed out');
    expect(fallbackRes.body.error).toContain('cached data');
    expect(fallbackRes.body.allSensorReadings[0].value).toBe(41.2);

    // 3. Station with NO prior cache returns unavailable & null (never fake data)
    const uncachedRes = await request(app).get('/api/readings/11578');
    expect(uncachedRes.status).toBe(200);
    expect(uncachedRes.body.dataStatus).toBe('unavailable');
    expect(uncachedRes.body.error).toContain('timed out');
    expect(uncachedRes.body.measurements.every((m: { value: number | null }) => m.value === null)).toBe(true);
  });

  it('inserts explicit gap markers in historical data and computes accurate min/max/avg', async () => {
    const t1From = '2026-12-15T08:00:00Z';
    const t1To = '2026-12-15T09:00:00Z';
    // 3-hour gap between 09:00 and 12:00
    const t2From = '2026-12-15T12:00:00Z';
    const t2To = '2026-12-15T13:00:00Z';

    const mockFetch = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.endsWith('/locations/12046')) {
        return jsonResponse({
          meta: { name: 'openaq-api', website: '/', page: 1, limit: 100, found: 1 },
          results: [{ id: 12046, name: 'Perungudi, Chennai - TNPCB' }],
        });
      }
      if (url.includes('/locations/12046/sensors')) {
        return jsonResponse({
          meta: { name: 'openaq-api', website: '/', page: 1, limit: 100, found: 1 },
          results: [
            {
              id: 7001,
              name: 'pm25 µg/m³',
              parameter: { id: 2, name: 'pm25', units: 'µg/m³', displayName: 'PM2.5' },
              datetimeLast: { utc: t2To, local: t2To },
            },
          ],
        });
      }
      if (url.includes('/locations/12046/latest')) {
        return jsonResponse({
          meta: { name: 'openaq-api', website: '/', page: 1, limit: 100, found: 0 },
          results: [],
        });
      }
      if (url.includes('/sensors/7001/hours')) {
        return jsonResponse({
          meta: { name: 'openaq-api', website: '/', page: 1, limit: 1000, found: 2 },
          results: [
            {
              value: 30,
              parameter: { id: 2, name: 'pm25', units: 'µg/m³', displayName: 'PM2.5' },
              period: {
                datetimeFrom: { utc: t1From, local: t1From },
                datetimeTo: { utc: t1To, local: t1To },
              },
            },
            {
              value: 50,
              parameter: { id: 2, name: 'pm25', units: 'µg/m³', displayName: 'PM2.5' },
              period: {
                datetimeFrom: { utc: t2From, local: t2From },
                datetimeTo: { utc: t2To, local: t2To },
              },
            },
          ],
        });
      }
      return jsonResponse({ meta: { name: 'openaq-api', website: '/', page: 1, limit: 100, found: 0 }, results: [] });
    });

    const { app } = createApp({
      config: makeConfig(),
      fetchFn: mockFetch as typeof fetch,
      cache: new SafeCache(),
    });

    const res = await request(app).get('/api/readings/12046/history?parameter=pm25&range=24h');
    expect(res.status).toBe(200);
    expect(res.body.points).toHaveLength(3);
    expect(res.body.points[1].isGap).toBe(true);
    expect(res.body.points[1].value).toBeNull();
    expect(res.body.statistics.min).toBe(30);
    expect(res.body.statistics.max).toBe(50);
    expect(res.body.statistics.avg).toBe(40);
    expect(res.body.statistics.validCount).toBe(2);
  });

  it('generates threshold alerts with explicit application-configured disclaimer and surfaces individual stale sensors', async () => {
    const recentUtc = new Date(Date.now() - 15 * 60 * 1000).toISOString();
    const staleUtc = new Date(Date.now() - 180 * 60 * 1000).toISOString();

    const mockFetch = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes('/locations/12046/sensors')) {
        return jsonResponse({
          meta: { name: 'openaq-api', website: '/', page: 1, limit: 100, found: 2 },
          results: [
            {
              id: 8001,
              name: 'pm25 µg/m³',
              parameter: { id: 2, name: 'pm25', units: 'µg/m³', displayName: 'PM2.5' },
            },
            {
              id: 8002,
              name: 'o3 µg/m³',
              parameter: { id: 3, name: 'o3', units: 'µg/m³', displayName: 'O₃ mass' },
            },
          ],
        });
      }
      if (url.includes('/locations/12046/latest')) {
        return jsonResponse({
          meta: { name: 'openaq-api', website: '/', page: 1, limit: 100, found: 2 },
          results: [
            {
              datetime: { utc: recentUtc, local: recentUtc },
              value: 95.5,
              sensorsId: 8001,
              locationsId: 12046,
            },
            {
              datetime: { utc: staleUtc, local: staleUtc },
              value: 0.04,
              sensorsId: 8002,
              locationsId: 12046,
            },
          ],
        });
      }
      if (url.endsWith('/locations/12046')) {
        return jsonResponse({
          meta: { name: 'openaq-api', website: '/', page: 1, limit: 100, found: 1 },
          results: [{ id: 12046, name: 'Perungudi, Chennai - TNPCB' }],
        });
      }
      return jsonResponse({ meta: { name: 'openaq-api', website: '/', page: 1, limit: 100, found: 0 }, results: [] });
    });

    const { app } = createApp({
      config: makeConfig(),
      fetchFn: mockFetch as typeof fetch,
      cache: new SafeCache(),
    });

    const res = await request(app).get('/api/alerts?pm25=50');
    expect(res.status).toBe(200);
    expect(res.body.disclaimer).toContain('application-configured');
    const pm25Alert = res.body.alerts.find(
      (a: { category: string; pollutant: string }) =>
        a.category === 'pollutant_threshold' && a.pollutant === 'pm25'
    );
    expect(pm25Alert).toBeDefined();
    expect(pm25Alert.severity).toBe('critical');
    expect(pm25Alert.actualValue).toBe(95.5);
    expect(pm25Alert.threshold).toBe(50);
    expect(pm25Alert.thresholdLabel).toBe('Application-Configured Warning Threshold');

    const staleO3Alert = res.body.alerts.find(
      (a: { category: string; pollutant: string }) =>
        a.category === 'stale_data' && a.pollutant === 'o3'
    );
    expect(staleO3Alert).toBeDefined();
    expect(staleO3Alert.actualValue).toBe(0.04);
    expect(staleO3Alert.unit).toBe('µg/m³');
  });
});
