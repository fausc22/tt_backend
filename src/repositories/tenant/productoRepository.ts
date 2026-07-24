import { RowDataPacket, PoolConnection, ResultSetHeader } from 'mysql2/promise';
import { executeTenantQuery, executeTenantMutation } from '../../config/tenantDatabase';

export interface ProductoRow {
  id: number;
  nombre: string;
  descripcion: string | null;
  foto_path: string | null;
  categoria: string | null;
  sku: string | null;
  precio: number;
  costo: number | null;
  stock_actual: number;
  stock_minimo: number;
  disponible_online: number;
  activo: number;
  orden: number;
}

export async function listActivosConStock(): Promise<ProductoRow[]> {
  return executeTenantQuery<(ProductoRow & RowDataPacket)[]>(
    `SELECT id, nombre, descripcion, foto_path, categoria, sku, precio, costo, stock_actual, stock_minimo,
            disponible_online, activo, orden
     FROM productos WHERE activo = 1 AND disponible_online = 1 AND stock_actual > 0
     ORDER BY orden, nombre`
  );
}

export async function findById(
  id: number,
  conn?: PoolConnection,
  opts?: { forUpdate?: boolean }
): Promise<ProductoRow | null> {
  let sql = `SELECT id, nombre, descripcion, foto_path, categoria, sku, precio, costo, stock_actual, stock_minimo,
    disponible_online, activo, orden FROM productos WHERE id = ? AND activo = 1`;
  if (opts?.forUpdate) sql += ' FOR UPDATE';
  if (conn) {
    const [rows] = await conn.execute<(ProductoRow & RowDataPacket)[]>(sql, [id]);
    return rows[0] ?? null;
  }
  const rows = await executeTenantQuery<(ProductoRow & RowDataPacket)[]>(sql, [id]);
  return rows[0] ?? null;
}

export async function decrementStock(
  id: number,
  cantidad: number,
  conn: PoolConnection
): Promise<void> {
  const [result] = await conn.execute<ResultSetHeader>(
    `UPDATE productos SET stock_actual = stock_actual - ? WHERE id = ? AND stock_actual >= ?`,
    [cantidad, id, cantidad]
  );
  if (result.affectedRows === 0) {
    throw new Error('STOCK_INSUFICIENTE');
  }
}

export async function incrementStock(
  id: number,
  cantidad: number,
  conn: PoolConnection
): Promise<void> {
  await conn.execute(`UPDATE productos SET stock_actual = stock_actual + ? WHERE id = ?`, [
    cantidad,
    id,
  ]);
}

export async function listAll(): Promise<ProductoRow[]> {
  return executeTenantQuery<(ProductoRow & RowDataPacket)[]>(
    `SELECT id, nombre, descripcion, foto_path, categoria, sku, precio, costo, stock_actual, stock_minimo,
      disponible_online, activo, orden FROM productos ORDER BY orden, nombre`
  );
}

export async function create(data: {
  nombre: string;
  descripcion?: string | null; fotoPath?: string | null; categoria?: string | null; sku?: string | null;
  precio: number;
  costo?: number | null; stockMinimo?: number; disponibleOnline?: boolean;
  stockActual?: number;
  orden?: number;
}): Promise<number> {
  const result = await executeTenantMutation(
    `INSERT INTO productos (nombre, descripcion, foto_path, categoria, sku, precio, costo, stock_actual,
      stock_minimo, disponible_online, orden) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [data.nombre,data.descripcion??null,data.fotoPath??null,data.categoria??null,data.sku??null,data.precio,
      data.costo??null,data.stockActual??0,data.stockMinimo??0,data.disponibleOnline===false?0:1,data.orden??0]
  );
  return result.insertId;
}

export async function update(
  id: number,
  data: {
    nombre?: string;
    descripcion?:string|null;fotoPath?:string|null;categoria?:string|null;sku?:string|null;
    precio?: number;
    costo?:number|null;stockMinimo?:number;disponibleOnline?:boolean;
    stockActual?: number;
    orden?: number;
    activo?: number;
  }
): Promise<void> {
  const fields: string[] = [];
  const params: unknown[] = [];

  if (data.nombre !== undefined) {
    fields.push('nombre = ?');
    params.push(data.nombre);
  }
  if(data.descripcion!==undefined){fields.push('descripcion = ?');params.push(data.descripcion)}
  if(data.fotoPath!==undefined){fields.push('foto_path = ?');params.push(data.fotoPath)}
  if(data.categoria!==undefined){fields.push('categoria = ?');params.push(data.categoria)}
  if(data.sku!==undefined){fields.push('sku = ?');params.push(data.sku)}
  if (data.precio !== undefined) {
    fields.push('precio = ?');
    params.push(data.precio);
  }
  if(data.costo!==undefined){fields.push('costo = ?');params.push(data.costo)}
  if(data.stockMinimo!==undefined){fields.push('stock_minimo = ?');params.push(data.stockMinimo)}
  if(data.disponibleOnline!==undefined){fields.push('disponible_online = ?');params.push(data.disponibleOnline?1:0)}
  if (data.stockActual !== undefined) {
    fields.push('stock_actual = ?');
    params.push(data.stockActual);
  }
  if (data.orden !== undefined) {
    fields.push('orden = ?');
    params.push(data.orden);
  }
  if (data.activo !== undefined) {
    fields.push('activo = ?');
    params.push(data.activo);
  }

  if (!fields.length) return;

  params.push(id);
  await executeTenantMutation(`UPDATE productos SET ${fields.join(', ')} WHERE id = ?`, params);
}
