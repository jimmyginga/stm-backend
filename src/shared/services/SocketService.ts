import { Server as SocketIOServer } from 'socket.io';
import { SocketAdapter } from '../adapters/SocketAdapter';

export class SocketService {
  private io: SocketIOServer;
  private socketAdapter: SocketAdapter;

  constructor(io: SocketIOServer) {
    this.io = io;
    this.socketAdapter = new SocketAdapter(io);
  }

  public initialize(): void {
    this.socketAdapter.setupConnectionHandlers();
    console.log('Socket.IO handlers configurados');
  }

  public getIO(): SocketIOServer {
    return this.io;
  }

  public emitToRoom(room: string, event: string, data: any): void {
    this.io.to(room).emit(event, data);
  }

  public emitToUser(userId: string, event: string, data: any): void {
    this.io.emit(event, { userId, ...data });
  }

  public broadcast(event: string, data: any): void {
    this.io.emit(event, data);
  }
}
