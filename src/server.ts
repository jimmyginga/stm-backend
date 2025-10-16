import { createServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import app from './app';
import { config } from './config';
import { SocketService } from './shared/services/SocketService';
import { DataCleanupWorker } from './shared/services/DataCleanupWorker';
import { DatabaseAdapter } from './shared/adapters/DatabaseAdapter';

const server = createServer(app);
const io = new SocketIOServer(server, {
  cors: {
    origin: process.env['FRONTEND_URL'] || 'http://localhost:3000',
    methods: ['GET', 'POST']
  }
});

// Inicializar serviço de Socket.IO
const socketService = new SocketService(io);
socketService.initialize();

// Inicializar worker de limpeza de dados
const databaseAdapter = new DatabaseAdapter();
const cleanupWorker = new DataCleanupWorker(databaseAdapter);
cleanupWorker.start();

const PORT = config.port || 3000;

server.listen(PORT, () => {
  console.log(`🚗 STM - App de Taxi Backend`);
  console.log(`📡 Servidor rodando na porta ${PORT}`);
  console.log(`🌍 Ambiente: ${config.nodeEnv}`);
  console.log(`🔗 Health check: http://localhost:${PORT}/health`);
  console.log(`📊 API: http://localhost:${PORT}/api`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM recebido. Encerrando servidor...');
  server.close(() => {
    console.log('Servidor encerrado.');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('SIGINT recebido. Encerrando servidor...');
  server.close(() => {
    console.log('Servidor encerrado.');
    process.exit(0);
  });
});

export { io, socketService };
