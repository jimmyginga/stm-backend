import { Request, Response } from 'express';
import { TripUseCases } from './useCases';
import { getPriceBreakdown, formatPrice, ANGOLA_PRICING, VEHICLE_PRICING, TIME_PRICING } from '../../shared/config/pricing';

export class TripControllers {
  constructor(private tripUseCases: TripUseCases) {}

  async estimatePrice(req: Request, res: Response): Promise<void> {
    try {
      const { origin, destination } = req.body;
      
      if (!origin || !destination) {
        res.status(400).json({ error: 'Origem e destino são obrigatórios' });
        return;
      }

      const result = await this.tripUseCases.estimatePrice(origin, destination);
      
      if (result.success) {
        // Obter detalhes do preço
        const priceBreakdown = getPriceBreakdown(result.distance!, result.duration!);
        
        res.json({
          success: true,
          price: result.price,
          formattedPrice: formatPrice(result.price!),
          distance: result.distance,
          duration: result.duration,
          currency: 'KZ',
          breakdown: {
            basePrice: priceBreakdown.basePrice,
            distancePrice: priceBreakdown.distancePrice,
            timePrice: priceBreakdown.timePrice,
            vehicleMultiplier: priceBreakdown.vehicleMultiplier,
            timeMultiplier: priceBreakdown.timeMultiplier,
            totalPrice: priceBreakdown.totalPrice
          }
        });
      } else {
        res.status(400).json({ error: result.error });
      }
    } catch (error) {
      res.status(500).json({ error: 'Erro interno do servidor' });
    }
  }

  async requestTrip(req: Request, res: Response): Promise<void> {
    try {
      const { origin, destination, price } = req.body;
      const passengerId = req.user?.userId;
      
      if (!passengerId) {
        res.status(401).json({ error: 'Usuário não autenticado' });
        return;
      }

      if (!origin || !destination || !price) {
        res.status(400).json({ error: 'Origem, destino e preço são obrigatórios' });
        return;
      }

      const result = await this.tripUseCases.requestTrip(passengerId, origin, destination, price);
      
      if (result.success) {
        res.status(201).json({
          success: true,
          trip: result.trip
        });
      } else {
        res.status(400).json({ error: result.error });
      }
    } catch (error) {
      res.status(500).json({ error: 'Erro interno do servidor' });
    }
  }

  async acceptTrip(req: Request, res: Response): Promise<void> {
    try {
      const { tripId } = req.body;
      const driverId = req.user?.userId;
      
      if (!driverId) {
        res.status(401).json({ error: 'Usuário não autenticado' });
        return;
      }

      if (!tripId) {
        res.status(400).json({ error: 'ID da corrida é obrigatório' });
        return;
      }

      const result = await this.tripUseCases.acceptTrip(driverId, tripId);
      
      if (result.success) {
        res.json({
          success: true,
          message: 'Corrida aceita com sucesso'
        });
      } else {
        res.status(400).json({ error: result.error });
      }
    } catch (error) {
      res.status(500).json({ error: 'Erro interno do servidor' });
    }
  }

  async startTrip(req: Request, res: Response): Promise<void> {
    try {
      const { tripId } = req.body;
      const driverId = req.user?.userId;
      
      if (!driverId) {
        res.status(401).json({ error: 'Usuário não autenticado' });
        return;
      }

      if (!tripId) {
        res.status(400).json({ error: 'ID da corrida é obrigatório' });
        return;
      }

      const result = await this.tripUseCases.startTrip(driverId, tripId);
      
      if (result.success) {
        res.json({
          success: true,
          message: 'Corrida iniciada com sucesso'
        });
      } else {
        res.status(400).json({ error: result.error });
      }
    } catch (error) {
      res.status(500).json({ error: 'Erro interno do servidor' });
    }
  }

  async completeTrip(req: Request, res: Response): Promise<void> {
    try {
      const { tripId } = req.body;
      const driverId = req.user?.userId;
      
      if (!driverId) {
        res.status(401).json({ error: 'Usuário não autenticado' });
        return;
      }

      if (!tripId) {
        res.status(400).json({ error: 'ID da corrida é obrigatório' });
        return;
      }

      const result = await this.tripUseCases.completeTrip(driverId, tripId);
      
      if (result.success) {
        res.json({
          success: true,
          message: 'Corrida finalizada com sucesso'
        });
      } else {
        res.status(400).json({ error: result.error });
      }
    } catch (error) {
      res.status(500).json({ error: 'Erro interno do servidor' });
    }
  }

  async getTripStatus(req: Request, res: Response): Promise<void> {
    try {
      const { tripId } = req.params;
      const userId = req.user?.userId;
      
      if (!userId) {
        res.status(401).json({ error: 'Usuário não autenticado' });
        return;
      }

      if (!tripId) {
        res.status(400).json({ error: 'ID da corrida é obrigatório' });
        return;
      }

      const result = await this.tripUseCases.getTripStatus(tripId, userId);
      
      if (result.success) {
        res.json({
          success: true,
          trip: result.trip
        });
      } else {
        res.status(404).json({ error: result.error });
      }
    } catch (error) {
      res.status(500).json({ error: 'Erro interno do servidor' });
    }
  }

  async getTripHistory(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.userId;
      const { page = 1, limit = 10 } = req.query;
      
      if (!userId) {
        res.status(401).json({ error: 'Usuário não autenticado' });
        return;
      }

      const result = await this.tripUseCases.getTripHistory(
        userId,
        parseInt(page as string),
        parseInt(limit as string)
      );
      
      res.json({
        success: true,
        trips: result.trips,
        pagination: result.pagination
      });
    } catch (error) {
      res.status(500).json({ error: 'Erro interno do servidor' });
    }
  }

  async getPricingInfo(req: Request, res: Response): Promise<void> {
    try {
      res.json({
        success: true,
        pricing: {
          currency: ANGOLA_PRICING.currency,
          basePrice: ANGOLA_PRICING.basePrice,
          pricePerKm: ANGOLA_PRICING.pricePerKm,
          pricePerMinute: ANGOLA_PRICING.pricePerMinute,
          minimumPrice: ANGOLA_PRICING.minimumPrice,
          maximumPrice: ANGOLA_PRICING.maximumPrice
        },
        vehicleTypes: VEHICLE_PRICING,
        timePricing: TIME_PRICING,
        country: 'Angola',
        lastUpdated: new Date().toISOString()
      });
    } catch (error) {
      res.status(500).json({ error: 'Erro interno do servidor' });
    }
  }
}
