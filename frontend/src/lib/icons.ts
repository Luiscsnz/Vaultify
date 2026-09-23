import {
  Banknote,
  Briefcase,
  Bus,
  Car,
  Clapperboard,
  Coffee,
  CreditCard,
  Dumbbell,
  Ellipsis,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  Landmark,
  Laptop,
  LineChart,
  PiggyBank,
  Plane,
  Repeat,
  Shirt,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Target,
  TrendingUp,
  Utensils,
  Wallet,
  Wifi,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";

/**
 * Los iconos se guardan por nombre en la base, así que el catálogo vive
 * aquí: cualquier nombre desconocido cae en un icono neutro en lugar de
 * romper el render.
 */
export const ICONS: Record<string, LucideIcon> = {
  utensils: Utensils,
  coffee: Coffee,
  car: Car,
  bus: Bus,
  home: Home,
  zap: Zap,
  wifi: Wifi,
  "heart-pulse": HeartPulse,
  "graduation-cap": GraduationCap,
  clapperboard: Clapperboard,
  "shopping-bag": ShoppingBag,
  "shopping-cart": ShoppingCart,
  shirt: Shirt,
  dumbbell: Dumbbell,
  smartphone: Smartphone,
  wrench: Wrench,
  repeat: Repeat,
  briefcase: Briefcase,
  laptop: Laptop,
  "trending-up": TrendingUp,
  "line-chart": LineChart,
  gift: Gift,
  wallet: Wallet,
  banknote: Banknote,
  "credit-card": CreditCard,
  landmark: Landmark,
  "piggy-bank": PiggyBank,
  target: Target,
  plane: Plane,
  sparkles: Sparkles,
  ellipsis: Ellipsis,
};

export const ICON_NAMES = Object.keys(ICONS);

export function iconFor(name: string | null | undefined): LucideIcon {
  if (!name) return Ellipsis;
  return ICONS[name] ?? Ellipsis;
}

/** Icono por defecto de cada tipo de cuenta. */
export const ACCOUNT_TYPE_ICONS: Record<string, string> = {
  cash: "banknote",
  bank: "landmark",
  savings: "piggy-bank",
  credit_card: "credit-card",
  investment: "trending-up",
  other: "wallet",
};

export const ACCOUNT_TYPE_LABELS: Record<string, string> = {
  cash: "Efectivo",
  bank: "Cuenta bancaria",
  savings: "Ahorros",
  credit_card: "Tarjeta de crédito",
  investment: "Inversión",
  other: "Otra",
};

export const FREQUENCY_LABELS: Record<string, string> = {
  daily: "Diaria",
  weekly: "Semanal",
  monthly: "Mensual",
  yearly: "Anual",
};

export const TRANSACTION_TYPE_LABELS: Record<string, string> = {
  income: "Ingreso",
  expense: "Gasto",
  transfer: "Transferencia",
};

export function accountTypeLabel(type: string): string {
  return ACCOUNT_TYPE_LABELS[type] ?? type;
}

export function frequencyLabel(frequency: string, interval = 1): string {
  const base = FREQUENCY_LABELS[frequency] ?? frequency;
  if (interval <= 1) return base;

  const units: Record<string, string> = {
    daily: "días",
    weekly: "semanas",
    monthly: "meses",
    yearly: "años",
  };
  return `Cada ${interval} ${units[frequency] ?? ""}`.trim();
}
