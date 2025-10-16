import { DatabaseAdapter } from '../../shared/adapters/DatabaseAdapter';
import { RedisAdapter } from '../../shared/adapters/RedisAdapter';
import { GoogleMapsAdapter } from '../../shared/adapters/GoogleMapsAdapter';
import { calculatePrice, getTimeMultiplier, getPriceBreakdown } from '../../shared/config/pricing';

export interface TripEstimate {
  price: number;
  distance: number;
  duration: number;
}

export interface Trip {
  id: string;
  passengerId: string;
  driverId?: string;
  origin: {
    address: string;
    latitude: number;
    longitude: number;
  };
  destination: {
    address: string;
    latitude: number;
    longitude: number;
  };
  price: number;
  status: 'pending' | 'accepted' | 'in_progress' | 'completed' | 'cancelled';
  createdAt: Date;
  updatedAt: Date;
}

export class TripUseCases {
  constructor(
    private databaseAdapter: DatabaseAdapter,
    private redisAdapter: RedisAdapter,
    private googleMapsAdapter: GoogleMapsAdapter
  ) {}

  async estimatePrice(origin: string, destination: string): Promise<{ success: boolean; price?: number; distance?: number; duration?: number; error?: string }> {
    try {
      // 1. Gerar hash da rota para cache
      const routeHash = this.generateRouteHash(origin, destination);
      
      // 2. Verificar se a rota está no cache
      const cachedResult = await this.redisAdapter.getRouteCache(routeHash);
      if (cachedResult) {
        console.log('✅ Rota encontrada no cache');
        return {
          success: true,
          price: cachedResult.price,
          distance: cachedResult.distance,
          duration: cachedResult.duration
        };
      }

      // 3. Se não estiver em cache, calcular rota
      console.log('⚠️ Rota não encontrada no cache, calculando...');
      
      // Obter coordenadas dos endereços
      const originCoords = await this.googleMapsAdapter.geocode(origin);
      const destinationCoords = await this.googleMapsAdapter.geocode(destination);
      
      if (!originCoords || !destinationCoords) {
        return { success: false, error: 'Endereços inválidos' };
      }

      // Calcular rota
      const route = await this.googleMapsAdapter.getRoute(originCoords, destinationCoords);
      
      if (!route) {
        return { success: false, error: 'Não foi possível calcular a rota' };
      }

      // 4. Aplicar regra de negócio (preço em Kwanza - Angola)
      const timeMultiplier = getTimeMultiplier();
      const price = calculatePrice(route.distance, route.duration, 'standard', timeMultiplier);
      
      const result = {
        success: true,
        price: Math.round(price * 100) / 100,
        distance: route.distance,
        duration: route.duration
      };

      // 5. Salvar no cache com TTL de 1 hora
      await this.redisAdapter.setRouteCache(routeHash, {
        price: result.price,
        distance: result.distance,
        duration: result.duration
      }, 3600); // 1 hora em segundos

      console.log('✅ Rota calculada e salva no cache');
      return result;
    } catch (error) {
      return { success: false, error: 'Erro ao calcular preço' };
    }
  }

  private generateRouteHash(origin: string, destination: string): string {
    // Gerar hash único para a rota (origem + destino)
    const crypto = require('crypto');
    const routeString = `${origin.toLowerCase().trim()}|${destination.toLowerCase().trim()}`;
    return crypto.createHash('md5').update(routeString).digest('hex');
  }

  async requestTrip(passengerId: string, origin: string, destination: string, price: number): Promise<{ success: boolean; trip?: Trip; error?: string }> {
    try {
      // Obter coordenadas dos endereços
      const originCoords = await this.googleMapsAdapter.geocode(origin);
      const destinationCoords = await this.googleMapsAdapter.geocode(destination);
      
      if (!originCoords || !destinationCoords) {
        return { success: false, error: 'Endereços inválidos' };
      }

      // Criar corrida no banco de dados
      const trip = await this.databaseAdapter.createTrip({
        passengerId,
        origin: {
          address: origin,
          latitude: originCoords.latitude,
          longitude: originCoords.longitude
        },
        destination: {
          address: destination,
          latitude: destinationCoords.latitude,
          longitude: destinationCoords.longitude
        },
        price,
        status: 'pending'
      });

      // Notificar motoristas próximos via Redis
      await this.redisAdapter.notifyNearbyDrivers(originCoords.latitude, originCoords.longitude, trip.id);

      return { success: true, trip };
    } catch (error) {
      return { success: false, error: 'Erro ao solicitar corrida' };
    }
  }

  async acceptTrip(driverId: string, tripId: string): Promise<{ success: boolean; error?: string }> {
    try {
      // Verificar se a corrida ainda está pendente
      const trip = await this.databaseAdapter.findTripById(tripId);
      
      if (!trip) {
        return { success: false, error: 'Corrida não encontrada' };
      }

      if (trip.status !== 'pending') {
        return { success: false, error: 'Corrida já foi aceita ou cancelada' };
      }

      // Verificar se o motorista está disponível
      const driver = await this.databaseAdapter.findDriverById(driverId);
      
      if (!driver || driver.status !== 'available') {
        return { success: false, error: 'Motorista não está disponível' };
      }

      // Atualizar corrida
      await this.databaseAdapter.updateTripStatus(tripId, 'accepted', driverId);
      
      // Atualizar status do motorista
      await this.databaseAdapter.updateDriverStatus(driverId, 'busy');

      return { success: true };
    } catch (error) {
      return { success: false, error: 'Erro ao aceitar corrida' };
    }
  }

  async startTrip(driverId: string, tripId: string): Promise<{ success: boolean; error?: string }> {
    try {
      const trip = await this.databaseAdapter.findTripById(tripId);
      
      if (!trip || trip.driverId !== driverId) {
        return { success: false, error: 'Corrida não encontrada ou não pertence ao motorista' };
      }

      if (trip.status !== 'accepted') {
        return { success: false, error: 'Corrida não foi aceita ainda' };
      }

      await this.databaseAdapter.updateTripStatus(tripId, 'in_progress');

      return { success: true };
    } catch (error) {
      return { success: false, error: 'Erro ao iniciar corrida' };
    }
  }

  async completeTrip(driverId: string, tripId: string): Promise<{ success: boolean; error?: string }> {
    try {
      const trip = await this.databaseAdapter.findTripById(tripId);
      
      if (!trip || trip.driverId !== driverId) {
        return { success: false, error: 'Corrida não encontrada ou não pertence ao motorista' };
      }

      if (trip.status !== 'in_progress') {
        return { success: false, error: 'Corrida não está em andamento' };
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

  async getTripStatus(tripId: string, userId: string): Promise<{ success: boolean; trip?: Trip; error?: string }> {
    try {
      const trip = await this.databaseAdapter.findTripById(tripId);
      
      if (!trip) {
        return { success: false, error: 'Corrida não encontrada' };
      }

      // Verificar se o usuário tem permissão para ver a corrida
      if (trip.passengerId !== userId && trip.driverId !== userId) {
        return { success: false, error: 'Acesso negado' };
      }

      return { success: true, trip };
    } catch (error) {
      return { success: false, error: 'Erro ao buscar status da corrida' };
    }
  }

  async getTripHistory(userId: string, page: number, limit: number): Promise<{ trips: Trip[]; pagination: any }> {
    try {
      const result = await this.databaseAdapter.getTripHistory(userId, page, limit);
      return result;
    } catch (error) {
      return { trips: [], pagination: { page, limit, total: 0, pages: 0 } };
    }
  }
}
