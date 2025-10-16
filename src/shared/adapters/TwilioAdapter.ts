import { Twilio } from 'twilio';

export class TwilioAdapter {
  private client: Twilio;
  private fromNumber: string;

  constructor() {
    this.client = new Twilio(
      process.env['TWILIO_ACCOUNT_SID']!,
      process.env['TWILIO_AUTH_TOKEN']!
    );
    this.fromNumber = process.env['TWILIO_PHONE_NUMBER']!;
  }

  async sendSMS(to: string, message: string): Promise<{ success: boolean; error?: string }> {
    try {
      const result = await this.client.messages.create({
        body: message,
        from: this.fromNumber,
        to: to
      });

      console.log(`SMS enviado com sucesso. SID: ${result.sid}`);
      return { success: true };
    } catch (error: any) {
      console.error('Erro ao enviar SMS:', error);
      return { 
        success: false, 
        error: error.message || 'Erro ao enviar SMS' 
      };
    }
  }

  async sendVerificationSMS(phoneNumber: string, code: string): Promise<{ success: boolean; error?: string }> {
    const message = `Seu código de verificação STM é: ${code}. Não compartilhe este código com ninguém.`;
    return this.sendSMS(phoneNumber, message);
  }

  async sendTripNotification(phone: string, message: string): Promise<{ success: boolean; error?: string }> {
    return this.sendSMS(phone, message);
  }

  async sendDriverAssignedNotification(phone: string, driverName: string, driverPhone: string): Promise<{ success: boolean; error?: string }> {
    const message = `Seu motorista ${driverName} está a caminho! Contato: ${driverPhone}`;
    return this.sendSMS(phone, message);
  }

  async sendTripCompletedNotification(phone: string, amount: number): Promise<{ success: boolean; error?: string }> {
    const message = `Sua corrida foi finalizada! Valor: R$ ${amount.toFixed(2)}. Obrigado por usar o STM!`;
    return this.sendSMS(phone, message);
  }

  async sendWelcomeMessage(phone: string, userName: string): Promise<{ success: boolean; error?: string }> {
    const message = `Bem-vindo ao STM, ${userName}! Seu cadastro foi realizado com sucesso.`;
    return this.sendSMS(phone, message);
  }

  async sendPasswordResetCode(phone: string, code: string): Promise<{ success: boolean; error?: string }> {
    const message = `Seu código para redefinir senha é: ${code}. Este código expira em 10 minutos.`;
    return this.sendSMS(phone, message);
  }

  async sendDriverStatusUpdate(phone: string, status: string): Promise<{ success: boolean; error?: string }> {
    let message = '';
    switch (status) {
      case 'available':
        message = 'Você está agora disponível para receber corridas!';
        break;
      case 'busy':
        message = 'Você está ocupado. Não receberá novas corridas.';
        break;
      case 'offline':
        message = 'Você está offline. Para receber corridas, altere seu status para disponível.';
        break;
      default:
        message = `Seu status foi alterado para: ${status}`;
    }
    return this.sendSMS(phone, message);
  }

  async sendTripRequestNotification(phone: string, passengerName: string, origin: string, destination: string): Promise<{ success: boolean; error?: string }> {
    const message = `Nova corrida disponível! Passageiro: ${passengerName}. De: ${origin} Para: ${destination}`;
    return this.sendSMS(phone, message);
  }

  async sendTripCancelledNotification(phone: string, reason?: string): Promise<{ success: boolean; error?: string }> {
    const message = reason 
      ? `Sua corrida foi cancelada. Motivo: ${reason}`
      : 'Sua corrida foi cancelada.';
    return this.sendSMS(phone, message);
  }
}
