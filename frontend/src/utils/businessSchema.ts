import { z } from 'zod';

const PHONE_PATTERN = /^[0-9+\-\s()]{7,25}$/;

export const businessFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Ingresa el nombre comercial (mínimo 2 caracteres).')
    .max(120, 'El nombre no puede superar 120 caracteres.'),
  category: z
    .string()
    .trim()
    .min(2, 'Selecciona o escribe una categoría.')
    .max(80, 'La categoría no puede superar 80 caracteres.'),
  address: z
    .string()
    .trim()
    .max(200, 'La dirección no puede superar 200 caracteres.'),
  phone: z
    .string()
    .trim()
    .refine(
      (value) => value === '' || PHONE_PATTERN.test(value),
      'Ingresa un teléfono válido (ej. 310 555 1234).',
    ),
  description: z
    .string()
    .trim()
    .max(1000, 'La descripción no puede superar 1000 caracteres.'),
  latitude: z
    .number({ error: 'Ingresa una latitud numérica válida.' })
    .min(-90, 'La latitud debe estar entre -90 y 90.')
    .max(90, 'La latitud debe estar entre -90 y 90.'),
  longitude: z
    .number({ error: 'Ingresa una longitud numérica válida.' })
    .min(-180, 'La longitud debe estar entre -180 y 180.')
    .max(180, 'La longitud debe estar entre -180 y 180.'),
  locationSource: z.enum(['gps', 'manual', 'imported']),
  status: z.enum(['pending', 'visited', 'verified', 'to_verify']),
});

export type BusinessFormValues = z.infer<typeof businessFormSchema>;
