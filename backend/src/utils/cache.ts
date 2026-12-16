interface CacheEntry<T> {
  value: T;
  storedAtMs: number;
  expiresAtMs: number;
}

/**
 * In-memory TTL cache that retains expired entries strictly for transparent
 * stale-while-error fallback when OpenAQ upstream fails or times out.
 * Never fabricates values — only serves previously verified upstream responses.
 */
export class SafeCache {
  private store = new Map<string, CacheEntry<unknown>>();
  private hits = 0;
  private misses = 0;

  getFresh<T>(key: string, nowMs: number = Date.now()): { value: T; storedAtMs: number } | null {
    const entry = this.store.get(key) as CacheEntry<T> | undefined;
    if (!entry) {
      this.misses += 1;
      return null;
    }
    if (nowMs < entry.expiresAtMs) {
      this.hits += 1;
      return { value: entry.value, storedAtMs: entry.storedAtMs };
    }
    this.misses += 1;
    return null;
  }

  getStaleFallback<T>(key: string): { value: T; storedAtMs: number } | null {
    const entry = this.store.get(key) as CacheEntry<T> | undefined;
    if (!entry) return null;
    return { value: entry.value, storedAtMs: entry.storedAtMs };
  }

  set<T>(key: string, value: T, ttlSeconds: number, nowMs: number = Date.now()): void {
    this.store.set(key, {
      value,
      storedAtMs: nowMs,
      expiresAtMs: nowMs + ttlSeconds * 1000,
    });
  }

  delete(key: string): void {
    this.store.delete(key);
  }

  clear(): void {
    this.store.clear();
  }

  stats(): { entries: number; hits: number; misses: number } {
    return {
      entries: this.store.size,
      hits: this.hits,
      misses: this.misses,
    };
  }
}
