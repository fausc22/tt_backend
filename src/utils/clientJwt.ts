import jwt, { SignOptions } from 'jsonwebtoken';
import { getEnv } from '../config/env';
import type { ClientJwtPayload } from '../types/client';

type BasePayload = Omit<ClientJwtPayload, 'type'>;

export function generateClientAccessToken(payload: BasePayload): string {
  const env = getEnv();
  return jwt.sign({ ...payload, type: 'client_access' }, env.clientJwtSecret, {
    expiresIn: env.CLIENT_JWT_EXPIRES_IN,
  } as SignOptions);
}

export function generateClientRefreshToken(payload: BasePayload): string {
  const env = getEnv();
  return jwt.sign({ ...payload, type: 'client_refresh' }, env.clientJwtRefreshSecret, {
    expiresIn: env.CLIENT_JWT_REFRESH_EXPIRES_IN,
  } as SignOptions);
}

export function verifyClientAccessToken(token: string): ClientJwtPayload {
  const decoded = jwt.verify(token, getEnv().clientJwtSecret) as unknown as ClientJwtPayload;
  if (decoded.type !== 'client_access') throw new Error('WRONG_TOKEN_TYPE');
  return decoded;
}

export function verifyClientRefreshToken(token: string): ClientJwtPayload {
  const decoded = jwt.verify(token, getEnv().clientJwtRefreshSecret) as unknown as ClientJwtPayload;
  if (decoded.type !== 'client_refresh') throw new Error('WRONG_TOKEN_TYPE');
  return decoded;
}
