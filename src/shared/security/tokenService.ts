import jwt from 'jsonwebtoken';

export interface TokenPayload {
  userId: string;
  phone?: string;
  email?: string;
  userType: 'passenger' | 'driver';
}

export class TokenService {
  private static readonly JWT_SECRET = process.env['JWT_SECRET']!;
  private static readonly DEFAULT_EXPIRES_IN = '24h';

  /**
   * Cria um token JWT com o payload fornecido
   * @param payload - Dados do usuário para incluir no token
   * @param expiresIn - Tempo de expiração (padrão: 24h)
   * @returns Token JWT assinado
   */
  public static createToken(payload: TokenPayload, expiresIn: string = this.DEFAULT_EXPIRES_IN): string {
    try {
      return jwt.sign(payload, this.JWT_SECRET, { expiresIn });
    } catch (error) {
      throw new Error('Erro ao criar token: ' + (error as Error).message);
    }
  }

  /**
   * Verifica e decodifica um token JWT
   * @param token - Token JWT para verificar
   * @returns Payload decodificado ou null se inválido
   */
  public static verifyToken(token: string): TokenPayload | null {
    try {
      const decoded = jwt.verify(token, this.JWT_SECRET) as TokenPayload;
      return decoded;
    } catch (error) {
      return null;
    }
  }

  /**
   * Cria um token de refresh (válido por mais tempo)
   * @param payload - Dados do usuário
   * @returns Token de refresh
   */
  public static createRefreshToken(payload: TokenPayload): string {
    return this.createToken(payload, '7d'); // 7 dias
  }

  /**
   * Cria um token temporário (ex: verificação de email/SMS)
   * @param payload - Dados do usuário
   * @returns Token temporário
   */
  public static createTemporaryToken(payload: TokenPayload): string {
    return this.createToken(payload, '15m'); // 15 minutos
  }

  /**
   * Verifica se um token está expirado
   * @param token - Token para verificar
   * @returns true se expirado, false caso contrário
   */
  public static isTokenExpired(token: string): boolean {
    try {
      jwt.verify(token, this.JWT_SECRET);
      return false;
    } catch (error) {
      return (error as Error).name === 'TokenExpiredError';
    }
  }

  /**
   * Extrai o payload de um token sem verificar a assinatura
   * @param token - Token para decodificar
   * @returns Payload decodificado ou null
   */
  public static decodeToken(token: string): TokenPayload | null {
    try {
      const decoded = jwt.decode(token) as TokenPayload;
      return decoded;
    } catch (error) {
      return null;
    }
  }
}
