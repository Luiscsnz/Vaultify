/**
 * Listas vacías con referencia estable.
 *
 * `data ?? []` crea un array nuevo en cada render: usado como dependencia
 * de un efecto o de un memo, lo dispara en bucle. Estas constantes evitan
 * ese caso mientras la consulta todavía no tiene datos.
 */
export const EMPTY_ARRAY: readonly never[] = Object.freeze([]);

export function emptyList<T>(): T[] {
  return EMPTY_ARRAY as unknown as T[];
}
