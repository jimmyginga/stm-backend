import { RedisAdapter } from '../adapters/RedisAdapter';

export class RedisHealthCheck {
  private isRedisHealthy = true;
  private lastCheck = 0;
  private readonly CHECK_INTERVAL = 30000; // 30 segundos
  private redisAdapter: RedisAdapter;

  constructor(redisAdapter: RedisAdapter) {
    this.redisAdapter = redisAdapter;
  }

  async isRedisAvailable(): Promise<boolean> {
    const now = Date.now();
    
    // Cache do resultado por 30 segundos
    if (now - this.lastCheck < this.CHECK_INTERVAL) {
      return this.isRedisHealthy;
    }
    
    try {
      const isHealthy = await this.redisAdapter.ping();
      this.isRedisHealthy = isHealthy;
      
      if (isHealthy) {
        console.log('✅ Redis está funcionando');
      } else {
        console.log('❌ Redis está fora do ar');
      }
    } catch (error) {
      this.isRedisHealthy = false;
      console.log('❌ Redis está fora do ar:', error);
    }
    
    this.lastCheck = now;
    return this.isRedisHealthy;
  }

  async forceCheck(): Promise<boolean> {
    this.lastCheck = 0; // Força nova verificação
    return this.isRedisAvailable();
  }

  getLastStatus(): boolean {
    return this.isRedisHealthy;
  }
}
