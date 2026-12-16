import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import type { AppConfig } from './config/env.js';
import { createRateLimiter } from './middleware/rateLimit.js';
import { createApiRouter } from './routes/api.js';
import { AirQualityService } from './services/airQualityService.js';
import { OpenAQClient, type FetchFn } from './services/openaqClient.js';
import { SafeCache } from './utils/cache.js';
import { Logger } from './utils/logger.js';

export interface CreateAppOptions {
  config: AppConfig;
  fetchFn?: FetchFn;
  cache?: SafeCache;
}

export function createApp({ config, fetchFn, cache }: CreateAppOptions) {
  const logger = new Logger([config.openaqApiKey]);
  const client = new OpenAQClient({ config, logger, fetchFn });
  const service = new AirQualityService({
    config,
    client,
    cache: cache ?? new SafeCache(),
    logger,
  });

  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: config.corsOrigin.split(',').map((o) => o.trim()),
      methods: ['GET', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Accept'],
    })
  );
  app.use(express.json({ limit: '64kb' }));
  app.use('/api', createRateLimiter(config.rateLimitMaxPerMin));

  // Structured request logging
  app.use((req: Request, res: Response, next: NextFunction) => {
    const startMs = Date.now();
    res.on('finish', () => {
      logger.info('HTTP request completed', {
        method: req.method,
        path: req.originalUrl,
        statusCode: res.statusCode,
        durationMs: Date.now() - startMs,
      });
    });
    next();
  });

  app.get('/', (_req: Request, res: Response) => {
    res.json({
      service: 'Chennai AirWatch Backend API',
      tagline: 'Real Data. Cleaner Decisions.',
      dataSource: 'OpenAQ API v3',
      endpoints: [
        'GET /api/health',
        'GET /api/stations',
        'GET /api/stations/:stationId',
        'GET /api/readings/:stationId',
        'GET /api/readings/:stationId/history',
        'GET /api/overview',
        'GET /api/alerts',
      ],
    });
  });

  app.use('/api', createApiRouter(service));

  // 404 handler
  app.use((_req: Request, res: Response) => {
    res.status(404).json({
      error: 'Not Found',
      message: 'The requested API endpoint does not exist.',
    });
  });

  // Safe error handler — never leaks API keys or internal stack traces
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const safeMessage =
      err instanceof Error ? err.message : 'An unexpected internal error occurred.';
    logger.error('Unhandled API error', { message: safeMessage });
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'An unexpected error occurred while processing the request.',
    });
  });

  return { app, service, logger };
}
