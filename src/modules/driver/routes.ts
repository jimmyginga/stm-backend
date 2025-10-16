import { Router } from 'express';
import { DriverControllers } from './controllers';
import { DriverUseCases } from './useCases';
import { DatabaseAdapter } from '../../shared/adapters/DatabaseAdapter';
import { RedisAdapter } from '../../shared/adapters/RedisAdapter';
import { ensureAuthenticated } from '../../shared/middleware/ensureAuthenticated';

const driverRouter: Router = Router();

// Inicializar adapters
const databaseAdapter = new DatabaseAdapter();
const redisAdapter = new RedisAdapter();

// Inicializar use cases e controllers
const driverUseCases = new DriverUseCases(databaseAdapter, redisAdapter);
const driverControllers = new DriverControllers(driverUseCases);

// Aplicar middleware de autenticação em todas as rotas
driverRouter.use(ensureAuthenticated);

// Rotas do motorista
driverRouter.post('/location', (req, res) => driverControllers.updateLocation(req, res));
driverRouter.put('/status', (req, res) => driverControllers.updateStatus(req, res));
driverRouter.get('/status', (req, res) => driverControllers.getDriverStatus(req, res));
driverRouter.get('/nearby', (req, res) => driverControllers.getNearbyDrivers(req, res));

export { driverRouter };
