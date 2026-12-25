"use client";

// Dashboard principal del sistema.
// ADMIN: ve métricas consolidadas de las 3 sucursales + gráfica de ventas.
// SELLER: ve métricas de su sucursal + alertas de stock y vencimiento.

import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import { ReportData } from "@/types";
import {
  XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, BarChart, Bar
} from "recharts";

export default function DashboardPage() {
  const { data: session } = useSession();
  const [data,    setData]    = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState("");

  // Cargar datos del dashboard desde la API de reportes
  useEffect(() => {
    async function fetchData() {
      try {
        const res = await fetch("/api/reports");
        if (!res.ok) throw new Error("Error al cargar datos");
        const json = await res.json();
        setData(json);
      } catch {
        setError("No se pudieron cargar los datos del dashboard");
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  // Formatear número como moneda boliviana
  const formatBs = (n: number) =>
    `Bs. ${n.toLocaleString("es-BO", { minimumFractionDigits: 2 })}`;

  // Datos para el gráfico de ventas por sucursal
  const branchChartData = data?.salesByBranch.map((b) => ({
    name:   b.branch?.name?.replace("Farmacia ", "") ?? "—",
    ventas: Number(b._sum.total ?? 0),
    count:  b._count.id,
  })) ?? [];

  if (loading) {
    return (
      <>
        <style>{dashStyles}</style>
        <div className="dash-loading">
          <div className="dash-spinner" />
          <p>Cargando dashboard...</p>
        </div>
      </>
    );
  }

  if (error) {
    return (
      <>
        <style>{dashStyles}</style>
        <div className="dash-error">
          <span>⚠</span>
          <p>{error}</p>
        </div>
      </>
    );
  }

  return (
    <>
      <style>{dashStyles}</style>

      {/* Encabezado */}
      <div className="dash-header">
        <div>
          <h1 className="dash-title">
            Buen día, {session?.user?.name?.split(" ")[0]} 👋
          </h1>
          <p className="dash-subtitle">
            {session?.user?.role === "ADMIN"
              ? "Vista consolidada de las 3 sucursales"
              : "Resumen de tu sucursal"}
          </p>
        </div>
        <div className="dash-date">
          {new Date().toLocaleDateString("es-BO", {
            weekday: "long", day: "numeric",
            month: "long",   year: "numeric",
          })}
        </div>
      </div>

      {/* ── Tarjetas de métricas ── */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-card-top">
            <span className="stat-label">Ventas hoy</span>
            <span className="stat-icon" style={{ background: "rgba(13,115,119,0.1)", color: "#0D7377" }}>⊞</span>
          </div>
          <div className="stat-value">{formatBs(data?.sales.today.total ?? 0)}</div>
          <div className="stat-meta">{data?.sales.today.count ?? 0} transacciones</div>
        </div>

        <div className="stat-card">
          <div className="stat-card-top">
            <span className="stat-label">Esta semana</span>
            <span className="stat-icon" style={{ background: "rgba(10,147,150,0.1)", color: "#0A9396" }}>◎</span>
          </div>
          <div className="stat-value">{formatBs(data?.sales.week.total ?? 0)}</div>
          <div className="stat-meta">{data?.sales.week.count ?? 0} transacciones</div>
        </div>

        <div className="stat-card">
          <div className="stat-card-top">
            <span className="stat-label">Este mes</span>
            <span className="stat-icon" style={{ background: "rgba(20,255,236,0.1)", color: "#0D7377" }}>▣</span>
          </div>
          <div className="stat-value">{formatBs(data?.sales.month.total ?? 0)}</div>
          <div className="stat-meta">{data?.sales.month.count ?? 0} transacciones</div>
        </div>

        <div className="stat-card accent">
          <div className="stat-card-top">
            <span className="stat-label" style={{ color: "rgba(255,255,255,0.7)" }}>Alertas activas</span>
            <span className="stat-icon" style={{ background: "rgba(255,255,255,0.15)", color: "#fff" }}>⚠</span>
          </div>
          <div className="stat-value" style={{ color: "#fff" }}>
            {(data?.alerts.lowStock.length ?? 0) + (data?.alerts.expiring.length ?? 0)}
          </div>
          <div className="stat-meta" style={{ color: "rgba(255,255,255,0.6)" }}>
            {data?.alerts.lowStock.length ?? 0} stock bajo ·{" "}
            {data?.alerts.expiring.length ?? 0} por vencer
          </div>
        </div>
      </div>

      {/* ── Fila central: gráfica + alertas ── */}
      <div className="dash-row">

        {/* Gráfica de ventas por sucursal (solo ADMIN) */}
        {session?.user?.role === "ADMIN" && (
          <div className="dash-card chart-card">
            <div className="card-header">
              <h2 className="card-title">Ventas por sucursal este mes</h2>
            </div>
            {branchChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={branchChartData} barSize={40}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: "#94A3B8" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "#94A3B8" }} axisLine={false} tickLine={false}
                    tickFormatter={(v) => `Bs.${v}`} />
                  <Tooltip
                    formatter={(v) => [`Bs. ${Number(v).toFixed(2)}`, "Ventas"]}
                    contentStyle={{ borderRadius: "8px", border: "1px solid #E2E8F0", fontSize: "12px" }}
                  />
                  <Bar dataKey="ventas" fill="#0D7377" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="empty-state">Sin ventas registradas este mes</div>
            )}
          </div>
        )}

        {/* Alertas de stock bajo */}
        <div className="dash-card alerts-card">
          <div className="card-header">
            <h2 className="card-title">⚠ Alertas de inventario</h2>
            <span className="card-badge warn">
              {(data?.alerts.lowStock.length ?? 0) + (data?.alerts.expiring.length ?? 0)}
            </span>
          </div>

          <div className="alerts-list">
            {/* Stock bajo */}
            {data?.alerts.lowStock.slice(0, 4).map((item) => (
              <div key={item.id} className="alert-item">
                <div className="alert-dot red" />
                <div className="alert-info">
                  <span className="alert-name">{item.product.genericName}</span>
                  <span className="alert-meta">{item.branch.name}</span>
                </div>
                <span className="alert-value red">
                  {item.quantity} {item.product.unit}
                </span>
              </div>
            ))}

            {/* Próximos a vencer */}
            {data?.alerts.expiring.slice(0, 4).map((item) => (
              <div key={item.id + "-exp"} className="alert-item">
                <div className="alert-dot orange" />
                <div className="alert-info">
                  <span className="alert-name">{item.product.genericName}</span>
                  <span className="alert-meta">
                    Vence: {new Date(item.expiryDate!).toLocaleDateString("es-BO")}
                  </span>
                </div>
                <span className="alert-value orange">
                  {item.branch.name}
                </span>
              </div>
            ))}

            {/* Sin alertas */}
            {(data?.alerts.lowStock.length ?? 0) === 0 &&
             (data?.alerts.expiring.length ?? 0) === 0 && (
              <div className="empty-state">✓ Sin alertas activas</div>
            )}
          </div>
        </div>
      </div>

      {/* ── Ventas recientes ── */}
      <div className="dash-card" style={{ marginTop: "1rem" }}>
        <div className="card-header">
          <h2 className="card-title">Ventas recientes</h2>
        </div>

        {data?.recentSales && data.recentSales.length > 0 ? (
          <table className="dash-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Vendedor</th>
                {session?.user?.role === "ADMIN" && <th>Sucursal</th>}
                <th>Productos</th>
                <th>Total</th>
                <th>Fecha</th>
              </tr>
            </thead>
            <tbody>
              {data.recentSales.map((sale) => (
                <tr key={sale.id}>
                  <td className="mono">#{sale.id.slice(-6).toUpperCase()}</td>
                  <td>{sale.user.name}</td>
                  {session?.user?.role === "ADMIN" && <td>{sale.branch.name}</td>}
                  <td>{sale.items.reduce((s, i) => s + i.quantity, 0)} items</td>
                  <td className="bold-teal">{formatBs(Number(sale.total))}</td>
                  <td className="muted">
                    {new Date(sale.createdAt).toLocaleDateString("es-BO")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="empty-state">Sin ventas registradas aún</div>
        )}
      </div>
    </>
  );
}

// ── Estilos del dashboard ────────────────────────────────────
const dashStyles = `
  @import url('https://fonts.googleapis.com/css2?family=Sora:wght@400;500;600;700&family=DM+Sans:wght@300;400;500&display=swap');

  :root {
    --teal:       #0D7377;
    --teal-mid:   #0A9396;
    --teal-light: #14FFEC;
    --dark:       #0A0F1E;
    --white:      #F8FAFB;
    --silver:     #E2E8F0;
    --text-muted: #94A3B8;
    --font-head:  'Sora', sans-serif;
    --font-body:  'DM Sans', sans-serif;
  }

  /* Encabezado */
  .dash-header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    margin-bottom: 1.5rem;
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  .dash-title {
    font-family: var(--font-head);
    font-size: 1.4rem;
    font-weight: 700;
    color: var(--dark);
    letter-spacing: -0.03em;
    margin-bottom: 0.2rem;
  }

  .dash-subtitle {
    font-size: 0.82rem;
    color: var(--text-muted);
  }

  .dash-date {
    font-size: 0.78rem;
    color: var(--text-muted);
    text-transform: capitalize;
    padding-top: 4px;
  }

  /* Grid de métricas */
  .stats-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 1rem;
    margin-bottom: 1rem;
  }

  .stat-card {
    background: #fff;
    border-radius: 12px;
    padding: 1.1rem 1.25rem;
    border: 1px solid var(--silver);
    transition: box-shadow 0.2s;
  }

  .stat-card:hover {
    box-shadow: 0 4px 20px rgba(0,0,0,0.07);
  }

  .stat-card.accent {
    background: linear-gradient(135deg, var(--teal) 0%, var(--teal-mid) 100%);
    border-color: transparent;
    box-shadow: 0 4px 20px rgba(13,115,119,0.3);
  }

  .stat-card-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 0.75rem;
  }

  .stat-label {
    font-size: 0.75rem;
    font-weight: 500;
    color: var(--text-muted);
    text-transform: uppercase;
    letter-spacing: 0.06em;
  }

  .stat-icon {
    width: 30px;
    height: 30px;
    border-radius: 8px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 14px;
  }

  .stat-value {
    font-family: var(--font-head);
    font-size: 1.3rem;
    font-weight: 700;
    color: var(--dark);
    letter-spacing: -0.03em;
    margin-bottom: 0.25rem;
  }

  .stat-meta {
    font-size: 0.72rem;
    color: var(--text-muted);
  }

  /* Fila de tarjetas */
  .dash-row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 1rem;
    margin-bottom: 1rem;
  }

  /* Tarjeta genérica */
  .dash-card {
    background: #fff;
    border-radius: 12px;
    padding: 1.25rem;
    border: 1px solid var(--silver);
  }

  .card-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 1rem;
  }

  .card-title {
    font-family: var(--font-head);
    font-size: 0.88rem;
    font-weight: 600;
    color: var(--dark);
    letter-spacing: -0.01em;
  }

  .card-badge {
    font-size: 0.7rem;
    font-weight: 600;
    padding: 2px 8px;
    border-radius: 99px;
  }

  .card-badge.warn {
    background: #FEF3C7;
    color: #B45309;
  }

  /* Lista de alertas */
  .alerts-list { display: flex; flex-direction: column; gap: 8px; }

  .alert-item {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 10px;
    border-radius: 8px;
    background: #F8FAFC;
    border: 1px solid var(--silver);
  }

  .alert-dot {
    width: 8px; height: 8px;
    border-radius: 50%;
    flex-shrink: 0;
  }
  .alert-dot.red    { background: #EF4444; }
  .alert-dot.orange { background: #F59E0B; }

  .alert-info { flex: 1; min-width: 0; }

  .alert-name {
    display: block;
    font-size: 0.8rem;
    font-weight: 500;
    color: var(--dark);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .alert-meta {
    display: block;
    font-size: 0.7rem;
    color: var(--text-muted);
  }

  .alert-value {
    font-size: 0.75rem;
    font-weight: 600;
    white-space: nowrap;
  }
  .alert-value.red    { color: #EF4444; }
  .alert-value.orange { color: #F59E0B; }

  /* Tabla de ventas recientes */
  .dash-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.82rem;
  }

  .dash-table th {
    text-align: left;
    font-size: 0.7rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.07em;
    color: var(--text-muted);
    padding: 0 10px 10px;
    border-bottom: 1px solid var(--silver);
  }

  .dash-table td {
    padding: 10px;
    color: #334155;
    border-bottom: 1px solid #F1F5F9;
  }

  .dash-table tr:last-child td { border-bottom: none; }
  .dash-table tr:hover td { background: #F8FAFC; }

  .mono      { font-family: monospace; font-size: 0.75rem; color: var(--text-muted); }
  .bold-teal { font-weight: 600; color: var(--teal); }
  .muted     { color: var(--text-muted); }

  /* Estado vacío */
  .empty-state {
    text-align: center;
    padding: 2rem;
    color: var(--text-muted);
    font-size: 0.82rem;
  }

  /* Loading */
  .dash-loading {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    height: 60vh;
    gap: 1rem;
    color: var(--text-muted);
    font-size: 0.85rem;
  }

  .dash-spinner {
    width: 32px; height: 32px;
    border: 3px solid var(--silver);
    border-top-color: var(--teal);
    border-radius: 50%;
    animation: spin 0.7s linear infinite;
  }

  @keyframes spin { to { transform: rotate(360deg); } }

  .dash-error {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 1rem;
    background: #FEF2F2;
    border: 1px solid #FECACA;
    border-radius: 10px;
    color: #DC2626;
    font-size: 0.85rem;
  }

  /* Responsive */
  @media (max-width: 1024px) {
    .stats-grid { grid-template-columns: repeat(2, 1fr); }
    .dash-row   { grid-template-columns: 1fr; }
  }
`;