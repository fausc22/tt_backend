import type { Request, Response, NextFunction } from 'express';
import { verifyClientAccessToken } from '../utils/clientJwt';
import { UnauthorizedError, ForbiddenError } from '../utils/errors';

export function authenticateClient(req: Request, _res: Response, next: NextFunction): void {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) throw new UnauthorizedError('Sesión de cliente requerida');
    const payload = verifyClientAccessToken(header.slice(7));
    if (!req.tenant || payload.tenant_id !== req.tenant.id || payload.tenant_slug !== req.tenant.slug) {
      throw new ForbiddenError('TENANT_MISMATCH', 'La cuenta no corresponde a este local');
    }
    req.clientUser = {
      accountId: payload.sub,
      clienteId: payload.cliente_id,
      tenantId: payload.tenant_id,
      tenantSlug: payload.tenant_slug,
      email: payload.email,
    };
    next();
  } catch (error) {
    if (error instanceof UnauthorizedError || error instanceof ForbiddenError) return next(error);
    next(new UnauthorizedError('Sesión de cliente inválida o expirada'));
  }
}

export function optionalAuthenticateClient(req: Request, res: Response, next: NextFunction): void {
  if (!req.headers.authorization) return next();
  authenticateClient(req, res, next);
}
