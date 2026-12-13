import { z } from 'zod';

function validateOptionalCoord(
  value: string,
  min: number,
  max: number,
): boolean {
  const trimmed = value.trim();
  if (trimmed === '') {
    return true;
  }
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) && parsed >= min && parsed <= max;
}

export const visitFormSchema = z.object({
  visitedAtLocal: z
    .string()
    .trim()
    .min(1, 'Selecciona la fecha y hora de la visita.'),
  latitude: z
    .string()
    .refine(
      (value) => validateOptionalCoord(value, -90, 90),
      'La latitud debe ser un número entre -90 y 90.',
    ),
  longitude: z
    .string()
    .refine(
      (value) => validateOptionalCoord(value, -180, 180),
      'La longitud debe ser un número entre -180 y 180.',
    ),
  notes: z
    .string()
    .trim()
    .min(3, 'Escribe una breve observación de la visita (mínimo 3 caracteres).')
    .max(2000, 'Las observaciones no pueden superar 2000 caracteres.'),
  markBusinessVisited: z.boolean(),
});

export type VisitFormValues = z.infer<typeof visitFormSchema>;
