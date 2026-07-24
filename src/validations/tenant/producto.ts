import { z } from 'zod';

export const productoIdParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const createProductoSchema = z.object({
  nombre: z.string().min(2).max(255),
  descripcion: z.string().max(2000).nullable().optional(),
  fotoPath: z.string().max(500).nullable().optional(),
  categoria: z.string().max(100).nullable().optional(),
  sku: z.string().max(100).nullable().optional(),
  precio: z.number().positive(),
  costo: z.number().min(0).nullable().optional(),
  stockActual: z.number().int().min(0).optional(),
  stockMinimo: z.number().int().min(0).optional(),
  disponibleOnline: z.boolean().optional(),
  orden: z.number().int().min(0).optional(),
});

export const updateProductoSchema = createProductoSchema.partial().extend({
  activo: z.number().int().min(0).max(1).optional(),
});
