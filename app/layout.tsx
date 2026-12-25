import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Providers from "@/components/providers";

// Configuración de fuentes (Geist viene incluida con Next.js)
const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Metadatos de la aplicación (aparecen en la pestaña del navegador)
export const metadata: Metadata = {
  title:       "FarmaSystem — Administración de Farmacia",
  description: "Sistema de administración para farmacia multi-sucursal",
};

// Layout raíz: envuelve TODAS las páginas de la aplicación.
// Aquí van los providers globales, fuentes y estilos base.
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {/* Providers envuelve todo para que NextAuth funcione en toda la app */}
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  );
}