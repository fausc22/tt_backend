import type { RowDataPacket } from 'mysql2/promise';
import { executeTenantMutation, executeTenantQuery } from '../../config/tenantDatabase';

export type LandingSectionType = 'HERO'|'SERVICIOS'|'PRODUCTOS'|'PROFESIONALES'|'NOSOTROS'|'GALERIA'|'INSTAGRAM'|'RESENAS'|'UBICACIONES'|'CTA_RESERVA';
export interface LandingSectionRow { id:number; clave:string; tipo:LandingSectionType; titulo:string|null; variante:string; contenido_json:unknown; activa:number; orden:number; }

export async function list(publicOnly = false): Promise<LandingSectionRow[]> {
  return executeTenantQuery<(LandingSectionRow & RowDataPacket)[]>(
    `SELECT id, clave, tipo, titulo, variante, contenido_json, activa, orden FROM landing_secciones
     ${publicOnly ? 'WHERE activa = 1' : ''} ORDER BY orden, id`
  );
}

export async function findByClave(clave: string): Promise<LandingSectionRow | null> {
  const rows = await executeTenantQuery<(LandingSectionRow & RowDataPacket)[]>(
    `SELECT id, clave, tipo, titulo, variante, contenido_json, activa, orden
     FROM landing_secciones WHERE clave = ? LIMIT 1`,
    [clave]
  );
  return rows[0] ?? null;
}

export async function upsert(
  data: Omit<LandingSectionRow,'id'|'contenido_json'> & { contenido_json?: unknown }
): Promise<number> {
  const contenido = data.contenido_json === undefined ? null : JSON.stringify(data.contenido_json);
  const result = await executeTenantMutation(
    `INSERT INTO landing_secciones (clave, tipo, titulo, variante, contenido_json, activa, orden)
     VALUES (?, ?, ?, ?, COALESCE(?, JSON_OBJECT()), ?, ?)
     ON DUPLICATE KEY UPDATE tipo=VALUES(tipo), titulo=VALUES(titulo), variante=VALUES(variante),
       contenido_json=IF(? IS NULL, contenido_json, VALUES(contenido_json)),
       activa=VALUES(activa), orden=VALUES(orden), id=LAST_INSERT_ID(id)`,
    [data.clave, data.tipo, data.titulo, data.variante, contenido, data.activa, data.orden, contenido]
  );
  return result.insertId;
}

export async function remove(id: number): Promise<void> {
  await executeTenantMutation(`DELETE FROM landing_secciones WHERE id = ?`, [id]);
}

export async function listLocations(publicOnly = false) {
  return executeTenantQuery<(RowDataPacket & { id:number; nombre:string; direccion:string; lat:number|null; lng:number|null;
    telefono:string|null; horarios_texto:string|null; es_principal:number; activa:number; orden:number })[]>(
    `SELECT id, nombre, direccion, lat, lng, telefono, horarios_texto, es_principal, activa, orden
     FROM ubicaciones ${publicOnly ? 'WHERE activa = 1' : ''} ORDER BY es_principal DESC, orden, id`
  );
}

export async function upsertLocation(data: {id?:number; nombre:string; direccion:string; lat?:number|null; lng?:number|null;
  telefono?:string|null; horariosTexto?:string|null; esPrincipal?:boolean; activa?:boolean; orden?:number}) {
  if (data.id) {
    await executeTenantMutation(`UPDATE ubicaciones SET nombre=?, direccion=?, lat=?, lng=?, telefono=?, horarios_texto=?,
      es_principal=?, activa=?, orden=? WHERE id=?`, [data.nombre,data.direccion,data.lat??null,data.lng??null,
      data.telefono??null,data.horariosTexto??null,data.esPrincipal?1:0,data.activa===false?0:1,data.orden??0,data.id]);
    return data.id;
  }
  const result = await executeTenantMutation(`INSERT INTO ubicaciones
    (nombre,direccion,lat,lng,telefono,horarios_texto,es_principal,activa,orden) VALUES (?,?,?,?,?,?,?,?,?)`,
    [data.nombre,data.direccion,data.lat??null,data.lng??null,data.telefono??null,data.horariosTexto??null,
      data.esPrincipal?1:0,data.activa===false?0:1,data.orden??0]);
  return result.insertId;
}

export async function removeLocation(id:number) { await executeTenantMutation(`UPDATE ubicaciones SET activa=0 WHERE id=?`,[id]); }

export async function listPublishedReviews(limit=20) {
  return executeTenantQuery<(RowDataPacket & {id:number;puntuacion:number;comentario:string|null;respuesta_local:string|null;
    created_at:Date;cliente_nombre:string;profesional_nombre:string|null})[]>(
    `SELECT r.id,r.puntuacion,r.comentario,r.respuesta_local,r.created_at,
      SUBSTRING_INDEX(c.nombre, ' ', 1) cliente_nombre,p.nombre profesional_nombre
     FROM resenas r JOIN clientes c ON c.id=r.cliente_id LEFT JOIN profesionales p ON p.id=r.profesional_id
     WHERE r.estado='PUBLICADA' ORDER BY r.created_at DESC LIMIT ?`,[limit]
  );
}

