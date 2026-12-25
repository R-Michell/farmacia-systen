"use client";

// Módulo de Caja y Turnos.
// ADMIN: ve el resumen de las 3 sucursales (qué cajas están abiertas).
// SELLER: puede abrir y cerrar su turno de caja.

import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import { CashSession } from "@/types";

interface CloseSummary {
  openingAmount:  number;
  totalSales:     number;
  expectedAmount: number;
  closingAmount:  number;
  difference:     number;
}

// Tipo para el resumen de caja por sucursal (vista admin)
interface BranchCashSummary {
  branchId:   string;
  branchName: string;
  session:    CashSession | null;
  totalSales: number;
}

export default function CajaPage() {
  const { data: session } = useSession();
  const isAdmin = session?.user?.role === "ADMIN";

  // ── Estado vendedor ──────────────────────────────────────
  const [cashSession,   setCashSession]   = useState<CashSession | null>(null);
  const [totalSales,    setTotalSales]    = useState(0);
  const [loading,       setLoading]       = useState(true);
  const [openingAmount, setOpeningAmount] = useState("");
  const [closingAmount, setClosingAmount] = useState("");
  const [closeSummary,  setCloseSummary]  = useState<CloseSummary | null>(null);
  const [processing,    setProcessing]    = useState(false);
  const [error,         setError]         = useState("");
  const [view,          setView]          = useState<"main" | "open" | "close">("main");

  // ── Estado admin ─────────────────────────────────────────
  const [branchSummaries, setBranchSummaries] = useState<BranchCashSummary[]>([]);

  const formatBs = (n: number) =>
    `Bs. ${n.toLocaleString("es-BO", { minimumFractionDigits: 2 })}`;

  // ── Cargar datos según rol ───────────────────────────────
  useEffect(() => {
    let mounted = true;

    async function loadAdmin() {
      // Para el admin, consultamos la caja de cada sucursal
      const branches = [
        { id: "branch-central", name: "Farmacia Central" },
        { id: "branch-norte",   name: "Farmacia Norte"   },
        { id: "branch-sur",     name: "Farmacia Sur"     },
      ];

      const summaries = await Promise.all(
        branches.map(async (branch) => {
          try {
            const res = await fetch(`/api/cash-sessions?branchId=${branch.id}`);
            if (res.ok) {
              const data = await res.json();
              return {
                branchId:   branch.id,
                branchName: branch.name,
                session:    data.cashSession,
                totalSales: data.totalSales ?? 0,
              };
            }
          } catch { /* ignorar errores individuales */ }
          return { branchId: branch.id, branchName: branch.name, session: null, totalSales: 0 };
        })
      );

      if (mounted) {
        setBranchSummaries(summaries);
        setLoading(false);
      }
    }

    async function loadSeller() {
      try {
        const res = await fetch("/api/cash-sessions");
        if (res.ok && mounted) {
          const data = await res.json();
          setCashSession(data.cashSession);
          setTotalSales(data.totalSales ?? 0);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }

    if (session?.user?.role === "ADMIN") {
      loadAdmin();
    } else if (session?.user?.role === "SELLER") {
      loadSeller();
    } else {
      setTimeout(() => { if (mounted) setLoading(false); }, 0);
    }

    return () => { mounted = false; };
  }, [session]);

  // ── Abrir caja (vendedor) ────────────────────────────────
  async function handleOpen() {
    if (!openingAmount) { setError("Ingresa el monto inicial"); return; }
    setProcessing(true);
    setError("");
    try {
      const res = await fetch("/api/cash-sessions", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ openingAmount: parseFloat(openingAmount) }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error); return; }

      // Recargar sesión después de abrir
      const res2 = await fetch("/api/cash-sessions");
      if (res2.ok) {
        const d = await res2.json();
        setCashSession(d.cashSession);
        setTotalSales(d.totalSales ?? 0);
      }
      setView("main");
      setOpeningAmount("");
    } finally {
      setProcessing(false);
    }
  }

  // ── Cerrar caja (vendedor) ───────────────────────────────
  async function handleClose() {
    if (!cashSession) return;
    if (!closingAmount) { setError("Ingresa el monto final en caja"); return; }
    setProcessing(true);
    setError("");
    try {
      const res = await fetch(`/api/cash-sessions/${cashSession.id}/close`, {
        method:  "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ closingAmount: parseFloat(closingAmount) }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error); return; }
      setCloseSummary(data.summary);
      setCashSession(null);
      setView("main");
      setClosingAmount("");
    } finally {
      setProcessing(false);
    }
  }

  function getTurnDuration(openedAt: string) {
    const diff = new Date().getTime() - new Date(openedAt).getTime();
    const h = Math.floor(diff / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    return `${h}h ${m}m`;
  }

  if (loading) {
    return (
      <>
        <style>{cajaStyles}</style>
        <div className="caja-loading">
          <div className="caja-spinner" />
          <p>Cargando información de caja...</p>
        </div>
      </>
    );
  }

  // ── Vista ADMIN ──────────────────────────────────────────
  if (isAdmin) {
    return (
      <>
        <style>{cajaStyles}</style>

        <div className="caja-header">
          <div>
            <h1 className="caja-title">Caja y Turnos</h1>
            <p className="caja-subtitle">Resumen de las 3 sucursales</p>
          </div>
        </div>

        {/* Tarjetas de resumen por sucursal */}
        <div className="admin-branches-grid">
          {branchSummaries.map((b) => (
            <div
              key={b.branchId}
              className={`branch-cash-card ${b.session ? "open" : "closed"}`}
            >
              {/* Encabezado de la sucursal */}
              <div className="branch-cash-header">
                <div className="branch-cash-name">{b.branchName}</div>
                <span className={`branch-status-badge ${b.session ? "open" : "closed"}`}>
                  {b.session ? "● Abierta" : "● Cerrada"}
                </span>
              </div>

              {b.session ? (
                // Caja abierta: mostrar métricas
                <div className="branch-cash-metrics">
                  <div className="branch-metric">
                    <span className="branch-metric-label">Apertura</span>
                    <span className="branch-metric-value">
                      {formatBs(Number(b.session.openingAmount))}
                    </span>
                  </div>
                  <div className="branch-metric">
                    <span className="branch-metric-label">Vendido</span>
                    <span className="branch-metric-value text-teal">
                      {formatBs(b.totalSales)}
                    </span>
                  </div>
                  <div className="branch-metric">
                    <span className="branch-metric-label">Total en caja</span>
                    <span className="branch-metric-value">
                      {formatBs(Number(b.session.openingAmount) + b.totalSales)}
                    </span>
                  </div>
                  <div className="branch-metric">
                    <span className="branch-metric-label">Duración</span>
                    <span className="branch-metric-value">
                      {getTurnDuration(b.session.openedAt)}
                    </span>
                  </div>

                  {/* Vendedor que abrió la caja */}
                  <div className="branch-cash-seller">
                    <span>Turno abierto por:</span>
                    <span>{b.session.user?.name ?? "—"}</span>
                  </div>
                  <div className="branch-cash-seller">
                    <span>Desde las:</span>
                    <span>
                      {new Date(b.session.openedAt).toLocaleTimeString("es-BO", {
                        hour: "2-digit", minute: "2-digit"
                      })}
                    </span>
                  </div>
                </div>
              ) : (
                // Caja cerrada
                <div className="branch-cash-empty">
                  <span>Sin turno activo</span>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Resumen consolidado */}
        <div className="admin-consolidated">
          <div className="consolidated-title">Resumen consolidado del día</div>
          <div className="consolidated-grid">
            <div className="consolidated-item">
              <span>Cajas abiertas</span>
              <span className="text-teal">
                {branchSummaries.filter(b => b.session).length} / 3
              </span>
            </div>
            <div className="consolidated-item">
              <span>Total vendido (todas las sucursales)</span>
              <span className="text-teal font-bold">
                {formatBs(branchSummaries.reduce((s, b) => s + b.totalSales, 0))}
              </span>
            </div>
            <div className="consolidated-item">
              <span>Total en cajas</span>
              <span>
                {formatBs(branchSummaries.reduce(
                  (s, b) => s + (b.session ? Number(b.session.openingAmount) + b.totalSales : 0), 0
                ))}
              </span>
            </div>
          </div>
        </div>
      </>
    );
  }

  // ── Vista SELLER ─────────────────────────────────────────
  return (
    <>
      <style>{cajaStyles}</style>

      <div className="caja-header">
        <div>
          <h1 className="caja-title">Caja y Turnos</h1>
          <p className="caja-subtitle">
            {session?.user?.name} ·{" "}
            {cashSession
              ? <span className="status-open">● Turno abierto</span>
              : <span className="status-closed">● Sin turno activo</span>}
          </p>
        </div>
      </div>

      {/* Resumen del cierre */}
      {closeSummary && (
        <div className="close-summary">
          <div className="summary-title">✓ Turno cerrado exitosamente</div>
          <div className="summary-grid">
            <div className="summary-row">
              <span>Monto de apertura</span>
              <span>{formatBs(closeSummary.openingAmount)}</span>
            </div>
            <div className="summary-row">
              <span>Total vendido en el turno</span>
              <span className="text-teal">{formatBs(closeSummary.totalSales)}</span>
            </div>
            <div className="summary-row">
              <span>Monto esperado en caja</span>
              <span>{formatBs(closeSummary.expectedAmount)}</span>
            </div>
            <div className="summary-row">
              <span>Monto contado físicamente</span>
              <span>{formatBs(closeSummary.closingAmount)}</span>
            </div>
            <div className={`summary-row difference ${closeSummary.difference >= 0 ? "positive" : "negative"}`}>
              <span>Diferencia</span>
              <span>
                {closeSummary.difference >= 0 ? "+" : ""}
                {formatBs(closeSummary.difference)}
                {closeSummary.difference === 0 && " ✓ Cuadre exacto"}
                {closeSummary.difference > 0  && " (sobrante)"}
                {closeSummary.difference < 0  && " (faltante)"}
              </span>
            </div>
          </div>
          <button className="summary-close-btn" onClick={() => setCloseSummary(null)}>
            Cerrar resumen
          </button>
        </div>
      )}

      <div className="caja-layout">

        {/* Tarjeta de estado */}
        <div className={`caja-status-card ${cashSession ? "open" : "closed"}`}>
          <div className="status-icon">{cashSession ? "▣" : "⊟"}</div>
          <div className="status-info">
            <div className="status-label">
              {cashSession ? "Turno en curso" : "Caja cerrada"}
            </div>
            <div className="status-desc">
              {cashSession
                ? `Abierto a las ${new Date(cashSession.openedAt).toLocaleTimeString("es-BO", { hour: "2-digit", minute: "2-digit" })}`
                : "No hay turno activo en este momento"}
            </div>
          </div>
          <div className="status-actions">
            {cashSession ? (
              <button className="btn-close-caja" onClick={() => { setView("close"); setError(""); }}>
                Cerrar turno
              </button>
            ) : (
              <button className="btn-open-caja" onClick={() => { setView("open"); setError(""); }}>
                Abrir turno →
              </button>
            )}
          </div>
        </div>

        {/* Métricas del turno */}
        {cashSession && (
          <div className="caja-metrics">
            <div className="metric-card">
              <span className="metric-label">Monto de apertura</span>
              <span className="metric-value">{formatBs(Number(cashSession.openingAmount))}</span>
            </div>
            <div className="metric-card">
              <span className="metric-label">Total vendido</span>
              <span className="metric-value text-teal">{formatBs(totalSales)}</span>
            </div>
            <div className="metric-card">
              <span className="metric-label">Total en caja</span>
              <span className="metric-value">
                {formatBs(Number(cashSession.openingAmount) + totalSales)}
              </span>
            </div>
            <div className="metric-card">
              <span className="metric-label">Duración del turno</span>
              <span className="metric-value">{getTurnDuration(cashSession.openedAt)}</span>
            </div>
          </div>
        )}

        {/* Formulario: abrir caja */}
        {view === "open" && (
          <div className="caja-form-card">
            <h2 className="form-card-title">Abrir turno de caja</h2>
            <p className="form-card-desc">
              Ingresa el monto en efectivo con el que inicias el turno.
            </p>
            <div className="form-field">
              <label>Monto inicial en caja (Bs.)</label>
              <input
                type="number" placeholder="0.00"
                value={openingAmount}
                onChange={(e) => setOpeningAmount(e.target.value)}
                min="0" step="0.50" autoFocus
              />
            </div>
            {error && <div className="form-error">⚠ {error}</div>}
            <div className="form-actions">
              <button className="btn-confirm" onClick={handleOpen} disabled={processing}>
                {processing ? <><span className="btn-spinner" /> Abriendo...</> : "✓ Confirmar apertura"}
              </button>
              <button className="btn-cancel" onClick={() => { setView("main"); setError(""); }} disabled={processing}>
                Cancelar
              </button>
            </div>
          </div>
        )}

        {/* Formulario: cerrar caja */}
        {view === "close" && (
          <div className="caja-form-card">
            <h2 className="form-card-title">Cerrar turno de caja</h2>
            <p className="form-card-desc">
              Cuenta el dinero físico en caja e ingrésalo a continuación.
            </p>
            <div className="pre-close-summary">
              <div className="pre-close-row">
                <span>Monto de apertura</span>
                <span>{formatBs(Number(cashSession?.openingAmount ?? 0))}</span>
              </div>
              <div className="pre-close-row">
                <span>Total ventas del turno</span>
                <span className="text-teal">{formatBs(totalSales)}</span>
              </div>
              <div className="pre-close-row bold">
                <span>Monto esperado en caja</span>
                <span>{formatBs(Number(cashSession?.openingAmount ?? 0) + totalSales)}</span>
              </div>
            </div>
            <div className="form-field">
              <label>Monto contado físicamente (Bs.)</label>
              <input
                type="number" placeholder="0.00"
                value={closingAmount}
                onChange={(e) => setClosingAmount(e.target.value)}
                min="0" step="0.50" autoFocus
              />
            </div>
            {closingAmount && (
              <div className={`difference-preview ${
                parseFloat(closingAmount) - (Number(cashSession?.openingAmount ?? 0) + totalSales) >= 0
                  ? "positive" : "negative"
              }`}>
                <span>Diferencia:</span>
                <span>
                  {formatBs(parseFloat(closingAmount) - (Number(cashSession?.openingAmount ?? 0) + totalSales))}
                </span>
              </div>
            )}
            {error && <div className="form-error">⚠ {error}</div>}
            <div className="form-actions">
              <button className="btn-confirm-red" onClick={handleClose} disabled={processing}>
                {processing ? <><span className="btn-spinner" /> Cerrando...</> : "Confirmar cierre de turno"}
              </button>
              <button className="btn-cancel" onClick={() => { setView("main"); setError(""); }} disabled={processing}>
                Cancelar
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

const cajaStyles = `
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

  .caja-loading {
    display: flex; flex-direction: column;
    align-items: center; justify-content: center;
    height: 60vh; gap: 1rem;
    color: var(--text-muted); font-size: 0.85rem;
  }

  .caja-spinner {
    width: 32px; height: 32px;
    border: 3px solid var(--silver);
    border-top-color: var(--teal);
    border-radius: 50%;
    animation: spin 0.7s linear infinite;
  }

  @keyframes spin { to { transform: rotate(360deg); } }

  .caja-header { margin-bottom: 1.5rem; }

  .caja-title {
    font-family: var(--font-head);
    font-size: 1.4rem; font-weight: 700;
    color: var(--dark); letter-spacing: -0.03em; margin-bottom: 0.25rem;
  }

  .caja-subtitle { font-size: 0.82rem; color: var(--text-muted); }
  .status-open   { color: #059669; font-weight: 500; }
  .status-closed { color: #EF4444; font-weight: 500; }

  /* ── Vista Admin ── */
  .admin-branches-grid {
    display: grid; grid-template-columns: repeat(3, 1fr);
    gap: 1rem; margin-bottom: 1rem;
  }

  .branch-cash-card {
    background: #fff; border-radius: 14px;
    border: 1.5px solid var(--silver); padding: 1.25rem;
    transition: box-shadow 0.2s;
  }

  .branch-cash-card.open {
    border-color: rgba(5,150,105,0.3);
    background: linear-gradient(135deg, #F0FDF4 0%, #fff 50%);
  }

  .branch-cash-card.closed {
    border-color: rgba(239,68,68,0.15);
    background: linear-gradient(135deg, #FEF2F2 0%, #fff 50%);
  }

  .branch-cash-header {
    display: flex; align-items: center;
    justify-content: space-between; margin-bottom: 1rem;
  }

  .branch-cash-name {
    font-family: var(--font-head); font-size: 0.9rem;
    font-weight: 600; color: var(--dark);
  }

  .branch-status-badge {
    font-size: 0.7rem; font-weight: 600;
    padding: 3px 8px; border-radius: 99px;
  }

  .branch-status-badge.open   { background: #DCFCE7; color: #059669; }
  .branch-status-badge.closed { background: #FEE2E2; color: #DC2626; }

  .branch-cash-metrics {
    display: grid; grid-template-columns: 1fr 1fr;
    gap: 8px; margin-bottom: 0.75rem;
  }

  .branch-metric {
    background: rgba(0,0,0,0.02); border-radius: 8px;
    padding: 8px 10px;
  }

  .branch-metric-label {
    display: block; font-size: 0.68rem; font-weight: 500;
    text-transform: uppercase; letter-spacing: 0.06em;
    color: var(--text-muted); margin-bottom: 3px;
  }

  .branch-metric-value {
    display: block; font-family: var(--font-head);
    font-size: 0.9rem; font-weight: 700; color: var(--dark);
  }

  .branch-cash-seller {
    display: flex; justify-content: space-between;
    font-size: 0.75rem; color: var(--text-muted);
    padding: 3px 0; border-top: 1px solid rgba(0,0,0,0.05);
  }

  .branch-cash-seller span:last-child { color: var(--dark); font-weight: 500; }

  .branch-cash-empty {
    text-align: center; padding: 1.5rem 0;
    font-size: 0.82rem; color: var(--text-muted);
  }

  /* Resumen consolidado */
  .admin-consolidated {
    background: #fff; border: 1.5px solid var(--silver);
    border-radius: 14px; padding: 1.25rem;
  }

  .consolidated-title {
    font-family: var(--font-head); font-size: 0.88rem;
    font-weight: 600; color: var(--dark); margin-bottom: 1rem;
  }

  .consolidated-grid {
    display: flex; flex-direction: column; gap: 8px;
  }

  .consolidated-item {
    display: flex; justify-content: space-between;
    font-size: 0.83rem; color: #475569;
    padding: 8px 0; border-bottom: 1px solid #F1F5F9;
  }

  .consolidated-item:last-child { border-bottom: none; }

  .text-teal   { color: var(--teal); }
  .font-bold   { font-weight: 700; }

  /* ── Vista Seller ── */
  .caja-layout { display: flex; flex-direction: column; gap: 1rem; max-width: 700px; }

  .caja-status-card {
    background: #fff; border-radius: 14px;
    border: 1.5px solid var(--silver); padding: 1.5rem;
    display: flex; align-items: center; gap: 1.25rem;
  }

  .caja-status-card.open  { border-color: rgba(5,150,105,0.3); background: linear-gradient(135deg,#F0FDF4 0%,#fff 60%); }
  .caja-status-card.closed{ border-color: rgba(239,68,68,0.2); background: linear-gradient(135deg,#FEF2F2 0%,#fff 60%); }

  .status-icon {
    font-size: 2rem; width: 56px; height: 56px;
    background: rgba(13,115,119,0.08); border-radius: 14px;
    display: flex; align-items: center; justify-content: center; flex-shrink: 0;
  }

  .status-info { flex: 1; }
  .status-label { font-family: var(--font-head); font-size: 1rem; font-weight: 600; color: var(--dark); margin-bottom: 3px; }
  .status-desc  { font-size: 0.8rem; color: var(--text-muted); }

  .btn-open-caja {
    padding: 10px 20px;
    background: linear-gradient(135deg, var(--teal), var(--teal-mid));
    color: #fff; border: none; border-radius: 10px;
    font-family: var(--font-head); font-size: 0.85rem; font-weight: 600;
    cursor: pointer; white-space: nowrap;
    box-shadow: 0 4px 14px rgba(13,115,119,0.3); transition: all 0.2s;
  }

  .btn-open-caja:hover { transform: translateY(-1px); box-shadow: 0 6px 18px rgba(13,115,119,0.4); }

  .btn-close-caja {
    padding: 10px 20px; background: #FEF2F2; color: #DC2626;
    border: 1.5px solid #FECACA; border-radius: 10px;
    font-family: var(--font-head); font-size: 0.85rem; font-weight: 600;
    cursor: pointer; white-space: nowrap; transition: all 0.15s;
  }

  .btn-close-caja:hover { background: #FEE2E2; }

  .caja-metrics { display: grid; grid-template-columns: repeat(4,1fr); gap: 0.75rem; }

  .metric-card {
    background: #fff; border: 1px solid var(--silver);
    border-radius: 10px; padding: 1rem;
    display: flex; flex-direction: column; gap: 6px;
  }

  .metric-label { font-size: 0.72rem; font-weight: 500; text-transform: uppercase; letter-spacing: 0.06em; color: var(--text-muted); }
  .metric-value { font-family: var(--font-head); font-size: 1.1rem; font-weight: 700; color: var(--dark); letter-spacing: -0.02em; }

  .caja-form-card { background: #fff; border: 1.5px solid var(--silver); border-radius: 14px; padding: 1.5rem; }
  .form-card-title { font-family: var(--font-head); font-size: 1rem; font-weight: 600; color: var(--dark); margin-bottom: 0.375rem; }
  .form-card-desc  { font-size: 0.82rem; color: var(--text-muted); margin-bottom: 1.25rem; line-height: 1.6; }

  .form-field { display: flex; flex-direction: column; gap: 6px; margin-bottom: 1rem; }
  .form-field label { font-size: 0.78rem; font-weight: 500; color: var(--dark); }
  .form-field input {
    padding: 11px 14px; border: 1.5px solid var(--silver); border-radius: 8px;
    font-family: var(--font-body); font-size: 1rem; color: var(--dark); outline: none; transition: border-color 0.2s;
  }
  .form-field input:focus { border-color: var(--teal); box-shadow: 0 0 0 3px rgba(13,115,119,0.1); }

  .pre-close-summary { background: #F8FAFC; border: 1px solid var(--silver); border-radius: 10px; padding: 12px 14px; margin-bottom: 1rem; display: flex; flex-direction: column; gap: 8px; }
  .pre-close-row { display: flex; justify-content: space-between; font-size: 0.82rem; color: #64748B; }
  .pre-close-row.bold { font-weight: 600; color: var(--dark); padding-top: 8px; border-top: 1px solid var(--silver); margin-top: 4px; }

  .difference-preview { display: flex; justify-content: space-between; align-items: center; padding: 10px 14px; border-radius: 8px; margin-bottom: 1rem; font-size: 0.85rem; font-weight: 600; }
  .difference-preview.positive { background: #F0FDF4; color: #059669; border: 1px solid #BBF7D0; }
  .difference-preview.negative { background: #FEF2F2; color: #DC2626; border: 1px solid #FECACA; }

  .form-actions { display: flex; flex-direction: column; gap: 0.5rem; }

  .btn-confirm { padding: 12px; background: #059669; color: #fff; border: none; border-radius: 10px; font-family: var(--font-head); font-size: 0.88rem; font-weight: 600; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 6px; transition: background 0.15s; }
  .btn-confirm:hover:not(:disabled) { background: #047857; }
  .btn-confirm:disabled { opacity: 0.6; cursor: not-allowed; }

  .btn-confirm-red { padding: 12px; background: #DC2626; color: #fff; border: none; border-radius: 10px; font-family: var(--font-head); font-size: 0.88rem; font-weight: 600; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 6px; transition: background 0.15s; }
  .btn-confirm-red:hover:not(:disabled) { background: #B91C1C; }
  .btn-confirm-red:disabled { opacity: 0.6; cursor: not-allowed; }

  .btn-cancel { padding: 10px; background: none; color: var(--text-muted); border: 1px solid var(--silver); border-radius: 8px; font-family: var(--font-body); font-size: 0.82rem; cursor: pointer; transition: all 0.15s; }
  .btn-cancel:hover { background: #F8FAFC; color: var(--dark); }

  .btn-spinner { width: 14px; height: 14px; border: 2px solid rgba(255,255,255,0.4); border-top-color: #fff; border-radius: 50%; animation: spin 0.7s linear infinite; display: inline-block; }

  .form-error { background: #FEF2F2; border: 1px solid #FECACA; border-radius: 8px; padding: 8px 12px; font-size: 0.8rem; color: #DC2626; margin-bottom: 0.75rem; }

  .close-summary { background: #F0FDF4; border: 1.5px solid #BBF7D0; border-radius: 14px; padding: 1.25rem; margin-bottom: 1rem; }
  .summary-title { font-family: var(--font-head); font-size: 0.95rem; font-weight: 600; color: #059669; margin-bottom: 1rem; }
  .summary-grid  { display: flex; flex-direction: column; gap: 8px; margin-bottom: 1rem; }
  .summary-row   { display: flex; justify-content: space-between; font-size: 0.83rem; color: #374151; padding: 6px 0; border-bottom: 1px solid rgba(0,0,0,0.05); }
  .summary-row:last-child { border-bottom: none; }
  .summary-row.difference         { font-weight: 700; font-size: 0.88rem; }
  .summary-row.difference.positive{ color: #059669; }
  .summary-row.difference.negative{ color: #DC2626; }
  .summary-close-btn { padding: 8px 16px; background: #fff; border: 1px solid #BBF7D0; border-radius: 8px; font-size: 0.8rem; color: #059669; cursor: pointer; font-family: var(--font-body); transition: all 0.15s; }
  .summary-close-btn:hover { background: #DCFCE7; }
`;