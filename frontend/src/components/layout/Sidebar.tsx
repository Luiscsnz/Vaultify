import {
  ArrowLeftRight,
  ChartColumnIncreasing,
  ChartPie,
  LayoutDashboard,
  Repeat,
  Settings,
  Shapes,
  Target,
  Wallet,
  WalletCards,
  X,
} from "lucide-react";
import { NavLink } from "react-router-dom";

import { cn } from "../../lib/utils";

export const NAV_ITEMS = [
  { to: "/", label: "Resumen", icon: LayoutDashboard, end: true },
  { to: "/movimientos", label: "Movimientos", icon: ArrowLeftRight },
  { to: "/cuentas", label: "Cuentas", icon: WalletCards },
  { to: "/categorias", label: "Categorías", icon: Shapes },
  { to: "/presupuestos", label: "Presupuestos", icon: ChartPie },
  { to: "/metas", label: "Metas", icon: Target },
  { to: "/recurrentes", label: "Recurrentes", icon: Repeat },
  { to: "/reportes", label: "Reportes", icon: ChartColumnIncreasing },
  { to: "/ajustes", label: "Ajustes", icon: Settings },
] as const;

export function Sidebar({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  return (
    <>
      {open ? (
        <div
          className="fixed inset-0 z-30 animate-fade-in bg-black/40 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      ) : null}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-line bg-surface transition-transform duration-200",
          "lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex h-16 items-center justify-between gap-2 border-b border-line px-5">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-8 w-8 items-center justify-center rounded-lg"
              style={{ backgroundColor: "var(--accent)" }}
            >
              <Wallet className="h-4 w-4 text-white" />
            </span>
            <div className="leading-tight">
              <p className="text-sm font-semibold text-ink">Vaultify</p>
              <p className="text-[10px] uppercase tracking-wide text-ink-muted">
                Finanzas personales
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar menú"
            className="rounded-lg p-1.5 text-ink-muted hover:bg-surface-2 hover:text-ink lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4">
          <ul className="space-y-0.5">
            {NAV_ITEMS.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={"end" in item ? item.end : undefined}
                  onClick={onClose}
                  className={({ isActive }) =>
                    cn(
                      "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                      isActive
                        ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                        : "text-ink-secondary hover:bg-surface-2 hover:text-ink",
                    )
                  }
                >
                  <item.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="border-t border-line px-5 py-3">
          <p className="text-[10px] leading-relaxed text-ink-muted">
            Los montos se muestran en la moneda configurada en Ajustes.
          </p>
        </div>
      </aside>
    </>
  );
}
