import { Request, Response } from 'express';
import { DatabaseAdapter } from '../adapters/DatabaseAdapter';
import { RedisAdapter } from '../adapters/RedisAdapter';
import { RedisHealthCheck } from '../services/RedisHealthCheck';

export class SystemController {
  private databaseAdapter: DatabaseAdapter;
  private redisAdapter: RedisAdapter;
  private redisHealthCheck: RedisHealthCheck;

  constructor() {
    this.databaseAdapter = new DatabaseAdapter();
    this.redisAdapter = new RedisAdapter();
    this.redisHealthCheck = new RedisHealthCheck(this.redisAdapter);
  }

  async getSystemStatus(req: Request, res: Response): Promise<void> {
    try {
      const startTime = Date.now();
      
      // Verificar PostgreSQL
      const dbStatus = await this.checkDatabaseHealth();
      
      // Verificar Redis
      const redisStatus = await this.checkRedisHealth();
      
      const responseTime = Date.now() - startTime;
      
      res.json({
        status: 'OK',
        timestamp: new Date().toISOString(),
        responseTime: `${responseTime}ms`,
        services: {
          database: {
            status: dbStatus.healthy ? 'UP' : 'DOWN',
            responseTime: dbStatus.responseTime,
            error: dbStatus.error
          },
          redis: {
            status: redisStatus.healthy ? 'UP' : 'DOWN',
            responseTime: redisStatus.responseTime,
            error: redisStatus.error
          }
        },
        uptime: process.uptime(),
        memory: process.memoryUsage(),
        environment: process.env['NODE_ENV'] || 'development'
      });
    } catch (error) {
      res.status(500).json({
        status: 'ERROR',
        error: 'Erro ao verificar status do sistema',
        timestamp: new Date().toISOString()
      });
    }
  }

  private async checkDatabaseHealth(): Promise<{ healthy: boolean; responseTime: number; error?: string }> {
    const startTime = Date.now();
    
    try {
      // Testar conexão com uma query simples
      await this.databaseAdapter.pool.query('SELECT 1');
      const responseTime = Date.now() - startTime;
      
      return {
        healthy: true,
        responseTime
      };
    } catch (error) {
      const responseTime = Date.now() - startTime;
      
      return {
        healthy: false,
        responseTime,
        error: (error as Error).message
      };
    }
  }

  private async checkRedisHealth(): Promise<{ healthy: boolean; responseTime: number; error?: string }> {
    const startTime = Date.now();
    
    try {
      const isHealthy = await this.redisHealthCheck.isRedisAvailable();
      const responseTime = Date.now() - startTime;
      
      return {
        healthy: isHealthy,
        responseTime
      };
    } catch (error) {
      const responseTime = Date.now() - startTime;
      
      return {
        healthy: false,
        responseTime,
        error: (error as Error).message
      };
    }
  }

  async getRedisInfo(req: Request, res: Response): Promise<void> {
    try {
      const info = await this.redisAdapter.getInfo();
      
      res.json({
        status: 'OK',
        redis: info,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      res.status(500).json({
        status: 'ERROR',
        error: 'Erro ao obter informações do Redis',
        timestamp: new Date().toISOString()
      });
    }
  }

  async getRouteCacheStats(req: Request, res: Response): Promise<void> {
    try {
      const stats = await this.redisAdapter.getRouteCacheStats();
      
      res.json({
        status: 'OK',
        routeCache: stats,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      res.status(500).json({
        status: 'ERROR',
        error: 'Erro ao obter estatísticas do cache de rotas',
        timestamp: new Date().toISOString()
      });
    }
  }
}
