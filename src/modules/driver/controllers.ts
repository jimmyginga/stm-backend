import { Request, Response } from 'express';
import { DriverUseCases } from './useCases';

export class DriverControllers {
  constructor(private driverUseCases: DriverUseCases) {}

  async updateLocation(req: Request, res: Response): Promise<void> {
    try {
      const { latitude, longitude } = req.body;
      const driverId = req.user?.userId;
      
      if (!driverId) {
        res.status(401).json({ error: 'Usuário não autenticado' });
        return;
      }

      if (!latitude || !longitude) {
        res.status(400).json({ error: 'Latitude e longitude são obrigatórios' });
        return;
      }

      // Buscar dados do motorista para incluir na atualização
      const driverData = await this.driverUseCases.getDriverStatus(driverId);
      const driverInfo = driverData.success ? driverData.driver : undefined;
      
      const result = await this.driverUseCases.updateLocation(driverId, latitude, longitude, driverInfo);
      
      if (result.success) {
        res.json({
          success: true,
          message: 'Localização atualizada com sucesso'
        });
      } else {
        res.status(400).json({ error: result.error });
      }
    } catch (error) {
      res.status(500).json({ error: 'Erro interno do servidor' });
    }
  }

  async updateStatus(req: Request, res: Response): Promise<void> {
    try {
      const { status } = req.body;
      const driverId = req.user?.userId;
      
      if (!driverId) {
        res.status(401).json({ error: 'Usuário não autenticado' });
        return;
      }

      if (!status || !['available', 'busy', 'offline'].includes(status)) {
        res.status(400).json({ error: 'Status inválido' });
        return;
      }

      const result = await this.driverUseCases.updateStatus(driverId, status);
      
      if (result.success) {
        res.json({
          success: true,
          message: 'Status atualizado com sucesso'
        });
      } else {
        res.status(400).json({ error: result.error });
      }
    } catch (error) {
      res.status(500).json({ error: 'Erro interno do servidor' });
    }
  }

  async getNearbyDrivers(req: Request, res: Response): Promise<void> {
    try {
      const { latitude, longitude, radius = 5 } = req.query;
      
      if (!latitude || !longitude) {
        res.status(400).json({ error: 'Latitude e longitude são obrigatórios' });
        return;
      }

      const result = await this.driverUseCases.getNearbyDrivers(
        parseFloat(latitude as string),
        parseFloat(longitude as string),
        parseFloat(radius as string)
      );
      
      res.json({
        success: true,
        drivers: result.drivers
      });
    } catch (error) {
      res.status(500).json({ error: 'Erro interno do servidor' });
    }
  }

  async getDriverStatus(req: Request, res: Response): Promise<void> {
    try {
      const driverId = req.user?.userId;
      
      if (!driverId) {
        res.status(401).json({ error: 'Usuário não autenticado' });
        return;
      }

      const result = await this.driverUseCases.getDriverStatus(driverId);
      
      if (result.success) {
        res.json({
          success: true,
          driver: result.driver
        });
      } else {
        res.status(404).json({ error: result.error });
      }
    } catch (error) {
      res.status(500).json({ error: 'Erro interno do servidor' });
    }
  }
}
