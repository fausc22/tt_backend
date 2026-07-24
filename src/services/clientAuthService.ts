import axios from 'axios';
import crypto from 'crypto';
import { hashPassword, comparePassword } from '../utils/password';
import { normalizeArMobile } from '../utils/phone';
import { getEnv } from '../config/env';
import { getTenantContext } from '../context/tenantContext';
import * as cuentaRepo from '../repositories/tenant/clienteCuentaRepository';
import * as clienteRepo from '../repositories/tenant/clienteRepository';
import * as beneficioRepo from '../repositories/tenant/beneficioRepository';
import { withTenantTransaction } from '../config/tenantDatabase';
import { AppError, UnauthorizedError } from '../utils/errors';
import { generateClientAccessToken, generateClientRefreshToken, verifyClientRefreshToken } from '../utils/clientJwt';
import { sendEmail } from './emailService';
import logger from '../config/logger';

function hashToken(token: string) { return crypto.createHash('sha256').update(token).digest('hex'); }
function customerBaseUrl() {
  const ctx = getTenantContext();
  if (!ctx) throw new AppError(500, 'NO_CONTEXT', 'Sin contexto tenant');
  return `${process.env.CLIENT_BASE_SCHEME || 'https'}://${ctx.tenantSlug}.${process.env.CLIENT_BASE_HOST || 'tuturno.click'}`;
}
async function sendAccountToken(account: cuentaRepo.ClienteCuentaRow, tipo: 'VERIFICAR_EMAIL' | 'RECUPERAR_PASSWORD') {
  const raw = crypto.randomBytes(32).toString('base64url');
  const hours = tipo === 'VERIFICAR_EMAIL' ? 24 : 1;
  await cuentaRepo.replaceToken({ cuentaId: account.id, tipo, tokenHash: hashToken(raw), expiresAt: new Date(Date.now() + hours * 3_600_000) });
  const path = tipo === 'VERIFICAR_EMAIL' ? 'verificar-email' : 'restablecer-password';
  const action = tipo === 'VERIFICAR_EMAIL' ? 'Verificar mi email' : 'Restablecer contraseña';
  const url = `${customerBaseUrl()}/${path}?token=${encodeURIComponent(raw)}`;
  await sendEmail({ to: account.email, subject: `${action} — TuTurno`, html: `<p>${action}</p><p><a href="${url}">${action}</a></p><p>Si no solicitaste esto, ignorá el mensaje.</p>` });
}

function issueTokens(account: cuentaRepo.ClienteCuentaRow) {
  const ctx = getTenantContext();
  if (!ctx) throw new AppError(500, 'NO_CONTEXT', 'Sin contexto tenant');
  const payload = {
    sub: account.id,
    cliente_id: account.cliente_id,
    tenant_id: ctx.tenantId,
    tenant_slug: ctx.tenantSlug,
    email: account.email,
  };
  return { accessToken: generateClientAccessToken(payload), refreshToken: generateClientRefreshToken(payload) };
}

function authResponse(account: cuentaRepo.ClienteCuentaRow) {
  return { ...issueTokens(account), account: {
    id: account.id, clienteId: account.cliente_id, email: account.email,
    emailVerificado: Boolean(account.email_verificado),
  }};
}

export async function register(input: { nombre: string; email: string; telefono: string; password: string }) {
  const email = input.email.trim().toLowerCase();
  if (await cuentaRepo.findByEmail(email)) throw new AppError(409, 'ACCOUNT_EXISTS', 'Ya existe una cuenta con ese email');
  const telefonoNormalizado = normalizeArMobile(input.telefono);
  if (!telefonoNormalizado) throw new AppError(400, 'INVALID_PHONE', 'Ingresá un celular argentino válido');
  const passwordHash = await hashPassword(input.password);
  const id = await withTenantTransaction(async (conn) => {
    const clienteId = await clienteRepo.upsertByTelefono({
      nombre: input.nombre, telefono: input.telefono, telefonoNormalizado, email,
    }, conn);
    return cuentaRepo.create({ clienteId, email, passwordHash }, conn);
  });
  const account = await cuentaRepo.findById(id);
  if (!account) throw new AppError(500, 'ACCOUNT_ERROR', 'No se pudo crear la cuenta');
  try { await sendAccountToken(account, 'VERIFICAR_EMAIL'); }
  catch (error) { logger.error('No se pudo enviar verificación de cliente', { error: error instanceof Error ? error.message : String(error) }); }
  return authResponse(account);
}

export async function login(emailInput: string, password: string) {
  const account = await cuentaRepo.findByEmail(emailInput.trim().toLowerCase());
  if (!account?.activo || !account.password_hash || !(await comparePassword(password, account.password_hash))) {
    throw new UnauthorizedError('Email o contraseña incorrectos', 'INVALID_CREDENTIALS');
  }
  await cuentaRepo.touchLogin(account.id);
  return authResponse(account);
}

interface GoogleTokenInfo { sub: string; email: string; email_verified: string; name?: string; aud: string; }

export async function googleLogin(idToken: string, telefono?: string) {
  const clientId = getEnv().GOOGLE_CLIENT_ID;
  if (!clientId) throw new AppError(503, 'GOOGLE_AUTH_NOT_CONFIGURED', 'Google aún no está configurado');
  const { data } = await axios.get<GoogleTokenInfo>('https://oauth2.googleapis.com/tokeninfo', {
    params: { id_token: idToken }, timeout: 7000,
  });
  if (data.aud !== clientId || data.email_verified !== 'true' || !data.email || !data.sub) {
    throw new UnauthorizedError('Identidad Google inválida');
  }
  const bySub = await cuentaRepo.findByGoogleSub(data.sub);
  if (bySub?.activo) return authResponse(bySub);
  const byEmail = await cuentaRepo.findByEmail(data.email.toLowerCase());
  if (byEmail) {
    await cuentaRepo.linkGoogle(byEmail.id, data.sub);
    return authResponse({ ...byEmail, google_sub: data.sub, email_verificado: 1 });
  }
  if (!telefono) throw new AppError(422, 'PHONE_REQUIRED', 'Necesitamos tu celular para completar la cuenta');
  const normalized = normalizeArMobile(telefono);
  if (!normalized) throw new AppError(400, 'INVALID_PHONE', 'Ingresá un celular argentino válido');
  const id = await withTenantTransaction(async (conn) => {
    const clienteId = await clienteRepo.upsertByTelefono({ nombre: data.name || 'Cliente', telefono,
      telefonoNormalizado: normalized, email: data.email.toLowerCase() }, conn);
    return cuentaRepo.create({ clienteId, email: data.email, googleSub: data.sub, emailVerificado: true }, conn);
  });
  const account = await cuentaRepo.findById(id);
  if (!account) throw new AppError(500, 'ACCOUNT_ERROR', 'No se pudo crear la cuenta');
  return authResponse(account);
}

export async function refresh(refreshToken: string) {
  const payload = verifyClientRefreshToken(refreshToken);
  const ctx = getTenantContext();
  if (!ctx || payload.tenant_id !== ctx.tenantId || payload.tenant_slug !== ctx.tenantSlug) {
    throw new UnauthorizedError('La sesión no corresponde a este local');
  }
  const account = await cuentaRepo.findById(payload.sub);
  if (!account?.activo || account.cliente_id !== payload.cliente_id) throw new UnauthorizedError('Cuenta no válida');
  return authResponse(account);
}

export async function verifyEmail(token: string) {
  const accountId = await cuentaRepo.consumeToken(hashToken(token), 'VERIFICAR_EMAIL');
  if (!accountId) throw new AppError(400, 'INVALID_OR_EXPIRED_TOKEN', 'El enlace venció o ya fue utilizado');
  await cuentaRepo.setVerified(accountId);
  return { verified: true };
}

export async function requestPasswordReset(emailInput: string) {
  const account = await cuentaRepo.findByEmail(emailInput.trim().toLowerCase());
  if (account?.activo) await sendAccountToken(account, 'RECUPERAR_PASSWORD');
  return { accepted: true };
}

export async function resetPassword(token: string, password: string) {
  const accountId = await cuentaRepo.consumeToken(hashToken(token), 'RECUPERAR_PASSWORD');
  if (!accountId) throw new AppError(400, 'INVALID_OR_EXPIRED_TOKEN', 'El enlace venció o ya fue utilizado');
  await cuentaRepo.setPassword(accountId, await hashPassword(password));
  return { changed: true };
}

export async function profile(clienteId: number) {
  const [cliente, account, historial, resumen, balances, movements, serviceCredits] = await Promise.all([
    clienteRepo.findById(clienteId), cuentaRepo.findByClienteId(clienteId),
    clienteRepo.getHistorialTurnos(clienteId), clienteRepo.getClienteResumen(clienteId),
    beneficioRepo.getBalances(clienteId), beneficioRepo.listMovements(clienteId),
    beneficioRepo.getServiceCredits(clienteId),
  ]);
  if (!cliente) throw new AppError(404, 'CLIENT_NOT_FOUND', 'Cliente no encontrado');
  return { cliente: { id: cliente.id, nombre: cliente.nombre, email: cliente.email, telefono: cliente.telefono,
      emailVerificado: Boolean(account?.email_verificado) },
    resumen, balances, creditosServicio: serviceCredits.map((c) => ({ servicioId: c.servicio_id, servicioNombre: c.servicio_nombre, saldo: Number(c.saldo) })),
    beneficios: movements.map((m) => ({ ...m, cantidad: Number(m.cantidad) })),
    turnos: historial.map((t) => ({ id: t.id, fechaInicio: new Date(t.fecha_inicio).toISOString(),
      fechaFin: new Date(t.fecha_fin).toISOString(), estado: t.estado, precioTotal: Number(t.precio_total),
      profesionalNombre: t.profesional_nombre, servicios: t.servicios })) };
}
