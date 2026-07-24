import { z } from 'zod';

export const plantillaParamsSchema = z.object({
  tipo: z.enum(['confirmacion', 'recordatorio_24h', 'recordatorio_2h', 'cancelacion']),
  canal: z.enum(['whatsapp', 'email']),
});

export const updatePlantillaSchema = z.object({
  cuerpo: z.string().min(1).max(10000),
});

export const updateNotificationFeaturesSchema = z.object({
  recordatorio24h: z.boolean().optional(),
  recordatorioSecundarioActivo: z.boolean().optional(),
  recordatorio2h: z.boolean().optional(),
  recordatorioSecundarioMinutos: z.number().int().min(60).max(10080).nullish(),
}).refine(
  (value) =>
    value.recordatorioSecundarioActivo === undefined ||
    value.recordatorio2h === undefined ||
    value.recordatorioSecundarioActivo === value.recordatorio2h,
  { message: 'Los aliases de recordatorio secundario no pueden contradecirse' }
);

export const turnoIdParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});
