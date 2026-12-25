"use client";

// Punto de Venta (POS) — pantalla principal de ventas.
// El vendedor busca productos, los agrega al carrito,
// registra el pago y el sistema descuenta el stock automáticamente.

import { useSession } from "next-auth/react";
import { useEffect, useState, useCallback } from "react";
import { CartItem, Product } from "@/types";

export default function POSPage() {
  const { data: session } = useSession();

  // ── Estado del POS ───────────────────────────────────────
  const [search,      setSearch]      = useState("");
  const [products,    setProducts]    = useState<Product[]>([]);
  const [cart,        setCart]        = useState<CartItem[]>([]);
  const [cashSession, setCashSession] = useState<{ id: string } | null>(null);
  const [searching,   setSearching]   = useState(false);
  const [showPayment, setShowPayment] = useState(false);
  const [paid,        setPaid]        = useState("");
  const [note,        setNote]        = useState("");
  const [processing,  setProcessing]  = useState(false);
  const [saleSuccess, setSaleSuccess] = useState(false);
  const [error,       setError]       = useState("");

  // ── Cargar sesión de caja activa al montar ───────────────
  useEffect(() => {
    async function fetchCashSession() {
      const res = await fetch("/api/cash-sessions");
      if (res.ok) {
        const data = await res.json();
        setCashSession(data.cashSession);
      }
    }
    fetchCashSession();
  }, []);

  // ── Buscar productos con debounce ────────────────────────
  // Espera 300ms después de que el usuario deja de escribir
  // antes de hacer la petición, para no saturar la API.
  useEffect(() => {
    // Si el campo está vacío, limpiar resultados después del debounce
    const timer = setTimeout(async () => {
      if (!search.trim()) {
        setProducts([]);
        return;
      }
      setSearching(true);
      try {
        const res = await fetch(`/api/products?search=${encodeURIComponent(search)}`);
        if (res.ok) setProducts(await res.json());
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  // ── Agregar producto al carrito ──────────────────────────
  const addToCart = useCallback((product: Product) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (existing) {
        // Si ya está en el carrito, incrementar cantidad
        return prev.map((i) =>
          i.productId === product.id
            ? { ...i, quantity: i.quantity + 1, subtotal: (i.quantity + 1) * i.unitPrice }
            : i
        );
      }
      // Si no está, agregar como nueva línea
      return [...prev, {
        productId:      product.id,
        genericName:    product.genericName,
        commercialName: product.commercialName,
        unit:           product.unit,
        quantity:       1,
        unitPrice:      Number(product.salePrice),
        subtotal:       Number(product.salePrice),
      }];
    });
    setSearch("");
    setProducts([]);
  }, []);

  // ── Cambiar cantidad de un ítem del carrito ──────────────
  const updateQty = (productId: string, qty: number) => {
    if (qty <= 0) { removeFromCart(productId); return; }
    setCart((prev) =>
      prev.map((i) =>
        i.productId === productId
          ? { ...i, quantity: qty, subtotal: qty * i.unitPrice }
          : i
      )
    );
  };

  // ── Eliminar ítem del carrito ────────────────────────────
  const removeFromCart = (productId: string) => {
    setCart((prev) => prev.filter((i) => i.productId !== productId));
  };

  // ── Calcular totales ─────────────────────────────────────
  const total  = cart.reduce((s, i) => s + i.subtotal, 0);
  const paidNum = parseFloat(paid) || 0;
  const change  = paidNum - total;

  // ── Limpiar carrito ──────────────────────────────────────
  const clearCart = () => {
    setCart([]);
    setPaid("");
    setNote("");
    setShowPayment(false);
    setSaleSuccess(false);
    setError("");
  };

  // ── Registrar venta ──────────────────────────────────────
  async function handleSale() {
    if (!cashSession) { setError("Debes abrir la caja antes de vender"); return; }
    if (cart.length === 0) { setError("El carrito está vacío"); return; }
    if (paidNum < total)   { setError("El monto pagado es insuficiente"); return; }

    setProcessing(true);
    setError("");

    try {
      const res = await fetch("/api/sales", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items:         cart,
          total,
          paid:          paidNum,
          change:        change > 0 ? change : 0,
          cashSessionId: cashSession.id,
          note:          note || undefined,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "Error al registrar la venta");
        return;
      }

      // Venta exitosa
      setSaleSuccess(true);
      setTimeout(() => { clearCart(); }, 2500);

    } catch {
      setError("Error de conexión. Intenta nuevamente.");
    } finally {
      setProcessing(false);
    }
  }

  const formatBs = (n: number) =>
    `Bs. ${n.toLocaleString("es-BO", { minimumFractionDigits: 2 })}`;

  return (
    <>
      <style>{posStyles}</style>

      {/* Alerta: sin caja abierta */}
      {!cashSession && (
        <div className="pos-alert">
          <span>⚠</span>
          No hay una sesión de caja abierta. Ve a{" "}
          <a href="/caja">Caja y Turnos</a> para abrir el turno antes de vender.
        </div>
      )}

      <div className="pos-layout">

        {/* ── Panel izquierdo: búsqueda y carrito ── */}
        <div className="pos-left">

          {/* Buscador de productos */}
          <div className="pos-search-wrap">
            <span className="pos-search-icon">⊞</span>
            <input
              className="pos-search"
              type="text"
              placeholder="Buscar medicamento por nombre genérico o comercial..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              autoFocus
              disabled={!cashSession}
            />
            {searching && <span className="pos-search-spinner" />}
          </div>

          {/* Resultados de búsqueda */}
          {products.length > 0 && (
            <div className="pos-results">
              {products.map((p) => (
                <button
                  key={p.id}
                  className="pos-result-item"
                  onClick={() => addToCart(p)}
                >
                  <div className="pos-result-main">
                    <span className="pos-result-name">{p.genericName}</span>
                    {p.commercialName && (
                      <span className="pos-result-brand">({p.commercialName})</span>
                    )}
                    {p.requiresPrescription && (
                      <span className="pos-result-rx">Rx</span>
                    )}
                  </div>
                  <div className="pos-result-right">
                    <span className="pos-result-unit">{p.unit}</span>
                    <span className="pos-result-price">{formatBs(Number(p.salePrice))}</span>
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* Carrito */}
          <div className="pos-cart">
            <div className="pos-cart-header">
              <h2 className="pos-cart-title">
                Carrito
                {cart.length > 0 && (
                  <span className="pos-cart-count">{cart.length}</span>
                )}
              </h2>
              {cart.length > 0 && (
                <button className="pos-clear-btn" onClick={clearCart}>
                  Limpiar
                </button>
              )}
            </div>

            {/* Ítems del carrito */}
            {cart.length === 0 ? (
              <div className="pos-cart-empty">
                <div className="pos-cart-empty-icon">⊡</div>
                <p>El carrito está vacío</p>
                <span>Busca un medicamento para comenzar</span>
              </div>
            ) : (
              <div className="pos-cart-items">
                {/* Cabecera de columnas */}
                <div className="pos-cart-cols">
                  <span>Producto</span>
                  <span>Precio</span>
                  <span>Cantidad</span>
                  <span>Subtotal</span>
                  <span />
                </div>

                {cart.map((item) => (
                  <div key={item.productId} className="pos-cart-item">
                    {/* Nombre del producto */}
                    <div className="pos-item-name">
                      <span>{item.genericName}</span>
                      <small>{item.unit}</small>
                    </div>

                    {/* Precio unitario */}
                    <span className="pos-item-price">
                      {formatBs(item.unitPrice)}
                    </span>

                    {/* Control de cantidad */}
                    <div className="pos-qty-control">
                      <button onClick={() => updateQty(item.productId, item.quantity - 1)}>−</button>
                      <span>{item.quantity}</span>
                      <button onClick={() => updateQty(item.productId, item.quantity + 1)}>+</button>
                    </div>

                    {/* Subtotal */}
                    <span className="pos-item-subtotal">
                      {formatBs(item.subtotal)}
                    </span>

                    {/* Eliminar ítem */}
                    <button
                      className="pos-item-remove"
                      onClick={() => removeFromCart(item.productId)}
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ── Panel derecho: resumen y pago ── */}
        <div className="pos-right">
          <div className="pos-summary">
            <h2 className="pos-summary-title">Resumen de venta</h2>

            {/* Vendedor y sucursal */}
            <div className="pos-summary-info">
              <div className="pos-info-row">
                <span>Vendedor</span>
                <span>{session?.user?.name}</span>
              </div>
              <div className="pos-info-row">
                <span>Estado de caja</span>
                <span className={cashSession ? "status-open" : "status-closed"}>
                  {cashSession ? "● Abierta" : "● Cerrada"}
                </span>
              </div>
            </div>

            {/* Total */}
            <div className="pos-total-box">
              <span>Total a cobrar</span>
              <span className="pos-total-amount">{formatBs(total)}</span>
            </div>

            {/* Sección de pago */}
            {!showPayment ? (
              <button
                className="pos-pay-btn"
                onClick={() => setShowPayment(true)}
                disabled={cart.length === 0 || !cashSession}
              >
                Proceder al pago →
              </button>
            ) : (
              <div className="pos-payment">
                {/* Monto pagado */}
                <div className="pos-pay-field">
                  <label>Monto recibido (Bs.)</label>
                  <input
                    type="number"
                    placeholder="0.00"
                    value={paid}
                    onChange={(e) => setPaid(e.target.value)}
                    min={total}
                    step="0.50"
                    autoFocus
                  />
                </div>

                {/* Vuelto calculado */}
                <div className={`pos-change-box ${change >= 0 ? "positive" : "negative"}`}>
                  <span>Vuelto</span>
                  <span className="pos-change-amount">
                    {formatBs(change >= 0 ? change : 0)}
                  </span>
                </div>

                {/* Nota opcional (receta) */}
                <div className="pos-pay-field">
                  <label>Nota / N° receta (opcional)</label>
                  <input
                    type="text"
                    placeholder="ej: Receta #1234"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    maxLength={100}
                  />
                </div>

                {/* Error */}
                {error && (
                  <div className="pos-error">⚠ {error}</div>
                )}

                {/* Botón confirmar venta */}
                {saleSuccess ? (
                  <div className="pos-success">
                    ✓ ¡Venta registrada exitosamente!
                  </div>
                ) : (
                  <button
                    className="pos-confirm-btn"
                    onClick={handleSale}
                    disabled={processing || paidNum < total}
                  >
                    {processing ? (
                      <><span className="pos-spinner" /> Procesando...</>
                    ) : (
                      "✓ Confirmar venta"
                    )}
                  </button>
                )}

                {/* Cancelar pago */}
                <button
                  className="pos-cancel-btn"
                  onClick={() => { setShowPayment(false); setError(""); }}
                  disabled={processing}
                >
                  Cancelar
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

// ── Estilos del POS ──────────────────────────────────────────
const posStyles = `
  @import url('https://fonts.googleapis.com/css2?family=Sora:wght@400;500;600;700&family=DM+Sans:wght@300;400;500&display=swap');

  :root {
    --teal:       #0D7377;
    --teal-mid:   #0A9396;
    --dark:       #0A0F1E;
    --white:      #F8FAFB;
    --silver:     #E2E8F0;
    --text-muted: #94A3B8;
    --font-head:  'Sora', sans-serif;
    --font-body:  'DM Sans', sans-serif;
  }

  /* Alerta de caja cerrada */
  .pos-alert {
    background: #FEF3C7;
    border: 1px solid #FCD34D;
    border-radius: 10px;
    padding: 10px 16px;
    font-size: 0.82rem;
    color: #B45309;
    margin-bottom: 1rem;
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .pos-alert a {
    color: var(--teal);
    font-weight: 600;
    text-decoration: underline;
  }

  /* Layout principal */
  .pos-layout {
    display: grid;
    grid-template-columns: 1fr 320px;
    gap: 1rem;
    height: calc(100vh - 120px);
  }

  /* Panel izquierdo */
  .pos-left {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    min-height: 0;
  }

  /* Buscador */
  .pos-search-wrap {
    position: relative;
    display: flex;
    align-items: center;
  }

  .pos-search-icon {
    position: absolute;
    left: 14px;
    font-size: 16px;
    color: var(--text-muted);
    pointer-events: none;
  }

  .pos-search {
    width: 100%;
    padding: 13px 14px 13px 44px;
    border: 1.5px solid var(--silver);
    border-radius: 10px;
    font-family: var(--font-body);
    font-size: 0.88rem;
    color: var(--dark);
    background: #fff;
    outline: none;
    transition: border-color 0.2s, box-shadow 0.2s;
  }

  .pos-search:focus {
    border-color: var(--teal);
    box-shadow: 0 0 0 3px rgba(13,115,119,0.1);
  }

  .pos-search:disabled {
    background: #F8FAFC;
    cursor: not-allowed;
  }

  .pos-search-spinner {
    position: absolute;
    right: 14px;
    width: 16px; height: 16px;
    border: 2px solid var(--silver);
    border-top-color: var(--teal);
    border-radius: 50%;
    animation: spin 0.7s linear infinite;
  }

  @keyframes spin { to { transform: rotate(360deg); } }

  /* Resultados de búsqueda */
  .pos-results {
    background: #fff;
    border: 1.5px solid var(--silver);
    border-radius: 10px;
    overflow: hidden;
    box-shadow: 0 4px 20px rgba(0,0,0,0.08);
  }

  .pos-result-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    padding: 10px 16px;
    background: none;
    border: none;
    border-bottom: 1px solid #F1F5F9;
    cursor: pointer;
    text-align: left;
    transition: background 0.15s;
    gap: 12px;
  }

  .pos-result-item:last-child { border-bottom: none; }
  .pos-result-item:hover      { background: rgba(13,115,119,0.04); }

  .pos-result-main {
    display: flex;
    align-items: center;
    gap: 8px;
    flex: 1;
  }

  .pos-result-name {
    font-size: 0.85rem;
    font-weight: 500;
    color: var(--dark);
  }

  .pos-result-brand {
    font-size: 0.78rem;
    color: var(--text-muted);
  }

  .pos-result-rx {
    font-size: 0.65rem;
    font-weight: 700;
    background: #FEF3C7;
    color: #B45309;
    padding: 1px 5px;
    border-radius: 4px;
    border: 1px solid #FCD34D;
  }

  .pos-result-right {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 2px;
  }

  .pos-result-unit  { font-size: 0.7rem; color: var(--text-muted); }
  .pos-result-price { font-size: 0.88rem; font-weight: 600; color: var(--teal); }

  /* Carrito */
  .pos-cart {
    background: #fff;
    border: 1.5px solid var(--silver);
    border-radius: 12px;
    flex: 1;
    display: flex;
    flex-direction: column;
    min-height: 0;
    overflow: hidden;
  }

  .pos-cart-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 1rem 1.25rem;
    border-bottom: 1px solid var(--silver);
  }

  .pos-cart-title {
    font-family: var(--font-head);
    font-size: 0.95rem;
    font-weight: 600;
    color: var(--dark);
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .pos-cart-count {
    background: var(--teal);
    color: #fff;
    font-size: 0.7rem;
    font-weight: 700;
    width: 20px; height: 20px;
    border-radius: 50%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  .pos-clear-btn {
    font-size: 0.75rem;
    color: #EF4444;
    background: none;
    border: 1px solid #FECACA;
    border-radius: 6px;
    padding: 4px 10px;
    cursor: pointer;
    transition: all 0.15s;
    font-family: var(--font-body);
  }

  .pos-clear-btn:hover { background: #FEF2F2; }

  /* Estado vacío del carrito */
  .pos-cart-empty {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8px;
    color: var(--text-muted);
    padding: 2rem;
  }

  .pos-cart-empty-icon { font-size: 2.5rem; opacity: 0.3; }
  .pos-cart-empty p    { font-size: 0.88rem; font-weight: 500; color: #64748B; }
  .pos-cart-empty span { font-size: 0.78rem; }

  /* Items del carrito */
  .pos-cart-items {
    flex: 1;
    overflow-y: auto;
    padding: 0.5rem 0;
  }

  .pos-cart-cols {
    display: grid;
    grid-template-columns: 1fr 100px 110px 100px 32px;
    padding: 6px 1.25rem;
    font-size: 0.7rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.07em;
    color: var(--text-muted);
    border-bottom: 1px solid #F1F5F9;
    margin-bottom: 4px;
  }

  .pos-cart-item {
    display: grid;
    grid-template-columns: 1fr 100px 110px 100px 32px;
    align-items: center;
    padding: 10px 1.25rem;
    border-bottom: 1px solid #F8FAFC;
    transition: background 0.1s;
  }

  .pos-cart-item:hover { background: #F8FAFC; }
  .pos-cart-item:last-child { border-bottom: none; }

  .pos-item-name span {
    display: block;
    font-size: 0.83rem;
    font-weight: 500;
    color: var(--dark);
  }

  .pos-item-name small {
    font-size: 0.7rem;
    color: var(--text-muted);
  }

  .pos-item-price {
    font-size: 0.82rem;
    color: #475569;
  }

  .pos-qty-control {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .pos-qty-control button {
    width: 26px; height: 26px;
    border-radius: 6px;
    border: 1.5px solid var(--silver);
    background: #fff;
    cursor: pointer;
    font-size: 14px;
    font-weight: 600;
    color: var(--dark);
    display: flex;
    align-items: center;
    justify-content: center;
    transition: all 0.15s;
    line-height: 1;
  }

  .pos-qty-control button:hover {
    border-color: var(--teal);
    color: var(--teal);
  }

  .pos-qty-control span {
    font-size: 0.88rem;
    font-weight: 600;
    color: var(--dark);
    min-width: 24px;
    text-align: center;
  }

  .pos-item-subtotal {
    font-size: 0.85rem;
    font-weight: 600;
    color: var(--teal);
  }

  .pos-item-remove {
    width: 24px; height: 24px;
    border-radius: 50%;
    border: none;
    background: none;
    cursor: pointer;
    font-size: 11px;
    color: var(--text-muted);
    display: flex;
    align-items: center;
    justify-content: center;
    transition: all 0.15s;
  }

  .pos-item-remove:hover {
    background: #FEF2F2;
    color: #EF4444;
  }

  /* ── Panel derecho: resumen ── */
  .pos-right { min-height: 0; }

  .pos-summary {
    background: #fff;
    border: 1.5px solid var(--silver);
    border-radius: 12px;
    padding: 1.25rem;
    display: flex;
    flex-direction: column;
    gap: 1rem;
    position: sticky;
    top: 70px;
  }

  .pos-summary-title {
    font-family: var(--font-head);
    font-size: 0.95rem;
    font-weight: 600;
    color: var(--dark);
  }

  .pos-summary-info {
    background: #F8FAFC;
    border-radius: 8px;
    padding: 10px 12px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .pos-info-row {
    display: flex;
    justify-content: space-between;
    font-size: 0.78rem;
    color: var(--text-muted);
  }

  .pos-info-row span:last-child { color: var(--dark); font-weight: 500; }

  .status-open   { color: #059669 !important; }
  .status-closed { color: #EF4444 !important; }

  /* Total */
  .pos-total-box {
    display: flex;
    justify-content: space-between;
    align-items: center;
    background: rgba(13,115,119,0.06);
    border: 1px solid rgba(13,115,119,0.15);
    border-radius: 10px;
    padding: 12px 14px;
  }

  .pos-total-box span:first-child {
    font-size: 0.8rem;
    color: var(--text-muted);
    font-weight: 500;
  }

  .pos-total-amount {
    font-family: var(--font-head);
    font-size: 1.3rem;
    font-weight: 700;
    color: var(--teal);
    letter-spacing: -0.02em;
  }

  /* Botón proceder al pago */
  .pos-pay-btn {
    width: 100%;
    padding: 13px;
    background: linear-gradient(135deg, var(--teal), var(--teal-mid));
    color: #fff;
    border: none;
    border-radius: 10px;
    font-family: var(--font-head);
    font-size: 0.88rem;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.2s;
    box-shadow: 0 4px 16px rgba(13,115,119,0.3);
  }

  .pos-pay-btn:hover:not(:disabled) {
    transform: translateY(-1px);
    box-shadow: 0 6px 20px rgba(13,115,119,0.4);
  }

  .pos-pay-btn:disabled {
    opacity: 0.5;
    cursor: not-allowed;
    transform: none;
  }

  /* Sección de pago */
  .pos-payment {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  .pos-pay-field { display: flex; flex-direction: column; gap: 5px; }

  .pos-pay-field label {
    font-size: 0.75rem;
    font-weight: 500;
    color: var(--dark);
  }

  .pos-pay-field input {
    padding: 10px 12px;
    border: 1.5px solid var(--silver);
    border-radius: 8px;
    font-family: var(--font-body);
    font-size: 0.88rem;
    color: var(--dark);
    outline: none;
    transition: border-color 0.2s;
  }

  .pos-pay-field input:focus {
    border-color: var(--teal);
    box-shadow: 0 0 0 3px rgba(13,115,119,0.1);
  }

  /* Vuelto */
  .pos-change-box {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 10px 12px;
    border-radius: 8px;
    background: #F0FDF4;
    border: 1px solid #BBF7D0;
  }

  .pos-change-box.negative {
    background: #FEF2F2;
    border-color: #FECACA;
  }

  .pos-change-box span:first-child {
    font-size: 0.78rem;
    color: #64748B;
    font-weight: 500;
  }

  .pos-change-amount {
    font-family: var(--font-head);
    font-size: 1.1rem;
    font-weight: 700;
    color: #059669;
  }

  .pos-change-box.negative .pos-change-amount { color: #EF4444; }

  /* Botón confirmar */
  .pos-confirm-btn {
    width: 100%;
    padding: 12px;
    background: #059669;
    color: #fff;
    border: none;
    border-radius: 10px;
    font-family: var(--font-head);
    font-size: 0.88rem;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.2s;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
  }

  .pos-confirm-btn:hover:not(:disabled) { background: #047857; }
  .pos-confirm-btn:disabled { opacity: 0.6; cursor: not-allowed; }

  .pos-spinner {
    width: 14px; height: 14px;
    border: 2px solid rgba(255,255,255,0.4);
    border-top-color: #fff;
    border-radius: 50%;
    animation: spin 0.7s linear infinite;
    display: inline-block;
  }

  /* Botón cancelar */
  .pos-cancel-btn {
    width: 100%;
    padding: 10px;
    background: none;
    color: var(--text-muted);
    border: 1px solid var(--silver);
    border-radius: 8px;
    font-family: var(--font-body);
    font-size: 0.82rem;
    cursor: pointer;
    transition: all 0.15s;
  }

  .pos-cancel-btn:hover { background: #F8FAFC; color: var(--dark); }

  /* Mensajes */
  .pos-error {
    background: #FEF2F2;
    border: 1px solid #FECACA;
    border-radius: 8px;
    padding: 8px 12px;
    font-size: 0.8rem;
    color: #DC2626;
  }

  .pos-success {
    background: #F0FDF4;
    border: 1px solid #BBF7D0;
    border-radius: 8px;
    padding: 12px;
    font-size: 0.85rem;
    font-weight: 600;
    color: #059669;
    text-align: center;
    animation: fadeIn 0.3s ease;
  }

  @keyframes fadeIn { from { opacity: 0; transform: scale(0.97); } to { opacity: 1; transform: scale(1); } }
`;