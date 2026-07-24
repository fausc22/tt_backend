import { z } from 'zod';

const contentScalar = z.union([z.string().max(2000), z.number(), z.boolean(), z.null()]);
const contentObject = z.record(contentScalar);
const safeContent = z.record(
  z.union([
    contentScalar,
    z.array(z.union([z.string().max(500), z.number(), contentObject])).max(50),
  ])
);

export const landingSectionSchema = z.object({
  clave: z.string().trim().regex(/^[a-z0-9-]+$/).max(100),
  tipo: z.enum([
    'HERO',
    'SERVICIOS',
    'PRODUCTOS',
    'PROFESIONALES',
    'NOSOTROS',
    'GALERIA',
    'INSTAGRAM',
    'RESENAS',
    'UBICACIONES',
    'CTA_RESERVA',
  ]),
  titulo: z.string().trim().max(255).nullable().optional(),
  variante: z.string().trim().max(50).default('default'),
  contenido: safeContent.optional(),
  activa: z.boolean().default(true),
  orden: z.number().int().min(0).max(1000),
});

export const locationSchema = z.object({
  id: z.number().int().positive().optional(),
  nombre: z.string().trim().min(2).max(150),
  direccion: z.string().trim().min(5).max(500),
  lat: z.number().min(-90).max(90).nullable().optional(),
  lng: z.number().min(-180).max(180).nullable().optional(),
  telefono: z.string().trim().max(50).nullable().optional(),
  horariosTexto: z.string().trim().max(500).nullable().optional(),
  esPrincipal: z.boolean().optional(),
  activa: z.boolean().optional(),
  orden: z.number().int().min(0).max(1000).optional(),
});
