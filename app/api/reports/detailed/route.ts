import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// ── GET /api/reports/detailed ────────────────────────────────
// Devuelve datos completos para la pantalla de Reportes:
//   - Ventas diarias del período (para gráfica de línea/área)
//   - Ventas por categoría de producto (para gráfica de pastel)
//   - Ventas por sucursal (para gráfica de barras, solo ADMIN)
//   - Top 10 productos más vendidos
//   - Comparativa de ingresos vs costos (margen de utilidad)
// Acceso: ADMIN y SELLER (seller solo ve su sucursal)
export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const { role, branchId: userBranchId } = session.user;

    // Filtros de la URL
    const branchIdParam = req.nextUrl.searchParams.get("branchId");
    const branchIdFilter = role === "SELLER" ? userBranchId! : branchIdParam || undefined;

    const period = req.nextUrl.searchParams.get("period") || "month"; // week | month | year

    // ── Calcular rango de fechas según el período ────────────
    const now = new Date();
    let startDate: Date;
    let groupByDays: number; // Cada cuántos días agrupar (para no saturar la gráfica)

    switch (period) {
      case "week":
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        groupByDays = 1;
        break;
      case "year":
        startDate = new Date(now.getFullYear(), 0, 1);
        groupByDays = 30;
        break;
      default: // month
        startDate = new Date(now.getFullYear(), now.getMonth(), 1);
        groupByDays = 1;
    }

    const branchFilter = branchIdFilter ? { branchId: branchIdFilter } : {};

    // ── Ejecutar queries en paralelo ──────────────────────────
    const [
      allSales,
      saleItemsWithProducts,
      salesByBranchRaw,
    ] = await Promise.all([

      // Todas las ventas del período (para gráfica temporal)
      prisma.sale.findMany({
        where: { ...branchFilter, createdAt: { gte: startDate } },
        select: { id: true, total: true, createdAt: true, branchId: true },
        orderBy: { createdAt: "asc" },
      }),

      // Todos los ítems vendidos con su producto (para categorías y top productos)
      prisma.saleItem.findMany({
        where: {
          sale: { ...branchFilter, createdAt: { gte: startDate } },
        },
        select: {
          quantity: true,
          subtotal: true,
          unitPrice: true,
          product: {
            select: {
              id: true,
              genericName: true,
              commercialName: true,
              category: true,
              unit: true,
              purchasePrice: true,
            },
          },
        },
      }),

      // Ventas por sucursal (solo relevante para ADMIN)
      role === "ADMIN"
        ? prisma.sale.groupBy({
            by: ["branchId"],
            where: { createdAt: { gte: startDate } },
            _sum: { total: true },
            _count: { id: true },
          })
        : Promise.resolve([]),
    ]);

    // ── 1. Serie temporal de ventas (agrupado por día) ────────
    const salesByDayMap = new Map<string, { total: number; count: number }>();
    for (const sale of allSales) {
      const dateKey = sale.createdAt.toISOString().split("T")[0];
      const existing = salesByDayMap.get(dateKey) ?? { total: 0, count: 0 };
      existing.total += Number(sale.total);
      existing.count += 1;
      salesByDayMap.set(dateKey, existing);
    }

    const salesTimeline = Array.from(salesByDayMap.entries())
      .map(([date, data]) => ({ date, total: data.total, count: data.count }))
      .sort((a, b) => a.date.localeCompare(b.date));

    // ── 2. Ventas por categoría ───────────────────────────────
    const categoryMap = new Map<string, { total: number; quantity: number }>();
    for (const item of saleItemsWithProducts) {
      const cat = item.product.category;
      const existing = categoryMap.get(cat) ?? { total: 0, quantity: 0 };
      existing.total    += Number(item.subtotal);
      existing.quantity += item.quantity;
      categoryMap.set(cat, existing);
    }

    const salesByCategory = Array.from(categoryMap.entries())
      .map(([category, data]) => ({ category, total: data.total, quantity: data.quantity }))
      .sort((a, b) => b.total - a.total);

    // ── 3. Top 10 productos más vendidos ──────────────────────
    const productMap = new Map<string, {
      name: string; commercialName: string | null; unit: string;
      quantity: number; total: number;
    }>();

    for (const item of saleItemsWithProducts) {
      const key = item.product.id;
      const existing = productMap.get(key) ?? {
        name: item.product.genericName,
        commercialName: item.product.commercialName,
        unit: item.product.unit,
        quantity: 0, total: 0,
      };
      existing.quantity += item.quantity;
      existing.total    += Number(item.subtotal);
      productMap.set(key, existing);
    }

    const topProducts = Array.from(productMap.values())
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 10);

    // ── 4. Margen de utilidad (ingresos vs costos) ────────────
    let totalRevenue = 0;
    let totalCost    = 0;
    for (const item of saleItemsWithProducts) {
      totalRevenue += Number(item.subtotal);
      // Si no hay precio de compra registrado, asumimos 50% del precio de venta
      const cost = item.product.purchasePrice
        ? Number(item.product.purchasePrice) * item.quantity
        : Number(item.unitPrice) * item.quantity * 0.5;
      totalCost += cost;
    }

    const profitMargin = totalRevenue > 0
      ? ((totalRevenue - totalCost) / totalRevenue) * 100
      : 0;

    // ── 5. Ventas por sucursal con nombres (solo ADMIN) ───────
    let salesByBranch: { branchId: string; branchName: string; total: number; count: number }[] = [];

    if (role === "ADMIN" && salesByBranchRaw.length > 0) {
      const branchIds = salesByBranchRaw.map((s) => s.branchId);
      const branches = await prisma.branch.findMany({
        where:  { id: { in: branchIds } },
        select: { id: true, name: true },
      });

      salesByBranch = salesByBranchRaw.map((s) => ({
        branchId:   s.branchId,
        branchName: branches.find((b) => b.id === s.branchId)?.name ?? "—",
        total:      Number(s._sum.total ?? 0),
        count:      s._count.id,
      }));
    }

    // ── Respuesta final ───────────────────────────────────────
    return NextResponse.json({
      period,
      salesTimeline,
      salesByCategory,
      topProducts,
      salesByBranch,
      summary: {
        totalRevenue,
        totalCost,
        totalProfit: totalRevenue - totalCost,
        profitMargin,
        totalSales: allSales.length,
        totalUnitsSold: saleItemsWithProducts.reduce((s, i) => s + i.quantity, 0),
      },
    });
  } catch (error) {
    console.error("Error GET /api/reports/detailed:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}