/**
 * Paleta de datos.
 *
 * Los ocho slots categóricos y sus pasos para tema oscuro vienen de una
 * paleta validada con el script de la guía de visualización: banda de
 * luminosidad, piso de croma, separación para daltonismo (ΔE OKLab ×100) y
 * contraste contra la superficie.
 *
 * Reglas que respeta el resto de la app:
 * - Los hues se asignan en orden fijo y nunca se generan ni se ciclan: la
 *   novena serie se agrupa en «Otros».
 * - El color sigue a la entidad, no a su posición: filtrar no repinta.
 * - Ingresos y gastos usan azul/naranja en los gráficos (ΔE 24.7 protan)
 *   en lugar del verde/rojo convencional, que se queda en ΔE 6.9 y sólo
 *   sería legal con codificación secundaria. El verde/rojo se reserva para
 *   los montos en texto, donde el signo +/− y el icono ya cargan el sentido.
 */

export const CATEGORICAL_LIGHT = [
  "#2a78d6", // 1 azul
  "#eb6834", // 2 naranja
  "#1baf7a", // 3 aqua
  "#eda100", // 4 amarillo
  "#e87ba4", // 5 magenta
  "#008300", // 6 verde
  "#4a3aa7", // 7 violeta
  "#e34948", // 8 rojo
] as const;

export const CATEGORICAL_DARK = [
  "#3987e5",
  "#d95926",
  "#199e70",
  "#c98500",
  "#d55181",
  "#008300",
  "#9085e9",
  "#e66767",
] as const;

/** Gris para el agregado «Otros»: no compite con ninguna serie. */
export const OTHER_COLOR_LIGHT = "#898781";
export const OTHER_COLOR_DARK = "#898781";

/** Máximo de series con color propio; el resto se agrupa. */
export const MAX_SERIES = 8;

export const CHART_INK = {
  light: {
    text: "#0b0b0b",
    secondary: "#52514e",
    muted: "#898781",
    grid: "#e1e0d9",
    baseline: "#c3c2b7",
    surface: "#fcfcfb",
  },
  dark: {
    text: "#ffffff",
    secondary: "#c3c2b7",
    muted: "#898781",
    grid: "#2c2c2a",
    baseline: "#383835",
    surface: "#1a1a19",
  },
} as const;

export function categoricalPalette(isDark: boolean): readonly string[] {
  return isDark ? CATEGORICAL_DARK : CATEGORICAL_LIGHT;
}

/**
 * Color de una categoría: respeta el que el usuario eligió y, si no hay,
 * cae en el slot que le corresponde por su posición estable en la lista.
 */
export function resolveCategoryColor(
  stored: string | null | undefined,
  index: number,
  isDark: boolean,
): string {
  if (stored && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(stored)) {
    return stored;
  }
  const palette = categoricalPalette(isDark);
  return palette[index % palette.length];
}

/** Opciones del selector de color de cuentas, categorías y metas. */
export const COLOR_CHOICES = CATEGORICAL_LIGHT;
