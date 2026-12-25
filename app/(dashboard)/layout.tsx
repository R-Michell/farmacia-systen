// Layout del dashboard: envuelve todas las páginas internas.
// Incluye el sidebar fijo a la izquierda y el navbar en la parte superior.
// El contenido de cada página se renderiza en el área principal.

import Sidebar from "@/components/layout/Sidebar";
import Navbar  from "@/components/layout/Navbar";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <style>{`
        .dashboard-wrapper {
          display: flex;
          min-height: 100vh;
          background: #F1F5F9;
          font-family: var(--font-body, 'DM Sans', sans-serif);
        }

        /* Espacio para el sidebar fijo */
        .dashboard-main {
          margin-left: 240px;
          flex: 1;
          display: flex;
          flex-direction: column;
          min-height: 100vh;
        }

        /* Área de contenido de cada página */
        .dashboard-content {
          flex: 1;
          padding: 1.5rem;
          overflow-y: auto;
        }
      `}</style>

      <div className="dashboard-wrapper">
        {/* Sidebar fijo a la izquierda */}
        <Sidebar />

        {/* Área principal: navbar + contenido */}
        <div className="dashboard-main">
          <Navbar />
          <main className="dashboard-content">
            {children}
          </main>
        </div>
      </div>
    </>
  );
}