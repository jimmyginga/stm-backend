import { Request, Response } from 'express';
import { DriverUseCases } from '../driver/useCases';
import { DatabaseAdapter } from '../../shared/adapters/DatabaseAdapter';
import { RedisAdapter } from '../../shared/adapters/RedisAdapter';

export class PassengerControllers {
  constructor(private driverUseCases: DriverUseCases) {}

  async findNearbyDrivers(req: Request, res: Response): Promise<void> {
    try {
      const { latitude, longitude, radius = 5 } = req.query;
      
      if (!latitude || !longitude) {
        res.status(400).json({ 
          success: false,
          error: 'Latitude e longitude são obrigatórios' 
        });
        return;
      }

      const lat = parseFloat(latitude as string);
      const lng = parseFloat(longitude as string);
      const rad = parseFloat(radius as string);

      // Validar coordenadas
      if (isNaN(lat) || isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
        res.status(400).json({ 
          success: false,
          error: 'Coordenadas inválidas' 
        });
        return;
      }

      const result = await this.driverUseCases.getNearbyDrivers(lat, lng, rad);
      
      res.json({
        success: true,
        drivers: result.drivers,
        count: result.drivers.length,
        searchRadius: rad,
        location: {
          latitude: lat,
          longitude: lng
        }
      });
    } catch (error) {
      console.error('Erro ao buscar motoristas próximos:', error);
      res.status(500).json({ 
        success: false,
        error: 'Erro interno do servidor' 
      });
    }
  }
}
