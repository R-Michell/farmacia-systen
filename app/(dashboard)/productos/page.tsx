"use client";

// Pantalla de Gestión de Productos (CRUD).
// Solo accesible para ADMIN.
// Permite crear, editar y desactivar medicamentos del catálogo global.

import { useEffect, useState } from "react";
import { Product } from "@/types";

// Estado inicial vacío para el formulario
const emptyForm = {
  genericName:          "",
  commercialName:       "",
  category:             "",
  laboratory:           "",
  unit:                 "",
  salePrice:            "",
  purchasePrice:        "",
  minStock:             "5",
  requiresPrescription: false,
};

export default function ProductosPage() {
  // ── Estado ───────────────────────────────────────────────
  const [products,   setProducts]   = useState<Product[]>([]);
  const [loading,    setLoading]    = useState(true);
  const [search,     setSearch]     = useState("");
  const [showForm,   setShowForm]   = useState(false);
  const [editingId,  setEditingId]  = useState<string | null>(null);
  const [form,       setForm]       = useState(emptyForm);
  const [saving,     setSaving]     = useState(false);
  const [error,      setError]      = useState("");

  // ── Cargar productos ─────────────────────────────────────
  async function loadProducts() {
    setLoading(true);
    try {
      const params = search ? `?search=${encodeURIComponent(search)}` : "";
      const res = await fetch(`/api/products${params}`);
      if (res.ok) setProducts(await res.json());
    } finally {
      setLoading(false);
    }
  }

  // Cargar al montar y cuando cambia la búsqueda (con debounce)
  useEffect(() => {
    const timer = setTimeout(() => { loadProducts(); }, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  // ── Abrir formulario para crear ──────────────────────────
  function openCreate() {
    setForm(emptyForm);
    setEditingId(null);
    setError("");
    setShowForm(true);
  }

  // ── Abrir formulario para editar ─────────────────────────
  function openEdit(product: Product) {
    setForm({
      genericName:          product.genericName,
      commercialName:       product.commercialName ?? "",
      category:             product.category,
      laboratory:           product.laboratory ?? "",
      unit:                 product.unit,
      salePrice:            String(product.salePrice),
      purchasePrice:        "",
      minStock:             String(product.minStock),
      requiresPrescription: product.requiresPrescription,
    });
    setEditingId(product.id);
    setError("");
    setShowForm(true);
  }

  // ── Guardar (crear o actualizar) ─────────────────────────
  async function handleSave() {
    // Validaciones básicas en el frontend
    if (!form.genericName.trim()) { setError("El nombre genérico es requerido"); return; }
    if (!form.category.trim())    { setError("La categoría es requerida"); return; }
    if (!form.unit.trim())        { setError("La unidad es requerida"); return; }
    if (!form.salePrice || Number(form.salePrice) <= 0) {
      setError("El precio de venta debe ser mayor a 0"); return;
    }

    setSaving(true);
    setError("");

    const payload = {
      genericName:          form.genericName.trim(),
      commercialName:       form.commercialName.trim() || undefined,
      category:             form.category.trim(),
      laboratory:           form.laboratory.trim() || undefined,
      unit:                 form.unit.trim(),
      salePrice:            Number(form.salePrice),
      purchasePrice:        form.purchasePrice ? Number(form.purchasePrice) : undefined,
      minStock:             Number(form.minStock),
      requiresPrescription: form.requiresPrescription,
    };

    try {
      const url    = editingId ? `/api/products/${editingId}` : "/api/products";
      const method = editingId ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "Error al guardar el producto");
        return;
      }

      // Éxito: cerrar formulario y recargar lista
      setShowForm(false);
      await loadProducts();
    } catch {
      setError("Error de conexión. Intenta nuevamente.");
    } finally {
      setSaving(false);
    }
  }

  // ── Desactivar producto ──────────────────────────────────
  async function handleDeactivate(id: string) {
    if (!confirm("¿Desactivar este producto? No se eliminará, pero dejará de aparecer en el catálogo.")) {
      return;
    }
    const res = await fetch(`/api/products/${id}`, { method: "DELETE" });
    if (res.ok) await loadProducts();
  }

  const formatBs = (n: number) =>
    `Bs. ${Number(n).toLocaleString("es-BO", { minimumFractionDigits: 2 })}`;

  // Categorías para el datalist
  const categories = [...new Set(products.map((p) => p.category))].sort();

  return (
    <>
      <style>{prodStyles}</style>

      {/* Encabezado */}
      <div className="prod-header">
        <div>
          <h1 className="prod-title">Productos</h1>
          <p className="prod-subtitle">Catálogo global de medicamentos</p>
        </div>
        <button className="btn-new" onClick={openCreate}>
          + Nuevo medicamento
        </button>
      </div>

      {/* Búsqueda */}
      <div className="prod-search-wrap">
        <span className="prod-search-icon">⊞</span>
        <input
          className="prod-search"
          type="text"
          placeholder="Buscar por nombre genérico o comercial..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {/* Tabla de productos */}
      <div className="prod-table-wrap">
        {loading ? (
          <div className="prod-loading">
            <div className="prod-spinner" />
            <p>Cargando productos...</p>
          </div>
        ) : products.length === 0 ? (
          <div className="prod-empty">
            <p>No se encontraron productos</p>
          </div>
        ) : (
          <table className="prod-table">
            <thead>
              <tr>
                <th>Medicamento</th>
                <th>Categoría</th>
                <th>Laboratorio</th>
                <th>Unidad</th>
                <th>Precio venta</th>
                <th>Stock mín.</th>
                <th>Receta</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id}>
                  <td>
                    <div className="prod-name">{p.genericName}</div>
                    {p.commercialName && (
                      <div className="prod-brand">{p.commercialName}</div>
                    )}
                  </td>
                  <td>
                    <span className="category-badge">{p.category}</span>
                  </td>
                  <td className="prod-lab">{p.laboratory ?? "—"}</td>
                  <td className="prod-unit">{p.unit}</td>
                  <td className="prod-price">{formatBs(Number(p.salePrice))}</td>
                  <td className="prod-minstock">{p.minStock}</td>
                  <td>
                    {p.requiresPrescription ? (
                      <span className="rx-badge">Rx</span>
                    ) : (
                      <span className="free-badge">Libre</span>
                    )}
                  </td>
                  <td>
                    <div className="prod-actions">
                      <button className="action-btn edit" onClick={() => openEdit(p)}>
                        Editar
                      </button>
                      <button className="action-btn delete" onClick={() => handleDeactivate(p.id)}>
                        Desactivar
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {!loading && products.length > 0 && (
        <div className="prod-count">{products.length} productos activos</div>
      )}

      {/* ── Modal de formulario ── */}
      {showForm && (
        <div className="modal-overlay" onClick={() => setShowForm(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">
                {editingId ? "Editar medicamento" : "Nuevo medicamento"}
              </h2>
              <button className="modal-close" onClick={() => setShowForm(false)}>✕</button>
            </div>

            <div className="modal-body">
              {/* Nombre genérico y comercial */}
              <div className="form-row">
                <div className="form-field">
                  <label>Nombre genérico *</label>
                  <input
                    type="text"
                    value={form.genericName}
                    onChange={(e) => setForm({ ...form, genericName: e.target.value })}
                    placeholder="ej: Paracetamol"
                  />
                </div>
                <div className="form-field">
                  <label>Nombre comercial</label>
                  <input
                    type="text"
                    value={form.commercialName}
                    onChange={(e) => setForm({ ...form, commercialName: e.target.value })}
                    placeholder="ej: Panadol"
                  />
                </div>
              </div>

              {/* Categoría y laboratorio */}
              <div className="form-row">
                <div className="form-field">
                  <label>Categoría *</label>
                  <input
                    type="text"
                    list="categories"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    placeholder="ej: Analgésico"
                  />
                  <datalist id="categories">
                    {categories.map((c) => <option key={c} value={c} />)}
                  </datalist>
                </div>
                <div className="form-field">
                  <label>Laboratorio</label>
                  <input
                    type="text"
                    value={form.laboratory}
                    onChange={(e) => setForm({ ...form, laboratory: e.target.value })}
                    placeholder="ej: Bayer"
                  />
                </div>
              </div>

              {/* Unidad y precio */}
              <div className="form-row">
                <div className="form-field">
                  <label>Unidad de medida *</label>
                  <input
                    type="text"
                    value={form.unit}
                    onChange={(e) => setForm({ ...form, unit: e.target.value })}
                    placeholder="ej: Tableta 500mg"
                  />
                </div>
                <div className="form-field">
                  <label>Precio de venta (Bs.) *</label>
                  <input
                    type="number"
                    step="0.01"
                    value={form.salePrice}
                    onChange={(e) => setForm({ ...form, salePrice: e.target.value })}
                    placeholder="0.00"
                  />
                </div>
              </div>

              {/* Precio compra y stock mínimo */}
              <div className="form-row">
                <div className="form-field">
                  <label>Precio de compra (Bs.)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={form.purchasePrice}
                    onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })}
                    placeholder="0.00"
                  />
                </div>
                <div className="form-field">
                  <label>Stock mínimo *</label>
                  <input
                    type="number"
                    value={form.minStock}
                    onChange={(e) => setForm({ ...form, minStock: e.target.value })}
                    placeholder="5"
                  />
                </div>
              </div>

              {/* Requiere receta */}
              <label className="checkbox-field">
                <input
                  type="checkbox"
                  checked={form.requiresPrescription}
                  onChange={(e) => setForm({ ...form, requiresPrescription: e.target.checked })}
                />
                <span>Requiere receta médica</span>
              </label>

              {/* Error */}
              {error && <div className="form-error">⚠ {error}</div>}
            </div>

            {/* Acciones */}
            <div className="modal-footer">
              <button className="btn-cancel" onClick={() => setShowForm(false)} disabled={saving}>
                Cancelar
              </button>
              <button className="btn-save" onClick={handleSave} disabled={saving}>
                {saving ? <><span className="btn-spinner" /> Guardando...</> :
                  editingId ? "Guardar cambios" : "Crear medicamento"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// ── Estilos ──────────────────────────────────────────────────
const prodStyles = `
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

  .prod-header {
    display: flex; align-items: flex-start;
    justify-content: space-between; margin-bottom: 1.25rem;
  }

  .prod-title {
    font-family: var(--font-head);
    font-size: 1.4rem; font-weight: 700;
    color: var(--dark); letter-spacing: -0.03em; margin-bottom: 0.2rem;
  }

  .prod-subtitle { font-size: 0.82rem; color: var(--text-muted); }

  .btn-new {
    padding: 10px 18px;
    background: linear-gradient(135deg, var(--teal), var(--teal-mid));
    color: #fff; border: none; border-radius: 10px;
    font-family: var(--font-head); font-size: 0.85rem; font-weight: 600;
    cursor: pointer; transition: all 0.2s;
    box-shadow: 0 4px 14px rgba(13,115,119,0.3);
  }

  .btn-new:hover { transform: translateY(-1px); box-shadow: 0 6px 18px rgba(13,115,119,0.4); }

  /* Búsqueda */
  .prod-search-wrap { position: relative; margin-bottom: 1rem; }

  .prod-search-icon {
    position: absolute; left: 14px; top: 50%;
    transform: translateY(-50%); color: var(--text-muted); pointer-events: none;
  }

  .prod-search {
    width: 100%; max-width: 400px;
    padding: 10px 14px 10px 40px;
    border: 1.5px solid var(--silver); border-radius: 10px;
    font-family: var(--font-body); font-size: 0.85rem;
    color: var(--dark); outline: none; background: #fff;
    transition: border-color 0.2s;
  }

  .prod-search:focus { border-color: var(--teal); box-shadow: 0 0 0 3px rgba(13,115,119,0.1); }

  /* Tabla */
  .prod-table-wrap {
    background: #fff; border: 1px solid var(--silver);
    border-radius: 12px; overflow: hidden;
  }

  .prod-table { width: 100%; border-collapse: collapse; font-size: 0.82rem; }

  .prod-table th {
    text-align: left; font-size: 0.7rem; font-weight: 600;
    text-transform: uppercase; letter-spacing: 0.07em;
    color: var(--text-muted); padding: 10px 14px;
    background: #F8FAFC; border-bottom: 1px solid var(--silver);
    white-space: nowrap;
  }

  .prod-table td {
    padding: 10px 14px; color: #334155;
    border-bottom: 1px solid #F1F5F9; vertical-align: middle;
  }

  .prod-table tr:last-child td { border-bottom: none; }
  .prod-table tr:hover td { background: #F8FAFC; }

  .prod-name  { font-weight: 500; color: var(--dark); }
  .prod-brand { font-size: 0.72rem; color: var(--text-muted); margin-top: 1px; }
  .prod-lab   { font-size: 0.78rem; color: #64748B; }
  .prod-unit  { font-size: 0.78rem; color: #64748B; }
  .prod-price { font-weight: 600; color: var(--teal); }
  .prod-minstock { color: var(--text-muted); text-align: center; }

  .category-badge {
    font-size: 0.7rem; padding: 2px 8px; border-radius: 99px;
    background: rgba(13,115,119,0.08); color: var(--teal);
    font-weight: 500; white-space: nowrap;
  }

  .rx-badge {
    font-size: 0.7rem; font-weight: 700;
    background: #FEF3C7; color: #B45309;
    padding: 2px 8px; border-radius: 6px; border: 1px solid #FCD34D;
  }

  .free-badge {
    font-size: 0.7rem; font-weight: 600;
    background: #DCFCE7; color: #059669;
    padding: 2px 8px; border-radius: 6px;
  }

  /* Acciones */
  .prod-actions { display: flex; gap: 6px; }

  .action-btn {
    padding: 5px 10px; border-radius: 6px;
    font-size: 0.75rem; font-weight: 500;
    cursor: pointer; font-family: var(--font-body);
    border: 1px solid var(--silver); background: #fff;
    transition: all 0.15s; white-space: nowrap;
  }

  .action-btn.edit:hover   { border-color: var(--teal); color: var(--teal); }
  .action-btn.delete       { color: #EF4444; }
  .action-btn.delete:hover { background: #FEF2F2; border-color: #FECACA; }

  /* Loading y empty */
  .prod-loading {
    display: flex; flex-direction: column; align-items: center;
    justify-content: center; padding: 3rem; gap: 1rem;
    color: var(--text-muted); font-size: 0.85rem;
  }

  .prod-spinner {
    width: 28px; height: 28px;
    border: 3px solid var(--silver); border-top-color: var(--teal);
    border-radius: 50%; animation: spin 0.7s linear infinite;
  }

  @keyframes spin { to { transform: rotate(360deg); } }

  .prod-empty {
    padding: 3rem; text-align: center;
    font-size: 0.85rem; color: var(--text-muted);
  }

  .prod-count {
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
    width: 100%; max-width: 560px;
    max-height: 90vh; overflow-y: auto;
    box-shadow: 0 20px 60px rgba(0,0,0,0.2);
    animation: modalIn 0.2s ease;
  }

  @keyframes modalIn {
    from { opacity: 0; transform: scale(0.96) translateY(8px); }
    to   { opacity: 1; transform: scale(1) translateY(0); }
  }

  .modal-header {
    display: flex; align-items: center;
    justify-content: space-between;
    padding: 1.25rem; border-bottom: 1px solid var(--silver);
  }

  .modal-title {
    font-family: var(--font-head); font-size: 1rem;
    font-weight: 700; color: var(--dark);
  }

  .modal-close {
    background: none; border: none; cursor: pointer;
    color: var(--text-muted); font-size: 16px; padding: 4px;
    border-radius: 50%; transition: all 0.15s;
  }

  .modal-close:hover { background: #F1F5F9; color: var(--dark); }

  .modal-body { padding: 1.25rem; }

  .form-row {
    display: grid; grid-template-columns: 1fr 1fr;
    gap: 12px; margin-bottom: 12px;
  }

  .form-field { display: flex; flex-direction: column; gap: 5px; }

  .form-field label {
    font-size: 0.78rem; font-weight: 500; color: var(--dark);
  }

  .form-field input {
    padding: 10px 12px;
    border: 1.5px solid var(--silver); border-radius: 8px;
    font-family: var(--font-body); font-size: 0.85rem;
    color: var(--dark); outline: none; transition: border-color 0.2s;
  }

  .form-field input:focus {
    border-color: var(--teal);
    box-shadow: 0 0 0 3px rgba(13,115,119,0.1);
  }

  .checkbox-field {
    display: flex; align-items: center; gap: 8px;
    font-size: 0.85rem; color: var(--dark);
    cursor: pointer; margin-top: 4px;
  }

  .checkbox-field input {
    width: 16px; height: 16px; cursor: pointer;
    accent-color: var(--teal);
  }

  .form-error {
    background: #FEF2F2; border: 1px solid #FECACA;
    border-radius: 8px; padding: 8px 12px;
    font-size: 0.8rem; color: #DC2626; margin-top: 0.5rem;
  }

  .modal-footer {
    display: flex; justify-content: flex-end; gap: 8px;
    padding: 1rem 1.25rem; border-top: 1px solid var(--silver);
  }

  .btn-cancel {
    padding: 9px 18px; background: none;
    color: var(--text-muted); border: 1px solid var(--silver); border-radius: 8px;
    font-family: var(--font-body); font-size: 0.85rem;
    cursor: pointer; transition: all 0.15s;
  }

  .btn-cancel:hover { background: #F8FAFC; color: var(--dark); }

  .btn-save {
    padding: 9px 18px;
    background: linear-gradient(135deg, var(--teal), var(--teal-mid));
    color: #fff; border: none; border-radius: 8px;
    font-family: var(--font-head); font-size: 0.85rem; font-weight: 600;
    cursor: pointer; display: flex; align-items: center; gap: 6px;
    transition: all 0.2s;
  }

  .btn-save:hover:not(:disabled) { transform: translateY(-1px); }
  .btn-save:disabled { opacity: 0.6; cursor: not-allowed; }

  .btn-spinner {
    width: 14px; height: 14px;
    border: 2px solid rgba(255,255,255,0.4);
    border-top-color: #fff; border-radius: 50%;
    animation: spin 0.7s linear infinite; display: inline-block;
  }
`;