import * as servicioRepo from '../repositories/tenant/servicioRepository';
import * as productoRepo from '../repositories/tenant/productoRepository';
import * as profesionalRepo from '../repositories/tenant/profesionalRepository';
import { AppError, NotFoundError } from '../utils/errors';
import { assertCanCreateProfesional } from './planLimitsService';

function mapServicio(row: servicioRepo.ServicioRow) {
  return {
    id: row.id,
    categoriaId: row.categoria_id,
    categoriaNombre: row.categoria_nombre ?? null,
    nombre: row.nombre,
    descripcion: row.descripcion,
    fotoPath: row.foto_path,
    duracionMinutos: row.duracion_minutos,
    precio: Number(row.precio),
    disponibleOnline: Boolean(row.disponible_online),
    destacado: Boolean(row.destacado),
    bufferAntesMinutos: row.buffer_antes_minutos,
    bufferDespuesMinutos: row.buffer_despues_minutos,
    activo: row.activo,
    orden: row.orden,
  };
}

function mapProducto(row: productoRepo.ProductoRow) {
  return {
    id: row.id,
    nombre: row.nombre,
    descripcion: row.descripcion,
    fotoPath: row.foto_path,
    categoria: row.categoria,
    sku: row.sku,
    precio: Number(row.precio),
    costo: row.costo === null ? null : Number(row.costo),
    stockActual: row.stock_actual,
    stockMinimo: row.stock_minimo,
    disponibleOnline: Boolean(row.disponible_online),
    activo: row.activo,
    orden: row.orden,
  };
}

function mapProfesional(row: profesionalRepo.ProfesionalRow) {
  return {
    id: row.id,
    nombre: row.nombre,
    especialidad: row.especialidad,
    bio: row.bio,
    fotoPath: row.foto_path,
    colorAgenda: row.color_agenda,
    visibleOnline: Boolean(row.visible_online),
    activo: row.activo,
    orden: row.orden,
    servicioIds: row.servicio_ids ?? [],
  };
}

export async function listServicios() {
  const rows = await servicioRepo.listAll();
  return rows.map(mapServicio);
}

export async function createServicio(input: {
  categoriaId?: number | null;
  nombre: string;
  descripcion?: string;
  fotoPath?: string | null;
  duracionMinutos: number;
  precio: number;
  disponibleOnline?: boolean;
  destacado?: boolean;
  bufferAntesMinutos?: number;
  bufferDespuesMinutos?: number;
  orden?: number;
}) {
  const id = await servicioRepo.create({
    categoriaId: input.categoriaId,
    nombre: input.nombre,
    descripcion: input.descripcion,
    fotoPath: input.fotoPath,
    duracionMinutos: input.duracionMinutos,
    precio: input.precio,
    disponibleOnline: input.disponibleOnline,
    destacado: input.destacado,
    bufferAntesMinutos: input.bufferAntesMinutos,
    bufferDespuesMinutos: input.bufferDespuesMinutos,
    orden: input.orden,
  });
  const rows = await servicioRepo.listAll();
  const created = rows.find((r) => r.id === id);
  if (!created) throw new NotFoundError('Servicio');
  return mapServicio(created);
}

export async function updateServicio(
  id: number,
  input: {
    categoriaId?: number | null;
    nombre?: string;
    descripcion?: string;
    fotoPath?: string | null;
    duracionMinutos?: number;
    precio?: number;
    disponibleOnline?: boolean;
    destacado?: boolean;
    bufferAntesMinutos?: number;
    bufferDespuesMinutos?: number;
    orden?: number;
    activo?: number;
  }
) {
  const rows = await servicioRepo.listAll();
  if (!rows.find((r) => r.id === id)) throw new NotFoundError('Servicio');

  await servicioRepo.update(id, {
    categoriaId: input.categoriaId,
    nombre: input.nombre,
    descripcion: input.descripcion,
    fotoPath: input.fotoPath,
    duracionMinutos: input.duracionMinutos,
    precio: input.precio,
    disponibleOnline: input.disponibleOnline,
    destacado: input.destacado,
    bufferAntesMinutos: input.bufferAntesMinutos,
    bufferDespuesMinutos: input.bufferDespuesMinutos,
    orden: input.orden,
    activo: input.activo,
  });

  const updated = (await servicioRepo.listAll()).find((r) => r.id === id)!;
  return mapServicio(updated);
}

export async function deleteServicio(id: number) {
  const rows = await servicioRepo.listAll();
  if (!rows.find((r) => r.id === id)) throw new NotFoundError('Servicio');
  await servicioRepo.softDelete(id);
  return { id, activo: 0 };
}

export async function listProductos() {
  const rows = await productoRepo.listAll();
  return rows.map(mapProducto);
}

export async function createProducto(input: {
  nombre: string;
  descripcion?: string | null;
  fotoPath?: string | null;
  categoria?: string | null;
  sku?: string | null;
  precio: number;
  costo?: number | null;
  stockActual?: number;
  stockMinimo?: number;
  disponibleOnline?: boolean;
  orden?: number;
}) {
  const id = await productoRepo.create(input);
  const rows = await productoRepo.listAll();
  const created = rows.find((r) => r.id === id)!;
  return mapProducto(created);
}

export async function updateProducto(
  id: number,
  input: {
    nombre?: string;
    descripcion?: string | null;
    fotoPath?: string | null;
    categoria?: string | null;
    sku?: string | null;
    precio?: number;
    costo?: number | null;
    stockActual?: number;
    stockMinimo?: number;
    disponibleOnline?: boolean;
    orden?: number;
    activo?: number;
  }
) {
  const rows = await productoRepo.listAll();
  if (!rows.find((r) => r.id === id)) throw new NotFoundError('Producto');

  await productoRepo.update(id, {
    nombre: input.nombre,
    descripcion: input.descripcion,
    fotoPath: input.fotoPath,
    categoria: input.categoria,
    sku: input.sku,
    precio: input.precio,
    costo: input.costo,
    stockActual: input.stockActual,
    stockMinimo: input.stockMinimo,
    disponibleOnline: input.disponibleOnline,
    orden: input.orden,
    activo: input.activo,
  });

  const updated = (await productoRepo.listAll()).find((r) => r.id === id)!;
  return mapProducto(updated);
}

export async function listProfesionales() {
  const rows = await profesionalRepo.listAll();
  return rows.map(mapProfesional);
}

async function validateServicioIds(servicioIds?: number[]): Promise<void> {
  if (!servicioIds?.length) return;
  const servicios = await servicioRepo.findByIds(servicioIds);
  const activos = servicios.filter((s) => s.activo);
  if (activos.length !== servicioIds.length) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Uno o más servicios son inválidos o inactivos');
  }
}

export async function createProfesional(input: {
  nombre: string;
  especialidad?: string;
  bio?: string | null;
  fotoPath?: string;
  colorAgenda?: string | null;
  visibleOnline?: boolean;
  orden?: number;
  servicioIds?: number[];
}) {
  await assertCanCreateProfesional();
  await validateServicioIds(input.servicioIds);
  const id = await profesionalRepo.create({
    nombre: input.nombre,
    especialidad: input.especialidad,
    bio: input.bio,
    fotoPath: input.fotoPath,
    colorAgenda: input.colorAgenda,
    visibleOnline: input.visibleOnline,
    orden: input.orden,
    servicioIds: input.servicioIds,
  });
  const rows = await profesionalRepo.listAll();
  const created = rows.find((r) => r.id === id)!;
  return mapProfesional(created);
}

export async function updateProfesional(
  id: number,
  input: {
    nombre?: string;
    especialidad?: string;
    bio?: string | null;
    fotoPath?: string;
    colorAgenda?: string | null;
    visibleOnline?: boolean;
    orden?: number;
    activo?: number;
    servicioIds?: number[];
  }
) {
  const rows = await profesionalRepo.listAll();
  if (!rows.find((r) => r.id === id)) throw new NotFoundError('Profesional');

  if (input.servicioIds !== undefined) {
    await validateServicioIds(input.servicioIds);
  }

  await profesionalRepo.update(id, {
    nombre: input.nombre,
    especialidad: input.especialidad,
    bio: input.bio,
    fotoPath: input.fotoPath,
    colorAgenda: input.colorAgenda,
    visibleOnline: input.visibleOnline,
    orden: input.orden,
    activo: input.activo,
    servicioIds: input.servicioIds,
  });

  const updated = (await profesionalRepo.listAll()).find((r) => r.id === id)!;
  return mapProfesional(updated);
}
