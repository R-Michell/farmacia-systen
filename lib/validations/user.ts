import { z } from "zod";
import { Role } from "@prisma/client";

// Schema para crear un usuario nuevo
export const createUserSchema = z.object({
  name: z
    .string()
    .min(2, "El nombre debe tener al menos 2 caracteres")
    .max(100),

  email: z
    .string()
    .email("El email no tiene un formato válido"),

  password: z
    .string()
    .min(6, "La contraseña debe tener al menos 6 caracteres")
    .max(50),

  role: z.nativeEnum(Role, {
    error: "El rol debe ser ADMIN o SELLER",
  }),

  // branchId es obligatorio solo si el rol es SELLER.
  // La validación cruzada se hace con .refine() abajo.
  branchId: z
    .string()
    .optional(),
}).refine(
  // Si el rol es SELLER, debe tener una sucursal asignada
  (data) => data.role === "ADMIN" || !!data.branchId,
  {
    message: "El vendedor debe tener una sucursal asignada",
    path: ["branchId"],
  }
);

// Schema para actualizar usuario — sin contraseña obligatoria
export const updateUserSchema = z.object({
  name:     z.string().min(2).max(100).optional(),
  email:    z.string().email().optional(),
  role:     z.nativeEnum(Role).optional(),
  branchId: z.string().optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(6).max(50).optional(),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;