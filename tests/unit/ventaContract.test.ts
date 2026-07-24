import { listSales } from '../../src/services/ventaService';
import { executeTenantQuery } from '../../src/config/tenantDatabase';

jest.mock('../../src/config/tenantDatabase', () => ({
  executeTenantQuery: jest.fn(),
  withTenantTransaction: jest.fn(),
}));

describe('ventaService.listSales DTO', () => {
  it('devuelve exclusivamente el contrato camelCase', async () => {
    (executeTenantQuery as jest.Mock).mockResolvedValue([
      {
        id: 10,
        turno_id: 20,
        cliente_id: 30,
        cliente_nombre: 'Ana',
        profesional_id: 40,
        profesional_nombre: 'Luis',
        subtotal: '1000.00',
        descuento: '100.00',
        propina: '50.00',
        total: '950.00',
        estado: 'COBRADA',
        created_at: new Date('2026-07-23T12:00:00.000Z'),
        medios: 'EFECTIVO,TRANSFERENCIA',
      },
    ]);

    const [sale] = await listSales();
    expect(sale).toEqual({
      id: 10,
      turnoId: 20,
      clienteId: 30,
      clienteNombre: 'Ana',
      profesionalId: 40,
      profesionalNombre: 'Luis',
      subtotal: 1000,
      descuento: 100,
      propina: 50,
      total: 950,
      estado: 'COBRADA',
      mediosPago: ['EFECTIVO', 'TRANSFERENCIA'],
      creadoEn: '2026-07-23T12:00:00.000Z',
    });
    expect(Object.keys(sale).some((key) => key.includes('_'))).toBe(false);
  });
});
