import { PrismaClient, Role } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Iniciando seed...");

  // ── SUCURSALES ───────────────────────────────────────────
  const [central, norte, sur] = await Promise.all([
    prisma.branch.upsert({
      where: { id: "branch-central" },
      update: {},
      create: { id: "branch-central", name: "Farmacia Central", address: "Av. 16 de Julio #1234, La Paz", phone: "2-2345678" },
    }),
    prisma.branch.upsert({
      where: { id: "branch-norte" },
      update: {},
      create: { id: "branch-norte", name: "Farmacia Norte", address: "Av. Copacabana #567, El Alto", phone: "2-2876543" },
    }),
    prisma.branch.upsert({
      where: { id: "branch-sur" },
      update: {},
      create: { id: "branch-sur", name: "Farmacia Sur", address: "Calle 21 de Calacoto #890, La Paz", phone: "2-2789012" },
    }),
  ]);
  console.log("✓ Sucursales creadas");

  // ── USUARIOS ─────────────────────────────────────────────
  const hash = (pw: string) => bcrypt.hash(pw, 12);

  await Promise.all([
    prisma.user.upsert({
      where: { email: "admin@farmacia.com" },
      update: {},
      create: {
        email: "admin@farmacia.com",
        name: "Administrador General",
        passwordHash: await hash("Admin123!"),
        role: Role.ADMIN,
      },
    }),
    prisma.user.upsert({
      where: { email: "vendedor1@farmacia.com" },
      update: {},
      create: {
        email: "vendedor1@farmacia.com",
        name: "María López",
        passwordHash: await hash("Vendedor1!"),
        role: Role.SELLER,
        branchId: central.id,
      },
    }),
    prisma.user.upsert({
      where: { email: "vendedor2@farmacia.com" },
      update: {},
      create: {
        email: "vendedor2@farmacia.com",
        name: "Carlos Quispe",
        passwordHash: await hash("Vendedor2!"),
        role: Role.SELLER,
        branchId: norte.id,
      },
    }),
    prisma.user.upsert({
      where: { email: "vendedor3@farmacia.com" },
      update: {},
      create: {
        email: "vendedor3@farmacia.com",
        name: "Ana Mamani",
        passwordHash: await hash("Vendedor3!"),
        role: Role.SELLER,
        branchId: sur.id,
      },
    }),
  ]);
  console.log("✓ Usuarios creados");

  // ── PROVEEDORES ──────────────────────────────────────────
  await Promise.all([
    prisma.supplier.upsert({
      where: { id: "sup-iqfarma" },
      update: {},
      create: { id: "sup-iqfarma", name: "IQFarma Bolivia", contact: "Juan Perez", phone: "77712345", email: "ventas@iqfarma.com.bo", address: "Zona Industrial, La Paz" },
    }),
    prisma.supplier.upsert({
      where: { id: "sup-cofar" },
      update: {},
      create: { id: "sup-cofar", name: "COFAR S.R.L.", contact: "Rosa Torrez", phone: "77898765", email: "pedidos@cofar.bo", address: "Av. Blanco Galindo, Cochabamba" },
    }),
    prisma.supplier.upsert({
      where: { id: "sup-medbol" },
      update: {},
      create: { id: "sup-medbol", name: "MedBolivia Distribuidora", contact: "Pedro Chávez", phone: "76654321", email: "info@medbolivia.com", address: "Calle Comercio, Santa Cruz" },
    }),
  ]);
  console.log("✓ Proveedores creados");

  // ── PRODUCTOS ────────────────────────────────────────────
  const productos = [
    // Analgésicos
    { id: "prod-01", genericName: "Paracetamol", commercialName: "Panadol", category: "Analgésico", laboratory: "GlaxoSmithKline", unit: "Tableta 500mg", salePrice: 0.5, purchasePrice: 0.25, minStock: 100, requiresPrescription: false },
    { id: "prod-02", genericName: "Ibuprofeno", commercialName: "Advil", category: "Analgésico", laboratory: "Pfizer", unit: "Tableta 400mg", salePrice: 1.2, purchasePrice: 0.6, minStock: 50, requiresPrescription: false },
    { id: "prod-03", genericName: "Aspirina", commercialName: "Aspirina Bayer", category: "Analgésico", laboratory: "Bayer", unit: "Tableta 500mg", salePrice: 0.8, purchasePrice: 0.35, minStock: 50, requiresPrescription: false },
    { id: "prod-04", genericName: "Diclofenaco", commercialName: "Voltaren", category: "Analgésico", laboratory: "Novartis", unit: "Tableta 50mg", salePrice: 1.5, purchasePrice: 0.7, minStock: 30, requiresPrescription: false },
    { id: "prod-05", genericName: "Naproxeno", commercialName: "Flanax", category: "Analgésico", laboratory: "Bayer", unit: "Tableta 550mg", salePrice: 2.0, purchasePrice: 1.0, minStock: 30, requiresPrescription: false },
    // Antibióticos
    { id: "prod-06", genericName: "Amoxicilina", commercialName: "Amoxil", category: "Antibiótico", laboratory: "GlaxoSmithKline", unit: "Cápsula 500mg", salePrice: 3.5, purchasePrice: 1.8, minStock: 20, requiresPrescription: true },
    { id: "prod-07", genericName: "Azitromicina", commercialName: "Zithromax", category: "Antibiótico", laboratory: "Pfizer", unit: "Tableta 500mg", salePrice: 8.0, purchasePrice: 4.0, minStock: 15, requiresPrescription: true },
    { id: "prod-08", genericName: "Ciprofloxacino", commercialName: "Cipro", category: "Antibiótico", laboratory: "Bayer", unit: "Tableta 500mg", salePrice: 5.5, purchasePrice: 2.5, minStock: 15, requiresPrescription: true },
    { id: "prod-09", genericName: "Metronidazol", commercialName: "Flagyl", category: "Antibiótico", laboratory: "Sanofi", unit: "Tableta 500mg", salePrice: 2.5, purchasePrice: 1.2, minStock: 20, requiresPrescription: true },
    { id: "prod-10", genericName: "Ampicilina", commercialName: "Binotal", category: "Antibiótico", laboratory: "Pfizer", unit: "Cápsula 500mg", salePrice: 2.8, purchasePrice: 1.3, minStock: 20, requiresPrescription: true },
    // Antiácidos
    { id: "prod-11", genericName: "Omeprazol", commercialName: "Losec", category: "Antiácido", laboratory: "AstraZeneca", unit: "Cápsula 20mg", salePrice: 4.0, purchasePrice: 2.0, minStock: 30, requiresPrescription: false },
    { id: "prod-12", genericName: "Ranitidina", commercialName: "Zantac", category: "Antiácido", laboratory: "Sanofi", unit: "Tableta 150mg", salePrice: 1.8, purchasePrice: 0.9, minStock: 30, requiresPrescription: false },
    { id: "prod-13", genericName: "Hidróxido de Aluminio", commercialName: "Maalox", category: "Antiácido", laboratory: "Sanofi", unit: "Tableta masticable", salePrice: 0.6, purchasePrice: 0.3, minStock: 50, requiresPrescription: false },
    { id: "prod-14", genericName: "Sucralfato", commercialName: "Carafate", category: "Antiácido", laboratory: "Axcan", unit: "Tableta 1g", salePrice: 3.2, purchasePrice: 1.5, minStock: 20, requiresPrescription: false },
    // Antihipertensivos
    { id: "prod-15", genericName: "Enalapril", commercialName: "Renitec", category: "Antihipertensivo", laboratory: "MSD", unit: "Tableta 10mg", salePrice: 1.2, purchasePrice: 0.5, minStock: 40, requiresPrescription: true },
    { id: "prod-16", genericName: "Losartán", commercialName: "Cozaar", category: "Antihipertensivo", laboratory: "MSD", unit: "Tableta 50mg", salePrice: 2.5, purchasePrice: 1.2, minStock: 40, requiresPrescription: true },
    { id: "prod-17", genericName: "Amlodipino", commercialName: "Norvasc", category: "Antihipertensivo", laboratory: "Pfizer", unit: "Tableta 5mg", salePrice: 2.0, purchasePrice: 1.0, minStock: 30, requiresPrescription: true },
    { id: "prod-18", genericName: "Atenolol", commercialName: "Tenormin", category: "Antihipertensivo", laboratory: "AstraZeneca", unit: "Tableta 50mg", salePrice: 1.5, purchasePrice: 0.7, minStock: 30, requiresPrescription: true },
    // Vitaminas
    { id: "prod-19", genericName: "Vitamina C", commercialName: "Redoxon", category: "Vitamina", laboratory: "Bayer", unit: "Tableta efervescente 1g", salePrice: 3.5, purchasePrice: 1.8, minStock: 50, requiresPrescription: false },
    { id: "prod-20", genericName: "Complejo B", commercialName: "Neurobion", category: "Vitamina", laboratory: "MSD", unit: "Tableta", salePrice: 2.5, purchasePrice: 1.2, minStock: 40, requiresPrescription: false },
    { id: "prod-21", genericName: "Vitamina D3", commercialName: "Vigantol", category: "Vitamina", laboratory: "MSD", unit: "Tableta 1000 UI", salePrice: 4.0, purchasePrice: 2.0, minStock: 30, requiresPrescription: false },
    { id: "prod-22", genericName: "Calcio + D3", commercialName: "Caltrate", category: "Vitamina", laboratory: "Pfizer", unit: "Tableta 600mg", salePrice: 5.0, purchasePrice: 2.5, minStock: 20, requiresPrescription: false },
    // Otros
    { id: "prod-23", genericName: "Loratadina", commercialName: "Claritin", category: "Antihistamínico", laboratory: "MSD", unit: "Tableta 10mg", salePrice: 2.0, purchasePrice: 0.9, minStock: 30, requiresPrescription: false },
    { id: "prod-24", genericName: "Metformina", commercialName: "Glucophage", category: "Antidiabético", laboratory: "Merck", unit: "Tableta 500mg", salePrice: 1.5, purchasePrice: 0.7, minStock: 40, requiresPrescription: true },
    { id: "prod-25", genericName: "Salbutamol", commercialName: "Ventolin", category: "Broncodilatador", laboratory: "GlaxoSmithKline", unit: "Inhalador 100mcg", salePrice: 35.0, purchasePrice: 18.0, minStock: 10, requiresPrescription: true },
    { id: "prod-26", genericName: "Glibenclamida", commercialName: "Daonil", category: "Antidiabético", laboratory: "Sanofi", unit: "Tableta 5mg", salePrice: 1.0, purchasePrice: 0.45, minStock: 30, requiresPrescription: true },
    { id: "prod-27", genericName: "Furosemida", commercialName: "Lasix", category: "Diurético", laboratory: "Sanofi", unit: "Tableta 40mg", salePrice: 0.8, purchasePrice: 0.35, minStock: 30, requiresPrescription: true },
    { id: "prod-28", genericName: "Dexametasona", commercialName: "Decadron", category: "Corticoide", laboratory: "MSD", unit: "Tableta 0.5mg", salePrice: 1.2, purchasePrice: 0.55, minStock: 20, requiresPrescription: true },
    { id: "prod-29", genericName: "Clonazepam", commercialName: "Rivotril", category: "Ansiolítico", laboratory: "Roche", unit: "Tableta 0.5mg", salePrice: 3.0, purchasePrice: 1.5, minStock: 15, requiresPrescription: true },
    { id: "prod-30", genericName: "Paracetamol + Codeína", commercialName: "Codipar", category: "Analgésico", laboratory: "Laboratorio Chile", unit: "Tableta", salePrice: 2.5, purchasePrice: 1.2, minStock: 20, requiresPrescription: true },
  ];

  for (const p of productos) {
    await prisma.product.upsert({
      where: { id: p.id },
      update: {},
      create: { ...p, salePrice: p.salePrice, purchasePrice: p.purchasePrice },
    });
  }
  console.log("✓ Productos creados");

  // ── INVENTARIO POR SUCURSAL ───────────────────────────────
  // Fechas de vencimiento variadas (algunos próximos a vencer para probar alertas)
  const hoy = new Date();
  const en6meses  = new Date(hoy.getFullYear(), hoy.getMonth() + 6, hoy.getDate());
  const en1mes    = new Date(hoy.getFullYear(), hoy.getMonth() + 1, hoy.getDate());
  const en15dias  = new Date(hoy.getTime() + 15 * 24 * 60 * 60 * 1000);
  const en2anios  = new Date(hoy.getFullYear() + 2, hoy.getMonth(), hoy.getDate());

  // Stock diferente por sucursal para que los reportes sean interesantes
  const stockPorSucursal: Record<string, { branchId: string; stockBase: number; lotPrefix: string; expiry: Date }[]> = {};

  for (const prod of productos) {
    stockPorSucursal[prod.id] = [
      { branchId: central.id, stockBase: 80,  lotPrefix: "LC", expiry: en6meses },
      { branchId: norte.id,   stockBase: 45,  lotPrefix: "LN", expiry: en2anios },
      { branchId: sur.id,     stockBase: 60,  lotPrefix: "LS", expiry: en6meses },
    ];
  }

  // Algunos productos con stock bajo o próximos a vencer para probar alertas
  const alertas = [
    { prodId: "prod-06", branchId: central.id, qty: 3,  expiry: en15dias },  // Amoxicilina central: stock bajo + próximo a vencer
    { prodId: "prod-07", branchId: norte.id,   qty: 2,  expiry: en1mes   },  // Azitromicina norte: stock bajo
    { prodId: "prod-25", branchId: sur.id,     qty: 1,  expiry: en15dias },  // Salbutamol sur: stock crítico + próximo a vencer
    { prodId: "prod-29", branchId: central.id, qty: 4,  expiry: en1mes   },  // Clonazepam central: stock bajo
  ];

  let invCount = 0;
  for (const prod of productos) {
    for (const s of stockPorSucursal[prod.id]) {
      const alerta = alertas.find(a => a.prodId === prod.id && a.branchId === s.branchId);
      await prisma.inventory.upsert({
        where: { productId_branchId: { productId: prod.id, branchId: s.branchId } },
        update: {},
        create: {
          productId: prod.id,
          branchId: s.branchId,
          quantity: alerta ? alerta.qty : s.stockBase + Math.floor(Math.random() * 40),
          lot: `${s.lotPrefix}-2025-${prod.id.split("-")[1]}`,
          expiryDate: alerta ? alerta.expiry : s.expiry,
        },
      });
      invCount++;
    }
  }
  console.log(`✓ Inventario creado (${invCount} registros)`);

  console.log("\n✅ Seed completado exitosamente");
  console.log("─────────────────────────────────");
  console.log("Usuarios de prueba:");
  console.log("  admin@farmacia.com     / Admin123!    (Administrador)");
  console.log("  vendedor1@farmacia.com / Vendedor1!   (Sucursal Central)");
  console.log("  vendedor2@farmacia.com / Vendedor2!   (Sucursal Norte)");
  console.log("  vendedor3@farmacia.com / Vendedor3!   (Sucursal Sur)");
}

main()
  .catch((e) => { console.error("❌ Error en seed:", e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });