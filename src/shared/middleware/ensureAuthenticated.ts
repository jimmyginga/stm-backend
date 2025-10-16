import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

// Estender a interface Request para incluir user
declare global {
  namespace Express {
    interface Request {
      user?: {
        userId: string;
        phone: string;
        userType: 'passenger' | 'driver';
      };
    }
  }
}

export const ensureAuthenticated = (req: Request, res: Response, next: NextFunction): void => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader) {
      res.status(401).json({ error: 'Token de acesso não fornecido' });
      return;
    }

    const token = authHeader.split(' ')[1]; // Bearer <token>
    
    if (!token) {
      res.status(401).json({ error: 'Token de acesso não fornecido' });
      return;
    }

    const decoded = jwt.verify(token, process.env['JWT_SECRET']!) as any;
    
    req.user = {
      userId: decoded.userId,
      phone: decoded.phone,
      userType: decoded.userType
    };

    next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      res.status(401).json({ error: 'Token inválido' });
      return;
    }
    
    if (error instanceof jwt.TokenExpiredError) {
      res.status(401).json({ error: 'Token expirado' });
      return;
    }

    res.status(401).json({ error: 'Erro na autenticação' });
  }
};

export const ensureDriver = (req: Request, res: Response, next: NextFunction): void => {
  ensureAuthenticated(req, res, (err) => {
    if (err) return;
    
    if (req.user?.userType !== 'driver') {
      res.status(403).json({ error: 'Acesso negado. Apenas motoristas podem acessar este recurso.' });
      return;
    }
    
    next();
  });
};

export const ensurePassenger = (req: Request, res: Response, next: NextFunction): void => {
  ensureAuthenticated(req, res, (err) => {
    if (err) return;
    
    if (req.user?.userType !== 'passenger') {
      res.status(403).json({ error: 'Acesso negado. Apenas passageiros podem acessar este recurso.' });
      return;
    }
    
    next();
  });
};
