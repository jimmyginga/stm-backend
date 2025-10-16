import { DatabaseAdapter } from '../../shared/adapters/DatabaseAdapter';
import { RedisAdapter } from '../../shared/adapters/RedisAdapter';
import { RedisHealthCheck } from '../../shared/services/RedisHealthCheck';
import { Driver } from '../../shared/domain/Driver';

export class DriverUseCases {
  private readonly BATCH_SIZE = 5;
  private redisHealthCheck: RedisHealthCheck;

  constructor(
    private databaseAdapter: DatabaseAdapter,
    private redisAdapter: RedisAdapter
  ) {
    this.redisHealthCheck = new RedisHealthCheck(redisAdapter);
  }

  async updateLocation(driverId: string, latitude: number, longitude: number, driverData?: Partial<Driver>): Promise<{ success: boolean; error?: string }> {
    try {
      // Validar coordenadas
      if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
        return { success: false, error: 'Coordenadas inválidas' };
      }

      // Verificar se Redis está funcionando
      const isRedisHealthy = await this.redisHealthCheck.isRedisAvailable();
      
      if (isRedisHealthy) {
        // Redis funcionando - usar estratégia híbrida
        await this.redisAdapter.updateDriverLocation(driverId, latitude, longitude, driverData);
        
        // Incrementar contador e verificar batch
        const count = await this.redisAdapter.incrementLocationCount(driverId);
        if (count >= this.BATCH_SIZE) {
          await this.databaseAdapter.saveLocationHistory(driverId, latitude, longitude);
          await this.redisAdapter.resetLocationCount(driverId);
          console.log(`✅ Batch completo: ${count} localizações salvas no PostgreSQL`);
        }
      } else {
        // Redis falhou - usar PostgreSQL como fallback
        console.log('⚠️ Redis falhou, usando PostgreSQL como fallback');
        await this.databaseAdapter.saveLocationHistory(driverId, latitude, longitude);
        await this.databaseAdapter.updateDriverLocation(driverId, latitude, longitude);
      }
      
      return { success: true };
    } catch (error) {
      return { success: false, error: 'Erro ao atualizar localização' };
    }
  }

  async updateStatus(driverId: string, status: 'available' | 'busy' | 'offline'): Promise<{ success: boolean; error?: string }> {
    try {
      // Atualizar status no banco de dados
      await this.databaseAdapter.updateDriverStatus(driverId, status);
      
      // Se ficar offline, remover do Redis
      if (status === 'offline') {
        await this.redisAdapter.removeDriverFromLocation(driverId);
      }
      
      return { success: true };
    } catch (error) {
      return { success: false, error: 'Erro ao atualizar status' };
    }
  }

  async getNearbyDrivers(latitude: number, longitude: number, radius: number): Promise<{ drivers: Driver[] }> {
    try {
      // Verificar se Redis está funcionando
      const isRedisHealthy = await this.redisHealthCheck.isRedisAvailable();
      
      if (isRedisHealthy) {
        // Tentar Redis primeiro
        const redisDrivers = await this.redisAdapter.getNearbyDrivers(latitude, longitude, radius);
        if (redisDrivers.length > 0) {
          console.log(`✅ Encontrados ${redisDrivers.length} motoristas no Redis`);
          return { drivers: redisDrivers };
        }
      }
      
      // Fallback para PostgreSQL
      console.log('⚠️ Redis vazio ou falhou, buscando no PostgreSQL');
      const dbDrivers = await this.databaseAdapter.getNearbyDriversFromDB(latitude, longitude, radius);
      console.log(`✅ Encontrados ${dbDrivers.length} motoristas no PostgreSQL`);
      return { drivers: dbDrivers };
    } catch (error) {
      console.error('❌ Erro na busca:', error);
      return { drivers: [] };
    }
  }

  async getDriverStatus(driverId: string): Promise<{ success: boolean; driver?: Driver; error?: string }> {
    try {
      const driver = await this.databaseAdapter.findDriverById(driverId);
      
      if (!driver) {
        return { success: false, error: 'Motorista não encontrado' };
      }

      return { success: true, driver };
    } catch (error) {
      return { success: false, error: 'Erro ao buscar status do motorista' };
    }
  }

  async acceptTrip(driverId: string, tripId: string): Promise<{ success: boolean; error?: string }> {
    try {
      // Verificar se o motorista está disponível
      const driver = await this.databaseAdapter.findDriverById(driverId);
      
      if (!driver || driver.status !== 'available') {
        return { success: false, error: 'Motorista não está disponível' };
      }

      // Atualizar status do motorista para ocupado
      await this.databaseAdapter.updateDriverStatus(driverId, 'busy');
      
      // Atualizar status da corrida
      await this.databaseAdapter.updateTripStatus(tripId, 'accepted', driverId);
      
      return { success: true };
    } catch (error) {
      return { success: false, error: 'Erro ao aceitar corrida' };
    }
  }

  async completeTrip(driverId: string, tripId: string): Promise<{ success: boolean; error?: string }> {
    try {
      // Verificar se a corrida pertence ao motorista
      const trip = await this.databaseAdapter.findTripById(tripId);
      
      if (!trip || trip.driverId !== driverId) {
        return { success: false, error: 'Corrida não encontrada ou não pertence ao motorista' };
      }

      // Atualizar status da corrida
      await this.databaseAdapter.updateTripStatus(tripId, 'completed');
      
      // Atualizar status do motorista para disponível
      await this.databaseAdapter.updateDriverStatus(driverId, 'available');
      
      return { success: true };
    } catch (error) {
      return { success: false, error: 'Erro ao finalizar corrida' };
    }
  }
}
