import { createClient } from 'redis';
import { Driver } from '../domain/Driver';

export class RedisAdapter {
  private client: any;
  constructor() {
    this.client = createClient({
      url: process.env['REDIS_URL'] || ''
    });

    this.client.on('error', (err: Error) => {
      console.error('Redis Client Error:', err);
    });

    this.client.connect();
  }

  // Métodos de verificação SMS
  async setVerificationCode(phone: string, code: string, ttl: number): Promise<void> {
    try {
      await this.client.setEx(`verification:${phone}`, ttl, code);
    } catch (error) {
      console.error('Erro ao armazenar código de verificação:', error);
      throw error;
    }
  }

  async getVerificationCode(phone: string): Promise<string | null> {
    try {
      return await this.client.get(`verification:${phone}`);
    } catch (error) {
      console.error('Erro ao buscar código de verificação:', error);
      return null;
    }
  }

  async deleteVerificationCode(phone: string): Promise<void> {
    try {
      await this.client.del(`verification:${phone}`);
    } catch (error) {
      console.error('Erro ao deletar código de verificação:', error);
    }
  }

  // Métodos de contador para batch
  async incrementLocationCount(driverId: string): Promise<number> {
    try {
      const key = `location_count:${driverId}`;
      const count = await this.client.incr(key);
      
      // TTL de 1 hora (caso motorista saia)
      await this.client.expire(key, 3600);
      
      return count;
    } catch (error) {
      console.error('Erro ao incrementar contador:', error);
      return 0;
    }
  }

  async resetLocationCount(driverId: string): Promise<void> {
    try {
      const key = `location_count:${driverId}`;
      await this.client.del(key);
    } catch (error) {
      console.error('Erro ao resetar contador:', error);
    }
  }

  // Health check
  async ping(): Promise<boolean> {
    try {
      const result = await this.client.ping();
      return result === 'PONG';
    } catch (error) {
      console.error('Redis ping falhou:', error);
      return false;
    }
  }

  async getInfo(): Promise<any> {
    try {
      const info = await this.client.info();
      const memory = await this.client.memory('usage');
      const keyspace = await this.client.info('keyspace');
      
      return {
        connected: true,
        memory: memory,
        keyspace: keyspace,
        info: info
      };
    } catch (error) {
      console.error('Erro ao obter informações do Redis:', error);
      return {
        connected: false,
        error: (error as Error).message
      };
    }
  }

  // Métodos de cache de rotas
  async setRouteCache(routeHash: string, routeData: { price: number; distance: number; duration: number }, ttl: number): Promise<void> {
    try {
      const key = `route:${routeHash}`;
      await this.client.setEx(key, ttl, JSON.stringify(routeData));
      console.log(`✅ Rota salva no cache: ${key} (TTL: ${ttl}s)`);
    } catch (error) {
      console.error('Erro ao salvar rota no cache:', error);
    }
  }

  async getRouteCache(routeHash: string): Promise<{ price: number; distance: number; duration: number } | null> {
    try {
      const key = `route:${routeHash}`;
      const cachedData = await this.client.get(key);
      
      if (cachedData) {
        return JSON.parse(cachedData);
      }
      
      return null;
    } catch (error) {
      console.error('Erro ao buscar rota no cache:', error);
      return null;
    }
  }

  async deleteRouteCache(routeHash: string): Promise<void> {
    try {
      const key = `route:${routeHash}`;
      await this.client.del(key);
      console.log(`🗑️ Rota removida do cache: ${key}`);
    } catch (error) {
      console.error('Erro ao deletar rota do cache:', error);
    }
  }

  async getRouteCacheStats(): Promise<{ totalRoutes: number; memoryUsage: number }> {
    try {
      const keys = await this.client.keys('route:*');
      const memory = await this.client.memory('usage');
      
      return {
        totalRoutes: keys.length,
        memoryUsage: memory
      };
    } catch (error) {
      console.error('Erro ao obter estatísticas do cache:', error);
      return { totalRoutes: 0, memoryUsage: 0 };
    }
  }

  // Métodos de localização de motoristas
  async updateDriverLocation(driverId: string, latitude: number, longitude: number, driverData?: Partial<Driver>): Promise<void> {
    try {
      // Atualizar posição geográfica
      await this.client.geoAdd('drivers:location', {
        longitude,
        latitude,
        member: driverId
      });

      // Salvar dados do motorista se fornecidos
      if (driverData) {
        await this.client.hset(`driver:${driverId}`, {
          name: driverData.name || '',
          phone: driverData.phone || '',
          status: driverData.status || 'available',
          latitude: latitude.toString(),
          longitude: longitude.toString(),
          rating: (driverData.rating || 0).toString(),
          totalTrips: (driverData.totalTrips || 0).toString(),
          updatedAt: new Date().toISOString()
        });
      }
    } catch (error) {
      console.error('Erro ao atualizar localização do motorista no Redis:', error);
      throw error;
    }
  }

  async getNearbyDrivers(latitude: number, longitude: number, radius: number): Promise<Driver[]> {
    try {
      const results = await this.client.geoSearch('drivers:location', {
        longitude,
        latitude,
        radius,
        unit: 'km'
      });

      if (!results || results.length === 0) {
        return [];
      }

      // Buscar informações completas dos motoristas
      const drivers: Driver[] = [];
      for (const result of results) {
        const driverId = result.member;
        const distance = result.distance;
        
        // Buscar dados do motorista no Redis
        const driverData = await this.client.hgetall(`driver:${driverId}`);
        
        if (driverData && driverData.status === 'available') {
          drivers.push({
            id: driverId,
            name: driverData.name || '',
            phone: driverData.phone || '',
            status: driverData.status || 'available',
            latitude: parseFloat(driverData.latitude || '0'),
            longitude: parseFloat(driverData.longitude || '0'),
            createdAt: new Date(driverData.createdAt || Date.now()),
            updatedAt: new Date(driverData.updatedAt || Date.now()),
            rating: parseFloat(driverData.rating || '0'),
            totalTrips: parseInt(driverData.totalTrips || '0'),
            distance: distance
          });
        }
      }

      // Ordenar por distância
      return drivers.sort((a, b) => (a.distance || 0) - (b.distance || 0));
    } catch (error) {
      console.error('Erro ao buscar motoristas próximos:', error);
      return [];
    }
  }

  async removeDriverFromLocation(driverId: string): Promise<void> {
    try {
      await this.client.zRem('drivers:location', driverId);
    } catch (error) {
      console.error('Erro ao remover motorista da localização:', error);
    }
  }

  // Métodos de notificação
  async notifyNearbyDrivers(latitude: number, longitude: number, tripId: string): Promise<void> {
    try {
      // Buscar motoristas próximos
      const nearbyDrivers = await this.getNearbyDrivers(latitude, longitude, 5);
      
      // Notificar cada motorista sobre a nova corrida
      for (const driver of nearbyDrivers) {
        await this.client.publish(`driver:${driver.id}`, JSON.stringify({
          type: 'new_trip',
          tripId,
          latitude,
          longitude
        }));
      }
    } catch (error) {
      console.error('Erro ao notificar motoristas próximos:', error);
    }
  }

  // Métodos de cache
  async setCache(key: string, value: any, ttl?: number): Promise<void> {
    try {
      if (ttl) {
        await this.client.setEx(key, ttl, JSON.stringify(value));
      } else {
        await this.client.set(key, JSON.stringify(value));
      }
    } catch (error) {
      console.error('Erro ao armazenar no cache:', error);
    }
  }

  async getCache(key: string): Promise<any> {
    try {
      const value = await this.client.get(key);
      return value ? JSON.parse(value) : null;
    } catch (error) {
      console.error('Erro ao buscar do cache:', error);
      return null;
    }
  }

  async deleteCache(key: string): Promise<void> {
    try {
      await this.client.del(key);
    } catch (error) {
      console.error('Erro ao deletar do cache:', error);
    }
  }

  async close(): Promise<void> {
    await this.client.quit();
  }
}
