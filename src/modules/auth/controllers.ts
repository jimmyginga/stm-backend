import { Request, Response } from 'express';
import { AuthUseCases } from './useCases';

export class AuthControllers {
  constructor(private authUseCases: AuthUseCases) {}

  async login(req: Request, res: Response): Promise<void> {
    try {
      const { login, password } = req.body;
      
      if (!login || !password) {
        res.status(400).json({ error: 'Login (telefone ou email) e senha são obrigatórios' });
        return;
      }

      const result = await this.authUseCases.login(login, password);
      
      if (result.success) {
        res.json({
          success: true,
          token: result.token,
          user: result.user
        });
      } else {
        res.status(401).json({ error: result.error });
      }
    } catch (error) {
      res.status(500).json({ error: 'Erro interno do servidor' });
    }
  }

  async register(req: Request, res: Response): Promise<void> {
    try {
      const { name, phone, email, password, userType } = req.body;
      
      if (!name || !password || !userType) {
        res.status(400).json({ error: 'Nome, senha e tipo de usuário são obrigatórios' });
        return;
      }

      if (!phone && !email) {
        res.status(400).json({ error: 'Deve fornecer pelo menos um telefone ou email' });
        return;
      }

      const result = await this.authUseCases.register(name, password, userType, phone, email);
      
      if (result.success) {
        res.status(201).json({
          success: true,
          message: 'Usuário registrado com sucesso',
          user: result.user
        });
      } else {
        res.status(400).json({ error: result.error });
      }
    } catch (error) {
      res.status(500).json({ error: 'Erro interno do servidor' });
    }
  }

  async sendSMSVerification(req: Request, res: Response): Promise<void> {
    try {
      const { phone } = req.body;
      
      if (!phone) {
        res.status(400).json({ error: 'Telefone é obrigatório' });
        return;
      }

      const result = await this.authUseCases.handleSendCode(phone);
      
      if (result.success) {
        res.json({
          success: true,
          message: 'Código de verificação enviado'
        });
      } else {
        res.status(400).json({ error: result.error });
      }
    } catch (error) {
      res.status(500).json({ error: 'Erro interno do servidor' });
    }
  }

  async verifySMS(req: Request, res: Response): Promise<void> {
    try {
      const { phone, code } = req.body;
      
      if (!phone || !code) {
        res.status(400).json({ error: 'Telefone e código são obrigatórios' });
        return;
      }

      const result = await this.authUseCases.handleVerifyCode(phone, code);
      
      if (result.success) {
        res.json({
          success: true,
          message: 'Código verificado com sucesso'
        });
      } else {
        res.status(400).json({ error: result.error });
      }
    } catch (error) {
      res.status(500).json({ error: 'Erro interno do servidor' });
    }
  }

  async sendCode(req: Request, res: Response): Promise<void> {
    try {
      const { phoneNumber } = req.body;
      
      if (!phoneNumber) {
        res.status(400).json({ error: 'Número de telefone é obrigatório' });
        return;
      }

      const result = await this.authUseCases.handleSendCode(phoneNumber);
      
      if (result.success) {
        res.status(202).json({
          success: true,
          message: 'Código de verificação enviado'
        });
      } else {
        res.status(400).json({ error: result.error });
      }
    } catch (error) {
      res.status(500).json({ error: 'Erro interno do servidor' });
    }
  }

  async verifyCode(req: Request, res: Response): Promise<void> {
    try {
      const { phoneNumber, code } = req.body;
      
      if (!phoneNumber || !code) {
        res.status(400).json({ error: 'Número de telefone e código são obrigatórios' });
        return;
      }

      const result = await this.authUseCases.handleVerifyCode(phoneNumber, code);
      
      if (result.success) {
        // Buscar usuário para gerar JWT
        const user = await this.authUseCases.findUserByPhone(phoneNumber);
        
        if (user) {
          // Gerar JWT
          const token = this.authUseCases.generateToken({
            userId: user.id,
            phone: user.phone,
            userType: user.userType
          });
          
          res.json({
            success: true,
            message: 'Código verificado com sucesso',
            token,
            user: {
              id: user.id,
              name: user.name,
              phone: user.phone,
              userType: user.userType,
              isVerified: user.isVerified
            }
          });
        } else {
          res.status(404).json({ error: 'Usuário não encontrado' });
        }
      } else {
        res.status(400).json({ error: result.error });
      }
    } catch (error) {
      res.status(500).json({ error: 'Erro interno do servidor' });
    }
  }

  async sendEmailCode(req: Request, res: Response): Promise<void> {
    try {
      const { email } = req.body;
      
      if (!email) {
        res.status(400).json({ error: 'Email é obrigatório' });
        return;
      }

      const result = await this.authUseCases.handleSendEmailCode(email);
      
      if (result.success) {
        res.status(202).json({ 
          success: true, 
          message: 'Código de verificação enviado por email' 
        });
      } else {
        res.status(400).json({ error: result.error });
      }
    } catch (error) {
      res.status(500).json({ error: 'Erro interno do servidor' });
    }
  }

  async verifyEmailCode(req: Request, res: Response): Promise<void> {
    try {
      const { email, code } = req.body;
      
      if (!email || !code) {
        res.status(400).json({ error: 'Email e código são obrigatórios' });
        return;
      }

      const result = await this.authUseCases.handleVerifyEmailCode(email, code);
      
      if (result.success) {
        const user = await this.authUseCases.findUserByEmail(email);
        if (user) {
          const token = this.authUseCases.generateToken({
            userId: user.id,
            phone: user.phone,
            email: user.email,
            userType: user.userType
          });
          res.json({
            success: true,
            message: 'Email verificado com sucesso',
            token,
            user: { 
              id: user.id, 
              name: user.name, 
              phone: user.phone, 
              email: user.email,
              userType: user.userType, 
              isVerified: user.isVerified 
            }
          });
        } else {
          res.status(404).json({ error: 'Usuário não encontrado' });
        }
      } else {
        res.status(400).json({ error: result.error });
      }
    } catch (error) {
      res.status(500).json({ error: 'Erro interno do servidor' });
    }
  }
}
