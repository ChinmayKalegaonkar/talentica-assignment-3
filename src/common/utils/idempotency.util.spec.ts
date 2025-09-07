import { IdempotencyUtil } from './idempotency.util';

describe('IdempotencyUtil', () => {
  beforeEach(() => {
    // Clear the cache before each test
    IdempotencyUtil['requestCache'].clear();
    jest.clearAllTimers();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('generateIdempotencyKey', () => {
    it('should generate consistent hash for same data', () => {
      const testData = {
        cardNumber: '4111111111111111',
        amount: 10.50,
        email: 'test@example.com'
      };

      const key1 = IdempotencyUtil.generateIdempotencyKey(testData);
      const key2 = IdempotencyUtil.generateIdempotencyKey(testData);

      expect(key1).toBe(key2);
      expect(key1).toMatch(/^[a-f0-9]{64}$/); // SHA-256 hash format
    });

    it('should generate different hashes for different data', () => {
      const data1 = { amount: 10.50, email: 'test1@example.com' };
      const data2 = { amount: 20.00, email: 'test2@example.com' };

      const key1 = IdempotencyUtil.generateIdempotencyKey(data1);
      const key2 = IdempotencyUtil.generateIdempotencyKey(data2);

      expect(key1).not.toBe(key2);
    });

    it('should handle null and undefined values', () => {
      const dataWithNull = { value: null, amount: 10 };
      const dataWithUndefined = { value: undefined, amount: 10 };

      const keyNull = IdempotencyUtil.generateIdempotencyKey(dataWithNull);
      const keyUndefined = IdempotencyUtil.generateIdempotencyKey(dataWithUndefined);

      expect(keyNull).toBeDefined();
      expect(keyUndefined).toBeDefined();
      expect(keyNull).not.toBe(keyUndefined);
    });

    it('should handle complex nested objects', () => {
      const complexData = {
        transaction: {
          card: {
            number: '4111111111111111',
            expiry: '12/25'
          },
          amount: 25.99,
          customer: {
            email: 'customer@example.com',
            address: {
              street: '123 Main St',
              city: 'New York'
            }
          }
        },
        metadata: ['tag1', 'tag2']
      };

      const key = IdempotencyUtil.generateIdempotencyKey(complexData);
      expect(key).toBeDefined();
      expect(key).toMatch(/^[a-f0-9]{64}$/);
    });

    it('should be order-sensitive for object properties', () => {
      const data1 = { a: 1, b: 2 };
      const data2 = { b: 2, a: 1 };

      const key1 = IdempotencyUtil.generateIdempotencyKey(data1);
      const key2 = IdempotencyUtil.generateIdempotencyKey(data2);

      // JSON.stringify maintains order, so these should be different
      expect(key1).not.toBe(key2);
    });
  });

  describe('checkDuplicateRequest', () => {
    it('should return false for new request', async () => {
      const key = 'test-key-123';

      const result = await IdempotencyUtil.checkDuplicateRequest(key);

      expect(result.isDuplicate).toBe(false);
      expect(result.result).toBeUndefined();
    });

    it('should return true for duplicate request with cached result', async () => {
      const key = 'test-key-456';
      const cachedResult = { success: true, transactionId: '12345' };

      // Store a result first
      IdempotencyUtil.storeRequestResult(key, cachedResult);

      const result = await IdempotencyUtil.checkDuplicateRequest(key);

      expect(result.isDuplicate).toBe(true);
      expect(result.result).toEqual(cachedResult);
    });

    it('should return false for expired cache entry', async () => {
      const key = 'test-key-expired';
      const cachedResult = { success: true, transactionId: '12345' };

      // Store a result
      IdempotencyUtil.storeRequestResult(key, cachedResult);

      // Fast-forward time beyond cache TTL (24 hours + 1 minute)
      const cacheTTL = 24 * 60 * 60 * 1000; // 24 hours
      jest.advanceTimersByTime(cacheTTL + 60000);

      const result = await IdempotencyUtil.checkDuplicateRequest(key);

      expect(result.isDuplicate).toBe(false);
      expect(result.result).toBeUndefined();
    });

    it('should handle multiple keys independently', async () => {
      const key1 = 'test-key-1';
      const key2 = 'test-key-2';
      const result1 = { transactionId: 'trans-1' };
      const result2 = { transactionId: 'trans-2' };

      // Store results for both keys
      IdempotencyUtil.storeRequestResult(key1, result1);
      IdempotencyUtil.storeRequestResult(key2, result2);

      const check1 = await IdempotencyUtil.checkDuplicateRequest(key1);
      const check2 = await IdempotencyUtil.checkDuplicateRequest(key2);

      expect(check1.isDuplicate).toBe(true);
      expect(check1.result).toEqual(result1);
      expect(check2.isDuplicate).toBe(true);
      expect(check2.result).toEqual(result2);
    });
  });

  describe('storeRequestResult', () => {
    it('should store result with timestamp', () => {
      const key = 'test-store-key';
      const result = { success: true, amount: 25.50 };
      const beforeStore = Date.now();

      IdempotencyUtil.storeRequestResult(key, result);

      const cache = IdempotencyUtil['requestCache'];
      const cached = cache.get(key);

      expect(cached).toBeDefined();
      expect(cached.result).toEqual(result);
      expect(cached.timestamp).toBeGreaterThanOrEqual(beforeStore);
      expect(cached.timestamp).toBeLessThanOrEqual(Date.now());
    });

    it('should overwrite existing entries', () => {
      const key = 'test-overwrite-key';
      const firstResult = { transactionId: 'first' };
      const secondResult = { transactionId: 'second' };

      IdempotencyUtil.storeRequestResult(key, firstResult);
      IdempotencyUtil.storeRequestResult(key, secondResult);

      const cache = IdempotencyUtil['requestCache'];
      const cached = cache.get(key);

      expect(cached.result).toEqual(secondResult);
      expect(cached.result).not.toEqual(firstResult);
    });

    it('should handle null and undefined results', () => {
      const keyNull = 'test-null-key';
      const keyUndefined = 'test-undefined-key';

      IdempotencyUtil.storeRequestResult(keyNull, null);
      IdempotencyUtil.storeRequestResult(keyUndefined, undefined);

      const cache = IdempotencyUtil['requestCache'];
      
      expect(cache.get(keyNull).result).toBeNull();
      expect(cache.get(keyUndefined).result).toBeUndefined();
    });

    it('should handle complex result objects', () => {
      const key = 'test-complex-key';
      const complexResult = {
        success: true,
        transaction: {
          id: '12345',
          amount: 99.99,
          card: {
            lastFour: '1111',
            type: 'Visa'
          }
        },
        metadata: {
          processingTime: 1500,
          fees: [{ type: 'processing', amount: 0.99 }]
        }
      };

      IdempotencyUtil.storeRequestResult(key, complexResult);

      const cache = IdempotencyUtil['requestCache'];
      const cached = cache.get(key);

      expect(cached.result).toEqual(complexResult);
    });
  });

  describe('clearExpiredCache', () => {
    it('should remove expired entries', () => {
      const key1 = 'test-expired-1';
      const key2 = 'test-not-expired-1';
      const result1 = { transactionId: 'expired' };
      const result2 = { transactionId: 'valid' };

      // Store first result
      IdempotencyUtil.storeRequestResult(key1, result1);

      // Advance time to make first entry expired
      const cacheTTL = 24 * 60 * 60 * 1000; // 24 hours
      jest.advanceTimersByTime(cacheTTL + 1000);

      // Store second result (should not be expired)
      IdempotencyUtil.storeRequestResult(key2, result2);

      // Clear expired cache
      IdempotencyUtil.clearExpiredCache();

      const cache = IdempotencyUtil['requestCache'];
      
      expect(cache.has(key1)).toBe(false); // Should be removed
      expect(cache.has(key2)).toBe(true);  // Should remain
    });

    it('should keep non-expired entries', () => {
      const key1 = 'test-valid-1';
      const key2 = 'test-valid-2';
      const result1 = { transactionId: 'valid-1' };
      const result2 = { transactionId: 'valid-2' };

      IdempotencyUtil.storeRequestResult(key1, result1);
      IdempotencyUtil.storeRequestResult(key2, result2);

      // Advance time but not beyond TTL
      jest.advanceTimersByTime(1000 * 60 * 60); // 1 hour

      IdempotencyUtil.clearExpiredCache();

      const cache = IdempotencyUtil['requestCache'];
      
      expect(cache.has(key1)).toBe(true);
      expect(cache.has(key2)).toBe(true);
      expect(cache.get(key1).result).toEqual(result1);
      expect(cache.get(key2).result).toEqual(result2);
    });

    it('should handle empty cache gracefully', () => {
      expect(() => {
        IdempotencyUtil.clearExpiredCache();
      }).not.toThrow();

      const cache = IdempotencyUtil['requestCache'];
      expect(cache.size).toBe(0);
    });

    it('should handle mixed expired and valid entries', () => {
      const expiredKey1 = 'expired-1';
      const expiredKey2 = 'expired-2';
      const validKey1 = 'valid-1';
      const validKey2 = 'valid-2';

      // Add expired entries
      IdempotencyUtil.storeRequestResult(expiredKey1, { id: 'exp1' });
      IdempotencyUtil.storeRequestResult(expiredKey2, { id: 'exp2' });

      // Advance time to expire these entries
      const cacheTTL = 24 * 60 * 60 * 1000;
      jest.advanceTimersByTime(cacheTTL + 1000);

      // Add valid entries
      IdempotencyUtil.storeRequestResult(validKey1, { id: 'val1' });
      IdempotencyUtil.storeRequestResult(validKey2, { id: 'val2' });

      const cacheBefore = IdempotencyUtil['requestCache'];
      expect(cacheBefore.size).toBe(4);

      IdempotencyUtil.clearExpiredCache();

      const cacheAfter = IdempotencyUtil['requestCache'];
      expect(cacheAfter.size).toBe(2);
      expect(cacheAfter.has(expiredKey1)).toBe(false);
      expect(cacheAfter.has(expiredKey2)).toBe(false);
      expect(cacheAfter.has(validKey1)).toBe(true);
      expect(cacheAfter.has(validKey2)).toBe(true);
    });
  });

  describe('Cache TTL Integration', () => {
    it('should integrate TTL check in checkDuplicateRequest', async () => {
      const key = 'ttl-integration-key';
      const result = { transactionId: 'ttl-test' };

      // Store result
      IdempotencyUtil.storeRequestResult(key, result);

      // Check immediately - should be found
      let check = await IdempotencyUtil.checkDuplicateRequest(key);
      expect(check.isDuplicate).toBe(true);
      expect(check.result).toEqual(result);

      // Advance time to just before expiry
      const cacheTTL = 24 * 60 * 60 * 1000;
      jest.advanceTimersByTime(cacheTTL - 1000);

      // Should still be found
      check = await IdempotencyUtil.checkDuplicateRequest(key);
      expect(check.isDuplicate).toBe(true);

      // Advance time past expiry
      jest.advanceTimersByTime(2000);

      // Should not be found and should be removed from cache
      check = await IdempotencyUtil.checkDuplicateRequest(key);
      expect(check.isDuplicate).toBe(false);
      expect(check.result).toBeUndefined();

      // Verify it's removed from cache
      const cache = IdempotencyUtil['requestCache'];
      expect(cache.has(key)).toBe(false);
    });
  });

  describe('Memory Management', () => {
    it('should not grow cache indefinitely', () => {
      const initialSize = IdempotencyUtil['requestCache'].size;

      // Add many entries
      for (let i = 0; i < 100; i++) {
        IdempotencyUtil.storeRequestResult(`key-${i}`, { id: i });
      }

      const afterAddition = IdempotencyUtil['requestCache'].size;
      expect(afterAddition).toBe(initialSize + 100);

      // Advance time to expire all entries
      const cacheTTL = 24 * 60 * 60 * 1000;
      jest.advanceTimersByTime(cacheTTL + 1000);

      // Clear expired entries
      IdempotencyUtil.clearExpiredCache();

      const afterCleanup = IdempotencyUtil['requestCache'].size;
      expect(afterCleanup).toBe(0);
    });
  });
});