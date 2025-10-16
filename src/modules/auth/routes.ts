import { Router } from 'express';
import { AuthControllers } from './controllers';
import { AuthUseCases } from './useCases';
import { DatabaseAdapter } from '../../shared/adapters/DatabaseAdapter';
import { RedisAdapter } from '../../shared/adapters/RedisAdapter';
import { TwilioAdapter } from '../../shared/adapters/TwilioAdapter';

const authRouter: Router = Router();

// Inicializar adapters
const databaseAdapter = new DatabaseAdapter();
const redisAdapter = new RedisAdapter();
const twilioAdapter = new TwilioAdapter();

// Inicializar use cases e controllers
const authUseCases = new AuthUseCases(databaseAdapter, redisAdapter, twilioAdapter);
const authControllers = new AuthControllers(authUseCases);

// Rotas de autenticação
authRouter.post('/login', (req, res) => authControllers.login(req, res));
authRouter.post('/register', (req, res) => authControllers.register(req, res));
authRouter.post('/send-sms', (req, res) => authControllers.sendSMSVerification(req, res));
authRouter.post('/verify-sms', (req, res) => authControllers.verifySMS(req, res));

// Rotas de verificação SMS
authRouter.post('/send-code', (req, res) => authControllers.sendCode(req, res));
authRouter.post('/verify-code', (req, res) => authControllers.verifyCode(req, res));

// Rotas de verificação Email
authRouter.post('/send-email-code', (req, res) => authControllers.sendEmailCode(req, res));
authRouter.post('/verify-email-code', (req, res) => authControllers.verifyEmailCode(req, res));

export { authRouter };
