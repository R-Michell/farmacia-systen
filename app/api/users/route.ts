import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createUserSchema } from "@/lib/validations/user";
import bcrypt from "bcryptjs";

// ── GET /api/users ───────────────────────────────────────────
// Devuelve la lista de usuarios del sistema.
// Acceso: solo ADMIN
export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    if (session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "No tienes permisos" }, { status: 403 });
    }

    // Filtro opcional por sucursal: ?branchId=xxx
    const branchIdParam = req.nextUrl.searchParams.get("branchId");

    const users = await prisma.user.findMany({
      where: {
        ...(branchIdParam && { branchId: branchIdParam }),
      },
      select: {
        // Nunca devolvemos el passwordHash al frontend
        id:        true,
        name:      true,
        email:     true,
        role:      true,
        isActive:  true,
        createdAt: true,
        // Incluir datos de la sucursal asignada
        branch: {
          select: { id: true, name: true },
        },
      },
      orderBy: { name: "asc" },
    });

    return NextResponse.json(users);
  } catch (error) {
    console.error("Error GET /api/users:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}

// ── POST /api/users ──────────────────────────────────────────
// Crea un usuario nuevo en el sistema.
// Acceso: solo ADMIN
export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    if (session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "No tienes permisos" }, { status: 403 });
    }

    const body = await req.json();

    // Validar los datos con Zod
    const validation = createUserSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "Datos inválidos", details: validation.error.flatten() },
        { status: 400 }
      );
    }

    const { name, email, password, role, branchId } = validation.data;

    // Verificar que el email no esté ya registrado
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: "Ya existe un usuario con ese email" },
        { status: 400 }
      );
    }

    // Hashear la contraseña antes de guardarla
    // Nunca se guarda la contraseña en texto plano
    const passwordHash = await bcrypt.hash(password, 12);

    // Crear el usuario en la BD
    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        role,
        branchId: branchId || null,
      },
      select: {
        id:        true,
        name:      true,
        email:     true,
        role:      true,
        isActive:  true,
        createdAt: true,
        branch: {
          select: { id: true, name: true },
        },
      },
    });

    return NextResponse.json(user, { status: 201 });
  } catch (error) {
    console.error("Error POST /api/users:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}