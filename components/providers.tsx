"use client";

// Este archivo envuelve toda la aplicación con el SessionProvider de NextAuth.
// El SessionProvider hace que la sesión del usuario esté disponible
// en cualquier componente de la app sin necesidad de pasarla como prop.
// Debe ser un Client Component ("use client") porque usa contexto de React.

import { SessionProvider } from "next-auth/react";

interface ProvidersProps {
  children: React.ReactNode;
}

export default function Providers({ children }: ProvidersProps) {
  return (
    <SessionProvider>
      {children}
    </SessionProvider>
  );
}