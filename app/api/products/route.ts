import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createProductSchema } from "@/lib/validations/product";

// ── GET /api/products ────────────────────────────────────────
// Devuelve la lista de productos activos.
// Acepta un parámetro de búsqueda opcional: ?search=paracetamol
// Acceso: ADMIN y SELLER
export async function GET(req: NextRequest) {
  try {
    // Verificar que el usuario tenga sesión activa
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json(
        { error: "No autorizado" },
        { status: 401 }
      );
    }

    // Leer el parámetro de búsqueda de la URL si viene
    const search = req.nextUrl.searchParams.get("search") || "";

    // Buscar productos activos que coincidan con el texto de búsqueda.
    // La búsqueda es insensible a mayúsculas (mode: "insensitive")
    // y busca tanto en nombre genérico como en nombre comercial.
    const products = await prisma.product.findMany({
      where: {
        isActive: true,
        OR: search
          ? [
              { genericName:    { contains: search, mode: "insensitive" } },
              { commercialName: { contains: search, mode: "insensitive" } },
            ]
          : undefined,
      },
      orderBy: { genericName: "asc" },
    });

    return NextResponse.json(products);
  } catch (error) {
    console.error("Error GET /api/products:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}

// ── POST /api/products ───────────────────────────────────────
// Crea un producto nuevo en el catálogo global.
// Acceso: solo ADMIN
export async function POST(req: NextRequest) {
  try {
    // Verificar sesión
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json(
        { error: "No autorizado" },
        { status: 401 }
      );
    }

    // Solo el administrador puede crear productos
    if (session.user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "No tienes permisos para realizar esta acción" },
        { status: 403 }
      );
    }

    // Leer el cuerpo de la petición
    const body = await req.json();

    // Validar los datos con Zod antes de tocar la BD.
    // Si algún campo es inválido, Zod lanza un error con el detalle.
    const validation = createProductSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "Datos inválidos", details: validation.error.flatten() },
        { status: 400 }
      );
    }

    // Crear el producto en la BD
    const product = await prisma.product.create({
      data: validation.data,
    });

    return NextResponse.json(product, { status: 201 });
  } catch (error) {
    console.error("Error POST /api/products:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}