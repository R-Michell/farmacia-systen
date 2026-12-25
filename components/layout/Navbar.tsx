"use client";

// Navbar: barra superior del dashboard.
// Muestra la página actual, la sucursal activa y la hora.

import { useSession } from "next-auth/react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

// Mapa de rutas a títulos legibles
const PAGE_TITLES: Record<string, string> = {
  "/dashboard":   "Dashboard",
  "/pos":         "Punto de Venta",
  "/inventario":  "Inventario",
  "/ventas":      "Ventas",
  "/caja":        "Caja y Turnos",
  "/productos":   "Productos",
  "/proveedores": "Proveedores",
  "/usuarios":    "Usuarios",
  "/reportes":    "Reportes",
};

export default function Navbar() {
  const { data: session } = useSession();
  const pathname = usePathname();
  const [time, setTime] = useState("");

  // Actualizar la hora cada minuto
  useEffect(() => {
    const update = () => {
      setTime(
        new Date().toLocaleTimeString("es-BO", {
          hour:   "2-digit",
          minute: "2-digit",
        })
      );
    };
    update();
    const interval = setInterval(update, 60000);
    return () => clearInterval(interval);
  }, []);

  const pageTitle = PAGE_TITLES[pathname] ?? "FarmaSystem";

  return (
    <>
      <style>{`
        .navbar {
          height: 56px;
          background: var(--white, #F8FAFB);
          border-bottom: 1px solid var(--silver, #E2E8F0);
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 0 1.5rem;
          font-family: var(--font-body, 'DM Sans', sans-serif);
          position: sticky;
          top: 0;
          z-index: 50;
        }

        .navbar-left {
          display: flex;
          align-items: center;
          gap: 10px;
        }

        .page-title {
          font-family: var(--font-head, 'Sora', sans-serif);
          font-size: 1rem;
          font-weight: 600;
          color: var(--dark, #0A0F1E);
          letter-spacing: -0.02em;
        }

        .navbar-right {
          display: flex;
          align-items: center;
          gap: 1rem;
        }

        /* Indicador de sucursal */
        .branch-indicator {
          display: flex;
          align-items: center;
          gap: 6px;
          background: rgba(13,115,119,0.08);
          border: 1px solid rgba(13,115,119,0.2);
          border-radius: 99px;
          padding: 4px 12px;
          font-size: 0.75rem;
          color: var(--teal, #0D7377);
          font-weight: 500;
        }

        .branch-dot {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: var(--teal, #0D7377);
          animation: pulse 2s infinite;
        }

        @keyframes pulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50%       { opacity: 0.5; transform: scale(0.8); }
        }

        /* Hora */
        .time-display {
          font-size: 0.78rem;
          color: var(--text-muted, #94A3B8);
          font-weight: 400;
          letter-spacing: 0.02em;
        }

        /* Badge de rol */
        .role-badge {
          font-size: 0.65rem;
          font-weight: 600;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          padding: 3px 8px;
          border-radius: 4px;
          background: rgba(13,115,119,0.12);
          color: var(--teal, #0D7377);
        }

        .role-badge.admin {
          background: rgba(245,158,11,0.12);
          color: #B45309;
        }
      `}</style>

      <header className="navbar">
        <div className="navbar-left">
          <span className="page-title">{pageTitle}</span>
        </div>

        <div className="navbar-right">
          {/* Hora actual */}
          {time && <span className="time-display">{time}</span>}

          {/* Sucursal activa o badge de Admin */}
          {session?.user?.role === "ADMIN" ? (
            <span className="role-badge admin">Administrador</span>
          ) : (
            <div className="branch-indicator">
              <div className="branch-dot" />
              Mi sucursal
            </div>
          )}
        </div>
      </header>
    </>
  );
}