"use client";

// Pantalla de Gestión de Usuarios.
// Solo accesible para ADMIN.
// Permite crear, editar y desactivar usuarios (admins y vendedores).

import { useEffect, useState } from "react";
import { Role } from "@prisma/client";

// Tipo del usuario tal como lo devuelve la API
interface UserRecord {
  id:        string;
  name:      string;
  email:     string;
  role:      Role;
  isActive:  boolean;
  createdAt: string;
  branch:    { id: string; name: string } | null;
}

const emptyForm = {
  name:     "",
  email:    "",
  password: "",
  role:     "SELLER" as Role,
  branchId: "",
};

export default function UsuariosPage() {
  // ── Estado ───────────────────────────────────────────────
  const [users,      setUsers]      = useState<UserRecord[]>([]);
  const [loading,    setLoading]    = useState(true);
  const [showForm,   setShowForm]   = useState(false);
  const [editingId,  setEditingId]  = useState<string | null>(null);
  const [form,       setForm]       = useState(emptyForm);
  const [saving,     setSaving]     = useState(false);
  const [error,      setError]      = useState("");

  const branches = [
    { id: "branch-central", name: "Farmacia Central" },
    { id: "branch-norte",   name: "Farmacia Norte"   },
    { id: "branch-sur",     name: "Farmacia Sur"     },
  ];

  // ── Cargar usuarios ──────────────────────────────────────
  async function loadUsers() {
    setLoading(true);
    try {
      const res = await fetch("/api/users");
      if (res.ok) setUsers(await res.json());
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let mounted = true;
    async function load() {
      setLoading(true);
      try {
        const res = await fetch("/api/users");
        if (res.ok && mounted) setUsers(await res.json());
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => { mounted = false; };
  }, []);

  // ── Abrir formulario para crear ──────────────────────────
  function openCreate() {
    setForm(emptyForm);
    setEditingId(null);
    setError("");
    setShowForm(true);
  }

  // ── Abrir formulario para editar ─────────────────────────
  function openEdit(user: UserRecord) {
    setForm({
      name:     user.name,
      email:    user.email,
      password: "", // No se precarga la contraseña
      role:     user.role,
      branchId: user.branch?.id ?? "",
    });
    setEditingId(user.id);
    setError("");
    setShowForm(true);
  }

  // ── Guardar (crear o actualizar) ──────────────────────────
  async function handleSave() {
    if (!form.name.trim())  { setError("El nombre es requerido"); return; }
    if (!form.email.trim()) { setError("El email es requerido"); return; }
    if (!editingId && !form.password) { setError("La contraseña es requerida"); return; }
    if (form.password && form.password.length < 6) {
      setError("La contraseña debe tener al menos 6 caracteres"); return;
    }
    if (form.role === "SELLER" && !form.branchId) {
      setError("El vendedor debe tener una sucursal asignada"); return;
    }

    setSaving(true);
    setError("");

    try {
      const url    = editingId ? `/api/users/${editingId}` : "/api/users";
      const method = editingId ? "PUT" : "POST";

      // Construir payload — solo incluir password si se ingresó
      const payload: Record<string, unknown> = {
        name:  form.name.trim(),
        email: form.email.trim(),
        role:  form.role,
        branchId: form.role === "ADMIN" ? undefined : form.branchId,
      };
      if (form.password) payload.password = form.password;

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "Error al guardar el usuario");
        return;
      }

      setShowForm(false);
      await loadUsers();
    } catch {
      setError("Error de conexión. Intenta nuevamente.");
    } finally {
      setSaving(false);
    }
  }

  // ── Desactivar / Reactivar usuario ───────────────────────
  async function handleToggleActive(user: UserRecord) {
    const action = user.isActive ? "desactivar" : "reactivar";
    if (!confirm(`¿Seguro que deseas ${action} a ${user.name}?`)) return;

    if (user.isActive) {
      // DELETE hace soft-delete (isActive = false)
      const res = await fetch(`/api/users/${user.id}`, { method: "DELETE" });
      if (res.ok) await loadUsers();
      else {
        const data = await res.json();
        alert(data.error ?? "Error al desactivar usuario");
      }
    } else {
      // PUT para reactivar
      const res = await fetch(`/api/users/${user.id}`, {
        method:  "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: true }),
      });
      if (res.ok) await loadUsers();
    }
  }

  return (
    <>
      <style>{userStyles}</style>

      {/* Encabezado */}
      <div className="user-header">
        <div>
          <h1 className="user-title">Usuarios</h1>
          <p className="user-subtitle">Administradores y vendedores del sistema</p>
        </div>
        <button className="btn-new" onClick={openCreate}>
          + Nuevo usuario
        </button>
      </div>

      {/* Tabla */}
      <div className="user-table-wrap">
        {loading ? (
          <div className="user-loading">
            <div className="user-spinner" />
            <p>Cargando usuarios...</p>
          </div>
        ) : users.length === 0 ? (
          <div className="user-empty">
            <p>No hay usuarios registrados</p>
          </div>
        ) : (
          <table className="user-table">
            <thead>
              <tr>
                <th>Usuario</th>
                <th>Email</th>
                <th>Rol</th>
                <th>Sucursal</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className={!u.isActive ? "row-inactive" : ""}>
                  <td>
                    <div className="user-avatar-row">
                      <div className="user-avatar">
                        {u.name[0]?.toUpperCase()}
                      </div>
                      <span className="user-name">{u.name}</span>
                    </div>
                  </td>
                  <td className="user-email">{u.email}</td>
                  <td>
                    <span className={`role-badge ${u.role === "ADMIN" ? "admin" : "seller"}`}>
                      {u.role === "ADMIN" ? "Administrador" : "Vendedor"}
                    </span>
                  </td>
                  <td className="user-branch">
                    {u.branch?.name ?? "—"}
                  </td>
                  <td>
                    <span className={`status-badge ${u.isActive ? "active" : "inactive"}`}>
                      {u.isActive ? "● Activo" : "● Inactivo"}
                    </span>
                  </td>
                  <td>
                    <div className="user-actions">
                      <button className="action-btn edit" onClick={() => openEdit(u)}>
                        Editar
                      </button>
                      <button
                        className={`action-btn ${u.isActive ? "delete" : "activate"}`}
                        onClick={() => handleToggleActive(u)}
                      >
                        {u.isActive ? "Desactivar" : "Reactivar"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {!loading && users.length > 0 && (
        <div className="user-count">{users.length} usuarios registrados</div>
      )}

      {/* ── Modal de formulario ── */}
      {showForm && (
        <div className="modal-overlay" onClick={() => setShowForm(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">
                {editingId ? "Editar usuario" : "Nuevo usuario"}
              </h2>
              <button className="modal-close" onClick={() => setShowForm(false)}>✕</button>
            </div>

            <div className="modal-body">
              {/* Nombre */}
              <div className="form-field">
                <label>Nombre completo *</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="ej: Juan Pérez"
                />
              </div>

              {/* Email */}
              <div className="form-field">
                <label>Correo electrónico *</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="usuario@farmacia.com"
                />
              </div>

              {/* Contraseña */}
              <div className="form-field">
                <label>
                  {editingId ? "Nueva contraseña (opcional)" : "Contraseña *"}
                </label>
                <input
                  type="password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder={editingId ? "Dejar en blanco para no cambiar" : "Mínimo 6 caracteres"}
                />
              </div>

              {/* Rol */}
              <div className="form-row">
                <div className="form-field">
                  <label>Rol *</label>
                  <select
                    value={form.role}
                    onChange={(e) => setForm({
                      ...form,
                      role: e.target.value as Role,
                      branchId: e.target.value === "ADMIN" ? "" : form.branchId,
                    })}
                  >
                    <option value="SELLER">Vendedor</option>
                    <option value="ADMIN">Administrador</option>
                  </select>
                </div>

                {/* Sucursal (solo para SELLER) */}
                {form.role === "SELLER" && (
                  <div className="form-field">
                    <label>Sucursal *</label>
                    <select
                      value={form.branchId}
                      onChange={(e) => setForm({ ...form, branchId: e.target.value })}
                    >
                      <option value="">Seleccionar...</option>
                      {branches.map((b) => (
                        <option key={b.id} value={b.id}>{b.name}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Nota sobre rol Admin */}
              {form.role === "ADMIN" && (
                <div className="info-box">
                  ℹ Los administradores tienen acceso a las 3 sucursales y no requieren asignación.
                </div>
              )}

              {/* Error */}
              {error && <div className="form-error">⚠ {error}</div>}
            </div>

            <div className="modal-footer">
              <button className="btn-cancel" onClick={() => setShowForm(false)} disabled={saving}>
                Cancelar
              </button>
              <button className="btn-save" onClick={handleSave} disabled={saving}>
                {saving ? <><span className="btn-spinner" /> Guardando...</> :
                  editingId ? "Guardar cambios" : "Crear usuario"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// ── Estilos ──────────────────────────────────────────────────
const userStyles = `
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

  .user-header {
    display: flex; align-items: flex-start;
    justify-content: space-between; margin-bottom: 1.25rem;
  }

  .user-title {
    font-family: var(--font-head);
    font-size: 1.4rem; font-weight: 700;
    color: var(--dark); letter-spacing: -0.03em; margin-bottom: 0.2rem;
  }

  .user-subtitle { font-size: 0.82rem; color: var(--text-muted); }

  .btn-new {
    padding: 10px 18px;
    background: linear-gradient(135deg, var(--teal), var(--teal-mid));
    color: #fff; border: none; border-radius: 10px;
    font-family: var(--font-head); font-size: 0.85rem; font-weight: 600;
    cursor: pointer; transition: all 0.2s;
    box-shadow: 0 4px 14px rgba(13,115,119,0.3);
  }

  .btn-new:hover { transform: translateY(-1px); box-shadow: 0 6px 18px rgba(13,115,119,0.4); }

  /* Tabla */
  .user-table-wrap {
    background: #fff; border: 1px solid var(--silver);
    border-radius: 12px; overflow: hidden;
  }

  .user-table { width: 100%; border-collapse: collapse; font-size: 0.82rem; }

  .user-table th {
    text-align: left; font-size: 0.7rem; font-weight: 600;
    text-transform: uppercase; letter-spacing: 0.07em;
    color: var(--text-muted); padding: 10px 14px;
    background: #F8FAFC; border-bottom: 1px solid var(--silver);
    white-space: nowrap;
  }

  .user-table td {
    padding: 10px 14px; color: #334155;
    border-bottom: 1px solid #F1F5F9; vertical-align: middle;
  }

  .user-table tr:last-child td { border-bottom: none; }
  .user-table tr:hover td { background: #F8FAFC; }
  .user-table tr.row-inactive { opacity: 0.5; }

  /* Avatar + nombre */
  .user-avatar-row { display: flex; align-items: center; gap: 10px; }

  .user-avatar {
    width: 32px; height: 32px; border-radius: 50%;
    background: linear-gradient(135deg, var(--teal), var(--teal-mid));
    display: flex; align-items: center; justify-content: center;
    font-size: 13px; font-weight: 600; color: #fff;
    font-family: var(--font-head); flex-shrink: 0;
  }

  .user-name { font-weight: 500; color: var(--dark); }
  .user-email { font-size: 0.78rem; color: #64748B; }
  .user-branch { font-size: 0.78rem; color: #64748B; }

  /* Badges de rol */
  .role-badge {
    font-size: 0.7rem; font-weight: 600;
    padding: 3px 10px; border-radius: 99px; white-space: nowrap;
  }

  .role-badge.admin  { background: #FEF3C7; color: #B45309; }
  .role-badge.seller { background: rgba(13,115,119,0.1); color: var(--teal); }

  /* Badges de estado */
  .status-badge { font-size: 0.75rem; font-weight: 500; white-space: nowrap; }
  .status-badge.active   { color: #059669; }
  .status-badge.inactive { color: #94A3B8; }

  /* Acciones */
  .user-actions { display: flex; gap: 6px; }

  .action-btn {
    padding: 5px 10px; border-radius: 6px;
    font-size: 0.75rem; font-weight: 500;
    cursor: pointer; font-family: var(--font-body);
    border: 1px solid var(--silver); background: #fff;
    transition: all 0.15s; white-space: nowrap;
  }

  .action-btn.edit:hover     { border-color: var(--teal); color: var(--teal); }
  .action-btn.delete         { color: #EF4444; }
  .action-btn.delete:hover   { background: #FEF2F2; border-color: #FECACA; }
  .action-btn.activate       { color: #059669; }
  .action-btn.activate:hover { background: #F0FDF4; border-color: #BBF7D0; }

  /* Loading y empty */
  .user-loading {
    display: flex; flex-direction: column; align-items: center;
    justify-content: center; padding: 3rem; gap: 1rem;
    color: var(--text-muted); font-size: 0.85rem;
  }

  .user-spinner {
    width: 28px; height: 28px;
    border: 3px solid var(--silver); border-top-color: var(--teal);
    border-radius: 50%; animation: spin 0.7s linear infinite;
  }

  @keyframes spin { to { transform: rotate(360deg); } }

  .user-empty {
    padding: 3rem; text-align: center;
    font-size: 0.85rem; color: var(--text-muted);
  }

  .user-count {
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

  .form-row {
    display: grid; grid-template-columns: 1fr 1fr; gap: 12px;
  }

  .form-field { display: flex; flex-direction: column; gap: 5px; }

  .form-field label {
    font-size: 0.78rem; font-weight: 500; color: var(--dark);
  }

  .form-field input,
  .form-field select {
    padding: 10px 12px;
    border: 1.5px solid var(--silver); border-radius: 8px;
    font-family: var(--font-body); font-size: 0.85rem;
    color: var(--dark); outline: none; transition: border-color 0.2s;
    background: #fff;
  }

  .form-field select {
    cursor: pointer; appearance: none;
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%2394A3B8' d='M6 8L1 3h10z'/%3E%3C/svg%3E");
    background-repeat: no-repeat; background-position: right 12px center;
  }

  .form-field input:focus,
  .form-field select:focus {
    border-color: var(--teal);
    box-shadow: 0 0 0 3px rgba(13,115,119,0.1);
  }

  .info-box {
    background: rgba(13,115,119,0.06);
    border: 1px solid rgba(13,115,119,0.15);
    border-radius: 8px; padding: 10px 12px;
    font-size: 0.78rem; color: var(--teal);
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