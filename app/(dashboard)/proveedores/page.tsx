"use client";

// Pantalla de Gestión de Proveedores.
// Solo accesible para ADMIN.
// CRUD simple: nombre, contacto, teléfono, email y dirección.

import { useEffect, useState } from "react";

// Tipo del proveedor tal como lo devuelve la API
interface Supplier {
  id:      string;
  name:    string;
  contact: string | null;
  phone:   string | null;
  email:   string | null;
  address: string | null;
}

const emptyForm = {
  name:    "",
  contact: "",
  phone:   "",
  email:   "",
  address: "",
};

export default function ProveedoresPage() {
  // ── Estado ───────────────────────────────────────────────
  const [suppliers,  setSuppliers]  = useState<Supplier[]>([]);
  const [loading,    setLoading]    = useState(true);
  const [search,     setSearch]     = useState("");
  const [showForm,   setShowForm]   = useState(false);
  const [editingId,  setEditingId]  = useState<string | null>(null);
  const [form,       setForm]       = useState(emptyForm);
  const [saving,     setSaving]     = useState(false);
  const [error,      setError]      = useState("");

  // ── Cargar proveedores ───────────────────────────────────
  async function loadSuppliers() {
    setLoading(true);
    try {
      const res = await fetch("/api/suppliers");
      if (res.ok) setSuppliers(await res.json());
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let mounted = true;
    async function load() {
      setLoading(true);
      try {
        const res = await fetch("/api/suppliers");
        if (res.ok && mounted) setSuppliers(await res.json());
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => { mounted = false; };
  }, []);

  // ── Filtrado en cliente ──────────────────────────────────
  const filtered = suppliers.filter((s) =>
    !search ||
    s.name.toLowerCase().includes(search.toLowerCase()) ||
    (s.contact ?? "").toLowerCase().includes(search.toLowerCase())
  );

  // ── Abrir formulario para crear ──────────────────────────
  function openCreate() {
    setForm(emptyForm);
    setEditingId(null);
    setError("");
    setShowForm(true);
  }

  // ── Abrir formulario para editar ─────────────────────────
  function openEdit(supplier: Supplier) {
    setForm({
      name:    supplier.name,
      contact: supplier.contact ?? "",
      phone:   supplier.phone ?? "",
      email:   supplier.email ?? "",
      address: supplier.address ?? "",
    });
    setEditingId(supplier.id);
    setError("");
    setShowForm(true);
  }

  // ── Guardar (crear o actualizar) ─────────────────────────
  async function handleSave() {
    if (!form.name.trim()) { setError("El nombre del proveedor es requerido"); return; }
    if (form.email && !form.email.includes("@")) {
      setError("El email no tiene un formato válido"); return;
    }

    setSaving(true);
    setError("");

    const payload = {
      name:    form.name.trim(),
      contact: form.contact.trim() || undefined,
      phone:   form.phone.trim()   || undefined,
      email:   form.email.trim()   || undefined,
      address: form.address.trim() || undefined,
    };

    try {
      const url    = editingId ? `/api/suppliers/${editingId}` : "/api/suppliers";
      const method = editingId ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "Error al guardar el proveedor");
        return;
      }

      setShowForm(false);
      await loadSuppliers();
    } catch {
      setError("Error de conexión. Intenta nuevamente.");
    } finally {
      setSaving(false);
    }
  }

  // ── Eliminar proveedor ────────────────────────────────────
  async function handleDelete(supplier: Supplier) {
    if (!confirm(`¿Eliminar al proveedor "${supplier.name}"? Esta acción no se puede deshacer.`)) {
      return;
    }
    const res = await fetch(`/api/suppliers/${supplier.id}`, { method: "DELETE" });
    if (res.ok) {
      await loadSuppliers();
    } else {
      const data = await res.json();
      alert(data.error ?? "Error al eliminar el proveedor");
    }
  }

  return (
    <>
      <style>{supStyles}</style>

      {/* Encabezado */}
      <div className="sup-header">
        <div>
          <h1 className="sup-title">Proveedores</h1>
          <p className="sup-subtitle">Distribuidores de medicamentos</p>
        </div>
        <button className="btn-new" onClick={openCreate}>
          + Nuevo proveedor
        </button>
      </div>

      {/* Búsqueda */}
      <div className="sup-search-wrap">
        <span className="sup-search-icon">⊞</span>
        <input
          className="sup-search"
          type="text"
          placeholder="Buscar por nombre o contacto..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {/* Grid de tarjetas de proveedores */}
      {loading ? (
        <div className="sup-loading">
          <div className="sup-spinner" />
          <p>Cargando proveedores...</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="sup-empty">
          <p>No se encontraron proveedores</p>
        </div>
      ) : (
        <div className="sup-grid">
          {filtered.map((s) => (
            <div key={s.id} className="sup-card">
              {/* Encabezado de la tarjeta */}
              <div className="sup-card-header">
                <div className="sup-icon">◈</div>
                <div className="sup-card-title">
                  <div className="sup-name">{s.name}</div>
                  {s.contact && <div className="sup-contact">{s.contact}</div>}
                </div>
              </div>

              {/* Información de contacto */}
              <div className="sup-info">
                {s.phone && (
                  <div className="sup-info-row">
                    <span className="sup-info-icon">☏</span>
                    <span>{s.phone}</span>
                  </div>
                )}
                {s.email && (
                  <div className="sup-info-row">
                    <span className="sup-info-icon">✉</span>
                    <span>{s.email}</span>
                  </div>
                )}
                {s.address && (
                  <div className="sup-info-row">
                    <span className="sup-info-icon">⌖</span>
                    <span>{s.address}</span>
                  </div>
                )}
                {!s.phone && !s.email && !s.address && (
                  <div className="sup-info-empty">Sin información de contacto adicional</div>
                )}
              </div>

              {/* Acciones */}
              <div className="sup-actions">
                <button className="action-btn edit" onClick={() => openEdit(s)}>
                  Editar
                </button>
                <button className="action-btn delete" onClick={() => handleDelete(s)}>
                  Eliminar
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && filtered.length > 0 && (
        <div className="sup-count">{filtered.length} proveedores</div>
      )}

      {/* ── Modal de formulario ── */}
      {showForm && (
        <div className="modal-overlay" onClick={() => setShowForm(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">
                {editingId ? "Editar proveedor" : "Nuevo proveedor"}
              </h2>
              <button className="modal-close" onClick={() => setShowForm(false)}>✕</button>
            </div>

            <div className="modal-body">
              {/* Nombre */}
              <div className="form-field">
                <label>Nombre del proveedor *</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="ej: IQFarma Bolivia"
                />
              </div>

              {/* Contacto */}
              <div className="form-field">
                <label>Persona de contacto</label>
                <input
                  type="text"
                  value={form.contact}
                  onChange={(e) => setForm({ ...form, contact: e.target.value })}
                  placeholder="ej: Juan Pérez"
                />
              </div>

              {/* Teléfono y email */}
              <div className="form-row">
                <div className="form-field">
                  <label>Teléfono</label>
                  <input
                    type="text"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="ej: 77712345"
                  />
                </div>
                <div className="form-field">
                  <label>Email</label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="ventas@proveedor.com"
                  />
                </div>
              </div>

              {/* Dirección */}
              <div className="form-field">
                <label>Dirección</label>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="ej: Av. Comercio #123, La Paz"
                />
              </div>

              {/* Error */}
              {error && <div className="form-error">⚠ {error}</div>}
            </div>

            <div className="modal-footer">
              <button className="btn-cancel" onClick={() => setShowForm(false)} disabled={saving}>
                Cancelar
              </button>
              <button className="btn-save" onClick={handleSave} disabled={saving}>
                {saving ? <><span className="btn-spinner" /> Guardando...</> :
                  editingId ? "Guardar cambios" : "Crear proveedor"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// ── Estilos ──────────────────────────────────────────────────
const supStyles = `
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

  .sup-header {
    display: flex; align-items: flex-start;
    justify-content: space-between; margin-bottom: 1.25rem;
  }

  .sup-title {
    font-family: var(--font-head);
    font-size: 1.4rem; font-weight: 700;
    color: var(--dark); letter-spacing: -0.03em; margin-bottom: 0.2rem;
  }

  .sup-subtitle { font-size: 0.82rem; color: var(--text-muted); }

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
  .sup-search-wrap { position: relative; margin-bottom: 1.25rem; }

  .sup-search-icon {
    position: absolute; left: 14px; top: 50%;
    transform: translateY(-50%); color: var(--text-muted); pointer-events: none;
  }

  .sup-search {
    width: 100%; max-width: 400px;
    padding: 10px 14px 10px 40px;
    border: 1.5px solid var(--silver); border-radius: 10px;
    font-family: var(--font-body); font-size: 0.85rem;
    color: var(--dark); outline: none; background: #fff;
    transition: border-color 0.2s;
  }

  .sup-search:focus { border-color: var(--teal); box-shadow: 0 0 0 3px rgba(13,115,119,0.1); }

  /* Grid de tarjetas */
  .sup-grid {
    display: grid; grid-template-columns: repeat(3, 1fr); gap: 1rem;
  }

  .sup-card {
    background: #fff; border: 1.5px solid var(--silver);
    border-radius: 12px; padding: 1.25rem;
    display: flex; flex-direction: column; gap: 1rem;
    transition: all 0.2s;
  }

  .sup-card:hover { border-color: var(--teal); box-shadow: 0 4px 16px rgba(13,115,119,0.08); }

  .sup-card-header { display: flex; gap: 12px; align-items: flex-start; }

  .sup-icon {
    width: 40px; height: 40px; border-radius: 10px;
    background: rgba(13,115,119,0.08); color: var(--teal);
    display: flex; align-items: center; justify-content: center;
    font-size: 18px; flex-shrink: 0;
  }

  .sup-card-title { flex: 1; min-width: 0; }

  .sup-name {
    font-family: var(--font-head); font-size: 0.95rem;
    font-weight: 600; color: var(--dark);
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  }

  .sup-contact { font-size: 0.78rem; color: var(--text-muted); margin-top: 2px; }

  /* Info de contacto */
  .sup-info {
    display: flex; flex-direction: column; gap: 6px;
    padding-top: 0.75rem; border-top: 1px solid #F1F5F9;
  }

  .sup-info-row {
    display: flex; align-items: center; gap: 8px;
    font-size: 0.8rem; color: #475569;
  }

  .sup-info-icon { color: var(--teal); font-size: 13px; width: 16px; text-align: center; }

  .sup-info-empty {
    font-size: 0.78rem; color: var(--text-muted); font-style: italic;
  }

  /* Acciones */
  .sup-actions { display: flex; gap: 8px; }

  .action-btn {
    flex: 1; padding: 7px 0; border-radius: 8px;
    font-size: 0.78rem; font-weight: 500;
    cursor: pointer; font-family: var(--font-body);
    border: 1px solid var(--silver); background: #fff;
    transition: all 0.15s; text-align: center;
  }

  .action-btn.edit:hover   { border-color: var(--teal); color: var(--teal); }
  .action-btn.delete       { color: #EF4444; }
  .action-btn.delete:hover { background: #FEF2F2; border-color: #FECACA; }

  /* Loading y empty */
  .sup-loading {
    display: flex; flex-direction: column; align-items: center;
    justify-content: center; padding: 3rem; gap: 1rem;
    color: var(--text-muted); font-size: 0.85rem;
  }

  .sup-spinner {
    width: 28px; height: 28px;
    border: 3px solid var(--silver); border-top-color: var(--teal);
    border-radius: 50%; animation: spin 0.7s linear infinite;
  }

  @keyframes spin { to { transform: rotate(360deg); } }

  .sup-empty {
    padding: 3rem; text-align: center;
    font-size: 0.85rem; color: var(--text-muted);
    background: #fff; border: 1px solid var(--silver); border-radius: 12px;
  }

  .sup-count {
    margin-top: 1rem; font-size: 0.75rem;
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
    width: 100%; max-width: 480px;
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

  .modal-body { padding: 1.25rem; display: flex; flex-direction: column; gap: 12px; }

  .form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }

  .form-field { display: flex; flex-direction: column; gap: 5px; }

  .form-field label { font-size: 0.78rem; font-weight: 500; color: var(--dark); }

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

  .form-error {
    background: #FEF2F2; border: 1px solid #FECACA;
    border-radius: 8px; padding: 8px 12px;
    font-size: 0.8rem; color: #DC2626;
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