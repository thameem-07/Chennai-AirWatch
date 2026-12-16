import type { NextFunction, Request, Response } from 'express';

interface RateBucket {
  count: number;
  resetAtMs: number;
}

export function createRateLimiter(maxPerMinute: number) {
  const buckets = new Map<string, RateBucket>();

  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    const existing = buckets.get(key);

    if (!existing || now >= existing.resetAtMs) {
      buckets.set(key, { count: 1, resetAtMs: now + 60_000 });
      res.setHeader('X-RateLimit-Limit', String(maxPerMinute));
      res.setHeader('X-RateLimit-Remaining', String(Math.max(0, maxPerMinute - 1)));
      next();
      return;
    }

    existing.count += 1;
    const remaining = Math.max(0, maxPerMinute - existing.count);
    res.setHeader('X-RateLimit-Limit', String(maxPerMinute));
    res.setHeader('X-RateLimit-Remaining', String(remaining));

    if (existing.count > maxPerMinute) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAtMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        error: 'Too many requests',
        message: `Rate limit exceeded. Retry after ${retryAfterSec} seconds.`,
        retryAfterSeconds: retryAfterSec,
      });
      return;
    }

    next();
  };
}
