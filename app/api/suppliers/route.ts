import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

// Schema de validación para proveedores.
// Lo definimos aquí directamente porque es simple
// y no se reutiliza en otros archivos.
const supplierSchema = z.object({
  name:    z.string().min(2, "El nombre es requerido").max(100),
  contact: z.string().max(100).optional(),
  phone:   z.string().max(20).optional(),
  email:   z.string().email("Email inválido").optional(),
  address: z.string().max(200).optional(),
});

const updateSupplierSchema = supplierSchema.partial();

// ── GET /api/suppliers ───────────────────────────────────────
// Devuelve la lista de todos los proveedores.
// Acceso: ADMIN y SELLER (el vendedor puede consultar proveedores)
export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const suppliers = await prisma.supplier.findMany({
      orderBy: { name: "asc" },
    });

    return NextResponse.json(suppliers);
  } catch (error) {
    console.error("Error GET /api/suppliers:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}

// ── POST /api/suppliers ──────────────────────────────────────
// Crea un proveedor nuevo.
// Acceso: solo ADMIN
export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    if (session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "No tienes permisos" }, { status: 403 });
    }

    const body = await req.json();

    const validation = supplierSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "Datos inválidos", details: validation.error.flatten() },
        { status: 400 }
      );
    }

    const supplier = await prisma.supplier.create({
      data: validation.data,
    });

    return NextResponse.json(supplier, { status: 201 });
  } catch (error) {
    console.error("Error POST /api/suppliers:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}