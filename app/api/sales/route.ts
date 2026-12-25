import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createSaleSchema } from "@/lib/validations/sale";

// ── GET /api/sales ───────────────────────────────────────────
// Devuelve el historial de ventas.
// - SELLER: solo ve las ventas de su sucursal
// - ADMIN: ve todas o filtra por sucursal con ?branchId=xxx
// Acepta filtros: ?branchId=xxx &startDate=yyyy-mm-dd &endDate=yyyy-mm-dd
export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const { role, branchId: userBranchId } = session.user;

    // Leer filtros de la URL
    const branchIdParam = req.nextUrl.searchParams.get("branchId");
    const startDate     = req.nextUrl.searchParams.get("startDate");
    const endDate       = req.nextUrl.searchParams.get("endDate");

    // Determinar filtro de sucursal según rol
    const branchIdFilter =
      role === "SELLER"
        ? userBranchId!
        : branchIdParam || undefined;

    const sales = await prisma.sale.findMany({
      where: {
        ...(branchIdFilter && { branchId: branchIdFilter }),

        // Filtro de rango de fechas si se proporcionan
        ...(startDate || endDate
          ? {
              createdAt: {
                ...(startDate && { gte: new Date(startDate) }),
                ...(endDate   && { lte: new Date(endDate + "T23:59:59") }),
              },
            }
          : {}),
      },
      include: {
        // Incluir detalle de cada venta
        items: {
          include: {
            product: {
              select: {
                genericName:    true,
                commercialName: true,
                unit:           true,
              },
            },
          },
        },
        // Incluir datos del vendedor y la sucursal
        user: {
          select: { id: true, name: true },
        },
        branch: {
          select: { id: true, name: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(sales);
  } catch (error) {
    console.error("Error GET /api/sales:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}

// ── POST /api/sales ──────────────────────────────────────────
// Registra una venta nueva. Es la operación más crítica del sistema.
// Hace 3 cosas dentro de una transacción atómica:
//   1. Crea la venta y sus ítems
//   2. Descuenta el stock de cada producto vendido
//   3. Registra cada salida en el kardex (InventoryMovement)
// Si cualquier paso falla, TODO se revierte. Nunca queda a medias.
// Acceso: ADMIN y SELLER
export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const body = await req.json();

    // Validar los datos de la venta con Zod
    const validation = createSaleSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "Datos inválidos", details: validation.error.flatten() },
        { status: 400 }
      );
    }

    const { items, total, paid, change, cashSessionId, note } = validation.data;

    // Determinar la sucursal: el SELLER usa la suya, el ADMIN debe enviarla
    const branchId = session.user.branchId;
    if (!branchId) {
      return NextResponse.json(
        { error: "No tienes una sucursal asignada" },
        { status: 400 }
      );
    }

    // Verificar que la sesión de caja esté abierta antes de vender
    const cashSession = await prisma.cashSession.findFirst({
      where: {
        id:       cashSessionId,
        branchId: branchId,
        status:   "OPEN",
      },
    });

    if (!cashSession) {
      return NextResponse.json(
        { error: "No hay una sesión de caja abierta en tu sucursal" },
        { status: 400 }
      );
    }

    // Verificar stock disponible para cada producto antes de vender.
    // Así evitamos vender lo que no hay.
    for (const item of items) {
      const inventory = await prisma.inventory.findUnique({
        where: {
          productId_branchId: {
            productId: item.productId,
            branchId:  branchId,
          },
        },
      });

      if (!inventory || inventory.quantity < item.quantity) {
        // Obtener el nombre del producto para el mensaje de error
        const product = await prisma.product.findUnique({
          where: { id: item.productId },
          select: { genericName: true },
        });
        return NextResponse.json(
          {
            error: `Stock insuficiente para "${product?.genericName}". 
                    Disponible: ${inventory?.quantity ?? 0}, 
                    Solicitado: ${item.quantity}`,
          },
          { status: 400 }
        );
      }
    }

    // TRANSACCIÓN ATÓMICA: todo o nada.
    // Si cualquier operación falla, Prisma revierte todas las anteriores.
    const sale = await prisma.$transaction(async (tx) => {

      // PASO 1: Crear la venta con todos sus ítems de detalle
      const newSale = await tx.sale.create({
        data: {
          total,
          paid,
          change,
          note,
          branchId,
          userId:        session.user.id,
          cashSessionId,
          // Crear los ítems anidados en la misma operación
          items: {
            create: items.map((item) => ({
              productId: item.productId,
              quantity:  item.quantity,
              unitPrice: item.unitPrice,
              subtotal:  item.subtotal,
            })),
          },
        },
        include: { items: true },
      });

      // PASO 2 y 3: Para cada producto vendido, descontar stock y registrar kardex
      for (const item of items) {
        // Descontar la cantidad vendida del inventario de la sucursal
        await tx.inventory.update({
          where: {
            productId_branchId: {
              productId: item.productId,
              branchId:  branchId,
            },
          },
          data: {
            quantity: { decrement: item.quantity }, // Resta la cantidad vendida
          },
        });

        // Registrar el movimiento de salida en el kardex
        await tx.inventoryMovement.create({
          data: {
            type:      "OUT",       // Tipo: salida por venta
            quantity:  item.quantity,
            note:      `Venta #${newSale.id}`,
            productId: item.productId,
            branchId:  branchId,
            userId:    session.user.id,
          },
        });
      }

      return newSale;
    });

    return NextResponse.json(sale, { status: 201 });
  } catch (error) {
    console.error("Error POST /api/sales:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}