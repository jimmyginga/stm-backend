import { Router } from 'express';
import { TripControllers } from './controllers';
import { TripUseCases } from './useCases';
import { DatabaseAdapter } from '../../shared/adapters/DatabaseAdapter';
import { RedisAdapter } from '../../shared/adapters/RedisAdapter';
import { GoogleMapsAdapter } from '../../shared/adapters/GoogleMapsAdapter';
import { ensureAuthenticated } from '../../shared/middleware/ensureAuthenticated';

const tripRouter: Router = Router();

// Inicializar adapters
const databaseAdapter = new DatabaseAdapter();
const redisAdapter = new RedisAdapter();
const googleMapsAdapter = new GoogleMapsAdapter();

// Inicializar use cases e controllers
const tripUseCases = new TripUseCases(databaseAdapter, redisAdapter, googleMapsAdapter);
const tripControllers = new TripControllers(tripUseCases);

// Rotas públicas
tripRouter.post('/estimate', (req, res) => tripControllers.estimatePrice(req, res));
tripRouter.get('/pricing', (req, res) => tripControllers.getPricingInfo(req, res));

// Rotas protegidas
tripRouter.use(ensureAuthenticated);

tripRouter.post('/request', (req, res) => tripControllers.requestTrip(req, res));
tripRouter.post('/accept', (req, res) => tripControllers.acceptTrip(req, res));
tripRouter.post('/start', (req, res) => tripControllers.startTrip(req, res));
tripRouter.post('/complete', (req, res) => tripControllers.completeTrip(req, res));
tripRouter.get('/:tripId/status', (req, res) => tripControllers.getTripStatus(req, res));
tripRouter.get('/history', (req, res) => tripControllers.getTripHistory(req, res));

export { tripRouter };
