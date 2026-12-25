// Extendemos los tipos por defecto de NextAuth para incluir
// el rol y la sucursal del usuario en la sesión y el token JWT.
// Sin esto, TypeScript no reconoce session.user.role ni session.user.branchId

import { Role } from "@prisma/client";
import NextAuth from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      name: string;
      email: string;
      role: Role;         // ADMIN o SELLER
      branchId: string | null; // null si es ADMIN (accede a todas)
    };
  }

  interface User {
    role: Role;
    branchId: string | null;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    role: Role;
    branchId: string | null;
  }
}