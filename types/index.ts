// Tipos globales compartidos entre frontend y backend

// Representa un ítem dentro del carrito del POS
export interface CartItem {
  productId:      string;
  genericName:    string;
  commercialName: string | null;
  unit:           string;
  quantity:       number;
  unitPrice:      number;
  subtotal:       number;
}

// Representa una sucursal
export interface Branch {
  id:      string;
  name:    string;
  address: string;
  phone:   string | null;
}

// Representa un producto del catálogo
export interface Product {
  id:                   string;
  genericName:          string;
  commercialName:       string | null;
  category:             string;
  laboratory:           string | null;
  unit:                 string;
  salePrice:            number;
  minStock:             number;
  requiresPrescription: boolean;
  isActive:             boolean;
}

// Representa un ítem de inventario con datos del producto y sucursal
export interface InventoryItem {
  id:         string;
  quantity:   number;
  lot:        string | null;
  expiryDate: string | null;
  lowStock:   boolean;
  product: {
    id:                   string;
    genericName:          string;
    commercialName:       string | null;
    category:             string;
    unit:                 string;
    salePrice:            number;
    minStock:             number;
    requiresPrescription: boolean;
  };
  branch: {
    id:   string;
    name: string;
  };
}

// Representa una sesión de caja
export interface CashSession {
  id:            string;
  openingAmount: number;
  closingAmount: number | null;
  status:        "OPEN" | "CLOSED";
  openedAt:      string;
  closedAt:      string | null;
  user: {
    id:   string;
    name: string;
  };
  branch: {
    id:   string;
    name: string;
  };
}

// Datos del resumen de reportes para el dashboard
export interface ReportData {
  sales: {
    today: { total: number; count: number };
    week:  { total: number; count: number };
    month: { total: number; count: number };
  };
  alerts: {
    lowStock: InventoryItem[];
    expiring: InventoryItem[];
  };
  salesByBranch: {
    branchId: string;
    branch:   { id: string; name: string } | undefined;
    _sum:     { total: string | null };
    _count:   { id: number };
  }[];
  recentSales: {
    id:        string;
    total:     number;
    createdAt: string;
    user:      { name: string };
    branch:    { name: string };
    items:     { quantity: number }[];
  }[];
}