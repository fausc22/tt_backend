import type {RowDataPacket} from 'mysql2/promise';import {executeTenantMutation,executeTenantQuery} from '../../config/tenantDatabase';
export async function create(d:{clienteId:number;turnoId:number;profesionalId:number|null;puntuacion:number;comentario?:string|null}){
 const r=await executeTenantMutation(`INSERT INTO resenas(cliente_id,turno_id,profesional_id,puntuacion,comentario) VALUES(?,?,?,?,?)`,[d.clienteId,d.turnoId,d.profesionalId,d.puntuacion,d.comentario??null]);return r.insertId}
export async function listAll(){return executeTenantQuery<(RowDataPacket&{id:number;cliente_id:number;turno_id:number;puntuacion:number;comentario:string|null;estado:string;respuesta_local:string|null;created_at:Date;cliente_nombre:string})[]>(`SELECT r.id,r.cliente_id,r.turno_id,r.puntuacion,r.comentario,r.estado,r.respuesta_local,r.created_at,c.nombre cliente_nombre FROM resenas r JOIN clientes c ON c.id=r.cliente_id ORDER BY r.created_at DESC`)}
export async function moderate(id:number,estado:'PUBLICADA'|'RECHAZADA',respuesta?:string|null){await executeTenantMutation(`UPDATE resenas SET estado=?,respuesta_local=? WHERE id=?`,[estado,respuesta??null,id])}

