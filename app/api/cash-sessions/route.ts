import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { openCashSessionSchema } from "@/lib/validations/sale";

// ── GET /api/cash-sessions ───────────────────────────────────
// Devuelve la sesión de caja activa de la sucursal del usuario.
// Si no hay sesión abierta, devuelve null.
// Acceso: ADMIN y SELLER
export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const { role, branchId: userBranchId } = session.user;

    // El ADMIN puede consultar cualquier sucursal con ?branchId=xxx
    // El SELLER solo puede ver su propia sucursal
    const branchIdParam = req.nextUrl.searchParams.get("branchId");
    const branchIdFilter =
      role === "SELLER" ? userBranchId! : branchIdParam || userBranchId!;

    // Buscar la sesión de caja abierta en esa sucursal
    const cashSession = await prisma.cashSession.findFirst({
      where: {
        branchId: branchIdFilter,
        status:   "OPEN",
      },
      include: {
        // Incluir datos del usuario que abrió la caja
        user: {
          select: { id: true, name: true },
        },
        // Incluir todas las ventas hechas en este turno
        // para calcular el total vendido
        sales: {
          select: {
            id:    true,
            total: true,
            createdAt: true,
          },
        },
      },
    });

    // Calcular el total vendido en este turno
    const totalSales = cashSession?.sales.reduce(
      (sum, sale) => sum + Number(sale.total),
      0
    ) ?? 0;

    return NextResponse.json({
      cashSession,
      totalSales, // Total en efectivo esperado en caja
    });
  } catch (error) {
    console.error("Error GET /api/cash-sessions:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}

// ── POST /api/cash-sessions ──────────────────────────────────
// Abre una nueva sesión de caja (inicio de turno).
// Solo puede haber UNA sesión abierta por sucursal a la vez.
// Acceso: ADMIN y SELLER
export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const { branchId } = session.user;
    if (!branchId) {
      return NextResponse.json(
        { error: "No tienes una sucursal asignada" },
        { status: 400 }
      );
    }

    // Validar el monto de apertura
    const body = await req.json();
    const validation = openCashSessionSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "Datos inválidos", details: validation.error.flatten() },
        { status: 400 }
      );
    }

    // Verificar que no haya ya una caja abierta en esta sucursal.
    // No se puede abrir dos turnos al mismo tiempo.
    const existingSession = await prisma.cashSession.findFirst({
      where: { branchId, status: "OPEN" },
    });

    if (existingSession) {
      return NextResponse.json(
        { error: "Ya hay una sesión de caja abierta en esta sucursal" },
        { status: 400 }
      );
    }

    // Crear la nueva sesión de caja
    const cashSession = await prisma.cashSession.create({
      data: {
        openingAmount: validation.data.openingAmount,
        branchId,
        userId: session.user.id,
        status: "OPEN",
      },
      include: {
        user:   { select: { id: true, name: true } },
        branch: { select: { id: true, name: true } },
      },
    });

    return NextResponse.json(cashSession, { status: 201 });
  } catch (error) {
    console.error("Error POST /api/cash-sessions:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}