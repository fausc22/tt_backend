import { crearReserva } from '../../src/services/reservaPublicaService';
import { patchEstado } from '../../src/services/turnoPanelService';
import { calcularPuntos } from '../../src/services/membresiaService';
import { executeTenantQuery, executeTenantMutation } from '../../src/config/tenantDatabase';
import { withDemoTenant } from '../helpers/tenantContext';
import { getAvailableSlot } from '../helpers/slots';
import type { RowDataPacket } from 'mysql2/promise';

const skipDb = process.env.CI_SKIP_DB === 'true';

(skipDb ? describe.skip : describe)('membresia puntos', () => {
  it('calcularPuntos 1 por cada $100', () => {
    expect(calcularPuntos(8000)).toBe(80);
    expect(calcularPuntos(50)).toBe(0);
  });

  it('COMPLETADO acumula beneficios de fidelidad', async () => {
    const { fechaInicio } = await getAvailableSlot([1]);
    await withDemoTenant(async () => {
      const existing = await executeTenantQuery<(RowDataPacket & { id: number })[]>(
        `SELECT id FROM programas_fidelidad WHERE activo = 1 AND tipo = 'PUNTOS' LIMIT 1`
      );
      if (!existing[0]) {
        await executeTenantMutation(
          `INSERT INTO programas_fidelidad (nombre, tipo, configuracion_json, activo)
           VALUES ('Test puntos', 'PUNTOS', ?, 1)`,
          [JSON.stringify({ puntosCadaMonto: 100 })]
        );
      }

      const telefono = `11${Date.now().toString().slice(-8)}`;
      const res = await crearReserva({
        servicioIds: [1],
        fechaInicio,
        cliente: { nombre: 'Membresia Test', telefono },
      });

      if (res.estado !== 'CONFIRMADO') return;

      await patchEstado(res.turnoId, 'COMPLETADO', { rol: 'GERENTE' });

      const turno = await import('../../src/repositories/tenant/turnoRepository').then((m) =>
        m.findById(res.turnoId)
      );
      if (!turno) return;

      const rows = await executeTenantQuery<(RowDataPacket & { total: number })[]>(
        `SELECT COALESCE(SUM(cantidad), 0) AS total
         FROM movimientos_beneficios
         WHERE cliente_id = ? AND turno_id = ? AND tipo = 'PUNTOS'`,
        [turno.cliente_id, res.turnoId]
      );
      expect(Number(rows[0]?.total ?? 0)).toBeGreaterThan(0);
    });
  });
});
