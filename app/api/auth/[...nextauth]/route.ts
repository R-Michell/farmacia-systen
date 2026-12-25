import NextAuth from "next-auth";
import { authOptions } from "@/lib/auth";

// Este archivo es el endpoint de NextAuth.
// Maneja automáticamente todas las rutas de autenticación:
//   POST /api/auth/signin     — iniciar sesión
//   POST /api/auth/signout    — cerrar sesión
//   GET  /api/auth/session    — obtener sesión activa
//   GET  /api/auth/csrf       — token de seguridad
const handler = NextAuth(authOptions);

// Next.js App Router requiere exportar GET y POST por separado
export { handler as GET, handler as POST };