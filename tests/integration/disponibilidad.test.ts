import { getDisponibilidad } from '../../src/services/disponibilidadService';
import { withDemoTenant } from '../helpers/tenantContext';
import { getAvailableSlot } from '../helpers/slots';

const skipDb = process.env.CI_SKIP_DB === 'true';

function addDays(base: Date, days: number): string {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function nextSunday(): string {
  const d = new Date();
  const day = d.getDay();
  const delta = day === 0 ? 7 : 7 - day;
  return addDays(d, delta);
}

(skipDb ? describe.skip : describe)('disponibilidadService', () => {
  it('retorna slots dentro del horario operativo', async () => {
    const { fechaInicio, fecha } = await getAvailableSlot([1]);
    await withDemoTenant(async () => {
      const slots = await getDisponibilidad({
        fecha,
        servicioIds: [1],
      });
      expect(slots.length).toBeGreaterThan(0);
      const first = slots.find((s) => s.fechaInicio === fechaInicio) ?? slots[0];
      expect(first.profesionalId).toBeTruthy();
      expect(new Date(first.fechaInicio).getHours()).toBeGreaterThanOrEqual(9);
    });
  });

  it('excluye slots que no entran antes del cierre (duración larga)', async () => {
    const { fecha } = await getAvailableSlot([3]);
    await withDemoTenant(async () => {
      const slots = await getDisponibilidad({
        fecha,
        servicioIds: [3],
      });
      for (const slot of slots) {
        const end = new Date(slot.fechaFin);
        expect(end.getHours()).toBeLessThanOrEqual(19);
      }
    });
  });

  it('retorna vacío para domingo sin horario', async () => {
    await withDemoTenant(async () => {
      const slots = await getDisponibilidad({
        fecha: nextSunday(),
        servicioIds: [1],
      });
      expect(slots).toHaveLength(0);
    });
  });
});
