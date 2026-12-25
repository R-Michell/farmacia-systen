import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const updateSupplierSchema = z.object({
  name:    z.string().min(2).max(100).optional(),
  contact: z.string().max(100).optional(),
  phone:   z.string().max(20).optional(),
  email:   z.string().email().optional(),
  address: z.string().max(200).optional(),
});

// ── PUT /api/suppliers/[id] ──────────────────────────────────
// Actualiza los datos de un proveedor existente.
// Acceso: solo ADMIN
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // En Next.js 16, params es una Promise y debe esperarse
    const { id } = await params;

    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    if (session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "No tienes permisos" }, { status: 403 });
    }

    const body = await req.json();

    const validation = updateSupplierSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "Datos inválidos", details: validation.error.flatten() },
        { status: 400 }
      );
    }

    const supplier = await prisma.supplier.update({
      where: { id },
      data:  validation.data,
    });

    return NextResponse.json(supplier);
  } catch (error) {
    console.error("Error PUT /api/suppliers/[id]:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}

// ── DELETE /api/suppliers/[id] ───────────────────────────────
// Elimina un proveedor del sistema.
// Acceso: solo ADMIN
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // En Next.js 16, params es una Promise y debe esperarse
    const { id } = await params;

    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    if (session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "No tienes permisos" }, { status: 403 });
    }

    // Verificar que el proveedor no tenga órdenes de compra asociadas
    const ordersCount = await prisma.purchaseOrder.count({
      where: { supplierId: id },
    });

    if (ordersCount > 0) {
      return NextResponse.json(
        {
          error: `No se puede eliminar. El proveedor tiene ${ordersCount} orden(es) de compra registradas.`,
        },
        { status: 400 }
      );
    }

    await prisma.supplier.delete({
      where: { id },
    });

    return NextResponse.json({
      message: "Proveedor eliminado correctamente",
    });
  } catch (error) {
    console.error("Error DELETE /api/suppliers/[id]:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}