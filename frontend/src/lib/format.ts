import { format, formatDistanceToNowStrict, isValid, parseISO } from "date-fns";
import { es } from "date-fns/locale";

/** Monedas sin decimales de uso habitual. */
const ZERO_DECIMAL = new Set(["COP", "CLP", "JPY", "KRW", "PYG", "VND"]);

export function formatCurrency(
  value: number | string | null | undefined,
  currency = "COP",
  options: { compact?: boolean; signed?: boolean } = {},
): string {
  const amount = toNumber(value);
  const fractionDigits = ZERO_DECIMAL.has(currency) ? 0 : 2;

  const formatted = new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency,
    minimumFractionDigits: options.compact ? 0 : fractionDigits,
    maximumFractionDigits: options.compact ? 0 : fractionDigits,
    notation: options.compact ? "compact" : "standard",
  }).format(Math.abs(amount));

  if (options.signed && amount !== 0) {
    return `${amount > 0 ? "+" : "−"}${formatted}`;
  }
  return amount < 0 ? `−${formatted}` : formatted;
}

/** Etiqueta corta para los ejes: 1,2 M / 850 k. */
export function formatAxisAmount(value: number, currency = "COP"): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? "−" : "";
  if (abs >= 1_000_000_000) return `${sign}${(abs / 1_000_000_000).toFixed(1)} B`;
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(1)} M`;
  if (abs >= 1_000) return `${sign}${Math.round(abs / 1_000)} k`;
  return `${sign}${new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(abs)}`;
}

export function formatNumber(value: number | string | null | undefined): string {
  return new Intl.NumberFormat("es-CO").format(toNumber(value));
}

export function formatPercent(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";

  // Un aporte pequeño pero real no debe leerse como «0 %».
  const rounded = Number(Math.abs(value).toFixed(digits));
  if (value !== 0 && rounded === 0) {
    const floor = digits === 0 ? 1 : Number(`0.${"0".repeat(digits - 1)}1`);
    return `${value < 0 ? "−" : "<"}${floor} %`;
  }

  // Menos tipográfico, igual que en los montos.
  return `${value < 0 ? "−" : ""}${Math.abs(value).toFixed(digits)} %`;
}

export function toNumber(value: number | string | null | undefined): number {
  if (value === null || value === undefined || value === "") return 0;
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function parse(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : parseISO(value);
  return isValid(date) ? date : null;
}

export function formatDate(value: string | Date | null | undefined): string {
  const date = parse(value);
  return date ? format(date, "d MMM yyyy", { locale: es }) : "—";
}

export function formatDateLong(value: string | Date | null | undefined): string {
  const date = parse(value);
  return date ? format(date, "EEEE d 'de' MMMM, yyyy", { locale: es }) : "—";
}

export function formatDateTime(value: string | Date | null | undefined): string {
  const date = parse(value);
  return date ? format(date, "d MMM yyyy, HH:mm", { locale: es }) : "—";
}

/** Valor para un <input type="date">. */
export function toDateInput(value: string | Date | null | undefined): string {
  const date = parse(value);
  return date ? format(date, "yyyy-MM-dd") : "";
}

/**
 * Convierte el valor de un <input type="date"> a ISO.
 * Se ancla al mediodía UTC para que el día no se corra al convertir de
 * zona horaria (Bogotá es UTC-5).
 */
export function fromDateInput(value: string): string {
  if (!value) return "";
  return `${value}T12:00:00.000Z`;
}

export function relativeDate(value: string | Date | null | undefined): string {
  const date = parse(value);
  if (!date) return "—";
  return formatDistanceToNowStrict(date, { locale: es, addSuffix: true });
}

export const MONTHS_ES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];

export function monthLabel(month: number, year: number): string {
  return `${MONTHS_ES[month - 1] ?? ""} ${year}`;
}

export function initials(name: string | null | undefined, fallback = "V"): string {
  if (!name) return fallback;
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((part) => part[0]?.toUpperCase() ?? "").join("") || fallback;
}
