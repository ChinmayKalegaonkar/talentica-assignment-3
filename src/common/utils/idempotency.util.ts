import { createHash } from 'crypto';

export class IdempotencyUtil {
  private static requestCache = new Map<string, any>();
  private static readonly CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours

  static generateIdempotencyKey(data: any): string {
    const hash = createHash('sha256');
    hash.update(JSON.stringify(data));
    return hash.digest('hex');
  }

  static async checkDuplicateRequest(key: string): Promise<{ isDuplicate: boolean; result?: any }> {
    const cached = this.requestCache.get(key);
    
    if (cached) {
      const isExpired = Date.now() - cached.timestamp > this.CACHE_TTL;
      
      if (isExpired) {
        this.requestCache.delete(key);
        return { isDuplicate: false };
      }
      
      return { isDuplicate: true, result: cached.result };
    }
    
    return { isDuplicate: false };
  }

  static storeRequestResult(key: string, result: any): void {
    this.requestCache.set(key, {
      result,
      timestamp: Date.now()
    });
  }

  static clearExpiredCache(): void {
    const now = Date.now();
    for (const [key, value] of this.requestCache.entries()) {
      if (now - value.timestamp > this.CACHE_TTL) {
        this.requestCache.delete(key);
      }
    }
  }
}