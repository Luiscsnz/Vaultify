import { useState } from "react";
import { Outlet, useLocation } from "react-router-dom";

import { TransactionForm } from "../forms/TransactionForm";
import { NAV_ITEMS, Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";

const SUBTITLES: Record<string, string> = {
  "/": "Cómo va tu mes de un vistazo",
  "/movimientos": "Ingresos, gastos y transferencias",
  "/cuentas": "Dónde está tu dinero",
  "/categorias": "Cómo clasificas tus movimientos",
  "/presupuestos": "Cuánto planeas gastar y cuánto llevas",
  "/metas": "Lo que estás ahorrando",
  "/recurrentes": "Tus movimientos fijos",
  "/reportes": "Análisis por periodo y categoría",
  "/ajustes": "Preferencias de la aplicación",
};

export function AppShell() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const location = useLocation();

  const current = NAV_ITEMS.find((item) =>
    item.to === "/" ? location.pathname === "/" : location.pathname.startsWith(item.to),
  );

  return (
    <div className="min-h-screen bg-page">
      <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} />

      <div className="lg:pl-64">
        <Topbar
          title={current?.label ?? "Vaultify"}
          subtitle={SUBTITLES[current?.to ?? "/"]}
          onMenu={() => setMenuOpen(true)}
          onQuickAdd={() => setQuickAddOpen(true)}
        />

        <main className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6">
          <Outlet />
        </main>
      </div>

      {/* El registro rápido vive en el layout: está disponible en toda la app. */}
      <TransactionForm open={quickAddOpen} onClose={() => setQuickAddOpen(false)} />
    </div>
  );
}
