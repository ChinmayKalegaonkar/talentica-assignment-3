import { Retry, RetryOnFailure } from './retry.decorator';

describe('Retry Decorators', () => {
  beforeEach(() => {
    jest.clearAllTimers();
    jest.useFakeTimers();
    jest.spyOn(console, 'log').mockImplementation();
    jest.spyOn(console, 'error').mockImplementation();
    jest.spyOn(console, 'warn').mockImplementation();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  describe('@Retry Decorator', () => {
    class TestService {
      callCount = 0;

      @Retry(3, 1000)
      async successfulMethod(): Promise<string> {
        this.callCount++;
        return 'success';
      }

      @Retry(3, 1000)
      async failingMethod(): Promise<string> {
        this.callCount++;
        throw new Error('Always fails');
      }

      @Retry(2, 500)
      async eventuallySuccessfulMethod(): Promise<string> {
        this.callCount++;
        if (this.callCount < 3) {
          throw new Error('Not ready yet');
        }
        return 'success after retries';
      }

      @Retry(3, 1000)
      async httpErrorMethod(statusCode: number): Promise<string> {
        this.callCount++;
        const error: any = new Error('HTTP Error');
        error.status = statusCode;
        throw error;
      }

      @Retry()
      async defaultRetryMethod(): Promise<string> {
        this.callCount++;
        if (this.callCount < 2) {
          throw new Error('Fail once');
        }
        return 'success with defaults';
      }
    }

    let testService: TestService;

    beforeEach(() => {
      testService = new TestService();
    });

    it('should return result immediately on success', async () => {
      const result = await testService.successfulMethod();

      expect(result).toBe('success');
      expect(testService.callCount).toBe(1);
    });

    it('should retry failed calls up to max attempts', async () => {
      try {
        await testService.failingMethod();
        fail('Should have thrown an error');
      } catch (error) {
        expect(error.message).toBe('Always fails');
        expect(testService.callCount).toBe(3); // Initial call + 2 retries
      }

      // Verify all retry delays were applied
      expect(setTimeout).toHaveBeenCalledTimes(2);
      expect(setTimeout).toHaveBeenNthCalledWith(1, expect.any(Function), 1000); // First retry delay
      expect(setTimeout).toHaveBeenNthCalledWith(2, expect.any(Function), 2000); // Second retry delay (exponential)
    });

    it('should succeed on retry if method eventually works', async () => {
      const promise = testService.eventuallySuccessfulMethod();
      
      // Advance timers to trigger retries
      jest.runAllTimers();
      
      const result = await promise;

      expect(result).toBe('success after retries');
      expect(testService.callCount).toBe(3); // Failed twice, succeeded on third
    });

    it('should not retry 4xx HTTP errors', async () => {
      try {
        await testService.httpErrorMethod(400);
        fail('Should have thrown an error');
      } catch (error) {
        expect(error.status).toBe(400);
        expect(testService.callCount).toBe(1); // No retries for 400 error
      }
    });

    it('should not retry 401 HTTP errors', async () => {
      try {
        await testService.httpErrorMethod(401);
        fail('Should have thrown an error');
      } catch (error) {
        expect(error.status).toBe(401);
        expect(testService.callCount).toBe(1); // No retries for 401 error
      }
    });

    it('should not retry 403 HTTP errors', async () => {
      try {
        await testService.httpErrorMethod(403);
        fail('Should have thrown an error');
      } catch (error) {
        expect(error.status).toBe(403);
        expect(testService.callCount).toBe(1); // No retries for 403 error
      }
    });

    it('should retry 5xx HTTP errors', async () => {
      try {
        await testService.httpErrorMethod(500);
        fail('Should have thrown an error');
      } catch (error) {
        expect(error.status).toBe(500);
        expect(testService.callCount).toBe(3); // Should retry 500 errors
      }
    });

    it('should use default parameters when none provided', async () => {
      const result = await testService.defaultRetryMethod();

      expect(result).toBe('success with defaults');
      expect(testService.callCount).toBe(2); // Failed once, succeeded on retry
    });

    it('should apply exponential backoff delay', async () => {
      const promise = testService.failingMethod();
      
      jest.runAllTimers();
      
      try {
        await promise;
      } catch (error) {
        // Verify exponential backoff: 1000ms * attempt
        expect(setTimeout).toHaveBeenCalledWith(expect.any(Function), 1000); // First retry
        expect(setTimeout).toHaveBeenCalledWith(expect.any(Function), 2000); // Second retry
      }
    });

    it('should log retry attempts', async () => {
      const promise = testService.failingMethod();
      
      jest.runAllTimers();
      
      try {
        await promise;
      } catch (error) {
        expect(console.log).toHaveBeenCalledWith('Attempt 1 failed, retrying in 1000ms...');
        expect(console.log).toHaveBeenCalledWith('Attempt 2 failed, retrying in 2000ms...');
        expect(console.error).toHaveBeenCalledWith('All 3 attempts failed');
      }
    });
  });

  describe('@RetryOnFailure Decorator', () => {
    class AdvancedTestService {
      callCount = 0;

      @RetryOnFailure(2, 100, 2)
      async backoffMethod(): Promise<string> {
        this.callCount++;
        if (this.callCount < 3) {
          throw new Error('Backoff test');
        }
        return 'backoff success';
      }

      @RetryOnFailure(3, 200, 1.5)
      async customBackoffMethod(): Promise<string> {
        this.callCount++;
        throw new Error('Custom backoff test');
      }

      @RetryOnFailure(1, 50)
      async singleRetryMethod(): Promise<string> {
        this.callCount++;
        if (this.callCount === 1) {
          throw new Error('First attempt fails');
        }
        return 'single retry success';
      }

      @RetryOnFailure(2, 100, 2)
      async clientErrorMethod(): Promise<string> {
        this.callCount++;
        const error: any = new Error('Client Error');
        error.status = 422;
        throw error;
      }

      @RetryOnFailure()
      async defaultAdvancedRetryMethod(): Promise<string> {
        this.callCount++;
        if (this.callCount < 2) {
          throw new Error('Default retry test');
        }
        return 'default advanced success';
      }
    }

    let advancedService: AdvancedTestService;

    beforeEach(() => {
      advancedService = new AdvancedTestService();
    });

    it('should apply custom backoff multiplier', async () => {
      const promise = advancedService.customBackoffMethod();
      
      jest.runAllTimers();
      
      try {
        await promise;
        fail('Should have thrown an error');
      } catch (error) {
        expect(advancedService.callCount).toBe(4); // Original + 3 retries
        
        // Verify backoff progression: 200ms, 300ms, 450ms
        expect(setTimeout).toHaveBeenCalledWith(expect.any(Function), 200);
        expect(setTimeout).toHaveBeenCalledWith(expect.any(Function), 300);
        expect(setTimeout).toHaveBeenCalledWith(expect.any(Function), 450);
      }
    });

    it('should succeed with custom backoff parameters', async () => {
      const promise = advancedService.backoffMethod();
      
      jest.runAllTimers();
      
      const result = await promise;

      expect(result).toBe('backoff success');
      expect(advancedService.callCount).toBe(3);
    });

    it('should handle single retry correctly', async () => {
      const result = await advancedService.singleRetryMethod();

      expect(result).toBe('single retry success');
      expect(advancedService.callCount).toBe(2);
    });

    it('should not retry client errors (4xx)', async () => {
      try {
        await advancedService.clientErrorMethod();
        fail('Should have thrown an error');
      } catch (error) {
        expect(error.status).toBe(422);
        expect(advancedService.callCount).toBe(1); // No retries for 4xx
      }
    });

    it('should use default parameters when none provided', async () => {
      const result = await advancedService.defaultAdvancedRetryMethod();

      expect(result).toBe('default advanced success');
      expect(advancedService.callCount).toBe(2);
    });

    it('should log retry attempts with warnings', async () => {
      const promise = advancedService.customBackoffMethod();
      
      jest.runAllTimers();
      
      try {
        await promise;
      } catch (error) {
        expect(console.warn).toHaveBeenCalledWith(
          expect.stringContaining('Attempt 1 failed: Custom backoff test. Retrying in 200ms...')
        );
        expect(console.warn).toHaveBeenCalledWith(
          expect.stringContaining('Attempt 2 failed: Custom backoff test. Retrying in 300ms...')
        );
        expect(console.warn).toHaveBeenCalledWith(
          expect.stringContaining('Attempt 3 failed: Custom backoff test. Retrying in 450ms...')
        );
      }
    });
  });

  describe('Edge Cases and Error Handling', () => {
    class EdgeCaseService {
      callCount = 0;

      @Retry(2, 100)
      async undefinedErrorMethod(): Promise<string> {
        this.callCount++;
        throw undefined;
      }

      @Retry(2, 100)
      async nullErrorMethod(): Promise<string> {
        this.callCount++;
        throw null;
      }

      @Retry(1, 100)
      async synchronousMethod(): string {
        this.callCount++;
        if (this.callCount === 1) {
          throw new Error('Sync error');
        }
        return 'sync success';
      }

      @RetryOnFailure(1, 100)
      async zeroDelayMethod(): Promise<string> {
        this.callCount++;
        if (this.callCount === 1) {
          throw new Error('Zero delay test');
        }
        return 'zero delay success';
      }
    }

    let edgeService: EdgeCaseService;

    beforeEach(() => {
      edgeService = new EdgeCaseService();
    });

    it('should handle undefined errors', async () => {
      try {
        await edgeService.undefinedErrorMethod();
      } catch (error) {
        expect(error).toBeUndefined();
        expect(edgeService.callCount).toBe(2); // Should still retry
      }
    });

    it('should handle null errors', async () => {
      try {
        await edgeService.nullErrorMethod();
      } catch (error) {
        expect(error).toBeNull();
        expect(edgeService.callCount).toBe(2); // Should still retry
      }
    });

    it('should work with synchronous methods that return promises', async () => {
      const result = await edgeService.synchronousMethod();

      expect(result).toBe('sync success');
      expect(edgeService.callCount).toBe(2);
    });

    it('should handle zero retry attempts', () => {
      class ZeroRetryService {
        callCount = 0;

        @Retry(0, 100)
        async noRetryMethod(): Promise<string> {
          this.callCount++;
          throw new Error('No retry error');
        }
      }

      const zeroService = new ZeroRetryService();
      
      expect(async () => {
        await zeroService.noRetryMethod();
      }).rejects.toThrow('No retry error');
    });
  });

  describe('Performance and Timing', () => {
    it('should not add unnecessary delay on immediate success', async () => {
      class TimingService {
        @Retry(3, 1000)
        async immediateSuccessMethod(): Promise<string> {
          return 'immediate';
        }
      }

      const service = new TimingService();
      const startTime = Date.now();
      
      const result = await service.immediateSuccessMethod();
      
      const endTime = Date.now();
      const duration = endTime - startTime;

      expect(result).toBe('immediate');
      expect(duration).toBeLessThan(50); // Should be very fast
      expect(setTimeout).not.toHaveBeenCalled();
    });
  });
});