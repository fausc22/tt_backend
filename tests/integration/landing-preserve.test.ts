import * as landingRepo from '../../src/repositories/tenant/landingRepository';
import { withDemoTenant } from '../helpers/tenantContext';

const skipDb = process.env.CI_SKIP_DB === 'true';

(skipDb ? describe.skip : describe)('editor de landing', () => {
  it('preserva contenido_json al editar sólo el orden', async () => {
    await withDemoTenant(async () => {
      const clave = `test-preserve-${Date.now()}`;
      const id = await landingRepo.upsert({
        clave,
        tipo: 'HERO',
        titulo: 'Original',
        variante: 'default',
        contenido_json: { texto: 'No borrar', unknownKey: 7 },
        activa: 1,
        orden: 10,
      });
      try {
        await landingRepo.upsert({
          clave,
          tipo: 'HERO',
          titulo: 'Original',
          variante: 'default',
          activa: 1,
          orden: 99,
        });
        const edited = await landingRepo.findByClave(clave);
        expect(edited?.orden).toBe(99);
        expect(edited?.contenido_json).toEqual({ texto: 'No borrar', unknownKey: 7 });
      } finally {
        await landingRepo.remove(id);
      }
    });
  });
});
