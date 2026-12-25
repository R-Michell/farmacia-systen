"use client";

// Pantalla de Reportes — solo ADMIN.
// Muestra gráficas completas: ventas en el tiempo, por categoría,
// por sucursal, top productos y métricas de utilidad.

import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer,
} from "recharts";

// ── Tipos ────────────────────────────────────────────────────
interface ReportDetailed {
  period: string;
  salesTimeline:   { date: string; total: number; count: number }[];
  salesByCategory: { category: string; total: number; quantity: number }[];
  topProducts:     { name: string; commercialName: string | null; unit: string; quantity: number; total: number }[];
  salesByBranch:   { branchId: string; branchName: string; total: number; count: number }[];
  summary: {
    totalRevenue:   number;
    totalCost:      number;
    totalProfit:    number;
    profitMargin:   number;
    totalSales:     number;
    totalUnitsSold: number;
  };
}

// Colores para las gráficas
const COLORS = ["#0D7377", "#0A9396", "#14FFEC", "#94D2BD", "#E9D8A6", "#EE9B00", "#CA6702", "#BB3E03"];

// Tooltip personalizado — definido FUERA del componente para evitar
// que se recree en cada render, lo que causaría errores de ESLint.
function CustomTooltip({ active, payload, label }: {
  active?: boolean;
  payload?: { value: number; name: string }[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{
      background: "#fff", border: "1px solid #E2E8F0",
      borderRadius: "8px", padding: "10px 14px", fontSize: "12px",
    }}>
      {label && (
        <div style={{ fontWeight: 600, marginBottom: 4, color: "#0A0F1E" }}>{label}</div>
      )}
      {payload.map((p, i) => (
        <div key={i} style={{ color: "#64748B" }}>
          {p.name}: <strong style={{ color: "#0D7377" }}>Bs. {Number(p.value).toFixed(2)}</strong>
        </div>
      ))}
    </div>
  );
}

// ── Componente principal ─────────────────────────────────────
export default function ReportesPage() {
  const { data: session } = useSession();

  // ── Estado ───────────────────────────────────────────────
  const [data,         setData]         = useState<ReportDetailed | null>(null);
  const [loading,      setLoading]      = useState(true);
  const [period,       setPeriod]       = useState("month");
  const [filterBranch, setFilterBranch] = useState("");
  const [error,        setError]        = useState("");

  const branches = [
    { id: "branch-central", name: "Farmacia Central" },
    { id: "branch-norte",   name: "Farmacia Norte"   },
    { id: "branch-sur",     name: "Farmacia Sur"     },
  ];

  // ── Cargar datos ─────────────────────────────────────────
  useEffect(() => {
    let mounted = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams({ period });
        if (filterBranch) params.set("branchId", filterBranch);
        const res = await fetch(`/api/reports/detailed?${params.toString()}`);
        if (res.ok && mounted) {
          setData(await res.json());
        } else {
          if (mounted) setError("Error al cargar los reportes");
        }
      } catch {
        if (mounted) setError("Error de conexión");
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => { mounted = false; };
  }, [period, filterBranch]);

  // ── Helpers ──────────────────────────────────────────────
  const formatBs = (n: number) =>
    `Bs. ${Number(n).toLocaleString("es-BO", { minimumFractionDigits: 2 })}`;

  const formatDate = (dateStr: string) => {
    const [, month, day] = dateStr.split("-");
    return `${day}/${month}`;
  };

  return (
    <>
      <style>{reportStyles}</style>

      {/* Encabezado */}
      <div className="rep-header">
        <div>
          <h1 className="rep-title">Reportes</h1>
          <p className="rep-subtitle">Análisis de ventas e indicadores del negocio</p>
        </div>
      </div>

      {/* ── Filtros ── */}
      <div className="rep-filters">
        <div className="filter-group">
          {[
            { value: "week",  label: "Última semana" },
            { value: "month", label: "Este mes" },
            { value: "year",  label: "Este año" },
          ].map((opt) => (
            <button
              key={opt.value}
              className={`period-btn ${period === opt.value ? "active" : ""}`}
              onClick={() => setPeriod(opt.value)}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {session?.user?.role === "ADMIN" && (
          <select
            className="filter-select"
            value={filterBranch}
            onChange={(e) => setFilterBranch(e.target.value)}
          >
            <option value="">Todas las sucursales</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
        )}
      </div>

      {/* Loading */}
      {loading && (
        <div className="rep-loading">
          <div className="rep-spinner" />
          <p>Calculando reportes...</p>
        </div>
      )}

      {/* Error */}
      {error && !loading && (
        <div className="rep-error">⚠ {error}</div>
      )}

      {/* ── Contenido ── */}
      {data && !loading && (
        <>
          {/* ── Tarjetas de resumen ── */}
          <div className="rep-summary-grid">
            <div className="rep-summary-card accent">
              <span className="rep-summary-label" style={{ color: "rgba(255,255,255,0.7)" }}>
                Ingresos totales
              </span>
              <span className="rep-summary-value" style={{ color: "#fff" }}>
                {formatBs(data.summary.totalRevenue)}
              </span>
            </div>
            <div className="rep-summary-card">
              <span className="rep-summary-label">Utilidad neta</span>
              <span className="rep-summary-value text-teal">
                {formatBs(data.summary.totalProfit)}
              </span>
            </div>
            <div className="rep-summary-card">
              <span className="rep-summary-label">Margen de utilidad</span>
              <span className="rep-summary-value">
                {data.summary.profitMargin.toFixed(1)}%
              </span>
            </div>
            <div className="rep-summary-card">
              <span className="rep-summary-label">Ventas realizadas</span>
              <span className="rep-summary-value">{data.summary.totalSales}</span>
            </div>
            <div className="rep-summary-card">
              <span className="rep-summary-label">Unidades vendidas</span>
              <span className="rep-summary-value">{data.summary.totalUnitsSold}</span>
            </div>
            <div className="rep-summary-card">
              <span className="rep-summary-label">Ticket promedio</span>
              <span className="rep-summary-value">
                {data.summary.totalSales > 0
                  ? formatBs(data.summary.totalRevenue / data.summary.totalSales)
                  : "Bs. 0,00"}
              </span>
            </div>
          </div>

          {/* ── Gráfica 1: Ventas en el tiempo (área) ── */}
          <div className="rep-card">
            <div className="rep-card-header">
              <h2 className="rep-card-title">Evolución de ventas en el período</h2>
              <span className="rep-card-badge">
                {data.salesTimeline.length} días con ventas
              </span>
            </div>
            {data.salesTimeline.length > 0 ? (
              <ResponsiveContainer width="100%" height={220}>
                <AreaChart data={data.salesTimeline}>
                  <defs>
                    <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%"  stopColor="#0D7377" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#0D7377" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                  <XAxis
                    dataKey="date" tickFormatter={formatDate}
                    tick={{ fontSize: 11, fill: "#94A3B8" }}
                    axisLine={false} tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "#94A3B8" }}
                    axisLine={false} tickLine={false}
                    tickFormatter={(v) => `Bs.${v}`}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Area
                    type="monotone" dataKey="total" name="Ventas"
                    stroke="#0D7377" strokeWidth={2.5}
                    fill="url(#colorTotal)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="rep-empty">Sin ventas en este período</div>
            )}
          </div>

          {/* ── Fila: categoría + sucursal ── */}
          <div className="rep-row">

            {/* Gráfica 2: Ventas por categoría (pie) */}
            <div className="rep-card">
              <div className="rep-card-header">
                <h2 className="rep-card-title">Ventas por categoría</h2>
              </div>
              {data.salesByCategory.length > 0 ? (
                <div className="pie-layout">
                  <ResponsiveContainer width="50%" height={200}>
                    <PieChart>
                      <Pie
                        data={data.salesByCategory}
                        dataKey="total" nameKey="category"
                        cx="50%" cy="50%"
                        outerRadius={80} innerRadius={40}
                      >
                        {data.salesByCategory.map((_, idx) => (
                          <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(v) => [`Bs. ${Number(v).toFixed(2)}`, "Total"]}
                        contentStyle={{ borderRadius: "8px", fontSize: "12px" }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pie-legend">
                    {data.salesByCategory.map((cat, idx) => (
                      <div key={cat.category} className="pie-legend-item">
                        <span className="pie-dot" style={{ background: COLORS[idx % COLORS.length] }} />
                        <div>
                          <div className="pie-legend-name">{cat.category}</div>
                          <div className="pie-legend-val">{formatBs(cat.total)}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="rep-empty">Sin datos</div>
              )}
            </div>

            {/* Gráfica 3: Ventas por sucursal (solo ADMIN sin filtro) */}
            {session?.user?.role === "ADMIN" && !filterBranch && (
              <div className="rep-card">
                <div className="rep-card-header">
                  <h2 className="rep-card-title">Ventas por sucursal</h2>
                </div>
                {data.salesByBranch.length > 0 ? (
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart
                      data={data.salesByBranch.map((b) => ({
                        name:  b.branchName.replace("Farmacia ", ""),
                        total: b.total,
                        count: b.count,
                      }))}
                      barSize={48}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 12, fill: "#94A3B8" }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: "#94A3B8" }} axisLine={false} tickLine={false} tickFormatter={(v) => `Bs.${v}`} />
                      <Tooltip
                        formatter={(v) => [`Bs. ${Number(v).toFixed(2)}`, "Ventas"]}
                        contentStyle={{ borderRadius: "8px", fontSize: "12px" }}
                      />
                      <Bar dataKey="total" name="Total" fill="#0D7377" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="rep-empty">Sin ventas registradas</div>
                )}
              </div>
            )}
          </div>

          {/* ── Gráfica 4: Top 10 productos (barras horizontales) ── */}
          <div className="rep-card">
            <div className="rep-card-header">
              <h2 className="rep-card-title">Top 10 productos más vendidos</h2>
              <span className="rep-card-badge">por unidades</span>
            </div>
            {data.topProducts.length > 0 ? (
              <ResponsiveContainer width="100%" height={280}>
                <BarChart
                  data={data.topProducts.map((p) => ({
                    name:     p.name.length > 18 ? p.name.slice(0, 18) + "…" : p.name,
                    cantidad: p.quantity,
                    ingresos: p.total,
                  }))}
                  layout="vertical" margin={{ left: 20 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11, fill: "#94A3B8" }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 11, fill: "#334155" }} axisLine={false} tickLine={false} width={110} />
                  <Tooltip
                    formatter={(v, name) =>
                      name === "cantidad"
                        ? [`${Number(v)} unidades`, "Cantidad"]
                        : [`Bs. ${Number(v).toFixed(2)}`, "Ingresos"]
                    }
                    contentStyle={{ borderRadius: "8px", fontSize: "12px" }}
                  />
                  <Legend
                    formatter={(value) => value === "cantidad" ? "Unidades vendidas" : "Ingresos (Bs.)"}
                    wrapperStyle={{ fontSize: "12px" }}
                  />
                  <Bar dataKey="cantidad" fill="#0D7377" radius={[0, 4, 4, 0]} barSize={10} />
                  <Bar dataKey="ingresos" fill="#14FFEC" radius={[0, 4, 4, 0]} barSize={10} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="rep-empty">Sin datos de productos</div>
            )}
          </div>

          {/* ── Gráfica 5: Ingresos vs Costos vs Utilidad ── */}
          <div className="rep-card">
            <div className="rep-card-header">
              <h2 className="rep-card-title">Ingresos vs Costos vs Utilidad</h2>
              <span className="rep-card-badge">resumen financiero</span>
            </div>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart
                data={[{
                  name:      "Resumen",
                  Ingresos:  data.summary.totalRevenue,
                  Costos:    data.summary.totalCost,
                  Utilidad:  data.summary.totalProfit,
                }]}
                barSize={60}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                <XAxis dataKey="name" hide />
                <YAxis tick={{ fontSize: 11, fill: "#94A3B8" }} axisLine={false} tickLine={false} tickFormatter={(v) => `Bs.${v}`} />
                <Tooltip
                  formatter={(v) => [`Bs. ${Number(v).toFixed(2)}`]}
                  contentStyle={{ borderRadius: "8px", fontSize: "12px" }}
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Bar dataKey="Ingresos" fill="#0D7377" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Costos"   fill="#E2E8F0" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Utilidad" fill="#14FFEC" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>

            <div className="fin-summary">
              <div className="fin-item">
                <span className="fin-dot" style={{ background: "#0D7377" }} />
                <div>
                  <div className="fin-label">Ingresos totales</div>
                  <div className="fin-val">{formatBs(data.summary.totalRevenue)}</div>
                </div>
              </div>
              <div className="fin-item">
                <span className="fin-dot" style={{ background: "#94A3B8" }} />
                <div>
                  <div className="fin-label">Costo estimado</div>
                  <div className="fin-val">{formatBs(data.summary.totalCost)}</div>
                </div>
              </div>
              <div className="fin-item">
                <span className="fin-dot" style={{ background: "#14FFEC" }} />
                <div>
                  <div className="fin-label">Utilidad neta</div>
                  <div className="fin-val text-teal">{formatBs(data.summary.totalProfit)}</div>
                </div>
              </div>
              <div className="fin-item">
                <span className="fin-dot" style={{ background: "#0A9396" }} />
                <div>
                  <div className="fin-label">Margen de utilidad</div>
                  <div className="fin-val">{data.summary.profitMargin.toFixed(1)}%</div>
                </div>
              </div>
            </div>
          </div>

          {/* ── Tabla: top productos ── */}
          <div className="rep-card">
            <div className="rep-card-header">
              <h2 className="rep-card-title">Detalle de productos más vendidos</h2>
            </div>
            <table className="rep-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Medicamento</th>
                  <th>Unidades vendidas</th>
                  <th>Ingresos generados</th>
                </tr>
              </thead>
              <tbody>
                {data.topProducts.map((p, idx) => (
                  <tr key={p.name}>
                    <td className="rank">#{idx + 1}</td>
                    <td>
                      <div className="prod-name">{p.name}</div>
                      {p.commercialName && (
                        <div className="prod-brand">{p.commercialName}</div>
                      )}
                    </td>
                    <td className="qty">{p.quantity} {p.unit}</td>
                    <td className="rev">{formatBs(p.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}

// ── Estilos ──────────────────────────────────────────────────
const reportStyles = `
  @import url('https://fonts.googleapis.com/css2?family=Sora:wght@400;500;600;700&family=DM+Sans:wght@300;400;500&display=swap');

  :root {
    --teal:       #0D7377;
    --teal-mid:   #0A9396;
    --dark:       #0A0F1E;
    --silver:     #E2E8F0;
    --text-muted: #94A3B8;
    --font-head:  'Sora', sans-serif;
    --font-body:  'DM Sans', sans-serif;
  }

  .rep-header { margin-bottom: 1.25rem; }

  .rep-title {
    font-family: var(--font-head);
    font-size: 1.4rem; font-weight: 700;
    color: var(--dark); letter-spacing: -0.03em; margin-bottom: 0.2rem;
  }

  .rep-subtitle { font-size: 0.82rem; color: var(--text-muted); }

  .rep-filters {
    display: flex; align-items: center;
    gap: 0.75rem; margin-bottom: 1.25rem; flex-wrap: wrap;
  }

  .filter-group { display: flex; gap: 4px; }

  .period-btn {
    padding: 7px 14px;
    border: 1.5px solid var(--silver); border-radius: 8px;
    background: #fff; color: var(--text-muted);
    font-family: var(--font-body); font-size: 0.8rem;
    cursor: pointer; transition: all 0.15s;
  }

  .period-btn:hover  { border-color: var(--teal); color: var(--teal); }
  .period-btn.active {
    border-color: var(--teal); background: var(--teal);
    color: #fff; font-weight: 500;
  }

  .filter-select {
    padding: 7px 28px 7px 10px;
    border: 1.5px solid var(--silver); border-radius: 8px;
    font-family: var(--font-body); font-size: 0.82rem;
    color: var(--dark); outline: none; background: #fff;
    cursor: pointer; appearance: none;
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%2394A3B8' d='M6 8L1 3h10z'/%3E%3C/svg%3E");
    background-repeat: no-repeat; background-position: right 8px center;
  }

  .rep-summary-grid {
    display: grid; grid-template-columns: repeat(6, 1fr);
    gap: 0.75rem; margin-bottom: 1rem;
  }

  .rep-summary-card {
    background: #fff; border: 1px solid var(--silver);
    border-radius: 12px; padding: 1rem;
    display: flex; flex-direction: column; gap: 6px;
    transition: box-shadow 0.2s;
  }

  .rep-summary-card:hover { box-shadow: 0 4px 16px rgba(0,0,0,0.06); }

  .rep-summary-card.accent {
    background: linear-gradient(135deg, var(--teal), var(--teal-mid));
    border-color: transparent;
    box-shadow: 0 4px 16px rgba(13,115,119,0.25);
  }

  .rep-summary-label {
    font-size: 0.68rem; font-weight: 500;
    text-transform: uppercase; letter-spacing: 0.06em;
    color: var(--text-muted);
  }

  .rep-summary-value {
    font-family: var(--font-head);
    font-size: 1.1rem; font-weight: 700;
    color: var(--dark); letter-spacing: -0.02em;
  }

  .text-teal { color: var(--teal); }

  .rep-card {
    background: #fff; border: 1px solid var(--silver);
    border-radius: 12px; padding: 1.25rem; margin-bottom: 1rem;
  }

  .rep-card-header {
    display: flex; align-items: center;
    justify-content: space-between; margin-bottom: 1rem;
  }

  .rep-card-title {
    font-family: var(--font-head); font-size: 0.9rem;
    font-weight: 600; color: var(--dark);
  }

  .rep-card-badge {
    font-size: 0.7rem; padding: 2px 8px;
    background: rgba(13,115,119,0.08); color: var(--teal);
    border-radius: 99px; font-weight: 500;
  }

  .rep-row {
    display: grid; grid-template-columns: 1fr 1fr;
    gap: 1rem; margin-bottom: 1rem;
  }

  .rep-row .rep-card { margin-bottom: 0; }

  .pie-layout { display: flex; align-items: center; gap: 1rem; }

  .pie-legend {
    flex: 1; display: flex; flex-direction: column; gap: 8px;
    max-height: 200px; overflow-y: auto;
  }

  .pie-legend-item { display: flex; align-items: center; gap: 8px; }
  .pie-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
  .pie-legend-name { font-size: 0.78rem; color: var(--dark); font-weight: 500; }
  .pie-legend-val  { font-size: 0.72rem; color: var(--text-muted); }

  .fin-summary {
    display: grid; grid-template-columns: repeat(4, 1fr);
    gap: 0.75rem; margin-top: 1rem;
    padding-top: 1rem; border-top: 1px solid #F1F5F9;
  }

  .fin-item { display: flex; align-items: flex-start; gap: 10px; }
  .fin-dot  { width: 10px; height: 10px; border-radius: 50%; flex-shrink: 0; margin-top: 3px; }
  .fin-label { font-size: 0.72rem; color: var(--text-muted); margin-bottom: 2px; }
  .fin-val   { font-family: var(--font-head); font-size: 0.9rem; font-weight: 700; color: var(--dark); }

  .rep-table { width: 100%; border-collapse: collapse; font-size: 0.82rem; }

  .rep-table th {
    text-align: left; font-size: 0.7rem; font-weight: 600;
    text-transform: uppercase; letter-spacing: 0.07em;
    color: var(--text-muted); padding: 8px 12px;
    background: #F8FAFC; border-bottom: 1px solid var(--silver);
  }

  .rep-table td {
    padding: 10px 12px; color: #334155;
    border-bottom: 1px solid #F1F5F9;
  }

  .rep-table tr:last-child td { border-bottom: none; }
  .rep-table tr:hover td { background: #F8FAFC; }

  .rank       { font-family: monospace; font-size: 0.75rem; color: var(--text-muted); }
  .prod-name  { font-weight: 500; color: var(--dark); }
  .prod-brand { font-size: 0.72rem; color: var(--text-muted); margin-top: 1px; }
  .qty        { color: #475569; }
  .rev        { font-weight: 600; color: var(--teal); }

  .rep-loading {
    display: flex; flex-direction: column; align-items: center;
    justify-content: center; padding: 4rem; gap: 1rem;
    color: var(--text-muted); font-size: 0.85rem;
  }

  .rep-spinner {
    width: 32px; height: 32px;
    border: 3px solid var(--silver); border-top-color: var(--teal);
    border-radius: 50%; animation: spin 0.7s linear infinite;
  }

  @keyframes spin { to { transform: rotate(360deg); } }

  .rep-error {
    background: #FEF2F2; border: 1px solid #FECACA;
    border-radius: 10px; padding: 12px 16px;
    font-size: 0.85rem; color: #DC2626; margin-bottom: 1rem;
  }

  .rep-empty {
    text-align: center; padding: 2rem;
    font-size: 0.82rem; color: var(--text-muted);
  }

  @media (max-width: 1200px) {
    .rep-summary-grid { grid-template-columns: repeat(3, 1fr); }
    .rep-row          { grid-template-columns: 1fr; }
    .fin-summary      { grid-template-columns: repeat(2, 1fr); }
  }
`;