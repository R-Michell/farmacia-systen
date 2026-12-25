import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Decimal } from "@prisma/client/runtime/library";


// ── GET /api/reports ─────────────────────────────────────────
// Devuelve todos los datos necesarios para el dashboard:
//   - Total de ventas del día, semana y mes
//   - Productos más vendidos
//   - Alertas de stock bajo y vencimiento
//   - Resumen por sucursal (solo ADMIN)
// Acceso: ADMIN y SELLER
export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const { role, branchId: userBranchId } = session.user;

    // El ADMIN puede filtrar por sucursal o ver todo
    const branchIdParam = req.nextUrl.searchParams.get("branchId");
    const branchIdFilter =
      role === "SELLER"
        ? userBranchId!
        : branchIdParam || undefined;

    // ── Fechas de referencia ─────────────────────────────────
    const now = new Date();

    // Inicio del día actual (medianoche)
    const startOfDay = new Date(now);
    startOfDay.setHours(0, 0, 0, 0);

    // Inicio de la semana actual (lunes)
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay() + 1);
    startOfWeek.setHours(0, 0, 0, 0);

    // Inicio del mes actual
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    // Fecha límite para alertas de vencimiento (30 días)
    const expiryLimit = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    // Filtro base de sucursal reutilizable en todas las queries
    const branchFilter = branchIdFilter
      ? { branchId: branchIdFilter }
      : {};

    // ── Ejecutar todas las queries en paralelo ───────────────
    // Promise.all ejecuta todas al mismo tiempo en lugar de
    // una por una, lo que reduce el tiempo de respuesta.
    const [
      salesToday,
      salesWeek,
      salesMonth,
      topProducts,
      lowStockItems,
      expiringItems,
      salesByBranch,
      recentSales,
    ] = await Promise.all([

      // Total vendido hoy
      prisma.sale.aggregate({
        where: { ...branchFilter, createdAt: { gte: startOfDay } },
        _sum:  { total: true },
        _count: { id: true },
      }),

      // Total vendido esta semana
      prisma.sale.aggregate({
        where: { ...branchFilter, createdAt: { gte: startOfWeek } },
        _sum:  { total: true },
        _count: { id: true },
      }),

      // Total vendido este mes
      prisma.sale.aggregate({
        where: { ...branchFilter, createdAt: { gte: startOfMonth } },
        _sum:  { total: true },
        _count: { id: true },
      }),

      // Top 10 productos más vendidos este mes
      prisma.saleItem.groupBy({
        by:     ["productId"],
        where: {
          sale: {
            ...branchFilter,
            createdAt: { gte: startOfMonth },
          },
        },
        _sum:    { quantity: true, subtotal: true },
        orderBy: { _sum: { quantity: "desc" } },
        take:    10,
      }),

      // Productos con stock bajo
      // Prisma no soporta comparación entre columnas directamente,
      // así que traemos todos y filtramos en JS más abajo
      prisma.inventory.findMany({
        where: { ...branchFilter },
        include: {
          product: {
            select: {
              genericName:    true,
              commercialName: true,
              minStock:       true,
              unit:           true,
            },
          },
          branch: { select: { name: true } },
        },
      }),

      // Productos próximos a vencer en los próximos 30 días
      prisma.inventory.findMany({
        where: {
          ...branchFilter,
          expiryDate: {
            lte: expiryLimit,
            gte: now, // Que no estén ya vencidos
          },
          quantity: { gt: 0 }, // Solo si hay stock
        },
        include: {
          product: {
            select: {
              genericName:    true,
              commercialName: true,
              unit:           true,
            },
          },
          branch: { select: { name: true } },
        },
        orderBy: { expiryDate: "asc" }, // Los más próximos primero
      }),

      // Ventas por sucursal este mes (solo para ADMIN)
      role === "ADMIN"
        ? prisma.sale.groupBy({
            by:     ["branchId"],
            where:  { createdAt: { gte: startOfMonth } },
            _sum:   { total: true },
            _count: { id: true },
          })
        : Promise.resolve([]),

      // Últimas 5 ventas para mostrar en el dashboard
      prisma.sale.findMany({
        where:   branchFilter,
        take:    5,
        orderBy: { createdAt: "desc" },
        include: {
          user:   { select: { name: true } },
          branch: { select: { name: true } },
          items:  { select: { quantity: true } },
        },
      }),
    ]);

    // ── Post-procesamiento ───────────────────────────────────

    // Filtrar stock bajo en JS (quantity <= minStock del producto)
    const lowStockFiltered = lowStockItems.filter(
      (item) => item.quantity <= item.product.minStock
    );

    // Obtener nombres de los productos del top 10
    const topProductIds = topProducts.map((p) => p.productId);
    const topProductDetails = await prisma.product.findMany({
      where:  { id: { in: topProductIds } },
      select: { id: true, genericName: true, commercialName: true, unit: true },
    });

    // Combinar los datos del top con los nombres de productos
    const topProductsWithNames = topProducts.map((tp) => ({
      ...tp,
      product: topProductDetails.find((p) => p.id === tp.productId),
    }));

    // Obtener nombres de sucursales para el resumen por branch
    let salesByBranchWithNames: {
     branchId: string;
     _sum:     { total: Decimal | null };
     _count:   { id: number };
     branch:   { id: string; name: string } | undefined;
    }[] = [];

    if (salesByBranch.length > 0) {
      const branchIds = salesByBranch.map((s) => s.branchId);
      const branches  = await prisma.branch.findMany({
        where:  { id: { in: branchIds } },
        select: { id: true, name: true },
      });

      // Combinar cada registro de ventas con el nombre de su sucursal
      salesByBranchWithNames = salesByBranch.map((s) => ({
        ...s,
        branch: branches.find((b) => b.id === s.branchId),
      }));
    }

    // ── Respuesta final ──────────────────────────────────────
    return NextResponse.json({
      // Métricas de ventas por período
      sales: {
        today: {
          total: Number(salesToday._sum.total ?? 0),
          count: salesToday._count.id,
        },
        week: {
          total: Number(salesWeek._sum.total ?? 0),
          count: salesWeek._count.id,
        },
        month: {
          total: Number(salesMonth._sum.total ?? 0),
          count: salesMonth._count.id,
        },
      },

      // Top 10 productos más vendidos del mes
      topProducts: topProductsWithNames,

      // Alertas de stock bajo y vencimiento
      alerts: {
        lowStock: lowStockFiltered,
        expiring: expiringItems,
      },

      // Resumen de ventas por sucursal (solo ADMIN)
      salesByBranch: salesByBranchWithNames,

      // Últimas 5 ventas registradas
      recentSales,
    });
  } catch (error) {
    console.error("Error GET /api/reports:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}