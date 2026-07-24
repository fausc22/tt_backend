import { crearReserva } from '../../src/services/reservaPublicaService';
import { withDemoTenant } from '../helpers/tenantContext';
import { getAvailableSlot } from '../helpers/slots';
import { api, DEMO_TENANT, loginPanel, tenantHeaders } from '../helpers/http';

const skipDb = process.env.CI_SKIP_DB === 'true';

(skipDb ? describe.skip : describe)('HTTP checkout de ventas', () => {
  it('exige autenticación en la URL canónica', async () => {
    await api()
      .post('/api/tenant/ventas/turnos/1/checkout')
      .set(tenantHeaders(DEMO_TENANT))
      .send({ pagos: [{ medio: 'EFECTIVO', monto: 1 }] })
      .expect(401);
  });

  it('cobra con pagos divididos, valida total y es idempotente', async () => {
    const { fechaInicio } = await getAvailableSlot([1]);
    const reserva = await withDemoTenant(() =>
      crearReserva({
        servicioIds: [1],
        fechaInicio,
        cliente: { nombre: 'Checkout HTTP', telefono: `11${Date.now().toString().slice(-8)}` },
      })
    );
    const auth = await loginPanel();
    const headers = tenantHeaders(DEMO_TENANT, auth.token);
    const url = `/api/tenant/ventas/turnos/${reserva.turnoId}/checkout`;

    const mismatch = await api()
      .post(url)
      .set(headers)
      .send({ pagos: [{ medio: 'EFECTIVO', monto: reserva.precioTotal - 1 }] })
      .expect(400);
    expect(mismatch.body.error.code).toBe('PAYMENT_MISMATCH');

    const firstAmount = Number((reserva.precioTotal / 2).toFixed(2));
    const secondAmount = Number((reserva.precioTotal - firstAmount).toFixed(2));
    const body = {
      pagos: [
        { medio: 'EFECTIVO', monto: firstAmount },
        { medio: 'TRANSFERENCIA', monto: secondAmount, referencia: 'test-split' },
      ],
    };
    const first = await api().post(url).set(headers).send(body).expect(200);
    expect(first.body.data).toEqual(expect.objectContaining({
      total: reserva.precioTotal,
      estado: 'COBRADA',
      alreadyProcessed: false,
    }));

    const repeated = await api().post(url).set(headers).send(body).expect(200);
    expect(repeated.body.data).toEqual(expect.objectContaining({
      ventaId: first.body.data.ventaId,
      alreadyProcessed: true,
    }));

    const listed = await api().get('/api/tenant/ventas').set(headers).expect(200);
    const sale = listed.body.data.find((item: { id: number }) => item.id === first.body.data.ventaId);
    expect(sale).toEqual(expect.objectContaining({
      turnoId: reserva.turnoId,
      total: reserva.precioTotal,
      estado: 'COBRADA',
      mediosPago: ['EFECTIVO', 'TRANSFERENCIA'],
    }));
    expect(Object.keys(sale).some((key) => key.includes('_'))).toBe(false);
  });
});
