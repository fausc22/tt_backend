export interface ClientJwtPayload {
  sub: number;
  cliente_id: number;
  tenant_id: number;
  tenant_slug: string;
  email: string;
  type: 'client_access' | 'client_refresh';
}

export interface ClientAuthUser {
  accountId: number;
  clienteId: number;
  tenantId: number;
  tenantSlug: string;
  email: string;
}

declare global {
  namespace Express {
    interface Request {
      clientUser?: ClientAuthUser;
    }
  }
}

