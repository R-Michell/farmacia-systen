import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// ── GET /api/inventory ───────────────────────────────────────
// Devuelve el inventario (stock) de productos.
// - Si el usuario es SELLER: devuelve solo el stock de su sucursal
// - Si el usuario es ADMIN: devuelve el stock de todas las sucursales
// Acepta filtro opcional: ?branchId=xxx para filtrar por sucursal (solo ADMIN)
export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const { role, branchId: userBranchId } = session.user;

    // Si es SELLER, forzamos que solo vea su propia sucursal.
    // Si es ADMIN, puede filtrar por cualquier sucursal o ver todas.
    const branchIdParam = req.nextUrl.searchParams.get("branchId");
    const branchIdFilter =
      role === "SELLER"
        ? userBranchId!          // SELLER: siempre su sucursal
        : branchIdParam || undefined; // ADMIN: la que pida o todas

    // Obtener el parámetro de alerta de vencimiento
    // ?expiringDays=30 devuelve productos que vencen en los próximos 30 días
    const expiringDays = req.nextUrl.searchParams.get("expiringDays");

    // Calcular la fecha límite para alertas de vencimiento
    const expiryDateFilter = expiringDays
      ? new Date(Date.now() + parseInt(expiringDays) * 24 * 60 * 60 * 1000)
      : undefined;

    const inventory = await prisma.inventory.findMany({
      where: {
        // Filtrar por sucursal si aplica
        ...(branchIdFilter && { branchId: branchIdFilter }),

        // Filtrar por productos próximos a vencer si se pidió
        ...(expiryDateFilter && {
          expiryDate: { lte: expiryDateFilter },
        }),
      },
      include: {
        // Incluir datos del producto y de la sucursal en la respuesta
        product: {
          select: {
            id:                  true,
            genericName:         true,
            commercialName:      true,
            category:            true,
            unit:                true,
            salePrice:           true,
            minStock:            true,
            requiresPrescription: true,
          },
        },
        branch: {
          select: {
            id:   true,
            name: true,
          },
        },
      },
      orderBy: { product: { genericName: "asc" } },
    });

    // Agregar campo calculado "lowStock" para alertas de stock bajo.
    // Es más eficiente calcularlo aquí que en el frontend.
    const inventoryWithAlerts = inventory.map((item) => ({
      ...item,
      lowStock: item.quantity <= item.product.minStock,
    }));

    return NextResponse.json(inventoryWithAlerts);
  } catch (error) {
    console.error("Error GET /api/inventory:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}

// ── PUT /api/inventory ───────────────────────────────────────
// Ajusta manualmente el stock de un producto en una sucursal.
// Registra el movimiento en el kardex (InventoryMovement).
// Acceso: solo ADMIN
export async function PUT(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    if (session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "No tienes permisos" }, { status: 403 });
    }

    const body = await req.json();
    const { productId, branchId, quantity, note } = body;

    // Validar que vengan los campos requeridos
    if (!productId || !branchId || quantity === undefined) {
      return NextResponse.json(
        { error: "productId, branchId y quantity son requeridos" },
        { status: 400 }
      );
    }

    // Usamos una transacción para garantizar que ambas operaciones
    // (actualizar stock + registrar movimiento) ocurran juntas o ninguna.
    const [updatedInventory, movement] = await prisma.$transaction([

      // 1. Actualizar el stock en la tabla inventory
      prisma.inventory.update({
        where: { productId_branchId: { productId, branchId } },
        data: { quantity },
      }),

      // 2. Registrar el ajuste en el kardex para trazabilidad
      prisma.inventoryMovement.create({
        data: {
          type:      "ADJUSTMENT",
          quantity,
          note:      note || "Ajuste manual de stock",
          productId,
          branchId,
          userId:    session.user.id,
        },
      }),
    ]);

    return NextResponse.json({ updatedInventory, movement });
  } catch (error) {
    console.error("Error PUT /api/inventory:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}