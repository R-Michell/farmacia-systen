import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";

// El middleware se ejecuta en CADA petición antes de que llegue a la página.
// Su función es verificar si el usuario tiene sesión activa y
// si tiene el rol correcto para acceder a la ruta solicitada.
export default withAuth(
  function middleware(req) {
    const { pathname } = req.nextUrl;
    const role = req.nextauth.token?.role;

    // Si un SELLER intenta acceder a rutas exclusivas de ADMIN,
    // lo redirigimos al dashboard en lugar de mostrar error.
    if (pathname.startsWith("/usuarios") || pathname.startsWith("/reportes")) {
      if (role !== "ADMIN") {
        return NextResponse.redirect(new URL("/dashboard", req.url));
      }
    }

    // Para cualquier otra ruta protegida, withAuth ya verifica
    // automáticamente que exista un token válido.
    return NextResponse.next();
  },
  {
    callbacks: {
      // authorized() decide si el usuario puede pasar.
      // Devuelve true si hay token (sesión activa), false si no.
      authorized: ({ token }) => !!token,
    },
  }
);

// matcher define QUÉ rutas protege este middleware.
// Las rutas aquí listadas requieren sesión obligatoriamente.
// Las rutas NO listadas (como /login) son públicas.
export const config = {
  matcher: [
    "/dashboard/:path*",
    "/productos/:path*",
    "/inventario/:path*",
    "/ventas/:path*",
    "/pos/:path*",
    "/caja/:path*",
    "/proveedores/:path*",
    "/usuarios/:path*",
    "/reportes/:path*",
  ],
}; 