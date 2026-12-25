"use client";

// Pantalla de Historial de Ventas.
// ADMIN: ve todas las ventas con filtros por sucursal y fecha.
// SELLER: ve solo las ventas de su sucursal.

import { useSession } from "next-auth/react";
import { useEffect, useState, useMemo } from "react";

// Tipo para cada venta del historial
interface SaleRecord {
  id:        string;
  total:     number;
  paid:      number;
  change:    number;
  note:      string | null;
  createdAt: string;
  user:   { id: string; name: string };
  branch: { id: string; name: string };
  items: {
    quantity:  number;
    unitPrice: number;
    subtotal:  number;
    product: {
      genericName:    string;
      commercialName: string | null;
      unit:           string;
    };
  }[];
}

export default function VentasPage() {
  const { data: session } = useSession();
  const isAdmin = session?.user?.role === "ADMIN";

  // ── Estado ───────────────────────────────────────────────
  const [sales,         setSales]         = useState<SaleRecord[]>([]);
  const [loading,       setLoading]       = useState(true);
  const [filterBranch,  setFilterBranch]  = useState("");
  const [filterDate,    setFilterDate]    = useState("today");
  const [customStart,   setCustomStart]   = useState("");
  const [customEnd,     setCustomEnd]     = useState("");
  const [selectedSale,  setSelectedSale]  = useState<SaleRecord | null>(null);

  const branches = [
    { id: "branch-central", name: "Farmacia Central" },
    { id: "branch-norte",   name: "Farmacia Norte"   },
    { id: "branch-sur",     name: "Farmacia Sur"     },
  ];

  // ── Calcular fechas según el filtro seleccionado ─────────
  const { startDate, endDate } = useMemo(() => {
    const now   = new Date();
    const today = now.toISOString().split("T")[0];

    switch (filterDate) {
      case "today":
        return { startDate: today, endDate: today };
      case "week": {
        const start = new Date(now);
        start.setDate(now.getDate() - 7);
        return { startDate: start.toISOString().split("T")[0], endDate: today };
      }
      case "month": {
        const start = new Date(now.getFullYear(), now.getMonth(), 1);
        return { startDate: start.toISOString().split("T")[0], endDate: today };
      }
      case "custom":
        return { startDate: customStart, endDate: customEnd };
      default:
        return { startDate: "", endDate: "" };
    }
  }, [filterDate, customStart, customEnd]);

  // ── Cargar ventas ────────────────────────────────────────
  useEffect(() => {
    let mounted = true;
    async function load() {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (filterBranch) params.set("branchId", filterBranch);
        if (startDate)    params.set("startDate", startDate);
        if (endDate)      params.set("endDate", endDate);

        const res = await fetch(`/api/sales?${params.toString()}`);
        if (res.ok && mounted) setSales(await res.json());
      } finally {
        if (mounted) setLoading(false);
      }
    }
    // No cargar si es rango personalizado sin fechas
    if (filterDate === "custom" && (!customStart || !customEnd)) {
      setTimeout(() => { if (mounted) setLoading(false); }, 0);
      return;
    }
    load();;
    return () => { mounted = false; };
  }, [filterBranch, startDate, endDate, filterDate, customStart, customEnd]);

  // ── Totales del período ──────────────────────────────────
  const totalAmount = sales.reduce((s, v) => s + Number(v.total), 0);
  const totalItems  = sales.reduce((s, v) =>
    s + v.items.reduce((si, i) => si + i.quantity, 0), 0
  );

  const formatBs = (n: number) =>
    `Bs. ${Number(n).toLocaleString("es-BO", { minimumFractionDigits: 2 })}`;

  const formatDateTime = (str: string) =>
    new Date(str).toLocaleString("es-BO", {
      day: "2-digit", month: "2-digit", year: "numeric",
      hour: "2-digit", minute: "2-digit",
    });

  return (
    <>
      <style>{ventasStyles}</style>

      {/* Encabezado */}
      <div className="ventas-header">
        <div>
          <h1 className="ventas-title">Ventas</h1>
          <p className="ventas-subtitle">
            {isAdmin ? "Historial de todas las sucursales" : "Historial de tu sucursal"}
          </p>
        </div>
      </div>

      {/* ── Filtros ── */}
      <div className="ventas-filters">
        {/* Período */}
        <div className="filter-group">
          {[
            { value: "today", label: "Hoy" },
            { value: "week",  label: "7 días" },
            { value: "month", label: "Este mes" },
            { value: "all",   label: "Todo" },
            { value: "custom",label: "Personalizado" },
          ].map((opt) => (
            <button
              key={opt.value}
              className={`period-btn ${filterDate === opt.value ? "active" : ""}`}
              onClick={() => setFilterDate(opt.value)}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Rango personalizado */}
        {filterDate === "custom" && (
          <div className="custom-range">
            <input
              type="date"
              className="date-input"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
            />
            <span className="date-sep">→</span>
            <input
              type="date"
              className="date-input"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
            />
          </div>
        )}

        {/* Filtro por sucursal (solo admin) */}
        {isAdmin && (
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

      {/* ── Tarjetas de resumen ── */}
      <div className="ventas-summary">
        <div className="summary-card">
          <span className="summary-label">Total ventas</span>
          <span className="summary-value">{sales.length}</span>
        </div>
        <div className="summary-card accent">
          <span className="summary-label" style={{ color: "rgba(255,255,255,0.7)" }}>
            Monto total
          </span>
          <span className="summary-value" style={{ color: "#fff" }}>
            {formatBs(totalAmount)}
          </span>
        </div>
        <div className="summary-card">
          <span className="summary-label">Productos vendidos</span>
          <span className="summary-value">{totalItems}</span>
        </div>
        <div className="summary-card">
          <span className="summary-label">Ticket promedio</span>
          <span className="summary-value">
            {sales.length > 0 ? formatBs(totalAmount / sales.length) : "Bs. 0,00"}
          </span>
        </div>
      </div>

      {/* ── Tabla de ventas ── */}
      <div className="ventas-table-wrap">
        {loading ? (
          <div className="ventas-loading">
            <div className="ventas-spinner" />
            <p>Cargando ventas...</p>
          </div>
        ) : sales.length === 0 ? (
          <div className="ventas-empty">
            <p>No hay ventas registradas en este período</p>
          </div>
        ) : (
          <table className="ventas-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Fecha y hora</th>
                <th>Vendedor</th>
                {isAdmin && <th>Sucursal</th>}
                <th>Productos</th>
                <th>Total</th>
                <th>Pagado</th>
                <th>Vuelto</th>
                <th>Detalle</th>
              </tr>
            </thead>
            <tbody>
              {sales.map((sale) => (
                <tr key={sale.id}>
                  <td className="sale-id">
                    #{sale.id.slice(-6).toUpperCase()}
                  </td>
                  <td className="sale-date">
                    {formatDateTime(sale.createdAt)}
                  </td>
                  <td>{sale.user.name}</td>
                  {isAdmin && <td className="branch-name">{sale.branch.name}</td>}
                  <td className="items-count">
                    {sale.items.reduce((s, i) => s + i.quantity, 0)} items
                  </td>
                  <td className="sale-total">{formatBs(Number(sale.total))}</td>
                  <td className="sale-paid">{formatBs(Number(sale.paid))}</td>
                  <td className="sale-change">{formatBs(Number(sale.change))}</td>
                  <td>
                    <button
                      className="detail-btn"
                      onClick={() => setSelectedSale(sale)}
                    >
                      Ver →
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Contador */}
      {!loading && sales.length > 0 && (
        <div className="ventas-count">
          {sales.length} venta{sales.length !== 1 ? "s" : ""} encontrada{sales.length !== 1 ? "s" : ""}
        </div>
      )}

      {/* ── Modal de detalle de venta ── */}
      {selectedSale && (
        <div className="modal-overlay" onClick={() => setSelectedSale(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            {/* Encabezado del modal */}
            <div className="modal-header">
              <div>
                <h2 className="modal-title">
                  Venta #{selectedSale.id.slice(-6).toUpperCase()}
                </h2>
                <p className="modal-subtitle">
                  {formatDateTime(selectedSale.createdAt)}
                </p>
              </div>
              <button
                className="modal-close"
                onClick={() => setSelectedSale(null)}
              >
                ✕
              </button>
            </div>

            {/* Info de la venta */}
            <div className="modal-info">
              <div className="modal-info-row">
                <span>Vendedor</span>
                <span>{selectedSale.user.name}</span>
              </div>
              <div className="modal-info-row">
                <span>Sucursal</span>
                <span>{selectedSale.branch.name}</span>
              </div>
              {selectedSale.note && (
                <div className="modal-info-row">
                  <span>Nota</span>
                  <span>{selectedSale.note}</span>
                </div>
              )}
            </div>

            {/* Detalle de productos */}
            <div className="modal-items">
              <div className="modal-items-header">
                <span>Producto</span>
                <span>Cant.</span>
                <span>Precio</span>
                <span>Subtotal</span>
              </div>
              {selectedSale.items.map((item, idx) => (
                <div key={idx} className="modal-item">
                  <div>
                    <div className="modal-item-name">
                      {item.product.genericName}
                    </div>
                    <div className="modal-item-unit">{item.product.unit}</div>
                  </div>
                  <span className="modal-item-qty">{item.quantity}</span>
                  <span>{formatBs(Number(item.unitPrice))}</span>
                  <span className="modal-item-sub">{formatBs(Number(item.subtotal))}</span>
                </div>
              ))}
            </div>

            {/* Totales */}
            <div className="modal-totals">
              <div className="modal-total-row">
                <span>Total</span>
                <span className="modal-total-val">
                  {formatBs(Number(selectedSale.total))}
                </span>
              </div>
              <div className="modal-total-row">
                <span>Pagado</span>
                <span>{formatBs(Number(selectedSale.paid))}</span>
              </div>
              <div className="modal-total-row">
                <span>Vuelto</span>
                <span>{formatBs(Number(selectedSale.change))}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// ── Estilos ──────────────────────────────────────────────────
const ventasStyles = `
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

  .ventas-header { margin-bottom: 1.25rem; }

  .ventas-title {
    font-family: var(--font-head);
    font-size: 1.4rem; font-weight: 700;
    color: var(--dark); letter-spacing: -0.03em; margin-bottom: 0.2rem;
  }

  .ventas-subtitle { font-size: 0.82rem; color: var(--text-muted); }

  /* Filtros */
  .ventas-filters {
    display: flex; align-items: center;
    gap: 0.75rem; margin-bottom: 1rem; flex-wrap: wrap;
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

  .custom-range {
    display: flex; align-items: center; gap: 8px;
  }

  .date-input {
    padding: 7px 10px;
    border: 1.5px solid var(--silver); border-radius: 8px;
    font-family: var(--font-body); font-size: 0.82rem;
    color: var(--dark); outline: none;
    transition: border-color 0.2s;
  }

  .date-input:focus { border-color: var(--teal); }
  .date-sep { color: var(--text-muted); font-size: 0.85rem; }

  .filter-select {
    padding: 7px 28px 7px 10px;
    border: 1.5px solid var(--silver); border-radius: 8px;
    font-family: var(--font-body); font-size: 0.82rem;
    color: var(--dark); outline: none; background: #fff;
    cursor: pointer; appearance: none;
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%2394A3B8' d='M6 8L1 3h10z'/%3E%3C/svg%3E");
    background-repeat: no-repeat; background-position: right 8px center;
  }

  /* Tarjetas de resumen */
  .ventas-summary {
    display: grid; grid-template-columns: repeat(4, 1fr);
    gap: 0.75rem; margin-bottom: 1rem;
  }

  .summary-card {
    background: #fff; border: 1px solid var(--silver);
    border-radius: 12px; padding: 1rem 1.25rem;
    display: flex; flex-direction: column; gap: 6px;
  }

  .summary-card.accent {
    background: linear-gradient(135deg, var(--teal), var(--teal-mid));
    border-color: transparent;
    box-shadow: 0 4px 16px rgba(13,115,119,0.25);
  }

  .summary-label {
    font-size: 0.72rem; font-weight: 500;
    text-transform: uppercase; letter-spacing: 0.06em;
    color: var(--text-muted);
  }

  .summary-value {
    font-family: var(--font-head);
    font-size: 1.3rem; font-weight: 700;
    color: var(--dark); letter-spacing: -0.02em;
  }

  /* Tabla */
  .ventas-table-wrap {
    background: #fff; border: 1px solid var(--silver);
    border-radius: 12px; overflow: hidden;
  }

  .ventas-table { width: 100%; border-collapse: collapse; font-size: 0.82rem; }

  .ventas-table th {
    text-align: left; font-size: 0.7rem; font-weight: 600;
    text-transform: uppercase; letter-spacing: 0.07em;
    color: var(--text-muted); padding: 10px 14px;
    background: #F8FAFC; border-bottom: 1px solid var(--silver);
    white-space: nowrap;
  }

  .ventas-table td {
    padding: 10px 14px; color: #334155;
    border-bottom: 1px solid #F1F5F9; vertical-align: middle;
  }

  .ventas-table tr:last-child td { border-bottom: none; }
  .ventas-table tr:hover td { background: #F8FAFC; }

  .sale-id     { font-family: monospace; font-size: 0.75rem; color: var(--text-muted); }
  .sale-date   { font-size: 0.78rem; white-space: nowrap; }
  .branch-name { font-size: 0.78rem; color: #475569; white-space: nowrap; }
  .items-count { color: var(--text-muted); font-size: 0.78rem; }
  .sale-total  { font-weight: 700; color: var(--teal); }
  .sale-paid   { color: #475569; }
  .sale-change { color: #059669; font-weight: 500; }

  .detail-btn {
    padding: 5px 12px;
    background: rgba(13,115,119,0.08); color: var(--teal);
    border: 1px solid rgba(13,115,119,0.2); border-radius: 6px;
    font-size: 0.75rem; font-weight: 500;
    cursor: pointer; font-family: var(--font-body);
    transition: all 0.15s; white-space: nowrap;
  }

  .detail-btn:hover { background: rgba(13,115,119,0.15); }

  /* Loading y empty */
  .ventas-loading {
    display: flex; flex-direction: column; align-items: center;
    justify-content: center; padding: 3rem; gap: 1rem;
    color: var(--text-muted); font-size: 0.85rem;
  }

  .ventas-spinner {
    width: 28px; height: 28px;
    border: 3px solid var(--silver); border-top-color: var(--teal);
    border-radius: 50%; animation: spin 0.7s linear infinite;
  }

  @keyframes spin { to { transform: rotate(360deg); } }

  .ventas-empty {
    padding: 3rem; text-align: center;
    font-size: 0.85rem; color: var(--text-muted);
  }

  .ventas-count {
    margin-top: 0.75rem; font-size: 0.75rem;
    color: var(--text-muted); text-align: right;
  }

  /* Modal */
  .modal-overlay {
    position: fixed; inset: 0;
    background: rgba(10,15,30,0.5);
    display: flex; align-items: center; justify-content: center;
    z-index: 200; padding: 1rem;
    backdrop-filter: blur(4px);
  }

  .modal {
    background: #fff; border-radius: 16px;
    width: 100%; max-width: 520px;
    max-height: 85vh; overflow-y: auto;
    box-shadow: 0 20px 60px rgba(0,0,0,0.2);
    animation: modalIn 0.2s ease;
  }

  @keyframes modalIn {
    from { opacity: 0; transform: scale(0.96) translateY(8px); }
    to   { opacity: 1; transform: scale(1) translateY(0); }
  }

  .modal-header {
    display: flex; align-items: flex-start;
    justify-content: space-between;
    padding: 1.25rem 1.25rem 0;
  }

  .modal-title {
    font-family: var(--font-head); font-size: 1rem;
    font-weight: 700; color: var(--dark); margin-bottom: 2px;
  }

  .modal-subtitle { font-size: 0.78rem; color: var(--text-muted); }

  .modal-close {
    background: none; border: none; cursor: pointer;
    color: var(--text-muted); font-size: 16px; padding: 4px;
    border-radius: 50%; transition: all 0.15s;
  }

  .modal-close:hover { background: #F1F5F9; color: var(--dark); }

  .modal-info {
    margin: 1rem 1.25rem;
    background: #F8FAFC; border-radius: 10px;
    padding: 10px 14px; display: flex; flex-direction: column; gap: 6px;
  }

  .modal-info-row {
    display: flex; justify-content: space-between;
    font-size: 0.8rem; color: #64748B;
  }

  .modal-info-row span:last-child { color: var(--dark); font-weight: 500; }

  /* Items del modal */
  .modal-items { padding: 0 1.25rem; }

  .modal-items-header {
    display: grid; grid-template-columns: 1fr 50px 80px 80px;
    font-size: 0.68rem; font-weight: 600;
    text-transform: uppercase; letter-spacing: 0.07em;
    color: var(--text-muted); padding: 6px 0;
    border-bottom: 1px solid var(--silver);
    margin-bottom: 4px;
  }

  .modal-item {
    display: grid; grid-template-columns: 1fr 50px 80px 80px;
    align-items: center; padding: 8px 0;
    border-bottom: 1px solid #F1F5F9; font-size: 0.82rem;
  }

  .modal-item:last-child { border-bottom: none; }

  .modal-item-name { font-weight: 500; color: var(--dark); }
  .modal-item-unit { font-size: 0.7rem; color: var(--text-muted); }
  .modal-item-qty  { color: var(--text-muted); text-align: center; }
  .modal-item-sub  { font-weight: 600; color: var(--teal); text-align: right; }

  /* Totales del modal */
  .modal-totals {
    margin: 0.75rem 1.25rem 1.25rem;
    background: rgba(13,115,119,0.05);
    border: 1px solid rgba(13,115,119,0.15);
    border-radius: 10px; padding: 12px 14px;
    display: flex; flex-direction: column; gap: 6px;
  }

  .modal-total-row {
    display: flex; justify-content: space-between;
    font-size: 0.83rem; color: #64748B;
  }

  .modal-total-val {
    font-family: var(--font-head); font-size: 1rem;
    font-weight: 700; color: var(--teal);
  }
`;