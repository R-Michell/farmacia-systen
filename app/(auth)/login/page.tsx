"use client";

// Pantalla de inicio de sesión.
// Diseño split-screen: panel izquierdo con identidad de marca,
// panel derecho con el formulario de login.
// Usa next-auth/react para autenticar y redirigir según el rol.

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function LoginPage() {
  const router = useRouter();

  // Estado del formulario
  const [email,    setEmail]    = useState("");
  const [password, setPassword] = useState("");
  const [error,    setError]    = useState("");
  const [loading,  setLoading]  = useState(false);
  const [showPass, setShowPass] = useState(false);

  // Maneja el envío del formulario
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    // signIn de NextAuth verifica las credenciales contra /api/auth
    const result = await signIn("credentials", {
      email,
      password,
      redirect: false, // Manejamos la redirección manualmente
    });

    setLoading(false);

    if (result?.error) {
      setError("Correo o contraseña incorrectos");
      return;
    }

    // Redirigir al dashboard si el login fue exitoso
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <>
      {/* Fuentes desde Google Fonts */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Sora:wght@300;400;500;600;700&family=DM+Sans:wght@300;400;500&display=swap');

        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

        :root {
          --teal:        #0D7377;
          --teal-light:  #14FFEC;
          --teal-mid:    #0A9396;
          --dark:        #0A0F1E;
          --dark-2:      #111827;
          --white:       #F8FAFB;
          --silver:      #E2E8F0;
          --silver-2:    #CBD5E1;
          --text-muted:  #94A3B8;
          --font-head:   'Sora', sans-serif;
          --font-body:   'DM Sans', sans-serif;
        }

        body {
          font-family: var(--font-body);
          background: var(--dark);
          min-height: 100vh;
        }

        /* ── Layout split-screen ── */
        .login-wrapper {
          display: grid;
          grid-template-columns: 1fr 1fr;
          min-height: 100vh;
        }

        /* ── Panel izquierdo (marca) ── */
        .brand-panel {
          position: relative;
          background: var(--dark-2);
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          padding: 3rem;
          overflow: hidden;
        }

        /* Elemento decorativo: círculo grande difuminado */
        .brand-panel::before {
          content: '';
          position: absolute;
          top: -120px;
          left: -120px;
          width: 500px;
          height: 500px;
          background: radial-gradient(circle, rgba(13,115,119,0.35) 0%, transparent 70%);
          border-radius: 50%;
          pointer-events: none;
        }

        /* Elemento decorativo: línea diagonal */
        .brand-panel::after {
          content: '';
          position: absolute;
          top: 0; right: -1px;
          width: 2px;
          height: 100%;
          background: linear-gradient(
            to bottom,
            transparent,
            var(--teal-mid) 30%,
            var(--teal-light) 50%,
            var(--teal-mid) 70%,
            transparent
          );
        }

        /* Logo */
        .brand-logo {
          display: flex;
          align-items: center;
          gap: 12px;
          position: relative;
          z-index: 1;
        }

        .logo-icon {
          width: 42px;
          height: 42px;
          background: linear-gradient(135deg, var(--teal), var(--teal-mid));
          border-radius: 12px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 20px;
          box-shadow: 0 0 20px rgba(13,115,119,0.4);
        }

        .logo-text {
          font-family: var(--font-head);
          font-size: 1.1rem;
          font-weight: 600;
          color: var(--white);
          letter-spacing: -0.02em;
        }

        .logo-sub {
          font-size: 0.7rem;
          color: var(--text-muted);
          font-weight: 300;
          letter-spacing: 0.08em;
          text-transform: uppercase;
        }

        /* Contenido central del panel de marca */
        .brand-center {
          position: relative;
          z-index: 1;
        }

        .brand-tag {
          display: inline-block;
          font-size: 0.7rem;
          font-weight: 500;
          letter-spacing: 0.15em;
          text-transform: uppercase;
          color: var(--teal-light);
          background: rgba(20,255,236,0.08);
          border: 1px solid rgba(20,255,236,0.2);
          padding: 4px 12px;
          border-radius: 99px;
          margin-bottom: 1.5rem;
        }

        .brand-title {
          font-family: var(--font-head);
          font-size: clamp(2rem, 3.5vw, 2.8rem);
          font-weight: 700;
          color: var(--white);
          line-height: 1.15;
          letter-spacing: -0.03em;
          margin-bottom: 1.25rem;
        }

        .brand-title span {
          color: var(--teal-light);
          position: relative;
        }

        .brand-desc {
          font-size: 0.9rem;
          color: var(--text-muted);
          line-height: 1.75;
          max-width: 340px;
          font-weight: 300;
        }

        /* Estadísticas decorativas */
        .brand-stats {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 1rem;
          position: relative;
          z-index: 1;
        }

        .stat-item {
          border-top: 1px solid rgba(255,255,255,0.07);
          padding-top: 1rem;
        }

        .stat-num {
          font-family: var(--font-head);
          font-size: 1.6rem;
          font-weight: 700;
          color: var(--white);
          letter-spacing: -0.04em;
        }

        .stat-num span {
          color: var(--teal-light);
        }

        .stat-label {
          font-size: 0.72rem;
          color: var(--text-muted);
          text-transform: uppercase;
          letter-spacing: 0.08em;
          margin-top: 2px;
          font-weight: 400;
        }

        /* ── Panel derecho (formulario) ── */
        .form-panel {
          background: var(--white);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 3rem;
          position: relative;
        }

        /* Textura sutil en el fondo del formulario */
        .form-panel::before {
          content: '';
          position: absolute;
          inset: 0;
          background-image: radial-gradient(circle at 1px 1px, rgba(13,115,119,0.04) 1px, transparent 0);
          background-size: 24px 24px;
          pointer-events: none;
        }

        .form-container {
          width: 100%;
          max-width: 380px;
          position: relative;
          z-index: 1;
        }

        /* Encabezado del formulario */
        .form-header {
          margin-bottom: 2.5rem;
        }

        .form-eyebrow {
          font-size: 0.72rem;
          font-weight: 500;
          letter-spacing: 0.15em;
          text-transform: uppercase;
          color: var(--teal);
          margin-bottom: 0.6rem;
        }

        .form-title {
          font-family: var(--font-head);
          font-size: 1.9rem;
          font-weight: 700;
          color: var(--dark);
          letter-spacing: -0.03em;
          line-height: 1.1;
          margin-bottom: 0.6rem;
        }

        .form-subtitle {
          font-size: 0.85rem;
          color: var(--text-muted);
          font-weight: 300;
        }

        /* Campos del formulario */
        .field {
          margin-bottom: 1.25rem;
        }

        .field-label {
          display: block;
          font-size: 0.78rem;
          font-weight: 500;
          color: var(--dark);
          margin-bottom: 0.5rem;
          letter-spacing: 0.02em;
        }

        .field-wrapper {
          position: relative;
        }

        .field-icon {
          position: absolute;
          left: 14px;
          top: 50%;
          transform: translateY(-50%);
          color: var(--text-muted);
          font-size: 15px;
          pointer-events: none;
          transition: color 0.2s;
        }

        .field-input {
          width: 100%;
          padding: 13px 14px 13px 42px;
          border: 1.5px solid var(--silver);
          border-radius: 10px;
          font-family: var(--font-body);
          font-size: 0.88rem;
          color: var(--dark);
          background: #fff;
          outline: none;
          transition: border-color 0.2s, box-shadow 0.2s;
          -webkit-appearance: none;
        }

        .field-input:focus {
          border-color: var(--teal);
          box-shadow: 0 0 0 3px rgba(13,115,119,0.1);
        }

        .field-input:focus + .field-focus-line,
        .field-input:focus ~ .field-icon {
          color: var(--teal);
        }

        /* Botón para mostrar/ocultar contraseña */
        .pass-toggle {
          position: absolute;
          right: 14px;
          top: 50%;
          transform: translateY(-50%);
          background: none;
          border: none;
          cursor: pointer;
          color: var(--text-muted);
          font-size: 15px;
          padding: 0;
          transition: color 0.2s;
        }

        .pass-toggle:hover { color: var(--teal); }

        /* Mensaje de error */
        .error-msg {
          display: flex;
          align-items: center;
          gap: 8px;
          background: #FEF2F2;
          border: 1px solid #FECACA;
          border-radius: 8px;
          padding: 10px 14px;
          font-size: 0.82rem;
          color: #DC2626;
          margin-bottom: 1.25rem;
          animation: shake 0.3s ease;
        }

        @keyframes shake {
          0%,100% { transform: translateX(0); }
          25%      { transform: translateX(-4px); }
          75%      { transform: translateX(4px); }
        }

        /* Botón de submit */
        .submit-btn {
          width: 100%;
          padding: 14px;
          background: linear-gradient(135deg, var(--teal) 0%, var(--teal-mid) 100%);
          color: #fff;
          border: none;
          border-radius: 10px;
          font-family: var(--font-head);
          font-size: 0.9rem;
          font-weight: 600;
          cursor: pointer;
          letter-spacing: 0.02em;
          transition: opacity 0.2s, transform 0.15s, box-shadow 0.2s;
          box-shadow: 0 4px 20px rgba(13,115,119,0.35);
          position: relative;
          overflow: hidden;
          margin-top: 0.5rem;
        }

        .submit-btn::after {
          content: '';
          position: absolute;
          inset: 0;
          background: linear-gradient(135deg, rgba(255,255,255,0.12), transparent);
        }

        .submit-btn:hover:not(:disabled) {
          transform: translateY(-1px);
          box-shadow: 0 6px 28px rgba(13,115,119,0.45);
        }

        .submit-btn:active:not(:disabled) {
          transform: translateY(0);
        }

        .submit-btn:disabled {
          opacity: 0.7;
          cursor: not-allowed;
        }

        /* Spinner de carga */
        .spinner {
          display: inline-block;
          width: 16px;
          height: 16px;
          border: 2px solid rgba(255,255,255,0.4);
          border-top-color: #fff;
          border-radius: 50%;
          animation: spin 0.7s linear infinite;
          vertical-align: middle;
          margin-right: 8px;
        }

        @keyframes spin { to { transform: rotate(360deg); } }

        /* Pie del formulario */
        .form-footer {
          margin-top: 2rem;
          padding-top: 1.5rem;
          border-top: 1px solid var(--silver);
          text-align: center;
        }

        .form-footer p {
          font-size: 0.75rem;
          color: var(--text-muted);
          line-height: 1.6;
        }

        .form-footer strong {
          color: var(--dark);
          font-weight: 500;
        }

        /* Credenciales de demo */
        .demo-creds {
          margin-top: 1rem;
          background: rgba(13,115,119,0.05);
          border: 1px solid rgba(13,115,119,0.12);
          border-radius: 8px;
          padding: 10px 14px;
          text-align: left;
        }

        .demo-creds p {
          font-size: 0.72rem;
          color: var(--teal);
          font-weight: 500;
          letter-spacing: 0.05em;
          text-transform: uppercase;
          margin-bottom: 4px;
        }

        .demo-creds code {
          display: block;
          font-size: 0.75rem;
          color: var(--dark);
          font-family: 'Courier New', monospace;
          line-height: 1.8;
        }

        /* Animación de entrada */
        .form-container {
          animation: fadeUp 0.5s ease both;
        }

        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(16px); }
          to   { opacity: 1; transform: translateY(0); }
        }

        .brand-center {
          animation: fadeUp 0.6s ease 0.1s both;
        }

        /* Responsivo */
        @media (max-width: 768px) {
          .login-wrapper { grid-template-columns: 1fr; }
          .brand-panel   { display: none; }
          .form-panel    { padding: 2rem 1.5rem; }
        }
      `}</style>

      <div className="login-wrapper">

        {/* ── Panel izquierdo: identidad de marca ── */}
        <div className="brand-panel">
          {/* Logo */}
          <div className="brand-logo">
            <div className="logo-icon">⚕</div>
            <div>
              <div className="logo-text">FarmaSystem</div>
              <div className="logo-sub">Gestión Farmacéutica</div>
            </div>
          </div>

          {/* Mensaje central */}
          <div className="brand-center">
            <div className="brand-tag">Sistema Multi-Sucursal</div>
            <h1 className="brand-title">
              Control total<br />
              de tu <span>farmacia</span>
            </h1>
            <p className="brand-desc">
              Administra inventario, ventas y caja de tus tres sucursales
              desde un solo lugar. Preciso, rápido y seguro.
            </p>
          </div>

          {/* Estadísticas decorativas */}
          <div className="brand-stats">
            <div className="stat-item">
              <div className="stat-num">3<span>+</span></div>
              <div className="stat-label">Sucursales</div>
            </div>
            <div className="stat-item">
              <div className="stat-num">30<span>+</span></div>
              <div className="stat-label">Productos</div>
            </div>
            <div className="stat-item">
              <div className="stat-num">24<span>h</span></div>
              <div className="stat-label">Disponible</div>
            </div>
          </div>
        </div>

        {/* ── Panel derecho: formulario ── */}
        <div className="form-panel">
          <div className="form-container">

            {/* Encabezado */}
            <div className="form-header">
              <div className="form-eyebrow">Acceso al sistema</div>
              <h2 className="form-title">Bienvenido</h2>
              <p className="form-subtitle">
                Ingresa tus credenciales para continuar
              </p>
            </div>

            {/* Formulario */}
            <form onSubmit={handleSubmit}>

              {/* Campo email */}
              <div className="field">
                <label className="field-label" htmlFor="email">
                  Correo electrónico
                </label>
                <div className="field-wrapper">
                  <span className="field-icon">✉</span>
                  <input
                    id="email"
                    type="email"
                    className="field-input"
                    placeholder="usuario@farmacia.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    autoComplete="email"
                    autoFocus
                  />
                </div>
              </div>

              {/* Campo contraseña */}
              <div className="field">
                <label className="field-label" htmlFor="password">
                  Contraseña
                </label>
                <div className="field-wrapper">
                  <span className="field-icon">🔒</span>
                  <input
                    id="password"
                    type={showPass ? "text" : "password"}
                    className="field-input"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    autoComplete="current-password"
                  />
                  {/* Botón para mostrar/ocultar contraseña */}
                  <button
                    type="button"
                    className="pass-toggle"
                    onClick={() => setShowPass(!showPass)}
                    aria-label={showPass ? "Ocultar contraseña" : "Mostrar contraseña"}
                  >
                    {showPass ? "🙈" : "👁"}
                  </button>
                </div>
              </div>

              {/* Mensaje de error */}
              {error && (
                <div className="error-msg">
                  <span>⚠</span>
                  {error}
                </div>
              )}

              {/* Botón de submit */}
              <button
                type="submit"
                className="submit-btn"
                disabled={loading}
              >
                {loading ? (
                  <>
                    <span className="spinner" />
                    Verificando...
                  </>
                ) : (
                  "Ingresar al sistema →"
                )}
              </button>
            </form>

            {/* Pie con credenciales de prueba */}
            <div className="form-footer">
              <p>Sistema de administración farmacéutica<br />
                <strong>v1.0</strong> — Proyecto de Titulación 2025
              </p>
              <div className="demo-creds">
                <p>Credenciales de prueba</p>
                <code>
                  admin@farmacia.com / Admin123!<br />
                  vendedor1@farmacia.com / Vendedor1!
                </code>
              </div>
            </div>

          </div>
        </div>
      </div>
    </>
  );
}