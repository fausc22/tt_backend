import * as catalog from '../../src/services/publicCatalogService';
import * as productoRepo from '../../src/repositories/tenant/productoRepository';
import * as servicioRepo from '../../src/repositories/tenant/servicioRepository';
import * as profesionalRepo from '../../src/repositories/tenant/profesionalRepository';

jest.mock('../../src/repositories/tenant/productoRepository');
jest.mock('../../src/repositories/tenant/servicioRepository');
jest.mock('../../src/repositories/tenant/profesionalRepository');

describe('catálogo público DTO', () => {
  it('expone productos, servicios y profesionales en camelCase', async () => {
    (productoRepo.listActivosConStock as jest.Mock).mockResolvedValue([{
      id: 1, nombre: 'Pomada', descripcion: null, foto_path: 'producto.webp',
      categoria: 'Styling', precio: '100', stock_actual: 4, orden: 1,
    }]);
    (servicioRepo.listActivos as jest.Mock).mockResolvedValue([{
      id: 2, nombre: 'Corte', descripcion: null, foto_path: 'servicio.webp',
      categoria_nombre: 'Cabello', duracion_minutos: 30, precio: '200',
      destacado: 1, orden: 1,
    }]);
    (profesionalRepo.listActivos as jest.Mock).mockResolvedValue([{
      id: 3, nombre: 'Luis', especialidad: 'Barbero', bio: 'Bio',
      foto_path: 'profesional.webp', color_agenda: '#112233',
      servicio_ids: [2], orden: 1,
    }]);

    const [products, services, professionals] = await Promise.all([
      catalog.listProductos(), catalog.listServicios(), catalog.listProfesionales(),
    ]);
    expect(products.productos[0]).toEqual(expect.objectContaining({
      fotoPath: 'producto.webp', stockActual: 4,
    }));
    expect(services.categorias[0].servicios[0]).toEqual(expect.objectContaining({
      fotoPath: 'servicio.webp', destacado: true,
    }));
    expect(professionals.profesionales[0]).toEqual(expect.objectContaining({
      bio: 'Bio', colorAgenda: '#112233',
    }));
    expect(JSON.stringify({ products, services, professionals })).not.toMatch(
      /foto_path|stock_actual|color_agenda|servicio_ids|duracion_minutos/
    );
  });
});
