import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { closeCashSessionSchema } from "@/lib/validations/sale";

// ── PUT /api/cash-sessions/[id]/close ───────────────────────
// Cierra una sesión de caja (fin de turno).
// Calcula automáticamente el total esperado y la diferencia
// entre lo esperado y lo que el vendedor dice tener en caja.
// Acceso: ADMIN y SELLER
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    // Validar el monto de cierre que envía el vendedor
    const body = await req.json();
    const validation = closeCashSessionSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "Datos inválidos", details: validation.error.flatten() },
        { status: 400 }
      );
    }

    // Buscar la sesión de caja que se quiere cerrar
    const cashSession = await prisma.cashSession.findUnique({
      where: { id },
      include: {
        // Traer todas las ventas del turno para calcular el total
        sales: { select: { total: true } },
      },
    });

    if (!cashSession) {
      return NextResponse.json(
        { error: "Sesión de caja no encontrada" },
        { status: 404 }
      );
    }

    // Verificar que la sesión esté abierta
    if (cashSession.status === "CLOSED") {
      return NextResponse.json(
        { error: "Esta sesión de caja ya fue cerrada" },
        { status: 400 }
      );
    }

    // Verificar que el usuario pertenezca a la misma sucursal
    if (
      session.user.role === "SELLER" &&
      cashSession.branchId !== session.user.branchId
    ) {
      return NextResponse.json(
        { error: "No tienes permisos para cerrar esta caja" },
        { status: 403 }
      );
    }

    // Calcular el total de ventas del turno
    const totalSales = cashSession.sales.reduce(
      (sum, sale) => sum + Number(sale.total),
      0
    );

    // Total esperado = monto de apertura + total de ventas del turno
    const expectedAmount = Number(cashSession.openingAmount) + totalSales;

    // Diferencia = lo que hay físicamente - lo que debería haber
    // Positivo = sobrante, Negativo = faltante
    const difference = validation.data.closingAmount - expectedAmount;

    // Cerrar la sesión de caja con todos los datos del cuadre
    const closedSession = await prisma.cashSession.update({
      where: { id },
      data: {
        status:        "CLOSED",
        closingAmount: validation.data.closingAmount,
        closedAt:      new Date(),
      },
    });

    // Devolver el resumen completo del cierre de caja
    return NextResponse.json({
      cashSession:    closedSession,
      summary: {
        openingAmount:  Number(cashSession.openingAmount),
        totalSales,             // Total vendido en el turno
        expectedAmount,         // Lo que debería haber en caja
        closingAmount:  validation.data.closingAmount, // Lo que hay físicamente
        difference,             // Diferencia (sobrante o faltante)
      },
    });
  } catch (error) {
    console.error("Error PUT /api/cash-sessions/[id]/close:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}