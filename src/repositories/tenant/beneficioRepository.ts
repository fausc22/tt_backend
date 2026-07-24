import type { RowDataPacket } from 'mysql2/promise';
import { executeTenantQuery } from '../../config/tenantDatabase';

export async function getBalances(clienteId: number) {
  const rows = await executeTenantQuery<(RowDataPacket & { tipo: string; saldo: number })[]>(
    `SELECT tipo, COALESCE(SUM(cantidad), 0) saldo
     FROM movimientos_beneficios
     WHERE cliente_id = ? AND (vence_at IS NULL OR vence_at > NOW())
     GROUP BY tipo`, [clienteId]
  );
  return Object.fromEntries(rows.map((row) => [row.tipo, Number(row.saldo)]));
}

export async function listMovements(clienteId: number) {
  return executeTenantQuery<(RowDataPacket & {
    id: number; tipo: string; cantidad: number; concepto: string; vence_at: Date | null; created_at: Date;
  })[]>(
    `SELECT id, tipo, cantidad, concepto, vence_at, created_at
     FROM movimientos_beneficios WHERE cliente_id = ? ORDER BY created_at DESC LIMIT 100`,
    [clienteId]
  );
}

export async function getServiceCredits(clienteId: number) {
  return executeTenantQuery<(RowDataPacket & { servicio_id: number; servicio_nombre: string; saldo: number })[]>(
    `SELECT mb.servicio_id, s.nombre servicio_nombre, SUM(mb.cantidad) saldo
     FROM movimientos_beneficios mb JOIN servicios s ON s.id=mb.servicio_id
     WHERE mb.cliente_id=? AND mb.tipo='CREDITO_SERVICIO' AND (mb.vence_at IS NULL OR mb.vence_at>NOW())
     GROUP BY mb.servicio_id,s.nombre HAVING SUM(mb.cantidad)>0`, [clienteId]
  );
}
