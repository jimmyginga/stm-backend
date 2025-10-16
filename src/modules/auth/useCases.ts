import bcrypt from 'bcrypt';
import { DatabaseAdapter } from '../../shared/adapters/DatabaseAdapter';
import { RedisAdapter } from '../../shared/adapters/RedisAdapter';
import { TwilioAdapter } from '../../shared/adapters/TwilioAdapter';
import { TokenService } from '../../shared/security/tokenService';
import { User } from '../../shared/domain/User';

export class AuthUseCases {
  constructor(
    private databaseAdapter: DatabaseAdapter,
    private redisAdapter: RedisAdapter,
    private twilioAdapter: TwilioAdapter
  ) {}

  async login(login: string, password: string): Promise<{ success: boolean; token?: string; user?: User; error?: string }> {
    try {
      const user = await this.databaseAdapter.findUserByLogin(login);
      
      if (!user) {
        return { success: false, error: 'Usuário não encontrado' };
      }

      const isPasswordValid = await bcrypt.compare(password, user.password);
      
      if (!isPasswordValid) {
        return { success: false, error: 'Senha incorreta' };
      }

      const tokenPayload: any = {
        userId: user.id,
        userType: user.userType
      };
      
      if (user.phone) tokenPayload.phone = user.phone;
      if (user.email) tokenPayload.email = user.email;
      
      const token = TokenService.createToken(tokenPayload);

      return { success: true, token, user };
    } catch (error) {
      return { success: false, error: 'Erro ao fazer login' };
    }
  }

  async register(name: string, password: string, userType: 'passenger' | 'driver', phone?: string, email?: string): Promise<{ success: boolean; user?: User; error?: string }> {
    try {
      // Validar que pelo menos um método de login seja fornecido
      if (!phone && !email) {
        return { success: false, error: 'Deve fornecer pelo menos um telefone ou email' };
      }

      // Verificar se telefone já existe
      if (phone) {
        const existingUserByPhone = await this.databaseAdapter.findUserByPhone(phone);
        if (existingUserByPhone) {
          return { success: false, error: 'Telefone já cadastrado' };
        }
      }

      // Verificar se email já existe
      if (email) {
        const existingUserByEmail = await this.databaseAdapter.findUserByEmail(email);
        if (existingUserByEmail) {
          return { success: false, error: 'Email já cadastrado' };
        }
      }

      const hashedPassword = await bcrypt.hash(password, 10);
      
      const user = await this.databaseAdapter.createUser({
        name,
        phone,
        email,
        password: hashedPassword,
        userType
      });

      return { success: true, user };
    } catch (error) {
      return { success: false, error: 'Erro ao registrar usuário' };
    }
  }

  async handleSendCode(phoneNumber: string): Promise<{ success: boolean; error?: string }> {
    try {
      // Gerar código aleatório de 6 dígitos
      const code = Math.floor(100000 + Math.random() * 900000).toString();
      
      // Salvar código no Redis com TTL de 5 minutos
      await this.redisAdapter.setVerificationCode(phoneNumber, code, 300);
      
      // Enviar SMS via Twilio
      const smsResult = await this.twilioAdapter.sendVerificationSMS(phoneNumber, code);
      
      if (smsResult.success) {
        return { success: true };
      } else {
        return { success: false, error: 'Erro ao enviar SMS' };
      }
    } catch (error) {
      return { success: false, error: 'Erro ao enviar código de verificação' };
    }
  }

  async handleVerifyCode(phoneNumber: string, code: string): Promise<{ success: boolean; error?: string }> {
    try {
      // Buscar código no Redis
      const storedCode = await this.redisAdapter.getVerificationCode(phoneNumber);
      
      if (!storedCode) {
        return { success: false, error: 'Código não encontrado ou expirado' };
      }

      if (storedCode !== code) {
        return { success: false, error: 'Código incorreto' };
      }

      // Marcar telefone como verificado no banco de dados
      await this.databaseAdapter.markPhoneAsVerified(phoneNumber);
      
      // Remover código após verificação
      await this.redisAdapter.deleteVerificationCode(phoneNumber);
      
      return { success: true };
    } catch (error) {
      return { success: false, error: 'Erro ao verificar código' };
    }
  }

  async findUserByPhone(phone: string): Promise<User | null> {
    return this.databaseAdapter.findUserByPhone(phone);
  }

  async findUserByEmail(email: string): Promise<User | null> {
    return this.databaseAdapter.findUserByEmail(email);
  }

  async handleSendEmailCode(email: string): Promise<{ success: boolean; error?: string }> {
    try {
      // Gerar código aleatório de 6 dígitos
      const code = Math.floor(100000 + Math.random() * 900000).toString();
      
      // Salvar código no Redis com TTL de 5 minutos
      await this.redisAdapter.setVerificationCode(email, code, 300);
      
      // Enviar email (implementar EmailAdapter futuramente)
      // Por enquanto, apenas log
      console.log(`Código de verificação para ${email}: ${code}`);
      
      return { success: true };
    } catch (error) {
      return { success: false, error: 'Erro ao enviar código de verificação por email' };
    }
  }

  async handleVerifyEmailCode(email: string, code: string): Promise<{ success: boolean; error?: string }> {
    try {
      const storedCode = await this.redisAdapter.getVerificationCode(email);
      
      if (!storedCode) {
        return { success: false, error: 'Código não encontrado ou expirado' };
      }
      
      if (storedCode !== code) {
        return { success: false, error: 'Código incorreto' };
      }
      
      // Marcar email como verificado
      await this.databaseAdapter.markEmailAsVerified(email);
      
      // Remover código do Redis
      await this.redisAdapter.deleteVerificationCode(email);
      
      return { success: true };
    } catch (error) {
      return { success: false, error: 'Erro ao verificar código de email' };
    }
  }

  generateToken(payload: { userId: string; phone?: string; email?: string; userType: string }): string {
    const tokenPayload: any = {
      userId: payload.userId,
      userType: payload.userType as 'passenger' | 'driver'
    };
    
    if (payload.phone) tokenPayload.phone = payload.phone;
    if (payload.email) tokenPayload.email = payload.email;
    
    return TokenService.createToken(tokenPayload);
  }
}
