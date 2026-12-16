import { loadConfig } from './config/env.js';
import { createApp } from './app.js';

const config = loadConfig();
const { app, logger } = createApp({ config });

app.listen(config.port, () => {
  logger.info('Chennai AirWatch backend server started', {
    port: config.port,
    nodeEnv: config.nodeEnv,
    openaqConfigured: config.openaqConfigured,
    freshnessThresholdMinutes: config.freshnessThresholdMinutes,
    cacheTtlSeconds: config.cacheTtlSeconds,
  });

  if (!config.openaqConfigured) {
    logger.warn(
      'OPENAQ_API_KEY is not configured. Copy backend/.env.example to backend/.env and add your OpenAQ API v3 key from https://explore.openaq.org/register.'
    );
  }
});
