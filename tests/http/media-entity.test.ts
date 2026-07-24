import { api, DEMO_TENANT, loginPanel, tenantHeaders } from '../helpers/http';

const skipDb = process.env.CI_SKIP_DB === 'true';

(skipDb ? describe.skip : describe)('media de entidades', () => {
  it('requiere autenticación y rol gerente', async () => {
    await api()
      .post('/api/tenant/media/producto/1')
      .set(tenantHeaders(DEMO_TENANT))
      .attach('file', Buffer.from('not-an-image'), 'foto.png')
      .expect(401);
  });

  it('rechaza MIME inválido antes de procesar contenido', async () => {
    const auth = await loginPanel();
    const response = await api()
      .post('/api/tenant/media/producto/1')
      .set(tenantHeaders(DEMO_TENANT, auth.token))
      .attach('file', Buffer.from('not-an-image'), {
        filename: 'foto.txt',
        contentType: 'text/plain',
      })
      .expect(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('no expone entidades inexistentes ni IDs inválidos', async () => {
    await api()
      .get('/api/public/asset/producto/2147483647')
      .set(tenantHeaders(DEMO_TENANT))
      .expect(404);
    await api()
      .get('/api/public/asset/producto/../1')
      .set(tenantHeaders(DEMO_TENANT))
      .expect(404);
  });
});
