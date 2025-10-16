import { DatabaseAdapter } from '../adapters/DatabaseAdapter';
import * as cron from 'node-cron';

export class DataCleanupWorker {
  private databaseAdapter: DatabaseAdapter;
  private isRunning = false;

  constructor(databaseAdapter: DatabaseAdapter) {
    this.databaseAdapter = databaseAdapter;
  }

  public start(): void {
    if (this.isRunning) {
      console.log('⚠️ Worker já está rodando');
      return;
    }

    // Executar a cada hora
    cron.schedule('0 * * * *', async () => {
      console.log('🧹 Iniciando limpeza de dados antigos...');
      await this.cleanupOldData();
    });

    // Executar na inicialização
    this.cleanupOldData();

    this.isRunning = true;
    console.log('✅ DataCleanupWorker iniciado');
  }

  public stop(): void {
    this.isRunning = false;
    console.log('⏹️ DataCleanupWorker parado');
  }

  private async cleanupOldData(): Promise<void> {
    try {
      // Limpar localizações antigas (manter apenas últimos 30 dias)
      const result = await this.databaseAdapter.cleanupOldLocations(30);
      console.log(`🧹 Removidas ${result.deletedRows} localizações antigas`);
      
      // Limpar códigos de verificação expirados
      const verificationResult = await this.databaseAdapter.cleanupExpiredVerificationCodes();
      console.log(`🧹 Removidos ${verificationResult.deletedRows} códigos de verificação expirados`);
      
    } catch (error) {
      console.error('❌ Erro na limpeza de dados:', error);
    }
  }

  public async forceCleanup(): Promise<void> {
    console.log('🧹 Forçando limpeza de dados...');
    await this.cleanupOldData();
  }
}
