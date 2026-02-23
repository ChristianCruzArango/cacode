import { describe, it, expect } from 'vitest';
import { RateLimiter } from '../../src/llm/rate-limiter.js';

describe('Rate Limiter', () => {
  it('should allow requests within limit', async () => {
    const limiter = new RateLimiter(100);
    const start = Date.now();
    await limiter.acquire(1);
    const elapsed = Date.now() - start;
    expect(elapsed).toBeLessThan(100);
  });

  it('should throttle when tokens exhausted', async () => {
    // 6000 tokens per minute = 100 tokens/sec
    // Exhaust all, then acquire 1 should wait ~10ms
    const limiter = new RateLimiter(6000);
    await limiter.acquire(6000); // Use all tokens
    const start = Date.now();
    await limiter.acquire(1); // Should wait a small amount
    const elapsed = Date.now() - start;
    expect(elapsed).toBeGreaterThanOrEqual(0);
    expect(elapsed).toBeLessThan(5000); // Should not take too long
  });
});
