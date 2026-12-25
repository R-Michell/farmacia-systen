import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { updateUserSchema } from "@/lib/validations/user";
import bcrypt from "bcryptjs";

// ── PUT /api/users/[id] ──────────────────────────────────────
// Actualiza los datos de un usuario existente.
// Si viene una contraseña nueva, la hashea antes de guardarla.
// Acceso: solo ADMIN
export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    if (session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "No tienes permisos" }, { status: 403 });
    }

    const body = await req.json();

    // Validar con el schema de actualización
    const validation = updateUserSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "Datos inválidos", details: validation.error.flatten() },
        { status: 400 }
      );
    }

    const { password, ...rest } = validation.data;

    // Si viene contraseña nueva, hashearla antes de guardar
    const dataToUpdate = password
      ? { ...rest, passwordHash: await bcrypt.hash(password, 12) }
      : rest;

    const user = await prisma.user.update({
      where: { id: params.id },
      data:  dataToUpdate,
      select: {
        id:       true,
        name:     true,
        email:    true,
        role:     true,
        isActive: true,
        branch: {
          select: { id: true, name: true },
        },
      },
    });

    return NextResponse.json(user);
  } catch (error) {
    console.error("Error PUT /api/users/[id]:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}

// ── DELETE /api/users/[id] ───────────────────────────────────
// Desactiva un usuario (soft delete).
// No se puede eliminar un usuario que tiene ventas registradas.
// Acceso: solo ADMIN
export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    if (session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "No tienes permisos" }, { status: 403 });
    }

    // Evitar que el admin se desactive a sí mismo
    if (params.id === session.user.id) {
      return NextResponse.json(
        { error: "No puedes desactivar tu propio usuario" },
        { status: 400 }
      );
    }

    // Soft delete: desactivar en lugar de eliminar
    const user = await prisma.user.update({
      where: { id: params.id },
      data:  { isActive: false },
    });

    return NextResponse.json({
      message: "Usuario desactivado correctamente",
      user,
    });
  } catch (error) {
    console.error("Error DELETE /api/users/[id]:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}