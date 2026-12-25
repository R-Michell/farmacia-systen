import { z } from "zod";

// Schema para cada línea de producto dentro de una venta
const saleItemSchema = z.object({
  productId: z.string().min(1, "El producto es requerido"),

  quantity: z
    .number()
    .int("La cantidad debe ser un número entero")
    .positive("La cantidad debe ser mayor a 0"),

  unitPrice: z
    .number()
    .positive("El precio unitario debe ser mayor a 0"),

  subtotal: z
    .number()
    .positive("El subtotal debe ser mayor a 0"),
});

// Schema para registrar una venta completa
export const createSaleSchema = z.object({
  // Lista de productos vendidos — debe tener al menos 1
  items: z
    .array(saleItemSchema)
    .min(1, "La venta debe tener al menos un producto"),

  total: z
    .number()
    .positive("El total debe ser mayor a 0"),

  paid: z
    .number()
    .positive("El monto pagado debe ser mayor a 0"),

  change: z
    .number()
    .min(0, "El vuelto no puede ser negativo"),

  cashSessionId: z
    .string()
    .min(1, "Debe haber una sesión de caja activa"),

  note: z
    .string()
    .max(200)
    .optional(), // Nota opcional (ej: número de receta)
});

// Schema para abrir una sesión de caja
export const openCashSessionSchema = z.object({
  openingAmount: z
    .number()
    .min(0, "El monto inicial no puede ser negativo"),
});

// Schema para cerrar una sesión de caja
export const closeCashSessionSchema = z.object({
  closingAmount: z
    .number()
    .min(0, "El monto de cierre no puede ser negativo"),
});

export type CreateSaleInput    = z.infer<typeof createSaleSchema>;
export type OpenCashSessionInput  = z.infer<typeof openCashSessionSchema>;
export type CloseCashSessionInput = z.infer<typeof closeCashSessionSchema>;