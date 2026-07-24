import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import sharp from 'sharp';
import type { RowDataPacket } from 'mysql2/promise';
import { getTenantContext } from '../context/tenantContext';
import * as metaRepo from '../repositories/tenant/tenantMetaRepository';
import { executeTenantMutation, executeTenantQuery } from '../config/tenantDatabase';
import { AppError, NotFoundError } from '../utils/errors';

export type MediaType = 'logo' | 'favicon' | 'hero';
export type EntityMediaType = 'servicio' | 'producto' | 'profesional';

interface EntityMediaConfig {
  table: 'servicios' | 'productos' | 'profesionales';
  publicPredicate: string;
}

const ENTITY_MEDIA: Record<EntityMediaType, EntityMediaConfig> = {
  servicio: { table: 'servicios', publicPredicate: 'activo = 1 AND disponible_online = 1' },
  producto: {
    table: 'productos',
    publicPredicate: 'activo = 1 AND disponible_online = 1 AND stock_actual > 0',
  },
  profesional: { table: 'profesionales', publicPredicate: 'activo = 1 AND visible_online = 1' },
};

const MAX_SIZE: Record<MediaType, number> = {
  logo: 2 * 1024 * 1024,
  favicon: 2 * 1024 * 1024,
  hero: 5 * 1024 * 1024,
};

const FIELD_MAP: Record<MediaType, 'logo_path' | 'favicon_path' | 'hero_path'> = {
  logo: 'logo_path',
  favicon: 'favicon_path',
  hero: 'hero_path',
};

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);

function uploadsRoot(): string {
  return process.env.UPLOADS_PATH || path.join(process.cwd(), 'uploads');
}

function tenantUploadDir(tenantId: number): string {
  return path.join(uploadsRoot(), 'tenants', String(tenantId));
}

async function processImage(type: MediaType, buffer: Buffer): Promise<Buffer> {
  // sharp metadata validates real image bytes (rejects non-images)
  const img = sharp(buffer, { failOn: 'error' });
  await img.metadata();
  if (type === 'logo') {
    return img.resize(400, 400, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 85 }).toBuffer();
  }
  if (type === 'favicon') {
    return img.resize(64, 64, { fit: 'cover' }).webp({ quality: 85 }).toBuffer();
  }
  return img.resize(1920, 1080, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
}

async function processEntityImage(buffer: Buffer): Promise<Buffer> {
  const img = sharp(buffer, { failOn: 'error' });
  await img.metadata();
  return img
    .rotate()
    .resize(1200, 1200, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer();
}

export async function uploadTenantMedia(
  type: MediaType,
  file: Express.Multer.File
): Promise<{ path: string; type: MediaType }> {
  const ctx = getTenantContext();
  if (!ctx) throw new AppError(500, 'NO_CONTEXT', 'Sin contexto de tenant');

  if (!ALLOWED_MIME.has(file.mimetype)) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Formato de imagen no soportado');
  }
  if (file.size > MAX_SIZE[type]) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Archivo demasiado grande');
  }

  const dir = tenantUploadDir(ctx.tenantId);
  fs.mkdirSync(dir, { recursive: true });

  let processed: Buffer;
  try {
    processed = await processImage(type, file.buffer);
  } catch {
    throw new AppError(400, 'VALIDATION_ERROR', 'Archivo de imagen inválido');
  }

  const filename = `${type}.webp`;
  const absPath = path.join(dir, filename);
  const tmpPath = path.join(dir, `.${filename}.${process.pid}.tmp`);
  fs.writeFileSync(tmpPath, processed);
  fs.renameSync(tmpPath, absPath);

  const relPath = `tenants/${ctx.tenantId}/${filename}`;
  await metaRepo.updateEstiloPath(FIELD_MAP[type], relPath);

  return { path: relPath, type };
}

function assertEntityId(id: number): void {
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'ID de entidad inválido');
  }
}

async function findEntityPhoto(
  entity: EntityMediaType,
  id: number,
  publicOnly = false
): Promise<string | null | undefined> {
  assertEntityId(id);
  const config = ENTITY_MEDIA[entity];
  const rows = await executeTenantQuery<Array<RowDataPacket & { foto_path: string | null }>>(
    `SELECT foto_path FROM ${config.table} WHERE id = ? ${
      publicOnly ? `AND ${config.publicPredicate}` : ''
    } LIMIT 1`,
    [id]
  );
  return rows[0]?.foto_path;
}

function removeManagedFile(relPath: string | null | undefined): void {
  const absolutePath = resolveAssetAbsolutePath(relPath ?? null);
  if (absolutePath) {
    try {
      fs.unlinkSync(absolutePath);
    } catch {
      // The DB remains authoritative; a concurrent cleanup may have removed it already.
    }
  }
}

export async function uploadEntityMedia(
  entity: EntityMediaType,
  id: number,
  file: Express.Multer.File
): Promise<{ fotoPath: string }> {
  const ctx = getTenantContext();
  if (!ctx) throw new AppError(500, 'NO_CONTEXT', 'Sin contexto de tenant');
  assertEntityId(id);
  if (!ALLOWED_MIME.has(file.mimetype)) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Formato de imagen no soportado');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Archivo demasiado grande');
  }

  const previous = await findEntityPhoto(entity, id);
  if (previous === undefined) throw new NotFoundError('Entidad');

  let processed: Buffer;
  try {
    processed = await processEntityImage(file.buffer);
  } catch {
    throw new AppError(400, 'VALIDATION_ERROR', 'Archivo de imagen inválido');
  }

  const directory = path.join(
    tenantUploadDir(ctx.tenantId),
    entity,
    String(id)
  );
  fs.mkdirSync(directory, { recursive: true });
  const digest = crypto.createHash('sha256').update(processed).digest('hex').slice(0, 20);
  const filename = `foto-${digest}.webp`;
  const absolutePath = path.join(directory, filename);
  const relativePath = `tenants/${ctx.tenantId}/${entity}/${id}/${filename}`;
  const tmpPath = path.join(directory, `.${filename}.${process.pid}.${crypto.randomUUID()}.tmp`);

  if (!fs.existsSync(absolutePath)) {
    fs.writeFileSync(tmpPath, processed, { flag: 'wx' });
    fs.renameSync(tmpPath, absolutePath);
  }

  try {
    await executeTenantMutation(
      `UPDATE ${ENTITY_MEDIA[entity].table} SET foto_path = ? WHERE id = ?`,
      [relativePath, id]
    );
  } catch (error) {
    if (relativePath !== previous) removeManagedFile(relativePath);
    throw error;
  }
  if (previous && previous !== relativePath) removeManagedFile(previous);
  return { fotoPath: relativePath };
}

export async function removeEntityMedia(
  entity: EntityMediaType,
  id: number
): Promise<{ fotoPath: null }> {
  const previous = await findEntityPhoto(entity, id);
  if (previous === undefined) throw new NotFoundError('Entidad');
  await executeTenantMutation(
    `UPDATE ${ENTITY_MEDIA[entity].table} SET foto_path = NULL WHERE id = ?`,
    [id]
  );
  removeManagedFile(previous);
  return { fotoPath: null };
}

export async function resolvePublicEntityMedia(
  entity: EntityMediaType,
  id: number
): Promise<string | null> {
  const relativePath = await findEntityPhoto(entity, id, true);
  if (relativePath === undefined) return null;
  return resolveAssetAbsolutePath(relativePath);
}

export function resolveAssetAbsolutePath(relPath: string | null): string | null {
  if (!relPath) return null;
  if (path.isAbsolute(relPath) || relPath.includes('\0')) return null;
  const root = path.resolve(uploadsRoot());
  const abs = path.resolve(root, relPath);
  if (abs !== root && !abs.startsWith(`${root}${path.sep}`)) return null;
  return fs.existsSync(abs) ? abs : null;
}
