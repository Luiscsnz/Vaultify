import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";

const BUNDLE = process.argv[2];
// La API contra la que se prueba; por defecto, la del docker-compose.
const API_URL = process.env.API_URL ?? "http://127.0.0.1:8000";
const ROUTES = [
  ["/", ["Patrimonio", "Flujo de caja", "Gastos por categoría"]],
  ["/movimientos", ["Registrar", "Filtros", "Fecha, recientes"]],
  // Llegada con la cuenta preseleccionada desde la lista de cuentas.
  ["/movimientos?cuenta=1", ["Registrar", "Cuenta", "Limpiar filtros"]],
  ["/cuentas", ["Patrimonio total", "Nueva cuenta"]],
  ["/categorias", ["Gastos", "Ingresos", "Nueva categoría"]],
  ["/presupuestos", ["Presupuestado", "Nuevo presupuesto"]],
  ["/metas", ["Ahorrado", "Objetivo total"]],
  ["/recurrentes", ["Gastos fijos al mes", "Programar movimiento"]],
  ["/reportes", ["Evolución del flujo de caja", "Detalle mensual"]],
  ["/ajustes", ["Perfil", "Apariencia", "Usuario activo"]],
  ["/ruta-inexistente", ["Esta página no existe"]],
];

const code = readFileSync(BUNDLE, "utf8");
let failures = 0;

for (const [route, expected] of ROUTES) {
  const dom = new JSDOM(
    `<!doctype html><html><body><div id="root"></div></body></html>`,
    { url: "http://127.0.0.1:5199" + route, pretendToBeVisual: true, runScripts: "outside-only" },
  );

  const { window } = dom;
  const errors = [];

  // Capturar todo lo que el navegador reportaría en consola.
  window.console.error = (...args) => errors.push("console.error: " + args.map(String).join(" "));
  window.console.warn = (...args) => {
    const text = args.map(String).join(" ");
    // Recharts avisa del tamaño en jsdom (no hay layout real): no es un fallo.
    if (/width|height|container/i.test(text)) return;
    // Avisos de migración a React Router v7: informativos, no fallos.
    if (/React Router Future Flag Warning/i.test(text)) return;
    errors.push("console.warn: " + text);
  };
  window.addEventListener("error", (event) => errors.push("window.error: " + event.message));
  window.__VITE_ENV__ = { VITE_API_URL: API_URL };
  window.fetch = (...args) => fetch(...args);
  window.matchMedia = () => ({
    matches: false, addEventListener() {}, removeEventListener() {},
    addListener() {}, removeListener() {}, media: "", onchange: null, dispatchEvent: () => false,
  });
  window.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  window.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 0);
  window.cancelAnimationFrame = (id) => clearTimeout(id);
  window.scrollTo = () => {};
  window.URL.createObjectURL = () => "blob:mock";
  window.URL.revokeObjectURL = () => {};

  try {
    window.eval(code);
    window.__mount(window.document.getElementById("root"), route);
  } catch (error) {
    console.log(`FAIL ${route}: excepción al montar → ${error.message}`);
    failures++;
    dom.window.close();
    continue;
  }

  // Dar tiempo a que las consultas a la API resuelvan y repinten.
  await new Promise((resolve) => setTimeout(resolve, 2500));

  const text = window.document.body.textContent ?? "";
  const missing = expected.filter((needle) => !text.includes(needle));

  const realErrors = errors.filter(
    (e) => !/not wrapped in act|ReactDOMTestUtils|defaultProps/i.test(e),
  );

  if (missing.length || realErrors.length) {
    failures++;
    console.log(`FAIL ${route}`);
    if (missing.length) console.log(`   falta en el DOM: ${missing.join(" | ")}`);
    realErrors.slice(0, 4).forEach((e) => console.log(`   ${e.slice(0, 220)}`));
  } else {
    console.log(`ok   ${route}  (${text.length} chars renderizados)`);
  }

  dom.window.close();
}

console.log("");
if (failures) {
  console.log(`${failures} ruta(s) con problemas`);
  process.exit(1);
}
console.log("Todas las rutas renderizan contra la API real sin errores de consola");
