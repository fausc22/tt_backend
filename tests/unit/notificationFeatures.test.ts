import { runWithTenantContext } from '../../src/context/tenantContext';
import {
  getNotificationFeatures,
  updateNotificationFeatures,
} from '../../src/services/notificacionPanelService';
import { updateNotificationFeaturesSchema } from '../../src/validations/tenant/notificacion';
import * as tenantRepo from '../../src/repositories/admin/tenantRepository';

jest.mock('../../src/repositories/admin/tenantRepository', () => ({
  findTenantBySlug: jest.fn(),
  updateTenant: jest.fn(),
}));

const context = {
  tenantId: 7,
  tenantSlug: 'demo',
  tenantDbName: 'tuturno_demo',
};

describe('contrato de recordatorios', () => {
  it('acepta secundario desactivado sin minutos', async () => {
    const input = updateNotificationFeaturesSchema.parse({
      recordatorio24h: true,
      recordatorioSecundarioActivo: false,
      recordatorioSecundarioMinutos: null,
    });
    (tenantRepo.findTenantBySlug as jest.Mock).mockResolvedValue({
      id: 7,
      config_json: { features: { recordatorio_2h: true, recordatorio_secundario_minutos: 120 } },
    });

    const result = await runWithTenantContext(context, () => updateNotificationFeatures(input));
    expect(result).toEqual({
      recordatorio24h: true,
      recordatorioSecundarioActivo: false,
      recordatorioSecundarioMinutos: undefined,
    });
    expect(tenantRepo.updateTenant).toHaveBeenCalledWith(
      7,
      expect.objectContaining({
        config_json: expect.objectContaining({
          features: expect.objectContaining({ recordatorio_2h: false }),
        }),
      })
    );
  });

  it.each([120, 2880])('traduce preset %i al feature legado', async (minutes) => {
    (tenantRepo.findTenantBySlug as jest.Mock).mockResolvedValue({
      id: 7,
      config_json: { features: {} },
    });
    const input = updateNotificationFeaturesSchema.parse({
      recordatorioSecundarioActivo: true,
      recordatorioSecundarioMinutos: minutes,
    });
    const result = await runWithTenantContext(context, () => updateNotificationFeatures(input));
    expect(result.recordatorioSecundarioActivo).toBe(true);
    expect(result.recordatorioSecundarioMinutos).toBe(minutes);
    expect(tenantRepo.updateTenant).toHaveBeenLastCalledWith(
      7,
      expect.objectContaining({
        config_json: expect.objectContaining({
          features: expect.objectContaining({
            recordatorio_2h: true,
            recordatorio_secundario_minutos: minutes,
          }),
        }),
      })
    );
  });

  it('lee el contrato público sin exponer recordatorio2h', async () => {
    const result = await runWithTenantContext(
      { ...context, config: { features: { recordatorio_2h: true, recordatorio_secundario_minutos: 120 } } },
      getNotificationFeatures
    );
    expect(result).toEqual({
      recordatorio24h: true,
      recordatorioSecundarioActivo: true,
      recordatorioSecundarioMinutos: 120,
    });
    expect(result).not.toHaveProperty('recordatorio2h');
  });
});
