import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load backend/.env first, then workspace root .env if present
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const PLACEHOLDER_KEYS = new Set([
  '',
  'your_actual_api_key',
  'your_openaq_api_key',
  'YOUR_OPENAQ_API_KEY',
  'replace_me',
]);

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  CORS_ORIGIN: z.string().default('http://localhost:3000'),
  OPENAQ_API_KEY: z.string().optional().default(''),
  OPENAQ_API_BASE_URL: z.string().url().default('https://api.openaq.org/v3'),
  FRESHNESS_THRESHOLD_MINUTES: z.coerce.number().int().min(5).max(10080).default(120),
  CACHE_TTL_SECONDS: z.coerce.number().int().min(10).max(3600).default(300),
  OPENAQ_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60000).default(10000),
  RATE_LIMIT_MAX_PER_MIN: z.coerce.number().int().min(10).max(10000).default(120),
});

export interface AppConfig {
  port: number;
  nodeEnv: 'development' | 'production' | 'test';
  corsOrigin: string;
  openaqApiKey: string;
  openaqConfigured: boolean;
  openaqBaseUrl: string;
  freshnessThresholdMinutes: number;
  cacheTtlSeconds: number;
  openaqTimeoutMs: number;
  rateLimitMaxPerMin: number;
}

export function loadConfig(sourceEnv: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = envSchema.safeParse(sourceEnv);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${issues}`);
  }

  const data = parsed.data;
  const trimmedKey = data.OPENAQ_API_KEY.trim();
  const openaqConfigured = trimmedKey.length > 0 && !PLACEHOLDER_KEYS.has(trimmedKey);

  return {
    port: data.PORT,
    nodeEnv: data.NODE_ENV,
    corsOrigin: data.CORS_ORIGIN,
    openaqApiKey: openaqConfigured ? trimmedKey : '',
    openaqConfigured,
    openaqBaseUrl: data.OPENAQ_API_BASE_URL.replace(/\/+$/, ''),
    freshnessThresholdMinutes: data.FRESHNESS_THRESHOLD_MINUTES,
    cacheTtlSeconds: data.CACHE_TTL_SECONDS,
    openaqTimeoutMs: data.OPENAQ_TIMEOUT_MS,
    rateLimitMaxPerMin: data.RATE_LIMIT_MAX_PER_MIN,
  };
}
