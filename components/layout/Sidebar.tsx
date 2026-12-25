"use client";

// Sidebar: menú lateral de navegación.
// Muestra diferentes opciones según el rol del usuario.
// ADMIN ve todas las secciones, SELLER solo las operativas.

import { useSession, signOut } from "next-auth/react";
import { usePathname } from "next/navigation";
import Link from "next/link";

// Definición de cada ítem del menú
interface NavItem {
  href:  string;
  label: string;
  icon:  string;
  roles: ("ADMIN" | "SELLER")[]; // Qué roles pueden ver este ítem
}

const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard",   label: "Dashboard",   icon: "⊞", roles: ["ADMIN", "SELLER"] },
  { href: "/pos",         label: "Punto de Venta", icon: "⊡", roles: ["ADMIN", "SELLER"] },
  { href: "/inventario",  label: "Inventario",  icon: "⊟", roles: ["ADMIN", "SELLER"] },
  { href: "/ventas",      label: "Ventas",      icon: "⊠", roles: ["ADMIN", "SELLER"] },
  { href: "/caja",        label: "Caja",        icon: "▣", roles: ["ADMIN", "SELLER"] },
  { href: "/productos",   label: "Productos",   icon: "⊞", roles: ["ADMIN"] },
  { href: "/proveedores", label: "Proveedores", icon: "◈", roles: ["ADMIN"] },
  { href: "/usuarios",    label: "Usuarios",    icon: "◉", roles: ["ADMIN"] },
  { href: "/reportes",    label: "Reportes",    icon: "◎", roles: ["ADMIN"] },
];

export default function Sidebar() {
  const { data: session } = useSession();
  const pathname = usePathname();
  const role = session?.user?.role;

  // Filtrar ítems según el rol del usuario
  const visibleItems = NAV_ITEMS.filter((item) =>
    role ? item.roles.includes(role as "ADMIN" | "SELLER") : false
  );

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Sora:wght@300;400;500;600;700&family=DM+Sans:wght@300;400;500&display=swap');

        :root {
          --teal:       #0D7377;
          --teal-light: #14FFEC;
          --teal-mid:   #0A9396;
          --dark:       #0A0F1E;
          --dark-2:     #111827;
          --dark-3:     #1a2235;
          --white:      #F8FAFB;
          --silver:     #E2E8F0;
          --text-muted: #94A3B8;
          --font-head:  'Sora', sans-serif;
          --font-body:  'DM Sans', sans-serif;
        }

        .sidebar {
          width: 240px;
          min-height: 100vh;
          background: var(--dark-2);
          display: flex;
          flex-direction: column;
          border-right: 1px solid rgba(255,255,255,0.06);
          position: fixed;
          left: 0; top: 0;
          z-index: 100;
          font-family: var(--font-body);
        }

        /* Línea de acento superior */
        .sidebar::before {
          content: '';
          position: absolute;
          top: 0; left: 0; right: 0;
          height: 2px;
          background: linear-gradient(to right, var(--teal), var(--teal-light), var(--teal));
        }

        /* Logo */
        .sidebar-logo {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 1.5rem 1.25rem 1rem;
          border-bottom: 1px solid rgba(255,255,255,0.06);
          text-decoration: none;
        }

        .sidebar-logo-icon {
          width: 36px;
          height: 36px;
          background: linear-gradient(135deg, var(--teal), var(--teal-mid));
          border-radius: 10px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 18px;
          flex-shrink: 0;
          box-shadow: 0 0 16px rgba(13,115,119,0.4);
        }

        .sidebar-logo-text {
          font-family: var(--font-head);
          font-size: 0.95rem;
          font-weight: 600;
          color: var(--white);
          letter-spacing: -0.02em;
          line-height: 1.1;
        }

        .sidebar-logo-sub {
          font-size: 0.65rem;
          color: var(--text-muted);
          text-transform: uppercase;
          letter-spacing: 0.08em;
        }

        /* Sección del usuario */
        .sidebar-user {
          padding: 0.875rem 1.25rem;
          border-bottom: 1px solid rgba(255,255,255,0.06);
        }

        .user-card {
          display: flex;
          align-items: center;
          gap: 10px;
        }

        .user-avatar {
          width: 32px;
          height: 32px;
          border-radius: 50%;
          background: linear-gradient(135deg, var(--teal), var(--teal-mid));
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 13px;
          font-weight: 600;
          color: white;
          flex-shrink: 0;
          font-family: var(--font-head);
        }

        .user-info { flex: 1; min-width: 0; }

        .user-name {
          font-size: 0.8rem;
          font-weight: 500;
          color: var(--white);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .user-role {
          font-size: 0.65rem;
          color: var(--teal-light);
          text-transform: uppercase;
          letter-spacing: 0.08em;
          font-weight: 500;
        }

        /* Navegación */
        .sidebar-nav {
          flex: 1;
          padding: 0.875rem 0.75rem;
          overflow-y: auto;
        }

        .nav-section-label {
          font-size: 0.62rem;
          font-weight: 600;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          color: var(--text-muted);
          padding: 0.5rem 0.5rem 0.375rem;
          opacity: 0.7;
        }

        .nav-item {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 9px 12px;
          border-radius: 8px;
          text-decoration: none;
          color: var(--text-muted);
          font-size: 0.83rem;
          font-weight: 400;
          transition: all 0.15s;
          margin-bottom: 2px;
          position: relative;
        }

        .nav-item:hover {
          background: rgba(255,255,255,0.05);
          color: var(--white);
        }

        /* Ítem activo */
        .nav-item.active {
          background: rgba(13,115,119,0.2);
          color: var(--white);
          font-weight: 500;
        }

        .nav-item.active::before {
          content: '';
          position: absolute;
          left: 0; top: 20%; bottom: 20%;
          width: 3px;
          background: var(--teal-light);
          border-radius: 0 3px 3px 0;
        }

        .nav-icon {
          font-size: 16px;
          width: 20px;
          text-align: center;
          flex-shrink: 0;
          opacity: 0.8;
        }

        .nav-item.active .nav-icon { opacity: 1; }

        /* Separador entre secciones */
        .nav-divider {
          height: 1px;
          background: rgba(255,255,255,0.06);
          margin: 0.625rem 0.5rem;
        }

        /* Pie del sidebar */
        .sidebar-footer {
          padding: 0.875rem 0.75rem;
          border-top: 1px solid rgba(255,255,255,0.06);
        }

        .logout-btn {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 9px 12px;
          border-radius: 8px;
          background: none;
          border: none;
          color: var(--text-muted);
          font-size: 0.83rem;
          font-family: var(--font-body);
          cursor: pointer;
          width: 100%;
          text-align: left;
          transition: all 0.15s;
        }

        .logout-btn:hover {
          background: rgba(239,68,68,0.1);
          color: #F87171;
        }

        /* Sucursal badge */
        .branch-badge {
          display: inline-block;
          font-size: 0.62rem;
          padding: 2px 6px;
          background: rgba(13,115,119,0.15);
          border: 1px solid rgba(13,115,119,0.3);
          border-radius: 4px;
          color: var(--teal-light);
          margin-top: 3px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          max-width: 100%;
        }
      `}</style>

      <aside className="sidebar">
        {/* Logo */}
        <Link href="/dashboard" className="sidebar-logo">
          <div className="sidebar-logo-icon">⚕</div>
          <div>
            <div className="sidebar-logo-text">FarmaSystem</div>
            <div className="sidebar-logo-sub">Gestión Farmacéutica</div>
          </div>
        </Link>

        {/* Info del usuario */}
        <div className="sidebar-user">
          <div className="user-card">
            <div className="user-avatar">
              {/* Inicial del nombre del usuario */}
              {session?.user?.name?.[0]?.toUpperCase() ?? "U"}
            </div>
            <div className="user-info">
              <div className="user-name">{session?.user?.name ?? "Usuario"}</div>
              <div className="user-role">
                {role === "ADMIN" ? "Administrador" : "Vendedor"}
              </div>
            </div>
          </div>
        </div>

        {/* Navegación */}
        <nav className="sidebar-nav">
          {/* Sección operativa */}
          <div className="nav-section-label">Operaciones</div>
          {visibleItems
            .filter((i) => ["ADMIN", "SELLER"].every((r) => i.roles.includes(r as "ADMIN" | "SELLER")) ||
              (i.roles.includes("SELLER") && !["productos","proveedores","usuarios","reportes"]
                .some(p => i.href.includes(p))))
            .map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`nav-item ${pathname === item.href ? "active" : ""}`}
              >
                <span className="nav-icon">{item.icon}</span>
                {item.label}
              </Link>
            ))}

          {/* Sección de administración (solo ADMIN) */}
          {role === "ADMIN" && (
            <>
              <div className="nav-divider" />
              <div className="nav-section-label">Administración</div>
              {visibleItems
                .filter((i) => ["productos","proveedores","usuarios","reportes"]
                  .some(p => i.href.includes(p)))
                .map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`nav-item ${pathname === item.href ? "active" : ""}`}
                  >
                    <span className="nav-icon">{item.icon}</span>
                    {item.label}
                  </Link>
                ))}
            </>
          )}
        </nav>

        {/* Pie: cerrar sesión */}
        <div className="sidebar-footer">
          <button
            className="logout-btn"
            onClick={() => signOut({ callbackUrl: "/login" })}
          >
            <span className="nav-icon">⏻</span>
            Cerrar sesión
          </button>
        </div>
      </aside>
    </>
  );
}