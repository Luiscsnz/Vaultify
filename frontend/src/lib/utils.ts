import clsx, { type ClassValue } from "clsx";

export function cn(...inputs: ClassValue[]): string {
  return clsx(inputs);
}

/** Mes y año actuales, base de los filtros de periodo. */
export function currentPeriod(): { month: number; year: number } {
  const now = new Date();
  return { month: now.getMonth() + 1, year: now.getFullYear() };
}

export function shiftPeriod(
  period: { month: number; year: number },
  delta: number,
): { month: number; year: number } {
  const total = period.year * 12 + (period.month - 1) + delta;
  return { year: Math.floor(total / 12), month: (total % 12) + 1 };
}

export function isSamePeriod(
  a: { month: number; year: number },
  b: { month: number; year: number },
): boolean {
  return a.month === b.month && a.year === b.year;
}

/** Agrupa la cola de una lista ordenada en «Otros» para no ciclar colores. */
export function groupTail<T>(
  items: T[],
  max: number,
  merge: (tail: T[]) => T,
): T[] {
  if (items.length <= max) return items;
  const head = items.slice(0, max - 1);
  const tail = items.slice(max - 1);
  return [...head, merge(tail)];
}

export function debounce<A extends unknown[]>(
  fn: (...args: A) => void,
  delay = 300,
): (...args: A) => void {
  let timer: ReturnType<typeof setTimeout>;
  return (...args: A) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}
