import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";

// Configuración central de NextAuth.
// Define cómo se autentican los usuarios, qué datos
// se guardan en el token JWT y qué se expone en la sesión.
export const authOptions: NextAuthOptions = {

  // Usamos JWT (token en cookie) en lugar de sesiones en BD.
  // Es más simple y no requiere tabla de sesiones.
  session: {
    strategy: "jwt",
    maxAge: 8 * 60 * 60, // La sesión expira en 8 horas
  },

  // Páginas personalizadas (en lugar de las de NextAuth por defecto)
  pages: {
    signIn: "/login", // Redirige aquí si no hay sesión activa
  },

  providers: [
    // Proveedor de credenciales: usuario y contraseña propios
    CredentialsProvider({
      name: "credentials",
      credentials: {
        email:    { label: "Email",      type: "email"    },
        password: { label: "Contraseña", type: "password" },
      },

      // Esta función se ejecuta cuando el usuario intenta iniciar sesión.
      // Devuelve el usuario si las credenciales son correctas, o null si no.
      async authorize(credentials) {
        // Validar que vengan email y contraseña
        if (!credentials?.email || !credentials?.password) {
          throw new Error("Email y contraseña son requeridos");
        }

        // Buscar el usuario en la BD por email
        const user = await prisma.user.findUnique({
          where: { email: credentials.email },
        });

        // Si no existe el usuario, rechazar
        if (!user) {
          throw new Error("Credenciales incorrectas");
        }

        // Si el usuario está desactivado, rechazar
        if (!user.isActive) {
          throw new Error("Usuario desactivado. Contacte al administrador");
        }

        // Comparar la contraseña ingresada con el hash guardado en BD
        const passwordMatch = await bcrypt.compare(
          credentials.password,
          user.passwordHash
        );

        if (!passwordMatch) {
          throw new Error("Credenciales incorrectas");
        }

        // Devolver los datos del usuario que se guardarán en el token
        return {
          id:       user.id,
          name:     user.name,
          email:    user.email,
          role:     user.role,
          branchId: user.branchId,
        };
      },
    }),
  ],

  callbacks: {
    // jwt(): se ejecuta al crear o actualizar el token.
    // Aquí guardamos los datos extra (rol, branchId) dentro del token JWT.
    async jwt({ token, user }) {
      if (user) {
        // Solo en el primer login el objeto "user" viene disponible
        token.id       = user.id;
        token.role     = user.role;
        token.branchId = user.branchId;
      }
      return token;
    },

    // session(): se ejecuta cada vez que el cliente pide la sesión.
    // Expone los datos del token al frontend (session.user.role, etc.)
    async session({ session, token }) {
      if (token) {
        session.user.id       = token.id;
        session.user.role     = token.role;
        session.user.branchId = token.branchId;
      }
      return session;
    },
  },

  // Clave secreta para firmar los tokens JWT.
  // Viene del archivo .env (NEXTAUTH_SECRET)
  secret: process.env.NEXTAUTH_SECRET,
};