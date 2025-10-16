import express, { Express, Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import { authRouter } from './modules/auth/routes';
import { driverRouter } from './modules/driver/routes';
import { tripRouter } from './modules/trip/routes';
import { passengerRouter } from './modules/passenger/routes';
import { SystemController } from './shared/controllers/SystemController';
import { errorHandler, notFoundHandler } from './shared/middleware/errorHandler';

const app: Express = express();
const systemController = new SystemController();

// Middlewares de segurança
app.use(helmet());

// CORS
app.use(cors({
  origin: process.env['FRONTEND_URL'] || 'http://localhost:3000',
  credentials: true
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: 100, // máximo 100 requests por IP por janela de tempo
  message: {
    error: 'Muitas tentativas. Tente novamente em 15 minutos.'
  }
});
app.use(limiter);

// Logging
if (process.env['NODE_ENV'] === 'development') {
  app.use(morgan('dev'));
} else {
  app.use(morgan('combined'));
}

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env['NODE_ENV'] || 'development'
  });
});

// System status (com verificação de serviços)
app.get('/system/status', (req, res) => systemController.getSystemStatus(req, res));
app.get('/system/redis', (req, res) => systemController.getRedisInfo(req, res));
app.get('/system/routes-cache', (req, res) => systemController.getRouteCacheStats(req, res));

// Rotas da API
app.use('/api/auth', authRouter);
app.use('/api/driver', driverRouter);
app.use('/api/trips', tripRouter);
app.use('/api/passengers', passengerRouter);

// Rota raiz
app.get('/', (req: Request, res: Response) => {
  res.json({
    message: 'STM - App de Taxi API',
    version: '1.0.0',
    status: 'running',
    endpoints: {
      auth: '/api/auth',
      driver: '/api/driver',
      trips: '/api/trips',
      health: '/health'
    }
  });
});

// Middleware de tratamento de erros
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
