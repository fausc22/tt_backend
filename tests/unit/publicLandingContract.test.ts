import { getLanding } from '../../src/controllers/public/landingController';
import * as landingRepo from '../../src/repositories/tenant/landingRepository';

jest.mock('../../src/repositories/tenant/landingRepository');

describe('landing pública DTO', () => {
  it('mapea ubicaciones y reseñas sin snake_case', async () => {
    (landingRepo.list as jest.Mock).mockResolvedValue([]);
    (landingRepo.listLocations as jest.Mock).mockResolvedValue([
      {
        id: 1,
        nombre: 'Centro',
        direccion: 'Calle 1',
        lat: '-34.60',
        lng: '-58.40',
        telefono: null,
        horarios_texto: 'Lun a vie',
        es_principal: 1,
        orden: 2,
      },
    ]);
    (landingRepo.listPublishedReviews as jest.Mock).mockResolvedValue([
      {
        id: 2,
        puntuacion: 5,
        comentario: 'Excelente',
        respuesta_local: 'Gracias',
        cliente_nombre: 'Ana',
        profesional_nombre: 'Luis',
        created_at: new Date('2026-07-23T12:00:00.000Z'),
      },
    ]);
    const json = jest.fn();
    const next = jest.fn();

    await getLanding({} as never, { json } as never, next);

    expect(next).not.toHaveBeenCalled();
    const data = json.mock.calls[0][0].data;
    expect(data.locations[0]).toEqual(expect.objectContaining({
      horariosTexto: 'Lun a vie',
      esPrincipal: true,
    }));
    expect(data.reviews[0]).toEqual(expect.objectContaining({
      clienteNombre: 'Ana',
      respuestaLocal: 'Gracias',
    }));
    expect(JSON.stringify(data)).not.toMatch(
      /horarios_texto|es_principal|cliente_nombre|respuesta_local|created_at/
    );
  });
});
