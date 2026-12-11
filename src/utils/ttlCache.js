import { AppError } from './AppError.js';

// Small in-memory cache for upstream API responses.
// - Concurrent requests for the same key share one upstream call.
// - If the upstream fails and an expired copy exists, the expired copy is served instead of an error.
export class TtlCache {
  constructor({ max = 500 } = {}) {
    this.max = max;
    this.store = new Map();
    this.inflight = new Map();
  }

  #set(key, value, ttlMs) {
    this.store.delete(key);
    this.store.set(key, { value, expires: Date.now() + ttlMs });
    if (this.store.size > this.max) this.store.delete(this.store.keys().next().value);
  }

  async getOrFetch(key, ttlMs, fetcher) {
    const hit = this.store.get(key);
    if (hit && hit.expires > Date.now()) return hit.value;
    if (this.inflight.has(key)) return this.inflight.get(key);

    const promise = (async () => {
      try {
        const value = await fetcher();
        this.#set(key, value, ttlMs);
        return value;
      } catch (err) {
        const isNotFound = err instanceof AppError && err.status === 404;
        if (hit && !isNotFound) return hit.value;
        throw err;
      } finally {
        this.inflight.delete(key);
      }
    })();

    this.inflight.set(key, promise);
    return promise;
  }
}
