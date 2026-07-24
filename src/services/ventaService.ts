import { executeTenantQuery, withTenantTransaction } from '../config/tenantDatabase';
import type { RowDataPacket } from 'mysql2/promise';
import * as turnoRepo from '../repositories/tenant/turnoRepository';
import { AppError, NotFoundError } from '../utils/errors';
import {awardCompletedVisit} from './fidelidadService';
export type MedioPago='EFECTIVO'|'MERCADO_PAGO'|'TRANSFERENCIA'|'DEBITO'|'CREDITO'|'CREDITO_MEMBRESIA'|'OTRO';
export type VentaEstado = 'ABIERTA' | 'COBRADA' | 'ANULADA' | 'DEVUELTA';

export interface VentaDto {
  id: number;
  turnoId: number | null;
  clienteId: number | null;
  clienteNombre: string | null;
  profesionalId: number | null;
  profesionalNombre: string | null;
  subtotal: number;
  descuento: number;
  propina: number;
  total: number;
  estado: VentaEstado;
  mediosPago: string[];
  creadoEn: string;
}

interface VentaListRow {
  id: number;
  turno_id: number | null;
  cliente_id: number | null;
  cliente_nombre: string | null;
  profesional_id: number | null;
  profesional_nombre: string | null;
  subtotal: number | string;
  descuento: number | string;
  propina: number | string;
  total: number | string;
  estado: VentaEstado;
  created_at: Date | string;
  medios: string | null;
}
export async function checkoutTurno(turnoId:number,input:{descuento?:number;propina?:number;notas?:string;pagos:{medio:MedioPago;monto:number;referencia?:string}[]}){
 const turno=await turnoRepo.findById(turnoId);if(!turno)throw new NotFoundError('Turno');if(turno.estado==='CANCELADO')throw new AppError(409,'TURN_CANCELLED','No se puede cobrar un turno cancelado');
 const [services,products]=await Promise.all([turnoRepo.getServicios(turnoId),turnoRepo.getProductos(turnoId)]);
 const subtotal=Number(turno.precio_total),descuento=input.descuento??0,propina=input.propina??0,total=subtotal-descuento+propina;
 if(descuento<0||descuento>subtotal||propina<0||total<0)throw new AppError(400,'INVALID_TOTAL','Totales inválidos');
 const paid=input.pagos.reduce((s,p)=>s+p.monto,0);if(input.pagos.some(p=>p.monto<=0)||Math.abs(paid-total)>0.01)throw new AppError(400,'PAYMENT_MISMATCH','Los medios de pago deben sumar el total');
 return withTenantTransaction(async conn=>{
  const [existing]=await conn.execute<any[]>(`SELECT id,total,estado FROM ventas WHERE turno_id=? LIMIT 1 FOR UPDATE`,[turnoId]);if(existing[0])return{ventaId:existing[0].id,total:Number(existing[0].total),estado:existing[0].estado,alreadyProcessed:true};
  const [vr]=await conn.execute<any>(`INSERT INTO ventas(turno_id,cliente_id,profesional_id,subtotal,descuento,propina,total,estado,notas) VALUES(?,?,?,?,?,?,?,'COBRADA',?)`,[turnoId,turno.cliente_id,turno.profesional_id,subtotal,descuento,propina,total,input.notas??null]);
  const membershipPayment=input.pagos.find(p=>p.medio==='CREDITO_MEMBRESIA');
  if(membershipPayment){
   const serviceTotal=services.reduce((sum,s)=>sum+Number(s.precio_unitario),0);
   if(Math.abs(membershipPayment.monto-serviceTotal)>0.01)throw new AppError(400,'INVALID_MEMBERSHIP_AMOUNT','Los créditos de membresía deben cubrir exactamente los servicios; productos y propina se abonan con otro medio');
   for(const s of services){
    const [balance]=await conn.execute<any[]>(`SELECT COALESCE(SUM(cantidad),0) saldo FROM movimientos_beneficios WHERE cliente_id=? AND tipo='CREDITO_SERVICIO' AND servicio_id=? AND (vence_at IS NULL OR vence_at>NOW()) FOR UPDATE`,[turno.cliente_id,s.servicio_id]);
    if(Number(balance[0]?.saldo??0)<1)throw new AppError(409,'INSUFFICIENT_MEMBERSHIP_CREDITS',`No hay crédito disponible para ${s.nombre}`);
    await conn.execute(`INSERT INTO movimientos_beneficios(cliente_id,turno_id,servicio_id,tipo,cantidad,concepto,idempotency_key) VALUES(?,?,?,'CREDITO_SERVICIO',-1,'Canje en turno',?)`,[turno.cliente_id,turnoId,s.servicio_id,`membership-redemption:${turnoId}:${s.servicio_id}`]);
   }
  }
  for(const s of services)await conn.execute(`INSERT INTO venta_items(venta_id,tipo,referencia_id,descripcion,cantidad,precio_unitario,total) VALUES(?,'SERVICIO',?,?,1,?,?)`,[vr.insertId,s.servicio_id,s.nombre,Number(s.precio_unitario),Number(s.precio_unitario)]);
  for(const p of products)await conn.execute(`INSERT INTO venta_items(venta_id,tipo,referencia_id,descripcion,cantidad,precio_unitario,total) SELECT ?,'PRODUCTO',tp.producto_id,COALESCE(tp.nombre_snapshot,pr.nombre),tp.cantidad,tp.precio_unitario,tp.cantidad*tp.precio_unitario FROM turno_productos tp JOIN productos pr ON pr.id=tp.producto_id WHERE tp.turno_id=? AND tp.producto_id=?`,[vr.insertId,turnoId,p.producto_id]);
  for(const p of input.pagos)await conn.execute(`INSERT INTO pagos(turno_id,venta_id,monto,medio,origen,estado,proveedor,referencia_externa,notas) VALUES(?,?,?,?,'LOCAL','PAGADO',?,?,?)`,[turnoId,vr.insertId,p.monto,p.medio,p.medio==='MERCADO_PAGO'?'MERCADO_PAGO':'MANUAL',p.referencia??null,input.notas??null]);
  await conn.execute(`UPDATE turnos SET estado='COMPLETADO' WHERE id=? AND estado IN('PENDIENTE','CONFIRMADO')`,[turnoId]);
  await awardCompletedVisit(conn,turno.cliente_id,turnoId,total);
  return{ventaId:vr.insertId,total,estado:'COBRADA',alreadyProcessed:false};
 });
}
export async function listSales(filters: { from?: string; to?: string } = {}): Promise<VentaDto[]> {
  let sql = `SELECT v.id,v.turno_id,v.cliente_id,c.nombre cliente_nombre,
    v.profesional_id,p.nombre profesional_nombre,v.subtotal,v.descuento,v.propina,
    v.total,v.estado,v.created_at,
    GROUP_CONCAT(DISTINCT pa.medio ORDER BY pa.medio) medios
    FROM ventas v
    LEFT JOIN clientes c ON c.id=v.cliente_id
    LEFT JOIN profesionales p ON p.id=v.profesional_id
    LEFT JOIN pagos pa ON pa.venta_id=v.id
    WHERE 1=1`;
  const params: unknown[] = [];
  if (filters.from) {
    sql += ' AND v.created_at>=?';
    params.push(filters.from);
  }
  if (filters.to) {
    sql += ' AND v.created_at<=?';
    params.push(filters.to);
  }
  sql += ' GROUP BY v.id ORDER BY v.created_at DESC LIMIT 500';
  const rows = await executeTenantQuery<(VentaListRow & RowDataPacket)[]>(sql, params);
  return rows.map((row) => ({
    id: Number(row.id),
    turnoId: row.turno_id == null ? null : Number(row.turno_id),
    clienteId: row.cliente_id == null ? null : Number(row.cliente_id),
    clienteNombre: row.cliente_nombre,
    profesionalId: row.profesional_id == null ? null : Number(row.profesional_id),
    profesionalNombre: row.profesional_nombre,
    subtotal: Number(row.subtotal),
    descuento: Number(row.descuento),
    propina: Number(row.propina),
    total: Number(row.total),
    estado: row.estado,
    mediosPago: row.medios ? row.medios.split(',') : [],
    creadoEn: new Date(row.created_at).toISOString(),
  }));
}
