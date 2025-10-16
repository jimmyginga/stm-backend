import { Server as SocketIOServer, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { DatabaseAdapter } from './DatabaseAdapter';
import { RedisAdapter } from './RedisAdapter';
import { DriverUseCases } from '../../modules/driver/useCases';

export interface AuthenticatedSocket extends Socket {
  data: {
    user: {
      userId: string;
      phone: string;
      userType: 'passenger' | 'driver';
    };
  };
}

export class SocketAdapter {
  private io: SocketIOServer;
  private databaseAdapter: DatabaseAdapter;
  private redisAdapter: RedisAdapter;
  private driverUseCases: DriverUseCases;

  constructor(io: SocketIOServer) {
    this.io = io;
    this.databaseAdapter = new DatabaseAdapter();
    this.redisAdapter = new RedisAdapter();
    this.driverUseCases = new DriverUseCases(this.databaseAdapter, this.redisAdapter);
  }

  public setupConnectionHandlers(): void {
    this.io.on('connection', (socket) => {
      console.log('Cliente conectado:', socket.id);

      // Validação JWT no handshake
      const authenticatedSocket = this.authenticateSocket(socket);
      if (!authenticatedSocket) {
        return;
      }

      // Configurar handlers específicos por tipo de usuário
      this.setupDriverHandlers(authenticatedSocket);
      this.setupPassengerHandlers(authenticatedSocket);
      this.setupTripHandlers(authenticatedSocket);
      this.setupDisconnectHandler(authenticatedSocket);
    });
  }

  private authenticateSocket(socket: Socket): AuthenticatedSocket | null {
    const token = socket.handshake.auth['token'];
    
    if (!token) {
      console.log('Token não fornecido');
      socket.disconnect();
      return null;
    }

    try {
      const user = jwt.verify(token, process.env['JWT_SECRET']!) as any;
      socket.data = { user };
      console.log('Usuário autenticado:', user.userId, user.userType);
      return socket as AuthenticatedSocket;
    } catch (error) {
      console.log('Token inválido:', error);
      socket.disconnect();
      return null;
    }
  }

  private setupDriverHandlers(socket: AuthenticatedSocket): void {
    if (socket.data.user.userType !== 'driver') return;

    // Evento para motorista definir status (ONLINE/OFFLINE)
    socket.on('driver:set-status', async (data) => {
      const { status } = data;
      if (!['available', 'busy', 'offline'].includes(status)) {
        socket.emit('error', { message: 'Status inválido' });
        return;
      }

      try {
        const result = await this.driverUseCases.updateStatus(socket.data.user.userId, status);
        if (result.success) {
          socket.emit('driver:status-updated', { status });
          console.log(`Motorista ${socket.data.user.userId} alterou status para: ${status}`);
        } else {
          socket.emit('error', { message: result.error });
        }
      } catch (error) {
        socket.emit('error', { message: 'Erro ao atualizar status' });
      }
    });

    // Motorista atualiza localização
    socket.on('driver:location', async (data) => {
      const { latitude, longitude } = data;
      try {
        const result = await this.driverUseCases.updateLocation(
          socket.data.user.userId, 
          latitude, 
          longitude
        );
        if (result.success) {
          console.log(`Motorista ${socket.data.user.userId} atualizou localização`);
        }
      } catch (error) {
        console.error('Erro ao atualizar localização:', error);
      }
    });
  }

  private setupPassengerHandlers(socket: AuthenticatedSocket): void {
    if (socket.data.user.userType !== 'passenger') return;

    // Passageiro solicita corrida
    socket.on('passenger:request-trip', (data) => {
      console.log('Nova solicitação de corrida:', data);
      // Notificar motoristas próximos
      socket.broadcast.emit('trip:new-request', data);
    });
  }

  private setupTripHandlers(socket: AuthenticatedSocket): void {
    // Motorista aceita corrida
    socket.on('driver:accept-trip', (data) => {
      console.log('Motorista aceitou corrida:', data);
      // Notificar o passageiro específico
      socket.to(data.passengerId).emit('trip:accepted', data);
    });

    // Atualização de status da corrida
    socket.on('trip:update-status', (data) => {
      console.log('Status da corrida atualizado:', data);
      // Notificar todos os envolvidos na corrida
      socket.broadcast.emit('trip:status-updated', data);
    });
  }

  private setupDisconnectHandler(socket: AuthenticatedSocket): void {
    socket.on('disconnect', async () => {
      console.log('Cliente desconectado:', socket.id);
      
      // Se for motorista, definir como OFFLINE se não estiver em corrida
      if (socket.data.user.userType === 'driver') {
        try {
          const driverStatus = await this.driverUseCases.getDriverStatus(socket.data.user.userId);
          
          if (driverStatus.success && driverStatus.driver) {
            const currentStatus = driverStatus.driver.status;
            
            // Só definir como offline se não estiver em corrida (busy)
            if (currentStatus !== 'busy') {
              await this.driverUseCases.updateStatus(socket.data.user.userId, 'offline');
              console.log(`Motorista ${socket.data.user.userId} definido como OFFLINE na desconexão`);
            } else {
              console.log(`Motorista ${socket.data.user.userId} mantém status BUSY (em corrida)`);
            }
          }
        } catch (error) {
          console.error('Erro ao atualizar status na desconexão:', error);
        }
      }
    });
  }
}
