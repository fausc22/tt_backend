import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { executeTenantMutation, executeTenantQuery } from '../../config/tenantDatabase';

export interface ClienteCuentaRow {
  id: number;
  cliente_id: number;
  email: string;
  password_hash: string | null;
  google_sub: string | null;
  email_verificado: number;
  activo: number;
  ultimo_login_at: Date | null;
}

const SELECT = `SELECT id, cliente_id, email, password_hash, google_sub, email_verificado,
                       activo, ultimo_login_at FROM cliente_cuentas`;

export async function findByEmail(email: string): Promise<ClienteCuentaRow | null> {
  const rows = await executeTenantQuery<(ClienteCuentaRow & RowDataPacket)[]>(
    `${SELECT} WHERE email = ? LIMIT 1`, [email.toLowerCase()]
  );
  return rows[0] ?? null;
}

export async function findByGoogleSub(sub: string): Promise<ClienteCuentaRow | null> {
  const rows = await executeTenantQuery<(ClienteCuentaRow & RowDataPacket)[]>(
    `${SELECT} WHERE google_sub = ? LIMIT 1`, [sub]
  );
  return rows[0] ?? null;
}

export async function findById(id: number): Promise<ClienteCuentaRow | null> {
  const rows = await executeTenantQuery<(ClienteCuentaRow & RowDataPacket)[]>(
    `${SELECT} WHERE id = ? LIMIT 1`, [id]
  );
  return rows[0] ?? null;
}

export async function findByClienteId(clienteId: number): Promise<ClienteCuentaRow | null> {
  const rows = await executeTenantQuery<(ClienteCuentaRow & RowDataPacket)[]>(
    `${SELECT} WHERE cliente_id = ? LIMIT 1`, [clienteId]
  );
  return rows[0] ?? null;
}

export async function create(data: {
  clienteId: number;
  email: string;
  passwordHash?: string | null;
  googleSub?: string | null;
  emailVerificado?: boolean;
}, conn?: PoolConnection): Promise<number> {
  const sql = `INSERT INTO cliente_cuentas
    (cliente_id, email, password_hash, google_sub, email_verificado)
    VALUES (?, ?, ?, ?, ?)`;
  const params = [data.clienteId, data.email.toLowerCase(), data.passwordHash ?? null,
    data.googleSub ?? null, data.emailVerificado ? 1 : 0];
  if (conn) {
    const [result] = await conn.execute<ResultSetHeader>(sql, params);
    return result.insertId;
  }
  return (await executeTenantMutation(sql, params)).insertId;
}

export async function linkGoogle(id: number, sub: string): Promise<void> {
  await executeTenantMutation(
    `UPDATE cliente_cuentas SET google_sub = ?, email_verificado = 1, ultimo_login_at = NOW() WHERE id = ?`,
    [sub, id]
  );
}

export async function touchLogin(id: number): Promise<void> {
  await executeTenantMutation(`UPDATE cliente_cuentas SET ultimo_login_at = NOW() WHERE id = ?`, [id]);
}

export async function setVerified(id: number): Promise<void> {
  await executeTenantMutation(`UPDATE cliente_cuentas SET email_verificado = 1 WHERE id = ?`, [id]);
}

export async function setPassword(id: number, passwordHash: string): Promise<void> {
  await executeTenantMutation(`UPDATE cliente_cuentas SET password_hash = ? WHERE id = ?`, [passwordHash, id]);
}

export async function replaceToken(data: { cuentaId: number; tipo: 'VERIFICAR_EMAIL' | 'RECUPERAR_PASSWORD'; tokenHash: string; expiresAt: Date }) {
  await executeTenantMutation(`UPDATE cliente_cuenta_tokens SET usado_at=NOW() WHERE cuenta_id=? AND tipo=? AND usado_at IS NULL`, [data.cuentaId, data.tipo]);
  await executeTenantMutation(`INSERT INTO cliente_cuenta_tokens(cuenta_id,tipo,token_hash,vence_at) VALUES(?,?,?,?)`, [data.cuentaId, data.tipo, data.tokenHash, data.expiresAt]);
}

export async function consumeToken(tokenHash: string, tipo: 'VERIFICAR_EMAIL' | 'RECUPERAR_PASSWORD'): Promise<number | null> {
  const rows = await executeTenantQuery<(RowDataPacket & { id: number; cuenta_id: number })[]>(`SELECT id,cuenta_id FROM cliente_cuenta_tokens WHERE token_hash=? AND tipo=? AND usado_at IS NULL AND vence_at>NOW() LIMIT 1`, [tokenHash, tipo]);
  if (!rows[0]) return null;
  const result = await executeTenantMutation(`UPDATE cliente_cuenta_tokens SET usado_at=NOW() WHERE id=? AND usado_at IS NULL`, [rows[0].id]);
  return result.affectedRows === 1 ? rows[0].cuenta_id : null;
}
