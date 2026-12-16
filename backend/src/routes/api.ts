import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { CHENNAI_STATIONS } from '../config/stations.js';
import type { AirQualityService } from '../services/airQualityService.js';
import type { AlertThresholds } from '../types/api.js';

const stationIdParamSchema = z.object({
  stationId: z
    .string()
    .regex(/^\d+$/, 'Station ID must be a positive numeric OpenAQ location identifier.')
    .transform((v) => Number.parseInt(v, 10)),
});

const historyQuerySchema = z.object({
  parameter: z
    .string()
    .trim()
    .min(1)
    .max(32)
    .regex(/^[a-zA-Z0-9_.-]+$/, 'Invalid parameter name.')
    .default('pm25'),
  range: z.enum(['24h', '7d', '30d']).default('24h'),
  sensorId: z
    .string()
    .regex(/^\d+$/, 'sensorId must be a positive integer.')
    .transform((v) => Number.parseInt(v, 10))
    .optional(),
  refresh: z.enum(['true', 'false']).optional(),
});

const optionalPositiveThreshold = z.coerce.number().positive().max(100000).optional();

const alertsQuerySchema = z.object({
  pm25: optionalPositiveThreshold,
  pm10: optionalPositiveThreshold,
  no2: optionalPositiveThreshold,
  so2: optionalPositiveThreshold,
  co: optionalPositiveThreshold,
  o3: optionalPositiveThreshold,
  refresh: z.enum(['true', 'false']).optional(),
});

function parseForceRefresh(req: Request): boolean {
  return req.query.refresh === 'true';
}

export function createApiRouter(service: AirQualityService): Router {
  const router = Router();

  /**
   * GET /api/health
   * Backend availability and OpenAQ API configuration status.
   */
  router.get('/health', (_req: Request, res: Response) => {
    const health = service.getHealth();
    res.status(200).json(health);
  });

  /**
   * GET /api/stations
   * Returns all configured Chennai government monitoring stations and their availability.
   */
  router.get('/stations', async (req: Request, res: Response, next) => {
    try {
      const data = await service.getStations(parseForceRefresh(req));
      res.status(200).json(data);
    } catch (err) {
      next(err);
    }
  });

  /**
   * GET /api/stations/:stationId
   * Returns detailed metadata and sensor inventory for one configured station.
   */
  router.get('/stations/:stationId', async (req: Request, res: Response, next) => {
    try {
      const parsed = stationIdParamSchema.safeParse(req.params);
      if (!parsed.success) {
        res.status(400).json({
          error: 'Invalid stationId parameter',
          message: parsed.error.issues[0]?.message ?? 'Station ID must be a positive integer.',
          configuredStationIds: CHENNAI_STATIONS.map((s) => s.id),
        });
        return;
      }

      const detail = await service.getStationDetail(
        parsed.data.stationId,
        parseForceRefresh(req)
      );

      if (!detail) {
        res.status(404).json({
          error: 'Station not found',
          message: `Station ID ${parsed.data.stationId} is not in the configured Chennai TNPCB/CPCB monitoring stations list.`,
          configuredStations: CHENNAI_STATIONS.map((s) => ({
            id: s.id,
            name: s.name,
          })),
        });
        return;
      }

      res.status(200).json(detail);
    } catch (err) {
      next(err);
    }
  });

  /**
   * GET /api/readings/:stationId
   * Returns normalized latest measurements for a selected station.
   */
  router.get('/readings/:stationId', async (req: Request, res: Response, next) => {
    try {
      const parsed = stationIdParamSchema.safeParse(req.params);
      if (!parsed.success) {
        res.status(400).json({
          error: 'Invalid stationId parameter',
          message: parsed.error.issues[0]?.message ?? 'Station ID must be a positive integer.',
          configuredStationIds: CHENNAI_STATIONS.map((s) => s.id),
        });
        return;
      }

      const readings = await service.getStationReadings(
        parsed.data.stationId,
        parseForceRefresh(req)
      );

      if (!readings) {
        res.status(404).json({
          error: 'Station not found',
          message: `Station ID ${parsed.data.stationId} is not in the configured Chennai TNPCB/CPCB monitoring stations list.`,
          configuredStations: CHENNAI_STATIONS.map((s) => ({
            id: s.id,
            name: s.name,
          })),
        });
        return;
      }

      res.status(200).json(readings);
    } catch (err) {
      next(err);
    }
  });

  /**
   * GET /api/readings/:stationId/history
   * Returns historical hourly measurements for selected pollutant and time range.
   */
  router.get('/readings/:stationId/history', async (req: Request, res: Response, next) => {
    try {
      const paramParsed = stationIdParamSchema.safeParse(req.params);
      if (!paramParsed.success) {
        res.status(400).json({
          error: 'Invalid stationId parameter',
          message:
            paramParsed.error.issues[0]?.message ?? 'Station ID must be a positive integer.',
        });
        return;
      }

      const queryParsed = historyQuerySchema.safeParse(req.query);
      if (!queryParsed.success) {
        res.status(400).json({
          error: 'Invalid query parameters',
          message: queryParsed.error.issues
            .map((i) => `${i.path.join('.')}: ${i.message}`)
            .join('; '),
        });
        return;
      }

      const history = await service.getStationHistory(paramParsed.data.stationId, {
        parameter: queryParsed.data.parameter,
        range: queryParsed.data.range,
        sensorId: queryParsed.data.sensorId,
        forceRefresh: queryParsed.data.refresh === 'true',
      });

      if (!history) {
        res.status(404).json({
          error: 'Station not found',
          message: `Station ID ${paramParsed.data.stationId} is not in the configured Chennai TNPCB/CPCB monitoring stations list.`,
        });
        return;
      }

      res.status(200).json(history);
    } catch (err) {
      next(err);
    }
  });

  /**
   * GET /api/overview
   * Returns a Chennai summary built exclusively from real public measurements.
   */
  router.get('/overview', async (req: Request, res: Response, next) => {
    try {
      const overview = await service.getOverview(parseForceRefresh(req));
      res.status(200).json(overview);
    } catch (err) {
      next(err);
    }
  });

  /**
   * GET /api/alerts
   * Returns threshold-based alerts (application-configured) and data freshness/availability alerts.
   */
  router.get('/alerts', async (req: Request, res: Response, next) => {
    try {
      const queryParsed = alertsQuerySchema.safeParse(req.query);
      if (!queryParsed.success) {
        res.status(400).json({
          error: 'Invalid alert threshold parameters',
          message: queryParsed.error.issues
            .map((i) => `${i.path.join('.')}: ${i.message}`)
            .join('; '),
        });
        return;
      }

      const customThresholds: Partial<AlertThresholds> = {};
      if (queryParsed.data.pm25 !== undefined) customThresholds.pm25 = queryParsed.data.pm25;
      if (queryParsed.data.pm10 !== undefined) customThresholds.pm10 = queryParsed.data.pm10;
      if (queryParsed.data.no2 !== undefined) customThresholds.no2 = queryParsed.data.no2;
      if (queryParsed.data.so2 !== undefined) customThresholds.so2 = queryParsed.data.so2;
      if (queryParsed.data.co !== undefined) customThresholds.co = queryParsed.data.co;
      if (queryParsed.data.o3 !== undefined) customThresholds.o3 = queryParsed.data.o3;

      const alerts = await service.getAlerts(
        customThresholds,
        queryParsed.data.refresh === 'true'
      );
      res.status(200).json(alerts);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
