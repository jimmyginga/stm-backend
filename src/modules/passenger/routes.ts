import { Router } from 'express';
import { PassengerControllers } from './controllers';
import { DriverUseCases } from '../driver/useCases';
import { DatabaseAdapter } from '../../shared/adapters/DatabaseAdapter';
import { RedisAdapter } from '../../shared/adapters/RedisAdapter';

const passengerRouter: Router = Router();

// Inicializar adapters
const databaseAdapter = new DatabaseAdapter();
const redisAdapter = new RedisAdapter();

// Inicializar use cases e controllers
const driverUseCases = new DriverUseCases(databaseAdapter, redisAdapter);
const passengerControllers = new PassengerControllers(driverUseCases);

// Rotas públicas para passageiros
passengerRouter.get('/drivers/nearby', (req, res) => passengerControllers.findNearbyDrivers(req, res));

export { passengerRouter };
