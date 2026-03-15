/**
 * Browser client reconnection backoff logic tests.
 *
 * Tests the exported pure functions from ws/client.ts:
 * - calculateBackoffDelay: exponential backoff with jitter
 * - shouldReload: event name matching for page reload triggers
 */

import { describe, it, expect } from 'vitest';
import { calculateBackoffDelay, shouldReload } from '../ws/client';

describe('calculateBackoffDelay', () => {
  it('returns ~1000ms for attempt 0', () => {
    const delay = calculateBackoffDelay(0);
    // Base: 1000, jitter: up to 100 (10% of 1000)
    expect(delay).toBeGreaterThanOrEqual(1000);
    expect(delay).toBeLessThanOrEqual(1100);
  });

  it('returns ~2000ms for attempt 1', () => {
    const delay = calculateBackoffDelay(1);
    // Base: 2000, jitter: up to 200 (10% of 2000)
    expect(delay).toBeGreaterThanOrEqual(2000);
    expect(delay).toBeLessThanOrEqual(2200);
  });

  it('returns ~4000ms for attempt 2', () => {
    const delay = calculateBackoffDelay(2);
    expect(delay).toBeGreaterThanOrEqual(4000);
    expect(delay).toBeLessThanOrEqual(4400);
  });

  it('returns ~8000ms for attempt 3', () => {
    const delay = calculateBackoffDelay(3);
    expect(delay).toBeGreaterThanOrEqual(8000);
    expect(delay).toBeLessThanOrEqual(8800);
  });

  it('returns ~16000ms for attempt 4', () => {
    const delay = calculateBackoffDelay(4);
    expect(delay).toBeGreaterThanOrEqual(16000);
    expect(delay).toBeLessThanOrEqual(17600);
  });

  it('caps at 30000ms for attempt 5+', () => {
    const delay5 = calculateBackoffDelay(5);
    // Base: min(32000, 30000) = 30000, jitter: up to 3000
    expect(delay5).toBeGreaterThanOrEqual(30000);
    expect(delay5).toBeLessThanOrEqual(33000);
  });

  it('caps at 30000ms for very high attempts', () => {
    const delay10 = calculateBackoffDelay(10);
    expect(delay10).toBeGreaterThanOrEqual(30000);
    expect(delay10).toBeLessThanOrEqual(33000);

    const delay20 = calculateBackoffDelay(20);
    expect(delay20).toBeGreaterThanOrEqual(30000);
    expect(delay20).toBeLessThanOrEqual(33000);
  });

  it('applies jitter (delays vary between same attempt level)', () => {
    // Run 10 calculations at the same attempt level and verify they are not all identical
    const delays = Array.from({ length: 10 }, () => calculateBackoffDelay(3));
    const unique = new Set(delays);
    // With random jitter, it's extremely unlikely all 10 are identical
    expect(unique.size).toBeGreaterThan(1);
  });
});

describe('shouldReload', () => {
  it('returns true for slide: events', () => {
    expect(shouldReload('slide:created')).toBe(true);
    expect(shouldReload('slide:updated')).toBe(true);
    expect(shouldReload('slide:deleted')).toBe(true);
    expect(shouldReload('slide:duplicated')).toBe(true);
  });

  it('returns true for presentation: events', () => {
    expect(shouldReload('presentation:created')).toBe(true);
    expect(shouldReload('presentation:updated')).toBe(true);
    expect(shouldReload('presentation:deleted')).toBe(true);
    expect(shouldReload('presentation:archived')).toBe(true);
  });

  it('returns false for other events', () => {
    expect(shouldReload('manifest:regenerated')).toBe(false);
    expect(shouldReload('slides:reordered')).toBe(false);
    expect(shouldReload('connection:established')).toBe(false);
    expect(shouldReload('random')).toBe(false);
  });
});
