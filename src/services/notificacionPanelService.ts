import fs from 'fs';
import path from 'path';
import { findTenantBySlug, updateTenant } from '../repositories/admin/tenantRepository';
import { getTenantContext } from '../context/tenantContext';
import * as plantillaRepo from '../repositories/tenant/plantillaNotificacionRepository';
import * as waStatusRepo from '../repositories/admin/whatsappSessionStatusRepository';
import { reenviarConfirmacion } from './turnoNotificationHooks';
import * as turnoRepo from '../repositories/tenant/turnoRepository';
import { AppError, NotFoundError } from '../utils/errors';
import type { TenantConfigJson } from '../types/tenant';

function baileysDir(): string {
  return process.env.BAILEYS_AUTH_PATH || path.join(__dirname, '../../.baileys');
}

function reconnectFlag(): string {
  return path.join(baileysDir(), '.reconnect');
}

export async function listPlantillas() {
  const rows = await plantillaRepo.listAll();
  return rows.map((r) => ({
    tipo: r.tipo,
    canal: r.canal,
    cuerpo: r.cuerpo,
  }));
}

export async function updatePlantilla(tipo: plantillaRepo.PlantillaTipo, canal: plantillaRepo.PlantillaCanal, cuerpo: string) {
  await plantillaRepo.upsert(tipo, canal, cuerpo);
  return { tipo, canal };
}

export async function getWhatsappStatus() {
  return waStatusRepo.getStatus();
}

export async function requestWhatsappReconnect() {
  const dir = baileysDir();
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(reconnectFlag(), String(Date.now()));
  return { ok: true, message: 'Señal de reconexión enviada al worker' };
}

export async function getNotificationFeatures() {
  const ctx = getTenantContext();
  const features = (ctx?.config?.features ?? {}) as Record<string, unknown>;
  return {
    recordatorio24h: features.recordatorio_24h !== false,
    recordatorioSecundarioActivo: Boolean(features.recordatorio_2h),
    recordatorioSecundarioMinutos: features.recordatorio_2h
      ? Number(features.recordatorio_secundario_minutos ?? 120)
      : undefined,
  };
}

export async function updateNotificationFeatures(input: {
  recordatorio24h?: boolean;
  recordatorioSecundarioActivo?: boolean;
  /** Alias legado de entrada; no se devuelve en el contrato público. */
  recordatorio2h?: boolean;
  recordatorioSecundarioMinutos?: number | null;
}) {
  const ctx = getTenantContext();
  if (!ctx) throw new AppError(500, 'NO_CONTEXT', 'Sin contexto de tenant');

  const tenant = await findTenantBySlug(ctx.tenantSlug);
  if (!tenant) throw new NotFoundError('Tenant');

  const config = { ...(tenant.config_json ?? {}) } as TenantConfigJson;
  const features = { ...(config.features ?? {}) } as Record<string, unknown>;

  if (input.recordatorio24h !== undefined) features.recordatorio_24h = input.recordatorio24h;
  const secondaryActive = input.recordatorioSecundarioActivo ?? input.recordatorio2h;
  if (secondaryActive !== undefined) features.recordatorio_2h = secondaryActive;
  if (input.recordatorioSecundarioMinutos != null) {
    features.recordatorio_secundario_minutos = input.recordatorioSecundarioMinutos;
  }

  config.features = features;
  await updateTenant(tenant.id, { config_json: config as Record<string, unknown> });

  return {
    recordatorio24h: features.recordatorio_24h !== false,
    recordatorioSecundarioActivo: Boolean(features.recordatorio_2h),
    recordatorioSecundarioMinutos: features.recordatorio_2h
      ? Number(features.recordatorio_secundario_minutos ?? 120)
      : undefined,
  };
}

export async function reenviarConfirmacionTurno(turnoId: number) {
  const turno = await turnoRepo.findById(turnoId);
  if (!turno) throw new NotFoundError('Turno');
  if (turno.estado !== 'CONFIRMADO') {
    throw new AppError(400, 'INVALID_STATE', 'Solo se puede reenviar confirmación de turnos CONFIRMADO');
  }
  await reenviarConfirmacion(turnoId);
  return { ok: true };
}
