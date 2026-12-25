import { z } from "zod";

// Schema de validación para crear un producto nuevo.
// Zod verifica que cada campo tenga el tipo y formato correcto
// antes de que el endpoint intente guardarlo en la BD.
export const createProductSchema = z.object({
  genericName: z
    .string()
    .min(2, "El nombre genérico debe tener al menos 2 caracteres")
    .max(100, "El nombre genérico no puede exceder 100 caracteres"),

  commercialName: z
    .string()
    .max(100, "El nombre comercial no puede exceder 100 caracteres")
    .optional(), // No es obligatorio

  category: z
    .string()
    .min(2, "La categoría es requerida"),

  laboratory: z
    .string()
    .max(100)
    .optional(),

  unit: z
    .string()
    .min(2, "La unidad de medida es requerida"),

  salePrice: z
    .number()
    .positive("El precio de venta debe ser mayor a 0"),

  purchasePrice: z
    .number()
    .positive("El precio de compra debe ser mayor a 0")
    .optional(),

  minStock: z
    .number()
    .int("El stock mínimo debe ser un número entero")
    .min(0, "El stock mínimo no puede ser negativo")
    .default(5),

  requiresPrescription: z
    .boolean()
    .default(false),
});

// Schema para actualizar — todos los campos son opcionales.
// Así el frontend puede enviar solo los campos que cambiaron.
export const updateProductSchema = createProductSchema.partial();

// Tipo TypeScript inferido automáticamente desde el schema.
// Lo usamos en el frontend para tipar los formularios.
export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;