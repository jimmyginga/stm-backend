import { Request, Response, NextFunction } from 'express';

export interface AppError extends Error {
  statusCode?: number;
  isOperational?: boolean;
}

export class CustomError extends Error implements AppError {
  statusCode: number;
  isOperational: boolean;

  constructor(message: string, statusCode: number = 500, isOperational: boolean = true) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    
    Error.captureStackTrace(this, this.constructor);
  }
}

export const errorHandler = (
  error: AppError,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  let statusCode = error.statusCode || 500;
  let message = error.message || 'Erro interno do servidor';

  // Log do erro para desenvolvimento
  if (process.env['NODE_ENV'] === 'development') {
    console.error('Erro:', {
      message: error.message,
      stack: error.stack,
      statusCode,
      url: req.url,
      method: req.method,
      body: req.body,
      params: req.params,
      query: req.query
    });
  }

  // Tratamento de erros específicos
  if (error.name === 'ValidationError') {
    statusCode = 400;
    message = 'Dados de entrada inválidos';
  }

  if (error.name === 'CastError') {
    statusCode = 400;
    message = 'Formato de ID inválido';
  }

  if (error.name === 'MongoError' && (error as any).code === 11000) {
    statusCode = 400;
    message = 'Dados duplicados';
  }

  if (error.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Token inválido';
  }

  if (error.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Token expirado';
  }

  // Resposta do erro
  res.status(statusCode).json({
    success: false,
    error: message,
    ...(process.env['NODE_ENV'] === 'development' && { stack: error.stack })
  });
};

export const notFoundHandler = (req: Request, res: Response): void => {
  res.status(404).json({
    success: false,
    error: `Rota ${req.originalUrl} não encontrada`
  });
};

export const asyncHandler = (fn: Function) => {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

// Funções utilitárias para criar erros
export const createError = (message: string, statusCode: number = 500): CustomError => {
  return new CustomError(message, statusCode);
};

export const createValidationError = (message: string): CustomError => {
  return new CustomError(message, 400);
};

export const createUnauthorizedError = (message: string = 'Não autorizado'): CustomError => {
  return new CustomError(message, 401);
};

export const createForbiddenError = (message: string = 'Acesso negado'): CustomError => {
  return new CustomError(message, 403);
};

export const createNotFoundError = (message: string = 'Recurso não encontrado'): CustomError => {
  return new CustomError(message, 404);
};

export const createConflictError = (message: string = 'Conflito de dados'): CustomError => {
  return new CustomError(message, 409);
};
