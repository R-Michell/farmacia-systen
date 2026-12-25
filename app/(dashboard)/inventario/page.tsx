"use client";

// Pantalla de Inventario.
// ADMIN: ve el stock de todas las sucursales con filtro por sucursal.
// SELLER: ve solo el stock de su sucursal.
// Incluye alertas visuales de stock bajo y productos próximos a vencer.

import { useSession } from "next-auth/react";
import { useEffect, useState, useMemo } from "react";
import { InventoryItem } from "@/types";

export default function InventarioPage() {
  const { data: session } = useSession();
  const isAdmin = session?.user?.role === "ADMIN";

  // ── Estado ───────────────────────────────────────────────
  const [inventory,      setInventory]      = useState<InventoryItem[]>([]);
  const [loading,        setLoading]        = useState(true);
  const [search,         setSearch]         = useState("");
  const [filterBranch,   setFilterBranch]   = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [filterAlert,    setFilterAlert]    = useState<"all" | "lowStock" | "expiring">("all");

  // Fecha actual calculada una sola vez para evitar llamadas impuras en render
  const now = useMemo(() => new Date(), []);
  const expiryLimit = useMemo(
    () => new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000),
    [now]
  );

  // Sucursales disponibles para el filtro del admin
  const branches = [
    { id: "branch-central", name: "Farmacia Central" },
    { id: "branch-norte",   name: "Farmacia Norte"   },
    { id: "branch-sur",     name: "Farmacia Sur"     },
  ];

  // ── Cargar inventario ────────────────────────────────────
  useEffect(() => {
    let mounted = true;
    async function load() {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (filterBranch) params.set("branchId", filterBranch);
        if (filterAlert === "expiring") params.set("expiringDays", "30");

        const res = await fetch(`/api/inventory?${params.toString()}`);
        if (res.ok && mounted) {
          setInventory(await res.json());
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => { mounted = false; };
  }, [filterBranch, filterAlert]);

  // ── Filtros en el cliente ────────────────────────────────
  const filtered = inventory.filter((item) => {
    const matchSearch =
      !search ||
      item.product.genericName.toLowerCase().includes(search.toLowerCase()) ||
      (item.product.commercialName ?? "").toLowerCase().includes(search.toLowerCase());

    const matchCategory =
      !filterCategory || item.product.category === filterCategory;

    const matchAlert =
      filterAlert === "all"      ? true :
      filterAlert === "lowStock" ? item.lowStock :
      filterAlert === "expiring" ? true : true;

    return matchSearch && matchCategory && matchAlert;
  });

  // Categorías únicas para el filtro
  const categories = [...new Set(inventory.map((i) => i.product.category))].sort();

  // Contadores de alertas usando la fecha memoizada
  const lowStockCount = inventory.filter((i) => i.lowStock).length;
  const expiringCount = inventory.filter((i) =>
    i.expiryDate && new Date(i.expiryDate) <= expiryLimit
  ).length;

  const formatBs = (n: number) =>
    `Bs. ${n.toLocaleString("es-BO", { minimumFractionDigits: 2 })}`;

  // Color del badge de stock
  function stockColor(item: InventoryItem) {
    if (item.quantity === 0)                        return "stock-zero";
    if (item.quantity <= item.product.minStock)     return "stock-low";
    if (item.quantity <= item.product.minStock * 2) return "stock-mid";
    return "stock-ok";
  }

  // Días hasta vencimiento usando la fecha memoizada
  function daysToExpiry(dateStr: string | null) {
    if (!dateStr) return null;
    return Math.ceil(
      (new Date(dateStr).getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
    );
  }

  return (
    <>
      <style>{invStyles}</style>

      {/* Encabezado */}
      <div className="inv-header">
        <div>
          <h1 className="inv-title">Inventario</h1>
          <p className="inv-subtitle">
            {isAdmin ? "Stock de todas las sucursales" : "Stock de tu sucursal"}
          </p>
        </div>
      </div>

      {/* ── Tarjetas de alerta ── */}
      <div className="inv-alert-cards">
        <button
          className={`alert-card ${filterAlert === "all" ? "active-all" : ""}`}
          onClick={() => setFilterAlert("all")}
        >
          <span className="alert-card-num">{inventory.length}</span>
          <span className="alert-card-label">Total productos</span>
        </button>

        <button
          className={`alert-card warn ${filterAlert === "lowStock" ? "active" : ""}`}
          onClick={() => setFilterAlert(filterAlert === "lowStock" ? "all" : "lowStock")}
        >
          <span className="alert-card-num warn">{lowStockCount}</span>
          <span className="alert-card-label">Stock bajo</span>
        </button>

        <button
          className={`alert-card danger ${filterAlert === "expiring" ? "active" : ""}`}
          onClick={() => setFilterAlert(filterAlert === "expiring" ? "all" : "expiring")}
        >
          <span className="alert-card-num danger">{expiringCount}</span>
          <span className="alert-card-label">Por vencer (30 días)</span>
        </button>
      </div>

      {/* ── Filtros ── */}
      <div className="inv-filters">
        <div className="filter-search-wrap">
          <span className="filter-search-icon">⊞</span>
          <input
            className="filter-search"
            type="text"
            placeholder="Buscar medicamento..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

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

        <select
          className="filter-select"
          value={filterCategory}
          onChange={(e) => setFilterCategory(e.target.value)}
        >
          <option value="">Todas las categorías</option>
          {categories.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      {/* ── Tabla de inventario ── */}
      <div className="inv-table-wrap">
        {loading ? (
          <div className="inv-loading">
            <div className="inv-spinner" />
            <p>Cargando inventario...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="inv-empty">
            <p>No se encontraron productos con los filtros aplicados</p>
          </div>
        ) : (
          <table className="inv-table">
            <thead>
              <tr>
                <th>Medicamento</th>
                <th>Categoría</th>
                {isAdmin && <th>Sucursal</th>}
                <th>Lote</th>
                <th>Vencimiento</th>
                <th>Precio</th>
                <th>Stock</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => {
                const days = daysToExpiry(item.expiryDate);
                return (
                  <tr key={item.id}>
                    <td>
                      <div className="product-name">
                        {item.product.genericName}
                        {item.product.requiresPrescription && (
                          <span className="rx-badge">Rx</span>
                        )}
                      </div>
                      {item.product.commercialName && (
                        <div className="product-brand">{item.product.commercialName}</div>
                      )}
                      <div className="product-unit">{item.product.unit}</div>
                    </td>

                    <td>
                      <span className="category-badge">{item.product.category}</span>
                    </td>

                    {isAdmin && (
                      <td className="branch-name">{item.branch.name}</td>
                    )}

                    <td className="lot-text">{item.lot ?? "—"}</td>

                    <td>
                      {item.expiryDate ? (
                        <div className={`expiry-date ${
                          days !== null && days <= 15 ? "expiry-critical" :
                          days !== null && days <= 30 ? "expiry-warn" : ""
                        }`}>
                          {new Date(item.expiryDate).toLocaleDateString("es-BO")}
                          {days !== null && days <= 30 && (
                            <span className="expiry-days">
                              {days <= 0 ? "¡Vencido!" : `${days}d`}
                            </span>
                          )}
                        </div>
                      ) : "—"}
                    </td>

                    <td className="price-text">
                      {formatBs(Number(item.product.salePrice))}
                    </td>

                    <td>
                      <div className={`stock-num ${stockColor(item)}`}>
                        {item.quantity}
                        <span className="stock-min">/ mín {item.product.minStock}</span>
                      </div>
                    </td>

                    <td>
                      {item.quantity === 0 ? (
                        <span className="status-badge zero">Sin stock</span>
                      ) : item.lowStock ? (
                        <span className="status-badge low">Stock bajo</span>
                      ) : days !== null && days <= 30 ? (
                        <span className="status-badge expiring">Por vencer</span>
                      ) : (
                        <span className="status-badge ok">Normal</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {!loading && (
        <div className="inv-count">
          Mostrando {filtered.length} de {inventory.length} registros
        </div>
      )}
    </>
  );
}

// ── Estilos ──────────────────────────────────────────────────
const invStyles = `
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

  .inv-header { margin-bottom: 1.25rem; }

  .inv-title {
    font-family: var(--font-head);
    font-size: 1.4rem; font-weight: 700;
    color: var(--dark); letter-spacing: -0.03em; margin-bottom: 0.2rem;
  }

  .inv-subtitle { font-size: 0.82rem; color: var(--text-muted); }

  .inv-alert-cards { display: flex; gap: 0.75rem; margin-bottom: 1rem; }

  .alert-card {
    flex: 1; background: #fff;
    border: 1.5px solid var(--silver); border-radius: 12px;
    padding: 1rem 1.25rem; cursor: pointer;
    transition: all 0.15s; text-align: left;
    display: flex; flex-direction: column; gap: 4px;
  }

  .alert-card:hover         { border-color: var(--teal); }
  .alert-card.active-all    { border-color: var(--teal); background: rgba(13,115,119,0.04); }
  .alert-card.warn.active   { border-color: #F59E0B; background: #FFFBEB; }
  .alert-card.danger.active { border-color: #EF4444; background: #FEF2F2; }

  .alert-card-num { font-family: var(--font-head); font-size: 1.6rem; font-weight: 700; color: var(--dark); }
  .alert-card-num.warn   { color: #B45309; }
  .alert-card-num.danger { color: #DC2626; }
  .alert-card-label { font-size: 0.75rem; color: var(--text-muted); font-weight: 500; }

  .inv-filters { display: flex; gap: 0.75rem; margin-bottom: 1rem; flex-wrap: wrap; }

  .filter-search-wrap { position: relative; flex: 1; min-width: 200px; }

  .filter-search-icon {
    position: absolute; left: 12px; top: 50%;
    transform: translateY(-50%); color: var(--text-muted); pointer-events: none;
  }

  .filter-search {
    width: 100%; padding: 9px 12px 9px 36px;
    border: 1.5px solid var(--silver); border-radius: 8px;
    font-family: var(--font-body); font-size: 0.85rem;
    color: var(--dark); outline: none; background: #fff;
    transition: border-color 0.2s;
  }

  .filter-search:focus { border-color: var(--teal); box-shadow: 0 0 0 3px rgba(13,115,119,0.1); }

  .filter-select {
    padding: 9px 32px 9px 12px;
    border: 1.5px solid var(--silver); border-radius: 8px;
    font-family: var(--font-body); font-size: 0.85rem;
    color: var(--dark); outline: none; background: #fff;
    cursor: pointer; appearance: none;
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%2394A3B8' d='M6 8L1 3h10z'/%3E%3C/svg%3E");
    background-repeat: no-repeat; background-position: right 10px center;
    transition: border-color 0.2s;
  }

  .filter-select:focus { border-color: var(--teal); }

  .inv-table-wrap {
    background: #fff; border: 1px solid var(--silver);
    border-radius: 12px; overflow: hidden;
  }

  .inv-table { width: 100%; border-collapse: collapse; font-size: 0.82rem; }

  .inv-table th {
    text-align: left; font-size: 0.7rem; font-weight: 600;
    text-transform: uppercase; letter-spacing: 0.07em;
    color: var(--text-muted); padding: 10px 14px;
    background: #F8FAFC; border-bottom: 1px solid var(--silver);
    white-space: nowrap;
  }

  .inv-table td {
    padding: 10px 14px; color: #334155;
    border-bottom: 1px solid #F1F5F9; vertical-align: middle;
  }

  .inv-table tr:last-child td { border-bottom: none; }
  .inv-table tr:hover td { background: #F8FAFC; }

  .product-name  { font-weight: 500; color: var(--dark); display: flex; align-items: center; gap: 6px; }
  .product-brand { font-size: 0.72rem; color: var(--text-muted); margin-top: 1px; }
  .product-unit  { font-size: 0.7rem; color: #94A3B8; margin-top: 1px; }

  .rx-badge {
    font-size: 0.62rem; font-weight: 700;
    background: #FEF3C7; color: #B45309;
    padding: 1px 5px; border-radius: 4px; border: 1px solid #FCD34D;
  }

  .category-badge {
    font-size: 0.7rem; padding: 2px 8px; border-radius: 99px;
    background: rgba(13,115,119,0.08); color: var(--teal);
    font-weight: 500; white-space: nowrap;
  }

  .branch-name { font-size: 0.78rem; color: #475569; white-space: nowrap; }
  .lot-text    { font-family: monospace; font-size: 0.75rem; color: var(--text-muted); }
  .price-text  { font-weight: 600; color: var(--teal); }

  .expiry-date { font-size: 0.78rem; color: #475569; display: flex; align-items: center; gap: 6px; }
  .expiry-date.expiry-warn     { color: #B45309; }
  .expiry-date.expiry-critical { color: #DC2626; font-weight: 600; }

  .expiry-days {
    font-size: 0.65rem; font-weight: 700;
    background: #FEF3C7; color: #B45309;
    padding: 1px 5px; border-radius: 4px;
  }

  .expiry-date.expiry-critical .expiry-days { background: #FEE2E2; color: #DC2626; }

  .stock-num {
    font-family: var(--font-head); font-size: 1rem;
    font-weight: 700; display: flex; align-items: baseline; gap: 4px;
  }

  .stock-num.stock-ok   { color: #059669; }
  .stock-num.stock-mid  { color: #B45309; }
  .stock-num.stock-low  { color: #DC2626; }
  .stock-num.stock-zero { color: #94A3B8; }

  .stock-min { font-size: 0.65rem; font-weight: 400; color: var(--text-muted); }

  .status-badge { font-size: 0.7rem; font-weight: 600; padding: 3px 8px; border-radius: 99px; white-space: nowrap; }
  .status-badge.ok       { background: #DCFCE7; color: #059669; }
  .status-badge.low      { background: #FEF3C7; color: #B45309; }
  .status-badge.expiring { background: #FEE2E2; color: #DC2626; }
  .status-badge.zero     { background: #F1F5F9; color: #94A3B8; }

  .inv-loading {
    display: flex; flex-direction: column; align-items: center;
    justify-content: center; padding: 3rem; gap: 1rem;
    color: var(--text-muted); font-size: 0.85rem;
  }

  .inv-spinner {
    width: 28px; height: 28px;
    border: 3px solid var(--silver); border-top-color: var(--teal);
    border-radius: 50%; animation: spin 0.7s linear infinite;
  }

  @keyframes spin { to { transform: rotate(360deg); } }

  .inv-empty { padding: 3rem; text-align: center; font-size: 0.85rem; color: var(--text-muted); }

  .inv-count { margin-top: 0.75rem; font-size: 0.75rem; color: var(--text-muted); text-align: right; }
`;